import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  jsonb,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { InboundOrigin, InboxDisposition, NativeInboundEnvelope } from '#modules/connections';
import type {
  InboundTarget,
  InboundMediaBinding,
} from '../../application/inbound-ingest.repository.js';

export const inboundStreams = pgSchema('messaging')
  .table(
    'inbound_streams',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      sourceId: text('source_id').notNull(),
      origin: jsonb('origin').$type<InboundOrigin>().notNull(),
      revision: bigint('revision', { mode: 'number' }).notNull().default(0),
      claimId: uuid('claim_id').notNull(),
      leaseExpiresAt: timestamp('lease_expires_at', {
        withTimezone: true,
        mode: 'string',
      }).notNull(),
      creationReplay:
        jsonb('creation_replay').$type<
          Readonly<{ cursor: string | null; eventIds: readonly string[] }>
        >(),
      checkpointCursor: text('checkpoint_cursor'),
      batchFingerprint: text('batch_fingerprint'),
      historyObservation: jsonb('history_observation'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (t) => [
      unique('inbound_stream_account_unique').on(t.tenantId, t.accountId),
      check('inbound_stream_revision_valid', sql`${t.revision} between 0 and 9007199254740991`),
      pgPolicy('inbound_stream_select', {
        for: 'select',
        using: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
      pgPolicy('inbound_stream_insert', {
        for: 'insert',
        withCheck: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
      pgPolicy('inbound_stream_update', {
        for: 'update',
        using: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
        withCheck: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
    ],
  )
  .enableRLS();

export const inboundInbox = pgSchema('messaging')
  .table(
    'inbound_inbox',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      connectorId: text('connector_id').notNull(),
      eventId: text('event_id').notNull(),
      envelopeFingerprint: text('envelope_fingerprint').notNull(),
      envelope: jsonb('envelope')
        .$type<
          | NativeInboundEnvelope
          | Readonly<{ kind: 'ignored_before_cutoff'; eventId: string }>
          | Readonly<{ kind: 'purged_dialog' | 'purged_call'; boundaryId: string }>
        >()
        .notNull(),
      disposition: jsonb('disposition').$type<InboxDisposition>().notNull(),
      target: jsonb('target').$type<InboundTarget>(),
      media: jsonb('media').$type<readonly InboundMediaBinding[]>().notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (t) => [
      unique('inbound_inbox_event_unique').on(t.tenantId, t.accountId, t.connectorId, t.eventId),
      index('inbound_inbox_account_idx').on(t.tenantId, t.accountId),
      pgPolicy('inbound_inbox_select', {
        for: 'select',
        using: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
      pgPolicy('inbound_inbox_insert', {
        for: 'insert',
        withCheck: sql`${t.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
    ],
  )
  .enableRLS();
