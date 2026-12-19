# 0067. MessageBox — версии зависимостей и смешанные provider runtimes

- Status: **Accepted — limited delegated artifact stage; task review/testing until MB4-016**.
- Date: 2026-11-09; revision **D09-r3**; task MB4-009, FR-025/FR-026, TARGET-008.
- Supersedes: —. Исторические TakeRoom ADR/rules verification не являются новой приёмкой.
- Decision maker: исполнитель MB4-009 в рамках [делегированного поручения](../plans/0067-messagebox-v4/execution-run/brief.md). Supervisor /root принял выбор A/B по D09-r1 evidence и поручил финальную сверку D04; это исполнено в r3. Отдельная owner signature не получена, не заявляется и не нужна как повторный gate для routine scope.
- Evidence: [матрица D09](../plans/0067-messagebox-v4/decision-records/dependency-versions.md); [источники, hashes и история](../plans/0067-messagebox-v4/execution-run/results/MB4-009.json).
- Inputs: D11-r3, D04-r2-accepted, D05-r3 и D06-r3 приняты и потреблены по точным hashes. SDK package/tooling unchanged; HTTPS fresh-auth renewal remains server/frame behavior, no extra browser/server library.

## Context

Source V3 c5148946340d06c9549ea3a539daab723c88fad5 остаётся read-only. Target HEAD5d2f32ef0ca42d7582840528a91cba08a749be0f не является чистой рабочей копией. D11 сохраняет историю/owner-dirty на месте. Apps/node_modules отсутствуют; Make задаёт Bash; много-документный lock содержит manager importer и TakeRoom importers. Это не установка и не доказательство ошибочного YAML.

D04 выбирает browser ESM SDK с переносимыми декларациями. D05 сохраняет Centrifugo/WSS, multipart, private Range/HEAD и PCM. D06 выбирает app-local UI/CSS Modules без kit/Storybook. Дата в rules/versions.md не заменяет новых registry/image/API проверок.

## Decision

Выбраны **A с точечными B-исключениями** для ограниченной artifact admission; final task acceptance после фактического tooling/lock evidence:

1. Сохранить точные нижние версии текущего catalog, без latest/ranges в итоговом catalog. Node **26.13.0** в pinned node:26-trixie-slim image; pnpm **12.16.1**; TypeScript **6.0.3**, ESLint **10.13.0**, typescript-eslint **8.72.1**, Vitest **5.0.5**. Остальные pins/SRI — в матрице.
2. Nest common/core/platform-express **12.3.2**, CLI **12.0.11**, reflect-metadata **0.2.2**, RxJS **7.8.2**, Zod **4.6.7**, Drizzle ORM **0.45.4**, pg/@types/pg **8.23.1**; PostgreSQL **18.6** из pinned trixie image.
3. Выбрать **drizzle-kit 0.31.10**. 0.31.11 исключён: первая загрузка не прошла SRI, вторая превысила bounded read; 0.31.12 отсутствует. Supervisor отдельно разрешил один admission предыдущего stable patch. Сырой gzip0.31.10, 1 638 315 B, совпал по SHA-512/SHA-1; PostgreSQL config API найдены в .d.ts. Это явное исключение из ^0.31.11, не ручная правка lock. Генерация с ORM0.45.4/Postgres18 остаётся MB4-020.
4. React/react-dom **19.3.1**, их types **19.3.0**, Router **8.5.1**, Query **5.105.0**, Vite **8.3.5**, plugin-react **6.1.2**. Published peer/engine ranges не конфликтуют. ESM/CJS и API NodeNext/browser Bundler wiring требуют реального build/import smoke downstream; strict TS/lint не ослаблять.
5. SDK: Vite library ESM build + TypeScript declaration/emitDeclarationOnly, без нового d.ts bundler/server SDK. Публичные SDK типы явно ограничить browser-safe собственным интерфейсом; archive не должен содержать unresolved workspace/runtime imports или декларации со ссылками на source repository. Bundling Zod/contracts и extracted-consumer proof — MB4-087, не выполненная работа D09.
6. D05 feature candidates: browser **centrifuge5.7.4**, broker **Centrifugo v6.9.6** с исходным immutable digest; **ws8.21.0 + @types/ws8.18.1** для MB4-064 call-media-adapter. ws8.18.3 отклонён по moderate/high advisories. **Не устанавливать эти extras в пустой foundation016.** Browser consumer079 требует координатором назначенного shared API adapter path: WRITE079 сейчас исключает shared. Отсутствующий owner/path блокирует installation, не оправдывает generic wrapper.
7. Multipart использует существующие Nest FileInterceptor/MulterOptions: platform-express published dependencies Express5.3.0/Multer2.5.0. Socket.IO, WebRTC framework, отдельный Nest WS plugin и parser не выбраны. Streaming storage, конечные body/frame/queue limits, cancellation/Range/HEAD проверяются implementation/tests; default buffering не означает D05 parity.
8. Сохранить отдельные account-scoped provider runtimes: TG Python/Telethon/PyTgCalls/NTgCalls, WA Go/HyperMeow/local meowcaller, MAX Python/PyMax/Maxion/aiortc/PyAV. Private hooks, личные QR-сессии, calls, ledger/unknown, cursor-before-ACK, single writer и fail-closed tunnel не заменяются bot/business/npm библиотекой.
9. TG security exception: aiohttp3.13.2 имеет72 advisory records, включая aliases. Выбрать **3.14.5** как security-кандидат, уже закреплённый MAX; его CPython3.12 Linux wheel hash совпадает с MAX lock, PyPI не возвращает advisory records. PyTgCalls требует aiohttp>=3.9.3. MB4-102 должен сгенерировать TG hash-lock и проверить auth/events/calls/timeouts; metadata не является regression PASS. Старый vulnerable pin не допущен к V4 runtime.
10. Первоначальная platform **linux/amd64**. Node/Postgres — trixie; providers сохраняют Python3.12.12 и Go1.26.5 **bookworm** с source digests. Не менять их на musl/Alpine/ARM без ABI/wheel proof. Полные images — в матрице; shared cache/tunnel identity не разрешает запуск/пересоздание общих сервисов.
11. Сохранить catalogMode=strict, minimumReleaseAge=1440, deny-by-default scripts. Условные historical override families: actual affected core-utils edge→esbuild0.25.0, glob edge→14.0.2, minimatch edge→11.0.1. Exact path/version и caller checks фиксирует016; исчезнувшие edges не переносить. **Не делать esbuild0.25.0 global override:** Vite optional peer требует0.27/0.28.
12. Разобран только pnpm12.16.1 package/install.js bootstrap **в tools image** с pinned @pnpm/exe.linux-x6412.16.1. Он связывает установленный platform binary. Это не разрешение get-pnpm setup/host install/user profile или всех transitive scripts. Root allowBuilds остаётся пустым; blocked script требует exact package/version/hash/purpose review.

## Alternatives considered

- A без pinning/reconciliation — непригоден: ranges/tags/TakeRoom lock не воспроизводимы. Пригодные версии сохраняются с exact identities.
- B обновить всё на latest или перенести V3 TS7 — не выбран: нет причины менять majors, TS7 вне peer typescript-eslint<6.1.
- Выбранные B-исключения — generator0.31.10 вместо unverified0.31.11, TG aiohttp3.14.5 вместо vulnerable3.13.2. ws8.21 — новый scoped candidate, не upgrade существующего target.
- Переписать native providers на TS/bot/business SDK — отклонено без доказанной полной parity.
- Вернуть kit/Storybook/maps/calendar TakeRoom — отклонено по D06 и baseline.

## Consequences

Public metadata/peers/types/SRI/OCI и все accepted upstream дают ограниченную artifact admission. Supervisor /root отдельно принял sequencing amendment: D09 передаёт artifactReadyForDownstream для015/016, а статус самой задачи остаётся review/testing до фактической проверки016. Они не доказывают runtime, полный security audit или права распространения всех native/codecs.

**Sequencing:** обратная dependency D09→015/016 не создаётся. В пределах принятого sequencing amendment и после coordinator foundation014 milestone допускается bounded foundation:015 готовит POSIX/Docker runner;016 создаёт manifests и package-manager-generated lock, выполняет frozen install/audit/strict check/build с реальными командами. До этого полный stack **NOT RUN**. Любой digest/API/script/age mismatch останавливает компонент; silent latest запрещён.

