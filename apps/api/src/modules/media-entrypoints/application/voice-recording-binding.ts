import { VoiceInitialAuthority } from './voice-recording-initial.js';
import { Injectable } from '@nestjs/common';
import {
  MessageAttachmentReferencesFacade,
  type AuthorizedOutgoingAttachment,
  type OutgoingAttachmentAuthority,
  type OutgoingAttachmentBinding,
} from '#modules/messaging';
import {
  AttachmentsFacade,
  VoiceRecordingError,
  type VoicePreparationRecord,
} from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { VoiceAttachedAuthority } from './voice-recording-attached.js';

@Injectable()
export class VoiceRecordingBinding {
  constructor(
    readonly attached: VoiceAttachedAuthority,
    readonly initial: VoiceInitialAuthority,
    private readonly references: MessageAttachmentReferencesFacade,
    private readonly media: AttachmentsFacade,
  ) {}
  async bind(
    scope: TransactionScope,
    authority: OutgoingAttachmentAuthority,
    item: AuthorizedOutgoingAttachment,
    row: VoicePreparationRecord,
  ): Promise<OutgoingAttachmentBinding> {
    if (!authority.messageId) throw new VoiceRecordingError('unavailable');
    const { message } = await this.attached.authorize(
      scope,
      authority.proof,
      item,
      authority.messageId,
    );
    if (message.sessionId !== row.sessionId || message.attachmentIds.length !== 0)
      throw new VoiceRecordingError('unavailable');
    const recorded = await this.references.record(scope, {
      subjectId: row.subjectId,
      messageId: authority.messageId,
      kinds: ['voice'],
    });
    const descriptor = recorded.attachmentIds[0];
    if (
      recorded.messageId !== authority.messageId ||
      recorded.attachmentIds.length !== 1 ||
      !descriptor
    )
      throw new VoiceRecordingError('unavailable');
    const upload = await this.media.associate(scope, row, {
      id: item.attachmentId,
      key: row.id,
      messageId: authority.messageId,
      attachmentId: descriptor,
    });
    if (upload.messageId !== authority.messageId || upload.attachmentId !== descriptor)
      throw new VoiceRecordingError('unavailable');
    return voiceBinding(item, authority.messageId, descriptor);
  }
}
export function voiceBinding(
  item: AuthorizedOutgoingAttachment,
  messageId: string,
  messageAttachmentId: string,
): OutgoingAttachmentBinding {
  if (!item.sha256) throw new VoiceRecordingError('unavailable');
  return { ...item, messageId, messageAttachmentId, sha256: item.sha256 };
}
