CREATE TABLE "media"."community_snapshots" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"root_id" text NOT NULL,
	"provider" text NOT NULL,
	"account_generation" bigint NOT NULL,
	"config_version" bigint NOT NULL,
	"resource_revision" bigint NOT NULL,
	"root_revision" bigint NOT NULL,
	"generation" bigint NOT NULL,
	"title" text,
	"children" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "community_snapshots_root_unique" UNIQUE("tenant_id","account_id","root_id"),
	CONSTRAINT "community_snapshots_root_id" CHECK (length("media"."community_snapshots"."root_id") > 0),
	CONSTRAINT "community_snapshots_provider" CHECK ("media"."community_snapshots"."provider" in ('whatsapp', 'telegram', 'max')),
	CONSTRAINT "community_snapshots_counters" CHECK ("media"."community_snapshots"."generation" between 1 and 9007199254740991
        and "media"."community_snapshots"."account_generation" between 0 and 9007199254740991
        and "media"."community_snapshots"."config_version" between 0 and 9007199254740991
        and "media"."community_snapshots"."resource_revision" between 1 and 9007199254740991
        and "media"."community_snapshots"."root_revision" between 0 and 9007199254740991),
	CONSTRAINT "community_snapshots_children_limit" CHECK (case when jsonb_typeof("media"."community_snapshots"."children") = 'array'
          then jsonb_array_length("media"."community_snapshots"."children") <= 256
          else false end)
);
--> statement-breakpoint
ALTER TABLE "media"."community_snapshots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "community_snapshots_tenant_select" ON "media"."community_snapshots" AS PERMISSIVE FOR SELECT TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "community_snapshots_tenant_insert" ON "media"."community_snapshots" AS PERMISSIVE FOR INSERT TO public WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '');--> statement-breakpoint
CREATE POLICY "community_snapshots_tenant_update" ON "media"."community_snapshots" AS PERMISSIVE FOR UPDATE TO public USING (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '') WITH CHECK (tenant_id = nullif(current_setting('messagebox.tenant_id', true), '')::uuid
  and coalesce(current_setting('messagebox.control_purpose', true), '') = '');