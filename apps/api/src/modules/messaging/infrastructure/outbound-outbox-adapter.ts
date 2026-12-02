import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { OutboundOutboxRepository } from '../application/outbound-outbox.js';
import {
  captureOutboundClaim,
  outboundRecoveryAction,
  type OutboundClaim,
  type OutboundClaimRequest,
  type OutboundSelection,
} from '../domain/outbound-outbox.js';

const claimedRow = z.object({
  outboxId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
  messageId: z.uuid(),
  claimId: z.uuid(),
  claimRevision: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  attemptId: z.uuid(),
  attemptRevision: z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  providerKey: z.uuid(),
  claimedAt: z.string(),
  leaseExpiresAt: z.string(),
  initiationCount: z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  status: z.enum(['queued', 'sending', 'unknown']),
});

@Injectable()
export class PostgresOutboundOutbox extends OutboundOutboxRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async claim(scope: TransactionScope, value: OutboundClaimRequest): Promise<OutboundClaim | null> {
    const input = captureOutboundClaim(value);
    const { db, actorId } = this.connection(scope, input);
    const result = await db.execute(sql`
      WITH candidate AS (
        SELECT o.id, a.id AS attempt_id, a.revision, a.provider_key, a.status
        FROM messaging.outgoing_outbox o
        JOIN messaging.send_attempts a ON a.tenant_id=o.tenant_id
          AND a.message_id=o.message_id AND a.id=o.current_attempt_id
        WHERE o.tenant_id=${scope.tenantId}::uuid AND o.actor_user_id=${actorId}::uuid
          AND o.id=${input.outboxId}::uuid AND o.subject_id=${input.subjectId}::uuid
          AND o.account_id=${input.accountId}::uuid AND o.message_id=${input.messageId}::uuid
          AND o.next_run_at <= clock_timestamp()
          AND (o.lease_expires_at IS NULL OR o.lease_expires_at <= clock_timestamp())
          AND EXISTS (SELECT 1 FROM messaging.messages m WHERE m.tenant_id=o.tenant_id
            AND m.id=o.message_id AND m.status IN ('queued','sending','unknown'))
          AND o.claim_revision < 9007199254740991 AND a.status IN ('queued','sending','unknown')
          AND (a.status<>'queued' OR (o.initiation_count<5 AND a.revision<9007199254740990))
        FOR UPDATE OF o SKIP LOCKED
      )
      UPDATE messaging.outgoing_outbox o
      SET claim_id=${input.claimId}::uuid, claim_attempt_id=c.attempt_id,
        claim_revision=o.claim_revision+1, claimed_at=clock_timestamp(),
        lease_expires_at=clock_timestamp()+${input.leaseMilliseconds}*interval '1 millisecond',
        updated_at=clock_timestamp()
      FROM candidate c WHERE o.id=c.id AND o.tenant_id=${scope.tenantId}::uuid
      RETURNING o.id AS "outboxId", o.subject_id AS "subjectId", o.account_id AS "accountId",
        o.message_id AS "messageId", o.claim_id AS "claimId", o.claim_revision AS "claimRevision",
        c.attempt_id AS "attemptId", c.revision AS "attemptRevision", c.provider_key AS "providerKey",
        o.claimed_at::text AS "claimedAt", o.lease_expires_at::text AS "leaseExpiresAt",
        o.initiation_count AS "initiationCount", c.status`);
    this.connection(scope, input);
    if (result.rows.length === 0) return null;
    const row = claimedRow.parse(result.rows[0]);
    const { status, ...claim } = row;
    const action = outboundRecoveryAction(status);
    if (action === null) throw new DatabaseUnavailableError();
    return Object.freeze({ ...claim, action });
  }

  async markSending(scope: TransactionScope, value: OutboundClaim): Promise<boolean> {
    const claim = Object.freeze({ ...value });
    const { db, actorId } = this.connection(scope, claim);
    if (claim.action !== 'authorize_send') return false;
    const result = await db.execute(sql`
      WITH selected AS (
        UPDATE messaging.outgoing_outbox o
        SET initiation_count=initiation_count+1, last_initiated_at=clock_timestamp(),
          updated_at=clock_timestamp()
        WHERE o.tenant_id=${scope.tenantId}::uuid AND o.actor_user_id=${actorId}::uuid
          AND o.id=${claim.outboxId}::uuid AND o.subject_id=${claim.subjectId}::uuid
          AND o.account_id=${claim.accountId}::uuid AND o.message_id=${claim.messageId}::uuid
          AND o.claim_id=${claim.claimId}::uuid AND o.claim_revision=${claim.claimRevision}
          AND o.current_attempt_id=${claim.attemptId}::uuid AND o.claim_attempt_id=o.current_attempt_id
          AND o.lease_expires_at > clock_timestamp() AND o.initiation_count < 5
          AND EXISTS (SELECT 1 FROM messaging.messages m WHERE m.tenant_id=o.tenant_id
            AND m.id=o.message_id AND m.status='queued')
          AND EXISTS (SELECT 1 FROM messaging.send_attempts a WHERE a.tenant_id=o.tenant_id
            AND a.message_id=o.message_id AND a.id=o.current_attempt_id AND a.status='queued'
            AND a.revision=${claim.attemptRevision} AND a.provider_key=${claim.providerKey}::uuid
            AND a.revision < 9007199254740990)
        RETURNING o.tenant_id, o.message_id, o.current_attempt_id
      ), advanced AS (
        UPDATE messaging.send_attempts a SET status='sending', revision=revision+1,
          updated_at=clock_timestamp() FROM selected s
        WHERE a.tenant_id=s.tenant_id AND a.id=s.current_attempt_id AND a.message_id=s.message_id
        RETURNING a.message_id, a.tenant_id
      )
      UPDATE messaging.messages m SET status='sending', updated_at=clock_timestamp()
      FROM advanced a WHERE m.tenant_id=a.tenant_id AND m.id=a.message_id
        AND m.status='queued' RETURNING m.id`);
    this.connection(scope, claim);
    if (result.rows.length > 1) throw new DatabaseUnavailableError();
    return result.rows.length === 1;
  }

  private connection(scope: TransactionScope, selected: OutboundSelection) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    for (const lock of [
      { rank: 20, namespace: 'connections-account', resourceId: selected.accountId },
      { rank: 30, namespace: 'messaging-subject', resourceId: selected.subjectId },
      { rank: 40, namespace: 'messaging-message', resourceId: selected.messageId },
      { rank: 50, namespace: 'messaging-outbox', resourceId: selected.outboxId },
    ] as const)
      this.transactions.assertActive(scope, {
        ...lock,
        tenantId: scope.tenantId,
        mode: lock.rank === 20 ? 'shared' : 'exclusive',
      });
    return { db: this.database.resolve(scope, binding), actorId: binding.actorId };
  }
}
