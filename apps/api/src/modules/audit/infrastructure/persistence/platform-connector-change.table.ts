import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  pgPolicy,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const platformConnectorChanges = pgSchema('audit')
  .table(
    'platform_connector_changes',
    {
      provider: text('provider').notNull(),
      connectorId: text('connector_id').notNull(),
      configVersion: bigint('config_version', { mode: 'number' }).notNull(),
      actorId: uuid('actor_id').notNull(),
      correlationId: uuid('correlation_id').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (row) => [
      primaryKey({ columns: [row.provider, row.connectorId, row.configVersion] }),
      check(
        'platform_connector_change_provider',
        sql`${row.provider} IN ('telegram', 'whatsapp', 'max')`,
      ),
      check(
        'platform_connector_change_id',
        sql`${row.connectorId} ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$'`,
      ),
      check(
        'platform_connector_change_version',
        sql`${row.configVersion} BETWEEN 1 AND 9007199254740991`,
      ),
      pgPolicy('platform_connector_change_insert', {
        for: 'insert',
        withCheck: sql`current_setting('messagebox.control_purpose', true) = 'audit.platform-connector.changed'
        AND nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
        AND ${row.provider} = current_setting('messagebox.platform_connector_provider', true)
        AND ${row.connectorId} = current_setting('messagebox.platform_connector_id', true)
        AND ${row.actorId}::text = current_setting('messagebox.platform_principal_id', true)`,
      }),
    ],
  )
  .enableRLS();
