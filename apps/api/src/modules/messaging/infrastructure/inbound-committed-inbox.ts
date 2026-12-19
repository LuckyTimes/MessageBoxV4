import { InboundEventEffects } from './inbound-event-effects.js';
import { Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type {
  InboxDisposition,
  NativeInboundEnvelope,
  InboundBatchView,
} from '#modules/connections';
import type {
  InboundWork,
  InboundClaim,
  RecoverySource,
  CommittedPageRecovery,
} from '../application/inbound-ingest.repository.js';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { InboundStore } from './inbound-store.js';
import { InboundTargets } from './inbound-target-adapter.js';
import { InboundMedia } from './inbound-media-adapter.js';
import {
  currentInboundTarget,
  envelopeHash,
  ignored,
  sameInbound,
  sameInboundSource,
} from './inbound-identity.js';
import { inboundInbox } from './persistence/inbound-ingest.table.js';
@Injectable()
export class InboundCommittedInbox {
  constructor(
    private readonly store: InboundStore,
    private readonly targets: InboundTargets,
    private readonly media: InboundMedia,
    private readonly effects: InboundEventEffects,
  ) {}
  private stored(scope: TransactionScope, view: InboundBatchView, ids: readonly string[]) {
    return this.store
      .connection(scope, view.origin.accountId)
      .select()
      .from(inboundInbox)
      .where(
        and(
          eq(inboundInbox.tenantId, scope.tenantId),
          eq(inboundInbox.accountId, view.origin.accountId),
          eq(inboundInbox.connectorId, view.origin.connectorId),
          inArray(inboundInbox.eventId, ids),
        ),
      );
  }
  async recovery(
    scope: TransactionScope,
    view: InboundBatchView,
    claim: InboundClaim,
    source: RecoverySource,
  ): Promise<CommittedPageRecovery | undefined> {
    const ids = claim.replay;
    if (!ids || ids.every((id, index) => view.page.items[index]?.event_id === id)) return;
    // A null Telegram cursor follows the native ACK position. Its reply can be lost after the peer advanced.
    if (claim.cursor !== null || view.page.items.some((event) => ids.includes(event.event_id)))
      throw new InboundIdentityConflictError();
    const rows = await this.stored(scope, view, ids);
    if (rows.length !== ids.length) throw new InboundIdentityConflictError();
    return {
      eventIds: ids,
      source: { runtimeEpoch: source.runtimeEpoch, workspaceRevision: source.workspaceRevision },
      targets: rows.flatMap((row) => (row.target ? [row.target] : [])),
    };
  }

  async verifyRecovery(
    scope: TransactionScope,
    work: InboundWork,
    check: () => Promise<void>,
  ): Promise<void> {
    const saved = work.recovery;
    if (!saved) return;
    const rows = await this.stored(scope, work.view, saved.eventIds);
    if (rows.length !== saved.eventIds.length) throw new InboundIdentityConflictError();
    for (const row of rows) {
      requireCommittedRow(row);
      if (row.target) {
        const planned = currentInboundTarget(saved.targets, row.target);
        if (!sameInbound(planned, row.target)) throw new InboundIdentityConflictError();
        const message = await this.targets.current(scope, planned);
        if (message.creationEvidence) requireRecoverySource(message.creationEvidence, work, saved);
        await this.media.verify(scope, row.media, check, saved.targets);
      }
    }
    await check();
  }
  async rows(
    scope: TransactionScope,
    work: InboundWork,
    check: () => Promise<void>,
  ): Promise<readonly InboxDisposition[]> {
    const events = work.view.page.items;
    await this.verifyRecovery(scope, work, check);
    const stored = await this.stored(
      scope,
      work.view,
      events.map((event) => event.event_id),
    );
    await check();
    const byEventId = new Map(stored.map((row) => [row.eventId, row]));
    const rows: InboxDisposition[] = [];
    for (const event of events) {
      const row = byEventId.get(event.event_id);
      if (!row) throw new InboundIdentityConflictError();
      rows.push(await this.row(scope, { row, work, event }, check));
    }
    return Object.freeze(rows);
  }
  private async row(
    scope: TransactionScope,
    input: Readonly<{
      row: typeof inboundInbox.$inferSelect;
      work: InboundWork;
      event: NativeInboundEnvelope;
    }>,
    check: () => Promise<void>,
  ): Promise<InboxDisposition> {
    const { row, work, event } = input;
    await this.store.requirePurgeIngress(scope, work, event);
    let expectedMedia: InboxDisposition['media'] = row.media.map(({ mediaId, durableJobId }) => ({
      mediaId,
      durableJobId,
    }));
    if (event.kind === 'contact_story' && !ignored(event, work.view.origin)) {
      if (row.target !== null || row.media.length > 0) throw new InboundIdentityConflictError();
      expectedMedia = await this.effects.stories.record(scope, work, event, {
        mode: 'readback',
        stored: row.disposition.media,
      });
    }
    this.requireStored(row, event, work, expectedMedia);
    if (event.kind === 'call' && row.disposition.disposition === 'persisted')
      await this.effects.calls.requireReceipt(scope, {
        origin: work.view.origin,
        event,
        inboxId: row.id,
      });
    if (row.target) {
      await this.targets.current(scope, currentInboundTarget(work.targets, row.target));
      await check();
    }
    await this.media.verify(scope, row.media, check, work.targets);
    return this.disposition(row.disposition, event, work);
  }
  private requireStored(
    row: typeof inboundInbox.$inferSelect,
    event: NativeInboundEnvelope,
    work: InboundWork,
    expectedMedia: InboxDisposition['media'],
  ): void {
    if (
      row.envelopeFingerprint !== envelopeHash(event) ||
      row.disposition.envelopeFingerprint !== row.envelopeFingerprint ||
      row.disposition.inboxId !== row.id
    )
      throw new InboundIdentityConflictError();
    if (
      row.disposition.disposition === 'ignored_before_cutoff' &&
      (row.target !== null || row.media.length !== 0)
    )
      throw new InboundIdentityConflictError();
    const envelope = ignored(event, work.view.origin)
      ? { kind: 'ignored_before_cutoff', eventId: event.event_id }
      : event;
    if (!sameInbound(row.envelope, envelope) || !sameInbound(row.disposition.media, expectedMedia))
      throw new InboundIdentityConflictError();
  }
  private disposition(
    value: InboxDisposition,
    event: NativeInboundEnvelope,
    work: InboundWork,
  ): InboxDisposition {
    if (ignored(event, work.view.origin) !== (value.disposition === 'ignored_before_cutoff'))
      throw new InboundIdentityConflictError();
    if (value.disposition === 'ignored_before_cutoff') {
      if (!sameInboundSource(value.origin, work.view.origin) || !ignored(event, work.view.origin))
        throw new InboundIdentityConflictError();
      return { ...value, origin: work.view.origin };
    }
    return value;
  }
}

function requireRecoverySource(
  evidence: import('../application/inbound-creation.repository.js').CreationEvidence,
  work: InboundWork,
  saved: CommittedPageRecovery,
): void {
  const { binding } = evidence;
  if (
    binding.sourceId !== work.claim.sourceId ||
    binding.runtimeEpoch !== saved.source.runtimeEpoch ||
    binding.workspaceRevision !== saved.source.workspaceRevision ||
    !sameInbound(binding.origin, work.view.origin)
  )
    throw new InboundIdentityConflictError();
}

function requireCommittedRow(row: typeof inboundInbox.$inferSelect): void {
  if (
    row.disposition.disposition === 'quarantined' ||
    row.disposition.inboxId !== row.id ||
    row.disposition.eventId !== row.eventId ||
    row.disposition.envelopeFingerprint !== row.envelopeFingerprint
  )
    throw new InboundIdentityConflictError();
}
