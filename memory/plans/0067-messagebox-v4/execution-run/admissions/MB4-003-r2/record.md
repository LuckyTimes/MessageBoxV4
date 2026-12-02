# D01 evidence — tenant isolation design

- Task: MB4-003; revision D01-r2; date 2026-11-09.
- Outcome: completed_with_limitations; technical D01 accepted by supervisor /root.
- Canonical decision: [ADR D01](../../../decisions/0067-messagebox-tenant-isolation-design.md).
- ADR SHA-256: 49072160d7b98619e37627b81dba8a28a9617501f7d4fcb2e2bdfce7dee1a110.
- Host/cwd verified: vladimir-CompName; /home/vladimir/Documents/MessageBoxV4+; SSH taskstree-local.
- Requested model/effort: gpt-6-astra / ultra. Independent actual-model attestation unavailable.
- This is document/design evidence; no DB, provider, A/B product or browser runtime test was run.

## Authority, requirements and upstream revision

Confirmed owner requirement: logical isolated cabinets within one platform; full agreed V3 capabilities and own additional accesses; SDK/API/SSO and both full/dialog iframe respect tenant/role.

Execution authority: [brief](../execution-run/brief.md), 2026-11-09, delegates routine reversible technical decisions. Historical planning-only lines in task/spec/project do not prohibit this authorized document work. No personal owner approval of RLS is claimed.

Technical choice: ADR option B, prepared by MB4-003 executor and explicitly accepted by supervisor /root on 2026-11-09 after reading D01-r1 and evidence/checks. This is delegated technical acceptance under the current owner mandate, not a separate owner signature. Accepted conditions: scoped repositories plus RLS; nonowner/NOBYPASSRLS runtime role; transaction-local context and verified pool sanitation; independent media/provider/worker/event fences; downstream atomicity/runtime proof remains required. No further owner signature is required for this scoped technical decision. Canonical choice lives in ADR; this file records provenance and verification.

Upstream MB4-001: during initial preparation both paths were absent; that historical state is preserved in D01-r1. Finalization consumed [baseline ADR](../../../decisions/0067-messagebox-baseline.md), [baseline evidence](baseline.md) and the selected outcome/decision/preservation/checks fields of its execution report at exact D11-r3. All three supervisor-supplied hashes matched. Strategy A preserves existing history and dirty/deleted paths; archiveCandidates=[]; D01 writes remain its two documents and report. Source code/live state was not reread for D01. The source/target observations below belong to MB4-001, not a fresh MB4-003 product check.

Static observed input:
- [INT-001](../audit/04-integration-security.md): company_id across users/subjects/channels/messages/attachments; composite ownership constraints; legacy roles and global email uniqueness. Preserve ownership, do not infer multi-membership/owner.
- [TARGET-001/002/007](../audit/06-target-prog.md): dirty TakeRoom history must survive; Playbook absent; schema per module and one pool do not themselves enforce tenants.
- [Requirements](../requirements-confirmed.md) #3/#6/#7/#8; [specification](../specification.md) FR-014/015/025 and §§2–3,5–6,8; [architecture](../architecture.md) §§1–4,8–9 remain input proposals, except owner-confirmed product requirements.
- [ADR 0004](../../../decisions/0004-database-orm.md), database/architecture/security/workflow rules and current prog/AGENTS.md were read. Parent /home/vladimir/AGENTS.md and full execution owner-rules.md were read.
- Root/prog Playbook v3/v3.1 absent; no substitute applied. No implicit Superpowers, onboarding, source mutation or restoration.

## Surface inventory

“Owner” below is the business capability responsible for the proof; concrete module map is D13. Each invalidation acts before a new protected result/side effect becomes available; already delivered bytes are not revocable.

