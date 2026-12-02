# MB4-021 continuation proposal — 2026-11-11

Status: read-only recovery complete; source changes and runtime remain pending the supervisor window. Host vladimir-CompName; cwd /home/vladimir/Documents/MessageBoxV4+. Direct SSH only. Playbooks v3/v3.1 absent at root and prog. No Make/Docker/application runtime executed in this recovery.

## Reconciled state
The initial MB4-021.json is preparation history; MB4-021-resume.json is the later implementation report. Its nested processStage and phpOracleStage supersede older paths hashes for Makefile, dispatcher and documentation. Of 52 explicit hash comparisons, 45 match; all eight referenced gap/process/PHP evidence artifacts match. Five mismatches are older snapshots superseded by later stages; two are the documented post-test formatting of process collector/selfcheck. No missing file was found in this set. These checks verify stored evidence integrity, not execution on the current entire product source.

Current PHP oracle helper, domain helper, corpus, oracle, admission/review and Makefile exactly match phpOracleStage source hashes. It remains 724 historical email-oracle cases, not V3 application/native parity. Process collector and selfcheck match recorded final hashes, but differ from tested bytes; preserve the documented formatting-only qualification and no automatic rerun after formatting rule. Do not claim exact current-byte process runtime acceptance.

## Outstanding acceptance and ownership
1. Browser/SSE/media harness-owned gap: messagebox-fixtures.ts currently only blocks different origins and checks pageerror. It has no explicit realtime seed, media input fixture or console-error collection. No guard can currently demonstrate refusal of missing realtime seed for a named realtime fixture suite. Existing browser results prove production routing/context/UI only.
2. Tenant fixture inputs: 30 cases cover five surfaces and six actor/context combinations, including revoke. Explicit blocked-workspace and SSO replay inputs are absent. Add input descriptors only after consuming accepted decisions; actual authorization/replay assertions remain MB4-026/027/029/031/082–089.
3. Native families: dispatcher only supports unit/selfcheck, process-selfcheck, HTTP and browser/image probes; all other families fail closed. PHP email oracle is a separate closed-purpose Make target. PHP V3/Python/Go/tunnel packaging and exact approved inventory remain MB4-009/102 plus family owners. No permission to execute legacy scripts follows from generic process selfcheck.
4. QA-044: canonical comparator catches six deliberate differences and isolates synthetic memory stores; actual dual V3/V4 behavior adapters are MB4-098 inputs, not fabricated here.
5. TARGET-010: named owners and explicit blockers exist; mandatory blocked families prevent full acceptance under current matrix. Foundation harness readiness can be recorded separately without declaring full MB4-021 Done.
6. Current whole-product types/lint belong current source owners. Historical unrelated MB4-027 lint failures remain preserved; no claim they still reproduce or have been fixed.

## Proposed next serialized milestone
Request supervisor source-write lease ONLY after MB4-020 releases its active runtime window. Proposed exact paths:
- apps/web/test/browser/messagebox-fixtures.ts: explicit synthetic realtime/media fixture API, deterministic seed/generation and safe in-memory media bytes; collect console error plus pageerror; teardown closes only owned fixture resources.
- apps/web/test/browser/messagebox-harness.spec.ts: named harness-only browser cases for missing/invalid seed refusal before I/O, deterministic separate contexts, media input identity and teardown; preserve existing product routing tests.
- docker/verification/messagebox-browser.mjs: admit the named fixture mode with explicit seed and retain seed/hash/selected cases in evidence; preserve existing browser modes so their unrelated tests are not forced to supply a realtime seed.
- apps/api/test/fixtures/messagebox.ts: add explicit blocked and replay input descriptors derived from accepted decisions, never an authentication implementation.
- apps/api/test/fixtures/messagebox.spec.ts: extend the existing fixture case test to prove presence and stable isolation of these input descriptors, not correctness of product ACL.
- memory/plans/0067-messagebox-v4/verification-harness.md: update only actual fixture API/evidence and boundaries.

Before editing, inspect accepted D04/D05/D10 and current browser runner admission, settle exact fixture descriptor contract with supervisors/owners. Do not add dependencies, change Make/Compose/images, create product endpoints, or invent SSE protocol/SSO authority. If browser streaming requires another source/spec path, return its exact delta before implementation.

## Minimal future validation
After lease and implementation, scoped lint for changed helpers plus API/web test type checks; selected fixture spec through existing make test with a fresh TASK_ID/RUN_ID; only newly added named browser fixture cases through admitted browser runner. Retain original eleven browser cases as historical evidence; rerun only cases whose captured dependency bytes changed and whose current-source acceptance is needed. Use a unique run directory and preserve failures.

No repeat of contracts69, PHP724 or process14 merely to reconfirm unchanged evidence. If exact current-byte process evidence becomes a separate required gate, supervisor must explicitly reconcile its recorded formatting-only exemption before a single targeted process selfcheck. No full suite, live providers, production stores, commits or cleanup.
