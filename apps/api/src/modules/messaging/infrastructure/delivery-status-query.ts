import { isDeepStrictEqual } from 'node:util';
import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { CheckedAccessReadPlan } from '#modules/access';
import type { DeliveryAttemptSnapshot, HistoryAccount } from '#modules/connections';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type {
  CurrentDelivery,
  DeliveryAttempt,
  DeliverySelection,
  OriginalDeliveryOutcomeQuery,
} from '../application/delivery-recovery.repository.js';
import { DeliveryEvidenceUnavailableError } from '../domain/delivery-recovery.js';
import { projectDelivery, type DeliveryFact } from '../domain/delivery-observations.js';
import { historyMessages } from './history-access-predicate.js';
import { historyMessageEligibility } from './persistence/history-messages.query.js';
import {
  outgoingOutbox as outbox,
  sendAttempts as attempts,
} from './persistence/outgoing-command.table.js';
import { subjects } from './persistence/subjects.table.js';
import { messages } from './persistence/messages.table.js';
import { deliveryDispatchOrigin } from './delivery-dispatch-origin.js';
import { outgoingOutcomeStatement } from './outgoing-outcome-query.js';
import {
  eligibleDeliveryRoute,
  exactDeliveryOrigin,
  type CorrelationRow,
  type DeliveryCorrelation,
} from './delivery-observation-correlation.js';

