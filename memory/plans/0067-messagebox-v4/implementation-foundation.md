# MessageBox V4+ — scoped implementation foundation

- Revision: **MB4-014-r3**, 2026-11-09.
- State: **APPROVED — scoped autonomous development foundation**, MB4-014-r3. D11-r3, D12-r4 и D13-r2 accepted/consumed; scopes и восемь stage gates приняты supervisor. Это документная готовность, не продуктовый PASS.
- Task: [MB4-014](tasks/MB4-014.md), FR-001 / FR-025, TARGET-001 / TARGET-002.
- Authority: [execution brief](execution-run/brief.md), новое поручение владельца 2026-11-09 выполнить development backlog автономно. Routine reversible technical acceptance делегирован supervisor /root; отдельная подпись владельца под этой ревизией не получена и не заявляется.
- Current writer: исполнитель MB4-014; single-writer lease на `memory/project.md` и `memory/status.md` выдан supervisor и проверен в [leases.json](execution-run/leases.json). Обе памяти синхронизированы этой финализацией; дальнейшее общее ведение возвращается координатору.
- Evidence / exact hashes: [MB4-014 result](execution-run/results/MB4-014.json). Исторический [план 0067](../0067-messagebox-v4.md) и planning-only текст taskfiles сохраняются; текущую авторизацию определяет execution brief.

## Goal

Подготовить действующий MessageBox brief и ограниченную последовательность создания foundation, сохранив полный V3 parity и все owner-dirty/TakeRoom материалы. Дать последующим исполнителям точные новые пути, владельцев общей конфигурации, применимые решения и наблюдаемые gates. Этот документ не запускает старый bootstrap, не восстанавливает приложения и не создаёт код.

Пользовательский результат: одна платформа с изолированными кабинетами организаций; platform admin создаёт кабинет и владельца; клиент предоставляет дополнительные доступы; сохранены подтверждённые Telegram/WhatsApp/MAX сценарии V3; предусмотрены SDK/API для единого входа, full-platform iframe и отдельный dialog iframe. По позднему уточнению владельца создаётся возможность последующего связывания; реальная внешняя система, её credentials и разрешённые origins подключаются позже.

Доступ всегда: active membership в своей организации AND роль AND текущие session/dialog permissions AND integration launch scope. Platform admin не получает чтение переписки по факту provisioning. Browser role/tenant/dialogId не являются полномочием. Устаревший ответ, revoke, смена account/tenant и неизвестная capability не обходят эту границу.

## Acceptance

1. Brief покрывает [confirmed requirements](requirements-confirmed.md), FR-001/025 [ТЗ](specification.md), весь неизменённый [реестр 202 audit ID](traceability.md) и согласованный D12. Unsupported, partial, cutoff, unknown и runtime NOT RUN остаются различными состояниями.
2. D11/D12/D13 имеют принятые точные ревизии и hashes. Предложения в исторических ТЗ/архитектуре не становятся принятыми автоматически.
3. Foundation задаёт только перечисленные READ/WRITE дельты, защищённые пути и единичных writers; scope amendments ниже приняты supervisor до соответствующей записи.
4. Project/status/foundation согласованы по текущей авторизации и активному milestone после lease. История сохранена; owner signature не выдумана.
5. Отдельные documentary checks для TARGET-001/002 выполнены. Продуктовая readiness, parity, provider, migration и browser acceptance не выводятся из проверки Markdown.

## Out of scope

MB4-014 пишет только этот документ, `memory/project.md`, `memory/status.md` после lease и порученный execution report. Нет runtime кода, зависимостей, Docker/DB/миграций, source правок, старого onboarding, тестов продукта или запуска следующей задачи. Нет commit/push/branch switch/rebase/reset/clean/restore, удаления owner-dirty, live provider sends, production migration/cutover или публикации. Шаблонный Approved 0001 не даёт новых полномочий.

Полный перенос V3 остаётся 103 задачами существующего [реестра](tasks.json), а не одним foundation milestone. Registry/DAG/taskfiles/rules/dashboard здесь не изменяются.

## Context and input revision ledger

Проверенные host/cwd: `taskstree-local` → `vladimir-CompName`, `/home/vladimir/Documents/MessageBoxV4+`; Git root `prog`. Source baseline из D11: `c5148946340d06c9549ea3a539daab723c88fad5`, target HEAD `5d2f32ef0ca42d7582840528a91cba08a749be0f`, branch `feat/ui-functional-reaudit-2026-11-03`. Source code/runtime/data повторно не читались MB4-014.

| Input | Ревизия / readiness | Использование |
|---|---|---|
| [D11 ADR](../../decisions/0067-messagebox-baseline.md), [baseline record](decision-records/baseline.md), [result](execution-run/results/MB4-001.json) | **D11-r3 / accepted_delegated_technical**. Result SHA-256 `cfa43b9f9bd24769cfba59160f250125de48894f3b4eef8d858b84d33a227ffe` проверен | A: preserve in-place; archive=[]; новые named MessageBox contents; без Git restoration |
| [D12 ADR](../../decisions/0067-messagebox-parity-decisions.md), [parity matrix](decision-records/parity-decisions.md), [result](execution-run/results/MB4-002.json) | **D12-r4 / accepted_delegated_technical**. Report SHA-256 `b5b8ba7ddfca045bb4cde21e33d63402a575aed18e606086c66821d21d6afa1a` | Все PAR-001–012 и ACL-001–015 приняты; feature exceptions=[]; runtime NOT RUN |
| [D13 ADR](../../decisions/0067-messagebox-module-boundaries.md), [record](decision-records/module-boundaries.md), [result](execution-run/results/MB4-013.json) | **D13-r2 / accepted_delegated_technical**, report SHA-256 `d5d8e968fc2e7acab61771d538c5d645926f39e970a60abbae6f14e9040d12ac` | Final ownership/opaque transaction/ordered fences/dispatch permit/ACK и staged workflow handoffs потреблены |
| [Scope findings](description-run/coordination-findings.md) | Существующий документ детализации; это корректный путь | `execution-run/coordination-findings.md` отсутствует; не заявлять его прочитанным |
| [Execution brief](execution-run/brief.md) | Текущая development authorization | Исторический planning-only scope superseded; destructive/live gates сохраняются |

D12-r4 принимается вместе со всеми поздними ACL-001–015, а не только ранним Proposed prefix. Сохраняются две поисковые поверхности, current/history/NULL group predicates, selected-empty send denial включая admin; takeover/transfer/resume не превращаются в admin-only/owner-only, initial same-group bind не получает выдуманный owner gate. Call metadata listing отличается от exact bound control, contacts create/list/resolve не становятся admin-only. Archive/delete/purge admin-only отделены от explicit resume. Полная stored V3 history мигрирует отдельно от bounded TG/MAX history и полученного WA HistorySync; MAX incoming/outgoing static поддержка не объявляется live PASS. Full/dialog iframe сохраняют permitted action parity и authoritative recovery без blind mutation replay.

