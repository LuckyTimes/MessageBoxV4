# 0067. MessageBox browser SDK distribution — D04

- Status: Accepted — delegated technical acceptance.
- Date: 2026-11-09.
- Revision: D04-r2-accepted.
- Supersedes: D04-r1 prepared revision; full previous documents/report retained in execution result revisionHistory.
- Task: MB4-006; requirements FR-018, FR-025; audit INT-010, TARGET-005.
- Decision maker: supervisor /root accepted D04-r1 under delegated development authority, conditional on final D03 reconciliation and HTTPS renewal handoff; MB4-006 executor fulfilled those conditions. No direct owner acceptance of this revision is claimed.
- Authorization: [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md), owner instruction of 2026-11-09 and clarification «нужна возможность связывать потом будем».
- Required predecessor: [MB4-005 / D03](0067-messagebox-sso-protocol.md), final 1.0-accepted; both documents and report read, all three supplied SHA-256 values verified (appendix §9).
- Evidence appendix: [SDK decision record](../plans/0067-messagebox-v4/decision-records/sdk-distribution.md). The appendix implements this ADR; it is not a second independent decision.

## Context

- One platform contains isolated tenant workspaces. A future external system supplies its own trusted backend; a named vendor/IdP is not required to build the generic integration capability.
- V3 already has an internal TS transport client and a PHP reference. INT-010 requires preserving credential separation, scoped access, abort/revoke and private media. It does not establish a public server SDK.
- [Architecture rules](../../rules/architecture.md) allow only contracts as shared code, prohibit app-to-app imports and require an ADR for a new workspace package. [Contracts rules](../../rules/contracts.md) prohibit auth/transport in contracts.
- D03 owns issuer, identity namespace, purpose, token lifetimes, exchange/replay, renewal/logout and revoke. This ADR owns distribution and browser lifecycle; HTTP paths/DTO are owned by MB4-019/081/082/083.
- This task changes only the two named decision documents and its execution report. Package creation, build and runtime/browser acceptance belong to later tasks.

## Decision

Select one browser/embed SDK in `packages/messagebox-sdk/`, logical package name `@messagebox/browser-sdk`, with TypeScript source, browser ESM output and TypeScript declarations. The package name is a local technical choice; availability/ownership of a public registry namespace is not claimed. Do not add a server SDK package.

Deliver the first usable artifact as a local, versioned package archive inside `prog/.cache/messagebox-v4/MB4-087/release/`: `messagebox-browser-sdk-<semver>.tgz`, SHA-256, release manifest, and README containing changelog, compatibility table and migration instructions. Keep server/browser references in the two documentation files named by MB4-087. This is a private local handoff channel; public/private registry upload, CDN deployment and external publication remain separate owner-authorized release actions.

The archive exposes only its root browser entry (`.`) and corresponding declarations. No server entry, internal subpath exports, credential helper, application module, global singleton, Node runtime entry, CJS, UMD or framework binding. TypeScript declarations must resolve from the extracted archive without source-repository paths.

### Exact architecture exception and import graph

The exception permits only the new browser SDK workspace package; it does not grant a new import from either application into the SDK.

```text
external browser host -> @messagebox/browser-sdk -> public browser-safe @app/contracts schemas/types
apps/web -------------> public @app/contracts schemas/types
apps/api -------------> public @app/contracts schemas/types
external trusted backend -- approved HTTPS API --> apps/api
```

- SDK source may import the public `@app/contracts` entry only; no app, backend, filesystem, process, secret/config or provider imports.
- Contracts retain schemas/types only. They contain no fetch, DOM, crypto signing, credential storage, lifecycle state or authentication logic.
- Browser artifact bundles the required browser-safe contract validators and their approved runtime dependencies. It has no unresolved workspace/runtime imports. Public declarations are shipped self-contained. Tree-shaking alone is not security evidence: MB4-087 must inspect the final archive/import graph.
- Existing pure schema dependency (Zod) may be included only at the version verified by D09; this ADR selects no package pin or library API. No additional browser runtime dependency is required.
- D09 must select/verify a toolchain that emits browser ESM and usable declarations. D09/015/016 own any necessary manifest, workspace, lock and build wiring, serialized by the coordinator. If current tooling cannot meet this artifact contract, report the concrete gap before adding another package.
- App-to-app imports remain forbidden. Neither `apps/web` nor `apps/api` is authorized to import the SDK by this exception; frames use their own application implementation and pure shared schemas. No shared UI package is selected.

### Trust and public surface

Public browser operations are limited to `mount`, `openDialog`, `dispose` and `ready/error/expired/revoked` lifecycle notifications. Private frame/host coordination for proactive renewal carries only a non-authorizing selector and request correlation; MB4-019/082/087 must define its strict schema. These public names identify required capabilities; exact signatures and wire shapes must come from reviewed contracts. Browser inputs are a host-owned container, an exact configured MessageBox origin, approved purpose and opaque server-issued bootstrap material; dialog selection is only a request to the trusted backend. Browser identity/role/tenant claims never become authority.

Server integration is a documented HTTPS API plus reference flow: authenticate the external session, resolve approved mapping, request cabinet or dialog launch, and revoke. Integration token/private key and assertion generation stay on the trusted server. The parent receives at most short-lived launch material, never a bearer or integration credential. The frame holds its scoped bearer in memory, uses `credentials:omit`, clears launch URL material immediately and never falls back to a cabinet cookie. D03 1.0-accepted defines an initial nonsecret launch reference for exact-origin CSP and a one-use code in the fragment, cleared immediately; code is never sent through postMessage. Cabinet assertion <=300 seconds, code <=min(issued_at+60, assertion exp), session <=min(exchange_now+300, assertion exp), no refresh token. Legacy dialog retains its separate profile and min(exchange_now+900, assertion exp), not a guaranteed 15-minute session.

Cabinet and dialog are separate purposes. A dialog launch cannot become cabinet navigation by changing parameters or SDK methods. The server enforces current tenant/membership, role, resource ownership, session/dialog/history ACL and integration scope on every protected action and after asynchronous boundaries. Mapping changes remain server-only.

For postMessage use exact targetOrigin, source identity of that instance's frame, schema/version/type and generation/request nonce validation. Events carry lifecycle status, a safe correlated error identifier or the non-authorizing renewal selector/correlation defined below; no credentials, launch codes, message text, arbitrary raw responses or tenant identity payloads. Invalid unrelated messages are ignored; a trusted peer with incompatible schema fails the mount safely.

### Proactive renewal without frame reload

D03 permits one fresh-auth cabinet renewal 30 seconds before hard expiry, using a new assertion/jti/code, the same server-owned session lineage and current permission intersection. Successful renewal is distinct from mount/openDialog replacement: retain the existing frame and allowed in-memory draft/workflow state; do not reload it or transfer a bearer/code through postMessage.

Use a staged HTTPS exchange requiring BOTH independent proofs: fresh external-backend authorization AND the still-valid current MessageBox session. This is a semantic contract obligation for MB4-019/082, not an existing endpoint or an implementation claim:

1. The current frame uses its in-memory bearer, credentials:omit and same-origin HTTPS to create one renewal intent. MessageBox binds a non-authorizing selector to the exact current session/lineage, generation, tenant/user/membership/integration, external-session reference, purpose, current scope revision, parent origin and frame correlation. A selector alone cannot authorize staging, exchange, lookup of protected data or session issuance.
2. The frame sends only that selector and admitted request correlation to its exact parent origin. The SDK validates origin/source/schema/version/nonce, then calls the integrator's own first-party HTTPS backend with its authenticated external session and CSRF protection. Browser identity/tenant/role hints remain untrusted; no caller-supplied callback URL is introduced.
3. The trusted backend reauthenticates its current external session and authorizes the intent using the D03 server credential and a fresh signed assertion/new jti. MessageBox verifies the selector's server-owned binding against that independently derived principal/external-session/purpose. It issues a fresh replacement launch/code bound to the intent and current lineage; a different principal or independent launch cannot claim it.
4. The backend presents that fresh code over authenticated server-to-server HTTPS to stage its possession proof for this intent. Persist only the existing code hash and authorization/binding metadata, never plaintext code. Staging does not consume or return a bearer, extend expiry or bypass replay checks. The frame/browser never receives this renewal code. Retry and unknown staging outcomes use authenticated status/revoke under D03, not blind reissuance.
5. The same frame obtains only readiness/error state by bounded, current-session-authenticated same-origin HTTPS reads, then performs one mutating same-origin HTTPS final exchange with its still-valid current bearer and intent selector. This endpoint combines the staged fresh-code proof with current-session proof; atomically consumes that exact code once, rechecks all generations/revocation/scope/expiry and installs the lineage successor. It generates and returns the new bearer only in this HTTPS response to that frame, with no-store and memory-only handling. A status read never returns code/bearer. There is no exchange without both proofs.
6. The frame swaps the bearer in memory without replacing the DOM, advances credential generation and ignores obsolete callbacks. Under D13/082 fences, it reconciles the authoritative permitted snapshot and explicitly reauthorizes API/WS/media workflow references; an allowed call requires lease/transport handover, not a copied ticket or repeated business command. Current logout/revoke covers successor and pending code. Each old/new bearer keeps its own D03 hard expiry.

Intent/staged-code validity is bounded by the current session hard expiry, replacement code/assertion expiry and current authority revisions; a late finalize denies rather than resurrecting expired/disposed/revoked context. Only one current intent/finalization can win per session generation. A renewal code is exclusively bound to its intent and the two-proof final exchange; ordinary bootstrap/exchange routes must reject it. One active candidate code is allowed per intent; any authorized replacement invalidates the previous candidate before another can win. Live predecessor activity may continue before hard expiry during a known pre-exchange backend outage; denial, changed principal/current-dialog rights or an uncertain final exchange closes protected context. Lost exchange response follows D03: authenticated backend revokes the known replacement launch/reference/jti, confirms revocation, then permits an explicit fresh launch; never reissue the consumed code or bearer.

