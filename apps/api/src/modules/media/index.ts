export { MediaModule } from './media.module.js';
export { AttachmentReferenceFacade } from './application/attachment-reference.facade.js';
export type {
  RecordedAttachmentMessage,
  StageAttachmentReferences,
} from './application/attachment-reference.facade.js';
export type { AttachmentKind } from './domain/attachment-descriptors.js';

export { HistoryAttachmentsFacade } from './application/history-attachments.facade.js';
export type {
  HistoryAttachmentBinding,
  HistoryAttachmentRequest,
  HistoryAttachmentResult,
} from './application/history-attachments.facade.js';

export { AttachmentsFacade } from './application/attachments.facade.js';
export type {
  AttachmentReadAuthority,
  NativeStickerSource,
  PrivateAttachmentBytes,
  UploadContent,
  UploadMetadata,
  UploadOwner,
} from './domain/attachments.js';
export {
  InvalidAttachmentError,
  AttachmentUnavailableError,
  validateUploadContent,
} from './domain/attachments.js';
export { AttachmentAvailabilityFacade } from './application/attachment-availability.facade.js';
export type {
  AttachmentAvailabilityTarget,
  InitializeAttachmentAvailability,
  CompleteAttachmentAvailability,
} from './application/attachment-availability.facade.js';
export { AttachmentRecovery } from './application/attachment-recovery.js';

export { MediaDelivery } from './application/media-delivery.js';
export { InvalidMediaRangeError } from './domain/media-delivery.js';
export type { PreparedMediaDelivery, MediaDeliveryState } from './domain/media-delivery.js';
export { projectAttachmentEcho } from './domain/attachment-echo.js';
export type { AttachmentEchoCandidate } from './domain/attachment-echo.js';

export {
  VoiceNormalizer,
  VoiceNativeProcess,
  VoiceRecordingError,
  assertVoiceBytes,
} from './domain/voice-recording.js';
export type {
  NormalizedVoice,
  VoiceProvider,
  VoiceNativeRequest,
  VoiceNativeHandle,
} from './domain/voice-recording.js';

export { VoicePreparationConflictError, voiceAttempt } from './domain/voice-preparation.js';
export type {
  VoicePreparationRecord,
  VoicePreparationContext,
  VoicePreparationAttempt,
  VoicePreparationState,
} from './domain/voice-preparation.js';
export { VoicePreparationRecovery } from './application/voice-preparation-recovery.js';

export { VoicePreparationRecords } from './application/voice-preparation-records.js';

export { VoicePreparationFiles } from './application/voice-preparation-files.js';

export type {
  OutboundAttachmentAuthority,
  PreparedOutboundAttachment,
} from './domain/attachments.js';

export {
  CurrentRichContentSource,
  RichContentReadRegistration,
  ReadStoryMetadata,
  storyAuthorLock,
} from './application/rich-content.js';
export type {
  AvatarReadRequest,
  RichContentRequest,
  RichContentReadRequest,
  RichContentReadSource,
  StoryIngressRequest,
  StoryIngress,
  StoryIngressResult,
  StoryInScopeResult,
  StoryReadAccess,
  StoryReadRequest,
  StoryReadResult,
  StoryPosition,
} from './application/rich-content.js';
export type { StoryMediaDescriptor } from './domain/rich-content.js';
export { ApplyStoryEvent } from './application/story-ingress.js';
export { CheckAvatarAuthority } from './application/avatar-authority.js';

export { DialogMediaPurge } from './application/dialog-media-purge.js';

export {
  CommunityMetadata,
  CommunitySnapshots,
  type StoredSnapshot,
  type CommunityAuthority,
  type CommunityDialogs,
  type CommunityMetadataAccess,
  type CommunityMetadataResult,
} from './application/communities.js';
export { ReadStoryMedia } from './application/story-media.js';
export {
  ReadStoryPage,
  type StoryPageCursor,
  type StoryPageResult,
} from './application/story-page.js';
export { sameCommunityAccount } from './domain/communities.js';
export { ScopedCommunitySnapshots } from './application/community-ports.js';

export { maintenanceMedia } from './infrastructure/messagebox-maintenance-adapter.js';
export type { MaintenanceMedia, MaintenanceFile } from './application/messagebox-maintenance.js';
