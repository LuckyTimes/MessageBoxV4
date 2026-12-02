import { randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  describeCommittedStory,
  prepareStoryUpdate,
  reconcileStory,
  storyAudience,
  type StoryKey,
  type StoryUpdate,
} from '../domain/rich-content.js';
import {
  isLocalId,
  type StoryAuthority,
  type StoryMetadataStore,
  type StoryIngressResult,
  type StoryInScopeResult,
} from './rich-content.js';

const denied = { status: 'denied' } as const;

export class ApplyStoryEvent {
  constructor(
    private readonly authority: StoryAuthority,
    private readonly store: StoryMetadataStore,
    private readonly now: () => number,
  ) {}

  async execute(proof: unknown): Promise<StoryIngressResult> {
    const request = { operation: 'ingress', proof } as const;
    const result = await this.authority.withScope(request, (scope) =>
      this.applyInScope(scope, proof),
    );
    return { status: result?.status ?? 'denied' };
  }

  // The inbound workflow retains ownership of the inbox, checkpoint, and commit.
  applyInScope(scope: TransactionScope, proof: unknown): Promise<StoryInScopeResult> {
    return this.withPreparedUpdate(scope, proof, (key, update) =>
      this.store.apply(scope, key, (current) => reconcileStory(current, update, this.now())),
    );
  }

  // For committed readback the source must verify the new transaction and the exact event again.
  describeInScope(scope: TransactionScope, proof: unknown): Promise<StoryInScopeResult> {
    return this.withPreparedUpdate(scope, proof, async (key, update) => {
      const current = await this.store.findForReadback(scope, key);
      if (!current) return denied;
      return describeCommittedStory(current, update, this.now()) ?? denied;
    });
  }

  private async withPreparedUpdate(
    scope: TransactionScope,
    proof: unknown,
    work: (key: StoryKey, update: StoryUpdate) => Promise<StoryInScopeResult>,
  ): Promise<StoryInScopeResult> {
    const facts = await this.authority.ingress(scope, { operation: 'ingress', proof });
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