Supplemental accepted input D01-r2: [MB4-003 result](execution-run/results/MB4-003.json), report SHA-256 `398a02cc5ea3abde3fbe3f29b5984e9c3cf217faee214f3a048ca6300a226d2d`. Shared DB/schema per module + mandatory tenant repositories + RLS, runtime nonowner/NOBYPASSRLS, transaction-local context/pool sanitation и независимые non-DB fences. Механизм принят supervisor; runtime isolation ещё не проверена. D13 обязан сохранить атомарность и конкретные authority owners.

D13 принят по фактическим outputs, а не ранним именам architecture proposal; точное владение и обязательные downstream handoffs зафиксированы ниже. Atomic message/outbox/attempt/command, ACK после durable commit, post-commit event и lock/revoke fences сохраняются; новые transport/topology варианты не выбираются MB4-014.

На каждой финализации повторно сверяются входные hashes и acceptance state. Изменение bytes требует reread и новой конкретной фиксации; прошлый hash не переносит acceptance на новые bytes.

### D13-r2 ownership and mandatory downstream handoffs

Принятый [D13-r2](decision-records/module-boundaries.md) прочитан целиком; ADR/record/result exact hashes совпали с supervisor final handoff. Это архитектурное основание следующих scopes, не поручение MB4-014 реализовать все модули. Перед каждым указанным implementation milestone координатор передаёт конкретную поправку владельцу, фиксирует exact WRITE и serial lease; registry/rules/taskfiles здесь не изменяются.

- Logical Conversations физически `modules/messaging` и schema `messaging`; второго `modules/conversations` нет. Subjects/contacts/bindings, conversations, responsibility/history, messages/reads, command/attempt/outbox/inbox/checkpoint, purge/tombstone и durable Telegram call history принадлежат messaging.
- Identity владеет users/auth/memberships/roles/owners; access — current groups/user-group/account-group/selected-inherit/revisions; workspaces — lifecycle/provisioning intent; integrations — mapping/launch/session/scope/renewal lineage; connections — account registry/config/capability/generation/native binding.
- Media владеет attachments/jobs/cleanup/stories/TTL/community; calls — только live authority/tickets/leases; audit — durable sanitized audit/account logs; platform logging — техническая диагностика, без дублирующей business schema.
- Один opaque TransactionScope и connection на атомарную DB-операцию; owning facades не начинают/не коммитят независимые транзакции. Commit/rollback закрывает scope/proofs. READ COMMITTED + полный deterministic lock plan: rank0 provisioning, rank10 tenant authority, rank20 account, rank30 subject, rank40 resource, rank50 command/job, rank60 publication; сначала strongest mode, без upgrades/late earlier locks.
- DispatchPermit после commit — отдельная non-serializable/non-transferable one-attempt capability живого session-lock checkout, не закрытый TransactionScope. Connections проверяет локальный permit без обратного импорта Messaging; unknown не переотправляется, только by-key reconcile. Контрольный запрос bounded; PCM socket не удерживает DB connection/locks весь звонок.
- Mandatory intent/ACK: owning journal в том же commit, polling pending rows и receipt per event/consumer; no MAX(sequence) checkpoint. Native state не считается атомарным с PostgreSQL. Post-await authority перечитывается; tombstone/generation побеждает late completion.

| Будущий владелец | Обязательная конкретная поправка/handoff до его кода |
|---|---|
| MB4-020 | Четыре application/adapter пути transaction-runner/scope/runner.adapter/advisory-lock.adapter из A ниже; RLS/context cleanup и dispatch checkout protocol. MB4-017 их не реализует |
| MB4-019 | Distinct versions/generations, opaque external IDs, command unique key без operation и fingerprint с operation; private event отдельно от wire hint; global410 compatibility; health.ts принят отдельно |
| MB4-022 | Только audit owner; добавить `apps/api/src/modules/audit/application/audit.facade.ts`; adapter `apps/api/src/modules/audit/infrastructure/persistence/drizzle-audit.repository.ts` заменяет предложенный `infrastructure/audit-repository.ts`. Exact соседний mapper path согласовать перед022; savepoint/denial-audit tests остаются у022 |
| MB4-023 / MB4-024 | 023 — workspaces lifecycle/domain/persistence/WorkspaceFacade. 024 — `apps/api/src/modules/administration/application/provision-workspace.use-case.ts` и `apps/api/src/modules/administration/presentation/platform-provisioning.controller.ts`; эти entrypoints не создаются в workspaces преждевременно |
| MB4-025 | `apps/api/src/modules/administration/administration.module.ts`, `index.ts`, `application/manage-membership.use-case.ts`, `presentation/memberships.controller.ts` в administration. Только доступные Identity/Workspaces; no premature Access027/Groups028 import и no task cycle025→027→025 |
| MB4-028 /029 /030 | Поздние administration workflows: `application/manage-groups.use-case.ts` + `presentation/groups.controller.ts`; `application/revoke-access.use-case.ts` + `presentation/revocation.controller.ts`; `application/manage-tenant-infrastructure.use-case.ts` + `presentation/tenant-infrastructure.controller.ts`. Все относительно `apps/api/src/modules/administration/`. Каждый владелец сериализует только готовые capability facades; missing required wiring fail-closed |
| MB4-027 /028 /029 | Access не копирует identity/subject grants; groups-policy владеет current relationships, revocation table допустима только для собственного revision/intent. Locked caller поставляет resource facts; no Access→Messaging cycle |
| MB4-030 /044 | Connections владеет registry/secrets/cutoff/generation; добавить `apps/api/src/modules/connections/application/provider-dispatch.facade.ts`, `apps/api/src/modules/connections/infrastructure/provider-dispatch-gateway.ts` для небходимого permit/egress. Не дублировать registry в access |
| MB4-035–048 | Messaging единственный writer;040 создаёт message+command+attempt+outbox атомарно,047 расширяет те же rows; inbox/watermarks остаются здесь. Media references через owning facade, no foreign table imports |
| MB4-053 + producer owners | Каждый впервые emitting producer получает собственные `infrastructure/persistence/change-intents.table.ts` и `application/change-intents.facade.ts`. Coordinator перечисляет конкретные module-prefixed paths по фактическому producer до записи; это не wildcard write. Realtime хранит только delivery/observation |
| MB4-058 /059 /061 /062 | Общие `apps/api/src/modules/media-entrypoints/media-entrypoints.module.ts`, `index.ts` и по владельцам пары `application/attachments.use-case.ts`/`presentation/attachments.controller.ts`, `media-delivery.use-case.ts`/`media-delivery.controller.ts`, `rich-content.use-case.ts`/`rich-content.controller.ts`, `communities.use-case.ts`/`communities.controller.ts` в соответствующих application/presentation подкаталогах. Media tables/domain/jobs остаются media; no hidden reverse callback |
| MB4-063 /064 | Live calls/tickets/leases остаются calls; актуальная authority через MessagingFacade, no Messaging→Calls import. Same-transaction renewal handover только узкими public methods, не replay call-start |
| MB4-065 | Call-history `domain/call-history.ts`, `application/call-history.ts`, `infrastructure/call-history-adapter.ts`, `presentation/call-history.controller.ts`, `infrastructure/persistence/call-history.table.ts` переносятся в proposed scope `apps/api/src/modules/messaging/`; до реализации уточнить repository/mapper placement по database rule. Wiring `messaging/index.ts`/`messaging.module.ts`, не calls ownership |
| MB4-081 /082 /083 | Общие `apps/api/src/modules/integration-entrypoints/integration-entrypoints.module.ts`, `index.ts`; соответствующие `application/integration-admin.use-case.ts`, `cabinet-sso.use-case.ts`, `dialog-embed.use-case.ts` и `presentation/integration-admin.controller.ts`, `cabinet-sso.controller.ts`, `dialog-embed.controller.ts`. Storage/crypto/domain остаются integrations |
| MB4-082 renewal | Дополнительно `apps/api/src/modules/integration-entrypoints/application/activate-successor.use-case.ts`, `apps/api/src/modules/integrations/application/renewal-lineage.facade.ts`; existing cabinet-sso.table.ts владеет persistence. Fresh staged code + predecessor-session HTTPS proof, тот же iframe, one-use activation/revoke under tenant X; lost reply не повторяет bearer или mutation |
| MB4-090 | Frozen mapping по D13 §9: company→workspaces; users/auth→identity; groups/send grants→access; accounts/native→connections; dialog/contacts/messages/ledgers/history→messaging; attachments/stories/community→media; live calls→calls; integration→integrations; audit/logs→audit; realtime delivery→realtime |

