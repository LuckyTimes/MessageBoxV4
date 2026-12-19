import { archivedTarget, requireOwnedMedia } from '../application/messagebox-maintenance.js';
import { createHash } from 'node:crypto';
import { and, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import type { DatabaseConnection, TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { LegacyRoute, MaintenanceMessages } from '../application/messagebox-maintenance.js';
import { purgeRouteVersion, type PurgeTarget } from '../domain/dialog-delete.js';
import { messages as m } from './persistence/messages.table.js';
import { subjects as s } from './persistence/subjects.table.js';
import { conversations as c } from './persistence/conversations.table.js';
import {
  inboundStreams as stream,
  inboundInbox as inbox,
} from './persistence/inbound-ingest.table.js';
import { outgoingOutbox as outbox } from './persistence/outgoing-command.table.js';
import { responsibilities as sessions } from './persistence/dialog-sessions.table.js';
import { callHistories as calls } from './persistence/call-history.table.js';
import { PostgresDialogPurgeRepository } from './persistence/dialog-purge.repository.js';
import { PostgresInboxPurge } from './persistence/dialog-purge-inbox.js';
import { PostgresDialogMessagePurge } from './persistence/dialog-message-purge.js';
import { PurgeDatabase } from './persistence/purge-database.js';
import {
  dialogPurgeBoundaries as b,
  dialogPurgeTombstones as t,
} from './persistence/dialog-purge-state.js';

const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
function check(valid: unknown): asserts valid {
  if (!valid) throw new DatabaseUnavailableError();
}

async function inventory(db: DatabaseConnection, tenantId: string, key: LegacyRoute) {
  const { accountId, cutoff, subjectId } = key;
  const [cursor] = await db
    .select({ stamp: stream, active: sql<boolean>`${stream.leaseExpiresAt} > clock_timestamp()` })
    .from(stream)
    .where(and(eq(stream.accountId, accountId), eq(stream.tenantId, tenantId)));
  check(!cursor?.active);
  const rows = await db
    .select({ row: m, old: sql<boolean>`${m.occurredAt} < ${cutoff}::timestamptz` })
    .from(m)
    .where(and(eq(m.tenantId, tenantId), eq(m.accountId, accountId)))
    .orderBy(m.id)
    .limit(2049);
  check(rows.length <= 2048);
  const selected = rows.filter(({ row, old }) => old && row.source !== 'local');
  check(
    selected.every(
      ({ row }) =>
        row.subjectId === subjectId && row.source === 'history' && row.externalId !== null,
    ),
  );
  const kept = rows.filter(({ row, old }) => !old || row.source === 'local');
  check(kept.every(({ row }) => row.subjectId !== subjectId));
  return {
    selected,
    preserved: kept.filter(({ row }) => row.source !== 'local').length,
    survivors: digest([cursor, kept]),
  };
}

async function route(
  db: DatabaseConnection,
  tenantId: string,
  key: LegacyRoute,
): Promise<PurgeTarget> {
  const { subjectId, accountId } = key;
  const [subject] = await db
    .select()
    .from(s)
    .where(and(eq(s.tenantId, tenantId), eq(s.id, subjectId)));
  check(subject?.archivedAt);
  const channels = await db
    .select()
    .from(c)
    .where(and(eq(c.tenantId, tenantId), eq(c.subjectId, subjectId)))
    .limit(2);
  const channel = channels[0];
  check(channels.length === 1 && channel?.accountId === accountId && channel.kind === 'direct');
  const unrelated = await db
    .select({ id: s.id })
    .from(s)
    .leftJoin(calls, and(eq(calls.tenantId, s.tenantId), eq(calls.subjectId, s.id)))
    .leftJoin(sessions, and(eq(sessions.tenantId, s.tenantId), eq(sessions.subjectId, s.id)))
    .leftJoin(outbox, and(eq(outbox.tenantId, s.tenantId), eq(outbox.subjectId, s.id)))
    .where(
      and(
        eq(s.tenantId, tenantId),
        eq(s.id, subjectId),
        sql`coalesce(${calls.id},${sessions.id},${outbox.id}) is not null`,
      ),
    )
    .limit(1);
  check(!unrelated.length);
  return archivedTarget(
    key,
    tenantId,
    { ...subject, archived: true, activeSessionId: null },
    channel,
  );
}

// The inbox participant redacts a whole route. A mixed or unproved route must stay intact.
async function proveInbox(
  db: DatabaseConnection,
  target: PurgeTarget,
  ids: readonly (string | null)[],
  cutoff: string,
) {
  const channel = target.channels[0];
  check(channel);
  const events = await db
    .select({
      kind: sql<string>`${inbox.envelope}->>'kind'`,
      legacy: sql<boolean>`${inbox.envelope}#>>'{payload,source}' = 'history' and (${inbox.envelope}#>>'{payload,occurred_at}')::timestamptz < ${cutoff}::timestamptz`,
      external: sql<string>`${inbox.envelope}#>>'{payload,external_message_id}'`,
      stamp: inbox,
    })
    .from(inbox)
    .where(
      and(
        eq(inbox.tenantId, target.tenantId),
        eq(inbox.accountId, channel.accountId),
        sql`${inbox.envelope}#>>'{payload,external_conversation_id}'=${channel.peerId}`,
      ),
    )
    .orderBy(inbox.id)
    .limit(2049);
  check(
    events.length <= 2048 &&
      events.every((e) => e.legacy && e.kind === 'message' && ids.includes(e.external)),
  );
  return digest(events);
}

class HistoryMaintenance implements MaintenanceMessages {
  private readonly journal;
  private readonly ingress;
  private readonly messages;
  constructor(
    private readonly runner: TransactionRunner,
    private readonly database: TenantDatabase,
  ) {
    this.journal = new PostgresDialogPurgeRepository(runner, database);
    this.ingress = new PostgresInboxPurge(new PurgeDatabase(runner, database));
    this.messages = new PostgresDialogMessagePurge(runner, database);
  }
  private connection(scope: TransactionScope, accountId: string) {
    const { tenantId } = scope;
    const binding = this.runner.assertActive(scope, {
      tenantId,
      rank: 10,
      namespace: 'tenant-authority',
      resourceId: tenantId,
      mode: 'exclusive',
    });
    this.runner.assertActive(scope, {
      tenantId,
      rank: 20,
      namespace: 'connections-account',
      resourceId: accountId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
  private async inspect(scope: TransactionScope, key: LegacyRoute) {
    const db = this.connection(scope, key.accountId);
    const target = await route(db, scope.tenantId, key);
    const [existing] = await db
      .select({ id: b.id })
      .from(b)
      .where(and(eq(b.tenantId, scope.tenantId), eq(b.subjectId, key.subjectId)))
      .limit(1);
    check(!existing);
    const { selected, preserved, survivors } = await inventory(db, scope.tenantId, key);
    const messages = selected.map(({ row: { id, subjectId, conversationId, attachmentIds } }) => ({
      id,
      subjectId,
      conversationId,
      attachmentIds,
    }));
    const batch = await this.messages.inspect(scope, target);
    check(selected.length > 0 && batch.identities.length === selected.length);
    check(batch.identities.every((v, n) => v.id === selected[n]?.row.id));
    const evidence = await proveInbox(
      db,
      target,
      selected.map(({ row }) => row.externalId),
      key.cutoff,
    );
    const incoming = await this.ingress.inspect(scope, target);
    const revision = digest([target, selected, evidence, incoming, batch, survivors]);
    return { target, batch, incoming, plan: { revision, messages, preserved, survivors } };
  }
  async select(scope: TransactionScope, key: LegacyRoute) {
    return (await this.inspect(scope, key)).plan;
  }
  async stage(scope: TransactionScope, key: LegacyRoute, revision: string, version: string) {
    const { target, batch, incoming, plan } = await this.inspect(scope, key);
    check(plan.revision === revision);
    const { dialogGeneration, version: subjectVersion } = target.subject;
    const boundary = {
      id: key.operationId,
      subjectId: key.subjectId,
      dialogGeneration,
      previousGeneration: dialogGeneration - 1,
      subjectVersion,
      confirmationVersion: version,
      routeVersion: purgeRouteVersion(target.channels),
    };
    await this.journal.verifyMessages(scope, target, batch.identities);
    await this.journal.insert(scope, target, boundary, batch.identities);
    check(await this.ingress.stage(scope, target, boundary, incoming));
    const ids = batch.identities.map((row) => row.id);
    const erased = await this.connection(scope, key.accountId)
      .delete(m)
      .where(
        and(
          eq(m.tenantId, scope.tenantId),
          eq(m.subjectId, key.subjectId),
          eq(m.accountId, key.accountId),
          eq(m.source, 'history'),
          inArray(m.id, ids),
          sql`${m.occurredAt} < ${key.cutoff}::timestamptz`,
        ),
      )
      .returning({ id: m.id });
    check(erased.length === ids.length);
  }
  async reconcile(scope: TransactionScope, key: LegacyRoute, version: string) {
    const db = this.connection(scope, key.accountId);
    const target = await route(db, scope.tenantId, key);
    const [boundary] = await db
      .select()
      .from(b)
      .where(and(eq(b.tenantId, scope.tenantId), eq(b.id, key.operationId)));
    check(boundary?.confirmationVersion === version);
    check(await this.messages.reconciled(scope, target, boundary));
    const tombstones = await db
      .select({ id: t.identityId })
      .from(t)
      .where(
        and(
          eq(t.tenantId, scope.tenantId),
          eq(t.boundaryId, key.operationId),
          eq(t.accountId, key.accountId),
          eq(t.kind, 'message'),
        ),
      );
    const { selected, survivors } = await inventory(db, scope.tenantId, key);
    check(!selected.length && tombstones.length > 0);
    return { removed: tombstones.length, survivors };
  }
  async telegram(
    scope: TransactionScope,
    accountId: string,
    peers: readonly string[],
    media: readonly string[],
  ) {
    const db = this.connection(scope, accountId);
    const owned = and(
      eq(c.tenantId, scope.tenantId),
      eq(c.accountId, accountId),
      inArray(c.externalId, [...peers]),
      eq(m.tenantId, c.tenantId),
      eq(m.accountId, c.accountId),
      ne(m.source, 'local'),
      isNotNull(m.externalId),
    );
    const join = and(eq(c.id, m.conversationId), eq(c.subjectId, m.subjectId));
    const found = await db
      .selectDistinct({ peer: c.externalId })
      .from(c)
      .innerJoin(m, join)
      .where(owned);
    check(found.length === peers.length);
    if (!media.length) return [];
    const rows = await db
      .select({
        id: m.id,
        subjectId: m.subjectId,
        conversationId: m.conversationId,
        attachmentIds: m.attachmentIds,
        external: m.externalId,
        peer: c.externalId,
      })
      .from(c)
      .innerJoin(m, join)
      .where(and(owned, inArray(m.externalId, [...media])))
      .orderBy(m.id)
      .limit(101);
    requireOwnedMedia(rows, media.length);
    return rows;
  }
}

export function maintenanceMessages(
  runner: TransactionRunner,
  database: TenantDatabase,
): MaintenanceMessages {
  return new HistoryMaintenance(runner, database);
}
