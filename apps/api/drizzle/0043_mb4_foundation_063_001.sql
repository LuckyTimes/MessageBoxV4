CREATE TABLE "calls"."control_commands" (
	"tenant_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"key" text NOT NULL,
	"fingerprint" text NOT NULL,
	"call_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "control_commands_tenant_id_actor_id_key_pk" PRIMARY KEY("tenant_id","actor_id","key")
);
--> statement-breakpoint
ALTER TABLE "calls"."control_commands" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "calls"."live_calls" (
	"id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"state" text NOT NULL,
	"record" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "live_calls_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "calls"."live_calls" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "control_commands_call_idx" ON "calls"."control_commands" USING btree ("tenant_id","call_id");--> statement-breakpoint
CREATE INDEX "live_calls_subject_idx" ON "calls"."live_calls" USING btree ("tenant_id","subject_id");--> statement-breakpoint
CREATE UNIQUE INDEX "live_calls_account_reservation" ON "calls"."live_calls" USING btree ("tenant_id","account_id") WHERE "calls"."live_calls"."state" not in ('ended','failed');--> statement-breakpoint
CREATE POLICY "control_commands_tenant" ON "calls"."control_commands" AS PERMISSIVE FOR ALL TO public USING ("calls"."control_commands"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("calls"."control_commands"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "live_calls_tenant" ON "calls"."live_calls" AS PERMISSIVE FOR ALL TO public USING ("calls"."live_calls"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("calls"."live_calls"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);