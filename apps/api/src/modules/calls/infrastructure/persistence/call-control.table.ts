import { sql } from 'drizzle-orm';
import {
  pgSchema,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  index,
  uniqueIndex,
  primaryKey,
  pgPolicy,
} from 'drizzle-orm/pg-core';
import type { CallRecord } from '../../domain/call-control.js';

const calls = pgSchema('calls');
export const liveCalls = calls
  .table(
    'live_calls',
    {
      id: uuid('id').notNull(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      revision: integer('revision').notNull(),
      state: text('state').notNull(),
      record: jsonb('record').$type<CallRecord>().notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.tenantId, table.id] }),
      index('live_calls_subject_idx').on(table.tenantId, table.subjectId),
      uniqueIndex('live_calls_account_reservation')
        .on(table.tenantId, table.accountId)
        .where(sql`${table.state} not in ('ended','failed')`),
      pgPolicy('live_calls_tenant', {
        for: 'all',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
export const callCommands = calls
  .table(
    'control_commands',
    {
      tenantId: uuid('tenant_id').notNull(),
      actorId: uuid('actor_id').notNull(),
      key: text('key').notNull(),
      fingerprint: text('fingerprint').notNull(),
      callId: uuid('call_id').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.tenantId, table.actorId, table.key] }),
      index('control_commands_call_idx').on(table.tenantId, table.callId),
      pgPolicy('control_commands_tenant', {
        for: 'all',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
