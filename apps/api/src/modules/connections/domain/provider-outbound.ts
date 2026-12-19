import { DomainError } from '#shared/domain/domain-error';
import type { Provider } from './provider-contract.js';

export type SendOperation = 'message.text' | 'message.document' | 'message.voice';

export type DispatchPayload =
  | Readonly<{ operation: 'message.text'; text: string }>
  | Readonly<{
      operation: 'message.document' | 'message.voice';
      text: string | null;
      attachmentId: string;
      messageAttachmentId: string;
      sha256: string;
      bytes: number;
      durationSeconds: number | null;
      mimeType: string;
    }>;

export type NativeDispatchTarget = Readonly<{
  externalConversationId: string;
  externalPeerId: string;
  chatKind: 'direct' | 'group' | 'channel';
}>;

/** Plain values; only the private047 issuer attests actual committed-row verification. */
export type DispatchReadbackRecord = Readonly<{
  protocol: 'messaging-dispatch-readback-v1';
  tenantId: string;
  actorId: string;
  authorityRevision: string;
  /** Actual authority expiry only; null means positively established no separate expiry. */
  authorityNotAfter: string | null;
  subjectId: string;
  conversationId: string;
  chatKind: 'direct' | 'group' | 'channel';
  nativeTarget: NativeDispatchTarget;
  nativeTargetFingerprint: string;
  responsibilitySessionId: string;
  subjectVersion: number;
  assignmentVersion: number;
  dialogGeneration: number;
  accountId: string;
  provider: Provider;
  nativeIdentityFingerprint: string;
  accountGeneration: number;
  configVersion: number;
  resourceRevision: number;
  outboxId: string;
  messageId: string;
  attemptId: string;
  attemptRevision: number;
  providerKey: string;
  payloadFingerprint: string;
  claimId: string;
  claimRevision: number;
  leaseExpiresAt: string;
  attemptState: 'sending';
  dispatchAdmissionId: string;
  payload: DispatchPayload;
}>;

export abstract class CommittedDispatch {
  protected abstract readonly committedDispatch: true;
}
export abstract class DispatchObservation {
  protected abstract readonly dispatchObservation: true;
}
export abstract class DispatchResultAuthorization {
  protected abstract readonly dispatchResultAuthorization: true;
}
export type DispatchResultReadback = Readonly<{
  origin: DispatchReadbackRecord;
  currentAttemptRevision: number;
  currentClaimRevision: number;
}>;
export type DispatchUnknownReason =
  | 'provider_exception'
  | 'invalid_response'
  | 'cancelled_after_invocation'
  | 'unqualified_negative'
  | 'connection_lost';
export type CheckedDispatchOutcome = Readonly<{
  origin: DispatchReadbackRecord;
  result:
    | Readonly<{ kind: 'accepted'; providerKey: string; externalId: string }>
    | Readonly<{ kind: 'unknown'; providerKey: string; reason: DispatchUnknownReason }>
    | Readonly<{
        kind: 'proven_not_accepted';
        providerKey: string;
        evidence: BackendNoInitiationEvidence;
        reason: 'transient' | 'permanent' | 'busy' | 'unsupported' | 'cancelled';
      }>;
}>;

export type NoSendReason =
  | 'unregistered_backend'
  | 'invalid_attestation'
  | 'stale_binding'
  | 'authority_unavailable'
  | 'claim_expired'
  | 'cancelled'
  | 'capability_unknown'
  | 'unsupported'
  | 'readiness_unknown'
  | 'provider_unavailable'
  | 'busy'
  | 'invalid_payload';

export type DispatchResult =
  | Readonly<{ kind: 'not_initiated'; reason: NoSendReason }>
  | Readonly<{ kind: 'accepted'; observation: DispatchObservation }>
  | Readonly<{ kind: 'unknown'; observation: DispatchObservation }>
  | Readonly<{ kind: 'proven_not_accepted'; observation: DispatchObservation }>;

export type NativeRoute = Readonly<{
  tenantId: string;
  accountId: string;
  provider: Provider;
  connectorId: string;
  companyId: string;
  nativeAccountId: string;
  profile: string;
  privateCredentialRef?: string;
  nativeIdentityFingerprint: string;
  accountGeneration: number;
  configVersion: number;
  resourceRevision: number;
}>;

/** Actual registered runtime readiness is separate from advertised capability support. */
export type RuntimeReadiness =
  | Readonly<{ kind: 'ready'; runtimeEpoch: string }>
  | Readonly<{ kind: 'not_ready'; reason: 'unknown' | 'unsupported' | 'unavailable' | 'busy' }>;

/** Plain backend report; only the fixed invocation and reviewed source branch give provenance. */
export type BackendNoInitiationEvidence = Readonly<{
  phase: 'before_native_message_initiation';
  dispatchAdmissionId: string;
  providerKey: string;
  payloadFingerprint: string;
  nativeIdentityFingerprint: string;
  accountGeneration: number;
  runtimeEpoch: string;
  sourceBranch: string;
  attemptId?: string;
  nativeTargetFingerprint?: string;
}>;

export type BackendSendResult =
  | Readonly<{ kind: 'accepted'; providerKey: string; externalId: string }>
  | Readonly<{ kind: 'unknown'; providerKey: string }>
  | Readonly<{
      kind: 'proven_not_accepted';
      providerKey: string;
      reason: 'transient' | 'permanent' | 'busy' | 'unsupported' | 'cancelled';
      evidence: BackendNoInitiationEvidence;
    }>;

export class ProviderOutboundUnavailableError extends DomainError {
  readonly code = 'PROVIDER_OUTBOUND_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('Provider outbound authority is unavailable.');
  }
}

export interface NativePreparedAttachment {
  readonly uploadId: string;
  readonly attachmentId: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly sha256: string;
  readonly bytes: Uint8Array;
}
export type ProviderDispatchInvocation = DispatchReadbackRecord &
  Readonly<{ preparedAttachment?: NativePreparedAttachment }>;
