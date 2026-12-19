import { projectStory, type AuthorMetadata, type StoryMetadata } from './story-read-projection.js';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { LockKey, TransactionScope } from '#platform/database/transaction-scope';
import {
  isStoryActive,
  maxActiveStories,
  orderStories,
  sameStoryAccount,
  sameStoryAudience,
  storyAudience,
  storyAuthorName,
  storySupport,
  type StoryAccount,
  type StoryAudience,
  type StoryAuthor,
  type StoryChange,
  type StoryDirection,
  type StoryDisposition,
  type StoryEntry,
  type StoryObservation,
  type StoryKey,
  type StoryRecord,
  type StorySupport,
  type StoryWriteStatus,
} from '../domain/rich-content.js';

type RichContentTarget = Readonly<{
  proof: unknown;
  accountId: string;
  subjectId: string;
  conversationId: string;
  participantId?: string;
}>;
export type StoryReadRequest = RichContentTarget &
  (Readonly<{ operation: 'list' }> | Readonly<{ operation: 'open'; storyId: string }>);
export type AvatarReadRequest = RichContentTarget & Readonly<{ operation: 'avatar' }>;
export type StoryIngressRequest = Readonly<{ operation: 'ingress'; proof: unknown }>;

export type StoryReadAccess = Readonly<{
  account: StoryAccount;
  actorId: string;
  authorizationRevision: string;
  restrictedSubjectId: string | null;
  subjectId: string;
  conversationId: string;
  dialogGeneration: number;
  chatKind: 'direct' | 'group' | 'channel' | 'unknown';
  author: StoryAuthor | null;
  direction: StoryDirection;
  capability: StorySupport;
}>;

export type StoryIngress = StoryObservation &
  Readonly<{ authorId: string | null; externalStoryId: string }>;

export type RichContentRequest = StoryReadRequest | AvatarReadRequest | StoryIngressRequest;

/** The workflow supplies current Access, Messaging, and Connections facts under the given fences.
 * The ingress proof binds the exact accepted native event and canonical author.
 * The read capability is for the requested operation and current runtime binding. */
export abstract class CurrentRichContentSource {
  abstract transaction(request: RichContentRequest): Promise<TransactionRequest | null>;
  abstract read(
    scope: TransactionScope,
    request: StoryReadRequest | AvatarReadRequest,
  ): Promise<StoryReadAccess | null>;
  abstract ingress(
    scope: TransactionScope,
    request: StoryIngressRequest,
  ): Promise<StoryIngress | null>;
}

export type RichContentReadRequest = StoryReadRequest | AvatarReadRequest;

export interface RichContentReadSource {
  transaction(request: RichContentReadRequest): TransactionRequest | null;
  read(scope: TransactionScope, request: RichContentReadRequest): Promise<StoryReadAccess | null>;
}

export abstract class RichContentReadRegistration {
  abstract registerReader(reader: RichContentReadSource): void;
}

