# D03 evidence record — SSO protocol

- Task: MB4-005
- Status: accepted_delegated_technical
- Version: 1.0-accepted
- Date: 2026-11-09
- Canonical decision: [0067-messagebox-sso-protocol.md](../../../decisions/0067-messagebox-sso-protocol.md)
- Canonical SHA256: b9da49302f39473e0999c25a6dcdec6621696e7b6bfb474c9c1c23dee5ddd4c9
- Decision authority: delegated technical acceptance by supervisor /root after prepared-revision review and fulfillment of correction + final dependency conditions, under [owner execution brief](../execution-run/brief.md).
- Owner signature for this exact revision: none.
- Actual execution: hostname vladimir-CompName; cwd /home/vladimir/Documents/MessageBoxV4+; direct SSH taskstree-local, /bin/sh, login=false.
- Requested model: gpt-6-astra / ultra; runtime model attestation unavailable.
- No product implementation or live integration performed by this document task.

## 1. Inputs and dependency gate

| Input | Revision/evidence | Acceptance |
|---|---|---|
| Owner integration requirement | «нужна возможность связывать потом будем» in execution brief | Capability now, concrete system later; no IdP-name blocker |
| [Task MB4-005](../tasks/MB4-005.md) | Own taskfile and registry row read; FR-002/017/018, INT-003/005/010 preserved | Historical planning-only restrictions superseded by execution brief; named two-document scope retained |
| D01 / MB4-003 | Accepted D01-r2 ADR/evidence/result; exact pins below | Three final hashes matched, server-derived tenant/scoped repos/RLS/non-DB fences consumed |
| D02 / MB4-004 | Accepted MB4-004-r4 ADR/evidence/result; exact pins below | Three final hashes matched; tenant-local identity/roles/grants/purpose/reset boundaries consumed |
| D02 communicated choice | Supervisor and MB4-004: tenant=organization1:1, tenant-local users, unique tenant+normalized email, one membership/account, owner grant over tenant-admin, last-owner fence | Now confirmed by exact Accepted D02; still not an owner-signed implementation detail |
| [Source audit](../audit/04-integration-security.md) | V3 c5148946340d06c9549ea3a539daab723c88fad5, static audit | Source files not re-read; no live state, real credentials or runtime verification |
| [Architecture](../architecture.md) §3–5 | Server tenant principal, signed launch, transaction fence and iframe proposal | Input to choice, not accepted runtime contract |
| D13 / MB4-013 | Later ownership/fence design | Consumer implementation must use its exact accepted contract; this is not an invented new DAG edge |

Historical source audit risk paragraph calls 900 seconds a code lifetime. The precise INT-006 and architecture §5 distinguish code <=60 seconds from session <=min(now+900, JWT exp); D03 uses that precise baseline and does not advertise a 15-minute guaranteed session.

Exact input file hashes are captured in [execution result](../execution-run/results/MB4-005.json). Initial preparation waited for exact D01/D02 and is preserved in revisionHistory of the result. Same-task finalization read final ADR/evidence and selected report status/check/hash fields; all six handoff hashes matched. Authority comes from actual delegated supervisor acceptance with fulfilled conditions, not from Markdown checks.

## 2. Chosen parameters and setup readiness

Canonical sections 1–5 govern semantics; this record is not a second protocol.

| Item | Choice | Evidence level |
|---|---|---|
| Capability | Versioned RS256 signed launch, legacy dialog retained, independent cabinet purpose | Delegated design, no running API |
| Real external system / owner backend | To be configured later; adapter must authenticate current external user server-side | Operationally unconfigured |
| issuer / audience | Exact configured issuer; separate purpose audiences; none preset | Fail closed until present |
| Key / algorithm | Pinned trusted RSA>=2048, RS256 only; no JWT-supplied key URLs | Audit legacy + selected cabinet policy |
| Provisioning | Explicit existing-user mapping; no JIT/email matching | Mandatory |
| Namespace | tenant+integration+issuer+sub; sub opaque | Mandatory |
| Local email | tenant+lower(email), same pinned PostgreSQL collation for write/lookup/uniqueness; no provider alias/dot/plus collapsing | Accepted D02 cardinality + D03 normalization policy |
| Assertion / skew | <=300 seconds / 30 seconds | Legacy baseline retained |
| Replay | Cabinet jti atomic consume; tombstone until exp+30; legacy code replay preserved, JWT single-use not claimed | New cabinet strengthening |
| Code | <=60 seconds and for cabinet <=assertion exp; one consuming exchange | Mandatory |
| Session | Dialog min(now+900,exp), cabinet min(now+300,exp) | Explicit separate profiles |
| Renewal | Fresh external auth + new assertion/code; no refresh token | Chosen |
| Logout | Backchannel with committed ACK or explicit bounded-session mode <=300-second residual window | Unset mode denies activation |
| Credential storage | Browser bearer only in memory; server hashes codes/bearers/service secret | Mandatory |
| Integration state | disabled initially; empty origins/keys/purposes deny | Allows build before real-system connection |

