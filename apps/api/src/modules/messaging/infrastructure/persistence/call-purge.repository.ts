import { createHash } from 'node:crypto';
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import type { DatabaseConnection, TenantDatabase } from '#platform/database/transaction';
import {
  DatabaseUnavailableError,
  type TransactionRunner,
} from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { DialogPurgeParticipant } from '../../application/dialog-purge-planning.js';
import type { PurgeBoundary, PurgeInventory, PurgeTarget } from '../../domain/dialog-delete.js';
import { callHistories, callHistoryReceipts, callHistoryRevisions } from './call-history.table.js';
import { purgeBoundarySetting } from './call-purge-policy.js';
import { inboundInbox } from './inbound-ingest.table.js';

const maxCalls = 2048;
const maxCallFacts = 8192;

type Facts = Awaited<ReturnType<typeof loadFacts>>;

function acceptInventory(facts: Facts): PurgeInventory {
  return {
    revision: createHash('sha256')
      .update(
        JSON.stringify([
          'mb4-call-purge-inventory-v1',
          facts.calls,
          facts.revisions,
          facts.receipts,
          facts.inbox,
        ]),
      )
      .digest('hex'),
    identities: facts.calls.map(({ accountId, conversationId, callId, nativeGeneration }) => ({
      kind: 'call',
      accountId,
      conversationId,
      id: callId,
      nativeGeneration,
    })),
  };
}

async function callRows(db: DatabaseConnection, target: PurgeTarget) {
  const h = callHistories;
  const routes = new Map(
    target.channels.map(({ accountId, conversationId }) => [conversationId, accountId]),
  );
  const calls = await db
    .select({
      id: h.id,
      accountId: h.accountId,
      conversationId: h.conversationId,
      subjectId: h.subjectId,
      callId: h.callId,
      nativeGeneration: h.nativeGeneration,
    })
    .from(h)
    .where(
      and(
        eq(h.tenantId, target.tenantId),
        or(eq(h.subjectId, target.subject.id), inArray(h.conversationId, [...routes.keys()])),
      ),
    )
    .orderBy(asc(h.id))
    .limit(maxCalls + 1);

  if (
    calls.length > maxCalls ||
    calls.some(
      ({ subjectId, conversationId, accountId }) =>
        subjectId !== target.subject.id || routes.get(conversationId) !== accountId,
    )
  )
    throw new DatabaseUnavailableError();
  return calls;
}

async function inboxRows(db: DatabaseConnection, target: PurgeTarget) {
  const i = inboundInbox;
  const routes = target.channels.map(({ accountId, peerId }) =>
    and(
      eq(i.accountId, accountId),
      sql`${i.envelope}#>>'{payload,external_conversation_id}' = ${peerId}`,
    ),
  );
  return db
    .select({
      id: i.id,
      accountId: i.accountId,
      peer: sql<string | null>`${i.envelope}#>>'{payload,external_conversation_id}'`,
      callId: sql<string | null>`lower(${i.envelope}#>>'{payload,call_id}')`,
      nativeGeneration: sql<string | null>`lower(${i.envelope}#>>'{payload,generation}')`,
      fingerprint: i.envelopeFingerprint,
    })
    .from(i)
    .where(
      and(eq(i.tenantId, target.tenantId), sql`${i.envelope}->>'kind' = 'call'`, or(...routes)),
    )
    .orderBy(asc(i.id))
    .limit(maxCallFacts + 1);
}

async function loadFacts(db: DatabaseConnection, target: PurgeTarget) {
  const calls = await callRows(db, target);
  const historyIds = calls.map(({ id }) => id);
  const r = callHistoryRevisions;
  const c = callHistoryReceipts;
  const revisions = await db
    .select({
      id: r.id,
      historyId: r.historyId,
      revision: r.revision,
    })
    .from(r)
    .where(and(eq(r.tenantId, target.tenantId), inArray(r.historyId, historyIds)))
    .orderBy(asc(r.id))
    .limit(maxCallFacts + 1);
  const receipts = await db
    .select({ id: c.id, historyId: c.historyId })
    .from(c)
    .where(and(eq(c.tenantId, target.tenantId), inArray(c.historyId, historyIds)))
    .orderBy(asc(c.id))
    .limit(maxCallFacts + 1);
  const inbox = await inboxRows(db, target);
  const facts = { calls, revisions, receipts, inbox };
  assertComplete(facts, target);
  return facts;
}

