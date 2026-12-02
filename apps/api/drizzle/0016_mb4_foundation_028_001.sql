CREATE TABLE "messaging"."dialog_commands" (
	"tenant_id" uuid NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"client_key" text NOT NULL,
	"operation" text NOT NULL,
	"request_hash" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"result_id" uuid NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dialog_commands_actor_key_pk" PRIMARY KEY("tenant_id","actor_user_id","client_key"),
	CONSTRAINT "dialog_commands_key_nonempty" CHECK (length("messaging"."dialog_commands"."client_key") > 0),
	CONSTRAINT "dialog_commands_operation_nonempty" CHECK (length("messaging"."dialog_commands"."operation") > 0),
	CONSTRAINT "dialog_commands_hash_valid" CHECK ("messaging"."dialog_commands"."request_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_commands" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."dialog_commands" ADD CONSTRAINT "dialog_commands_subject_tenant_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dialog_commands_subject_idx" ON "messaging"."dialog_commands" USING btree ("tenant_id","subject_id");--> statement-breakpoint
CREATE INDEX "dialog_commands_result_idx" ON "messaging"."dialog_commands" USING btree ("tenant_id","result_id");--> statement-breakpoint
CREATE INDEX "dialog_commands_group_idx" ON "messaging"."dialog_commands" USING btree ("tenant_id",("result"->>'currentGroupId'));--> statement-breakpoint
CREATE POLICY "dialog_commands_tenant_select" ON "messaging"."dialog_commands" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."dialog_commands"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dialog_commands_tenant_insert" ON "messaging"."dialog_commands" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."dialog_commands"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);