import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  jsonb,
  pgPolicy,
  pgSchema,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { ContactPhones } from '../../domain/contact.entity.js';
import { subjects } from './subjects.table.js';

export const contacts = pgSchema('messaging')
  .table(
    'contacts',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      phones: jsonb('phones').$type<ContactPhones>().notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('contacts_tenant_id_unique').on(table.tenantId, table.id),
      foreignKey({
        name: 'contacts_subject_tenant_fk',
        columns: [table.tenantId, table.id],
        foreignColumns: [subjects.tenantId, subjects.id],
      }).onDelete('restrict'),
      check('contacts_phones_container', sql`jsonb_typeof(${table.phones}) in ('array', 'object')`),
      pgPolicy('contacts_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('contacts_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
