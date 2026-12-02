import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNotNull } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { AttachmentAvailabilityRecovery } from '../../application/attachment-availability.facade.js';
import { AttachmentStorage } from '../../application/attachment-storage.js';
import { AttachmentConflictError, AttachmentUnavailableError } from '../../domain/attachments.js';
import { attachments } from './attachments.table.js';

@Injectable()
export class PostgresAttachmentAvailabilityRecovery extends AttachmentAvailabilityRecovery {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly storage: AttachmentStorage,
  ) {
    super();
  }
  private connection(scope: TransactionScope, subjectId: string) {
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'exclusive',
    });
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
  private predicate(scope: TransactionScope, subjectId: string) {
    return and(eq(attachments.tenantId, scope.tenantId), eq(attachments.subjectId, subjectId));
  }
  async invalidate(scope: TransactionScope, subjectId: string): Promise<number> {
    const rows = await this.connection(scope, subjectId)
      .update(attachments)
      .set({ isTombstone: true, availabilityState: 'unsupported', retryAt: null })
      .where(this.predicate(scope, subjectId))
      .returning({ id: attachments.id });
    return rows.length;
  }
  async recover(scope: TransactionScope, subjectId: string): Promise<number> {
    const db = this.connection(scope, subjectId);
    const rows = await db
      .select()
      .from(attachments)
      .where(
        and(
          this.predicate(scope, subjectId),
          eq(attachments.availabilityState, 'unsupported'),
          isNotNull(attachments.storageKey),
        ),
      );
    for (const row of rows) {
      if (row.storageKey === null || row.storedBytes === null || row.storedSha256 === null)
        throw new AttachmentUnavailableError();
      await this.storage.remove({
        tenantId: scope.tenantId,
        storageKey: row.storageKey,
        bytes: row.storedBytes,
        sha256: row.storedSha256,
      });
      const changed = await this.connection(scope, subjectId)
        .update(attachments)
        .set({ storageKey: null })
        .where(
          and(
            this.predicate(scope, subjectId),
            eq(attachments.id, row.id),
            eq(attachments.availabilityState, 'unsupported'),
            eq(attachments.storageKey, row.storageKey),
          ),
        )
        .returning({ id: attachments.id });
      if (changed.length !== 1) throw new AttachmentConflictError();
    }
    return rows.length;
  }
}
