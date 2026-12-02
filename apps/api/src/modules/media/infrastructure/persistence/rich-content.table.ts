import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  pgPolicy,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type { StoryContent, StoryEntry } from '../../domain/rich-content.js';
import { mediaSchema } from './attachments.table.js';

const tenantPolicy = sql`tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = ''`;

const storyLifetime = check(
  'story_metadata_lifetime',
  sql`(
          published_at is null and provider_expires_at is null and expires_at is null
          and state in ('revoked', 'protected')
        ) or (
          published_at is not null and provider_expires_at is not null and expires_at is not null
          and published_at < expires_at
          and expires_at = least(provider_expires_at, published_at + interval '24 hours')
        )`,
);

const storyPayload = check(
  'story_metadata_payload',
  sql`(
          state = 'published' and account_generation is not null
          and account_generation between 0 and 9007199254740991
          and kind is not null and kind in ('text', 'image', 'video')
          and (kind <> 'text' or body is not null)
          and (body is null or length(body) between 1 and 4096)
        ) or (
          state in ('expired', 'protected', 'revoked') and account_generation is null
          and kind is null and body is null
        )`,
);

const storyPendingMedia = check(
  'story_metadata_pending_media',
  sql`(
          media_id is null and media_mime is null and media_size is null
          and media_retry_at is null
        ) or (
          state = 'published' and media_id is not null
          and octet_length(media_id) between 1 and 4096
          and media_mime is not null and media_size is not null
          and media_size between 1 and 52428800
          and (
            (kind = 'image' and media_mime in ('image/jpeg', 'image/png', 'image/webp'))
            or (kind = 'video' and media_mime = 'video/mp4')
          )
        )`,
);

export const storyMetadata = mediaSchema
  .table(
    'story_metadata',
    {
      id: uuid('id').primaryKey(),
      tenantId: uuid('tenant_id').notNull(),
      accountId: uuid('account_id').notNull(),
      authorId: uuid('author_id').notNull(),
      externalStoryId: text('external_story_id').notNull(),
      state: text('state').$type<StoryEntry['state']>().notNull(),
      accountGeneration: bigint('account_generation', { mode: 'number' }),
      publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' }),
      providerExpiresAt: timestamp('provider_expires_at', { withTimezone: true, mode: 'date' }),
      expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }),
      kind: text('kind').$type<StoryContent['kind']>(),
      body: text('body'),
      mediaId: text('media_id'),
      mediaMime: text('media_mime'),
      mediaSize: integer('media_size'),
      mediaRetryAt: timestamp('media_retry_at', { withTimezone: true, mode: 'date' }),
      createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
      updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    },
    (row) => [
      unique('story_metadata_identity').on(
        row.tenantId,
        row.accountId,
        row.authorId,
        row.externalStoryId,
      ),
      index('story_metadata_active')
        .on(
          row.tenantId,
          row.accountId,
          row.authorId,
          row.accountGeneration,
          row.publishedAt.desc(),
          row.id.desc(),
        )
        .where(sql`${row.state} = 'published'`),
      check(
        'story_metadata_external_id',
        sql`octet_length(${row.externalStoryId}) between 1 and 1024`,
      ),
      storyLifetime,
      storyPayload,
      storyPendingMedia,
      pgPolicy('story_metadata_tenant_select', { for: 'select', using: tenantPolicy }),
      pgPolicy('story_metadata_tenant_insert', { for: 'insert', withCheck: tenantPolicy }),
      pgPolicy('story_metadata_tenant_update', {
        for: 'update',
        using: tenantPolicy,
        withCheck: tenantPolicy,
      }),
    ],
  )
  .enableRLS();
