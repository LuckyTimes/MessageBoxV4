CREATE TABLE "integrations"."cabinet_launches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"token_hash" text,
	"jti_hash" text NOT NULL,
	"external_hash" text NOT NULL,
	"payload" jsonb NOT NULL,
	"consumed" boolean DEFAULT false NOT NULL,
	"revoked" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cabinet_code_unique" UNIQUE("tenant_id","code_hash"),
	CONSTRAINT "cabinet_token_unique" UNIQUE("tenant_id","token_hash"),
	CONSTRAINT "cabinet_assertion_once" UNIQUE("tenant_id","integration_id","jti_hash")
);
--> statement-breakpoint
ALTER TABLE "integrations"."cabinet_launches" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "integrations"."cabinet_revocations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"external_hash" text NOT NULL,
	"revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cabinet_external_tombstone" UNIQUE("tenant_id","integration_id","revision","external_hash")
);
--> statement-breakpoint
ALTER TABLE "integrations"."cabinet_revocations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "cabinet_external_session_idx" ON "integrations"."cabinet_launches" USING btree ("tenant_id","integration_id","external_hash");--> statement-breakpoint
CREATE POLICY "configurations_service_candidate" ON "integrations"."configurations" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose',true) = 'integrations.service.lookup' AND tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND token_hash = current_setting('messagebox.lookup_credential_sha256',true));--> statement-breakpoint
CREATE POLICY "mappings_service_candidate" ON "integrations"."mappings" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose',true) = 'integrations.service.lookup' AND tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND EXISTS (SELECT 1 FROM integrations.configurations c WHERE c.tenant_id = mappings.tenant_id AND c.id = mappings.integration_id AND c.token_hash = current_setting('messagebox.lookup_credential_sha256',true) AND c.enabled AND NOT c.deleted));--> statement-breakpoint
CREATE POLICY "cabinet_select" ON "integrations"."cabinet_launches" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "cabinet_candidate" ON "integrations"."cabinet_launches" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND ((current_setting('messagebox.control_purpose',true) = 'integrations.code.lookup' AND code_hash = current_setting('messagebox.lookup_credential_sha256',true)) OR (current_setting('messagebox.control_purpose',true) = 'integrations.bearer.lookup' AND token_hash = current_setting('messagebox.lookup_credential_sha256',true))));--> statement-breakpoint
CREATE POLICY "cabinet_insert" ON "integrations"."cabinet_launches" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "cabinet_update" ON "integrations"."cabinet_launches" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "cabinet_revocations_select" ON "integrations"."cabinet_revocations" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "cabinet_revocations_insert" ON "integrations"."cabinet_revocations" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');