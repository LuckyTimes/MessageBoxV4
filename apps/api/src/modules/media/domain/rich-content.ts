export const maxActiveStories = 100;
const storyDayMs = 24 * 60 * 60 * 1000;
const lastWireTimestamp = 253_402_300_799_999;
const maxStoryTextLength = 4096;
const maxAuthorNameLength = 128;

export type StoryProvider = 'whatsapp' | 'telegram' | 'max';
export type StoryDirection = 'incoming' | 'outgoing' | 'unknown';
export type StorySupport = 'supported' | 'unsupported' | 'partial' | 'unknown';
export type StoryAccount = Readonly<{
  tenantId: string;
  accountId: string;
  provider: StoryProvider;
  accountGeneration: number;
  configVersion: number;
  resourceRevision: number;
}>;

export type StoryAudience = Readonly<{
  tenantId: string;
  accountId: string;
  accountGeneration: number;
  authorId: string;
}>;
export type StoryKey = Omit<StoryAudience, 'accountGeneration'> &
  Readonly<{ externalStoryId: string }>;
export type StoryAuthor = Readonly<{ id: string; displayName: string | null }>;

export type StoryContent =
  | Readonly<{ kind: 'text'; text: string }>
  | Readonly<{ kind: 'image' | 'video'; caption: string | null }>;
export type StoryEvent =
  | Readonly<{
      action: 'publish';
      privacy: 'plain' | 'protected' | 'unknown';
      publishedAt: number;
      providerExpiresAt: number;
      content: StoryContent | Readonly<{ kind: 'unsupported' }>;
    }>
  | Readonly<{ action: 'revoke' }>;

export type StoryMediaDescriptor = Readonly<{
  mediaId: string;
  mime: string;
  size: number;
  retryAt: number | null;
}>;

export type StoryObservation = Readonly<{
  account: StoryAccount;
  direction: StoryDirection;
  capability: StorySupport;
  event: StoryEvent;
  media?: StoryMediaDescriptor;
}>;

type StoryLifetime = Readonly<{
  publishedAt: number;
  providerExpiresAt: number;
  expiresAt: number;
}>;
export type StoryRecord = Readonly<{
  id: string;
  audience: StoryAudience;
  lifetime: StoryLifetime;
  content: StoryContent;
  media?: StoryMediaDescriptor;
}>;

export type StoryUpdate =
  | Readonly<{ state: 'published'; story: StoryRecord }>
  | Readonly<{ state: 'revoked' | 'protected' }>;
export type StoryEntry = StoryUpdate | Readonly<{ state: 'expired'; lifetime: StoryLifetime }>;
export type StoryWriteStatus =
  'created' | 'replayed' | 'conflict' | 'revoked' | 'protected' | 'expired';
export type StoryChange = Readonly<{ status: StoryWriteStatus; replacement?: StoryEntry }>;
export type StoryDisposition = Readonly<{
  status: StoryWriteStatus;
  media?: Readonly<{ mediaId: string; durableJobId: string }>;
}>;

export function storyDisposition(
  change: StoryChange,
  current: StoryEntry | null,
): StoryDisposition {
  const { status } = change;
  const stored = change.replacement ?? current;
  if (
    (status !== 'created' && status !== 'replayed') ||
    stored?.state !== 'published' ||
    !stored.story.media
  )
    return { status };
  return { status, media: { mediaId: stored.story.media.mediaId, durableJobId: stored.story.id } };
}

export function storySupport(
  provider: StoryProvider,
  direction: StoryDirection,
  observed: StorySupport,
): StorySupport {
  if (provider === 'telegram') return 'unsupported';
  if (provider !== 'whatsapp' || direction === 'unknown')
    return observed === 'unsupported' ? 'unsupported' : 'unknown';
  return direction === 'incoming' ? observed : 'unsupported';
}

export function sameStoryAccount(left: StoryAccount, right: StoryAccount): boolean {
  return (
    left.tenantId === right.tenantId &&
    left.accountId === right.accountId &&
    left.provider === right.provider &&
    left.accountGeneration === right.accountGeneration &&
    left.configVersion === right.configVersion &&
    left.resourceRevision === right.resourceRevision
  );
}

export function storyAudience(account: StoryAccount, authorId: string): StoryAudience {
  return {
    tenantId: account.tenantId,
    accountId: account.accountId,
    accountGeneration: account.accountGeneration,
    authorId,
  };
}

export function sameStoryAudience(left: StoryAudience, right: StoryAudience): boolean {
  return (
    left.tenantId === right.tenantId &&
    left.accountId === right.accountId &&
    left.accountGeneration === right.accountGeneration &&
    left.authorId === right.authorId
  );
}

function isDisplayText(value: string, max: number): boolean {
  return (
    typeof value === 'string' &&
    value.length <= max &&
    value.trim().length !== 0 &&
    !/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(value.replace(/[\r\n\t]/gu, '')) &&
    !/<\s*(?:[a-z!?]|\/)|\/\/|(?:blob|data|file|javascript|vbscript):|\bwww\./iu.test(value)
  );
}

export function storyAuthorName(name: string | null): string | null {
  return name !== null && isDisplayText(name, maxAuthorNameLength) ? name : null;
}

function displayContent(content: StoryContent): StoryContent | null {
  switch (content.kind) {
    case 'text':
      return isDisplayText(content.text, maxStoryTextLength)
        ? { kind: 'text', text: content.text }
        : null;
    case 'image':
    case 'video':
      if (content.caption !== null && !isDisplayText(content.caption, maxStoryTextLength))
        return null;
      return { kind: content.kind, caption: content.caption };
    default:
      return null;
  }
}

function isStoryTimestamp(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= lastWireTimestamp;
}

