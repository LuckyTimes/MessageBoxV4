CREATE TABLE "messaging"."purged_dispatches" (
	"tenant_id" uuid NOT NULL,
	"boundary_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"outbox_id" uuid NOT NULL,
	"intent_id" uuid NOT NULL,
	"attempt_id" uuid NOT NULL,
	"provider_key" uuid NOT NULL,
	"external_id" text,
	"identity_fingerprint" text,
	"attempt_revision" bigint NOT NULL,
	"disposition" text NOT NULL,
	CONSTRAINT "purged_dispatches_tenant_id_attempt_id_pk" PRIMARY KEY("tenant_id","attempt_id"),
	CONSTRAINT "purged_dispatches_disposition_valid" CHECK ("messaging"."purged_dispatches"."disposition" in ('unsent','unknown','accepted','delivered','failed'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."purged_dispatches" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."purged_dispatches" ADD CONSTRAINT "purged_dispatches_tenant_id_boundary_id_account_id_conversation_id_dialog_purge_routes_tenant_id_boundary_id_account_id_conversation_id_fk" FOREIGN KEY ("tenant_id","boundary_id","account_id","conversation_id") REFERENCES "messaging"."dialog_purge_routes"("tenant_id","boundary_id","account_id","conversation_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "messages_d13_purge_delete" ON "messaging"."messages" AS PERMISSIVE FOR DELETE TO "mb4_runtime" USING ("messaging"."messages"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND EXISTS (
    SELECT 1 FROM "messaging"."dialog_purge_tombstones"
    INNER JOIN "messaging"."dialog_purge_routes" ON "messaging"."dialog_purge_routes"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id" AND "messaging"."dialog_purge_routes"."boundary_id" = "messaging"."dialog_purge_tombstones"."boundary_id"
      AND "messaging"."dialog_purge_routes"."account_id" = "messaging"."dialog_purge_tombstones"."account_id" AND "messaging"."dialog_purge_routes"."conversation_id" = "messaging"."dialog_purge_tombstones"."conversation_id"
    WHERE "messaging"."dialog_purge_tombstones"."tenant_id" = "messaging"."messages"."tenant_id" AND "messaging"."dialog_purge_tombstones"."kind" = 'message'
      AND "messaging"."dialog_purge_tombstones"."account_id" = "messaging"."messages"."account_id" AND "messaging"."dialog_purge_tombstones"."conversation_id" = "messaging"."messages"."conversation_id"
      AND "messaging"."dialog_purge_tombstones"."identity_id" = "messaging"."messages"."id"
      AND "messaging"."dialog_purge_tombstones"."external_id" IS NOT DISTINCT FROM "messaging"."messages"."external_id"
      AND EXISTS (
    SELECT 1 FROM "messaging"."dialog_purge_boundaries"
    INNER JOIN "messaging"."subjects" ON "messaging"."subjects"."tenant_id" = "messaging"."dialog_purge_boundaries"."tenant_id" AND "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id"
    INNER JOIN "messaging"."conversations" ON "messaging"."conversations"."tenant_id" = "messaging"."subjects"."tenant_id" AND "messaging"."conversations"."subject_id" = "messaging"."subjects"."id"
    WHERE "messaging"."dialog_purge_boundaries"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid AND "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_tombstones"."boundary_id"
      AND "messaging"."subjects"."archived_at" IS NOT NULL AND "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
      AND "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" AND "messaging"."conversations"."kind" = 'direct'
      AND "messaging"."conversations"."id" = "messaging"."dialog_purge_tombstones"."conversation_id" AND "messaging"."conversations"."account_id" = "messaging"."dialog_purge_tombstones"."account_id"
        AND "messaging"."subjects"."id" = "messaging"."messages"."subject_id")
  ));--> statement-breakpoint
CREATE POLICY "messages_purge_replay_guard" ON "messaging"."messages" AS RESTRICTIVE FOR INSERT TO "mb4_runtime" WITH CHECK (
    not exists (select 1 from "messaging"."dialog_purge_tombstones" where "messaging"."dialog_purge_tombstones"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_purge_tombstones"."kind"='message' and "messaging"."dialog_purge_tombstones"."account_id"="messaging"."messages"."account_id"
      and "messaging"."dialog_purge_tombstones"."conversation_id"="messaging"."messages"."conversation_id" and ("messaging"."dialog_purge_tombstones"."identity_id"="messaging"."messages"."id" or "messaging"."dialog_purge_tombstones"."external_id"="messaging"."messages"."external_id"))
    and (("messaging"."messages"."direction"='outbound' and "messaging"."messages"."source"='local') or (
      not exists(select 1 from "messaging"."dialog_purge_routes" where "messaging"."dialog_purge_routes"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_purge_routes"."account_id"="messaging"."messages"."account_id" and "messaging"."dialog_purge_routes"."conversation_id"="messaging"."messages"."conversation_id")
      and not exists(select 1 from "messaging"."dialog_purge_boundaries" where "messaging"."dialog_purge_boundaries"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_purge_boundaries"."subject_id"="messaging"."messages"."subject_id"))));--> statement-breakpoint
CREATE POLICY "outgoing_outbox_purge_delete" ON "messaging"."outgoing_outbox" AS PERMISSIVE FOR DELETE TO "mb4_runtime" USING ("messaging"."outgoing_outbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and exists (select 1 from "messaging"."purged_dispatches"
    where "messaging"."purged_dispatches"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."purged_dispatches"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid and "messaging"."purged_dispatches"."message_id" = "messaging"."outgoing_outbox"."message_id"
    and "messaging"."purged_dispatches"."attempt_id" = "messaging"."outgoing_outbox"."current_attempt_id" and exists (select 1 from "messaging"."dialog_purge_routes" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_routes"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_routes"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    where "messaging"."dialog_purge_routes"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."dialog_purge_routes"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid
    and "messaging"."subjects"."archived_at" is not null and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."dialog_purge_routes"."account_id" = "messaging"."purged_dispatches"."account_id"
    and "messaging"."dialog_purge_routes"."conversation_id" = "messaging"."purged_dispatches"."conversation_id")));--> statement-breakpoint
CREATE POLICY "send_attempts_purge_delete" ON "messaging"."send_attempts" AS PERMISSIVE FOR DELETE TO "mb4_runtime" USING ("messaging"."send_attempts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and exists (select 1 from "messaging"."purged_dispatches"
    where "messaging"."purged_dispatches"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."purged_dispatches"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid and "messaging"."purged_dispatches"."message_id" = "messaging"."send_attempts"."message_id"
    and "messaging"."purged_dispatches"."attempt_id" = "messaging"."send_attempts"."id" and exists (select 1 from "messaging"."dialog_purge_routes" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_routes"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_routes"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    where "messaging"."dialog_purge_routes"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."dialog_purge_routes"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid
    and "messaging"."subjects"."archived_at" is not null and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."dialog_purge_routes"."account_id" = "messaging"."purged_dispatches"."account_id"
    and "messaging"."dialog_purge_routes"."conversation_id" = "messaging"."purged_dispatches"."conversation_id")));--> statement-breakpoint
CREATE POLICY "inbound_inbox_purge_redact" ON "messaging"."inbound_inbox" AS PERMISSIVE FOR UPDATE TO "mb4_runtime" USING ("messaging"."inbound_inbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true),'')::uuid and (
    ("messaging"."inbound_inbox"."envelope"->>'kind' in ('message','status','read_receipt','conversation') and exists (
      select 1 from "messaging"."conversations" where "messaging"."conversations"."tenant_id"=nullif(current_setting('messagebox.tenant_id', true),'')::uuid and "messaging"."conversations"."account_id"="messaging"."inbound_inbox"."account_id"
      and "messaging"."conversations"."kind"='direct' and "messaging"."conversations"."external_id"="messaging"."inbound_inbox"."envelope"#>>'{payload,external_conversation_id}'
      and exists (select 1 from "messaging"."dialog_purge_routes" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_routes"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_routes"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    where "messaging"."dialog_purge_routes"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."dialog_purge_routes"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid
    and "messaging"."subjects"."archived_at" is not null and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."dialog_purge_routes"."account_id" = "messaging"."inbound_inbox"."account_id"
    and "messaging"."dialog_purge_routes"."conversation_id" = "messaging"."conversations"."id")))
    or ("messaging"."inbound_inbox"."target" is null and "messaging"."inbound_inbox"."media"='[]'::jsonb and "messaging"."inbound_inbox"."envelope"->>'kind' = 'call' and exists (select 1 from "messaging"."dialog_purge_tombstones" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_tombstones"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."tenant_id" = "messaging"."dialog_purge_boundaries"."tenant_id"
      and "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."archived_at" is not null
      and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    join "messaging"."conversations" on "messaging"."conversations"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id"
      and "messaging"."conversations"."id" = "messaging"."dialog_purge_tombstones"."conversation_id" and "messaging"."conversations"."account_id" = "messaging"."dialog_purge_tombstones"."account_id"
      and "messaging"."conversations"."subject_id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."conversations"."kind" = 'direct'
    where "messaging"."dialog_purge_tombstones"."tenant_id" = "messaging"."inbound_inbox"."tenant_id"
    and "messaging"."dialog_purge_tombstones"."account_id" = "messaging"."inbound_inbox"."account_id"
    and "messaging"."dialog_purge_tombstones"."kind" = 'call'
    and "messaging"."dialog_purge_tombstones"."native_generation" = case when "messaging"."inbound_inbox"."envelope"#>>'{payload,generation}' ~*
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then ("messaging"."inbound_inbox"."envelope"#>>'{payload,generation}')::uuid end
    and "messaging"."dialog_purge_tombstones"."identity_id" = case when "messaging"."inbound_inbox"."envelope"#>>'{payload,call_id}' ~*
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then ("messaging"."inbound_inbox"."envelope"#>>'{payload,call_id}')::uuid end and "messaging"."conversations"."external_id" = "messaging"."inbound_inbox"."envelope"#>>'{payload,external_conversation_id}'
      and "messaging"."dialog_purge_boundaries"."id"::text = nullif(current_setting('messagebox.call_purge_boundary', true), ''))))) WITH CHECK ("messaging"."inbound_inbox"."tenant_id"=nullif(current_setting('messagebox.tenant_id', true),'')::uuid and "messaging"."inbound_inbox"."target" is null and "messaging"."inbound_inbox"."media"='[]'::jsonb and (
    (nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid is not null and "messaging"."inbound_inbox"."envelope"=jsonb_build_object('kind','purged_dialog','boundaryId',nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid)
      and "messaging"."inbound_inbox"."disposition"=jsonb_build_object('disposition','quarantined','eventId',"messaging"."inbound_inbox"."event_id",'envelopeFingerprint',"messaging"."inbound_inbox"."envelope_fingerprint",'inboxId',"messaging"."inbound_inbox"."id",'media','[]'::jsonb)) or
    (nullif(current_setting('messagebox.call_purge_boundary',true),'') is not null and
      "messaging"."inbound_inbox"."envelope"=jsonb_build_object('kind','purged_call','boundaryId',current_setting('messagebox.call_purge_boundary',true))
      and "messaging"."inbound_inbox"."disposition"=jsonb_build_object('disposition','quarantined','eventId',"messaging"."inbound_inbox"."event_id",'envelopeFingerprint',"messaging"."inbound_inbox"."envelope_fingerprint",'inboxId',"messaging"."inbound_inbox"."id",'media','[]'::jsonb))));--> statement-breakpoint
CREATE POLICY "call_histories_purge_delete" ON "messaging"."call_histories" AS PERMISSIVE FOR DELETE TO "mb4_runtime" USING ("messaging"."call_histories"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid and exists (select 1 from "messaging"."dialog_purge_tombstones" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_tombstones"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."tenant_id" = "messaging"."dialog_purge_boundaries"."tenant_id"
      and "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."archived_at" is not null
      and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    join "messaging"."conversations" on "messaging"."conversations"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id"
      and "messaging"."conversations"."id" = "messaging"."dialog_purge_tombstones"."conversation_id" and "messaging"."conversations"."account_id" = "messaging"."dialog_purge_tombstones"."account_id"
      and "messaging"."conversations"."subject_id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."conversations"."kind" = 'direct'
    where "messaging"."dialog_purge_tombstones"."tenant_id" = "messaging"."call_histories"."tenant_id"
    and "messaging"."dialog_purge_tombstones"."account_id" = "messaging"."call_histories"."account_id"
    and "messaging"."dialog_purge_tombstones"."kind" = 'call'
    and "messaging"."dialog_purge_tombstones"."native_generation" = "messaging"."call_histories"."native_generation"
    and "messaging"."dialog_purge_tombstones"."identity_id" = "messaging"."call_histories"."call_id" and "messaging"."conversations"."id" = "messaging"."call_histories"."conversation_id"
            and "messaging"."conversations"."subject_id" = "messaging"."call_histories"."subject_id"
      and "messaging"."dialog_purge_boundaries"."id"::text = nullif(current_setting('messagebox.call_purge_boundary', true), '')));--> statement-breakpoint
CREATE POLICY "call_histories_purge_replay_guard" ON "messaging"."call_histories" AS RESTRICTIVE FOR INSERT TO "mb4_runtime" WITH CHECK (
    not exists (select 1 from "messaging"."dialog_purge_tombstones" where "messaging"."dialog_purge_tombstones"."tenant_id"="messaging"."call_histories"."tenant_id" and "messaging"."dialog_purge_tombstones"."kind"='call' and "messaging"."dialog_purge_tombstones"."account_id"="messaging"."call_histories"."account_id"
      and "messaging"."dialog_purge_tombstones"."native_generation"="messaging"."call_histories"."native_generation" and "messaging"."dialog_purge_tombstones"."identity_id"="messaging"."call_histories"."call_id"));--> statement-breakpoint
CREATE POLICY "call_history_receipts_purge_delete" ON "messaging"."call_history_receipts" AS PERMISSIVE FOR DELETE TO "mb4_runtime" USING ("messaging"."call_history_receipts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    and exists (select 1 from "messaging"."call_histories" where "messaging"."call_histories"."tenant_id" = "messaging"."call_history_receipts"."tenant_id"
      and "messaging"."call_histories"."id" = "messaging"."call_history_receipts"."history_id" and exists (select 1 from "messaging"."dialog_purge_tombstones" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_tombstones"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."tenant_id" = "messaging"."dialog_purge_boundaries"."tenant_id"
      and "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."archived_at" is not null
      and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    join "messaging"."conversations" on "messaging"."conversations"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id"
      and "messaging"."conversations"."id" = "messaging"."dialog_purge_tombstones"."conversation_id" and "messaging"."conversations"."account_id" = "messaging"."dialog_purge_tombstones"."account_id"
      and "messaging"."conversations"."subject_id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."conversations"."kind" = 'direct'
    where "messaging"."dialog_purge_tombstones"."tenant_id" = "messaging"."call_histories"."tenant_id"
    and "messaging"."dialog_purge_tombstones"."account_id" = "messaging"."call_histories"."account_id"
    and "messaging"."dialog_purge_tombstones"."kind" = 'call'
    and "messaging"."dialog_purge_tombstones"."native_generation" = "messaging"."call_histories"."native_generation"
    and "messaging"."dialog_purge_tombstones"."identity_id" = "messaging"."call_histories"."call_id" and "messaging"."conversations"."id" = "messaging"."call_histories"."conversation_id"
          and "messaging"."conversations"."subject_id" = "messaging"."call_histories"."subject_id"
      and "messaging"."dialog_purge_boundaries"."id"::text = nullif(current_setting('messagebox.call_purge_boundary', true), ''))));--> statement-breakpoint
CREATE POLICY "call_history_revisions_purge_delete" ON "messaging"."call_history_revisions" AS PERMISSIVE FOR DELETE TO "mb4_runtime" USING ("messaging"."call_history_revisions"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    and exists (select 1 from "messaging"."call_histories" where "messaging"."call_histories"."tenant_id" = "messaging"."call_history_revisions"."tenant_id"
      and "messaging"."call_histories"."id" = "messaging"."call_history_revisions"."history_id" and exists (select 1 from "messaging"."dialog_purge_tombstones" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_tombstones"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."tenant_id" = "messaging"."dialog_purge_boundaries"."tenant_id"
      and "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."archived_at" is not null
      and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    join "messaging"."conversations" on "messaging"."conversations"."tenant_id" = "messaging"."dialog_purge_tombstones"."tenant_id"
      and "messaging"."conversations"."id" = "messaging"."dialog_purge_tombstones"."conversation_id" and "messaging"."conversations"."account_id" = "messaging"."dialog_purge_tombstones"."account_id"
      and "messaging"."conversations"."subject_id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."conversations"."kind" = 'direct'
    where "messaging"."dialog_purge_tombstones"."tenant_id" = "messaging"."call_histories"."tenant_id"
    and "messaging"."dialog_purge_tombstones"."account_id" = "messaging"."call_histories"."account_id"
    and "messaging"."dialog_purge_tombstones"."kind" = 'call'
    and "messaging"."dialog_purge_tombstones"."native_generation" = "messaging"."call_histories"."native_generation"
    and "messaging"."dialog_purge_tombstones"."identity_id" = "messaging"."call_histories"."call_id" and "messaging"."conversations"."id" = "messaging"."call_histories"."conversation_id"
          and "messaging"."conversations"."subject_id" = "messaging"."call_histories"."subject_id"
      and "messaging"."dialog_purge_boundaries"."id"::text = nullif(current_setting('messagebox.call_purge_boundary', true), ''))));--> statement-breakpoint
CREATE POLICY "dialog_purge_boundary_stage" ON "messaging"."dialog_purge_boundaries" AS RESTRICTIVE FOR INSERT TO "mb4_runtime" WITH CHECK ("messaging"."dialog_purge_boundaries"."id"=nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid and exists (select 1 from "messaging"."subjects" where "messaging"."subjects"."tenant_id"="messaging"."dialog_purge_boundaries"."tenant_id"
    and "messaging"."subjects"."id"="messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."archived_at" is not null and "messaging"."subjects"."version"="messaging"."dialog_purge_boundaries"."subject_version"
    and "messaging"."subjects"."dialog_generation"="messaging"."dialog_purge_boundaries"."dialog_generation"));--> statement-breakpoint
CREATE POLICY "dialog_purge_identity_stage" ON "messaging"."dialog_purge_tombstones" AS RESTRICTIVE FOR INSERT TO "mb4_runtime" WITH CHECK ("messaging"."dialog_purge_tombstones"."boundary_id"=nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid and exists (select 1 from "messaging"."dialog_purge_routes" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_routes"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_routes"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    where "messaging"."dialog_purge_routes"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."dialog_purge_routes"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid
    and "messaging"."subjects"."archived_at" is not null and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."dialog_purge_routes"."account_id" = "messaging"."dialog_purge_tombstones"."account_id"
    and "messaging"."dialog_purge_routes"."conversation_id" = "messaging"."dialog_purge_tombstones"."conversation_id")
    and (("messaging"."dialog_purge_tombstones"."kind"='message' and exists (select 1 from "messaging"."messages" join "messaging"."dialog_purge_boundaries" on "messaging"."dialog_purge_boundaries"."id"="messaging"."dialog_purge_tombstones"."boundary_id"
      and "messaging"."dialog_purge_boundaries"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_purge_boundaries"."subject_id"="messaging"."messages"."subject_id"
      where "messaging"."messages"."tenant_id"="messaging"."dialog_purge_tombstones"."tenant_id" and "messaging"."messages"."account_id"="messaging"."dialog_purge_tombstones"."account_id" and "messaging"."messages"."conversation_id"="messaging"."dialog_purge_tombstones"."conversation_id"
      and "messaging"."messages"."id"="messaging"."dialog_purge_tombstones"."identity_id" and "messaging"."messages"."external_id" is not distinct from "messaging"."dialog_purge_tombstones"."external_id"))
    or ("messaging"."dialog_purge_tombstones"."kind"='call' and exists (select 1 from "messaging"."call_histories" join "messaging"."dialog_purge_boundaries" on "messaging"."dialog_purge_boundaries"."id"="messaging"."dialog_purge_tombstones"."boundary_id"
      and "messaging"."dialog_purge_boundaries"."tenant_id"="messaging"."call_histories"."tenant_id" and "messaging"."dialog_purge_boundaries"."subject_id"="messaging"."call_histories"."subject_id"
      where "messaging"."call_histories"."tenant_id"="messaging"."dialog_purge_tombstones"."tenant_id" and "messaging"."call_histories"."account_id"="messaging"."dialog_purge_tombstones"."account_id" and "messaging"."call_histories"."conversation_id"="messaging"."dialog_purge_tombstones"."conversation_id"
      and "messaging"."call_histories"."native_generation"="messaging"."dialog_purge_tombstones"."native_generation" and "messaging"."call_histories"."call_id"="messaging"."dialog_purge_tombstones"."identity_id"))));--> statement-breakpoint
CREATE POLICY "purged_dispatches_read" ON "messaging"."purged_dispatches" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."purged_dispatches"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "purged_dispatches_stage" ON "messaging"."purged_dispatches" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."purged_dispatches"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."purged_dispatches"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid
    and exists (select 1 from "messaging"."dialog_purge_routes" join "messaging"."dialog_purge_boundaries"
    on "messaging"."dialog_purge_boundaries"."tenant_id" = "messaging"."dialog_purge_routes"."tenant_id" and "messaging"."dialog_purge_boundaries"."id" = "messaging"."dialog_purge_routes"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."id" = "messaging"."dialog_purge_boundaries"."subject_id" and "messaging"."subjects"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
    where "messaging"."dialog_purge_routes"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."dialog_purge_routes"."boundary_id" = nullif(current_setting('messagebox.dialog_purge_boundary', true), '')::uuid
    and "messaging"."subjects"."archived_at" is not null and "messaging"."subjects"."dialog_generation" = "messaging"."dialog_purge_boundaries"."dialog_generation"
    and "messaging"."subjects"."version" = "messaging"."dialog_purge_boundaries"."subject_version" and "messaging"."dialog_purge_routes"."account_id" = "messaging"."purged_dispatches"."account_id"
    and "messaging"."dialog_purge_routes"."conversation_id" = "messaging"."purged_dispatches"."conversation_id") and exists (select 1 from "messaging"."dialog_purge_tombstones"
      where "messaging"."dialog_purge_tombstones"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid and "messaging"."dialog_purge_tombstones"."boundary_id" = "messaging"."purged_dispatches"."boundary_id"
        and "messaging"."dialog_purge_tombstones"."kind" = 'message' and "messaging"."dialog_purge_tombstones"."account_id" = "messaging"."purged_dispatches"."account_id"
        and "messaging"."dialog_purge_tombstones"."conversation_id" = "messaging"."purged_dispatches"."conversation_id" and "messaging"."dialog_purge_tombstones"."identity_id" = "messaging"."purged_dispatches"."message_id"));