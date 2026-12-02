import { DomainError } from '#shared/domain/domain-error';
import type { OutgoingCommandIdentity } from './outgoing-command.js';

export interface DeliveryRetryCommand {
  readonly messageId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly sessionId: string;
  readonly expectedVersion: number;
  readonly expectedAssignmentVersion: number;
  readonly dialogGeneration: number;
  readonly expectedAttemptId: string;
  readonly idempotencyKey: string;
  readonly consent: Readonly<{ id: string; version: number }> | null;
}
/** Immutable command outcome, not current delivery or retry authority. */
export interface DeliveryRetryResult {
  readonly kind: 'delivery_retry';
  readonly subjectId: string;
  readonly subjectVersion: number;
  readonly intentId: string;
  readonly messageId: string;
  readonly initialAttemptId: string;
  readonly retryAttemptId: string;
}
export type DeliveryRetryDenial =
  | 'not_retryable'
  | 'ownership_changed'
  | 'stale_context'
  | 'channel_unavailable'
  | 'policy_denied'
  | 'evidence_unavailable';

export function captureDeliveryRetry(input: DeliveryRetryCommand): DeliveryRetryCommand {
  return Object.freeze({
    messageId: input.messageId.toLowerCase(),
    subjectId: input.subjectId.toLowerCase(),
    accountId: input.accountId.toLowerCase(),
    conversationId: input.conversationId.toLowerCase(),
    sessionId: input.sessionId.toLowerCase(),
    expectedVersion: input.expectedVersion,
    expectedAssignmentVersion: input.expectedAssignmentVersion,
    dialogGeneration: input.dialogGeneration,
    expectedAttemptId: input.expectedAttemptId.toLowerCase(),
    idempotencyKey: input.idempotencyKey,
    consent:
      input.consent === null
        ? null
        : Object.freeze({ id: input.consent.id.toLowerCase(), version: input.consent.version }),
  });
}
export function deliveryRetryCanonicalRequest(
  identity: OutgoingCommandIdentity,
  input: DeliveryRetryCommand,
): string {
  const command = captureDeliveryRetry(input);
  return JSON.stringify([
    'messagebox-delivery-retry-request-v1',
    'retry',
    identity.tenantId.toLowerCase(),
    identity.actorUserId.toLowerCase(),
    command.idempotencyKey,
    command.messageId,
    command.subjectId,
    command.accountId,
    command.conversationId,
    command.sessionId,
    command.expectedVersion,
    command.expectedAssignmentVersion,
    command.dialogGeneration,
    command.expectedAttemptId,
    command.consent,
  ]);
}
export class DeliveryRecoveryConflictError extends DomainError {
  readonly code = 'DELIVERY_RECOVERY_CONFLICT';
  readonly kind = 'conflict';
  constructor() {
    super('The message cannot be retried in its current state.');
  }
}
export class DeliveryEvidenceUnavailableError extends DomainError {
  readonly code = 'DELIVERY_EVIDENCE_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Delivery evidence is unavailable.');
  }
}