| Surface / data owner | Tenant source and binding key | Entry points / enforcement | Invalidation and future proof |
|---|---|---|---|
| Tenant lifecycle / platform control | Platform identity for command; server-created tenant ID; platform deployment+actor+idempotency key | Provision/retry/suspend; dedicated control repository; fingerprint and same operation IDs; active gate | Lifecycle revision fences all tenant use cases; crash/retry fixture MB4-023 |
| Identity, memberships, access groups | Verified identity/session + current membership; tenant+identity/group | Cabinet/SDK/API/iframe; owning access facade; role and historic ACL intersection | Revoke revision and session validity; replay/cache/late response fixtures; D02/D03 implementers |
| Tenant aggregates/messages/history | Scoped context; immutable tenant+resource and tenant-scoped uniqueness | Query/list/count/lookup/update/delete/upsert/bulk; scoped repos, RLS, same-module composite relationships | D13 common transaction/authority fence; MB4-020 A/B direct-role fixtures and actual repository paths |
| Cross-module references | Owning public facade verifies target under same tenant/context | Resource/media/account/group references; no cross-schema joins/FK | Revision/transaction fence by D13; concurrent parent/ACL change fixture |
| Provider accounts and credentials | Server registry tenant+connector+account; private service credential | Account control/callback/dispatch/diagnostics; ownership recheck, opaque secret refs | Account generation+lease; no copying native auth; wrong-binding and stale-worker test by provider owners/D09 |
| Native provider state / session files | Same immutable tenant+account namespace; server-generated private path | Connector launch/restart/controller/maintenance; no shared writer auth file | Generation ownership prevents stale writer; D09 process/storage/restart proof, no live traffic here |
| Attachments/media/staging | Tenant+attachment+owning resource/account; server-generated key | Upload/complete/normalize/metadata/preview/download/Range/cleanup; path never authority | Recheck after await and at stream/commit fence; revoke/late file cleanup cases by media owners |
| Jobs/outbox/inbox/command ledger | Durable tenant+account+actor/service purpose+generation; dedup/lease includes namespace | Enqueue, claim, retry, resume, ACK/reconcile; trusted context rebuilt before effect | Current revision+lifecycle+dispatch lease; D13/worker faults, no duplicate sends after unknown |
| Events/subscriptions | Durable tenant+account/resource+generation; channel tenant+authorized recipient/purpose | After-commit publish, subscribe, replay, delivery; no tenant-free fan-out or message-bearing hints | Reauth per delivery/fence; stale cursor/revoke/reconnect tests by event owner, D05/D13 |
| Cache / server projections | Tenant+resource/query+actor/scope/access revision as necessary | Hit/miss/count/preview/order; current authorization before protected hit | Cache failure closes access; A/B identical external ID and revoke fixtures |
| Cursors / iframe / UI state | Server-bound tenant+actor+filter+purpose+revision; local epoch | Pagination/deep links/late requests/media/drafts; no browser authority or cookie upgrade | Scope/tenant change abort/epoch reset, no late resurrection; browser owners test both iframe purposes |
| Integration mappings/launches | Trusted integration configuration tenant+issuer/subject mapping; purpose fixed by server | Full/dialog launch/exchange/session, nested IDs; intersection of tenant/role/ACL/scope | Integration/mapping/session revision; D03 replay/revoke fixtures; concrete external system not required |
| Diagnostics/errors | Tenant+operation+correlation and permitted role; sanitized metadata | Tenant diagnostics, provider callbacks and platform operational errors; secret-free bounded output | No raw DB/provider error, counts or existence oracle; A/B diagnostics/error fixture |
| Import ownership / legacy company | Explicit source company→tenant map with per-row parent proof | Authorized offline importer and reconciliation only; no default tenant/orphan merge | D07 rejects ambiguous slice, preserves historic ACL; controlled migration proof remains future |

## Alternatives review

