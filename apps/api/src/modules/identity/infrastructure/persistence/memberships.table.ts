import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { MembershipRole } from '../../domain/memberships.js';
export const identitySchema = pgSchema('identity');
const tenantPredicate = sql`tenant_id::text = current_setting('messagebox.tenant_id', true) AND COALESCE(current_setting('messagebox.control_purpose', true), '') = ''`;
export const identityUsers = identitySchema
  .table(
    'users',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      email: text('email').notNull(),
      name: text('name').notNull(),
      enabled: boolean('enabled').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      unique('users_tenant_id_id').on(table.tenantId, table.id),
      uniqueIndex('users_tenant_email').on(
        table.tenantId,
        sql`lower(${table.email} COLLATE pg_catalog."und-x-icu")`,
      ),
      pgPolicy('identity_users_credential_lookup', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose', true) = 'identity.local_credentials.lookup'
          AND ${table.tenantId}::text = current_setting('messagebox.lookup_tenant_id', true)
          AND lower(${table.email} COLLATE pg_catalog."und-x-icu") = current_setting('messagebox.lookup_email_normalized', true)`,
      }),
      pgPolicy('identity_users_tenant', {
        for: 'all',
        using: tenantPredicate,
        withCheck: tenantPredicate,
      }),
    ],
  )
  .enableRLS();
export const identityMemberships = identitySchema
  .table(
    'memberships',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      userId: uuid('user_id').notNull().unique(),
      role: text('role').$type<MembershipRole>().notNull(),
      enabled: boolean('enabled').notNull(),
      hasOwnerGrant: boolean('has_owner_grant').notNull(),
      configVersion: bigint('config_version', { mode: 'bigint' }).notNull(),
      membershipRevision: bigint('membership_revision', { mode: 'bigint' }).notNull(),
      authRevision: bigint('auth_revision', { mode: 'bigint' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      foreignKey({
        columns: [table.tenantId, table.userId],
        foreignColumns: [identityUsers.tenantId, identityUsers.id],
        name: 'memberships_tenant_user',
      }),
      index('memberships_tenant_user_idx').on(table.tenantId, table.userId),
      unique('memberships_tenant_id_user').on(table.tenantId, table.id, table.userId),
      check('memberships_role', sql`${table.role} IN ('manager', 'supervisor', 'tenant_admin')`),
      check(
        'memberships_owner_role',
        sql`NOT ${table.hasOwnerGrant} OR ${table.role} = 'tenant_admin'`,
      ),
      check(
        'memberships_revisions',
        sql`${table.configVersion} >= 1 AND ${table.membershipRevision} >= 1 AND ${table.authRevision} >= 1`,
      ),
      pgPolicy('identity_memberships_credential_lookup', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose', true) = 'identity.local_credentials.lookup'
          AND ${table.tenantId}::text = current_setting('messagebox.lookup_tenant_id', true)
          AND EXISTS (SELECT 1 FROM identity.users lookup_user
            WHERE lookup_user.tenant_id = ${table.tenantId} AND lookup_user.id = ${table.userId})`,
      }),
      pgPolicy('identity_memberships_tenant', {
        for: 'all',
        using: tenantPredicate,
        withCheck: tenantPredicate,
      }),
    ],
  )
  .enableRLS();
export const identityCredentials = identitySchema
  .table(
    'password_credentials',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      userId: uuid('user_id').notNull().unique(),
      encodedHash: text('encoded_hash').notNull(),
      credentialRevision: bigint('credential_revision', { mode: 'bigint' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      foreignKey({
        columns: [table.tenantId, table.userId],
        foreignColumns: [identityUsers.tenantId, identityUsers.id],
        name: 'credentials_tenant_user',
      }),
      index('credentials_tenant_user_idx').on(table.tenantId, table.userId),
      check('credentials_revision', sql`${table.credentialRevision} >= 1`),
      pgPolicy('identity_credentials_credential_lookup', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose', true) = 'identity.local_credentials.lookup'
          AND ${table.tenantId}::text = current_setting('messagebox.lookup_tenant_id', true)
          AND EXISTS (SELECT 1 FROM identity.users lookup_user
            WHERE lookup_user.tenant_id = ${table.tenantId} AND lookup_user.id = ${table.userId})`,
      }),
      pgPolicy('identity_credentials_tenant', {
        for: 'all',
        using: tenantPredicate,
        withCheck: tenantPredicate,
      }),
    ],
  )
  .enableRLS();
