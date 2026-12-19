import { Injectable } from '@nestjs/common';
import {
  PrivateDeliveryCredentials,
  type PrivateDeliveryMutationHeaders,
} from './private-delivery-credentials.js';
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
    private readonly credentials: PrivateDeliveryCredentials,
    private readonly transactions: TransactionRunner,
    private readonly policy: OutgoingCommandPolicy,
    private readonly repository: OutgoingCommandRepository,
  ) {}
  async discover(
    headers: PrivateDeliveryMutationHeaders,
    staged: OutgoingExecution,
  ): Promise<OutgoingAttachmentLockPlan> {
    return this.credentials.mutate(headers, async (session) => {
      const { proof } = session;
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
          if (session.dialogVoiceBinding)
            await this.policy.requireNew(scope, bound, staged.command);
          else await this.policy.current(scope, bound, staged.command.subjectId);
          const stored = await this.policy.find(scope, staged.identity);
          const plan = Object.freeze({
            messageId:
              stored?.result.kind === 'outgoing'
                ? stored.result.messageId
                : staged.result.messageId,
            accountIds: await this.repository.attachmentAccounts(scope, staged.command),
          });
          await session.revalidate(scope);
          return plan;
        },
      );
    });
  }
}
