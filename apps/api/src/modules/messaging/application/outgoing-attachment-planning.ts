import { Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { OutgoingCommandPolicy } from './outgoing-command-policy.js';
import { OutgoingCommandRepository } from './outgoing-command.repository.js';
import {
  outgoingLocks,
  type OutgoingExecution,
  type OutgoingAttachmentLockPlan,
} from './outgoing-command-planning.js';

/** Read-only discovery. Its proof is finished before the fresh accepting transaction. */
@Injectable()
export class OutgoingAttachmentPlanning {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly policy: OutgoingCommandPolicy,
    private readonly repository: OutgoingCommandRepository,
  ) {}
  async discover(
    headers: LocalMutationHeaders,
    staged: OutgoingExecution,
  ): Promise<OutgoingAttachmentLockPlan> {
    const intent = await this.mutations.prepare(headers);
    try {
      const proof = this.mutations.proof(intent);
      return await this.transactions.run(
        {
          admission: proof,
          operationId: 'outgoing-plan:' + staged.result.intentId,
          locks: outgoingLocks(staged),
          dbOnlyAttempts: 1,
        },
        async (scope) => {
          const bound = await this.policy.open(scope, proof);
          if (
            bound.tenantId !== staged.identity.tenantId ||
            bound.actorId !== staged.identity.actorUserId
          )
            throw new DatabaseUnavailableError();
          await this.policy.current(scope, bound, staged.command.subjectId);
          const stored = await this.policy.find(scope, staged.identity);
          const plan = Object.freeze({
            messageId:
              stored?.result.kind === 'outgoing'
                ? stored.result.messageId
                : staged.result.messageId,
            accountIds: await this.repository.attachmentAccounts(scope, staged.command),
          });
          await this.mutations.revalidate(scope, intent);
          return plan;
        },
      );
    } finally {
      this.mutations.finish(intent);
    }
  }
}
