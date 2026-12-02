import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { DATABASE, TenantDatabase, type DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { PendingSessionAttachment } from '../../application/pending-session-attachment.js';
import type { SessionTransition } from '../../domain/dialog-sessions.js';
import { messages } from './messages.table.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { subjects } from './subjects.table.js';

const assertion = z.strictObject({ valid: z.boolean() });
/** MB4-065 must replace this assertion with a real participant before installing call state. */
async function assertNoUnsupportedCallOwner(db: DatabaseConnection): Promise<void> {
  const result = await db.execute(sql`SELECT NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='messaging' AND c.relname LIKE 'call%' AND c.relkind IN ('r','p','f')
  ) AS valid`);
  const parsed = z.array(assertion).length(1).safeParse(result.rows);
  if (!parsed.success || !parsed.data[0]?.valid) throw new DatabaseUnavailableError();
}
function pendingStatement(transition: SessionTransition) {
  const opened = transition.opened;
  if (opened?.id !== transition.attachPendingToSessionId) throw new DatabaseUnavailableError();
  const eligible =
    transition.initialHistoryGroupId === opened.groupId
      ? sql`(${messages.historyGroupId}=${opened.groupId}::uuid OR ${messages.historyGroupId} IS NULL)`
      : sql`${messages.historyGroupId}=${opened.groupId}::uuid`;
  return sql`UPDATE ${messages} SET session_id=${opened.id}::uuid,
    history_group_id=coalesce(${messages.historyGroupId},${opened.groupId}::uuid)
    WHERE ${messages.tenantId}=${opened.tenantId}::uuid AND ${messages.subjectId}=${opened.subjectId}::uuid
      AND ${messages.sessionId} IS NULL AND ${eligible}
      AND EXISTS (SELECT 1 FROM ${conversations}
        WHERE ${conversations.tenantId}=${messages.tenantId} AND ${conversations.id}=${messages.conversationId}
          AND ${conversations.accountId}=${messages.accountId} AND ${conversations.subjectId}=${opened.subjectId}::uuid)`;
}
async function assertOpened(db: DatabaseConnection, transition: SessionTransition): Promise<void> {
  const opened = transition.opened;
  if (opened === null) throw new DatabaseUnavailableError();
  const result = await db.execute(sql`SELECT EXISTS(
    SELECT 1 FROM ${responsibilities} JOIN ${subjects}
      ON ${subjects.tenantId}=${responsibilities.tenantId} AND ${subjects.id}=${responsibilities.subjectId}
    WHERE ${responsibilities.id}=${opened.id}::uuid AND ${responsibilities.tenantId}=${opened.tenantId}::uuid
      AND ${responsibilities.subjectId}=${opened.subjectId}::uuid
      AND ${responsibilities.ownerUserId}=${opened.ownerUserId}::uuid
      AND ${responsibilities.groupId}=${opened.groupId}::uuid AND ${responsibilities.endedAt} IS NULL
      AND ${subjects.currentGroupId}=${opened.groupId}::uuid AND ${subjects.version}=${transition.subject.version}
      AND ${subjects.assignmentVersion}=${transition.subject.assignmentVersion}
      AND ${subjects.dialogGeneration}=${transition.subject.dialogGeneration}) AS valid`);
  const parsed = z.array(assertion).length(1).safeParse(result.rows);
  if (!parsed.success || !parsed.data[0]?.valid) throw new DatabaseUnavailableError();
}
@Injectable()
export class PostgresPendingSessionAttachment extends PendingSessionAttachment {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }
  async attach(scope: TransactionScope, transition: SessionTransition): Promise<void> {
    if (
      transition.subject.tenantId !== scope.tenantId ||
      transition.opened?.tenantId !== scope.tenantId ||
      transition.opened.subjectId !== transition.subject.id
    )
      throw new DatabaseUnavailableError();
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: transition.subject.id,
      mode: 'exclusive',
    });
    const db = this.database.resolve(scope, binding);
    await assertNoUnsupportedCallOwner(db);
    await assertOpened(db, transition);
    await db.execute(pendingStatement(transition));
  }
}
