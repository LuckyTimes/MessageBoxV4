import { Injectable } from '@nestjs/common';
import { and, eq, inArray, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { InboundIdentityConflictError } from '../domain/inbound-ingest.js';
import {
  InboundCreationRepository,
  type CapturedCut,
  type CreationState,
  type MessageIdentity,
} from '../application/inbound-creation.repository.js';
import { InboundStore } from './inbound-store.js';
import { sameInbound } from './inbound-identity.js';
import { conversations as c } from './persistence/conversations.table.js';
import { subjects as s } from './persistence/subjects.table.js';
import { dialogCommands as command } from './persistence/dialog-commands.table.js';
import {
  dialogPurgeRoutes as r,
  dialogPurgeBoundaries as b,
  dialogPurgeTombstones as t,
} from './persistence/dialog-purge-state.js';
import {
  dialogCreationCuts as cuts,
  committedTelegramRoute,
} from './persistence/dialog-creation-cuts.table.js';
import { inboundInbox as inbox, inboundStreams } from './persistence/inbound-ingest.table.js';
import { messages } from './persistence/messages.table.js';

const captureColumns = {
  route: {
    tenantId: r.tenantId,
    accountId: r.accountId,
    conversationId: r.conversationId,
    subjectId: b.subjectId,
    peerId: c.externalId,
    dialogGeneration: b.dialogGeneration,
    boundaryId: b.id,
  },
  binding: cuts.binding,
  cut: cuts.cut,
  generation: s.dialogGeneration,
  archived: sql<boolean>`${s.archivedAt} is not null`,
};

@Injectable()
export class PostgresInboundCreation extends InboundCreationRepository {
  constructor(private readonly store: InboundStore) {
    super();
  }

  private routes(scope: TransactionScope, accountId: string, filter: SQL | undefined) {
    return this.store
      .connection(scope, accountId)
      .select(captureColumns)
      .from(r)
      .innerJoin(b, and(eq(b.tenantId, r.tenantId), eq(b.id, r.boundaryId)))
      .innerJoin(
        c,
        and(
          eq(c.tenantId, r.tenantId),
          eq(c.accountId, r.accountId),
          eq(c.id, r.conversationId),
          eq(c.subjectId, b.subjectId),
        ),
      )
      .innerJoin(s, and(eq(s.tenantId, b.tenantId), eq(s.id, b.subjectId)))
      .innerJoin(
        command,
        and(
          eq(command.tenantId, b.tenantId),
          eq(command.subjectId, b.subjectId),
          eq(command.resultId, b.id),
          eq(command.operation, 'purge'),
        ),
      )
      .leftJoin(
        cuts,
        and(
          eq(cuts.tenantId, r.tenantId),
          eq(cuts.accountId, r.accountId),
          eq(cuts.conversationId, r.conversationId),
          eq(cuts.boundaryId, r.boundaryId),
        ),
      )
      .where(
        and(
          eq(r.tenantId, scope.tenantId),
          eq(r.accountId, accountId),
          eq(c.kind, 'direct'),
          committedTelegramRoute,
          filter,
        ),
      );
  }

  private async streamMatches(
    scope: TransactionScope,
    source: Pick<CapturedCut['binding'], 'sourceId' | 'origin'>,
  ) {
    const { accountId } = source.origin;
    const [current] = await this.store
      .connection(scope, accountId)
      .select({ sourceId: inboundStreams.sourceId, origin: inboundStreams.origin })
      .from(inboundStreams)
      .where(
        and(eq(inboundStreams.tenantId, scope.tenantId), eq(inboundStreams.accountId, accountId)),
      );
    return (
      !current ||
      (current.sourceId === source.sourceId && sameInbound(current.origin, source.origin))
    );
  }
  async pending(
    scope: TransactionScope,
    source: Pick<CapturedCut['binding'], 'sourceId' | 'origin'>,
    boundaryId?: string,
  ): ReturnType<InboundCreationRepository['pending']> {
    if (!(await this.streamMatches(scope, source))) return [];
    const rows = await this.routes(
      scope,
      source.origin.accountId,
      and(
        isNull(cuts.boundaryId),
        or(
          and(isNotNull(s.archivedAt), eq(s.dialogGeneration, b.dialogGeneration)),
          and(isNull(s.archivedAt), sql`${s.dialogGeneration}=${b.dialogGeneration}+1`),
        ),
        boundaryId === undefined ? undefined : eq(b.id, boundaryId),
      ),
    );
    return rows.map(({ route }) => route);
  }

  async captured(
    scope: TransactionScope,
    accountId: string,
    conversationIds: readonly string[],
  ): Promise<readonly CreationState[]> {
    return this.routes(
      scope,
      accountId,
      and(isNotNull(cuts.boundaryId), inArray(r.conversationId, conversationIds)),
    );
  }

  async current(
    scope: TransactionScope,
    accountId: string,
    conversationId: string,
  ): ReturnType<InboundCreationRepository['current']> {
    const [row] = await this.routes(scope, accountId, eq(r.conversationId, conversationId)).limit(
      1,
    );
    return row;
  }

  async save(
    scope: TransactionScope,
    captured: CapturedCut,
  ): ReturnType<InboundCreationRepository['save']> {
    const { route } = captured.binding;
    this.store.subject(scope, route.subjectId);
    if (!(await this.streamMatches(scope, captured.binding))) return;
    const latest = await this.current(scope, route.accountId, route.conversationId);
    if (
      !latest ||
      !sameInbound(latest.route, route) ||
      latest.cut ||
      latest.generation !== route.dialogGeneration + (latest.archived ? 0 : 1)
    )
      return;
    await this.store
      .connection(scope, route.accountId)
      .insert(cuts)
      .values({
        tenantId: scope.tenantId,
        boundaryId: route.boundaryId,
        accountId: route.accountId,
        conversationId: route.conversationId,
        binding: captured.binding,
        cut: captured.cut,
      })
      .onConflictDoNothing();
  }

  private async tombstoned(scope: TransactionScope, target: MessageIdentity['target']) {
    const db = this.store.target(scope, target);
    const [tomb] = await db
      .select({ id: t.id })
      .from(t)
      .where(
        and(
          eq(t.tenantId, scope.tenantId),
          eq(t.kind, 'message'),
          eq(t.accountId, target.accountId),
          eq(t.conversationId, target.conversationId),
          or(eq(t.identityId, target.messageId), eq(t.externalId, target.externalMessageId)),
        ),
      )
      .limit(1);
    return Boolean(tomb);
  }
  async identity(
    scope: TransactionScope,
    { eventId, connectorId, target }: MessageIdentity,
  ): ReturnType<InboundCreationRepository['identity']> {
    const db = this.store.target(scope, target);
    const tombstoned = await this.tombstoned(scope, target);
    const [prior] = await db
      .select({ fingerprint: inbox.envelopeFingerprint, target: inbox.target })
      .from(inbox)
      .where(
        and(
          eq(inbox.tenantId, scope.tenantId),
          eq(inbox.accountId, target.accountId),
          eq(inbox.connectorId, connectorId),
          eq(inbox.eventId, eventId),
        ),
      );
    const [message] = await db
      .select({
        id: messages.id,
        subjectId: messages.subjectId,
        evidence: messages.creationEvidence,
      })
      .from(messages)
      .where(
        and(
          eq(messages.tenantId, scope.tenantId),
          eq(messages.accountId, target.accountId),
          eq(messages.conversationId, target.conversationId),
          eq(messages.externalId, target.externalMessageId),
        ),
      );
    if (message && (message.subjectId !== target.subjectId || message.id !== target.messageId))
      throw new InboundIdentityConflictError();
    return {
      tombstoned,
      inbox: Boolean(prior),
      fingerprint: prior?.target && sameInbound(prior.target, target) ? prior.fingerprint : null,
      canonical: Boolean(message),
      evidence: message?.evidence ?? null,
    };
  }

  async reopen(
    scope: TransactionScope,
    state: CreationState,
  ): ReturnType<InboundCreationRepository['reopen']> {
    const { route } = state;
    this.store.subject(scope, route.subjectId);
    const rows = await this.store
      .connection(scope, route.accountId)
      .update(s)
      .set({ archivedAt: null, dialogGeneration: sql`${s.dialogGeneration}+1` })
      .where(
        and(
          eq(s.tenantId, scope.tenantId),
          eq(s.id, route.subjectId),
          isNotNull(s.archivedAt),
          eq(s.dialogGeneration, route.dialogGeneration),
        ),
      )
      .returning({ id: s.id });
    if (rows.length !== 1) throw new InboundIdentityConflictError();
    // InboundMessages records the subject version and change intent with the canonical insert.
  }
}
