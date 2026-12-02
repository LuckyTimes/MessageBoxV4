# MB4-007 — transport/security/recovery matrix

- Decision: [ADR D05](../../../decisions/0067-messagebox-transport.md), revision **D05-r1**.
- Status: **Proposed — prepared_waiting_dependencies**; 2026-11-09.
- Scope: technical decision only, no endpoints/broker/gateway/media implementation.
- Authorization: [execution brief](../execution-run/brief.md) delegates reversible technical choices. No fabricated separate owner approval.
- Verified execution location: `vladimir-CompName`, `/home/vladimir/Documents/MessageBoxV4+`, direct SSH `taskstree-local`, shell `/bin/sh`, login=false.
- Source basis: stored static audits of V3 `c5148946340d06c9549ea3a539daab723c88fad5`; no new source inspection/runtime claims.

## 1. Exact predecessor gate

| Input | Required artifact (relative to prog) | State at D05-r1 | Constraint to reconcile before acceptance |
|---|---|---|---|
| D12 / MB4-002 | `memory/decisions/0067-messagebox-parity-decisions.md` | Missing; SHA unavailable | Final preserved behavior, actual provider directions and evidence hierarchy |
| D12 / MB4-002 | `memory/plans/0067-messagebox-v4/decision-records/parity-decisions.md` | Missing; SHA unavailable | Media limits, PCM/call and durable realtime parity decisions |
| D02 / MB4-004 | `memory/decisions/0067-messagebox-role-scope.md` | Missing; SHA unavailable | Tenant/principal/membership model and platform/admin distinction |
| D02 / MB4-004 | `memory/plans/0067-messagebox-v4/decision-records/role-scope.md` | Missing; SHA unavailable | Exact role/group/history/ownership/integration intersection and revisions |

These are the only task dependencies. D09/D10/D13 are downstream refinements, not invented reverse dependencies. Proposed security details below preserve the audited floor; D05 cannot mark Accepted until both predecessors are finalized and their exact revisions/hashes are recorded. A same-task followup may reconcile these inputs.

## 2. Evidence → preserved meaning → selected proposal

Source path:line below is quoted from local audits, not a new read of the source files.

| Surface | Observed V3 fact and source | Preserved semantics | V4 proposal / consumer |
|---|---|---|---|
| T1 Control | UI-017/043; BE-014–018; [backend audit](../audit/02-backend.md) | Current ACL, explicit accepted/unknown/retryable result; no blind repeat | HTTP JSON controls/read/results, MB4-019 |
| T2 Cabinet | BE-034: `Realtime.php:16–117`, `Store.php:44–49`, `migrations/006_realtime.sql:15`; [INT-012](../audit/04-integration-security.md) | Personal user channel; opaque refresh/access revision, no message payload; durable company invalidation | WSS/Centrifugo protocol + current REST resync; MB4-013/053 |
| T3 Dialog iframe | INT-012: `useEmbeddedSession.ts:15–42,49–104`; UI-043 | Scoped poll 5 s, epoch/abort, mask by 20 s; no global subscription | Scoped HTTP JSON; MB4-053 and iframe consumers via agreed contracts |
| T4 Upload | BE-025/026: `Api.php:80–85,153–154`, `MediaLimits.php:7`, `VoiceNormalizer.php:9–47`; UI-022/023 | Own active subject/generation, binary metadata association, rollback cleanup | Private multipart document/voice plus JSON control/result; MB4-058 |
| T5 Download | BE-025; INT-010/012; [UI-024](../audit/01-ui.md) | Current message ACL or own unattached upload+subject ACL, private media, no-store | Authenticated binary/Range/HEAD, MB4-058/084 |
| T6 Call control | INT-013: `Calls.php:102–110,203–244`, `migrations/013_embed_call_media.sql:1–5`; CH-019 | Own direct session, one active call/account, separate directions; prepare is not dial | HTTP JSON control/ticket/lease; MB4-063 |
| T7 Call media | INT-013 gateway `deploy/Caddyfile:55–104`; CH-019 provider `calls_media`; [QA-031](../audit/07-acceptance.md) | Single-use bound ticket, Origin, credential strip; PCM/leases/cleanup | Private WSS PCM, MB4-063/084 |
| T8 Provider | [connectors audit](../audit/03-connectors.md) §4, CH-019 | Trusted service/account boundary; native runtime/media conversions; opaque external IDs | Ports with JSON control and bounded binary/native adapters; MB4-009/011 |

Preserve V3 actual incoming/outgoing capabilities for TG/WA/MAX separately. Current static code has both call directions; old incoming-only MAX prose does not delete outgoing support. Live readiness remains unknown until its gate. TG durable call history is not inferred for WA/MAX.

## 3. Authorization vocabulary and shared rules

P = trusted server context: auth_kind, identity, active tenant/membership, role, session hash/reference, tenant/access revision, integration ID and scope revision when present. Caller-supplied tenant/channel/resource IDs are selectors that must match P, never authority.

