# D04 — SDK distribution evidence

- Revision: D04-r2-accepted.
- Date: 2026-11-09.
- Status: Accepted — delegated technical acceptance.
- Canonical decision: [ADR D04](../../../decisions/0067-messagebox-sdk-distribution.md).
- Canonical SHA-256: 413a0167ca67add7b860366eb16532ab11a41a07bf36ab9b014c3dc4489125ce.
- Task: [MB4-006](../tasks/MB4-006.md), FR-018/FR-025.
- Chosen technical direction: one browser ESM/TypeScript SDK package plus server API/reference; no server SDK package.
- Decision maker: supervisor /root accepted the reviewed D04-r1 direction under [delegated execution authority](../execution-run/brief.md); executor fulfilled final D03 and HTTPS renewal conditions.
- Direct owner acceptance of this revision: not recorded. Owner selected generic future integration capability and autonomous development; the executor selected the implementation direction.
- D03 evidence: [final ADR](../../../decisions/0067-messagebox-sso-protocol.md) and [record](sso-protocol.md), 1.0-accepted; three exact supplied SHA-256 values verified, see §9. D04-r1 preparation is retained in report revisionHistory.
- Execution evidence and exact document hashes: [MB4-006 report](../execution-run/results/MB4-006.json).

## 1. Questions and answers

| Question | Answer and authority |
|---|---|
| Which external product/IdP? | Not selected; owner said capability now, connection later. This no longer blocks a vendor-neutral API/reference design. It does block claims of live interoperability with a named system. |
| Who supplies trusted identity? | The integrator's backend authenticates its own session and uses D03's mapping/assertion/launch flow. A parent browser is not a trusted issuer. Final D03 1.0-accepted was consumed and governs the boundary. |
| Which SDK? | Executor choice: browser TypeScript source, ESM + declarations, `packages/messagebox-sdk/`, local logical name `@messagebox/browser-sdk`. |
| Separate server SDK? | No. Language-neutral documented HTTPS API and PHP reference. Node/PHP/IdP version support is not inferred. |
| Distribution? | Versioned local .tgz archive + hash + release manifest. No registry/CDN or external publication. |
| Architecture exception? | One external browser SDK package may import public browser-safe contracts. Apps still import only contracts; no app imports the SDK. |
| Which dependencies? | Browser uses approved schema runtime already required by contracts. No new runtime library selected. Build/decl bundling pins and licenses are D09's job. |
| Who approved the specific choice? | Supervisor /root reviewed D04-r1 and accepted the direction subject to final D03/HTTPS renewal correction. Those conditions are fulfilled; no direct owner signature is claimed. |
| What remains unknown? | Exact HTTP/event/renewal DTO and transaction implementation, verified toolchain/runtime versions, actual external partner. These are downstream implementation/onboarding gates; final D03 revision and hashes are known. |

## 2. Comparison and audit invariants

| Variant | Value | Cost/boundary | Decision |
|---|---|---|---|
| One browser workspace SDK + server API/reference | Matches MB4-087, typed lifecycle, narrow browser trust boundary | Explicit package exception and artifact verification needed | Accepted under delegated review, D03 reconciled |
| Separate versioned browser artifact outside workspace | Can avoid new workspace package | Must introduce another build owner/path and coordinate MB4-087 scope | Not selected without an identified benefit |
| Browser and separate server SDK | Could simplify a known integrator language | Second package lifecycle and credential surface; consumer/runtime unknown | Deferred until concrete need, not implicit permission |

| Audit invariant | Evidence in this decision | Future observable evidence |
|---|---|---|
| INT-010: retain TS client/PHP reference and distinguish trusted server from browser | §3–5 public surface, §8 V3 preservation, ADR trust boundary | MB4-087 archive/reference checks; MB4-089 actual SSO and frame tests |
| TARGET-005: explicit package/runtime/distribution exception, pure contracts, no borrowed TakeRoom UI decision | ADR exact import graph, §3 runtime matrix, §6 distribution | MB4-009 pins and licenses; MB4-087 final graph/archive inspection |

The source is the recorded audit of V3 at `c5148946340d06c9549ea3a539daab723c88fad5`. This task did not reread V3 source, run V3, access an IdP or inspect credentials. Audit statements are not new runtime attestations.

## 3. Runtime and artifact matrix

