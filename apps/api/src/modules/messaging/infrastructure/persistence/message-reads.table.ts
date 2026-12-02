import { sql } from 'drizzle-orm';
import {
  bigint,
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
import { responsibilities } from './dialog-sessions.table.js';
import { messages } from './messages.table.js';

export const messageReads = pgSchema('messaging')
  .table(
    'message_reads',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      sessionId: uuid('session_id').notNull(),
      readerId: uuid('reader_id').notNull(),
      messageId: uuid('message_id').notNull(),
      readAt: timestamp('read_at', { withTimezone: true, mode: 'string', precision: 6 })
        .notNull()
        .defaultNow(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('message_reads_exact_unique').on(
        table.tenantId,
        table.sessionId,
        table.readerId,
        table.messageId,
      ),
      foreignKey({
        name: 'message_reads_session_tenant_fk',
        columns: [table.tenantId, table.sessionId],
        foreignColumns: [responsibilities.tenantId, responsibilities.id],
      }).onDelete('cascade'),
      foreignKey({
        name: 'message_reads_message_tenant_fk',
        columns: [table.tenantId, table.messageId],
        foreignColumns: [messages.tenantId, messages.id],
      }).onDelete('cascade'),
      index('message_reads_message_idx').on(table.tenantId, table.messageId),
      index('message_reads_reader_idx').on(table.tenantId, table.readerId),
      pgPolicy('message_reads_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('message_reads_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();

/** Telegram native outgoing ranges; separate from local receipts and send status. */
export const providerReadWatermarks = pgSchema('messaging')
  .table(
    'provider_read_watermarks',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      externalConversationId: text('external_conversation_id').notNull(),
      maxMessageId: bigint('max_message_id', { mode: 'number' }).notNull(),
      boundaryEpoch: bigint('boundary_epoch', { mode: 'number' }),
      nativeIdentityFingerprint: text('native_identity_fingerprint'),
      observedAt: timestamp('observed_at', {
        withTimezone: true,
        mode: 'string',
        precision: 6,
      }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('provider_read_watermarks_peer_unique').on(
        table.tenantId,
        table.accountId,
        table.externalConversationId,
      ),
      check(
        'provider_read_watermarks_provenance_valid',
        sql`(${table.boundaryEpoch} is null and ${table.nativeIdentityFingerprint} is null) or
          (${table.boundaryEpoch} is not null and ${table.boundaryEpoch} between 0 and 9007199254740991
           and ${table.nativeIdentityFingerprint} is not null
           and ${table.nativeIdentityFingerprint} ~ '^[0-9a-f]{64}$')`,
      ),
      check(
        'provider_read_watermarks_message_bound',
        sql`${table.maxMessageId} between 1 and 2147483647`,
      ),
      check(
        'provider_read_watermarks_peer_bound',
        sql`${table.externalConversationId} ~ '^[1-9][0-9]{0,18}$' and (length(${table.externalConversationId}) < 19 or ${table.externalConversationId} collate "C" <= '9223372036854775807')`,
      ),
      pgPolicy('provider_read_watermarks_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('provider_read_watermarks_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('provider_read_watermarks_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
