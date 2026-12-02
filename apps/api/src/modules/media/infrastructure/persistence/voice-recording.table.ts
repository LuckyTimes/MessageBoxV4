import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgPolicy,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { mediaSchema } from './attachments.table.js';
import type { VoicePreparationAttempt } from '../../domain/voice-preparation.js';

export const voicePreparations = mediaSchema
  .table(
    'voice_preparations',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      uploaderId: uuid('uploader_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      sessionId: uuid('session_id').notNull(),
      generation: bigint('generation', { mode: 'number' }).notNull(),
      assignmentVersion: bigint('assignment_version', { mode: 'number' }).notNull(),
      accountId: uuid('account_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }).notNull(),
      provider: text('provider', { enum: ['telegram', 'whatsapp', 'max'] }).notNull(),
      authBindingHash: text('auth_binding_hash').notNull(),
      authorityStamp: text('authority_stamp').notNull(),
      key: uuid('key').notNull(),
      contextHash: text('context_hash').notNull(),
      inputSha256: text('input_sha256').notNull(),
      inputBytes: bigint('input_bytes', { mode: 'number' }).notNull(),
      uploadKey: uuid('upload_key').notNull(),
      uploadId: uuid('upload_id'),
      normalizedSha256: text('normalized_sha256'),
      normalizedBytes: bigint('normalized_bytes', { mode: 'number' }),
      durationMs: integer('duration_ms'),
      state: text('state', { enum: ['preparing', 'prepared', 'failed', 'cancelled'] }).notNull(),
      attempt: integer('attempt').notNull(),
      provenance: jsonb('provenance').$type<readonly VoicePreparationAttempt[]>().notNull(),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .defaultNow()
        .notNull(),
    },
    (table) => [
      unique('voice_preparations_key').on(table.tenantId, table.uploaderId, table.key),
      unique('voice_preparations_upload').on(table.tenantId, table.uploadId),
      index('voice_preparations_subject').on(table.tenantId, table.subjectId, table.state),
      check(
        'voice_preparations_state',
        sql`${table.state} in ('preparing','prepared','failed','cancelled')`,
      ),
      check('voice_preparations_provider', sql`${table.provider} in ('telegram','whatsapp','max')`),
      check(
        'voice_preparations_hashes',
        sql`${table.contextHash} ~ '^[a-f0-9]{64}$' and ${table.inputSha256} ~ '^[a-f0-9]{64}$' and ${table.authBindingHash} ~ '^[a-f0-9]{64}$' and ${table.authorityStamp} ~ '^[a-f0-9]{64}$'`,
      ),
      check(
        'voice_preparations_input',
        sql`${table.inputBytes} between 1 and 20971520 and (${table.provider} <> 'whatsapp' or ${table.inputBytes} <= 16777216)`,
      ),
      check(
        'voice_preparations_output',
        sql`(${table.uploadId} is null and ${table.normalizedSha256} is null and ${table.normalizedBytes} is null and ${table.durationMs} is null) or
    (${table.uploadId} is not null and ${table.normalizedSha256} is not null and ${table.normalizedBytes} is not null and ${table.durationMs} is not null and ${table.normalizedSha256} ~ '^[a-f0-9]{64}$' and ${table.normalizedBytes} between 1 and 20971520 and (${table.provider} <> 'whatsapp' or ${table.normalizedBytes} <= 16777216) and ${table.durationMs} between 1 and 600000)`,
      ),
      check(
        'voice_preparations_prepared',
        sql`${table.state} <> 'prepared' or ${table.uploadId} is not null`,
      ),
      check(
        'voice_preparations_counters',
        sql`${table.attempt} > 0 and ${table.generation} between 0 and 9007199254740991 and ${table.assignmentVersion} between 0 and 9007199254740991 and ${table.accountGeneration} between 0 and 9007199254740991`,
      ),
      check('voice_preparations_provenance', sql`jsonb_typeof(${table.provenance}) = 'array'`),
      pgPolicy('voice_preparations_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
      pgPolicy('voice_preparations_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
      pgPolicy('voice_preparations_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id',true),'')::uuid`,
      }),
    ],
  )
  .enableRLS();