| Component | Required runtime/range | Format/channel | Needed API | Evidence status | Owner |
|---|---|---|---|---|---|
| Host browser SDK | Stable Chromium/Firefox/Safari at acceptance, exact versions recorded there; no earlier-version promise | Browser ESM bundle + self-contained .d.ts, local .tgz | DOM iframe, URL, postMessage; abort/lifecycle handling | Required, unverified | MB4-087/089 |
| Browser restrictions | Third-party cookies blocked as well as normal mode; configured exact HTTPS origin | Same SDK, bearer-based frame | D03 launch/exchange; no ambient cookie fallback | Required, unverified | MB4-082/083/089 |
| TypeScript consumer | Version compatible with D09-selected tooling; no numerical compiler range yet | Extracted .d.ts with no repo-relative imports | Public SDK types only | Required, unverified | MB4-009/087 |
| Browser JavaScript consumer | ESM-capable tested browsers in first row | Direct ESM import supported without TypeScript | Same root exports | Required, unverified | MB4-087 |
| MessageBox iframe | React web runtime selected elsewhere | Own application routes, not SDK-hosted business UI | Cabinet/dialog APIs and versioned lifecycle messages | Downstream | MB4-085/086/089 |
| MessageBox server | D09-selected runtime | HTTPS API, no server SDK entry | Identity mapping, purpose launch, exchange, revoke | Downstream | MB4-019/081/082/083 |
| External trusted server | Any implementation meeting reviewed HTTPS/signature contract; no vendor/version guarantee | Documented protocol/reference | Own authenticated session + D03 contract | Generic capability target | Integrator; MB4-087 reference |
| PHP reference | Runtime/version must be stated and checked when example is produced | Documentation/sample, not a package | Server session, CSRF, dialog allowlist, signing/HTTP API | V3 semantics evidenced, V4 execution unverified | MB4-087 |
| Build/test tools | Exact pins/API/licenses from D09, Docker/Make only | Local build and extraction checks | Bundle contract validators; produce portable declarations | Not selected/installed by D04 | MB4-009/015/016/021 |

Unsupported browser/blocked frame policy must yield a safe explanation; it must not loop authentication or switch to cookie authority. If an explicitly supported top-level flow exists under D03, it requires a fresh server-authorized launch and user action. D04 adds no automatic fallback.

## 4. Public surface and trust matrix

Names below identify capabilities, not invented signatures or HTTP routes. Exact fields/codes come from reviewed public schemas; safe error labels are semantic classes, not new protocol status codes.

| Operation | Trusted party and allowed input | Result/data boundary | Error, cancel, timeout | Contract owner |
|---|---|---|---|---|
| Determine external identity / mapping | Trusted backend session; credential bound to integration/tenant; issuer/subject per D03 | Mapped active local membership, no browser-selected role | Unknown/disabled/cross-tenant mapping denies without fallback or resource existence disclosure | D03, MB4-081 |
| Cabinet launch | Trusted backend; current mapped principal, permitted parent origin, cabinet purpose | Short-lived cabinet bootstrap, never integration secret/private key | Failed/unknown outcome is surfaced; no blind mutation replay | MB4-082 |
| Dialog launch | Trusted backend; same context plus business-authorized dialog request | Short-lived dialog-only bootstrap; requested ID is not authority | Foreign/missing/denied dialog indistinguishable at allowed error boundary | MB4-083 |
| Revoke mapping/session | Authorized server/control API per D03; established identifier bound to integration | Invalidates derived authority server-side | Unknown outcome is not reported as successful revocation; reconciliation follows approved API | MB4-081/082/083 |
| mount | Browser container, configured exact MessageBox origin, approved opaque bootstrap | One frame for one purpose; lifecycle only exposed to parent | Validation failure -> safe error, no ready; dispose cancels; timeout -> unknown/failed mount, no automatic relaunch | MB4-087 + reviewed frame contracts |
| openDialog | Browser asks trusted backend for new approved dialog bootstrap; no tenant/subject/role authority | Replace this instance with newly scoped dialog; never upgrade old dialog scope | Denial leaves no new scope; latest admitted operation owns generation; older completion cancelled | MB4-083/087 |
| dispose | Owning browser host, no server credential | Idempotent local teardown of that instance's frame, listeners, in-flight work and object URLs | Terminal; request best-effort current-lineage revoke, do not await it before local teardown; late completion cannot recreate frame or emit ready; not proof of committed revoke | MB4-087 |
| ready/error/expired/revoked | Validated same frame + origin + version + instance/generation nonce | Minimal lifecycle and safe correlation metadata; internal renewal selector grants no authority | Invalid/unrelated event ignored; compatible schema required; expiry/revoke terminal for that authority | MB4-019/085/086/087 |

