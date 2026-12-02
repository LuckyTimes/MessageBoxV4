import { AttachmentAvailabilityRecovery } from './attachment-availability.facade.js';
import { Injectable } from '@nestjs/common';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentRepository } from './attachment-repository.js';
import { AttachmentStorage } from './attachment-storage.js';

/** Trusted recovery/purge coordinator only: live tenant X + subject X admission.
 * No TTL policy. Explicitly abandon interrupted uploads before cleanup.
 * Commit abandon before recover; failed removal preserves the durable cleanup row. */
@Injectable()
export class AttachmentRecovery {
  constructor(
    private readonly repository: AttachmentRepository,
    private readonly storage: AttachmentStorage,
    private readonly availability: AttachmentAvailabilityRecovery,
  ) {}
  async purge(scope: TransactionScope, subjectId: string): Promise<number> {
    const uploads = await this.repository.invalidate(scope, subjectId);
    const incoming = await this.availability.invalidate(scope, subjectId);
    return uploads + incoming;
  }
  async abandon(scope: TransactionScope, subjectId: string): Promise<number> {
    const rows = await this.repository.recoveryRows(scope, subjectId);
    for (const row of rows) {
      if (row.state === 'pending') await this.repository.recoveryState(scope, row, 'cleanup');
    }
    return rows.length;
  }
  async recover(scope: TransactionScope, subjectId: string): Promise<number> {
    const rows = await this.repository.recoveryRows(scope, subjectId);
    let count = 0;
    for (const row of rows) {
      if (row.state !== 'cleanup') continue;
      await this.storage.remove(row);
      await this.repository.recoveryState(scope, row, 'failed');
      count++;
    }
    return count + (await this.availability.recover(scope, subjectId));
  }
}