A = active tenant AND active user/membership AND role(operation) AND resource tenant AND applicable current/historical group ACL AND ownership/session/send policy AND integration scope. Platform administration has no automatic content access. Owner/tenant admin remain tenant-bound. Supervisor does not acquire global history from obsolete documentation. D02 will supply the exact accepted mapping.

E = client request epoch and server resource/session generation tuple. A tenant/session/dialog/scope switch increments or replaces its relevant component, aborts previous work, clears context-specific cursor/cache/drafts/media and ignores late responses. Revisions with different meanings are not collapsed to timestamps. Opaque cursor strings are never lexically compared or treated as global sequence numbers.

Denial is terminal for the affected authority until a fresh authorized bootstrap. 401/403/revoke/expiry clear sensitive state. Wrong-tenant resource errors must not reveal existence, count, version or metadata; exact HTTP/error DTO mapping is MB4-019. Rate/network/temporary upstream failures may be retryable, but retryability does not authorize repeating an unknown side effect.

## 4. Transport matrix

Routes are classes under the proposed `/api/v1` API or private upgrade ingress, not claims of implemented path names.

| ID / initiator / route class | Auth, renewal and binding | Payload and validation | Cursor/order/replay/idempotency | Revoke and terminal/retryable behavior |
|---|---|---|---|---|
| T1 Browser → API read/mutation | Cabinet cookie+CSRF for mutation; embed bearer in memory with credentials omitted. Verify P/A at entry and relevant commit fence; no cookie fallback | JSON request/result/error via contracts; all nested IDs validated | Read cursors bind P/filter/E; mutation idempotency scope tenant+actor+key with operation in fingerprint. Same key/different request conflicts; replay rechecks A. Unknown → by-key/status reconciliation, no new key | E rejects late result. Auth denial terminal; 409 conflict requires refetch/review; 429/503/network may retry reads. Unknown write stays unresolved, no success toast |
| T2 Cabinet → WSS/broker + JSON auth API | Server issues only personal tenant/user/auth-session/scope-bound subscription capability after A. Cookie auth stays at API; browser receives only short-lived broker capability in memory. Reauth on refresh/subscription/reconnect; no arbitrary channel input | Broker protocol frames plus schema-validated minimal invalidation JSON; no message/body/count/preview/media URI/private ID. Tenant-wide internal topic never browser-readable | At-least-once hints, context-scoped dedup; reordered older hint cannot roll back access revision. Cursor invalid/gap → full authorized refetch. Reconnect always confirms current snapshot; command replay N/A, socket never sends business mutations | Revoke disables issuance/refresh and disconnects bound session; already queued late hints ignored by E. Broker down → stale/degraded and bounded resync recovery; reconnect backoff bounded with jitter, capacity numbers D10. No silent success |
| T3 Dialog iframe → scoped JSON polling | Separate dialog purpose, bearer memory/credentials omitted; each poll/action checks P/A and exact dialog scope. Expiry requires authorized relaunch/renewal, no ambient cookie or full-channel upgrade | Scoped snapshot/invalidation JSON only, allowlisted actions; no global list/events | Poll every 5 s; one current epoch, abort superseded requests; response snapshot is authoritative. Scoped cursor binds dialog/revision. Failed mutation → snapshot reconciliation without repeat | Immediate denial masks/clears; no fresh confirmation → mutations disabled, mask by watchdog20 s. Late poll cannot unmask. Network recovery requires current authorized snapshot |
| T4 Browser → private multipart upload | A includes own active session, subject, account/provider capabilities and generation, both before body and before association/commit. P and upload session immutable | Metadata Zod, one bounded document/voice binary; declared/detected MIME and length/stream bounds; safe generated filename/location, not public webroot; JSON result/error | No event cursor. Complete upload != message sent; subsequent send references authorized attachment and its generation. Cancel/partial failure removes task-owned temp file. Lost upload response → reconcile existing upload identity/status, no automatic send | Revoke/epoch change aborts body and rejects late association; stale upload cannot become another subject's attachment. Too large/type/capability invalid terminal for that attempt; normalization busy/timeout may retry with same logical recording key |
| T5 Browser/player → private binary GET/HEAD/Range | Current A on each initial/HEAD/Range/retry; own unattached upload only if subject A still holds. Embed fetch uses bearer in memory and private blob transport, never token URL. Media adapter must preserve authenticated seeking | Allowlisted verified MIME, safe Content-Disposition, Content-Length/Range metadata only after authorization, private no-store. Unsupported content is safe download/fallback, no executable inline rendering | Byte ranges are not event cursors. GET/HEAD retry is safe only after current authorization, immutable version/ETag check if supported. Interrupted body may resume authorized range; no representation mixing | Revoke stops active application stream where possible, clears object URL/UI, denies subsequent fragments. Already delivered bytes cannot be retracted. Auth failure before headers → JSON denial; failure after binary starts → close stream, never append JSON bytes. Unavailable → typed 503 before body |
| T6 Browser → JSON call state/prepare/start/answer/reject/mute/hangup/ticket/lease | P/A plus provider/account/call, own current session, owner/generation; direct-only and directional capability true. State polling2 s, renewal5 s, server fallback lease15 s separately | JSON control schemas; ticket returned only to rightful current caller, not stored persistently; prepare/claim has no dial side effect | State revision/generation monotonic in context; one active call/account. Lost start/answer result reconciles call ledger/provider state. Unknown reserves uncertainty; reconnect never autodials. No generic command replay | Revoke closes tracks/socket and cancels pending controls; stale renewal cannot extend lease. Unsupported/foreign owner/expired authority terminal; connector outage uses bounded lease, reports unavailable/unknown |
| T7 Browser ↔ private WSS audio → connector | Exact Origin; ticket bound to P, provider/account/call/owner/generation/revision, TTL30 s, hash only, atomic one-use consume. Verify current session at consume; separate server HMAC ≤10 s to connector | Browser ticket in WS subprotocol, stripped from upstream and handshake response. Connector auth frame ≤1024B within3 s; then PCM16LE mono16kHz,1920B/60ms, queue≤5 each direction. Reject nonbinary/wrong size after auth | No durable audio replay/cursor; per-leg ordered frames only within live generation, stale queued audio discarded. Two consumes → ≤1 winner. Reconnect needs newly authorized ticket; prepared recovery does not dial | Invalid Origin, reuse, mismatch, text/wrong frame terminal: generic close, no secret echo. Denial stops microphone/socket; server lease expires by15 s after last valid renewal if immediate connector stop fails. Prepared/ringing and connecting deadline45 s independent of heartbeat |
| T8 Backend/worker ↔ trusted connector/native provider | Service credential resolved server-side for tenant/account; check binding/can_register_accounts as applicable, generation/lease and disabled state before dispatch. Browser does not choose credential/endpoint | JSON port controls and bounded binary media; native RPC/websocket/RTP/library conversion isolated behind adapter. Provider auth/media URL/descriptors stay private, never public contracts; SSRF and resource bounds preserved | Opaque external IDs/cursors (never JS Number); account-local dedup/event ledger. Durable ingest state+cursor commit then ACK; unknown send/call uses existing key/ledger recovery. Native audio has no durable replay | Disable/revoke fences queued work and media/cache; no cloned native session owners. Authentication-required/unsupported terminal per capability; transient provider failure bounded/backoff; no false accepted/delivered/read |

