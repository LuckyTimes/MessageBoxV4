CREATE TABLE "messaging"."provider_read_boundaries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"external_conversation_id" text NOT NULL,
	"epoch" bigint NOT NULL,
	"blocked" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_read_boundaries_peer_unique" UNIQUE("tenant_id","account_id","external_conversation_id"),
	CONSTRAINT "provider_read_boundaries_epoch_valid" CHECK ("messaging"."provider_read_boundaries"."epoch" between 1 and 9007199254740991),
	CONSTRAINT "provider_read_boundaries_peer_valid" CHECK ("messaging"."provider_read_boundaries"."external_conversation_id" ~ '^[1-9][0-9]{0,18}$' and (length("messaging"."provider_read_boundaries"."external_conversation_id") < 19 or "messaging"."provider_read_boundaries"."external_conversation_id" collate "C" <= '9223372036854775807'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_boundaries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."provider_read_boundary_commands" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"external_conversation_id" text NOT NULL,
	"command_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"command_digest" text NOT NULL,
	"operation" text NOT NULL,
	"applied_epoch" bigint NOT NULL,
	"applied_blocked" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_read_boundary_commands_key_unique" UNIQUE("tenant_id","account_id","external_conversation_id","command_id"),
	CONSTRAINT "provider_read_boundary_commands_epoch_valid" CHECK ("messaging"."provider_read_boundary_commands"."applied_epoch" between 1 and 9007199254740991),
	CONSTRAINT "provider_read_boundary_commands_digest_valid" CHECK ("messaging"."provider_read_boundary_commands"."command_digest" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "provider_read_boundary_commands_operation_valid" CHECK (("messaging"."provider_read_boundary_commands"."operation" = 'block' and "messaging"."provider_read_boundary_commands"."applied_blocked") or ("messaging"."provider_read_boundary_commands"."operation" = 'reopen' and not "messaging"."provider_read_boundary_commands"."applied_blocked")),
	CONSTRAINT "provider_read_boundary_commands_peer_valid" CHECK ("messaging"."provider_read_boundary_commands"."external_conversation_id" ~ '^[1-9][0-9]{0,18}$' and (length("messaging"."provider_read_boundary_commands"."external_conversation_id") < 19 or "messaging"."provider_read_boundary_commands"."external_conversation_id" collate "C" <= '9223372036854775807'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_boundary_commands" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."provider_read_change_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"external_conversation_id" text NOT NULL,
	"boundary_epoch" bigint NOT NULL,
	"native_identity_fingerprint" text NOT NULL,
	"max_message_id" bigint NOT NULL,
	"observed_at" timestamp(6) with time zone NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_read_change_intents_epoch_valid" CHECK ("messaging"."provider_read_change_intents"."boundary_epoch" between 0 and 9007199254740991),
	CONSTRAINT "provider_read_change_intents_identity_valid" CHECK ("messaging"."provider_read_change_intents"."native_identity_fingerprint" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "provider_read_change_intents_message_valid" CHECK ("messaging"."provider_read_change_intents"."max_message_id" between 1 and 2147483647),
	CONSTRAINT "provider_read_change_intents_reason_valid" CHECK ("messaging"."provider_read_change_intents"."reason" = 'provider_read_advanced'),
	CONSTRAINT "provider_read_change_intents_peer_valid" CHECK ("messaging"."provider_read_change_intents"."external_conversation_id" ~ '^[1-9][0-9]{0,18}$' and (length("messaging"."provider_read_change_intents"."external_conversation_id") < 19 or "messaging"."provider_read_change_intents"."external_conversation_id" collate "C" <= '9223372036854775807'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_change_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_watermarks" ADD COLUMN "boundary_epoch" bigint;--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_watermarks" ADD COLUMN "native_identity_fingerprint" text;--> statement-breakpoint
CREATE INDEX "provider_read_change_intents_pending_idx" ON "messaging"."provider_read_change_intents" USING btree ("tenant_id","created_at","id");--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_watermarks" ADD CONSTRAINT "provider_read_watermarks_provenance_valid" CHECK (("messaging"."provider_read_watermarks"."boundary_epoch" is null and "messaging"."provider_read_watermarks"."native_identity_fingerprint" is null) or
          ("messaging"."provider_read_watermarks"."boundary_epoch" is not null and "messaging"."provider_read_watermarks"."boundary_epoch" between 0 and 9007199254740991
           and "messaging"."provider_read_watermarks"."native_identity_fingerprint" is not null
           and "messaging"."provider_read_watermarks"."native_identity_fingerprint" ~ '^[0-9a-f]{64}$'));--> statement-breakpoint
CREATE POLICY "provider_read_boundaries_tenant_select" ON "messaging"."provider_read_boundaries" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."provider_read_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_boundaries_tenant_insert" ON "messaging"."provider_read_boundaries" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."provider_read_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_boundaries_tenant_update" ON "messaging"."provider_read_boundaries" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."provider_read_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."provider_read_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_boundary_commands_tenant_select" ON "messaging"."provider_read_boundary_commands" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."provider_read_boundary_commands"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_boundary_commands_tenant_insert" ON "messaging"."provider_read_boundary_commands" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."provider_read_boundary_commands"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_change_intents_tenant_select" ON "messaging"."provider_read_change_intents" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."provider_read_change_intents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "provider_read_change_intents_tenant_insert" ON "messaging"."provider_read_change_intents" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."provider_read_change_intents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);