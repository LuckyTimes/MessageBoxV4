import { mediaKind } from './cabinet-credentials.js';
import { Inject, Injectable } from '@nestjs/common';
import { AccessFacade } from '#modules/access';
import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  AttachmentsFacade,
  AttachmentUnavailableError,
  validateUploadContent,
  type UploadMetadata,
  type UploadOwner,
} from '#modules/media';
import {
  MessageAttachmentReferencesFacade,
  type AuthorizedOutgoingAttachment,
  type OutgoingAttachmentAuthority,
  type OutgoingAttachmentBinding,
  type OutgoingPayloadContext,
} from '#modules/messaging';
import { AttachmentAuthority } from './attachment-authority.js';
import { VoiceAttachedAuthority } from './voice-recording-attached.js';

/** Only the Media owner resolves upload IDs and reads private bytes. */
@Injectable()
export class DocumentPayloadSource {
  @Inject(CabinetSsoFacade) private readonly cabinet: CabinetSsoFacade | null = null;
  @Inject(AccessFacade)
  private readonly access!: AccessFacade;

  @Inject(DialogEmbedFacade)
  private readonly dialog!: DialogEmbedFacade;

  constructor(
    private readonly media: AttachmentsFacade,
    private readonly authority: AttachmentAuthority,
    private readonly attached: VoiceAttachedAuthority,
    private readonly references: MessageAttachmentReferencesFacade,
  ) {}
  async kind(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<'document' | 'voice'> {
    if (!authority) throw new AttachmentUnavailableError();
    return (await this.media.find(scope, this.owner(context, authority), id)).kind;
  }
  async read(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<AuthorizedOutgoingAttachment> {
    if (!authority) throw new AttachmentUnavailableError();
    const owner = this.owner(context, authority);
    const row = await this.media.find(scope, owner, id);
    if (row.kind !== 'document' || row.state !== 'uploaded') throw new AttachmentUnavailableError();
    const checked = await this.authorize(scope, context, authority, row);
    const content = await this.media.read(
      scope,
      {
        ...owner,
        messageId: row.messageId,
        attachmentIds: row.attachmentId ? [row.attachmentId] : [],
      },
      id,
    );
    validateUploadContent({ ...content, kind: 'document' });
    if (content.bytes.byteLength !== row.bytes || content.sha256 !== row.sha256)
      throw new AttachmentUnavailableError();
    const item = documentItem(context, row);
    if (checked) {
      const current = await this.authority.revalidate(scope, checked);
      if (
        current.reference.tenantId !== context.tenantId ||
        current.reference.actorUserId !== context.actorId
      )
        throw new AttachmentUnavailableError();
    }
    return item;
  }
  async bind(
    scope: TransactionScope,
    authority: OutgoingAttachmentAuthority,
    item: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    if (!authority.messageId || item.kind !== 'document' || !item.sha256)
      throw new AttachmentUnavailableError();
    // The send already read and authorized the upload in this fenced scope.
    // Association verifies the private bytes again before the transaction can commit.
    const owner = this.owner(item, authority);
    await this.requireUnboundUpload(scope, owner, item);
    const { message } = await this.attached.authorize(
      scope,
      authority.proof,
      item,
      authority.messageId,
    );
    if (message.sessionId !== authority.command.sessionId || message.attachmentIds.length !== 0)
      throw new AttachmentUnavailableError();
    const recorded = await this.references.record(scope, {
      subjectId: item.subjectId,
      messageId: authority.messageId,
      kinds: ['document'],
    });
    const descriptor = recordedDescriptor(recorded, authority.messageId);
    const upload = await this.media.associate(scope, owner, {
      id: item.attachmentId,
      key: item.attachmentId,
      messageId: authority.messageId,
      attachmentId: descriptor,
    });
    if (upload.messageId !== authority.messageId || upload.attachmentId !== descriptor)
      throw new AttachmentUnavailableError();
    await this.requireBoundDescriptor(scope, {
      context: item,
      owner,
      messageId: authority.messageId,
      row: upload,
    });
    return {
      ...item,
      kind: 'document',
      durationSeconds: null,
      sha256: item.sha256,
      messageId: authority.messageId,
      messageAttachmentId: descriptor,
    };
  }
  private async requireUnboundUpload(
    scope: TransactionScope,
    owner: UploadOwner,
    item: AuthorizedOutgoingAttachment,
  ): Promise<void> {
    const uploadBeforeBinding = await this.media.find(scope, owner, item.attachmentId);
    if (
      uploadBeforeBinding.kind !== 'document' ||
      uploadBeforeBinding.state !== 'uploaded' ||
      uploadBeforeBinding.messageId !== null ||
      uploadBeforeBinding.attachmentId !== null ||
      uploadBeforeBinding.bytes !== item.bytes ||
      uploadBeforeBinding.sha256 !== item.sha256
    )
      throw new AttachmentUnavailableError();
  }
  private owner(
    context: OutgoingPayloadContext,
    authority: OutgoingAttachmentAuthority,
  ): UploadOwner {
    const command = authority.command;
    if (
      command.subjectId !== context.subjectId ||
      command.accountId !== context.accountId ||
      command.conversationId !== context.conversationId ||
      command.dialogGeneration !== context.dialogGeneration
    )
      throw new AttachmentUnavailableError();
    return {
      tenantId: context.tenantId,
      uploaderId: context.actorId,
      subjectId: context.subjectId,
      sessionId: command.sessionId,
      generation: context.dialogGeneration,
      assignmentVersion: command.expectedAssignmentVersion,
    };
  }
  private async authorize(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority: OutgoingAttachmentAuthority,
    row: UploadMetadata,
  ) {
    if (authority.messageId === null) {
      if (row.messageId !== null || row.attachmentId !== null)
        throw new AttachmentUnavailableError();
      const principal = await this.access.resolveCurrentContext(scope, {
        kind: mediaKind(authority.proof, this.cabinet, this.dialog),
        proof: authority.proof,
      });
      return this.authority.authorizeContext(scope, principal, {
        subjectId: context.subjectId,
        sessionId: authority.command.sessionId,
        generation: context.dialogGeneration,
        assignmentVersion: authority.command.expectedAssignmentVersion,
        messageId: null,
      });
    }
    await this.authorizeAttached(scope, context, authority, row);
    return undefined;
  }
  private async authorizeAttached(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    authority: OutgoingAttachmentAuthority,
    row: UploadMetadata,
  ): Promise<void> {
    if (!authority.messageId || row.messageId !== authority.messageId || !row.attachmentId)
      throw new AttachmentUnavailableError();
    const { message } = await this.attached.authorize(
      scope,
      authority.proof,
      context,
      authority.messageId,
    );
    if (
      message.sessionId !== authority.command.sessionId ||
      JSON.stringify(message.attachmentIds) !== JSON.stringify([row.attachmentId])
    )
      throw new AttachmentUnavailableError();
    await this.requireBoundDescriptor(scope, {
      context,
      owner: this.owner(context, authority),
      messageId: authority.messageId,
      row,
    });
  }
  private async requireBoundDescriptor(
    scope: TransactionScope,
    input: Readonly<{
      context: OutgoingPayloadContext;
      owner: UploadOwner;
      messageId: string;
      row: UploadMetadata;
    }>,
  ): Promise<void> {
    const { context, owner, messageId, row } = input;
    if (!row.attachmentId) throw new AttachmentUnavailableError();
    const descriptor = await this.media.describeOutbound(
      scope,
      { ...owner, ...context, messageId, attachmentIds: [row.attachmentId] },
      row.attachmentId,
    );
    requireDescriptor(descriptor, row);
  }
}

function documentItem(
  context: OutgoingPayloadContext,
  row: UploadMetadata,
): AuthorizedOutgoingAttachment {
  const item = {
    ...context,
    attachmentId: row.id,
    kind: 'document' as const,
    bytes: row.bytes,
    durationSeconds: null,
    sha256: row.sha256,
  };
  return Object.freeze(
    row.messageId && row.attachmentId
      ? {
          ...item,
          binding: { ...item, messageId: row.messageId, messageAttachmentId: row.attachmentId },
        }
      : item,
  );
}
function recordedDescriptor(
  recorded: Readonly<{ messageId: string; attachmentIds: readonly string[] }>,
  messageId: string,
): string {
  const descriptor = recorded.attachmentIds[0];
  if (recorded.messageId !== messageId || recorded.attachmentIds.length !== 1 || !descriptor)
    throw new AttachmentUnavailableError();
  return descriptor;
}
function requireDescriptor(
  descriptor: Readonly<{
    uploadId: string;
    kind: string;
    sha256: string;
    bytes: number;
    durationSeconds: number | null;
  }>,
  row: UploadMetadata,
): void {
  if (
    descriptor.uploadId !== row.id ||
    descriptor.kind !== 'document' ||
    descriptor.sha256 !== row.sha256 ||
    descriptor.bytes !== row.bytes ||
    descriptor.durationSeconds !== null
  )
    throw new AttachmentUnavailableError();
}
