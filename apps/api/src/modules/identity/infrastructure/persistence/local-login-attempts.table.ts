import { sql } from 'drizzle-orm';
import { check, customType, index, integer, pgPolicy, timestamp } from 'drizzle-orm/pg-core';
import { identitySchema } from './memberships.table.js';
const digest = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const selected = sql`current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.reserve'
 AND encode(bucket_digest, 'hex') = current_setting('messagebox.login_bucket_sha256', true)`;
const maintenance = sql`current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.maintenance'`;
export const localLoginAttempts = identitySchema
  .table(
    'local_login_attempts',
    {
      bucketDigest: digest('bucket_digest').primaryKey(),
      attempts: integer('attempts').notNull(),
      windowStarted: timestamp('window_started', { withTimezone: true }).notNull(),
    },
    (table) => [
      check('local_login_attempt_digest', sql`octet_length(${table.bucketDigest}) = 32`),
      check('local_login_attempt_count', sql`${table.attempts} BETWEEN 1 AND 16`),
      index('local_login_attempt_expiry').on(table.windowStarted),
      pgPolicy('local_login_attempt_read', {
        for: 'select',
        using: sql`${selected} OR ${maintenance}`,
      }),
      pgPolicy('local_login_attempt_insert', { for: 'insert', withCheck: selected }),
      pgPolicy('local_login_attempt_update', {
        for: 'update',
        using: selected,
        withCheck: selected,
      }),
      pgPolicy('local_login_attempt_cleanup', {
        for: 'delete',
        using: sql`${maintenance} AND ${table.windowStarted} < clock_timestamp() - interval '15 minutes'`,
      }),
    ],
  )
  .enableRLS();
