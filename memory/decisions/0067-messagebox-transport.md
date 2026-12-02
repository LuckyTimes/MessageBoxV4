# 0067. MessageBox — D05: transport exceptions and durable invalidation

- Status: **Proposed — prepared_waiting_dependencies**.
- Date: 2026-11-09.
- Revision: D05-r1.
- Task: MB4-007; FR-006, FR-007, FR-010, FR-025.
- Supersedes: —. TakeRoom media ADR does not define MessageBox behavior.
- Decision author: delegated MB4-007 executor under the owner's [execution authorization](../plans/0067-messagebox-v4/execution-run/brief.md). No individual owner approval is claimed.
- Approval boundary: technical choice is delegated, but D05 is not final until exact accepted D12/MB4-002 and D02/MB4-004 artifacts are consumed. This is a dependency gate, not a request for another owner authorization.
- Companion: [transport matrix, D05-r1](../plans/0067-messagebox-v4/decision-records/transport.md).

## Context

The V3 static audits establish WebSocket/Centrifugo cabinet invalidation, separate dialog polling, private uploads/downloads and WebSocket PCM call audio. A generic HTTP JSON client cannot preserve them. Rules `architecture.md` §2 and `frontend.md` §4 require a narrow recorded exception; relaxing input validation or exposing provider credentials is unnecessary.

The audited source revision is `c5148946340d06c9549ea3a539daab723c88fad5`. This decision consumes the stored audits; it does not claim a new source checkout inspection, runtime PASS, provider availability or live audio verification. [TARGET-006](../plans/0067-messagebox-v4/audit/06-target-prog.md), [INT-013](../plans/0067-messagebox-v4/audit/04-integration-security.md), [UI-043](../plans/0067-messagebox-v4/audit/01-ui.md) are the required evidence; BE-025/026/034, INT-012, CH-019 and QA-031 support it.

## Proposed decision

Preserve the transport classes and security boundaries below. Endpoint spellings, schemas, broker/runtime versions and database ownership are downstream decisions, not invented completed implementations.

| ID | Surface and direction | Allowed non-HTTP-JSON part | Control boundary retained |
|---|---|---|---|
| X1 | Cabinet client ↔ realtime ingress ↔ broker | WSS WebSocket upgrade and broker protocol; application invalidation hints are schema-validated JSON | HTTP JSON auth/refresh, server-authorized personal subscriptions, current ACL refetch. Retain the V3 Centrifugo protocol/semantics; dependency pins belong to D09 |
| X2 | Authorized client → backend private upload | `multipart/form-data` with bounded document/voice binary part | JSON/Zod metadata and typed JSON result/error; no upload-complete implies send-complete |
| X3 | Backend → authorized client private attachment/avatar/story/stream | Validated allowlisted content type or safe `application/octet-stream`; binary HTTP 200/206, HEAD and Range semantics | Authorize initial, HEAD, Range and retry; errors are JSON before binary headers, stream termination after headers |
| X4 | Client ↔ private call gateway ↔ connector | WSS binary PCM16LE mono 16 kHz, exactly 1920 bytes / 60 ms; one-use media credential in WS subprotocol | HTTP JSON call control/ticket issuance/renewal; validated server-only connector auth. No WebRTC replacement |
| X5 | Backend/worker ↔ trusted connector/provider | Existing connector binary media and authenticated PCM leg; provider-native RPC/media inside adapters only | JSON application ports/control where supported; tenant/account/operation binding and bounded provider-private parsing. No generic browser-to-provider bridge |

All other application read/mutation/control exchanges remain HTTP JSON with `@app/contracts` parsing. Multipart metadata is explicitly parsed; MIME headers are not content validation. Binary bodies and PCM are validated by media-specific validators and finite bounds, not passed to `response.json()`. Network code remains inside the frontend shared API boundary; feature components do not obtain direct transport credentials or ad hoc fetch/socket clients. Contracts contain schemas/types only; no connector SDK/runtime dependencies.

X1 is solely for full cabinet authority. A dialog-scoped iframe keeps scoped HTTP JSON polling every 5 seconds and no cabinet subscription. A full-platform iframe can use cabinet transport only through its own full-purpose principal and separately authorized channel; its bootstrap is D03/MB4-005 work. Presence of a cabinet cookie never upgrades an embed bearer.

### Delivery and revocation

