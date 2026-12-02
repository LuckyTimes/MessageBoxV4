import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import type {
  DeliveryAttemptSnapshot,
  VerifiedDeliveryObservation,
  VerifiedDeliveryEvent,
} from '../domain/delivery-observation.js';
import type { Provider } from '../domain/provider-contract.js';
import type {
  DispatchReadbackRecord,
  ProviderDispatchInvocation,
  DispatchResultReadback,
  DispatchResultAuthorization,
  CommittedDispatch,
  SendOperation,
  NativeRoute,
  RuntimeReadiness,
  BackendSendResult,
} from '../domain/provider-outbound.js';

/** Exact structural fields only; existing strict delivery validators must check each candidate. */
export type LookupCandidate = Readonly<VerifiedDeliveryObservation>;
export type EventCandidate = Readonly<VerifiedDeliveryEvent>;
export type NotObserved = Readonly<{
  status: 'not_observed';
  reason:
    'unsupported' | 'not_found' | 'unavailable' | 'ambiguous' | 'invalid_response' | 'cancelled';
}>;
export type LookupResult =
  Readonly<{ status: 'observed'; candidate: LookupCandidate }> | NotObserved;
export type EventResult = Readonly<{ status: 'observed'; candidate: EventCandidate }> | NotObserved;

export interface ProviderDeliveryLookupBackend {
  byKey(
    route: NativeRoute,
    snapshot: DeliveryAttemptSnapshot,
    signal: AbortSignal,
  ): Promise<LookupResult>;
}

export interface ProviderDeliveryEventSource {
  /** Pure producer-owned opaque identity check; no raw event or request-selector authority. */
  ownsEventReference(reference: object): boolean;
  verifyEvent(reference: object, signal: AbortSignal): Promise<EventResult>;
}

export interface ProviderOutboundBackend
  extends ProviderDeliveryLookupBackend, ProviderDeliveryEventSource {
  readonly provider: Provider;
  /** Read-only actual bound runtime check; no send, upload, login or account registration. */
  checkSendReadiness(
    route: NativeRoute,
    operation: SendOperation,
    signal: AbortSignal,
  ): Promise<RuntimeReadiness>;
  /** Must recheck expectedRuntimeEpoch immediately before native initiation. */
  send(
    route: NativeRoute,
    readback: ProviderDispatchInvocation,
    expectedRuntimeEpoch: string,
    signal: AbortSignal,
  ): Promise<BackendSendResult>;
}

export type DeliveryBackendOrigin = Readonly<{
  tenantId: string;
  accountId: string;
  provider: Provider;
  nativeIdentityFingerprint: string;
  accountGeneration: number;
}>;

/** Trusted composition only; origin lifecycle/rebinding still requires its owning implementation. */
export abstract class ProviderOutboundRegistration {
  abstract register(backend: ProviderOutboundBackend): void;
  abstract registerDispatchEvidenceSource(source: ProviderDeliveryEventSource): void;
}

/** Private capability held only by047 after awaited write and fresh committed-row readback. */
export interface MessagingDispatchIssuer {
  seal(handle: SessionLockHandle, readback: DispatchReadbackRecord): CommittedDispatch;
  authorizeResult(
    scope: TransactionScope,
    rows: DispatchResultReadback,
  ): DispatchResultAuthorization;
}

/** Trusted startup hook, not a public mint(facts) facade or a claim of verified Messaging SQL. */
export abstract class ProviderDispatchOwnerRegistration {
  abstract registerMessaging047(): MessagingDispatchIssuer;
}
