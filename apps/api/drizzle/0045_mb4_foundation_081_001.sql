CREATE TABLE "integrations"."change_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_intents_tenant_event" UNIQUE("tenant_id","id"),
	CONSTRAINT "integration_intents_revision" CHECK ("integrations"."change_intents"."revision" BETWEEN 1 AND 9007199254740990)
);
--> statement-breakpoint
ALTER TABLE "integrations"."change_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "integrations"."configurations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"config" jsonb NOT NULL,
	"enabled" boolean NOT NULL,
	"deleted" boolean DEFAULT false NOT NULL,
	"revision" bigint NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configurations_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "configurations_revision" CHECK ("integrations"."configurations"."revision" BETWEEN 1 AND 9007199254740990),
	CONSTRAINT "configurations_hash" CHECK ("integrations"."configurations"."token_hash" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "configurations_deleted_disabled" CHECK (NOT "integrations"."configurations"."deleted" OR NOT "integrations"."configurations"."enabled")
);
--> statement-breakpoint
ALTER TABLE "integrations"."configurations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "integrations"."change_intent_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"consumer" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_receipt_delivery" UNIQUE("tenant_id","event_id","consumer"),
	CONSTRAINT "integration_receipt_consumer" CHECK ("integrations"."change_intent_receipts"."consumer" = 'realtime')
);
--> statement-breakpoint
ALTER TABLE "integrations"."change_intent_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "integrations"."mappings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"subject" text NOT NULL,
	"user_id" uuid NOT NULL,
	"enabled" boolean NOT NULL,
	"deleted" boolean DEFAULT false NOT NULL,
	"revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mappings_tenant_subject_unique" UNIQUE("tenant_id","integration_id","subject"),
	CONSTRAINT "mappings_revision" CHECK ("integrations"."mappings"."revision" BETWEEN 1 AND 9007199254740990),
	CONSTRAINT "mappings_subject" CHECK (length("integrations"."mappings"."subject") BETWEEN 1 AND 512),
	CONSTRAINT "mappings_deleted_disabled" CHECK (NOT "integrations"."mappings"."deleted" OR NOT "integrations"."mappings"."enabled")
);
--> statement-breakpoint
ALTER TABLE "integrations"."mappings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "integrations"."change_intent_receipts" ADD CONSTRAINT "integration_receipt_event_fk" FOREIGN KEY ("tenant_id","event_id") REFERENCES "integrations"."change_intents"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integrations"."mappings" ADD CONSTRAINT "mappings_own_integration_fk" FOREIGN KEY ("tenant_id","integration_id") REFERENCES "integrations"."configurations"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "integration_intents_pending" ON "integrations"."change_intents" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
CREATE INDEX "integration_intents_integration" ON "integrations"."change_intents" USING btree ("tenant_id","integration_id");--> statement-breakpoint
CREATE INDEX "integration_intents_actor" ON "integrations"."change_intents" USING btree ("tenant_id","actor_id");--> statement-breakpoint
CREATE INDEX "configurations_tenant_catalog_idx" ON "integrations"."configurations" USING btree ("tenant_id","deleted","id");--> statement-breakpoint
CREATE INDEX "mappings_tenant_catalog_idx" ON "integrations"."mappings" USING btree ("tenant_id","integration_id","id");--> statement-breakpoint
CREATE INDEX "mappings_tenant_user_idx" ON "integrations"."mappings" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE POLICY "integration_intents_select" ON "integrations"."change_intents" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "integration_intents_insert" ON "integrations"."change_intents" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "configurations_select" ON "integrations"."configurations" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "configurations_insert" ON "integrations"."configurations" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "configurations_update" ON "integrations"."configurations" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "integration_receipts_select" ON "integrations"."change_intent_receipts" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "integration_receipts_insert" ON "integrations"."change_intent_receipts" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "mappings_select" ON "integrations"."mappings" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "mappings_insert" ON "integrations"."mappings" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "mappings_update" ON "integrations"."mappings" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');