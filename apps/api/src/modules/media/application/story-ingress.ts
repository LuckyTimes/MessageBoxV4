import { randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  describeCommittedStory,
  prepareStoryUpdate,
  reconcileStory,
  storyAudience,
  type StoryDisposition,
  type StoryEntry,
  type StoryKey,
  type StoryUpdate,
} from '../domain/rich-content.js';
import {
  isLocalId,
  type StoryAuthority,
  type StoryIngress,
  type StoryMetadataStore,
  type StoryIngressResult,
  type StoryInScopeResult,
} from './rich-content.js';

const denied = { status: 'denied' } as const;

type ResolveStory<Proof> = (scope: TransactionScope, proof: Proof) => Promise<StoryIngress | null>;

function isTerminal(status: StoryDisposition['status']): boolean {
  return status === 'expired' || status === 'protected' || status === 'revoked';
}

function withTerminalReceipt(
  current: (StoryEntry & { readonly persistedId?: string }) | null,
  update: StoryUpdate,
  result: StoryDisposition,
  prior?: StoryDisposition['media'],
): StoryDisposition {
  if (!current?.persistedId || update.state !== 'published' || !isTerminal(result.status))
    return result;
  const media = update.story.media;
  if (!media) return result;
  const { mediaId } = media;
  const id = current.persistedId;
  // A persisted tombstone settles a delayed source event without creating a downloadable job.
  if (current.state === result.status || (prior?.durableJobId === id && prior.mediaId === mediaId))
    return { status: result.status, media: { mediaId, durableJobId: id } };
  return result;
}

class StoryIngressParticipant<Proof> {
  constructor(
    private readonly resolve: ResolveStory<Proof>,
    private readonly store: StoryMetadataStore,
    private readonly now: () => number,
    private readonly confirmTerminalMedia = false,
  ) {}

  applyInScope(scope: TransactionScope, proof: Proof): Promise<StoryInScopeResult> {
    return this.withPreparedUpdate(scope, proof, async (key, update) => {
      const result = await this.store.apply(scope, key, (current) =>
        reconcileStory(current, update, this.now()),
      );
      if (
        !this.confirmTerminalMedia ||
        !isTerminal(result.status) ||
        update.state !== 'published' ||
        !update.story.media
      )
        return result;
      const current = await this.store.findForReadback(scope, key);
      return withTerminalReceipt(current, update, result);
    });
  }

  describeInScope(
    scope: TransactionScope,
    proof: Proof,
    prior?: StoryDisposition['media'],
  ): Promise<StoryInScopeResult> {
    return this.withPreparedUpdate(scope, proof, async (key, update) => {
      const current = await this.store.findForReadback(scope, key);
      if (!current) return denied;
      const result = describeCommittedStory(current, update, this.now());
      if (!result) return denied;
      return this.confirmTerminalMedia
        ? withTerminalReceipt(current, update, result, prior)
        : result;
    });
  }

  private async withPreparedUpdate(
    scope: TransactionScope,
    proof: Proof,
    work: (key: StoryKey, update: StoryUpdate) => Promise<StoryInScopeResult>,
  ): Promise<StoryInScopeResult> {
    const facts = await this.resolve(scope, proof);
    if (facts?.account.tenantId !== scope.tenantId) return denied;
    const { account, authorId, externalStoryId } = facts;
    if (
      !authorId ||
      !isLocalId(authorId) ||
      !externalStoryId ||
      !externalStoryId.isWellFormed() ||
      externalStoryId.includes('\0') ||
      Buffer.byteLength(externalStoryId) > 1024
    )
      return denied;
    const key = {
      tenantId: account.tenantId,
      accountId: account.accountId,
      authorId,
      externalStoryId,
    };
    const prepared = prepareStoryUpdate(randomUUID(), storyAudience(account, authorId), facts);
    if (prepared.status !== 'ready') return prepared;
    return work(key, prepared.update);
  }
}

export class ApplyStoryEvent {
  private readonly participant: StoryIngressParticipant<unknown>;
  private inboundBound = false;

  constructor(
    private readonly authority: StoryAuthority,
    private readonly store: StoryMetadataStore,
    private readonly now: () => number,
  ) {
    this.participant = new StoryIngressParticipant(
      (scope, proof) => authority.ingress(scope, { operation: 'ingress', proof }),
      store,
      now,
    );
  }

  // The trusted workflow resolves its opaque batch and current author again in each transaction.
  forInbound<Proof>(resolve: ResolveStory<Proof>): StoryIngressParticipant<Proof> {
    if (this.inboundBound) throw new Error('Story ingress workflow already bound');
    this.inboundBound = true;
    return new StoryIngressParticipant(resolve, this.store, this.now, true);
  }

  async execute(proof: unknown): Promise<StoryIngressResult> {
    const request = { operation: 'ingress', proof } as const;
    const result = await this.authority.withScope(request, (scope) =>
      this.applyInScope(scope, proof),
    );
    return { status: result?.status ?? 'denied' };
  }

  applyInScope(scope: TransactionScope, proof: unknown): Promise<StoryInScopeResult> {
    return this.participant.applyInScope(scope, proof);
  }

  describeInScope(scope: TransactionScope, proof: unknown): Promise<StoryInScopeResult> {
    return this.participant.describeInScope(scope, proof);
  }
}
