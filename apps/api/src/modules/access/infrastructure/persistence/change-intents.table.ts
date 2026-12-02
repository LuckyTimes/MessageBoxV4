import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const access = pgSchema('access');
export const accessChangeIntents = access
  .table(
    'change_intents',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      kind: text('kind', { enum: ['access_changed', 'group_catalog_changed'] }).notNull(),
      accessRevision: bigint('access_revision', { mode: 'number' }),
      deliveryState: text('delivery_state', { enum: ['pending', 'acked', 'dead_letter'] })
        .notNull()
        .default('pending'),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
      index('change_intents_pending_idx').on(t.tenantId, t.deliveryState, t.createdAt, t.id),
      check(
        'change_intents_kind_valid',
        sql`${t.kind} in ('access_changed', 'group_catalog_changed')`,
      ),
      check(
        'change_intents_delivery_valid',
        sql`${t.deliveryState} in ('pending', 'acked', 'dead_letter')`,
      ),
      check(
        'change_intents_revision_valid',
        sql`(${t.kind} = 'access_changed' and ${t.accessRevision} is not null and ${t.accessRevision} between 1 and 9007199254740991) or (${t.kind} = 'group_catalog_changed' and ${t.accessRevision} is null)`,
      ),
      pgPolicy('change_intents_tenant_policy', {
        for: 'all',
        using: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
