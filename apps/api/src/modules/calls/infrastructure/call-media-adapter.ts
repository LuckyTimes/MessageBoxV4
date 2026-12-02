import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { CallMediaStore } from '../application/call-media.js';
import { CallDeniedError, CallUnavailableError } from '../domain/call-control.js';
import {
  sameCallMediaBinding,
  sameCallMediaTarget,
  type CallMediaBinding,
  type CallMediaState,
  type CallMediaTarget,
  type CallMediaWrite,
} from '../domain/call-media.js';
import { callMediaEpochs } from './persistence/call-media.table.js';

@Injectable()
export class PostgresCallMediaStore extends CallMediaStore {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async find(scope: TransactionScope, target: CallMediaTarget): Promise<CallMediaState | null> {
    const rows = await this.connection(scope, target)
      .select()
      .from(callMediaEpochs)
      .where(epochKey(target))
      .limit(1);
    return rows[0] ? readState(rows[0], target) : null;
  }

  async compareAndSet(scope: TransactionScope, write: CallMediaWrite): Promise<boolean> {
    const { previous, next } = write;
    const connection = this.connection(scope, next.target);
    if (!isTransitionAllowed(write)) return false;
    const values = stateValues(next);
    const before = stateValues(previous);
    const deadline = liveDeadline(write);
    const { tenantId, accountId, subjectId, conversationId, callId, transportEpoch } = next.target;

    // A new key is uncontended under T20/T30. On conflict PostgreSQL locks the row
    // before evaluating the update predicate, including clock_timestamp().
    const result = await connection.execute(sql`
      insert into ${callMediaEpochs} as epoch
        (tenant_id, account_id, subject_id, conversation_id, call_id, transport_epoch,
         kind, binding, call_revision, ticket_digest, lease_id, expires_at)
      select ${tenantId}::uuid, ${accountId}::uuid, ${subjectId}::uuid, ${conversationId}::uuid,
             ${callId}::uuid, ${transportEpoch}, ${values.kind}, ${values.binding}::jsonb,
             ${values.revision}::integer, ${values.digest}, ${values.leaseId}::uuid,
             ${values.expiresAt}::timestamptz
      where case when ${previous === null} then ${deadline}
        else exists (select 1 from ${callMediaEpochs} where ${epochKey(next.target)}) end
      on conflict (tenant_id, account_id, subject_id, conversation_id, call_id, transport_epoch)
      do update set kind = excluded.kind, binding = excluded.binding,
        call_revision = excluded.call_revision, ticket_digest = excluded.ticket_digest,
        lease_id = excluded.lease_id, expires_at = excluded.expires_at, updated_at = clock_timestamp()
      where ${previous !== null} and
        (epoch.kind, epoch.binding, epoch.call_revision, epoch.ticket_digest, epoch.lease_id, epoch.expires_at)
        is not distinct from
        (${before.kind}::text, ${before.binding}::jsonb, ${before.revision}::integer,
         ${before.digest}::text, ${before.leaseId}::uuid, ${before.expiresAt}::timestamptz)
        and ${deadline}
      returning 1
    `);
    return result.rows.length === 1;
  }

  private connection(scope: TransactionScope, target: CallMediaTarget) {
    const { tenantId, accountId, subjectId } = target;
    if (scope.tenantId !== tenantId) throw new CallDeniedError();
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId,
      resourceId: tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 20,
      namespace: 'connections-account',
      tenantId,
      resourceId: accountId,
      mode: 'exclusive',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId,
      resourceId: subjectId,
      mode: 'exclusive',
    });
    return this.database.resolve(scope, binding);
  }
}

function epochKey(target: CallMediaTarget) {
  return and(
    eq(callMediaEpochs.tenantId, target.tenantId),
    eq(callMediaEpochs.accountId, target.accountId),
    eq(callMediaEpochs.subjectId, target.subjectId),
    eq(callMediaEpochs.conversationId, target.conversationId),
    eq(callMediaEpochs.callId, target.callId),
    eq(callMediaEpochs.transportEpoch, target.transportEpoch),
  );
}

