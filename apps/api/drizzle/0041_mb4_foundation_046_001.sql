CREATE TABLE "connections"."provider_auth" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"attempt_id" uuid NOT NULL,
	"attempt_generation" bigint NOT NULL,
	"account_generation" bigint NOT NULL,
	"config_version" bigint NOT NULL,
	"state_revision" bigint NOT NULL,
	"phase" text NOT NULL,
	"expires_at" timestamp with time zone,
	"first_connected_at" timestamp with time zone,
	"store_reference" uuid,
	"store_revision" bigint NOT NULL,
	"credentials_configured" boolean NOT NULL,
	"safe_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_auth_tenant_account_unique" UNIQUE("tenant_id","account_id"),
	CONSTRAINT "provider_auth_phase" CHECK ("connections"."provider_auth"."phase" IN ('idle','credentials_required','waiting_qr',
    'waiting_code','waiting_password','confirming','expired','connected','error','uncertain')),
	CONSTRAINT "provider_auth_revisions" CHECK ("connections"."provider_auth"."state_revision" BETWEEN 0 AND 9007199254740991
    AND "connections"."provider_auth"."attempt_generation" BETWEEN 0 AND 9007199254740991
    AND "connections"."provider_auth"."account_generation" BETWEEN 0 AND 9007199254740991
    AND "connections"."provider_auth"."config_version" BETWEEN 0 AND 9007199254740991
    AND "connections"."provider_auth"."store_revision" BETWEEN 0 AND 9007199254740991),
	CONSTRAINT "provider_auth_connected_store" CHECK ("connections"."provider_auth"."phase" <> 'connected' OR
    ("connections"."provider_auth"."store_reference" IS NOT NULL AND "connections"."provider_auth"."first_connected_at" IS NOT NULL)),
	CONSTRAINT "provider_auth_error" CHECK ("connections"."provider_auth"."safe_error" IS NULL OR "connections"."provider_auth"."safe_error" IN
    ('provider_unavailable','store_unavailable','outcome_unknown')),
	CONSTRAINT "provider_auth_finite_dates" CHECK (("connections"."provider_auth"."expires_at" IS NULL OR isfinite("connections"."provider_auth"."expires_at"))
    AND ("connections"."provider_auth"."first_connected_at" IS NULL OR isfinite("connections"."provider_auth"."first_connected_at")))
);
--> statement-breakpoint
ALTER TABLE "connections"."provider_auth" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "connections"."provider_auth" ADD CONSTRAINT "provider_auth_account_fk" FOREIGN KEY ("tenant_id","account_id") REFERENCES "connections"."accounts"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "provider_auth_account_idx" ON "connections"."provider_auth" USING btree ("account_id");--> statement-breakpoint
CREATE POLICY "provider_auth_tenant_select" ON "connections"."provider_auth" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "provider_auth_tenant_insert" ON "connections"."provider_auth" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "provider_auth_tenant_update" ON "connections"."provider_auth" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');