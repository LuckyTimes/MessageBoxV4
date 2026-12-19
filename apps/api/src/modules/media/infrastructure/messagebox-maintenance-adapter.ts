import { and, eq, inArray, or } from 'drizzle-orm';
import type { MaintenanceMessage } from '#modules/messaging';
import type { DatabaseConnection, TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  MaintenanceMedia,
  MediaScope,
  MaintenanceFile,
} from '../application/messagebox-maintenance.js';
import type { AttachmentRecovery } from '../application/attachment-recovery.js';
import { attachments as a, attachmentUploads as u } from './persistence/attachments.table.js';

type Attachment = typeof a.$inferSelect;
function ensure(value: unknown): asserts value {
  if (!value) throw new DatabaseUnavailableError();
}

function prove(
  messages: readonly MaintenanceMessage[],
  rows: readonly Attachment[],
  accountId: string,
) {
  const claimed = new Map(
    messages.flatMap((row) => row.attachmentIds.map((id) => [id, row] as const)),
  );
  ensure(
    rows.length === claimed.size && rows.length === messages.flatMap((m) => m.attachmentIds).length,
  );
  for (const row of rows) {
    const message = claimed.get(row.id);
    ensure(
      message?.id === row.messageId &&
        message.conversationId === row.conversationId &&
        message.subjectId === row.subjectId &&
        row.accountId === accountId,
    );
    ensure(!row.isTombstone && !row.isControl && !row.isProtected && !row.isViewOnce);
  }
}

function descriptor(row: Attachment): MaintenanceFile {
  ensure(row.storageKey && /^[A-Za-z0-9_-]{1,200}$/u.test(row.storageKey));
  ensure(row.storedSha256 && row.storedBytes && row.storedBytes > 0 && row.storedBytes <= 52428800);
  return { id: row.id, key: row.storageKey, sha256: row.storedSha256, bytes: row.storedBytes };
}

async function exclusive(
  db: DatabaseConnection,
  tenantId: string,
  key: MediaScope,
  rows: readonly Attachment[],
) {
  const files = rows.map(descriptor);
  const keys = files.map((f) => f.key);
  ensure(new Set(keys).size === keys.length);
  const shared = await db
    .select({ id: a.id })
    .from(a)
    .where(and(eq(a.tenantId, tenantId), inArray(a.storageKey, keys)))
    .limit(keys.length + 1);
  ensure(shared.length === keys.length);
  const uploads = await db
    .select({ id: u.id })
    .from(u)
    .where(
      and(
        eq(u.tenantId, tenantId),
        or(
          eq(u.subjectId, key.subjectId),
          inArray(
            u.attachmentId,
            files.map((f) => f.id),
          ),
          inArray(u.storageKey, keys),
        ),
      ),
    )
    .limit(1);
  ensure(!uploads.length);
  return files;
}

class MediaMaintenance implements MaintenanceMedia {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly db: TenantDatabase,
    private readonly recovery: AttachmentRecovery,
  ) {}
  private connection(scope: TransactionScope, accountId: string, subjectId?: string) {
    const { tenantId } = scope;
    const binding = this.runner.assertActive(scope, {
      tenantId,
      resourceId: tenantId,
      namespace: 'tenant-authority',
      rank: 10,
      mode: 'exclusive',
    });
    this.runner.assertActive(scope, {
      tenantId,
      resourceId: accountId,
      namespace: 'connections-account',
      rank: 20,
      mode: 'exclusive',
    });
    if (subjectId)
      this.runner.assertActive(scope, {
        tenantId,
        resourceId: subjectId,
        namespace: 'messaging-subject',
        rank: 30,
        mode: 'exclusive',
      });
    return this.db.resolve(scope, binding);
  }
  async telegram(
    scope: TransactionScope,
    accountId: string,
    messages: readonly MaintenanceMessage[],
  ) {
    const rows = await this.connection(scope, accountId)
      .select()
      .from(a)
      .where(
        and(
          eq(a.tenantId, scope.tenantId),
          eq(a.accountId, accountId),
          inArray(
            a.messageId,
            messages.map((m) => m.id),
          ),
        ),
      )
      .limit(101);
    ensure(rows.length <= 100);
    prove(messages, rows, accountId);
  }
  private async read(scope: TransactionScope, key: MediaScope) {
    const db = this.connection(scope, key.accountId, key.subjectId);
    const rows = await db
      .select()
      .from(a)
      .where(and(eq(a.tenantId, scope.tenantId), eq(a.subjectId, key.subjectId)))
      .orderBy(a.id)
      .limit(101);
    ensure(rows.length <= 100 && rows.every((row) => row.accountId === key.accountId));
    return { db, rows };
  }
  async files(scope: TransactionScope, key: MediaScope, messages: readonly MaintenanceMessage[]) {
    const { db, rows } = await this.read(scope, key);
    prove(messages, rows, key.accountId);
    ensure(rows.every((row) => row.availabilityState === 'available'));
    return exclusive(db, scope.tenantId, key, rows);
  }
  async pending(scope: TransactionScope, key: MediaScope) {
    const { db, rows } = await this.read(scope, key);
    ensure(rows.every((row) => row.isTombstone && row.availabilityState === 'unsupported'));
    return exclusive(
      db,
      scope.tenantId,
      key,
      rows.filter((row) => row.storageKey !== null),
    );
  }
  async invalidate(scope: TransactionScope, key: MediaScope, count: number) {
    ensure((await this.recovery.purge(scope, key.subjectId)) === count);
  }
  async recover(scope: TransactionScope, key: MediaScope, count: number) {
    ensure((await this.recovery.recover(scope, key.subjectId)) === count);
  }
}

export function maintenanceMedia(
  runner: TransactionRunner,
  database: TenantDatabase,
  recovery: AttachmentRecovery,
): MaintenanceMedia {
  return new MediaMaintenance(runner, database, recovery);
}
