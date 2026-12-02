CREATE TABLE "identity"."local_auth_bootstraps" (
	"token_hash" "bytea" PRIMARY KEY NOT NULL,
	"csrf_hash" "bytea" NOT NULL,
	"ip_digest" "bytea" NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "local_auth_bootstrap_hashes" CHECK (octet_length("identity"."local_auth_bootstraps"."token_hash") = 32
    AND octet_length("identity"."local_auth_bootstraps"."csrf_hash") = 32 AND octet_length("identity"."local_auth_bootstraps"."ip_digest") = 32),
	CONSTRAINT "local_auth_bootstrap_expiry" CHECK ("identity"."local_auth_bootstraps"."expires_at" = "identity"."local_auth_bootstraps"."created_at" + interval '15 minutes'),
	CONSTRAINT "local_auth_bootstrap_consumed" CHECK ("identity"."local_auth_bootstraps"."consumed_at" IS NULL OR "identity"."local_auth_bootstraps"."consumed_at" >= "identity"."local_auth_bootstraps"."created_at")
);
--> statement-breakpoint
ALTER TABLE "identity"."local_auth_bootstraps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "audit"."account_logs" (
	"id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"operation" text NOT NULL,
	"direction" text NOT NULL,
	"outcome" text NOT NULL,
	"level" text NOT NULL,
	"code" text,
	"http_status" integer,
	"dedupe_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_logs_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "audit"."account_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "workspaces"."workspaces" ADD COLUMN "display_name" text;--> statement-breakpoint
CREATE INDEX "local_auth_bootstrap_ip" ON "identity"."local_auth_bootstraps" USING btree ("ip_digest","created_at");--> statement-breakpoint
CREATE INDEX "local_auth_bootstrap_expiry_idx" ON "identity"."local_auth_bootstraps" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "account_logs_dedupe_idx" ON "audit"."account_logs" USING btree ("tenant_id","account_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "account_logs_time_idx" ON "audit"."account_logs" USING btree ("tenant_id","account_id","created_at","id");--> statement-breakpoint
CREATE INDEX "account_logs_throttle_idx" ON "audit"."account_logs" USING btree ("tenant_id","account_id","operation","code","created_at");--> statement-breakpoint
DROP POLICY "local_auth_sessions_tenant" ON "identity"."local_auth_sessions" CASCADE;--> statement-breakpoint
CREATE POLICY "local_auth_sessions_activate" ON "identity"."local_auth_sessions" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''
          AND current_setting('messagebox.session_action', true) = 'activate'
          AND encode(token_hash, 'hex') = current_setting('messagebox.session_write_sha256', true));--> statement-breakpoint
CREATE POLICY "local_auth_sessions_revoke" ON "identity"."local_auth_sessions" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = '' AND (
          (current_setting('messagebox.session_action', true) = 'activate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_predecessor_sha256', true))
          OR (current_setting('messagebox.session_action', true) = 'terminate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_write_sha256', true)))) WITH CHECK (tenant_id::text = current_setting('messagebox.tenant_id', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = '' AND (
          (current_setting('messagebox.session_action', true) = 'activate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_predecessor_sha256', true))
          OR (current_setting('messagebox.session_action', true) = 'terminate'
            AND encode(token_hash, 'hex') = current_setting('messagebox.session_write_sha256', true))));--> statement-breakpoint
CREATE POLICY "local_auth_sessions_tenant" ON "identity"."local_auth_sessions" AS PERMISSIVE FOR SELECT TO public USING (tenant_id::text = current_setting('messagebox.tenant_id', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "local_auth_bootstrap_read" ON "identity"."local_auth_bootstraps" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.bootstrap.allocate' OR (encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true) AND (current_setting('messagebox.control_purpose', true) = 'identity.bootstrap.restore' OR coalesce(current_setting('messagebox.control_purpose', true), '') = ''
  AND coalesce(current_setting('messagebox.tenant_id', true), '') <> '')));--> statement-breakpoint
CREATE POLICY "local_auth_bootstrap_insert" ON "identity"."local_auth_bootstraps" AS PERMISSIVE FOR INSERT TO public WITH CHECK (current_setting('messagebox.control_purpose', true) = 'identity.bootstrap.allocate' AND encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true)
    AND encode(ip_digest, 'hex') = current_setting('messagebox.bootstrap_ip_sha256', true));--> statement-breakpoint
CREATE POLICY "local_auth_bootstrap_consume" ON "identity"."local_auth_bootstraps" AS PERMISSIVE FOR UPDATE TO public USING (encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''
  AND coalesce(current_setting('messagebox.tenant_id', true), '') <> '') WITH CHECK (encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true) AND coalesce(current_setting('messagebox.control_purpose', true), '') = ''
  AND coalesce(current_setting('messagebox.tenant_id', true), '') <> '');--> statement-breakpoint
CREATE POLICY "local_auth_bootstrap_cleanup" ON "identity"."local_auth_bootstraps" AS PERMISSIVE FOR DELETE TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.bootstrap.allocate' AND "identity"."local_auth_bootstraps"."expires_at" <= clock_timestamp());--> statement-breakpoint
CREATE POLICY "account_logs_select" ON "audit"."account_logs" AS PERMISSIVE FOR SELECT TO public USING ("audit"."account_logs"."tenant_id"::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "account_logs_insert" ON "audit"."account_logs" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("audit"."account_logs"."tenant_id"::text = current_setting('messagebox.tenant_id', true));