No public admin, generic webhook, arbitrary API forwarding, message-body event or browser mapping API is added. Configuration of external_subject/user_id/tenant/role in browser data cannot authenticate or widen permissions. Privileged integrations/admin operations remain independently authorized even for cabinet purpose.

Two instances maintain separate frames, nonces, timers, abort controllers and generation state. Neither instance can accept the other's message or recover its bearer. The parent SDK never receives the frame's bearer. Frame-side transport retains memory-only bearer, current scope header and private Blob behavior.

## 5. Lifecycle and failure contract

These are normative requirements for MB4-087's implementation tests, not tests run by this document task. State labels describe required behavior rather than new public enum exports.

| Starting state / trigger | Required transition | Cleanup and observable outcome |
|---|---|---|
| New instance + mount | Mounting -> ready only after valid peer handshake | Register listeners for one frame/generation; unsupported version fails safely |
| Active mount + newer mount/openDialog | Cancel old generation before admitting replacement | Abort old work and remove old frame/listeners; old completion cannot publish ready or old scope |
| Ready + approved openDialog | New server-approved dialog generation | Hide obsolete view; old scope is invalid locally, server still rechecks ACL |
| Any live state + dispose, including repeated dispose | Disposed permanently for that instance | Best-effort authorized current-lineage revoke; detach frame/listeners, abort requests, clear timers/object URLs/state; repeated call harmless, ACK not assumed |
| Ready + timely proactive fresh-auth renewal | Existing frame remains; staged HTTPS exchange creates lineage successor | Keep only same-principal/currently allowed draft and workflows; reauthorize calls/WS/media, no copied ticket or repeated mutation |
| Ready + backend unavailable before final exchange | Current authority only until its existing hard expiry | Explain deadline; no new credential from old bearer alone, no infinite renewal loop |
| Mounting/ready + expired | Terminal expired authority | Hide protected content, cancel pending work; new launch requires new authority/instance |
| Mounting/ready + revoked/disabled/role denial | Terminal denied authority | Hide content and drafts, abort private fetch; media/server lease teardown owned by frame/server |
| Late response/event after cancel/dispose/revoke | Remain at newer or terminal generation | Ignore response; no frame resurrection, UI data, renewal or privilege restoration |
| Network timeout during launch/exchange | Unknown result, failed local mount | No automatic new key/code/replay. Ask trusted backend to reconcile using D03/API contract |
| Reused code / concurrent exchange | Server one-use enforcement | SDK never treats its own boolean as replay protection; second attempt safely fails |
| Malformed/untrusted event | No state change | No raw error payload logging; instance remains protected |
| Verified peer with unsupported event major | Terminal compatibility error before ready | Remove frame/listeners and require compatible release; no downgrade/fallback |

Disposal cancels local observation, not necessarily an already committed server action. A timeout cannot prove that exchange or revoke did not occur. D03 1.0-accepted owns authoritative recovery: backend revokes the known launch/reference/jti and obtains confirmation before a fresh launch; unknown outcome remains closed. A permitted status lookup returns only state to the authenticated party, never a repeated code/bearer. Exact routes/errors belong to MB4-019/082; no exactly-once claim.

Protocol validation is conjunctive: exact event origin, source === this iframe's current window, admitted schema/version/type and matching per-generation/request nonce. The nonce is correlation, not authorization. Unknown fields/types are handled per reviewed schema; code never trusts a parent event to change membership, role or purpose.

### 5.1 Two-proof HTTPS renewal handoff

The canonical ADR's proactive renewal section is binding. This sequence resolves the initial D04-r1 omission: replacing/reloading a frame is appropriate for an explicit new mount/openDialog, but not a successful timely renewal of the same cabinet session.

