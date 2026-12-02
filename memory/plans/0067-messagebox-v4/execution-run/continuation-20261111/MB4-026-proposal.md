# MB4-026 continuation proposal — 2026-11-11
Status: READ_ONLY_REVIEW_COMPLETE; implementation/runtime lease required.
Agent: /root/continue_mb4_026. Requested gpt-6-astra / medium; no independent model attestation.
Verified host: vladimir-CompName. Cwd: /home/vladimir/Documents/MessageBoxV4+.
All reads and this report write used direct ssh taskstree-local, /bin/sh login=false. No runtime/source changes, commits, migrations, credentials or live traffic. Playbooks v3/v3.1 absent in root/prog. rg unavailable on remote; used grep and explicit paths.

## Findings
Existing local bootstrap/login/logout, credential/CSRF/Origin helpers and read admission must be retained. Historical local HTTP evidence is eight PASS cases in MB4-026-resume.json; it is not fresh evidence for the upcoming platform delta.
The exact current missing technical implementation is PlatformSessionActivationPort / PlatformSessionTerminationPort / PlatformSessionWriteRegistration: abstract contracts exist in platform/database/platform-session-write.ts, but no concrete executor or DI/export registration exists. platform-control.adapter.ts explicitly rejects all four write operations in purpose() and validateParameters(). Adding provider wiring alone cannot work.
Identity owning workflows and all four pinned SQL strings already exist. identity.module.ts deliberately omits PlatformAuthController and write providers. Read-only p1 authority remains registered.
RLS requires messagebox.platform_write_session_sha256 for issue/revoke; the current platform control executor only sets the read session selector. Bootstrap consume/current must be limited to the intent bootstrap digest, retaining existing purpose/selector policy. Neither unscoped SQL nor a tenant authority bridge is needed.
Exact identity lint failures in MB4-020-check-3.log:
- apps/api/src/modules/identity/infrastructure/local-auth-termination.adapter.ts:37 — revalidate complexity 20 > 10. Split existing membership and session identity checks without removing predicates.
- apps/api/src/modules/identity/infrastructure/platform-auth-activation.adapter.ts:108 — resolve missing return annotation. Use existing PlatformSessionActivationIdentity contract.
Other seven lint failures belong to messaging/workspace owners; do not fix here.

## Proposed narrow stages and named paths (relative to prog)
Stage A, technical executor, requires explicit supervisor assignment of MB4-020-owned infrastructure to this task or completion by its owner:
1. apps/api/src/platform/database/platform-session-write.adapter.ts (new): closed registration + activation/termination executors, same DatabasePool/transaction machinery, bounded timeout/abort, pre/post-work revalidation, known-commit behavior, no caller callback/SQL.
2. apps/api/src/platform/database/platform-control.adapter.ts: finite session-write stages and exact parameter/selector validation for existing four pinned statements. Preserve provisioning/read/lifecycle admission. Limit revoke to current session or same-principal predecessor captured in activation intent.
3. apps/api/src/platform/database/platform-control.providers.ts: register/export only existing three session-write ports; use same private PlatformScopeRegistry.
4. apps/api/test/integration/platform-auth-write.spec.ts (new): real synthetic DB checks using owning SQL registration, rejected foreign/fabricated scopes and parameters, rollback/expiry/abort, single-use bootstrap race and revoke/read ordering.
Retain platform-session-write.ts public signatures if possible; no new generic authority API. Exact lock contract: bootstrap consumption must serialize, and platform principal mutations must hold exclusive rank-5 lock compatible with existing readers and principal revocation. Preserve global rank order 0 then 5; use existing lock encoding namespace. Technical implementation must explicitly inspect current bootstrap policies/transaction helper and owning rank-5 contract before editing; do not assume a shared principal lock suffices.