Connecting operator must supply tenant, accountable backend, issuer, audiences, public keys/key IDs, exact origins, allowed purpose, approved local mappings, external-session reference and logout mode. Secret material travels through secret storage, not this record. Operator must demonstrate backend external authentication and negative/revoke/browser behavior before production connection. Those runtime gates remain open; no need to name a commercial IdP to implement this capability.

## 3. Three sequences

### 3.1 Local login, restore and logout

| Step | Trusted actor / boundary | Principal and credential | Time / outcome |
|---|---|---|---|
| Select workspace | Browser expresses intent, identity service resolves configured tenant | No authority from selector/email | Missing/ambiguous selector gives safe selection/error |
| Submit password | Identity service validates selected tenant, normalized email, password, throttling and CSRF | Tenant-local user, one membership; unknown/disabled deny | Preserve 15 attempts/15min IP+email, add tenant bucket only without bypass |
| Issue login | Auth server atomically captures active tenant/user authority | Hash mb_session server-side; HttpOnly cookie; session tied to one tenant | 12-hour max, Secure on production HTTPS, SameSite=Lax |
| Restore/request | Server resolves cookie and rechecks current membership/tenant/session revision | Local cookie+CSRF for mutations | Never restores across tenant or after revoke/reset |
| Change workspace | User starts another independently validated login | New tenant-local principal; no shared global identity/switch privilege | Clear old protected context; failed new login gives no cross-tenant fallback |
| Current logout | Current authenticated session, CSRF | Revoke that session and descendants | Commit fence; clear UI/drafts/media/subscriptions |
| Revoke-all/reset | Authorized principal or D02-authorized credential mutation; no self-service recovery/invite added | All sessions/codes of this tenant-local account | No automatic session resurrection; same email in B unaffected |

0 membership = deny. 1 valid membership = normal. More than 1 for one account = integrity error and deny. Unqualified legacy login uses only the migration-pinned legacy tenant; not first matching email.

### 3.2 Existing RS256 single-dialog launch

| Step | Trusted actor / boundary | Principal and credential | Time / outcome |
|---|---|---|---|
| External login | Integration backend, not parent JavaScript | Backend authenticates its external user | Revalidates own session and dialog business permission |
| Launch | Backend sends integration credential + RS256 assertion + allowed dialog/origin | MessageBox derives tenant and existing mapped user; role/current/history/send ACL intersection | iss/aud/sub/iat/exp, key, <=300s/skew30; no JIT |
| Bootstrap | Browser receives only scoped single-use code | Bound dialog/user/tenant/integration/origin/scope | Code <=60s; GET/HEAD do not consume |
| Exchange | MessageBox atomically consumes code and checks current generations | Dedicated dialog bearer | Session min(now+900,assertion exp) |
| Requests | Frame uses credentials:omit and in-memory bearer | Dialog-only method/resource allowlist + live ACL | Admin cookie and global routes do not upgrade scope |
| Expire/revoke | Server authority or frame lifecycle | Descendant requests/tickets/calls stop | New launch required; no silent cookie fallback |

Legacy wire behavior remains a separate compatibility profile. Mandatory jti/new cabinet claims are not silently inserted into existing assertions. Existing TS transport and PHP sample remain references, not proof of a ready external SDK.

### 3.3 New full-cabinet SSO

