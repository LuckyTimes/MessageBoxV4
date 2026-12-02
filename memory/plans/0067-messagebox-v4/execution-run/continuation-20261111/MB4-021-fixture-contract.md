# MB4-021 precise fixture contract — review revision 1

Host/cwd: vladimir-CompName:/home/vladimir/Documents/MessageBoxV4+. SSH taskstree-local only, /bin/sh login=false. This revision is a document proposal under MB4-021-next.md. Source/runtime remain frozen pending supervisor review and release.

## Accepted inputs and correction to earlier proposal
- D10-r3 record SHA256 70cfc484429a0b6fbfe2f12e4eaae1ad0529a0b5d664938b1c2240858b9cbdbb; ADR 6ca2523291ee478fc7785c5aa421f63940f3c5c580a5a61a9782202f031bdc3b. Record section8 line169 fixes clock 2026-01-01T00:00:00.000Z and seed MB4-D10-1. D10-08 requires explicit seed/inventory and D10-11 describes replay inputs.
- D05-r3 ADR 938e58a5e558975ac5b3a6e69ef1cc2f225bca31340b651f034c81593ae3f553; record 68fe2f79b07c4e008b08495bfe7827f53d6ab05293d65e7c0c00e9bbdd7d80c4. The historical Proposed heading is superseded by its final Accepted D05-r3 appendix.
- D03 1.0-accepted ADR b9da49302f39473e0999c25a6dcdec6621696e7b6bfb474c9c1c23dee5ddd4c9; record 60e32978dbf565839db1b51606d9c3d4fe51c1fc87a27a19f64b750c265a48e5.
- D04-r2 ADR 413a0167ca67add7b860366eb16532ab11a41a07bf36ab9b014c3dc4489125ce; record 397692fc9ea15148174ad73a10e17016ce5bbab3bc5b6984512ffd397cee9ad7.
- D02 role-scope record 0ceedf568586e599b30a2a9711d6d83713bb9c129900b90713c88078d708a29b; existing fixture owner label stays synthetic and is not a new role or implicit content authority.

Crucial reconciliation: D10 section8 line189 explicitly says SSE is not selected by D05; record not_selected_by_D05 and exercise WSS/media. Therefore the earlier proposal's “Browser/SSE/media gap” must NOT result in an SSE/EventSource implementation. This milestone supplies transport-neutral deterministic invalidation inputs for future WSS/Centrifugo tests. Actual WSS, broker, wire frames, polling and ACL remain MB4-053/079 and owning product tasks. No SSE result will be counted as tested or as an unexplained blocker.

## Runner fixture mode and seed admission
Existing production/context/UI modes remain unchanged. An opt-in fixture-manifest member:
fixtureHarness = { version: "mb4-fixture-inputs-v1", seed: "MB4-D10-1", clockOrigin: "2026-01-01T00:00:00.000Z" }
selects this milestone. The run ID comes from the already validated final segment of MB4_RUN_DIR; it is not a token/credential. Unknown version, missing/wrong seed or clock, and fixture mode with any file except apps/web/test/browser/messagebox-harness.spec.ts fail before browser inventory/launch or network I/O. Browser admission filesystem reads may precede this check; no child launch may.

The existing prepare target creates the synthetic manifest. A documented project-local jq operation adds this reviewed member to that run manifest after preparation, without editing Make/Compose or forwarding arbitrary environment variables. Browser runner derives MB4_FIXTURE_MODE, MESSAGEBOX_REALTIME_SEED, MB4_FIXTURE_RUN_ID and MB4_FIXTURE_CLOCK from this member, overwriting inherited values; when absent, clear these fixture-only variables. Missing seed is never defaulted in fixture mode. The historical task name MESSAGEBOX_REALTIME_SEED is harness metadata, not a product configuration key.

Select only the describe block named "synthetic transport fixture inputs" using identical --grep for inventory and execution. Legacy selected mode excludes that block; no test.skip. No zero-case success. Existing source fixture context/specs are not rerun merely to validate this additive mode.

Manifest/summary retain fixture descriptor, selected names, media digest/length, seed/clock and run identity. Capture before/after hashes for browser runner, fixture module, selected spec and Playwright config in addition to existing source inputs; any captured drift fails. This closes the currently observed absence of fixture helper/config in the browser fingerprint list within the already approved runner path.

