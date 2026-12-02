CREATE TABLE "messaging"."inbound_inbox" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"connector_id" text NOT NULL,
	"event_id" text NOT NULL,
	"envelope_fingerprint" text NOT NULL,
	"envelope" jsonb NOT NULL,
	"disposition" jsonb NOT NULL,
	"target" jsonb,
	"media" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbound_inbox_event_unique" UNIQUE("tenant_id","account_id","connector_id","event_id")
);
--> statement-breakpoint
ALTER TABLE "messaging"."inbound_inbox" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."inbound_streams" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"source_id" text NOT NULL,
	"origin" jsonb NOT NULL,
	"revision" bigint DEFAULT 0 NOT NULL,
	"claim_id" uuid NOT NULL,
	"lease_expires_at" timestamp with time zone NOT NULL,
	"checkpoint_cursor" text,
	"batch_fingerprint" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbound_stream_account_unique" UNIQUE("tenant_id","account_id"),
	CONSTRAINT "inbound_stream_revision_valid" CHECK ("messaging"."inbound_streams"."revision" between 0 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "messaging"."inbound_streams" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "inbound_inbox_account_idx" ON "messaging"."inbound_inbox" USING btree ("tenant_id","account_id");--> statement-breakpoint
CREATE POLICY "inbound_inbox_select" ON "messaging"."inbound_inbox" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."inbound_inbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);--> statement-breakpoint
CREATE POLICY "inbound_inbox_insert" ON "messaging"."inbound_inbox" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."inbound_inbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);--> statement-breakpoint
CREATE POLICY "inbound_stream_select" ON "messaging"."inbound_streams" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."inbound_streams"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);--> statement-breakpoint
CREATE POLICY "inbound_stream_insert" ON "messaging"."inbound_streams" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."inbound_streams"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);--> statement-breakpoint
CREATE POLICY "inbound_stream_update" ON "messaging"."inbound_streams" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."inbound_streams"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid) WITH CHECK ("messaging"."inbound_streams"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);