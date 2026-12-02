import { sql } from 'drizzle-orm';
import {
  pgSchema,
  uuid,
  text,
  integer,
  timestamp,
  primaryKey,
  uniqueIndex,
  index,
  pgPolicy,
} from 'drizzle-orm/pg-core';

const audit = pgSchema('audit');
const tenant = sql`current_setting('messagebox.tenant_id', true)`;
export const accountLogs = audit
  .table(
    'account_logs',
    {
      id: uuid('id').notNull(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      operation: text('operation').notNull(),
      direction: text('direction').notNull(),
      outcome: text('outcome').notNull(),
      level: text('level').notNull(),
      code: text('code'),
      httpStatus: integer('http_status'),
      dedupeKey: text('dedupe_key'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.tenantId, table.id] }),
      uniqueIndex('account_logs_dedupe_idx').on(table.tenantId, table.accountId, table.dedupeKey),
      index('account_logs_time_idx').on(table.tenantId, table.accountId, table.createdAt, table.id),
      index('account_logs_throttle_idx').on(
        table.tenantId,
        table.accountId,
        table.operation,
        table.code,
        table.createdAt,
      ),
      pgPolicy('account_logs_select', {
        for: 'select',
        using: sql`${table.tenantId}::text = ${tenant}`,
      }),
      pgPolicy('account_logs_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId}::text = ${tenant}`,
      }),
    ],
  )
  .enableRLS();