Эти handoffs сохраняют исторические NULL→group правила, точные D12 operation gates и отсутствие новых ролей из UI. Архитектурная схема Administration описывает конечную capability композицию; она не добавляет task dependencies. Новая задача получает свои доступные этапы и честные pending flags, без permissive mocks или полного product PASS. Нужные будущие scope уточнения не являются незавершённой реализацией MB4-014.

## Applicability and preservation inventory

| Путь / материал относительно prog | Классификация | Основание / дальнейшая дельта |
|---|---|---|
| `AGENTS.md`, `rules/*`, parent owner rules | Применимые инструкции; сохраняются | Permanent SSH rules выше шаблонов; MB4-014 их не правит |
| `memory/project.md`, `memory/status.md` | Текущая MessageBox память + история | Только factual current section; предыдущий текст сохраняется; single writer lease |
| `memory/plans/0067-messagebox-v4/**` | MessageBox planning/evidence | Читаемые registry/spec/traceability/taskfiles сохраняются; новая дельта только named scope |
| `memory/decisions/README.md`, TakeRoom ADR, `memory/plans/0001-bootstrap.md` | Историческое свидетельство | Accepted/Approved прошлого проекта не даёт MessageBox decisions или bootstrap permission |
| `templates/scaffold/**`, `templates/patterns/**` | Кандидаты на технический образец после проверки | Не копировать дерево или его business semantics автоматически; доменная модель D12/D13 |
| `apps/**` — 1083 tracked-deleted paths в D11 | Защищённые исторические удаления | Сохранить отсутствие всех, кроме индивидуально разрешённого нового содержания ниже; ни один старый blob не извлекать из Git |
| `Makefile`, `compose.yaml`, `compose.demo.yaml`, `docker/tools.Dockerfile` | Existing owner-dirty, автор не классифицирован | MB4-015 named minimal patch; не замена файла шаблоном |
| `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | Existing owner-dirty / смешанное наследие | MB4-016; versions из D09, lock только package manager в Docker |
| `packages/contracts/src/index.ts` и legacy contracts | История TakeRoom и shared boundary | MB4-019 аддитивный MessageBox namespace; без удаления legacy файлов |
| `vendor/`, `.storybook/`, старые cookie/roles/limits/UI-kit` | Не являются MessageBox requirement | Не восстанавливать и не принимать по историческому lock/ADR |
| `the-playbook-v3.md`, `the-playbook-v3.1.md` в ROOT и prog | Все четыре отсутствуют | Чужой Playbook не переносится; отсутствие явно сообщено |

Все не перечисленные paths защищены от MB4-014. Перед изменением existing dirty файла будущий владелец сверяет current bytes/hash и diff, применяет только свою предметную дельту и проверяет preservation. При конкурентном изменении — reread/reconcile своей дельты, без overwrite/reset. Чужая правка не считается своей. Полная побайтовая сохранность unread ignored/data файлов не заявляется.

## Named foundation delta

Все пути ниже относительно prog. Это конкретные предлагаемые технические scopes последующих задач в уже порученном backlog, а не фактически созданные приложения. Открытые scope amendments перечислены отдельно. Каждый исполнитель получает собственные dependencies и lease, фиксирует before/after hashes и никогда не восстанавливает Git blob. Даже если путь совпадает с tracked-deleted TakeRoom файлом, его новое содержание создаётся под указанную MessageBox цель.

### MB4-015 — Make/Docker portability, первый возможный code milestone

Preconditions: MB4-014 accepted; D09/MB4-009 выбранные версии и dependency evidence доступны как accepted decision или exact artifactReadyForDownstream handoff ниже. Четыре existing dirty paths, один writer:

| WRITE | Минимальная дельта |
|---|---|
| `Makefile` | POSIX `/bin/sh`, portable recipes/shell target, отказ при missing app/input, project-scoped Compose; без clean/env-copy/cache/deploy prerequisites обычных checks |
| `compose.yaml` | MessageBox namespace/images/volumes/networks, target-only mount, loopback ports, tools profile |
| `compose.demo.yaml` | Согласованные overrides тех же ресурсов, без публикации/tunnel launch |
| `docker/tools.Dockerfile` | Только approved tools image/pins и POSIX commands; UID/GID/writable home; никаких extra packages без D09 |

READ: D09, этот план, task015, правила Docker; source read-only не нужен. Проверка: статический review recipes, безопасный `make help` после POSIX исправления, Compose config только на synthetic nonsecret environment; точную approved команду и exit записывает исполнитель. Missing app не даёт runtime PASS; install/up/tunnel здесь не подразумеваются.

### Infrastructure readiness contract — supervisor handoff 2026-11-09

Supervisor /root передал фактический результат preflight MB4-015: Docker 29.1.3, Compose 2.40.3, local image node26-trixie-slim имеется; cache listeners 4873/5000 недоступны; listeners 15432/13000/15173/18080 на тот момент не обнаружены. MB4-014 эти system/runtime checks самостоятельно не повторял: это input evidence владельца MB4-015, не собственный PASS.

Приняты coordinator: Compose namespace `messageboxv4`, собственные image tags `messageboxv4-*`, bind только loopback: DB15432/API13000/web15173/demo18080 после повторной проверки availability перед bind. Отсутствие listener в preflight не резервирует порт. Чужие проекты/volumes/cache services не запускать и не перенастраивать. Внешние tunnel по умолчанию выключены и автоматически не запускаются.

