import { sql } from 'drizzle-orm';
import { bigint, check, jsonb, pgPolicy, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import {
  maxCommunityChildren,
  type CommunityAccountBinding,
  type CommunityChild,
} from '../../domain/communities.js';
import { mediaSchema } from './attachments.table.js';

const tenantPolicy = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;

export const communitySnapshots = mediaSchema
  .table(
    'community_snapshots',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      rootId: text('root_id').notNull(),
      provider: text('provider').$type<CommunityAccountBinding['provider']>().notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }).notNull(),
      configVersion: bigint('config_version', { mode: 'number' }).notNull(),
      resourceRevision: bigint('resource_revision', { mode: 'number' }).notNull(),
      rootRevision: bigint('root_revision', { mode: 'number' }).notNull(),
      generation: bigint('generation', { mode: 'number' }).notNull(),
      nativeRevision: bigint('native_revision', { mode: 'number' }),
      runtimeEpoch: text('runtime_epoch'),
      title: text('title'),
      children: jsonb('children').$type<readonly CommunityChild[]>().notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('community_snapshots_root_unique').on(table.tenantId, table.accountId, table.rootId),
      check('community_snapshots_root_id', sql`length(${table.rootId}) > 0`),
      check(
        'community_snapshots_provider',
        sql`${table.provider} in ('whatsapp', 'telegram', 'max')`,
      ),
      check(
        'community_snapshots_counters',
        sql`${table.generation} between 1 and 9007199254740991
        and ${table.accountGeneration} between 0 and 9007199254740991
        and ${table.configVersion} between 0 and 9007199254740991
        and ${table.resourceRevision} between 1 and 9007199254740991
        and ${table.rootRevision} between 0 and 9007199254740991`,
      ),
      check(
        'community_snapshots_native_source',
        sql`(${table.nativeRevision} is null and ${table.runtimeEpoch} is null)
        or (${table.provider} = 'whatsapp' and ${table.nativeRevision} is not null
          and ${table.nativeRevision} between 1 and 9007199254740991
          and ${table.runtimeEpoch} is not null and ${table.runtimeEpoch} ~ '^[A-Za-z0-9_-]{1,128}$')`,
      ),
      check(
        'community_snapshots_children_limit',
        sql`case when jsonb_typeof(${table.children}) = 'array'
          then jsonb_array_length(${table.children}) <= ${maxCommunityChildren}
          else false end`.inlineParams(),
      ),
      pgPolicy('community_snapshots_tenant_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('community_snapshots_tenant_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('community_snapshots_tenant_update', {
        for: 'update',
        using: tenantPolicy,
        withCheck: tenantPolicy,
      }),
    ],
  )
  .enableRLS();
