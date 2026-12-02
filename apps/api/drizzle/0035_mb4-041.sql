CREATE TABLE "messaging"."delivery_observations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"issuer_id" text NOT NULL,
	"event_id" text NOT NULL,
	"payload_digest" text NOT NULL,
	"native_identity_fingerprint" text NOT NULL,
	"account_generation" bigint NOT NULL,
	"conversation_id" uuid NOT NULL,
	"provider_key" uuid,
	"external_id" text,
	"evidence_kind" text NOT NULL,
	"outcome" text NOT NULL,
	"failure_reason" text,
	"failure_retryable" boolean DEFAULT false NOT NULL,
	"attempt_revision" bigint,
	"delivery_supported" boolean,
	"delivery_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_observations_event_digest_unique" UNIQUE("tenant_id","account_id","issuer_id","event_id","payload_digest"),
	CONSTRAINT "delivery_observations_text_valid" CHECK (
    length("messaging"."delivery_observations"."issuer_id") > 0 and length("messaging"."delivery_observations"."event_id") > 0
    and ("messaging"."delivery_observations"."external_id" is null or length("messaging"."delivery_observations"."external_id") > 0)),
	CONSTRAINT "delivery_observations_hashes_valid" CHECK (
    "messaging"."delivery_observations"."payload_digest" ~ '^[0-9a-f]{64}$'
    and "messaging"."delivery_observations"."native_identity_fingerprint" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "delivery_observations_versions_valid" CHECK (
    "messaging"."delivery_observations"."account_generation" between 0 and 9007199254740991
    and ("messaging"."delivery_observations"."attempt_revision" is null
      or "messaging"."delivery_observations"."attempt_revision" between 0 and 9007199254740991)),
	CONSTRAINT "delivery_observations_identity_present" CHECK ("messaging"."delivery_observations"."provider_key" is not null or "messaging"."delivery_observations"."external_id" is not null),
	CONSTRAINT "delivery_observations_evidence_valid" CHECK (
      "messaging"."delivery_observations"."evidence_kind" in ('provider_by_key', 'provider_receipt', 'dispatch_no_initiation')
      and "messaging"."delivery_observations"."outcome" in ('accepted', 'delivered', 'failed')),
	CONSTRAINT "delivery_observations_attempt_evidence" CHECK (
      "messaging"."delivery_observations"."evidence_kind" = 'provider_receipt' or
      ("messaging"."delivery_observations"."provider_key" is not null and "messaging"."delivery_observations"."attempt_revision" is not null)),
	CONSTRAINT "delivery_observations_failure_valid" CHECK (
      ("messaging"."delivery_observations"."outcome" = 'failed') = ("messaging"."delivery_observations"."failure_reason" is not null)
      and ("messaging"."delivery_observations"."failure_reason" is null or
        "messaging"."delivery_observations"."failure_reason" in ('provider_failed', 'account_disconnected'))
      and (not "messaging"."delivery_observations"."failure_retryable" or "messaging"."delivery_observations"."outcome" = 'failed')),
	CONSTRAINT "delivery_observations_no_initiation" CHECK (
      ("messaging"."delivery_observations"."evidence_kind" <> 'dispatch_no_initiation' or
        ("messaging"."delivery_observations"."outcome" = 'failed' and "messaging"."delivery_observations"."failure_reason" = 'account_disconnected'
          and "messaging"."delivery_observations"."failure_retryable"))
      and ("messaging"."delivery_observations"."failure_reason" is distinct from 'account_disconnected'
        or "messaging"."delivery_observations"."evidence_kind" = 'dispatch_no_initiation')),
	CONSTRAINT "delivery_observations_delivered_support" CHECK (
      "messaging"."delivery_observations"."outcome" <> 'delivered' or "messaging"."delivery_observations"."delivery_supported" is true),
	CONSTRAINT "delivery_observations_note_valid" CHECK (
      "messaging"."delivery_observations"."delivery_note" is null or
      "messaging"."delivery_observations"."delivery_note" in ('delivery_unsupported', 'delivery_unverified'))
);
--> statement-breakpoint
ALTER TABLE "messaging"."delivery_observations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "revision" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "native_identity_fingerprint" text;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "failure_reason" text;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "retryable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "has_conflict" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "delivery_note" text;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD COLUMN "projection_digest" text;--> statement-breakpoint
CREATE INDEX "delivery_observations_event_idx" ON "messaging"."delivery_observations" USING btree ("tenant_id","account_id","issuer_id","event_id");--> statement-breakpoint
CREATE INDEX "delivery_observations_key_idx" ON "messaging"."delivery_observations" USING btree ("tenant_id","account_id","conversation_id","provider_key") WHERE "messaging"."delivery_observations"."provider_key" is not null;--> statement-breakpoint
CREATE INDEX "delivery_observations_external_idx" ON "messaging"."delivery_observations" USING btree ("tenant_id","account_id","conversation_id","external_id") WHERE "messaging"."delivery_observations"."external_id" is not null;--> statement-breakpoint
CREATE INDEX "send_attempts_external_idx" ON "messaging"."send_attempts" USING btree ("tenant_id","external_id") WHERE "messaging"."send_attempts"."external_id" is not null;--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_revision_valid" CHECK ("messaging"."send_attempts"."revision" between 0 and 9007199254740991);--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_native_identity_valid" CHECK (
      "messaging"."send_attempts"."native_identity_fingerprint" is null or
      "messaging"."send_attempts"."native_identity_fingerprint" ~ '^[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_projection_digest_valid" CHECK (
      "messaging"."send_attempts"."projection_digest" is null or "messaging"."send_attempts"."projection_digest" ~ '^[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_external_valid" CHECK (
      "messaging"."send_attempts"."external_id" is null or length("messaging"."send_attempts"."external_id") > 0);--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_failure_valid" CHECK (
      "messaging"."send_attempts"."failure_reason" is null or ("messaging"."send_attempts"."status" = 'failed' and
      "messaging"."send_attempts"."failure_reason" in ('provider_failed', 'account_disconnected')));--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_retryable_valid" CHECK (
      not "messaging"."send_attempts"."retryable" or ("messaging"."send_attempts"."status" = 'failed' and
      "messaging"."send_attempts"."failure_reason" is not null and "messaging"."send_attempts"."native_identity_fingerprint" is not null
      and not "messaging"."send_attempts"."has_conflict"));--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ADD CONSTRAINT "send_attempts_delivery_note_valid" CHECK (
      "messaging"."send_attempts"."delivery_note" is null or
      "messaging"."send_attempts"."delivery_note" in ('delivery_unsupported', 'delivery_unverified'));--> statement-breakpoint
CREATE POLICY "outgoing_outbox_tenant_update" ON "messaging"."outgoing_outbox" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."outgoing_outbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."outgoing_outbox"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "send_attempts_tenant_update" ON "messaging"."send_attempts" AS PERMISSIVE FOR UPDATE TO public USING ("messaging"."send_attempts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("messaging"."send_attempts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "delivery_observations_tenant_select" ON "messaging"."delivery_observations" AS PERMISSIVE FOR SELECT TO public USING ("messaging"."delivery_observations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "delivery_observations_tenant_insert" ON "messaging"."delivery_observations" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("messaging"."delivery_observations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);