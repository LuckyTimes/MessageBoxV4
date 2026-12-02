ALTER TABLE "media"."attachments" ADD COLUMN "availability_state" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "job_id" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "is_protected" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "is_view_once" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "is_control" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "is_tombstone" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "source_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "cutoff_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "retry_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "stored_bytes" bigint;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "stored_sha256" text;--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD COLUMN "storage_key" text;--> statement-breakpoint
CREATE INDEX "attachments_availability_idx" ON "media"."attachments" USING btree ("tenant_id","availability_state");--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD CONSTRAINT "attachments_job_unique" UNIQUE("tenant_id","job_id");--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD CONSTRAINT "attachments_availability_valid" CHECK ("media"."attachments"."availability_state" in ('pending','available','failed','unsupported'));--> statement-breakpoint
ALTER TABLE "media"."attachments" ADD CONSTRAINT "attachments_available_complete" CHECK ("media"."attachments"."availability_state" <> 'available' or (
        "media"."attachments"."stored_bytes" is not null and "media"."attachments"."stored_bytes" > 0 and "media"."attachments"."stored_sha256" is not null and "media"."attachments"."stored_sha256" ~ '^[a-f0-9]{64}$' and "media"."attachments"."storage_key" is not null
        and "media"."attachments"."source_at" is not null and "media"."attachments"."cutoff_at" is not null and "media"."attachments"."source_at" >= "media"."attachments"."cutoff_at"
        and not "media"."attachments"."is_protected" and not "media"."attachments"."is_view_once" and not "media"."attachments"."is_control" and not "media"."attachments"."is_tombstone"));