const counter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const attemptSchema = z.object({
  id: z.uuid(),
  providerKey: z.uuid(),
  status: z.enum(['queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown']),
  revision: counter,
  nativeIdentityFingerprint: z
    .string()
    .regex(/^[0-9a-f]{64}$/u)
    .nullable(),
  externalId: z.string().nullable(),
  retryable: z.boolean(),
  hasConflict: z.boolean(),
  failureReason: z.enum(['provider_failed', 'account_disconnected']).nullable(),
  projectionDigest: z.string().nullable(),
  deliveryNote: z.enum(['delivery_unsupported', 'delivery_unverified']).nullable(),
});
const originSchema = z.object({
  outboxId: z.uuid(),
  originalSessionReference: z.string().nullable(),
  tenantId: z.uuid(),
  intentId: z.uuid(),
  messageId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
  conversationId: z.uuid(),
  actorUserId: z.uuid(),
  sessionId: z.uuid(),
  originalGroupId: z.uuid(),
  subjectVersion: counter,
  assignmentVersion: counter,
  dialogGeneration: counter,
  accountGeneration: counter,
  accountConfigVersion: counter,
  consentId: z.uuid().nullable(),
  consentVersion: counter.nullable(),
  consentAuthorityStamp: z.string().nullable(),
  currentAttemptId: z.uuid(),
});
const deliverySchema = z.object({
  workerBudgetAvailable: z.boolean(),
  initiationCount: counter,
  preparedDispatch: z.unknown(),
  origin: originSchema,
  attempts: z.array(attemptSchema).min(1),
});
function originProjection(): SQL {
  return sql`jsonb_build_object(
    'outboxId', ${outbox.id}, 'originalSessionReference', ${outbox.originalSessionReference},
    'tenantId', ${outbox.tenantId}, 'intentId', ${outbox.intentId},
    'messageId', ${outbox.messageId}, 'subjectId', ${outbox.subjectId},
    'accountId', ${outbox.accountId}, 'conversationId', ${outbox.conversationId},
    'actorUserId', ${outbox.actorUserId}, 'sessionId', ${outbox.sessionId},
    'originalGroupId', ${outbox.originalGroupId}, 'subjectVersion', ${outbox.subjectVersion},
    'assignmentVersion', ${outbox.assignmentVersion}, 'dialogGeneration', ${outbox.dialogGeneration},
    'accountGeneration', ${outbox.accountGeneration},
    'accountConfigVersion', ${outbox.accountConfigVersion}, 'consentId', ${outbox.consentId},
    'consentVersion', ${outbox.consentVersion}, 'consentAuthorityStamp', ${outbox.consentAuthorityStamp},
    'currentAttemptId', ${outbox.currentAttemptId})`;
}
function attemptProjection(): SQL {
  return sql`(select jsonb_agg(jsonb_build_object(
    'id', ${attempts.id}, 'providerKey', ${attempts.providerKey}, 'status', ${attempts.status},
    'revision', ${attempts.revision}, 'nativeIdentityFingerprint', ${attempts.nativeIdentityFingerprint},
    'externalId', ${attempts.externalId}, 'retryable', ${attempts.retryable},
    'hasConflict', ${attempts.hasConflict}, 'deliveryNote', ${attempts.deliveryNote},
    'failureReason', ${attempts.failureReason}, 'projectionDigest', ${attempts.projectionDigest}))
    from ${attempts} where ${attempts.tenantId} = ${outbox.tenantId}
      and ${attempts.messageId} = ${outbox.messageId})`;
}
export function deliveryStatusStatement(
  plan: CheckedAccessReadPlan,
  selection: DeliverySelection,
): SQL {
  const eligible = historyMessageEligibility(plan, {
    subjectId: selection.subjectId,
    accounts: [{ accountId: selection.accountId, effectiveCutoff: selection.effectiveCutoff }],
    boundary: null,
    direction: 'older',
  });
  return sql`select ${outbox.initiationCount}<5 AS "workerBudgetAvailable", ${originProjection()} as origin, ${attemptProjection()} as attempts,
    ${outbox.initiationCount}::float8 as "initiationCount", ${outbox.preparedDispatch} as "preparedDispatch"
    from ${outbox} inner join ${subjects}
      on ${subjects.tenantId} = ${outbox.tenantId} and ${subjects.id} = ${outbox.subjectId}
    where ${outbox.tenantId} = ${plan.tenantId}::uuid
      and ${outbox.messageId} = ${selection.messageId}::uuid
      and ${outbox.subjectId} = ${selection.subjectId}::uuid
      and ${outbox.accountId} = ${selection.accountId}::uuid
      and ${outbox.conversationId} = ${selection.conversationId}::uuid
      and ${subjects.dialogGeneration} = ${selection.dialogGeneration}
      and exists (select 1 ${eligible}
        and ${historyMessages.id} = ${outbox.messageId}
        and ${historyMessages.accountId} = ${outbox.accountId}
        and ${historyMessages.conversationId} = ${outbox.conversationId})`;
}
export function originalDeliveryOutcomeStatement(
  plan: CheckedAccessReadPlan,
  query: OriginalDeliveryOutcomeQuery,
): SQL {
  return sql`${outgoingOutcomeStatement(plan, query, true)}
    and ${outbox.sessionId} = ${query.sessionId}::uuid
    and ${outbox.originalGroupId} = ${query.groupId}::uuid
    and ${outbox.subjectVersion} = ${query.origin.subjectVersion}
    and ${outbox.assignmentVersion} = ${query.assignmentVersion}
    and ${outbox.dialogGeneration} = ${query.dialogGeneration}
    and ${outbox.accountGeneration} = ${query.accountGeneration}
    and ${outbox.originalCommandKey} = ${query.clientKey}
    and ${messages.sessionId} = ${outbox.sessionId}
    and ${messages.historyGroupId} = ${outbox.originalGroupId}
    and ${messages.source} = 'local' and ${messages.direction} = 'outbound'`;
}
function cachedFacts(attempt: DeliveryAttempt): readonly DeliveryFact[] {
  const facts: DeliveryFact[] = [];
  if (attempt.hasConflict) facts.push({ kind: 'event_collision' });
  if (attempt.status === 'failed') facts.push({ kind: 'failed', retryable: attempt.retryable });
  return facts;
}
export function restoreDelivery(rows: readonly unknown[]): CurrentDelivery | null {
  if (rows.length === 0) return null;
  if (rows.length !== 1) throw new DatabaseUnavailableError();
  const parsed = deliverySchema.safeParse(rows[0]);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const { origin, attempts: loaded, preparedDispatch, initiationCount } = parsed.data;
  const initial = loaded.filter((attempt) => attempt.providerKey === origin.messageId);
  if (initial.length !== 1 || !initial[0]) throw new DatabaseUnavailableError();
  const projection = projectDelivery(
    loaded.map((attempt) => ({
      attemptId: attempt.id,
      status: attempt.status,
      facts: cachedFacts(attempt),
    })),
    origin.currentAttemptId,
  );
  return Object.freeze({
    origin: Object.freeze(origin),
    dispatchOrigin: deliveryDispatchOrigin({
      origin,
      attempts: loaded,
      preparedDispatch,
      initiationCount,
    }),
    initialAttemptId: initial[0].id,
    attempts: Object.freeze(loaded.map((attempt) => Object.freeze(attempt))),
    projection: Object.freeze({
      ...projection,
      retryable: projection.retryable && parsed.data.workerBudgetAvailable,
    }),
  });
}

