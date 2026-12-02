# MessageBox verification harness — current finite boundaries

Updated 2026-11-12, MB4-021 source milestone. This inventory supersedes obsolete
native-unimplemented, browser11, original-TG image and SSE-pending summaries in
earlier revisions. Historical reports and failed outcomes remain authoritative
for their exact frozen inputs. This documentation change executes no verification.
Full MB4-021 remains incomplete; existing finite fixtures are available to consumers.

Every project command uses direct SSH, one quoted remote command beginning
`cd -- /home/vladimir/Documents/MessageBoxV4+`; shell /bin/sh, login=false.
Inside that command use make -C prog SHELL=/bin/sh and the named target.
Node/PHP/Python/Go/browser execution stays in admitted project Docker on local.
Use fresh short RUN_ID values; never repeat unchanged successful suites.

## Exact selection and backend support

`make -C prog SHELL=/bin/sh test F=apps/api/test/fixtures/messagebox.spec.ts TASK_ID=MB4-021 RUN_ID=<fresh-id> SEED=MB4-D10-1`

F is exactly one existing .spec.ts/.spec.tsx, without globs, flags, traversal or
symlinks. Standard roots are apps/api and apps/web src or test/fixtures or
test/integration, and packages/contracts/src/messagebox. The collector selects
api/web/contracts explicitly with --project, --passWithNoTests=false and
--allowOnly=false. Vitest5 runtime inventory expands parameterized cases with
--staticParse=false. Missing workspace/spec/seed, empty discovery, duplicate or
missing IDs, skip/failure, malformed results or inconsistent counts refuse PASS.
No npm/composer/whole-suite fallback substitutes for a missing runner.

The API project and selector register two exact acceptance paths.
Before running `apps/api/test/acceptance/tenant-isolation.spec.ts`, prepare
MB4-031's dedicated
synthetic PostgreSQL fixture manifest and compiled API on loopback in the
isolated tools namespace. Set `fixture_compose` to the Compose command for that
tools service and `fixture_run_id` to a fresh ID. Supply the harness seed separately.

```sh
make -C prog SHELL=/bin/sh TOOLS_COMPOSE="$fixture_compose" test \
  F=apps/api/test/acceptance/tenant-isolation.spec.ts TASK_ID=MB4-031 \
  RUN_ID="$fixture_run_id" SEED=MB4-D10-1
```

Check the canonical path and the 89 T01–T09 cases in `selection.json` and
`summary.json`. [Fixture and case inventory](../../../docs/acceptance/tenant-isolation.md)

For `apps/api/test/acceptance/domain-regressions.spec.ts`, use MB4-043's synthetic
PostgreSQL fixture with 74 migrations and the compiled API on loopback. Set
`fixture_compose` for this isolated stand and use a fresh `fixture_run_id`.

```sh
make -C prog SHELL=/bin/sh TOOLS_COMPOSE="$fixture_compose" test \
  F=apps/api/test/acceptance/domain-regressions.spec.ts TASK_ID=MB4-043 \
  RUN_ID="$fixture_run_id" SEED=MB4-D10-1
```

Check the canonical path and the four cases DR-01 A/B, DR-05 and DR-06 in
`selection.json` and `summary.json`. [Scenario inventory](../../../docs/acceptance/domain-regressions.md)

