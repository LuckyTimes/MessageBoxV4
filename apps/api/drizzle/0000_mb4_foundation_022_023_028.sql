CREATE TABLE "audit"."events" (
	"id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"actor_id" uuid,
	"entity_id" uuid,
	"correlation_id" uuid NOT NULL,
	"schema_version" integer NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"action" text NOT NULL,
	"level" text NOT NULL,
	"outcome" text NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "audit"."events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workspaces"."workspaces" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provisioning_operation_id" uuid NOT NULL,
	"state" text NOT NULL,
	"lifecycle_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspaces_provisioning_operation_id_unique" UNIQUE("provisioning_operation_id"),
	CONSTRAINT "workspace_state_valid" CHECK ("workspaces"."workspaces"."state" IN ('provisioning', 'active', 'suspended')),
	CONSTRAINT "workspace_revision_safe" CHECK ("workspaces"."workspaces"."lifecycle_revision" BETWEEN 1 AND 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "workspaces"."workspaces" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."account_assignment_states" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"account_id" uuid NOT NULL,
	"config_version" bigint DEFAULT 1 NOT NULL,
	CONSTRAINT "account_assignment_states_tenant_account_unique" UNIQUE("tenant_id","account_id"),
	CONSTRAINT "account_assignment_states_version_valid" CHECK ("access"."account_assignment_states"."config_version" between 1 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "access"."account_assignment_states" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."account_groups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"account_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	CONSTRAINT "account_groups_tenant_account_group_unique" UNIQUE("tenant_id","account_id","group_id")
);
--> statement-breakpoint
ALTER TABLE "access"."account_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."authority_revisions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"access_revision" bigint DEFAULT 1 NOT NULL,
	CONSTRAINT "authority_revisions_tenant_unique" UNIQUE("tenant_id"),
	CONSTRAINT "authority_revisions_version_valid" CHECK ("access"."authority_revisions"."access_revision" between 1 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "access"."authority_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."groups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"config_version" bigint DEFAULT 1 NOT NULL,
	CONSTRAINT "groups_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "groups_config_version_valid" CHECK ("access"."groups"."config_version" between 1 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "access"."groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."user_groups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	CONSTRAINT "user_groups_tenant_user_group_unique" UNIQUE("tenant_id","user_id","group_id")
);
--> statement-breakpoint
ALTER TABLE "access"."user_groups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."user_send_accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	CONSTRAINT "user_send_accounts_tenant_user_account_unique" UNIQUE("tenant_id","user_id","account_id")
);
--> statement-breakpoint
ALTER TABLE "access"."user_send_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."user_send_policies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"config_version" bigint DEFAULT 1 NOT NULL,
	"mode" text NOT NULL,
	CONSTRAINT "user_send_policies_tenant_user_unique" UNIQUE("tenant_id","user_id"),
	CONSTRAINT "user_send_policies_mode_valid" CHECK ("access"."user_send_policies"."mode" in ('inherit', 'selected')),
	CONSTRAINT "user_send_policies_version_valid" CHECK ("access"."user_send_policies"."config_version" between 1 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "access"."user_send_policies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "access"."change_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"access_revision" bigint,
	"delivery_state" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "change_intents_kind_valid" CHECK ("access"."change_intents"."kind" in ('access_changed', 'group_catalog_changed')),
	CONSTRAINT "change_intents_delivery_valid" CHECK ("access"."change_intents"."delivery_state" in ('pending', 'acked', 'dead_letter')),
	CONSTRAINT "change_intents_revision_valid" CHECK (("access"."change_intents"."kind" = 'access_changed' and "access"."change_intents"."access_revision" is not null and "access"."change_intents"."access_revision" between 1 and 9007199254740991) or ("access"."change_intents"."kind" = 'group_catalog_changed' and "access"."change_intents"."access_revision" is null))
);
--> statement-breakpoint
ALTER TABLE "access"."change_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "access"."account_groups" ADD CONSTRAINT "account_groups_tenant_id_group_id_groups_tenant_id_id_fk" FOREIGN KEY ("tenant_id","group_id") REFERENCES "access"."groups"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."account_groups" ADD CONSTRAINT "account_groups_tenant_id_account_id_account_assignment_states_tenant_id_account_id_fk" FOREIGN KEY ("tenant_id","account_id") REFERENCES "access"."account_assignment_states"("tenant_id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."user_groups" ADD CONSTRAINT "user_groups_tenant_id_group_id_groups_tenant_id_id_fk" FOREIGN KEY ("tenant_id","group_id") REFERENCES "access"."groups"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."user_groups" ADD CONSTRAINT "user_groups_tenant_id_user_id_user_send_policies_tenant_id_user_id_fk" FOREIGN KEY ("tenant_id","user_id") REFERENCES "access"."user_send_policies"("tenant_id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access"."user_send_accounts" ADD CONSTRAINT "user_send_accounts_tenant_id_user_id_user_send_policies_tenant_id_user_id_fk" FOREIGN KEY ("tenant_id","user_id") REFERENCES "access"."user_send_policies"("tenant_id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_tenant_time_id_idx" ON "audit"."events" USING btree ("tenant_id","occurred_at","id");--> statement-breakpoint
CREATE INDEX "events_tenant_actor_idx" ON "audit"."events" USING btree ("tenant_id","actor_id");--> statement-breakpoint
CREATE INDEX "events_tenant_entity_idx" ON "audit"."events" USING btree ("tenant_id","entity_id");--> statement-breakpoint
CREATE INDEX "account_assignment_states_account_idx" ON "access"."account_assignment_states" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "account_groups_account_idx" ON "access"."account_groups" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "account_groups_group_idx" ON "access"."account_groups" USING btree ("tenant_id","group_id");--> statement-breakpoint
CREATE INDEX "user_groups_user_idx" ON "access"."user_groups" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_groups_group_idx" ON "access"."user_groups" USING btree ("tenant_id","group_id");--> statement-breakpoint
CREATE INDEX "user_send_accounts_user_idx" ON "access"."user_send_accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_send_accounts_account_idx" ON "access"."user_send_accounts" USING btree ("tenant_id","account_id");--> statement-breakpoint
CREATE INDEX "user_send_policies_user_idx" ON "access"."user_send_policies" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "change_intents_pending_idx" ON "access"."change_intents" USING btree ("tenant_id","delivery_state","created_at","id");--> statement-breakpoint
CREATE POLICY "events_tenant_select" ON "audit"."events" AS PERMISSIVE FOR SELECT TO public USING ("audit"."events"."tenant_id"::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "events_tenant_insert" ON "audit"."events" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("audit"."events"."tenant_id"::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "workspace_target" ON "workspaces"."workspaces" AS PERMISSIVE FOR ALL TO public USING ("workspaces"."workspaces"."id"::text = current_setting('messagebox.tenant_id', true)) WITH CHECK ("workspaces"."workspaces"."id"::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "account_assignment_states_tenant_policy" ON "access"."account_assignment_states" AS PERMISSIVE FOR ALL TO public USING ("access"."account_assignment_states"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."account_assignment_states"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "account_groups_tenant_policy" ON "access"."account_groups" AS PERMISSIVE FOR ALL TO public USING ("access"."account_groups"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."account_groups"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "authority_revisions_tenant_policy" ON "access"."authority_revisions" AS PERMISSIVE FOR ALL TO public USING ("access"."authority_revisions"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."authority_revisions"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "groups_tenant_policy" ON "access"."groups" AS PERMISSIVE FOR ALL TO public USING ("access"."groups"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."groups"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "user_groups_tenant_policy" ON "access"."user_groups" AS PERMISSIVE FOR ALL TO public USING ("access"."user_groups"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."user_groups"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "user_send_accounts_tenant_policy" ON "access"."user_send_accounts" AS PERMISSIVE FOR ALL TO public USING ("access"."user_send_accounts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."user_send_accounts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "user_send_policies_tenant_policy" ON "access"."user_send_policies" AS PERMISSIVE FOR ALL TO public USING ("access"."user_send_policies"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."user_send_policies"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "change_intents_tenant_policy" ON "access"."change_intents" AS PERMISSIVE FOR ALL TO public USING ("access"."change_intents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("access"."change_intents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);