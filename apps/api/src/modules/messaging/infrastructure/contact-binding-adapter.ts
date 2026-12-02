import { callHistoryStorage } from './persistence/call-history-storage.js';
import { randomUUID } from 'node:crypto';
import { AuditFacade } from '#modules/audit';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { AttachmentReferenceFacade } from '#modules/media';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ContactBindingRepository,
  type BindingExecution,
  type BindingPersistenceChange,
} from '../application/contact-binding.js';
import { ContactBindingConflictError } from '../domain/contact-binding.js';
import type { SessionSubjectSnapshot } from '../domain/dialog-sessions.js';
import { subjects } from './persistence/subjects.table.js';
import { conversations } from './persistence/conversations.table.js';
import { messagingChangeIntents } from './persistence/change-intents.table.js';
import {
  relocateBindingResponsibility,
  relocateBindingMessages,
  attachBindingPending,
} from './persistence/contact-binding-history.js';
import { snapshotBindingRoutes } from './persistence/contact-binding-snapshots.js';

@Injectable()
export class PostgresContactBinding extends ContactBindingRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly attachments: AttachmentReferenceFacade,
    private readonly audit: AuditFacade,
  ) {
    super();
  }
  async route(scope: TransactionScope, execution: BindingExecution): Promise<string | null> {
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: execution.command.accountId,
      mode: 'shared',
    });
    const ids = [execution.command.sourceSubjectId, execution.targetSubjectId];
    const rows = await this.connection(scope, ids)
      .select({ subjectId: conversations.subjectId })
      .from(conversations)
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.id, execution.command.conversationId),
          eq(conversations.accountId, execution.command.accountId),
        ),
      )
      .limit(1);
    this.connection(scope, ids);
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId: scope.tenantId,
      resourceId: execution.command.accountId,
      mode: 'shared',
    });
    return rows[0]?.subjectId ?? null;
  }
  async kind(
    scope: TransactionScope,
    subjectId: string,
  ): Promise<'contact' | 'conversation' | null> {
    const rows = await this.connection(scope, [subjectId])
      .select({ kind: subjects.kind })
      .from(subjects)
      .where(and(eq(subjects.tenantId, scope.tenantId), eq(subjects.id, subjectId)))
      .limit(1);
    this.connection(scope, [subjectId]);
    return rows[0]?.kind ?? null;
  }
  async apply(scope: TransactionScope, change: BindingPersistenceChange): Promise<void> {
    const { execution, transition } = change;
    const ids = [execution.command.sourceSubjectId, execution.targetSubjectId];
    if (
      transition.source.tenantId !== scope.tenantId ||
      transition.target.tenantId !== scope.tenantId ||
      transition.source.id !== ids[0] ||
      transition.target.id !== ids[1]
    )
      throw new DatabaseUnavailableError();
    const connection = () => this.connection(scope, ids);
    const hasCalls = await callHistoryStorage(connection());
    await this.advance(scope, transition.source);
    await this.advance(scope, transition.target);
    await relocateBindingResponsibility(connection, scope.tenantId, change);
    const moved = await connection()
      .update(conversations)
      .set({ subjectId: transition.target.id })
      .where(
        and(
          eq(conversations.tenantId, scope.tenantId),
          eq(conversations.id, execution.command.conversationId),
          eq(conversations.accountId, execution.command.accountId),
          eq(conversations.subjectId, transition.source.id),
        ),
      )
      .returning({ id: conversations.id });
    connection();
    if (moved.length !== 1) throw new ContactBindingConflictError('VERSION_CONFLICT');
    await relocateBindingMessages(connection, scope.tenantId, change, hasCalls);
    await attachBindingPending(connection, scope.tenantId, change, hasCalls);
    await snapshotBindingRoutes(connection, scope.tenantId, transition);
    await this.attachments.relocateBinding(scope, {
      sourceSubjectId: transition.source.id,
      targetSubjectId: transition.target.id,
      conversationId: execution.command.conversationId,
      accountId: execution.command.accountId,
      sourceGeneration: transition.source.dialogGeneration,
      targetGeneration: transition.target.dialogGeneration,
    });
    connection();
    await this.intent(scope, transition.source, execution.sourceIntentId);
    await this.intent(scope, transition.target, execution.targetIntentId);
    await this.stageAudit(scope, change);
    connection();
  }
  private async stageAudit(
    scope: TransactionScope,
    change: BindingPersistenceChange,
  ): Promise<void> {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    await this.audit.execute(scope, binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: scope.tenantId,
      actorId: binding.actorId,
      entityId: change.execution.command.conversationId,
      correlationId: change.execution.sourceIntentId,
      occurredAt: new Date().toISOString(),
      action: change.sourceKind === 'contact' ? 'conversation.rebind' : 'conversation.bind',
      level: 'info',
      outcome: 'completed',
      reason: 'none',
    });
    this.connection(scope, [change.transition.source.id, change.transition.target.id]);
  }
  private async advance(scope: TransactionScope, subject: SessionSubjectSnapshot): Promise<void> {
    const rows = await this.connection(scope, [subject.id])
      .update(subjects)
      .set({
        version: subject.version,
        assignmentVersion: subject.assignmentVersion,
        dialogGeneration: subject.dialogGeneration,
        requiresSendAcknowledgement: true,
      })
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, subject.id),
          eq(subjects.version, subject.version - 1),
          eq(subjects.assignmentVersion, subject.assignmentVersion - 1),
          eq(subjects.dialogGeneration, subject.dialogGeneration - 1),
        ),
      )
      .returning({ id: subjects.id });
    this.connection(scope, [subject.id]);
    if (rows.length !== 1) throw new ContactBindingConflictError('VERSION_CONFLICT');
  }
  private async intent(
    scope: TransactionScope,
    subject: SessionSubjectSnapshot,
    id: string,
  ): Promise<void> {
    await this.connection(scope, [subject.id]).insert(messagingChangeIntents).values({
      id,
      tenantId: scope.tenantId,
      subjectId: subject.id,
      subjectVersion: subject.version,
      dialogGeneration: subject.dialogGeneration,
      reason: 'conversation:bind',
    });
    this.connection(scope, [subject.id]);
  }
  private connection(scope: TransactionScope, subjectIds: readonly string[]) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    for (const id of subjectIds)
      this.transactions.assertActive(scope, {
        rank: 30,
        namespace: 'messaging-subject',
        tenantId: scope.tenantId,
        resourceId: id,
        mode: 'exclusive',
      });
    return this.database.resolve(scope, binding);
  }
}
