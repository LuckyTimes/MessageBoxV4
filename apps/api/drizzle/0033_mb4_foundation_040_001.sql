CREATE TABLE "messaging"."outgoing_outbox" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"intent_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"current_attempt_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"original_group_id" uuid NOT NULL,
	"subject_version" bigint NOT NULL,
	"assignment_version" bigint NOT NULL,
	"dialog_generation" bigint NOT NULL,
	"account_generation" bigint NOT NULL,
	"account_config_version" bigint NOT NULL,
	"consent_id" uuid,
	"consent_version" bigint,
	"consent_authority_stamp" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outgoing_outbox_tenant_intent_unique" UNIQUE("tenant_id","intent_id"),
	CONSTRAINT "outgoing_outbox_tenant_message_unique" UNIQUE("tenant_id","message_id"),
	CONSTRAINT "outgoing_outbox_versions_valid" CHECK (
      "messaging"."outgoing_outbox"."subject_version" between 0 and 9007199254740991 and
      "messaging"."outgoing_outbox"."assignment_version" between 0 and 9007199254740991 and
      "messaging"."outgoing_outbox"."dialog_generation" between 0 and 9007199254740991 and
      "messaging"."outgoing_outbox"."account_generation" between 0 and 9007199254740991 and
      "messaging"."outgoing_outbox"."account_config_version" between 0 and 9007199254740991),
	CONSTRAINT "outgoing_outbox_consent_valid" CHECK (
      ("messaging"."outgoing_outbox"."consent_id" is null and "messaging"."outgoing_outbox"."consent_version" is null
        and "messaging"."outgoing_outbox"."consent_authority_stamp" is null) or
      ("messaging"."outgoing_outbox"."consent_id" is not null and "messaging"."outgoing_outbox"."consent_version" is not null
        and "messaging"."outgoing_outbox"."consent_version" between 1 and 9007199254740991
        and "messaging"."outgoing_outbox"."consent_authority_stamp" is not null
        and "messaging"."outgoing_outbox"."consent_authority_stamp" ~ '^[0-9a-f]{64}$'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."send_attempts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"provider_key" uuid NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "send_attempts_tenant_message_id_unique" UNIQUE("tenant_id","message_id","id"),
	CONSTRAINT "send_attempts_tenant_provider_key_unique" UNIQUE("tenant_id","provider_key"),
	CONSTRAINT "send_attempts_status_valid" CHECK ("messaging"."send_attempts"."status" in ('queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_message_tenant_fk" FOREIGN KEY ("tenant_id","message_id") REFERENCES "messaging"."messages"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_current_attempt_fk" FOREIGN KEY ("tenant_id","message_id","current_attempt_id") REFERENCES "messaging"."send_attempts"("tenant_id","message_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_subject_tenant_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_session_tenant_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "messaging"."responsibilities"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ADD CONSTRAINT "outgoing_outbox_conversation_account_fk" FOREIGN KEY ("tenant_id","conversation_id","account_id") REFERENCES "messaging"."conversations"("tenant_id","id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_message_tenant_fk" FOREIGN KEY ("tenant_id","message_id") REFERENCES "messaging"."messages"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "outgoing_outbox_subject_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","subject_id");--> statement-breakpoint
CREATE INDEX "outgoing_outbox_account_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","account_id");--> statement-breakpoint
CREATE INDEX "outgoing_outbox_conversation_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","conversation_id");--> statement-breakpoint
CREATE INDEX "outgoing_outbox_session_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","session_id");--> statement-breakpoint
CREATE INDEX "outgoing_outbox_original_group_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","original_group_id");--> statement-breakpoint
CREATE INDEX "outgoing_outbox_actor_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","actor_user_id");--> statement-breakpoint
CREATE INDEX "outgoing_outbox_current_attempt_idx" ON "messaging"."outgoing_outbox" USING btree ("tenant_id","current_attempt_id");--> statement-breakpoint
CREATE INDEX "send_attempts_message_idx" ON "messaging"."send_attempts" USING btree ("tenant_id","message_id");--> statement-breakpoint
CREATE POLICY "outgoing_outbox_tenant_select" ON "messaging"."outgoing_outbox" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."outgoing_outbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "outgoing_outbox_tenant_insert" ON "messaging"."outgoing_outbox" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."outgoing_outbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "send_attempts_tenant_select" ON "messaging"."send_attempts" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."send_attempts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "send_attempts_tenant_insert" ON "messaging"."send_attempts" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."send_attempts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);