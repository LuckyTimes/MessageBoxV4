import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import {
  DialogTransferRepository,
  type DirectCallPeer,
  type LoadedTransferData,
} from '../application/dialog-transfer.js';
import type { ChannelConsent, ChannelSelection } from '../domain/dialog-transfer.js';
import type { SessionTransition } from '../domain/dialog-sessions.js';
import { subjects } from './persistence/subjects.table.js';
import { conversations } from './persistence/conversations.table.js';
import { channelConsents, transferReplyAccounts } from './persistence/dialog-transfer.table.js';
import { preserveTransferHistory } from './persistence/dialog-transfer-history.js';

@Injectable()
export class PostgresDialogTransferRepository extends DialogTransferRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async load(
    scope: TransactionScope,
    subjectId: string,
    assignmentVersion: number,
  ): Promise<LoadedTransferData> {
    const db = this.connection(scope, subjectId, 'shared');
    const [subject] = await db
      .select({ requiresAck: subjects.requiresSendAcknowledgement, kind: subjects.kind })
      .from(subjects)
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, subjectId),
          eq(subjects.assignmentVersion, assignmentVersion),
        ),
      )
      .limit(1);
    if (!subject) throw new DatabaseUnavailableError();
    const routes = await db
      .select({
        conversationId: conversations.id,
        accountId: conversations.accountId,
        isOriginal: sql<boolean>`EXISTS(SELECT 1 FROM ${transferReplyAccounts}
        WHERE ${transferReplyAccounts.tenantId}=${scope.tenantId}::uuid
          AND ${transferReplyAccounts.subjectId}=${subjectId}::uuid
          AND ${transferReplyAccounts.assignmentVersion}=${assignmentVersion}
          AND ${transferReplyAccounts.conversationId}=${conversations.id}
          AND ${transferReplyAccounts.accountId}=${conversations.accountId})`,
      })
      .from(conversations)
      .where(
        and(eq(conversations.tenantId, scope.tenantId), eq(conversations.subjectId, subjectId)),
      );
    this.connection(scope, subjectId, 'shared');
    return Object.freeze({
      ...subject,
      routes: Object.freeze(routes.map((route) => Object.freeze(route))),
    });
  }
  async findDirectCallPeer(
    scope: TransactionScope,
    selection: ChannelSelection,
  ): Promise<DirectCallPeer | null> {
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: selection.accountId,
      mode: 'shared',
    });
    const db = this.connection(scope, selection.subjectId);
    const [row] = await db
      .select({ externalId: conversations.externalId })
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.subjectId, selection.subjectId),
          eq(conversations.accountId, selection.accountId),
          eq(conversations.id, selection.conversationId),
          eq(conversations.kind, 'direct'),
        ),
      )
      .limit(1);
    this.connection(scope, selection.subjectId);
    return row?.externalId.trim()
      ? Object.freeze({ kind: 'direct', externalId: row.externalId })
      : null;
  }
  async stage(scope: TransactionScope, transition: SessionTransition): Promise<void> {
    if (transition.subject.tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
    const db = this.connection(scope, transition.subject.id);
    await preserveTransferHistory(db, transition);
    await db.insert(transferReplyAccounts).select(
      db
        .select({
          tenantId: conversations.tenantId,
          subjectId: conversations.subjectId,
          assignmentVersion: sql<number>`${transition.subject.assignmentVersion}`.as(
            'assignment_version',
          ),
          conversationId: conversations.id,
          accountId: conversations.accountId,
        })
        .from(conversations)
        .where(
          and(
            eq(conversations.tenantId, scope.tenantId),
            eq(conversations.subjectId, transition.subject.id),
          ),
        ),
    );
    this.connection(scope, transition.subject.id);
  }
  async consent(
    scope: TransactionScope,
    subjectId: string,
    actorId: string,
  ): Promise<ChannelConsent | null> {
    const db = this.connection(scope, subjectId);
    const [row] = await db
      .select()
      .from(channelConsents)
      .where(
        and(
          eq(channelConsents.tenantId, scope.tenantId),
          eq(channelConsents.subjectId, subjectId),
          eq(channelConsents.actorUserId, actorId),
        ),
      )
      .limit(1);
    this.connection(scope, subjectId);
    return row ? Object.freeze({ ...row }) : null;
  }
  async saveConsent(scope: TransactionScope, consent: ChannelConsent): Promise<void> {
    if (consent.tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
    const db = this.connection(scope, consent.subjectId);
    const { tenantId, subjectId, actorUserId, ...mutable } = consent;
    await db
      .insert(channelConsents)
      .values(consent)
      .onConflictDoUpdate({
        target: [channelConsents.tenantId, channelConsents.subjectId, channelConsents.actorUserId],
        set: mutable,
        setWhere: and(
          eq(channelConsents.tenantId, tenantId),
          eq(channelConsents.subjectId, subjectId),
          eq(channelConsents.actorUserId, actorUserId),
          eq(channelConsents.consentVersion, consent.consentVersion - 1),
        ),
      })
      .returning({ id: channelConsents.consentId })
      .then((rows) => {
        if (rows.length !== 1) throw new DatabaseUnavailableError();
      });
    this.connection(scope, consent.subjectId);
  }
  private connection(scope: TransactionScope, subjectId: string, mode: LockMode = 'exclusive') {
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode,
    });
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}
