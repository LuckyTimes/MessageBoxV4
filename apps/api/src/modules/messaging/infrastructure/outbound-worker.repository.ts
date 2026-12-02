import { createHash, randomUUID } from 'node:crypto';
import { OutboundOutboxRepository } from '../application/outbound-outbox.js';
import type { OutboundClaim, OutboundClaimRequest } from '../domain/outbound-outbox.js';
import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import type { OriginalSessionReconciliationIssuer } from '#modules/access';
import {
  HistoryAccountsFacade,
  type DispatchReadbackRecord,
  type CheckedDispatchOutcome,
} from '#modules/connections';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  matchesCurrentDispatchTarget,
  reconciliationDispatch,
  OutboundWorkerRepository,
  type OutboundWorkerSeed,
  type OutboundWorkerRows,
  type OutboundWorkerRecoveryRows,
} from '../application/outbound-worker.repository.js';
import { restoreWorkerRows } from './outbound-worker-readback.js';
import { historyTimestamp } from './persistence/history-messages.query.js';

const archivedResponsibility = z.object({ groupId: z.uuid(), occurredAt: z.string().nullable() });

@Injectable()
export class PostgresOutboundWorker extends OutboundWorkerRepository {
  private issuer: OriginalSessionReconciliationIssuer | undefined;
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly storage: OutboundOutboxRepository,
    private readonly accounts: HistoryAccountsFacade,
  ) {
    super();
  }
  claim(scope: TransactionScope, request: OutboundClaimRequest): Promise<OutboundClaim | null> {
    return this.storage.claim(scope, request);
  }
  markSending(scope: TransactionScope, claim: OutboundClaim): Promise<boolean> {
    return this.storage.markSending(scope, claim);
  }
  private connection(
    scope: TransactionScope,
    seed: Pick<OutboundWorkerSeed, 'tenantId' | 'actorId' | 'subjectId'>,
  ) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: seed.tenantId,
      resourceId: seed.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: seed.tenantId,
      resourceId: seed.subjectId,
      mode: 'exclusive',
    });
    if (binding.actorId !== seed.actorId) throw new DatabaseUnavailableError();
    return this.database.resolve(scope, binding);
  }
  private protectedConnection(
    scope: TransactionScope,
    seed: OutboundWorkerSeed | DispatchReadbackRecord,
  ) {
    const db = this.connection(scope, seed);
    for (const lock of [
      { rank: 20, namespace: 'connections-account', resourceId: seed.accountId, mode: 'shared' },
      { rank: 40, namespace: 'messaging-message', resourceId: seed.messageId, mode: 'exclusive' },
      { rank: 50, namespace: 'messaging-outbox', resourceId: seed.outboxId, mode: 'exclusive' },
      {
        rank: 50,
        namespace: 'messaging-send-attempt',
        resourceId: seed.attemptId,
        mode: 'exclusive',
      },
    ] as const)
      this.transactions.assertActive(scope, { ...lock, tenantId: seed.tenantId });
    return db;
  }
  async plan(scope: TransactionScope, seed: OutboundWorkerSeed): Promise<OutboundWorkerSeed> {
    const db = this.connection(scope, seed);
    const found = await db.execute(sql`SELECT o.current_attempt_id AS "attemptId",
      ARRAY(SELECT DISTINCT c.account_id::text FROM messaging.conversations c
        WHERE c.tenant_id=o.tenant_id AND c.subject_id=o.subject_id ORDER BY c.account_id::text) AS "accountIds"
      FROM messaging.outgoing_outbox o WHERE o.tenant_id=${seed.tenantId}::uuid
        AND o.id=${seed.outboxId}::uuid AND o.actor_user_id=${seed.actorId}::uuid
        AND o.subject_id=${seed.subjectId}::uuid AND o.account_id=${seed.accountId}::uuid
        AND o.message_id=${seed.messageId}::uuid AND o.original_session_reference=${seed.reference}
        AND o.original_command_key IS NOT NULL`);
    this.connection(scope, seed);
    const row = z
      .object({ attemptId: z.uuid(), accountIds: z.array(z.uuid()).min(1).max(100) })
      .parse(found.rows[0]);
    return Object.freeze({ ...seed, ...row, accountIds: Object.freeze(row.accountIds) });
  }
  async load(scope: TransactionScope, seed: OutboundWorkerSeed): Promise<OutboundWorkerRows> {
    const db = this.protectedConnection(scope, seed);
    const result =
      await db.execute(sql`SELECT o.tenant_id AS "tenantId",o.actor_user_id AS "actorId",
      o.id AS "outboxId",o.subject_id AS "subjectId",o.account_id AS "accountId",o.message_id AS "messageId",
      o.conversation_id AS "conversationId",o.session_id AS "sessionId",o.original_session_reference AS reference,
      o.original_command_key AS "commandKey",o.consent_id AS "consentId",o.consent_version AS "consentVersion",o.intent_id AS "intentId",o.subject_version AS "subjectVersion",
      o.assignment_version AS "assignmentVersion",o.dialog_generation AS "dialogGeneration",
      o.account_generation AS "accountGeneration",o.account_config_version AS "configVersion",
      o.claim_id AS "claimId",o.claim_revision AS "claimRevision",a.id AS "attemptId",a.revision AS "attemptRevision",
      a.provider_key AS "providerKey",a.native_identity_fingerprint AS "nativeIdentityFingerprint",o.initiation_count AS "initiationCount",
      o.claimed_at::text AS "claimedAt",to_char(o.lease_expires_at AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "leaseExpiresAt",
      a.status,m.status AS "messageStatus",c.external_id AS "externalConversationId",
      c.kind AS "chatKind",c.identity,m.author,m.text,m.attachment_ids AS "attachmentIds",
      d.request_hash AS "requestHash",d.result,d.result_id AS "resultId",
      initial.provider_key AS "initialProviderKey",initial.message_id AS "initialMessageId",
      ARRAY(SELECT DISTINCT routes.account_id::text FROM messaging.conversations routes WHERE
        routes.tenant_id=o.tenant_id AND routes.subject_id=o.subject_id ORDER BY routes.account_id::text) AS "accountIds",
      o.prepared_dispatch AS "committedDispatch"
      FROM messaging.outgoing_outbox o
      JOIN messaging.messages m ON m.tenant_id=o.tenant_id AND m.id=o.message_id
        AND m.subject_id=o.subject_id AND m.account_id=o.account_id
        AND m.conversation_id=o.conversation_id AND m.session_id=o.session_id
        AND m.direction='outbound' AND m.source='local' AND m.history_group_id=o.original_group_id
      JOIN messaging.send_attempts a ON a.tenant_id=o.tenant_id AND a.message_id=m.id
        AND a.id=o.current_attempt_id AND a.id=o.claim_attempt_id
      JOIN messaging.conversations c ON c.tenant_id=o.tenant_id AND c.id=o.conversation_id
        AND c.subject_id=o.subject_id AND c.account_id=o.account_id
      JOIN messaging.dialog_commands d ON d.tenant_id=o.tenant_id AND d.actor_user_id=o.actor_user_id
        AND d.client_key=o.original_command_key AND d.operation='send' AND d.subject_id=o.subject_id
      JOIN messaging.send_attempts initial ON initial.tenant_id=o.tenant_id AND initial.message_id=o.message_id
        AND initial.id::text=d.result->>'initialAttemptId'
      WHERE o.tenant_id=${seed.tenantId}::uuid AND o.id=${seed.outboxId}::uuid
        AND o.lease_expires_at > clock_timestamp()
        AND (a.id=initial.id OR EXISTS(SELECT 1 FROM messaging.dialog_commands retry
          WHERE retry.tenant_id=o.tenant_id AND retry.actor_user_id=o.actor_user_id
          AND retry.subject_id=o.subject_id AND retry.operation='retry' AND retry.result_id=a.id
          AND retry.result->>'kind'='delivery_retry' AND retry.result->>'messageId'=o.message_id::text
          AND retry.result->>'initialAttemptId'=initial.id::text AND retry.result->>'retryAttemptId'=a.id::text))`);
    this.protectedConnection(scope, seed);
    return restoreWorkerRows(result.rows[0], seed);
  }
  bindIssuer(issuer: OriginalSessionReconciliationIssuer): void {
    if (this.issuer) throw new DatabaseUnavailableError();
    this.issuer = issuer;
  }

  async loadReconciliation(
    scope: TransactionScope,
    seed: OutboundWorkerSeed,
  ): Promise<OutboundWorkerRecoveryRows> {
    const rows = await this.load(scope, seed);
    const originalDispatch = reconciliationDispatch(rows);
    const archiveAdmission =
      rows.status === 'unknown' &&
      originalDispatch !== null &&
      matchesCurrentDispatchTarget(rows, originalDispatch)
        ? await this.archiveAdmission(scope, rows, originalDispatch)
        : null;
    return Object.freeze({ ...rows, originalDispatch, archiveAdmission });
  }

  private async archiveAdmission(
    scope: TransactionScope,
    rows: OutboundWorkerRows,
    dispatch: DispatchReadbackRecord,
  ): Promise<OutboundWorkerRecoveryRows['archiveAdmission']> {
    const { claim, seed } = rows;
    const db = this.protectedConnection(scope, seed);
    const result = await db.execute(sql`SELECT r.group_id AS "groupId",
        ${historyTimestamp(sql`m.occurred_at`)} AS "occurredAt"
      FROM messaging.outgoing_outbox o
      JOIN messaging.subjects s ON s.tenant_id=o.tenant_id AND s.id=o.subject_id
      JOIN messaging.responsibilities r ON r.tenant_id=o.tenant_id AND r.subject_id=o.subject_id
        AND r.id=o.session_id AND r.owner_user_id=o.actor_user_id AND r.group_id=o.original_group_id
      JOIN messaging.messages m ON m.tenant_id=o.tenant_id AND m.id=o.message_id
      WHERE o.tenant_id=${seed.tenantId}::uuid AND o.id=${seed.outboxId}::uuid
        AND s.dialog_generation - o.dialog_generation=1 AND r.ended_at<=s.archived_at
        AND o.claim_id=${claim.claimId}::uuid AND o.claim_revision=${claim.claimRevision}
        AND o.lease_expires_at>clock_timestamp()`);
    if (!result.rows[0]) return null;
    const archived = archivedResponsibility.parse(result.rows[0]);
    const [account] = await this.accounts.read(scope, { accountIds: [seed.accountId] });
    this.protectedConnection(scope, seed);
    if (
      account?.accountGeneration !== dispatch.accountGeneration ||
      account.nativeIdentityFingerprint !== dispatch.nativeIdentityFingerprint ||
      account.effectiveCutoff === null ||
      archived.occurredAt === null ||
      archived.occurredAt < account.effectiveCutoff
    )
      return null;
    if (!this.issuer) throw new DatabaseUnavailableError();
    const proof = this.issuer.issue(scope, {
      tenantId: seed.tenantId,
      actorId: seed.actorId,
      subjectId: seed.subjectId,
      accountId: seed.accountId,
      reference: seed.reference,
      sessionId: rows.sessionId,
      groupId: archived.groupId,
      dialogGeneration: rows.dialogGeneration,
      leaseExpiresAt: claim.leaseExpiresAt,
    });
    const fingerprint = createHash('sha256')
      .update(JSON.stringify([dispatch, claim, archived.groupId]))
      .digest('hex');
    return Object.freeze({ proof, fingerprint });
  }

  async bind(scope: TransactionScope, record: DispatchReadbackRecord): Promise<void> {
    const db = this.protectedConnection(scope, record);
    const updated = await db.execute(sql`UPDATE messaging.outgoing_outbox SET
      prepared_dispatch=${JSON.stringify(record)}::jsonb,updated_at=clock_timestamp()
      WHERE tenant_id=${record.tenantId}::uuid AND id=${record.outboxId}::uuid
        AND actor_user_id=${record.actorId}::uuid AND claim_id=${record.claimId}::uuid
        AND claim_revision=${record.claimRevision} AND current_attempt_id=${record.attemptId}::uuid
        AND lease_expires_at>clock_timestamp()
        AND (prepared_dispatch IS NULL OR prepared_dispatch->>'attemptId'<>current_attempt_id::text
          OR (prepared_dispatch->>'payloadFingerprint'=${record.payloadFingerprint}
            AND prepared_dispatch->>'nativeTargetFingerprint'=${record.nativeTargetFingerprint}))
      RETURNING id`);
    if (updated.rows.length !== 1) throw new DatabaseUnavailableError();
    const attempt = await db.execute(sql`UPDATE messaging.send_attempts SET
      native_identity_fingerprint=${record.nativeIdentityFingerprint}
      WHERE tenant_id=${record.tenantId}::uuid AND id=${record.attemptId}::uuid
        AND revision=${record.attemptRevision} AND status='sending' RETURNING id`);
    if (attempt.rows.length !== 1) throw new DatabaseUnavailableError();
    this.protectedConnection(scope, record);
  }
  async defer(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
    reason: string,
  ): Promise<void> {
    await this.settle(scope, record, {
      status: 'queued',
      external: null,
      reason: 'not_initiated:' + reason,
    });
  }
  async finish(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
    outcome: CheckedDispatchOutcome['result'],
  ): Promise<void> {
    await this.settle(scope, record, workerSettlement(outcome));
  }
  private async settle(
    scope: TransactionScope,
    record: DispatchReadbackRecord,
    outcome: WorkerSettlement,
  ): Promise<void> {
    const db = this.protectedConnection(scope, record);
    const { status, external } = outcome;
    const result = await db.execute(sql`WITH owned AS (
      UPDATE messaging.outgoing_outbox o SET next_run_at=CASE WHEN ${status}='accepted' OR (${status}='queued' AND o.initiation_count>=5) THEN 'infinity'::timestamptz
        ELSE clock_timestamp()+interval '5 seconds' END,
        updated_at=clock_timestamp()
      WHERE o.tenant_id=${record.tenantId}::uuid AND o.id=${record.outboxId}::uuid
        AND o.actor_user_id=${record.actorId}::uuid AND o.claim_id=${record.claimId}::uuid
        AND o.claim_revision=${record.claimRevision} AND o.current_attempt_id=${record.attemptId}::uuid
        AND o.lease_expires_at>clock_timestamp()
        AND o.prepared_dispatch=${JSON.stringify(record)}::jsonb RETURNING o.tenant_id,o.message_id
      ), advanced AS (
      UPDATE messaging.send_attempts a SET status=${status},revision=revision+1,
        external_id=COALESCE(${external}::text,a.external_id),
        failure_reason=CASE WHEN ${status}='failed' THEN 'provider_failed' ELSE NULL END,
        retryable=false,updated_at=clock_timestamp()
      FROM owned o WHERE a.tenant_id=o.tenant_id AND a.message_id=o.message_id
        AND a.id=${record.attemptId}::uuid AND a.provider_key=${record.providerKey}::uuid
        AND a.revision=${record.attemptRevision} AND a.status IN ('sending','unknown')
      RETURNING a.tenant_id,a.message_id
      ), updated AS (UPDATE messaging.messages m SET status=${status},external_id=COALESCE(${external}::text,m.external_id),
        error=${status === 'accepted' ? null : JSON.stringify({ code: outcome.reason, retryable: false })}::jsonb,updated_at=clock_timestamp()
      FROM advanced a WHERE m.tenant_id=a.tenant_id AND m.id=a.message_id
        AND m.status IN ('sending','unknown') RETURNING m.id
      ), published AS (INSERT INTO messaging.change_intents(id,tenant_id,subject_id,subject_version,dialog_generation,reason)
        SELECT ${randomUUID()}::uuid,${record.tenantId}::uuid,${record.subjectId}::uuid,${record.subjectVersion},
          ${record.dialogGeneration},'message:worker:'||${status} FROM updated RETURNING id)
      SELECT id FROM updated`);
    this.protectedConnection(scope, record);
    if (result.rows.length !== 1) throw new DatabaseUnavailableError();
  }
}

interface WorkerSettlement {
  readonly status: 'queued' | 'accepted' | 'failed' | 'unknown';
  readonly external: string | null;
  readonly reason: string;
}
function workerSettlement(outcome: CheckedDispatchOutcome['result']): WorkerSettlement {
  if (outcome.kind === 'accepted')
    return { status: 'accepted', external: outcome.externalId, reason: 'provider_accepted' };
  if (outcome.kind === 'unknown')
    return { status: 'unknown', external: null, reason: 'unknown:' + outcome.reason };
  return {
    status:
      outcome.reason === 'permanent' || outcome.reason === 'unsupported' ? 'failed' : 'queued',
    external: null,
    reason: 'proven_not_accepted:' + outcome.reason,
  };
}
