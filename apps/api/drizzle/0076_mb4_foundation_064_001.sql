CREATE TABLE "calls"."media_epochs" (
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"call_id" uuid NOT NULL,
	"transport_epoch" text NOT NULL,
	"kind" text NOT NULL,
	"binding" jsonb,
	"call_revision" integer,
	"ticket_digest" text,
	"lease_id" uuid,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_epochs_pkey" PRIMARY KEY("tenant_id","account_id","subject_id","conversation_id","call_id","transport_epoch"),
	CONSTRAINT "media_epochs_epoch_present" CHECK ("calls"."media_epochs"."transport_epoch" <> ''),
	CONSTRAINT "media_epochs_state_shape" CHECK (case
          when "calls"."media_epochs"."kind" = 'closed' then
            "calls"."media_epochs"."binding" is null and "calls"."media_epochs"."call_revision" is null and
            "calls"."media_epochs"."ticket_digest" is null and "calls"."media_epochs"."lease_id" is null and "calls"."media_epochs"."expires_at" is null
          when "calls"."media_epochs"."kind" in ('ticket', 'lease') then
            "calls"."media_epochs"."binding" is not null and
            ("calls"."media_epochs"."binding" -> 'owner' ->> 'tenantId') is not distinct from "calls"."media_epochs"."tenant_id"::text and
            "calls"."media_epochs"."call_revision" is not null and "calls"."media_epochs"."call_revision" > 0 and
            "calls"."media_epochs"."expires_at" is not null and isfinite("calls"."media_epochs"."expires_at") and
            case when "calls"."media_epochs"."kind" = 'ticket' then
              "calls"."media_epochs"."ticket_digest" is not null and "calls"."media_epochs"."ticket_digest" ~ '^[0-9a-f]{64}$' and
              "calls"."media_epochs"."lease_id" is null
            else
              "calls"."media_epochs"."ticket_digest" is null and "calls"."media_epochs"."lease_id" is not null
            end
          else false
        end)
);
--> statement-breakpoint
ALTER TABLE "calls"."media_epochs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "media_epochs_tenant" ON "calls"."media_epochs" AS PERMISSIVE FOR ALL TO public USING ("calls"."media_epochs"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("calls"."media_epochs"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);