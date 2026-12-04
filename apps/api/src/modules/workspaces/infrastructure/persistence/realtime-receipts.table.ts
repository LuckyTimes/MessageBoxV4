import { sql } from 'drizzle-orm';
import {
  bigint,
  foreignKey,
  index,
  pgPolicy,
  pgSchema,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
const owner = pgSchema('workspaces');
const tenant = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = ''`;

export const workspacePrivacyIntents = owner
  .table(
    'change_intents',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      lifecycleRevision: bigint('lifecycle_revision', { mode: 'number' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    },
    (t) => [
      unique('workspace_privacy_revision').on(t.tenantId, t.lifecycleRevision),
      unique('workspace_privacy_event').on(t.tenantId, t.id),
      index('workspace_privacy_pending').on(t.tenantId, t.createdAt, t.id),
      pgPolicy('workspace_privacy_select', { for: 'select', using: tenant }),
      pgPolicy('workspace_privacy_insert', { for: 'insert', withCheck: tenant }),
    ],
  )
  .enableRLS();

export const workspacePrivacyReceipts = owner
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
      unique('workspace_realtime_receipt').on(t.tenantId, t.eventId),
      foreignKey({
        name: 'workspace_realtime_event_fk',
        columns: [t.tenantId, t.eventId],
        foreignColumns: [workspacePrivacyIntents.tenantId, workspacePrivacyIntents.id],
      }),
      pgPolicy('workspace_realtime_receipt_select', { for: 'select', using: tenant }),
      pgPolicy('workspace_realtime_receipt_insert', { for: 'insert', withCheck: tenant }),
    ],
  )
  .enableRLS();
