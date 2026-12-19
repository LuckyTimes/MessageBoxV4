import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import type { InboundOrigin, NativeInboundEnvelope } from '#modules/connections';
import type { DatabaseConnection } from '#platform/database/transaction';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { callHistoryIdentity, planCallHistory } from '../../domain/call-history.js';
import { InboundIdentityConflictError } from '../../domain/inbound-ingest.js';
import { InboundStore } from '../inbound-store.js';
import { sameInbound } from '../inbound-identity.js';
import { callHistories, callHistoryReceipts, callHistoryRevisions } from './call-history.table.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { messages } from './messages.table.js';
import { subjects } from './subjects.table.js';

type CallEvent = Extract<NativeInboundEnvelope, { kind: 'call' }>;
type CallInput = Readonly<{ origin: InboundOrigin; event: CallEvent }>;
type CallReceipt = typeof callHistoryReceipts.$inferInsert;
type ReceiptInput = CallInput & Readonly<{ inboxId: string }>;

@Injectable()
export class DrizzleCallHistory {
  constructor(private readonly store: InboundStore) {}

  async prepare(scope: TransactionScope, input: ReceiptInput): Promise<CallReceipt | null> {
    const { origin, event, inboxId } = input;
    if (origin.provider !== 'telegram') return null;
    const db = this.store.connection(scope, origin.accountId);
    const current = await this.current(scope, input);
    if (current === null) return null;
    const { history, prior, route, identity } = current;
    const decision = eligibleCallRevision(origin, event, identity, prior?.snapshot);
    if (!decision) return null;

    const historyId = history?.id ?? (await this.createHistory(db, current));
    if (decision.kind === 'apply') {
      const stamps = publicationStamps(route, decision.publications);
      await db.insert(callHistoryRevisions).values({
        id: randomUUID(),
        tenantId: origin.tenantId,
        historyId,
        revision: decision.history.snapshot.revision,
        snapshot: decision.history.snapshot,
        ...stamps,
      });
    }
    return {
      id: inboxId,
      tenantId: origin.tenantId,
      historyId,
      provenanceSubjectId: route.subjectId,
      dialogGeneration: route.dialogGeneration,
    };
  }

  async link(scope: TransactionScope, accountId: string, receipt: CallReceipt): Promise<void> {
    await this.store.connection(scope, accountId).insert(callHistoryReceipts).values(receipt);
  }

  async resume(scope: TransactionScope, input: ReceiptInput): Promise<void> {
    if (input.origin.provider !== 'telegram') return;
    if (await this.hasReceipt(this.store.connection(scope, input.origin.accountId), input)) return;
    const receipt = await this.prepare(scope, input);
    if (receipt) await this.link(scope, input.origin.accountId, receipt);
  }

  async requireReceipt(scope: TransactionScope, input: ReceiptInput): Promise<void> {
    const { origin, event } = input;
    if (origin.provider !== 'telegram') return;
    const db = this.store.connection(scope, origin.accountId);
    if (await this.hasReceipt(db, input)) return;

    // Before the history writer, the inbox also marked unknown peers and stale events persisted.
    const current = await this.current(scope, input);
    if (current === null || (current.latest && current.latest.revision > event.payload.revision))
      return;
    throw new InboundIdentityConflictError();
  }

  private async hasReceipt(db: DatabaseConnection, { origin, event, inboxId }: ReceiptInput) {
    const r = callHistoryReceipts;
    const h = callHistories;
    const v = callHistoryRevisions;
    const [row] = await db
      .select({ history: h, snapshot: v.snapshot })
      .from(r)
      .innerJoin(h, and(eq(h.tenantId, r.tenantId), eq(h.id, r.historyId)))
      .leftJoin(
        v,
        and(
          eq(v.tenantId, h.tenantId),
          eq(v.historyId, h.id),
          eq(v.revision, event.payload.revision),
        ),
      )
      .where(and(eq(r.id, inboxId), eq(r.tenantId, origin.tenantId)));
    if (!row) return false;
    if (
      row.history.accountId !== origin.accountId ||
      row.history.nativeGeneration !== event.payload.generation.toLowerCase() ||
      row.history.callId !== event.payload.call_id.toLowerCase() ||
      !row.snapshot ||
      !sameInbound(normalizedCallIds(row.snapshot), normalizedCallIds(event.payload))
    )
      throw new InboundIdentityConflictError();
    return true;
  }

  private async current(scope: TransactionScope, { origin, event }: CallInput) {
    const db = this.store.connection(scope, origin.accountId);
    const identity = callHistoryIdentity(origin, event.payload);
    const h = callHistories;
    const [history] = await db
      .select()
      .from(h)
      .where(
        and(
          eq(h.tenantId, scope.tenantId),
          eq(h.accountId, origin.accountId),
          eq(h.nativeGeneration, identity.providerGeneration),
          eq(h.callId, identity.providerCallId),
        ),
      );
    const route = await this.route(scope, origin, event.payload.external_conversation_id);
    if (!history) return route ? { history, latest: null, prior: null, route, identity } : null;
    if (history.conversationId !== route?.id || history.subjectId !== route.subjectId)
      throw new InboundIdentityConflictError();
    const revisions = await this.revisions(db, history, event.payload.revision);
    return { history, route, identity, ...revisions };
  }