## Browser helper API
In apps/web/test/browser/messagebox-fixtures.ts export:
- createTransportFixture({runId, seed, clockOrigin}): TransportFixture.
- validateFixtureInput(input): returns validated immutable descriptor or throws before creating media/route/blob resources.
- TransportFixture.snapshot(): immutable {runId, seed, clockOrigin, generation, instantMs, closed}.
- advance(milliseconds): nonnegative safe integer, explicit deterministic clock, no sleeps.
- holdInvalidation({tenant:"A"|"B", key:string}): immutable handle {id, generation}; bounded test-owned pending map. No provider/event DTO.
- releaseInvalidation(handle): emits a safe input descriptor {tenant,key,generation,ordinal}; stale/disposed/unknown handle rejects. No network, message body, permission or server ACK.
- reset(): reject pending handles, advance generation, reset clock and ordinal; clear owned buffers/records; old handles cannot revive.
- dispose(): idempotent terminal close, settle/reject pending work and release only this fixture's resources. All mutating calls after dispose reject.
- media(): fresh copy of exactly 65536 deterministic bytes, byte[i]=i modulo 251, name synthetic-64k.bin, MIME application/octet-stream, SHA256 computed from bytes; identity also carries seed/run/tenant key separately. Equal content across runs is intentional D10 reusable media, while ownership/handles never cross runs.

Use per-test instances; no shared mutable singleton or product import. No JWT, assertion signature, credentials, cookies or synthetic trusted principal is created. Immutable returned descriptors and copied byte buffers prevent external mutation of retained fixture state. Per-test teardown always runs with try/finally. Page Blob URLs, if created by media test, are retained in a test-local list and revoked in finally before context disposal. No microphone/call/download authority claim.

## Console/page errors
The existing page fixture attaches listeners before handing page to tests and records both console type error and pageerror. Check both in finally so assertion failures cannot bypass cleanup/recording. Remove listeners after collection. Do not suppress global error strings or permit arbitrary allowlists. Failure reports include category/count plus safe fixed diagnostics, not unrestricted console arguments or message bodies. The synthetic collector negative check feeds a known fixed marker through its pure collector API and verifies failure classification; do not intentionally poison the shared positive page to manufacture expected PASS.

A failed test remains failed even when teardown also records errors. Existing production request fixture checks intentionally request 404 through APIRequestContext, which is not page console; no blanket exception needed.

## API fixture additions
Retain the existing 30 ExpectedAccessCase rows unchanged. Add a separate exported expectedLifecycleCases() input catalogue rather than overloading role rows with fake authorization:
1. tenant-suspended-use: owner-A, tenant A, lifecycle suspended, stage protected-use, expected deny; downstream023/027/031. D03 identity table denies suspended tenant; D05 active-tenant predicate.
2. membership-disabled-use: subordinate-A, tenant A, membership disabled, expected deny; downstream025/027/031.
3. consumed-cabinet-jti-launch: purpose cabinet, stage launch, jtiState consumed, expected deny-new-code; downstream082/089. D03 section3 atomic consume/tombstone, no purpose/key bypass.
4. consumed-launch-code-exchange: purpose cabinet, stage exchange, codeState consumed, expected deny-new-session; downstream082/089. D03 section5.
5. consumed-dialog-code-exchange: purpose dialog, stage exchange, codeState consumed, expected deny-new-session; downstream082/089. Do not claim legacy dialog JWT is single use.
6. independent-tenant-replay-namespace: same public synthetic issuer/jti labels, A and B different integration namespace, expected independent-inputs; no issuance/allow result claimed. D03 namespace tenant+integration+issuer+jti and D10 colliding issuer/sub requirement.

Catalogue rows have caseId, actor/tenant labels where applicable, purpose/stage/state, expected observation, decisionRef, downstreamOwners. Use a discriminated union; no optional bag pretending to be runtime ActorContext. Frozen array/rows returned as immutable data; no validate/authorize/consume method. Existing fixture spec checks exact names/count, references and deterministic isolation, never asserts implemented product denial or crypto proof. Signed launch/concurrent exchange behavior remains explicitly NOT_RUN.

## Named six-file delta and checks
Only the six previously approved paths: browser helper, browser harness spec, browser runner, API messagebox fixture, its existing spec, verification-harness.md. No config/Make/image/dependency or new endpoint edits.

New browser describe should have four cases: input admission rejects missing/wrong seed before side effects; separate instances deterministic clock/generation with stale-handle refusal; actual browser File constructed from provided media has exact bytes/name/type and owned resources are released; collector classifies fixed console/page error markers while positive page remains error-free. Distinguish pure helper checks inside browser suite from actual File browser behavior in summary/docs. Capture one screenshot through testInfo.outputPath inside current run browser artifacts; traces follow existing retain-on-failure configuration. None are WSS/media application tests.

After release: scoped helper lint and relevant API/web test type checks; existing API fixture spec once with fresh run; named four browser cases only, no skipped tests; explicit invalid-manifest invocation verifies before-launch refusal with retained error log. Scope/classification must remain partial: this closes fixture/input/recording gaps, not native packaging, full signed SSO, actual WSS transport or V3/V4 replay.