020 проверяет Drizzle в fixture DB;021 создаёт непустой harness;102 проверяет native closure/private hooks/ABI/codecs/notices/security;087 — SDK portable artifact. Live providers, звук, конкретная внешняя система, публикация и cutover остаются отдельными gates. D09 меняет только два документа и JSON результата, не manifests/Make/Docker/rules/shared status.

## Stage acceptance provenance — D09-r2

Supervisor /root 2026-11-09 explicitly accepted the safe0.31.10 alternative based on raw integrity/type evidence and the foundation amendment: artifactReadyForDownstream may release015/016 after finalized inputs/static admission, while009 stays review/testing pending actual016 lock/tooling verification. Coordinator owns the explicit stage edges and014 prerequisite; this agent does not edit DAG/status. This is an accepted technical sequencing permission, not a fabricated runtime PASS or separate owner signature. Exact r2 bytes/hashes are submitted for review; no claim they were read before creation.

All original33 selected npm candidates, image identities and policy limits are unchanged from r1. Final D04 brings proof-bound fresh-auth HTTPS renewal without changing package/dependency boundaries. Full r1 document bytes and earlier checks remain in the result revisionHistory. No additional registry/download/install/runtime operations were needed for this reconciliation.

## Delegated acceptance record — D09-r3

On2026-11-09 supervisor /root explicitly reviewed D09-r1 ADR and concrete pin/metadata evidence and accepted A with the documented B exceptions: verified kit0.31.10, exact existing core pins, mixed native provider runtimes, future-only centrifuge/ws consumers and TG aiohttp3.14.5 conditional on102 regression. Unverified0.31.11, silent latest, global esbuild override and blanket lifecycle scripts remain prohibited.

Reviewed r1 ADR SHA2563e0d86086924688e2a014ffe9e59b5fa9bab656d6a63647d362a7664a37fdb57; r1 record SHA256b02b9934e7fc4fb65ba9d37eb1bee1d8a8709178b7d09861d98eb287cb7c66c5. The same-task handoff required final D04 reconciliation and limited artifactReadyForDownstream for015/016; full task acceptance must wait for actual016 lock/tooling. r2 already reconciled final D04; r3 records that explicit selection acceptance and verifies the final D04 report hash. Prior revisions are retained, no new package selection/download/runtime action.

Final D04 browser ESM, root-only export, bundled pure schemas and self-contained declaration requirements fit the selected Vite8.3.5 library-build and TS6.0.3 declaration options at static API level. Explicit public SDK types must not leak inferred contract/Zod internals or repository paths.087 must prove the extracted archive in a clean consumer; no bundler/type-portability PASS is invented. Fresh-auth HTTPS renewal adds no SDK signing/credential library. artifactReadyForDownstream=true; task status review, taskComplete=false. The supervisor is not claimed to have read r3 bytes before creation.

## Addendum — D09-r4 test-tool static admission (proposed)

Status at preparation: **Proposed; supervisor acceptance pending**. This additive scope was explicitly authorized by supervisor /root on 2026-11-09 for real MB4-021/018/067 DOM/browser checks. It does not revise accepted core pins or release a runnable browser harness. The preceding r3 text/hash references are historical and preserved byte-for-byte;015/016 consume the [immutable r3 admission](../plans/0067-messagebox-v4/execution-run/admissions/MB4-009-r3/admission.json), manifest SHA256 394f6f2c37aeb3cbc53dfacb9f2ceb6f3aee868a33916a8a870eefa54edf0d09.

### Proposed minimal selection and consumers

- Add exact devDependencies **jsdom 27.0.1** and **@playwright/test 1.64.1** to the web importer only, with strict catalog entries of the same versions. Existing React act/createRoot and Vitest 5.0.5 cover DOM behavior; no Testing Library, MSW, Nest testing package, coverage package or Vitest browser adapter is required by these consumers.
- jsdom is consumed by MB4-021 apps/web/vitest.config.ts and apps/web/test/fixtures/session.ts for the explicitly requested providers/router/appearance checks. Its canvas peer is optional and omitted. No @types/jsdom is needed for Vitest environment globals; direct typed JSDOM API use is not selected.
- @playwright/test is consumed by apps/web/playwright.config.ts, apps/web/test/browser/messagebox-fixtures.ts and docker/verification/messagebox-runners.sh. Its exact dependency chain is playwright 1.64.1 → playwright-core 1.64.1. These are transitive packages, not extra direct application dependencies. Initial harness acceptance targets a real synthetic Chromium smoke; downstream018/067 own their behavioral assertions.
- Published jsdom 27.0.1 declares ws ^8.18.3. Since this range includes rejected vulnerable releases, require the exact scoped pnpm override **jsdom@27.0.1>ws: 8.21.0**, reusing the already verified ws candidate. It satisfies the parent range. This is a concrete new test-only consumer; core r3 still forbids installing unused call-media/realtime extras in foundation016.
- Node >=20 in all four exact test packages accepts core Node26.13.0. Vitest5.0.5 has optional jsdom peer * and accepts Node26/Vite8.3.5. Direct metadata compatibility does not verify every resolved transitive engine or execution. All four exact package raw archives have SRI/SHA1 matches and static API/license evidence; registry advisory response for these four was empty. Full graph audit/lock execution remains pending.
- Current021 WRITE excludes manifests/lock and new image/Compose files. Coordinator must assign the named serialized delta apps/web/package.json, pnpm-workspace.yaml and generated pnpm-lock.yaml; image/topology edits require their own exact scope. This decision authorizes no installation in009 and does not silently enlarge021's lease.

### Browser image identity and runner boundary

Select the official **mcr.microsoft.com/playwright:v1.64.1-noble** artifact candidate for linux/amd64, pinned by index digest **sha256:2f05f8a734509a7b3f26a912639488ee08f58a7b292d14d62271bcff9038768f**; amd64 child **sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0**. Config digest, exact browser revision matrix and archive identities are in the r4 evidence addendum below. Matching version1.64.1 is established at metadata/package level, not by launching its binaries.