export abstract class StoryAuthority {
  publish?(
    request: StoryReadRequest,
    check: (scope: TransactionScope) => Promise<boolean>,
    write: () => void,
  ): Promise<boolean>;
  // Hold current D13 authority and the common Media author fence until the callback returns.
  // Reads share the fence and ingress takes it exclusively to order publication and revocation.
  abstract withScope<T>(
    request: StoryReadRequest | StoryIngressRequest,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T | null>;
  // Resolve current membership, role, account, dialog and operation scope. The revision includes
  // the session/ACL and integration lineage. Resolve authors by exact owner proof, never by hints.
  abstract read(
    scope: TransactionScope,
    request: StoryReadRequest,
  ): Promise<StoryReadAccess | null>;
  // Verify the owning issuer, whole event and canonical account-local author, including PN/LID proof.
  abstract ingress(
    scope: TransactionScope,
    request: StoryIngressRequest,
  ): Promise<StoryIngress | null>;
}

export function storyAuthorLock(
  { tenantId, accountId, authorId }: Pick<StoryAudience, 'tenantId' | 'accountId' | 'authorId'>,
  mode: LockKey['mode'],
): LockKey {
  return {
    rank: 40,
    namespace: 'media-story-author',
    tenantId,
    resourceId: accountId.toLowerCase() + '/' + authorId.toLowerCase(),
    mode,
  };
}

export type StorySelection = Readonly<{
  audience: StoryAudience;
  storyId: string | null;
  at: number;
  limit: number;
  before?: StoryPosition;
}>;

export type StoryPosition = Readonly<{ publishedAt: string; id: string }>;
export type StorySelectionRecord = StoryRecord & Readonly<{ publishedKey: string }>;
export abstract class StoryMetadataStore {
  // The Media adapter applies audience, active window, ordering and limit before returning rows.
  abstract selectActive(
    scope: TransactionScope,
    selection: StorySelection,
  ): Promise<readonly StoryRecord[]>;
  // Read, transition and persist in one fenced transaction. Keep terminal entries across replay.
  abstract apply(
    scope: TransactionScope,
    key: StoryKey,
    decide: (current: StoryEntry | null) => StoryChange,
  ): Promise<StoryDisposition>;
  abstract findForReadback(
    scope: TransactionScope,
    key: StoryKey,
  ): Promise<(StoryEntry & { readonly persistedId?: string }) | null>;
}

type Blocked = Exclude<StorySupport, 'supported'> | 'denied';
export type StoryReadResult =
  | Readonly<{ status: Blocked }>
  | Readonly<{
      status: 'complete';
      author: AuthorMetadata | null;
      stories: readonly StoryMetadata[];
    }>
  | Readonly<{ status: 'available'; author: AuthorMetadata; story: StoryMetadata }>;
export type StoryIngressResult = Readonly<{ status: Blocked | StoryWriteStatus }>;
export type StoryInScopeResult = StoryDisposition | Readonly<{ status: Blocked }>;

const denied = { status: 'denied' } as const;
const unknown = { status: 'unknown' } as const;

export function isLocalId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(id);
}

export function matchesRichContentRequest(
  scope: TransactionScope,
  request: RichContentTarget,
  access: StoryReadAccess,
): boolean {
  return (
    scope.tenantId === access.account.tenantId &&
    request.accountId === access.account.accountId &&
    request.subjectId === access.subjectId &&
    request.conversationId === access.conversationId &&
    (access.restrictedSubjectId === null || access.restrictedSubjectId === request.subjectId)
  );
}

export function sameRichContentContext(before: StoryReadAccess, fresh: StoryReadAccess): boolean {
  return (
    sameStoryAccount(before.account, fresh.account) &&
    before.actorId === fresh.actorId &&
    before.authorizationRevision === fresh.authorizationRevision &&
    before.restrictedSubjectId === fresh.restrictedSubjectId &&
    before.subjectId === fresh.subjectId &&
    before.conversationId === fresh.conversationId &&
    before.dialogGeneration === fresh.dialogGeneration &&
    before.chatKind === fresh.chatKind
  );
}

export function eligibleRichContentAuthor(
  access: StoryReadAccess,
  request: RichContentTarget,
): StoryAuthor | null {
  const author = access.author;
  if (!author || !isLocalId(author.id)) return null;
  return request.participantId === undefined || request.participantId === author.id ? author : null;
}

export function matchesSelection(
  story: StoryRecord,
  selection: StorySelection,
  at: number,
): boolean {
  return (
    isLocalId(story.id) &&
    sameStoryAudience(selection.audience, story.audience) &&
    (selection.storyId === null || selection.storyId === story.id) &&
    isStoryActive(story, selection.at) &&
    isStoryActive(story, at)
  );
}

export class ReadStoryMetadata {
  constructor(
    private readonly authority: StoryAuthority,
    private readonly store: StoryMetadataStore,
    private readonly now: () => number,
  ) {}

