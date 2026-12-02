CREATE SCHEMA "identity";
--> statement-breakpoint
CREATE TABLE "identity"."password_credentials" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"encoded_hash" text NOT NULL,
	"credential_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "password_credentials_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "credentials_revision" CHECK ("identity"."password_credentials"."credential_revision" >= 1)
);
--> statement-breakpoint
ALTER TABLE "identity"."password_credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."memberships" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"enabled" boolean NOT NULL,
	"has_owner_grant" boolean NOT NULL,
	"config_version" bigint NOT NULL,
	"membership_revision" bigint NOT NULL,
	"auth_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memberships_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "memberships_tenant_id_user" UNIQUE("tenant_id","id","user_id"),
	CONSTRAINT "memberships_role" CHECK ("identity"."memberships"."role" IN ('manager', 'supervisor', 'tenant_admin')),
	CONSTRAINT "memberships_owner_role" CHECK (NOT "identity"."memberships"."has_owner_grant" OR "identity"."memberships"."role" = 'tenant_admin'),
	CONSTRAINT "memberships_revisions" CHECK ("identity"."memberships"."config_version" >= 1 AND "identity"."memberships"."membership_revision" >= 1 AND "identity"."memberships"."auth_revision" >= 1)
);
--> statement-breakpoint
ALTER TABLE "identity"."memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_tenant_id_id" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "identity"."users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."change_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"config_version" bigint NOT NULL,
	"membership_revision" bigint NOT NULL,
	"credential_revision" bigint NOT NULL,
	"auth_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identity_intents_tenant_event" UNIQUE("tenant_id","id"),
	CONSTRAINT "identity_intent_reason" CHECK ("identity"."change_intents"."reason" IN ('membership_created', 'membership_changed', 'credential_changed', 'authentication_revoked'))
);
--> statement-breakpoint
ALTER TABLE "identity"."change_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."change_intent_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"consumer" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identity_receipt_delivery" UNIQUE("tenant_id","event_id","consumer"),
	CONSTRAINT "identity_receipt_consumer" CHECK ("identity"."change_intent_receipts"."consumer" = 'realtime')
);
--> statement-breakpoint
ALTER TABLE "identity"."change_intent_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."local_auth_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"membership_id" uuid NOT NULL,
	"token_hash" "bytea" NOT NULL,
	"csrf_hash" "bytea" NOT NULL,
	"credential_revision" bigint NOT NULL,
	"auth_revision" bigint NOT NULL,
	"membership_revision" bigint NOT NULL,
	"row_version" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "local_auth_sessions_tenant_hash" UNIQUE("tenant_id","token_hash"),
	CONSTRAINT "local_auth_sessions_hash_lengths" CHECK (octet_length("identity"."local_auth_sessions"."token_hash") = 32 AND octet_length("identity"."local_auth_sessions"."csrf_hash") = 32),
	CONSTRAINT "local_auth_sessions_revisions" CHECK ("identity"."local_auth_sessions"."credential_revision" >= 1 AND "identity"."local_auth_sessions"."auth_revision" >= 1 AND "identity"."local_auth_sessions"."membership_revision" >= 1 AND "identity"."local_auth_sessions"."row_version" >= 1),
	CONSTRAINT "local_auth_sessions_expiry_bounds" CHECK ("identity"."local_auth_sessions"."expires_at" > "identity"."local_auth_sessions"."created_at" AND "identity"."local_auth_sessions"."expires_at" <= "identity"."local_auth_sessions"."created_at" + interval '12 hours'),
	CONSTRAINT "local_auth_sessions_revocation_time" CHECK ("identity"."local_auth_sessions"."revoked_at" IS NULL OR "identity"."local_auth_sessions"."revoked_at" >= "identity"."local_auth_sessions"."created_at")
);
--> statement-breakpoint
ALTER TABLE "identity"."local_auth_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "identity"."password_credentials" ADD CONSTRAINT "credentials_tenant_user" FOREIGN KEY ("tenant_id","user_id") REFERENCES "identity"."users"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity"."memberships" ADD CONSTRAINT "memberships_tenant_user" FOREIGN KEY ("tenant_id","user_id") REFERENCES "identity"."users"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity"."change_intent_receipts" ADD CONSTRAINT "identity_receipt_event" FOREIGN KEY ("tenant_id","event_id") REFERENCES "identity"."change_intents"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity"."local_auth_sessions" ADD CONSTRAINT "local_auth_sessions_membership" FOREIGN KEY ("tenant_id","membership_id","user_id") REFERENCES "identity"."memberships"("tenant_id","id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credentials_tenant_user_idx" ON "identity"."password_credentials" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE INDEX "memberships_tenant_user_idx" ON "identity"."memberships" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_tenant_email" ON "identity"."users" USING btree ("tenant_id",lower("email" COLLATE pg_catalog."und-x-icu"));--> statement-breakpoint
CREATE INDEX "identity_intents_pending" ON "identity"."change_intents" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
CREATE INDEX "identity_intents_user" ON "identity"."change_intents" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE INDEX "identity_intents_actor" ON "identity"."change_intents" USING btree ("tenant_id","actor_user_id");--> statement-breakpoint
CREATE INDEX "local_auth_sessions_tenant_user" ON "identity"."local_auth_sessions" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE INDEX "local_auth_sessions_membership_idx" ON "identity"."local_auth_sessions" USING btree ("tenant_id","membership_id","user_id");--> statement-breakpoint
CREATE INDEX "local_auth_sessions_expiry" ON "identity"."local_auth_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE POLICY "identity_credentials_tenant" ON "identity"."password_credentials" AS PERMISSIVE FOR ALL TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true)) WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "identity_memberships_tenant" ON "identity"."memberships" AS PERMISSIVE FOR ALL TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true)) WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "identity_users_tenant" ON "identity"."users" AS PERMISSIVE FOR ALL TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true)) WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "identity_intents_tenant" ON "identity"."change_intents" AS PERMISSIVE FOR ALL TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true)) WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "identity_receipts_tenant" ON "identity"."change_intent_receipts" AS PERMISSIVE FOR ALL TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true)) WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "local_auth_sessions_lookup" ON "identity"."local_auth_sessions" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.session.lookup'
          AND tenant_id::text = current_setting('messagebox.lookup_tenant_id', true)
          AND encode(token_hash, 'hex') = current_setting('messagebox.lookup_credential_sha256', true));--> statement-breakpoint
CREATE POLICY "local_auth_sessions_tenant" ON "identity"."local_auth_sessions" AS PERMISSIVE FOR ALL TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');