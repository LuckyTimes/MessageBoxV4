import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import type { TransactionScope, LockKey } from '#platform/database/transaction-scope';
import type { InboundBatchView, InboundOrigin } from '#modules/connections';
import {
  InboundIngestRepository,
  type InboundClaim,
  type RecoverySource,
  type InboundWork,
  type InboundTarget,
} from '../application/inbound-ingest.repository.js';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import { InboundStore } from './inbound-store.js';
import { InboundEvents } from './inbound-event-adapter.js';
import { InboundTargets } from './inbound-target-adapter.js';
import { sameInbound, sameInboundSource, ignored } from './inbound-identity.js';
import { InboundCommittedInbox } from './inbound-committed-inbox.js';
import { inboundStreams } from './persistence/inbound-ingest.table.js';
function streamPredicate(scope: TransactionScope, accountId: string) {
  return and(eq(inboundStreams.tenantId, scope.tenantId), eq(inboundStreams.accountId, accountId));
}
@Injectable()
export class PostgresInboundIngest extends InboundIngestRepository {
  constructor(
    private readonly store: InboundStore,
    private readonly events: InboundEvents,
    private readonly committed: InboundCommittedInbox,
    private readonly targets: InboundTargets,
  ) {
    super();
  }
  async claim(
    scope: TransactionScope,
    sourceId: string,
    origin: InboundOrigin,
  ): Promise<InboundClaim> {
    const db = this.store.connection(scope, origin.accountId);
    const [old] = await db
      .select()
      .from(inboundStreams)
      .where(streamPredicate(scope, origin.accountId));
    if (
      old &&
      (old.sourceId !== sourceId ||
        !sameInboundSource(old.origin, origin) ||
        Date.parse(old.leaseExpiresAt) > Date.now())
    )
      throw new InboundIdentityConflictError();
    return this.writeClaim(scope, { sourceId, origin, old });
  }
  private async writeClaim(
    scope: TransactionScope,
    input: Readonly<{
      sourceId: string;
      origin: InboundOrigin;
      old: typeof inboundStreams.$inferSelect | undefined;
    }>,
  ): Promise<InboundClaim> {
    const { sourceId, origin, old } = input;
    const db = this.store.connection(scope, origin.accountId);
    const claimId = randomUUID(),
      leaseExpiresAt = new Date(Date.now() + 60_000).toISOString(),
      revision = (old?.revision ?? 0) + 1;
    const facts = { origin, claimId, leaseExpiresAt, revision };
    const rows = old
      ? await db
          .update(inboundStreams)
          .set(facts)
          .where(
            and(
              streamPredicate(scope, origin.accountId),
              eq(inboundStreams.revision, old.revision),
              sql`${inboundStreams.leaseExpiresAt} <= statement_timestamp()`,
            ),
          )
          .returning()
      : await db
          .insert(inboundStreams)
          .values({
            id: randomUUID(),
            tenantId: scope.tenantId,
            accountId: origin.accountId,
            sourceId,
            ...facts,
          })
          .onConflictDoNothing()
          .returning();
    const row = rows[0];
    if (!row) throw new InboundIdentityConflictError();
    return {
      id: row.id,
      sourceId,
      claimId,
      revision,
      leaseExpiresAt,
      cursor: row.creationReplay ? row.creationReplay.cursor : row.checkpointCursor,
      checkpoint: row.checkpointCursor,
      replay: row.creationReplay?.eventIds ?? null,
    };
  }
  private async current(
    scope: TransactionScope,
    view: InboundBatchView,
    claim: InboundClaim,
    committed: boolean,
  ) {
    const [row] = await this.store
      .connection(scope, view.origin.accountId)
      .select()
      .from(inboundStreams)
      .where(streamPredicate(scope, view.origin.accountId));
    if (!row) throw new InboundIdentityConflictError();
    const actual = {
      id: row.id,
      sourceId: row.sourceId,
      claimId: row.claimId,
      revision: row.revision,
      lease: Date.parse(row.leaseExpiresAt),
      origin: row.origin,
      cursor: row.checkpointCursor,
    };
    const expected = {
      id: claim.id,
      sourceId: claim.sourceId,
      claimId: claim.claimId,
      revision: claim.revision,
      lease: Date.parse(claim.leaseExpiresAt),
      origin: view.origin,
      cursor: committed ? view.page.next_cursor : claim.checkpoint,
    };
    if (!sameInbound(actual, expected) || Date.parse(row.leaseExpiresAt) <= Date.now())
      throw new InboundIdentityConflictError();
    if (
      view.claimId !== claim.claimId ||
      view.claimRevision !== claim.revision ||
      view.requestedCursor !== claim.cursor
    )
      throw new InboundIdentityConflictError();
    if (committed && row.batchFingerprint !== view.fingerprint)
      throw new InboundIdentityConflictError();
    return row;
  }
  async plan(
    scope: TransactionScope,
    view: InboundBatchView,
    claim: InboundClaim,
    source: RecoverySource,
  ): Promise<InboundWork> {
    await this.current(scope, view, claim, false);
    const recovery = await this.committed.recovery(scope, view, claim, source);
    const targets: InboundTarget[] = [];
    for (const e of view.page.items) {
      const message = e.kind === 'message' ? e : null;
      if (message && !ignored(e, view.origin))
        targets.push(await this.targets.plan(scope, view.origin, message.payload));
    }
    const locks: LockKey[] = [...targets, ...(recovery?.targets ?? [])].flatMap((t) => [
      {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: scope.tenantId,
        resourceId: t.subjectId,
        mode: 'exclusive',
      },
      {
        rank: 40,
        namespace: 'messaging-message',
        tenantId: scope.tenantId,
        resourceId: t.messageId,
        mode: 'exclusive',
      },
    ]);
    const events = await this.events.plan(scope, view);
    return Object.freeze({
      view,
      storyAuthors: events.storyAuthors,
      claim,
      targets: Object.freeze(targets),
      ...(recovery && { recovery }),
      locks: Object.freeze([...locks, ...events.locks]),
    });
  }
  async persist(
    scope: TransactionScope,
    work: InboundWork,
    check: () => Promise<void>,
  ): Promise<void> {
    await this.current(scope, work.view, work.claim, false);
    await this.committed.verifyRecovery(scope, work, check);
    await check();
    for (const e of work.view.page.items) {
      await this.events.persist(scope, work, e, check);
      await check();
    }
    const changed = await this.store
      .connection(scope, work.view.origin.accountId)
      .update(inboundStreams)
      .set({
        creationReplay: replayAfterCommit(work),
        checkpointCursor: work.view.page.next_cursor,
        batchFingerprint: work.view.fingerprint,
      })
      .where(
        and(
          streamPredicate(scope, work.view.origin.accountId),
          eq(inboundStreams.claimId, work.claim.claimId),
          eq(inboundStreams.revision, work.claim.revision),
          sql`${inboundStreams.leaseExpiresAt} > statement_timestamp()`,
        ),
      )
      .returning({ id: inboundStreams.id });
    if (changed.length !== 1) throw new InboundIdentityConflictError();
    await check();
  }
  async release(scope: TransactionScope, work: InboundWork, acknowledged: boolean): Promise<void> {
    await this.current(scope, work.view, work.claim, true);
    await this.store
      .connection(scope, work.view.origin.accountId)
      .update(inboundStreams)
      .set({
        leaseExpiresAt: new Date(0).toISOString(),
        ...(acknowledged && { creationReplay: null }),
      })
      .where(
        and(
          streamPredicate(scope, work.view.origin.accountId),
          eq(inboundStreams.claimId, work.claim.claimId),
          eq(inboundStreams.revision, work.claim.revision),
        ),
      );
  }
  async readback(
    scope: TransactionScope,
    work: InboundWork,
    check: () => Promise<void>,
  ): Promise<import('#modules/connections').InboxCommittedReadback> {
    const stream = await this.current(scope, work.view, work.claim, true);
    await check();
    const rows = await this.committed.rows(scope, work, check);
    await check();
    return {
      batchFingerprint: work.view.fingerprint,
      checkpointId: stream.id,
      checkpointCursor: work.view.page.next_cursor,
      claimId: stream.claimId,
      claimRevision: stream.revision,
      leaseExpiresAt: work.claim.leaseExpiresAt,
      rows,
    };
  }
}

function replayAfterCommit(work: InboundWork) {
  if (work.creations?.size)
    return {
      cursor: work.claim.cursor,
      eventIds: work.view.page.items.map((event) => event.event_id),
    };
  if (work.recovery && work.view.page.items.length === 0)
    return { cursor: null, eventIds: work.recovery.eventIds };
  return null;
}
