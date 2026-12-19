import { z } from 'zod';
import type { DialogCommandOutcome } from '../../domain/dialog-command.js';
import type {
  ResponsibilitySnapshot,
  SessionSubjectSnapshot,
} from '../../domain/dialog-sessions.js';
import type { responsibilities } from './dialog-sessions.table.js';
import type { subjects } from './subjects.table.js';
import type { dialogCommands } from './dialog-commands.table.js';

const sessionResultSchema = z
  .strictObject({
    kind: z.literal('session'),
    subjectId: z.uuid(),
    sessionId: z.uuid().nullable(),
    ownerUserId: z.uuid().nullable(),
    subjectVersion: z.int().nonnegative(),
    assignmentVersion: z.int().nonnegative(),
    dialogGeneration: z.int().nonnegative(),
    currentGroupId: z.uuid().nullable(),
  })
  .refine((value) => (value.sessionId === null) === (value.ownerUserId === null));

const bindingVersionSchema = z.strictObject({
  version: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  assignmentVersion: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  dialogGeneration: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});
const bindingResultSchema = z.strictObject({
  kind: z.literal('binding'),
  subjectId: z.uuid(),
  subjectVersion: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  sourceSubjectId: z.uuid(),
  conversationId: z.uuid(),
  accountId: z.uuid(),
  sourceVersion: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  sourceAssignmentVersion: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  sourceGeneration: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  targetAssignmentVersion: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  targetGeneration: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  fromGroupId: z.uuid().nullable(),
  currentGroupId: z.uuid().nullable(),
  movedSessionId: z.uuid().nullable(),
  closedSessionId: z.uuid().nullable(),
  sourceBefore: bindingVersionSchema,
  targetBefore: bindingVersionSchema,
});
const resultSchema = z.discriminatedUnion('kind', [
  // Ordinary command consumers see the reservation, with the receipt kept in the import path.
  z.object({ kind: z.literal('historical_outbox'), subjectVersion: z.int().nonnegative() }),
  z.strictObject({
    kind: z.literal('archive'),
    subjectId: z.uuid(),
    subjectVersion: z.int().nonnegative(),
    dialogGeneration: z.int().nonnegative(),
    sendReconciliationRequired: z.boolean(),
    cleanup: z.literal('not_required'),
  }),
  z.strictObject({
    kind: z.literal('purge'),
    boundaryId: z.uuid(),
    subjectId: z.uuid(),
    subjectVersion: z.int().nonnegative(),
    dialogGeneration: z.int().nonnegative(),
    sendReconciliationRequired: z.boolean(),
    cleanup: z.enum(['not_required', 'pending']),
  }),
  z.strictObject({
    kind: z.literal('delivery_retry'),
    subjectId: z.uuid(),
    subjectVersion: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    intentId: z.uuid(),
    messageId: z.uuid(),
    initialAttemptId: z.uuid(),
    retryAttemptId: z.uuid(),
  }),
  z.strictObject({
    kind: z.literal('outgoing'),
    subjectId: z.uuid(),
    subjectVersion: z.int().nonnegative().max(Number.MAX_SAFE_INTEGER),
    intentId: z.uuid(),
    messageId: z.uuid(),
    initialAttemptId: z.uuid(),
  }),
  bindingResultSchema,
  sessionResultSchema,
  z.strictObject({
    kind: z.literal('transfer'),
    subjectId: z.uuid(),
    subjectVersion: z.int().nonnegative(),
    assignmentVersion: z.int().nonnegative(),
    currentGroupId: z.uuid().nullable(),
    fromGroupId: z.uuid().nullable(),
  }),
  z.strictObject({
    kind: z.literal('channel_consent'),
    subjectId: z.uuid(),
    subjectVersion: z.int().nonnegative(),
    consentId: z.uuid(),
    consentVersion: z.int().positive(),
  }),
]);

export function restoreSessionSubject(row: typeof subjects.$inferSelect): SessionSubjectSnapshot {
  return Object.freeze({
    id: row.id,
    tenantId: row.tenantId,
    version: row.version,
    assignmentVersion: row.assignmentVersion,
    dialogGeneration: row.dialogGeneration,
    currentGroupId: row.currentGroupId,
    archivedAt: row.archivedAt,
  });
}
export function restoreResponsibility(
  row: typeof responsibilities.$inferSelect,
): ResponsibilitySnapshot {
  return Object.freeze({
    id: row.id,
    tenantId: row.tenantId,
    subjectId: row.subjectId,
    ownerUserId: row.ownerUserId,
    startedByUserId: row.startedByUserId,
    endedByUserId: row.endedByUserId,
    groupId: row.groupId,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    closeReason: row.closeReason,
  });
}
export function restoreDialogCommand(
  row: typeof dialogCommands.$inferSelect,
): DialogCommandOutcome {
  return Object.freeze({
    tenantId: row.tenantId,
    actorUserId: row.actorUserId,
    clientKey: row.clientKey,
    operation: row.operation,
    requestHash: row.requestHash,
    subjectId: row.subjectId,
    resultId: row.resultId,
    result: Object.freeze(resultSchema.parse(row.result)),
  });
}
