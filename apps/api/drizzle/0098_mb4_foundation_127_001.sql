CREATE TABLE "messaging"."dialog_creation_cuts" (
	"tenant_id" uuid NOT NULL,
	"boundary_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"binding" jsonb NOT NULL,
	"cut" jsonb NOT NULL,
	CONSTRAINT "dialog_creation_cuts_pk" PRIMARY KEY("tenant_id","boundary_id","account_id","conversation_id"),
	CONSTRAINT "dialog_creation_cuts_binding_valid" CHECK ((
    "messaging"."dialog_creation_cuts"."binding"#>>'{origin,provider}'='telegram' and "messaging"."dialog_creation_cuts"."binding"#>>'{origin,tenantId}'="messaging"."dialog_creation_cuts"."tenant_id"::text
    and "messaging"."dialog_creation_cuts"."binding"#>>'{origin,accountId}'="messaging"."dialog_creation_cuts"."account_id"::text
    and "messaging"."dialog_creation_cuts"."binding"#>>'{route,boundaryId}'="messaging"."dialog_creation_cuts"."boundary_id"::text
    and "messaging"."dialog_creation_cuts"."binding"#>>'{route,conversationId}'="messaging"."dialog_creation_cuts"."conversation_id"::text
    and "messaging"."dialog_creation_cuts"."binding"#>>'{route,tenantId}'="messaging"."dialog_creation_cuts"."tenant_id"::text and "messaging"."dialog_creation_cuts"."binding"#>>'{route,accountId}'="messaging"."dialog_creation_cuts"."account_id"::text
    and length("messaging"."dialog_creation_cuts"."binding"->>'runtimeEpoch')>0 and length("messaging"."dialog_creation_cuts"."binding"->>'sourceId')>0
    and length("messaging"."dialog_creation_cuts"."cut"->>'stream')>0 and length("messaging"."dialog_creation_cuts"."cut"->>'id')>0
    and jsonb_typeof("messaging"."dialog_creation_cuts"."cut"->'pts')='number' and ("messaging"."dialog_creation_cuts"."cut"->>'pts')::bigint>=0) is true)
);
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_creation_cuts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."messages" ADD COLUMN "creation_evidence" jsonb;--> statement-breakpoint
ALTER TABLE "messaging"."inbound_streams" ADD COLUMN "creation_replay" jsonb;--> statement-breakpoint
ALTER TABLE "messaging"."dialog_creation_cuts" ADD CONSTRAINT "dialog_creation_cuts_route_fk" FOREIGN KEY ("tenant_id","boundary_id","account_id","conversation_id") REFERENCES "messaging"."dialog_purge_routes"("tenant_id","boundary_id","account_id","conversation_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "dialog_creation_cuts_select" ON "messaging"."dialog_creation_cuts" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."dialog_creation_cuts"."tenant_id"=nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "dialog_creation_cuts_insert" ON "messaging"."dialog_creation_cuts" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."dialog_creation_cuts"."tenant_id"=nullif(current_setting('messagebox.tenant_id', true), '')::uuid and exists (
          select 1 from "messaging"."dialog_purge_boundaries" join "messaging"."subjects" on "messaging"."subjects"."tenant_id"="messaging"."dialog_purge_boundaries"."tenant_id" and "messaging"."subjects"."id"="messaging"."dialog_purge_boundaries"."subject_id"
          join "messaging"."conversations" on "messaging"."conversations"."tenant_id"="messaging"."subjects"."tenant_id" and "messaging"."conversations"."subject_id"="messaging"."subjects"."id"
          join "messaging"."dialog_commands" on "messaging"."dialog_commands"."tenant_id"="messaging"."subjects"."tenant_id" and "messaging"."dialog_commands"."subject_id"="messaging"."subjects"."id"
            and "messaging"."dialog_commands"."result_id"="messaging"."dialog_purge_boundaries"."id" and "messaging"."dialog_commands"."operation"='purge'
          where "messaging"."dialog_purge_boundaries"."tenant_id"="messaging"."dialog_creation_cuts"."tenant_id" and "messaging"."dialog_purge_boundaries"."id"="messaging"."dialog_creation_cuts"."boundary_id" and "messaging"."conversations"."kind"='direct'
            and "messaging"."conversations"."id"="messaging"."dialog_creation_cuts"."conversation_id" and "messaging"."conversations"."account_id"="messaging"."dialog_creation_cuts"."account_id"
            and "messaging"."conversations"."external_id"="messaging"."dialog_creation_cuts"."binding"#>>'{route,peerId}'
            and "messaging"."subjects"."id"::text="messaging"."dialog_creation_cuts"."binding"#>>'{route,subjectId}' and "messaging"."dialog_purge_boundaries"."dialog_generation"::text="messaging"."dialog_creation_cuts"."binding"#>>'{route,dialogGeneration}'
            and (("messaging"."subjects"."archived_at" is not null and "messaging"."subjects"."dialog_generation"="messaging"."dialog_purge_boundaries"."dialog_generation")
              or ("messaging"."subjects"."archived_at" is null and "messaging"."subjects"."dialog_generation"="messaging"."dialog_purge_boundaries"."dialog_generation"+1))
            and "messaging"."conversations"."identity"->>'messenger'='telegram' and "messaging"."conversations"."identity"->>'external_peer_id'="messaging"."conversations"."external_id"
          and "messaging"."dialog_commands"."result"->>'kind'='purge' and "messaging"."dialog_commands"."result"->>'boundaryId'="messaging"."dialog_purge_boundaries"."id"::text
          and "messaging"."dialog_commands"."result"->>'subjectId'="messaging"."subjects"."id"::text
          and "messaging"."dialog_commands"."result"->>'dialogGeneration'="messaging"."dialog_purge_boundaries"."dialog_generation"::text
          and "messaging"."dialog_commands"."result"->>'subjectVersion'="messaging"."dialog_purge_boundaries"."subject_version"::text
          and not exists(select 1 from "messaging"."dialog_purge_boundaries" newer where newer.tenant_id="messaging"."subjects"."tenant_id"
            and newer.subject_id="messaging"."subjects"."id" and newer.dialog_generation>"messaging"."dialog_purge_boundaries"."dialog_generation")));--> statement-breakpoint
