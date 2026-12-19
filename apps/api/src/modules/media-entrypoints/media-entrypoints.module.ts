import { CabinetPrivateRichContentController } from './presentation/private-rich-content.controller.js';
import { PrivateRichContent } from './application/private-rich-content.js';
import { ConfigModule } from '#platform/config/config.module';
import { ScopedCommunityTree } from './application/scoped-community-tree.js';
import { ScopedCommunityTreeOwnership } from './application/scoped-community-tree-ownership.js';
import { StoryPageCursors } from './application/story-page-cursor.js';
import { CommunityMetadataController } from './presentation/community-metadata.controller.js';
import { ReadCurrentCommunity } from './application/community-metadata.use-case.js';
import {
  CommunityMetadataOwnership,
  CommunityMetadataSessions,
} from './application/community-metadata-authority.js';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { DocumentPayloadSource } from './application/document-payload-source.js';
import {
  DocumentPayload,
  UploadedPayload,
  DocumentPayloadLimits,
  ObservedDocumentPayloadLimits,
} from './application/document-payload.js';
import { VoiceInitialAuthority } from './application/voice-recording-initial.js';
import { VoiceRecordingRegistration } from './application/voice-recording-registration.js';
import { VoiceRecordingBinding } from './application/voice-recording-binding.js';
import { VoiceAttachedAuthority } from './application/voice-recording-attached.js';
import { ConnectionsModule, PrivateRichContentFacade } from '#modules/connections';
import {
  ScopedVoiceRecordings,
  DialogVoiceUploadAuthority,
} from './application/scoped-voice-recordings.js';
import { DurablePrepareVoiceRecording } from './application/voice-recording-durable.js';
import { VoicePreparationStages } from './application/voice-recording-stages.js';
import { VoicePreparationAuthority } from './application/voice-recording-authority.js';
import {
  StoredPreparedVoiceSource,
  VoicePreparationPayloadLimits,
  UnadmittedVoicePayloadLimits,
} from './application/voice-recording-source.js';
import { MediaDeliverySessions } from './application/media-delivery-sessions.js';
import { DeliverMedia } from './application/media-delivery.js';
import { MediaDeliveryAuthority } from './application/media-delivery-authority.js';
import {
  MediaDeliveryController,
  mediaDeliveryDescribePath,
  setMediaDeliveryPrivacyHeaders,
} from './presentation/media-delivery.controller.js';
import { MediaDeliveryResponse } from './presentation/media-delivery-response.js';
import { Module, RequestMethod, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import { AccessModule, AccessReadFacade } from '#modules/access';
import { IntegrationsModule } from '#modules/integrations';
import {
  CommunityOpenAuthority,
  ScopedCommunityOpenAuthority,
} from './application/community-open-authority.js';
import { StockCommunityJoinedAuthority } from './application/community-joined-authority.js';
import {
  CommunityPairCredential,
  CommunityPairOwnership,
} from './application/community-pair-ownership.js';
import { IdentityModule } from '#modules/identity';
import { MessagingModule, RichContentPeerFacade } from '#modules/messaging';
import {
  CheckAvatarAuthority,
  MediaModule,
  ReadStoryMedia,
  ReadStoryMetadata,
  ReadStoryPage,
  RichContentReadRegistration,
} from '#modules/media';
import { WorkspacesModule } from '#modules/workspaces';
import { DatabaseModule } from '#platform/database/database.module';
import { AttachmentAuthority } from './application/attachment-authority.js';
import { AttachmentStorageProducer } from './application/attachment-storage-producer.js';
import { AttachmentAssociations } from './application/attachment-associations.js';
import { AttachmentUseCase } from './application/attachments.use-case.js';
import { AttachmentSessions, AttachmentOperation } from './application/attachment-sessions.js';
import { AttachmentReads } from './application/attachment-reads.js';
import { AttachmentsController } from './presentation/attachments.controller.js';
import {
  CommunityChildAuthority,
  CommunityChildReads,
  CurrentCommunityJoinedAuthority,
} from './application/community-child-reads.js';
@Module({
  imports: [
    ConfigModule,
    ConnectionsModule,
    AccessModule,
    IntegrationsModule,
    IdentityModule,
    MessagingModule,
    MediaModule,
    WorkspacesModule,
    DatabaseModule,
  ],
  providers: [
    StoryPageCursors,
    ScopedCommunityTree,
    ScopedCommunityTreeOwnership,
    {
      provide: PrivateRichContent,
      useFactory: (
        ...[registration, plans, peers, provider, metadata, page, story, avatar, cursors]: [
          RichContentReadRegistration,
          AccessReadFacade,
          RichContentPeerFacade,
          PrivateRichContentFacade,
          ReadStoryMetadata,
          ReadStoryPage,
          ReadStoryMedia,
          CheckAvatarAuthority,
          StoryPageCursors,
        ]
      ) =>
        new PrivateRichContent({
          registration,
          plans,
          peers,
          provider,
          metadata,
          page,
          story,
          avatar,
          cursors,
        }),
      inject: [
        RichContentReadRegistration,
        AccessReadFacade,
        RichContentPeerFacade,
        PrivateRichContentFacade,
        ReadStoryMetadata,
        ReadStoryPage,
        ReadStoryMedia,
        CheckAvatarAuthority,
        StoryPageCursors,
      ],
    },
    CommunityMetadataSessions,
    CommunityMetadataOwnership,
    ReadCurrentCommunity,
    CommunityPairCredential,
    CommunityPairOwnership,
    { provide: CurrentCommunityJoinedAuthority, useClass: StockCommunityJoinedAuthority },
    { provide: CommunityOpenAuthority, useClass: ScopedCommunityOpenAuthority },
    CommunityChildAuthority,
    CommunityChildReads,
    DocumentPayloadSource,
    DocumentPayload,
    UploadedPayload,
    { provide: DocumentPayloadLimits, useClass: ObservedDocumentPayloadLimits },
    VoiceRecordingRegistration,
    VoiceInitialAuthority,
    VoiceRecordingBinding,
    VoiceAttachedAuthority,
    DurablePrepareVoiceRecording,
    DialogVoiceUploadAuthority,
    ScopedVoiceRecordings,
    VoicePreparationStages,
    VoicePreparationAuthority,
    StoredPreparedVoiceSource,
    { provide: VoicePreparationPayloadLimits, useClass: UnadmittedVoicePayloadLimits },
    MediaDeliverySessions,
    DeliverMedia,
    MediaDeliveryAuthority,
    MediaDeliveryResponse,
    AttachmentAuthority,
    AttachmentStorageProducer,
    AttachmentAssociations,
    AttachmentOperation,
    AttachmentUseCase,
    AttachmentReads,
    AttachmentSessions,
  ],
  controllers: [
    AttachmentsController,
    CommunityMetadataController,
    CabinetPrivateRichContentController,
  ],
  exports: [
    DurablePrepareVoiceRecording,
    ScopedCommunityTree,
    PrivateRichContent,
    DeliverMedia,
    MediaDeliveryResponse,
    ScopedVoiceRecordings,
    CommunityOpenAuthority,
    CurrentCommunityJoinedAuthority,
    CommunityChildReads,
    MediaDeliverySessions,
    AttachmentReads,
    AttachmentSessions,
  ],
})
export class MediaEntrypointsModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(function mediaDeliveryPrivacyHeaders(
        _request: IncomingMessage,
        response: ServerResponse,
        next: () => void,
      ): void {
        // The global credential guard can reject before the controller runs.
        setMediaDeliveryPrivacyHeaders(response);
        next();
      })
      // Nest also applies GET middleware to implicit HEAD requests.
      .exclude({
        path: 'subjects/' + mediaDeliveryDescribePath,
        method: RequestMethod.HEAD,
        version: '1',
      })
      .forRoutes(MediaDeliveryController);
  }
}
