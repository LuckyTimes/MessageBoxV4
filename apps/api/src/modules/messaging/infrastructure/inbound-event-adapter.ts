import { InboundEventEffects } from './inbound-event-effects.js';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { InboundOrigin, NativeInboundEnvelope, InboxDisposition } from '#modules/connections';
import type { InboundWork } from '../application/inbound-ingest.repository.js';
import {
  InboundIdentityConflictError,
  InboundStoryMediaUnavailableError,
  compareInboundTime,
} from '../domain/inbound-ingest.js';
import { InboundStore } from './inbound-store.js';
import { InboundMessages } from './inbound-message-adapter.js';
import { InboundMedia } from './inbound-media-adapter.js';
import { envelopeHash, currentInboundTarget } from './inbound-identity.js';
import { inboundInbox } from './persistence/inbound-ingest.table.js';
export function ignored(e: NativeInboundEnvelope, o: InboundOrigin): boolean {
  return (
    (e.kind === 'message' || e.kind === 'contact_story') &&
    compareInboundTime(e.payload.occurred_at, o.effectiveCutoff) < 0
  );
}
function inboxPredicate(scope: TransactionScope, origin: InboundOrigin, eventId: string) {
  return and(
    eq(inboundInbox.tenantId, scope.tenantId),
    eq(inboundInbox.accountId, origin.accountId),
    eq(inboundInbox.connectorId, origin.connectorId),
    eq(inboundInbox.eventId, eventId),
  );
}
@Injectable()
export class InboundEvents {
  constructor(
    private readonly store: InboundStore,
    private readonly messages: InboundMessages,
    private readonly media: InboundMedia,
    private readonly effects: InboundEventEffects,
  ) {}
  async locks(
    scope: TransactionScope,
    view: import('#modules/connections').InboundBatchView,
  ): Promise<import('#platform/database/transaction-scope').LockPlan> {
    return this.effects.locks(scope, view.origin, view.page.items);
  }
  async persist(
    scope: TransactionScope,
    work: InboundWork,
    e: NativeInboundEnvelope,
    check: () => Promise<void>,
  ): Promise<void> {
    const db = this.store.connection(scope, work.view.origin.accountId),
      origin = work.view.origin;
    if (!ignored(e, origin)) await this.store.requirePurgeIngress(scope, origin.accountId, e);
    const predicate = inboxPredicate(scope, origin, e.event_id);
    // The batch revalidates around each event. Keep additional checks at the Media boundary.
    const [prior] = await db.select().from(inboundInbox).where(predicate);
    if (prior) {
      if (prior.envelopeFingerprint !== envelopeHash(e)) throw new InboundIdentityConflictError();
      if (prior.target)
        await this.messages.validate(scope, currentInboundTarget(work.targets, prior.target));
      if (prior.media.length > 0) {
        await check();
        await this.media.verify(scope, prior.media, check, work.targets);
      }
      return;
    }
    if (ignored(e, origin)) {
      await this.ignore(scope, work, e);
      return;
    }
    const id = randomUUID();
    const identity = { eventId: e.event_id, envelopeFingerprint: envelopeHash(e), inboxId: id };
    const adopted = await this.materialize(scope, work, e, check);
    const disposition: InboxDisposition = {
      ...identity,
      disposition: adopted.inserted ? 'persisted' : 'duplicate',
      media: adopted.media.map((m) => ({ mediaId: m.mediaId, durableJobId: m.durableJobId })),
    };
    await db.insert(inboundInbox).values({
      id,
      tenantId: scope.tenantId,
      accountId: origin.accountId,
      connectorId: origin.connectorId,
      eventId: e.event_id,
      envelopeFingerprint: envelopeHash(e),
      envelope: e,
      disposition,
      target: adopted.target,
      media: adopted.media,
    });
  }
  private async ignore(
    scope: TransactionScope,
    work: InboundWork,
    e: NativeInboundEnvelope,
  ): Promise<void> {
    const id = randomUUID(),
      origin = work.view.origin;
    await this.store
      .connection(scope, origin.accountId)
      .insert(inboundInbox)
      .values({
        id,
        tenantId: scope.tenantId,
        accountId: origin.accountId,
        connectorId: origin.connectorId,
        eventId: e.event_id,
        envelopeFingerprint: envelopeHash(e),
        envelope: { kind: 'ignored_before_cutoff', eventId: e.event_id },
        disposition: {
          eventId: e.event_id,
          envelopeFingerprint: envelopeHash(e),
          inboxId: id,
          disposition: 'ignored_before_cutoff',
          reason: 'event_before_account_cutoff',
          origin,
          media: [],
        },
        media: [],
      });
  }
  private async materialize(
    scope: TransactionScope,
    work: InboundWork,
    e: NativeInboundEnvelope,
    check: () => Promise<void>,
  ) {
    const message = e.kind === 'message' ? e : null;
    if (!message) {
      this.requireParticipant(work.view.origin, e);
      await this.effects.apply(scope, work.view.origin, e, check);
      return { inserted: true, target: null, media: [] };
    }
    const target = work.targets.find(
      (t) =>
        t.externalConversationId === message.payload.external_conversation_id &&
        t.externalMessageId === message.payload.external_message_id,
    );
    if (!target) throw new InboundIdentityConflictError();
    const prior = await this.canonical(scope, target);
    if (prior.length > 0) await this.messages.validate(scope, target);
    const input = { envelope: message, origin: work.view.origin, target };
    const inserted = await this.messages.adopt(scope, input);
    await this.messages.recordChange(scope, target);
    await this.effects.reconcile(scope, work.view.origin, message, check);
    if (message.payload.documents.length === 0) return { inserted, target, media: [] };
    await check();
    if (inserted) return { inserted, target, media: await this.media.produce(scope, input, check) };
    const media = await this.existingMedia(scope, { input, prior }, check);
    await this.media.verify(scope, media, check, work.targets);
    return { inserted, target, media };
  }
  private async existingMedia(
    scope: TransactionScope,
    state: Readonly<{
      input: import('../application/inbound-ingest.repository.js').AcceptedInboundEvent;
      prior: readonly (typeof inboundInbox.$inferSelect)[];
    }>,
    check: () => Promise<void>,
  ) {
    const input = state.input;
    if (input.envelope.kind !== 'message') throw new InboundIdentityConflictError();
    const documents = input.envelope.payload.documents;
    const known = state.prior.flatMap((row) => row.media);
    const selected = documents.flatMap((doc) => {
      const binding = known.find((b) => b.mediaId === doc.media_id);
      return binding ? [binding] : [];
    });
    if (selected.length === documents.length) return selected;
    return this.media.adopt(scope, input, check);
  }
  private requireParticipant(origin: InboundOrigin, event: NativeInboundEnvelope): void {
    if (event.kind !== 'contact_story') return;
    if (origin.provider !== 'whatsapp' || event.payload.author.messenger !== origin.provider)
      throw new InboundIdentityConflictError();
    if (event.payload.action === 'create' && event.payload.content.kind !== 'text')
      throw new InboundStoryMediaUnavailableError();
  }
  private async canonical(
    scope: TransactionScope,
    target: import('../application/inbound-ingest.repository.js').InboundTarget,
  ) {
    const rows = await this.store
      .connection(scope, target.accountId)
      .select()
      .from(inboundInbox)
      .where(
        and(
          eq(inboundInbox.tenantId, scope.tenantId),
          eq(inboundInbox.accountId, target.accountId),
          sql`${inboundInbox.target}->>'externalConversationId' = ${target.externalConversationId} and ${inboundInbox.target}->>'externalMessageId' = ${target.externalMessageId}`,
        ),
      );
    for (const row of rows) {
      if (row.target) currentInboundTarget([target], row.target);
    }
    return rows;
  }
}
