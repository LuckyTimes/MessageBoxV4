import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { VoicePreparationRecords } from './voice-preparation-records.js';
import { AttachmentRecovery } from './attachment-recovery.js';

/** Maintenance admission: tenant X and subject X. Persist abandonment before file recovery.
 * Uses058's existing subject-level interrupted-upload recovery, not a forged user grant. */
@Injectable()
export class VoicePreparationRecovery {
  constructor(
    private readonly records: VoicePreparationRecords,
    private readonly attachments: AttachmentRecovery,
  ) {}
  abandon(scope: TransactionScope, subjectId: string): Promise<number> {
    return this.abandonAll(scope, subjectId);
  }
  private async abandonAll(scope: TransactionScope, subjectId: string): Promise<number> {
    const count = await this.records.abandon(scope, subjectId);
    await this.attachments.abandon(scope, subjectId);
    return count;
  }
  async recover(scope: TransactionScope, subjectId: string): Promise<number> {
    return this.attachments.recover(scope, subjectId);
  }
}
