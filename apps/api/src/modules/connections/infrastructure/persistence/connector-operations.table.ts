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

const keyScope = sql`nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
  AND provider = current_setting('messagebox.platform_connector_provider', true)
  AND connector_id = current_setting('messagebox.platform_connector_id', true)`;
const controlScope = sql`${keyScope}
  AND current_setting('messagebox.control_purpose', true) = 'connections.connector-configuration'
  AND nullif(current_setting('messagebox.platform_principal_id', true), '') IS NOT NULL`;
const actorScope = sql`${controlScope}
  AND changed_by::text = current_setting('messagebox.platform_principal_id', true)`;
const runtimeScope = sql`${keyScope}
  AND current_setting('messagebox.control_purpose', true) = 'connections.connector.runtime'
  AND nullif(current_setting('messagebox.platform_principal_id', true), '') IS NULL`;

export const platformConnectorConfigurations = pgSchema('connections')
  .table(
    'platform_connector_configurations',
    {
      provider: text('provider').notNull(),
      connectorId: text('connector_id').notNull(),
      selectionDigest: text('selection_digest').notNull(),
      configVersion: bigint('config_version', { mode: 'number' }).notNull(),
      changedBy: uuid('changed_by').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (row) => [
      primaryKey({ columns: [row.provider, row.connectorId] }),
      check('platform_connector_provider', sql`${row.provider} IN ('telegram', 'whatsapp', 'max')`),
      check(
        'platform_connector_id',
        sql`${row.connectorId} ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$'`,
      ),
      check('platform_connector_selection', sql`${row.selectionDigest} ~ '^[0-9a-f]{64}$'`),
      check('platform_connector_version', sql`${row.configVersion} BETWEEN 1 AND 9007199254740991`),
      pgPolicy('platform_connector_read', {
        for: 'select',
        using: sql`(${controlScope}) OR (${runtimeScope})`,
      }),
      pgPolicy('platform_connector_insert', { for: 'insert', withCheck: actorScope }),
      pgPolicy('platform_connector_update', {
        for: 'update',
        using: controlScope,
        withCheck: actorScope,
      }),
    ],
  )
  .enableRLS();
