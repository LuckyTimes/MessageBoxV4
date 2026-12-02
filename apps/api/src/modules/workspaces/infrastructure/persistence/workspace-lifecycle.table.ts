import { sql } from 'drizzle-orm';
import { bigint, check, pgPolicy, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const workspacesSchema = pgSchema('workspaces');
export const workspaceLifecycleTable = workspacesSchema
  .table(
    'workspaces',
    {
      id: uuid('id').primaryKey(),
      provisioningOperationId: uuid('provisioning_operation_id').notNull().unique(),
      displayName: text('display_name'),
      state: text('state').notNull(),
      lifecycleRevision: bigint('lifecycle_revision', { mode: 'number' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      check(
        'workspace_state_valid',
        sql`${table.state} IN ('provisioning', 'active', 'suspended')`,
      ),
      check(
        'workspace_revision_safe',
        sql`${table.lifecycleRevision} BETWEEN 1 AND 9007199254740991`,
      ),
      pgPolicy('workspace_target', {
        for: 'all',
        using: sql`${table.id}::text = current_setting('messagebox.tenant_id', true)`,
        withCheck: sql`${table.id}::text = current_setting('messagebox.tenant_id', true)`,
      }),
    ],
  )
  .enableRLS();