Dispose remains immediately terminal locally and initiates best-effort current-lineage revoke via the authorized frame HTTPS path or authenticated integration backend; lack of ACK is not successful revocation. A disposed instance never applies a late successor. Hard expiry/revoke ends protected workflow and clears draft/media; only timely successful same-principal/allowed-scope renewal preserves them. This protocol requires no third-party cookie and makes no guarantee of physically uninterrupted audio before actual tests.

### Compatibility and release

Four versions are recorded separately: SDK semver, HTTP route major, contracts revision, and iframe event schema major. First planned public-contract baseline is SDK 1.0.0 with HTTP v1 and event schema v1, contingent on MB4-019/082/083 contract review and MB4-087 evidence. This is a target pair, not a tested version or existing release.

- Breaking exports/types, removed lifecycle semantics or changed security assumptions require SDK major and migration notes; compatible additions use minor; fixes preserving the contract use patch.
- HTTP breaking changes require a new route major or explicit ADR migration path per contracts rules. Event breaking changes require a new event schema major; no silent coercion or fallback. Contracts changes use the same compatibility discipline and are pinned to exact revision in the release manifest.
- Consumers pin an exact archive version/hash. The first release supports only its recorded tuple; there is no promise that every API v1, every contract revision or a future minor SDK works without its compatibility evidence.
- Unsupported/missing peer version fails closed before ready; no bearer/cookie fallback. A manifest-marked compatible additive peer may be accepted after schema validation. Capability additions do not create new authority.
- No support duration is invented. Deprecation is a release decision with affected versions, replacement, migration notes, parity evidence and explicit withdrawal approval. Already delivered bytes cannot be remotely erased.

Development packaging owner: the MB4-087 implementer, with coordinator review of archive/manifest and verification evidence. External release owner: the project owner or an explicitly named delegate; no such upload is authorized here. A defective archive is marked withdrawn in the release record, preserved for provenance, replaced with a new version, and existing consumers are directed to a verified version. Never overwrite an existing version/hash. Security revocation uses the server's integration/session controls; SDK disposal alone does not revoke a server credential.

## Alternatives considered

- Standalone unversioned script or an artifact hidden in `apps/web` — rejected: mixes application deployment with external consumer compatibility and does not satisfy the named MB4-087 deliverable. A versioned standalone script could work but adds another packaging surface without an identified consumer need.
- Browser plus Node/PHP server SDK packages — rejected for now: no concrete server language/runtime consumer is named, HTTPS reference flows satisfy the requested generic capability, and additional packages multiply credential and version maintenance.
- Move transport/auth into contracts or export server helpers from one common SDK — rejected: violates schema-only boundary and risks credentials in browser bundles.

## Consequences

- Positive: narrow browser artifact, explicit trust separation, two documented launch purposes and local reviewable distribution without registry credentials.
- Cost: ESM bundle/declaration packaging and compatibility evidence must be delivered by approved tooling; browser support is a test requirement until evidence exists.
- Runtime targets: current stable Chromium, Firefox and Safari releases at acceptance time, in normal and third-party-cookie-blocked modes, with exact tested versions recorded by MB4-087/089. No numerical browser range or current support PASS is claimed. External server language is unrestricted by the HTTPS contract; PHP reference is required, not a certified PHP SDK.
- Follow-ups: MB4-009 verifies dependencies/tooling; MB4-019/081/082/083 define contracts/server enforcement; MB4-087 builds/tests/packages and preserves V3 reference semantics; MB4-089 checks actual iframe interoperability. These are downstream gates, not added dependencies of MB4-006.
- Acceptance: D03 1.0-accepted consumed with all three exact hashes; supervisor review conditions fulfilled by the staged HTTPS renewal semantics above. MB4-019/082/013 still own exact DTO/routes/atomicity and executable proofs. Real partner onboarding, package publication, runtime compatibility and product security acceptance remain separate.

## Acceptance provenance

On 2026-11-09 supervisor /root reviewed D04-r1 and stated: «принимаю supervisor narrow browser ESM SDK + self-contained declarations, local versioned tgz/hash, server HTTPS/PHP reference, no app imports SDK/no browser secrets». The same-task instruction required exact final D03 reconciliation and a concrete HTTPS renewal handoff preserving draft/call continuity without postMessage secrets. Those conditions are recorded in D04-r2-accepted and appendix §9. No transport message ID was supplied. The supervisor is not claimed to have read final bytes before their creation; the specific handoff detail was selected by this executor under that correction scope. Owner signature is absent and is not a new confirmation gate. D04-r1 hashes and full bytes remain in the execution report. No runtime acceptance or package publication is inferred.
