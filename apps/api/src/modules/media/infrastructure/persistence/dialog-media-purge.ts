import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, or } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  DialogMediaPurge,
  type MediaPurgeSnapshot,
  type MediaPurgeTarget,
} from '../../application/dialog-media-purge.js';
import { AttachmentRecovery } from '../../application/attachment-recovery.js';
import { attachments as a, attachmentUploads as u } from './attachments.table.js';

@Injectable()
export class PostgresDialogMediaPurge extends DialogMediaPurge {
  constructor(
    private readonly runner: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly recovery: AttachmentRecovery,
  ) {
    super();
  }
  private connection(scope: TransactionScope, target: MediaPurgeTarget) {
    const { tenantId } = scope;
    const binding = this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'exclusive',
    });
    this.runner.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: target.subjectId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
  async inspect(scope: TransactionScope, target: MediaPurgeTarget): Promise<MediaPurgeSnapshot> {
    const { tenantId } = scope;
    const db = this.connection(scope, target);
    const routes = new Map(target.channels.map((c) => [c.conversationId, c.accountId]));
    const attachments = await db
      .select()
      .from(a)
      .where(
        and(
          eq(a.tenantId, tenantId),
          or(eq(a.subjectId, target.subjectId), inArray(a.conversationId, [...routes.keys()])),
        ),
      )
      .orderBy(a.id)
      .limit(8193);
    const attachmentIds = attachments.map((item) => item.id);
    const uploads = await db
      .select()
      .from(u)
      .where(
        and(
          eq(u.tenantId, tenantId),
          or(eq(u.subjectId, target.subjectId), inArray(u.attachmentId, attachmentIds)),
        ),
      )
      .orderBy(u.id)
      .limit(8193);
    validateBindings(target, routes, attachments, uploads);
    return {
      revision: createHash('sha256')
        .update(JSON.stringify([attachments, uploads]))
        .digest('hex'),
      cleanupRequired:
        attachments.some((row) => row.storageKey !== null) ||
        uploads.some((row) => ['uploaded', 'pending', 'cleanup'].includes(row.state)),
    };
  }
  async stage(
    scope: TransactionScope,
    target: MediaPurgeTarget,
    revision: string,
  ): Promise<boolean> {
    if ((await this.inspect(scope, target)).revision !== revision) return false;
    await this.recovery.purge(scope, target.subjectId);
    return true;
  }
}

function validateBindings(
  target: MediaPurgeTarget,
  routes: ReadonlyMap<string, string>,
  attachments: readonly (typeof a.$inferSelect)[],
  uploads: readonly (typeof u.$inferSelect)[],
): void {
  if (attachments.length > 8192 || uploads.length > 8192) throw new DatabaseUnavailableError();
  if (
    attachments.some(
      (row) =>
        row.subjectId !== target.subjectId ||
        routes.get(row.conversationId) !== row.accountId ||
        row.dialogGeneration > target.generation,
    )
  )
    throw new DatabaseUnavailableError();
  if (
    uploads.some((row) => row.subjectId !== target.subjectId || row.generation > target.generation)
  )
    throw new DatabaseUnavailableError();
  const byId = new Map(attachments.map((row) => [row.id, row.messageId]));
  if (
    uploads.some((row) => row.attachmentId !== null && byId.get(row.attachmentId) !== row.messageId)
  )
    throw new DatabaseUnavailableError();
}
