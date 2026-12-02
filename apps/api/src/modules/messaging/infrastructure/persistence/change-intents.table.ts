import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { subjects } from './subjects.table.js';

// Private producer facts; realtime delivery and observation are separate owning state.
export const messagingChangeIntents = pgSchema('messaging')
  .table(
    'change_intents',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      subjectVersion: bigint('subject_version', { mode: 'number' }).notNull(),
      dialogGeneration: bigint('dialog_generation', { mode: 'number' }).notNull(),
      reason: text('reason').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('messaging_change_intents_tenant_id_unique').on(table.tenantId, table.id),
      foreignKey({
        name: 'messaging_change_intents_subject_tenant_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      index('messaging_change_intents_subject_idx').on(
        table.tenantId,
        table.subjectId,
        table.subjectVersion,
      ),
      check(
        'messaging_change_intents_version_valid',
        sql`${table.subjectVersion} between 0 and 9007199254740991`,
      ),
      check(
        'messaging_change_intents_generation_valid',
        sql`${table.dialogGeneration} between 0 and 9007199254740991`,
      ),
      check('messaging_change_intents_reason_valid', sql`length(${table.reason}) > 0`),
      pgPolicy('messaging_change_intents_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('messaging_change_intents_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
