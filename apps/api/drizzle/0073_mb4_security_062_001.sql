-- Generated from reviewed security inventory dea2ac6cd3c6e3793f3c2a074130c41622fd3125626ce7d9b9169d8b77bdfb49
ALTER TABLE "media"."community_snapshots" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "media"."community_snapshots" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("provider", "account_generation", "config_version", "resource_revision", "root_revision", "generation", "title", "children", "updated_at") ON TABLE "media"."community_snapshots" TO mb4_runtime;
