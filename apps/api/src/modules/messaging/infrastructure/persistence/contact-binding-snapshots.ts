import { and, eq, sql } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import type { BindingTransition } from '../../domain/contact-binding.js';
import { conversations } from './conversations.table.js';
import { transferReplyAccounts } from './dialog-transfer.table.js';

/** Snapshot linkage only; eligibility and real Connections flags remain MB4-036 checks. */
export async function snapshotBindingRoutes(
  connection: () => DatabaseConnection,
  tenantId: string,
  transition: BindingTransition,
): Promise<void> {
  for (const subject of [transition.source, transition.target]) {
    const db = connection();
    await db.insert(transferReplyAccounts).select(
      db
        .select({
          tenantId: conversations.tenantId,
          subjectId: conversations.subjectId,
          assignmentVersion: sql<number>`${subject.assignmentVersion}`.as('assignment_version'),
          conversationId: conversations.id,
          accountId: conversations.accountId,
        })
        .from(conversations)
        .where(and(eq(conversations.tenantId, tenantId), eq(conversations.subjectId, subject.id))),
    );
    connection();
  }
}