| Step | Trusted actor / boundary | Principal and credential | Time / outcome |
|---|---|---|---|
| Request intent | Parent asks its backend to open cabinet | Browser cannot choose tenant/user/role as authority | Backend authenticates current external session |
| Assert | Backend chooses configured integration/purpose/origin | Signed issuer/sub/audience/time/jti/purpose/integration-generation/external-session binding; private key stays backend | Fresh <=300s assertion |
| Launch | MessageBox checks complete enabled config, service credential, signature/replay and mapping | Exactly one tenant-local mapped user and current local permissions | Consume jti + create code atomically |
| Deliver/bootstrap | Parent receives short code; frame target is configured MessageBox origin | Code bound to original purpose/origin and authority generations | <=min(now+60,exp), no-store/no-referrer, remove code URL immediately |
| Exchange | MessageBox rechecks state and consumes code once | Cabinet bearer tied to tenant/user/membership/integration/origin/external-session | <=min(now+300,exp) |
| Use | Frame sends bearer in authenticated requests, not ambient cookie | Local role/ACL still applies to every content/tenant-admin action | No platform access; no dialog token upgrade |
| Renew | Backend starts fresh-auth renewal before expiry; new jti/launch/exchange | Same-principal lineage successor, scope intersection; explicit reauthorization of draft/call workflow | Hard expiry unchanged; current logout revokes successor too |
| Logout | Authenticated current-session revoke or backend external-session revoke | Scope from canonical trigger table | Commit ACK; otherwise bounded expiry with visible pending state |

A frame fetch Origin usually identifies MessageBox, so it does not itself prove the parent origin. Binding includes configured launch origin plus CSP/exchange policy; exact browser proof is reviewed in MB4-019/087. Browser tests with disabled third-party cookies remain NOT RUN.

## 4. Mapping A/B and malformed input matrix

All rows are decision_reviewed for this accepted document revision; runtime pending MB4-019/026/081/082.

| Scenario | Result / reason | Canonical point |
|---|---|---|
| A/I1/issuerX/sub7 maps enabled A:user1 | Principal A:user1, never B | §2 |
| B/I2/issuerX/sub7 maps B:user9 | Separate identity despite same issuer/sub/email | §2 |
| A/I3/issuerX/sub7 maps another A user | Separate integration namespace; I1 cannot select I3 | §2 |
| Mapping absent/disabled or points to B | Deny; no email fallback, JIT or existence disclosure | §2 |
| User/membership disabled, tenant suspended | Deny at launch/exchange/use/renewal | §2, §6 |
| Correct signature but roles/admin/groups/tenant/user claims | Reject privileged external claims; no elevation | §3 |
| Wrong iss/aud/purpose, swapped dialog/cabinet audience | Reject exact configured profile mismatch | §3–4 |
| none/HS256, unknown key, remote key URL, wrong signature | Reject, no remote key fetch or algorithm fallback | §3 |
| Invalid exp/iat/nbf/type/duplicate key | Reject; skew never extends session hard expiry | §3, §5 |
| Duplicate jti, even different purpose/key | Reject issuance; namespace does not grant second launch | §3 |
| Dialog credential + valid admin cookie + cabinet/admin/global endpoint | Deny, credentials:omit, no cookie fallback | §4 |
| Cabinet bearer with browser-selected tenant B | Deny tenant mismatch; no change of session principal | §2, §4 |

## 5. State machines and concurrency outcomes

| Object | States / transitions | Non-revival rule |
|---|---|---|
| Integration | disabled -> configured/enabled -> disabled/rotated | Every authority change increments revision; old credentials never become valid on enable |
| Mapping | absent -> explicit enabled -> disabled/deleted/repointed | Repoint changes generation; old principal is not reassigned by editing one row |
| Assertion jti | unused -> consumed | One atomic launch; tombstone expiry cannot validate an otherwise expired assertion |
| Code | issued -> consumed OR expired OR revoked | Terminal; a consumed code never issues a second session |
| Session | active -> expired OR revoked | No refresh to active; fresh launch creates distinct session |
| External-session revocation | live -> revoked generation | New assertions for a revoked external-session reference rejected; integration must use a new reference for a new login |

The last row prevents a delayed in-flight valid assertion from resurrecting a just-logged-out external session. Its hashed revocation tombstone remains for the current integration generation; cleanup requires a changed integration generation and completion of all old credential acceptance windows. No raw identity log is required. Canonical §6 owns this rule; D10/081/082 define bounded resource handling without forgetting live revocations.