- Domain change and durable invalidation intent share a commit boundary. Only committed intent is published; broker outage cannot roll back a committed message or discard privacy invalidation. An in-process event bus alone is insufficient.
- Delivery permits duplicates and reordering; no distributed exactly-once or automatic side-effect retry is promised. Personal hints contain no messages, previews, counts, media URLs or hidden entity IDs. They cause current ACL-filtered reads.
- Cursors are opaque, context-bound and not access rights. Reconnect, cursor gaps/expiry and uncertain replay trigger authorized resynchronization. Do not advance a durable watermark over an uncommitted/later-visible record. Transaction/sequence/outbox design belongs to D13, schema to MB4-019.
- Every operation uses trusted tenant, identity/membership, role, current/history ACL, ownership/send policy and integration scope as applicable. Subscription/refresh/reconnect, Range, media ticket consume/renewal and worker dispatch recheck current authority. Platform administration grants no conversation access.
- Auth/session/tenant/scope generations fence late responses and replay. Revoke cancels requests, hides history, clears drafts/object URLs and stops recording, microphone tracks and audio sockets. Previously received bytes cannot be recalled.
- Preserve distinct existing mechanisms: iframe poll 5 s, watchdog 20 s, call state poll 2 s, lease renewal 5 s, fallback server lease 15 s; ticket TTL 30 s and call preparation/connection deadlines 45 s. They are not a combined SLA. D10 may specify additional budgets without silently weakening these boundaries.

### Media and calls

Preserve effective limits, including server defaults document 50 MiB, voice/audio 20 MiB and voice duration 10 minutes, further reduced by actual provider capability. Voice normalization remains bounded (one audio stream, allowed container, Opus/OGG 32k, 30-second deadline, two slots). These are audited V3 constraints, not copied TakeRoom quotas. User-facing capability false/unknown and incoming/outgoing directions remain distinct.

Call media ticket binds tenant, provider/account, call, auth_kind, current session hash, scope/access revision, generation, ownership and exact Origin. Store only ticket hash; consume atomically once. Gateway strips the credential before connector forwarding and upgrade response; never place it in URL, persistent browser storage, logs or metrics. Trusted connector handshake HMAC is separate, valid at most 10 s, auth frame at most 1024 bytes within 3 s. Media queues are bounded to at most five frames. Wrong-sized/text PCM, stale owner or lease failure terminates the leg. Reconnect never initiates a call; unknown control/send outcomes require status/by-key reconciliation.

## Alternatives considered

| Alternative | Assessment |
|---|---|
| Keep V3 WSS + scoped polling + restricted binary exceptions | Recommended: preserves observed semantics, requires explicit adapters and gateway tests |
| SSE for cabinet | Not selected. Would require new auth/reconnect/replay/proxy evidence and parity justification; the local Docker rule/audit reports Quick Tunnel SSE limitations, current external behavior is unverified |
| Replace cabinet realtime with idle polling | Not selected: changes latency/recovery semantics. Bounded diagnostic/refetch polling may assist failure recovery but does not satisfy the realtime requirement |
| Replace PCM with generic WebRTC | Not selected: browser/native frame contract, ownership/leases and provider conversions are not equivalent automatically |
| Encode all media as JSON/base64 | Not selected: not the observed streaming contract, changes budgets and Range behavior |
| Browser connects to providers directly | Rejected: crosses service-secret and tenant/account authority boundaries |

## Consequences and remaining gates

Positive: document/voice/download/call parity is representable without weakening general JSON and ACL rules. Costs: separate shared API adapters, private gateway routing, bounded queues, durable invalidation and fault/race tests.

On acceptance, these exceptions are scoped to MessageBox X1–X5 only. The coordinator must serialize explicit references/wording in `rules/architecture.md`, `rules/frontend.md` and contract guidance if needed before affected implementation; this task does not silently edit shared rules or the ADR index.

Immediate consumers: MB4-009 (versions/runtime), MB4-011 (provider gates), MB4-012 (budgets), MB4-013 (durability/fences), MB4-019 (schemas), MB4-053 (cabinet recovery), MB4-058 (media), MB4-063 (calls), MB4-084 (ingress). Each has its other dependencies and acceptance.

D12/D02 exact predecessor revisions are currently missing: see the companion input table. No final D05 acceptance or downstream ready signal is asserted. D09, D10, D13, deployment compatibility, live provider sends/duplex audio and cutover remain separate. The current task performs document checks only.

## Preparation evidence

