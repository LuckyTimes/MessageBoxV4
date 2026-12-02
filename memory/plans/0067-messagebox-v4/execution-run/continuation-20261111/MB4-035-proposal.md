# MB4-035 continuation proposal — 2026-11-11
Status: READY_FOR_LEASE; full task incomplete.
Verified host: vladimir-CompName. cwd: /home/vladimir/Documents/MessageBoxV4+. Every operation direct SSH taskstree-local, shell=/bin/sh login=false. No source edits, runtime, test execution, shared registry/status edits or subagents in this recovery. Playbook v3/v3.1 absent in root and prog. Requested model gpt-6-astra medium; independent runtime attestation unavailable.

## Minimal next milestone
Change only prog/apps/api/src/modules/messaging/domain/dialog-sessions.spec.ts.
The existing MB4-025 continuation-api-check.log reports four no-confusing-void-expression errors at lines 175,179,184,189. Replace each shorthand callback invoking matchDialogCommand with a braced callback statement. Preserve all 20 cases, expectations, inputs and production behavior; no new tests or config relaxation.
Current source SHA256 b6d3d2159b1a39f76e772c2d0dbf600ba52b0e3888dd9301e30e26a519ac1403.
Unrelated cursor-cipher.ts and list-cursor.adapter.ts errors belong to MB4-038.

## Proposed commands after exclusive source/runtime lease
All shell invocations use /bin/sh login=false.
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/MessageBoxV4+ && make -C prog SHELL=/bin/sh test F=apps/api/src/modules/messaging/domain/dialog-sessions.spec.ts TASK_ID=MB4-035 RUN_ID=MB4-035-domain-continuation-01 SEED=MB4-D10-1 > prog/.cache/messagebox-v4/MB4-035/continuation-domain.log 2>&1'
ssh taskstree-local 'cd -- /home/vladimir/Documents/MessageBoxV4+ && make -C prog SHELL=/bin/sh mb4-api-check > prog/.cache/messagebox-v4/MB4-035/continuation-api-check.log 2>&1'
```
Run targeted 20 cases once after minimal edit; aggregate lint may retain MB4-038 findings and must not be claimed PASS in that case. Preserve old runs and hashes. Proposed output report: execution-run/continuation-20261111/MB4-035-lint-result.json. No broad formatting/build/database operations for this milestone.

## Recovered evidence
Read .cache/messagebox-v4/MB4-035/producer-stage.json (own prior partial handoff; no results/MB4-035-resume.json found).
- MB4-035-domain-04: 20 executed/20 passed, zero skipped/drift at execution. Current declared source closure still matches.
- MB4-035-contract-01: 7 executed/7 passed; current declared source closure still matches.
- MB4-035-errors-01: 21 executed/21 passed historically. Current closure differs in packages/contracts/src/index.ts and messagebox/local-auth.ts. Do not claim current acceptance from this historical run.
- These comparisons are read-only SHA256 inspection, not new runtime tests. Config/dependency changes since historical runs remain distinct from source-closure comparison.
- Latest025 aggregate source/test typechecks passed; API lint has six errors, four owned035.

## Remaining full acceptance and dependency gates
Production operation still calls pending.attach before sessions.apply; previous handoff identifies required ordering after responsibility INSERT before fresh proof remint. Must separately review owning transaction/authorization sequence before modifying.
UnavailablePendingSessionAttachment explicitly fails opening closed until mandatory message/history participants MB4-038 and MB4-065 are present. Do not replace with no-op.
Session controller and integration spec paths are absent; messaging module/index contain no Session registration. Public routes/wiring are still outstanding.
Prior migration generation exists under MB4-020 batch 025_026_034_035_038; exact applied grants/ledger/intents/session uniqueness acceptance must be recovered with020 before any DB claim. No duplicate migration or handwritten SQL.
Before subsequent implementation, accept exact MB4-027 Access authority, MB4-028 group authority and MB4-034 subject/projection inputs; inspect approved D02/D12/D13 and latest schema gates. Shared module/export/root/migration changes require supervisor serialized lease.
BE-011 remains open for real HTTP/DB start/takeover/close, authorized unassigned claim, pending facts attachment, idempotency under reauthorization, optional assignment compatibility, stale generation/version/assignment/revoke and rollback.
QA-003 remains open for two-connection claim/claim, takeover/send and close/send in both orders, deterministic barriers, one active responsibility, unchanged historical author/session/group, no extra outbox. Send races require actual MB4-040 implementation.
UI-008 backend contract evidence is partial; MB4-072 browser explicit actions/current preconditions/foreign-owner composer evidence still required.
No full Done or new accepted-task count justified by this lint milestone.
