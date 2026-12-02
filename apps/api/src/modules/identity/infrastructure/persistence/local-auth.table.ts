import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  customType,
  foreignKey,
  index,
  pgPolicy,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { identityMemberships, identitySchema } from './memberships.table.js';

const digest = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const tenantPredicate = sql`tenant_id::text = current_setting('messagebox.tenant_id', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;

const sessionPolicies = [
  pgPolicy('local_auth_sessions_lookup', {
    for: 'select',
    using: sql`current_setting('messagebox.control_purpose', true) = 'identity.session.lookup'
          AND tenant_id::text = current_setting('messagebox.lookup_tenant_id', true)
          AND encode(token_hash, 'hex') = current_setting('messagebox.lookup_credential_sha256', true)`,
  }),
  pgPolicy('local_auth_sessions_tenant', {
    for: 'select',
    using: tenantPredicate,
  }),
  pgPolicy('local_auth_sessions_activate', {
    for: 'insert',
    withCheck: sql`${tenantPredicate}
          AND current_setting('messagebox.session_action', true) = 'activate'
          AND encode(token_hash, 'hex') = current_setting('messagebox.session_write_sha256', true)`,
  }),
  pgPolicy('local_auth_sessions_revoke', {
    for: 'update',
    using: sql`${tenantPredicate} AND (
          (current_setting('messagebox.session_action', true) = 'activate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_predecessor_sha256', true))
          OR (current_setting('messagebox.session_action', true) = 'terminate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_write_sha256', true)))`,
    withCheck: sql`${tenantPredicate} AND (
          (current_setting('messagebox.session_action', true) = 'activate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_predecessor_sha256', true))
          OR (current_setting('messagebox.session_action', true) = 'terminate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_write_sha256', true)))`,
  }),
];

// Authenticated sessions only. Anonymous bootstrap never writes this tenant table.
export const localAuthSessions = identitySchema
  .table(
    'local_auth_sessions',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      userId: uuid('user_id').notNull(),
      membershipId: uuid('membership_id').notNull(),
      tokenHash: digest('token_hash').notNull(),
      csrfHash: digest('csrf_hash').notNull(),
      credentialRevision: bigint('credential_revision', { mode: 'bigint' }).notNull(),
      authRevision: bigint('auth_revision', { mode: 'bigint' }).notNull(),
      membershipRevision: bigint('membership_revision', { mode: 'bigint' }).notNull(),
      rowVersion: bigint('row_version', { mode: 'bigint' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
      expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
      revokedAt: timestamp('revoked_at', { withTimezone: true }),
    },
    (table) => [
      unique('local_auth_sessions_tenant_hash').on(table.tenantId, table.tokenHash),
      foreignKey({
        columns: [table.tenantId, table.membershipId, table.userId],
        foreignColumns: [
          identityMemberships.tenantId,
          identityMemberships.id,
          identityMemberships.userId,
        ],
        name: 'local_auth_sessions_membership',
      }),
      index('local_auth_sessions_tenant_user').on(table.tenantId, table.userId),
      index('local_auth_sessions_membership_idx').on(
        table.tenantId,
        table.membershipId,
        table.userId,
      ),
      index('local_auth_sessions_expiry').on(table.expiresAt),
      check(
        'local_auth_sessions_hash_lengths',
        sql`octet_length(${table.tokenHash}) = 32 AND octet_length(${table.csrfHash}) = 32`,
      ),
      check(
        'local_auth_sessions_revisions',
        sql`${table.credentialRevision} >= 1 AND ${table.authRevision} >= 1 AND ${table.membershipRevision} >= 1 AND ${table.rowVersion} >= 1`,
      ),
      check(
        'local_auth_sessions_expiry_bounds',
        sql`${table.expiresAt} > ${table.createdAt} AND ${table.expiresAt} <= ${table.createdAt} + interval '12 hours'`,
      ),
      check(
        'local_auth_sessions_revocation_time',
        sql`${table.revokedAt} IS NULL OR ${table.revokedAt} >= ${table.createdAt}`,
      ),
      ...sessionPolicies,
    ],
  )
  .enableRLS();
