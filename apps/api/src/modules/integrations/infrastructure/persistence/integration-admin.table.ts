import { sql } from 'drizzle-orm';
import {
  pgSchema,
  uuid,
  text,
  boolean,
  bigint,
  jsonb,
  timestamp,
  unique,
  index,
  foreignKey,
  check,
  pgPolicy,
} from 'drizzle-orm/pg-core';
import type { IntegrationConfig } from '../../domain/integration-admin.js';
const integrations = pgSchema('integrations');
const tenantPolicy = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;
export const integrationConfigurations = integrations
  .table(
    'configurations',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      config: jsonb('config').$type<IntegrationConfig>().notNull(),
      enabled: boolean('enabled').notNull(),
      deleted: boolean('deleted').notNull().default(false),
      revision: bigint('revision', { mode: 'number' }).notNull(),
      tokenHash: text('token_hash').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('configurations_tenant_id_unique').on(table.tenantId, table.id),
      index('configurations_tenant_catalog_idx').on(table.tenantId, table.deleted, table.id),
      check('configurations_revision', sql`${table.revision} BETWEEN 1 AND 9007199254740990`),
      check('configurations_hash', sql`${table.tokenHash} ~ '^[a-f0-9]{64}$'`),
      check('configurations_deleted_disabled', sql`NOT ${table.deleted} OR NOT ${table.enabled}`),
      pgPolicy('configurations_service_candidate', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose',true) = 'integrations.service.lookup' AND tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND token_hash = current_setting('messagebox.lookup_credential_sha256',true)`,
      }),
      pgPolicy('configurations_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('configurations_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('configurations_update', {
        for: 'update',
        using: tenantPolicy,
        withCheck: tenantPolicy,
      }),
    ],
  )
  .enableRLS();
export const integrationMappings = integrations
  .table(
    'mappings',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      integrationId: uuid('integration_id').notNull(),
      subject: text('subject').notNull(),
      userId: uuid('user_id').notNull(),
      enabled: boolean('enabled').notNull(),
      deleted: boolean('deleted').notNull().default(false),
      revision: bigint('revision', { mode: 'number' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('mappings_tenant_subject_unique').on(
        table.tenantId,
        table.integrationId,
        table.subject,
      ),
      index('mappings_tenant_catalog_idx').on(table.tenantId, table.integrationId, table.id),
      index('mappings_tenant_user_idx').on(table.tenantId, table.userId),
      foreignKey({
        columns: [table.tenantId, table.integrationId],
        foreignColumns: [integrationConfigurations.tenantId, integrationConfigurations.id],
        name: 'mappings_own_integration_fk',
      }).onDelete('restrict'),
      check('mappings_revision', sql`${table.revision} BETWEEN 1 AND 9007199254740990`),
      check('mappings_subject', sql`length(${table.subject}) BETWEEN 1 AND 512`),
      check('mappings_deleted_disabled', sql`NOT ${table.deleted} OR NOT ${table.enabled}`),
      pgPolicy('mappings_service_candidate', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose',true) = 'integrations.service.lookup' AND tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND EXISTS (SELECT 1 FROM integrations.configurations c WHERE c.tenant_id = mappings.tenant_id AND c.id = mappings.integration_id AND c.token_hash = current_setting('messagebox.lookup_credential_sha256',true) AND c.enabled AND NOT c.deleted)`,
      }),
      pgPolicy('mappings_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('mappings_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('mappings_update', { for: 'update', using: tenantPolicy, withCheck: tenantPolicy }),
    ],
  )
  .enableRLS();

export const integrationChangeIntents = integrations
  .table(
    'change_intents',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      integrationId: uuid('integration_id').notNull(),
      actorId: uuid('actor_id').notNull(),
      targetKind: text('target_kind', { enum: ['session', 'lineage', 'external'] }),
      targetKey: text('target_key'),
      revision: bigint('revision', { mode: 'number' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('integration_intents_tenant_event').on(table.tenantId, table.id),
      index('integration_intents_pending').on(table.tenantId, table.createdAt, table.id),
      index('integration_intents_integration').on(table.tenantId, table.integrationId),
      index('integration_intents_actor').on(table.tenantId, table.actorId),
      check(
        'integration_privacy_target',
        sql`(${table.targetKind} is null and ${table.targetKey} is null) or
        (${table.targetKind} is not null and ${table.targetKey} is not null and
         ((${table.targetKind} in ('session','lineage') and ${table.targetKey} ~ '^[0-9a-f-]{36}$') or
          (${table.targetKind}='external' and ${table.targetKey} ~ '^[0-9a-f]{64}$')))`,
      ),
      check('integration_intents_revision', sql`${table.revision} BETWEEN 1 AND 9007199254740990`),
      pgPolicy('integration_intents_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('integration_intents_insert', { for: 'insert', withCheck: tenantPolicy }),
    ],
  )
  .enableRLS();
export const integrationIntentReceipts = integrations
  .table(
    'change_intent_receipts',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      eventId: uuid('event_id').notNull(),
      consumer: text('consumer').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('integration_receipt_delivery').on(table.tenantId, table.eventId, table.consumer),
      foreignKey({
        columns: [table.tenantId, table.eventId],
        foreignColumns: [integrationChangeIntents.tenantId, integrationChangeIntents.id],
        name: 'integration_receipt_event_fk',
      }),
      check('integration_receipt_consumer', sql`${table.consumer} = 'realtime'`),
      pgPolicy('integration_receipts_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('integration_receipts_insert', { for: 'insert', withCheck: tenantPolicy }),
    ],
  )
  .enableRLS();