For T5 the browser integration must actually support repeated authenticated Range/seek operations; a bare media URL with bearer query parameters is prohibited. Choosing Blob versus streaming adapter without equivalent behavior is not enough for MB4-058 acceptance.

## 5. Limits and distinct clocks

| Boundary | Audited baseline to preserve | Caveat / consuming task |
|---|---|---|
| Document | Effective minimum of provider capability and server 50 MiB | Backend enforces it, not only UI; MB4-058 |
| Voice/audio upload | 20 MiB, voice ≤10 min; lower actual provider limits apply | WA audio/voice bound16 MiB vs other media50 MiB from connector audit; don't advertise20 MiB universally |
| Voice normalizer | One audio stream, allowed containers, Opus/OGG32k, ≤30 s,2 slots | Invalid/empty/video/multistream never enters outbox; MB4-058 |
| Cabinet freshness | Invalidations trigger current reads; manual refresh must confirm state | UI-043 stale blocks mutations and20 s critical mask preserved; detailed liveness mechanism MB4-053, capacity budgets D10 |
| Dialog iframe | Poll5 s; watchdog20 s since last authoritative confirmation | Failed request/ping alone never resets freshness |
| Call control | State poll2 s, renewal5 s, fallback lease15 s | Distinct mechanisms; no promise network will deliver revoke |
| Call preparation | Ticket30 s; prepared/ringing and connecting deadlines45 s | Renewal does not extend stage deadlines |
| Connector/media | Auth HMAC≤10 s; auth frame≤1024B within3 s; audio1920B/60ms; queues≤5 | 16/44.1/48k browser resampling parity; native conversions retained; MB4-063 |
| Additional budgets | Request body/header/timeouts, WS event queue/replay retention/load | D10/D09 and consuming tasks must specify measured/pinned values; not assumed infinite |

These are evidence-backed baseline values, not newly invented service SLA. Missing deployment measurements remain unverified.

## 6. Durable events and concurrency timelines

Durable invalidation semantics are independent of WSS wire selection. D13 must assign module ownership and a transaction/outbox mechanism meeting these constraints, without cross-module table access from arbitrary services.