D05-r1 companion SHA256: `8aa476da4934f1bd63945085af90c6eda1d945d2369831faf0644847e6740e62`. D12-r1 appeared as Proposed after initial preparation; its reviewed constraints and hashes are recorded in companion §10. D02 and finalized D12 remain pending. This observation does not change the Proposed status.

## D05-r2 — proposed role-scope reconciliation

Current revision: **D05-r2**, **Proposed — prepared_waiting_dependencies**. Companion current SHA256: `952c824ad2748d3f20d14bd30d7f891f52ad7964a8462c620d932ff615077a8a`. This supersedes conflicting D05-r1 preparation wording only as specified in companion §11; earlier hashes/history remain historical.

D02 MB4-004-r2 is now reviewed as a proposal, not an accepted dependency. Preserve tenant-local identity/one membership, owner grant without content bypass, exact group/history exceptions and operation-specific ownership. Upload stages authorized bounded document/voice bytes under own active subject/generation; it is not gated on current send eligibility/connected account. The subsequent send/call applies current provider capability, selected send policy and assignment/account confirmation. Recheck protected response/dispatch authority after await. Tenant connector binding targets a platform-approved profile.

No JSON exception, transport protocol, timer or live/operational gate changes. Final D12/D02 revisions and acceptance are still required; no individual owner revision approval is asserted.

D05-r2 evidence clarification: companion §12 distinguishes concurrently edited upstream draft observations from final exact consumption. Current companion SHA256: `d6fdb05e6bf04a5644762c286ebf0b85dcd9160e6c5f9e55f605ae4585a66402`. Proposed status and technical recommendation are unchanged.

## D05-r3 — Accepted, final delegated technical decision

- Current revision: **D05-r3**; current status: **Accepted — delegated technical acceptance**; task outcome **completed_with_limitations**, 2026-11-09.
- This explicit final record supersedes all earlier Proposed/waiting statements in this preserved ADR. D05 is closed as a document decision only.
- Decision maker: **supervisor /root** under the owner's autonomous development mandate. Same-task message to executor MB4-007 explicitly accepts X1–X5 after reading D05-r2; message ID unavailable, no individual owner signature claimed.
- Reviewed D05-r2 ADR SHA256: `84f883350660529a552461fe6ea8fcb724aa59e0aa05c76daf1bd3ae453f8b41`; matrix SHA256: `d6fdb05e6bf04a5644762c286ebf0b85dcd9160e6c5f9e55f605ae4585a66402`.
- Finalized prerequisites: **MB4-002 D12-r4** and **MB4-004-r4 D02**, both accepted_delegated_technical; exact four document and two result hashes are in companion §13 and execution result. They were checked before reads and again at finalization.
- Selected exceptions: **X1 WSS/Centrifugo**, **X2 bounded multipart document/voice**, **X3 private binary HEAD/Range**, **X4 private WSS PCM16LE mono16kHz 1920B/60ms**, **X5 trusted provider adapter/native leg**. Dialog scoped HTTP JSON polling remains separate. All other control/read/mutation/error DTOs keep JSON/Zod; no shared-rule edits, dependency pins or new public routes are made here.
- Final D02 nuance supersedes any blanket T6 own/send filter: permitted call listing does not require own responsibility/sendAllowed; can_claim/mine are hints. Prepare/claim require current authority; start/answer/reject/hangup/lease require exact bound identity. Preserve exact-owner MAX readiness-loss cleanup. Tickets/audio remain separately authorized.
- Upload remains own-subject/generation staging, not send permission. Attached downloads, avatar/story and historical reads use their own current ACL; no invented owner/send requirement. D12 ACL-001–015, including NULL initial history assignment and operation-specific transfer/start/bind/resume gates, are preserved in companion §13.
- Keep call polling2 s, renewal5 s, fallback lease15 s, ticket30 s and stage45 s separate from dialog polling5 s/watchdog20 s. Five-second renewal is not a five-second revoke guarantee. Runtime timing evidence remains MB4-063/084; immediate stop plus current-authority fences and bounded fallback are required.
- No feature exceptions. D05-r3 records actual delegated acceptance and requested upstream reconciliation; supervisor reading an uncreated r3 is not claimed. D09/D10/D13/contract/rule-wiring work and all product/live/operational gates remain separate.
- Final D05-r3 companion SHA256: `68fe2f79b07c4e008b08495bfe7827f53d6ab05293d65e7c0c00e9bbdd7d80c4`. Reproducible document checks and final artifact hashes: [execution result](../plans/0067-messagebox-v4/execution-run/results/MB4-007.json).
