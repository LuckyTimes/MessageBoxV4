CREATE TABLE "media"."voice_preparations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"uploader_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"generation" bigint NOT NULL,
	"assignment_version" bigint NOT NULL,
	"account_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"account_generation" bigint NOT NULL,
	"provider" text NOT NULL,
	"auth_binding_hash" text NOT NULL,
	"authority_stamp" text NOT NULL,
	"key" uuid NOT NULL,
	"context_hash" text NOT NULL,
	"input_sha256" text NOT NULL,
	"input_bytes" bigint NOT NULL,
	"upload_key" uuid NOT NULL,
	"upload_id" uuid,
	"normalized_sha256" text,
	"normalized_bytes" bigint,
	"duration_ms" integer,
	"state" text NOT NULL,
	"attempt" integer NOT NULL,
	"provenance" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "voice_preparations_key" UNIQUE("tenant_id","uploader_id","key"),
	CONSTRAINT "voice_preparations_upload" UNIQUE("tenant_id","upload_id"),
	CONSTRAINT "voice_preparations_state" CHECK ("media"."voice_preparations"."state" in ('preparing','prepared','failed','cancelled')),
	CONSTRAINT "voice_preparations_provider" CHECK ("media"."voice_preparations"."provider" in ('telegram','whatsapp','max')),
	CONSTRAINT "voice_preparations_hashes" CHECK ("media"."voice_preparations"."context_hash" ~ '^[a-f0-9]{64}$' and "media"."voice_preparations"."input_sha256" ~ '^[a-f0-9]{64}$' and "media"."voice_preparations"."auth_binding_hash" ~ '^[a-f0-9]{64}$' and "media"."voice_preparations"."authority_stamp" ~ '^[a-f0-9]{64}$'),
	CONSTRAINT "voice_preparations_input" CHECK ("media"."voice_preparations"."input_bytes" between 1 and 20971520 and ("media"."voice_preparations"."provider" <> 'whatsapp' or "media"."voice_preparations"."input_bytes" <= 16777216)),
	CONSTRAINT "voice_preparations_output" CHECK (("media"."voice_preparations"."upload_id" is null and "media"."voice_preparations"."normalized_sha256" is null and "media"."voice_preparations"."normalized_bytes" is null and "media"."voice_preparations"."duration_ms" is null) or
    ("media"."voice_preparations"."upload_id" is not null and "media"."voice_preparations"."normalized_sha256" is not null and "media"."voice_preparations"."normalized_bytes" is not null and "media"."voice_preparations"."duration_ms" is not null and "media"."voice_preparations"."normalized_sha256" ~ '^[a-f0-9]{64}$' and "media"."voice_preparations"."normalized_bytes" between 1 and 20971520 and ("media"."voice_preparations"."provider" <> 'whatsapp' or "media"."voice_preparations"."normalized_bytes" <= 16777216) and "media"."voice_preparations"."duration_ms" between 1 and 600000)),
	CONSTRAINT "voice_preparations_prepared" CHECK ("media"."voice_preparations"."state" <> 'prepared' or "media"."voice_preparations"."upload_id" is not null),
	CONSTRAINT "voice_preparations_counters" CHECK ("media"."voice_preparations"."attempt" > 0 and "media"."voice_preparations"."generation" between 0 and 9007199254740991 and "media"."voice_preparations"."assignment_version" between 0 and 9007199254740991 and "media"."voice_preparations"."account_generation" between 0 and 9007199254740991),
	CONSTRAINT "voice_preparations_provenance" CHECK (jsonb_typeof("media"."voice_preparations"."provenance") = 'array')
);
--> statement-breakpoint
ALTER TABLE "media"."voice_preparations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "voice_preparations_subject" ON "media"."voice_preparations" USING btree ("tenant_id","subject_id","state");--> statement-breakpoint
CREATE POLICY "voice_preparations_select" ON "media"."voice_preparations" AS PERMISSIVE FOR SELECT TO public USING ("media"."voice_preparations"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);--> statement-breakpoint
CREATE POLICY "voice_preparations_insert" ON "media"."voice_preparations" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("media"."voice_preparations"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);--> statement-breakpoint
CREATE POLICY "voice_preparations_update" ON "media"."voice_preparations" AS PERMISSIVE FOR UPDATE TO public USING ("media"."voice_preparations"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid) WITH CHECK ("media"."voice_preparations"."tenant_id" = nullif(current_setting('messagebox.tenant_id',true),'')::uuid);