const dispatchAdmission = z.object({
  protocol: z.literal('messaging-dispatch-readback-v1'),
  dispatchAdmissionId: z.uuid(),
  attemptState: z.literal('sending'),
  tenantId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
  conversationId: z.uuid(),
  actorId: z.uuid(),
  outboxId: z.uuid(),
  messageId: z.uuid(),
  responsibilitySessionId: z.uuid(),
  nativeIdentityFingerprint: z.string(),
  accountGeneration: counter,
  attemptId: z.uuid(),
  providerKey: z.uuid(),
  dialogGeneration: counter,
  attemptRevision: counter,
});
function hasDispatchAdmission(row: CorrelationRow): boolean {
  const { origin, attempt } = row;
  const dispatch = dispatchAdmission.safeParse(origin.preparedDispatch);
  if (!dispatch.success) return false;
  return (
    dispatch.data.attemptRevision < attempt.revision &&
    isDeepStrictEqual(dispatch.data, {
      ...dispatch.data,
      tenantId: origin.tenantId,
      subjectId: origin.subjectId,
      accountId: origin.accountId,
      conversationId: origin.conversationId,
      actorId: origin.actorUserId,
      outboxId: origin.id,
      messageId: origin.messageId,
      responsibilitySessionId: origin.sessionId,
      nativeIdentityFingerprint: attempt.nativeIdentityFingerprint,
      accountGeneration: origin.accountGeneration,
      attemptId: attempt.id,
      providerKey: attempt.providerKey,
      dialogGeneration: origin.dialogGeneration,
    })
  );
}
/** Only used after Connections consumes an owning by-key result. */
export function archivedLookupTarget(
  state: DeliveryCorrelation,
  account: HistoryAccount,
  snapshot: DeliveryAttemptSnapshot,
): CorrelationRow | null {
  const row = requireLookupTarget(state, snapshot);
  if (row.archivedAt === null && row.subjectGeneration === row.origin.dialogGeneration) return null;
  requireArchivedOrigin(row, account, snapshot);
  const { origin, attempt } = row;
  if (
    origin.currentAttemptId !== attempt.id ||
    attempt.status !== 'unknown' ||
    attempt.revision !== snapshot.attemptRevision ||
    origin.initiationCount === 0 ||
    !hasDispatchAdmission(row)
  )
    throw new DeliveryEvidenceUnavailableError();
  return row;
}

function requireArchivedOrigin(
  row: CorrelationRow,
  account: HistoryAccount,
  snapshot: DeliveryAttemptSnapshot,
): void {
  const { origin } = row;
  if (
    snapshot.purpose !== 'reconcile' ||
    snapshot.actorId !== origin.actorUserId ||
    row.archivedAt === null ||
    !row.messageMatchesOrigin ||
    row.subjectGeneration - origin.dialogGeneration !== 1 ||
    !eligibleDeliveryRoute(row, account)
  )
    throw new DeliveryEvidenceUnavailableError();
}

function requireLookupTarget(
  state: DeliveryCorrelation,
  snapshot: DeliveryAttemptSnapshot,
): CorrelationRow {
  const row = state.rows.find((candidate) => candidate.attempt.id === snapshot.attemptId);
  if (
    !row ||
    !exactDeliveryOrigin(row, snapshot) ||
    row.origin.subjectId !== snapshot.subjectId ||
    row.origin.messageId !== snapshot.messageId ||
    row.attempt.providerKey !== snapshot.providerKey
  )
    throw new DeliveryEvidenceUnavailableError();
  return row;
}