При недоступном общем npm cache supervisor разрешил public npm registry с точными D09 pins/integrity через несекретный `NPM_REGISTRY` override в named Make/Compose/tools scopes MB4-015/016. Это не отменяет integrity/release-age/allowBuilds checks, не разрешает downgrade или новый dependency. Auth/config secrets не читаются; явный override не превращается в скрытый retry fallback.

### MB4-016 — manifests and generated lock

A (4 paths): `package.json`, `pnpm-workspace.yaml`, новые `apps/api/package.json`, `apps/web/package.json`. Новые manifests содержат только MessageBox app names/scripts/approved dependencies и subpath imports. Нет прежних vendor/Storybook importers или stub scripts с фиктивным success.

B (2 paths): `pnpm-lock.yaml` tool-generated и serialized `Makefile` target `mb4-lock-verify`. Existing lock не редактируется вручную; несовместимая чужая дельта сначала рассматривается supervisor. `packages/contracts/package.json` вне этого scope: если D09 требует его изменения, нужен отдельный named amendment.

A handoff — manifests reviewed, lock pending. B handoff — package-manager reconciliation/frozen verification с проверенным составом workspaces. Отсутствие API/web source не разрешает объявить build/check всех apps успешными.

### MB4-017 — API MessageBox composition

A1 (10 paths; amendments S017/S017H): новые `apps/api/src/platform/config/app-config.ts`, `apps/api/src/platform/config/env.schema.ts`, `apps/api/src/shared/domain/domain-error.ts`, `apps/api/src/platform/http/errors.ts`, `apps/api/src/platform/health/health.controller.ts`, `apps/api/tsconfig.json`, `apps/api/tsconfig.build.json`, `apps/api/nest-cli.json`, `apps/api/src/platform/config/config.module.ts`, `apps/api/src/platform/health/readiness.port.ts`.

Config проходит typed startup validation, env читается только в platform/config; DomainError остаётся tiny framework-free kernel, не business registry. Errors mapper следует MB4-019 wire contract; legacy 410 compatibility не придумывается внутри controller. Health/readiness не раскрывает secrets и не выдает hardcoded ready. ConfigModule явно предоставляет singleton AppConfig без `@nestjs/config`; ReadinessPort получает реальную DB-реализацию от020, до неё unavailable. Принятый health wire: `GET /api/health` →200 `{status:ok}`; `GET /api/health/ready` →200 `{status:ready}` либо503 ApiError с code `DEPENDENCY_UNAVAILABLE`. Probe timeout1000ms принадлежит020; valid config/HTTP liveness не означает DB ready. Это unversioned health, не новый business endpoint.

B1 (3 paths): новые `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/Dockerfile`. Только MessageBox bootstrap, global prefix/filter/logger/shutdown и public module composition; no business modules restored.

A2 — behavioral specs (3 paths, amendment S017T): `apps/api/src/platform/config/env.schema.spec.ts`, `apps/api/src/platform/http/errors.spec.ts`, `apps/api/src/platform/health/health.controller.spec.ts`. Проверяют invalid config/fail closed, согласованные safe errors и readiness/shutdown transitions, а не константы/framework. Выполняются через MB4-021 после готовности harness.

B2 (тот же `app.module.ts`, serialized после MB4-020): подключить public database readiness/DI; эту интеграцию не передавать DB-задаче неявно. До B2 нет полной readiness acceptance MB4-017. Неназванные middleware/modules/guards/config wrappers не добавляются.

### MB4-018 — web shell

A (4 paths): новые `apps/web/src/shared/api/http-client.ts`, `apps/web/src/shared/api/index.ts`, `apps/web/src/app/providers.tsx`, `apps/web/tsconfig.json`.

B (6 paths): новые `apps/web/src/main.tsx`, `apps/web/src/app/router.tsx`, `apps/web/vite.config.ts`, `apps/web/Dockerfile`, `apps/web/nginx.conf`, `apps/web/index.html`.

Только MessageBox transport/query/navigation shell. Fetch в shared/api; parse через contracts; AbortSignal и актуальный generation/context fence; route не выдаёт access. Сохраняется grammar /messages[/subject], /contacts, /accounts[/account], /employees; бизнес-экраны последующие. API/assets ошибки не становятся index.html.

Behavior specs (amendment S018T): `apps/web/src/shared/api/http-client.spec.ts`, `apps/web/src/app/providers.spec.tsx`, `apps/web/src/app/router.spec.tsx`. Проверяют malformed/HTML/204 contract handling, mutation no implicit retry, late response после context change, URL/history/refresh grammar. Browser end-to-end evidence отдельное; jsdom не доказывает настоящий browser/proxy.

### MB4-019 — MessageBox contracts

A (6 new paths): `packages/contracts/src/messagebox/ids.ts`, `errors.ts`, `capabilities.ts`, `events.ts`, `contracts.spec.ts`, `health.ts` в том же каталоге. S019H добавляет health schemas для200 liveness/ready и503 safe error; контракты не исполняют DB probe.

B (1 existing dirty path): `packages/contracts/src/index.ts`, serialized public exports. Сохранить legacy source files и не удалить существующие TakeRoom exports под предлогом D11: D11 A не разрешает wholesale replacement. Collisions ApiError решаются scoped named exports/compatibility после review; если удаление public export действительно нужно, это отдельный явный compatibility decision, не техническая очистка.

Artifacts проходят static/schema review до MB4-021; `contracts.spec.ts` positive/negative cases запускаются после harness. Runtime membership/ACL/idempotency этими schema tests не доказаны.

### MB4-020 — persistence seams

A (9 paths, amendments S020/S020D13): новые `apps/api/src/platform/database/transaction.ts`, `tenant-repository.ts`, `transaction.spec.ts`, `tenant-repository.spec.ts`, `database.module.spec.ts`, `transaction-runner.ts`, `transaction-scope.ts`, `transaction-runner.adapter.ts`, `advisory-lock.adapter.ts` в одном каталоге. Все четыре D13 application/adapter пути принадлежат020, не017; exact class responsibilities следуют D13 и не вводят business policy.

B (2 named config/wiring paths): новые `apps/api/src/platform/database/database.module.ts`, `apps/api/drizzle.config.ts`. Один pool, typed AppConfig, shutdown; transaction uses one connection and rejects closed context; tenant context только server-derived. Это технические seams, не общий CRUD и не новая авторизация.

C (условная generation, amendment S020G): `apps/api/drizzle/meta/_journal.json`, точный tool-emitted SQL path под `apps/api/drizzle/` и точный tool-emitted snapshot под `apps/api/drizzle/meta/`. До генерации нет честного конкретного filename: владелец table delta и generator name/sequence фиксируют ожидаемые paths в execution scope, после генерации исполнитель записывает точные actual paths/hashes. Journal/snapshots/SQL только tool-generated; serial lease. Без реальной согласованной schema delta результат **NOT_APPLICABLE_NO_SCHEMA_DELTA**, не фиктивная migration и не PASS SQL parity. Schema-owning задачи, включая MB4-022, владеют своими tables/DDL.

