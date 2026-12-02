CREATE TABLE "connections"."platform_connector_configurations" (
	"provider" text NOT NULL,
	"connector_id" text NOT NULL,
	"selection_digest" text NOT NULL,
	"config_version" bigint NOT NULL,
	"changed_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_connector_configurations_provider_connector_id_pk" PRIMARY KEY("provider","connector_id"),
	CONSTRAINT "platform_connector_provider" CHECK ("connections"."platform_connector_configurations"."provider" IN ('telegram', 'whatsapp', 'max')),
	CONSTRAINT "platform_connector_id" CHECK ("connections"."platform_connector_configurations"."connector_id" ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$'),
	CONSTRAINT "platform_connector_selection" CHECK ("connections"."platform_connector_configurations"."selection_digest" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "platform_connector_version" CHECK ("connections"."platform_connector_configurations"."config_version" BETWEEN 1 AND 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "connections"."platform_connector_configurations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "audit"."platform_connector_changes" (
	"provider" text NOT NULL,
	"connector_id" text NOT NULL,
	"config_version" bigint NOT NULL,
	"actor_id" uuid NOT NULL,
	"correlation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_connector_changes_provider_connector_id_config_version_pk" PRIMARY KEY("provider","connector_id","config_version"),
	CONSTRAINT "platform_connector_change_provider" CHECK ("audit"."platform_connector_changes"."provider" IN ('telegram', 'whatsapp', 'max')),
	CONSTRAINT "platform_connector_change_id" CHECK ("audit"."platform_connector_changes"."connector_id" ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$'),
	CONSTRAINT "platform_connector_change_version" CHECK ("audit"."platform_connector_changes"."config_version" BETWEEN 1 AND 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "audit"."platform_connector_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_connector_read" ON "connections"."platform_connector_configurations" AS PERMISSIVE FOR SELECT TO public USING ((nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
  AND provider = current_setting('messagebox.platform_connector_provider', true)
  AND connector_id = current_setting('messagebox.platform_connector_id', true)
  AND current_setting('messagebox.control_purpose', true) = 'connections.connector-configuration'
  AND nullif(current_setting('messagebox.platform_principal_id', true), '') IS NOT NULL) OR (nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
  AND provider = current_setting('messagebox.platform_connector_provider', true)
  AND connector_id = current_setting('messagebox.platform_connector_id', true)
  AND current_setting('messagebox.control_purpose', true) = 'connections.connector.runtime'
  AND nullif(current_setting('messagebox.platform_principal_id', true), '') IS NULL));--> statement-breakpoint
CREATE POLICY "platform_connector_insert" ON "connections"."platform_connector_configurations" AS PERMISSIVE FOR INSERT TO public WITH CHECK (nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
  AND provider = current_setting('messagebox.platform_connector_provider', true)
  AND connector_id = current_setting('messagebox.platform_connector_id', true)
  AND current_setting('messagebox.control_purpose', true) = 'connections.connector-configuration'
  AND nullif(current_setting('messagebox.platform_principal_id', true), '') IS NOT NULL
  AND changed_by::text = current_setting('messagebox.platform_principal_id', true));--> statement-breakpoint
CREATE POLICY "platform_connector_update" ON "connections"."platform_connector_configurations" AS PERMISSIVE FOR UPDATE TO public USING (nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
  AND provider = current_setting('messagebox.platform_connector_provider', true)
  AND connector_id = current_setting('messagebox.platform_connector_id', true)
  AND current_setting('messagebox.control_purpose', true) = 'connections.connector-configuration'
  AND nullif(current_setting('messagebox.platform_principal_id', true), '') IS NOT NULL) WITH CHECK (nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
  AND provider = current_setting('messagebox.platform_connector_provider', true)
  AND connector_id = current_setting('messagebox.platform_connector_id', true)
  AND current_setting('messagebox.control_purpose', true) = 'connections.connector-configuration'
  AND nullif(current_setting('messagebox.platform_principal_id', true), '') IS NOT NULL
  AND changed_by::text = current_setting('messagebox.platform_principal_id', true));--> statement-breakpoint
CREATE POLICY "platform_connector_change_insert" ON "audit"."platform_connector_changes" AS PERMISSIVE FOR INSERT TO public WITH CHECK (current_setting('messagebox.control_purpose', true) = 'audit.platform-connector.changed'
        AND nullif(current_setting('messagebox.tenant_id', true), '') IS NULL
        AND "audit"."platform_connector_changes"."provider" = current_setting('messagebox.platform_connector_provider', true)
        AND "audit"."platform_connector_changes"."connector_id" = current_setting('messagebox.platform_connector_id', true)
        AND "audit"."platform_connector_changes"."actor_id"::text = current_setting('messagebox.platform_principal_id', true));