CREATE TABLE "access"."realtime_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_realtime_receipt" UNIQUE("tenant_id","event_id")
);
--> statement-breakpoint
ALTER TABLE "access"."realtime_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "realtime"."subscription_bindings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"broker_subject" text NOT NULL,
	"membership_revision" bigint NOT NULL,
	"credential_revision" bigint NOT NULL,
	"auth_revision" bigint NOT NULL,
	"access_revision" bigint NOT NULL,
	"lifecycle_revision" bigint NOT NULL,
	"integration_id" uuid,
	"integration_revision" bigint,
	"lineage_id" uuid,
	"external_hash" text,
	"disconnected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_broker_subject" UNIQUE("broker_subject"),
	CONSTRAINT "subscription_subject_format" CHECK ("realtime"."subscription_bindings"."broker_subject" ~ '^[A-Za-z0-9_-]{43}$'),
	CONSTRAINT "subscription_revisions_positive" CHECK (least("realtime"."subscription_bindings"."membership_revision","realtime"."subscription_bindings"."credential_revision","realtime"."subscription_bindings"."auth_revision","realtime"."subscription_bindings"."access_revision","realtime"."subscription_bindings"."lifecycle_revision") > 0),
	CONSTRAINT "subscription_cabinet_binding" CHECK (num_nonnulls("realtime"."subscription_bindings"."integration_id","realtime"."subscription_bindings"."integration_revision","realtime"."subscription_bindings"."lineage_id","realtime"."subscription_bindings"."external_hash") in (0,4)
    and ("realtime"."subscription_bindings"."integration_revision" is null or "realtime"."subscription_bindings"."integration_revision">0)
    and ("realtime"."subscription_bindings"."external_hash" is null or "realtime"."subscription_bindings"."external_hash" ~ '^[a-f0-9]{64}$'))
);
--> statement-breakpoint
ALTER TABLE "realtime"."subscription_bindings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workspaces"."change_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"lifecycle_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_privacy_revision" UNIQUE("tenant_id","lifecycle_revision"),
	CONSTRAINT "workspace_privacy_event" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "workspaces"."change_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workspaces"."realtime_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_realtime_receipt" UNIQUE("tenant_id","event_id")
);
--> statement-breakpoint
ALTER TABLE "workspaces"."realtime_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "identity"."change_intents" DROP CONSTRAINT "identity_intent_reason";--> statement-breakpoint
ALTER TABLE "identity"."change_intents" ADD COLUMN "session_id" uuid;--> statement-breakpoint
ALTER TABLE "integrations"."change_intents" ADD COLUMN "target_kind" text;--> statement-breakpoint
ALTER TABLE "integrations"."change_intents" ADD COLUMN "target_key" text;--> statement-breakpoint
ALTER TABLE "access"."realtime_receipts" ADD CONSTRAINT "access_realtime_event_fk" FOREIGN KEY ("event_id") REFERENCES "access"."change_intents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspaces"."realtime_receipts" ADD CONSTRAINT "workspace_realtime_event_fk" FOREIGN KEY ("tenant_id","event_id") REFERENCES "workspaces"."change_intents"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "subscription_privacy_user" ON "realtime"."subscription_bindings" USING btree ("tenant_id","user_id","id") WHERE "realtime"."subscription_bindings"."disconnected_at" is null;--> statement-breakpoint
CREATE INDEX "subscription_privacy_tenant" ON "realtime"."subscription_bindings" USING btree ("tenant_id","id") WHERE "realtime"."subscription_bindings"."disconnected_at" is null;--> statement-breakpoint
CREATE INDEX "subscription_privacy_integration" ON "realtime"."subscription_bindings" USING btree ("tenant_id","integration_id","id") WHERE "realtime"."subscription_bindings"."disconnected_at" is null;--> statement-breakpoint
CREATE INDEX "workspace_privacy_pending" ON "workspaces"."change_intents" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
ALTER TABLE "identity"."change_intents" ADD CONSTRAINT "identity_intent_session_scope" CHECK (("identity"."change_intents"."reason"='session_revoked') = ("identity"."change_intents"."session_id" is not null));--> statement-breakpoint
ALTER TABLE "identity"."change_intents" ADD CONSTRAINT "identity_intent_reason" CHECK ("identity"."change_intents"."reason" IN ('membership_created', 'membership_changed', 'credential_changed', 'authentication_revoked', 'session_revoked'));--> statement-breakpoint
ALTER TABLE "integrations"."change_intents" ADD CONSTRAINT "integration_privacy_target" CHECK (("integrations"."change_intents"."target_kind" is null and "integrations"."change_intents"."target_key" is null) or
        ("integrations"."change_intents"."target_kind" is not null and "integrations"."change_intents"."target_key" is not null and
         (("integrations"."change_intents"."target_kind" in ('session','lineage') and "integrations"."change_intents"."target_key" ~ '^[0-9a-f-]{36}$') or
          ("integrations"."change_intents"."target_kind"='external' and "integrations"."change_intents"."target_key" ~ '^[0-9a-f]{64}$'))));--> statement-breakpoint
CREATE POLICY "access_realtime_receipt_select" ON "access"."realtime_receipts" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "access_realtime_receipt_insert" ON "access"."realtime_receipts" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '' and exists (select 1 from "access"."change_intents" where "access"."change_intents"."id"="access"."realtime_receipts"."event_id" and "access"."change_intents"."tenant_id"="access"."realtime_receipts"."tenant_id" and "access"."change_intents"."kind"='access_changed'));--> statement-breakpoint
CREATE POLICY "subscription_privacy_select" ON "realtime"."subscription_bindings" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "subscription_privacy_insert" ON "realtime"."subscription_bindings" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "subscription_privacy_update" ON "realtime"."subscription_bindings" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "workspace_privacy_select" ON "workspaces"."change_intents" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "workspace_privacy_insert" ON "workspaces"."change_intents" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "workspace_realtime_receipt_select" ON "workspaces"."realtime_receipts" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');--> statement-breakpoint
CREATE POLICY "workspace_realtime_receipt_insert" ON "workspaces"."realtime_receipts" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and coalesce(current_setting('messagebox.control_purpose',true),'') = '');