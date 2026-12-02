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
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

interface EvidenceColumns {
  readonly providerKey: AnyPgColumn;
  readonly externalId: AnyPgColumn;
  readonly evidenceKind: AnyPgColumn;
  readonly outcome: AnyPgColumn;
  readonly failureReason: AnyPgColumn;
  readonly failureRetryable: AnyPgColumn;
  readonly attemptRevision: AnyPgColumn;
  readonly deliverySupported: AnyPgColumn;
  readonly deliveryNote: AnyPgColumn;
}
function evidenceChecks(table: EvidenceColumns) {
  return [
    check(
      'delivery_observations_identity_present',
      sql`${table.providerKey} is not null or ${table.externalId} is not null`,
    ),
    check(
      'delivery_observations_evidence_valid',
      sql`
      ${table.evidenceKind} in ('provider_by_key', 'provider_receipt', 'dispatch_no_initiation')
      and ${table.outcome} in ('accepted', 'delivered', 'failed')`,
    ),
    check(
      'delivery_observations_attempt_evidence',
      sql`
      ${table.evidenceKind} = 'provider_receipt' or
      (${table.providerKey} is not null and ${table.attemptRevision} is not null)`,
    ),
    check(
      'delivery_observations_failure_valid',
      sql`
      (${table.outcome} = 'failed') = (${table.failureReason} is not null)
      and (${table.failureReason} is null or
        ${table.failureReason} in ('provider_failed', 'account_disconnected'))
      and (not ${table.failureRetryable} or ${table.outcome} = 'failed')`,
    ),
    check(
      'delivery_observations_no_initiation',
      sql`
      (${table.evidenceKind} <> 'dispatch_no_initiation' or
        (${table.outcome} = 'failed' and ${table.failureReason} = 'account_disconnected'
          and ${table.failureRetryable}))
      and (${table.failureReason} is distinct from 'account_disconnected'
        or ${table.evidenceKind} = 'dispatch_no_initiation')`,
    ),
    check(
      'delivery_observations_delivered_support',
      sql`
      ${table.outcome} <> 'delivered' or ${table.deliverySupported} is true`,
    ),
    check(
      'delivery_observations_note_valid',
      sql`
      ${table.deliveryNote} is null or
      ${table.deliveryNote} in ('delivery_unsupported', 'delivery_unverified')`,
    ),
  ];
}
function tenantPolicies(tenant: AnyPgColumn) {
  const predicate = sql`${tenant} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
  return [
    pgPolicy('delivery_observations_tenant_select', { for: 'select', using: predicate }),
    pgPolicy('delivery_observations_tenant_insert', { for: 'insert', withCheck: predicate }),
  ];
}
export const deliveryObservations = pgSchema('messaging')
  .table(
    'delivery_observations',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      issuerId: text('issuer_id').notNull(),
      eventId: text('event_id').notNull(),
      payloadDigest: text('payload_digest').notNull(),
      nativeIdentityFingerprint: text('native_identity_fingerprint').notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }).notNull(),
      conversationId: uuid('conversation_id').notNull(),
      providerKey: uuid('provider_key'),
      externalId: text('external_id'),
      evidenceKind: text('evidence_kind').notNull(),
      outcome: text('outcome').notNull(),
      failureReason: text('failure_reason'),
      failureRetryable: boolean('failure_retryable').notNull().default(false),
      attemptRevision: bigint('attempt_revision', { mode: 'number' }),
      deliverySupported: boolean('delivery_supported'),
      deliveryNote: text('delivery_note'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('delivery_observations_event_digest_unique').on(
        table.tenantId,
        table.accountId,
        table.issuerId,
        table.eventId,
        table.payloadDigest,
      ),
      index('delivery_observations_event_idx').on(
        table.tenantId,
        table.accountId,
        table.issuerId,
        table.eventId,
      ),
      index('delivery_observations_key_idx')
        .on(table.tenantId, table.accountId, table.conversationId, table.providerKey)
        .where(sql`${table.providerKey} is not null`),
      index('delivery_observations_external_idx')
        .on(table.tenantId, table.accountId, table.conversationId, table.externalId)
        .where(sql`${table.externalId} is not null`),
      check(
        'delivery_observations_text_valid',
        sql`
    length(${table.issuerId}) > 0 and length(${table.eventId}) > 0
    and (${table.externalId} is null or length(${table.externalId}) > 0)`,
      ),
      check(
        'delivery_observations_hashes_valid',
        sql`
    ${table.payloadDigest} ~ '^[0-9a-f]{64}$'
    and ${table.nativeIdentityFingerprint} ~ '^[0-9a-f]{64}$'`,
      ),
      check(
        'delivery_observations_versions_valid',
        sql`
    ${table.accountGeneration} between 0 and 9007199254740991
    and (${table.attemptRevision} is null
      or ${table.attemptRevision} between 0 and 9007199254740991)`,
      ),
      ...evidenceChecks(table),
      ...tenantPolicies(table.tenantId),
    ],
  )
  .enableRLS();
