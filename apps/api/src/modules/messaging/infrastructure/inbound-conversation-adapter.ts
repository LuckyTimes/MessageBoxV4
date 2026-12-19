import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { NativeInboundEnvelope } from '#modules/connections';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import type { AcceptedInboundEvent } from '../application/inbound-ingest.repository.js';
import { InboundStore } from './inbound-store.js';
import { conversations } from './persistence/conversations.table.js';
import { subjects } from './persistence/subjects.table.js';
import { contacts } from './persistence/contacts.table.js';
type Message = Extract<NativeInboundEnvelope, { kind: 'message' }>['payload'];
export type InboundConversationKind = (typeof conversations.$inferSelect)['kind'];
@Injectable()
export class InboundConversations {
  constructor(private readonly store: InboundStore) {}
  async adopt(
    scope: TransactionScope,
    input: AcceptedInboundEvent,
  ): Promise<InboundConversationKind> {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const { target } = input,
      db = this.store.target(scope, target),
      m = input.envelope.payload;
    const [existing] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.id, target.conversationId),
        ),
      );
    const kind = m.conversation_kind ?? 'unknown';
    this.requireMaxIdentity(input, m);
    if (!existing) {
      await this.create(scope, input);
      return kind;
    }
    this.requireExisting(input, m, existing);
    if (existing.kind === 'unknown' && kind !== 'unknown') {
      await db
        .update(conversations)
        .set({ kind, identity: m.identity })
        .where(and(eq(conversations.tenantId, scope.tenantId), eq(conversations.id, existing.id)));
    } else if (kind !== 'unknown' && existing.kind !== kind)
      throw new InboundIdentityConflictError();
    await this.title(scope, input, m);
    return m.conversation_kind ?? existing.kind;
  }
  private requireMaxIdentity(input: AcceptedInboundEvent, m: Message): void {
    const kind = m.conversation_kind;
    if (
      input.origin.provider === 'max' &&
      (kind === 'group' || kind === 'channel') &&
      m.identity.external_peer_id !== m.external_conversation_id
    )
      throw new InboundIdentityConflictError();
  }
  private requireExisting(
    input: AcceptedInboundEvent,
    m: Message,
    existing: typeof conversations.$inferSelect,
  ): void {
    if (
      existing.accountId !== input.target.accountId ||
      existing.externalId !== input.target.externalConversationId ||
      existing.subjectId !== input.target.subjectId
    )
      throw new InboundIdentityConflictError();
    if (existing.kind !== 'unknown' && !this.samePeer(existing.identity, m))
      throw new InboundIdentityConflictError();
  }
  private samePeer(identity: unknown, message: Message): boolean {
    return (
      typeof identity === 'object' &&
      identity !== null &&
      'messenger' in identity &&
      identity.messenger === message.identity.messenger &&
      'external_peer_id' in identity &&
      identity.external_peer_id === message.identity.external_peer_id
    );
  }
  private async title(
    scope: TransactionScope,
    input: AcceptedInboundEvent,
    m: Message,
  ): Promise<void> {
    if (!m.conversation_title) return;
    const db = this.store.target(scope, input.target);
    await db
      .update(subjects)
      .set({ displayName: m.conversation_title })
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, input.target.subjectId),
          eq(subjects.kind, 'conversation'),
        ),
      );
  }
  private displayName(m: Message): string {
    return (
      [m.conversation_title, m.identity.username].find(
        (value) => typeof value === 'string' && value.length > 0,
      ) ?? m.identity.external_peer_id
    );
  }
  private async create(scope: TransactionScope, input: AcceptedInboundEvent): Promise<void> {
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const { target } = input,
      m = input.envelope.payload,
      db = this.store.target(scope, target);
    const kind = m.conversation_kind ?? 'unknown';
    const contact = kind === 'direct' && m.direction === 'inbound';
    await db.insert(subjects).values({
      id: target.subjectId,
      tenantId: scope.tenantId,
      kind: contact ? 'contact' : 'conversation',
      displayName: this.displayName(m),
    });
    if (contact) {
      await db.insert(contacts).values({
        id: target.subjectId,
        tenantId: scope.tenantId,
        phones: m.identity.phone ? [m.identity.phone] : [],
      });
    }
    await db.insert(conversations).values({
      id: target.conversationId,
      tenantId: scope.tenantId,
      subjectId: target.subjectId,
      accountId: target.accountId,
      externalId: target.externalConversationId,
      identity: m.identity,
      kind,
    });
  }
}
