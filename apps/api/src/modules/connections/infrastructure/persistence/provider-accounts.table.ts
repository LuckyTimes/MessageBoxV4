import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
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
import type { NativeAccountBinding } from '../../domain/provider-accounts.js';

const connections = pgSchema('connections');
const tenantPolicy = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;
export const providerAccounts = connections
  .table(
    'accounts',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      provider: text('provider').$type<'telegram' | 'whatsapp' | 'max'>().notNull(),
      name: text('name').notNull(),
      enabled: boolean('enabled').notNull(),
      archived: boolean('archived').notNull(),
      resourceRevision: bigint('resource_revision', { mode: 'number' }).notNull().default(1),
      configVersion: bigint('config_version', { mode: 'number' }).notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }).notNull(),
      nativeBinding: jsonb('native_binding').$type<NativeAccountBinding>(),
      nativeConnected: boolean('native_connected'),
      acceptMessagesAfter: timestamp('accept_messages_after', {
        withTimezone: true,
        mode: 'string',
        precision: 6,
      }),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('accounts_tenant_id_unique').on(table.tenantId, table.id),
      index('accounts_tenant_state_idx').on(table.tenantId, table.archived, table.id),
      check('accounts_provider', sql`${table.provider} IN ('telegram','whatsapp','max')`),
      check('accounts_config_version', sql`${table.configVersion} BETWEEN 0 AND 9007199254740991`),
      check('accounts_generation', sql`${table.accountGeneration} BETWEEN 0 AND 9007199254740991`),
      check('accounts_resource_revision', sql`${table.resourceRevision} BETWEEN 1 AND 9007199254740991`),
      check('accounts_archive_disabled', sql`NOT ${table.archived} OR NOT ${table.enabled}`),
      check('accounts_name', sql`length(${table.name}) > 0`),
      check(
        'accounts_cutoff_finite',
        sql`${table.acceptMessagesAfter} is null or isfinite(${table.acceptMessagesAfter})`,
      ),
      check(
        'accounts_native_observation_bound',
        sql`${table.nativeConnected} IS DISTINCT FROM true OR ${table.nativeBinding} IS NOT NULL`,
      ),
      pgPolicy('accounts_tenant_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('accounts_tenant_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('accounts_tenant_update', {
        for: 'update',
        using: tenantPolicy,
        withCheck: tenantPolicy,
      }),
    ],
  )
  .enableRLS();
export const providerStopIntents = connections
  .table(
    'stop_intents',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }).notNull(),
      reason: text('reason').$type<'disable' | 'archive'>().notNull(),
      state: text('state').$type<'pending' | 'unsupported' | 'unknown' | 'completed'>().notNull(),
      nativeBinding: jsonb('native_binding').$type<NativeAccountBinding>(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('stop_intents_generation_reason_unique').on(
        table.tenantId,
        table.accountId,
        table.accountGeneration,
        table.reason,
      ),
      foreignKey({
        columns: [table.tenantId, table.accountId],
        foreignColumns: [providerAccounts.tenantId, providerAccounts.id],
        name: 'stop_intents_own_account_fk',
      }).onDelete('restrict'),
      index('stop_intents_account_idx').on(table.tenantId, table.accountId),
      index('stop_intents_pending_idx').on(table.tenantId, table.state, table.id),
      check(
        'stop_intents_generation',
        sql`${table.accountGeneration} BETWEEN 0 AND 9007199254740991`,
      ),
      check('stop_intents_reason', sql`${table.reason} IN ('disable','archive')`),
      check(
        'stop_intents_state',
        sql`${table.state} IN ('pending','unsupported','unknown','completed')`,
      ),
      pgPolicy('stop_intents_tenant_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('stop_intents_tenant_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('stop_intents_tenant_update', {
        for: 'update',
        using: tenantPolicy,
        withCheck: tenantPolicy,
      }),
    ],
  )
  .enableRLS();
