CREATE TABLE "audit"."platform_security_failures" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid,
	"actor_id" uuid,
	"action" text NOT NULL,
	"reason" text NOT NULL,
	"http_status" integer NOT NULL,
	"correlation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_security_unknown_identity" CHECK ("audit"."platform_security_failures"."tenant_id" IS NULL AND "audit"."platform_security_failures"."actor_id" IS NULL),
	CONSTRAINT "platform_security_action" CHECK ("audit"."platform_security_failures"."action" IN ('authentication_denied','sso_denied','embed_denied')),
	CONSTRAINT "platform_security_reason_status" CHECK (("audit"."platform_security_failures"."reason" IN ('AUTHENTICATION_REQUIRED','SESSION_UNAVAILABLE') AND "audit"."platform_security_failures"."http_status" = 401) OR ("audit"."platform_security_failures"."reason" = 'ACCESS_DENIED' AND "audit"."platform_security_failures"."http_status" = 403) OR ("audit"."platform_security_failures"."reason" = 'LAUNCH_UNAVAILABLE' AND "audit"."platform_security_failures"."http_status" = 410 AND "audit"."platform_security_failures"."action" <> 'authentication_denied') OR ("audit"."platform_security_failures"."reason" = 'RATE_LIMITED' AND "audit"."platform_security_failures"."http_status" = 429))
);
--> statement-breakpoint
ALTER TABLE "audit"."platform_security_failures" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "workspaces"."provisioning_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"deployment_id" text NOT NULL,
	"platform_principal_id" uuid NOT NULL,
	"intent_key" text NOT NULL,
	"tenant_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"fingerprint_key_id" text NOT NULL,
	"fingerprint_digest" text NOT NULL,
	"state" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provisioning_intents_tenant_id_unique" UNIQUE("tenant_id"),
	CONSTRAINT "provisioning_intents_owner_id_unique" UNIQUE("owner_id"),
	CONSTRAINT "provisioning_intents_actor_key" UNIQUE("deployment_id","platform_principal_id","intent_key"),
	CONSTRAINT "provisioning_intents_state" CHECK ("workspaces"."provisioning_intents"."state" IN ('reserved','completed')),
	CONSTRAINT "provisioning_intents_deployment_length" CHECK (length("workspaces"."provisioning_intents"."deployment_id") BETWEEN 1 AND 128),
	CONSTRAINT "provisioning_intents_key_length" CHECK (length("workspaces"."provisioning_intents"."intent_key") BETWEEN 1 AND 128),
	CONSTRAINT "provisioning_intents_fingerprint_key" CHECK ("workspaces"."provisioning_intents"."fingerprint_key_id" ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$'),
	CONSTRAINT "provisioning_intents_fingerprint_digest" CHECK ("workspaces"."provisioning_intents"."fingerprint_digest" ~ '^[A-Za-z0-9_-]{43}$')
);
--> statement-breakpoint
ALTER TABLE "workspaces"."provisioning_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "identity"."local_login_attempts" (
	"bucket_digest" "bytea" PRIMARY KEY NOT NULL,
	"attempts" integer NOT NULL,
	"window_started" timestamp with time zone NOT NULL,
	CONSTRAINT "local_login_attempt_digest" CHECK (octet_length("identity"."local_login_attempts"."bucket_digest") = 32),
	CONSTRAINT "local_login_attempt_count" CHECK ("identity"."local_login_attempts"."attempts" BETWEEN 1 AND 16)
);
--> statement-breakpoint
ALTER TABLE "identity"."local_login_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."subjects" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"display_name" text NOT NULL,
	"current_group_id" uuid,
	"version" bigint DEFAULT 0 NOT NULL,
	"assignment_version" bigint DEFAULT 0 NOT NULL,
	"dialog_generation" bigint DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"requires_send_acknowledgement" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subjects_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "subjects_kind_valid" CHECK ("messaging"."subjects"."kind" in ('contact', 'conversation')),
	CONSTRAINT "subjects_version_valid" CHECK ("messaging"."subjects"."version" between 0 and 9007199254740991),
	CONSTRAINT "subjects_assignment_version_valid" CHECK ("messaging"."subjects"."assignment_version" between 0 and 9007199254740991),
	CONSTRAINT "subjects_dialog_generation_valid" CHECK ("messaging"."subjects"."dialog_generation" between 0 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "messaging"."subjects" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."contacts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"phones" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contacts_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "contacts_phones_container" CHECK (jsonb_typeof("messaging"."contacts"."phones") in ('array', 'object'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."contacts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."contacts" ADD CONSTRAINT "contacts_subject_tenant_fk" FOREIGN KEY ("tenant_id","id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "provisioning_intents_actor_idx" ON "workspaces"."provisioning_intents" USING btree ("platform_principal_id");--> statement-breakpoint
CREATE INDEX "local_login_attempt_expiry" ON "identity"."local_login_attempts" USING btree ("window_started");--> statement-breakpoint
CREATE INDEX "subjects_tenant_name_id_idx" ON "messaging"."subjects" USING btree ("tenant_id","display_name","id");--> statement-breakpoint
CREATE INDEX "subjects_tenant_group_idx" ON "messaging"."subjects" USING btree ("tenant_id","current_group_id");--> statement-breakpoint
CREATE POLICY "platform_security_insert" ON "audit"."platform_security_failures" AS PERMISSIVE FOR INSERT TO public WITH CHECK (current_setting('messagebox.control_purpose', true) = 'platform-security-denial-v1' AND "audit"."platform_security_failures"."tenant_id" IS NULL AND "audit"."platform_security_failures"."actor_id" IS NULL);--> statement-breakpoint
CREATE POLICY "provisioning_intents_select" ON "workspaces"."provisioning_intents" AS PERMISSIVE FOR SELECT TO public USING ("workspaces"."provisioning_intents"."deployment_id" = current_setting('messagebox.provisioning_deployment_id',true)
AND "workspaces"."provisioning_intents"."platform_principal_id"::text = current_setting('messagebox.provisioning_actor_id',true)
AND "workspaces"."provisioning_intents"."intent_key" = current_setting('messagebox.provisioning_intent_key',true) AND current_setting('messagebox.control_purpose',true)
IN ('workspaces.provisioning.reserve','workspaces.provisioning.apply','workspaces.provisioning.replay'));--> statement-breakpoint
CREATE POLICY "provisioning_intents_insert" ON "workspaces"."provisioning_intents" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("workspaces"."provisioning_intents"."deployment_id" = current_setting('messagebox.provisioning_deployment_id',true)
AND "workspaces"."provisioning_intents"."platform_principal_id"::text = current_setting('messagebox.provisioning_actor_id',true)
AND "workspaces"."provisioning_intents"."intent_key" = current_setting('messagebox.provisioning_intent_key',true) AND "workspaces"."provisioning_intents"."state" = 'reserved'
AND current_setting('messagebox.control_purpose',true) = 'workspaces.provisioning.reserve');--> statement-breakpoint
CREATE POLICY "provisioning_intents_complete" ON "workspaces"."provisioning_intents" AS PERMISSIVE FOR UPDATE TO public USING ("workspaces"."provisioning_intents"."deployment_id" = current_setting('messagebox.provisioning_deployment_id',true)
AND "workspaces"."provisioning_intents"."platform_principal_id"::text = current_setting('messagebox.provisioning_actor_id',true)
AND "workspaces"."provisioning_intents"."intent_key" = current_setting('messagebox.provisioning_intent_key',true) AND "workspaces"."provisioning_intents"."state" = 'reserved'
AND current_setting('messagebox.control_purpose',true) = 'workspaces.provisioning.apply') WITH CHECK ("workspaces"."provisioning_intents"."deployment_id" = current_setting('messagebox.provisioning_deployment_id',true)
AND "workspaces"."provisioning_intents"."platform_principal_id"::text = current_setting('messagebox.provisioning_actor_id',true)
AND "workspaces"."provisioning_intents"."intent_key" = current_setting('messagebox.provisioning_intent_key',true) AND "workspaces"."provisioning_intents"."state" = 'completed'
AND current_setting('messagebox.control_purpose',true) = 'workspaces.provisioning.apply');--> statement-breakpoint
CREATE POLICY "local_login_attempt_read" ON "identity"."local_login_attempts" AS PERMISSIVE FOR SELECT TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.reserve'
 AND encode(bucket_digest, 'hex') = current_setting('messagebox.login_bucket_sha256', true) OR current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.maintenance');--> statement-breakpoint
CREATE POLICY "local_login_attempt_insert" ON "identity"."local_login_attempts" AS PERMISSIVE FOR INSERT TO public WITH CHECK (current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.reserve'
 AND encode(bucket_digest, 'hex') = current_setting('messagebox.login_bucket_sha256', true));--> statement-breakpoint
CREATE POLICY "local_login_attempt_update" ON "identity"."local_login_attempts" AS PERMISSIVE FOR UPDATE TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.reserve'
 AND encode(bucket_digest, 'hex') = current_setting('messagebox.login_bucket_sha256', true)) WITH CHECK (current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.reserve'
 AND encode(bucket_digest, 'hex') = current_setting('messagebox.login_bucket_sha256', true));--> statement-breakpoint
CREATE POLICY "local_login_attempt_cleanup" ON "identity"."local_login_attempts" AS PERMISSIVE FOR DELETE TO public USING (current_setting('messagebox.control_purpose', true) = 'identity.login_attempt.maintenance' AND "identity"."local_login_attempts"."window_started" < clock_timestamp() - interval '15 minutes');--> statement-breakpoint
CREATE POLICY "subjects_tenant_select" ON "messaging"."subjects" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "subjects_tenant_insert" ON "messaging"."subjects" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "contacts_tenant_select" ON "messaging"."contacts" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."contacts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "contacts_tenant_insert" ON "messaging"."contacts" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."contacts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);