ALTER POLICY "messages_purge_replay_guard" ON "messaging"."messages" TO mb4_runtime WITH CHECK (
    not exists (select 1 from "messaging"."dialog_purge_tombstones" where "messaging"."dialog_purge_tombstones"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_purge_tombstones"."kind"='message' and "messaging"."dialog_purge_tombstones"."account_id"="messaging"."messages"."account_id"
      and "messaging"."dialog_purge_tombstones"."conversation_id"="messaging"."messages"."conversation_id" and ("messaging"."dialog_purge_tombstones"."identity_id"="messaging"."messages"."id" or "messaging"."dialog_purge_tombstones"."external_id"="messaging"."messages"."external_id"))
    and (("messaging"."messages"."direction"='inbound' and "messaging"."messages"."source"='live'
  and "messaging"."messages"."creation_evidence"->>'status'='after' and "messaging"."messages"."creation_evidence"->>'nativeMessageId'="messaging"."messages"."external_id"
  and "messaging"."messages"."creation_evidence"->>'rawSha256' ~ '^[0-9a-f]{64}$'
  and "messaging"."messages"."creation_evidence"->>'eventId'=nullif(current_setting('messagebox.creation_event',true),'')
  and exists(select 1 from "messaging"."dialog_creation_cuts" join "messaging"."dialog_purge_boundaries" on "messaging"."dialog_purge_boundaries"."tenant_id"="messaging"."dialog_creation_cuts"."tenant_id" and "messaging"."dialog_purge_boundaries"."id"="messaging"."dialog_creation_cuts"."boundary_id"
    join "messaging"."subjects" on "messaging"."subjects"."tenant_id"="messaging"."dialog_purge_boundaries"."tenant_id" and "messaging"."subjects"."id"="messaging"."dialog_purge_boundaries"."subject_id"
    join "messaging"."conversations" on "messaging"."conversations"."tenant_id"="messaging"."subjects"."tenant_id" and "messaging"."conversations"."subject_id"="messaging"."subjects"."id" and "messaging"."conversations"."id"="messaging"."dialog_creation_cuts"."conversation_id"
    join "messaging"."inbound_streams" on "messaging"."inbound_streams"."tenant_id"="messaging"."dialog_creation_cuts"."tenant_id" and "messaging"."inbound_streams"."account_id"="messaging"."dialog_creation_cuts"."account_id"
    where "messaging"."dialog_creation_cuts"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_creation_cuts"."account_id"="messaging"."messages"."account_id" and "messaging"."dialog_creation_cuts"."conversation_id"="messaging"."messages"."conversation_id"
    and "messaging"."subjects"."id"="messaging"."messages"."subject_id" and "messaging"."subjects"."archived_at" is null and "messaging"."subjects"."dialog_generation"="messaging"."dialog_purge_boundaries"."dialog_generation"+1
    and not exists (select 1 from "messaging"."dialog_purge_boundaries" newer where newer.tenant_id="messaging"."subjects"."tenant_id" and newer.subject_id="messaging"."subjects"."id"
      and newer.dialog_generation>"messaging"."dialog_purge_boundaries"."dialog_generation")
    and "messaging"."conversations"."account_id"="messaging"."messages"."account_id" and "messaging"."conversations"."kind"='direct' and "messaging"."conversations"."identity"->>'messenger'='telegram'
    and "messaging"."conversations"."identity"->>'external_peer_id'="messaging"."conversations"."external_id" and "messaging"."conversations"."external_id"="messaging"."dialog_creation_cuts"."binding"#>>'{route,peerId}'
    and "messaging"."messages"."creation_evidence"->'binding'="messaging"."dialog_creation_cuts"."binding" and "messaging"."messages"."creation_evidence"->'cut'="messaging"."dialog_creation_cuts"."cut"
    and "messaging"."inbound_streams"."source_id"="messaging"."dialog_creation_cuts"."binding"->>'sourceId' and "messaging"."inbound_streams"."origin"="messaging"."dialog_creation_cuts"."binding"->'origin'
    and "messaging"."inbound_streams"."lease_expires_at">statement_timestamp()
    and ("messaging"."messages"."creation_evidence"->>'ptsCount')::bigint>0 and ("messaging"."messages"."creation_evidence"->>'pts')::bigint-("messaging"."messages"."creation_evidence"->>'ptsCount')::bigint>=("messaging"."dialog_creation_cuts"."cut"->>'pts')::bigint)) or ("messaging"."messages"."direction"='outbound' and "messaging"."messages"."source"='local') or (
      not exists(select 1 from "messaging"."dialog_purge_routes" where "messaging"."dialog_purge_routes"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_purge_routes"."account_id"="messaging"."messages"."account_id" and "messaging"."dialog_purge_routes"."conversation_id"="messaging"."messages"."conversation_id")
      and not exists(select 1 from "messaging"."dialog_purge_boundaries" where "messaging"."dialog_purge_boundaries"."tenant_id"="messaging"."messages"."tenant_id" and "messaging"."dialog_purge_boundaries"."subject_id"="messaging"."messages"."subject_id"))));