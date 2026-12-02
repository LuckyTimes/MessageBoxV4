import type { OutgoingMessageStatus } from './outgoing-command.js';
import { DeliveryRecoveryConflictError } from './delivery-recovery.js';

export type DeliveryNote = 'delivery_unsupported' | 'delivery_unverified';
/** Normalized owning facts only. This value is never a producer admission or proof. */
export type DeliveryFact =
  | Readonly<{ kind: 'accepted' | 'delivered' }>
  | Readonly<{ kind: 'failed'; retryable: boolean }>
  | Readonly<{ kind: 'event_collision' | 'identity_collision' }>;
export interface DeliveryAttemptFacts {
  readonly attemptId: string;
  readonly status: OutgoingMessageStatus;
  readonly facts: readonly DeliveryFact[];
}
export interface DeliveryAttemptProjection {
  readonly attemptId: string;
  readonly status: OutgoingMessageStatus;
  readonly retryable: boolean;
  readonly conflict: boolean;
}
export interface DeliveryProjection {
  readonly status: OutgoingMessageStatus;
  readonly currentAttemptStatus: OutgoingMessageStatus;
  readonly retryable: boolean;
  readonly conflict: boolean;
}
/** Unknown/unavailable observations never supply a failed or retryable fact. */
export function projectDeliveryAttempt(input: DeliveryAttemptFacts): DeliveryAttemptProjection {
  const delivered =
    input.status === 'delivered' || input.facts.some((fact) => fact.kind === 'delivered');
  const accepted =
    input.status === 'accepted' || input.facts.some((fact) => fact.kind === 'accepted');
  const failed = input.facts.filter((fact) => fact.kind === 'failed');
  const hasFailure = input.status === 'failed' || failed.length > 0;
  const conflict =
    input.facts.some(
      (fact) => fact.kind === 'event_collision' || fact.kind === 'identity_collision',
    ) ||
    (hasFailure && (delivered || accepted));
  const status = observedStatus(input.status, { delivered, accepted, failed: failed.length > 0 });
  return Object.freeze({
    attemptId: input.attemptId,
    status,
    retryable:
      status === 'failed' &&
      !conflict &&
      failed.length > 0 &&
      failed.every((fact) => fact.retryable),
    conflict,
  });
}
function observedStatus(
  previous: OutgoingMessageStatus,
  facts: Readonly<{ delivered: boolean; accepted: boolean; failed: boolean }>,
): OutgoingMessageStatus {
  if (facts.delivered) return 'delivered';
  if (facts.accepted) return 'accepted';
  if (facts.failed) return 'failed';
  return previous;
}
/** Retains current attempt truth while any exactly correlated success protects the message. */
export function projectDelivery(
  attempts: readonly DeliveryAttemptFacts[],
  currentAttemptId: string,
): DeliveryProjection {
  const projected = attempts.map(projectDeliveryAttempt);
  if (new Set(projected.map((attempt) => attempt.attemptId)).size !== projected.length)
    throw new DeliveryRecoveryConflictError();
  const current = projected.find((attempt) => attempt.attemptId === currentAttemptId);
  if (current === undefined) throw new DeliveryRecoveryConflictError();
  const success = projected.filter(
    (attempt) => attempt.status === 'accepted' || attempt.status === 'delivered',
  );
  const conflict =
    projected.some((attempt) => attempt.conflict) ||
    success.some((attempt) => attempt.attemptId !== currentAttemptId);
  const status = success.some((attempt) => attempt.status === 'delivered')
    ? 'delivered'
    : success.length > 0
      ? 'accepted'
      : current.status;
  return Object.freeze({
    status,
    currentAttemptStatus: current.status,
    retryable: current.retryable && success.length === 0 && !conflict,
    conflict,
  });
}
