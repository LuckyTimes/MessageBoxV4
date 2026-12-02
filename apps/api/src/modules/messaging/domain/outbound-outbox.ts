import { DomainError } from '#shared/domain/domain-error';

export type OutboundRecoveryAction = 'authorize_send' | 'reconcile';
export interface OutboundSelection {
  readonly outboxId: string;
  readonly subjectId: string;
  readonly accountId: string;
  readonly messageId: string;
}
export interface OutboundClaimRequest extends OutboundSelection {
  readonly claimId: string;
  readonly leaseMilliseconds: number;
}
/** Durable storage ownership only. This value is never a provider dispatch permit. */
export interface OutboundClaim extends OutboundSelection {
  readonly claimId: string;
  readonly claimRevision: number;
  readonly attemptId: string;
  readonly attemptRevision: number;
  readonly providerKey: string;
  readonly claimedAt: string;
  readonly leaseExpiresAt: string;
  readonly initiationCount: number;
  readonly action: OutboundRecoveryAction;
}
export class InvalidOutboundLeaseError extends DomainError {
  readonly code = 'INVALID_OUTBOUND_LEASE';
  readonly kind = 'validation';
  constructor() {
    super('Outbound lease duration is invalid.');
  }
}
export function captureOutboundClaim(input: OutboundClaimRequest): OutboundClaimRequest {
  if (
    !Number.isSafeInteger(input.leaseMilliseconds) ||
    input.leaseMilliseconds <= 0 ||
    input.leaseMilliseconds > 60000
  )
    throw new InvalidOutboundLeaseError();
  return Object.freeze({ ...input });
}
export function outboundRecoveryAction(status: string): OutboundRecoveryAction | null {
  switch (status) {
    case 'queued':
      return 'authorize_send';
    case 'sending':
    case 'unknown':
      return 'reconcile';
    default:
      return null;
  }
}
