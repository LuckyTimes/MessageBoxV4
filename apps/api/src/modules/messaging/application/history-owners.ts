import { Injectable } from '@nestjs/common';
import { HistoryAccountsFacade } from '#modules/connections';
import { HistoryAttachmentsFacade, type HistoryAttachmentResult } from '#modules/media';
import { IdentityFacade } from '#modules/identity';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  HistoryReadCheckpoint,
  type HistoryAccountFacts,
  type HistoryReadCheckpointFacts,
} from './history.js';
import type {
  HistoryAttachmentProof,
  HistoryMessageFact,
  HistoryServiceFact,
} from './history-repository.js';

function timelineBinding(proof: HistoryAttachmentProof | null, currentGeneration: number) {
  if (proof === null) return null;
  if ('legacy' in proof) return { historySubjectId: null, dialogGeneration: currentGeneration };
  return { historySubjectId: proof.subjectId, dialogGeneration: proof.dialogGeneration };
}

@Injectable()
export class HistoryOwners {
  constructor(
    private readonly connections: HistoryAccountsFacade,
    private readonly media: HistoryAttachmentsFacade,
    private readonly identity: IdentityFacade,
    private readonly checkpoint: HistoryReadCheckpoint,
  ) {}

  authority(scope: TransactionScope, authorization: object): Promise<HistoryReadCheckpointFacts> {
    return this.checkpoint.revalidate(scope, authorization);
  }
  async accounts(
    scope: TransactionScope,
    authorization: object,
    ids: readonly string[],
  ): Promise<readonly HistoryAccountFacts[]> {
    await this.checkpoint.revalidate(scope, authorization);
    const accounts = await this.connections.read(scope, { accountIds: ids });
    await this.checkpoint.revalidate(scope, authorization);
    return accounts;
  }
  async attachments(
    scope: TransactionScope,
    authorization: object,
    messages: readonly HistoryMessageFact[],
  ): Promise<readonly HistoryAttachmentResult[]> {
    const authority = await this.checkpoint.revalidate(scope, authorization);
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
    const result = await this.media.readHistorical(scope, requests);
    await this.checkpoint.revalidate(scope, authorization);
    return result;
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
    await this.checkpoint.revalidate(scope, authorization);
    for (let offset = 0; offset < ids.length; offset += 100) {
      const users = await this.identity.findMemberships(scope, {
        userIds: ids.slice(offset, offset + 100),
      });
      await this.checkpoint.revalidate(scope, authorization);
      for (const user of users) names.set(user.userId, user.name);
    }
    return names;
  }
}
