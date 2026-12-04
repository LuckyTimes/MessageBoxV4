ALTER TABLE "media"."community_snapshots" ADD COLUMN "native_revision" bigint;--> statement-breakpoint
ALTER TABLE "media"."community_snapshots" ADD COLUMN "runtime_epoch" text;--> statement-breakpoint
ALTER TABLE "media"."community_snapshots" ADD CONSTRAINT "community_snapshots_native_source" CHECK (("media"."community_snapshots"."native_revision" is null and "media"."community_snapshots"."runtime_epoch" is null)
        or ("media"."community_snapshots"."provider" = 'whatsapp' and "media"."community_snapshots"."native_revision" is not null
          and "media"."community_snapshots"."native_revision" between 1 and 9007199254740991
          and "media"."community_snapshots"."runtime_epoch" is not null and "media"."community_snapshots"."runtime_epoch" ~ '^[A-Za-z0-9_-]{1,128}$'));