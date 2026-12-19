import { InboundEventEffects } from './inbound-event-effects.js';
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { InboundOrigin, NativeInboundEnvelope, InboxDisposition } from '#modules/connections';
import type { InboundWork } from '../application/inbound-ingest.repository.js';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { InboundStore } from './inbound-store.js';
import { InboundMessages } from './inbound-message-adapter.js';
import { InboundMedia } from './inbound-media-adapter.js';
import { envelopeHash, currentInboundTarget, ignored, sameInbound } from './inbound-identity.js';
import { inboundInbox } from './persistence/inbound-ingest.table.js';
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
  async plan(
    scope: TransactionScope,
    view: import('#modules/connections').InboundBatchView,
  ): Promise<Readonly<{ locks: InboundWork['locks']; storyAuthors: ReadonlyMap<string, string> }>> {
    return this.effects.plan(scope, view.origin, view.page.items);
  }
  async persist(
    scope: TransactionScope,
    work: InboundWork,
    e: NativeInboundEnvelope,
    check: () => Promise<void>,
  ): Promise<void> {
    const db = this.store.connection(scope, work.view.origin.accountId),
      origin = work.view.origin;
    await this.store.requirePurgeIngress(scope, work, e);
    const predicate = inboxPredicate(scope, origin, e.event_id);
    // The batch revalidates around each event. Keep additional checks at the Media boundary.
    const [prior] = await db.select().from(inboundInbox).where(predicate);
    if (prior) return this.verifyPrior(scope, work, { event: e, prior }, check);
    if (ignored(e, origin)) {
      await this.ignore(scope, work, e);
      return;
    }
    const id = randomUUID();
    const identity = { eventId: e.event_id, envelopeFingerprint: envelopeHash(e), inboxId: id };
    const adopted = await this.materialize(scope, work, e, check);
    if (e.kind === 'message')
      await this.media.recordFailures(
        scope,
        { event: e, bindings: adopted.media, targets: work.targets },
        check,
      );
    const callReceipt =
      e.kind === 'call'
        ? await this.effects.calls.prepare(scope, { origin, event: e, inboxId: id })
        : null;
    const disposition: InboxDisposition = {
      ...identity,
      disposition: (e.kind === 'call' ? callReceipt !== null : adopted.inserted)
        ? 'persisted'
        : 'duplicate',
      media: await this.mediaDisposition(scope, work, e, adopted.media),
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
    if (callReceipt) await this.effects.calls.link(scope, origin.accountId, callReceipt);
  }
  private async mediaDisposition(
    scope: TransactionScope,
    work: InboundWork,
    event: NativeInboundEnvelope,
    media: InboxDisposition['media'],
  ): Promise<InboxDisposition['media']> {
    if (event.kind === 'contact_story')
      return this.effects.stories.record(scope, work, event, { mode: 'persist' });
    return media.map(({ mediaId, durableJobId }) => ({ mediaId, durableJobId }));
  }
  private async verifyPrior(
    scope: TransactionScope,
    work: InboundWork,
    input: Readonly<{ event: NativeInboundEnvelope; prior: typeof inboundInbox.$inferSelect }>,
    check: () => Promise<void>,
  ): Promise<void> {
    const { event, prior } = input;
    if (prior.envelopeFingerprint !== envelopeHash(event)) throw new InboundIdentityConflictError();
    if (event.kind === 'call') {
      await this.verifyPriorCall(scope, work, event, prior);
      return;
    }
    if (event.kind === 'contact_story' && !ignored(event, work.view.origin)) {
      const receipt = await this.effects.stories.record(scope, work, event, {
        mode: 'persist',
        stored: prior.disposition.media,
      });
      if (!sameInbound(receipt, prior.disposition.media)) throw new InboundIdentityConflictError();
    }
    if (prior.target)
      await this.messages.validate(scope, currentInboundTarget(work.targets, prior.target));
    if (prior.media.length > 0) {
      await check();
      await this.media.verify(scope, prior.media, check, work.targets);
      if (event.kind === 'message')
        await this.media.recordFailures(
          scope,
          { event, bindings: prior.media, targets: work.targets },
          check,
        );
    }
  }
  private async verifyPriorCall(
    scope: TransactionScope,
    work: InboundWork,
    event: Extract<NativeInboundEnvelope, { kind: 'call' }>,
    prior: typeof inboundInbox.$inferSelect,
  ): Promise<void> {
    if (
      !sameInbound(prior.envelope, event) ||
      prior.target !== null ||
      prior.media.length > 0 ||
      prior.disposition.disposition === 'quarantined' ||
      prior.disposition.disposition === 'ignored_before_cutoff'
    )
      throw new InboundIdentityConflictError();
    if (prior.disposition.disposition === 'persisted')
      await this.effects.calls.resume(scope, {
        origin: work.view.origin,
        event,
        inboxId: prior.id,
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
    const input = acceptedMessage(work, message, target);
    const inserted = await this.messages.adopt(scope, input);
    if (inserted || !input.creation) await this.messages.recordChange(scope, target);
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
    const known = state.prior.find(
      ({ media }) =>
        media.length === documents.length &&
        media.every(
          (binding, index) =>
            binding.mediaId === documents[index]?.media_id &&
            binding.kind === (documents[index].kind ?? 'document'),
        ),
    );
    return known ? known.media : this.media.adopt(scope, input, check);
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

function acceptedMessage(
  work: InboundWork,
  message: Extract<NativeInboundEnvelope, { kind: 'message' }>,
  target: InboundWork['targets'][number],
) {
  const creation = work.creations?.get(message.event_id);
  return { envelope: message, origin: work.view.origin, target, ...(creation && { creation }) };
}
