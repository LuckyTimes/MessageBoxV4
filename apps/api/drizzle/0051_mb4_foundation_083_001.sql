CREATE TABLE "integrations"."dialog_launches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"token_hash" text,
	"payload" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dialog_code_unique" UNIQUE("tenant_id","code_hash"),
	CONSTRAINT "dialog_token_unique" UNIQUE("tenant_id","token_hash")
);
--> statement-breakpoint
ALTER TABLE "integrations"."dialog_launches" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "dialog_integration_idx" ON "integrations"."dialog_launches" USING btree ("tenant_id","integration_id");--> statement-breakpoint
CREATE POLICY "dialog_select" ON "integrations"."dialog_launches" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id',true),'')::uuid AND coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "dialog_lookup" ON "integrations"."dialog_launches" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.lookup_tenant_id',true),'')::uuid AND ((current_setting('messagebox.control_purpose',true) = 'integrations.dialog.code.lookup' AND code_hash = current_setting('messagebox.lookup_credential_sha256',true)) OR (current_setting('messagebox.control_purpose',true) = 'integrations.dialog.bearer.lookup' AND token_hash = current_setting('messagebox.lookup_credential_sha256',true))));--> statement-breakpoint
CREATE POLICY "dialog_insert" ON "integrations"."dialog_launches" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id',true),'')::uuid AND coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "dialog_update" ON "integrations"."dialog_launches" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id',true),'')::uuid AND coalesce(current_setting('messagebox.control_purpose',true),'') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id',true),'')::uuid AND coalesce(current_setting('messagebox.control_purpose',true),'') = '');