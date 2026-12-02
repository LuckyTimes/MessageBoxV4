import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  eligibleRichContentAuthor,
  matchesRichContentRequest,
  sameRichContentContext,
  type AvatarReadRequest,
  type StoryReadAccess,
} from './rich-content.js';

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

  constructor(private readonly authority: AvatarAuthority) {}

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

  async publish(pass: object, write: () => void): Promise<boolean> {
    const issued = this.reads.get(pass);
    if (!issued) return false;
    this.reads.delete(pass);
    const { request, access } = issued;
    return this.authority.publish(
      request,
      async (scope) => {
        const current = await this.allowed(scope, request);
        return (
          current !== null &&
          sameRichContentContext(access, current) &&
          current.author?.id === access.author?.id
        );
      },
      write,
    );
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
