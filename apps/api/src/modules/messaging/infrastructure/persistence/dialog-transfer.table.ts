import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  pgPolicy,
  pgSchema,
  primaryKey,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { subjects } from './subjects.table.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';

export const transferReplyAccounts = pgSchema('messaging')
  .table(
    'transfer_reply_accounts',
    {
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      assignmentVersion: bigint('assignment_version', { mode: 'number' }).notNull(),
      conversationId: uuid('conversation_id').notNull(),
      accountId: uuid('account_id').notNull(),
    },
    (table) => [
      primaryKey({
        name: 'transfer_reply_accounts_pk',
        columns: [table.tenantId, table.subjectId, table.assignmentVersion, table.conversationId],
      }),
      foreignKey({
        name: 'transfer_reply_accounts_subject_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      foreignKey({
        name: 'transfer_reply_accounts_route_fk',
        columns: [table.tenantId, table.conversationId, table.accountId],
        foreignColumns: [conversations.tenantId, conversations.id, conversations.accountId],
      }).onDelete('restrict'),
      check(
        'transfer_reply_accounts_assignment_valid',
        sql`${table.assignmentVersion} between 0 and 9007199254740991`,
      ),
      pgPolicy('transfer_reply_accounts_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('transfer_reply_accounts_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();

export const channelConsents = pgSchema('messaging')
  .table(
    'channel_consents',
    {
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      actorUserId: uuid('actor_user_id').notNull(),
      consentId: uuid('consent_id').notNull(),
      authorityStamp: text('authority_stamp').notNull(),
      consentVersion: bigint('consent_version', { mode: 'number' }).notNull(),
      expectedAssignmentVersion: bigint('assignment_version', { mode: 'number' }).notNull(),
      expectedGeneration: bigint('dialog_generation', { mode: 'number' }).notNull(),
      expectedSessionId: uuid('session_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      accountId: uuid('account_id').notNull(),
    },
    (table) => [
      primaryKey({
        name: 'channel_consents_actor_subject_pk',
        columns: [table.tenantId, table.subjectId, table.actorUserId],
      }),
      foreignKey({
        name: 'channel_consents_subject_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      foreignKey({
        name: 'channel_consents_route_fk',
        columns: [table.tenantId, table.conversationId, table.accountId],
        foreignColumns: [conversations.tenantId, conversations.id, conversations.accountId],
      }).onDelete('restrict'),
      foreignKey({
        name: 'channel_consents_session_fk',
        columns: [table.tenantId, table.expectedSessionId],
        foreignColumns: [responsibilities.tenantId, responsibilities.id],
      }).onDelete('restrict'),
      check(
        'channel_consents_authority_stamp_valid',
        sql`${table.authorityStamp} ~ '^[0-9a-f]{64}$'`,
      ),
      check(
        'channel_consents_version_valid',
        sql`${table.consentVersion} between 1 and 9007199254740991`,
      ),
      check(
        'channel_consents_assignment_valid',
        sql`${table.expectedAssignmentVersion} between 0 and 9007199254740991`,
      ),
      check(
        'channel_consents_generation_valid',
        sql`${table.expectedGeneration} between 0 and 9007199254740991`,
      ),
      pgPolicy('channel_consents_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('channel_consents_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('channel_consents_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