DB readiness делает bounded probe с timeout1000ms; отказ/timeout/shutdown возвращает unavailable через ReadinessPort017, без cached hardcoded ready. Specs проверяют commit/rollback/released context, cross-tenant binding refusal, pool lifecycle/reuse/shutdown; интеграционная connection/DB-проверка через synthetic fixture, не mocks как доказательство реальной БД. Wiring в app.module.ts остаётся MB4-017 B2.

### MB4-021 — explicit harness, ненулевые проверки

A1 (9 paths после S021): `vitest.config.ts`, `apps/api/vitest.config.ts`, `apps/web/vitest.config.ts`; `apps/api/test/fixtures/messagebox.ts`, `provider.ts` и новые `messagebox.spec.ts`, `provider.spec.ts` в том же fixture-каталоге; `apps/web/test/fixtures/session.ts`, `session.spec.ts`.

A2 (2 serialized paths): `Makefile`, `memory/plans/0067-messagebox-v4/verification-harness.md`. Explicit workspace/spec selection, fail on zero, nonzero propagation, evidence manifest. Не ждать downstream feature tests для self-check fixtures.

B (3 paths): `apps/web/playwright.config.ts`, `apps/web/test/browser/messagebox-fixtures.ts`, `docker/verification/messagebox-runners.sh`. POSIX dispatcher, approved browser/native runners, project-owned artifacts, safe synthetic URL/stores; no default live network. Exact commands фиксируются этим владельцем после D09/D10, а не выдумываются здесь как существующие.

Каждый run фиксирует selected workspace/spec paths, executed/failed/skipped counts, exit/status/reason, versions, fixture seed и artifact paths. Empty selection/passWithNoTests/mandatory skip/EXPECTED RED дают отказ обязательного gate. Readiness harness не равна full V3 parity.

### MB4-022 and MB4-067 — known downstream scope repairs

MB4-022 сохраняет named logging/audit scope своего [taskfile](tasks/MB4-022.md) и D13 ownership, не делает audit/diagnostics дубль. Amendment S022T: `apps/api/src/platform/logging/redaction.spec.ts`, `apps/api/src/modules/audit/application/record-event.spec.ts`. Обязательные безопасные nested/errors/sink и duplicate/failure сценарии получают named spec. Generated SQL/meta/journal уже названы taskfile; actual paths после generation записываются, не редактируются вручную.

### S067-r2 — конечный shared/ui, theme и responsive shell

Основание: принятый [D06-r3 ADR](../../decisions/0067-messagebox-ui-foundation.md), [consumer manifest D06 §4](decision-records/ui-foundation.md) и [результат MB4-008](execution-run/results/MB4-008.json), SHA-256 `a5627563dcdeddfa3c31798a5ff9c625122c984194a51863d279fa193728fa11` проверен. Эта ревизия S067-r2 исправляет неполный r1 Button/Field scope; **принята supervisor /root** в exact31 paths/U1–U6. Ни D06, ни этот план не доказывают visual/runtime PASS.

Шесть повторно используемых components имеют app-local public API `#shared/ui`: Button, Badge, State, LoadingIndicator, Field, Dialog. Все generic компоненты/стили находятся в shared/ui. Реестр D06 содержит также semantic patterns; им не создаются отдельные speculative exports. Layout shell — app, доменные формы/строки/players/call controls — профильные features. Shared не импортирует app/features; feature не импортирует соседний feature.

**U1 — действия и поля, 6 exact paths:**

| WRITE | D06 purpose / потребитель |
|---|---|
| `apps/web/src/shared/ui/index.ts` | Единственный public barrel; обновляется тем же writer после каждого U-stage |
| `apps/web/src/shared/ui/Button.tsx` | Native button, primary/secondary/quiet/danger, accessible name, busy/disabled/single activation; login/logout068, claim/send072/074, account078 |
| `apps/web/src/shared/ui/Button.module.css` | Token-based focus/pressed/busy states, label stability |
| `apps/web/src/shared/ui/Field.tsx` | Label/help/error association для native input/select/textarea/password; формы068/069/071/078, search070 |
| `apps/web/src/shared/ui/Field.module.css` | Focus/error/read-only/disabled, длинные label/error без layout loss |
| `apps/web/src/shared/ui/primitives.spec.tsx` | Busy pointer/keyboard activation, label/error associations; нет tests констант/фреймворка |

**U2 — status и загрузка, 8 exact paths с повторным serialized barrel:**

| WRITE | D06 purpose / потребитель |
|---|---|
| `apps/web/src/shared/ui/Badge.tsx` | Neutral/success/warning/danger с текстом, не только цвет; receipt073, provider/account078, freshness079 |
| `apps/web/src/shared/ui/Badge.module.css` | Token text/status pairs, readable state contrast |
| `apps/web/src/shared/ui/State.tsx` | Loading/empty/error, безопасный текст/next step, consumer-controlled retry; boot068, queue070, timeline073, recovery079 |
| `apps/web/src/shared/ui/State.module.css` | Stable region sizing и сохранение доступности status text |
| `apps/web/src/shared/ui/LoadingIndicator.tsx` | Доступный loading indicator, без duplicate announcement при использовании State |
| `apps/web/src/shared/ui/LoadingIndicator.module.css` | Reduced motion и стабильные размеры |
| `apps/web/src/shared/ui/states.spec.tsx` | Различие empty/error/loading/uncertain, single announcement, нет ложного success |
| `apps/web/src/shared/ui/index.ts` | Экспорт только реализованных используемых components |

**U3 — modal и реальный browser evidence, 5 exact paths:**

| WRITE | D06 purpose / потребитель |
|---|---|
| `apps/web/src/shared/ui/Dialog.tsx` | Labeled modal, inert background, initial/return focus, Tab containment, Escape/«Закрыть», async close/reopen; bind071, transfer/delete072, auth078 |
| `apps/web/src/shared/ui/Dialog.module.css` | Тот же token scope, viewport bounds, inner scroll, достижимые действия |
| `apps/web/src/shared/ui/Dialog.spec.tsx` | Accessible naming/close/busy outcomes; jsdom не выдаётся за реальный focus/iframe proof |
| `apps/web/test/browser/ui-foundation.spec.ts` | Named scoped browser matrix D06: keyboard/modal/reduced motion/storage faults/full-vs-dialog iframe, responsive reachability/contrast; harness021 synthetic fixtures |
| `apps/web/src/shared/ui/index.ts` | Serialized Dialog export |

**U4 — appearance authority и app styles, 6 exact paths:**

