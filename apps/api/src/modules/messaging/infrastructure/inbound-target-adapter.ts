import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { NativeInboundEnvelope, InboundOrigin } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import type { InboundTarget } from '../application/inbound-ingest.repository.js';
import { sameInbound } from './inbound-identity.js';
import { InboundStore } from './inbound-store.js';
import { inboundId } from './inbound-identity.js';
import { conversations } from './persistence/conversations.table.js';
import { subjects } from './persistence/subjects.table.js';
import { messages } from './persistence/messages.table.js';
type Message = Extract<NativeInboundEnvelope, { kind: 'message' }>['payload'];
@Injectable()
export class InboundTargets {
  constructor(private readonly store: InboundStore) {}
  private async conversation(scope: TransactionScope, origin: InboundOrigin, externalId: string) {
    const [row] = await this.store
      .connection(scope, origin.accountId)
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.accountId, origin.accountId),
          eq(conversations.externalId, externalId),
        ),
      );
    return row;
  }
  async plan(
    scope: TransactionScope,
    origin: InboundOrigin,
    message: Message,
  ): Promise<InboundTarget> {
    const db = this.store.connection(scope, origin.accountId);
    const conversation = await this.conversation(scope, origin, message.external_conversation_id);
    const conversationId =
      conversation?.id ??
      inboundId([
        scope.tenantId,
        origin.accountId,
        'conversation',
        message.external_conversation_id,
      ]);
    const [existing] = await db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          eq(messages.accountId, origin.accountId),
          eq(messages.conversationId, conversationId),
          eq(messages.externalId, message.external_message_id),
        ),
      );
    const subjectId =
      existing?.subjectId ??
      conversation?.subjectId ??
      inboundId([scope.tenantId, origin.accountId, 'subject', message.external_conversation_id]);
    const [subject] = await db
      .select()
      .from(subjects)
      .where(and(eq(subjects.tenantId, scope.tenantId), eq(subjects.id, subjectId)));
    return Object.freeze({
      subjectId,
      conversationId,
      messageId: this.messageId(scope, origin, message, existing),
      accountId: origin.accountId,
      generation: subject?.dialogGeneration ?? 0,
      externalConversationId: message.external_conversation_id,
      externalMessageId: message.external_message_id,
    });
  }
  private messageId(
    scope: TransactionScope,
    origin: InboundOrigin,
    message: Message,
    existing: typeof messages.$inferSelect | undefined,
  ): string {
    return (
      existing?.id ??
      inboundId([
        scope.tenantId,
        origin.accountId,
        'message',
        message.external_conversation_id,
        message.external_message_id,
      ])
    );
  }
  async current(
    scope: TransactionScope,
    target: InboundTarget,
  ): Promise<typeof messages.$inferSelect> {
    const db = this.store.target(scope, target);
    const [row] = await db
      .select({ message: messages, subject: subjects, conversation: conversations })
      .from(messages)
      .innerJoin(
        subjects,
        and(eq(subjects.tenantId, messages.tenantId), eq(subjects.id, messages.subjectId)),
      )
      .innerJoin(
        conversations,
        and(
          eq(conversations.tenantId, messages.tenantId),
          eq(conversations.id, messages.conversationId),
        ),
      )
      .where(and(eq(messages.tenantId, scope.tenantId), eq(messages.id, target.messageId)));
    if (row?.subject.archivedAt !== null || row.subject.dialogGeneration !== target.generation)
      throw new InboundIdentityConflictError();
    const expected = {
      accountId: target.accountId,
      subjectId: target.subjectId,
      conversationId: target.conversationId,
      externalId: target.externalMessageId,
    };
    const actual = {
      accountId: row.message.accountId,
      subjectId: row.message.subjectId,
      conversationId: row.message.conversationId,
      externalId: row.message.externalId,
    };
    if (!sameInbound(actual, expected)) throw new InboundIdentityConflictError();
    if (
      row.conversation.accountId !== target.accountId ||
      row.conversation.subjectId !== target.subjectId ||
      row.conversation.externalId !== target.externalConversationId
    )
      throw new InboundIdentityConflictError();
    return row.message;
  }
}
