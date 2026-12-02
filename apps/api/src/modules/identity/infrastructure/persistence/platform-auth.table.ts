import { sql } from 'drizzle-orm';
import { bigint, check, customType, index, pgPolicy, timestamp, uuid } from 'drizzle-orm/pg-core';
import { identitySchema } from './memberships.table.js';
const digest = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const selected = sql`principal_id::text = current_setting('messagebox.platform_principal_id', true)
 AND encode(token_hash, 'hex') = current_setting('messagebox.platform_session_sha256', true)`;
const writeSelected = sql`principal_id::text = current_setting('messagebox.platform_principal_id', true)
 AND encode(token_hash, 'hex') = current_setting('messagebox.platform_write_session_sha256', true)`;
export const platformAuthSessions = identitySchema
  .table(
    'platform_auth_sessions',
    {
      id: uuid('id').primaryKey(),
      principalId: uuid('principal_id').notNull(),
      tokenHash: digest('token_hash').notNull().unique(),
      csrfHash: digest('csrf_hash').notNull(),
      credentialRevision: bigint('credential_revision', { mode: 'bigint' }).notNull(),
      authRevision: bigint('auth_revision', { mode: 'bigint' }).notNull(),
      grantRevision: bigint('grant_revision', { mode: 'bigint' }).notNull(),
      rowVersion: bigint('row_version', { mode: 'bigint' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
      expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
      revokedAt: timestamp('revoked_at', { withTimezone: true }),
    },
    (table) => [
      index('platform_auth_sessions_principal').on(table.principalId),
      index('platform_auth_sessions_expiry').on(table.expiresAt),
      check(
        'platform_auth_sessions_hashes',
        sql`octet_length(${table.tokenHash}) = 32 AND octet_length(${table.csrfHash}) = 32`,
      ),
      check(
        'platform_auth_sessions_revisions',
        sql`${table.credentialRevision} >= 1 AND ${table.authRevision} >= 1 AND ${table.grantRevision} >= 1 AND ${table.rowVersion} >= 1`,
      ),
      check(
        'platform_auth_sessions_expiry_bounds',
        sql`${table.expiresAt} > ${table.createdAt} AND ${table.expiresAt} <= ${table.createdAt} + interval '12 hours'`,
      ),
      check(
        'platform_auth_sessions_revocation_time',
        sql`${table.revokedAt} IS NULL OR ${table.revokedAt} >= ${table.createdAt}`,
      ),
      pgPolicy('platform_auth_sessions_lookup', {
        for: 'select',
        using: sql`${selected}
    AND current_setting('messagebox.control_purpose', true) IN ('identity.platform-session.lookup', 'identity.platform-session.current')`,
      }),
      pgPolicy('platform_auth_sessions_write_read', {
        for: 'select',
        using: sql`${writeSelected}
    AND current_setting('messagebox.control_purpose', true) IN ('identity.platform-session.issue', 'identity.platform-session.revoke')`,
      }),
      pgPolicy('platform_auth_sessions_issue', {
        for: 'insert',
        withCheck: sql`${writeSelected}
    AND current_setting('messagebox.control_purpose', true) = 'identity.platform-session.issue'`,
      }),
      pgPolicy('platform_auth_sessions_revoke', {
        for: 'update',
        using: sql`${writeSelected}
    AND current_setting('messagebox.control_purpose', true) = 'identity.platform-session.revoke'`,
        withCheck: sql`${writeSelected} AND current_setting('messagebox.control_purpose', true) = 'identity.platform-session.revoke'`,
      }),
    ],
  )
  .enableRLS();