function assertComplete(facts: Facts, target: PurgeTarget): void {
  const { calls, revisions, receipts, inbox } = facts;
  if (
    revisions.length > maxCallFacts ||
    inbox.length > maxCallFacts ||
    receipts.length !== inbox.length
  )
    throw new DatabaseUnavailableError();

  const history = new Map(calls.map((call) => [call.id, call]));
  const payloads = new Map(inbox.map((entry) => [entry.id, entry]));
  const revisionOwners = new Set(revisions.map(({ historyId }) => historyId));
  const receiptOwners = new Set(receipts.map(({ historyId }) => historyId));
  const peers = new Map(
    target.channels.map(({ conversationId, peerId }) => [conversationId, peerId]),
  );
  if (revisionOwners.size !== calls.length || receiptOwners.size !== calls.length)
    throw new DatabaseUnavailableError();

  for (const { id, historyId } of receipts) {
    const call = history.get(historyId);
    if (!call) throw new DatabaseUnavailableError();
    assertReceipt(call, payloads.get(id), peers.get(call.conversationId));
  }
}

function assertReceipt(
  call: Facts['calls'][number],
  item: Facts['inbox'][number] | undefined,
  peer: string | undefined,
): void {
  if (
    call.accountId !== item?.accountId ||
    call.callId !== item.callId ||
    call.nativeGeneration !== item.nativeGeneration ||
    peer !== item.peer
  )
    throw new DatabaseUnavailableError();
}

async function erase(
  db: DatabaseConnection,
  boundary: PurgeBoundary,
  target: PurgeTarget,
  facts: Facts,
) {
  const { tenantId } = target;
  const ids = facts.calls.map(({ id }) => id);
  const inbox = facts.inbox.map(({ id }) => id);
  await db.execute(sql`select set_config(${purgeBoundarySetting}, ${boundary.id}, true)`);
  const r = callHistoryReceipts;
  const v = callHistoryRevisions;
  const h = callHistories;
  const i = inboundInbox;
  const receipts = await db
    .delete(r)
    .where(and(eq(r.tenantId, tenantId), inArray(r.historyId, ids)));
  const revisions = await db
    .delete(v)
    .where(and(eq(v.tenantId, tenantId), inArray(v.historyId, ids)));
  const stored = await db
    .update(i)
    .set({
      envelope: { kind: 'purged_call', boundaryId: boundary.id },
      disposition: sql`jsonb_build_object('disposition','quarantined','eventId',${i.eventId},'envelopeFingerprint',${i.envelopeFingerprint},'inboxId',${i.id},'media','[]'::jsonb)`,
    })
    .where(and(eq(i.tenantId, tenantId), inArray(i.id, inbox)));
  const histories = await db.delete(h).where(and(eq(h.tenantId, tenantId), inArray(h.id, ids)));
  await db.execute(sql`select set_config(${purgeBoundarySetting}, '', true)`);

  return (
    receipts.rowCount === facts.receipts.length &&
    revisions.rowCount === facts.revisions.length &&
    stored.rowCount === inbox.length &&
    histories.rowCount === ids.length
  );
}

export class PostgresCallPurgeParticipant implements DialogPurgeParticipant {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly database: TenantDatabase,
  ) {}

  async inspect(scope: TransactionScope, target: PurgeTarget): Promise<PurgeInventory> {
    return acceptInventory(await loadFacts(this.connection(scope, target), target));
  }

  async stage(
    scope: TransactionScope,
    target: PurgeTarget,
    boundary: PurgeBoundary,
    inventory: PurgeInventory,
  ): Promise<boolean> {
    const db = this.connection(scope, target);
    const facts = await loadFacts(db, target);
    if (acceptInventory(facts).revision !== inventory.revision) return false;
    return erase(db, boundary, target, facts);
  }

  async reconciled(scope: TransactionScope, target: PurgeTarget): Promise<boolean> {
    const db = this.connection(scope, target);
    return (await callRows(db, target)).length === 0 && (await inboxRows(db, target)).length === 0;
  }

  private connection(scope: TransactionScope, target: PurgeTarget): DatabaseConnection {
    if (scope.tenantId !== target.tenantId || target.channels.length === 0)
      throw new DatabaseUnavailableError();
    const tenantId = scope.tenantId;
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    for (const { accountId } of target.channels) {
      this.transactions.assertActive(scope, {
        rank: 20,
        namespace: 'connections-account',
        tenantId,
        resourceId: accountId,
        mode: 'shared',
      });
    }
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: target.subject.id,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}
