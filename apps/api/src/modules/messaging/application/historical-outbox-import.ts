import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { LockKey, LockPlan } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';
import type {
  HistoricalOutboxBatchIdentity,
  HistoricalOutboxCommandReceipt,
} from '../domain/historical-outbox.js';

const legacyProjectionSha256 = 'a57acb3ac167e07fa81554b6779eda7b97107c6061501b294b148d9907c9cfbd';
// The successor fixture is authorized by its exact D13 admission bytes.
const admission120Sha256 = '4cd653cf192c228bb02677ffa523d8630613ad95005a2834ce617f2b9bd2ca74';
const hash = z.string().regex(/^[0-9a-f]{64}$/u);
const timestamp = z.iso.datetime({ precision: 6 });
const state = z.enum(['queued', 'sending', 'unknown']);
const fixtureProjection = z.object({
  revision: z.enum(['MB4-090-J-synthetic-078-r1', 'MB4-090-J-synthetic-120-r1']),
  classification: z.literal('synthetic_projections_only'),
  cases: z
    .array(
      z.object({
        state,
        source: z.object({
          boundary: z.enum(['mb4-090-j-synthetic-boundary-1', 'mb4-120-j-v3-synthetic-boundary-1']),
          tenant: z.object({ targetTenantId: z.uuid() }),
          account: z.object({ id: z.uuid(), provider: z.literal('telegram') }),
          conversation: z.object({ externalId: z.string() }),
          message: z.object({
            id: z.uuid(),
            subject_id: z.uuid(),
            conversation_id: z.uuid(),
            session_id: z.uuid(),
            author: z.object({ kind: z.literal('user'), user_id: z.uuid() }),
            text: z.string(),
            occurred_at: timestamp.optional(),
          }),
          outbox: z.object({
            id: z.uuid(),
            assignment_version: z.int().nonnegative(),
            provider_key: z.uuid(),
          }),
        }),
        projection: z.object({
          sourceSha256: hash,
          sourceCommand: z.object({
            actorId: z.uuid(),
            key: z.string().min(1),
            operation: z.literal('send'),
            requestHash: hash,
            resultId: z.uuid(),
            response: z.looseObject({ id: z.uuid(), status: z.literal('queued') }),
          }),
          sourceClaim: z.object({
            claimedAt: timestamp.nullable(),
            attempts: z.int().nonnegative(),
          }),
          initialAttemptId: z.uuid(),
          currentAttemptId: z.uuid(),
          targetCandidates: z.object({
            'messaging.send_attempts': z
              .array(
                z.object({
                  id: z.uuid(),
                  provider_key: z.uuid(),
                  status: z.enum(['queued', 'sending', 'unknown', 'failed']),
                  created_at: timestamp,
                }),
              )
              .min(1)
              .max(2),
          }),
        }),
      }),
    )
    .length(3),
});
const batchIdentity = z.strictObject({
  bindingSha256: hash,
  batchSha256: hash,
  reconciliationSha256: hash,
  cursor: z.int().nonnegative(),
  writerFence: z.int().positive(),
  attempt: z.int().positive(),
});

const fixtureAdmission120 = z.object({
  protocol: z.literal('mb4-120-d13-synthetic-j-v1'),
  migration: z.literal('120_001'),
  databaseMarker: z.literal('messagebox-fixture:mb4020_mb4120_j_120'),
  projectionSha256: hash,
  dispatchAllowed: z.literal(false),
  batches: z.array(
    z.object({
      tenantId: z.uuid(),
      cursor: z.int().nonnegative(),
      batchSha256: hash,
      reconciliationSha256: hash,
    }),
  ),
});

export class HistoricalOutboxImportRejected extends DomainError {
  readonly code = 'HISTORICAL_OUTBOX_IMPORT_REJECTED';
  readonly kind = 'conflict';
  constructor() {
    super('Historical outbox fixture import rejected.');
  }
}

export type HistoricalOutboxImportRequest = Readonly<{
  admission: unknown;
  fixtureAdmission?: Uint8Array;
  tenantId: string;
  projection: Uint8Array;
  batch: HistoricalOutboxBatchIdentity;
}>;

type FixtureCase = z.infer<typeof fixtureProjection>['cases'][number];
export type HistoricalOutboxImportGraph = Readonly<{
  receipt: HistoricalOutboxCommandReceipt;
  message: FixtureCase['source']['message'];
  occurredAt: string;
}>;

