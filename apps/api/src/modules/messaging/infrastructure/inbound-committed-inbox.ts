import { Injectable } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { InboxDisposition, NativeInboundEnvelope } from '#modules/connections';
import type { InboundWork } from '../application/inbound-ingest.repository.js';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { InboundStore } from './inbound-store.js';
import { InboundTargets } from './inbound-target-adapter.js';
import { InboundMedia } from './inbound-media-adapter.js';
import {
  currentInboundTarget,
  envelopeHash,
  sameInbound,
  sameInboundSource,
} from './inbound-identity.js';
import { ignored } from './inbound-event-adapter.js';
import { inboundInbox } from './persistence/inbound-ingest.table.js';
@Injectable()
export class InboundCommittedInbox {
  constructor(
    private readonly store: InboundStore,
    private readonly targets: InboundTargets,
    private readonly media: InboundMedia,
  ) {}
  async rows(
    scope: TransactionScope,
    work: InboundWork,
    check: () => Promise<void>,
  ): Promise<readonly InboxDisposition[]> {
    const events = work.view.page.items;
    const stored = await this.store
      .connection(scope, work.view.origin.accountId)
      .select()
      .from(inboundInbox)
      .where(
        and(
          eq(inboundInbox.tenantId, scope.tenantId),
          eq(inboundInbox.accountId, work.view.origin.accountId),
          eq(inboundInbox.connectorId, work.view.origin.connectorId),
          inArray(
            inboundInbox.eventId,
            events.map((event) => event.event_id),
          ),
        ),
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
    if (!ignored(event, work.view.origin))
      await this.store.requirePurgeIngress(scope, work.view.origin.accountId, event);
    this.requireStored(row, event, work);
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
    if (
      !sameInbound(row.envelope, envelope) ||
      !sameInbound(
        row.disposition.media,
        row.media.map((m) => ({ mediaId: m.mediaId, durableJobId: m.durableJobId })),
      )
    )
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