Stage B, identity composition, after executor exists:
5. apps/api/src/modules/identity/identity.module.ts: restore existing PlatformAuthController, PlatformBrowserAuthentication, PlatformBootstrap/PersistentPlatformBootstrap, PlatformAuthActivationWorkflow, PlatformAuthTerminationWorkflow, PlatformPasswordLogin/PersistentPlatformPasswordLogin, PlatformPasswordLogout/PersistentPlatformPasswordLogout and PlatformSessionWriteStatements.
6. apps/api/src/modules/identity/infrastructure/platform-auth-activation.adapter.ts: explicit resolve return type only unless actual tests establish another defect.
7. apps/api/src/modules/identity/infrastructure/local-auth-termination.adapter.ts: extract focused existing checks to satisfy complexity; preserve all equality/revision/enabled/expiry conditions.
8. apps/api/test/integration/platform-auth-http.spec.ts (new): compiled IdentityModule with only synthetic AppConfig override, real owning services.
No contracts, migration, table schema, module public index, config or dependency changes proposed. If an applied RLS/grant mismatch is found, report an exact generated migration prerequisite instead of handwritten SQL.

## Integration dependencies and behavioral checks
MB4-020 owns transaction/finite control executor contracts, DB permissions and commit classification. Consume owning implementation; obtain explicit infrastructure lease before changes.
MB4-025 owns authoritative platform credentials/grants and revalidation; do not duplicate password verification or infer platform grant from tenant role.
MB4-021 owns harness/fixtures. Reuse existing local-auth fixture and platform-authority fixture where supported; if shared fixture extension is needed, request exact fixture path lease, not rewrite another owner's fixture.
MB4-009 currently owns runtime. No Make/Docker execution before serialized runtime lease.

Required platform HTTP/DB outcomes: pb1 bootstrap cannot access resources; p1 cookie is separate from b1/c1/tenant cookies and bearer; correct platform credentials issue only after committed consume+insert; same-bootstrap concurrent login yields at most one success; same-principal predecessor revoke is atomic; different-principal predecessor never mutated; stale/wrong CSRF and foreign/null Origin deny; malformed/duplicate Authorization never falls back to cookie; restore revalidates enabled credential/grant/revisions; logout and repeated logout cannot resurrect access; concurrent revoke/disable ordered before subsequent request; boundary expiry and transaction failure do not issue accepted cookie.
Retain shared IP + DB-normalized-email limiter namespace and existing allocation limits; no new per-lane bypass. Global UI/WS/media/call and legacy migration acceptance remains owned by 029/068/082/090/092; do not claim full task Done from server tests alone.

## Exact planned commands, NOT RUN
All commands use ssh taskstree-local with quoted remote command beginning cd -- /home/vladimir/Documents/MessageBoxV4+.
- make -C prog SHELL=/bin/sh mb4-file-format F=<each changed source/spec path above>
- make -C prog SHELL=/bin/sh mb4-file-lint F=<each changed source/spec path above>
- make -C prog SHELL=/bin/sh mb4-api-check (preserve prior failed-attempt history; supervisor authorizes next gate only after new delta)
- make -C prog SHELL=/bin/sh test F=apps/api/test/integration/platform-auth-write.spec.ts TASK_ID=MB4-026 RUN_ID=continuation-20261111-platform-write-1 SEED=MB4-D10-1
- make -C prog SHELL=/bin/sh mb4-api-build
- make -C prog SHELL=/bin/sh test F=apps/api/test/integration/platform-auth-http.spec.ts TASK_ID=MB4-026 RUN_ID=continuation-20261111-platform-http-1 SEED=MB4-D10-1
- make -C prog SHELL=/bin/sh test F=apps/api/test/integration/local-auth-http.spec.ts TASK_ID=MB4-026 RUN_ID=continuation-20261111-local-http-1 SEED=MB4-D10-1
Record selected/executed/skipped, exact imported source hashes, compiled provenance and sanitized evidence under prog/.cache/messagebox-v4/MB4-026/. No rerun solely for formatting. No full suite or deployments.

## Requested coordinator decision
Grant Stage A exact infrastructure paths to this same MB4-026 agent, or obtain that executor from MB4-020; then grant Stage B source and serialized runtime windows. This is internal ownership coordination, not a request for owner access permission. Current stage complete; no implementation begun.

