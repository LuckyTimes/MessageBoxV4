import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  pgPolicy,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import {
  legacyAccountLogCodes,
  legacyAccountLogDedupe,
  legacyAccountLogDirections,
  legacyAccountLogLevels,
  legacyAccountLogOperations,
  legacyAccountLogOutcomes,
} from '../../domain/legacy-account-log.js';

const audit = pgSchema('audit');
const tenant = sql`current_setting('messagebox.tenant_id', true)`;
const literals = (values: readonly string[]) =>
  sql.raw(values.map((value) => "'" + value + "'").join(', '));

const classifierCheck = (column: AnyPgColumn, values: readonly string[]) =>
  check('legacy_account_logs_' + column.name + '_check', sql`${column} IN (${literals(values)})`);

export const legacyAccountLogs = audit
  .table(
    'legacy_account_logs',
    {
      sourceDatabaseId: uuid('source_database_id').notNull(),
      sourceLogId: bigint('source_log_id', { mode: 'bigint' }).notNull(),
      sourceCompanyId: uuid('source_company_id').notNull(),
      sourceAccountId: uuid('source_account_id').notNull(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      occurredAt: timestamp('occurred_at', {
        withTimezone: true,
        precision: 6,
        mode: 'string',
      }).notNull(),
      level: text('level', { enum: legacyAccountLogLevels }).notNull(),
      operation: text('operation', { enum: legacyAccountLogOperations }).notNull(),
      direction: text('direction', { enum: legacyAccountLogDirections }).notNull(),
      outcome: text('outcome', { enum: legacyAccountLogOutcomes }).notNull(),
      code: text('code', { enum: legacyAccountLogCodes }),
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
      // V3's bigint PK is global within a database lineage, including across tenant remaps.
      primaryKey({ columns: [table.sourceDatabaseId, table.sourceLogId] }),
      uniqueIndex('legacy_account_logs_source_dedupe_idx').on(
        table.sourceDatabaseId,
        table.sourceAccountId,
        table.dedupeKey,
      ),
      index('legacy_account_logs_source_page_idx').on(
        table.tenantId,
        table.accountId,
        table.sourceDatabaseId,
        table.sourceCompanyId,
        table.sourceAccountId,
        table.occurredAt.desc(),
        table.sourceLogId.desc(),
      ),
      classifierCheck(table.level, legacyAccountLogLevels),
      classifierCheck(table.operation, legacyAccountLogOperations),
      classifierCheck(table.direction, legacyAccountLogDirections),
      classifierCheck(table.outcome, legacyAccountLogOutcomes),
      classifierCheck(table.code, legacyAccountLogCodes),
      check('legacy_account_logs_http_check', sql`${table.httpStatus} BETWEEN 100 AND 599`),
      check(
        'legacy_account_logs_dedupe_check',
        sql`${table.dedupeKey} ~ ${literals([legacyAccountLogDedupe])}`,
      ),
      pgPolicy('legacy_account_logs_select', {
        for: 'select',
        to: 'mb4_runtime',
        using: sql`${table.tenantId}::text = ${tenant}`,
      }),
      pgPolicy('legacy_account_logs_insert', {
        for: 'insert',
        to: 'mb4_runtime',
        withCheck: sql`${table.tenantId}::text = ${tenant}`,
      }),
    ],
  )
  .enableRLS();
