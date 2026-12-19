import type { FactoryProvider } from '@nestjs/common';

import {
  ReadScopedOutboundPolicy,
  ScopedOutboundPolicyAuthority,
} from './application/provider-contract.js';
import { providerCapabilityContexts } from './infrastructure/provider-capabilities-projection.js';
import { ProviderContractAdapter } from './infrastructure/provider-contract-adapter.js';
import { ProviderCapabilityTransport } from './domain/provider-contract.js';

export {
  ProviderDirectResolve,
  type ProviderDirectResolveBackend,
  type ProviderDirectResolveRoute,
} from './application/provider-direct-resolve.js';

export { ConnectionsModule } from './connections.module.js';
export { ConnectionFacade } from './application/provider-accounts.js';
export {
  AccountHistoryDiagnosticsRegistration,
  type AccountHistoryDiagnosticAccount,
} from './application/connector-operations.js';
export type { CreateProviderAccount } from './application/provider-accounts.js';
export type {
  ProviderAccount,
  AccountMutation,
  AccountChange,
  AccountStopIntent,
  NativeAccountBinding,
} from './domain/provider-accounts.js';

export type {
  PolicyAccountFacts,
  PolicyAccountFactsRequest,
  PolicyAccountFactsResult,
} from './application/provider-accounts.js';

export {
  HistoryAccountsFacade,
  type HistoryAccount,
} from './application/history-accounts.facade.js';

export {
  ProviderCapabilitiesFacade,
  ReadScopedOutboundPolicy,
  ScopedOutboundPolicyAuthority,
  type ProviderCapabilityResource,
  type ScopedOutboundPolicySource,
} from './application/provider-contract.js';

export {
  WhatsAppCommunityObservationFacade,
  type WhatsAppCommunitySelection,
} from './application/whatsapp-community-observation.js';
export {
  isWhatsAppCommunityId,
  type WhatsAppCommunityObservation,
} from './domain/whatsapp-adapter.js';
export type {
  WhatsAppCommunityTreeAccount,
  WhatsAppCommunityTreePreparation,
} from './application/whatsapp-community-observation.facade.js';

export { ProviderAccountLifecycleFacade } from './application/provider-account-lifecycle.js';
export {
  ProviderStopExecutor,
  type StopExecutionResult,
} from './application/provider-account-lifecycle.js';

export {
  ProviderReceiptAuthority,
  type ProviderReceiptRequest,
  type ProviderReceiptClaims,
  type ProviderReceiptPlan,
  type CheckedProviderReceipt,
} from './application/provider-receipt-authority.js';

export {
  DeliveryObservationFacade,
  DeliveryAttemptRegistration,
  type DeliveryAttemptProducer,
  type DeliveryEventPlan,
  type DeliveryObservationPlan,
} from './application/delivery-observation.facade.js';
export type {
  DeliveryAttemptSnapshot,
  VerifiedDeliveryObservation,
  VerifiedDeliveryEvent,
  CheckedDeliveryEvent,
} from './domain/delivery-observation.js';

export {
  ProviderOperationCapabilitiesFacade,
  ProviderOperationRegistration,
  type ProviderOperationProducer,
  type ProviderOperationSnapshot,
  type CurrentProviderOperation,
  type ProviderOperationCapabilities,
} from './application/provider-operation-capabilities.js';

export { ProviderAuthRegistration } from './application/provider-auth-private.js';
export type { ProviderAuthBackend } from './application/provider-auth-private.js';

export { ProviderDispatchFacade } from './application/provider-dispatch.facade.js';
export {
  ProviderOutboundRegistration,
  ProviderDispatchOwnerRegistration,
} from './application/provider-outbound-registration.js';
export type {
  MessagingDispatchIssuer,
  ProviderOutboundBackend,
  ProviderDeliveryLookupBackend,
  ProviderDeliveryEventSource,
  DeliveryBackendOrigin,
  LookupCandidate,
  EventCandidate,
  NotObserved,
  LookupResult,
  EventResult,
} from './application/provider-outbound-registration.js';
export type {
  SendOperation,
  DispatchPayload,
  DispatchReadbackRecord,
  NativeDispatchTarget,
  DispatchResultReadback,
  DispatchUnknownReason,
  CheckedDispatchOutcome,
  NoSendReason,
  DispatchResult,
  NativeRoute,
  RuntimeReadiness,
  BackendNoInitiationEvidence,
  BackendSendResult,
} from './domain/provider-outbound.js';

export {
  CommittedDispatch,
  DispatchObservation,
  DispatchResultAuthorization,
  ProviderOutboundUnavailableError,
} from './domain/provider-outbound.js';

export {
  ProviderInboundFacade,
  ProviderInboundRegistration,
} from './application/provider-inbound.facade.js';
export type {
  ProviderInboundBackend,
  MessagingInboxIssuer,
} from './application/provider-inbound.facade.js';
export {
  InboundPolling,
  InboundBatch,
  InboundResume,
  InboundAcknowledgement,
  ProviderInboundUnavailableError,
} from './domain/provider-inbound.js';
export type {
  InboundPollReadback,
  InboundOrigin,
  InboundBatchView,
  InboxDisposition,
  InboxCommittedReadback,
  InboundAckResult,
} from './domain/provider-inbound.js';
export type {
  NativeInboundEnvelope,
  NativeInboundPage,
} from './domain/provider-inbound-envelope.js';

export {
  InboundServiceProof,
  ProviderInboundSourceFacade,
  ProviderInboundSourceRegistration,
  type NativeInboundSource,
  type NativeInboundSourceIssuer,
  type InboundSourceSnapshot,
  type InboundServicePrincipal,
} from './application/provider-inbound-source.facade.js';

/** Composes the read source with the same private capability reader as account diagnostics. */
export const scopedOutboundPolicyProvider: FactoryProvider<ReadScopedOutboundPolicy> = {
  provide: ReadScopedOutboundPolicy,
  useFactory: (authority: ScopedOutboundPolicyAuthority, transport: ProviderCapabilityTransport) =>
    new ReadScopedOutboundPolicy(
      authority,
      new ProviderContractAdapter(transport, providerCapabilityContexts),
    ),
  inject: [ScopedOutboundPolicyAuthority, ProviderCapabilityTransport],
};

export {
  NativeCallConnector,
  type AccountCallConnector,
  type NativePersonalCall,
  type NativeCallOwner,
} from './application/native-call-connector.js';
export {
  PrivateRichContentFacade,
  PrivateRichContentUnavailable,
  type PrivateContentPermit,
} from './application/private-rich-content.facade.js';

export { maintenanceConnections } from './infrastructure/messagebox-maintenance-adapter.js';
export type {
  MaintenanceAccount,
  MaintenanceConnections,
} from './application/messagebox-maintenance.js';
