import { createHash } from 'node:crypto';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DialogPurgeParticipant } from '../../application/dialog-purge-planning.js';
import type { PurgeBoundary, PurgeInventory, PurgeTarget } from '../../domain/dialog-delete.js';
import { PurgeDatabase } from './purge-database.js';
import { inboundInbox as i } from './inbound-ingest.table.js';
import { purgeSetting } from './dialog-purge-dispatch.table.js';

async function facts(db: DatabaseConnection, target: PurgeTarget) {
  const routes = target.channels.map((c) =>
    and(
      eq(i.accountId, c.accountId),
      sql`${i.envelope}#>>'{payload,external_conversation_id}' = ${c.peerId}`,
    ),
  );
  const rows = await db
    .select({
      id: i.id,
      eventId: i.eventId,
      fingerprint: i.envelopeFingerprint,
      target: i.target,
      media: i.media,
    })
    .from(i)
    .where(
      and(
        eq(i.tenantId, target.tenantId),
        sql`${i.envelope}->>'kind' in ('message','status','read_receipt','conversation')`,
        or(...routes),
      ),
    )
    .orderBy(i.id)
    .limit(8193);
  if (rows.length > 8192) throw new DatabaseUnavailableError();
  return rows;
}
function revision(rows: Awaited<ReturnType<typeof facts>>) {
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
export class PostgresInboxPurge implements DialogPurgeParticipant {
  constructor(private readonly connections: PurgeDatabase) {}
  async inspect(scope: TransactionScope, target: PurgeTarget): Promise<PurgeInventory> {
    return {
      revision: revision(await facts(this.connections.resolve(scope, target), target)),
      identities: [],
    };
  }
  async stage(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    planned: PurgeInventory,
  ): Promise<boolean> {
    const db = this.connections.resolve(scope, target);
    const rows = await facts(db, target);
    if (revision(rows) !== planned.revision) return false;
    if (rows.length === 0) return true;
    await db.execute(sql`select set_config(${purgeSetting},${boundary.id},true)`);
    const changed = await db
      .update(i)
      .set({
        envelope: { kind: 'purged_dialog', boundaryId: boundary.id },
        target: null,
        media: [],
        disposition: sql`jsonb_build_object('disposition','quarantined','eventId',${i.eventId},'envelopeFingerprint',${i.envelopeFingerprint},'inboxId',${i.id},'media','[]'::jsonb)`,
      })
      .where(
        and(
          eq(i.tenantId, target.tenantId),
          inArray(
            i.id,
            rows.map((r) => r.id),
          ),
        ),
      );
    return changed.rowCount === rows.length;
  }
}