function graphFor(
  value: FixtureCase,
  batch: HistoricalOutboxBatchIdentity,
  projectionSha256: string,
): HistoricalOutboxImportGraph {
  const { source, projection } = value;
  const attempts = projection.targetCandidates['messaging.send_attempts'].map((attempt) => ({
    id: attempt.id,
    providerKey: attempt.provider_key,
    status: attempt.status,
    createdAt: attempt.created_at,
  }));
  const initial = attempts.find(({ id }) => id === projection.initialAttemptId);
  if (!initial) throw new HistoricalOutboxImportRejected();
  const legacy = projectionSha256 === legacyProjectionSha256;
  const { id, status } = projection.sourceCommand.response;
  return {
    message: source.message,
    occurredAt: (legacy ? undefined : source.message.occurred_at) ?? initial.createdAt,
    receipt: {
      kind: 'historical_outbox',
      batch,
      sourceSnapshot: source.boundary,
      projectionSha256,
      sourceSha256: projection.sourceSha256,
      tenantId: source.tenant.targetTenantId,
      subjectId: source.message.subject_id,
      sessionId: source.message.session_id,
      accountId: source.account.id,
      provider: source.account.provider,
      conversationId: source.message.conversation_id,
      externalConversationId: source.conversation.externalId,
      messageId: source.message.id,
      outboxId: source.outbox.id,
      state: value.state,
      assignmentVersion: source.outbox.assignment_version,
      sourceClaim: projection.sourceClaim,
      sourceCommand: legacy
        ? { ...projection.sourceCommand, response: { id, status } }
        : projection.sourceCommand,
      initialAttemptId: projection.initialAttemptId,
      currentAttemptId: projection.currentAttemptId,
      currentProviderKey: source.outbox.provider_key,
      attempts,
      lookup: value.state === 'queued' ? 'absent' : 'held_missing_dispatch_proof',
      dispatchAllowed: false,
      retryAllowed: false,
    },
  };
}

function fixtureProfile(
  request: HistoricalOutboxImportRequest,
  batch: HistoricalOutboxBatchIdentity,
) {
  if (!request.fixtureAdmission)
    return {
      projectionSha256: legacyProjectionSha256,
      databaseMarker: 'messagebox-fixture:mb4020_mb4047_j_078',
    };
  const bytes = Buffer.from(request.fixtureAdmission);
  if (
    batch.bindingSha256 !== admission120Sha256 ||
    batch.writerFence !== batch.attempt ||
    createHash('sha256').update(bytes).digest('hex') !== admission120Sha256
  )
    throw new HistoricalOutboxImportRejected();
  const raw: unknown = JSON.parse(bytes.toString('utf8'));
  const { batches, databaseMarker, projectionSha256 } = fixtureAdmission120.parse(raw);
  const expected = batches.find(({ cursor }) => cursor === batch.cursor);
  if (
    expected?.tenantId !== request.tenantId ||
    expected.batchSha256 !== batch.batchSha256 ||
    expected.reconciliationSha256 !== batch.reconciliationSha256
  )
    throw new HistoricalOutboxImportRejected();
  return { projectionSha256, databaseMarker };
}

export function prepareHistoricalOutboxImport(request: HistoricalOutboxImportRequest): Readonly<{
  tenantId: string;
  batch: HistoricalOutboxBatchIdentity;
  databaseMarker: string;
  graphs: readonly HistoricalOutboxImportGraph[];
}> {
  const batch = batchIdentity.parse(request.batch);
  const { projectionSha256, databaseMarker } = fixtureProfile(request, batch);
  const bytes = Buffer.from(request.projection);
  if (createHash('sha256').update(bytes).digest('hex') !== projectionSha256)
    throw new HistoricalOutboxImportRejected();
  const raw: unknown = JSON.parse(bytes.toString('utf8'));
  const projection = fixtureProjection.parse(raw);
  const { tenantId } = request;
  const graphs = projection.cases
    .filter(({ source }) => source.tenant.targetTenantId === tenantId)
    .map((value) => graphFor(value, batch, projectionSha256));
  if (graphs.length === 0) throw new HistoricalOutboxImportRejected();
  return { tenantId, batch, databaseMarker, graphs };
}

export function historicalOutboxLocks(
  tenantId: string,
  graphs: readonly HistoricalOutboxImportGraph[],
): LockPlan {
  return [
    { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
    ...graphs.flatMap(({ receipt }) => graphLocks(tenantId, receipt)),
  ];
}

function graphLocks(tenantId: string, row: HistoricalOutboxCommandReceipt): LockPlan {
  const locks: LockKey[] = [
    {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: row.accountId,
      mode: 'shared',
    },
    {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: row.subjectId,
      mode: 'exclusive',
    },
    {
      rank: 40,
      namespace: 'messaging-message',
      tenantId,
      resourceId: row.messageId,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-command',
      tenantId,
      resourceId: row.sourceCommand.actorId + ':' + row.sourceCommand.key,
      mode: 'exclusive',
    },
    {
      rank: 50,
      namespace: 'messaging-outbox',
      tenantId,
      resourceId: row.outboxId,
      mode: 'exclusive',
    },
  ];
  return [
    ...locks,
    ...row.attempts.map(({ id }): LockKey => ({
      rank: 50,
      namespace: 'messaging-send-attempt',
      tenantId,
      resourceId: id,
      mode: 'exclusive',
    })),
  ];
}
