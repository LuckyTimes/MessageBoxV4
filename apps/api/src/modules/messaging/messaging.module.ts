import { inboundIngestProviders, InboundIngestController } from './inbound-ingest.providers.js';
import {
  InboundRuntimeFacade,
  InboundRuntimeRegistrationFacade,
} from './application/inbound-ingest-runtime.js';
import {
  OutgoingOperationCapabilities,
  OutgoingOperationPreparation,
  OutgoingOperationProducer,
  OutgoingOperationResource,
} from './application/outgoing-operation-capabilities.js';
import { OutboundWorkerPayload } from './application/outbound-worker-payload.js';
import { OutboundWorkerAccount } from './application/outbound-worker-account.js';
import { OutboundWorkerLookupRegistration } from './application/outbound-worker-lookup-registration.js';
import { OutboundWorkerLookupAuthority } from './application/outbound-worker-lookup-authority.js';
import { OutboundWorkerLookup } from './application/outbound-worker-lookup.js';
import { OutboundWorkerEffects } from './application/outbound-worker-effects.js';
import { OutboundWorker } from './application/outbound-worker.js';
import { outboundWorkerPolicyProviders } from './application/outbound-worker-policy.js';
import { OutboundWorkerTransport } from './application/outbound-worker-transport.js';
import { OutboundWorkerRepository } from './application/outbound-worker.repository.js';
import { PostgresOutboundWorker } from './infrastructure/outbound-worker.repository.js';
import { OutgoingOriginTransaction } from './application/outgoing-origin-transaction.js';
import { OutboundOutboxRepository } from './application/outbound-outbox.js';
import { PostgresOutboundOutbox } from './infrastructure/outbound-outbox-adapter.js';
import { OutgoingAttachmentPlanning } from './application/outgoing-attachment-planning.js';
import { OutgoingPayloadRegistry } from './infrastructure/outgoing-payload-registry.js';
import { MessageResourceReferencesFacade } from './application/message-resource-references.facade.js';
import { CurrentMessageResourceReferences } from './application/current-message-resource-references.js';
import { deliveryRecoveryProviders } from './delivery-recovery.providers.js';
import { DeliveryRecoveryFacade } from './application/delivery-recovery.facade.js';
import { DeliveryRecoveryController } from './presentation/delivery-recovery.controller.js';
import { outgoingCommandProviders } from './infrastructure/outgoing-policy-authority.adapter.js';
import { OutgoingCommandOperation } from './application/outgoing-command-operation.js';
import {
  OutgoingCommandPolicy,
  OutgoingAccountPolicy,
} from './application/outgoing-command-policy.js';
import {
  OutgoingCommandPayload,
  OutgoingPayloadParticipant,
  OutgoingPayloadRegistration,
} from './application/outgoing-command-payload.js';
import { OutgoingCommandRepository } from './application/outgoing-command.repository.js';
import { PostgresOutgoingCommands } from './infrastructure/outgoing-command-adapter.js';
import { OutgoingCommandController } from './presentation/outgoing-command.controller.js';
import {
  PublishProviderBoundary,
  ProviderBoundaryOperation,
  ProviderBoundaryRepository,
} from './application/provider-read-boundaries.js';
import { ProviderReadBoundaryAuthority } from './application/provider-read-boundary-authority.js';
import { PostgresProviderBoundaries } from './infrastructure/provider-read-boundaries-adapter.js';
import { ProviderReadBoundariesController } from './presentation/provider-read-boundaries.controller.js';
import { ProviderReceiptsFacade } from './application/provider-receipts.js';
import { PostgresProviderReceipts } from './infrastructure/provider-receipts-adapter.js';
import {
  MarkReadUseCase,
  MarkReadOperation,
  WriteReadBatch,
  MessageReadRepository,
} from './application/message-reads.js';
import { MessageReadEligibility } from './application/message-read-eligibility.js';
import { DrizzleMessageReadRepository } from './infrastructure/message-reads-adapter.js';
import { MessageReadsController } from './presentation/message-reads.controller.js';
import { AccountLifecycleFacade } from './application/account-lifecycle.js';
import { PostgresAccountLifecycle } from './infrastructure/persistence/account-lifecycle.adapter.js';
import { ConnectionsModule } from '#modules/connections';
import { AppConfig } from '#platform/config/app-config';
import * as History from './application/history.js';
import { HistoryRepository } from './application/history-repository.js';
import { HistoryOperation } from './application/history-operation.js';
import { HistoryPage } from './application/history-page.js';
import { HistoryOwners } from './application/history-owners.js';
import { ReadHistoryUseCase } from './application/history-use-case.js';
import { PostgresHistoryReader } from './infrastructure/history-adapter.js';
import { EncryptedHistoryCursor } from './infrastructure/history-cursor.js';
import { CurrentHistoryContextFactory } from './infrastructure/history-context.js';
import { HistoryController } from './presentation/history.controller.js';
import { deletionPreviewProviders } from './infrastructure/dialog-delete-adapter.js';
import { DialogDeletionPreviewController } from './presentation/dialog-delete.controller.js';
import { ContactBindingFacade, ContactBindingRepository } from './application/contact-binding.js';
import { ContactBindingUseCase } from './application/contact-binding-use-case.js';
import { ContactBindingOperation } from './application/contact-binding-operation.js';
import { ContactBindingTransaction } from './application/contact-binding-transaction.js';
import { ContactBindingPolicy } from './application/contact-binding-policy.js';
import { ContactBindingContacts } from './application/contact-binding-contacts.js';
import { PostgresContactBinding } from './infrastructure/contact-binding-adapter.js';
import { ContactBindingController } from './presentation/contact-binding.controller.js';
import {
  DialogTransferFacade,
  ConfirmChannelConsentFacade,
  TransferStateFacade,
  ChannelConsentFacade,
  DialogTransferRepository,
} from './application/dialog-transfer.js';
import {
  TransferDialogUseCase,
  ConfirmChannelConsentUseCase,
} from './application/dialog-transfer-use-cases.js';
import { DialogTransferTransaction } from './application/dialog-transfer-transaction.js';
import { CurrentChannelConsent } from './application/current-channel-consent.js';
import {
  GetTransferStateUseCase,
  ReadTransferStateOperation,
} from './application/get-transfer-state.js';
import { DialogTransferOperation } from './application/dialog-transfer-operation.js';
import { ChannelConsentOperation } from './application/channel-consent-operation.js';
import { ChannelConsentPolicy } from './application/channel-consent-policy.js';
import { PostgresDialogTransferRepository } from './infrastructure/dialog-transfer-adapter.js';
import { DialogTransferController } from './presentation/dialog-transfer.controller.js';
import { DialogSessionsFacade } from './application/dialog-sessions.facade.js';
import { DialogSessionsUseCase } from './application/dialog-sessions.js';
import { DialogSessionsOperation } from './application/dialog-sessions.operation.js';
import { DialogSessionRepository } from './application/dialog-session.repository.js';
import { PendingSessionAttachment } from './application/pending-session-attachment.js';
import * as SessionReads from './infrastructure/persistence/community-dialog.query.js';
import { DrizzleDialogSessionsRepository } from './infrastructure/persistence/drizzle-dialog-sessions.repository.js';
import { PostgresPendingSessionAttachment } from './infrastructure/persistence/pending-session-attachment.adapter.js';
import { DialogSessionsController } from './presentation/dialog-sessions.controller.js';
import { MediaModule } from '#modules/media';
import { MessageAttachmentReferencesFacade } from './application/message-attachment-references.facade.js';
import { PostgresMessageAttachmentReferences } from './infrastructure/message-attachment-references.adapter.js';
import { GroupReferencesFacade } from './application/group-references.facade.js';
import { PostgresGroupReferences } from './infrastructure/persistence/group-references.query.js';
import { ListDialogsUseCase } from './application/list-dialogs.use-case.js';
import { DialogListController } from './presentation/dialog-list.controller.js';
import { GetContactDetailsUseCase } from './application/get-contact-details.use-case.js';
import { ContactDetailsReader } from './application/contact-details.js';
import { ReadContactDetailsOperation } from './application/read-contact-details.operation.js';
import { PostgresContactDetailsReader } from './infrastructure/persistence/contact-details.query.js';
import { ContactFacade, ContactCardReader } from './application/contact.facade.js';
import { CurrentContactFacade } from './application/current-contact.facade.js';
import { PostgresContactCardReader } from './infrastructure/persistence/contact-card.query.js';
import { ContactListRepository } from './application/contact-list.repository.js';
import { ListContactsOperation } from './application/list-contacts.operation.js';
import { ListContactsUseCase } from './application/list-contacts.use-case.js';
import { ListCursor } from './application/list-cursor.js';
import { EncryptedListCursor } from './infrastructure/list-cursor.adapter.js';
import { PostgresContactListRepository } from './infrastructure/persistence/contact-list.query.js';
import { ContactsController } from './presentation/contacts.controller.js';
import { AuditModule } from '#modules/audit';
import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { ConfigModule } from '#platform/config/config.module';
import { DatabaseModule } from '#platform/database/database.module';
import { IdentityModule } from '#modules/identity';
import { AccessModule } from '#modules/access';
import { ContactRepository } from './application/contact.repository.js';
import { CreateContactOperation } from './application/create-contact.operation.js';
import { CreateContactUseCase } from './application/create-contact.use-case.js';
import { DrizzleContactRepository } from './infrastructure/persistence/drizzle-contact.repository.js';
import { conversationResolveProviders } from './infrastructure/conversation-resolve-adapter.js';
import { ConversationResolveController } from './presentation/conversation-resolve.controller.js';
import * as Realtime from './realtime-control.providers.js';
@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    IdentityModule,
    AccessModule,
    AuditModule,
    MediaModule,
    ConnectionsModule,
  ],
  controllers: [
    InboundIngestController,
    DeliveryRecoveryController,
    OutgoingCommandController,
    ProviderReadBoundariesController,
    MessageReadsController,
    HistoryController,
    DialogDeletionPreviewController,
    ContactBindingController,
    ConversationResolveController,
    ContactsController,
    DialogListController,
    DialogSessionsController,
    DialogTransferController,
    Realtime.RealtimeControlController,
  ],
  exports: [
    ...Realtime.realtimeControlExports,
    OutboundWorker,
    InboundRuntimeRegistrationFacade,
    InboundRuntimeFacade,
    OutgoingPayloadRegistration,
    MessageResourceReferencesFacade,
    DeliveryRecoveryFacade,
    ProviderReceiptsFacade,
    AccountLifecycleFacade,
    History.HistoryFacade,
    ContactBindingFacade,
    DialogTransferFacade,
    ConfirmChannelConsentFacade,
    TransferStateFacade,
    ChannelConsentFacade,
    GroupReferencesFacade,
    MessageAttachmentReferencesFacade,
    DialogSessionsFacade,
    ...SessionReads.sessionReadExports,
  ],
  providers: [
    ...inboundIngestProviders,
    ...Realtime.realtimeControlProviders,
    ...conversationResolveProviders,
    OutgoingOperationCapabilities,
    OutgoingOperationPreparation,
    OutgoingOperationProducer,
    OutgoingOperationResource,
    OutboundWorkerPayload,
    OutboundWorkerAccount,
    OutboundWorkerEffects,
    OutboundWorkerLookup,
    OutboundWorkerLookupAuthority,
    OutboundWorkerLookupRegistration,
    OutboundWorker,
    ...outboundWorkerPolicyProviders,
    OutboundWorkerTransport,
    { provide: OutboundWorkerRepository, useClass: PostgresOutboundWorker },
    { provide: OutboundOutboxRepository, useClass: PostgresOutboundOutbox },
    { provide: MessageResourceReferencesFacade, useClass: CurrentMessageResourceReferences },
    ...deliveryRecoveryProviders,
    OutgoingOriginTransaction,
    ...outgoingCommandProviders,
    OutgoingAttachmentPlanning,
    OutgoingPayloadRegistry,
    OutgoingCommandOperation,
    OutgoingCommandPolicy,
    OutgoingAccountPolicy,
    OutgoingCommandPayload,
    { provide: OutgoingPayloadParticipant, useExisting: OutgoingPayloadRegistry },
    { provide: OutgoingPayloadRegistration, useExisting: OutgoingPayloadRegistry },
    { provide: OutgoingCommandRepository, useClass: PostgresOutgoingCommands },
    PublishProviderBoundary,
    ProviderBoundaryOperation,
    ProviderReadBoundaryAuthority,
    { provide: ProviderBoundaryRepository, useClass: PostgresProviderBoundaries },
    { provide: ProviderReceiptsFacade, useClass: PostgresProviderReceipts },
    MarkReadUseCase,
    MarkReadOperation,
    WriteReadBatch,
    MessageReadEligibility,
    { provide: MessageReadRepository, useClass: DrizzleMessageReadRepository },
    { provide: AccountLifecycleFacade, useClass: PostgresAccountLifecycle },
    { provide: History.HistoryFacade, useClass: ReadHistoryUseCase },
    { provide: HistoryRepository, useClass: PostgresHistoryReader },
    { provide: History.HistoryContextFactory, useClass: CurrentHistoryContextFactory },
    {
      provide: History.HistoryCursorCodec,
      useFactory: (config: AppConfig) => new EncryptedHistoryCursor(config.historyCursorKey),
      inject: [AppConfig],
    },
    HistoryOperation,
    ...deletionPreviewProviders,
    { provide: History.HistoryReadCheckpoint, useExisting: HistoryOperation },
    HistoryOwners,
    HistoryPage,
    { provide: ContactBindingFacade, useClass: ContactBindingUseCase },
    { provide: ContactBindingRepository, useClass: PostgresContactBinding },
    ContactBindingOperation,
    ContactBindingTransaction,
    ContactBindingPolicy,
    ContactBindingContacts,
    { provide: DialogTransferFacade, useClass: TransferDialogUseCase },
    { provide: ConfirmChannelConsentFacade, useClass: ConfirmChannelConsentUseCase },
    { provide: TransferStateFacade, useClass: GetTransferStateUseCase },
    { provide: ChannelConsentFacade, useClass: CurrentChannelConsent },
    { provide: DialogTransferRepository, useClass: PostgresDialogTransferRepository },
    DialogTransferTransaction,
    DialogTransferOperation,
    ChannelConsentOperation,
    ChannelConsentPolicy,
    ReadTransferStateOperation,
    { provide: DialogSessionsFacade, useClass: DialogSessionsUseCase },
    { provide: DialogSessionRepository, useClass: DrizzleDialogSessionsRepository },
    { provide: PendingSessionAttachment, useClass: PostgresPendingSessionAttachment },
    DialogSessionsOperation,
    ...SessionReads.sessionReadProviders,
    { provide: MessageAttachmentReferencesFacade, useClass: PostgresMessageAttachmentReferences },
    { provide: GroupReferencesFacade, useClass: PostgresGroupReferences },
    ListDialogsUseCase,
    { provide: ContactDetailsReader, useClass: PostgresContactDetailsReader },
    ReadContactDetailsOperation,
    GetContactDetailsUseCase,
    { provide: ContactFacade, useClass: CurrentContactFacade },
    { provide: ContactCardReader, useClass: PostgresContactCardReader },
    { provide: ContactRepository, useClass: DrizzleContactRepository },
    { provide: ContactListRepository, useClass: PostgresContactListRepository },
    { provide: ListCursor, useClass: EncryptedListCursor },
    ListContactsOperation,
    ListContactsUseCase,
    CreateContactOperation,
    CreateContactUseCase,
  ],
})
export class MessagingModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(Realtime.realtimeControlNoStore).forRoutes(Realtime.RealtimeControlController);
  }
}
