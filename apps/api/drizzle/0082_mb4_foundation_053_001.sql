CREATE SCHEMA "realtime";
--> statement-breakpoint
CREATE TABLE "realtime"."delivery_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"producer" text NOT NULL,
	"event_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "realtime_delivery_receipts_event_unique" UNIQUE("tenant_id","channel","producer","event_id")
);
--> statement-breakpoint
ALTER TABLE "realtime"."delivery_receipts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "realtime"."observations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"observation" text NOT NULL,
	"pending_observation" text,
	"pending_key" text,
	"lease_token" uuid,
	"lease_event_id" uuid,
	"lease_expires_at" timestamp with time zone,
	"lease_prepared" boolean DEFAULT false NOT NULL,
	"retry_count" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "realtime_observations_tenant_channel_unique" UNIQUE("tenant_id","channel"),
	CONSTRAINT "realtime_observations_pending_pair" CHECK (("realtime"."observations"."pending_observation" is null) = ("realtime"."observations"."pending_key" is null)),
	CONSTRAINT "realtime_observations_lease_shape" CHECK (
        ("realtime"."observations"."lease_token" is null) = ("realtime"."observations"."lease_event_id" is null)
        and ("realtime"."observations"."lease_token" is null) = ("realtime"."observations"."lease_expires_at" is null)
        and ("realtime"."observations"."lease_token" is not null or not "realtime"."observations"."lease_prepared")
      ),
	CONSTRAINT "realtime_observations_retry_shape" CHECK (
        "realtime"."observations"."retry_count" between 0 and 6
        and ("realtime"."observations"."next_attempt_at" is null or (
          "realtime"."observations"."retry_count" > 0 and "realtime"."observations"."pending_key" is not null and "realtime"."observations"."lease_token" is null
        ))
      )
);
--> statement-breakpoint
ALTER TABLE "realtime"."observations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "realtime"."delivery_receipts" ADD CONSTRAINT "realtime_delivery_receipts_observation_fk" FOREIGN KEY ("tenant_id","channel") REFERENCES "realtime"."observations"("tenant_id","channel") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "realtime_delivery_receipts_select" ON "realtime"."delivery_receipts" AS PERMISSIVE FOR SELECT TO public USING ("realtime"."delivery_receipts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "realtime_delivery_receipts_insert" ON "realtime"."delivery_receipts" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("realtime"."delivery_receipts"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "realtime_observations_select" ON "realtime"."observations" AS PERMISSIVE FOR SELECT TO public USING ("realtime"."observations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "realtime_observations_insert" ON "realtime"."observations" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("realtime"."observations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "realtime_observations_update" ON "realtime"."observations" AS PERMISSIVE FOR UPDATE TO public USING ("realtime"."observations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid) WITH CHECK ("realtime"."observations"."tenant_id" = nullif(current_setting('messagebox.tenant_id', true), '')::uuid);