| Race / loss | Required linearization | Consumer evidence |
|---|---|---|
| Two exchanges, same fresh code | At most one consumed transition/session; other denied; valid no-revoke baseline gives exactly one success | MB4-082 race tests |
| Issuance commits, then revoke | Revoke includes newly issued session/code and current generation; subsequent use denied | MB4-013/082 |
| Revoke commits, then exchange/renewal | Issuance sees newer authority or tombstone and denies | MB4-013/081/082 |
| Disable -> enable while old code in flight | Old mapping/integration generation remains invalid | MB4-081/082 |
| Renewal continuity | Before-expiry fresh authentication; atomic same-principal lineage successor, current scope intersection, no repeated business commands | MB4-082/SDK/browser draft/upload/call tests |
| Lost exchange response | No blind exchange replay; backend revokes known launch reference/jti, confirms, then fresh launch | MB4-006/082 |
| Lost launch response | Backend knows its jti; authenticated outcome/revoke uses that reference, never reissues bearer | MB4-006/082 |
| Unknown revoke outcome | Idempotent retry; UI remains closed, no confirmed logout claim; hard expiry bounds residue | MB4-082 |
| Dispose while exchange completes | Client lifecycle generation ignores late result; best-effort revoke and server TTL remain | MB4-006/082/browser tasks |

HTTP precheck alone is insufficient. D13 supplies shared transaction/lock/revision contract and transport/worker fences. This record asserts required outcomes, not an implemented locking algorithm.

## 6. Revoke propagation and fault handling

Canonical §6 specifies every initiator and credential scope; below is the evidence obligation shared by all triggers.

| Surface | Required effect | Limit / evidence |
|---|---|---|
| HTTP / exchange / renew | Old generation denied after committed revoke | Transaction/race tests pending |
| WS / subscriptions | Close old subscription, deny reconnect and refresh | Revocation delivery and stale cursor tests pending |
| Media / Range / tickets | New reads/tickets denied; direct stop and current-auth/hard-expiry checks; fallback expiry follows last authorized lease | Preserve D05 call polling2s / renewal5s / fallback server lease15s / one-use ticket30s; 5s is not hard-revoke. D05/D10 bound and transport fault proof pending |
| Calls / microphone | Stop server call authority and client recording; late frames ignored | Real physical audio not tested |
| Browser data | Clear drafts/cache/protected UI/Blob URLs; ignore old generation responses | Browser tests pending |
| Already delivered bytes | Cannot retract receiver copies | No claim of destructive remote erasure |

| Failure | Browser/backend action | Retry policy |
|---|---|---|
| invalid/forbidden/disabled/ambiguous | Closed UI; generic class; no B identifiers or credential bodies | Correct configuration/mapping; no automatic privilege fallback |
| expired/revoked | Cleanup, explain session ended | Explicit fresh external login/launch; no old bearer refresh |
| external backend unavailable | Explain unavailability; no new launch; locally valid existing credential only until hard expiry | Bounded user-driven retry; no login loop |
| third-party cookies blocked | Bearer bootstrap remains intended path | If unsupported, explicit new first-party launch preserving tenant/purpose |
| wrong parent origin | Reject frame/exchange; no permissive CORS fallback | Fix explicit allowlist |
| tab close / request abort | Clear local state; server action may have committed | Best-effort revoke, backend confirmation/expiry; no promise of cancellation |
| backchannel timeout | Show revoke pending; persist authenticated retry at integration backend | Same event ID; ACK only after committed authority change |

External logout modes are mutually explicit configuration choices. Backchannel is preferred for prompt withdrawal; bounded-session is a supported initial capability with <=300-second residual window and fresh external-auth requirement for every new launch. Absence of a live external system blocks operational certification, not this protocol design.

## 7. Acceptance and audit traceability

All decision rows: decision_reviewed, accepted as delegated technical policy after exact D01/D02 and the media correction. Runtime evidence for every row is NOT RUN; document acceptance does not certify product behavior.

| Required case / audit | Decision evidence | Implementation verifier |
|---|---|---|
| Valid mapped cabinet A:user | §3.3, §4; ADR §1–5 | MB4-019/082 |
| Local login/restore/logout; 0/1/>1 membership; email A/B | §3.1; ADR §2, §5–6 | MB4-026; INT-003 |
| Unknown/disabled/cross-tenant mappings; same sub across integrations | §4; ADR §2 | MB4-081/082; INT-005 |
| Algorithm/key/claims/time negative cases | §2, §4; ADR §3 | MB4-019/081/082; INT-005 |
| Dialog code/token to cabinet/admin/global including cookie | §3.2, §4; ADR §4 | MB4-019/082 and dialog regression |
| Duplicate exchange/expiry/lost response | §5; ADR §3, §5 | MB4-082 |
| Exchange/renew vs disable/revoke/suspend | §5–6; ADR §6 | MB4-013/081/082 |
| Current/logout-all/reset/external logout/key rotation | §3.1, §6; ADR §6 trigger table | MB4-026/081/082; INT-003 |
| External outage/third-party cookies/dispose/late result | §6; ADR §7 | MB4-006/082/087/browser tasks |
| Integration API/SDK, server identity/secrets and errors | §3.2–3.3, §6, §8; ADR §1–7 | MB4-006/019/081/082; INT-010 |

