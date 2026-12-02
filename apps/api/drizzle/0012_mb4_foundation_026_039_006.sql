CREATE TABLE "messaging"."message_reads" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"reader_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"read_at" timestamp(6) with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "message_reads_exact_unique" UNIQUE("tenant_id","session_id","reader_id","message_id")
);
--> statement-breakpoint
ALTER TABLE "messaging"."message_reads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."provider_read_watermarks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"external_conversation_id" text NOT NULL,
	"max_message_id" bigint NOT NULL,
	"observed_at" timestamp(6) with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_read_watermarks_peer_unique" UNIQUE("tenant_id","account_id","external_conversation_id"),
	CONSTRAINT "provider_read_watermarks_message_bound" CHECK ("messaging"."provider_read_watermarks"."max_message_id" between 1 and 2147483647),
	CONSTRAINT "provider_read_watermarks_peer_bound" CHECK ("messaging"."provider_read_watermarks"."external_conversation_id" ~ '^[1-9][0-9]{0,18}$' and (length("messaging"."provider_read_watermarks"."external_conversation_id") < 19 or "messaging"."provider_read_watermarks"."external_conversation_id" collate "C" <= '9223372036854775807'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_watermarks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."message_reads" ADD CONSTRAINT "message_reads_session_tenant_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "messaging"."responsibilities"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."message_reads" ADD CONSTRAINT "message_reads_message_tenant_fk" FOREIGN KEY ("tenant_id","message_id") REFERENCES "messaging"."messages"("tenant_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "message_reads_message_idx" ON "messaging"."message_reads" USING btree ("tenant_id","message_id");--> statement-breakpoint
CREATE INDEX "message_reads_reader_idx" ON "messaging"."message_reads" USING btree ("tenant_id","reader_id");--> statement-breakpoint
CREATE POLICY "subjects_tenant_update" ON "messaging"."subjects" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "local_auth_bootstrap_platform_read" ON "identity"."local_auth_bootstraps" AS PERMISSIVE FOR SELECT TO public USING (encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true) AND current_setting('messagebox.control_purpose', true) IN ('identity.platform-bootstrap.current', 'identity.platform-bootstrap.consume'));--> statement-breakpoint
CREATE POLICY "local_auth_bootstrap_platform_consume" ON "identity"."local_auth_bootstraps" AS PERMISSIVE FOR UPDATE TO public USING (encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true) AND current_setting('messagebox.control_purpose', true) = 'identity.platform-bootstrap.consume') WITH CHECK (encode(token_hash, 'hex') = current_setting('messagebox.bootstrap_sha256', true) AND current_setting('messagebox.control_purpose', true) = 'identity.platform-bootstrap.consume');--> statement-breakpoint
CREATE POLICY "platform_auth_sessions_write_read" ON "identity"."platform_auth_sessions" AS PERMISSIVE FOR SELECT TO public USING (principal_id::text = current_setting('messagebox.platform_principal_id', true)
 AND encode(token_hash, 'hex') = current_setting('messagebox.platform_write_session_sha256', true)
    AND current_setting('messagebox.control_purpose', true) IN ('identity.platform-session.issue', 'identity.platform-session.revoke'));--> statement-breakpoint
CREATE POLICY "platform_auth_sessions_issue" ON "identity"."platform_auth_sessions" AS PERMISSIVE FOR INSERT TO public WITH CHECK (principal_id::text = current_setting('messagebox.platform_principal_id', true)
 AND encode(token_hash, 'hex') = current_setting('messagebox.platform_write_session_sha256', true)
    AND current_setting('messagebox.control_purpose', true) = 'identity.platform-session.issue');--> statement-breakpoint
CREATE POLICY "platform_auth_sessions_revoke" ON "identity"."platform_auth_sessions" AS PERMISSIVE FOR UPDATE TO public USING (principal_id::text = current_setting('messagebox.platform_principal_id', true)
 AND encode(token_hash, 'hex') = current_setting('messagebox.platform_write_session_sha256', true)
    AND current_setting('messagebox.control_purpose', true) = 'identity.platform-session.revoke') WITH CHECK (principal_id::text = current_setting('messagebox.platform_principal_id', true)
 AND encode(token_hash, 'hex') = current_setting('messagebox.platform_write_session_sha256', true) AND current_setting('messagebox.control_purpose', true) = 'identity.platform-session.revoke');--> statement-breakpoint
CREATE POLICY "message_reads_tenant_select" ON "messaging"."message_reads" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."message_reads"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "message_reads_tenant_insert" ON "messaging"."message_reads" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."message_reads"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_watermarks_tenant_select" ON "messaging"."provider_read_watermarks" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."provider_read_watermarks"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_watermarks_tenant_insert" ON "messaging"."provider_read_watermarks" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."provider_read_watermarks"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_watermarks_tenant_update" ON "messaging"."provider_read_watermarks" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."provider_read_watermarks"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."provider_read_watermarks"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);