type LiveState = Exclude<CallMediaState, { kind: 'closed' }>;

function isTransitionAllowed({ previous, next, validUntil }: CallMediaWrite): boolean {
  if (previous?.kind === 'closed') return false;
  if (previous !== null && !sameCallMediaTarget(previous.target, next.target)) return false;
  if (next.kind === 'closed') return validUntil === undefined || isTimestamp(validUntil);
  if (!hasLiveCutoff(next, validUntil)) return false;
  if (previous === null) return next.kind === 'ticket' && /^[0-9a-f]{64}$/.test(next.digest);
  return replacesLiveState(previous, next);
}

function hasLiveCutoff(state: LiveState, validUntil: number | undefined): boolean {
  return (
    validUntil !== undefined &&
    isTimestamp(validUntil) &&
    isTimestamp(state.expiresAt) &&
    state.binding.owner.tenantId === state.target.tenantId
  );
}

function replacesLiveState(previous: LiveState, next: LiveState): boolean {
  return (
    next.kind === 'lease' &&
    previous.callRevision === next.callRevision &&
    sameCallMediaBinding(previous.binding, next.binding) &&
    (previous.kind === 'ticket' || previous.leaseId === next.leaseId)
  );
}

function isTimestamp(value: number): boolean {
  return Number.isSafeInteger(value) && Number.isFinite(new Date(value).getTime());
}

function liveDeadline({ previous, next, validUntil }: CallMediaWrite) {
  if (next.kind === 'closed' && validUntil === undefined) return sql`true`;
  const cutoff = Math.min(
    validUntil ?? Infinity,
    next.kind === 'closed' ? Infinity : next.expiresAt,
    previous === null || previous.kind === 'closed' || next.kind === 'closed'
      ? Infinity
      : previous.expiresAt,
  );
  return sql`clock_timestamp() < ${new Date(cutoff).toISOString()}::timestamptz`;
}

function stateValues(state: CallMediaState | null) {
  const empty = { binding: null, revision: null, digest: null, leaseId: null, expiresAt: null };
  if (state === null) return { kind: null, ...empty };
  if (state.kind === 'closed') return { kind: state.kind, ...empty };
  return {
    kind: state.kind,
    binding: encodeBinding(state.binding),
    revision: state.callRevision,
    digest: state.kind === 'ticket' ? state.digest : null,
    leaseId: state.kind === 'lease' ? state.leaseId : null,
    expiresAt: new Date(state.expiresAt).toISOString(),
  };
}

function encodeBinding({ owner, provider, direction, leaseGeneration, origin }: CallMediaBinding) {
  const {
    tenantId,
    actorId,
    authKind,
    loginSessionHash,
    clientInstanceId,
    authorityStamp,
    sessionId,
    assignmentVersion,
    dialogGeneration,
    accountGeneration,
  } = owner;
  return JSON.stringify({
    owner: {
      tenantId,
      actorId,
      authKind,
      loginSessionHash,
      clientInstanceId,
      authorityStamp,
      sessionId,
      assignmentVersion,
      dialogGeneration,
      accountGeneration,
    },
    provider,
    direction,
    leaseGeneration,
    origin,
  } satisfies CallMediaBinding);
}

function readState(
  row: typeof callMediaEpochs.$inferSelect,
  target: CallMediaTarget,
): CallMediaState {
  if (row.kind === 'closed') return { kind: 'closed', target };
  if (row.binding === null || row.expiresAt === null || row.callRevision === null)
    throw new CallUnavailableError();
  const live = {
    target,
    binding: row.binding,
    expiresAt: row.expiresAt.getTime(),
    callRevision: row.callRevision,
  };
  if (row.kind === 'ticket' && row.ticketDigest !== null)
    return { ...live, kind: 'ticket', digest: row.ticketDigest };
  if (row.kind === 'lease' && row.leaseId !== null)
    return { ...live, kind: 'lease', leaseId: row.leaseId };
  throw new CallUnavailableError();
}