1. **Commit → disconnect:** application transaction writes domain fact plus durable intent. Before commit no publication. On commit publisher may send; crash before publish leaves pending intent. Crash after publish before acknowledgement produces a duplicate, handled by dedup/refetch. Broker outage does not fail an already committed message or lose privacy invalidation.
2. **Out-of-order commits:** transaction A reserves lower numeric ID then pauses; B commits higher ID. A later commits. A consumer advancing a simple global MAX(id) checkpoint would lose A: forbidden. Use an explicitly safe committed pending-row/sequence protocol selected by D13. Never claim sequence allocation itself orders commit.
3. **Cursor/reconnect:** reconnect verifies P/A and its server-side revisions; valid replay is only authorized hints. Stale/wrong tenant/session/scope cursor yields no old payload and requires resync/new cursor. Buffer gap, retention expiry and broker restart also resync. Do not reconstruct UI from historical protected event bodies.
4. **Ticket consume/consume:** both contenders validate current authority; one atomic consume wins, loser gets denial with no connector leg. Consumption and privilege fence share a defined serialization boundary; new tickets cannot inherit an already revoked generation.
5. **Consume/revoke:** if revoke commits first, consume/renew fails. If consume commits first, revocation records new authority revision, prevents later renewals and initiates socket/server stop; bounded lease is the failure fallback. A pre-commit allowed action is not retroactively erased, but no stale result may restore UI authority.
6. **Range/revoke:** initial authorized bytes may already be delivered. Later Range/HEAD/retry checks the new revision and fails. Backend cancels active transfer when notified; object URLs are revoked. Do not claim deletion of a recipient's saved copy.
7. **Upload/send/revoke:** body can arrive while authority changes. Final association checks A/E under commit fence; failure cleans partial bytes and never queues send. A later send reauthorizes attachment binding. Unknown send outcome is reconciled by original key, not inferred from upload success.
8. **Scope/tenant switch with late result:** increment local epoch, abort old request, dispose subscriptions/media and clear context. Server reads/commands also validate appropriate revisions. A late success from the old epoch is ignored; reconnect/manual refresh cannot unhide it.
9. **Provider outage/slow consumer:** message ledger remains authoritative; event delivery retries/backpressure are bounded. Slow realtime client disconnects and resyncs instead of growing an unbounded queue. Audio discards/terminates stale overflow per accepted provider contract, never buffers unbounded latency.

## 7. Browser → ingress → service topology

| Route | Required chain / ingress behavior | Demo and deployment verification boundary |
|---|---|---|
| T1/T3 JSON | Browser HTTPS → same-origin ingress → API; preserve auth/CSRF and deny spoofed trusted headers; exact Origin CORS where cross-origin configured | Same config semantics for standalone/full/dialog contexts; iframe uses exact frame-ancestors and parent/source checks, no wildcard permission |
| T2 Realtime | Browser WSS → explicit upgrade route → broker; API issues bound auth/refresh capabilities; internal publisher reaches broker privately | Verify Upgrade/Connection, allowed origins, auth redaction, idle/read/write timeouts and restart/reconnect through actual proxy. General HTTP proxy template alone is insufficient |
| T4 Upload | Browser HTTPS multipart → ingress with matched bounded body limits → API streaming validator → private storage | Limit must not silently undercut accepted effective provider/server limit; explicit cancellation/timeout/temp cleanup; no raw payload logging |
| T5 Media | Browser HTTPS authorized request → private ingress/API ACL → private bytes | No public static alias or shared CDN cache; preserve Range/206/HEAD/content headers; bounded buffering/timeouts and cancellation; internal media/forward-auth routes externally404 |
| T6/T7 Calls | Browser JSON call control → API; browser WSS ticket → exact Origin/forward-auth gateway → private connector | Strip credential and untrusted forwarded headers, never echo secret subprotocol; internal HMAC separate. Upgrade/timeouts must allow active lease traffic; no tunnel log captures with tokens |
| T8 Provider | Backend/private service network → account-bound connector → external provider | Native protocol stays behind adapter; no client-supplied arbitrary proxy target, provider service credential or direct browser route |

Demo first uses a controlled local HTTPS/private ingress supporting WSS, multipart, Range and iframe microphone permission. Deployment must demonstrate the same routes end-to-end with its actual reverse proxy. Existing Quick Tunnel presence is not proof: local rule reports SSE limitation, external current support was not checked, and WSS/audio/large upload behavior also needs explicit evidence. D05 does not claim a named tunnel/host is provisioned. Specific integration origins/IdP are configured later; D05 authorizes capability design only.

Logs/evidence retain request IDs, opaque reason codes, revision metadata and byte/frame counts as needed, with no cookies, bearer/JWT/launch/media tokens, service keys, message bodies or credential-bearing headers/URLs. Do not collect complete proxy logs as transport evidence.

## 8. Acceptance and traceability

All rows below are **documented obligations; runtime NOT RUN**. This task validates presence/consistency and links, never simulates a product PASS.

