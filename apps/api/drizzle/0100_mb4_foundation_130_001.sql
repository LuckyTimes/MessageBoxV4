CREATE TABLE "media"."story_cleanup_jobs" (
	"path" text PRIMARY KEY NOT NULL,
	"tenant_id" uuid,
	"account_id" uuid,
	"story_id" uuid,
	"state" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "story_cleanup_jobs_scope" CHECK ((
        state = 'pending' and tenant_id is not null and account_id is not null and story_id is not null
      ) or (
        state = 'quarantined' and tenant_id is null and account_id is null and story_id is null
      ))
);
--> statement-breakpoint
ALTER TABLE "media"."story_cleanup_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "media"."story_import_receipts" (
	"story_id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"author_id" uuid,
	"source_facts" jsonb NOT NULL,
	"media_path" text,
	"media_attempted_at" timestamp with time zone,
	CONSTRAINT "story_import_receipts_gc_identity" UNIQUE("tenant_id","account_id","story_id","media_path")
);
--> statement-breakpoint
ALTER TABLE "media"."story_import_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "media"."story_metadata" DROP CONSTRAINT "story_metadata_lifetime";--> statement-breakpoint
ALTER TABLE "media"."story_cleanup_jobs" ADD CONSTRAINT "story_cleanup_jobs_source_fk" FOREIGN KEY ("tenant_id","account_id","story_id","path") REFERENCES "media"."story_import_receipts"("tenant_id","account_id","story_id","media_path") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "story_cleanup_jobs_pending" ON "media"."story_cleanup_jobs" USING btree ("tenant_id","created_at","path") WHERE "media"."story_cleanup_jobs"."state" = 'pending';--> statement-breakpoint
ALTER TABLE "media"."story_metadata" ADD CONSTRAINT "story_metadata_lifetime_v2" CHECK ((
          published_at is null and provider_expires_at is null and expires_at is null
          and state in ('revoked', 'protected')
        ) or (
          state = 'revoked' and expires_at is not null
          and (provider_expires_at is null or provider_expires_at = expires_at)
        ) or (
          published_at is not null and provider_expires_at is not null and expires_at is not null
          and published_at < expires_at
          and expires_at = least(provider_expires_at, published_at + interval '24 hours')
        ));--> statement-breakpoint
CREATE POLICY "story_cleanup_jobs_migration" ON "media"."story_cleanup_jobs" AS PERMISSIVE FOR ALL TO "mb4_migrator" USING (coalesce(current_setting('messagebox.control_purpose', true), '') = ''
  and tenant_id is not distinct from nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK (coalesce(current_setting('messagebox.control_purpose', true), '') = ''
  and tenant_id is not distinct from nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "story_import_receipts_migration" ON "media"."story_import_receipts" AS PERMISSIVE FOR ALL TO "mb4_migrator" USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '');