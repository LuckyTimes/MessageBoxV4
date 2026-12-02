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
  ReadStoryMetadata,
  storyAuthorLock,
} from './application/rich-content.js';
export type {
  AvatarReadRequest,
  RichContentRequest,
  StoryIngressRequest,
  StoryIngress,
  StoryIngressResult,
  StoryInScopeResult,
  StoryReadAccess,
  StoryReadRequest,
  StoryReadResult,
} from './application/rich-content.js';
export type { StoryMediaDescriptor } from './domain/rich-content.js';
export { ApplyStoryEvent } from './application/story-ingress.js';
export { CheckAvatarAuthority } from './application/avatar-authority.js';