  async execute(request: StoryReadRequest): Promise<StoryReadResult> {
    const target = Object.freeze({ ...request });
    if (target.operation === 'open' && !isLocalId(target.storyId)) return denied;
    const result = await this.authority.withScope(target, (scope) => this.read(scope, target));
    if (!result) return denied;
    if (result.status !== 'available' && result.status !== 'complete') return result;

    // The transaction can finish after the expiry check inside the locked read.
    const at = this.now();
    const stillActive = (story: StoryMetadata) => at < Date.parse(story.expires_at);
    if (result.status === 'available') return stillActive(result.story) ? result : denied;
    return { ...result, stories: result.stories.filter(stillActive) };
  }

  async publishOne(
    target: Extract<StoryReadRequest, { operation: 'open' }>,
    write: (result: Extract<StoryReadResult, { status: 'available' }>) => void,
  ): Promise<boolean> {
    const request = Object.freeze({ ...target });
    if (!isLocalId(request.storyId) || !this.authority.publish) return false;
    let available: Extract<StoryReadResult, { status: 'available' }> | undefined;
    let written = false;
    await this.authority.publish(
      request,
      async (scope) => {
        const result = await this.read(scope, request);
        if (result.status !== 'available') return false;
        available = result;
        return true;
      },
      () => {
        if (available && this.now() < Date.parse(available.story.expires_at)) {
          write(available);
          written = true;
        }
      },
    );
    return written;
  }

  private async read(scope: TransactionScope, request: StoryReadRequest): Promise<StoryReadResult> {
    const access = await this.authority.read(scope, request);
    if (!access || !matchesRichContentRequest(scope, request, access)) return denied;

    if (access.chatKind !== 'direct') return this.nonPersonal(access, request);
    const author = eligibleRichContentAuthor(access, request);
    if (!author) return denied;
    const capability = storySupport(access.account.provider, access.direction, access.capability);
    if (capability !== 'supported') return { status: capability };

    const before = { ...access, account: { ...access.account } };
    const selection = {
      audience: storyAudience(access.account, author.id),
      storyId: request.operation === 'list' ? null : request.storyId,
      at: this.now(),
      limit: request.operation === 'list' ? maxActiveStories : 1,
    };
    const records = await this.store.selectActive(scope, selection);
    return this.publish({ scope, request, access: before, selection }, records);
  }

  private nonPersonal(access: StoryReadAccess, request: StoryReadRequest): StoryReadResult {
    if (request.operation === 'open') return denied;
    const capability = storySupport(access.account.provider, access.direction, access.capability);
    if (capability !== 'supported') return { status: capability };
    if (access.chatKind === 'unknown') return unknown;
    return access.chatKind === 'group' && request.participantId === undefined
      ? { status: 'complete', author: null, stories: [] }
      : { status: 'unsupported' };
  }

  private async publish(
    read: Readonly<{
      scope: TransactionScope;
      request: StoryReadRequest;
      access: StoryReadAccess;
      selection: StorySelection;
    }>,
    records: readonly StoryRecord[],
  ): Promise<StoryReadResult> {
    const { scope, request, access, selection } = read;
    const current = await this.authority.read(scope, request);
    if (!current || !matchesRichContentRequest(scope, request, current)) return denied;
    if (!sameRichContentContext(access, current)) return denied;
    const capability = storySupport(
      current.account.provider,
      current.direction,
      current.capability,
    );
    if (capability !== 'supported') return { status: capability };
    const author = eligibleRichContentAuthor(current, request);
    if (author?.id !== selection.audience.authorId) return denied;
    if (records.length > selection.limit) return unknown;

    const at = this.now();
    const stories = records
      .filter((story) => matchesSelection(story, selection, at))
      .sort(orderStories)
      .map(projectStory);
    const projectedAuthor = { id: author.id, display_name: storyAuthorName(author.displayName) };
    if (request.operation === 'list')
      return { status: 'complete', author: projectedAuthor, stories };
    const story = stories[0];
    return story ? { status: 'available', author: projectedAuthor, story } : denied;
  }
}
