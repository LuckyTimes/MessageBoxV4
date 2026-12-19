import type { TransactionScope } from '#platform/database/transaction-scope';
import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { LocalMutationHeaders } from '#modules/identity';
import { DialogTransferTransaction } from './dialog-transfer-transaction.js';
import {
  DialogTransferOperation,
  type StagedTransferCommand,
} from './dialog-transfer-operation.js';
import { ChannelConsentOperation, type StagedConsentCommand } from './channel-consent-operation.js';
import {
  DialogTransferFacade,
  ConfirmChannelConsentFacade,
  type TransferCommand,
  type ConsentCommand,
  type TransferResponse,
  type ConsentResponse,
} from './dialog-transfer.js';

function transfer(input: TransferCommand): StagedTransferCommand {
  const command: TransferCommand = Object.freeze({
    subjectId: input.subjectId.toLowerCase(),
    idempotencyKey: input.idempotencyKey,
    expectedVersion: input.expectedVersion,
    expectedAssignmentVersion: input.expectedAssignmentVersion,
    expectedGeneration: input.expectedGeneration,
    targetGroupId: input.targetGroupId.toLowerCase(),
  });
  return Object.freeze({
    ...command,
    intentId: randomUUID(),
    requestHash: createHash('sha256')
      .update(JSON.stringify(['transfer', command]))
      .digest('hex'),
  });
}
function consent(input: ConsentCommand): StagedConsentCommand {
  const command: ConsentCommand = Object.freeze({
    subjectId: input.subjectId.toLowerCase(),
    idempotencyKey: input.idempotencyKey,
    expectedAssignmentVersion: input.expectedAssignmentVersion,
    expectedGeneration: input.expectedGeneration,
    expectedSessionId: input.expectedSessionId.toLowerCase(),
    conversationId: input.conversationId.toLowerCase(),
    accountId: input.accountId.toLowerCase(),
  });
  return Object.freeze({
    ...command,
    consentId: randomUUID(),
    requestHash: createHash('sha256')
      .update(JSON.stringify(['channel-consent', command]))
      .digest('hex'),
  });
}
@Injectable()
export class TransferDialogUseCase extends DialogTransferFacade {
  executeInScope(
    scope: TransactionScope,
    context: object,
    input: TransferCommand,
  ): Promise<TransferResponse> {
    return this.operation.executeInContext(scope, context, transfer(input));
  }

  constructor(
    private readonly transactions: DialogTransferTransaction,
    private readonly operation: DialogTransferOperation,
  ) {
    super();
  }
  execute(headers: LocalMutationHeaders, input: TransferCommand): Promise<TransferResponse> {
    const command = transfer(input);
    return this.transactions.execute(
      headers,
      Object.freeze({ ...command, operation: 'transfer' as const }),
      (scope, principal) => this.operation.execute(scope, principal, command),
    );
  }
}
@Injectable()
export class ConfirmChannelConsentUseCase extends ConfirmChannelConsentFacade {
  constructor(
    private readonly transactions: DialogTransferTransaction,
    private readonly operation: ChannelConsentOperation,
  ) {
    super();
  }
  execute(headers: LocalMutationHeaders, input: ConsentCommand): Promise<ConsentResponse> {
    const command = consent(input);
    return this.transactions.execute(
      headers,
      Object.freeze({ ...command, operation: 'channel-consent' as const }),
      (scope, principal) => this.operation.execute(scope, principal, command),
    );
  }
}
