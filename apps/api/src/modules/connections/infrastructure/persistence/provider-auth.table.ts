import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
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
import type { AuthPhase, ProviderAuthState } from '../../domain/provider-auth.js';
import { providerAccounts } from './provider-accounts.table.js';

const connections = pgSchema('connections');
const tenantPolicy = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;
export const providerAuth = connections
  .table(
    'provider_auth',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      attemptId: uuid('attempt_id').notNull(),
      attemptGeneration: bigint('attempt_generation', { mode: 'number' }).notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }).notNull(),
      configVersion: bigint('config_version', { mode: 'number' }).notNull(),
      stateRevision: bigint('state_revision', { mode: 'number' }).notNull(),
      phase: text('phase').$type<AuthPhase>().notNull(),
      expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }),
      firstConnectedAt: timestamp('first_connected_at', { withTimezone: true, mode: 'string' }),
      storeReference: uuid('store_reference'),
      storeRevision: bigint('store_revision', { mode: 'number' }).notNull(),
      credentialsConfigured: boolean('credentials_configured').notNull(),
      safeError: text('safe_error').$type<ProviderAuthState['safeError']>(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('provider_auth_tenant_account_unique').on(table.tenantId, table.accountId),
      foreignKey({
        columns: [table.tenantId, table.accountId],
        foreignColumns: [providerAccounts.tenantId, providerAccounts.id],
        name: 'provider_auth_account_fk',
      }).onDelete('restrict'),
      index('provider_auth_account_idx').on(table.accountId),
      check(
        'provider_auth_phase',
        sql`${table.phase} IN ('idle','credentials_required','waiting_qr',
    'waiting_code','waiting_password','confirming','expired','connected','error','uncertain')`,
      ),
      check(
        'provider_auth_revisions',
        sql`${table.stateRevision} BETWEEN 0 AND 9007199254740991
    AND ${table.attemptGeneration} BETWEEN 0 AND 9007199254740991
    AND ${table.accountGeneration} BETWEEN 0 AND 9007199254740991
    AND ${table.configVersion} BETWEEN 0 AND 9007199254740991
    AND ${table.storeRevision} BETWEEN 0 AND 9007199254740991`,
      ),
      check(
        'provider_auth_connected_store',
        sql`${table.phase} <> 'connected' OR
    (${table.storeReference} IS NOT NULL AND ${table.firstConnectedAt} IS NOT NULL)`,
      ),
      check(
        'provider_auth_error',
        sql`${table.safeError} IS NULL OR ${table.safeError} IN
    ('provider_unavailable','store_unavailable','outcome_unknown')`,
      ),
      check(
        'provider_auth_finite_dates',
        sql`(${table.expiresAt} IS NULL OR isfinite(${table.expiresAt}))
    AND (${table.firstConnectedAt} IS NULL OR isfinite(${table.firstConnectedAt}))`,
      ),
      pgPolicy('provider_auth_tenant_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('provider_auth_tenant_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('provider_auth_tenant_update', {
        for: 'update',
        using: tenantPolicy,
        withCheck: tenantPolicy,
      }),
    ],
  )
  .enableRLS();