| Case / audit | Expected observable outcome | Downstream evidence owner |
|---|---|---|
| Positive / TARGET-006 | T1–T8 specify principal/auth/binding/payload/order/recovery/revoke; X1–X5 enumerate exceptions; ordinary controls still JSON | MB4-019 schema matrix, MB4-053/058/063 implementation |
| Protocol regression / TARGET-006 | WS retained, dialog poll separated, PCM retained; SSE/poll-only/WebRTC replacement requires its own parity decision | MB4-009 pinned strategy; MB4-084 actual upgrade/proxy traces |
| Principal negative / INT-013 | Tenant B/channel/call/session/revision mismatch, expired/reused ticket, invalid Origin and cookie confusion yield no bytes/metadata/effects | MB4-063 fixtures A/B; MB4-084 gateway browser tests |
| Consume race / INT-013 | Two concurrent consumes create at most one live media leg; revoke-first denies; consume-first gets stop/lease fence | MB4-063 concurrency and lease traces with exact revisions |
| Freshness / UI-043 | Stale blocks mutations; critical20 s masks; 401/403/revoke clears requests/history/drafts/recording/calls; late response stays ignored | MB4-053 browser clock/fault/epoch cases |
| Manual refresh / UI-043 | Only current authorized snapshot restores readiness; timeout/unknown never reports successful mutation | MB4-053 UI and HTTP race evidence |
| Broker fault / BE-034 supporting | Commit/delivery crash and reordered commits lose no committed invalidation; duplicates don't duplicate commands or regress access | MB4-013 transaction tests; MB4-053 disconnect/resync |
| Upload / TARGET-006, BE-025/026 supporting | Reject/cancel/overflow/invalid MIME/revoke cleans bytes and queues no message; own upload stays bound to subject/generation | MB4-058 upload/normalizer/final association tests |
| Range / INT-013, TARGET-006 | Range after revoke yields no new fragment; before denial already delivered bytes not claimed recalled; binary failure closes body | MB4-058 authenticated seek tests; MB4-084 cache/proxy |
| Audio / INT-013, QA-031 supporting | Correct1920-byte mono frames, resampling, bounded queues; text/bad size rejected; tracks/socket/ticket disposed | MB4-063 synthetic native/browser PCM harness |
| Failure lease / INT-013 | HTTP denial plus explicit socket/microphone stop; unreachable connector expires fallback15 s without stale renewal | MB4-063 fault injection with independent server/client clocks |
| Unknown call result / UI-043 | Original operation reconciles; recovery does not automatically dial or clear uncertainty reservation | MB4-063 ledger/restart fault cases |
| Rule scope / TARGET-006 | No blanket JSON/Zod bypass, no borrowed TakeRoom5MB rule, no feature-level fetch/provider secret | MB4-019/058 and coordinator serialized rule references |
| Acceptance gate | D12/D02 exact accepted artifacts and hashes recorded; D05 chosen by delegated executor, no invented owner approval | Coordinator validates same-task followup before D05 final |

Required audit IDs each have evidence: INT-013 → T6/T7, timelines4–6 and principal/race/audio/lease cases; TARGET-006 → ADR exceptions + T1–T8/topology/alternatives; UI-043 → T2/T3/E, timelines8–9 and freshness/manual/unknown cases. No requirement is waived.

## 9. Downstream handoff and residuals

| Consumer | Receives from D05 | Must still produce |
|---|---|---|
| MB4-009 | WSS/Centrifugo and existing native runtimes/PCM are retained | Compatible pinned libraries/images/license evidence, no protocol substitution |
| MB4-011 | Directional true/false/unknown and live evidence separated | Provider capability gates; real sound remains its own authorized evidence |
| MB4-012 | Preserved timers/limits, bounded buffers and leases | Measured NFR/workload quotas/replay retention; no silent20 s/15 s weakening |
| MB4-013 | Post-commit durable invalidation, safe checkpoint, authority fences | Exact owner/schema/transaction/lock ordering and durable recovery proof |
| MB4-019 | JSON controls, minimal hint envelope, X1–X5, terminal/retryable distinction | Exact versioned schemas/routes/compatibility codes, context-bound cursors |
| MB4-053 | Separate cabinet/dialog flows and E freshness/revoke | Actual realtime client, auth/refresh/resync/browser fault checks |
| MB4-058 | Private multipart/download/ranges/normalization and limits | Correct authenticated stream and media lifecycle with tests |
| MB4-063 | Ticket/lease/control/PCM contracts and concurrency timeline | Server/browser/native implementation and synthetic evidence |
| MB4-084 | Explicit ingress routes, upgrades, Origin/sanitization/private media | Real gateway topology and end-to-end fixture checks |

Coordinator owns any serialized rule/index wiring; this agent changes only the two decision documents and its execution result. No shared registry/status/dashboard edits. Playbooks v3 and v3.1 are absent at target root and were not substituted. Product Docker/build/tests are outside this document task; future harness/Make prerequisites remain MB4-015/021. External system, provider sends, production migration/cutover and physical duplex audio remain separately gated.


## 10. Dependency observation after preparation

During document verification, D12-r1 artifacts appeared in Proposed/prepared_waiting_dependencies state; their own D11 dependency and final delegated acceptance are pending. They are reviewed proposals, not finalized inputs:

