import { sql } from 'drizzle-orm';
import {
  pgSchema,
  uuid,
  timestamp,
  text,
  integer,
  primaryKey,
  index,
  pgPolicy,
} from 'drizzle-orm/pg-core';
import type { AuditAction, AuditEvent } from '../../domain/audit-event.js';

const audit = pgSchema('audit');
export const auditEvents = audit
  .table(
    'events',
    {
      id: uuid('id').notNull(),
      tenantId: uuid('tenant_id').notNull(),
      actorId: uuid('actor_id'),
      entityId: uuid('entity_id'),
      correlationId: uuid('correlation_id').notNull(),
      schemaVersion: integer('schema_version').notNull(),
      occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'string' }).notNull(),
      action: text('action').$type<AuditAction>().notNull(),
      level: text('level').$type<AuditEvent['level']>().notNull(),
      outcome: text('outcome').$type<AuditEvent['outcome']>().notNull(),
      reason: text('reason').$type<AuditEvent['reason']>().notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      primaryKey({ columns: [table.tenantId, table.id] }),
      index('events_tenant_time_id_idx').on(table.tenantId, table.occurredAt, table.id),
      index('events_tenant_actor_idx').on(table.tenantId, table.actorId),
      index('events_tenant_entity_idx').on(table.tenantId, table.entityId),
      pgPolicy('events_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId}::text = current_setting('messagebox.tenant_id', true)`,
      }),
      pgPolicy('events_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId}::text = current_setting('messagebox.tenant_id', true)`,
      }),
    ],
  )
  .enableRLS();
