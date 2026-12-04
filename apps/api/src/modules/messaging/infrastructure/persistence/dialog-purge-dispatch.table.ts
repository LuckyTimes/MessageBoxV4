import { sql, type SQL, type SQLWrapper } from 'drizzle-orm';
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
import {
  dialogPurgeBoundaries as boundaries,
  dialogPurgeRoutes as routes,
  dialogPurgeTombstones as tombstones,
} from './dialog-purge-state.js';
import { outgoingOutbox, sendAttempts } from './outgoing-command.table.js';
import { subjects } from './subjects.table.js';

const tenant = sql`nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
export const purgeSetting = 'messagebox.dialog_purge_boundary';
export const stagedBoundary = sql`nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid`;

export function activeRoute(account: SQLWrapper, conversation: SQLWrapper): SQL {
  return sql`select 1 from ${routes} join ${boundaries}
    on ${boundaries.tenantId} = ${routes.tenantId} and ${boundaries.id} = ${routes.boundaryId}
    join ${subjects} on ${subjects.id} = ${boundaries.subjectId} and ${subjects.tenantId} = ${tenant}
    where ${routes.tenantId} = ${tenant} and ${routes.boundaryId} = ${stagedBoundary}
    and ${subjects.archivedAt} is not null and ${subjects.dialogGeneration} = ${boundaries.dialogGeneration}
    and ${subjects.version} = ${boundaries.subjectVersion} and ${routes.accountId} = ${account}
    and ${routes.conversationId} = ${conversation}`;
}

export const purgedDispatches = pgSchema('messaging')
  .table(
    'purged_dispatches',
    {
      tenantId: uuid('tenant_id').notNull(),
      boundaryId: uuid('boundary_id').notNull(),
      accountId: uuid('account_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      messageId: uuid('message_id').notNull(),
      outboxId: uuid('outbox_id').notNull(),
      intentId: uuid('intent_id').notNull(),
      attemptId: uuid('attempt_id').notNull(),
      providerKey: uuid('provider_key').notNull(),
      externalId: text('external_id'),
      identityFingerprint: text('identity_fingerprint'),
      attemptRevision: bigint('attempt_revision', { mode: 'number' }).notNull(),
      disposition: text('disposition', {
        enum: ['unsent', 'unknown', 'accepted', 'delivered', 'failed'],
      }).notNull(),
    },
    (t) => [
      primaryKey({ columns: [t.tenantId, t.attemptId] }),
      foreignKey({
        columns: [t.tenantId, t.boundaryId, t.accountId, t.conversationId],
        foreignColumns: [
          routes.tenantId,
          routes.boundaryId,
          routes.accountId,
          routes.conversationId,
        ],
      }).onDelete('restrict'),
      check(
        'purged_dispatches_disposition_valid',
        sql`${t.disposition} in ('unsent','unknown','accepted','delivered','failed')`,
      ),
      pgPolicy('purged_dispatches_read', { for: 'select', using: sql`${t.tenantId} = ${tenant}` }),
      pgPolicy('purged_dispatches_stage', {
        for: 'insert',
        withCheck: sql`${t.tenantId} = ${tenant} and ${t.boundaryId} = ${stagedBoundary}
    and exists (${activeRoute(t.accountId, t.conversationId)}) and exists (select 1 from ${tombstones}
      where ${tombstones.tenantId} = ${tenant} and ${tombstones.boundaryId} = ${t.boundaryId}
        and ${tombstones.kind} = 'message' and ${tombstones.accountId} = ${t.accountId}
        and ${tombstones.conversationId} = ${t.conversationId} and ${tombstones.identityId} = ${t.messageId})`,
      }),
    ],
  )
  .enableRLS();

const e = purgedDispatches;
function admittedAttempt(tenantId: SQLWrapper, messageId: SQLWrapper, attemptId: SQLWrapper) {
  return sql`${tenantId} = ${tenant} and exists (select 1 from ${e}
    where ${e.tenantId} = ${tenant} and ${e.boundaryId} = ${stagedBoundary} and ${e.messageId} = ${messageId}
    and ${e.attemptId} = ${attemptId} and exists (${activeRoute(e.accountId, e.conversationId)}))`;
}
export const purgeOutboxDelete = pgPolicy('outgoing_outbox_purge_delete', {
  for: 'delete',
  to: 'mb4_runtime',
  using: admittedAttempt(
    outgoingOutbox.tenantId,
    outgoingOutbox.messageId,
    outgoingOutbox.currentAttemptId,
  ),
}).link(outgoingOutbox);
export const purgeAttemptDelete = pgPolicy('send_attempts_purge_delete', {
  for: 'delete',
  to: 'mb4_runtime',
  using: admittedAttempt(sendAttempts.tenantId, sendAttempts.messageId, sendAttempts.id),
}).link(sendAttempts);
