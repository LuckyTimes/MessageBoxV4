import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  OutgoingPayloadContext,
  OutgoingPayloadLimits,
  OutgoingAttachmentAuthority,
  AuthorizedOutgoingAttachment,
  OutgoingAttachmentBinding,
} from '#modules/messaging';
import {
  AttachmentsFacade,
  VoicePreparationConflictError,
  VoiceRecordingError,
  type VoicePreparationRecord,
  type UploadMetadata,
  VoicePreparationRecords,
} from '#modules/media';
import { PreparedVoiceSource, type PreparedVoiceFacts } from './voice-recording-payload.js';
import { voiceContextHash } from './voice-recording-stages.js';
import { VoiceRecordingBinding, voiceBinding } from './voice-recording-binding.js';

export abstract class VoicePreparationPayloadLimits {
  abstract current(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
  ): Promise<OutgoingPayloadLimits>;
}
export class UnadmittedVoicePayloadLimits extends VoicePreparationPayloadLimits {
  current(): Promise<OutgoingPayloadLimits> {
    return Promise.resolve({ kind: 'unknown' });
  }
}
/** Durable facts are reconstructed only under040's fresh server-owned authority. */
@Injectable()
export class StoredPreparedVoiceSource extends PreparedVoiceSource {
  constructor(
    private readonly records: VoicePreparationRecords,
    private readonly media: AttachmentsFacade,
    private readonly capabilities: VoicePreparationPayloadLimits,
    private readonly binding: VoiceRecordingBinding,
  ) {
    super();
  }
  limits(scope: TransactionScope, context: OutgoingPayloadContext): Promise<OutgoingPayloadLimits> {
    return this.capabilities.current(scope, context);
  }
  async read(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority?: OutgoingAttachmentAuthority,
  ): Promise<PreparedVoiceFacts> {
    if (!authority) throw new VoiceRecordingError('unavailable');
    const row = await this.row(scope, context, id, authority);
    const upload = await this.media.find(scope, row, id);
    if (authority.messageId === null) {
      assertUnbound(upload);
      await this.binding.initial.authorize(scope, row, authority);
    } else {
      if (upload.messageId !== authority.messageId) throw new VoiceRecordingError('unavailable');
      await this.binding.attached.verify(scope, context, upload, authority.proof);
    }
    await this.verifyBytes(scope, row, upload);
    const item = {
      ...context,
      attachmentId: id,
      durationSeconds: this.duration(row),
      bytes: upload.bytes,
      sha256: upload.sha256,
      cancelled: false,
    };
    return authority.messageId && upload.attachmentId
      ? {
          ...item,
          binding: voiceBinding(
            { ...item, kind: 'voice' },
            authority.messageId,
            upload.attachmentId,
          ),
        }
      : item;
  }
  override async bind(
    scope: TransactionScope,
    authority: OutgoingAttachmentAuthority,
    item: AuthorizedOutgoingAttachment,
  ): Promise<OutgoingAttachmentBinding> {
    const initial = { ...authority, messageId: null };
    const row = await this.row(scope, item, item.attachmentId, initial);
    const upload = await this.media.find(scope, row, item.attachmentId);
    // The outgoing command validated the preparation under the same transaction fences.
    assertUnbound(upload);
    if (initial.credentialBindingHash !== row.authBindingHash)
      throw new VoicePreparationConflictError();
    assertNormalizedMetadata(row, upload);
    if (
      upload.sha256 !== item.sha256 ||
      upload.bytes !== item.bytes ||
      this.duration(row) !== item.durationSeconds
    )
      throw new VoiceRecordingError('unavailable');
    // Media verifies the private file during association, before commit.
    return this.binding.bind(scope, authority, item, row);
  }
  private async row(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    id: string,
    authority: OutgoingAttachmentAuthority,
  ): Promise<VoicePreparationRecord> {
    const command = authority.command;
    const row = await this.records.findUpload(
      scope,
      {
        tenantId: context.tenantId,
        uploaderId: context.actorId,
        subjectId: context.subjectId,
        sessionId: command.sessionId,
        generation: context.dialogGeneration,
        assignmentVersion: command.expectedAssignmentVersion,
      },
      id,
    );
    if (!row) throw new VoiceRecordingError('unavailable');
    this.assertContext(row, context, id);
    if (row.state === 'cancelled') throw new VoiceRecordingError('cancelled');
    if (row.state !== 'prepared') throw new VoiceRecordingError('unavailable');
    assertPreparedFacts(row);
    if (voiceContextHash(row, row.inputSha256, row.inputBytes) !== row.contextHash)
      throw new VoiceRecordingError('unavailable');
    return row;
  }
  private duration(row: VoicePreparationRecord): number {
    if (row.durationMs === null || row.durationMs < 1 || row.durationMs > 600000)
      throw new VoiceRecordingError('unavailable');
    return row.durationMs / 1000;
  }
  private async verifyBytes(
    scope: TransactionScope,
    row: VoicePreparationRecord,
    upload: UploadMetadata,
  ): Promise<void> {
    assertNormalizedMetadata(row, upload);
    const content = await this.media.read(
      scope,
      {
        tenantId: row.tenantId,
        uploaderId: row.uploaderId,
        subjectId: row.subjectId,
        generation: row.generation,
        messageId: upload.messageId,
        attachmentIds: upload.attachmentId ? [upload.attachmentId] : [],
      },
      upload.id,
    );
    if (content.sha256 !== row.normalizedSha256 || content.bytes.byteLength !== row.normalizedBytes)
      throw new VoiceRecordingError('unavailable');
  }
  private assertContext(
    row: VoicePreparationRecord,
    context: OutgoingPayloadContext,
    id: string,
  ): void {
    const actual = [
      row.tenantId,
      row.uploaderId,
      row.subjectId,
      row.accountId,
      row.conversationId,
      row.generation,
      row.accountGeneration,
      row.provider,
      row.uploadId,
    ];
    const expected = [
      context.tenantId,
      context.actorId,
      context.subjectId,
      context.accountId,
      context.conversationId,
      context.dialogGeneration,
      context.accountGeneration,
      context.provider,
      id,
    ];
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      throw new VoiceRecordingError('unavailable');
  }
}

function assertUnbound(upload: UploadMetadata): void {
  if (upload.messageId !== null || upload.attachmentId !== null)
    throw new VoiceRecordingError('unavailable');
}

function assertNormalizedMetadata(row: VoicePreparationRecord, upload: UploadMetadata): void {
  if (
    upload.state !== 'uploaded' ||
    upload.kind !== 'voice' ||
    upload.mime !== 'audio/ogg' ||
    upload.bytes !== row.normalizedBytes ||
    upload.sha256 !== row.normalizedSha256
  )
    throw new VoiceRecordingError('unavailable');
}

function assertPreparedFacts(row: VoicePreparationRecord): void {
  const recorded = row.provenance.at(-1);
  const immutable = [
    recorded?.state,
    recorded?.attempt,
    recorded?.uploadId,
    recorded?.normalizedSha256,
    recorded?.normalizedBytes,
    recorded?.durationMs,
  ];
  const current = [
    row.state,
    row.attempt,
    row.uploadId,
    row.normalizedSha256,
    row.normalizedBytes,
    row.durationMs,
  ];
  if (JSON.stringify(immutable) !== JSON.stringify(current))
    throw new VoiceRecordingError('unavailable');
}
