import { sql } from 'drizzle-orm';
import { check, customType, index, pgPolicy, timestamp } from 'drizzle-orm/pg-core';
import { identitySchema } from './memberships.table.js';
const digest = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const selected = sql`encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true)`;
const control = sql`current_setting('messagebox.control_purpose', true) = 'identity.bootstrap.allocate'`;
const restore = sql`current_setting('messagebox.control_purpose', true) = 'identity.bootstrap.restore'`;
const activation = sql`coalesce(current_setting('messagebox.control_purpose', true), '') = ''
  AND coalesce(current_setting('messagebox.tenant_id', true), '') <> ''`;
const platformRead = sql`current_setting('messagebox.control_purpose', true) IN ('identity.platform-bootstrap.current', 'identity.platform-bootstrap.consume')`;
const platformConsume = sql`current_setting('messagebox.control_purpose', true) = 'identity.platform-bootstrap.consume'`;
const platformPolicies = [
  pgPolicy('local_auth_bootstrap_platform_read', {
    for: 'select',
    using: sql`${selected} AND ${platformRead}`,
  }),
  pgPolicy('local_auth_bootstrap_platform_consume', {
    for: 'update',
    using: sql`${selected} AND ${platformConsume}`,
    withCheck: sql`${selected} AND ${platformConsume}`,
  }),
];
export const localAuthBootstraps = identitySchema
  .table(
    'local_auth_bootstraps',
    {
      tokenHash: digest('token_hash').primaryKey(),
      csrfHash: digest('csrf_hash').notNull(),
      ipDigest: digest('ip_digest').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
      expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
      consumedAt: timestamp('consumed_at', { withTimezone: true }),
    },
    (table) => [
      check(
        'local_auth_bootstrap_hashes',
        sql`octet_length(${table.tokenHash}) = 32
    AND octet_length(${table.csrfHash}) = 32 AND octet_length(${table.ipDigest}) = 32`,
      ),
      check(
        'local_auth_bootstrap_expiry',
        sql`${table.expiresAt} = ${table.createdAt} + interval '15 minutes'`,
      ),
      check(
        'local_auth_bootstrap_consumed',
        sql`${table.consumedAt} IS NULL OR ${table.consumedAt} >= ${table.createdAt}`,
      ),
      index('local_auth_bootstrap_ip').on(table.ipDigest, table.createdAt),
      index('local_auth_bootstrap_expiry_idx').on(table.expiresAt),
      pgPolicy('local_auth_bootstrap_read', {
        for: 'select',
        using: sql`${control} OR (${selected} AND (${restore} OR ${activation}))`,
      }),
      pgPolicy('local_auth_bootstrap_insert', {
        for: 'insert',
        withCheck: sql`${control} AND ${selected}
    AND encode(ip_digest, 'hex') = current_setting('messagebox.bootstrap_ip_sha256', true)`,
      }),
      pgPolicy('local_auth_bootstrap_consume', {
        for: 'update',
        using: sql`${selected} AND ${activation}`,
        withCheck: sql`${selected} AND ${activation}`,
      }),
      pgPolicy('local_auth_bootstrap_cleanup', {
        for: 'delete',
        using: sql`${control} AND ${table.expiresAt} <= clock_timestamp()`,
      }),
      ...platformPolicies,
    ],
  )
  .enableRLS();
