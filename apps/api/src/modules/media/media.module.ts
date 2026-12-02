import { ReadStoryMedia } from './application/story-media.js';
import { ApplyStoryEvent } from './application/story-ingress.js';
import { CheckAvatarAuthority } from './application/avatar-authority.js';
import {
  ReadStoryMetadata,
  StoryAuthority,
  StoryMetadataStore,
} from './application/rich-content.js';
import { PostgresRichContentAuthority } from './infrastructure/rich-content-adapter.js';
import { PostgresStoryMetadataStore } from './infrastructure/persistence/drizzle-story-metadata.repository.js';
import { VoicePreparationFiles } from './application/voice-preparation-files.js';
import { VoicePreparationRecords } from './application/voice-preparation-records.js';
import { PostgresVoicePreparations } from './infrastructure/persistence/voice-recording.repository.js';
import { VoicePreparationRecovery } from './application/voice-preparation-recovery.js';
import { VoiceNormalizer } from './domain/voice-recording.js';
import { PrivateVoiceNormalizer } from './infrastructure/voice-private-transport.js';
import { AppConfig } from '#platform/config/app-config';
import { MediaDelivery } from './application/media-delivery.js';
import { MediaDeliveryRepresentation } from './domain/media-delivery.js';
import { BoundedMediaDeliveryRepresentation } from './infrastructure/media-delivery-adapter.js';
import { PostgresAttachmentAvailabilityRecovery } from './infrastructure/persistence/attachment-availability-recovery.repository.js';
import { AttachmentAvailabilityRecovery } from './application/attachment-availability.facade.js';
import { AttachmentRecovery } from './application/attachment-recovery.js';
import { AttachmentAvailabilityFacade } from './application/attachment-availability.facade.js';
import { PostgresAttachmentAvailability } from './infrastructure/persistence/attachment-availability.repository.js';
import { AttachmentsFacade } from './application/attachments.facade.js';
import { ManageAttachments } from './application/attachments.js';
import { AttachmentRepository } from './application/attachment-repository.js';
import { AttachmentStorage } from './application/attachment-storage.js';
import { PostgresAttachmentUploads } from './infrastructure/persistence/drizzle-attachments.repository.js';
import { PrivateAttachmentStorage } from './infrastructure/private-attachment-storage.js';
import { ConfigModule } from '#platform/config/config.module';
import { HistoryAttachmentsFacade } from './application/history-attachments.facade.js';
import { PostgresHistoryAttachments } from './infrastructure/history-attachments.adapter.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '#platform/database/database.module';
import { AttachmentReferenceFacade } from './application/attachment-reference.facade.js';
import { PostgresAttachmentReferences } from './infrastructure/attachment-reference.adapter.js';
@Module({
  imports: [DatabaseModule, ConfigModule],
  providers: [
    PostgresRichContentAuthority,
    { provide: StoryAuthority, useExisting: PostgresRichContentAuthority },
    { provide: StoryMetadataStore, useClass: PostgresStoryMetadataStore },
    {
      provide: ApplyStoryEvent,
      inject: [StoryAuthority, StoryMetadataStore],
      useFactory: (authority: StoryAuthority, store: StoryMetadataStore) =>
        new ApplyStoryEvent(authority, store, Date.now),
    },
    {
      provide: ReadStoryMetadata,
      inject: [StoryAuthority, StoryMetadataStore],
      useFactory: (authority: StoryAuthority, store: StoryMetadataStore) =>
        new ReadStoryMetadata(authority, store, Date.now),
    },
    {
      provide: ReadStoryMedia,
      inject: [PostgresRichContentAuthority, StoryMetadataStore, MediaDeliveryRepresentation],
      useFactory: (
        authority: PostgresRichContentAuthority,
        store: PostgresStoryMetadataStore,
        representation: MediaDeliveryRepresentation,
      ) => new ReadStoryMedia(authority, store, representation, Date.now),
    },
    {
      provide: CheckAvatarAuthority,
      inject: [PostgresRichContentAuthority],
      useFactory: (authority: PostgresRichContentAuthority) => new CheckAvatarAuthority(authority),
    },
    VoicePreparationFiles,
    { provide: VoicePreparationRecords, useClass: PostgresVoicePreparations },
    {
      provide: VoiceNormalizer,
      inject: [AppConfig],
      useFactory: (config: AppConfig) => new PrivateVoiceNormalizer(config.mediaStorageRoot),
    },
    VoicePreparationRecovery,
    MediaDelivery,
    { provide: MediaDeliveryRepresentation, useClass: BoundedMediaDeliveryRepresentation },
    AttachmentRecovery,
    { provide: AttachmentAvailabilityRecovery, useClass: PostgresAttachmentAvailabilityRecovery },
    { provide: AttachmentAvailabilityFacade, useClass: PostgresAttachmentAvailability },
    { provide: AttachmentsFacade, useClass: ManageAttachments },
    { provide: AttachmentRepository, useClass: PostgresAttachmentUploads },
    { provide: AttachmentStorage, useClass: PrivateAttachmentStorage },
    { provide: AttachmentReferenceFacade, useClass: PostgresAttachmentReferences },
    { provide: HistoryAttachmentsFacade, useClass: PostgresHistoryAttachments },
  ],
  exports: [
    ApplyStoryEvent,
    ReadStoryMetadata,
    CheckAvatarAuthority,
    VoicePreparationFiles,
    VoicePreparationRecords,
    VoiceNormalizer,
    VoicePreparationRecovery,
    MediaDelivery,
    AttachmentRecovery,
    AttachmentAvailabilityFacade,
    AttachmentsFacade,
    AttachmentReferenceFacade,
    HistoryAttachmentsFacade,
  ],
})
export class MediaModule {}
