# MB4-024 continuation proposal — read-only recovery

Host verified: vladimir-CompName. Cwd verified: /home/vladimir/Documents/MessageBoxV4+. All reads and this own report via direct SSH taskstree-local, shell=/bin/sh login=false. No source/test/runtime changes or commands; no source/runtime lease. Playbooks v3/v3.1 absent in project root (prior verified status also records absent in prog). Requested gpt-6-astra medium; no independent model attestation. No delegation.

## Recovered evidence

The stale MB4-024-resume.json nested status is not actual implementation state: compiled POST /api/v1/platform/workspaces and real synthetic PostgreSQL acceptance already ran. astra-medium-http-1 summary is PASS,11 executed,0 skipped. Its73 static import hashes all match currently. Historical full compiled manifest has312 inputs with6 drifts and409 dist inputs with4 drifts; therefore do not present historical PASS as current compiled admission. Drift is identity module/local termination/platform activation, platform control adapter/providers and020 provisioning spec; dist has identity module/local termination/platform control adapter/providers. No alteration to old evidence.

Historical11 cover active workspace+owner+Access initialization, empty A/B, concurrent same intent, payload conflict, discarded response recovery, actor namespace, revoked-grant replay, missing cookie/CSRF, injected tenant/role, validation-before-reserve and failed-owner rollback preserving reserved IDs.

Current contract is strict intentKey/workspaceName/ownerEmail/ownerName/password. Response contains only operationId/tenantId/ownerId/state=active. Current actual workflow authenticates, prepares password through025, reserves durable intent, then same transaction creates inactive workspace, owner, Access receipt, activates and completes ledger. No bootstrap secret is issued by this contract. Historical task one-time-bootstrap cases need explicit disposition against this chosen caller-supplied-password contract; cannot report a nonexistent token consumed twice.

## Smallest next acceptance milestone (requires coordinator source/runtime lease)

Write only apps/api/test/integration/platform-provisioning.spec.ts and apps/api/test/fixtures/platform-provisioning.ts initially. If >300-line limit requires split, request apps/api/test/integration/platform-provisioning-recovery.spec.ts and apps/api/test/fixtures/platform-provisioning-recovery.ts explicitly before writing. No production code change proposed, no schema/migration, no020/023/025/026 source or tests.

1. Refresh existing11 on current serialized compiled snapshot. Record full API source/dist and contracts dist hash manifests before/after, migration manifest, tool/image inputs and zero mandatory skips. Existing static closure alone misses child dist/main.js dynamic runtime.
2. Strengthen A/B test: create A; seed unique messaging.subjects(contact)+messaging.contacts and identity.local_auth_sessions for A through existing synthetic admin fixture; snapshot A owner credential and row counts. Then create B with a different password. Assert A exact canaries and credential unchanged; B zero contacts/subjects/auth sessions, exactly own user/membership/credential with B password matching and A password not matching. Existing table constraints/FKs must be obeyed; no invented provider/message table. This proves only supported contacts/auth/credentials no-clone; absent provider/message capabilities remain mapped to their owning acceptance tasks, not falsely passed.
3. Add actual child restart recovery retaining the SAME synthetic DB, deploymentId and fingerprint keys. Complete once, stop/restart actual compiled child, retry same input and assert same IDs and exactly one durable intent/workspace/user/credential/membership/Access initialization. A second independently started child can send same input concurrently if fixture allows bounded cleanup; existing parallel requests already establish two HTTP requests but not process restart.
4. Add post-owner failure via lock of access.user_send_policies using second synthetic admin connection, actual HTTP call and existing bounded DB timeout. Assert503, reserved ledger IDs remain, zero workspace/user/membership/credential/policy/access change rows for reserved tenant, then release lock and retry to same stable IDs exactly once. This uses actual SQL fault after owner stage without replacing authority or fake pg errors. Need a stage marker if claiming precise reached owner stage; otherwise report access-write-timeout failure only. Final-commit/unknown-outcome proof must use020 accepted evidence or separately reviewed child seam; no forged COMMIT result.

Checks after lease: existing Make Docker mb4-file-lint on changed files; API and test types through approved Make target; make -C prog SHELL=/bin/sh test F=apps/api/test/integration/platform-provisioning.spec.ts TASK_ID=MB4-024 RUN_ID=continuation-http-1 SEED=MB4-D10-1 (registry configured by admitted Make environment). Rebuild only when current source/dist provenance requires it and coordinator grants build window. No runtime now. Max3 actual failed fix attempts, all recorded.

## Remaining criteria and boundaries

Grant revoke versus commit needs real rank5 barrier proof in provisioning route (current replay-after-revoke case proves only sequential denial). Do not infer race from sequential test.020 executor tests can support executor invariant, but exact API wiring evidence must be mapped. Later focused milestone can use isolated child observer of actual advisory try-lock acquired=false, preserving all actual SQL/results/authority as023 proposal describes; separate approved seam required.

Lifecycle suspended replay must prove no re-enable/reset; completed response is historical provisioning outcome and cannot be treated as live readiness. Need assert actual stored suspended state remains and actual tenant admission denies, using accepted023 behavior. Owner A management/last-owner/role protection require mapping to025 accepted exact revision (025 currently active); do not modify or duplicate its implementation. Full QA-001..040 functional parity remains owning-task evidence mapping. Deadlock/unknown commit cases not yet proven at this API by the11 historical tests. Missing bootstrap disposition, race/fault mapping and full parity cannot become Done by merely refreshing11.

Proposed first lease completes refreshed provisioning foundation plus no-clone and durable restart/post-owner rollback evidence. Full MB4-024 remains review until remaining acceptance criteria are explicitly evidenced or coordinator records applicable contract dispositions.

## Immutable inputs (SHA256)
- `prog/.cache/messagebox-v4/MB4-024/astra-medium-http-1/summary.json`: `0a9f47c73ff6b2e80942572446139ce78193f9a162d35df0619967af3e896219`
- `prog/.cache/messagebox-v4/MB4-024/http-source-after-build.json`: `e439ba610c8b7cf328de0b52b50e49c07e5844ce8d8f4599c9f7d9e19a63d148`
- `prog/.cache/messagebox-v4/MB4-024/http-dist-manifest-1.json`: `4f5d072171a3001615fa6e4fe20137f5b1942bd8525c8874845931c7b4b80a5b`
- `prog/apps/api/test/integration/platform-provisioning.spec.ts`: `6b67f6558674e0af344350eed06dcd4b40e6c27bf6dcfed7ee9041ab7b8bc4b8`
- `prog/apps/api/test/fixtures/platform-provisioning.ts`: `5f98751c7bc0060de0508fb173fef05c017c6c470902365086d4be0904f5a694`
- `prog/packages/contracts/src/messagebox/platform-provisioning.ts`: `d5d1f287205753966708540f0f6b9c58de7977f9040866d73751ee819b9c29ba`
- `prog/apps/api/src/modules/administration/application/provision-workspace.use-case.ts`: `d0db6fd4e1dd108d9e1c888ce898b7521566743a2254fb24dd83e5c2d3f07855`