  private async revisions(
    db: DatabaseConnection,
    history: typeof callHistories.$inferSelect,
    revision: number,
  ) {
    const v = callHistoryRevisions;
    const owned = and(eq(v.tenantId, history.tenantId), eq(v.historyId, history.id));
    const [latest] = await db.select().from(v).where(owned).orderBy(desc(v.revision)).limit(1);
    if (!latest) throw new InboundIdentityConflictError();
    if (latest.revision <= revision) return { latest, prior: latest };
    const [exact] = await db
      .select()
      .from(v)
      .where(and(owned, eq(v.revision, revision)));
    return { latest, prior: exact ?? latest };
  }

  private async route(scope: TransactionScope, origin: InboundOrigin, peer: string) {
    const c = conversations;
    const s = subjects;
    const r = responsibilities;
    const [route] = await this.store
      .connection(scope, origin.accountId)
      .select({
        id: c.id,
        tenantId: c.tenantId,
        subjectId: s.id,
        dialogGeneration: s.dialogGeneration,
        sessionId: r.id,
        historyGroupId: sql<string | null>`coalesce(${r.groupId}, ${s.currentGroupId})`,
      })
      .from(c)
      .innerJoin(s, and(eq(s.tenantId, c.tenantId), eq(s.id, c.subjectId)))
      .leftJoin(r, and(eq(r.tenantId, s.tenantId), eq(r.subjectId, s.id), isNull(r.endedAt)))
      .where(
        and(
          eq(c.tenantId, scope.tenantId),
          eq(c.accountId, origin.accountId),
          eq(c.externalId, peer),
          eq(c.kind, 'direct'),
          sql`${c.identity}->>'messenger' = 'telegram' and ${c.identity}->>'external_peer_id' = ${peer}`,
        ),
      );
    if (route) this.store.subject(scope, route.subjectId);
    return route;
  }

  private async createHistory(
    db: DatabaseConnection,
    {
      route,
      identity,
    }: {
      route: NonNullable<Awaited<ReturnType<DrizzleCallHistory['route']>>>;
      identity: ReturnType<typeof callHistoryIdentity>;
    },
  ): Promise<string> {
    const id = randomUUID();
    await db.insert(callHistories).values({
      id,
      tenantId: identity.tenantId,
      accountId: identity.accountId,
      nativeGeneration: identity.providerGeneration,
      callId: identity.providerCallId,
      conversationId: route.id,
      subjectId: route.subjectId,
      sessionId: route.sessionId,
      historyGroupId: route.historyGroupId,
    });
    return id;
  }
}

function eligibleCallRevision(
  origin: InboundOrigin,
  event: CallEvent,
  identity: ReturnType<typeof callHistoryIdentity>,
  previous: CallEvent['payload'] | undefined,
) {
  const decision = planCallHistory({
    origin,
    snapshot: event.payload,
    previous: previous ? { identity, snapshot: previous } : null,
    peer: 'known',
  });
  if (decision.kind === 'conflict' || decision.kind === 'invalid')
    throw new InboundIdentityConflictError();
  return decision.kind === 'apply' || decision.kind === 'duplicate' ? decision : null;
}

function normalizedCallIds(snapshot: CallEvent['payload']) {
  return {
    ...snapshot,
    call_id: snapshot.call_id.toLowerCase(),
    generation: snapshot.generation.toLowerCase(),
  };
}

function publicationStamps(
  { tenantId, subjectId }: { tenantId: string; subjectId: string },
  publications: readonly { phase: 'start' | 'end' }[],
) {
  if (publications.length === 0) return {};
  const v = callHistoryRevisions;
  const h = callHistories;
  const m = messages;
  const r = responsibilities;
  // The subject lock orders publications with history reads and ownership changes.
  const next = sql<string>`greatest(statement_timestamp(),
    (select max(greatest(${v.startStamp}, ${v.endStamp})) from ${v} join ${h}
      on ${h.tenantId} = ${v.tenantId} and ${h.id} = ${v.historyId}
      where ${h.tenantId} = ${tenantId}::uuid and ${h.subjectId} = ${subjectId}::uuid),
    (select max(${m.occurredAt}) from ${m}
      where ${m.tenantId} = ${tenantId}::uuid and ${m.subjectId} = ${subjectId}::uuid),
    (select max(greatest(${r.startedAt}, ${r.endedAt})) from ${r}
      where ${r.tenantId} = ${tenantId}::uuid and (${r.subjectId} = ${subjectId}::uuid or
        exists (select 1 from ${m} where ${m.tenantId} = ${r.tenantId} and
          ${m.sessionId} = ${r.id} and ${m.subjectId} = ${subjectId}::uuid)))
  ) + interval '1 microsecond'`;
  const start = publications.some(({ phase }) => phase === 'start');
  const end = publications.some(({ phase }) => phase === 'end');
  return {
    ...(start && { startStamp: next }),
    ...(end && { endStamp: start ? sql<string>`(${next}) + interval '1 microsecond'` : next }),
  };
}
