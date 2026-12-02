# MB4-025 continuation proposal — independent credential proof

Status: PROPOSED; no runtime or source changes authorized yet.
Verified host: vladimir-CompName.
Verified root: /home/vladimir/Documents/MessageBoxV4+.
Requested model/effort: gpt-6-astra / medium; no independent runtime attestation available.
All reads and this report written via direct ssh taskstree-local, shell=/bin/sh, login=false. No subagents, tests, commits, external traffic or runtime started.
Playbook v3/v3.1 absent in project root (consistent current status); no substitute applied.

## Read-only findings

- Existing PasswordCodecAdapter has instance-local active counter, maxActive=2, queue=0, increment before operation and decrement in finally. Abort is checked before admission and after actual completion; aborted running jobs retain capacity. Do not add a workload queue.
- IdentityModule has one default-singleton PasswordCodec provider. No production direct construction was found in apps/api/src; test instances are isolated. The bound is per DI instance/process, not a distributed/platform-wide limit.
- New credentials use accepted async scrypt N32768/r8/p3, 16-byte salts, 64-byte keys, maxmem64MiB. Legacy path uses async bcryptjs compare, costs4..12, prefixes2a/2b/2y, exact original input, no automatic rehash.
- Existing spec verifies several boundaries but produces bcrypt reference with bcryptjs itself and cost4 only. It is not independent PHP proof or measured event-loop evidence.
- PHP admission MB4-009-php-r7 permits synthetic email AND bcrypt at exact digest d3a60f0f036cc0a408f0a5c63f58bf68557180a8fb5d2d8049d222139054d810, linux/amd64, PHP8.5.12, nonroot/read-only/no-network. Existing mb4-php-oracle target and verifier are specifically pinned to email fixture hashes and cannot truthfully be reused unchanged for bcrypt.
- Existing owning platform credential service and authority facade must remain intact for026. No source/API/security policy/dependency change is proposed.
- Current runtime order from assignment:021,020,026. Wait for explicit exclusive025 GO; historical leases do not authorize a run.
- MB4-009 combined-admission explicitly delegates this consumer evidence to025, not a circular full-product gate.

## Smallest proposed file scope

New supplemental files, all relative to prog:
1. .cache/messagebox-v4/MB4-025/bcrypt-oracle/oracle.php — synthetic deterministic case generator using native PHP crypt/password_verify; original $2y$ hashes and native verification for2a/2b/2y. No application data.
2. .cache/messagebox-v4/MB4-025/bcrypt-oracle.mk — task-specific POSIX Make targets invoking admitted PHP image and tools runtime; no shared Makefile edit.
3. apps/api/src/modules/identity/infrastructure/password-codec.php-reference.spec.ts — consume PHP oracle by explicit fixed path, verify all IDs/expected counts/schema, compare actual current adapter; independent vectors only, no bcryptjs hash generation.
4. apps/api/src/modules/identity/infrastructure/password-codec.resources.spec.ts — bounded actual concurrency, abort retention and event-loop/resource measurement through public methods.
5. .cache/messagebox-v4/MB4-025/bcrypt-oracle/verify.mjs — exact input/source/image/version/output hashes and nonempty/zero-skip/drift hard failure; writes sanitized metrics and comparison receipts only.

Reports and generated outputs under .cache/messagebox-v4/MB4-025/bcrypt-oracle/ and this continuation directory. Coordinator alone owns shared status/registry. If canonical harness requires inventory changes, obtain named021/coordinator edit rather than bypassing it. File5 may be unnecessary if current harness safely includes exact oracle files in provenance; verify before creating.

## Exact vector design

Native PHP crypt with a fixed explicitly synthetic 22-character salt, costs10 and12, input families: short legacy ASCII; exact whitespace; 71,72,73-byte ASCII; multibyte UTF8 exact71/72/73 bytes; multibyte crossing byte72; over4096-byte input. Each generated hash is checked with password_verify in PHP. Evaluate all2a/2b/2y prefixes natively, including original and wrong-before-byte72 inputs, suffix-only changes after byte72 and no-normalization whitespace changes. Record byte lengths and case IDs, no real passwords.

