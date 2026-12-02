import { createHash } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AttachmentStorageUnavailableError,
  AttachmentUnavailableError,
} from '../domain/attachments.js';
import type {
  MediaDeliveryRepresentation,
  PreparedMediaDelivery,
} from '../domain/media-delivery.js';
import {
  isStoryActive,
  sameStoryAudience,
  storyAudience,
  storySupport,
  type StoryAudience,
  type StoryMediaDescriptor,
  type StoryRecord,
} from '../domain/rich-content.js';
import {
  eligibleRichContentAuthor,
  isLocalId,
  matchesRichContentRequest,
  sameRichContentContext,
  type StoryAuthority,
  type StoryReadAccess,
  type StoryReadRequest,
} from './rich-content.js';

type OpenStory = Extract<StoryReadRequest, { operation: 'open' }>;

interface StoryMediaAuthority extends Pick<StoryAuthority, 'read' | 'withScope'> {
  publish(
    request: OpenStory,
    check: (scope: TransactionScope) => Promise<boolean>,
    write: () => void,
  ): Promise<boolean>;
}

interface StoryMediaStore {
  findActiveMedia(
    scope: TransactionScope,
    selection: Readonly<{ audience: StoryAudience; storyId: string; at: number }>,
  ): Promise<StoryRecord | null>;
}
type MediaStory = StoryRecord & Readonly<{ media: StoryMediaDescriptor }>;
type StoryMediaAccess = Readonly<{ context: StoryReadAccess; story: MediaStory }>;
type StoryMediaRead = Readonly<{
  account: StoryReadAccess['account'];
  authorId: string;
  storyId: string;
  descriptor: StoryMediaDescriptor;
}>;
type ReadPrivateMedia = (read: StoryMediaRead, signal: AbortSignal) => Promise<Uint8Array | null>;
type OpenStoryMedia = Readonly<{
  request: OpenStory;
  read: ReadPrivateMedia;
  range: string | undefined;
  signal: AbortSignal;
}>;
type ActiveStoryMedia = Readonly<{
  content: PreparedMediaDelivery;
  publish: (write: () => void) => Promise<void>;
}>;

const maxStoryMediaBytes = 52_428_800;

const fileExtensions = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['video/mp4', 'mp4'],
]);

export class ReadStoryMedia {
  constructor(
    private readonly authority: StoryMediaAuthority,
    private readonly store: StoryMediaStore,
    private readonly representation: MediaDeliveryRepresentation,
    private readonly now: () => number,
  ) {}

  async open(input: OpenStoryMedia): Promise<ActiveStoryMedia> {
    input.signal.throwIfAborted();
    const request = Object.freeze({ ...input.request });
    if (!isLocalId(request.storyId)) throw new AttachmentUnavailableError();
    const access = await this.authority.withScope(request, (scope) => this.find(scope, request));
    if (!access || !isStoryActive(access.story, this.now())) throw new AttachmentUnavailableError();

    if (!canFetch(access.story.media, this.now())) throw new AttachmentStorageUnavailableError();

    const result = await this.fetch(input, access);
    const current = await this.authority.withScope(request, (scope) =>
      this.current(scope, request, access),
    );
    input.signal.throwIfAborted();
    if (!current || !isStoryActive(access.story, this.now()))
      throw new AttachmentUnavailableError();
    if (result === 'failed') throw new AttachmentStorageUnavailableError();
    if (result === null) throw new AttachmentUnavailableError();

    return {
      content: this.prepare(access.story, result, input.range),
      publish: (write) => this.publish(request, access, input.signal, write),
    };
  }

  private async find(
    scope: TransactionScope,
    request: OpenStory,
  ): Promise<StoryMediaAccess | null> {
    const context = await this.readContext(scope, request);
    const author = context && eligibleRichContentAuthor(context, request);
    if (!context || !author) return null;
    const audience = storyAudience(context.account, author.id);
    const story = await this.store.findActiveMedia(scope, {
      audience,
      storyId: request.storyId,
      at: this.now(),
    });
    if (
      !story?.media ||
      story.id !== request.storyId ||
      !sameStoryAudience(story.audience, audience)
    )
      return null;
    if (!isStoryActive(story, this.now())) return null;
    return { context, story: { ...story, media: story.media } };
  }

