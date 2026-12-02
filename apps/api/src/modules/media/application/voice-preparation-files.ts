import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentsFacade } from './attachments.facade.js';
import { AttachmentRepository } from './attachment-repository.js';
import {
  VoicePreparationConflictError,
  type VoicePreparationRecord,
} from '../domain/voice-preparation.js';

/** Media owns both lifecycles. Only its internal058repository port can stage an
 * uploaded-but-unassociated voice for cleanup;058fail intentionally accepts pending only.
 * No foreign table access, attached message deletion or file I/O before commit. */
@Injectable()
export class VoicePreparationFiles {
  constructor(
    readonly media: AttachmentsFacade,
    private readonly uploads: AttachmentRepository,
  ) {}
  async stageCancellation(scope: TransactionScope, row: VoicePreparationRecord): Promise<void> {
    if (row.state !== 'cancelled') throw new VoicePreparationConflictError();
    if (!row.uploadId) return;
    const upload = await this.media.find(scope, row, row.uploadId);
    if (upload.messageId !== null || upload.attachmentId !== null)
      throw new VoicePreparationConflictError();
    if (upload.state === 'uploaded' || upload.state === 'pending')
      await this.uploads.transition(scope, upload, 'cleanup');
  }
  async cleanup(scope: TransactionScope, row: VoicePreparationRecord): Promise<void> {
    if (row.uploadId) await this.media.cleanup(scope, row, row.uploadId);
  }
}