Arbitrary migration/provider-controller paths are not registered by this unit
selector. A concrete downstream named-spec handoff requires a separate exact
registration decision; do not widen F to unrestricted repository paths.
API/web component environments are node/jsdom respectively; jsdom is not a browser.
API aliases resolve current source (#platform/#shared/#modules and contracts);
web aliases resolve #shared/#features/#pages with web index semantics.

Results, selection, raw logs, manifests and summaries reside under
prog/.cache/messagebox-v4/<TASK_ID>/<RUN_ID>. Each run records exact command,
selected names, executed/passed/failed/skipped, exit/signal, seed, declared input
hashes and drift. Production-image receipts describe immutable images, not current
workspace code. Missing apps/entrypoints cannot be replaced by contracts-only success.

## Fixture contracts and reset

API MessageboxFixture derives deterministic IDs from seed/run/tenant/kind/key,
has explicit clock/generation, idempotent seed and separate A/B ownership.
Thirty access descriptors cover own/cross-tenant dialogue/media/export/events/
provider-config inputs. Six lifecycle descriptors cover suspended tenant,
disabled membership, consumed cabinet jti/code, consumed dialog code and separate
A/B replay namespaces. They supply inputs and expected ownership; they create no
real account, database, signed authorization or broker subscription.
Consumed dialog code does not assert single-use legacy JWT behavior.

ProviderFixture records attempts and accepted/rejected/unavailable/unknown
outcomes. Manual barriers support duplicate, reordered, delayed and late responses.
Reset refuses pending work; dispose rejects it. Web SessionFixture independently
owns epochs/AbortControllers and rejects stale replies even when abort is ignored.
No shared mutable fake crosses runs. Domain races and durable replay remain
consumer assertions, never fixture-only PASS.

Browser createTransportFixture/validateFixtureInput require seed MB4-D10-1,
clockOrigin 2026-01-01T00:00:00.000Z and safe run ID. Queue capacity is32;
handles are instance/generation bound. advance is explicit, reset clears handles
and clock/ordinal, dispose is terminal and idempotent. Synthetic media is a fresh
65536-byte Uint8Array, byte[i]=i modulo251, application/octet-stream,
synthetic-64k.bin; SHA256
4b640d85ab3ba30fd02c9fc9db4a8928f416322ad27022ea58a65aaee68a4df2.
Repeated bytes do not imply shared ownership or an authorized media endpoint.

## Browser, HTTP and static/build entrypoints

mb4-api-check / mb4-web-check / mb4-contracts-check cover scoped types and lint;
API/contracts include test tsconfigs. Corresponding -build and -image targets
produce workspace and immutable production artifacts. mb4-file-format and
mb4-file-lint accept exact paths; shared broad formatting requires sole ownership.

mb4-api-http-smoke / mb4-api-http-db-smoke exercise compiled bootstrap; DB mode
requires020's dedicated synthetic manifest and records readiness200, in-flight
shutdown503 and pool closure. Product repositories/permissions remain owner tests.

mb4-browser-run-dir, mb4-browser-prepare and mb4-browser-test use prepared synthetic
manifests and admitted immutable images. mb4-browser-dev-prepare serves workspace
source. No published ports or owner cookies/QR. The actual Chromium proof records
executable hash, CDP PID and /proc executable, nonroot and sandbox-enabled launch.
D09-r6 admits runtime156.0.8078.80 while preserving npm manifest156.0.8078.4
and its discrepancy. Seccomp derivative adds only chroot to the pinned official
profile; no no-sandbox/unconfined/SYS_ADMIN fallback.

For fixture input mode, add fixtureHarness version mb4-fixture-inputs-v1,
seed MB4-D10-1 and the clockOrigin above to the prepared fixture-manifest.json.
Select apps/web/test/browser/messagebox-harness.spec.ts; the collector selects
exactly the synthetic transport fixture inputs describe block. Missing/wrong seed,
clock/mode/spec refuses before browser launch. Other modes clear fixture variables.
Use short IDs (for example f1111): long Unix socket paths previously caused a
preserved SingletonSocket launch failure; short-ID run passed.

Browser teardown checks console-error/pageerror counts in finally, removes
listeners and records safe category/count diagnostics. Screenshot paths remain
inside the owned browser directory; trace policy is retain-on-failure, not a
promise that a successful run creates a trace. Real File/Blob fixture cleanup
revokes its owned Blob URL. Media identity/hash/length are browser-results.json
fixture-media attachments. D05 selects WSS/Centrifugo; SSE is not_selected_by_D05.
These are transport-neutral fixture inputs, not actual WSS/media route behavior.

## Opt-in dialog ingress browser verification

Run `make mb4-dialog-ingress-b` from PROG with the approved workspace dependencies
installed and the pinned tools, Chromium, Nginx and PostgreSQL images available
locally. This is a fixed selector. It rejects `F` and generates its own run ID.
The runner prints the evidence path under `.cache/mb4-dialog-ingress-b.*`.

Each run builds Contracts, API and Web from a source snapshot in an offline tools
container. It prepares a temporary certificate for the synthetic `.test` hosts,
derives the asset list from the fresh build, and verifies the current MB4-020
inventory, journal, SQL, snapshots and PostgreSQL receipt. The compiled
AppModule, private frame validator and sandboxed headless Chromium run in
internal Docker networks without published host ports.

The selector exercises stock A, the published `dialog-ingress-b` profile and
stock A again after teardown, each against a fresh database. Checks cover API
readiness, two tenants, one-time exchange, scoped reads, revocation and expiry,
private routing and validator refusal. A run passes when all required evidence
is present and cleanup succeeds. Missing dependencies, mismatched migration
inputs, missing binds or incomplete probes fail at the indicated phase. The
result records the phase and cleanup state. TLS files and transient workspace
files are removed on exit.

The existing `make test F=apps/api/test/integration/embed-gateway.spec.ts`
continues to select stock A. Default test collection and the conditional
MB4-089 selector are independent of this opt-in target.

## Finite native and reference inventory

| Family                      | Exact entrypoint                                   | Accepted evidence                                                                                             | Boundary / owner                                                                                      |
| --------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| TS unit/contracts/component | test F=<supported exact spec>                      | contracts69; provider3; websession2; fixture-matrix-2 5/5; fixture-api-final1111 6/6; completion-web-final1/1 | Per selected source closure; product owners supply assertions                                         |
| Real browser                | mb4-browser-test with prepared manifest/exact spec | c21uif33/33; f1111 4/4; n1111 missing-seed refusal                                                            | 053/079 WSS;066 media;080/089 full UI/SSO behavior                                                    |
| Bounded process             | mb4-process-selfcheck                              | process-faults-1 positive +13 rejected faults                                                                 | Node process collection, not provider/native product coverage                                         |
| PHP email reference         | mb4-php-oracle RUN_ID=<fresh-id>                   | php-email-canonical-2 724/724, zero mismatch/drift                                                            | Exact email oracle only, not all PHP/V3/bcrypt                                                        |
| Telegram Python             | mb4-native-telegram-test RUN_ID=<fresh-id>         | Derived95 independent collection/run PASS,156 pins                                                            | derived95-store-owned-WS:88 retained+7 mapped; not original95 PASS                                    |
| MAX Python original         | mb4-native-max-test RUN_ID=<fresh-id>              | Original22 collected/executed:21PASS1FAIL0skip; actual missing-proof negative accepted                        | Original unknown-avatar failure retained; stale current permission must not be refreshed to repeat it |
| MAX historical adoption     | mb4-native-max-evidence                            | Metadata adoption and7 selfchecks verified; zero SDK execution                                                | 21 retained original PASS + separately derived1 PASS; zero new SDK cases                              |
| WhatsApp Go                 | Supplemental Make invocation below                 | Original selected35+10+2=47 PASS,15 child subtests,75 refs/144 pins; actual missing-proof negative accepted   | Not all121 root tests or all packages;102 V4 controller remains external                              |
| PHP V3 application          | Named application adapter NOT_ADMITTED             | BLOCKED_EXTERNAL; EXPECTED RED classifier selfcheck exists                                                    | 039/098/102 must supply safe exact app/image/store/inventory                                          |
| Native tunnel               | Named topology adapter NOT_ADMITTED                | BLOCKED_EXTERNAL                                                                                              | 055/097/102 exact approved fault topology and synthetic protocol                                      |
| Canonical differential      | mb4-harness-selfcheck                              | Comparator positive +6 deliberate mismatches refused                                                          | 098 actual V3/V4 replay adapters and separate stores                                                  |
| SDK/SSO/iframe/media        | Exact future consumer-selected specs               | Fixture inputs only; appearance evidence is not authorization                                                 | 082/089 signed launch/replay,066 media/calls,031 ACL                                                  |

This is independent family evidence, never a combined current-tree suite.
A required blocked runner is not PASS and is not waived. Consumer feature
implementation is not a reverse dependency for021 fixture artifactReady.
Full021 needs the remaining named interface/admission decision and own integration
evidence; full product parity is accepted by its downstream owners.

## MAX historical metadata adoption

`make -C prog SHELL=/bin/sh mb4-native-max-evidence`

This fixed-path/hash verifier uses Node builtins and its fixed descriptor helper,
reading pinned historical
original22 raw outcomes/inventory/source/image and051's separately accepted
derived1 mapping/source/raw result. It neither imports SDK code nor starts processes.
It runs in the pinned tools image with readonly project/root, networknone, nonroot,
capdrop/no-new-privileges and bounded resources. Output is stdout metadata; a
caller may retain it only in a fresh own project artifact path through SSH.

Success is EVIDENCE_ADOPTED, original_suite_status=FAIL,
retained_original_pass=21, derived_pass=1, executedThisInvocation=0,
latestTreeSuiteExecuted=false, scope=historical21-plus-derived1-evidence.
It never labels original22PASS or a newly executed22-case suite.
Ancestry maps only the original unknown-avatar ID to derived_fixture
UnknownAvatarReadyFixture of the same method. The additive subclass inherits
setup/teardown and invokes unchanged original assertions through await super()
under the scoped ready=True precondition. Original frozen source is unchanged.

Missing inputs, hash drift, duplicate/missing IDs, ancestry mismatch, original
failure suppression or derived failure refuse adoption. The same target with
MB4_MAX_EVIDENCE_MODE=selfcheck exercises one accepted metadata model and distinct
missing/hash/duplicate/ancestry/failure-suppression/derived-failure refusals entirely
in memory; it executes zero SDK cases. Coordinator metadata-only GO has now been executed: adopt EVIDENCE_ADOPTED,
selfcheck METADATA_SELFCHECK_PASSED with all7 named outcomes; both exit0 and zero
SDK execution. Syntax and strict lint passed after the recorded source correction
and descriptor split. These commands grant no SDK execution permission.

The old MAX executable profile intentionally still names original22. Historical
execution admission has stale current execution hashes after TG revisions and
fails closed. Root alone preserves its immutable snapshot and closes mutable
permission; this helper never edits or refreshes SDK execution admission.

## WhatsApp supplemental Make and one-shot permission

`make -C prog SHELL=/bin/sh -f Makefile -f docker/verification/messagebox-whatsapp.mk mb4-native-whatsapp-test RUN_ID=<fresh-id>`

WA is a manual supplemental Make fragment; root Make has no new include.
Separate named targets in that fragment provide syntax, selfcheck and actual
guard-negative modes. Accepted collector52 synthetic cases and exact actual47
are different evidence; prior133 list inventory is not133 executed cases.

Pinned Go1.26.5 binaries, standard test2json formatter and nonce-bound controller
receipt are checked before SDK start. Every package has actual inspect, raw Go
JSONL stdout/stderr, container/attach/wait/controller exits and exact-CID cleanup.
Only binary/tool/guard/ownproof readonly mounts and synthetic scratch are admitted.
Original private-hook and960-sample codec fixture PASS is exact-version evidence,
not all-version ABI, real-provider interoperability or release clearance.

Root creates a concrete purpose-limited canonical admission only after exact
source/tool/binary hashes are reviewed. Guard and run permissions are separate.
Each run preserves immutable admission.snapshot.json and plan hash inputs;
accepted actual47 uses snapshot7094681b8505cfec2baa752442f24c5ec80d3392b34fa4762af2465f123521c9.
Root deliberately completed canonical permission to purposes=[] after acceptance.
This closure is not drift in the historical snapshot. Do not restore permission
or rerun successful47 for reassurance. Any genuinely changed object needs its
own scope/admission; worker cannot grant its own native permission.

## Provenance, errors and remaining handoff

Static TypeScript imports plus declared local HTML script/link, inline imports,
CSS @import/url and binary assets are byte-hashed. Unresolved local imports fail.
Computed imports/generated scripts/external runtime are not fully instrumented.
Unit runner itself does not prove network isolation; native actual containment
and browser admitted runtime are separate receipts. Only canonical top-level
observationId/observedAt are normalized; nested IDs/times, ACL, order, data effects,
provider requests/idempotency/conflicts remain significant. No unexplained diff PASS.

Native containers require exact admitted image/argv/env/UID/resources/readonly
mounts/deny status and actual inspection/proof before SDK import; collector requires
nonzero expected original IDs and exact outcomes. Unknown/missing/malformed traces
cannot invent zero executed cases. Each child exit/stderr/timeout/signal/overflow,
setup/teardown and own-CID cleanup stays visible. EXPECTED RED with exit0 refuses.
Metadata-only adoption reports zero execution explicitly and cannot satisfy a
new test execution gate.

For a not-yet-admitted PHP application/tunnel/replay runner, external owner supplies:
immutable image+source closure; finite argv and independently derived IDs;
approved seed/run-separated synthetic stores/URLs; output schema; expected
negative/setup/cleanup behavior; exact capability/owner mapping.021 then scopes
one bounded adapter and required positive/refusal evidence. No arbitrary commands,
new toolchain/package/image or blanket legacy script execution is authorized.

Remaining021 own work is exact discovery acceptance
and mandatory PHP V3/tunnel interface resolution/integration when admitted.
Domain ACL/SSO/media/WSS/outbox/restart, actual098 parity,102 controller/private
composition/singlewriter and055 network behavior remain external.009 GPL/MPL/MLOW
source/seed/codec-origin/relink/security/release holds remain separate.

## Preserved attempt history and evidence index

Reports live under memory/plans/0067-messagebox-v4/execution-run.
results/MB4-021-resume.json and continuation-20261111/MB4-021-implementation-result.json
retain foundation/process/PHP/input evidence. Earlier UI7/8, long-ID browser failure,
overwritten old image-probe-1 correction and final separate image-probe-r6 remain
recorded. c21ui33 was followed by justified c21uif33 after byte-hash correction.

ssh-resume-20261111/MB4-021-MAX22-runtime-coordinator-review.json retains original
MAX22FAIL. resume-20261112/MB4-051-MAX-derived-one-review.json accepts only derived1.
MB4-021-TG-r3-runtime-review.json accepts only derived95, with original failures kept.
MB4-021-WA-selected47-coordinator-review.json accepts original47; WA A0 no-space
failure, separate trusted formatter build, lint failure and changed50/51/52 synthetic
versions remain retained. MB4-021-WA-admission-completion.json records deliberate
permission closure. No successful SDK suite was rerun for this documentation milestone. MAX metadata
adopt and7case selfcheck each executed once; syntax/strict lint and formatting
ran only for the named new sources. First strict lint refused a59line selfcheck;
its fixed mutation descriptor extraction passed without rule suppression.
MB4-021-own-gap-matrix-result.json maps twelve finite own/consumer criteria.

## MB4-021 native voice diagnostic entrypoint — 2026-11-16

This entrypoint uses the exact UNADMITTED MB4-102 r2 candidate only for isolated,
finite synthetic diagnostics. It does not admit user media, providers, product
normalization workflow, full V3 codec parity or release. No product image rebuild.

From the project root on taskstree-local:
```sh
make -C prog SHELL=/bin/sh \
  -f .cache/messagebox-v4/MB4-021/orca-native-voice-verification/native.mk \
  native-voice-verify TASK=MB4-021 SEED=mb4-021-native-v1 \
  IMAGE=exact102r2candidate RUN=run-004
```

Use a fresh run-NNN; existing artifacts cannot be reused/overwritten by the runner.
No default suite exists: the default target prints help. Task/seed/image selector,
physical fixture/artifact roots, manifest/checksums and exact image/ELF identities
are checked before native media execution. Inputs are the 13 pinned generated
fixtures, not an arbitrary input path. Candidate:
sha256:24ada2c84965d447a1ab88617dbc04e0a182f060b7f3bdb3b0d0d93b3cfe2888.
Manifest/config identities and native binary hashes are in the final report.

Each process uses network none, nonroot1000, read-only root, cap-drop ALL,
no-new-privileges, pids32, memory256MiB/no extra swap, CPU1, nofile64,
12s process timeout with kill/reap, private output and bounded tmpfs/filesize.
The signal diagnostic uses explicit SIGKILL; missing image uses --pull never.
No Docker socket is mounted into the tools container. These are project-local
Docker resources, with every command executed through SSH/local Make.

The native target invokes its independent verifier and fails closed for missing,
zero, duplicated, skipped, malformed or unexpected results, containment changes,
incorrect probes or nondeterministic outputs. Raw native/Docker exits are retained.
`-parsers` is unsupported by this exact CLI (exit8); six pinned build parser
registrations are recorded separately, without claiming runtime enumeration PASS.

Coverage: ten actual inventories, six synthetic codecs/containers normalized twice
with libopus target32k and bitexact flags, probes/hash equality; malformed inputs,
excluded demuxers/filters/encoders/protocols, read-only-root denial; missing binary,
image, timeout and signal classification. MOV pssh1/4096 traces and encryption
side data demonstrate actual target handling; MOV/iacb count_label0/1/268435455
reaches IAMF OBU type2. These bounded observations do not prove every CVE fixed.

Evidence:
.cache/messagebox-v4/MB4-021/orca-native-voice-verification/finalreport.json,
native-results.json, per-CVE-evidence.json, fixture-manifest.json, artifacts.json.
All112 CVEs remain individually mapped. The compiled MP3 template inclusion is an
additional review gap: missing standalone template.o does not exclude that code.
009 owns profile/patch/license/provenance/CVE admission. FLAC/Vorbis/MP3/HDR fix
semantics, deeper IAMF allocation and pssh contrast/instrumentation remain pending.
The 23 registered decoder profile is not a complete V3 codec-whitelist proof.

Existing accepted WA47/TG-derived95/MAX-historical21+derived1/metadata7 evidence is
unchanged. SDK execution remains0; original MAX22FAIL and PHP V3/tunnel adapter
holds remain. Full021 is NOT_DONE; 060 product workflow and runtime/user-media
admission remain blocked. No next task is started by this entrypoint.


Revision2 classification review: existing exact102 diagnostics image yielded347
compiler .d files covering347/349objects (the other2 are generated graph CSS/HTML
resources). All112 rows now use exact compiler dependencies and source hashes,
object/function symbols/config rather than standalone-object absence.13 cases
retain potential compiled/include/shared reachability, including MP3 template and
shared hardware/version headers. No no-hit is automatically not-affected.
A valid-CRC malformed Ogg setup fixture reached [Vorbis parser] Invalid Setup
header; valid control emitted packets. Per-packet retry-loop behavior remains
unproved. Every unresolved row names009 review/input and021 fixture ownership.
Final revision2 report: report.json/report.sha256; original report archived under
revision1/report.json. per-CVE-evidence-r2.json is the corrected112-row mapping.

## MB4-021 continuation — 2026-11-25

The November 12 discovery and MAX metadata milestone was accepted. The receipt
records the original MAX suite as FAIL (21 passed, one failed), a separately
derived case as PASS, and zero new SDK cases. See the
[MAX acceptance](execution-run/resume-20261112/MB4-021-MAX-coordinator-review.json).

Separate November 16 component receipts cover
[browser voice capture (23 cases)](execution-run/continuation-20261115-sequential/MB4-021-voice-browser-coordinator-review.json),
[stderr transport (10 cases)](execution-run/continuation-20261115-sequential/MB4-021-real-stderr-001-result-coordinator-review.json),
[file roots and quotas (13 cases)](execution-run/continuation-20261115-sequential/MB4-021-real-roots-002-result-coordinator-review.json),
[shared flock contention](execution-run/continuation-20261115-sequential/MB4-021-real-shared-slots-002-result-coordinator-review.json)
and [native Process with a known WAV input](execution-run/continuation-20261115-sequential/MB4-021-real-native-process-r2-001-result-coordinator-review.json).
The Process run exercised probe, encode and output probe. Its approval covered that
single run. The browser receipt covers the synthetic capture lifecycle.

| Open criterion | Precondition for local verification |
| --- | --- |
| V3 PHP application and QA-044 replay | MB4-039/098/102 must supply the exact V3 application image and source closure, finite argv and case inventory, separate approved synthetic V3/V4 stores, and the outcome schema. The PHP email oracle and the comparator already have their own evidence. |
| Synthetic tunnel runner | MB4-055/097/102 must supply an isolated topology and a pinned runner, including expected peer/DNS loss and namespace recreation outcomes, egress denial, and teardown. MB4-009's image review does not authorize tunnel activation. |
| Native voice whole job | A reviewed concrete `VoiceExecutionBinding` is required by `LinuxVoiceNativeJobs`. Whole-job verification must cover cancellation/deadline, parent death, child reaping and native cgroup emptiness with the accepted runtime inputs. MB4-060 owns the binding integration, with MB4-009/102 supplying runtime admission. |
| Real provider and external-system verification | Deferred by the owner. Includes messenger login/QR and session continuity, real-account operations, and live integrations and tunnel activation. |

The [continuation report](../../../.cache/messagebox-v4/MB4-021/continuation-20261125/report.md)
records fresh exact-selection refusals, shell syntax, workspace checks and receipt
hash validation. Synthetic fixtures remain available to downstream tasks. Full
MB4-021 acceptance remains open.

## QA-044 outgoing capability replay

Run from the project root with a fresh ID and the admitted synthetic seed.

```sh
RUN_ID=qa044-example SEED=MB4-D10-1 make -C prog -f docker/verification/messagebox-differential.mk qa044
```

The runner reads the pinned V3 blobs for `apps/console/src/capabilities.ts` and
`apps/console/src/capabilities.test.tsx` at
`c5148946340d06c9549ea3a539daab723c88fad5`. The first six capability assertions
in the V3 test become shared inputs to the replay. V3 runs the original
`outgoingCapability` implementation. V4 runs `observeCapability` and
`isReviewedLegacyProfile` from its current `provider-contract.ts`.
The cases cover outgoing text, document and voice for reviewed direct Telegram
and WhatsApp profiles, including explicit false, explicit null, absent fields,
legacy fallback and precedence over incoming capabilities.

Each implementation reads an independent in-memory copy of the synthetic
payload. The harness records its fake provider reads and checks local store
integrity. The V4 comparator checks actual advertised support against V3 and
both against the fixture expectation. Four negative controls demonstrate that
changes to each compared outcome dimension are visible. ACL is recorded as
`not_exercised`. The provider reads in this evidence belong to the fixture
adapter. This slice covers capability observations only.

The Docker runner uses a fixed local image with no network and a read-only
input mount. It writes per-run inputs, SHA-256, result, stderr and exit status
under `.cache/messagebox-v4/MB4-021/<run-id>/`. An existing run ID is refused.
The first two runs, `qa044-capability-01` and `qa044-capability-02`, each
executed 28 matching cases with zero failures or skips. Full app replay,
including V3 PHP `message-reads.php`, still requires the separate application
and storage inputs above. See `qa044-owner-continuation/report.md` under the
MB4-021 artifact root for provenance, checks and remaining gates.

## MB4-091 synthetic restore rehearsal

Run from the project root with a fresh lowercase `RUN_ID` of up to 32
characters. An ID starts with a letter or digit and may contain hyphens.

```sh
RUN_ID=mb4-091-rehearsal-01 make -C prog SHELL=/bin/sh mb4-restore-rehearsal
```

The equivalent script interface is
`/bin/sh prog/docker/verification/restore-rehearsal/restore-profile.sh synthetic <fresh-run-id>`.
The host-side Make target keeps the Docker orchestration outside the tools
container. It uses the local Docker socket, the pinned PostgreSQL digest and
tools image ID from the admitted b-05 run, with image pulls disabled. Source,
destination A and destination B use separate per-run containers and volumes.
PostgreSQL uses a Unix socket and no published ports. All containers use
`--network none`. The runner supplies fixture names and an explicit environment
and checks egress denial before starting the database containers. The selected
Vitest run disables Vite's dotenv loading with `envDir: false`.

Evidence is under `prog/.cache/messagebox-v4/MB4-091/restore-rehearsal/<RUN_ID>/`.
The runner refuses an existing run directory, records the fixture inputs and
phase exits, verifies the accepted Milestone A SHA manifests before and after
the restore, and records the runner and teardown codes in `exit-status`. Its
`status` becomes `PASS` after successful teardown. Docker objects are scoped
by the rehearsal profile label and run ID. The logs include both destination
receipts, SQL and file comparisons, WAL recovery, repeat refusal, SQL rollback,
interruption, missing-WAL preflight and a destination write failure.

The runner selects only `migration/messagebox-v3/backup.spec.ts` through the
SHA-verified Milestone A Vitest config and requires one executed file and 31
passing tests. The spec imports the accepted Milestone A synthetic fixture
under `.cache/messagebox-v4/MB4-091/`, so the corresponding evidence bundle
must be present in the project. `make check` and `make typecheck` include an
explicit no-emit check for the three migration TypeScript inputs through
`migration/messagebox-v3/tsconfig.json`. ESLint uses the same project through
project service.

This profile covers disposable synthetic fixtures. Production connections,
source capture, restore, provider compatibility and release RPO/RTO remain
with the owner.
