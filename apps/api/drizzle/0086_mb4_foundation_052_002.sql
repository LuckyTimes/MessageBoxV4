CREATE TABLE "audit"."legacy_account_logs" (
	"source_database_id" uuid NOT NULL,
	"source_log_id" bigint NOT NULL,
	"source_company_id" uuid NOT NULL,
	"source_account_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"occurred_at" timestamp(6) with time zone NOT NULL,
	"level" text NOT NULL,
	"operation" text NOT NULL,
	"direction" text NOT NULL,
	"outcome" text NOT NULL,
	"code" text,
	"http_status" integer,
	"dedupe_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "legacy_account_logs_source_database_id_source_log_id_pk" PRIMARY KEY("source_database_id","source_log_id"),
	CONSTRAINT "legacy_account_logs_level_check" CHECK ("audit"."legacy_account_logs"."level" IN ('info', 'warning', 'error')),
	CONSTRAINT "legacy_account_logs_operation_check" CHECK ("audit"."legacy_account_logs"."operation" IN ('account_create', 'account_update', 'account_delete', 'account_state', 'auth_command', 'message_live', 'message_history', 'message_status', 'media_load', 'pipeline_refresh', 'pipeline_events', 'pipeline_ack', 'pipeline_media', 'historical_message', 'historical_account', 'historical_history', 'historical_status', 'historical_event', 'dialog_delete', 'dialog_purge')),
	CONSTRAINT "legacy_account_logs_direction_check" CHECK ("audit"."legacy_account_logs"."direction" IN ('inbound', 'outbound', 'system')),
	CONSTRAINT "legacy_account_logs_outcome_check" CHECK ("audit"."legacy_account_logs"."outcome" IN ('success', 'pending', 'error', 'info')),
	CONSTRAINT "legacy_account_logs_code_check" CHECK ("audit"."legacy_account_logs"."code" IN ('connector_unavailable', 'connector_unconfigured', 'connector_protocol', 'event_scope', 'event_schema', 'event_payload', 'document_too_large', 'media_incomplete', 'document_storage', 'cursor_expired', 'connection_time_missing', 'account_deleted', 'account_disconnected', 'unconfirmed_send', 'operation_rejected')),
	CONSTRAINT "legacy_account_logs_http_check" CHECK ("audit"."legacy_account_logs"."http_status" BETWEEN 100 AND 599),
	CONSTRAINT "legacy_account_logs_dedupe_check" CHECK ("audit"."legacy_account_logs"."dedupe_key" ~ '^(?:[0-9a-f]{32}|[0-9a-f]{64}|event:[0-9a-f]{32})$')
);
--> statement-breakpoint
ALTER TABLE "audit"."legacy_account_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "legacy_account_logs_source_dedupe_idx" ON "audit"."legacy_account_logs" USING btree ("source_database_id","source_account_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "legacy_account_logs_source_page_idx" ON "audit"."legacy_account_logs" USING btree ("tenant_id","account_id","source_database_id","source_company_id","source_account_id","occurred_at" DESC NULLS LAST,"source_log_id" DESC NULLS LAST);--> statement-breakpoint
CREATE POLICY "legacy_account_logs_select" ON "audit"."legacy_account_logs" AS PERMISSIVE FOR SELECT TO "mb4_runtime" USING ("audit"."legacy_account_logs"."tenant_id"::text = current_setting('messagebox.tenant_id', true));--> statement-breakpoint
CREATE POLICY "legacy_account_logs_insert" ON "audit"."legacy_account_logs" AS PERMISSIVE FOR INSERT TO "mb4_runtime" WITH CHECK ("audit"."legacy_account_logs"."tenant_id"::text = current_setting('messagebox.tenant_id', true));