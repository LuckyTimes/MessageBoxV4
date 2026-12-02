import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { SessionLockHandle, TransactionScope } from '#platform/database/transaction-scope';
import type { Provider } from '../domain/provider-contract.js';
import type {
  InboundPolling,
  InboundPollReadback,
  InboundOrigin,
  InboundBatch,
  InboundResume,
  InboundAcknowledgement,
  InboundBatchView,
  InboxCommittedReadback,
  InboundAckResult,
} from '../domain/provider-inbound.js';
export interface ProviderInboundBackend {
  readonly provider: Provider;
  /** Read only; native service validates the opaque issued checkpoint, never arithmetic in API. */
  poll(origin: InboundOrigin, cursor: string | null, signal: AbortSignal): Promise<unknown>;
  acknowledge(origin: InboundOrigin, cursor: string, signal: AbortSignal): Promise<unknown>;
}
export interface MessagingInboxIssuer {
  /** 048 verifies genuine worker authority and fresh committed account-bound claim before calling. */
  authorizePoll(scope: TransactionScope, readback: InboundPollReadback): InboundPolling;
  /** Held privately by048: only after awaited commit and actual fresh committed checkpoint readback. */
  resume(origin: InboundOrigin, cursor: string): InboundResume;
  /** Read-only fresh genuine scope; 048 verifies actual inbox/checkpoint/claim/media rows before calling. */
  authorizeAcknowledgement(
    scope: TransactionScope,
    batch: InboundBatch,
    readback: InboxCommittedReadback,
  ): InboundAcknowledgement;
}
export abstract class ProviderInboundRegistration {
  abstract register(backend: ProviderInboundBackend): void;
  abstract registerMessaging048(): MessagingInboxIssuer;
}
export abstract class ProviderInboundFacade {
  abstract poll(
    request: TransactionRequest,
    authorization: InboundPolling,
    resume: InboundResume | null,
    signal: AbortSignal,
  ): Promise<InboundBatch>;
  /** Reuses genuine full owning fences held continuously since committed readback. */
  abstract acknowledgeWithSession(
    request: TransactionRequest,
    handle: SessionLockHandle,
    authorization: InboundAcknowledgement,
    signal: AbortSignal,
  ): Promise<InboundAckResult>;
  abstract describe(batch: InboundBatch): InboundBatchView;
  /** One native call; timeout or an advanced native ACK cursor remains unknown, never implicit retry. */
  abstract acknowledge(
    request: TransactionRequest,
    authorization: InboundAcknowledgement,
    signal: AbortSignal,
  ): Promise<InboundAckResult>;
}
