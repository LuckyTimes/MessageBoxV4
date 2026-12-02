import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  index,
  pgPolicy,
  pgSchema,
  primaryKey,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { conversations } from './conversations.table.js';
import { messages } from './messages.table.js';
import { subjects } from './subjects.table.js';

const messaging = pgSchema('messaging');

export const dialogPurgeBoundaries = messaging
  .table(
    'dialog_purge_boundaries',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      previousGeneration: bigint('previous_generation', { mode: 'number' }).notNull(),
      dialogGeneration: bigint('dialog_generation', { mode: 'number' }).notNull(),
      subjectVersion: bigint('subject_version', { mode: 'number' }).notNull(),
      confirmationVersion: text('confirmation_version').notNull(),
      routeVersion: text('route_version').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('dialog_purge_boundaries_tenant_id_unique').on(table.tenantId, table.id),
      unique('dialog_purge_boundaries_subject_generation_unique').on(
        table.tenantId,
        table.subjectId,
        table.dialogGeneration,
      ),
      foreignKey({
        name: 'dialog_purge_boundaries_subject_fk',
        columns: [table.tenantId, table.subjectId],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      check(
        'dialog_purge_boundaries_generation_valid',
        sql`${table.dialogGeneration} = ${table.previousGeneration} + 1
        and ${table.previousGeneration} >= 0 and ${table.dialogGeneration} <= 9007199254740991`,
      ),
      check(
        'dialog_purge_boundaries_version_valid',
        sql`${table.subjectVersion} between 1 and 9007199254740991
      and ${table.confirmationVersion} ~ '^[0-9a-f]{64}$' and ${table.routeVersion} ~ '^[0-9a-f]{64}$'`,
      ),
      pgPolicy('dialog_purge_boundaries_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('dialog_purge_boundaries_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();

export const dialogPurgeTombstones = messaging
  .table(
    'dialog_purge_tombstones',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      boundaryId: uuid('boundary_id').notNull(),
      accountId: uuid('account_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      kind: text('kind', { enum: ['message', 'call'] }).notNull(),
      identityId: uuid('identity_id').notNull(),
      externalId: text('external_id'),
      nativeGeneration: uuid('native_generation'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      uniqueIndex('dialog_purge_tombstones_message_unique')
        .on(table.tenantId, table.boundaryId, table.identityId)
        .where(sql`${table.kind} = 'message'`),
      uniqueIndex('dialog_purge_tombstones_call_unique')
        .on(
          table.tenantId,
          table.boundaryId,
          table.accountId,
          table.nativeGeneration,
          table.identityId,
        )
        .where(sql`${table.kind} = 'call'`),
      foreignKey({
        name: 'dialog_purge_tombstones_boundary_fk',
        columns: [table.tenantId, table.boundaryId],
        foreignColumns: [dialogPurgeBoundaries.tenantId, dialogPurgeBoundaries.id],
      }).onDelete('restrict'),
      foreignKey({
        name: 'dialog_purge_tombstones_conversation_fk',
        columns: [table.tenantId, table.conversationId, table.accountId],
        foreignColumns: [conversations.tenantId, conversations.id, conversations.accountId],
      }).onDelete('restrict'),
      index('dialog_purge_tombstones_message_local_idx')
        .on(table.tenantId, table.accountId, table.conversationId, table.identityId)
        .where(sql`${table.kind} = 'message'`),
      index('dialog_purge_tombstones_message_provider_idx')
        .on(table.tenantId, table.accountId, table.conversationId, table.externalId)
        .where(sql`${table.kind} = 'message' and ${table.externalId} is not null`),
      index('dialog_purge_tombstones_call_idx')
        .on(table.tenantId, table.accountId, table.nativeGeneration, table.identityId)
        .where(sql`${table.kind} = 'call'`),
      check(
        'dialog_purge_tombstones_identity_valid',
        sql`
      (${table.kind} = 'message' and ${table.nativeGeneration} is null
        and (${table.externalId} is null or length(${table.externalId}) between 1 and 1024))
      or (${table.kind} = 'call' and ${table.nativeGeneration} is not null and ${table.externalId} is null)`,
      ),
      pgPolicy('dialog_purge_tombstones_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('dialog_purge_tombstones_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();

const tenant = sql`nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
const b = dialogPurgeBoundaries;
const s = subjects;
const c = conversations;

function activeBoundary(boundary: AnyPgColumn, account: AnyPgColumn, conversation: AnyPgColumn) {
  return sql`
    SELECT 1 FROM ${b}
    INNER JOIN ${s} ON ${s.tenantId} = ${b.tenantId} AND ${s.id} = ${b.subjectId}
    INNER JOIN ${c} ON ${c.tenantId} = ${s.tenantId} AND ${c.subjectId} = ${s.id}
    WHERE ${b.tenantId} = ${tenant} AND ${b.id} = ${boundary}
      AND ${s.archivedAt} IS NOT NULL AND ${s.dialogGeneration} = ${b.dialogGeneration}
      AND ${s.version} = ${b.subjectVersion} AND ${c.kind} = 'direct'
      AND ${c.id} = ${conversation} AND ${c.accountId} = ${account}`;
}

export const dialogPurgeRoutes = pgSchema('messaging')
  .table(
    'dialog_purge_routes',
    {
      tenantId: uuid('tenant_id').notNull(),
      boundaryId: uuid('boundary_id').notNull(),
      accountId: uuid('account_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
    },
    (table) => [
      primaryKey({
        name: 'dialog_purge_routes_pk',
        columns: [table.tenantId, table.boundaryId, table.accountId, table.conversationId],
      }),
      foreignKey({
        name: 'dialog_purge_routes_boundary_fk',
        columns: [table.tenantId, table.boundaryId],
        foreignColumns: [b.tenantId, b.id],
      }).onDelete('restrict'),
      foreignKey({
        name: 'dialog_purge_routes_conversation_fk',
        columns: [table.tenantId, table.conversationId, table.accountId],
        foreignColumns: [c.tenantId, c.id, c.accountId],
      }).onDelete('restrict'),
      index('dialog_purge_routes_lookup_idx').on(
        table.tenantId,
        table.accountId,
        table.conversationId,
      ),
      pgPolicy('dialog_purge_routes_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = ${tenant}`,
      }),
      pgPolicy('dialog_purge_routes_stage_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = ${tenant}
          AND EXISTS (${activeBoundary(table.boundaryId, table.accountId, table.conversationId)})`,
      }),
    ],
  )
  .enableRLS();

const t = dialogPurgeTombstones;
const r = dialogPurgeRoutes;
export const messagesPurgeDelete = pgPolicy('messages_d13_purge_delete', {
  for: 'delete',
  to: 'mb4_runtime',
  using: sql`${messages.tenantId} = ${tenant} AND EXISTS (
    SELECT 1 FROM ${t}
    INNER JOIN ${r} ON ${r.tenantId} = ${t.tenantId} AND ${r.boundaryId} = ${t.boundaryId}
      AND ${r.accountId} = ${t.accountId} AND ${r.conversationId} = ${t.conversationId}
    WHERE ${t.tenantId} = ${messages.tenantId} AND ${t.kind} = 'message'
      AND ${t.accountId} = ${messages.accountId} AND ${t.conversationId} = ${messages.conversationId}
      AND ${t.identityId} = ${messages.id}
      AND ${t.externalId} IS NOT DISTINCT FROM ${messages.externalId}
      AND EXISTS (${activeBoundary(t.boundaryId, t.accountId, t.conversationId)}
        AND ${s.id} = ${messages.subjectId})
  )`,
}).link(messages);
