import { DomainError } from '#shared/domain/domain-error';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { AcceptedDeliveryRetry, CurrentDelivery } from './delivery-recovery.repository.js';

export type DeliveryEvidenceHandle =
  | Readonly<{ kind: 'lookup'; handle: unknown; authorization: unknown }>
  | Readonly<{ kind: 'event'; handle: unknown }>;
export interface DeliveryDiscovery {
  readonly subjectIds: readonly string[];
  readonly fingerprint: string;
}
export interface AppliedDeliveryEvidence {
  readonly inserted: boolean;
  readonly changed: boolean;
  readonly pending: boolean;
  /** Only a qualified failed lookup can create this private same-scope receipt. */
  readonly retryReceipt: object | null;
  readonly retryRevision: number | null;
}
export interface AdmittedRetryEvidence {
  readonly nativeIdentityFingerprint: string;
  readonly revision: number;
}
/** Discovery metadata is not admission; apply consumes the actual owning handle once. */
export abstract class DeliveryObservationRepository {
  abstract discover(
    scope: TransactionScope,
    evidence: DeliveryEvidenceHandle,
  ): Promise<DeliveryDiscovery>;
  /** Caller must enter a fresh scope with the COMPLETE discovery subject locks. */
  abstract apply(
    scope: TransactionScope,
    evidence: DeliveryEvidenceHandle,
    discovery: DeliveryDiscovery,
  ): Promise<AppliedDeliveryEvidence>;
  /** Called only after fresh D authorization; absent lookup receipt uses exact durable no-initiation. */
  abstract takeRetry(
    scope: TransactionScope,
    input: AcceptedDeliveryRetry,
    current: CurrentDelivery,
  ): Promise<AdmittedRetryEvidence>;
}

export class DeliveryCandidatesChangedError extends DomainError {
  readonly code = 'DELIVERY_CANDIDATES_CHANGED';
  readonly kind = 'conflict';
  constructor() {
    super('Delivery correlation changed.');
  }
}
