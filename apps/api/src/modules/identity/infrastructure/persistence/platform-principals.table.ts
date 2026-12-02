import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  pgPolicy,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { identitySchema } from './memberships.table.js';

const currentPurpose = sql`current_setting('messagebox.control_purpose', true) = 'identity.platform-authority.current'`;
export const platformPrincipals = identitySchema
  .table(
    'platform_principals',
    {
      id: uuid('id').primaryKey(),
      email: text('email').notNull(),
      name: text('name').notNull(),
      enabled: boolean('enabled').notNull(),
      credentialRevision: bigint('credential_revision', { mode: 'bigint' }).notNull(),
      authRevision: bigint('auth_revision', { mode: 'bigint' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      pgPolicy('platform_principals_lookup', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose', true) = 'identity.platform-credential.lookup'
      AND lower(${table.email} COLLATE pg_catalog."und-x-icu") = current_setting('messagebox.platform_email_normalized', true)`,
      }),
      uniqueIndex('platform_principals_email').on(
        sql`lower(${table.email} COLLATE pg_catalog."und-x-icu")`,
      ),
      check(
        'platform_principals_revisions',
        sql`${table.credentialRevision} >= 1 AND ${table.authRevision} >= 1`,
      ),
      pgPolicy('platform_principals_current', {
        for: 'select',
        using: sql`${currentPurpose} AND ${table.id}::text = current_setting('messagebox.platform_principal_id', true)`,
      }),
    ],
  )
  .enableRLS();

export const platformCredentials = identitySchema
  .table(
    'platform_credentials',
    {
      principalId: uuid('principal_id').primaryKey(),
      encodedHash: text('encoded_hash').notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      pgPolicy('platform_credentials_lookup', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose', true) = 'identity.platform-credential.lookup'
      AND EXISTS (SELECT 1 FROM identity.platform_principals lookup_principal
        WHERE lookup_principal.id = ${table.principalId}
        AND lower(lookup_principal.email COLLATE pg_catalog."und-x-icu") = current_setting('messagebox.platform_email_normalized', true))`,
      }),
      foreignKey({
        columns: [table.principalId],
        foreignColumns: [platformPrincipals.id],
        name: 'platform_credentials_principal',
      }),
      pgPolicy('platform_credentials_current', {
        for: 'select',
        using: sql`${currentPurpose} AND ${table.principalId}::text = current_setting('messagebox.platform_principal_id', true)`,
      }),
    ],
  )
  .enableRLS();

export const platformGrants = identitySchema
  .table(
    'platform_grants',
    {
      principalId: uuid('principal_id').primaryKey(),
      role: text('role').notNull(),
      enabled: boolean('enabled').notNull(),
      grantRevision: bigint('grant_revision', { mode: 'bigint' }).notNull(),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      pgPolicy('platform_grants_lookup', {
        for: 'select',
        using: sql`current_setting('messagebox.control_purpose', true) = 'identity.platform-credential.lookup'
      AND EXISTS (SELECT 1 FROM identity.platform_principals lookup_principal
        WHERE lookup_principal.id = ${table.principalId}
        AND lower(lookup_principal.email COLLATE pg_catalog."und-x-icu") = current_setting('messagebox.platform_email_normalized', true))`,
      }),
      foreignKey({
        columns: [table.principalId],
        foreignColumns: [platformPrincipals.id],
        name: 'platform_grants_principal',
      }),
      check('platform_grants_role', sql`${table.role} = 'platform_admin'`),
      check('platform_grants_revision', sql`${table.grantRevision} >= 1`),
      pgPolicy('platform_grants_current', {
        for: 'select',
        using: sql`${currentPurpose} AND ${table.principalId}::text = current_setting('messagebox.platform_principal_id', true)`,
      }),
    ],
  )
  .enableRLS();