| Artifact | Observed SHA256 | State |
|---|---|---|
| `memory/decisions/0067-messagebox-parity-decisions.md` | `9a28c2ea08cfdb06f12dcaeea85d0597b7deac47995ae0044fb8fac484d918a4` | D12-r1 Proposed |
| `memory/plans/0067-messagebox-v4/decision-records/parity-decisions.md` | `0c522ec7f8197528c32f70bc8a255caea9119aa8d05663fc1e64ad8f2f2d6307` | D12-r1 Proposed |

PAR-003 group/current/history scope, PAR-004 MAX outgoing/uncertainty, PAR-009 compatibility/no cookie fallback, PAR-010 distinct full purpose and PAR-011 full permitted dialog actions/snapshot recovery agree with this proposal. No D05 exception removes them. Exact accepted revisions must be reread and rehashed on finalization; existence alone cannot close the gate. D02 remains missing at this observation. Section 1 records the original preparation state and is retained as history.


## 11. D05-r2 — D02 proposed-input reconciliation

Current preparation revision: **D05-r2**, still **Proposed — prepared_waiting_dependencies**. This section explicitly supersedes conflicting preparation wording above; all D05-r1 history remains. It changes no protocols, allowed exception classes or required audit coverage.

D02 appeared in **MB4-004-r2 / prepared_waiting_dependencies** state, reviewed from these exact bytes:

| Artifact | Observed SHA256 | Final accepted input? |
|---|---|---|
| `memory/decisions/0067-messagebox-role-scope.md` | `77717a8cfbab9752a85b8813b6411ba5048ab2dc583bcc52457f3d66c3c7fb90` | No |
| `memory/plans/0067-messagebox-v4/decision-records/role-scope.md` | `dd71be36a7352caf2a1374367828db3a77fe39faedd9b498cd63a87fd250fcd2` | No |

| Transport wording refined | Current D05-r2 rule after D02 comparison |
|---|---|
| P / tenant change | Tenant-local identity and one membership; another tenant requires a separate account and fresh login/launch. E cleanup covers that context replacement; no multi-membership switch feature is introduced. |
| Owner / roles | Owner is a grant over tenant_admin, with no extra content bypass. Working-session operator ownership is separate. G/H use D02 actual current/history predicates, including its NULL-history exception only after current G passes. |
| T4 upload vs send | Supersede T4 phrase requiring account/provider eligibility before upload: upload requires current subject ACL, own active responsibility, current generation/revisions and valid bounded document/voice body. It does not require send C/Q or connected account merely to stage the file. The subsequent send separately applies account association, directional capability, connected state and selected/inherit send policy. A selected=[] policy never becomes inherit. Provider-specific size/MIME ceilings are enforced where the actual outbound account is known; server upload limits are independently enforced. |
| T6 call controls | Preserve D02 distinct V3 lifecycle/owner predicates; viewing an allowed call projection does not grant control. First send/call after transfer requires explicit confirmation of current assignment_version + account_id; account eligibility includes the subject-specific reply exception followed by final selected filter. |
| T1/T5/T8 authority fence | Recheck authority after network await and before protected response bytes or deferred dispatch. Enqueue-time authorization is not enough; stale cached replay is filtered/denied. Previously accepted external effects are reconciled, not repeated or claimed undone. |
| T8 connector configuration | Use tenant-specific binding to platform-approved connector profile. Tenant administrator cannot select arbitrary shared endpoint/service credential or alter another tenant binding. |
| Dialog operations | Transport does not introduce owner-only transfer/start/takeover/resume/initial-bind restrictions. Domain operation gates are exactly D02; upload/send/call own-responsibility gates must not spread to read-only history or every mutation. |

D12-r1 and D02-r2 remain proposals awaiting their own predecessor acceptance. D05 finalization must consume their final exact artifacts and results; these observations do not close either gate. Current recommendation and detailed acceptance obligations otherwise remain as D05-r1.

## 12. Draft provenance clarification

The D02 documents were being edited concurrently during inspection. The §11 phrase “reviewed from these exact bytes” is superseded: the table contains hashes observed after the role/scope sections were read, not an immutable accepted snapshot or proof that every byte of that hash was reread. The reviewed D02-r2 policies are the ones explicitly summarized in §11; final accepted D02 must be read and hashed consistently on followup. D12 and D02 have since changed again. All preparation observations are historical and none is a finalized dependency consumption.

## 13. D05-r3 — final delegated technical acceptance