| WRITE | D06 purpose / граница |
|---|---|
| `apps/web/src/app/theme/appearance.ts` | Валидированный known manifest, preference key `messagebox.appearance.v1`, независимый fallback полей; только verified theme/accent names |
| `apps/web/src/app/theme/ThemeProvider.tsx` | App-owned theme state/storage lifecycle; cabinet/full iframe preference и fixed dialog mode; no auth/domain context |
| `apps/web/src/app/theme/ThemeProvider.spec.tsx` | Invalid/null/array/missing/partial preference, denied read/write, live in-memory fallback, fixed dialog no storage I/O |
| `apps/web/src/app/styles/reset.css` | Минимальный document reset/defaults, один импорт из app; не перенос V3 global overrides |
| `apps/web/src/app/styles/tokens.css` | MessageBox CSS properties D06; реальные palette values требуют UI-P01 evidence |
| `apps/web/src/app/providers.tsx` | Serialized theme composition после MB4-018; единственное app подключение reset/tokens и validated values/callbacks для controls |

**U5 — appearance controls, 4 exact исходных task paths:**

`apps/web/src/features/ui-primitives/index.ts`, `apps/web/src/features/ui-primitives/ui/View.tsx`, `apps/web/src/features/ui-primitives/ui/View.module.css`, `apps/web/src/features/ui-primitives/ui/View.spec.tsx`. Это только реальные appearance controls для фактических потребителей с labeled selectors и validated value/callback через app composition; пустая демонстрационная View/page не создаётся. Она не владеет вторым ThemeProvider/storage или generic primitives, не импортирует app. Generic Field/Button/State идут через `#shared/ui`.

**U6 — responsive app shell и integration, 4 exact paths:**

`apps/web/src/app/Shell.tsx`, `apps/web/src/app/Shell.module.css`, `apps/web/src/app/Shell.spec.tsx`, `apps/web/src/app/router.tsx`. App-level landmarks/nav/action regions, узкие панели и доступность существующих filter/bind/logout controls через доменные consumers; не библиотека произвольных layout abstractions. Router wiring serialized после MB4-018 и своей bounded validation; публичный showcase route не добавляется.

| Остальные D06 semantic patterns | Конкретное применение без нового generic export |
|---|---|
| Fieldset / choices | Native fieldset/legend/checkbox/radio/select + shared Field/Button; group/send policy consumers069/072/078 сохраняют собственные permissions |
| Queue/filter navigation | Native links/buttons с aria-current/pressed в queue/search070 и navigation068; Shell обеспечивает место/достижимость, shared не владеет router |
| Disclosure | Native details/summary либо button+aria-expanded в community076/dialog consumers; при повторении конкретного поведения отдельный named amendment, не speculative Disclosure package |
| Table/list/card | Native list/table headers/caption и локальная композиция contacts071/accounts078/admin069; status через State/Badge, действия через Button |
| Avatar/media placeholder | Feature076/075 хранит avatar/media authority, alt/fallback; generic loading/error через State/LoadingIndicator, без нового asset/media library |
| Link/help/status explanation | Native link/disclosure + Badge/State в receipts073/capabilities078/recovery079; доступно focus/touch, не hover-only |
| Responsive shell/action region | Точные Shell files U6 и профильные consumers068/070/071/072; business controls остаются у владельцев, не скрываются единственным display:none |

Не создавать `apps/web/src/features/ui-primitives/api/requests.ts`: local appearance не имеет HTTP endpoint. Не создавать дублирующий `apps/web/src/features/ui-primitives/model/use-state.ts`: app ThemeProvider — единственный appearance owner. Не создавать `apps/web/src/pages/ui-primitives/index.ts` и `Page.tsx` ради несуществующего showcase route; фактический app shell U6 связывает разрешённую композицию. Это сокращение ненужного placeholder scope, а не удаление существующих owner files.

Каждый U-stage ≤10 files; barrel, providers и router изменяются последовательно. Полный S067-r2 содержит 31 уникальных named paths; повтор barrel на U2/U3 — тот же файл. Реализуются только доказанные использованные компоненты, zero UI-library/Storybook/package dependencies. Focus/modal/contrast/mobile/iframe доказательства идут отдельными browser cases с ненулевыми executed counts, не выводятся из unit PASS.

UI-P01 остаётся явным blocker окончательной visual parity: исходный полный enum/palette/fonts/icons не найден. Known default `warm-light-v2/pine` не позволяет объявить guessed palette оригиналом или урезать исходный каталог до двух legacy тем. До разрешённого evidence допустима явно временная техническая theme foundation, visual acceptance MB4-067/080 **UNVERIFIED**, не PASS. Dialog mode не читает/пишет cabinet preference; full iframe сохраняет current in-memory selection при отказе/partition storage; parent query/postMessage не управляет theme без принятого transport contract.

## Scope amendments and decision ownership

Ни один amendment не изменяет task registry/rules автоматически. **S017/S017E/S017T/S018T/S020/S020G/S021/S022T приняты supervisor /root 2026-11-09**, после review machine-readable map MB4-014-r1. Источник: /root → /root/implement_mb4_014, «Принимаю S017/S017E/S017T/S018T/S020/S020G/S021/S022T и8 stage edges как необходимые к исходным Done when». Transport message ID недоступен, owner signature не заявляется. Рассмотренный foundation r1 SHA-256 `803dca0024438567042902e6b561a2b4865b21876b2b7ed4e8e78d9c83ab12a7`; reviewed map сохранён в revisionHistory report. **S067-r2 принят supervisor после проверки31 exact paths/U1–U6**; reviewed foundation-r2 SHA-256 `3175771184dbb758afa5509db7277b2e9e7bbba772f4ea2c3671e86c6dd2f591`. Source /root → /root/implement_mb4_014: «S067-r2 exact31 paths и U1–U6 проверены; принимаю как supervisor scope для реальных D06 потребителей». Дополнительные S017H/S019H и D13 platform/database ownership020 приняты тем же supervisor в последующих сообщениях/finalization task; это scoped technical authority, не owner signature. У каждой будущей задачи сохраняются собственные dependencies и done-when.

| ID | Owner / дельта | Причина и gate |
|---|---|---|
| S017 | MB4-017: заменить `platform/config/config.ts` на `app-config.ts` + `env.schema.ts`; добавить `shared/domain/domain-error.ts` | Следовать backend.md без config wrapper и без изменения rule |
| S017E | MB4-017 config author: `prog/.env.example` + serialized `prog/compose.yaml` только при новой env variable | Safe placeholders/documented env names по backend §6, .env не читать; общий Compose lease после MB4-015. Если новых переменных нет, не править |
| S017H | MB4-017: `apps/api/src/platform/config/config.module.ts`, `apps/api/src/platform/health/readiness.port.ts` | Explicit singleton AppConfig, no @nestjs/config; accepted health/readiness contract |
| S019H | MB4-019: `packages/contracts/src/messagebox/health.ts` | Health200/ready200/error503 schemas; no DB runtime in contracts |
| S020D13 | MB4-020: четыре platform/database port/adapter files из A | Opaque same-connection scope, ordered advisory locks, separate dispatch permit |
| S017T | Три API specs, перечисленные выше | Явное behavioral evidence config/errors/readiness; runner MB4-021 |
| S018T | Три web specs, перечисленные выше | Не приравнивать typecheck к abort/generation/router behavior |
| S020 / S020G | Три database specs и generated metadata scope выше | Реальный transaction/tenant/pool lifecycle; generation только с table delta |
| S021 | Три fixture self-check specs выше | API/web nonzero lifecycle evidence без ожидания собственных потомков |
| S022T | Два redaction/audit specs выше | Содержательная проверка прямо требуемых security/fault scenarios |
| S067-r2 — accepted | 31 точных путей U1–U6: шесть shared/ui components, стили/specs, app theme/reset/tokens/Shell; без placeholder requests/model/showcase | D06-r3 finite consumer manifest, FSD public index, serialized providers/router/barrel |

