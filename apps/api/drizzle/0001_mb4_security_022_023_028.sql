-- Generated from reviewed security inventory 3ab2574154ec5f1f4c7cedfcb22f93fdd6b6f92a737a21d7c4c56739690fa6f7
ALTER TABLE "audit"."events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "audit"."events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "audit"."events" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "audit" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "audit"."events" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "workspaces"."workspaces" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workspaces"."workspaces" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "workspaces"."workspaces" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "workspaces" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "workspaces"."workspaces" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("state", "lifecycle_revision", "updated_at") ON TABLE "workspaces"."workspaces" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."groups" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."groups" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."groups" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "access"."groups" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."user_groups" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."user_groups" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."user_groups" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "access"."user_groups" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."account_groups" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."account_groups" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."account_groups" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "access"."account_groups" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."user_send_accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."user_send_accounts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."user_send_accounts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "access"."user_send_accounts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."user_send_policies" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."user_send_policies" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."user_send_policies" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "access"."user_send_policies" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."account_assignment_states" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."account_assignment_states" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."account_assignment_states" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "access"."account_assignment_states" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."authority_revisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."authority_revisions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."authority_revisions" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "access"."authority_revisions" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."change_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."change_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."change_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "access"."change_intents" TO mb4_runtime;
