import { DrizzleCallHistory } from './persistence/drizzle-call-history.repository.js';
import { InboundReceipts } from './inbound-receipt-adapter.js';
import { InboundStories } from './inbound-stories.js';
import { Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import type { NativeInboundEnvelope, InboundOrigin } from '#modules/connections';
import type { TransactionScope, LockPlan, LockKey } from '#platform/database/transaction-scope';
import { InboundStore } from './inbound-store.js';
import { conversations } from './persistence/conversations.table.js';
import { subjects } from './persistence/subjects.table.js';
import { messages } from './persistence/messages.table.js';
import { inboundInbox } from './persistence/inbound-ingest.table.js';
import { recordAccountHistory } from './account-history-diagnostics.js';
@Injectable()
export class InboundEventEffects {
  constructor(
    private readonly store: InboundStore,
    private readonly receipts: InboundReceipts,
    readonly stories: InboundStories,
    readonly calls: DrizzleCallHistory,
  ) {}
  private peer(e: NativeInboundEnvelope): string | null {
    switch (e.kind) {
      case 'status':
      case 'conversation':
      case 'call':
      case 'read_receipt':
        return e.payload.external_conversation_id;
      case 'message':
      case 'account':
      case 'history':
      case 'contact_story':
        return null;
    }
  }
  private async peerLocks(
    scope: TransactionScope,
    origin: InboundOrigin,
    peer: string,
    e: NativeInboundEnvelope,
  ): Promise<LockKey[]> {
    const db = this.store.connection(scope, origin.accountId);
    const [c] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.accountId, origin.accountId),
          eq(conversations.externalId, peer),
        ),
      );
    if (!c) return [];
    const result: LockKey[] = [
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: scope.tenantId,
        resourceId: c.subjectId,
        mode: 'exclusive',
      },
    ];
    if (e.kind === 'status' && e.payload.external_message_id !== null) {
      const rows = await db
        .select({ id: messages.id })
        .from(messages)
        .where(
          and(
            eq(messages.tenantId, scope.tenantId),
            eq(messages.conversationId, c.id),
            eq(messages.externalId, e.payload.external_message_id),
          ),
        );
      for (const row of rows)
        result.push({
          rank: 40,
          namespace: 'messaging-message',
          tenantId: scope.tenantId,
          resourceId: row.id,
          mode: 'exclusive',
        });
    }
    return result;
  }
  async plan(
    scope: TransactionScope,
    origin: InboundOrigin,
    events: readonly NativeInboundEnvelope[],
  ): Promise<Readonly<{ locks: LockPlan; storyAuthors: ReadonlyMap<string, string> }>> {
    const locks: LockKey[] = [];
    const storyAuthors = new Map<string, string>();
    for (const e of events) {
      if (e.kind === 'contact_story') {
        const planned = await this.stories.plan(scope, origin, e);
        if (planned) {
          storyAuthors.set(e.event_id, planned.authorId);
          locks.push(...planned.locks);
        }
        continue;
      }
      const peer = this.peer(e);
      if (peer === null) continue;
      locks.push(...(await this.peerLocks(scope, origin, peer, e)));
      if (e.kind === 'read_receipt')
        locks.push({
          rank: 40,
          namespace: 'messaging-provider-read-peer',
          tenantId: scope.tenantId,
          resourceId: JSON.stringify([origin.accountId, peer]),
          mode: 'exclusive',
        });
    }
    return { locks, storyAuthors };
  }
  async reconcile(
    scope: TransactionScope,
    origin: InboundOrigin,
    message: Extract<NativeInboundEnvelope, { kind: 'message' }>,
    check: () => Promise<void>,
  ): Promise<void> {
    if (message.payload.direction !== 'outbound') return;
    const rows = await this.store
      .connection(scope, origin.accountId)
      .select()
      .from(inboundInbox)
      .where(
        and(
          eq(inboundInbox.tenantId, scope.tenantId),
          eq(inboundInbox.accountId, origin.accountId),
          sql`${inboundInbox.envelope}->>'kind' = 'status' and ${inboundInbox.envelope}->'payload'->>'external_conversation_id' = ${message.payload.external_conversation_id} and ${inboundInbox.envelope}->'payload'->>'external_message_id' = ${message.payload.external_message_id}`,
        ),
      );
    await check();
    for (const row of rows) {
      if (row.envelope.kind === 'status') await this.status(scope, origin, row.envelope, check);
    }
  }
  async apply(
    scope: TransactionScope,
    origin: InboundOrigin,
    e: NativeInboundEnvelope,
    check: () => Promise<void>,
  ): Promise<void> {
    switch (e.kind) {
      case 'status':
        await this.status(scope, origin, e, check);
        return;
      case 'conversation':
        await this.conversation(scope, origin, e, check);
        return;
      case 'read_receipt':
        await this.receipts.observe(scope, origin, e, check);
        return;
      case 'history':
        await recordAccountHistory(this.store.connection(scope, origin.accountId), origin, e);
        return;
      case 'message':
      case 'account':
      case 'contact_story':
      case 'call':
        return;
    }
  }
  private async status(
    scope: TransactionScope,
    origin: InboundOrigin,
    e: Extract<NativeInboundEnvelope, { kind: 'status' }>,
    check: () => Promise<void>,
  ): Promise<void> {
    if (e.payload.external_message_id === null) return;
    const db = this.store.connection(scope, origin.accountId);
    const rows = await db
      .select({ message: messages, conversation: conversations })
      .from(messages)
      .innerJoin(
        conversations,
        and(
          eq(conversations.tenantId, messages.tenantId),
          eq(conversations.id, messages.conversationId),
        ),
      )
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          eq(messages.accountId, origin.accountId),
          eq(conversations.externalId, e.payload.external_conversation_id),
          eq(messages.externalId, e.payload.external_message_id),
          eq(messages.direction, 'outbound'),
        ),
      );
    await check();
    for (const { message: m } of rows) {
      await this.updateStatus(scope, { message: m, event: e }, check);
    }
  }
  private async updateStatus(
    scope: TransactionScope,
    input: Readonly<{
      message: typeof messages.$inferSelect;
      event: Extract<NativeInboundEnvelope, { kind: 'status' }>;
    }>,
    check: () => Promise<void>,
  ): Promise<void> {
    const m = input.message,
      e = input.event;
    const db = this.store.connection(scope, m.accountId);
    this.store.subject(scope, m.subjectId);
    this.store.message(scope, m.id);
    const status =
      ['delivered', 'accepted', 'failed'].find(
        (value) => m.status === value || e.payload.status === value,
      ) ?? 'unknown';
    await db
      .update(messages)
      .set({ status, error: status === 'failed' ? e.payload.error : null })
      .where(and(eq(messages.tenantId, scope.tenantId), eq(messages.id, m.id)));
    await check();
  }
  private async conversation(
    scope: TransactionScope,
    origin: InboundOrigin,
    e: Extract<NativeInboundEnvelope, { kind: 'conversation' }>,
    check: () => Promise<void>,
  ): Promise<void> {
    const db = this.store.connection(scope, origin.accountId);
    const [c] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.accountId, origin.accountId),
          eq(conversations.externalId, e.payload.external_conversation_id),
        ),
      );
    await check();
    if (!c) return;
    this.store.subject(scope, c.subjectId);
    await db
      .update(subjects)
      .set({ displayName: e.payload.title })
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, c.subjectId),
          eq(subjects.kind, 'conversation'),
        ),
      );
    await check();
    if (c.kind === 'unknown' && e.payload.kind) {
      await db
        .update(conversations)
        .set({ kind: e.payload.kind })
        .where(and(eq(conversations.tenantId, scope.tenantId), eq(conversations.id, c.id)));
      await check();
    }
  }
}
