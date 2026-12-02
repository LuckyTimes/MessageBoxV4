CREATE TABLE "media"."attachment_uploads" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"uploader_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"generation" bigint NOT NULL,
	"assignment_version" bigint NOT NULL,
	"key" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"storage_key" text NOT NULL,
	"kind" text NOT NULL,
	"filename" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" bigint NOT NULL,
	"sha256" text NOT NULL,
	"state" text NOT NULL,
	"message_id" uuid,
	"attachment_id" uuid,
	"association_key" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attachment_uploads_command_unique" UNIQUE("tenant_id","uploader_id","key"),
	CONSTRAINT "attachment_uploads_descriptor_unique" UNIQUE("tenant_id","attachment_id"),
	CONSTRAINT "attachment_uploads_storage_unique" UNIQUE("tenant_id","storage_key"),
	CONSTRAINT "attachment_uploads_kind" CHECK ("media"."attachment_uploads"."kind" in ('document','voice')),
	CONSTRAINT "attachment_uploads_state" CHECK ("media"."attachment_uploads"."state" in ('pending','uploaded','failed','cleanup','purged')),
	CONSTRAINT "attachment_uploads_bytes" CHECK ("media"."attachment_uploads"."bytes" between 1 and 52428800 and
    ("media"."attachment_uploads"."kind" <> 'voice' or "media"."attachment_uploads"."bytes" <= 20971520)),
	CONSTRAINT "attachment_uploads_generation" CHECK ("media"."attachment_uploads"."generation" between 0 and 9007199254740991
    and "media"."attachment_uploads"."assignment_version" between 0 and 9007199254740991),
	CONSTRAINT "attachment_uploads_association" CHECK (("media"."attachment_uploads"."message_id" is null and
    "media"."attachment_uploads"."attachment_id" is null and "media"."attachment_uploads"."association_key" is null) or
    ("media"."attachment_uploads"."message_id" is not null and "media"."attachment_uploads"."attachment_id" is not null and
    "media"."attachment_uploads"."association_key" is not null and "media"."attachment_uploads"."state" = 'uploaded'))
);
--> statement-breakpoint
ALTER TABLE "media"."attachment_uploads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "attachment_uploads_subject_idx" ON "media"."attachment_uploads" USING btree ("tenant_id","subject_id");--> statement-breakpoint
CREATE INDEX "attachment_uploads_message_idx" ON "media"."attachment_uploads" USING btree ("tenant_id","message_id");--> statement-breakpoint
CREATE INDEX "attachment_uploads_cleanup_idx" ON "media"."attachment_uploads" USING btree ("tenant_id","state");--> statement-breakpoint
CREATE POLICY "attachment_uploads_tenant_select" ON "media"."attachment_uploads" AS PERMISSIVE FOR SELECT TO public USING ("media"."attachment_uploads"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "attachment_uploads_tenant_insert" ON "media"."attachment_uploads" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("media"."attachment_uploads"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "attachment_uploads_tenant_update" ON "media"."attachment_uploads" AS PERMISSIVE FOR UPDATE TO public USING ("media"."attachment_uploads"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("media"."attachment_uploads"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);