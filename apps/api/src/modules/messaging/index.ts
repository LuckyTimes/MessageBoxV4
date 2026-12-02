export { MessagingModule } from './messaging.module.js';
export { OutboundWorkerModule } from './outbound-worker.module.js';
export { registerContactBodyParsers } from './presentation/contact-body-parser.js';

export { GroupReferencesFacade } from './application/group-references.facade.js';

export { MessageAttachmentReferencesFacade } from './application/message-attachment-references.facade.js';
export type {
  RecordMessageAttachmentReferences,
  RecordedMessageAttachmentReferences,
} from './application/message-attachment-references.facade.js';

export { DialogSessionsFacade } from './application/dialog-sessions.facade.js';
export type {
  SessionCommand,
  SessionCommandResponse,
} from './application/dialog-sessions.facade.js';
export { SessionStateReader } from './application/session-state.facade.js';
export {
  CommunityDialogReader,
  type CommunityDialogLookup,
  type CommunityDialogRead,
  type CommunityOpenTarget,
  type CommunityOpenTargetAuthority,
} from './application/community-dialog-reader.js';
export type { SessionState, SessionResponsibility } from './application/session-state.facade.js';

export {
  DialogTransferFacade,
  ConfirmChannelConsentFacade,
  TransferStateFacade,
  ChannelConsentFacade,
} from './application/dialog-transfer.js';
export type {
  TransferCommand,
  ConsentCommand,
  TransferState,
  TransferResponse,
  ConsentResponse,
} from './application/dialog-transfer.js';
export type { ChannelSelection, ConsentReference } from './domain/dialog-transfer.js';

export { ContactBindingFacade } from './application/contact-binding.js';
export type {
  ContactBindingCommand,
  ContactBindingResponse,
  BindingExecution,
} from './application/contact-binding.js';
export { prepareContactBinding } from './application/contact-binding-command.js';

export { HistoryFacade } from './application/history.js';
export type { HistoryReadQuery, HistoryIntegratedRead } from './application/history.js';

export { AccountLifecycleFacade } from './application/account-lifecycle.js';

export {
  ProviderReceiptsFacade,
  type ProviderReadObservation,
} from './application/provider-receipts.js';

export { OutgoingCommandUseCase } from './application/outgoing-command.js';
export {
  OutgoingPayloadParticipant,
  OutgoingPayloadRegistration,
} from './application/outgoing-command-payload.js';
export type {
  OutgoingPayloadContext,
  OutgoingPayloadLimits,
  AuthorizedOutgoingAttachment,
} from './application/outgoing-command-payload.js';

export type { OutgoingAttachmentLockPlan } from './application/outgoing-command-planning.js';
export type {
  OutgoingAttachmentAuthority,
  OutgoingAttachmentBinding,
} from './application/outgoing-attachment-binding.js';

export { registerOutgoingCommandBodyParser } from './presentation/outgoing-command-body-parser.js';

export {
  DeliveryRecoveryFacade,
  type DeliveryReceiptResult,
} from './application/delivery-recovery.facade.js';

export { MessageResourceReferencesFacade } from './application/message-resource-references.facade.js';
export type {
  MessageResourceTarget,
  OwningMessageReference,
  CheckedMessageResourceReference,
} from './application/message-resource-references.facade.js';

export { readDialogBindingRequestPhones } from './presentation/contact-body-parser.js';

export {
  InboundRuntimeFacade,
  InboundRuntimeRegistrationFacade,
  type InboundRuntimeRegistration,
} from './application/inbound-ingest-runtime.js';

export {
  MessagingRealtimeJournal,
  MessagingRealtimeWorkerSource,
  type RealtimeJournalPage,
  type RealtimeSubscriptionDelivery,
  type RealtimeWorkerConsumer,
  type RealtimeWorkerGrant,
} from './application/realtime-worker-source.js';