| Step | Channel and proof | Required server/client result |
|---|---|---|
| Intent | Current iframe -> MessageBox same-origin HTTPS, memory bearer, credentials:omit | Bound intent selector; no credential in intent metadata; selector alone has no authority |
| Coordination | Frame -> exact parent postMessage, validated frame/source/version/nonce | Only non-authorizing selector/correlation, no bearer/code/assertion/user/tenant/role; no new public event name fixed here |
| Fresh external auth | Parent -> its own first-party backend HTTPS with external session + CSRF | Backend determines identity itself, verifies business policy and current external-session binding |
| Fresh launch | Trusted backend -> MessageBox authenticated server-to-server HTTPS | New assertion/jti/code under D03; same intent, lineage/principal/purpose, current scope intersection |
| Stage | Backend presents fresh code via authenticated HTTPS | Verify code possession and intent binding; persist code hash + authorized metadata only; no bearer yet, no expiry extension |
| Ready/finalize | Same iframe reads safe readiness then mutating HTTPS exchange with current bearer + selector | Require staged fresh-code AND current-session proof; atomically consume code once and install successor; bearer returned only through this response |
| Handover | Same frame updates memory authority, never iframe src/reload | Fence old callbacks, reconcile permissions; keep permitted draft, explicitly hand over call lease/workflow, never copy old ticket or replay command |
| Denial/loss/dispose | Backend/current frame authenticated revoke and local terminal cleanup | No unconfirmed success, no revival; D03 recovery/expiry, current logout covers whole lineage |

MB4-019 must express strict schemas and proof binding for intent/stage/readiness/final exchange; no route/method name or implemented library API is invented here. MB4-082 must implement one staged proof per bound code/intent, current-session authorization, the two-proof atomic consume and revocation/expiry races; MB4-013 owns transaction/generation/workflow fences. MB4-087 owns private coordination and first-party backend callback; MB4-089 proves real iframe behavior. Additional shared wiring remains serialized by the coordinator.

Staging is not a new refresh token and not a bypass for code possession: the trusted backend must have obtained and presented a fresh D03 code. The selector cannot stage, claim or disclose anything without the relevant independently authenticated actor. The final frame request must still be authorized by the exact predecessor session before its expiry; another session/user, even in the same tenant, cannot claim the successor. The MessageBox server never calls a URL supplied by the browser. A renewal code is restricted to the two-proof intent exchange; ordinary bootstrap/exchange must reject it. One active candidate per intent and one winner per predecessor generation prevent parallel renewal paths.

Required race proofs: two final exchanges -> one code consume; a stale selector cannot claim a later generation; code/intent expiry or revoked predecessor -> no successor; logout before/after staging/finalization also revokes pending code/successor; lost final response never repeats bearer; late response after dispose is ignored and best-effort revoke is not reported as ACK. During a known pre-finalize outage the still-valid old authority may continue only until hard expiry. Once finalization is uncertain, protected context closes until D03 recovery completes.

Required continuity proofs: same frame identity and DOM across successful renewal; same permitted draft survives; upload/call references require fresh server authorization without duplicate send/bind/transfer; WS/media authority uses explicit handover. Preserve D03's separate call polling 2s, lease renewal 5s, fallback server lease 15s and ticket TTL 30s; no promise of a 5-second hard revoke or uninterrupted physical sound. A principal/current-dialog permission change or hard expiry without successor cleans protected state instead of preserving it.

## 6. Compatibility, release and V3 migration

Planned first tuple: SDK 1.0.0 / HTTP route v1 / iframe event schema v1 / exact contracts revision recorded in release manifest. It is not a released or tested combination. MB4-019/082/083 must reconcile that target before MB4-087 freezes public exports.

| Input combination/change | Required outcome |
|---|---|
| Exact manifest tuple on a listed tested browser | Supported after MB4-087 evidence and MB4-089 real peer verification |
| Additive optional API/event field accepted by schema, recorded compatible revision | Accept within stated capability; never infer new privilege |
| SDK major unchanged but unlisted API/contracts/event tuple | Not claimed supported; explicit compatibility error for required mismatch |
| Event major unknown/missing or peer handshake lacks required version | Fail before ready; no blind parser coercion |
| Removal/rename/type change, new required argument or altered lifecycle | New SDK major, migration note and compatibility evidence |
| Additive compatible public capability | Minor release; method does not bypass scope |
| Fix preserving public contract | Patch release; new immutable archive/hash |
| HTTP breaking DTO | New route major or explicit migration ADR, per contracts rules |
| Security revocation independent of version | Current server ACL/integration revision wins; cached SDK never preserves access |

