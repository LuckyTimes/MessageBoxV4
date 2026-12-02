CREATE TABLE "messaging"."change_intents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"subject_version" bigint NOT NULL,
	"dialog_generation" bigint NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messaging_change_intents_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "messaging_change_intents_version_valid" CHECK ("messaging"."change_intents"."subject_version" between 0 and 9007199254740991),
	CONSTRAINT "messaging_change_intents_generation_valid" CHECK ("messaging"."change_intents"."dialog_generation" between 0 and 9007199254740991),
	CONSTRAINT "messaging_change_intents_reason_valid" CHECK (length("messaging"."change_intents"."reason") > 0)
);
--> statement-breakpoint
ALTER TABLE "messaging"."change_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."change_intents" ADD CONSTRAINT "messaging_change_intents_subject_tenant_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "messaging_change_intents_subject_idx" ON "messaging"."change_intents" USING btree ("tenant_id","subject_id","subject_version");--> statement-breakpoint
CREATE POLICY "messaging_change_intents_tenant_select" ON "messaging"."change_intents" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."change_intents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "messaging_change_intents_tenant_insert" ON "messaging"."change_intents" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."change_intents"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);