- Current revision: **D05-r3**.
- Current status: **Accepted — delegated technical acceptance**; task outcome **completed_with_limitations**, 2026-11-09.
- Decision maker: **supervisor /root**, under the owner's autonomous development mandate; recorded by executor MB4-007.
- Actual acceptance source: same-task message /root → /root/implement_mb4_007: «Прочитал D05-r2 ADR и матрицу, принимаю supervisor технические исключения X1–X5: WSS/Centrifugo + scoped polling, bounded multipart/private binary/Range, PCM 16k mono1920B/60ms, private provider leg.» Transport message ID is unavailable.
- Reviewed preparation: D05-r2 ADR SHA256 `84f883350660529a552461fe6ea8fcb724aa59e0aa05c76daf1bd3ae453f8b41`; companion SHA256 `d6fdb05e6bf04a5644762c286ebf0b85dcd9160e6c5f9e55f605ae4585a66402`.
- Supervisor required exact finalized D12/D02 consumption, their source-backed ACL nuances and explicit separation of legacy timers from revoke guarantees. Those conditions are fulfilled below.
- Owner approval of this exact revision is **not claimed**. D05-r3 records delegated acceptance and reconciliation after the supervisor reviewed r2; no claim that r3 had been read before it existed.
- This section supersedes all prior Proposed, missing-input and waiting-dependency statements in these preserved preparation sections. Prior bytes/hashes remain historical. D05 technical document gate is closed; no product/runtime/live gate is closed by this record.

### Final dependency pins

All six SHA256 values were checked on local before the final relevant-section reads and again at finalization. Result status and their embedded document hashes match these files. These are finalized inputs; earlier draft observations are not used as acceptance pins.

| Exact input | Accepted revision | SHA256 |
|---|---|---|
| [D12 ADR](../../../decisions/0067-messagebox-parity-decisions.md) | D12-r4 | `9b67c342b46007ae5f0bc0a2eb5b1c709bea3fba87192dd2bf0fbc1afbbe5b08` |
| [D12 matrix](parity-decisions.md) | D12-r4 | `504c8548134572f5359bfa251125f19ddd29296c48b8d01f12b1f8596909a91a` |
| [MB4-002 result](../execution-run/results/MB4-002.json) | D12-r4 | `b5b8ba7ddfca045bb4cde21e33d63402a575aed18e606086c66821d21d6afa1a` |
| [D02 ADR](../../../decisions/0067-messagebox-role-scope.md) | MB4-004-r4 | `383bf5362f963bcecd4424a7a24ea6acb8ac69f8838d17a23530f8056cd87da0` |
| [D02 matrix](role-scope.md) | MB4-004-r4 | `0ceedf568586e599b30a2a9711d6d83713bb9c129900b90713c88078d708a29b` |
| [MB4-004 result](../execution-run/results/MB4-004.json) | MB4-004-r4 | `a580e1f097a01130f8483b323e9d6991bf48402ec6d8df0b27fcbd6d253746df` |

D12 PAR-001–012 and ACL-001–015 are accepted without feature exclusions. D02 preserves tenant-local identity, one membership, owner grant over tenant_admin, separate platform authority, exact G/H/O/Q/F predicates and scoped purposes. D05 consumes source facts through final D12/D02 and stored audits; MB4-007 did not directly reread V3 or execute it.

### Accepted transport selection and exact scope

**X1–X5 are selected** as defined in the ADR: cabinet WSS/Centrifugo and private authenticated personal invalidation, dialog HTTP JSON polling, bounded multipart document/voice, authenticated private binary HEAD/Range, WSS PCM and trusted provider adapter leg. Control/read/mutation/error DTOs retain general JSON/Zod rules. No SSE replacement, cabinet polling-only downgrade, generic WebRTC substitution, browser provider secrets or silent shared-rule edits are approved.

The T1–T8 matrix, §5 clocks/limits, §6 concurrency and §7 topology are accepted obligations, subject to the authoritative clarifications below. D05-r2 §11 upload/send separation is retained: own current subject/generation upload does not require the account to be connected or sendAllowed; subsequent send applies current C/Q and provider limits. Authenticated attached downloads do not require current responsibility ownership or sendAllowed.

### T6 authoritative split: call reads versus acquisition/control

This table supersedes the blanket own-responsibility/send-policy/capability interpretation of the original T6 row. It preserves D12 ACL-013/014 and D02 CALL-LIST/VIEW/ACQUIRE/CONTROL/CLEANUP.

| Surface | Exact current authority | Required negative / regression observation |
|---|---|---|
| T6-LIST: polling/read projections | Valid auth; candidate same-tenant enabled/connected/nondeleted supported accounts with accessible conversation; exact/alias conversation direct kind, current dialog ACL and exact embed scope. Own responsibility and sendAllowed are **not** filters of the whole listing | Authorized non-owner or selected-empty user can see permitted metadata; tenant B/foreign dialog/scope cannot. Read does not authorize command/media |
| T6-VIEW: hints | `can_claim` = no operator AND sendAllowed; `mine` = exact user/auth session/auth_kind/scope or defined recoverable prepared case | Neither hint is sufficient authority for claim/start/answer/reject; client never infers entitlement from a displayed call ID |
| T6-ACQUIRE: prepare/claim | Current dialog/generation, own active responsibility, replyAccount/sendAllowed, transfer acknowledgement and connected/enabled account. Claim additionally checks assignment/provider generation, owner/auth-session/responsibility compatibility and the actual per-direction gates for MAX/TG | Non-owner claim denied even if can_claim was true; selected-empty denies acquisition; prepare/claim never auto-dials |
| T6-CONTROL: start/answer/reject/hangup/lease | Exact bound operator/auth session/auth_kind/embed revision plus current responsibility, generation/assignment and send policy; preserve distinct V3 lifecycle conditions | A read-authorized participant or another tab/session cannot reject/control. Unknown response is reconciled by existing call/key/ledger, never autodial |
| T6-CLEANUP: readiness loss | Preserve exact-owner MAX cleanup handle when readiness drops, as D02 CALL-CLEANUP specifies | Do not hide the legitimate cleanup handle merely because readiness became false; do not expose it to another operator or turn it into a general disconnected control bypass |