Build/release checklist for MB4-087: approved Docker/Make command -> exact dependency/toolchain manifest -> isolated archive extraction under project cache -> browser ESM/TypeScript consumer checks -> import graph and credential-surface inspection -> synthetic peer lifecycle/version tests -> local .tgz hash and release notes. The actual commands must exist and be read before use; D04 does not invent a make target.

Archive contents: package metadata with root export, built ESM and declarations, README including changelog/compatibility/migration, and required license notices. No .env, source credentials, session material, deployment config or untracked local state. Server/browser examples live at MB4-087's named docs paths; release manifest identifies their revision. Additional build/config wiring needs coordinator serialization in its owning task; this ADR does not silently add those files to MB4-087's scope.

V3 migration: preserve internal transport semantics and PHP reference; introduce the new package as a separate explicit API. Never present the old internal ApiClient as a drop-in public SDK or turn its constructor into an undocumented compatibility promise. Document consumer changes and mapping/launch migration. A legacy endpoint remains behind a reviewed compatibility path until explicit retirement approval; no current endpoint is removed by D04. No invented support window, no automatic upgrade, no old-version artifact rewrite.

## 7. Synthetic acceptance walkthroughs

All outcomes below are accepted document requirements, not product PASS.

| Scenario | Expected result and downstream proof |
|---|---|
| A's trusted backend maps session and launches full cabinet | D03 derives tenant A and membership; parent gets launch only; iframe gets cabinet-specific scoped authority; MB4-087 reference + MB4-089 |
| Same backend requests allowed dialog | Dialog-purpose frame preserves permitted full dialog actions; never cabinet/global authority; MB4-083/087/089 |
| Browser submits external_subject, user_id, tenant B, role admin | No trusted SDK input accepts authority; server derives A and rejects inconsistent/unauthorized request without B disclosure |
| A and B both use external subject "employee-1" | D03 integration/tenant/issuer namespace keeps mappings separate; no global subject singleton |
| Valid dialog bootstrap followed by cabinet request | No local scope escalation; trusted backend must request separately authorized cabinet launch |
| Two frames, a forged origin/source/version/nonce, late ready from first generation | Only matching active peer can progress; others ignored/failed as specified, no information leakage |
| Dispose twice during pending mount and later response | Local terminal state, no second frame, listeners or ready event |
| Revocation during openDialog/media request | Late response ignored; server denies new protected requests; frame clears content/Blob URLs. Already received bytes cannot be recalled |
| Timeout after possible exchange consumption, then repeated code | Unknown-result UI, no blind auto-retry; approved server reconciliation/new explicit launch only; one-use enforced on server |
| Timely fresh-auth renewal during draft/call | Same frame and permitted draft; HTTPS two-proof successor, explicit lease handover, no copied ticket/duplicate command/postMessage credential; runtime proof MB4-082/087/089 |
| Stale/foreign renewal selector, stage without fresh code, finalize without current proof | Deny without new authority; selector is not a capability; one current-generation winner only |
| Third-party cookies blocked | Required bearer flow works without cookie dependency or explains unsupported environment; never escalates via cabinet cookie |
| Registry credentials unavailable | Local packaging can be completed when tooling is ready; no external publication attempt |
| Security issue in a released archive | Record withdrawn version, use new immutable version, server revoke where needed; preserve evidence, no claim to erase delivered data |

## 8. INT-010 regression preservation

| V3 evidence | Decision and owner | Future verification |
|---|---|---|
| Embed credentials:omit | Preserve frame transport; SDK cannot fall back to cookie | MB4-083/087/089 inspect requests with a privileged cabinet cookie present |
| Bearer in closure/memory | Preserve inside iframe; no bearer transfer to parent or persistence | Archive/source inspection plus browser storage/message assertions |
| Current scope header | Preserve reviewed V4 scope/revision contract | Prior-scope request and late-response denial |
| Abort/revoke | Per-instance abort/generation fencing plus server revoke | Dispose/revoke during pending requests |
| Private Blob fetch | Keep authenticated private fetch, association/ACL checks, object URL cleanup | Denied cross-tenant media; revoke while download pending |
| Standalone cookie + CSRF | Preserve separate password login; no iframe authority substitution | Password and CSRF regression tests in server/web owners |
| PHP server session | Server authenticates external user itself | Sample/reference fixture reads trusted session, no browser principal |
| PHP allowed dialogs | Keep server business allowlist and MessageBox ACL intersection | Supplied foreign dialog denied before data/side effect |
| PHP CSRF | Retain CSRF protection for cookie-authenticated reference actions | Mutating reference request without valid CSRF denied |
| Existing internal TS client | Retain behavioral baseline; new explicit public API separately versioned | Compatibility/migration notes and runtime parity evidence |

