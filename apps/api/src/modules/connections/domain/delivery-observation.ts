import { DomainError } from '#shared/domain/domain-error';
import type { DispatchReadbackRecord } from './provider-outbound.js';

export type DeliveryDispatchOrigin = Readonly<
  Pick<
    DispatchReadbackRecord,
    | 'provider'
    | 'nativeTarget'
    | 'nativeTargetFingerprint'
    | 'payloadFingerprint'
    | 'dispatchAdmissionId'
    | 'attemptRevision'
  >
>;

export interface DeliveryAttemptSnapshot {
  readonly operationId: string;
  readonly purpose: 'retry' | 'reconcile';
  readonly tenantId: string;
  readonly actorId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly conversationId: string;
  readonly messageId: string;
  readonly attemptId: string;
  readonly providerKey: string;
  readonly nativeIdentityFingerprint: string;
  readonly accountGeneration: number;
  readonly attemptRevision: number;
  readonly commandKey: string | null;
  /** Origin captured by Messaging's worker producer from the committed dispatch. */
  readonly dispatchOrigin?: DeliveryDispatchOrigin;
}
export interface VerifiedDeliveryObservation {
  readonly snapshot: DeliveryAttemptSnapshot;
  readonly issuerId: string;
  readonly eventId: string;
  readonly externalId: string | null;
  readonly outcome: 'accepted' | 'delivered' | 'failed';
  readonly failureReason: 'provider_failed' | null;
  readonly failureRetryable: boolean;
  readonly deliverySupported: boolean | null;
  readonly deliveryNote: 'delivery_unsupported' | 'delivery_unverified' | null;
}
/** Fixed owning bridge authenticates its provider source; browser values never implement this port. */
export abstract class DeliveryObservationTransport {
  abstract lookup(snapshot: DeliveryAttemptSnapshot, signal: AbortSignal): Promise<unknown>;
  /** Verifies an opaque producer reference; a plain event object is not a reference. */
  abstract verifyEvent(reference: unknown, signal: AbortSignal): Promise<unknown>;
}
export class DeliveryObservationUnavailableError extends DomainError {
  readonly code = 'DELIVERY_EVIDENCE_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Delivery evidence is unavailable.');
  }
}

export interface VerifiedDeliveryEvent {
  readonly tenantId: string;
  readonly accountId: string;
  readonly nativeIdentityFingerprint: string;
  readonly accountGeneration: number;
  readonly conversationId: string;
  readonly providerKey: string | null;
  readonly externalId: string | null;
  readonly issuerId: string;
  readonly eventId: string;
  readonly evidenceKind: 'provider_receipt' | 'dispatch_no_initiation';
  readonly messageId: string | null;
  readonly attemptId: string | null;
  readonly attemptRevision: number | null;
  readonly outcome: 'accepted' | 'delivered' | 'failed';
  readonly failureReason: 'provider_failed' | 'account_disconnected' | null;
  readonly failureRetryable: boolean;
  readonly deliverySupported: boolean | null;
  readonly deliveryNote: 'delivery_unsupported' | 'delivery_unverified' | null;
}
export interface CheckedDeliveryEvent {
  readonly event: VerifiedDeliveryEvent;
  readonly projection: 'current_origin' | 'historical_pending';
}
