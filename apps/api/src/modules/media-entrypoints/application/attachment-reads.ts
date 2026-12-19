import { Injectable } from '@nestjs/common';
import { AccessReadFacade, SessionResourceAuthorityFacade } from '#modules/access';
import { MessageResourceReferencesFacade, type MessageResourceTarget } from '#modules/messaging';
import {
  AttachmentsFacade,
  type AttachmentReadAuthority,
  type PrivateAttachmentBytes,
} from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';

export interface CheckedDeliveryRead {
  readonly plan: object;
  readonly reference: object;
  readonly permission: object;
  readonly authority: AttachmentReadAuthority;
  readonly stamp: string;
}
/** Called only within a live authorized transaction. No path or reusable URL is disclosed. */
@Injectable()
export class AttachmentReads {
  constructor(
    private readonly reads: AccessReadFacade,
    private readonly references: MessageResourceReferencesFacade,
    private readonly resources: SessionResourceAuthorityFacade,
    private readonly media: AttachmentsFacade,
  ) {}
  async discover(
    scope: TransactionScope,
    context: unknown,
    target: MessageResourceTarget,
  ): Promise<readonly string[]> {
    const plan = await this.reads.create(scope, context);
    const reference = await this.references.load(scope, plan, {
      subjectId: target.subjectId,
      expectedGeneration: target.expectedGeneration,
      messageId: null,
    });
    const current = await this.references.revalidate(scope, reference);
    const permission = await this.resources.authorizeReplay(
      scope,
      context,
      current.sessionResource,
      {
        expectedGeneration: target.expectedGeneration,
      },
    );
    return (await this.resources.revalidateReplay(scope, permission)).resource
      .conversationAccountIds;
  }
  async read(
    scope: TransactionScope,
    context: unknown,
    input: Readonly<{
      target: MessageResourceTarget;
      uploadId: string;
    }>,
  ): Promise<PrivateAttachmentBytes> {
    const plan = await this.reads.create(scope, context);
    const reference = await this.references.load(scope, plan, input.target);
    const current = await this.references.revalidate(scope, reference);
    const result = await this.media.read(
      scope,
      {
        tenantId: current.tenantId,
        uploaderId: current.actorUserId,
        subjectId: current.subjectId,
        generation: current.dialogGeneration,
        messageId: current.message?.messageId ?? null,
        attachmentIds: current.message?.attachmentIds ?? [],
      },
      input.uploadId,
    );
    await this.references.revalidate(scope, reference);
    await this.reads.revalidate(scope, plan);
    return result;
  }
  async authorizeDelivery(
    scope: TransactionScope,
    context: unknown,
    target: MessageResourceTarget,
    stickerAttachmentId?: string,
  ): Promise<CheckedDeliveryRead> {
    const plan = await this.reads.create(scope, context);
    const reference = await this.references.load(scope, plan, {
      subjectId: target.subjectId,
      expectedGeneration: target.expectedGeneration,
      messageId: target.messageId,
      ...(stickerAttachmentId && { stickerAttachmentId }),
    });
    const current = await this.references.revalidate(scope, reference);
    const permission = await this.resources.authorizeReplay(
      scope,
      context,
      current.sessionResource,
      { expectedGeneration: target.expectedGeneration },
    );
    const authority: AttachmentReadAuthority = {
      tenantId: current.tenantId,
      uploaderId: current.actorUserId,
      subjectId: current.subjectId,
      generation: current.dialogGeneration,
      messageId: current.message?.messageId ?? null,
      attachmentIds: current.message?.attachmentIds ?? [],
      ...(current.message && { messageBinding: current.message }),
    };
    return Object.freeze({
      plan,
      reference,
      permission,
      authority,
      stamp: JSON.stringify([
        current.subjectVersion,
        current.assignmentVersion,
        current.dialogGeneration,
        current.message,
        current.activeSessionId,
      ]),
    });
  }
  async revalidateDelivery(scope: TransactionScope, checked: CheckedDeliveryRead): Promise<void> {
    await this.references.revalidate(scope, checked.reference);
    await this.resources.revalidateReplay(scope, checked.permission);
    await this.reads.revalidate(scope, checked.plan);
  }
}
