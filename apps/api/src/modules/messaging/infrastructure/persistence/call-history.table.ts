import { activeCallPurge } from './call-purge-policy.js';
import { sql, type SQLWrapper } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgSchema,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { CallLifecycleSnapshot } from '../../domain/call-history.js';
import { conversations } from './conversations.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { inboundInbox } from './inbound-ingest.table.js';
import { subjects } from './subjects.table.js';

const messaging = pgSchema('messaging');

function timestamps() {
  return {
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
      .notNull()
      .defaultNow(),
  };
}

function tenantPolicies(name: string, tenantId: SQLWrapper) {
  const tenant = sql`${tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
  return [
    pgPolicy(name + '_select', { for: 'select', using: tenant }),
    pgPolicy(name + '_insert', { for: 'insert', withCheck: tenant }),
  ];
}

export const callHistories = messaging
  .table(
    'call_histories',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      nativeGeneration: uuid('native_generation').notNull(),
      callId: uuid('call_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      sessionId: uuid('session_id'),
      historyGroupId: uuid('history_group_id'),
      ...timestamps(),
    },
    (t) => {
      const tenant = sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
      return [
        unique('call_histories_owner_key').on(
          t.tenantId,
          t.accountId,
          t.nativeGeneration,
          t.callId,
        ),
        unique('call_histories_tenant_id_key').on(t.tenantId, t.id),
        foreignKey({
          name: 'call_histories_conversation_fk',
          columns: [t.tenantId, t.conversationId, t.accountId, t.subjectId],
          foreignColumns: [
            conversations.tenantId,
            conversations.id,
            conversations.accountId,
            conversations.subjectId,
          ],
        }).onUpdate('cascade'),
        foreignKey({
          name: 'call_histories_subject_fk',
          columns: [t.tenantId, t.subjectId],
          foreignColumns: [subjects.tenantId, subjects.id],
        }),
        // Historical responsibility may still belong to the source subject after a bind.
        foreignKey({
          name: 'call_histories_session_fk',
          columns: [t.tenantId, t.sessionId],
          foreignColumns: [responsibilities.tenantId, responsibilities.id],
        }),
        check(
          'call_histories_session_group',
          sql`${t.sessionId} is null or ${t.historyGroupId} is not null`,
        ),
        index('call_histories_subject_idx').on(t.tenantId, t.subjectId, t.id),
        index('call_histories_conversation_idx').on(t.tenantId, t.conversationId, t.accountId),
        index('call_histories_session_idx').on(t.tenantId, t.sessionId),
        index('call_histories_history_group_idx').on(t.tenantId, t.historyGroupId),
        ...tenantPolicies('call_histories', t.tenantId),
        purgeHistoryPolicy(t),
        pgPolicy('call_histories_update', { for: 'update', using: tenant, withCheck: tenant }),
      ];
    },
  )
  .enableRLS();

export const callHistoryRevisions = messaging
  .table(
    'call_history_revisions',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      historyId: uuid('history_id').notNull(),
      revision: integer('revision').notNull(),
      snapshot: jsonb('snapshot').$type<CallLifecycleSnapshot>().notNull(),
      startStamp: timestamp('start_stamp', { withTimezone: true, precision: 6, mode: 'string' }),
      endStamp: timestamp('end_stamp', { withTimezone: true, precision: 6, mode: 'string' }),
      ...timestamps(),
    },
    (t) => [
      foreignKey({
        name: 'call_history_revisions_history_fk',
        columns: [t.tenantId, t.historyId],
        foreignColumns: [callHistories.tenantId, callHistories.id],
      }),
      unique('call_history_revisions_revision_key').on(t.tenantId, t.historyId, t.revision),
      uniqueIndex('call_history_revisions_start_key')
        .on(t.tenantId, t.historyId)
        .where(sql`${t.startStamp} is not null`),
      uniqueIndex('call_history_revisions_end_key')
        .on(t.tenantId, t.historyId)
        .where(sql`${t.endStamp} is not null`),
      check('call_history_revisions_positive', sql`${t.revision} > 0`),
      check(
        'call_history_revisions_order',
        sql`${t.startStamp} is null or ${t.endStamp} is null or ${t.startStamp} < ${t.endStamp}`,
      ),
      ...tenantPolicies('call_history_revisions', t.tenantId),
      pgPolicy('call_history_revisions_purge_delete', {
        for: 'delete',
        to: 'mb4_runtime',
        using: stageCallChildDelete(t),
      }),
    ],
  )
  .enableRLS();

export const callHistoryReceipts = messaging
  .table(
    'call_history_receipts',
    {
      id: uuid('id')
        .primaryKey()
        .references(() => inboundInbox.id),
      tenantId: uuid('tenant_id').notNull(),
      historyId: uuid('history_id').notNull(),
      provenanceSubjectId: uuid('provenance_subject_id'),
      dialogGeneration: bigint('dialog_generation', { mode: 'number' }),
      ...timestamps(),
    },
    (t) => [
      foreignKey({
        name: 'call_history_receipts_history_fk',
        columns: [t.tenantId, t.historyId],
        foreignColumns: [callHistories.tenantId, callHistories.id],
      }),
      check(
        'call_history_receipts_provenance',
        sql`(${t.provenanceSubjectId} is null and ${t.dialogGeneration} is null)
          or (${t.provenanceSubjectId} is not null and ${t.dialogGeneration} is not null
            and ${t.dialogGeneration} between 0 and 9007199254740991)`,
      ),
      index('call_history_receipts_history_idx').on(t.tenantId, t.historyId),
      ...tenantPolicies('call_history_receipts', t.tenantId),
      pgPolicy('call_history_receipts_purge_delete', {
        for: 'delete',
        to: 'mb4_runtime',
        using: stageCallChildDelete(t),
      }),
    ],
  )
  .enableRLS();

function stageCallChildDelete(child: { tenantId: SQLWrapper; historyId: SQLWrapper }) {
  const h = callHistories;
  return sql`${child.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    and exists (select 1 from ${h} where ${h.tenantId} = ${child.tenantId}
      and ${h.id} = ${child.historyId} and ${activeCallPurge(
        h,
        sql`${conversations.id} = ${h.conversationId}
          and ${conversations.subjectId} = ${h.subjectId}`,
      )})`;
}

function purgeHistoryPolicy(
  t: Parameters<typeof activeCallPurge>[0] & { conversationId: SQLWrapper; subjectId: SQLWrapper },
) {
  return pgPolicy('call_histories_purge_delete', {
    for: 'delete',
    to: 'mb4_runtime',
    using: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid and ${activeCallPurge(
      t,
      sql`${conversations.id} = ${t.conversationId}
            and ${conversations.subjectId} = ${t.subjectId}`,
    )}`,
  });
}
