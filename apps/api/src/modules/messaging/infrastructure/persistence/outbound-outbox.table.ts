import { sql } from 'drizzle-orm';
import {
  bigint,
  jsonb,
  check,
  index,
  timestamp,
  uuid,
  type PgTableExtraConfigValue,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

export const outboundClaimColumns = {
  preparedDispatch: jsonb('prepared_dispatch').$type<unknown>(),
  nextRunAt: timestamp('next_run_at', { withTimezone: true, mode: 'string' })
    .notNull()
    .defaultNow(),
  claimId: uuid('claim_id'),
  claimAttemptId: uuid('claim_attempt_id'),
  claimRevision: bigint('claim_revision', { mode: 'number' }).notNull().default(0),
  claimedAt: timestamp('claimed_at', { withTimezone: true, mode: 'string' }),
  leaseExpiresAt: timestamp('lease_expires_at', { withTimezone: true, mode: 'string' }),
  initiationCount: bigint('initiation_count', { mode: 'number' }).notNull().default(0),
  lastInitiatedAt: timestamp('last_initiated_at', { withTimezone: true, mode: 'string' }),
};
interface ClaimColumns {
  readonly tenantId: AnyPgColumn;
  readonly claimId: AnyPgColumn;
  readonly claimAttemptId: AnyPgColumn;
  readonly claimRevision: AnyPgColumn;
  readonly claimedAt: AnyPgColumn;
  readonly leaseExpiresAt: AnyPgColumn;
  readonly initiationCount: AnyPgColumn;
  readonly lastInitiatedAt: AnyPgColumn;
}
export function outboundClaimConstraints(table: ClaimColumns): PgTableExtraConfigValue[] {
  return [
    index('outgoing_outbox_claim_expiry_idx').on(table.tenantId, table.leaseExpiresAt),
    check(
      'outgoing_outbox_claim_counters_valid',
      sql`
      ${table.claimRevision} between 0 and 9007199254740991 and
      ${table.initiationCount} between 0 and 9007199254740991`,
    ),
    check(
      'outgoing_outbox_claim_valid',
      sql`
      (${table.claimId} is null and ${table.claimAttemptId} is null and
        ${table.claimedAt} is null and ${table.leaseExpiresAt} is null and ${table.claimRevision} = 0) or
      (${table.claimId} is not null and ${table.claimAttemptId} is not null and
        ${table.claimedAt} is not null and ${table.leaseExpiresAt} > ${table.claimedAt} and
        ${table.leaseExpiresAt} is not null and ${table.claimRevision} > 0)`,
    ),
    check(
      'outgoing_outbox_initiation_valid',
      sql`
      (${table.initiationCount} = 0 and ${table.lastInitiatedAt} is null) or
      (${table.initiationCount} > 0 and ${table.lastInitiatedAt} is not null)`,
    ),
  ];
}
