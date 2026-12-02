# D08 — Provider capabilities and live acceptance boundaries

- Task: MB4-011 — Утвердить provider capabilities и границы live проверки.
- Revision: D08-r1; date: 2026-11-09.
- Status: **prepared_waiting_dependencies**. D08 is not accepted yet.
- Prepared by: delegated technical agent /root/implement_mb4_011; requested gpt-6-astra / ultra; actual-model attestation unavailable.
- Authority: [autonomous execution brief](../plans/0067-messagebox-v4/execution-run/brief.md), owner instruction 2026-11-09. Routine reversible technical decisions are delegated; no personal owner signature is fabricated.
- Evidence: [directed matrix and verification ledger](../plans/0067-messagebox-v4/decision-records/provider-support.md).
- Supersedes: none. Existing TakeRoom ADRs are not MessageBox provider decisions.

## Context and dependency gate

Preserve all evidenced V3 behavior at source baseline c5148946340d06c9549ea3a539daab723c88fad5, including personal incoming/outgoing audio for Telegram, WhatsApp and MAX. Static code evidence does not prove current live network availability. Target HEAD observed through SSH: 5d2f32ef0ca42d7582840528a91cba08a749be0f.

| Required input | Expected artifacts | Consumed status |
|---|---|---|
| MB4-002 / D12 | 0067-messagebox-parity-decisions.md and decision-records/parity-decisions.md | Prepared upstream; final revision/hash not yet consumed |
| MB4-007 / D05 | 0067-messagebox-transport.md and decision-records/transport.md | Prepared upstream; final revision/hash not yet consumed |

Both final inputs must be consumed and reconciled before D08 acceptance. Prepared upstream files do not close a dependency. This is a dependency gate, not a request to repeat already granted development permission. Same-task followup will record exact revisions/hashes and revise the status honestly.

## Options and recommendation

| Option | Consequence | Disposition |
|---|---|---|
| Relay legacy payload unchanged | Missing WA avatar/stories/hierarchy and TG directional fields hide implemented behavior; one boolean loses uncertainty/direction | Rejected |
| Normalize source-backed operation/direction using true/false/unknown, reasons, access, readiness and independent evidence layers | Preserves functions without promising untested live behavior | Selected technical recommendation, conditional on D12/D05 |
| Keep individual disputed rows unknown; remove only by a specific owner exception | Evidence gaps remain visible instead of silently dropping functions | Required treatment of unresolved rows; no removal exception granted |

## Prepared decision

1. Adopt the evidence matrix as the preservation inventory. True means an evidenced V3 application path; false an explicit current application restriction/absence; unknown insufficient evidence. Values do not claim every capability of a contemporary provider network. Unknown remains in coverage and cannot become removed scope by convenience.
2. Provider/account, operation, message kind and direction are independent. Hierarchy is a relationship over conversations, not a fourth message kind. Missing legacy fields are unknown advertised evidence; source-backed implementation may independently establish true preservation obligations.
3. Keep capability, current authorized access, account/network/native readiness and operation outcome separate. Outage never creates permanent false. Capability never grants tenant/role/session/dialog scope. Full-cabinet and single-dialog iframe remain distinct under D05.
4. Separate command accepted, native send accepted, delivered, recipient read, local read, call prepared, signaling accepted, native active and observed duplex audio. HTTP 2xx/common DTO cannot collapse them. Unknown send/dial/answer never auto-replays.
5. Preserve MAX outgoing audio, stable device UUID and durable unknown reservation fencing; exactly one active call/account; Telegram durable service call history separate from live control and from non-existent WA/MAX equivalent journals.
6. Preserve bounded history/cutoff, source-specific receipts, document/voice limits, media privacy, live WA stories, community membership proof, network boundaries and recovery. Do not replace difficult functions with generic unsupported UI.
7. MB4-044 owns exact capability contracts/normalization, MB4-055 connectivity, MB4-057 directed acceptance, MB4-012 its own workload/budget/test-contour decisions. D08 invents no endpoint, dependency, TTL, module ownership or DAG edge.

## Gates and consequences

