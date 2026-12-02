import { and, eq, isNull, sql } from 'drizzle-orm';
import { callHistories } from './call-history.table.js';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { BindingPersistenceChange } from '../../application/contact-binding.js';
import { ContactBindingConflictError } from '../../domain/contact-binding.js';
import { messages } from './messages.table.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';

type Connection = () => DatabaseConnection;

function responsibilityChanges(change: BindingPersistenceChange) {
  const { moved, closed } = change.transition;
  if (moved !== null) return { subjectId: moved.subjectId };
  if (closed === null) throw new DatabaseUnavailableError();
  return {
    endedAt: closed.endedAt,
    endedByUserId: closed.endedByUserId,
    closeReason: 'binding',
    updatedAt: closed.endedAt ?? closed.startedAt,
  };
}
export async function relocateBindingResponsibility(
  connection: Connection,
  tenantId: string,
  change: BindingPersistenceChange,
): Promise<void> {
  const { moved, closed } = change.transition;
  const active = moved ?? closed;
  if (active === null) return;
  if (change.sourceKind !== 'conversation' || active.tenantId !== tenantId)
    throw new DatabaseUnavailableError();
  const rows = await connection()
    .update(responsibilities)
    .set(responsibilityChanges(change))
    .where(
      and(
        eq(responsibilities.tenantId, tenantId),
        eq(responsibilities.id, active.id),
        eq(responsibilities.subjectId, change.execution.command.sourceSubjectId),
        eq(responsibilities.ownerUserId, active.ownerUserId),
        eq(responsibilities.groupId, active.groupId),
        isNull(responsibilities.endedAt),
      ),
    )
    .returning({ id: responsibilities.id });
  connection();
  if (rows.length !== 1) throw new ContactBindingConflictError('OWNERSHIP_CHANGED');
}
export async function relocateBindingMessages(
  connection: Connection,
  tenantId: string,
  change: BindingPersistenceChange,
  hasCalls: boolean,
): Promise<void> {
  const { command, targetSubjectId } = change.execution;
  await connection()
    .update(messages)
    .set({ subjectId: targetSubjectId })
    .where(
      and(
        eq(messages.tenantId, tenantId),
        eq(messages.conversationId, command.conversationId),
        eq(messages.accountId, command.accountId),
        eq(messages.subjectId, command.sourceSubjectId),
      ),
    );
  const group = change.transition.initialHistoryGroupId;
  if (group !== null)
    await connection()
      .update(messages)
      .set({ historyGroupId: group })
      .where(
        and(
          eq(messages.tenantId, tenantId),
          eq(messages.conversationId, command.conversationId),
          eq(messages.accountId, command.accountId),
          eq(messages.subjectId, targetSubjectId),
          isNull(messages.sessionId),
          isNull(messages.historyGroupId),
        ),
      );
  // The conversation FK already moved the owner. Only a first assignment may fill a missing group.
  if (hasCalls && group !== null)
    await connection()
      .update(callHistories)
      .set({ historyGroupId: group })
      .where(
        and(
          eq(callHistories.tenantId, tenantId),
          eq(callHistories.conversationId, command.conversationId),
          eq(callHistories.accountId, command.accountId),
          eq(callHistories.subjectId, targetSubjectId),
          isNull(callHistories.sessionId),
          isNull(callHistories.historyGroupId),
        ),
      );
  connection();
}
export async function attachBindingPending(
  connection: Connection,
  tenantId: string,
  change: BindingPersistenceChange,
  hasCalls: boolean,
): Promise<void> {
  const active = change.transition.targetActive;
  if (active === null) return;
  if (active.tenantId !== tenantId || active.subjectId !== change.transition.target.id)
    throw new DatabaseUnavailableError();
  await connection().execute(sql`UPDATE ${messages} SET session_id=${active.id}::uuid
    WHERE ${messages.tenantId}=${tenantId}::uuid AND ${messages.subjectId}=${active.subjectId}::uuid
      AND ${messages.sessionId} IS NULL AND ${messages.historyGroupId}=${active.groupId}::uuid
      AND EXISTS (SELECT 1 FROM ${conversations}
        WHERE ${conversations.tenantId}=${messages.tenantId}
          AND ${conversations.id}=${messages.conversationId}
          AND ${conversations.accountId}=${messages.accountId}
          AND ${conversations.subjectId}=${active.subjectId}::uuid)`);
  if (hasCalls)
    await connection()
      .update(callHistories)
      .set({ sessionId: active.id })
      .where(
        and(
          eq(callHistories.tenantId, tenantId),
          eq(callHistories.subjectId, active.subjectId),
          isNull(callHistories.sessionId),
          eq(callHistories.historyGroupId, active.groupId),
        ),
      );
  connection();
}
