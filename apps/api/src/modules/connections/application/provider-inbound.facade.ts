import type { ProviderCapabilityConnector } from '#platform/config/env.schema';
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
export type CommittedPurgeRoute = Readonly<{
  tenantId: string;
  accountId: string;
  subjectId: string;
  conversationId: string;
  peerId: string;
  dialogGeneration: number;
  boundaryId: string;
}>;
export type CreationBinding = Readonly<{
  route: CommittedPurgeRoute;
  origin: InboundOrigin;
  sourceId: string;
  runtimeEpoch: string;
  workspaceRevision: number;
}>;
export type NativeCreationCut = Readonly<{ id: string; stream: string; pts: number }>;
export type CreationLookup = Readonly<{ cut: NativeCreationCut; cursor: string; eventId: string }>;
export type UnknownCreation = Readonly<{ status: 'unknown' }>;
export type CapturedBoundary = Readonly<{
  status: 'captured';
  binding: CreationBinding;
  cut: NativeCreationCut;
}>;
export type ConfirmedCreation = Readonly<{
  status: 'after';
  binding: CreationBinding;
  cut: NativeCreationCut;
  eventId: string;
  nativeMessageId: string;
  batchFingerprint: string;
  envelopeFingerprint: string;
  pts: number;
  ptsCount: number;
  rawSha256: string;
}>;
export interface ProviderInboundBackend {
  readonly provider: Provider;
  /** Read only; native service validates the opaque issued checkpoint, never arithmetic in API. */
  poll(origin: InboundOrigin, cursor: string | null, signal: AbortSignal): Promise<unknown>;
  acknowledge(origin: InboundOrigin, cursor: string, signal: AbortSignal): Promise<unknown>;
}
export type CreationSelection = Readonly<{
  route: CommittedPurgeRoute;
  cut: NativeCreationCut;
  batch: InboundBatch;
  eventId: string;
}>;
export type TelegramJournalResolver = (
  origin: InboundOrigin,
  signal: AbortSignal,
) => Promise<ProviderCapabilityConnector | undefined>;
export interface MessagingInboxIssuer {
  /** The purge owner supplies the latest committed route. IO runs between fresh service checks. */
  captureBoundary(
    request: TransactionRequest,
    route: CommittedPurgeRoute,
    signal: AbortSignal,
  ): Promise<CapturedBoundary | UnknownCreation>;
  verifyCreation(
    request: TransactionRequest,
    input: CreationSelection,
    signal: AbortSignal,
  ): Promise<ConfirmedCreation | UnknownCreation>;
  /** In the owning transaction, use the actual latest locked route and the original private batch. */
  revalidateCreation(
    scope: TransactionScope,
    proof: unknown,
    selection: CreationSelection,
    evidence: unknown,
  ): Promise<ConfirmedCreation | UnknownCreation>;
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
  abstract registerTelegram(resolve: TelegramJournalResolver): void;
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
