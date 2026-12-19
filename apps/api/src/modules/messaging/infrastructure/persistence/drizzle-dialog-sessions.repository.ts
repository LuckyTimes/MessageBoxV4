import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { LockMode, TransactionScope } from '#platform/database/transaction-scope';
import { SessionResourceRegistration, type SessionResourceIssuer } from '#modules/access';
import { PendingSessionAttachment } from '../../application/pending-session-attachment.js';
import { DialogSessionRepository } from '../../application/dialog-session.repository.js';
import type {
  LoadedSessionResource,
  SessionPersistenceChange,
} from '../../application/dialog-session.repository.js';
import type { DialogCommandIdentity, DialogCommandOutcome } from '../../domain/dialog-command.js';
import { SessionConflictError } from '../../domain/dialog-sessions.js';
import type { ResponsibilitySnapshot } from '../../domain/dialog-sessions.js';
import { bindingTargetSnapshots } from './dialog-binding-target-snapshots.js';
import { subjects } from './subjects.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { conversations } from './conversations.table.js';
import { dialogCommands } from './dialog-commands.table.js';
import { messagingChangeIntents } from './change-intents.table.js';
import {
  restoreSessionSubject,
  restoreResponsibility,
  restoreDialogCommand,
} from './dialog-sessions.mapper.js';

