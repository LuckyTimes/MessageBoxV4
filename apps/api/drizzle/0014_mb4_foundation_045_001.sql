CREATE TABLE "connections"."accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean NOT NULL,
	"archived" boolean NOT NULL,
	"config_version" bigint NOT NULL,
	"account_generation" bigint NOT NULL,
	"native_binding" jsonb,
	"native_connected" boolean,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "accounts_provider" CHECK ("connections"."accounts"."provider" IN ('telegram','whatsapp','max')),
	CONSTRAINT "accounts_config_version" CHECK ("connections"."accounts"."config_version" BETWEEN 0 AND 9007199254740991),
	CONSTRAINT "accounts_generation" CHECK ("connections"."accounts"."account_generation" BETWEEN 0 AND 9007199254740991),
	CONSTRAINT "accounts_archive_disabled" CHECK (NOT "connections"."accounts"."archived" OR NOT "connections"."accounts"."enabled"),
	CONSTRAINT "accounts_name" CHECK (length("connections"."accounts"."name") > 0),
	CONSTRAINT "accounts_native_observation_bound" CHECK ("connections"."accounts"."native_connected" IS DISTINCT FROM true OR "connections"."accounts"."native_binding" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "connections"."accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "connections"."stop_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"account_generation" bigint NOT NULL,
	"reason" text NOT NULL,
	"state" text NOT NULL,
	"native_binding" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stop_intents_generation_reason_unique" UNIQUE("tenant_id","account_id","account_generation","reason"),
	CONSTRAINT "stop_intents_generation" CHECK ("connections"."stop_intents"."account_generation" BETWEEN 0 AND 9007199254740991),
	CONSTRAINT "stop_intents_reason" CHECK ("connections"."stop_intents"."reason" IN ('disable','archive')),
	CONSTRAINT "stop_intents_state" CHECK ("connections"."stop_intents"."state" IN ('pending','unsupported','unknown','completed'))
);
--> statement-breakpoint
ALTER TABLE "connections"."stop_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "connections"."stop_intents" ADD CONSTRAINT "stop_intents_own_account_fk" FOREIGN KEY ("tenant_id","account_id") REFERENCES "connections"."accounts"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_tenant_state_idx" ON "connections"."accounts" USING btree ("tenant_id","archived","id");--> statement-breakpoint
CREATE INDEX "stop_intents_account_idx" ON "connections"."stop_intents" USING btree ("tenant_id","account_id");--> statement-breakpoint
CREATE INDEX "stop_intents_pending_idx" ON "connections"."stop_intents" USING btree ("tenant_id","state","id");--> statement-breakpoint
CREATE POLICY "accounts_tenant_select" ON "connections"."accounts" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "accounts_tenant_insert" ON "connections"."accounts" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "accounts_tenant_update" ON "connections"."accounts" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "stop_intents_tenant_select" ON "connections"."stop_intents" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "stop_intents_tenant_insert" ON "connections"."stop_intents" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "stop_intents_tenant_update" ON "connections"."stop_intents" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');