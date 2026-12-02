import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  jsonb,
  pgPolicy,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { CallMediaBinding } from '../../domain/call-media.js';

const calls = pgSchema('calls');

export const callMediaEpochs = calls
  .table(
    'media_epochs',
    {
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      callId: uuid('call_id').notNull(),
      transportEpoch: text('transport_epoch').notNull(),
      kind: text('kind', { enum: ['ticket', 'lease', 'closed'] }).notNull(),
      binding: jsonb('binding').$type<CallMediaBinding>(),
      callRevision: integer('call_revision'),
      ticketDigest: text('ticket_digest'),
      leaseId: uuid('lease_id'),
      expiresAt: timestamp('expires_at', { withTimezone: true }),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (table) => [
      primaryKey({
        name: 'media_epochs_pkey',
        columns: [
          table.tenantId,
          table.accountId,
          table.subjectId,
          table.conversationId,
          table.callId,
          table.transportEpoch,
        ],
      }),
      check('media_epochs_epoch_present', sql`${table.transportEpoch} <> ''`),
      check(
        'media_epochs_state_shape',
        sql`case
          when ${table.kind} = 'closed' then
            ${table.binding} is null and ${table.callRevision} is null and
            ${table.ticketDigest} is null and ${table.leaseId} is null and ${table.expiresAt} is null
          when ${table.kind} in ('ticket', 'lease') then
            ${table.binding} is not null and
            (${table.binding} -> 'owner' ->> 'tenantId') is not distinct from ${table.tenantId}::text and
            ${table.callRevision} is not null and ${table.callRevision} > 0 and
            ${table.expiresAt} is not null and isfinite(${table.expiresAt}) and
            case when ${table.kind} = 'ticket' then
              ${table.ticketDigest} is not null and ${table.ticketDigest} ~ '^[0-9a-f]{64}$' and
              ${table.leaseId} is null
            else
              ${table.ticketDigest} is null and ${table.leaseId} is not null
            end
          else false
        end`,
      ),
      pgPolicy('media_epochs_tenant', {
        for: 'all',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