  private async readContext(
    scope: TransactionScope,
    request: OpenStory,
  ): Promise<StoryReadAccess | null> {
    const current = await this.authority.read(scope, request);
    if (current?.chatKind !== 'direct' || !matchesRichContentRequest(scope, request, current))
      return null;
    const support = storySupport(current.account.provider, current.direction, current.capability);
    return support === 'supported' ? structuredClone(current) : null;
  }

  private async current(
    scope: TransactionScope,
    request: OpenStory,
    before: StoryMediaAccess,
  ): Promise<boolean> {
    const fresh = await this.find(scope, request);
    return (
      fresh !== null &&
      sameRichContentContext(before.context, fresh.context) &&
      sameStoryAudience(before.story.audience, fresh.story.audience) &&
      sameMedia(before.story, fresh.story)
    );
  }

  private async fetch(
    { read, signal }: OpenStoryMedia,
    { context, story }: StoryMediaAccess,
  ): Promise<Uint8Array | 'failed' | null> {
    signal.throwIfAborted();
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(5000)]);
    const privateTarget = {
      account: { ...context.account },
      authorId: story.audience.authorId,
      storyId: story.id,
      descriptor: { ...story.media },
    };
    try {
      return await readBounded(read, privateTarget, deadline);
    } catch {
      signal.throwIfAborted();
      return 'failed';
    }
  }

  private prepare(
    story: MediaStory,
    bytes: Uint8Array,
    range: string | undefined,
  ): PreparedMediaDelivery {
    const { mime, size } = story.media;
    const extension = fileExtensions.get(mime);
    if (bytes.byteLength !== size || !extension) throw new AttachmentStorageUnavailableError();

    const content = {
      id: story.id,
      filename: 'story.' + extension,
      mime,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes,
    };
    const detected = this.representation.prepare(content, undefined);
    if (detected.mime !== mime || detected.disposition !== 'inline')
      throw new AttachmentStorageUnavailableError();
    return range === undefined ? detected : this.representation.prepare(content, range);
  }

  private async publish(
    request: OpenStory,
    access: StoryMediaAccess,
    signal: AbortSignal,
    write: () => void,
  ): Promise<void> {
    signal.throwIfAborted();
    const published = await this.authority.publish(
      request,
      (scope) => this.current(scope, request, access),
      () => {
        signal.throwIfAborted();
        if (!isStoryActive(access.story, this.now())) throw new AttachmentUnavailableError();
        write();
      },
    );
    if (!published) throw new AttachmentUnavailableError();
  }
}

function canFetch({ size, mime, retryAt }: StoryMediaDescriptor, at: number): boolean {
  return (
    Number.isSafeInteger(size) &&
    size > 0 &&
    size <= maxStoryMediaBytes &&
    fileExtensions.has(mime) &&
    (retryAt === null || retryAt <= at)
  );
}

function sameMedia(left: MediaStory, right: MediaStory): boolean {
  return (
    left.lifetime.publishedAt === right.lifetime.publishedAt &&
    left.lifetime.expiresAt === right.lifetime.expiresAt &&
    left.media.mediaId === right.media.mediaId &&
    left.media.mime === right.media.mime &&
    left.media.size === right.media.size &&
    left.media.retryAt === right.media.retryAt
  );
}

async function readBounded(
  read: ReadPrivateMedia,
  target: StoryMediaRead,
  signal: AbortSignal,
): Promise<Uint8Array | null> {
  const expectedSize = target.descriptor.size;
  const { promise, reject } = Promise.withResolvers<never>();
  const onAbort = () => {
    reject(signal.reason);
  };
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    signal.throwIfAborted();
    const bytes = await Promise.race([read(target, signal), promise]);
    if (bytes === null) return null;
    if (bytes.byteLength !== expectedSize) throw new AttachmentStorageUnavailableError();
    return Uint8Array.from(bytes);
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}
