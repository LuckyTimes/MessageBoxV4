import { sql } from 'drizzle-orm';
import { bigint, check, index, pgPolicy, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { realtimeSchema } from './realtime.table.js';

const tenant = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = ''`;
export const subscriptionBindings = realtimeSchema
  .table(
    'subscription_bindings',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      userId: uuid('user_id').notNull(),
      sessionId: uuid('session_id').notNull(),
      brokerSubject: text('broker_subject').notNull(),
      membershipRevision: bigint('membership_revision', { mode: 'bigint' }).notNull(),
      credentialRevision: bigint('credential_revision', { mode: 'bigint' }).notNull(),
      authRevision: bigint('auth_revision', { mode: 'bigint' }).notNull(),
      accessRevision: bigint('access_revision', { mode: 'number' }).notNull(),
      lifecycleRevision: bigint('lifecycle_revision', { mode: 'number' }).notNull(),
      integrationId: uuid('integration_id'),
      integrationRevision: bigint('integration_revision', { mode: 'number' }),
      lineageId: uuid('lineage_id'),
      externalHash: text('external_hash'),
      disconnectedAt: timestamp('disconnected_at', { withTimezone: true }),
      createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
      unique('subscription_broker_subject').on(t.brokerSubject),
      index('subscription_privacy_user')
        .on(t.tenantId, t.userId, t.id)
        .where(sql`${t.disconnectedAt} is null`),
      index('subscription_privacy_tenant')
        .on(t.tenantId, t.id)
        .where(sql`${t.disconnectedAt} is null`),
      index('subscription_privacy_integration')
        .on(t.tenantId, t.integrationId, t.id)
        .where(sql`${t.disconnectedAt} is null`),
      check('subscription_subject_format', sql`${t.brokerSubject} ~ '^[A-Za-z0-9_-]{43}$'`),
      check(
        'subscription_revisions_positive',
        sql`least(${t.membershipRevision},${t.credentialRevision},${t.authRevision},${t.accessRevision},${t.lifecycleRevision}) > 0`,
      ),
      check(
        'subscription_cabinet_binding',
        sql`num_nonnulls(${t.integrationId},${t.integrationRevision},${t.lineageId},${t.externalHash}) in (0,4)
    and (${t.integrationRevision} is null or ${t.integrationRevision}>0)
    and (${t.externalHash} is null or ${t.externalHash} ~ '^[a-f0-9]{64}$')`,
      ),
      pgPolicy('subscription_privacy_select', { for: 'select', using: tenant }),
      pgPolicy('subscription_privacy_insert', { for: 'insert', withCheck: tenant }),
      pgPolicy('subscription_privacy_update', { for: 'update', using: tenant, withCheck: tenant }),
    ],
  )
  .enableRLS();
