CREATE TABLE "messaging"."channel_consents" (
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"consent_id" uuid NOT NULL,
	"authority_stamp" text NOT NULL,
	"consent_version" bigint NOT NULL,
	"assignment_version" bigint NOT NULL,
	"dialog_generation" bigint NOT NULL,
	"session_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	CONSTRAINT "channel_consents_actor_subject_pk" PRIMARY KEY("tenant_id","subject_id","actor_user_id"),
	CONSTRAINT "channel_consents_authority_stamp_valid" CHECK ("messaging"."channel_consents"."authority_stamp" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "channel_consents_version_valid" CHECK ("messaging"."channel_consents"."consent_version" between 1 and 9007199254740991),
	CONSTRAINT "channel_consents_assignment_valid" CHECK ("messaging"."channel_consents"."assignment_version" between 0 and 9007199254740991),
	CONSTRAINT "channel_consents_generation_valid" CHECK ("messaging"."channel_consents"."dialog_generation" between 0 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "messaging"."channel_consents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."transfer_reply_accounts" (
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"assignment_version" bigint NOT NULL,
	"conversation_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	CONSTRAINT "transfer_reply_accounts_pk" PRIMARY KEY("tenant_id","subject_id","assignment_version","conversation_id"),
	CONSTRAINT "transfer_reply_accounts_assignment_valid" CHECK ("messaging"."transfer_reply_accounts"."assignment_version" between 0 and 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "messaging"."transfer_reply_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."channel_consents" ADD CONSTRAINT "channel_consents_subject_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."channel_consents" ADD CONSTRAINT "channel_consents_route_fk" FOREIGN KEY ("tenant_id","conversation_id","account_id") REFERENCES "messaging"."conversations"("tenant_id","id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."channel_consents" ADD CONSTRAINT "channel_consents_session_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "messaging"."responsibilities"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."transfer_reply_accounts" ADD CONSTRAINT "transfer_reply_accounts_subject_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."transfer_reply_accounts" ADD CONSTRAINT "transfer_reply_accounts_route_fk" FOREIGN KEY ("tenant_id","conversation_id","account_id") REFERENCES "messaging"."conversations"("tenant_id","id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "channel_consents_select" ON "messaging"."channel_consents" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."channel_consents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "channel_consents_insert" ON "messaging"."channel_consents" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."channel_consents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "channel_consents_update" ON "messaging"."channel_consents" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."channel_consents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."channel_consents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "transfer_reply_accounts_select" ON "messaging"."transfer_reply_accounts" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."transfer_reply_accounts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "transfer_reply_accounts_insert" ON "messaging"."transfer_reply_accounts" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."transfer_reply_accounts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);