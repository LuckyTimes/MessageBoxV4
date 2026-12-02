import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgPolicy,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { DialogCommandResult } from '../../domain/dialog-command.js';
import { subjects } from './subjects.table.js';

// One Messaging ledger across operations. No expiry: purge must preserve key semantics.
export const dialogCommands = pgSchema('messaging')
  .table(
    'dialog_commands',
    {
      tenantId: uuid('tenant_id').notNull(),
      actorUserId: uuid('actor_user_id').notNull(),
      clientKey: text('client_key').notNull(),
      operation: text('operation').notNull(),
      requestHash: text('request_hash').notNull(),
      subjectId: uuid('subject_id').notNull(),
      resultId: uuid('result_id').notNull(),
      result: jsonb('result').$type<DialogCommandResult>().notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      primaryKey({
        name: 'dialog_commands_actor_key_pk',
        columns: [table.tenantId, table.actorUserId, table.clientKey],
      }),
      foreignKey({
        name: 'dialog_commands_subject_tenant_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      index('dialog_commands_subject_idx').on(table.tenantId, table.subjectId),
      index('dialog_commands_result_idx').on(table.tenantId, table.resultId),
      index('dialog_commands_group_idx').on(
        table.tenantId,
        sql`(${table.result}->>'currentGroupId')`,
      ),
      check('dialog_commands_key_nonempty', sql`length(${table.clientKey}) > 0`),
      check('dialog_commands_operation_nonempty', sql`length(${table.operation}) > 0`),
      check('dialog_commands_hash_valid', sql`${table.requestHash} ~ '^[0-9a-f]{64}$'`),
      pgPolicy('dialog_commands_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('dialog_commands_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
