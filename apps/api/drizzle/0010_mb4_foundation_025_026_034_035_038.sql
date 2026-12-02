CREATE TABLE "identity"."platform_credentials" (
	"principal_id" uuid PRIMARY KEY NOT NULL,
	"encoded_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "identity"."platform_credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."platform_grants" (
	"principal_id" uuid PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"enabled" boolean NOT NULL,
	"grant_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_grants_role" CHECK ("identity"."platform_grants"."role" = 'platform_admin'),
	CONSTRAINT "platform_grants_revision" CHECK ("identity"."platform_grants"."grant_revision" >= 1)
);
--> statement-breakpoint
ALTER TABLE "identity"."platform_grants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."platform_principals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean NOT NULL,
	"credential_revision" bigint NOT NULL,
	"auth_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_principals_revisions" CHECK ("identity"."platform_principals"."credential_revision" >= 1 AND "identity"."platform_principals"."auth_revision" >= 1)
);
--> statement-breakpoint
ALTER TABLE "identity"."platform_principals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."platform_auth_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"principal_id" uuid NOT NULL,
	"token_hash" "bytea" NOT NULL,
	"csrf_hash" "bytea" NOT NULL,
	"credential_revision" bigint NOT NULL,
	"auth_revision" bigint NOT NULL,
	"grant_revision" bigint NOT NULL,
	"row_version" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "platform_auth_sessions_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "platform_auth_sessions_hashes" CHECK (octet_length("identity"."platform_auth_sessions"."token_hash") = 32 AND octet_length("identity"."platform_auth_sessions"."csrf_hash") = 32),
	CONSTRAINT "platform_auth_sessions_revisions" CHECK ("identity"."platform_auth_sessions"."credential_revision" >= 1 AND "identity"."platform_auth_sessions"."auth_revision" >= 1 AND "identity"."platform_auth_sessions"."grant_revision" >= 1 AND "identity"."platform_auth_sessions"."row_version" >= 1),
	CONSTRAINT "platform_auth_sessions_expiry_bounds" CHECK ("identity"."platform_auth_sessions"."expires_at" > "identity"."platform_auth_sessions"."created_at" AND "identity"."platform_auth_sessions"."expires_at" <= "identity"."platform_auth_sessions"."created_at" + interval '12 hours'),
	CONSTRAINT "platform_auth_sessions_revocation_time" CHECK ("identity"."platform_auth_sessions"."revoked_at" IS NULL OR "identity"."platform_auth_sessions"."revoked_at" >= "identity"."platform_auth_sessions"."created_at")
);
--> statement-breakpoint
ALTER TABLE "identity"."platform_auth_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."conversations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	"identity" jsonb NOT NULL,
	"kind" text DEFAULT 'unknown' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversations_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "conversations_tenant_id_account_unique" UNIQUE("tenant_id","id","account_id"),
	CONSTRAINT "conversations_tenant_account_external_unique" UNIQUE("tenant_id","account_id","external_id"),
	CONSTRAINT "conversations_kind_valid" CHECK ("messaging"."conversations"."kind" in ('direct', 'group', 'channel', 'unknown'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."conversations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."responsibilities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"started_by_user_id" uuid,
	"ended_by_user_id" uuid,
	"group_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"close_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "responsibilities_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "responsibilities_tenant_subject_id_unique" UNIQUE("tenant_id","subject_id","id"),
	CONSTRAINT "responsibilities_boundary_valid" CHECK (("messaging"."responsibilities"."ended_at" is null and "messaging"."responsibilities"."close_reason" is null and "messaging"."responsibilities"."ended_by_user_id" is null)
      or ("messaging"."responsibilities"."ended_at" is not null and "messaging"."responsibilities"."close_reason" is not null and "messaging"."responsibilities"."ended_at" >= "messaging"."responsibilities"."started_at"))
);
--> statement-breakpoint
ALTER TABLE "messaging"."responsibilities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."messages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"external_id" text,
	"session_id" uuid,
	"history_group_id" uuid,
	"direction" text NOT NULL,
	"source" text NOT NULL,
	"author" jsonb NOT NULL,
	"sender" jsonb,
	"content" jsonb,
	"occurred_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
	"text" text,
	"status" text,
	"error" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "messages_tenant_provider_identity_unique" UNIQUE("tenant_id","account_id","conversation_id","external_id"),
	CONSTRAINT "messages_direction_valid" CHECK ("messaging"."messages"."direction" in ('inbound', 'outbound'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "identity"."platform_credentials" ADD CONSTRAINT "platform_credentials_principal" FOREIGN KEY ("principal_id") REFERENCES "identity"."platform_principals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity"."platform_grants" ADD CONSTRAINT "platform_grants_principal" FOREIGN KEY ("principal_id") REFERENCES "identity"."platform_principals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."conversations" ADD CONSTRAINT "conversations_subject_tenant_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."responsibilities" ADD CONSTRAINT "responsibilities_subject_tenant_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."messages" ADD CONSTRAINT "messages_subject_tenant_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."messages" ADD CONSTRAINT "messages_conversation_account_tenant_fk" FOREIGN KEY ("tenant_id","conversation_id","account_id") REFERENCES "messaging"."conversations"("tenant_id","id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."messages" ADD CONSTRAINT "messages_session_tenant_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "messaging"."responsibilities"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "platform_principals_email" ON "identity"."platform_principals" USING btree (lower("email" COLLATE pg_catalog."und-x-icu"));--> statement-breakpoint
CREATE INDEX "platform_auth_sessions_principal" ON "identity"."platform_auth_sessions" USING btree ("principal_id");--> statement-breakpoint
CREATE INDEX "platform_auth_sessions_expiry" ON "identity"."platform_auth_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "conversations_tenant_subject_id_idx" ON "messaging"."conversations" USING btree ("tenant_id","subject_id","id");--> statement-breakpoint
CREATE INDEX "conversations_tenant_account_id_idx" ON "messaging"."conversations" USING btree ("tenant_id","account_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "responsibilities_one_active" ON "messaging"."responsibilities" USING btree ("tenant_id","subject_id") WHERE "messaging"."responsibilities"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "responsibilities_subject_history_idx" ON "messaging"."responsibilities" USING btree ("tenant_id","subject_id","started_at","id");--> statement-breakpoint
CREATE INDEX "responsibilities_owner_idx" ON "messaging"."responsibilities" USING btree ("tenant_id","owner_user_id");--> statement-breakpoint
CREATE INDEX "responsibilities_group_idx" ON "messaging"."responsibilities" USING btree ("tenant_id","group_id");--> statement-breakpoint
CREATE INDEX "responsibilities_started_by_idx" ON "messaging"."responsibilities" USING btree ("tenant_id","started_by_user_id");--> statement-breakpoint
CREATE INDEX "responsibilities_ended_by_idx" ON "messaging"."responsibilities" USING btree ("tenant_id","ended_by_user_id");--> statement-breakpoint
CREATE INDEX "messages_subject_time_idx" ON "messaging"."messages" USING btree ("tenant_id","subject_id","occurred_at","id");--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "messaging"."messages" USING btree ("tenant_id","conversation_id");--> statement-breakpoint
CREATE INDEX "messages_session_idx" ON "messaging"."messages" USING btree ("tenant_id","session_id");--> statement-breakpoint
CREATE INDEX "messages_history_group_idx" ON "messaging"."messages" USING btree ("tenant_id","history_group_id");--> statement-breakpoint
CREATE POLICY "platform_credentials_lookup" ON "identity"."platform_credentials" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.platform-credential.lookup'
      AND EXISTS (SELECT 1 FROM identity.platform_principals lookup_principal
        WHERE lookup_principal.id = "identity"."platform_credentials"."principal_id"
        AND lower(lookup_principal.email COLLATE pg_catalog."und-x-icu") = current_setting('messagebox.platform_email_normalized', true)));--> statement-breakpoint
CREATE POLICY "platform_credentials_current" ON "identity"."platform_credentials" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.platform-authority.current' AND "identity"."platform_credentials"."principal_id"::text = current_setting('messagebox.platform_principal_id', true));--> statement-breakpoint
CREATE POLICY "platform_grants_lookup" ON "identity"."platform_grants" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.platform-credential.lookup'
      AND EXISTS (SELECT 1 FROM identity.platform_principals lookup_principal
        WHERE lookup_principal.id = "identity"."platform_grants"."principal_id"
        AND lower(lookup_principal.email COLLATE pg_catalog."und-x-icu") = current_setting('messagebox.platform_email_normalized', true)));--> statement-breakpoint
CREATE POLICY "platform_grants_current" ON "identity"."platform_grants" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.platform-authority.current' AND "identity"."platform_grants"."principal_id"::text = current_setting('messagebox.platform_principal_id', true));--> statement-breakpoint
CREATE POLICY "platform_principals_lookup" ON "identity"."platform_principals" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.platform-credential.lookup'
      AND lower("identity"."platform_principals"."email" COLLATE pg_catalog."und-x-icu") = current_setting('messagebox.platform_email_normalized', true));--> statement-breakpoint
CREATE POLICY "platform_principals_current" ON "identity"."platform_principals" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.platform-authority.current' AND "identity"."platform_principals"."id"::text = current_setting('messagebox.platform_principal_id', true));--> statement-breakpoint
CREATE POLICY "platform_auth_sessions_lookup" ON "identity"."platform_auth_sessions" AS PERMISSIVE FOR SELECT TO public USING (principal_id::text = current_setting('messagebox.platform_principal_id', true)
 AND encode(token_hash, 'hex') = current_setting('messagebox.platform_session_sha256', true)
    AND current_setting('messagebox.control_purpose', true) IN ('identity.platform-session.lookup', 'identity.platform-session.current'));--> statement-breakpoint
CREATE POLICY "conversations_tenant_select" ON "messaging"."conversations" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."conversations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "conversations_tenant_insert" ON "messaging"."conversations" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."conversations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "conversations_tenant_update" ON "messaging"."conversations" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."conversations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."conversations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "responsibilities_tenant_select" ON "messaging"."responsibilities" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."responsibilities"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "responsibilities_tenant_insert" ON "messaging"."responsibilities" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."responsibilities"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "responsibilities_tenant_update" ON "messaging"."responsibilities" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."responsibilities"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."responsibilities"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "messages_tenant_select" ON "messaging"."messages" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."messages"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "messages_tenant_insert" ON "messaging"."messages" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."messages"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);