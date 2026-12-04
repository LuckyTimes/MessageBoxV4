import { sql } from 'drizzle-orm';
import {
  bigint,
  foreignKey,
  check,
  index,
  pgPolicy,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { identitySchema } from './memberships.table.js';
const tenantPredicate = sql`tenant_id::text = current_setting('messagebox.tenant_id', true) AND COALESCE(current_setting('messagebox.control_purpose', true), '') = ''`;
export const identityChangeIntents = identitySchema
  .table(
    'change_intents',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      actorUserId: uuid('actor_user_id').notNull(),
      userId: uuid('user_id').notNull(),
      sessionId: uuid('session_id'),
      reason: text('reason').notNull(),
      configVersion: bigint('config_version', { mode: 'bigint' }).notNull(),
      membershipRevision: bigint('membership_revision', { mode: 'bigint' }).notNull(),
      credentialRevision: bigint('credential_revision', { mode: 'bigint' }).notNull(),
      authRevision: bigint('auth_revision', { mode: 'bigint' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('identity_intents_tenant_event').on(table.tenantId, table.id),
      index('identity_intents_pending').on(table.tenantId, table.createdAt, table.id),
      index('identity_intents_user').on(table.tenantId, table.userId),
      index('identity_intents_actor').on(table.tenantId, table.actorUserId),
      check(
        'identity_intent_reason',
        sql`${table.reason} IN ('membership_created', 'membership_changed', 'credential_changed', 'authentication_revoked', 'session_revoked')`,
      ),
      check(
        'identity_intent_session_scope',
        sql`(${table.reason}='session_revoked') = (${table.sessionId} is not null)`,
      ),
      pgPolicy('identity_intents_tenant', {
        for: 'all',
        using: tenantPredicate,
        withCheck: tenantPredicate,
      }),
    ],
  )
  .enableRLS();

export const identityIntentReceipts = identitySchema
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
      unique('identity_receipt_delivery').on(table.tenantId, table.eventId, table.consumer),
      foreignKey({
        columns: [table.tenantId, table.eventId],
        foreignColumns: [identityChangeIntents.tenantId, identityChangeIntents.id],
        name: 'identity_receipt_event',
      }),
      check('identity_receipt_consumer', sql`${table.consumer} = 'realtime'`),
      pgPolicy('identity_receipts_tenant', {
        for: 'all',
        using: tenantPredicate,
        withCheck: tenantPredicate,
      }),
    ],
  )
  .enableRLS();
