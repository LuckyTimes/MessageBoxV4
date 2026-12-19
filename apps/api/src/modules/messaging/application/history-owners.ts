import { Injectable } from '@nestjs/common';
import { HistoryAccountsFacade } from '#modules/connections';
import { HistoryAttachmentsFacade, type HistoryAttachmentResult } from '#modules/media';
import { IdentityFacade } from '#modules/identity';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  HistoryReadCheckpoint,
  HistoryResourceUnavailableError,
  type HistoryAccountFacts,
  type HistoryReadQuery,
  type HistoryReadCheckpointFacts,
} from './history.js';
import type {
  HistoryAttachmentProof,
  HistoryCutoffAccount,
  HistoryMessageFact,
  HistoryServiceFact,
} from './history-repository.js';

function timelineBinding(proof: HistoryAttachmentProof | null, currentGeneration: number) {
  if (proof === null) return null;
  if ('legacy' in proof) return { historySubjectId: null, dialogGeneration: currentGeneration };
  return { historySubjectId: proof.subjectId, dialogGeneration: proof.dialogGeneration };
}

export function selectedCutoffs(
  accounts: readonly HistoryAccountFacts[],
  messenger: HistoryReadQuery['messenger'],
): readonly HistoryCutoffAccount[] {
  return accounts
    .filter((account) => messenger === null || account.provider === messenger)
    .map((account) => {
      if (account.effectiveCutoff === null) throw new DatabaseUnavailableError();
      return Object.freeze({
        accountId: account.accountId,
        effectiveCutoff: account.effectiveCutoff,
      });
    });
}

type AuthorizedPage = Readonly<{
  scope: TransactionScope;
  authority: HistoryReadCheckpointFacts;
  accounts: readonly HistoryAccountFacts[];
}>;

@Injectable()
export class HistoryOwners {
  private readonly pages = new WeakMap<object, AuthorizedPage>();
  constructor(
    private readonly connections: HistoryAccountsFacade,
    private readonly media: HistoryAttachmentsFacade,
    private readonly identity: IdentityFacade,
    private readonly checkpoint: HistoryReadCheckpoint,
  ) {}

  // ReadHistoryUseCase holds T10, account and subject locks and revalidates the
  // original authorization after projection. Never share facts across pages or discovery.
  async withPage<T>(
    scope: TransactionScope,
    authorization: object,
    subjectId: string,
    read: (page: object) => Promise<T>,
  ): Promise<T> {
    const authority = await this.checkpoint.revalidate(scope, authorization);
    if (authority.subject.subjectId !== subjectId) throw new HistoryResourceUnavailableError();
    const accounts = await this.connections.read(scope, {
      accountIds: authority.subject.conversationAccountIds,
    });
    const page = Object.freeze({});
    this.pages.set(page, { scope, authority, accounts });
    try {
      return await read(page);
    } finally {
      this.pages.delete(page);
    }
  }

  private current(scope: TransactionScope, page: object): AuthorizedPage {
    const entry = this.pages.get(page);
    if (entry?.scope !== scope) throw new HistoryResourceUnavailableError();
    return entry;
  }

  authority(scope: TransactionScope, page: object): Promise<HistoryReadCheckpointFacts> {
    return Promise.resolve(this.current(scope, page).authority);
  }

  accounts(
    scope: TransactionScope,
    page: object,
    ids: readonly string[],
  ): Promise<readonly HistoryAccountFacts[]> {
    const entry = this.current(scope, page);
    if (ids !== entry.authority.subject.conversationAccountIds)
      throw new HistoryResourceUnavailableError();
    return Promise.resolve(entry.accounts);
  }

  attachments(
    scope: TransactionScope,
    authorization: object,
    messages: readonly HistoryMessageFact[],
  ): Promise<readonly HistoryAttachmentResult[]> {
    const authority = this.current(scope, authorization).authority;
    const requests = messages.map((message) => {
      const { attachmentBindingProof: proof, attachmentIds } = message;
      if (
        proof === null
          ? attachmentIds.length !== 0
          : proof.attachmentIds.length !== attachmentIds.length ||
            proof.attachmentIds.some((id, index) => id !== attachmentIds[index])
      )
        throw new DatabaseUnavailableError();

      return {
        message: {
          tenantId: authority.current.tenantId,
          subjectId: authority.subject.subjectId,
          messageId: message.id,
          conversationId: message.conversationId,
          accountId: message.accountId,
        },
        attachmentIds,
        binding: timelineBinding(proof, authority.subject.dialogGeneration),
      };
    });
    return this.media.readHistorical(scope, requests);
  }
  async actors(
    scope: TransactionScope,
    authorization: object,
    events: readonly HistoryServiceFact[],
  ): Promise<ReadonlyMap<string, string>> {
    const ids = [
      ...new Set(
        events.flatMap((event) => (event.actorUserId === null ? [] : [event.actorUserId])),
      ),
    ];
    const names = new Map<string, string>();
    this.current(scope, authorization);
    for (let offset = 0; offset < ids.length; offset += 100) {
      const users = await this.identity.findMemberships(scope, {
        userIds: ids.slice(offset, offset + 100),
      });
      for (const user of users) names.set(user.userId, user.name);
    }
    return names;
  }
}
