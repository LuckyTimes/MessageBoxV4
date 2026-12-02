CREATE SCHEMA "media";
--> statement-breakpoint
CREATE TABLE "media"."attachments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"dialog_generation" bigint NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attachments_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "attachments_generation_valid" CHECK ("media"."attachments"."dialog_generation" between 0 and 9007199254740991),
	CONSTRAINT "attachments_kind_valid" CHECK ("media"."attachments"."kind" in ('document','voice','image','video','audio','sticker','unsupported'))
);
--> statement-breakpoint
ALTER TABLE "media"."attachments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."messages" ADD COLUMN "attachment_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL;--> statement-breakpoint
CREATE INDEX "attachments_message_idx" ON "media"."attachments" USING btree ("tenant_id","message_id");--> statement-breakpoint
CREATE POLICY "messages_tenant_update" ON "messaging"."messages" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."messages"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."messages"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "attachments_tenant_select" ON "media"."attachments" AS PERMISSIVE FOR SELECT TO public USING ("media"."attachments"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "attachments_tenant_insert" ON "media"."attachments" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("media"."attachments"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);