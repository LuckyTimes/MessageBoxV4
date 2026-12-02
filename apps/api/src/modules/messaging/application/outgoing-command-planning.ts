import type { OutgoingOperationObservation } from './outgoing-operation-capabilities.js';
import type { LocalOriginalSessionReference } from '#modules/identity';
import { DomainError } from '#shared/domain/domain-error';
import { createHash, randomUUID } from 'node:crypto';
import type { LockPlan, TrustedTenantBinding } from '#platform/database/transaction-scope';
import {
  outgoingCanonicalRequest,
  type OutgoingCommand,
  type OutgoingCommandResult,
} from '../domain/outgoing-command.js';
import type { DialogCommandIdentity } from '../domain/dialog-command.js';

export interface OutgoingAttachmentLockPlan {
  readonly messageId: string;
  readonly accountIds: readonly string[];
}
export class OutgoingAttachmentPlanChangedError extends DomainError {
  readonly code = 'TRANSACTION_BUSY';
  readonly kind = 'conflict';
  constructor() {
    super('Database operation is busy');
  }
}
export interface OutgoingExecution {
  readonly operationObservation?: OutgoingOperationObservation;
  readonly attachmentPlan?: OutgoingAttachmentLockPlan;
  readonly command: OutgoingCommand;
  readonly identity: DialogCommandIdentity;
  readonly requestHash: string;
  readonly credentialBindingHash: string | null;
  readonly result: OutgoingCommandResult;
  readonly outboxId: string;
  readonly changeIntentId: string;
}
export interface AuthenticatedOutgoingExecution extends OutgoingExecution {
  readonly originalSessionReference: LocalOriginalSessionReference;
}
export function planOutgoing(
  binding: TrustedTenantBinding,
  command: OutgoingCommand,
  credentialBindingHash: string | null = null,
): OutgoingExecution {
  const identity = Object.freeze({
    tenantId: binding.tenantId,
    actorUserId: binding.actorId,
    clientKey: command.idempotencyKey,
  });
  return Object.freeze({
    command,
    credentialBindingHash,
    identity,
    requestHash: createHash('sha256')
      .update(outgoingCanonicalRequest(identity, command))
      .digest('hex'),
    result: Object.freeze({
      kind: 'outgoing',
      subjectId: command.subjectId,
      subjectVersion: command.expectedVersion,
      intentId: randomUUID(),
      messageId: randomUUID(),
      initialAttemptId: randomUUID(),
    }),
    outboxId: randomUUID(),
    changeIntentId: randomUUID(),
  });
}
export function outgoingLocks(input: OutgoingExecution): LockPlan {
  const { tenantId, actorUserId, clientKey } = input.identity;
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...[...new Set(input.attachmentPlan?.accountIds ?? [input.command.accountId])].map(
      (resourceId) => ({
        rank: 20 as const,
        namespace: 'connections-account',
        tenantId,
        resourceId,
        mode: 'shared' as const,
      }),
    ),
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: input.command.subjectId,
      mode: 'exclusive',
    },
    ...(input.command.attachmentIds.length === 0
      ? []
      : [
          {
            rank: 40 as const,
            namespace: 'messaging-message',
            tenantId,
            resourceId: input.attachmentPlan?.messageId ?? input.result.messageId,
            mode: 'exclusive' as const,
          },
        ]),
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: actorUserId + ':' + clientKey,
      mode: 'exclusive',
    },
  ];
}
