import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  pgPolicy,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { attachmentKinds } from '../../domain/attachment-descriptors.js';
export const mediaSchema = pgSchema('media');
export const attachments = mediaSchema
  .table(
    'attachments',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      messageId: uuid('message_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      accountId: uuid('account_id').notNull(),
      dialogGeneration: bigint('dialog_generation', { mode: 'number' }).notNull(),
      historySubjectId: uuid('history_subject_id'),
      historyGeneration: bigint('history_generation', { mode: 'number' }),
      kind: text('kind', { enum: attachmentKinds }).notNull(),
      availabilityState: text('availability_state', {
        enum: ['pending', 'available', 'failed', 'unsupported'],
      })
        .notNull()
        .default('pending'),
      jobId: uuid('job_id').notNull().defaultRandom(),
      isProtected: boolean('is_protected').notNull().default(false),
      isViewOnce: boolean('is_view_once').notNull().default(false),
      isControl: boolean('is_control').notNull().default(false),
      isTombstone: boolean('is_tombstone').notNull().default(false),
      sourceAt: timestamp('source_at', { withTimezone: true, mode: 'string' }),
      cutoffAt: timestamp('cutoff_at', { withTimezone: true, mode: 'string' }),
      retryAt: timestamp('retry_at', { withTimezone: true, mode: 'string' }),
      storedBytes: bigint('stored_bytes', { mode: 'number' }),
      storedSha256: text('stored_sha256'),
      storageKey: text('storage_key'),

      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('attachments_tenant_id_unique').on(table.tenantId, table.id),
      index('attachments_message_idx').on(table.tenantId, table.messageId),
      unique('attachments_job_unique').on(table.tenantId, table.jobId),
      index('attachments_availability_idx').on(table.tenantId, table.availabilityState),
      check(
        'attachments_availability_valid',
        sql`${table.availabilityState} in ('pending','available','failed','unsupported')`,
      ),
      check(
        'attachments_available_complete',
        sql`${table.availabilityState} <> 'available' or (
        ${table.storedBytes} is not null and ${table.storedBytes} > 0 and ${table.storedSha256} is not null and ${table.storedSha256} ~ '^[a-f0-9]{64}$' and ${table.storageKey} is not null
        and ${table.sourceAt} is not null and ${table.cutoffAt} is not null and ${table.sourceAt} >= ${table.cutoffAt}
        and not ${table.isProtected} and not ${table.isViewOnce} and not ${table.isControl} and not ${table.isTombstone})`,
      ),

      check(
        'attachments_generation_valid',
        sql`${table.dialogGeneration} between 0 and 9007199254740991`,
      ),
      check(
        'attachments_history_binding_valid',
        sql`(${table.historySubjectId} is null and ${table.historyGeneration} is null)
          or (${table.historySubjectId} is not null and ${table.historyGeneration} is not null
            and ${table.historyGeneration} between 0 and 9007199254740991)`,
      ),
      check(
        'attachments_kind_valid',
        sql`${table.kind} in ('document','voice','image','video','audio','sticker','unsupported')`,
      ),
      pgPolicy('attachments_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('attachments_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('attachments_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();

export const attachmentUploads = mediaSchema
  .table(
    'attachment_uploads',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      uploaderId: uuid('uploader_id').notNull(),
      subjectId: uuid('subject_id').notNull(),
      sessionId: uuid('session_id').notNull(),
      generation: bigint('generation', { mode: 'number' }).notNull(),
      assignmentVersion: bigint('assignment_version', { mode: 'number' }).notNull(),
      key: uuid('key').notNull(),
      fingerprint: text('fingerprint').notNull(),
      storageKey: text('storage_key').notNull(),
      kind: text('kind', { enum: ['document', 'voice'] }).notNull(),
      filename: text('filename').notNull(),
      mime: text('mime').notNull(),
      bytes: bigint('bytes', { mode: 'number' }).notNull(),
      sha256: text('sha256').notNull(),
      state: text('state', {
        enum: ['pending', 'uploaded', 'failed', 'cleanup', 'purged'],
      }).notNull(),
      messageId: uuid('message_id'),
      attachmentId: uuid('attachment_id'),
      associationKey: uuid('association_key'),
      createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      unique('attachment_uploads_command_unique').on(table.tenantId, table.uploaderId, table.key),
      unique('attachment_uploads_descriptor_unique').on(table.tenantId, table.attachmentId),
      unique('attachment_uploads_storage_unique').on(table.tenantId, table.storageKey),
      index('attachment_uploads_subject_idx').on(table.tenantId, table.subjectId),
      index('attachment_uploads_message_idx').on(table.tenantId, table.messageId),
      index('attachment_uploads_cleanup_idx').on(table.tenantId, table.state),
      check('attachment_uploads_kind', sql`${table.kind} in ('document','voice')`),
      check(
        'attachment_uploads_state',
        sql`${table.state} in ('pending','uploaded','failed','cleanup','purged')`,
      ),
      check(
        'attachment_uploads_bytes',
        sql`${table.bytes} between 1 and 52428800 and
    (${table.kind} <> 'voice' or ${table.bytes} <= 20971520)`,
      ),
      check(
        'attachment_uploads_generation',
        sql`${table.generation} between 0 and 9007199254740991
    and ${table.assignmentVersion} between 0 and 9007199254740991`,
      ),
      check(
        'attachment_uploads_association',
        sql`(${table.messageId} is null and
    ${table.attachmentId} is null and ${table.associationKey} is null) or
    (${table.messageId} is not null and ${table.attachmentId} is not null and
    ${table.associationKey} is not null and ${table.state} = 'uploaded')`,
      ),
      pgPolicy('attachment_uploads_tenant_select', {
        for: 'select',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('attachment_uploads_tenant_insert', {
        for: 'insert',
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
      pgPolicy('attachment_uploads_tenant_update', {
        for: 'update',
        using: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
        withCheck: sql`${table.tenantId} = nullif(current_setting('messagebox.tenant_id', true), '')::uuid`,
      }),
    ],
  )
  .enableRLS();
