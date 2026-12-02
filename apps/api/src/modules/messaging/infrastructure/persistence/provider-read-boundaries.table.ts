import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
// Durable peer state has no cascading route/account/subject foreign keys.

export const providerReadBoundaries = pgSchema('messaging')
  .table(
    'provider_read_boundaries',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      externalConversationId: text('external_conversation_id').notNull(),
      epoch: bigint('epoch', { mode: 'number' }).notNull(),
      blocked: boolean('blocked').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('provider_read_boundaries_peer_unique').on(
        table.tenantId,
        table.accountId,
        table.externalConversationId,
      ),
      check(
        'provider_read_boundaries_epoch_valid',
        sql`${table.epoch} between 1 and 9007199254740991`,
      ),
      check(
        'provider_read_boundaries_peer_valid',
        sql`${table.externalConversationId} ~ '^[1-9][0-9]{0,18}$' and (length(${table.externalConversationId}) < 19 or ${table.externalConversationId} collate "C" <= '9223372036854775807')`,
      ),
      pgPolicy('provider_read_boundaries_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('provider_read_boundaries_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('provider_read_boundaries_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();

export const providerReadChangeIntents = pgSchema('messaging')
  .table(
    'provider_read_change_intents',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      externalConversationId: text('external_conversation_id').notNull(),
      boundaryEpoch: bigint('boundary_epoch', { mode: 'number' }).notNull(),
      nativeIdentityFingerprint: text('native_identity_fingerprint').notNull(),
      maxMessageId: bigint('max_message_id', { mode: 'number' }).notNull(),
      observedAt: timestamp('observed_at', {
        withTimezone: true,
        mode: 'string',
        precision: 6,
      }).notNull(),
      reason: text('reason').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      index('provider_read_change_intents_pending_idx').on(
        table.tenantId,
        table.createdAt,
        table.id,
      ),
      check(
        'provider_read_change_intents_epoch_valid',
        sql`${table.boundaryEpoch} between 0 and 9007199254740991`,
      ),
      check(
        'provider_read_change_intents_identity_valid',
        sql`${table.nativeIdentityFingerprint} ~ '^[0-9a-f]{64}$'`,
      ),
      check(
        'provider_read_change_intents_message_valid',
        sql`${table.maxMessageId} between 1 and 2147483647`,
      ),
      check(
        'provider_read_change_intents_reason_valid',
        sql`${table.reason} = 'provider_read_advanced'`,
      ),
      check(
        'provider_read_change_intents_peer_valid',
        sql`${table.externalConversationId} ~ '^[1-9][0-9]{0,18}$' and (length(${table.externalConversationId}) < 19 or ${table.externalConversationId} collate "C" <= '9223372036854775807')`,
      ),
      pgPolicy('provider_read_change_intents_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('provider_read_change_intents_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();

export const providerReadBoundaryCommands = pgSchema('messaging')
  .table(
    'provider_read_boundary_commands',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      externalConversationId: text('external_conversation_id').notNull(),
      commandId: uuid('command_id').notNull(),
      actorId: uuid('actor_id').notNull(),
      commandDigest: text('command_digest').notNull(),
      operation: text('operation').notNull(),
      appliedEpoch: bigint('applied_epoch', { mode: 'number' }).notNull(),
      appliedBlocked: boolean('applied_blocked').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('provider_read_boundary_commands_key_unique').on(
        table.tenantId,
        table.accountId,
        table.externalConversationId,
        table.commandId,
      ),
      check(
        'provider_read_boundary_commands_epoch_valid',
        sql`${table.appliedEpoch} between 1 and 9007199254740991`,
      ),
      check(
        'provider_read_boundary_commands_digest_valid',
        sql`${table.commandDigest} ~ '^[0-9a-f]{64}$'`,
      ),
      check(
        'provider_read_boundary_commands_operation_valid',
        sql`(${table.operation} = 'block' and ${table.appliedBlocked}) or (${table.operation} = 'reopen' and not ${table.appliedBlocked})`,
      ),
      check(
        'provider_read_boundary_commands_peer_valid',
        sql`${table.externalConversationId} ~ '^[1-9][0-9]{0,18}$' and (length(${table.externalConversationId}) < 19 or ${table.externalConversationId} collate "C" <= '9223372036854775807')`,
      ),
      pgPolicy('provider_read_boundary_commands_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('provider_read_boundary_commands_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
