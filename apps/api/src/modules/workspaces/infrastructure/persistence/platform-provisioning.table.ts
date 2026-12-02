import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

const workspacesSchema = pgSchema('workspaces');

export const platformProvisioningTable = workspacesSchema
  .table(
    'provisioning_intents',
    {
      id: uuid('id').primaryKey(),
      deploymentId: text('deployment_id').notNull(),
      platformPrincipalId: uuid('platform_principal_id').notNull(),
      intentKey: text('intent_key').notNull(),
      tenantId: uuid('tenant_id').notNull().unique(),
      ownerId: uuid('owner_id').notNull().unique(),
      fingerprintKeyId: text('fingerprint_key_id').notNull(),
      fingerprintDigest: text('fingerprint_digest').notNull(),
      state: text('state').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => {
      const selector = sql`${table.deploymentId} = current_setting('messagebox.provisioning_deployment_id',true)
AND ${table.platformPrincipalId}::text = current_setting('messagebox.provisioning_actor_id',true)
AND ${table.intentKey} = current_setting('messagebox.provisioning_intent_key',true)`;
      return [
        unique('provisioning_intents_actor_key').on(
          table.deploymentId,
          table.platformPrincipalId,
          table.intentKey,
        ),
        index('provisioning_intents_actor_idx').on(table.platformPrincipalId),
        check('provisioning_intents_state', sql`${table.state} IN ('reserved','completed')`),
        check(
          'provisioning_intents_deployment_length',
          sql`length(${table.deploymentId}) BETWEEN 1 AND 128`,
        ),
        check('provisioning_intents_key_length', sql`length(${table.intentKey}) BETWEEN 1 AND 128`),
        check(
          'provisioning_intents_fingerprint_key',
          sql`${table.fingerprintKeyId} ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$'`,
        ),
        check(
          'provisioning_intents_fingerprint_digest',
          sql`${table.fingerprintDigest} ~ '^[A-Za-z0-9_-]{43}$'`,
        ),
        pgPolicy('provisioning_intents_select', {
          for: 'select',
          using: sql`${selector} AND current_setting('messagebox.control_purpose',true)
IN ('workspaces.provisioning.reserve','workspaces.provisioning.apply','workspaces.provisioning.replay')`,
        }),
        pgPolicy('provisioning_intents_insert', {
          for: 'insert',
          withCheck: sql`${selector} AND ${table.state} = 'reserved'
AND current_setting('messagebox.control_purpose',true) = 'workspaces.provisioning.reserve'`,
        }),
        pgPolicy('provisioning_intents_complete', {
          for: 'update',
          using: sql`${selector} AND ${table.state} = 'reserved'
AND current_setting('messagebox.control_purpose',true) = 'workspaces.provisioning.apply'`,
          withCheck: sql`${selector} AND ${table.state} = 'completed'
AND current_setting('messagebox.control_purpose',true) = 'workspaces.provisioning.apply'`,
        }),
      ];
    },
  )
  .enableRLS();