ADR alternatives A/B/C/D were compared without changing one-platform requirement. A and B retain one pool/schema per module. A relies on application correctness and does not stop an omitted predicate; B adds mandatory table/role policy coverage and checked transaction cleanup. Jobs/media/provider auth require the same independent fences in both. C requires explicit exception to one pool plus routing/migration/backup costs; D mixes module and tenant dimensions. Neither C nor D is selected.

Option B is now accepted as a technical decision after the dependency gate; implementation proof remains required before a runtime guarantee. No fallback to A is allowed silently when a policy or test is inconvenient. Any RLS exception must name the data, reason and alternative guarantee in an amended decision, not leave a globally readable tenant table.

## Acceptance and counterexample matrix

All rows below are reviewed design requirements. “Future check” is not an executed PASS. A/B are synthetic cabinets; equal IDs refer to namespace-local or external IDs where the model permits equality, never an assumption that globally unique UUID PKs may collide.

| ID / scenario | Synthetic input and expected result | Mechanism / fence | Residual limit / downstream / future check |
|---|---|---|---|
| S01 positive A/B/full capability | Platform actor provisions A and B with own owner/accesses; both expose agreed V3 capability set, each starts empty | Separate tenant data, namespaces and grants; same shared app implementation; no client data/auth copy | Full parity needs feature tests; MB4-023 provisioning then feature owners; assert neither tenant receives seeded messages/credentials of the other |
| S02 spoofing | Identity A supplies tenant B via path/body/header/cursor or nested message/media/job ID; no data/metadata/count/existence detail/side effect B | Server-derived context, owning lookups, scoped repos+RLS and integration purpose | RLS alone does not sanitize errors or enforce ACL; MB4-020 + all surface owners; table-driven route/verb/nested reference negative fixtures |
| S03 collisions | Same external chat/account/object ID, cache key suffix, filename and job key in A/B; each resolves only its own object | Tenant/account/provider namespace in identity, storage, dedup/cache/routing | Hash collision/random UUID is not proof of ownership; MB4-020/media/providers/workers; seed identical local keys and assert distinct reads/effects |
| S04 missing scope | Worker/request with no tenant, malformed tenant or inactive membership; no all-rows result or processing | Context constructor fails closed, RLS missing context deny, worker refuses I/O | Privileged migration role bypass is separate gate; MB4-020; run actual runtime DB role and application paths |
| S05 reuse A→B | Same physical pool connection serves A then B; B sees no A rows/context | Begin+local scope+commit/rollback/reset verification; no session SET; invalid connection destroyed | Driver cleanup can fail; MB4-020 force pool size 1, prepared statements, reconnect and role checks |
| S06 exception/cancel/savepoint | Fail/cancel A transaction, rollback across nested savepoint, then execute B or unscoped call | Scope set before savepoints, same connection, aborted txn rolled back, stale base rejected | PostgreSQL cleanup must be observed, not inferred; MB4-020 inject exception/cancel/timeout and inspect only synthetic row visibility |
| S07 omitted predicate / write bypass | Deliberately omit repository tenant WHERE; try insert/update tenant B using A DB context | RLS read predicate and new-row checks; tenant immutable; no runtime DDL/TRUNCATE/bypass roles | Application able to maliciously set B context remains outside RLS guarantee; MB4-020 test SELECT/INSERT/UPDATE/DELETE/upsert/bulk/view/partition privileges |
| S08 provisioning race | Two same actor/key/payload requests concurrently provision A; one operation/tenant/owner; changed payload conflicts without previous protected result | Global provisioning ledger unique deployment+stable actor+key; fingerprint; reserved IDs; current platform auth | Different actor scope is a distinct command, not global business dedupe; MB4-023 concurrent test; D02 owner grant rules still apply |
| S09 provisioning crash | Crash after tenant reservation, before owner grant, or after owner before active; retry repairs same operation | Provisioning/failed cannot serve user traffic; IDs/ledger durable; active only after all required confirmations | Exact distributed/transaction steps D13, no destructive compensation invented; MB4-023 fault at each transition |
| S10 revoke/suspend before execution | authorize→enqueue/await→revoke/suspend→execute/deliver; stale work rejected before new protected effect | Rebuild current context; D13 authority fence; generation/lease serialized with dispatch gateway | No promise to undo provider effect already accepted before fence; worker/provider owners pause at dispatch, race revoke, verify zero post-fence I/O and by-key handling of prior outcome |
| S11 late cache/UI/media/events | Fetch A data, then revoke/change scope/tenant before response/event/Range completion | Response/delivery fence, subscription reauth, cache revision and browser epoch; media current proof | Bytes delivered before fence remain known; stream chunk/lease policy D05/D10; owner tests late callback/reconnect/Range without resurrection |
| S12 legacy company | Two source companies with users/groups/channels/messages/attachments; ambiguous/orphan association | Explicit company map and owning parent constraints/facades; reject ambiguous import slice | Email/multi-membership/owner assignment not inferred; D02/D03/D07; synthetic import and historic-ACL reconciliation |
| S13 modules/ACL | A admin in dialog iframe requests global list or historical group it lacks; platform provisioning actor reads a message | Purpose+tenant+current/historical ACL intersection via owning ports; no cross-module SQL or provisioning bypass | Exact roles D02, transaction/locks D13; auth/iframe implementations prove forbidden and permitted projections |
| S14 gate / topology | D01-r1 stayed Proposed while exact MB4-001 evidence was pending; supervisor then accepted B and supplied D11-r3 hashes | D01-r2 records exact verified upstream and delegated acceptance; r1 retained in report | Gate satisfied for document design; downstream runtime proof/live readiness not claimed; no extra owner-signature gate and no reverse dependency on D02 |

