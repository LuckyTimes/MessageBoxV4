import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const subjects = pgSchema('messaging')
  .table(
    'subjects',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      kind: text('kind', { enum: ['contact', 'conversation'] }).notNull(),
      displayName: text('display_name').notNull(),
      currentGroupId: uuid('current_group_id'),
      version: bigint('version', { mode: 'number' }).notNull().default(0),
      assignmentVersion: bigint('assignment_version', { mode: 'number' }).notNull().default(0),
      dialogGeneration: bigint('dialog_generation', { mode: 'number' }).notNull().default(0),
      archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'string' }),
      requiresSendAcknowledgement: boolean('requires_send_acknowledgement')
        .notNull()
        .default(false),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('subjects_tenant_id_unique').on(table.tenantId, table.id),
      index('subjects_tenant_name_id_idx').on(table.tenantId, table.displayName, table.id),
      index('subjects_tenant_group_idx').on(table.tenantId, table.currentGroupId),
      check('subjects_kind_valid', sql`${table.kind} in ('contact', 'conversation')`),
      check('subjects_version_valid', sql`${table.version} between 0 and 9007199254740991`),
      check(
        'subjects_assignment_version_valid',
        sql`${table.assignmentVersion} between 0 and 9007199254740991`,
      ),
      check(
        'subjects_dialog_generation_valid',
        sql`${table.dialogGeneration} between 0 and 9007199254740991`,
      ),
      pgPolicy('subjects_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('subjects_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('subjects_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
