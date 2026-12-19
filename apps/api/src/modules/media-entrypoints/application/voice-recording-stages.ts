import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  VoicePreparationFiles,
  VoicePreparationRecords,
  VoicePreparationConflictError,
  VoiceRecordingError,
  assertVoiceBytes,
  voiceAttempt,
  type VoicePreparationRecord,
  type VoicePreparationContext,
  type NormalizedVoice,
  type UploadMetadata,
} from '#modules/media';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentOperation } from './attachment-sessions.js';
import {
  VoicePreparationAuthority,
  type VoiceDialogAuthorization,
} from './voice-recording-authority.js';
import type { VoiceDurableInput } from './voice-recording-durable.js';

export interface VoiceStageRequest {
  readonly input: VoiceDurableInput;
  readonly authBindingHash: string;
  readonly authorizeDialog?: VoiceDialogAuthorization;
}
export function voiceContextHash(
  context: VoicePreparationContext,
  inputHash: string,
  inputBytes: number,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        context.tenantId,
        context.uploaderId,
        context.subjectId,
        context.sessionId,
        context.generation,
        context.assignmentVersion,
        context.accountId,
        context.conversationId,
        context.accountGeneration,
        context.provider,
        context.authBindingHash,
        context.authorityStamp,
        inputHash,
        inputBytes,
      ]),
    )
    .digest('hex');
}
@Injectable()
export class VoicePreparationStages {
  constructor(
    readonly authority: VoicePreparationAuthority,
    readonly records: VoicePreparationRecords,
    private readonly attachments: AttachmentOperation,
    private readonly files: VoicePreparationFiles,
  ) {}
  async reserve(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
  ): Promise<VoicePreparationRecord> {
    const { context } = await this.authority.authorize(scope, proof, request);
    assertVoiceBytes(request.input.bytes.byteLength, context.provider);
    const inputSha256 = createHash('sha256').update(request.input.bytes).digest('hex');
    const contextHash = voiceContextHash(context, inputSha256, request.input.bytes.byteLength);
    const previous = await this.records.findKey(scope, context, request.input.key);
    if (previous) return this.retry(scope, previous, contextHash);
    const row: VoicePreparationRecord = {
      ...context,
      id: randomUUID(),
      key: request.input.key,
      contextHash,
      inputSha256,
      inputBytes: request.input.bytes.byteLength,
      uploadKey: randomUUID(),
      uploadId: null,
      normalizedSha256: null,
      normalizedBytes: null,
      durationMs: null,
      state: 'preparing',
      attempt: 1,
      provenance: [],
    };
    await this.records.insert(scope, row);
    return row;
  }
  private async retry(
    scope: TransactionScope,
    row: VoicePreparationRecord,
    contextHash: string,
  ): Promise<VoicePreparationRecord> {
    if (row.contextHash !== contextHash) throw new VoicePreparationConflictError();
    if (row.state === 'cancelled') throw new VoiceRecordingError('cancelled');
    if (row.state === 'prepared') return row;
    if (row.uploadId) {
      await this.files.media.fail(scope, row, row.uploadId);
      await this.files.media.cleanup(scope, row, row.uploadId);
    }
    const next: VoicePreparationRecord = {
      ...row,
      uploadKey: randomUUID(),
      uploadId: null,
      normalizedSha256: null,
      normalizedBytes: null,
      durationMs: null,
      state: 'preparing',
      attempt: row.attempt + 1,
      provenance:
        row.state === 'preparing'
          ? [...row.provenance, { ...voiceAttempt(row), state: 'failed' }]
          : row.provenance,
    };
    await this.records.replace(scope, row, next);
    return next;
  }
  async current(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
  ): Promise<VoicePreparationRecord> {
    return (await this.loadCurrent(scope, proof, request)).row;
  }
  private async loadCurrent(scope: TransactionScope, proof: unknown, request: VoiceStageRequest) {
    const { context, authorization } = await this.authority.authorize(scope, proof, request);
    const row = await this.records.findKey(scope, context, request.input.key);
    if (!row) throw new VoiceRecordingError('unavailable');
    if (voiceContextHash(context, row.inputSha256, row.inputBytes) !== row.contextHash)
      throw new VoicePreparationConflictError();
    return { row, authorization };
  }
  async checkpoint(
    scope: TransactionScope,
    proof: unknown,
    input: Readonly<{
      request: VoiceStageRequest;
      row: VoicePreparationRecord;
      voice: NormalizedVoice;
    }>,
  ): Promise<Readonly<{ row: VoicePreparationRecord; upload: UploadMetadata }>> {
    const { row, authorization } = await this.loadCurrent(scope, proof, input.request);
    if (!sameAttempt(row, input.row) || row.state !== 'preparing')
      throw new VoicePreparationConflictError();
    assertVoiceBytes(input.voice.bytes.byteLength, row.provider);
    const durationMs = Math.round(input.voice.durationSeconds * 1000);
    if (
      !Number.isFinite(input.voice.durationSeconds) ||
      input.voice.durationSeconds <= 0 ||
      input.voice.durationSeconds > 600 ||
      durationMs < 1
    )
      throw new VoiceRecordingError('invalid');
    const upload = await this.attachments.prepareAuthorized(scope, authorization, {
      command: input.request.input.command,
      key: row.uploadKey,
      content: voiceContent(input.voice),
    });
    const next = {
      ...row,
      uploadId: upload.id,
      normalizedSha256: upload.sha256,
      normalizedBytes: upload.bytes,
      durationMs,
    };
    await this.records.replace(scope, row, next);
    return { row: next, upload };
  }
  write(upload: UploadMetadata, voice: NormalizedVoice): Promise<void> {
    return this.attachments.write(upload, voiceContent(voice));
  }
  async finalize(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
    attempt: VoicePreparationRecord,
  ): Promise<VoicePreparationRecord> {
    const { row, authorization } = await this.loadCurrent(scope, proof, request);
    if (!sameAttempt(row, attempt) || row.state !== 'preparing' || !row.uploadId)
      throw new VoicePreparationConflictError();
    const upload = await this.attachments.finalizeAuthorized(scope, authorization, row.uploadId);
    this.assertMetadata(row, upload);
    const next: VoicePreparationRecord = { ...row, state: 'prepared' };
    const completed = { ...next, provenance: [...next.provenance, voiceAttempt(next)] };
    await this.records.replace(scope, row, completed);
    return completed;
  }
  async replay(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
  ): Promise<VoicePreparationRecord> {
    const row = await this.current(scope, proof, request);
    if (row.state !== 'prepared' || !row.uploadId) throw new VoiceRecordingError('unavailable');
    const upload = await this.files.media.find(scope, row, row.uploadId);
    this.assertMetadata(row, upload);
    const bytes = await this.files.media.read(
      scope,
      {
        tenantId: row.tenantId,
        uploaderId: row.uploaderId,
        subjectId: row.subjectId,
        generation: row.generation,
        messageId: null,
        attachmentIds: [],
      },
      row.uploadId,
    );
    if (bytes.sha256 !== row.normalizedSha256) throw new VoiceRecordingError('unavailable');
    return row;
  }
  private assertMetadata(row: VoicePreparationRecord, upload: UploadMetadata): void {
    if (
      upload.sha256 !== row.normalizedSha256 ||
      upload.bytes !== row.normalizedBytes ||
      upload.kind !== 'voice' ||
      upload.mime !== 'audio/ogg' ||
      upload.state !== 'uploaded'
    )
      throw new VoiceRecordingError('unavailable');
  }
  async fail(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
    attempt: VoicePreparationRecord,
  ): Promise<boolean> {
    const row = await this.current(scope, proof, request);
    if (!sameAttempt(row, attempt) || row.state !== 'preparing') return false;
    if (row.uploadId) await this.files.media.fail(scope, row, row.uploadId);
    const next: VoicePreparationRecord = { ...row, state: 'failed' };
    await this.records.replace(scope, row, {
      ...next,
      provenance: [...next.provenance, voiceAttempt(next)],
    });
    return row.uploadId !== null;
  }
  async cleanup(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
    attempt: VoicePreparationRecord,
  ): Promise<void> {
    const row = await this.current(scope, proof, request);
    if (sameAttempt(row, attempt) && row.state === 'failed' && row.uploadId)
      await this.files.media.cleanup(scope, row, row.uploadId);
  }
  async cleanupCancelled(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
  ): Promise<VoicePreparationRecord> {
    const row = await this.current(scope, proof, request);
    if (row.state !== 'cancelled') throw new VoicePreparationConflictError();
    await this.files.stageCancellation(scope, row);
    await this.files.cleanup(scope, row);
    return row;
  }
  async cancel(
    scope: TransactionScope,
    proof: unknown,
    request: VoiceStageRequest,
  ): Promise<VoicePreparationRecord> {
    const row = await this.current(scope, proof, request);
    if (row.state === 'cancelled') return row;
    if (row.uploadId) {
      const upload = await this.files.media.find(scope, row, row.uploadId);
      if (upload.messageId !== null || upload.attachmentId !== null)
        throw new VoicePreparationConflictError();
    }
    if (row.state === 'preparing' && row.uploadId)
      await this.files.media.fail(scope, row, row.uploadId);
    const next: VoicePreparationRecord = { ...row, state: 'cancelled' };
    await this.records.replace(scope, row, {
      ...next,
      provenance: [...next.provenance, voiceAttempt(next)],
    });
    await this.files.stageCancellation(scope, next);
    return next;
  }
}
function sameAttempt(row: VoicePreparationRecord, attempt: VoicePreparationRecord): boolean {
  return (
    row.id === attempt.id && row.attempt === attempt.attempt && row.uploadKey === attempt.uploadKey
  );
}

function voiceContent(voice: NormalizedVoice) {
  return { kind: voice.kind, mime: voice.mime, filename: 'voice.ogg', bytes: voice.bytes };
}
