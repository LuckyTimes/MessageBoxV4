import { createHash } from 'node:crypto';
import { and, eq, inArray, sql } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DialogPurgeParticipant } from '../../application/dialog-purge-planning.js';
import type { PurgeBoundary, PurgeInventory, PurgeTarget } from '../../domain/dialog-delete.js';
import { PurgeDatabase } from './purge-database.js';
import { outgoingOutbox as o, sendAttempts as a } from './outgoing-command.table.js';
import { messages as m } from './messages.table.js';
import { purgedDispatches, purgeSetting } from './dialog-purge-dispatch.table.js';

async function facts(db: DatabaseConnection, target: PurgeTarget) {
  const rows = await db
    .select({
      outboxId: o.id,
      intentId: o.intentId,
      messageId: m.id,
      accountId: m.accountId,
      conversationId: m.conversationId,
      attemptId: a.id,
      providerKey: a.providerKey,
      identityFingerprint: a.nativeIdentityFingerprint,
      externalId: a.externalId,
      attemptRevision: a.revision,
      status: a.status,
      messageStatus: m.status,
      messageExternal: m.externalId,
      current: o.currentAttemptId,
      initiated: o.initiationCount,
      prepared: o.preparedDispatch,
      conflict: a.hasConflict,
      outboxAccount: o.accountId,
      outboxConversation: o.conversationId,
    })
    .from(m)
    .innerJoin(a, and(eq(a.tenantId, m.tenantId), eq(a.messageId, m.id)))
    .innerJoin(o, and(eq(o.tenantId, m.tenantId), eq(o.messageId, m.id)))
    .where(and(eq(m.tenantId, target.tenantId), eq(m.subjectId, target.subject.id)))
    .orderBy(a.id)
    .limit(8193);
  if (
    rows.length > 8192 ||
    rows.some((r) => r.outboxAccount !== r.accountId || r.outboxConversation !== r.conversationId)
  )
    throw new DatabaseUnavailableError();
  return rows;
}
type Fact = Awaited<ReturnType<typeof facts>>[number];

function isProvenUnsent(r: Fact): boolean {
  return (
    r.attemptId === r.current &&
    r.initiated === 0 &&
    r.prepared === null &&
    r.identityFingerprint === null &&
    r.externalId === null &&
    r.messageExternal === null &&
    r.messageStatus === 'queued'
  );
}

function disposition(r: Fact): typeof purgedDispatches.$inferInsert.disposition {
  if (r.conflict) return 'unknown';
  switch (r.status) {
    case 'accepted':
    case 'delivered':
    case 'failed':
      return r.status;
    case 'queued':
      if (isProvenUnsent(r)) return 'unsent';
  }
  return 'unknown';
}

function inventory(rows: readonly Fact[]): PurgeInventory {
  return {
    revision: createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    identities: [],
    sendReconciliationRequired: rows.some((r) => disposition(r) === 'unknown'),
  };
}

export class PostgresDispatchPurge implements DialogPurgeParticipant {
  constructor(private readonly connections: PurgeDatabase) {}
  async inspect(scope: TransactionScope, target: PurgeTarget): Promise<PurgeInventory> {
    return inventory(await facts(this.connections.resolve(scope, target), target));
  }
  async stage(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    planned: PurgeInventory,
  ): Promise<boolean> {
    const db = this.connections.resolve(scope, target);
    const rows = await facts(db, target);
    if (inventory(rows).revision !== planned.revision) return false;
    if (rows.length === 0) return true;
    const tenantId = target.tenantId;
    await db.execute(sql`select set_config(${purgeSetting},${boundary.id},true)`);
    await db.insert(purgedDispatches).values(
      rows.map((r) => ({
        tenantId,
        boundaryId: boundary.id,
        accountId: r.accountId,
        conversationId: r.conversationId,
        messageId: r.messageId,
        outboxId: r.outboxId,
        intentId: r.intentId,
        attemptId: r.attemptId,
        providerKey: r.providerKey,
        externalId: r.externalId,
        identityFingerprint: r.identityFingerprint,
        attemptRevision: r.attemptRevision,
        disposition: disposition(r),
      })),
    );
    const ids = [...new Set(rows.map((r) => r.outboxId))];
    const outbox = await db.delete(o).where(and(eq(o.tenantId, tenantId), inArray(o.id, ids)));
    const attempts = await db.delete(a).where(
      and(
        eq(a.tenantId, tenantId),
        inArray(
          a.id,
          rows.map((r) => r.attemptId),
        ),
      ),
    );
    return outbox.rowCount === ids.length && attempts.rowCount === rows.length;
  }
}