The [versioned official Dockerfile](https://raw.githubusercontent.com/microsoft/playwright/v1.64.1/utils/docker/Dockerfile.noble) declares **NODE_VERSION=24**. OCI config does not expose the actual Node version and sets **CMD=/bin/bash**. Therefore the image is not admitted as an executable Node26 harness yet.021 must explicitly override the command with POSIX /bin/sh or a direct approved executable, and prove the approved Node26 execution arrangement; a separate browser-service topology or derived image needs explicit scoped approval. Do not silently change core Node or assume copying a binary across distributions is ABI-safe.

[Official Docker guidance](https://playwright.dev/docs/docker) distinguishes installed browsers/system dependencies from the separately required matching npm package. Use the generated exact workspace lock; no npx/download-on-run fallback. Verify image executable paths/revisions against package browsers.json before actual tests. Retain project-local artifacts/mounts, approved Docker/Make entrypoints and synthetic targets. No image layer download, Docker execution or browser launch occurred here. Browser/system redistribution notices and full image vulnerability evidence are not implied by the wrapper's Apache-2.0 license.

### Evidence and acceptance boundary

The first @playwright/test archive request failed with SSL handshake timeout. Supervisor authorized exactly one bounded retry; it returned raw gzip8,748B, HTTP200, no Content-Encoding, matching SRI/SHA1. Both attempts and all three historical core failures remain in the JSON; no rejected drizzle-kit0.31.11 access occurred.

Vitest5 [official CLI docs](https://vitest.dev/guide/cli.html) say list uses static parsing by default and ignores reporters; list --json supplies inventory, while run --reporter=json supplies execution results. Static inventory is not an assertion result.021 must verify its exact CLI/reporter wiring and nonempty suite, failures, skips, exit status and runtime fixture behavior. Playwright --list/--reporter/--project and wrapper exports were read from matching archives; actual invocation remains NOT RUN.

r4 supplies reviewable static evidence only: test-tool artifactReadyForDownstream=false until supervisor acceptance; core r3 artifactReadyForDownstream remains true solely for015/016. Full009 runtime acceptance remains pending actual016 evidence and later component gates. This addendum does not claim stable Chromium/Firefox/Safari coverage from bundled browser revisions; D04/browser-policy acceptance requires its own runs.

## Addendum — D09-r5 identity legacy-password verifier (proposed)

**Proposed static admission; supervisor acceptance pending.** Supervisor /root explicitly requested this same-task additive review for the actual025/026 credential consumer. Core r3 and test-tool r4 remain immutable; r4 was accepted in the [separate supervisor admission](../plans/0067-messagebox-v4/execution-run/admissions/MB4-009-r4/admission.json), SHA256 a4b70dcc0dd27337b44572335a1518f99c6271f8d3e59fbbbc380f061b10674c. Earlier proposal status in preserved r4 bytes is historical; that admission is authoritative. No core/test-tool pin changes.

### Selection and actual consumer

Select exact **bcryptjs 3.0.3**, API production dependency only, through strict catalog entry and apps/api/package.json when future025 receives its serialized manifest/generated-lock lease. Concrete consumer: apps/api/src/modules/identity/infrastructure/password-codec.adapter.ts, behind apps/api/src/modules/identity/application/password-codec.ts.026 consumes the accepted public identity/codec contract; it does not introduce a second verifier or deep-import another module's infrastructure.

The bounded frozen V3 inspection supplied by025 identifies service/src/Api.php create/update password_hash(PASSWORD_DEFAULT) without options, password_verify at login and service/bin/console.php bootstrap, with PHP8.5.* declared. [Official PHP documentation](https://www.php.net/manual/en/function.password-hash.php) confirms the present default is bcrypt, default cost12 since8.4, and the72-byte input limit. This establishes a real compatibility need; it does not establish that every historical database credential has this format. No real credential database was inspected. Node builtin crypto for new versioned scrypt credentials does not provide PHP bcrypt verification.

The selected root ESM export supplies **compare(password: string, hash: string): Promise<boolean>**; declarations and matching source were inspected. Source accepts $2a$, $2b$, $2y$ revisions, including PHP $2y$. Use only the admitted legacy-verify branch; new hashing remains the separately reviewed025 versioned Node crypto contract. No native bcrypt, Argon package, @types/bcryptjs, random fallback or browser dependency is selected. The package's own native bcrypt devDependency is publisher development metadata, not an installed consumer dependency.

### Static evidence and limits

Official [exact-version npm metadata](https://registry.npmjs.org/bcryptjs/3.0.3) and one bounded raw tar retrieval matched SHA512 SRI/SHA1. Rawgzip32,384B SHA256419a1c3122155f61c46eda54e851ba238272f8bd3859005a91b891020b0efc2c. No runtime dependencies/peers/optional dependencies or install lifecycle scripts are declared. Package license is BSD-3-Clause; bundled declarations identify MIT/DefinitelyTyped provenance. Preserve notices. Engines are **undeclared**: metadata does not certify Node26.13.0 execution. Static ESM/types paths and existing TS6 toolchain are an integration proposal requiring actual import/compile proof.

The exact npm advisory response for bcryptjs3.0.3 was empty. That is a timestamped registry result, not a security audit of the authentication implementation or timing/resource behavior. Publisher signature data was observed, not cryptographically attested. minimumReleaseAge1440, generated-lock/frozen install and deny-by-default scripts remain unchanged.

The async API computes CPU work in chunks on the main JS event loop. It is not worker isolation; a Promise timeout does not establish cancellation. Source accepts costs4..31, so full hash syntax/prefix/alphabet and a deliberately bounded cost must be validated before compare.025 withdrew the initial4..16 proposal after this review and now proposes an initial4..12 legacy range, covering demonstrated current/default12 and earlier default10. Larger costs remain behind an explicit inventory/benchmark/migration decision. This cost12 cap and bounded concurrency still require025/026 implementation and measured acceptance; no runtime result is invented.

### Compatibility and migration gates

Pass the original string to compare without trim, normalization, prehash or manual JavaScript-character truncation. bcrypt's72-byte UTF-8 semantics require PHP↔Node synthetic tests at71/72/73bytes, including multibyte boundaries, long passwords, NUL/surrogate handling, malformed hashes and supported/unsupported costs. The new-credential minimum12UTF8bytes is a separate creation rule, not automatically a restriction on historical login verification.

bcrypt verifies only the first72UTF8bytes, so arbitrary suffix bytes have not been authenticated.025 explicitly selected **no automatic rehash on login**, including long inputs. Only an explicitly authorized password change establishes the full new password and its versioned scrypt hash, together with credential/auth revision invalidation.025/026 must prove this behavior, concurrent resets, disabled/revoked state and transactional/session semantics. Unknown formats and over-budget costs fail closed under the agreed generic external error policy, with safe internal classification and no password/hash logging.

Installation, compile/import, PHP/Node vectors, KDF benchmarks, DB inventory, migrations and authentication runtime are **NOT RUN** in009. This addendum changes only009's two documents and result; future025 owns the named installation/codec implementation. Full009 core acceptance still awaits actual016 evidence.


## Addendum — native voice candidate review, 2026-11-16

**D09-native-voice-20261116: exact metadata reviewed; user-media runtime NOT ADMITTED.** Earlier r3/r4/r5/WA admissions and provider/licence/codec-origin holds preserved. Current009executor performs delegated technical review; no owner signature/full009 completion claimed.

Investigated exact Debian trixie linux/amd64 standard **ffmpeg/ffprobe7:7.1.5-0+deb13u1 + libopus0 1.5.2-2**. Signed indexes, ten exact .deb hashes, seven source files, extracted ELF identities/NEEDED/GLIBC constraints and binary libopus configuration recorded in [section14](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#14-native-voice-candidate-review--d09-native-voice-20261116). Static source/binary evidence does not prove executed codecs, complete dependency closure or admitted image.

Fresh Debian FFmpeg trixie tracker:111open+1undetermined, including relevant Ogg/Matroska probing and MP4 parser issues. Official9.0.2 is also described as affected by those two entries. Candidate rejected for user media until exact remediation/applicability and full native runtime gates pass. Standard Debian FFmpeg binary is GPL-2+, not blanket LGPL; opus per-file BSD/notices/patent-licence references does not establish all codec/distribution rights.

[Admission](../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-20261116/admission.json) and [consumer handoff](../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-20261116/consumer-handoff.md) ready for remediation planning.009retains admission;015/102own separately scoped fixed runtime image/closure/ABI/licence/security outputs;021owns approved entrypoint and actual synthetic codec fixtures;060owns adapter/workflow and V3 shared two-flock-slot/common30sdeadline/private-file recovery. No task/DAG/product/Make/Docker/manifests/lock/shared-status edits or downstream task started.060remains blocked; full009 NOT_DONE.


## Addendum — native voice remediation revision 2, 2026-11-16

Revision1 Debian rejection/report/admission remain unchanged. [Section15](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#15-native-voice-remediation-review--revision-2-2026-11-16) assesses signed9.0.2, current release9branch, exact merged upstream backport commits and pinned master **cc36bf4f5bb67652ce97ed834ae4eeb32a2a0de4**.

Prefer source-only native build investigation of that master archive SHA256 **e17ed6449984659af085bc0a06c95532f5fb14dc60003cb8706ad5669e712771**, paired with verified Opus1.5.2 source. Master contains examined Vorbis-probe/MP4-pssh/AAC fixes. Official9.0.2 signature verifies but those source fixes are absent; the full MP4 backport series has explicit APIchanges/version conflicts, so no automatic patched-release recipe is admitted. Master commit is unsigned; archive hash and canonical upstream provenance are recorded without an invented signature.

[Admission r2](../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-remediation-r2-20261116/admission-r2.json) and [handoff r2](../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-remediation-r2-20261116/consumer-handoff-r2.md) provide015/102 exact source/patch/licence/ABI/build metadata and112-case primary-reference applicability inventory. Open unmerged IMF fix, undetermined H264 case, malformed primary commit reference, nonexact source postimages and actual minimal-profile exclusion/semantic checks remain explicit gates. Postimage presence is not runtime/security PASS.

Source remediation metadata ready for015/102planning; **runtime not admitted**,060still blocked, full009 NOT_DONE. No installation/build/productDocker/Make/manifests/lock/shared-status changes.021/060actual native harness/workflow and all prior provider/licence/codec-origin/live holds preserved.

## D09 native readmission — 2026-11-16

Technical decision by the MB4-009 executor under current scoped dispatch and approved execution brief: **exact candidate admitted for bounded internal synthetic development**. This does not assert an owner signature or coordinator acceptance of the new bytes. Existing approvals, original report/failure history and provider/release restrictions are preserved.

Candidate linux/amd64 `sha256:24ada2c84965d447a1ab88617dbc04e0a182f060b7f3bdb3b0d0d93b3cfe2888`; ffmpeg `3872041df30df0eecc180ebc3d7987fb90e1f1debb8b617d141a4e211cfb9541`; ffprobe `58ed365da38129fe05d0e4a657f4e74620647875b34eb2aab43fcc1e779e726e`. Reviewed exact configure-only patch `c3b7cf8270c13afcad037b34e71987f780796b49bbba2b47d1a94b4682f26bdf` removes video filter selection/registration; six audio registrations remain. Shared video symbols/metadata parsing remain explicitly present.

[Consumption metadata](../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/admission.json), [security/source/profile/licence decision](../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/security-decision.md) SHA256 `f83e6631fd36c064c2d9bbe745cfdf6c80c5d5118689d98ac662bb424d5b499e`, [112 per-CVE decisions](../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/per-CVE-decision.json) SHA256 `53c4194ddd0187447820de2945a3e3d4888c2f6b5e3bed39c613da26ab89c25f`. Seven fixed-source applicability decisions,104 exact component exclusions and one referenced-tool exclusion with30999 description conflict; no all112-fixed or behavioral PASS claim. Source checks cover MP3 included template, FLAC reverse-scoring/prev invariant, Vorbis one-init flag, HDR bit placement, IAMF allocation guard, empty-string replacement and iterative MOV pssh free/append. Compiler/header/object absence alone grants no exclusion.

`runtimeAdmission=false; devOnlyAdmission=true; readyFor060BoundedDevelopment=true; readyFor060Execution=false; fullTaskDone=false`. The false060 execution flag retains full/general task readiness; the affirmative development grant is independently specified. No060 workflow started. Use only approved Make/Docker, exact digest/binaries, controlled finite synthetic fixtures, fixed C locale/environment, non-root/read-only/network-none/cap-drop/no-new-privileges and bounded resource/time/output/private-mount/kill-remove-reap guards from admission.json. No user/customer/provider media, arbitrary argv/environment, writable host libraries or external distribution.

The master archive remains unsigned; its hash binds bytes, not an upstream signature or independent Git Merkle/ancestry proof. All11239 source regular files match the pinned archive. Minimal ten-file runtime libc/libm/loader/copyright now byte-match signed-index Debian libc6 2.41-12+deb13u4; exact corresponding source archives are acquired and archive-signature/checksum verified. Developer-dsc signature was unavailable and is not claimed. LGPL/Opus/glibc notices and conservative IJG companion are retained; release/source-relink/patent approval remains separate.

V3 source permits containers without a finite codec whitelist. Its snapshot apt ffmpeg declaration is not a runtime inventory; candidate23 decoders and six fixtures do not establish full parity. General libc security is not universally cleared: current no-dsa cases and four429-blocked advisory requests remain explicit. [Concrete owner handoff](../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/handoff.json) covers baseline codecs, two generated scalar header exports, libc general admission,30999 mapping, proportionate wider regressions and060 lifecycle. Existing core/WA, PHP/tunnel/MAX/GPL3/MPL2/MLOW/seed/live/release holds unchanged.

Input reports independently SHA256 verified:009r2 `5eb09af7dd7f4ff15f63c7d93a91dc3617d7e9f5f84f1559254a5c9a861b2da2`;102r2 `9edc0ad0d3af1fed1f8ca61bf6e5ffc0553edc704e35ff65ba2c0c461f142587`;021r2 `01fedae98cb60c77e34d189cdd44e409784e57a10e9d3730a1cd6b6aa3ee9bb2`. All345+487+1198 evidence entries matched.021171 native processes/122 assertions consumed without rerun; parser CLI remains unavailable(exit8), not PASS. [Final report](../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/report.json) and [report checksum](../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/report.sha256) record actual changed bytes and limitations.

## D09 separate native interoperability profile — 2026-11-16

Scoped decision maker: MB4-009 executor under this dispatch/approved execution brief; coordinator acceptance of these bytes pending, no new owner signature claimed. **boundedBuildAdmission=true** for a NEW separate linux/amd64 scratch candidate; bounded future synthetic diagnostics only after exact static preflight. Current combined candidate does not exist: devOnlyAdmission=false, generalRuntimeAdmission=false, fullTaskDone=false, readyFor060Execution=false. Original exact scratch devOnlyAdmission and noImageCopyIntoUnreviewedTools remain unchanged.

Use exact native scratch24ada2... and Node base5adad6...;17 pinned regular files plus named notices. Node26.13.0 SHA0adde40d... and existing flock SHA231d0d... need no new package/FFI/Chelper. Shared libc/libm/loader bytes match native exactly. Omit pnpm/buildtools/shell/setpriv/timeout; timeoutGPL3 and pdeathsig alone do not satisfy cleanup. Added Node/GCC surface received separate scoped review, not automatic inheritance of104 FFmpeg exclusions. D05-r3 T8/D13-r2 port+infrastructure composition permits initial direct-child adapter/harness; no new public service/protocol selected.060 owns any later private process binding.

102 may construct the exact new candidate and finite synthetic diagnostics under [machine-readable grant](../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/admission.json) and [file pins](../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/candidate-file-pins.json), with full closure/digest/mode preflight, nonroot/network-none/read-only/capdrop/cgroup bounds, fixedenv/argv, privatefinitepaths, absolute30s including kill/reap/cleanup and no Docker socket/hostexec/realinput. Final helper/runtime review remains pending; no circular demand for general admission before candidate construction. Two directory-owned flock slots must span the entire logical preparation across workers/crash; current instance counter/start abstraction is not proof.

Closed generated-header export gap: avconfig975611.../ffversion029e83... match previous compiler hashes from same97d397... diagnostic image, never started or rebuilt. Signed V3snapshot20261001 pins FFmpeg7:5.1.9-0+deb12u1; source Debian standard recipe enablesGPL. [Reference recipe](../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/v3-baseline-recipe.json) pins9 FFmpeg binaries/source/index;102 still owes full transitive solverlock and real allowed-container/audio-codec intersection. V3 has no finite codecwhitelist;23 selecteddecoders do not prove parity.

[Primary security/API review](../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/decision.md) narrows loader0022/0023 to forbidden privileged preconditions and0024 to Power8 (candidateamd64); other libc/GCC general callpaths remain open, no-dsa is not fixed.0027/0028 primaryrequests429 retained.30999 CNA description remains inconsistent with explicit upstream zmqsend memleak fix; no universalbprint clearance. [Owners and required proofs](../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/handoff.json):102 packaging,060 real job/slot/deadline/cancel/reap/private-media adapter,021 independent lifecycle evidence,009 final exactclosure/security/codec review. Prior core/WA approvals and PHP/tunnel/MAX/GPL3/MPL2/MLOW/provider/live/release holds preserved; no sharedstatus/task/DAG/product files changed or nexttask started.

## MB4-009 — expanded native codec BUILD-only profile — 2026-11-16
- Separate additive decision: `prog/.cache/messagebox-v4/MB4-009/native-codec-expansion-profile-20261116/admission.json`; exact configure/source/input pins: `proposed-build-profile.json`. Technical decision by dispatched009 executor; coordinator acceptance/owner signature not claimed.
- Allow future separately dispatched102 cache-only build of same master cc36bf4/e17ed644… + exact audio-only configure patch c3b7cf82… and static Opus1.5.2. Add72builtin decoders/11parsers (95requested decoder implementations/17parsers total);96new/select nodes reviewed. No new external codec libraries. avc is on2avc audio, IAC shares IMC, XMA parser registers XMA2 only.
- Inspect124Ctranslation units/339conservative source+include files, all archive-bound. 121LGPL headers+WebRTCBSD3ilbc+2MITNellymoser; preserve full notices and LGPL corresponding source/build/relink materials. No GPL reference copying/product waiver; patents/distribution remain separate.
- All112priorCVE cases reassessed:100proposed-disabled targets require new generated-config/object/header confirmation;6unchanged source fixes reused;5active/shared fixes revalidated from complete upstream posthunks+callpath invariants (125072/125073/125103/125203/66039). No inherited104exclusions/no generic malformed-filePASS/no112behavioral rerun demand.30999 description-vs-reference conflict remains open.
- Minimal build remediation: explicit disable-hardcoded-tables, removing need for tablegen execution; remove old ffmpeg version/buildconf and ldd execution from future recipe. Same configure-only patch; no media-algorithm change needed for five reviewed fixes. Actual generated config/ELF/ABI/source/header/notice closure reviewed AFTERbuild BEFOREtarget execution; no finalimage-before-build circular gate.
- boundedBuildAdmission=true; diagnosticExecutionAdmission/runtime/userMedia/release/fullTaskDone=false. Old exactimage/no-copy grants and consumed diagnostic/reference claims immutable. Node/flock/loader/libc/libm/support bytes inherited exactly; only rebuilt ffmpeg/ffprobe can change. Unknown new dependencies STOPfor009review.
- Preserve95UNVERIFIED IDs/483pairs as individually owned machine-readable obligations in remaining-source-obligations.json;190global registered IDs are not allowed-container proof. No finite whitelist or unsupported-by-design exception; no runtime/codec parity claim.
- Remaining libc/GCC/no-dsa/source-relink/patent/CNA holds retained.102build/staticproof;021targeted source/codec verification;060actual two shared whole-job flockslots, one30s including cleanup, cancellation/crash/reap and bounded provider inputs. No new service architecture selected.
- This stage performs static metadata/source review only:0build/0native/0helper/0media/0reference execution. Existing source/reference/attempt history preserved. Full009 remains NOT_DONE. STOP after this stage.


## MB4-009 — separate finite bin2c build-helper decision — 2026-11-16

- Scoped technical decision by dispatched009 executor; no owner signature/coordinator acceptance of these bytes claimed. SEPARATE conditional grant; all old D09 grants, generated-helper prohibition for other utilities and attempts remain intact.
- helperBuildAdmission=true and helperExecutionAdmission=true ONLY for exact bin2c source da86e3e… (2283bytes), archive cc36bf4/e17ed644…, exact gcc compile/link argv in configured dryrun. Only graph.html→graph.html.c/graph_html and graph.css.min→graph.css.c/graph_css. Source/Makefile/assets/CLI resource callers12files archive-exact;118pins and2historical document prefixes verified.
- Full control flow reviewed: argc4 excludes arbitrary basename/name paths; one-byte read buffer, unsigned count bounded2153/6655, constant formats/literal symbols. TerminalNUL yields array2154/6656 with len2153/6655. C text13016/40026bytes,total53042. Exact CSS sed/tr pipeline hash c0301a… independently checked as metadata preview only.
- Source ignores output fprintf/fclose errors:102 MUST validate complete generated grammar/tokens against pinned input, length/NUL/file size and record C SHA256 BEFORE resource-object compilation. Exit0 insufficient. No replacement emitter, source/algorithm patch or product Make/Docker/lock changes.
- Exact prepared image1fa9fd… may be reused after static input/toolchain/deb/config provenance checks inside bounded nonroot/networknone/readOnly/capDrop/noNewPrivileges Make/Docker job. Historical initial BuildKit preparation lacked explicit CPU/memory caps; no retroactive conformance or repeated unbounded preparation. Future effective cgroup/storage/log/deadline bounds mandatory.
-102 owns postcompile/preexec gate: newly built binary hash; full including-system-header closure (MMD excludes system headers), compiler/startfile/library provenance and static ELF/loader/NEEDED/symbol/mode checks. Binary hash cannot precede compilation. Exact PASS permits TWO commands without renewed009 approval; missing proof/drift STOP009/coordinator. Only NEW102cache recipe/guard implements whitelist; old scripts immutable.
- Complete MIT-style helper notice31dd51… retained; it does not relicense resource bytes. Preserve FFmpeg LGPL asset/resman/caller/source/build/relink and prior notices. Arrays link into ffmpeg CLI, not ffprobe resource list; resource compression stays0. HTML remote logo/JS URLs remain inert; no fetch/render/serve/browser/print_graphs-output/new dependency grant.
- Machine-readable exact argv/pins/env/mounts/resource/buffer/deadline/preexec/postgeneration conditions: prog/.cache/messagebox-v4/MB4-009/build-helper-bin2c-profile-20261116/admission.json SHA256 2bd880c5bb75c52ca80479a42a827e8d2a66eb0894fb29abcf1ec1d3c35dfe7d. Source rationale/receipts/handoff/manifest alongside.
- NativeTargetExecutionAdmission/diagnosticExecutionAdmission/runtimeAdmission/generalRuntimeAdmission/userMediaAdmission/releaseAdmission/fullTaskDone/taskDone/codecParity=false. This009 stage:0build/0helper/0target/0media/0reference executions. Existing95decoder/17parser config,112CVE/object/ABI/notices gate remains before first target execution.95unknown IDs/483pairs/libcGCC/CNA30999/source-relink/patent/provider holds retained; no repeat accepted unchanged112/reference/native/browser tests required.
- Owners:102 bounded build/helper/output/static candidate receipts;009/coordinator target postbuild review;021 later codec/lifecycle;060 actual whole-job slots/deadline/cancel/reap. Registry/dashboard/queue/status/task/DAG untouched. Ready handoff; STOP without next task/delegation.


## MB4-009 — локальные доказательства выпуска от 2026-11-28

В выбранной стратегии подтверждены даты публикации и SHA-512 всех 547 npm-позиций на момент холодной установки, 13 OCI-пинов linux/amd64 и состав ОС 17 образов. Сохранены текущие проверки lifecycle, происхождение PHP/Composer и привязки ограниченных проверок Telegram, MAX и WhatsApp к точным входам. [Отчёт](../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/report.md)

Выпускной допуск остаётся открытым. Для PostgreSQL `18.6-1.pgdg13+2` первичная исходная поставка подтверждает пересборку 18.6 без изменения исходников. PostgreSQL публикует 52 исправления в 18.7, включая CVE-2026-120154. Открыты оценка применимости, привязка проверок к точным API/Web OCI, полный комплект notices и артефакты native-упаковки MB4-102. Объём принятых допусков задан их неизменяемыми снимками. [Сверка PGDG](../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/postgres-security.json) · [Список PostgreSQL 18](https://www.postgresql.org/support/security/18/)

## MB4-009 — приёмка локального входа MB4-104, 2026-11-30

Принимаются два точных локальных API/Web профиля linux/amd64 из официального proof MB4-104 `5e1b399804b110acc68f43d78702a4c97797f565bcdc5dc9258f3db7b4579b55`. Два независимых запуска дали одинаковые tar для каждого профиля. Сохранены frozen lock, два расчёта возраста 547 npm-публикаций, идентичность исходников, runtime-инвентари, SBOM и Web chunk inventory. [Отчёт MB4-009](../../.cache/messagebox-v4/MB4-009/owner-tree-after-local-oci-104-20261130/report.md) · [Матрица D09](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#mb4-104--локальные-oci-и-остаток-d09-2026-11-30)

Итог D09 — **BLOCKED**. Владелец утверждает точный выпускной состав и границы допуска после профильных проверок на выбранных байтах, оценки advisories и комплектации notices. Локальные native квитанции сохраняют свой объём. Первичное происхождение и условия поставки проверяются по соответствующим артефактам. MB4-102 отвечает за последующую выпускную упаковку и штатный runtime. [Открытые критерии и владельцы](../../.cache/messagebox-v4/MB4-009/owner-tree-after-local-oci-104-20261130/report.md#критерии-d09-которые-остаются-открыты)


## MB4-009 — локальный runtime точных OCI API/Web, 2026-11-30

Штатные OCI из MB4-104 прошли 9 HTTP-проверок на изолированной Docker-сети с PostgreSQL 18.6. Прямые liveness и readiness, HTML точного Web и GET к API через Web подтверждены. Остановка PostgreSQL дала `503 DEPENDENCY_UNAVAILABLE` напрямую и через Web при liveness 200. [Отчёт и доказательства](../../.cache/messagebox-v4/MB4-009/owner-tree-local-oci-runtime-acceptance-20261130/report.md)

**D09 — BLOCKED.** Остаются решение владельца по выпускным пинам и объёму, оценка PostgreSQL/ОС и 19 совпадений во встроенном npm CLI базового образа API, полный комплект notices и первичное происхождение native компонентов. Прежние решения, ограниченные профили и выпускные условия сохраняются в своих квитанциях. [Сводка состава и владельцев](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#mb4-009--точный-локальный-smoke-и-статические-доказательства-2026-11-30)


## Дополнение от 2026-11-30 — выбор состава-кандидата MB4-009

По [прямому поручению владельца](../../.cache/messagebox-v4/MB4-009/owner-authorized-release-composition-20261130/handoff.md) утверждён минимальный состав-кандидат Core для `linux/amd64`. Область — внутренняя поставка API, Web и приватной БД. Web использует штатную раздачу SPA и same-origin HTTP/1.1 proxy на 8080. Допуск к выпуску **BLOCKED**.

- API baseline `sha256:acdb3234fed55711d90b4493611aa6491cc59f9ace5bec5b39a869c6af6cff38`, Web baseline `sha256:fb9d4e524ad77b5da8c40c795649e4d308e559d4c87c01e6e4325c56576a8866`. Приняты для ранее подтверждённого синтетического профиля. До выпуска нужны исправленный Node runtime для API, disposition встроенного npm CLI, оценка Debian/Alpine/vendor, notices и профильные проверки на exact OCI.
- PostgreSQL `18.6-1.pgdg13+2` `sha256:e923a22ac074261dd73970c57edf659475bf0497cb9456f17d98ed7cdd3ca913` отклонён для выпуска. Допуск ограничен прежним синтетическим стендом. Замена к квалификации — PostgreSQL `18.7-1.pgdg13+5` `sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3`. Подтверждены источник исправлений 18.7, metadata Docker Official Image и подписанный PGDG. На exact OCI изолированный smoke дал 9/9 HTTP, `psql` подтвердил версию и роль. Остаются полная совместимость, disposition libpq/PGDG и ОС и комплект notices.
- В поставку Core не включены отдельные build/test/browser инструменты, Ubuntu/Chromium, PHP/Composer oracle, native профили Telegram/WhatsApp/MAX/Voice, самостоятельный публичный SDK/D03, внешние режимы D05 и Nginx B/njs. Существующие допуски разработки и синтетики действуют в своих границах. Новый scope, digest или конфигурация требуют повторной оценки затронутых условий.

**Полный MB4-009 — BLOCKED.** Редакция фиксирует решение по составу, без исключения security, provenance или license условий. MB4-102 ожидает полного DONE. Боевые подключения, production, публикация образов, развёртывание, активация и cutover у владельца. [Матрица D09](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#дополнение-от-2026-11-30--состав-кандидат-и-выпускные-условия) · [Отчёт, критерии и владельцы](../../.cache/messagebox-v4/MB4-009/owner-authorized-release-composition-20261130/report.md)

## Дополнение от 2026-11-30 — API OCI из MB4-105

**Полный MB4-009 — BLOCKED.** Для утверждённого синтетического профиля Core `linux/amd64` принято точное API OCI `sha256:269309a47f0f288e47d4082a6c02bdd23519909ae96dc18157fd842f2f33bca7` на ранее выбранной базе Node 26.13.1. Web `sha256:fb9d4e524ad77b5da8c40c795649e4d308e559d4c87c01e6e4325c56576a8866` и PostgreSQL 18.7 `sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3` подтверждены в том же изолированном smoke MB4-105, 9/9 HTTP. API на 26.13.0 сохраняется в историческом evidence MB4-104. [Отчёт и сверка](../../.cache/messagebox-v4/MB4-009/owner-tree-after-node-105-20261130/report.md)

- На принятых байтах закрыта прежняя оговорка по 15 CVE Node core из ноябрьского релиза. Глобальный npm CLI 11.20.0 остаётся в образе. На точном инвентаре подтверждены 19 совпадений диапазонов. HTTP-процесс запускает `node dist/main.js`. Выпускная оценка обращения к CLI при эксплуатации остаётся открытой. [Релиз Node.js](https://nodejs.org/en/blog/release/v26.13.1) · [Реестр npm](https://registry.npmjs.org/npm/11.20.0)
- Для Debian API 16 из 18 прежних записей ниже порога закрыты по версии пакетов. В точных API и PostgreSQL 18.7 всё ещё ниже порога `libzstd` и `shadow`. Debian/PGDG/libpq, Alpine/vendor, комплект notices, профильная приёмка Core и первичные native входы остаются условиями выпуска. [Debian Security Tracker](https://security-tracker.debian.org/tracker/) · [Матрица D09 и владельцы](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#дополнение-от-2026-11-30--приём-api-oci-из-mb4-105)

MB4-102 ждёт полного DONE MB4-009. Боевые проверки и выпуск у владельца.

## Дополнение от 2026-11-30 — сверка границ MB4-009

**MB4-009 — BLOCKED, D09 открыт.** Закрыты выбор точных байтов Core, документальные части TARGET-008 и прежний разрыв по tooling/frozen lock. MB4-104 подтвердил воспроизводимость API/Web. MB4-105 подтвердил Node 26.13.1, strict check, сборки и 9/9 HTTP на точном Core. Пределы этого допуска и отдельные выпускные критерии сохранены. [Сверка критериев и точных байтов](../../.cache/messagebox-v4/MB4-009/owner-d09-status-source-of-truth-20261130/report.md)

Для полного D09 строки 96–97 и 100 требуют оценки применимости security и документного подтверждения notices для выбранных компонентов, а также первичных источников и условий native-поставки. Утверждённый Core содержит глобальный npm CLI в API, njs и другие модули в Web и отдельный PGDG libpq5 в БД. Штатный Web-конфиг не загружает njs. Компоненты `@humanfs/types`, `drizzle-kit` и `natural-compare` отсутствуют в слоях Core и Web chunks. Их прежние оговорки действуют в области артефактов с этими пакетами. [Состав по слоям](../../.cache/messagebox-v4/MB4-009/owner-d09-status-source-of-truth-20261130/verification.json)

Для выбранной стратегии TG/MAX/WA до MB4-102 нужны первичные данные по NTgCalls и его вложениям, отдельным native wheel-компонентам MAX и встроенным MLOW payload WA. MB4-102 после полного DONE принимает эти входы, собирает артефакты и проверяет ABI/hooks, lifecycle и упаковку. Профильная приёмка Core, выпускные Voice/D03/D05/ingress сценарии и боевые проверки имеют собственных владельцев. [Матрица границ](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#дополнение-от-2026-11-30--сверка-границ-mb4-009)

## 2026-11-30 — MB4-009, уведомления Core и происхождение нативных пакетов

Из точных Core OCI извлечены уведомления, включая 228 Debian/PGDG copyright, Nginx njs COPYRIGHT и Onest OFL. Зафиксированы 53 Alpine APKBUILD и тексты семи npm-пакетов Web. Для NTgCalls 3.0.5 найдены первичные исходники релиза и уведомления из точного wheel. Три MAX wheel сверены с PyPI. Подтверждены FFmpeg 8.1.1, рецепт libSRTP 2.7.0 и OpenSSL 4.0.3 в PyCA. Все три WhatsApp MLOW seed совпали с точным коммитом meowcaller.

Открыты исходные критерии 96–97 и 100. Остаются итог по advisories Debian/npm CLI/Alpine/PGDG и полнота notices Core, соответствие точной сборки NTgCalls и отдельных MAX ELF исходникам и условиям поставки, а также первичные входы и условия распространения MLOW. MB4-009 BLOCKED. MB4-102 ждёт полного D09. [Отчёт и точные хеши](../../.cache/messagebox-v4/MB4-009/owner-primary-provenance-20261130/report.md)

## 2026-12-01 — MB4-009, пины и проверка локального Core

**MB4-009 BLOCKED, D09 открыт.** Кандидат Core linux/amd64 прошёл 11/11 синтетических HTTP-проверок API, Web и БД. PostgreSQL прошёл синтетические FORCE RLS, LLVM JIT и логическое восстановление. Подтверждены подписанные Debian и PGDG pins, четыре файла исправлений API/БД и точная libpq5. В API распределяемые слои очищены от глобального npm/npx. Web использует официальный Nginx 1.30.8 Alpine slim. Принятые слои приложений MB4-105 и MB4-104 сохранены побайтно.

- API manifest `sha256:74c7f0ba969412bbce2ac2ac569221ba11e408de93e354d535e6198d9beb5b09`. Node 26.13.1 базовый manifest `sha256:73c2e404ecdc6a8a8d7febe36ac62fab221fb61627659334a8855a2c198da7a0`.
- Web manifest `sha256:35c8adc6def2dd957c150aec3aefd6a8412fd0d0c3d5a12afa538f2e2610f259`. Nginx 1.30.8 Alpine slim базовый manifest `sha256:2ffee964b2052318d42de4243ea2a4eca5d2260049f872a95f115987e80cc81e`.
- PostgreSQL manifest `sha256:daac1dcceae348005d2883c77fd8e636657620ea7ea14c15bacf85a104e8d6e7`. PostgreSQL 18.7 базовый manifest `sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3`.

Открыты строки 96–97 по применимости оставшихся системных записей и комплектности атрибуции Alpine. Строка 100 остаётся открытой по первичным данным NTgCalls, условиям поставки и security выбранных MAX wheels и происхождению MLOW в WhatsApp. Эти optional-профили не входят в Core. Полный DONE MB4-009 остаётся входом MB4-102. Выпуск и реальные подключения оставлены владельцу. [Отчёт и точные пины](../../.cache/messagebox-v4/MB4-009/core-security-readiness-20261201/report.md) · [JSON результата](../plans/0067-messagebox-v4/execution-run/results/MB4-009-core-security-readiness-native-provenance-20261201.json)

## Дополнение 2026-12-01 — источники четырёх компонентов Alpine

Для точного Web OCI Nginx 1.30.8 подтверждены release-файлы Alpine 3.24.4, 18 уникальных ключей из recipe, 14 файлов исходного набора baselayout и 118 сертификатов из точной версии Mozilla NSS. Итоговые `passwd` и `group` содержат единственное добавление системной записи Nginx к оригинальным Alpine-файлам. MPL-2.0 получена у Mozilla, тексты GPL-2.0-only и MIT сверены по SPDX v3.26.0. Для условий поставки нужна отдельная сверка атрибуции MIT и комплектации notices. Критерии 96–97 и 100 остаются открыты. [Квитанция источников](../plans/0067-messagebox-v4/execution-run/results/MB4-009-alpine-source-attribution-20261201.json).

## Дополнение от 2026-12-01 · Кандидат Telegram NTgCalls 3.0.7

Проверены точный SHA-256 CPython 3.12 linux/amd64 wheel, производственный Sigstore/TUF и подписанная GitHub Actions identity. Источник wheel привязан к commit 6cbf3c5404e00f72dcefb85c6b8fb856f7078557, workflow build.yml и run 43197852926. При неизменных PyTgCalls 3.0.0 и Telethon 1.45.0 синтетические Docker прогоны дали 95/95 для 3.0.5 и 3.0.7. В обеих тестовых копиях одинаково исправлена подготовка SQLite. Подтверждены 13 методов native binding и форма playback descriptor. Проверены верхнеуровневая лицензия wheel и первичные pinned рецепты FindFFmpeg, FindGLib и FindWebRTC. Для рабочего допуска 3.0.7 нужны соответствующие build/relink исходники статических компонентов, оценка их применимости и точный package rebuild. Строки 96–97 и 100 сохраняют открытые критерии. [Квитанция](../plans/0067-messagebox-v4/execution-run/results/MB4-009-ntgcalls-attested-compatible-candidate-20261201.json)

## Дополнение 2026-12-01 — уведомления точного Core Web

Для локального Web OCI `sha256:35c8adc6def2dd957c150aec3aefd6a8412fd0d0c3d5a12afa538f2e2610f259` сохранены 11 установочных скриптов APK, точный текст LGPL 2.1 для `libintl`, атрибуции утилит musl и первичные тексты для Mozilla CA, Nginx и Web. Архив привязан к 21 установленному APK и прошёл побайтовый повтор. Для `alpine-release` и `alpine-keys` ещё нужна авторитетная MIT-атрибуция. Строки 96–97 и 100 карточки остаются открыты до сверки выпускного комплекта и advisories, привязки статических входов TG/MAX и получения соответствующих исходников WhatsApp MLOW либо принятой замены. [Квитанция](../plans/0067-messagebox-v4/execution-run/results/MB4-009-core-web-notices-and-apk-scripts-20261201.json)

## Дополнение 2026-12-02 — исходники установочных скриптов Core Web

Для локального Web OCI `sha256:35c8adc6def2dd957c150aec3aefd6a8412fd0d0c3d5a12afa538f2e2610f259` подтверждено побайтовое соответствие 11 установочных скриптов первичным исходникам упаковки. У Alpine 7/7 сверены с Git-объектами точных ревизий aports. У Nginx 4/4 совпали в `pkg-oss 1.30.8-1`, официальном APK с проверенной подписью RSA256 и OCI. `COPYRIGHT` совпал по тем же трём входам. Полный архив `pkg-oss` с SHA-512 из рецепта остаётся выпускным входом владельца Web-артефакта. Строки 96–97 и 100 карточки остаются открыты по полному комплекту notices, системным advisories и нативным TG/MAX/MLOW. [Квитанция](../plans/0067-messagebox-v4/execution-run/results/MB4-009-core-web-apk-packaging-provenance-20261202.json)

## Дополнение 2026-12-02 — текущий lock D05 и точные Core Web APK

**MB4-009 BLOCKED по строкам 96–97 и 100.** В текущем lock прямой API-пин `ws@8.21.0` и типы `@types/ws@8.18.1` прослеживаются до отдельного локального допуска MB4-064. Для `ws@8.21.0` npm подтвердил high `GHSA-37g9-w4hg-h9qr`. Опубликованный Call Media WebSocket использует библиотечный automatic PONG после допуска соединения. `ws@8.23.0` проверен как вариант B по SRI, первичному тегу, API и результату npm bulk. Смена пина требует решения владельца, инструментального lock и профильного синтетического прогона MB4-064. Исторический API OCI имеет собственный точный инвентарь без `ws`. [Отчёт и точные хеши](../../.cache/messagebox-v4/MB4-009/d09-completion-audit-20261202/report.md)

На выбранном Web OCI, linux/amd64, 5/5 файлов `alpine-release`, 41/41 `alpine-keys` и 15/17 Nginx APK совпали с подписанным payload. Две замены Nginx принадлежат слою приложения. Пин архива `pkg-oss` относится к ветке Dockerfile для сборки на остальных архитектурах. Идентичность x86_64 APK подтверждается подписью и сверкой с OCI. Для комплекта поставки остаются первичная MIT-атрибуция Alpine, соответствующие исходники и комплект notices. По точному Web оценены все 18 special records прежнего снимка Alpine. Остаток Debian/Alpine/PGDG/libpq, статические входы Telegram/MAX и исходники MLOW сохраняют D09 открытым. [Матрица и владельцы входов](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#дополнение-2026-12-02--сверка-d05-и-точного-core-web)

## Дополнение 2026-12-02 — `ws@8.23.0` принят и применён

По указанию владельца применён исправленный пин `ws@8.23.0` для прямой зависимости API и существующего dev override `jsdom@27.0.1>ws`. Он удовлетворяет заявленному диапазону jsdom `^8.18.3`. `@types/ws@8.18.1` сохранён. pnpm 12.16.1 сгенерировал lockfile с SHA-256 `76ef45e2d650f0fbf0141393db8b98f50bb327669699f8d11f6b4f2b9fbdfdcf`. Frozen-проверка lockfile прошла. [Генерация](../../.cache/messagebox-v4/MB4-009/ws-pin-20261202.U7K6459O/lock-only-generate.log) · [Frozen-проверка](../../.cache/messagebox-v4/MB4-009/ws-pin-20261202.U7K6459O/lock-frozen.log)

D09 фиксирует выбор, происхождение, оценку безопасности и условия использования зависимостей. Сборку API по новому lock и профильные сценарии Call Media выполняет MB4-064 на своём этапе. Проверки готовых образов Core и упаковка нативных runtime принадлежат принимающим этапам. По D09 открыта оценка оставшихся системных зависимостей, лицензионных уведомлений и первичных материалов Telegram, MAX и WhatsApp MLOW. [Матрица D09](../plans/0067-messagebox-v4/decision-records/dependency-versions.md#дополнение-2026-12-02--исправление-пина-ws-и-границы-проверок)

## Дополнение 2026-12-02 — публичный источник MLOW для V4

Принят публичный `wacore 0.8.0`, commit `f326af669b36263a23ecbf682ab64580098b1faa`, как воспроизводимый источник трёх точных MLOW payload для Go-адаптера V4. Проверены checksum crates.io, побайтовое совпадение всех трёх файлов и MIT из зафиксированной upstream-ревизии. Выбор сохраняет существующую архитектуру Go runtime. Публичный архив даёт входы упаковки, генераторы и схему. Исходные JSON-дампы C-референса отсутствуют в публикации. Условия распространения объединённого WhatsApp-бинарника учитываются в выпускном профиле.

Снята зависимость подготовки трёх payload от приватного репозитория. Для полного D09 остаются итоговая оценка системных зависимостей и уведомления Core, статические входы и notices Telegram, а также bundled media/crypto MAX. [Квитанция с точными входами](../plans/0067-messagebox-v4/execution-run/results/MB4-009-public-mlow-core-inputs-20261202.json)

## Дополнение 2026-12-02 — зафиксированы архивы Telegram и MAX

Для кандидата Telegram NTgCalls 3.0.7 проверены опубликованные статические входы FFmpeg 9.0.2, GLib 2.90.1 и WebRTC m157.8103.4.1. Для MAX зафиксирована совместимая по метаданным пара `cryptography 51.0.0` с OpenSSL 4.1.1 и `pyOpenSSL 26.5.1`. Подготовлены исходники для кандидата SRTP с OpenSSL 3.5.10 и подписанный FFmpeg 8.1.1 для сверки PyAV. Упаковка и испытания выполняются MB4-102. Для всех 32 библиотек `av.libs` получены 19 проверенных архивов исходников. D09 остаётся открыт по системной оценке и атрибуции Core. [Квитанция и хеши](../plans/0067-messagebox-v4/execution-run/results/MB4-009-tg-max-public-inputs-20261202.json)

## Дополнение 2026-12-02 — сверка системных условий Core

Пакетные записи Debian сопоставлены со статическим графом штатных процессов точных API/PostgreSQL OCI. Проверенные вызовы API и PostgreSQL не используют AES-SIV. Доказательство ограничено профилем, зафиксированным в квитанции. Node 26.14.0 сохраняет OpenSSL 3.5.9. Для Web доступны подписанные исправленные Alpine-пакеты и исходный OpenSSL 3.5.10.

Воспроизводимое дополнение к уведомлениям фиксирует MIT-декларации точных Alpine APKBUILD и BSD-текст точного Nginx pkg-oss. Условия выпуска Core открыты по остаточным системным advisories и авторитетной атрибуции Alpine. [Квитанция](../plans/0067-messagebox-v4/execution-run/results/MB4-009-core-system-scope-notices-20261202.json)


## Приёмка D09 для разработки · 3 декабря 2026

По поручению владельца MB4-009 принята как решение о зависимостях для разработки. Выбор опирается на точные версии и хеши Core, зафиксированный pnpm lockfile и проверенные исходные материалы трёх провайдеров. Применяется ранее согласованный порядок, при котором сборки и профильные проверки выполняют принимающие карточки. [Итоговая квитанция](../plans/0067-messagebox-v4/execution-run/results/MB4-009-d09-local-development-done-20261203.json)

MB4-102 проверяет нативную упаковку и runtime, MB4-110 проверяет Call Media на ws 8.23.0. Остаточные системные замечания и атрибуция Alpine привязаны к выпускной приёмке MB4-096 и MB4-099. Решение допускает разработку и синтетическую интеграцию. Право на распространение, выпуск и боевые операции требует собственной приёмки.

## MB4-136 · Декодеры стикеров и MAX-аватаров для локальной разработки · 4 декабря 2026

Для отдельного стенда MB4-136 проверены три точные версии. Архивы сверены по npm SHA-512 и SHA-256. С первичными репозиториями побайтно совпали 33 файла, включая реализации декодеров, сборку Canvas и файлы лицензий. [Архивы, ревизии и хеши](../../.cache/messagebox-v4/MB4-136/run_5df35875a275.xYvIWN3x/registry/upstream.json)

| Компонент | Проверенная ревизия | Назначение и лицензия |
| --- | --- | --- |
| jpeg-js 0.4.4 | `9ccd35fb5f55a6c4f1902ac5b0f270f675750c27` | Декодирование JPEG. Пакет BSD-3-Clause, файл `lib/decoder.js` содержит уведомление Apache-2.0. |
| pngjs 7.0.0 | `f1c25f943efa01a00caa4c017b38abcd7ce749c6` | Декодирование PNG и проверка CRC. MIT, с уведомлениями исходного и производного кода. |
| lottie-web 5.13.0 | `bede03d25d232826e0c9dca1733d542d8a7754fb` | Лёгкая сборка Canvas без движка выражений. MIT, с уведомлениями встроенных компонентов. |

На Node 26.13.0 и pnpm 12.16.1 установка из строгого каталога и повторная автономная установка с frozen lockfile дали один SHA-256 `615c6f3fac6d27ad310d14c544e454d5e6f84dd21713cf92f26e06740b6d8826` у lockfile стенда. JPEG и PNG развернулись в RGBA для шести образцов, включая 4096 × 1 и 2048 × 2048 в каждом формате. Декодеры отклонили короткие префиксы, PNG также отклонил повреждённую CRC. Для продуктовой публикации Media требуется проверять 2 MiB, обе оси и число пикселей до выделения буферов, ограничивать распаковку чересстрочных PNG и повторно проверять полномочия для тех же байтов. [Frozen-установка](../../.cache/messagebox-v4/MB4-136/run_5df35875a275.xYvIWN3x/logs/qualification-frozen-02.log) · [Проверка пикселей](../../.cache/messagebox-v4/MB4-136/run_5df35875a275.xYvIWN3x/logs/qualification-pixels-01.log)

На двух файлах, сохранённых после авторизованного GET, лёгкая сборка Canvas показала по 3309 непрозрачных или полупрозрачных пикселей. В Chromium 156.0.8078.80 у обоих файлов продвинулась шкала кадров, сработали остановка на первом кадре и освобождение Canvas. Образцы содержат один и тот же неподвижный эллипс. Интеграция этой сборки с действующими полномочиями остаётся в MB4-136. [Проверка рендера и исходные SHA-256](../../.cache/messagebox-v4/MB4-136/run_5df35875a275.xYvIWN3x/renderer/renderer.json)

Включение в приложения требует записи точных версий в `pnpm-workspace.yaml` и привязки решения о воспроизведении к нативному дескриптору и серверному SHA-256 в действующей приватной выдаче. Квалификация относится к синтетическому стенду. [Квитанция MB4-136](../../.cache/messagebox-v4/MB4-136/run_5df35875a275.xYvIWN3x/MB4-136-receipt.json)

### 4 декабря 2026 · MB4-136, включение в приложения

В каталоге проекта закреплены `lottie-web@5.13.0` для Web и `jpeg-js@0.4.4`, `pngjs@7.0.0` для API. В браузер загружается лёгкая Canvas-сборка после авторизованного GET и сверки размера и SHA-256. В API декодеры читают всё изображение до передачи MAX-аватара владельцу соединения. Пределы составляют 2 МиБ, 4096 пикселей по каждой оси и 4 194 304 пикселя на изображение. [Каталог](../../pnpm-workspace.yaml) · [Манифест Web](../../apps/web/package.json) · [Манифест API](../../apps/api/package.json)

pnpm 12.16.1 сгенерировал проектный lockfile с SHA-256 `0528227ef696008bbe40a466ec9d1adce0ce625c0de88833ccd6a7b660a5ea0c`. Повторная frozen-установка прошла без сети. Сверены npm integrity, лицензии и 33 файла из закреплённых исходных ревизий. Для этих трёх пакетов lockfile добавил только их собственные записи. [Lockfile](../../pnpm-lock.yaml) · [Сверка установленных файлов и декодеров](../../.cache/messagebox-v4/MB4-136/implementation-dvGtZi0T/out/pixels.json) · [Квитанция MB4-136](../plans/0067-messagebox-v4/execution-run/results/MB4-136-sticker-avatar-done-20261204.json)
