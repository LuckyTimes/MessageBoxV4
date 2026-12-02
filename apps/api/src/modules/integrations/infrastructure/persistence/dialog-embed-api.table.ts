import { sql } from 'drizzle-orm';
import {
  pgSchema,
  uuid,
  text,
  jsonb,
  timestamp,
  pgPolicy,
  primaryKey,
  unique,
  index,
} from 'drizzle-orm/pg-core';
import type { DialogState } from '../../domain/dialog-embed-api.js';
const tenant = sql`tenant_id = nullif(current_setting('messagebox.tenant_id',true),'')::uuid AND coalesce(current_setting('messagebox.control_purpose',true),'') = ''`;
const lookup = sql`tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND ((current_setting('messagebox.control_purpose',true) = 'integrations.dialog.code.lookup' AND code_hash = current_setting('messagebox.lookup_credential_sha256',true)) OR (current_setting('messagebox.control_purpose',true) = 'integrations.dialog.bearer.lookup' AND token_hash = current_setting('messagebox.lookup_credential_sha256',true)))`;
export const dialogLaunches = pgSchema('integrations')
  .table(
    'dialog_launches',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      integrationId: uuid('integration_id').notNull(),
      codeHash: text('code_hash').notNull(),
      tokenHash: text('token_hash'),
      payload: jsonb('payload').$type<DialogState>().notNull(),
      expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
      unique('dialog_code_unique').on(t.tenantId, t.codeHash),
      unique('dialog_token_unique').on(t.tenantId, t.tokenHash),
      index('dialog_integration_idx').on(t.tenantId, t.integrationId),
      pgPolicy('dialog_select', { for: 'select', using: tenant }),
      pgPolicy('dialog_lookup', { for: 'select', using: lookup }),
      pgPolicy('dialog_insert', { for: 'insert', withCheck: tenant }),
      pgPolicy('dialog_update', { for: 'update', using: tenant, withCheck: tenant }),
    ],
  )
  .enableRLS();

export const d03AssertionReplays = pgSchema('integrations')
  .table(
    'd03_assertion_replays',
    {
      tenantId: uuid('tenant_id').notNull(),
      integrationId: uuid('integration_id').notNull(),
      jtiHash: text('jti_hash').notNull(),
      confirmationHash: text('confirmation_hash'),
      retainUntil: timestamp('retain_until', { withTimezone: true, mode: 'string' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
      primaryKey({ columns: [t.tenantId, t.integrationId, t.jtiHash] }),
      pgPolicy('d03_assertion_replays_select', { for: 'select', using: tenant }),
      pgPolicy('d03_assertion_replays_insert', { for: 'insert', withCheck: tenant }),
    ],
  )
  .enableRLS();
