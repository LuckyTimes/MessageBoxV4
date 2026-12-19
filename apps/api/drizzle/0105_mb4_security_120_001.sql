-- Generated from reviewed security inventory eb13563063e054407e39e4674104c866b676f6938186905216b32b38a8ec6423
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
GRANT UPDATE ("version", "assignment_version", "current_group_id", "requires_send_acknowledgement", "dialog_generation", "display_name", "archived_at") ON TABLE "messaging"."subjects" TO mb4_runtime;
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
--> statement-breakpoint
ALTER TABLE "identity"."platform_principals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."platform_principals" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."platform_principals" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT ON TABLE "identity"."platform_principals" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."platform_credentials" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."platform_credentials" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."platform_credentials" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT ON TABLE "identity"."platform_credentials" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."platform_grants" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."platform_grants" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."platform_grants" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT ON TABLE "identity"."platform_grants" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "identity"."platform_auth_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "identity"."platform_auth_sessions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "identity"."platform_auth_sessions" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "identity" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "identity"."platform_auth_sessions" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("revoked_at", "updated_at", "row_version") ON TABLE "identity"."platform_auth_sessions" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."conversations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."conversations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."conversations" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."conversations" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("subject_id", "identity", "kind", "updated_at") ON TABLE "messaging"."conversations" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."responsibilities" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."responsibilities" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."responsibilities" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."responsibilities" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("ended_at", "ended_by_user_id", "close_reason", "updated_at", "subject_id") ON TABLE "messaging"."responsibilities" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."messages" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."messages" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "messaging"."messages" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("attachment_ids", "session_id", "history_group_id", "subject_id", "status", "error", "updated_at", "external_id", "attachment_binding_proof") ON TABLE "messaging"."messages" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."message_reads" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."message_reads" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."message_reads" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."message_reads" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_watermarks" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_watermarks" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."provider_read_watermarks" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."provider_read_watermarks" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("max_message_id", "observed_at", "updated_at", "boundary_epoch", "native_identity_fingerprint") ON TABLE "messaging"."provider_read_watermarks" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "connections"."accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "connections"."accounts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "connections"."accounts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "connections" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "connections"."accounts" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("name", "enabled", "archived", "config_version", "account_generation", "updated_at", "resource_revision", "native_connected") ON TABLE "connections"."accounts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "connections"."stop_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "connections"."stop_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "connections"."stop_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "connections" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "connections"."stop_intents" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("state", "updated_at") ON TABLE "connections"."stop_intents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_commands" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_commands" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."dialog_commands" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."dialog_commands" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "media"."attachments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "media"."attachments" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "media"."attachments" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "media"."attachments" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("subject_id", "dialog_generation", "availability_state", "is_protected", "is_view_once", "is_control", "is_tombstone", "source_at", "cutoff_at", "retry_at", "stored_bytes", "stored_sha256", "storage_key") ON TABLE "media"."attachments" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."change_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."change_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."change_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."change_intents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."transfer_reply_accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."transfer_reply_accounts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."transfer_reply_accounts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."transfer_reply_accounts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."channel_consents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."channel_consents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."channel_consents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."channel_consents" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("consent_id", "consent_version", "assignment_version", "dialog_generation", "session_id", "conversation_id", "account_id", "authority_stamp") ON TABLE "messaging"."channel_consents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_boundaries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_boundaries" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."provider_read_boundaries" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."provider_read_boundaries" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("epoch", "blocked", "updated_at") ON TABLE "messaging"."provider_read_boundaries" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_change_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_change_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."provider_read_change_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."provider_read_change_intents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_boundary_commands" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."provider_read_boundary_commands" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."provider_read_boundary_commands" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."provider_read_boundary_commands" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."send_attempts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."send_attempts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "messaging"."send_attempts" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("status", "updated_at", "revision", "native_identity_fingerprint", "external_id", "failure_reason", "retryable", "has_conflict", "delivery_note", "projection_digest") ON TABLE "messaging"."send_attempts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."outgoing_outbox" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."outgoing_outbox" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "messaging"."outgoing_outbox" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("current_attempt_id", "updated_at", "claim_id", "claim_attempt_id", "claim_revision", "claimed_at", "lease_expires_at", "initiation_count", "last_initiated_at", "prepared_dispatch", "next_run_at") ON TABLE "messaging"."outgoing_outbox" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."delivery_observations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."delivery_observations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."delivery_observations" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."delivery_observations" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "media"."attachment_uploads" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "media"."attachment_uploads" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "media"."attachment_uploads" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "media"."attachment_uploads" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("state", "message_id", "attachment_id", "association_key", "updated_at") ON TABLE "media"."attachment_uploads" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "connections"."provider_auth" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "connections"."provider_auth" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "connections"."provider_auth" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "connections" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "connections"."provider_auth" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("attempt_id", "attempt_generation", "account_generation", "config_version", "state_revision", "phase", "expires_at", "first_connected_at", "store_reference", "store_revision", "credentials_configured", "safe_error", "updated_at") ON TABLE "connections"."provider_auth" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "calls"."live_calls" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "calls"."live_calls" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "calls"."live_calls" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "calls" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "calls"."live_calls" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "calls"."control_commands" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "calls"."control_commands" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "calls"."control_commands" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "calls" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "calls"."control_commands" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."configurations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."configurations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."configurations" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "integrations"."configurations" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."mappings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."mappings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."mappings" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "integrations"."mappings" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."change_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."change_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."change_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "integrations"."change_intents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."change_intent_receipts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."change_intent_receipts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."change_intent_receipts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "integrations"."change_intent_receipts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."cabinet_launches" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."cabinet_launches" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."cabinet_launches" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "integrations"."cabinet_launches" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("consumed", "token_hash", "expires_at", "revoked", "updated_at") ON TABLE "integrations"."cabinet_launches" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."cabinet_revocations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."cabinet_revocations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."cabinet_revocations" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "integrations"."cabinet_revocations" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."dialog_launches" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."dialog_launches" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."dialog_launches" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "integrations"."dialog_launches" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "media"."voice_preparations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "media"."voice_preparations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "media"."voice_preparations" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "media"."voice_preparations" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."inbound_streams" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."inbound_streams" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."inbound_streams" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "messaging"."inbound_streams" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."inbound_inbox" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."inbound_inbox" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."inbound_inbox" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."inbound_inbox" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("disposition", "envelope", "media", "target") ON TABLE "messaging"."inbound_inbox" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "media"."community_snapshots" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "media"."community_snapshots" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "media"."community_snapshots" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "media"."community_snapshots" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("provider", "account_generation", "config_version", "resource_revision", "root_revision", "generation", "title", "children", "updated_at", "native_revision", "runtime_epoch") ON TABLE "media"."community_snapshots" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "calls"."media_epochs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "calls"."media_epochs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "calls"."media_epochs" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "calls" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "calls"."media_epochs" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("kind", "binding", "call_revision", "ticket_digest", "lease_id", "expires_at", "updated_at") ON TABLE "calls"."media_epochs" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "media"."story_metadata" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "media"."story_metadata" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "media"."story_metadata" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "media"."story_metadata" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("state", "account_generation", "published_at", "provider_expires_at", "expires_at", "kind", "body", "media_id", "media_mime", "media_size", "media_retry_at", "updated_at") ON TABLE "media"."story_metadata" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "media"."story_import_receipts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "media"."story_import_receipts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "media"."story_import_receipts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "media"."story_cleanup_jobs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "media"."story_cleanup_jobs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "media"."story_cleanup_jobs" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "media" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "connections"."platform_connector_configurations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "connections"."platform_connector_configurations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "connections"."platform_connector_configurations" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "connections" TO mb4_runtime;
--> statement-breakpoint
GRANT INSERT ON TABLE "connections"."platform_connector_configurations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT ("provider", "connector_id", "selection_digest", "config_version") ON TABLE "connections"."platform_connector_configurations" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("selection_digest", "changed_by", "config_version", "updated_at") ON TABLE "connections"."platform_connector_configurations" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "audit"."platform_connector_changes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "audit"."platform_connector_changes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "audit"."platform_connector_changes" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "audit" TO mb4_runtime;
--> statement-breakpoint
GRANT INSERT ON TABLE "audit"."platform_connector_changes" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "realtime"."observations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "realtime"."observations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "realtime"."observations" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "realtime" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "realtime"."observations" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("observation", "pending_observation", "pending_key", "lease_token", "lease_event_id", "lease_expires_at", "lease_prepared", "retry_count", "next_attempt_at", "updated_at") ON TABLE "realtime"."observations" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "realtime"."delivery_receipts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "realtime"."delivery_receipts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "realtime"."delivery_receipts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "realtime" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "realtime"."delivery_receipts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "integrations"."d03_assertion_replays" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "integrations"."d03_assertion_replays" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "integrations"."d03_assertion_replays" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "integrations" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "integrations"."d03_assertion_replays" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "audit"."legacy_account_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "audit"."legacy_account_logs" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "audit"."legacy_account_logs" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "audit" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "audit"."legacy_account_logs" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "connections"."telegram_company_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "connections"."telegram_company_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "connections"."telegram_company_settings" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "connections" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "connections"."telegram_company_settings" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("api_id", "config_version", "store_reference", "updated_at") ON TABLE "connections"."telegram_company_settings" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."call_histories" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."call_histories" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."call_histories" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "messaging"."call_histories" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("history_group_id", "session_id") ON TABLE "messaging"."call_histories" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."call_history_receipts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."call_history_receipts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."call_history_receipts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "messaging"."call_history_receipts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."call_history_revisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."call_history_revisions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."call_history_revisions" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "messaging"."call_history_revisions" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_boundaries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_boundaries" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."dialog_purge_boundaries" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."dialog_purge_boundaries" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_tombstones" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_tombstones" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."dialog_purge_tombstones" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."dialog_purge_tombstones" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_routes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_purge_routes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."dialog_purge_routes" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."dialog_purge_routes" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."purged_dispatches" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."purged_dispatches" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."purged_dispatches" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."purged_dispatches" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "access"."realtime_receipts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "access"."realtime_receipts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "access"."realtime_receipts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "access" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "access"."realtime_receipts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "workspaces"."change_intents" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workspaces"."change_intents" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "workspaces"."change_intents" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "workspaces" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "workspaces"."change_intents" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "workspaces"."realtime_receipts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workspaces"."realtime_receipts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "workspaces"."realtime_receipts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "workspaces" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "workspaces"."realtime_receipts" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "realtime"."subscription_bindings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "realtime"."subscription_bindings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "realtime"."subscription_bindings" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "realtime" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "realtime"."subscription_bindings" TO mb4_runtime;
--> statement-breakpoint
GRANT UPDATE ("disconnected_at", "updated_at") ON TABLE "realtime"."subscription_bindings" TO mb4_runtime;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_creation_cuts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "messaging"."dialog_creation_cuts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON TABLE "messaging"."dialog_creation_cuts" FROM PUBLIC, mb4_runtime;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "messaging" TO mb4_runtime;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "messaging"."dialog_creation_cuts" TO mb4_runtime;