INT-003 covers preserved hashed cookie/CSRF/12h/password/throttling, tenant-qualified login and distinct reset/revoke scopes. INT-005 covers explicit existing-user mapping, exact RSA/RS256/claims/time rules, namespace and negative matrix. INT-010 covers private server authentication/keys, memory bearer with credentials:omit/private Blob/abort/revoke, compatibility references and safe unknown-outcome guidance. These are concrete document links, not statements that source runtime passed.

## 8. Consumer handoff and unresolved gates

| Consumer | Binding input | Still its responsibility |
|---|---|---|
| MB4-006 | Trusted backend/browser split, fresh launch/revoke/renew, safe lifecycle and errors | SDK deliverable/language/distribution and versioning |
| MB4-019 | Semantic claims/profile/purpose, TTL/replay/outcome and no cross-mode credentials | Exact DTO/route/status/error names, size limits, strict schemas, OpenAPI/compatibility |
| MB4-026 | Tenant-local email/one membership, preserved local cookie/CSRF, revoke-all/reset policy | Local auth implementation and fixtures |
| MB4-081 | Disabled config, namespace/mapping administration, keys/revisions/revoke | CRUD, secret storage, mapping permissions and admin API |
| MB4-082 | Cabinet launch/exchange/revoke, state/race/lifetime/renewal, external-session tombstones | Implementation, D13 fences, unit/integration/race proof |

Technical document acceptance complete: finalized D01-r2 and D02 MB4-004-r4 consumed, all six SHA256 matched; supervisor review conditions fulfilled. Pending implementation: D13 fence contract, MB4-019 wire contract, browser policy and automated evidence. Pending operational connection: real backend/issuer/audiences/keys/origins/mappings/logout-mode verification. Pending separate owner operational gates: live provider/production integration, migration/cutover. None is fabricated as DONE.

Only the two named documents and execution-run/results/MB4-005.json are changed. Shared task registry/dashboard/status/plan are coordinator-owned. No source mutation, commit, runtime build, product test, migration or production action was executed.

## 9. Final acceptance, correction and exact inputs

Same-task finalization 1.0-accepted fulfills supervisor /root review conditions. The previous 5-second media lease bound was incorrect: D05 distinguishes call polling2s, renewal5s, fallback serverlease15s and ticket30s. Direct stop, current-authority checks and auth hard expiry remain independent; no instant/5-second guarantee is claimed. Runtime fallback proof is still required by D05/D10 and media consumers.

The final D01/D02 revisions and actual delegated acceptance are consumed; no owner signature invented. The previous 0.1-prepared documents/report are preserved verbatim with hashes in the result revisionHistory. Current implementation/product status remains NOT RUN.

| Final predecessor artifact | SHA256 verified |
|---|---|
| prog/memory/decisions/0067-messagebox-tenant-isolation-design.md | 49072160d7b98619e37627b81dba8a28a9617501f7d4fcb2e2bdfce7dee1a110 |
| prog/memory/plans/0067-messagebox-v4/decision-records/tenant-isolation-design.md | 4ee9405e985d3f2d27a4fb291763f06aa26296f924cf5d3332831a6bfe644753 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-003.json | 398a02cc5ea3abde3fbe3f29b5984e9c3cf217faee214f3a048ca6300a226d2d |
| prog/memory/decisions/0067-messagebox-role-scope.md | 383bf5362f963bcecd4424a7a24ea6acb8ac69f8838d17a23530f8056cd87da0 |
| prog/memory/plans/0067-messagebox-v4/decision-records/role-scope.md | 0ceedf568586e599b30a2a9711d6d83713bb9c129900b90713c88078d708a29b |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-004.json | a580e1f097a01130f8483b323e9d6991bf48402ec6d8df0b27fcbd6d253746df |
