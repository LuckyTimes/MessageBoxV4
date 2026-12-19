import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  ProviderInboundFacade,
  type InboundBatch,
  type InboundOrigin,
  type InboxDisposition,
  type NativeInboundEnvelope,
} from '#modules/connections';
import {
  ApplyStoryEvent,
  storyAuthorLock,
  type StoryIngress,
  type StoryInScopeResult,
} from '#modules/media';
import type { LockPlan, TransactionScope } from '#platform/database/transaction-scope';
import type { InboundWork } from '../application/inbound-ingest.repository.js';
import {
  InboundIdentityConflictError,
  InboundStoryMediaUnavailableError,
} from '../domain/inbound-ingest.js';
import { ignored, sameInbound } from './inbound-identity.js';
import { InboundStore } from './inbound-store.js';
import { conversations } from './persistence/conversations.table.js';
import { subjects } from './persistence/subjects.table.js';

type Story = Extract<NativeInboundEnvelope, { kind: 'contact_story' }>;
type Proof = Readonly<{ batch: InboundBatch; event: Story; authorId: string }>;
type Phase = Readonly<{ mode: 'persist' | 'readback'; stored?: InboxDisposition['media'] }>;
const storyProfile = 'v3:c5148946340d06c9549ea3a539daab723c88fad5:whatsapp';

function mediaCreate(event: Story): boolean {
  return event.payload.action === 'create' && event.payload.content.kind !== 'text';
}

function storyPeers(author: string, aliases: readonly string[] = []): readonly string[] | null {
  if (
    !/^[0-9]+@s\.whatsapp\.net$/u.test(author) ||
    author.length > 1024 ||
    aliases.length > 1 ||
    !aliases.every((peer) => /^[0-9]+@lid$/u.test(peer))
  )
    return null;
  return [author, ...aliases];
}

const committedStatuses = new Set<StoryInScopeResult['status']>([
  'created',
  'replayed',
  'expired',
  'protected',
  'revoked',
]);

function storyReceipts(result: StoryInScopeResult, event: Story): InboxDisposition['media'] | null {
  if (result.status === 'conflict') throw new InboundIdentityConflictError();
  if (!committedStatuses.has(result.status)) throw new InboundStoryMediaUnavailableError();
  if ('media' in result && result.media) return [result.media];
  return mediaCreate(event) ? null : [];
}

function observation(origin: InboundOrigin, authorId: string, story: Story): StoryIngress {
  const account = {
    tenantId: origin.tenantId,
    accountId: origin.accountId,
    provider: origin.provider,
    accountGeneration: origin.accountGeneration,
    configVersion: origin.configVersion,
    resourceRevision: origin.resourceRevision,
  };
  const payload = story.payload;
  // The account-local WA journal emits contact_story only for live, privacy-filtered events.
  const source = {
    account,
    authorId,
    externalStoryId: payload.external_story_id,
    direction: 'incoming',
    capability: 'supported',
  } as const;
  if (payload.action === 'revoke') return { ...source, event: { action: 'revoke' } };
  const event = {
    action: 'publish',
    privacy: 'plain',
    publishedAt: Date.parse(payload.published_at),
    providerExpiresAt: Date.parse(payload.expires_at),
  } as const;
  const content = payload.content;
  if (content.kind === 'text') return { ...source, event: { ...event, content } };
  const { media } = content;
  return {
    ...source,
    event: { ...event, content: { kind: content.kind, caption: content.text ?? null } },
    media: {
      mediaId: media.media_id,
      mime: media.mime_type,
      size: media.size,
      retryAt: media.retry_at ? Date.parse(media.retry_at) : null,
    },
  };
}

@Injectable()
export class InboundStories {
  private readonly participant;

  constructor(
    private readonly store: InboundStore,
    private readonly provider: ProviderInboundFacade,
    media: ApplyStoryEvent,
  ) {
    this.participant = media.forInbound<Proof>((scope, proof) => this.resolve(scope, proof));
  }

  private async author(scope: TransactionScope, origin: InboundOrigin, story: Story) {
    const { author, author_aliases: aliases } = story.payload;
    if (
      origin.provider !== 'whatsapp' ||
      origin.profile !== storyProfile ||
      story.account_id !== origin.nativeAccountId ||
      author.messenger !== origin.provider ||
      scope.tenantId !== origin.tenantId
    )
      throw new InboundIdentityConflictError();
    // Only the accepted native event supplies aliases. Never match a phone, display name or username.
    const peers = storyPeers(author.external_peer_id, aliases);
    if (!peers) return null;
    const rows = await this.store
      .connection(scope, origin.accountId)
      .selectDistinct({ id: conversations.subjectId })
      .from(conversations)
      .innerJoin(
        subjects,
        and(
          eq(subjects.tenantId, conversations.tenantId),
          eq(subjects.id, conversations.subjectId),
        ),
      )
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.accountId, origin.accountId),
          eq(conversations.kind, 'direct'),
          isNull(subjects.archivedAt),
          inArray(conversations.externalId, peers),
          sql`${conversations.identity}->>'messenger' = 'whatsapp'`,
          inArray(sql<string>`${conversations.identity}->>'external_peer_id'`, peers),
        ),
      )
      .limit(2);
    return rows.length === 1 ? (rows[0]?.id ?? null) : null;
  }

  async plan(
    scope: TransactionScope,
    origin: InboundOrigin,
    event: Story,
  ): Promise<Readonly<{ authorId: string; locks: LockPlan }> | null> {
    if (ignored(event, origin)) return null;
    const id = await this.author(scope, origin, event);
    if (!id) return null;
    return {
      authorId: id,
      locks: [
        {
          rank: 30,
          namespace: 'messaging-subject',
          tenantId: scope.tenantId,
          resourceId: id,
          mode: 'exclusive',
        },
        storyAuthorLock(
          { tenantId: scope.tenantId, accountId: origin.accountId, authorId: id },
          'exclusive',
        ),
      ],
    };
  }

  private async resolve(
    scope: TransactionScope,
    { batch, event, authorId }: Proof,
  ): Promise<StoryIngress | null> {
    const page = this.provider.describe(batch);
    const accepted = page.page.items.find((item) => item.event_id === event.event_id);
    if (
      accepted?.kind !== 'contact_story' ||
      !sameInbound(accepted, event) ||
      ignored(accepted, page.origin)
    )
      throw new InboundIdentityConflictError();
    const id = await this.author(scope, page.origin, accepted);
    if (id !== authorId) return null;
    this.store.subject(scope, id);
    return observation(page.origin, id, accepted);
  }

  async record(
    scope: TransactionScope,
    work: InboundWork,
    event: Story,
    phase: Phase,
  ): Promise<InboxDisposition['media']> {
    const authorId = work.storyAuthors?.get(event.event_id);
    if (!work.batch || !authorId) throw new InboundStoryMediaUnavailableError();
    const proof = { batch: work.batch, event, authorId };
    const prior = phase.stored?.[0];
    const result =
      phase.mode === 'persist'
        ? await this.participant.applyInScope(scope, proof)
        : await this.participant.describeInScope(scope, proof, prior);
    const receipts = storyReceipts(result, event);
    if (receipts) return receipts;
    if (phase.mode === 'persist' && prior) {
      const confirmed = await this.participant.describeInScope(scope, proof, prior);
      const stored = storyReceipts(confirmed, event);
      if (stored) return stored;
    }
    throw new InboundStoryMediaUnavailableError();
  }
}
