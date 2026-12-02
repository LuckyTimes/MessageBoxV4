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