## Audit traceability

| Criterion | Concrete coverage and remaining proof |
|---|---|
| INT-001 company/users/subjects/channels/messages/attachments ownership | ADR §2/§8, inventory DB/import/provider/media rows, S02/S12. Preserve cross-tenant composite invariants through allowed constraints/facades; legacy email fact does not choose identity model. |
| INT-001 full workspace, own owner/additional accesses | ADR context/§7; S01/S08/S09. Provisioned feature entitlement same; implementation/policy matrix belongs MB4-023/D02. |
| INT-001 no cloning messages/credentials/auth/provider authorizations | ADR context/§5/§7/§8; inventory storage/provider; S01/S03/S12. No runtime clone or source file operation performed. |
| TARGET-007 module schema differs from tenant | ADR context/§2 and alternatives; inventory cross-module references; S07/S13. One application pool retained, no schema/user or forbidden joins/FK. |
| TARGET-007 namespace coverage | Inventory all rows and S02–S07/S10–S11 include aggregates/repos/unique/cache/storage/jobs/events/provider state. Search within V3 remains scoped; no new search/export product introduced. |
| TARGET-007 public access facade and atomicity | ADR §1/§2/§6; S10/S13. D13 must supply executable shared transaction/lock protocol; guard-only is insufficient. |
| TARGET-007 revoke/subscription/media/iframe/background | ADR §4–§6; S10/S11/S13. Exact streaming/dispatch timing remains implementation gate; cannot promise cancellation after prior remote acceptance. |
| TARGET-007 TakeRoom not inherited | ADR context/§8; upstream MB4-001 gate and preserved dirty rules. No roles/cookies/session TTL/global locks/upload limits copied. |

## Technical reference verification

Fetched read-only over SSH on taskstree-local on 2026-11-09; no source package installation or product execution. These primary references support PostgreSQL semantics only, not product validation.

