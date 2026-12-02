CREATE TABLE "messaging"."call_histories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"native_generation" uuid NOT NULL,
	"call_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"session_id" uuid,
	"history_group_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_histories_owner_key" UNIQUE("tenant_id","account_id","native_generation","call_id"),
	CONSTRAINT "call_histories_tenant_id_key" UNIQUE("tenant_id","id"),
	CONSTRAINT "call_histories_session_group" CHECK ("messaging"."call_histories"."session_id" is null or "messaging"."call_histories"."history_group_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "messaging"."call_histories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."call_history_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"history_id" uuid NOT NULL,
	"provenance_subject_id" uuid,
	"dialog_generation" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_history_receipts_provenance" CHECK (("messaging"."call_history_receipts"."provenance_subject_id" is null and "messaging"."call_history_receipts"."dialog_generation" is null)
          or ("messaging"."call_history_receipts"."provenance_subject_id" is not null and "messaging"."call_history_receipts"."dialog_generation" is not null
            and "messaging"."call_history_receipts"."dialog_generation" between 0 and 9007199254740991))
);
--> statement-breakpoint
ALTER TABLE "messaging"."call_history_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."call_history_revisions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"history_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"start_stamp" timestamp(6) with time zone,
	"end_stamp" timestamp(6) with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_history_revisions_revision_key" UNIQUE("tenant_id","history_id","revision"),
	CONSTRAINT "call_history_revisions_positive" CHECK ("messaging"."call_history_revisions"."revision" > 0),
	CONSTRAINT "call_history_revisions_order" CHECK ("messaging"."call_history_revisions"."start_stamp" is null or "messaging"."call_history_revisions"."end_stamp" is null or "messaging"."call_history_revisions"."start_stamp" < "messaging"."call_history_revisions"."end_stamp")
);
--> statement-breakpoint
ALTER TABLE "messaging"."call_history_revisions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."dialog_purge_boundaries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"previous_generation" bigint NOT NULL,
	"dialog_generation" bigint NOT NULL,
	"subject_version" bigint NOT NULL,
	"confirmation_version" text NOT NULL,
	"route_version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dialog_purge_boundaries_tenant_id_unique" UNIQUE("tenant_id","id"),
	CONSTRAINT "dialog_purge_boundaries_subject_generation_unique" UNIQUE("tenant_id","subject_id","dialog_generation"),
	CONSTRAINT "dialog_purge_boundaries_generation_valid" CHECK ("messaging"."dialog_purge_boundaries"."dialog_generation" = "messaging"."dialog_purge_boundaries"."previous_generation" + 1
        and "messaging"."dialog_purge_boundaries"."previous_generation" >= 0 and "messaging"."dialog_purge_boundaries"."dialog_generation" <= 9007199254740991),
	CONSTRAINT "dialog_purge_boundaries_version_valid" CHECK ("messaging"."dialog_purge_boundaries"."subject_version" between 1 and 9007199254740991
      and "messaging"."dialog_purge_boundaries"."confirmation_version" ~ '^[0-9a-f]{64}$' and "messaging"."dialog_purge_boundaries"."route_version" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_boundaries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."dialog_purge_routes" (
	"tenant_id" uuid NOT NULL,
	"boundary_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	CONSTRAINT "dialog_purge_routes_pk" PRIMARY KEY("tenant_id","boundary_id","account_id","conversation_id")
);
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_routes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "messaging"."dialog_purge_tombstones" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"boundary_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"identity_id" uuid NOT NULL,
	"external_id" text,
	"native_generation" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dialog_purge_tombstones_identity_valid" CHECK (
      ("messaging"."dialog_purge_tombstones"."kind" = 'message' and "messaging"."dialog_purge_tombstones"."native_generation" is null
        and ("messaging"."dialog_purge_tombstones"."external_id" is null or length("messaging"."dialog_purge_tombstones"."external_id") between 1 and 1024))
      or ("messaging"."dialog_purge_tombstones"."kind" = 'call' and "messaging"."dialog_purge_tombstones"."native_generation" is not null and "messaging"."dialog_purge_tombstones"."external_id" is null))
);
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_tombstones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."call_histories" ADD CONSTRAINT "call_histories_conversation_fk" FOREIGN KEY ("tenant_id","conversation_id","account_id","subject_id") REFERENCES "messaging"."conversations"("tenant_id","id","account_id","subject_id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "messaging"."call_histories" ADD CONSTRAINT "call_histories_subject_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."call_histories" ADD CONSTRAINT "call_histories_session_fk" FOREIGN KEY ("tenant_id","session_id") REFERENCES "messaging"."responsibilities"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."call_history_receipts" ADD CONSTRAINT "call_history_receipts_id_inbound_inbox_id_fk" FOREIGN KEY ("id") REFERENCES "messaging"."inbound_inbox"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."call_history_receipts" ADD CONSTRAINT "call_history_receipts_history_fk" FOREIGN KEY ("tenant_id","history_id") REFERENCES "messaging"."call_histories"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."call_history_revisions" ADD CONSTRAINT "call_history_revisions_history_fk" FOREIGN KEY ("tenant_id","history_id") REFERENCES "messaging"."call_histories"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_boundaries" ADD CONSTRAINT "dialog_purge_boundaries_subject_fk" FOREIGN KEY ("tenant_id","subject_id") REFERENCES "messaging"."subjects"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_routes" ADD CONSTRAINT "dialog_purge_routes_boundary_fk" FOREIGN KEY ("tenant_id","boundary_id") REFERENCES "messaging"."dialog_purge_boundaries"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_routes" ADD CONSTRAINT "dialog_purge_routes_conversation_fk" FOREIGN KEY ("tenant_id","conversation_id","account_id") REFERENCES "messaging"."conversations"("tenant_id","id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_tombstones" ADD CONSTRAINT "dialog_purge_tombstones_boundary_fk" FOREIGN KEY ("tenant_id","boundary_id") REFERENCES "messaging"."dialog_purge_boundaries"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_tombstones" ADD CONSTRAINT "dialog_purge_tombstones_conversation_fk" FOREIGN KEY ("tenant_id","conversation_id","account_id") REFERENCES "messaging"."conversations"("tenant_id","id","account_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "call_histories_subject_idx" ON "messaging"."call_histories" USING btree ("tenant_id","subject_id","id");--> statement-breakpoint
CREATE INDEX "call_histories_conversation_idx" ON "messaging"."call_histories" USING btree ("tenant_id","conversation_id","account_id");--> statement-breakpoint
CREATE INDEX "call_histories_session_idx" ON "messaging"."call_histories" USING btree ("tenant_id","session_id");--> statement-breakpoint
CREATE INDEX "call_histories_history_group_idx" ON "messaging"."call_histories" USING btree ("tenant_id","history_group_id");--> statement-breakpoint
CREATE INDEX "call_history_receipts_history_idx" ON "messaging"."call_history_receipts" USING btree ("tenant_id","history_id");--> statement-breakpoint
CREATE UNIQUE INDEX "call_history_revisions_start_key" ON "messaging"."call_history_revisions" USING btree ("tenant_id","history_id") WHERE "messaging"."call_history_revisions"."start_stamp" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "call_history_revisions_end_key" ON "messaging"."call_history_revisions" USING btree ("tenant_id","history_id") WHERE "messaging"."call_history_revisions"."end_stamp" is not null;--> statement-breakpoint
CREATE INDEX "dialog_purge_routes_lookup_idx" ON "messaging"."dialog_purge_routes" USING btree ("tenant_id","account_id","conversation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dialog_purge_tombstones_message_unique" ON "messaging"."dialog_purge_tombstones" USING btree ("tenant_id","boundary_id","identity_id") WHERE "messaging"."dialog_purge_tombstones"."kind" = 'message';--> statement-breakpoint
CREATE UNIQUE INDEX "dialog_purge_tombstones_call_unique" ON "messaging"."dialog_purge_tombstones" USING btree ("tenant_id","boundary_id","account_id","native_generation","identity_id") WHERE "messaging"."dialog_purge_tombstones"."kind" = 'call';--> statement-breakpoint
CREATE INDEX "dialog_purge_tombstones_message_local_idx" ON "messaging"."dialog_purge_tombstones" USING btree ("tenant_id","account_id","conversation_id","identity_id") WHERE "messaging"."dialog_purge_tombstones"."kind" = 'message';--> statement-breakpoint
CREATE INDEX "dialog_purge_tombstones_message_provider_idx" ON "messaging"."dialog_purge_tombstones" USING btree ("tenant_id","account_id","conversation_id","external_id") WHERE "messaging"."dialog_purge_tombstones"."kind" = 'message' and "messaging"."dialog_purge_tombstones"."external_id" is not null;--> statement-breakpoint
CREATE INDEX "dialog_purge_tombstones_call_idx" ON "messaging"."dialog_purge_tombstones" USING btree ("tenant_id","account_id","native_generation","identity_id") WHERE "messaging"."dialog_purge_tombstones"."kind" = 'call';--> statement-breakpoint
CREATE POLICY "call_histories_select" ON "messaging"."call_histories" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."call_histories"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "call_histories_insert" ON "messaging"."call_histories" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."call_histories"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "call_histories_update" ON "messaging"."call_histories" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."call_histories"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."call_histories"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "call_history_receipts_select" ON "messaging"."call_history_receipts" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."call_history_receipts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "call_history_receipts_insert" ON "messaging"."call_history_receipts" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."call_history_receipts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "call_history_revisions_select" ON "messaging"."call_history_revisions" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."call_history_revisions"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "call_history_revisions_insert" ON "messaging"."call_history_revisions" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."call_history_revisions"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dialog_purge_boundaries_tenant_select" ON "messaging"."dialog_purge_boundaries" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."dialog_purge_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dialog_purge_boundaries_tenant_insert" ON "messaging"."dialog_purge_boundaries" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."dialog_purge_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dialog_purge_routes_tenant_select" ON "messaging"."dialog_purge_routes" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."dialog_purge_routes"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dialog_purge_routes_stage_insert" ON "messaging"."dialog_purge_routes" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."dialog_purge_routes"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
          AND EXISTS (
    SELECT 1 FROM "messaging"."dialog_purge_boundaries"
    INNER JOIN "messaging"."subjects" ON "messaging"."subjects"."tenant_id" = "messaging"."dialog_purge_boundaries"."tenant_id" AND "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id"
    INNER JOIN "messaging"."conversations" ON "messaging"."conversations"."tenant_id" = "messaging"."subjects"."tenant_id" AND "messaging"."conversations"."subject_id" = "messaging"."subjects"."id"
    WHERE "messaging"."dialog_purge_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_routes"."boundary_id"
      AND "messaging"."subjects"."archived_at" IS NOT NULL AND "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
      AND "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" AND "messaging"."conversations"."kind" = 'direct'
      AND "messaging"."conversations"."id" = "messaging"."dialog_purge_routes"."conversation_id" AND "messaging"."conversations"."account_id" = "messaging"."dialog_purge_routes"."account_id"));--> statement-breakpoint
CREATE POLICY "dialog_purge_tombstones_tenant_select" ON "messaging"."dialog_purge_tombstones" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."dialog_purge_tombstones"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dialog_purge_tombstones_tenant_insert" ON "messaging"."dialog_purge_tombstones" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."dialog_purge_tombstones"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);