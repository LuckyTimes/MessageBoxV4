import { mediaKind } from './cabinet-credentials.js';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import type { OwningMessageReference, OutgoingPayloadContext } from '#modules/messaging';
import { HistoryAttachmentsFacade, VoiceRecordingError, type UploadMetadata } from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { type CheckedDeliveryRead, AttachmentReads } from './attachment-reads.js';

/** Historical read authority deliberately does not require a fresh active send session. */
@Injectable()
export class VoiceAttachedAuthority {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  constructor(
    private readonly access: AccessFacade,
    private readonly dialog: DialogEmbedFacade,
    private readonly reads: AttachmentReads,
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
      kind: mediaKind(proof, this.cabinet, this.dialog),
      proof,
    });
    const checked = await this.reads.authorizeDelivery(scope, principal, {
      subjectId: context.subjectId,
      messageId,
      expectedGeneration: context.dialogGeneration,
    });
    const { messageBinding, tenantId, uploaderId, attachmentIds } = checked.authority;
    if (
      !messageBinding ||
      tenantId !== context.tenantId ||
      uploaderId !== context.actorId ||
      messageBinding.accountId !== context.accountId ||
      messageBinding.conversationId !== context.conversationId
    )
      throw new VoiceRecordingError('unavailable');
    return { checked, message: { ...messageBinding, messageId, attachmentIds } };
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
