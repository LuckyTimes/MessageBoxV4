import { sql } from 'drizzle-orm';
import { foreignKey, pgPolicy, pgSchema, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { accessChangeIntents as intents } from './change-intents.table.js';
const owner = pgSchema('access');
const tenant = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = ''`;

export const accessPrivacyReceipts = owner
  .table(
    'realtime_receipts',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      eventId: uuid('event_id').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
      unique('access_realtime_receipt').on(t.tenantId, t.eventId),
      foreignKey({
        name: 'access_realtime_event_fk',
        columns: [t.eventId],
        foreignColumns: [intents.id],
      }),
      pgPolicy('access_realtime_receipt_select', { for: 'select', using: tenant }),
      pgPolicy('access_realtime_receipt_insert', {
        for: 'insert',
        withCheck: sql`${tenant} and exists (select 1 from ${intents} where ${intents.id}=${t.eventId} and ${intents.tenantId}=${t.tenantId} and ${intents.kind}='access_changed')`,
      }),
    ],
  )
  .enableRLS();
