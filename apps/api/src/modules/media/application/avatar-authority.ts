import { sameStoryAccount } from '../domain/rich-content.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  eligibleRichContentAuthor,
  matchesRichContentRequest,
  sameRichContentContext,
  type AvatarReadRequest,
  type StoryReadAccess,
} from './rich-content.js';

export interface MaxAvatarImage {
  readonly mime: string;
  readonly bytes: Uint8Array;
  readonly sha256: string;
}
export interface VerifiedMaxAvatar extends MaxAvatarImage {
  readonly width: number;
  readonly height: number;
}
type MaxAvatarOwner = StoryReadAccess['account'] &
  Readonly<{
    subjectId: string;
    conversationId: string;
    generation: number;
    authorId: string;
  }>;
interface MaxAvatarPublication {
  /** The trusted native fetcher returns its own account/epoch and author binding with the bytes. */
  read: (
    owner: Readonly<MaxAvatarOwner>,
  ) => Promise<(MaxAvatarImage & { owner: MaxAvatarOwner }) | null>;
  write: (image: VerifiedMaxAvatar) => void;
}

function avatarOwner(access: StoryReadAccess): MaxAvatarOwner | null {
  if (!access.author) return null;
  return Object.freeze({
    ...access.account,
    subjectId: access.subjectId,
    conversationId: access.conversationId,
    generation: access.dialogGeneration,
    authorId: access.author.id,
  });
}
function matchesOwner(
  expected: MaxAvatarOwner,
  actual: MaxAvatarOwner | null | undefined,
): boolean {
  return (
    !!actual &&
    sameStoryAccount(expected, actual) &&
    actual.authorId === expected.authorId &&
    actual.subjectId === expected.subjectId &&
    actual.conversationId === expected.conversationId &&
    actual.generation === expected.generation
  );
}

export abstract class AvatarAuthority {
  abstract withScope<T>(
    request: AvatarReadRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T | null>;
  abstract read(
    scope: TransactionScope,
    request: AvatarReadRequest,
  ): Promise<StoryReadAccess | null>;
  abstract publish(
    request: AvatarReadRequest,
    check: (scope: TransactionScope) => Promise<boolean>,
    write: () => void,
  ): Promise<boolean>;
}

/** Media verifies the exact binding again before the owner can publish fetched data. */
export class CheckAvatarAuthority {
  private readonly reads = new WeakMap<
    object,
    Readonly<{
      request: AvatarReadRequest;
      access: StoryReadAccess;
    }>
  >();

  constructor(
    private readonly authority: AvatarAuthority,
    private readonly decode: (image: MaxAvatarImage) => VerifiedMaxAvatar | null,
  ) {}

  async prepare(request: AvatarReadRequest): Promise<object | null> {
    const target = Object.freeze({ ...request });
    const access = await this.authority.withScope(target, async (scope) => {
      const current = await this.allowed(scope, target);
      return current ? structuredClone(current) : null;
    });
    if (!access) return null;
    const pass = Object.freeze({});
    this.reads.set(pass, { request: target, access });
    return pass;
  }

  async publish(pass: object, output: (() => void) | MaxAvatarPublication): Promise<boolean> {
    const issued = this.reads.get(pass);
    if (!issued) return false;
    this.reads.delete(pass);
    const { request, access } = issued;
    const check = async (scope: TransactionScope) => {
      const current = await this.allowed(scope, request);
      return (
        current !== null &&
        sameRichContentContext(access, current) &&
        current.author?.id === access.author?.id
      );
    };
    if (typeof output === 'function')
      return (
        access.account.provider === 'whatsapp' && this.authority.publish(request, check, output)
      );
    const owner = avatarOwner(access);
    if (!owner || !(await this.authority.withScope(request, check))) return false;
    const fetched = await output.read(owner);
    if (!fetched || !matchesOwner(owner, fetched.owner)) return false;
    const image = this.decode(fetched);
    if (!image) return false;
    return this.authority.publish(request, check, () => {
      output.write(image);
    });
  }

  private async allowed(scope: TransactionScope, request: AvatarReadRequest) {
    const access = await this.authority.read(scope, request);
    return access &&
      matchesRichContentRequest(scope, request, access) &&
      access.chatKind === 'direct' &&
      access.direction === 'incoming' &&
      access.capability === 'supported' &&
      (access.account.provider === 'whatsapp' || access.account.provider === 'max') &&
      eligibleRichContentAuthor(access, request)
      ? access
      : null;
  }
}
