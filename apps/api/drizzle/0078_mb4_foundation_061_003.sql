CREATE TABLE "media"."story_metadata" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"external_story_id" text NOT NULL,
	"state" text NOT NULL,
	"account_generation" bigint,
	"published_at" timestamp with time zone,
	"provider_expires_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"kind" text,
	"body" text,
	"media_id" text,
	"media_mime" text,
	"media_size" integer,
	"media_retry_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "story_metadata_identity" UNIQUE("tenant_id","account_id","author_id","external_story_id"),
	CONSTRAINT "story_metadata_external_id" CHECK (octet_length("media"."story_metadata"."external_story_id") between 1 and 1024),
	CONSTRAINT "story_metadata_lifetime" CHECK ((
          published_at is null and provider_expires_at is null and expires_at is null
          and state in ('revoked', 'protected')
        ) or (
          published_at is not null and provider_expires_at is not null and expires_at is not null
          and published_at < expires_at
          and expires_at = least(provider_expires_at, published_at + interval '24 hours')
        )),
	CONSTRAINT "story_metadata_payload" CHECK ((
          state = 'published' and account_generation is not null
          and account_generation between 0 and 9007199254740991
          and kind is not null and kind in ('text', 'image', 'video')
          and (kind <> 'text' or body is not null)
          and (body is null or length(body) between 1 and 4096)
        ) or (
          state in ('expired', 'protected', 'revoked') and account_generation is null
          and kind is null and body is null
        )),
	CONSTRAINT "story_metadata_pending_media" CHECK ((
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
        ))
);
--> statement-breakpoint
ALTER TABLE "media"."story_metadata" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "story_metadata_active" ON "media"."story_metadata" USING btree ("tenant_id","account_id","author_id","account_generation","published_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "media"."story_metadata"."state" = 'published';--> statement-breakpoint
CREATE POLICY "story_metadata_tenant_select" ON "media"."story_metadata" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "story_metadata_tenant_insert" ON "media"."story_metadata" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "story_metadata_tenant_update" ON "media"."story_metadata" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '');