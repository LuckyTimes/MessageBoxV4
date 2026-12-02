import { Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import {
  MessageResourceReferencesFacade,
  type OwningMessageReference,
  type OutgoingPayloadContext,
} from '#modules/messaging';
import { HistoryAttachmentsFacade, VoiceRecordingError, type UploadMetadata } from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { type CheckedDeliveryRead, AttachmentReads } from './attachment-reads.js';

/** Historical read authority deliberately does not require a fresh active send session. */
@Injectable()
export class VoiceAttachedAuthority {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AttachmentReads,
    private readonly references: MessageResourceReferencesFacade,
    private readonly descriptors: HistoryAttachmentsFacade,
  ) {}
  async authorize(
    scope: TransactionScope,
    proof: unknown,
    context: OutgoingPayloadContext,
    messageId: string,
  ): Promise<Readonly<{ checked: CheckedDeliveryRead; message: OwningMessageReference }>> {
    const result = await this.resolve(scope, proof, context, messageId);
    await this.reads.revalidateDelivery(scope, result.checked);
    return result;
  }
  private async resolve(
    scope: TransactionScope,
    proof: unknown,
    context: OutgoingPayloadContext,
    messageId: string,
  ): Promise<Readonly<{ checked: CheckedDeliveryRead; message: OwningMessageReference }>> {
    const principal = await this.access.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const checked = await this.reads.authorizeDelivery(scope, principal, {
      subjectId: context.subjectId,
      messageId,
      expectedGeneration: context.dialogGeneration,
    });
    const actual = await this.references.revalidate(scope, checked.reference);
    const message = actual.message;
    if (
      !message ||
      actual.tenantId !== context.tenantId ||
      actual.actorUserId !== context.actorId ||
      message.accountId !== context.accountId ||
      message.conversationId !== context.conversationId
    )
      throw new VoiceRecordingError('unavailable');
    return { checked, message };
  }
  async verify(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    upload: UploadMetadata,
    proof: unknown,
  ): Promise<void> {
    if (!upload.messageId || !upload.attachmentId) throw new VoiceRecordingError('unavailable');
    const { checked, message } = await this.resolve(scope, proof, context, upload.messageId);
    if (JSON.stringify(message.attachmentIds) !== JSON.stringify([upload.attachmentId]))
      throw new VoiceRecordingError('unavailable');
    const found = await this.descriptors.read(scope, [
      {
        message: {
          tenantId: context.tenantId,
          subjectId: context.subjectId,
          messageId: upload.messageId,
          conversationId: context.conversationId,
          accountId: context.accountId,
          dialogGeneration: context.dialogGeneration,
        },
        attachmentIds: [upload.attachmentId],
      },
    ]);
    if (found[0]?.attachments[0]?.kind !== 'voice') throw new VoiceRecordingError('unavailable');
    await this.reads.revalidateDelivery(scope, checked);
  }
}
