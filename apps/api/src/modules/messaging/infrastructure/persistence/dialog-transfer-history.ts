import { sql } from 'drizzle-orm';
import { callHistoryStorage } from './call-history-storage.js';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { SessionTransition } from '../../domain/dialog-sessions.js';
import { messages } from './messages.table.js';
import { conversations } from './conversations.table.js';

export async function preserveTransferHistory(
  db: DatabaseConnection,
  transition: SessionTransition,
): Promise<void> {
  const target = transition.initialHistoryGroupId;
  if (!transition.changed || target === null || transition.opened !== null)
    throw new DatabaseUnavailableError();
  // The route foreign key keeps call ownership valid. Transfer preserves both historical fields.
  await callHistoryStorage(db);
  // Accepted D12/V3 exception: only unassigned message history takes the target group.
  await db.execute(sql`UPDATE ${messages} SET history_group_id=${target}::uuid
    WHERE ${messages.tenantId}=${transition.subject.tenantId}::uuid
      AND ${messages.subjectId}=${transition.subject.id}::uuid
      AND ${messages.sessionId} IS NULL AND ${messages.historyGroupId} IS NULL
      AND EXISTS (SELECT 1 FROM ${conversations}
        WHERE ${conversations.tenantId}=${messages.tenantId} AND ${conversations.id}=${messages.conversationId}
          AND ${conversations.accountId}=${messages.accountId}
          AND ${conversations.subjectId}=${messages.subjectId})`);
}
