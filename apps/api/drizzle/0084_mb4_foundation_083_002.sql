CREATE TABLE "integrations"."d03_assertion_replays" (
	"tenant_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"jti_hash" text NOT NULL,
	"confirmation_hash" text,
	"retain_until" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "d03_assertion_replays_tenant_id_integration_id_jti_hash_pk" PRIMARY KEY("tenant_id","integration_id","jti_hash")
);
--> statement-breakpoint
ALTER TABLE "integrations"."d03_assertion_replays" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "d03_assertion_replays_select" ON "integrations"."d03_assertion_replays" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id',true),'')::uuid AND coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "d03_assertion_replays_insert" ON "integrations"."d03_assertion_replays" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id',true),'')::uuid AND coalesce(current_setting('messagebox.control_purpose',true),'') = '');