- [PostgreSQL 18 row security](https://www.postgresql.org/docs/18/ddl-rowsecurity.html): enabled RLS defaults closed without policies; owner/superuser/BYPASSRLS and integrity-check caveats; whole-table operations need privileges control. Retrieved bytes SHA-256: 683872f580beb11eac64510173eff06237c1e8d44e01571c66fb10b6a5e7b2da.
- [PostgreSQL 18 SET](https://www.postgresql.org/docs/18/sql-set.html): local settings end with transaction and can be affected by savepoint rollback; earlier session settings can remain. Retrieved bytes SHA-256: 737559f50299661ead4812bc2b69b28ede90f18a37e6a00050c23cdaf12eb521.
- [PostgreSQL 18 CREATE POLICY](https://www.postgresql.org/docs/18/sql-createpolicy.html): visibility and new-row checks differ; policy composition must preserve tenant restriction. Retrieved bytes SHA-256: 870c8eae4b091b6b3e71e6dd43b59d5aa65d5b9dde5478d5b45f8c8d210b7e23.

## Verification performed and limits

Manual document review covers S01–S14, nine required isolation surfaces and both audit criteria. Expected outcomes, fences, limits and downstream owners are explicit. Automated document validation checks links (only MB4-001 prospective links may be missing), untracked-file whitespace/EOF, exact ADR hash, named-write scope and dependency metadata. Actual outcomes and final artifact hashes are in [execution result](../execution-run/results/MB4-003.json).

Targeted git diff --check covers only the two named documents; direct byte checks additionally cover untracked documents. make check, DB/RLS tests, provider calls, migrations, browser tests and product A/B/race scenarios are NOT RUN: this task produces a design, and runners/fixtures belong MB4-020/021/023 and the corresponding feature tasks. Missing runtime evidence is not PASS.

Shared status/plan/registry/dashboard/index, source V3 and owner-dirty files were not written. No commit/push/branch switch/restore/clean, additional sandbox or VM project artifact; no secrets read. Further accepted revisions must preserve the preparation and approval provenance honestly.

## Final exact upstream and acceptance

| MB4-001 D11-r3 artifact | SHA-256 matched supervisor handoff |
|---|---|
| prog/memory/decisions/0067-messagebox-baseline.md | 9d54cec7259d3a5fe8a9ffe2ff0ebdc03095b80f8c746f00f568c7c91ef1e1a4 |
| prog/memory/plans/0067-messagebox-v4/decision-records/baseline.md | 6c84c13098bd2af98606dd2b8a4257a5b3f6eb79f0531dcc05c1b44f10cc8fb9 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-001.json | cfa43b9f9bd24769cfba59160f250125de48894f3b4eef8d858b84d33a227ffe |

MB4-001 snapshot at 2026-11-09T16:08:24.300936+00:00: source c5148946340d06c9549ea3a539daab723c88fad5; target 5d2f32ef0ca42d7582840528a91cba08a749be0f, branch feat/ui-functional-reaudit-2026-11-03; all 1083 tracked apps absent. Its checks report unchanged named protected hashes/index/branch/source/target and preserve the separately classified concurrent addition. D01 does not overwrite these files or treat this non-atomic snapshot as complete proof of every ignored file.

Supervisor acceptance record: /root → /root/implement_mb4_003, 2026-11-09, finalization of the same task. Supervisor states that D01-r1 ADR/evidence/checks were read and option B accepted: shared DB/schema-per-module, scoped repositories, mandatory RLS/runtime nonowner NOBYPASSRLS, transaction-local context/pool sanitation and non-DB fences. No transport message ID was supplied. The reviewed ADR/evidence hashes are 942bdc40f7241f952bc5e21327fb737bd31013503948137e745619a2a6a8174e and 8bf80c76af469ad490393e851ff02668cc68e85b87d7a90aff3cc29f965300c9.

D01-r2 records that acceptance and exact upstream; it does not introduce a new mechanism or claim supervisor read r2 before creation. Full r1 bytes and hashes are preserved in execution result revisionHistory. D02 choices remain a separate downstream decision and do not create a reverse dependency. Task/document acceptance is complete with explicit runtime and downstream limitations; registry/dashboard changes belong only to coordinator.