@Injectable()
export class DrizzleDialogSessionsRepository extends DialogSessionRepository {
  private issuer: SessionResourceIssuer | null = null;
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    registration: SessionResourceRegistration,
    private readonly pending: PendingSessionAttachment,
  ) {
    super();
    registration.registerProducer(this);
  }
  bindIssuer(issuer: SessionResourceIssuer): void {
    if (this.issuer !== null) throw new DatabaseUnavailableError();
    this.issuer = issuer;
  }
  load(scope: TransactionScope, subjectId: string): Promise<LoadedSessionResource | null> {
    return this.loadResource(scope, subjectId);
  }
  loadTransferState(
    scope: TransactionScope,
    context: object,
    subjectId: string,
  ): Promise<LoadedSessionResource | null> {
    return this.loadResource(scope, subjectId, { context });
  }
  private async loadResource(
    scope: TransactionScope,
    subjectId: string,
    read?: Readonly<{ context: object }>,
  ): Promise<LoadedSessionResource | null> {
    const mode = read === undefined ? 'exclusive' : 'shared';
    const db = this.connection(scope, subjectId, mode);
    const [subject] = await db
      .select()
      .from(subjects)
      .where(and(eq(subjects.tenantId, scope.tenantId), eq(subjects.id, subjectId)))
      .limit(1);
    if (!subject) return null;
    const active = await this.activeResponsibility(db, scope, subjectId);
    const routes = await db
      .selectDistinct({ accountId: conversations.accountId })
      .from(conversations)
      .where(
        and(eq(conversations.tenantId, scope.tenantId), eq(conversations.subjectId, subjectId)),
      );
    this.connection(scope, subjectId, mode);
    return this.issueResource(
      scope,
      { subject, active, accounts: routes.map(({ accountId }) => accountId) },
      read,
    );
  }
  async loadBindingTargets(
    scope: TransactionScope,
    subjectIds: readonly string[],
  ): Promise<readonly LoadedSessionResource[]> {
    if (subjectIds.length === 0) return [];
    for (const id of subjectIds) this.connection(scope, id);
    const candidates = await bindingTargetSnapshots(
      this.authorityConnection(scope),
      scope.tenantId,
      subjectIds,
    );
    return Promise.all(candidates.map((candidate) => this.issueResource(scope, candidate)));
  }
  private async issueResource(
    scope: TransactionScope,
    input: Readonly<{
      subject: typeof subjects.$inferSelect;
      active: typeof responsibilities.$inferSelect | undefined;
      accounts: readonly string[];
    }>,
    read?: Readonly<{ context: object }>,
  ): Promise<LoadedSessionResource> {
    if (this.issuer === null) throw new DatabaseUnavailableError();
    const { subject, active, accounts } = input;
    const facts = {
      tenantId: scope.tenantId,
      subjectId: subject.id,
      kind: subject.kind,
      currentGroupId: subject.currentGroupId,
      subjectVersion: subject.version,
      assignmentVersion: subject.assignmentVersion,
      dialogGeneration: subject.dialogGeneration,
      isArchived: subject.archivedAt !== null,
      activeSession: active
        ? { id: active.id, ownerUserId: active.ownerUserId, groupId: active.groupId }
        : null,
      conversationAccountIds: accounts,
    };
    const proof =
      read === undefined
        ? this.issuer.issue(scope, facts)
        : await this.issuer.issueTransferStateRead(scope, read.context, facts);
    return Object.freeze({
      subject: restoreSessionSubject(subject),
      active: active ? restoreResponsibility(active) : null,
      proof,
    });
  }
  private async activeResponsibility(
    db: DatabaseConnection,
    scope: TransactionScope,
    subjectId: string,
  ): Promise<typeof responsibilities.$inferSelect | undefined> {
    const [active] = await db
      .select()
      .from(responsibilities)
      .where(
        and(
          eq(responsibilities.tenantId, scope.tenantId),
          eq(responsibilities.subjectId, subjectId),
          isNull(responsibilities.endedAt),
        ),
      )
      .limit(1);
    return active;
  }
  async find(
    scope: TransactionScope,
    identity: DialogCommandIdentity,
  ): Promise<DialogCommandOutcome | null> {
    this.assertCommand(scope, identity);
    const db = this.authorityConnection(scope);
    const [row] = await db
      .select()
      .from(dialogCommands)
      .where(
        and(
          eq(dialogCommands.tenantId, scope.tenantId),
          eq(dialogCommands.actorUserId, identity.actorUserId),
          eq(dialogCommands.clientKey, identity.clientKey),
        ),
      )
      .limit(1);
    this.assertCommand(scope, identity);
    return row ? restoreDialogCommand(row) : null;
  }
  async insert(scope: TransactionScope, outcome: DialogCommandOutcome): Promise<void> {
    this.assertCommand(scope, outcome);
    const db = this.connection(scope, outcome.subjectId);
    await db.insert(dialogCommands).values(outcome);
    this.connection(scope, outcome.subjectId);
  }
  async apply(scope: TransactionScope, change: SessionPersistenceChange): Promise<void> {
    const db = this.connection(scope, change.before.id);
    const next = change.transition;
    if (!next.changed) return;
    if (
      change.before.tenantId !== scope.tenantId ||
      next.subject.tenantId !== scope.tenantId ||
      next.subject.id !== change.before.id
    )
      throw new DatabaseUnavailableError();
    if (next.closed !== null) await this.close(db, scope, next.closed);
    if (next.opened !== null) await db.insert(responsibilities).values(next.opened);
    await this.updateSubject(db, scope, change);
    if (next.attachPendingToSessionId !== null) await this.pending.attach(scope, next);
    await db.insert(messagingChangeIntents).values({
      id: change.intentId,
      tenantId: scope.tenantId,
      subjectId: change.before.id,
      subjectVersion: next.subject.version,
      dialogGeneration: next.subject.dialogGeneration,
      reason: 'session:' + (next.subject.archivedAt === null ? change.reason : 'archive'),
    });
    this.connection(scope, change.before.id);
  }
  private async updateSubject(
    db: DatabaseConnection,
    scope: TransactionScope,
    change: SessionPersistenceChange,
  ): Promise<void> {
    const next = change.transition;
    const changed = await db
      .update(subjects)
      .set({
        version: next.subject.version,
        assignmentVersion: next.subject.assignmentVersion,
        currentGroupId: next.subject.currentGroupId,
        ...(next.subject.dialogGeneration !== change.before.dialogGeneration
          ? { dialogGeneration: next.subject.dialogGeneration }
          : {}),
        ...(next.subject.archivedAt !== change.before.archivedAt
          ? { archivedAt: next.subject.archivedAt }
          : {}),
        ...(change.reason === 'transfer' ? { requiresSendAcknowledgement: true } : {}),
      })
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, change.before.id),
          eq(subjects.version, change.before.version),
          eq(subjects.assignmentVersion, change.before.assignmentVersion),
          eq(subjects.dialogGeneration, change.before.dialogGeneration),
        ),
      )
      .returning({ id: subjects.id });
    if (changed.length !== 1) throw new SessionConflictError('VERSION_CONFLICT');
  }
  private async close(
    db: DatabaseConnection,
    scope: TransactionScope,
    closed: ResponsibilitySnapshot,
  ): Promise<void> {
    if (closed.tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
    const rows = await db
      .update(responsibilities)
      .set({
        endedAt: closed.endedAt,
        endedByUserId: closed.endedByUserId,
        closeReason: closed.closeReason,
        updatedAt: closed.endedAt ?? closed.startedAt,
      })
      .where(
        and(
          eq(responsibilities.tenantId, scope.tenantId),
          eq(responsibilities.id, closed.id),
          eq(responsibilities.subjectId, closed.subjectId),
          eq(responsibilities.ownerUserId, closed.ownerUserId),
          isNull(responsibilities.endedAt),
        ),
      )
      .returning({ id: responsibilities.id });
    if (rows.length !== 1) throw new SessionConflictError('OWNERSHIP_CHANGED');
  }
  private assertCommand(scope: TransactionScope, identity: DialogCommandIdentity): void {
    if (identity.tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
    this.transactions.assertActive(scope, {
      rank: 50,
      namespace: 'messaging-command',
      tenantId: scope.tenantId,
      resourceId: identity.actorUserId + ':' + identity.clientKey,
      mode: 'exclusive',
    });
  }
  private connection(
    scope: TransactionScope,
    subjectId: string,
    mode: LockMode = 'exclusive',
  ): DatabaseConnection {
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode,
    });
    return this.authorityConnection(scope);
  }
  private authorityConnection(scope: TransactionScope): DatabaseConnection {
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