- Preparation is a document result; D08 acceptance waits for exact D12/D05 evidence.
- Build authorization already exists for named tasks. Build readiness additionally requires finalized predecessors, runtime packaging/implementation and actual checks; this ADR is no build PASS.
- Offline fixture/contract/browser/native packaging checks use approved local Docker/Make harnesses. Their PASS proves only the tested layer.
- Live acceptance is NOT RUN and not authorized by broad development permission. Explicit safe accounts/recipients/actions/environment authorization is required before auth/QR/account actions, messages or calls.
- Operational cutover separately requires parity/security/migration/restore/rollback evidence and explicit authorization.
- An unavailable provider in future testing is blocked_external/unverified, not PASS or permanent false. A deferred true row remains unmet unless a specific owner exception names the lost behavior and consumers.

## Verification and limits

Only these two decision documents and execution-run/results/MB4-011.json are written. Exact hashes, host/cwd and document checks are recorded there. No product/runtime/live tests, services, credentials, messages, calls, migrations, Git mutation or shared registry/status/dashboard changes occur.

Neither the-playbook-v3.md nor the-playbook-v3.1.md exists in the project root; no substitute Playbook is used. Current /home/vladimir/AGENTS.md, prog/AGENTS.md, relevant rules and execution owner-rules were read. Permanent instruction blocks and unrelated owner changes remain untouched.


## D08-r2 — Accepted, final delegated technical decision

- Current revision: **D08-r2**; current status: **Accepted — delegated technical acceptance**; task outcome **completed_with_limitations**, 2026-11-09.
- This final record supersedes earlier Proposed/conditional/waiting statements in the preserved D08-r1. The technical decision gate is closed; build/runtime/live/cutover gates are not.
- Decision maker: **supervisor /root**, using the owner's autonomous development mandate. Same-task acceptance: «Прочитал D08-r1 ADR/матрицу и принимаю supervisor направленную tri-state preservation policy: true/false/unknown отдельно от readiness/authority/outcome, без удаления функций, live gate отдельно.» Message ID unavailable; no owner signature claimed.
- Reviewed r1 ADR SHA256 8072c7275d84344498efc3dcfcf331d19aa8da17cb52b5392fd8a62e8a6455f2; matrix SHA256 a72dd0517b09fa08dc1a68cfd59fbbf7898354c3299a2390ab1b45814f7175a5.
- Required final inputs consumed: **D12-r4** and **D05-r3**, both accepted_delegated_technical. Both complete ADRs/matrices read and six exact document/result hashes verified before and after reading; pins are in the companion final section and execution result.
- Selected option: source-backed directed tri-state normalization plus separate authority/readiness/outcome/evidence layers. Individual unknowns remain explicit acceptance obligations. No confirmed feature excluded; no owner feature exception exists.
- D12 retains MAX both audio directions, bounded TG/WA/MAX history and source-specific receipts. D05 accepted transport X1–X5 is consumed without new protocol/DTO/TTL decisions.
- Final source-backed clarification: call listing does not require own responsibility/sendAllowed; can_claim/mine are hints. Prepare/claim requires current own-responsibility and acquisition gates. Start/answer/reject/hangup/lease require exact bound identity and lifecycle authority. Exact-owner MAX readiness-loss cleanup is retained without new dialing or a general disconnected bypass.
- Resolve keeps account/selected/capability gates without acquiring responsibility. Upload staging is distinct from sending; current connected/sendAllowed does not gate own-subject bounded staging. Protected downloads/avatars/stories retain their own ACL, not a blanket owner/send condition.
- Keep state polling2s, renewal5s, fallback lease15s, ticket30s, stage45s and dialog polling5s/watchdog20s distinct. Five-second renewal is not a five-second revoke guarantee; real timing/native/live evidence remains NOT RUN.
- The companion final section is authoritative where it narrows old common/profile C wording; CAP-001–166 are preserved and CAP-167–187 explicitly cover read/acquire/control/cleanup authority. Source baseline and no-drop policy are unchanged.
- Final companion SHA256: bf26ab5ff4f4e8089a25288078176fba055e65bc507935cd2e72614a8856e8e9.
- Decision provenance is actual supervisor review of r1 followed by requested exact-input reconciliation; it does not claim review of uncreated r2 bytes. All prior r1 bytes are preserved as history.
- Immediate consumers MB4-012/044/055/057 can consume D08-r2 subject to their own dependencies. No runtime/provider/live acceptance or operational permission is inferred.
- Document checks, hashes and remaining limits: [MB4-011 result](../plans/0067-messagebox-v4/execution-run/results/MB4-011.json). Coordinator alone updates shared progress.