T7 audio ticket/consume/renew remains separately bound to current exact command/media authority; permitted listing metadata cannot mint a media ticket. T5 avatar/story fetch uses current context and its own provider read capability/TTL/tombstone checks, without an invented blanket sendAllowed/ownership requirement.

### Remaining D12/D02 source nuances carried into transports

- G/H current and historical predicates apply to every projected historical fact and continuation. The non-admin sessionless NULL-history exception applies only when both history/current group are NULL and current dialog ACL already passed. Historical ownership is not access.
- Immutable established group/history associations remain immutable; permitted initial NULL→group assignment on claim/transfer/bind is preserved. Refresh/cursor/replay must reflect that assignment and its access revisions; it is not permission to relabel established history.
- All controls keep operation-specific role gates. Current-ACL users can start/takeover/explicitly resume; start with foreign active session conflicts, close requires own responsibility. Unassigned claimGroups comes from this subject's conversation account groups; admin does not choose an arbitrary unrelated tenant group.
- Transfer does not acquire a new owner-only/admin-only gate and may target a valid same-tenant group outside actor membership. Lost access returns access_revoked/cleanup, not a protected projection. Same-group initial bind is not owner-only; rebind/cross-group follows admin gate. No upload/call own-owner requirement spreads to these unrelated operations.
- Send and call acquisition preserve final selected filter for all roles and transfer reply exception; selected-empty denies. First send/call after transfer confirms current assignment_version + account_id. Read-only call listing remains the separate case above.
- Contacts create/list/resolve do not become admin-only due to transport wrappers. Resolve keeps account/selected/capability gates and cannot implicitly claim responsibility or send.
- D12 local name filter and API case-insensitive name+visible-preview search remain separate protected reads. Cache/event/refetch code must not widen them into full-history search or reveal hidden ordering/counts.

### Timers are not revoke SLA

Keep legacy **2 s call state polling**, **5 s authorized lease renewal cadence**, **15 s fallback server lease**, **30 s one-use ticket TTL**, **45 s preparation/connection stage deadlines**, **5 s dialog polling** and **20 s freshness mask** as distinct mechanisms. Five seconds is **not** a guaranteed maximum revoke delay. Ticket TTL does not extend active-media authority and stage deadlines are not extended by heartbeat.

Revoke first prevents new protected operations, consume and renewal at the authority fence; it requests client microphone/socket stop and backend/connector stop. When immediate connector stop cannot complete, a functioning server lease enforces its 15-second fallback measured from the last valid renewal. Scheduling, delayed packets, already transmitted bytes and provider effects cannot be declared retrospectively cancelled. Late old-revision renewal cannot extend the lease. Exact failure timing and clocks must be measured by MB4-063/084; this document contains no observed end-to-end revoke SLA. D03 may define its own auth/session behavior without redefining these legacy timers; its correction of an erroneous five-second revoke formulation is compatible with D05.

### Acceptance accounting and downstream release

| Requirement | Document acceptance | Runtime status |
|---|---|---|
| INT-013 | Exact principal/ticket/Origin/one-use/strip/lease and read-vs-control distinction, negative and race outcomes retained | NOT RUN; MB4-063/084 |
| TARGET-006 | X1–X5 concrete exceptions; JSON controls/validators and topology retained; no implicit SSE/WebRTC/TakeRoom substitution | NOT RUN; MB4-009/019/053/058/084 |
| UI-043 | Separate cabinet/dialog flows, stale/20 s mask, epoch fences, denial cleanup and no false success retained | NOT RUN; MB4-053 and relevant UI tasks |
| D12/D02 dependency gate | Exact accepted final revisions and six hashes consumed; supervisor's condition fulfilled | Document gate only |
| Feature exclusions | None | Full product parity remains downstream |

Immediate consumers listed in §9 may now consume **D05-r3**, subject to their own dependencies. Shared rule/index wiring remains coordinator-owned and explicit; D05 does not silently edit those files. D09 pins, D10 additional budgets, D13 transaction implementation and MB4-019 schemas remain their own work. Real provider sends, physical duplex audio, external-system deployment, production migration and cutover retain separate authorization/evidence gates. No source/product/runtime changes were made.
