import { sql } from 'drizzle-orm';
import { pgSchema, uuid, text, integer, timestamp, check, pgPolicy } from 'drizzle-orm/pg-core';

const audit = pgSchema('audit');
export const platformSecurityFailures = audit
  .table(
    'platform_security_failures',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id'),
      actorId: uuid('actor_id'),
      action: text('action').notNull(),
      reason: text('reason').notNull(),
      httpStatus: integer('http_status').notNull(),
      correlationId: uuid('correlation_id').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      check(
        'platform_security_unknown_identity',
        sql`${table.tenantId} IS NULL AND ${table.actorId} IS NULL`,
      ),
      check(
        'platform_security_action',
        sql`${table.action} IN ('authentication_denied','sso_denied','embed_denied')`,
      ),
      check(
        'platform_security_reason_status',
        sql`(${table.reason} IN ('AUTHENTICATION_REQUIRED','SESSION_UNAVAILABLE') AND ${table.httpStatus} = 401) OR (${table.reason} = 'ACCESS_DENIED' AND ${table.httpStatus} = 403) OR (${table.reason} = 'LAUNCH_UNAVAILABLE' AND ${table.httpStatus} = 410 AND ${table.action} <> 'authentication_denied') OR (${table.reason} = 'RATE_LIMITED' AND ${table.httpStatus} = 429)`,
      ),
      pgPolicy('platform_security_insert', {
        for: 'insert',
        withCheck: sql`current_setting('messagebox.control_purpose', true) = 'platform-security-denial-v1' AND ${table.tenantId} IS NULL AND ${table.actorId} IS NULL`,
      }),
    ],
  )
  .enableRLS();