Malformed encoded cases: unknown prefix, costs03/13, incomplete/overlong digest, invalid alphabet, trailing LF/CRLF and changed separator. PHP false maps to adapter unsupported for rejected storage format, not blindly to mismatch. Cost13 format is rejected structurally; do not run expensive crypt13. Empty/short passwords remain legacy allowed. NUL and malformedUnicode input need explicit PHP representability/error classifications; do not silently normalize JS surrogate strings or extend accepted policy. If observed behavior differs, report mismatch before proposing a separate fix.

Native result must record PHP_VERSION, platform, hash algorithm/cost/prefix, vector IDs and native booleans. Use exact seeded salt rather than treating random outputs as reproducible. Actual source adapter comparison is mandatory, not direct library comparison only.

## Resource proof and acceptance

- Test one actual codec instance receiving two simultaneous cost12 bcrypt verifications, then >=16 immediate third requests. Third requests must reject with PasswordCodecUnavailableError while both jobs remain pending; no queued eventual completion.
- Repeat scrypt hash/hash and mixed hash/bcrypt cases, and abort one admitted job. Verify slot stays occupied after abort until actual completion; pending aborted job rejects; subsequent operation succeeds.
- Already-aborted request consumes no slot. Cover failures releasing slots using real supported public behaviors, without mocking the KDF or inspecting private counter.
- Measure elapsedMs, CPU user/system, RSS before/peak/after, timer heartbeat intervals and monitorEventLoopDelay distribution. Run warmup then3 serial measured rounds of each workload. Capture tools image ID, Node/bcryptjs version, CPU and container limits; local development observation only, not production SLA.
- Proposed engineering gate requiring coordinator acceptance before runtime: heartbeat max gap <=500ms (two JS bcrypt slices can occupy roughly200ms), each two-job round <=15s, total workload timeout120s. These are test gates, not policy/config changes or retroactively chosen thresholds. If exceeded, preserve FAIL/raw metrics; no package/algorithm/concurrency changes without review.
- Distinguish hard maxActive/no-queue proof from observational RSS/CPU metrics. No inferred distributed concurrency or strict per-operation RSS bound. Containers use finite memory/CPU/process limits agreed in lease; scrypt maxmem is native-operation limit, not process RSS guarantee.
- Unchanged encoded input and verification-only result establish no auto-rehash at codec boundary; no claim of full HTTP authentication/revocation behavior.

## Commands after explicit GO

All prefixed by direct ssh taskstree-local and cd -- /home/vladimir/Documents/MessageBoxV4+.
Supplemental make -C prog -f Makefile -f .cache/messagebox-v4/MB4-025/bcrypt-oracle.mk SHELL=/bin/sh <named oracle target>; pinned PHP only, no network, read-only root/input mounts, nonroot, timeout/output cap.
make -C prog SHELL=/bin/sh test TASK_ID=MB4-025 RUN_ID=<unique> SEED=2501 F=apps/api/src/modules/identity/infrastructure/password-codec.php-reference.spec.ts
make -C prog SHELL=/bin/sh test TASK_ID=MB4-025 RUN_ID=<unique> SEED=2501 F=apps/api/src/modules/identity/infrastructure/password-codec.resources.spec.ts
Seed2501 is proposed only and must be checked against actual canonical harness admission before execution; do not replay previous preflight seed failures.
Scoped file format/lint plus API production/test types once after change, using admitted Make targets. Exact commands/selected count/status/source hashes retained. No full suite or DB setup needed for this stage.

## Full025 remaining work (not closed by this proof)

Current resume report records incomplete GET membership list/private directory/GET contract; final current-source membership HTTP cases (previous11-case run had access source drift); complete root Administration DI/real auth route acceptance; initial-owner full provisioning integration024/020/028; last-owner, concurrent config/revoke/reset rollback acceptance at current revisions; secret/audit boundaries and paired Identity+Access editor032 integration. Platform activation composition is026/020. Selected nonempty accounts require Connections. Stream/media revoke029 and browser069 remain downstream evidence, not conditions to pretend this narrow oracle stage is unfinished or full025 Done.

Requested next decision: approve above exact scope, numeric measurement gates and serialized runtime window. Until GO, own report only.

