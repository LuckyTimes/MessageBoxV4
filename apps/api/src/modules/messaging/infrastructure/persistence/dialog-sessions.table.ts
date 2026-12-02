import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { subjects } from './subjects.table.js';

export const responsibilities = pgSchema('messaging')
  .table(
    'responsibilities',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      ownerUserId: uuid('owner_user_id').notNull(),
      startedByUserId: uuid('started_by_user_id'),
      endedByUserId: uuid('ended_by_user_id'),
      groupId: uuid('group_id').notNull(),
      startedAt: timestamp('started_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      endedAt: timestamp('ended_at', { withTimezone: true, mode: 'string' }),
      closeReason: text('close_reason'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('responsibilities_tenant_id_unique').on(table.tenantId, table.id),
      unique('responsibilities_tenant_subject_id_unique').on(
        table.tenantId,
        table.subjectId,
        table.id,
      ),
      foreignKey({
        name: 'responsibilities_subject_tenant_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      uniqueIndex('responsibilities_one_active')
        .on(table.tenantId, table.subjectId)
        .where(sql`${table.endedAt} is null`),
      index('responsibilities_subject_history_idx').on(
        table.tenantId,
        table.subjectId,
        table.startedAt,
        table.id,
      ),
      index('responsibilities_owner_idx').on(table.tenantId, table.ownerUserId),
      index('responsibilities_group_idx').on(table.tenantId, table.groupId),
      index('responsibilities_started_by_idx').on(table.tenantId, table.startedByUserId),
      index('responsibilities_ended_by_idx').on(table.tenantId, table.endedByUserId),
      check(
        'responsibilities_boundary_valid',
        sql`(${table.endedAt} is null and ${table.closeReason} is null and ${table.endedByUserId} is null)
      or (${table.endedAt} is not null and ${table.closeReason} is not null and ${table.endedAt} >= ${table.startedAt})`,
      ),
      pgPolicy('responsibilities_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('responsibilities_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('responsibilities_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