S017E не разрешает env secrets, новые настройки без реальной потребности или одновременную запись Compose. S020G — именованный generator-output scope, не blanket разрешение любого файла в drizzle. Перед generation supervisor получает конкретный owner delta/name и predicted filenames; emitted discrepancy сначала рассматривается.

## Evidence ordering — разрыв foundation/harness cycles

Два разных состояния: **artifact_ready_for_downstream** — конкретная проверенная техническая заготовка передана; **acceptance_complete** — все критерии задачи подтверждены требуемым уровнем evidence. Первое не превращается в task done или product PASS. Координатор может поручать разрешённый следующий milestone по этим точным handoffs, сохраняя task status active/waiting verification. Реестр и его DAG остаются неизменными; readiness evidence хранится в execution reports/queue под ответственностью координатора.

| Циклическое требование | Foundation handoff | Окончательная проверка / accountable owner |
|---|---|---|
| MB4-009 версии требуют MB4-015/016 runner | D09 выбранный pin/dependency/license inventory + реальные первичные источники, всё непроверенное runtime отдельно pending | MB4-009 финализирует compatibility на evidence MB4-015/016; до этого нет full version/toolchain PASS |
| MB4-016 manifests предшествуют app source | Согласованные manifests/catalog, generated/frozen lock evidence | Реальные API/web/contracts build/check через MB4-017/018/019 и harness021; отсутствующая app не PASS |
| MB4-019 tests требуют MB4-021, который зависит от contracts | Review schemas, public exports, named nonexecuted specs; artifact_ready | MB4-021 запускает targeted contracts cases; владелец MB4-019 затем принимает contract behavior |
| MB4-017 readiness требует MB4-020 | AppConfig/errors/build/DI seams; liveness отдельно, readiness явно not ready без DB | MB4-020 lifecycle evidence → MB4-017 B2 serialized wiring → harness021 реальные probes/failure/shutdown; owner MB4-017 |
| MB4-017/018 behavior требует MB4-021 | Source/build/lint/type review и точные pending assertions; no behavioral PASS | Harness021 запускает scoped named specs и browser/gateway сценарии; task owners 017/018 закрывают собственную acceptance |
| MB4-020 tests требуют harness021 | Transaction/database seams + specs, no DB behavior PASS | Harness021 targeted specs + synthetic DB evidence; task owner020 финализирует |
| MB4-021 требует ненулевые app cases | Собственные fixture self-checks S021 + contracts019; нет ожидания полного frontend/backend продукта | Owner021 отдельные counts/results API/web/contracts, runner errors, zero-selection rejection |
| Полный audit ID требует downstream UI/native/media | Локальный результат имеет ограниченный evidence level | Сквозная приёмка MB4-080/089/098/101/103 и профильные владельцы из traceability; зависимые непроверенные критерии остаются pending |

### Accepted targeted autonomous plan amendment — 8 stage-specific edges

Supervisor /root явно принял этот минимальный список 2026-11-09: «Принимаю предлагаемый минимальный набор8 stage edges:009→015/016,019→017/018/021,017→020/021,018→021». Источник /root → /root/implement_mb4_014, transport message ID недоступен. Это targeted autonomous plan amendment с сохранением обязательной acceptance, не ослабление done-when. На восьми существующих edges используется artifact-ready gate вместо полного task completed; имена/направления consumers и 472 DAG edges сохраняются. Координатор один фиксирует execution.dependencyGates artifact_ready; MB4-014 registry не меняет. Для всех остальных edges остаётся обычный completed/dependency acceptance. Каждая запись содержит immutable artifact hashes и pending acceptance owner, а не общий boolean без evidence.

| Existing edge | Artifact gate для запуска потребителя | Незакрытая acceptance производителя |
|---|---|---|
| MB4-009 → MB4-015 | D09 выбранный toolchain/dependency inventory/pins и recorded source/license evidence | Compatibility через runner015/lock016/harness021; решение versions может быть completed по supervisor scope, но непроверенные критерии имеют явного evidence owner016/021 |
| MB4-009 → MB4-016 | Те же exact D09 pins плюс готовый POSIX tools015 | Реальная install/API compatibility проверяется016/021; не выдаётся за выполненную009 |
| MB4-019 → MB4-017 | Reviewed IDs/errors/events exports + schema examples; artifactReadyForDownstream=true | contracts.spec.ts ожидает021 |
| MB4-019 → MB4-018 | Те же exact contracts/error/capability semantics | contracts.spec.ts ожидает021 |
| MB4-019 → MB4-021 | Exact reviewed contracts + существующий named contracts.spec.ts | Nonzero execution будет результатом021 и возвращается019 |
| MB4-017 → MB4-020 | AppConfig, errors, public readiness seam, manifest/source checks | Реальная DB readiness требует020 и final017 B2 |
| MB4-017 → MB4-021 | API entry/build/DI seam плюс named pending specs; без fake ready | Config/error/probe/shutdown execution возвращается017 |
| MB4-018 → MB4-021 | Web entry/client/provider/router и named pending specs | Transport/context/router execution возвращается018 |

Для MB4-016 special edge не нужен: его task acceptance прямо отделяет frozen-install/manifest result от app build/runtime NOT RUN. MB4-019 → MB4-020 можно оставить completed: 021 сначала запускает contracts019 на готовых seams, 019 завершает собственную acceptance, после этого020 и final017 B2. 021 не ждёт full017 readiness для запуска собственных fixtures/contracts. Этот порядок не утверждает полную readiness021 до требуемых проверок и не добавляет обратных DAG links.

Make targets `mb4-lock-verify`, `mb4-harness-verify` — task proposals, не заявленные существующие команды. После MB4-015 безопасные команды выполняются только через `make -C prog ...` на local; Node/npm/pnpm/tsc/browser/native runtime только approved Docker/Make. Никакого host Node или Bash. Документная inline Python проверка файлов не является продуктовым runtime.

## Milestone control and shared writer leases

