import { createHash } from 'node:crypto';
import type { HistoryAccount } from '#modules/connections';
import type { VerifiedDeliveryEvent, VerifiedDeliveryObservation } from '#modules/connections';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import {
  exactDeliveryOrigin,
  eligibleDelivery,
  type CorrelationRow,
  type DeliveryCorrelation,
  type StoredDeliveryFact,
} from './delivery-observation-correlation.js';

import { deliveryEffect, messageProjection } from './delivery-observation-projection.js';

export interface CapturedEvidence {
  readonly values: Omit<StoredDeliveryFact, 'id' | 'createdAt' | 'updatedAt'>;
  readonly lookup: VerifiedDeliveryObservation | null;
  readonly event: VerifiedDeliveryEvent | null;
  readonly historical: boolean;
}
export function captureLookup(value: VerifiedDeliveryObservation): CapturedEvidence {
  const snapshot = value.snapshot;
  const data = {
    tenantId: snapshot.tenantId,
    accountId: snapshot.accountId,
    issuerId: value.issuerId,
    eventId: value.eventId,
    nativeIdentityFingerprint: snapshot.nativeIdentityFingerprint,
    accountGeneration: snapshot.accountGeneration,
    conversationId: snapshot.conversationId,
    providerKey: snapshot.providerKey,
    externalId: value.externalId,
    evidenceKind: 'provider_by_key',
    outcome: value.outcome,
    failureReason: value.failureReason,
    failureRetryable: value.failureRetryable,
    attemptRevision: snapshot.attemptRevision,
    deliverySupported: value.deliverySupported,
    deliveryNote: value.deliveryNote,
  };
  return {
    values: { ...data, payloadDigest: semanticDigest(data) },
    lookup: value,
    event: null,
    historical: false,
  };
}
export function captureEvent(event: VerifiedDeliveryEvent, historical: boolean): CapturedEvidence {
  const { messageId, attemptId, ...data } = event;
  return {
    values: { ...data, payloadDigest: semanticDigest({ ...data, messageId, attemptId }) },
    lookup: null,
    event,
    historical,
  };
}
function semanticDigest(value: object): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}
export function validateNoInitiation(captured: CapturedEvidence, state: DeliveryCorrelation): void {
  const event = captured.event;
  if (event?.evidenceKind !== 'dispatch_no_initiation') return;
  const duplicate = state.facts.some(
    (fact) =>
      fact.issuerId === event.issuerId &&
      fact.eventId === event.eventId &&
      fact.payloadDigest === captured.values.payloadDigest,
  );
  const matched = state.rows.filter(
    (row) =>
      row.attempt.id === event.attemptId &&
      row.origin.messageId === event.messageId &&
      row.attempt.providerKey === event.providerKey &&
      exactDeliveryOrigin(row, event),
  );
  if (matched.length !== 1 || !matched[0]) throw new DeliveryEvidenceUnavailableError();
  if (!duplicate && matched[0].attempt.revision !== event.attemptRevision)
    throw new DeliveryEvidenceUnavailableError();
}

export function storedFact(
  facts: readonly StoredDeliveryFact[],
  captured: CapturedEvidence,
): StoredDeliveryFact {
  const { issuerId, eventId, payloadDigest } = captured.values;
  const fact = facts.find(
    (row) =>
      row.issuerId === issuerId && row.eventId === eventId && row.payloadDigest === payloadDigest,
  );
  if (!fact) throw new DeliveryEvidenceUnavailableError();
  return fact;
}

export function exactNoInitiation(
  row: CorrelationRow,
  state: DeliveryCorrelation,
  account: HistoryAccount,
): boolean {
  if (
    !eligibleDelivery(row, account) ||
    row.attempt.failureReason !== 'account_disconnected' ||
    row.attempt.status !== 'failed' ||
    !row.attempt.retryable ||
    row.attempt.hasConflict
  )
    return false;
  const group = state.rows
    .filter((candidate) => candidate.origin.messageId === row.origin.messageId)
    .map((candidate) => deliveryEffect(candidate, state, account));
  if (!messageProjection(group, row.origin.currentAttemptId).retryable) return false;
  const effect = deliveryEffect(row, state, account);
  if (effect.digest !== row.attempt.projectionDigest || !effect.projection.retryable) return false;
  return effect.facts.some(
    (fact) =>
      fact.evidenceKind === 'dispatch_no_initiation' &&
      fact.issuerId.startsWith('messagebox:dispatch-no-initiation:v1:') &&
      fact.failureReason === 'account_disconnected' &&
      fact.failureRetryable &&
      fact.attemptRevision !== null &&
      fact.attemptRevision + 1 === row.attempt.revision &&
      fact.providerKey === row.attempt.providerKey &&
      exactDeliveryOrigin(row, fact),
  );
}
