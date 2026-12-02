import { DomainError } from '#shared/domain/domain-error';
import type { NativeRoute } from './provider-outbound.js';
import type { NativeInboundPage } from './provider-inbound-envelope.js';
export type InboundOrigin = NativeRoute & Readonly<{ effectiveCutoff: string }>;
export abstract class InboundPolling {
  protected abstract readonly inboundHandle: true;
}
export type InboundPollReadback = Readonly<{
  origin: InboundOrigin;
  claimId: string;
  claimRevision: number;
  leaseExpiresAt: string;
}>;
export abstract class InboundBatch {
  protected abstract readonly inboundHandle: true;
}
export abstract class InboundResume {
  protected abstract readonly inboundHandle: true;
}
export abstract class InboundAcknowledgement {
  protected abstract readonly inboundHandle: true;
}
export type InboundBatchView = Readonly<{
  origin: InboundOrigin;
  claimId: string;
  claimRevision: number;
  leaseExpiresAt: string;
  actorId: string;
  requestedCursor: string | null;
  page: NativeInboundPage;
  fingerprint: string;
}>;
type InboxRowIdentity = Readonly<{
  eventId: string;
  envelopeFingerprint: string;
  inboxId: string;
}>;
export type InboxDisposition = InboxRowIdentity &
  (
    | Readonly<{
        disposition: 'persisted' | 'duplicate' | 'quarantined';
        media: readonly Readonly<{ mediaId: string; durableJobId: string }>[];
      }>
    | Readonly<{
        disposition: 'ignored_before_cutoff';
        reason: 'event_before_account_cutoff';
        origin: InboundOrigin;
        media: readonly never[];
      }>
  );
export type InboxCommittedReadback = Readonly<{
  batchFingerprint: string;
  checkpointId: string;
  checkpointCursor: string;
  claimId: string;
  claimRevision: number;
  leaseExpiresAt: string;
  rows: readonly InboxDisposition[];
}>;
export type InboundAckResult = Readonly<{
  status: 'acknowledged' | 'unknown';
  requestedCursor: string;
}>;
export class ProviderInboundUnavailableError extends DomainError {
  readonly code = 'PROVIDER_INBOUND_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Provider inbox is unavailable.');
  }
}
