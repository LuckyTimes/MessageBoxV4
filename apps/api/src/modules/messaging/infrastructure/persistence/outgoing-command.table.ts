import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { outboundClaimColumns, outboundClaimConstraints } from './outbound-outbox.table.js';
import { messages } from './messages.table.js';
import { subjects } from './subjects.table.js';
import { responsibilities } from './dialog-sessions.table.js';
import { conversations } from './conversations.table.js';

function tenantPolicies(name: string, tenant: AnyPgColumn) {
  const predicate = sql`${tenant} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
  return [
    pgPolicy(name + '_tenant_select', { for: 'select', using: predicate }),
    pgPolicy(name + '_tenant_insert', { for: 'insert', withCheck: predicate }),
    pgPolicy(name + '_tenant_update', { for: 'update', using: predicate, withCheck: predicate }),
  ];
}
interface MessageColumns {
  readonly tenantId: AnyPgColumn;
  readonly messageId: AnyPgColumn;
}
function messageLink(name: string, table: MessageColumns) {
  return foreignKey({
    name,
    columns: [table.tenantId, table.messageId],
    foreignColumns: [messages.tenantId, messages.id],
  }).onDelete('restrict');
}
interface AttemptColumns {
  readonly status: AnyPgColumn;
  readonly revision: AnyPgColumn;
  readonly nativeIdentityFingerprint: AnyPgColumn;
  readonly externalId: AnyPgColumn;
  readonly failureReason: AnyPgColumn;
  readonly retryable: AnyPgColumn;
  readonly hasConflict: AnyPgColumn;
  readonly deliveryNote: AnyPgColumn;
  readonly projectionDigest: AnyPgColumn;
}
function attemptChecks(table: AttemptColumns) {
  return [
    check('send_attempts_revision_valid', sql`${table.revision} between 0 and 9007199254740991`),
    check(
      'send_attempts_native_identity_valid',
      sql`
      ${table.nativeIdentityFingerprint} is null or
      ${table.nativeIdentityFingerprint} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      'send_attempts_projection_digest_valid',
      sql`
      ${table.projectionDigest} is null or ${table.projectionDigest} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      'send_attempts_external_valid',
      sql`
      ${table.externalId} is null or length(${table.externalId}) > 0`,
    ),
    check(
      'send_attempts_failure_valid',
      sql`
      ${table.failureReason} is null or (${table.status} = 'failed' and
      ${table.failureReason} in ('provider_failed', 'account_disconnected'))`,
    ),
    check(
      'send_attempts_retryable_valid',
      sql`
      not ${table.retryable} or (${table.status} = 'failed' and
      ${table.failureReason} is not null and ${table.nativeIdentityFingerprint} is not null
      and not ${table.hasConflict})`,
    ),
    check(
      'send_attempts_delivery_note_valid',
      sql`
      ${table.deliveryNote} is null or
      ${table.deliveryNote} in ('delivery_unsupported', 'delivery_unverified')`,
    ),
  ];
}
export const sendAttempts = pgSchema('messaging')
  .table(
    'send_attempts',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      messageId: uuid('message_id').notNull(),
      providerKey: uuid('provider_key').notNull(),
      status: text('status').notNull().default('queued'),
      revision: bigint('revision', { mode: 'number' }).notNull().default(0),
      nativeIdentityFingerprint: text('native_identity_fingerprint'),
      externalId: text('external_id'),
      failureReason: text('failure_reason'),
      retryable: boolean('retryable').notNull().default(false),
      hasConflict: boolean('has_conflict').notNull().default(false),
      deliveryNote: text('delivery_note'),
      projectionDigest: text('projection_digest'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('send_attempts_tenant_message_id_unique').on(
        table.tenantId,
        table.messageId,
        table.id,
      ),
      unique('send_attempts_tenant_provider_key_unique').on(table.tenantId, table.providerKey),
      index('send_attempts_message_idx').on(table.tenantId, table.messageId),
      messageLink('send_attempts_message_tenant_fk', table),
      check(
        'send_attempts_status_valid',
        sql`${table.status} in ('queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown')`,
      ),
      index('send_attempts_external_idx')
        .on(table.tenantId, table.externalId)
        .where(sql`${table.externalId} is not null`),
      ...attemptChecks(table),
      ...tenantPolicies('send_attempts', table.tenantId),
    ],
  )
  .enableRLS();

interface ContextColumns extends MessageColumns {
  readonly subjectId: AnyPgColumn;
  readonly sessionId: AnyPgColumn;
  readonly accountId: AnyPgColumn;
  readonly conversationId: AnyPgColumn;
  readonly currentAttemptId: AnyPgColumn;
}
function contextLinks(table: ContextColumns) {
  return [
    messageLink('outgoing_outbox_message_tenant_fk', table),
    foreignKey({
      name: 'outgoing_outbox_current_attempt_fk',
      columns: [table.tenantId, table.messageId, table.currentAttemptId],
      foreignColumns: [sendAttempts.tenantId, sendAttempts.messageId, sendAttempts.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'outgoing_outbox_subject_tenant_fk',
      columns: [table.tenantId, table.subjectId],
      foreignColumns: [subjects.tenantId, subjects.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'outgoing_outbox_session_tenant_fk',
      columns: [table.tenantId, table.sessionId],
      foreignColumns: [responsibilities.tenantId, responsibilities.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'outgoing_outbox_conversation_account_fk',
      columns: [table.tenantId, table.conversationId, table.accountId],
      foreignColumns: [conversations.tenantId, conversations.id, conversations.accountId],
    }).onDelete('restrict'),
  ];
}
interface CounterColumns {
  readonly subjectVersion: AnyPgColumn;
  readonly assignmentVersion: AnyPgColumn;
  readonly dialogGeneration: AnyPgColumn;
  readonly accountGeneration: AnyPgColumn;
  readonly accountConfigVersion: AnyPgColumn;
  readonly consentId: AnyPgColumn;
  readonly consentVersion: AnyPgColumn;
  readonly consentAuthorityStamp: AnyPgColumn;
}
function contextChecks(table: CounterColumns) {
  return [
    check(
      'outgoing_outbox_versions_valid',
      sql`
      ${table.subjectVersion} between 0 and 9007199254740991 and
      ${table.assignmentVersion} between 0 and 9007199254740991 and
      ${table.dialogGeneration} between 0 and 9007199254740991 and
      ${table.accountGeneration} between 0 and 9007199254740991 and
      ${table.accountConfigVersion} between 0 and 9007199254740991`,
    ),
    check(
      'outgoing_outbox_consent_valid',
      sql`
      (${table.consentId} is null and ${table.consentVersion} is null
        and ${table.consentAuthorityStamp} is null) or
      (${table.consentId} is not null and ${table.consentVersion} is not null
        and ${table.consentVersion} between 1 and 9007199254740991
        and ${table.consentAuthorityStamp} is not null
        and ${table.consentAuthorityStamp} ~ '^[0-9a-f]{64}$')`,
    ),
  ];
}
// Original sender/authority context is never rewritten when a later attempt becomes current.
export const outgoingOutbox = pgSchema('messaging')
  .table(
    'outgoing_outbox',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      intentId: uuid('intent_id').notNull(),
      messageId: uuid('message_id').notNull(),
      currentAttemptId: uuid('current_attempt_id').notNull(),
      ...outboundClaimColumns,
      subjectId: uuid('subject_id').notNull(),
      accountId: uuid('account_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      actorUserId: uuid('actor_user_id').notNull(),
      originalSessionReference: text('original_session_reference'),
      originalCommandKey: text('original_command_key'),
      sessionId: uuid('session_id').notNull(),
      originalGroupId: uuid('original_group_id').notNull(),
      subjectVersion: bigint('subject_version', { mode: 'number' }).notNull(),
      assignmentVersion: bigint('assignment_version', { mode: 'number' }).notNull(),
      dialogGeneration: bigint('dialog_generation', { mode: 'number' }).notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }).notNull(),
      accountConfigVersion: bigint('account_config_version', { mode: 'number' }).notNull(),
      consentId: uuid('consent_id'),
      consentVersion: bigint('consent_version', { mode: 'number' }),
      consentAuthorityStamp: text('consent_authority_stamp'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('outgoing_outbox_tenant_intent_unique').on(table.tenantId, table.intentId),
      unique('outgoing_outbox_tenant_message_unique').on(table.tenantId, table.messageId),
      index('outgoing_outbox_worker_due_idx')
        .on(table.nextRunAt, table.id)
        .where(
          sql`${table.originalSessionReference} is not null and ${table.originalCommandKey} is not null`,
        ),
      index('outgoing_outbox_subject_idx').on(table.tenantId, table.subjectId),
      index('outgoing_outbox_account_idx').on(table.tenantId, table.accountId),
      index('outgoing_outbox_conversation_idx').on(table.tenantId, table.conversationId),
      index('outgoing_outbox_session_idx').on(table.tenantId, table.sessionId),
      index('outgoing_outbox_original_group_idx').on(table.tenantId, table.originalGroupId),
      index('outgoing_outbox_actor_idx').on(table.tenantId, table.actorUserId),
      index('outgoing_outbox_current_attempt_idx').on(table.tenantId, table.currentAttemptId),
      check(
        'outgoing_outbox_origin_binding_valid',
        sql`(
          ${table.originalSessionReference} is null and ${table.originalCommandKey} is null
        ) or (
          ${table.originalSessionReference} is not null and ${table.originalCommandKey} is not null
          and octet_length(${table.originalCommandKey}) between 8 and 128
          and jsonb_typeof(${table.originalSessionReference}::jsonb) = 'object'
          and (${table.originalSessionReference}::jsonb ->> 'tenantId') is not distinct from ${table.tenantId}::text
          and (${table.originalSessionReference}::jsonb ->> 'userId') is not distinct from ${table.actorUserId}::text
          and coalesce((${table.originalSessionReference}::jsonb ->> 'purpose') in (
            'original_local_session', 'original_cabinet_session', 'original_dialog_session'
          ), false)
          and ((${table.originalSessionReference}::jsonb ->> 'purpose') <> 'original_dialog_session'
            or (${table.originalSessionReference}::jsonb ->> 'subjectId') is not distinct from ${table.subjectId}::text)
          and (${table.originalSessionReference}::jsonb ->> 'version') is not distinct from '1'
        )`,
      ),
      unique('outgoing_outbox_origin_key_unique').on(
        table.tenantId,
        table.actorUserId,
        table.originalCommandKey,
      ),
      ...outboundClaimConstraints(table),
      ...contextLinks(table),
      ...contextChecks(table),
      pgPolicy('outgoing_outbox_worker_routing', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose', true) = 'outbound-worker-routing'`,
      }),
      ...tenantPolicies('outgoing_outbox', table.tenantId),
    ],
  )
  .enableRLS();
