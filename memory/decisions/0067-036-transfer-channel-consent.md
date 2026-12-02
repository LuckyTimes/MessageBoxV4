# 0067-036 — Transfer and explicit channel consent

Status: accepted for MB4-036 own backend by delegated coordinator /root, 2026-11-13. Product/runtime acceptance remains pending.

## Context
D02-r4 D08/E23/E28 and D12-r4 ACL003/008 preserve current-ACL transfer to any existing same-tenant group, without admin/active-owner gates. Current canonical035_001 has session commands and one genuine resource issuer; future send/call producers must consume an explicit current acknowledgement after transfer.

## Decision
Use the existing owning session aggregate loader, opaque scope, authority and serialized mutation protocol. Extend transfer/channel-consent actions and factor only the required internal cap helper. No second resource/permission issuer, nested transaction or readDTO-as-authority.

Transfer closes any active responsibility, atomically increments version/assignment, snapshots exact original subject/conversation/account reply bindings, sets requires_send_acknowledgement and persists command outcome/intent. Same-target is an authorized CAS-checked no-op with a ledger outcome only. Preserve established nonNULL history/session IDs. Preserve the explicit accepted V3 exception from Groups.php78: sessionless NULL-history rows receive target group even when old current group was assigned. This can expose those formerly NULL-hidden rows to the target group; it is the documented existing parity rule, not a new generalized history rewrite.

Persist reply-account snapshots as append-only messaging.transfer_reply_accounts by tenant/subject/assignment/conversation/account. Keep a single latest messaging.channel_consents row per tenant/subject/actor. Exact id/version, session, assignment, generation and conversation/account bindings identify the acknowledgement; A→B→A creates a new id and version. No speculative TTL, provider capability, binding or dispatch permission is introduced.

The subject acknowledgement flag stays true after transfer; one actor cannot clear it globally. ChannelConsentFacade.requireCurrent reads the actual owning flag. When true, an exact current id/version is mandatory; when false, ordinary untransferred subjects need no acknowledgement. Both paths still check actual current ACL, own active responsibility, linkage and current send policy in the caller's genuine T10shared/T30exclusive scope. This returns only checked data, never a DispatchPermit. Consumer enqueue/dispatch/provider fences remain separate actual responsibilities.

Strict GET transfer-state provides only authorized targets and actual eligible linked channel IDs. POST transfer returns a fresh safe state or access_revoked with no resource/version/target data after ACL loss. Replay authenticates current ACL first. A superseded consent key cannot reinstall its old selection and returns CONSENT_SUPERSEDED. Raw original mutation headers/CSRF and command fields are captured before the first await.

Use existing append-only dialog_commands JSON for minimal transfer metadata, including fromGroupId/currentGroupId, and extend the owning group-reference query accordingly. No extra transfer audit/event table or cross-module Access FK. Two new tables require tenant RLS/FORCE and least privileges; current subject grants add only requires_send_acknowledgement column UPDATE. Generated artifacts require exact coordinator review before apply.

## Consequences and evidence boundary
MB4-036 proves its own actual backend operation/consent boundary, rollback, races and safe outcomes. Actual send/dispatch040/047, ingest043/048, calls063/065, bind037 and browser072 remain explicitly unverified until their owners run them. They are forward obligations, not reverse completion gates or an added combined integration stage.

Concrete seven-path phase and full constraints: ../plans/0067-messagebox-v4/execution-run/resume-20261112/MB4-036-api-authority-source-A-coordinator-admission.json SHA256 98f608ffb0aec2caf009c3dd7b338c0b537d06af159adbb6b32316923648c80c.

## Authority binding amendment

The latest consent also stores a SHA256 stamp of a domain-separated fixed array containing actual tenant/actor and existing lifecycle/membership/credential/auth/access/config revisions. Fresh genuine Access plans compute it internally; no client input, secret, counter, registry or TTL. Exact comparison on requireCurrent/replay prevents revoke→regrant from reviving acknowledgement under an unchanged subject/session/account. Only channel-consent checked permissions expose this internal field. Details: ../plans/0067-messagebox-v4/execution-run/resume-20261112/MB4-036-consent-authority-stamp-coordinator-amendment.json.

## Actual account fence amendment

The real Connections flags port requires a shared T20 connections-account lock. Consent preplans its captured selected account before subject/command fences. Public requireCurrent requires this genuine caller-held account fence and never adds it late. GET transfer-state privately discovers actual route account IDs under authenticated subject authority, then runs a fresh complete sorted T10/T20/T30 plan and checks all currently queried accounts are covered before flags reads. Only newly added uncovered accounts restart the private read, bounded to three attempts. No partial/truncated candidates, late upgrades, new business account cap, fake flags or copied admission. Existing platform128-key limit remains failclosed. SourceC2admission records exact four paths.