function createStoryRecord(
  id: string,
  audience: StoryAudience,
  event: Extract<StoryEvent, { action: 'publish' }>,
  media: StoryMediaDescriptor | undefined,
): StoryRecord | null {
  const { publishedAt, providerExpiresAt } = event;
  if (!isStoryTimestamp(publishedAt) || !isStoryTimestamp(providerExpiresAt)) return null;
  if (providerExpiresAt <= publishedAt || event.content.kind === 'unsupported') return null;
  const content = displayContent(event.content);
  if (!content || (media && !validStoryMedia(content, media))) return null;
  const expiresAt = Math.min(providerExpiresAt, publishedAt + storyDayMs);
  return {
    id,
    audience,
    lifetime: { publishedAt, providerExpiresAt, expiresAt },
    content,
    ...(media
      ? {
          media: {
            mediaId: media.mediaId,
            mime: media.mime,
            size: media.size,
            retryAt: media.retryAt,
          },
        }
      : {}),
  };
}

const storyImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);

function validStoryMedia(content: StoryContent, media: StoryMediaDescriptor): boolean {
  const { mediaId, mime, size, retryAt } = media;
  const matchesKind =
    content.kind === 'image'
      ? storyImageMimes.has(mime)
      : content.kind === 'video' && mime === 'video/mp4';
  if (!matchesKind || !Number.isSafeInteger(size) || size < 1 || size > 52_428_800) return false;
  return validMediaId(mediaId) && (retryAt === null || isStoryTimestamp(retryAt));
}

function validMediaId(mediaId: string): boolean {
  return (
    mediaId.length > 0 &&
    mediaId.length <= 1024 &&
    mediaId.isWellFormed() &&
    !mediaId.includes('\0')
  );
}

export function isStoryActive(story: StoryRecord, at: number): boolean {
  return story.lifetime.publishedAt <= at && at < story.lifetime.expiresAt;
}

export function orderStories(left: StoryRecord, right: StoryRecord): number {
  return right.lifetime.publishedAt - left.lifetime.publishedAt || right.id.localeCompare(left.id);
}

function sameContent(left: StoryContent, right: StoryContent): boolean {
  if (left.kind === 'text') return right.kind === 'text' && left.text === right.text;
  return right.kind === left.kind && left.caption === right.caption;
}

function samePublication(left: StoryRecord, right: StoryRecord): boolean {
  return (
    sameStoryAudience(left.audience, right.audience) &&
    left.lifetime.publishedAt === right.lifetime.publishedAt &&
    left.lifetime.providerExpiresAt === right.lifetime.providerExpiresAt &&
    sameContent(left.content, right.content) &&
    sameStoryMedia(left.media, right.media)
  );
}

function sameStoryMedia(
  left: StoryMediaDescriptor | undefined,
  right: StoryMediaDescriptor | undefined,
): boolean {
  if (!left || !right) return left === right;
  return (
    left.mediaId === right.mediaId &&
    left.mime === right.mime &&
    left.size === right.size &&
    left.retryAt === right.retryAt
  );
}

function expire(story: StoryRecord): StoryChange {
  return { status: 'expired', replacement: { state: 'expired', lifetime: story.lifetime } };
}

function closeStory(current: StoryEntry | null, state: 'revoked' | 'protected'): StoryChange {
  return current?.state === state ? { status: state } : { status: state, replacement: { state } };
}

type PreparedStoryUpdate =
  | Readonly<{ status: 'ready'; update: StoryUpdate }>
  | Readonly<{ status: Exclude<StorySupport, 'supported'> }>;

function terminalUpdate(event: StoryEvent): StoryUpdate | null {
  if (event.action === 'revoke') return { state: 'revoked' };
  return event.privacy === 'protected' ? { state: 'protected' } : null;
}

export function prepareStoryUpdate(
  id: string,
  audience: StoryAudience,
  observation: StoryObservation,
): PreparedStoryUpdate {
  const { account, direction, capability, event } = observation;
  if (account.provider === 'whatsapp' && direction === 'incoming') {
    const terminal = terminalUpdate(event);
    if (terminal) return { status: 'ready', update: terminal };
  }

  const support = storySupport(account.provider, direction, capability);
  if (support !== 'supported') return { status: support };
  if (event.action !== 'publish' || event.privacy !== 'plain') return { status: 'unknown' };
  const story = createStoryRecord(id, audience, event, observation.media);
  return story
    ? { status: 'ready', update: { state: 'published', story } }
    : { status: 'unsupported' };
}

function reconcilePublication(
  current: StoryEntry | null,
  publication: Extract<StoryUpdate, { state: 'published' }>,
  now: number,
): StoryChange {
  if (!current) {
    return publication.story.lifetime.expiresAt <= now
      ? expire(publication.story)
      : { status: 'created', replacement: publication };
  }
  if (current.state !== 'published') return { status: current.state };
  if (current.story.lifetime.expiresAt <= now) return expire(current.story);
  return { status: samePublication(current.story, publication.story) ? 'replayed' : 'conflict' };
}

export function reconcileStory(
  current: StoryEntry | null,
  update: StoryUpdate,
  now: number,
): StoryChange {
  if (update.state === 'published') return reconcilePublication(current, update, now);
  if (current?.state === 'revoked') return { status: 'revoked' };
  return closeStory(current, update.state);
}

export function describeCommittedStory(
  current: StoryEntry,
  update: StoryUpdate,
  now: number,
): StoryDisposition | null {
  if (current.state === 'published' && update.state === 'published') {
    if (!samePublication(current.story, update.story)) return { status: 'conflict' };
    const status = current.story.lifetime.expiresAt <= now ? 'expired' : 'replayed';
    return storyDisposition({ status }, current);
  }
  const change = reconcileStory(current, update, now);
  return change.replacement ? null : storyDisposition(change, current);
}
