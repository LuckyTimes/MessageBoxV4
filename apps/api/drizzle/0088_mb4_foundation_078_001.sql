CREATE TABLE "connections"."telegram_company_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"api_id" integer NOT NULL,
	"config_version" uuid NOT NULL,
	"store_reference" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "telegram_company_settings_api_id_positive" CHECK ("connections"."telegram_company_settings"."api_id" > 0)
);
--> statement-breakpoint
ALTER TABLE "connections"."telegram_company_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "telegram_company_settings_select" ON "connections"."telegram_company_settings" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "telegram_company_settings_insert" ON "connections"."telegram_company_settings" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "telegram_company_settings_update" ON "connections"."telegram_company_settings" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');