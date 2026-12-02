import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { subjects } from './subjects.table.js';

export const conversations = pgSchema('messaging')
  .table(
    'conversations',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      accountId: uuid('account_id').notNull(),
      externalId: text('external_id').notNull(),
      // Provider identity is preserved; a consuming boundary must validate its shape.
      identity: jsonb('identity').$type<unknown>().notNull(),
      kind: text('kind', { enum: ['direct', 'group', 'channel', 'unknown'] })
        .notNull()
        .default('unknown'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('conversations_tenant_id_unique').on(table.tenantId, table.id),
      unique('conversations_tenant_id_account_unique').on(
        table.tenantId,
        table.id,
        table.accountId,
      ),
      unique('conversations_call_route_unique').on(
        table.tenantId,
        table.id,
        table.accountId,
        table.subjectId,
      ),
      unique('conversations_tenant_account_external_unique').on(
        table.tenantId,
        table.accountId,
        table.externalId,
      ),
      foreignKey({
        name: 'conversations_subject_tenant_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      index('conversations_tenant_subject_id_idx').on(table.tenantId, table.subjectId, table.id),
      index('conversations_tenant_account_id_idx').on(table.tenantId, table.accountId, table.id),
      check(
        'conversations_kind_valid',
        sql`${table.kind} in ('direct', 'group', 'channel', 'unknown')`,
      ),
      pgPolicy('conversations_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('conversations_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('conversations_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