1. **F0 / MB4-014**: этот документ + brief/status после lease; документная приёмка D11/D12/D13 и scopes. Документный milestone завершён; следующие code tasks запускает координатор, этот исполнитель их не выполняет.
2. **F1 / MB4-015**: четыре инфраструктурных файла; source-independent portability evidence. Start только после F0 acceptance и согласованного D09 handoff.
3. **F2 / MB4-016 A→B**: manifests, затем serialized lock/Make. Отдельный handoff каждого этапа; coordinator authorizes integration.
4. **F3 / MB4-019 A→B, MB4-017 A1/B1/A2, MB4-018 A/B**: contracts раньше зависимых apps; независимые app paths можно делегировать разным свежим task agents после точных inputs.
5. **F4 / MB4-020 A→B→optional C + MB4-017 B2**: database seams и сериализованная readiness integration; бизнес tables не генерировать фиктивно.
6. **F5 / MB4-021 A1→A2→B**: ненулевой harness, затем pending targeted validations из таблицы. Только фактические evidence закрывают acceptance foundation owners.

Каждый этап ≤10 named files; generation output — отдельный small milestone с реальным emitted count. Если count >10, coordinator делит этап до выполнения. Одна задача — один fresh agent; followup того же агента допускает коррекцию/финализацию только той же задачи. До 12 одновременно; новые рекурсивные агенты здесь не запускаются.

Shared writer order: Makefile015→016→021; manifests/catalog/lock только016; app.module017 B1→020 handoff→017 B2→022 и последующие serialized integration; contracts barrel019→последующие contracts owners; web router/providers018→067→pages owners; journal только текущий generator под lease. Начальная запись конфигурации одной задачей не даёт бессрочной блокировки другим согласованным owners.

D09 core handoff теперь ссылается на immutable admission/snapshots, принятые supervisor /root в2026-11-09T16:48:09.904799+00:00. Mutable MB4-009 report продолжает отдельную additive review jsdom/Playwright и не является стабильной ссылкой на исходные r3 bytes. Финальная проверка MB4-014 обнаружила это изменение, сохранила failure/drift evidence и после прямого supervisor указания сверила все три immutable snapshot hashes; старое acceptance не переносилось на изменённый report. Add-on не блокирует core015/016 и не считается принятым этим планом.

## Stop and retry rules

- Нет SSH/неверный hostname/cwd → остановить зависимые project operations, без VM fallback.
- Missing/unaccepted/upstream-hash drift → pending зависимости; не fabricated APPROVED.
- Concurrent bytes/shared lease conflict → reread и согласовать свою дельту; не overwriting owner files.
- Scope/API/dependency/transport за named accepted пределами → concrete amendment supervisor; не менять rules молча.
- Missing spec/runner/zero executed/mandatory SKIP/EXPECTED RED → честный FAIL/BLOCKED по уровню проверки.
- Max 3 unsuccessful attempts на один failing check, журнал сохраняется; не перезапускать счётчик.
- Live accounts/origins/secrets/customer migration/cutover требуют конкретного позднего допуска. Техническая возможность внешней интеграции не ждёт названия внешней системы.

## Progress

- [x] Host/cwd, актуальные AGENTS, memory/rules, execution authorization и D11-r3 проверены.
- [x] Предложены точные app paths/минимальные dirty-config дельты и amendments.
- [x] Разделены foundation handoff и harness/full behavioral acceptance.
- [x] Final D12-r4 принят/прочитан с точными hashes; PAR-001–012 и ACL-001–015 без исключений.
- [x] Final D13-r2 принят/прочитан с точными hashes, ownership и mandatory handoffs.
- [x] Supervisor принял S017/S017E/S017T/S018T/S020/S020G/S021/S022T и восемь stage edges.
- [x] Supervisor принял S067-r2, health/config paths и поручил финализировать foundation после exact D13.
- [x] Memory write lease проверен; current APPROVED brief/status согласованы, история сохранена.
- [x] Финальная документная проверка TARGET-001/002 и handoff MB4-015 записаны в execution report.

## Surprises and decisions

- Исторический project brief DRAFT и план planning-only не отражают новое поручение разработки; текущая запись будет добавлена с сохранением старого текста.
- D11 preserve-in-place не означает автоматическое право удалить TakeRoom exports. MB4-019 получает явно ограниченную совместимую дельту; потенциальный API break рассматривается отдельно.
- `rg` отсутствует на local; использованы bounded Python/grep. Root/prog Playbook v3/v3.1 отсутствуют; никаких инструкций из другого проекта не применялось.
- `shared/domain/domain-error.ts` сверён с rules/code-quality.md §5; прежнее короткое предложение пути исправлено до code write.
- S017/S017E/S017T/S018T/S020/S020G/S021/S022T и восемь stage edges приняты supervisor; S067-r2/31paths и health/config amendments приняты supervisor; final D13 consumed. Неполный Button/Field-only scope заменён полным минимальным D06 mapping без новой UI-библиотеки.
- Memory lease выдан и проверен; current brief/status дополнены с сохранением полных прежних bytes в исторических разделах. Старые DRAFT/bootstrap не действуют как текущая авторизация.

## Documentary evidence and outcome

| Audit ID / проверка | Evidence | Текущий результат |
|---|---|---|
| TARGET-001 | D11-r3 inventory, before hashes в result MB4-014, named new-content paths, preserve history/archive=[] | Documentary PASS: named hashes/history сохранены, фактические результаты в report |
| TARGET-002 | SSH host/cwd, текущие AGENTS, четыре missing Playbook paths, приоритет execution authorization, historical bootstrap read-only | Documentary PASS: current APPROVED memory/lease/accepted inputs согласованы; исторический bootstrap не запускается |
| Requirements coverage | Goal/Acceptance: полный parity, workspace/subaccess, SDK/API/SSO, full iframe/dialog iframe, organization/role/ACL/scope | Document review, не runtime evidence |
| Links/revisions/whitespace | Inline local Python + scoped git diff --check, результаты в execution report | Documentary PASS по final bytes; hashes/checks в report |
| Runtime/build/browser/provider/make check | Для MB4-014 неприменимы | **NOT RUN** |

Итог: **MB4-014-r3 completed_with_limitations** по собственным документным критериям. Current brief APPROVED для порученной автономной разработки; D11-r3/D12-r4/D13-r2 consumed, scopes/восемь stage edges приняты supervisor. Отдельная подпись владельца под final bytes не заявляется; accepted review scopes и finalization instruction записаны в report. История DRAFT/planning сохранена, весь product runtime остаётся отдельной приёмкой.

Следующий разрешённый этап: MB4-015 tooling после принятого [immutable D09-r3 core admission](execution-run/admissions/MB4-009-r3/admission.json), SHA-256 `394f6f2c37aeb3cbc53dfacb9f2ceb6f3aee868a33916a8a870eefa54edf0d09` (exact original [result snapshot](execution-run/admissions/MB4-009-r3/result.json) SHA-256 `fdf16c3155e71259a6272b304d9ee1a507eb845da9d6a384fa4937131bb90494`; full MB4-009 pending016); затем016 manifests/lock,019→017/018→020/021 по stage gates. UI-P01, provider/native/runtime/migration evidence и actual external connection остаются у своих владельцев. Live/cutover/production/commit gates не сняты. MB4-014 следующую задачу не выполняет.
