import { sql } from 'drizzle-orm';
import {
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
import type { CreationEvidence } from '../../application/inbound-creation.repository.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { subjects } from './subjects.table.js';

export const messages = pgSchema('messaging')
  .table(
    'messages',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      accountId: uuid('account_id').notNull(),
      externalId: text('external_id'),
      creationEvidence: jsonb('creation_evidence').$type<CreationEvidence>(),
      sessionId: uuid('session_id'),
      historyGroupId: uuid('history_group_id'),
      direction: text('direction', { enum: ['inbound', 'outbound'] }).notNull(),
      source: text('source').notNull(),
      // Source payloads remain private and require a validated projection before disclosure.
      author: jsonb('author').$type<unknown>().notNull(),
      sender: jsonb('sender').$type<unknown>(),
      content: jsonb('content').$type<unknown>(),
      // Canonical references require an actual same-transaction Media staging receipt.
      attachmentIds: uuid('attachment_ids')
        .array()
        .notNull()
        .default(sql`'{}'::uuid[]`),
      attachmentBindingProof: jsonb('attachment_binding_proof').$type<unknown>(),
      occurredAt: timestamp('occurred_at', {
        withTimezone: true,
        mode: 'string',
        precision: 6,
      })
        .notNull()
        .defaultNow(),
      text: text('text'),
      // Inbound/history rows can have no delivery status; NULL is not queued/accepted.
      status: text('status'),
      error: jsonb('error').$type<unknown>(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('messages_tenant_id_unique').on(table.tenantId, table.id),
      unique('messages_tenant_provider_identity_unique').on(
        table.tenantId,
        table.accountId,
        table.conversationId,
        table.externalId,
      ),
      foreignKey({
        name: 'messages_subject_tenant_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      foreignKey({
        name: 'messages_conversation_account_tenant_fk',
        columns: [table.tenantId, table.conversationId, table.accountId],
        foreignColumns: [conversations.tenantId, conversations.id, conversations.accountId],
      }).onDelete('restrict'),
      // Bind preserves historical sessions attached to a different subject.
      foreignKey({
        name: 'messages_session_tenant_fk',
        columns: [table.tenantId, table.sessionId],
        foreignColumns: [responsibilities.tenantId, responsibilities.id],
      }).onDelete('restrict'),
      index('messages_subject_time_idx').on(
        table.tenantId,
        table.subjectId,
        table.occurredAt,
        table.id,
      ),
      index('messages_conversation_idx').on(table.tenantId, table.conversationId),
      index('messages_session_idx').on(table.tenantId, table.sessionId),
      index('messages_history_group_idx').on(table.tenantId, table.historyGroupId),
      check('messages_direction_valid', sql`${table.direction} in ('inbound', 'outbound')`),
      pgPolicy('messages_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('messages_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('messages_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
