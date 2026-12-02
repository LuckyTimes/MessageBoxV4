# MB4-023 continuation proposal

Status: READ_ONLY_RECOVERY_COMPLETE; no source edits or runtime tests performed. Await supervisor source/runtime lease. Verified host vladimir-CompName; cwd /home/vladimir/Documents/MessageBoxV4+ via taskstree-local. Every project action used direct SSH, /bin/sh login=false. Playbooks v3/v3.1 absent in project root (also recorded absent in prog by current status). rg unavailable; exact reads/Python used. Requested gpt-6-astra medium; independent runtime attestation unavailable.

## Recovered implementation

WorkspaceLifecycleFacade has target-bound shared/exclusive rank10 activity/read/change paths; provisioning requires020 registered scope and paired receipts. WorkspaceAuthorityFacade rejects tenant-only lifecycle writes. Owning repository uses tenant ID predicate, immutable operation ID and revision CAS. State machine supports provisioning/active/suspended; active namespace is UUID identity, immutable exact displayName. Administration ManageWorkspaceLifecycleUseCase verifies actual026 platform authentication and027 permission, delegates to020 same-checkout lifecycle executor; controller GET/PATCH /api/v1/platform/workspaces/:workspaceId/lifecycle. Result returns only after executor commit. No source defect beyond known HTTP barrier lint has been established by this read-only recovery.

Current workspace-lifecycle.spec.ts contains8 cases (namespace, tenant write denial, forged completion denial, copied/closed scope, FORCE RLS+immutable fields, predicate-free RLS, missing/malformed context, incomplete provisioning). It replaced historical11 mutation-positive cases; historical11 PASS does not certify current8.
Current workspace-platform-lifecycle.spec.ts contains9 compiled HTTP cases (projection, A/B suspend/resume, noop/stale retry, concurrent CAS, CSRF, bearer overlay, grant revoke, missing target, forbidden state/authority fields). These are unexecuted pending fresh compiled build. Fixture platform-provisioning.ts seeds synthetic genuine platform session rows and invokes dist/main.js; this is not proof of login issuance.

## Dependencies and authority

DAG remains exactly MB4-003,004,020,022. Consume003 D01-r2;004 MB4-004-r4;012 D10-r3 gate;019 contracts and013 module/lock rules.020 continuation result supplies40 technical tests, no product lifecycle acceptance.022 source/audit staged semantics and generated schema exist, but report remains partial; require exact accepted audit evidence rather than treating022 complete. Runtime026 authentication/025 identity/027 platform permission/024 actual provisioning fixture are additional implementation gates, not a DAG rewrite.020 currently owns shared runtime/source. Do not edit020 or026 authority.

## Historical evidence disposition

Read summary sourceHashes and recomputed their current files. astra-name-domain-2 PASS19 and astra-lifecycle-contracts-2 PASS12 have zero source-closure hash drift: consume without rerun. Prior name-domain-1/contracts-1 superseded. astra-name-db-1 and astra-completion-db-1 each PASS11 but current source closure drifts, including actual changed spec/facade/platform/config/audit: rerun current role-correct DB8. Earliest resume-domain-1/resume-db-1 lack sourceHashes; empty map cannot establish current provenance. Migration evidence remains historical at recorded exact hashes; verify generated artifact/schema matching at runtime admission, no new migration proposed.020 check-3 shows API+test tsc PASS and9 lint errors, exactly one own error at HTTP spec159 (no-invalid-void-type).

## Smallest next lease

1. Source lease only apps/api/test/integration/workspace-platform-lifecycle.spec.ts: change Promise.withResolvers<void>() to Promise.withResolvers<undefined>() and start.resolve() to start.resolve(undefined). Barrier behavior and assertions unchanged. Format and targeted typed lint only this file.
2. After020 release and approved026 dependency handoff, exclusive build/DB window: make -C prog SHELL=/bin/sh mb4-api-build; make -C prog SHELL=/bin/sh test F=apps/api/test/integration/workspace-lifecycle.spec.ts TASK_ID=MB4-023 RUN_ID=continuation-db-1 SEED=MB4-D10-1; same command F=apps/api/test/integration/workspace-platform-lifecycle.spec.ts RUN_ID=continuation-http-1. All prefixed by mandatory SSH/cd. Build hashes and compiled dependency closure must accompany HTTP evidence because static spec imports do not cover dist child execution. Do not rerun unchanged domain19/contracts12.
3. These17 cases are only first milestone. Proposed test-only extension within those same2 specs: actual tenant owner/admin/manager/supervisor cookie cannot read/change foreign workspace; post-HTTP-suspend requireActive denial; barrier ordering shared active transaction versus platform suspend; precommit failure rollback of lifecycle revision/state and audit; provisioning retry/no partial active evidence via accepted024 tests; no clone/no purge canaries in synthetic existing resources. Use actual registered authority; never fake platform permission or add production test bypass. If helpers need a new fixture file, request exact scope from supervisor before edits. Consume accepted existing024/022 evidence for overlaps, add only uncovered cases.

