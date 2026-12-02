import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  integer,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const realtimeSchema = pgSchema('realtime');
const timestampColumn = (name: string) => timestamp(name, { withTimezone: true, mode: 'string' });
const tenantContext = sql`nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;

export const realtimeObservations = realtimeSchema
  .table(
    'observations',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      channel: text('channel').notNull(),
      observation: text('observation').notNull(),
      pendingObservation: text('pending_observation'),
      pendingKey: text('pending_key'),
      leaseToken: uuid('lease_token'),
      leaseEventId: uuid('lease_event_id'),
      leaseExpiresAt: timestampColumn('lease_expires_at'),
      leasePrepared: boolean('lease_prepared').notNull().default(false),
      retryCount: integer('retry_count').notNull().default(0),
      nextAttemptAt: timestampColumn('next_attempt_at'),
      createdAt: timestampColumn('created_at').notNull().defaultNow(),
      updatedAt: timestampColumn('updated_at').notNull().defaultNow(),
    },
    (row) => {
      const tenant = sql`${row.tenantId} = ${tenantContext}`;
      return [
        unique('realtime_observations_tenant_channel_unique').on(row.tenantId, row.channel),
        check(
          'realtime_observations_pending_pair',
          sql`(${row.pendingObservation} is null) = (${row.pendingKey} is null)`,
        ),
        check(
          'realtime_observations_lease_shape',
          sql`
        (${row.leaseToken} is null) = (${row.leaseEventId} is null)
        and (${row.leaseToken} is null) = (${row.leaseExpiresAt} is null)
        and (${row.leaseToken} is not null or not ${row.leasePrepared})
      `,
        ),
        check(
          'realtime_observations_retry_shape',
          sql`
        ${row.retryCount} between 0 and 6
        and (${row.nextAttemptAt} is null or (
          ${row.retryCount} > 0 and ${row.pendingKey} is not null and ${row.leaseToken} is null
        ))
      `,
        ),
        pgPolicy('realtime_observations_select', { for: 'select', using: tenant }),
        pgPolicy('realtime_observations_insert', { for: 'insert', withCheck: tenant }),
        pgPolicy('realtime_observations_update', {
          for: 'update',
          using: tenant,
          withCheck: tenant,
        }),
      ];
    },
  )
  .enableRLS();

export const realtimeDeliveryReceipts = realtimeSchema
  .table(
    'delivery_receipts',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      channel: text('channel').notNull(),
      producer: text('producer').notNull(),
      eventId: uuid('event_id').notNull(),
      createdAt: timestampColumn('created_at').notNull().defaultNow(),
      updatedAt: timestampColumn('updated_at').notNull().defaultNow(),
    },
    (row) => {
      const tenant = sql`${row.tenantId} = ${tenantContext}`;
      return [
        unique('realtime_delivery_receipts_event_unique').on(
          row.tenantId,
          row.channel,
          row.producer,
          row.eventId,
        ),
        foreignKey({
          name: 'realtime_delivery_receipts_observation_fk',
          columns: [row.tenantId, row.channel],
          foreignColumns: [realtimeObservations.tenantId, realtimeObservations.channel],
        }).onDelete('restrict'),
        pgPolicy('realtime_delivery_receipts_select', { for: 'select', using: tenant }),
        pgPolicy('realtime_delivery_receipts_insert', { for: 'insert', withCheck: tenant }),
      ];
    },
  )
  .enableRLS();