## 9. Dependency reconciliation and bounded handoff

Final D03 1.0-accepted was read and all coordinator-provided hashes matched. The supervisor accepted D04-r1's direction subject to this reconciliation and a concrete HTTPS renewal handoff. §5.1 and the canonical ADR fulfill that condition. No owner signature is invented; no repeat owner confirmation is required for this delegated decision.

| Final predecessor artifact | Verified SHA-256 |
|---|---|
| prog/memory/decisions/0067-messagebox-sso-protocol.md | b9da49302f39473e0999c25a6dcdec6621696e7b6bfb474c9c1c23dee5ddd4c9 |
| prog/memory/plans/0067-messagebox-v4/decision-records/sso-protocol.md | 60e32978dbf565839db1b51606d9c3d4fe51c1fc87a27a19f64b750c265a48e5 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-005.json | a070ee046e81046aa81f7315a70ceaee901173461f712f705b18104168ddf095 |

| D03 item checked | D04 reconciliation |
|---|---|
| Identity namespace | Tenant-local existing user/one membership, tenant+integration+issuer+opaque subject; no JIT, email search or browser authority |
| Credentials/key/profile | RS256 signed launch with private key/server credential only backend; new cabinet jti/purpose/generation/external-session binding, separate legacy dialog profile |
| Purpose and bootstrap | Distinct cabinet/dialog, exact-origin binding via nonsecret launch reference/CSP, one-use fragment code cleared immediately, no postMessage secret |
| TTL and replay | Assertion <=300s/skew30s, cabinet code <=min(now+60,exp), bearer <=min(now+300,exp); legacy dialog min(now+900,exp); no refresh token, no replayed code |
| Renewal | One proactive cabinet renewal 30s before hard expiry, new external auth/assertion/jti/code, same-lineage successor and current scope intersection; concrete two-proof HTTPS handoff in §5.1 |
| Logout/revoke | Current-lineage revoke covers successor and pending code; backend logout modes, mapping/integration/tenant generation changes, no resurrection |
| Unknown outcome | Backend revoke known launch/reference/jti, confirmed recovery before explicit fresh launch; status never reissues code/bearer |
| Workflow/media | Preserve authorized draft without reload; calls need server reauth/lease handover, no business mutation replay; separate 2s/5s/15s/30s media timing, runtime proof pending |

Acceptance provenance: supervisor /root same-task followup on 2026-11-09 reviewed D04-r1 (ADR 6f4ec2c5af991a5f47a591777acf448fe6e6dcf2a7a965e88a53c988ac5e9650, record 5fff2aba4afb9d7dbccd517d5a1917cbca9e74611afbd5fe1d242345e3474dbd). The full prior bytes/report are retained in revisionHistory. No message ID was supplied; no claim the supervisor read final bytes before creation. The executor selected the staged exchange semantics to satisfy the requested correction. Exact wire/proof implementation and executable tests remain the owning consumers' work.

- MB4-009 receives browser ESM + self-contained declarations, bundle of approved pure schema runtime, no separate server SDK, local archive channel and required browser matrix. It selects actual pins/licenses/APIs; D04 does not claim them verified.
- MB4-087 receives the exact boundary, lifecycle/version matrix, V3 preservation and two reference flows. Package/root exports and seven named implementation paths remain its scope; additional shared wiring is coordinated separately.
- MB4-019/081/082/083 retain ownership of DTO/HTTP paths/errors/server behavior, including §5.1 proof-bound renewal wire and atomic stage/exchange. Exact signatures cannot be manufactured from the semantic tables here.
- MB4-089 supplies actual full/dialog iframe and browser interoperability evidence; synthetic SDK peer tests alone are not that evidence.
- Owner onboarding/publication/production gates remain pending without blocking local document preparation.

No tasks registry, dashboard, shared status/plan, rule, package, dependency, code, test or service is changed by MB4-006. Missing target Playbook files are reported. Requested model/effort is gpt-6-astra/ultra; actual runtime attestation is unavailable.
