import { sql } from 'drizzle-orm';
import {
  pgSchema,
  uuid,
  text,
  jsonb,
  boolean,
  timestamp,
  unique,
  index,
  pgPolicy,
  bigint,
} from 'drizzle-orm/pg-core';
import type { CabinetState } from '../../domain/cabinet-sso.js';
const schema = pgSchema('integrations');
const tenant = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;
const lookup = sql`tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND ((current_setting('messagebox.control_purpose',true) = 'integrations.code.lookup' AND code_hash = current_setting('messagebox.lookup_credential_sha256',true)) OR (current_setting('messagebox.control_purpose',true) = 'integrations.bearer.lookup' AND token_hash = current_setting('messagebox.lookup_credential_sha256',true)))`;
export const cabinetLaunches = schema
  .table(
    'cabinet_launches',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      integrationId: uuid('integration_id').notNull(),
      codeHash: text('code_hash').notNull(),
      tokenHash: text('token_hash'),
      jtiHash: text('jti_hash').notNull(),
      externalHash: text('external_hash').notNull(),
      payload: jsonb('payload').$type<CabinetState>().notNull(),
      consumed: boolean('consumed').notNull().default(false),
      revoked: boolean('revoked').notNull().default(false),
      expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'string' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
      unique('cabinet_code_unique').on(t.tenantId, t.codeHash),
      unique('cabinet_token_unique').on(t.tenantId, t.tokenHash),
      unique('cabinet_assertion_once').on(t.tenantId, t.integrationId, t.jtiHash),
      index('cabinet_external_session_idx').on(t.tenantId, t.integrationId, t.externalHash),
      pgPolicy('cabinet_select', { for: 'select', using: tenant }),
      pgPolicy('cabinet_bootstrap', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose',true) = 'integrations.bootstrap.lookup' AND id = nullif(current_setting('messagebox.lookup_reference',true),'')::uuid AND NOT consumed AND NOT revoked AND expires_at > clock_timestamp()`,
      }),
      pgPolicy('cabinet_candidate', { for: 'select', using: lookup }),
      pgPolicy('cabinet_insert', { for: 'insert', withCheck: tenant }),
      pgPolicy('cabinet_update', { for: 'update', using: tenant, withCheck: tenant }),
    ],
  )
  .enableRLS();
export const cabinetRevocations = schema
  .table(
    'cabinet_revocations',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      integrationId: uuid('integration_id').notNull(),
      externalHash: text('external_hash').notNull(),
      revision: bigint('revision', { mode: 'number' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [
      unique('cabinet_external_tombstone').on(
        t.tenantId,
        t.integrationId,
        t.revision,
        t.externalHash,
      ),
      pgPolicy('cabinet_revocations_select', { for: 'select', using: tenant }),
      pgPolicy('cabinet_revocations_insert', { for: 'insert', withCheck: tenant }),
    ],
  )
  .enableRLS();
