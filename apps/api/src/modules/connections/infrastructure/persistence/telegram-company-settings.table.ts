import { sql } from 'drizzle-orm';
import { check, integer, pgPolicy, pgSchema, timestamp, uuid } from 'drizzle-orm/pg-core';

const connections = pgSchema('connections');
const tenantPolicy = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;

export const telegramCompanySettings = connections
  .table(
    'telegram_company_settings',
    {
      tenantId: uuid('tenant_id').primaryKey(),
      apiId: integer('api_id').notNull(),
      configVersion: uuid('config_version').notNull(),
      storeReference: uuid('store_reference').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      check('telegram_company_settings_api_id_positive', sql`${table.apiId} > 0`),
      pgPolicy('telegram_company_settings_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('telegram_company_settings_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('telegram_company_settings_update', {
        for: 'update',
        using: tenantPolicy,
        withCheck: tenantPolicy,
      }),
    ],
  )
  .enableRLS();
