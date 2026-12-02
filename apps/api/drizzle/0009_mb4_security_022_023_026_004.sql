-- Generated from reviewed security inventory 2e1118b0a09375fda6f146ac3e562c805f32ee667e9169b463f3ac73acba04cd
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
--> statement-breakpoint
ALTER TABLE "identity"."users" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."users" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."users" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "identity"."users" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("name", "enabled", "updated_at") ON TABLE "identity"."users" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."memberships" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."memberships" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."memberships" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "identity"."memberships" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("role", "enabled", "has_owner_grant", "config_version", "membership_revision", "auth_revision", "updated_at") ON TABLE "identity"."memberships" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."password_credentials" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."password_credentials" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."password_credentials" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "identity"."password_credentials" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("encoded_hash", "credential_revision", "updated_at") ON TABLE "identity"."password_credentials" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."change_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."change_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."change_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "identity"."change_intents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."change_intent_receipts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."change_intent_receipts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."change_intent_receipts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "identity"."change_intent_receipts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."local_auth_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."local_auth_sessions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."local_auth_sessions" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT INSERT ON TABLE "identity"."local_auth_sessions" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT ("id", "tenant_id", "user_id", "membership_id", "token_hash", "expires_at", "revoked_at", "credential_revision", "auth_revision", "membership_revision", "csrf_hash", "row_version") ON TABLE "identity"."local_auth_sessions" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("revoked_at", "updated_at", "row_version") ON TABLE "identity"."local_auth_sessions" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "audit"."platform_security_failures" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "audit"."platform_security_failures" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "audit"."platform_security_failures" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "audit" TO mb4_runtime;
--> statement-breakpoint
GRANT INSERT ON TABLE "audit"."platform_security_failures" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "workspaces"."provisioning_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workspaces"."provisioning_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "workspaces"."provisioning_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "workspaces" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "workspaces"."provisioning_intents" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("state", "updated_at") ON TABLE "workspaces"."provisioning_intents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."local_login_attempts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."local_login_attempts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."local_login_attempts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "identity"."local_login_attempts" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("attempts", "window_started") ON TABLE "identity"."local_login_attempts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."subjects" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."subjects" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."subjects" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."subjects" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."contacts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."contacts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."contacts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."contacts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."local_auth_bootstraps" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."local_auth_bootstraps" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."local_auth_bootstraps" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "identity"."local_auth_bootstraps" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("consumed_at") ON TABLE "identity"."local_auth_bootstraps" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "audit"."account_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "audit"."account_logs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "audit"."account_logs" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "audit" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "audit"."account_logs" TO mb4_runtime;