## Full task completion gate

Map every task acceptance row to exact current-source evidence: A/B stable identity; authorized suspend+activity deny+B unchanged; role-negative HTTP masking; no incomplete active/duplicate provisioning; stale retry+noop audit; barrier CAS; shared-operation/suspend ordering; DB fault rollback and accepted audit-failure policy; synthetic company mapping/tenant constraints; no clone/no purge; actual route/contract/DI/migration/grants/journal. Report correlation/actor/target/outcome without secrets. Runtime safeinteger/unknown state rejection must retain domain evidence. Full INT-001 UI/provider/membership/namespace propagation belongs to024/025/029/030 and functional consumers: link their accepted evidence or retain explicit outstanding acceptance, never infer full parity from persistence PASS. Finish owned lint+types and coordinator integrated check; existing other-owner lint defects remain their responsibility. No commits, cleanup, live providers, customer data/cutover, registry/dashboard/status edits.

## Exact inputs (SHA256)

- `prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-023-resume.json` — `eb662c235dd7f26850e9fa3335c3f82837fd41443f41771e90e0e95d63d636d2`
- `prog/memory/plans/0067-messagebox-v4/execution-run/continuation-20261111/MB4-020-result.json` — `67f5fdc1c8ba8dc51aa409d423f0d9f56c60521a8ca2a42c37b4bf0ba36f4ef5`
- `prog/memory/plans/0067-messagebox-v4/execution-run/continuation-20261111/MB4-020-check-3.log` — `50ee40608fe7f4e577ec7dcdf8b2cc9d6e8c63958ae4aea11fc21a78dcb20121`
- `prog/apps/api/src/modules/workspaces/application/workspace-lifecycle.facade.ts` — `7d91cf7ef5aade297669e491533adda07549dd3fd27d018dd9f7bc41fc57cb19`
- `prog/apps/api/src/modules/workspaces/application/workspace-authority.facade.ts` — `e53229430a1684266eee19a96285311fa64b0183a8dd63275f7595d2e83b644a`
- `prog/apps/api/src/modules/workspaces/infrastructure/persistence/drizzle-workspace-lifecycle.repository.ts` — `203b1ff04c1f46ebe2cc2c76475318a3b54f1b1f6736a01cb9ec1ac79460aed6`
- `prog/apps/api/src/modules/administration/application/manage-workspace-lifecycle.use-case.ts` — `b29fd04f12509956e3dd21a297905ff9ddb86451c7ebc8c9cc12034d1c816b9a`
- `prog/apps/api/src/modules/administration/presentation/workspace-lifecycle.controller.ts` — `a9560cf81090e42486aee10fe8407329b6a6d7e705a1ceee1d5ac103a517a545`
- `prog/apps/api/src/platform/database/platform-workspace-lifecycle.adapter.ts` — `dfde8897f81fd12a27a9aebe2694a8ad34a756b6337c4154460bcdaeca0902be`
- `prog/apps/api/test/fixtures/platform-provisioning.ts` — `5f98751c7bc0060de0508fb173fef05c017c6c470902365086d4be0904f5a694`
- `prog/apps/api/test/integration/workspace-lifecycle.spec.ts` — `3cab6b3e98d5c540b3240432c9d989ba24fc5ee5e6365e157ee63de3b8defe40`
- `prog/apps/api/test/integration/workspace-platform-lifecycle.spec.ts` — `7aa21053bb96e0979c7d12c76a0421caf56674d66f1a4ccf06a24a457f971ca9`
