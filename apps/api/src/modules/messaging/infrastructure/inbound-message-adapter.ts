import type { MessageBoxHistoryAuthor } from '@app/contracts';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { InboundIdentityConflictError, compareInboundTime } from '../domain/inbound-ingest.js';
import type {
  AcceptedInboundEvent,
  InboundTarget,
} from '../application/inbound-ingest.repository.js';
import { InboundStore } from './inbound-store.js';
import { sameInbound } from './inbound-identity.js';
import { InboundTargets } from './inbound-target-adapter.js';
import {
  InboundConversations,
  type InboundConversationKind,
} from './inbound-conversation-adapter.js';
import { messagingChangeIntents } from './persistence/change-intents.table.js';
import { subjects } from './persistence/subjects.table.js';
import { messages } from './persistence/messages.table.js';
import { responsibilities } from './persistence/dialog-sessions.table.js';
@Injectable()
export class InboundMessages {
  constructor(
    private readonly store: InboundStore,
    private readonly targets: InboundTargets,
    private readonly conversations: InboundConversations,
  ) {}
  async validate(scope: TransactionScope, target: InboundTarget): Promise<void> {
    await this.targets.current(scope, target);
  }
  async adopt(scope: TransactionScope, input: AcceptedInboundEvent): Promise<boolean> {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const { target, origin } = input,
      message = input.envelope.payload;
    if (
      message.identity.messenger !== origin.provider ||
      compareInboundTime(message.occurred_at, origin.effectiveCutoff) < 0
    )
      throw new InboundIdentityConflictError();
    if (message.sender && message.sender.messenger !== origin.provider)
      throw new InboundIdentityConflictError();
    const db = this.store.target(scope, target);
    const current = await this.targets.plan(scope, origin, message);
    if (!sameInbound(current, target)) throw new InboundIdentityConflictError();
    const kind = await this.conversations.adopt(scope, input);
    const [existing] = await db
      .select()
      .from(messages)
      .where(and(eq(messages.tenantId, scope.tenantId), eq(messages.id, target.messageId)));
    if (existing) {
      if (existing.direction !== message.direction) throw new InboundIdentityConflictError();
      await this.targets.current(scope, target);
      return false;
    }
    await this.insert(scope, input, kind);
    return true;
  }
  async recordChange(scope: TransactionScope, target: InboundTarget): Promise<void> {
    await this.targets.current(scope, target);
    const db = this.store.target(scope, target);
    const [subject] = await db
      .update(subjects)
      .set({ version: sql`${subjects.version}+1` })
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, target.subjectId),
          eq(subjects.dialogGeneration, target.generation),
        ),
      )
      .returning({ version: subjects.version, generation: subjects.dialogGeneration });
    if (!subject) throw new InboundIdentityConflictError();
    await db.insert(messagingChangeIntents).values({
      id: randomUUID(),
      tenantId: scope.tenantId,
      subjectId: target.subjectId,
      subjectVersion: subject.version,
      dialogGeneration: subject.generation,
      reason: 'native_inbound',
    });
  }
  private author(
    input: AcceptedInboundEvent,
    kind: InboundConversationKind,
  ): MessageBoxHistoryAuthor {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const m = input.envelope.payload;
    if (m.direction === 'outbound')
      return { kind: 'external_account', user_id: null, display_name: null };
    const peer = m.sender ?? (kind === 'direct' ? m.identity : null);
    return {
      kind: peer === null ? 'unknown' : 'peer',
      user_id: null,
      display_name: this.peerLabel(peer),
    };
  }
  private peerLabel(
    peer:
      | Extract<
          import('#modules/connections').NativeInboundEnvelope,
          { kind: 'message' }
        >['payload']['identity']
      | null,
  ): string | null {
    return peer?.username ?? peer?.phone ?? peer?.external_peer_id ?? null;
  }
  private async historyAssignment(scope: TransactionScope, input: AcceptedInboundEvent) {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const message = input.envelope.payload;
    if (message.direction !== 'inbound' || message.source !== 'live') return null;
    const [assignment] = await this.store
      .target(scope, input.target)
      .select({
        sessionId: responsibilities.id,
        sessionGroupId: responsibilities.groupId,
        currentGroupId: subjects.currentGroupId,
      })
      .from(subjects)
      .leftJoin(
        responsibilities,
        and(
          eq(responsibilities.tenantId, subjects.tenantId),
          eq(responsibilities.subjectId, subjects.id),
          isNull(responsibilities.endedAt),
        ),
      )
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, input.target.subjectId),
          eq(subjects.dialogGeneration, input.target.generation),
        ),
      );
    if (!assignment) throw new InboundIdentityConflictError();
    // Transfer closes the old session before the recipient starts a new one.
    return {
      sessionId: assignment.sessionId,
      historyGroupId: assignment.sessionGroupId ?? assignment.currentGroupId,
    };
  }
  private async insert(
    scope: TransactionScope,
    input: AcceptedInboundEvent,
    kind: InboundConversationKind,
  ): Promise<void> {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const m = input.envelope.payload,
      t = input.target;
    const assignment = await this.historyAssignment(scope, input);
    if (input.creation)
      await this.store
        .target(scope, t)
        .execute(
          sql`select set_config('messagebox.creation_event',${input.envelope.event_id},true)`,
        );
    await this.store
      .target(scope, t)
      .insert(messages)
      .values({
        id: t.messageId,
        tenantId: scope.tenantId,
        subjectId: t.subjectId,
        conversationId: t.conversationId,
        accountId: input.origin.accountId,
        externalId: m.external_message_id,
        creationEvidence: input.creation,
        direction: m.direction,
        source: m.source,
        author: this.author(input, kind),
        sender: m.sender ?? null,
        content:
          m.content ??
          (m.unsupported_type ? { kind: 'unsupported', type: m.unsupported_type } : null),
        text: m.text,
        occurredAt: m.occurred_at,
        sessionId: assignment?.sessionId ?? null,
        historyGroupId: assignment?.historyGroupId ?? null,
      });
  }
}
