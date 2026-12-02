import { and, eq, sql, type SQL } from 'drizzle-orm';
import type { DatabaseConnection } from '#platform/database/transaction';
import type {
  AcceptedDeliveryRetry,
  CurrentDelivery,
} from '../application/delivery-recovery.repository.js';
import { DeliveryRecoveryConflictError } from '../domain/delivery-recovery.js';
import {
  outgoingOutbox as outbox,
  sendAttempts as attempts,
} from './persistence/outgoing-command.table.js';
import { subjects } from './persistence/subjects.table.js';
import { responsibilities } from './persistence/dialog-sessions.table.js';
import { messages } from './persistence/messages.table.js';
import { dialogCommands } from './persistence/dialog-commands.table.js';
import type { AdmittedRetryEvidence } from '../application/delivery-observations.js';
import { messagingChangeIntents } from './persistence/change-intents.table.js';

export function requireRetryCoherence(
  input: AcceptedDeliveryRetry,
  current: CurrentDelivery,
): void {
  const { command } = input;
  const origin = current.origin;
  const expected = current.attempts.find((attempt) => attempt.id === command.expectedAttemptId);
  if (!current.projection.retryable || !expected?.nativeIdentityFingerprint)
    throw new DeliveryRecoveryConflictError();
  if (expected.revision !== input.expectedRevision || origin.currentAttemptId !== expected.id)
    throw new DeliveryRecoveryConflictError();
  requireOriginalContext(input, current);
  requireResult(input, current);
  requireSelection(input, current);
}
function requireOriginalContext(input: AcceptedDeliveryRetry, current: CurrentDelivery): void {
  const { command, identity } = input;
  const origin = current.origin;
  if (
    origin.tenantId !== identity.tenantId ||
    origin.actorUserId !== identity.actorUserId ||
    origin.sessionId !== command.sessionId ||
    origin.dialogGeneration !== command.dialogGeneration
  )
    throw new DeliveryRecoveryConflictError();
}
function requireResult(input: AcceptedDeliveryRetry, current: CurrentDelivery): void {
  const { command, result } = input;
  const origin = current.origin;
  if (
    result.messageId !== origin.messageId ||
    result.intentId === origin.intentId ||
    result.initialAttemptId !== current.initialAttemptId ||
    result.subjectId !== origin.subjectId ||
    result.subjectVersion !== command.expectedVersion
  )
    throw new DeliveryRecoveryConflictError();
}
function requireSelection(input: AcceptedDeliveryRetry, current: CurrentDelivery): void {
  const { command, identity } = input;
  const origin = current.origin;
  if (
    command.messageId !== origin.messageId ||
    command.subjectId !== origin.subjectId ||
    command.accountId !== origin.accountId ||
    command.conversationId !== origin.conversationId ||
    identity.clientKey !== command.idempotencyKey
  )
    throw new DeliveryRecoveryConflictError();
  requireSelectionContext(input);
  if (
    input.providerKey === origin.messageId ||
    current.attempts.some(
      (attempt) =>
        attempt.providerKey === input.providerKey || attempt.id === input.result.retryAttemptId,
    )
  )
    throw new DeliveryRecoveryConflictError();
}
function requireSelectionContext(input: AcceptedDeliveryRetry): void {
  const { selection, command } = input;
  if (
    selection.messageId !== command.messageId ||
    selection.subjectId !== command.subjectId ||
    selection.accountId !== command.accountId ||
    selection.conversationId !== command.conversationId ||
    selection.dialogGeneration !== command.dialogGeneration
  )
    throw new DeliveryRecoveryConflictError();
}
function retryFence(input: AcceptedDeliveryRetry): SQL {
  const { command, identity } = input;
  return sql`exists (select 1 from ${subjects}
    inner join ${responsibilities} on ${responsibilities.tenantId} = ${subjects.tenantId}
      and ${responsibilities.subjectId} = ${subjects.id}
    where ${subjects.tenantId} = ${identity.tenantId}::uuid
      and ${subjects.id} = ${command.subjectId}::uuid
      and ${subjects.archivedAt} is null
      and ${subjects.version} = ${command.expectedVersion}
      and ${subjects.assignmentVersion} = ${command.expectedAssignmentVersion}
      and ${subjects.dialogGeneration} = ${command.dialogGeneration}
      and ${responsibilities.id} = ${command.sessionId}::uuid
      and ${responsibilities.ownerUserId} = ${identity.actorUserId}::uuid
      and ${responsibilities.groupId} = ${subjects.currentGroupId}
      and ${responsibilities.endedAt} is null)
    and exists (select 1 from ${attempts}
      where ${attempts.tenantId} = ${identity.tenantId}::uuid
        and ${attempts.messageId} = ${command.messageId}::uuid
        and ${attempts.id} = ${command.expectedAttemptId}::uuid
        and ${attempts.revision} = ${input.expectedRevision}
        and ${attempts.status} = 'failed' and ${attempts.retryable}
        and not ${attempts.hasConflict})
    and exists(select 1 from ${outbox} where ${outbox.tenantId}=${identity.tenantId}::uuid
      and ${outbox.messageId}=${command.messageId}::uuid and ${outbox.initiationCount}<5)`;
}
export async function writeDeliveryRetry(
  database: DatabaseConnection,
  input: AcceptedDeliveryRetry,
  evidence: AdmittedRetryEvidence,
): Promise<void> {
  await database.insert(attempts).values({
    id: input.result.retryAttemptId,
    tenantId: input.identity.tenantId,
    messageId: input.command.messageId,
    providerKey: input.providerKey,
    status: 'queued',
    nativeIdentityFingerprint: evidence.nativeIdentityFingerprint,
  });
  const updated = await database
    .update(outbox)
    .set({
      currentAttemptId: input.result.retryAttemptId,
      updatedAt: sql`now()`,
    })
    .where(
      and(
        eq(outbox.tenantId, input.identity.tenantId),
        eq(outbox.messageId, input.command.messageId),
        eq(outbox.currentAttemptId, input.command.expectedAttemptId),
        retryFence(input),
      ),
    )
    .returning({ id: outbox.id });
  if (updated.length !== 1) throw new DeliveryRecoveryConflictError();
  await publishRetry(database, input);
}
async function publishRetry(
  database: DatabaseConnection,
  input: AcceptedDeliveryRetry,
): Promise<void> {
  await database
    .update(messages)
    .set({ status: 'queued', updatedAt: sql`now()` })
    .where(
      and(eq(messages.tenantId, input.identity.tenantId), eq(messages.id, input.command.messageId)),
    );
  await database.insert(dialogCommands).values({
    ...input.identity,
    operation: 'retry',
    requestHash: input.requestHash,
    subjectId: input.command.subjectId,
    resultId: input.result.retryAttemptId,
    result: input.result,
  });
  await database.insert(messagingChangeIntents).values({
    id: input.changeIntentId,
    tenantId: input.identity.tenantId,
    subjectId: input.command.subjectId,
    subjectVersion: input.command.expectedVersion,
    dialogGeneration: input.command.dialogGeneration,
    reason: 'message:retry_queued',
  });
}
