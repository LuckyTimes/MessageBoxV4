# MB4-038 continuation proposal — 2026-11-11

Status: proposal only; source/runtime lease required. Full task remains incomplete.
Verified host: vladimir-CompName. Verified root: /home/vladimir/Documents/MessageBoxV4+.
All actions used direct ssh taskstree-local, shell=/bin/sh, login=false. No tests, runtime, source edits, commits or other-task edits performed. Root/prog Playbooks v3/v3.1 absent. Requested model gpt-6-astra medium; no independent runtime attestation.

## Exact current lint evidence
prog/.cache/messagebox-v4/MB4-025/continuation-api-check.log
SHA256 344dfac366a2cc99fbf9fd7f1c117941ded7d9f9eb299cbb2f2d1a4a4c10eed7.
Both source and test typechecks passed in that run. Aggregate lint has six errors: four dialog-sessions.spec.ts errors belong MB4-035; this proposal owns only:
- cursor-cipher.ts:19: unnecessary hc1 comparison after ternary narrowing.
- list-cursor.adapter.ts:71: page complexity13, allowed10.

## Minimal two-file correction
1. apps/api/src/modules/messaging/infrastructure/cursor-cipher.ts
Preimage 66814b0d284b76f33b7c8620e983d6677eb1f59668fb2f2390690cd7590fb65d.
Replace ternary validity calculation with two independent booleans isListContext and isHistoryContext, each explicitly checking version and permitted purpose, then combine with OR. Retain rejection for unknown runtime versions/purpose combinations and wrong key length. Do not remove version verification just because typed inputs narrow. No AES-GCM, nonce, tag, AAD bytes, canonical encoding, length limit or envelope changes.
2. apps/api/src/modules/messaging/infrastructure/list-cursor.adapter.ts
Preimage 6781bb271f7c8cca986f3118c043af73751e427b19dd9a9cf1354c835d090a5e.
Extract only the current integer/nonnegative/overflow time guard to private module function validateCursorTime(now). Call at exactly the present point after key retrieval. Keep same exception, conditions, expiry arithmetic, fingerprint, pagination offsets, issue/expiry preservation and validation sequence. Expected page complexity10. No public API or configuration changes.

## Targeted validation after GO
Use existing Make/Docker targets, all via mandatory SSH/root prefix:
- make -C prog mb4-file-lint F=apps/api/src/modules/messaging/infrastructure/cursor-cipher.ts
- make -C prog mb4-file-lint F=apps/api/src/modules/messaging/infrastructure/list-cursor.adapter.ts
- make -C prog test F=apps/api/test/integration/list-cursor.spec.ts TASK_ID=MB4-038 RUN_ID=continuation-list-cursor-1 SEED=MB4-D10-1
- make -C prog test F=apps/api/test/integration/history-cursor.spec.ts TASK_ID=MB4-038 RUN_ID=continuation-history-cursor-1 SEED=MB4-D10-1
- make -C prog mb4-api-check (coordinated aggregate gate; foreign errors reported separately).
Existing suites cover list continuation/expiry/context binding and time validity, key/config fail-closed behavior, purpose separation/invalid combinations, history context changes, canonical microsecond state, ciphertext tampering and key rotation. No new mirror tests needed for this behavior-preserving lint correction. Preserve source snapshots and reject drift/skip/zero cases; store logs/reports under own MB4-038 cache. No automatic retries beyond failure diagnosis.

## Actual timeline state and next acceptance work
Historical results/MB4-038.json reports15 domain cases passed; two SQL runs each13 behavior cases passed but aggregate failed concurrent source drift. Neither is current clean SQL acceptance. History cursor cases were authored but not executed. Current application/history.ts defines only codec/context/errors, not the actual read use case. History adapter/controller are absent. HISTORY_CURSOR_KEY is absent from current config. Connections and Media public index.ts are absent, so their owning account/messenger/fullpayload projection inputs are still unavailable. No claim of working timeline route, complete DTO projection or current authorization acceptance.

After the small correction, request a separate stable source/DB window for existing history.spec.ts13 SQL cases, with actual current Access/Identity/Workspace fixture and migration hashes captured. Verify current fixture constructors and exact upstream revisions before execution; do not treat historical constructor failures as still present (latest025 typechecks passed). Domain15 rerun can accompany that timeline milestone if current source/input changes require it. Further runtime remains leased by supervisor.

Full timeline implementation still needs reviewed actual Connections/Media owning projections; current/history Access plan in one approved snapshot; server-derived contact/subject/conversation/account/generation and035 session facts/protected history operation; scoped config/DI/contract/controller composition approval; authenticated older/newer HTTP race/invalidation/privacy acceptance. Cursor codec alone is not authorization. Preserve fifty-message and separate service-fact streams, m/e/floor continuation and no invented history TTL. UI073 parity and optional Telegram065 call evidence remain separate pending consumers. Do not create placeholder payload/account fields or change list pagination semantics to imitate timeline.

Memory: own proposal only; registry/dashboard/status remain coordinator-owned.
