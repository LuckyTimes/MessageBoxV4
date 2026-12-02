import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

const access = pgSchema('access');
function commonColumns() {
  return {
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  };
}
function tenantPolicy(name: string, tenantId: AnyPgColumn) {
  const predicate = sql`${tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
  return pgPolicy(name, { for: 'all', using: predicate, withCheck: predicate });
}

export const groups = access
  .table(
    'groups',
    {
      ...commonColumns(),
      name: text('name').notNull(),
      configVersion: bigint('config_version', { mode: 'number' }).notNull().default(1),
    },
    (t) => [
      unique('groups_tenant_id_unique').on(t.tenantId, t.id),
      check('groups_config_version_valid', sql`${t.configVersion} between 1 and 9007199254740991`),
      tenantPolicy('groups_tenant_policy', t.tenantId),
    ],
  )
  .enableRLS();

export const userSendPolicies = access
  .table(
    'user_send_policies',
    {
      ...commonColumns(),
      userId: uuid('user_id').notNull(),
      configVersion: bigint('config_version', { mode: 'number' }).notNull().default(1),
      mode: text('mode', { enum: ['inherit', 'selected'] }).notNull(),
    },
    (t) => [
      unique('user_send_policies_tenant_user_unique').on(t.tenantId, t.userId),
      index('user_send_policies_user_idx').on(t.userId),
      check('user_send_policies_mode_valid', sql`${t.mode} in ('inherit', 'selected')`),
      check(
        'user_send_policies_version_valid',
        sql`${t.configVersion} between 1 and 9007199254740991`,
      ),
      tenantPolicy('user_send_policies_tenant_policy', t.tenantId),
    ],
  )
  .enableRLS();

export const accountAssignmentStates = access
  .table(
    'account_assignment_states',
    {
      ...commonColumns(),
      accountId: uuid('account_id').notNull(),
      configVersion: bigint('config_version', { mode: 'number' }).notNull().default(1),
    },
    (t) => [
      unique('account_assignment_states_tenant_account_unique').on(t.tenantId, t.accountId),
      index('account_assignment_states_account_idx').on(t.accountId),
      check(
        'account_assignment_states_version_valid',
        sql`${t.configVersion} between 1 and 9007199254740991`,
      ),
      tenantPolicy('account_assignment_states_tenant_policy', t.tenantId),
    ],
  )
  .enableRLS();

export const userGroups = access
  .table(
    'user_groups',
    {
      ...commonColumns(),
      userId: uuid('user_id').notNull(),
      groupId: uuid('group_id').notNull(),
    },
    (t) => [
      unique('user_groups_tenant_user_group_unique').on(t.tenantId, t.userId, t.groupId),
      index('user_groups_user_idx').on(t.userId),
      index('user_groups_group_idx').on(t.tenantId, t.groupId),
      foreignKey({
        columns: [t.tenantId, t.groupId],
        foreignColumns: [groups.tenantId, groups.id],
      }).onDelete('restrict'),
      foreignKey({
        columns: [t.tenantId, t.userId],
        foreignColumns: [userSendPolicies.tenantId, userSendPolicies.userId],
      }).onDelete('restrict'),
      tenantPolicy('user_groups_tenant_policy', t.tenantId),
    ],
  )
  .enableRLS();

export const accountGroups = access
  .table(
    'account_groups',
    {
      ...commonColumns(),
      accountId: uuid('account_id').notNull(),
      groupId: uuid('group_id').notNull(),
    },
    (t) => [
      unique('account_groups_tenant_account_group_unique').on(t.tenantId, t.accountId, t.groupId),
      index('account_groups_account_idx').on(t.accountId),
      index('account_groups_group_idx').on(t.tenantId, t.groupId),
      foreignKey({
        columns: [t.tenantId, t.groupId],
        foreignColumns: [groups.tenantId, groups.id],
      }).onDelete('restrict'),
      foreignKey({
        columns: [t.tenantId, t.accountId],
        foreignColumns: [accountAssignmentStates.tenantId, accountAssignmentStates.accountId],
      }).onDelete('restrict'),
      tenantPolicy('account_groups_tenant_policy', t.tenantId),
    ],
  )
  .enableRLS();

export const userSendAccounts = access
  .table(
    'user_send_accounts',
    {
      ...commonColumns(),
      userId: uuid('user_id').notNull(),
      accountId: uuid('account_id').notNull(),
    },
    (t) => [
      unique('user_send_accounts_tenant_user_account_unique').on(t.tenantId, t.userId, t.accountId),
      index('user_send_accounts_user_idx').on(t.userId),
      index('user_send_accounts_account_idx').on(t.tenantId, t.accountId),
      foreignKey({
        columns: [t.tenantId, t.userId],
        foreignColumns: [userSendPolicies.tenantId, userSendPolicies.userId],
      }).onDelete('restrict'),
      tenantPolicy('user_send_accounts_tenant_policy', t.tenantId),
    ],
  )
  .enableRLS();

export const authorityRevisions = access
  .table(
    'authority_revisions',
    {
      ...commonColumns(),
      accessRevision: bigint('access_revision', { mode: 'number' }).notNull().default(1),
    },
    (t) => [
      unique('authority_revisions_tenant_unique').on(t.tenantId),
      check(
        'authority_revisions_version_valid',
        sql`${t.accessRevision} between 1 and 9007199254740991`,
      ),
      tenantPolicy('authority_revisions_tenant_policy', t.tenantId),
    ],
  )
  .enableRLS();
