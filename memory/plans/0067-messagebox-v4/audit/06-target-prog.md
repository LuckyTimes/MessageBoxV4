# 06. Целевой prog: правила, фактическая база и фундамент переноса

Дата: 2026-11-09. Проверены SSH host `taskstree-local` → `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+`. Git root продукта-кандидата: `prog`; HEAD `5d2f32ef0ca42d7582840528a91cba08a749be0f`, branch `feat/ui-functional-reaudit-2026-11-03`.

Область: статическое чтение правил, manifests/configs, шаблонов, существующих contracts и применимых ADR. Единственная запись — этот отчёт. Сервисы/БД/тесты/сборка/установка не запускались; секреты .env и binding не читались. Источник V3 здесь не исследовался: его функциональная полнота устанавливается другими отчётами аудита. Указания владельца о planning-only имеют приоритет над шаблонным onboarding. Для модели requested gpt-6.1-sol / medium переданы координатором; фактическая аттестация недоступна.

## Вывод

`prog` сейчас нельзя считать работающим MessageBox V4 или чистым шаблоном: отсутствуют `apps/`, имеются шаблонные manifests/rules/memory и оставшиеся contracts/ADR/lockfile TakeRoom. Сохранение всего поведения V3, аккаунты клиентов с полными возможностями и созданием подчинённых доступов, SDK/API + единый вход и iframe с пользовательским контекстом — новая целевая задача. Старые схемы owner/practitioner, бронирование, лимиты файлов, UI-kit TasksTree и принятые в TakeRoom ADR сами по себе не являются требованиями MessageBox.

## Реестр наблюдений

### TARGET-001 — Неоднородная рабочая база; не выполнять восстановление или очистку

На момент чтения `git status --porcelain`: 1319 записей D, 46 M, 35 ??; это baseline, не результат аудита. `git ls-files apps` содержит 1083 tracked paths, но текущего `prog/apps` нет; отсутствуют также `prog/vendor`, `prog/.storybook`, root `prog/node_modules`. Существуют `packages/contracts/src`, dist и локальные зависимости этого пакета.

Доказательства: статические SSH-команды `git -C prog rev-parse HEAD`, `git -C prog branch --show-current`, агрегированный `git -C prog status --porcelain`, `git -C prog ls-files apps`, проверки существования перечисленных каталогов. У отсутствующего файла нет path:line; не подменять этот факт ссылкой на историю Git.

`README.md:1-3` называет базу шаблоном без application code; `memory/status.md:5-8` считает её bootstrap; `memory/project.md:3-7` имеет EMPTY. Одновременно `packages/contracts/src/index.ts:1-50` экспортирует booking/location/practitioner/room contracts. Это противоречивые артефакты, не доказательство реализации.

Последствие: отдельно инвентаризировать пригодные шаблоны и исторические материалы; зафиксировать разрешённую будущую дельту, не включать в задачи git restore/clean/reset, не восстанавливать весь TakeRoom. Baseline сохранить.

### TARGET-002 — Приоритет постоянных правил и недостающий Playbook

Прочитан актуальный `/home/vladimir/AGENTS.md`, затем `prog/AGENTS.md`; root `MessageBoxV4+/AGENTS.md` отсутствует. В корне MessageBoxV4+ и в prog нет `the-playbook-v3.md` и `the-playbook-v3.1.md`. Следовательно, эти файлы в target применить невозможно; правила другого проекта не переносились. Найденные AGENTS внутри `.cache/*` — вложенные исторические деревья, а не правила текущего target.

`prog/AGENTS.md:7-15` требует onboarding EMPTY brief, `17-42` — узкий scope, Docker-only, отсутствие самовольных dependencies/API изменений и коммитов. Текущее прямое поручение — аудит/ТЗ/план — не разрешает bootstrap, восстановление отсутствующих apps или выполнение старой очереди. Шаблон `memory/plans/0001-bootstrap.md:3-5,34-49` имеет Approved и команды install/up/tunnel, но не является новым разрешением запускать их.

Будущий план должен явно заменить шаблонные brief/status/active plan в рамках отдельной задачи, сохраняя историю и постоянные owner rules. В этом аудите они не изменены.

### TARGET-003 — Зафиксирована архитектурная дисциплина, но приложение ещё не существует

Нормативная целевая структура: pnpm workspace, `apps/api` NestJS, `apps/web` React; единственный общий workspace package `@app/contracts`. Apps не импортируют друг друга; новые packages требуют ADR. Backend: presentation → application → domain ← infrastructure, abstract-class ports/facades, вход через module index; домен без Nest/ORM/Zod/contracts. Frontend: app → pages → features → shared, feature→feature запрещён.

Доказательства: `rules/architecture.md:3-39,43-77,87-99`; `rules/backend.md:15-38`; `rules/frontend.md:7-20`; `memory/decisions/0002-monorepo-modular-monolith.md:10-16`.

Статические средства: `eslint.config.js:25-48,166-217,234-259` ограничивают imports; TS strictness в `tsconfig.base.json:7-24`. Это не доказательство полного enforcement: regex-ограничения import paths не обеспечивают tenant isolation, авторизацию SQL, отсутствие циклов или согласованность event streams. Нужны конкретные проверки границ и прав.

### TARGET-004 — Contracts TakeRoom не покрывают MessageBox

Правило contracts: только Zod + inferred types, без business logic/framework/env; JSON endpoints версионируются `/api/v1`, breaking changes требуют новой версии либо ADR с миграцией. Доказательства: `rules/contracts.md:3-9,17-32`.

Факт: `packages/contracts/src/index.ts:1-50` экспортирует TakeRoom, `accounts.ts:3-7,38-59` задаёт owner/practitioner/admin, CreateAccountRequest practitioner требует name/citySelectionToken. `auth.ts:5-21` — email/password session/password-change schemas. `errors.ts:4-11` — общий envelope пригоден как кандидат, но его совместимость с V3 надо определить отдельно.

Здесь нет доказанного tenant/client workspace, subordinate memberships, диалогового access grants, SDK exchange/SSO/iframe tickets, MessageBox событий/провайдеров. Нельзя переименовать practitioner в client и объявить миграцию завершённой: предметная модель и права другие. Contracts TakeRoom оставить нетронутыми сейчас; будущую стратегию замены/отделения описать до реализации и не опубликовывать ошибочные exports.

### TARGET-005 — «Только contracts» против SDK; UI-kit не обязателен автоматически

SDK/API + единый вход подтверждены уточнением владельца (CDK трактовать как SDK/API, не AWS CDK). Выделенный SDK package не разрешён автоматически структурой `rules/architecture.md:18,28-31`; нужен новый MessageBox ADR, target runtime, публичная поверхность, версия, distribution и trust boundaries. Рекомендуемый предмет решения: отдельный browser/embed SDK, использующий contracts, без server credentials; серверная интеграция — отдельно документированный API/credential flow. Разделение на два packages выбирать лишь при конкретной необходимости. Contracts не должны превращаться в transport client или auth runtime.

Локальный web UI-kit `apps/web/src/shared/ui` совместим с `rules/architecture.md:90-96`; отдельный shared workspace UI package требует ADR, внешняя библиотека — согласованных dependencies. TakeRoom ADR `0013-taskstree-ui-kit-storybook.md:10-18`, `0016-ui-kit-delivery.md:8-16` выбирают TasksTree archive/Storybook именно для TakeRoom; файлы vendor и .storybook отсутствуют. Нет основания объявлять эти версии/поставку обязательными для MessageBox. UI parity с V3 и выбор компонентов — отдельное решение.

### TARGET-006 — JSON-only не сохраняет автоматически realtime и бинарные сценарии

Норматив `rules/architecture.md:35-39` говорит ONLY HTTP JSON; `rules/frontend.md:55-56` требует JSON schema parsing. Шаблон `templates/scaffold/apps/web/src/shared/api/http-client.ts:16-48` умеет get/post с JSON.stringify и response.json, без SSE, multipart, binary download и credential exchange. Это шаблон, не действующий клиент.

TakeRoom `memory/decisions/0018-media-storage-access.md:64-76` уже содержит ограниченное media binary/multipart исключение, но его бизнес-лимиты/маршруты/права относятся к TakeRoom. Его нельзя считать покрытием MessageBox media/voice/documents/realtime. `rules/docker.md:51-56` документирует отсутствие SSE у Quick Tunnel; внешняя применимость в аудите не перепроверялась. `templates/scaffold/apps/web/nginx.conf:6-11` — общий proxy без специальных SSE timeout/buffering правил.

Нужно отдельное решение MessageBox по SSE/event transport, multipart/media streaming, reconnect/cursor/replay/order и revocation. Сохранение имеющегося V3 realtime протокола/семантики должно быть явной acceptance, а не замена polling ради следования шаблону. Demo/deployment path обязан поддерживать выбранный transport; Quick Tunnel нельзя объявить достаточным по наличию make tunnel.

### TARGET-007 — Schema per module не равна изоляции клиента и диалоговым правам

`rules/database.md:7-18` требует одну PostgreSQL schema на bounded context, запрет чужих таблиц/joins/FK; один pool. Это границы кода/владения, не отдельная база клиента. Шаблон `templates/scaffold/apps/api/src/platform/database/database.module.ts:10-22` создаёт один pool max=10, выдаёт общий DATABASE token; никакой tenant policy здесь не реализовано.

Владелец подтвердил отдельные клиентские аккаунты, каждому полные текущие возможности сервиса, включая создание дополнительных доступов. Логическая workspace isolation versus физически отдельный экземпляр/БД не подтверждена. Требуется ADR вариантов до schema/contracts реализации. Для logical mode workspaceId входит во все tenant-owned aggregates, repositories, uniqueness/cache/storage/job/event keys и авторизацию; schema per module сохраняется отдельно от tenant dimension. Для physical mode нужны provision/routing/migration/backup lifecycle каждой копии. Не создавать schema-per-user как молчаливый компромисс.

Права на диалог не должны делаться foreign join из каждого модуля в accounts: access facade/port выдаёт server-derived actor/workspace/access context; owning repository всегда ограничивает объект workspace и scope. Cross-module operations вызывают public facades либо конкретный coordinator use case. Revoke/block/change access должны действовать также на subscriptions, media, search/export, background work и iframe. Определить границу атомарности «проверка права → чтение/запись»; HTTP guard сам по себе недостаточен.

TakeRoom ADR `0011-domain-boundaries.md:26-37,43-54` предлагает accounts/places/rentals/operations, `0017-accounts-auth.md:21-26,40-52` — иные роли, cookie и Origin policy. Это полезные исторические примеры проблем, но не утверждённая MessageBox модель. Глобальный lock TakeRoom, срок сессии, X-TakeRoom-Request, его cookie name и 5MB upload нельзя переносить без анализа текущего V3.

### TARGET-008 — Reference stack указан диапазонами; установленная работоспособность не подтверждена

Фактические файлы: `package.json:5-7` pnpm12.16.1, Node>=26; `docker/tools.Dockerfile:3-13` node:26-trixie-slim/pnpm12.16.1; `pnpm-workspace.yaml:11-44` TS~6.0.3, Nest^12.3.2, React^19.3.1, Vite^8.3.5, Router^8.5.1, Zod^4.6.7, Drizzle^0.45.4/kit^0.31.11, pg^8.23.1, Vitest^5.0.5 и eslint^10.13.0. strict catalog, allowBuilds {}, release age1440: `pnpm-workspace.yaml:46-54`.

Images: postgres:18-trixie/cloudflared:2026.10.6 в `compose.yaml:39,99,107`; cache verdaccio6.11/registry3.1 в `infra/cache/compose.yaml:8,26`. Это текущие декларации, не результат проверки доступности registry/API совместимости/безопасности. `rules/versions.md:3-5,11-26,32-45` заявляет проверку 2026-10-29, которая в этом аудите не воспроизводилась. Диапазоны catalog/не-digest Docker tags не являются полностью неизменными pins.

Lockfile много-документный: delimiters `pnpm-lock.yaml:1,158`, lockfileVersion `:2,159`; это не заявляется syntax error. Во втором документе остались TakeRoom overrides `:285-288`, importers apps/api `:334`, apps/web `:383`, отсутствующий vendor archive `:391-393`, Storybook `:419-421`, sharp `:360`; root importer содержит дополнительные maplibre/playwright `:312-317`, которых текущий package.json не объявляет. Исторический `memory/decisions/0063-tooling-security-overrides.md:8-18,26-29` сообщает чужую verification; текущий workspace config overrides не содержит. Нельзя гарантировать frozen-lockfile install по этому набору без будущей согласованной reconciliation через package manager.

### TARGET-009 — Контейнерная заготовка не равна готовой инфраструктуре MessageBox

`compose.yaml:55-95` запускает @app/api/@app/web, которых на рабочем дереве нет. `compose.demo.yaml:7-10,27-32` требует отсутствующие apps Dockerfile. `compose.yaml:3,38-48,119-120` использует общее default project name app, стандартные local port и db-data. Их будущая уникальность/отделение от иных проектов требует решения; не читать/менять .env в аудите. Media storage, queues/workers/provider session storage или резервные копии MessageBox текущими конфигами не определены.

`Makefile:2` принудительно задаёт /bin/bash, `:68-69` запускает bash в sh target — конфликт с постоянным запретом Bash. До будущих запусков нужен отдельный authorized portability task (POSIX shell + проверка recipes), либо проверенный явный SHELL=/bin/sh для пригодных целей. Аудит ничего не запускал. `Makefile:123-124` содержит destructive clean; не использовать как часть bootstrap/reconciliation.

`infra/cache/compose.yaml:1-3,11-16` задаёт shared devcache и wildcard registry bind; запуск/изменение такого общего ресурса не является автоматической частью MessageBox аудита. Учитывать scope чужих проектов и доступную существующую инфраструктуру, не пересоздавать вслепую.

### TARGET-010 — Acceptance переноса требует явно включённых тестов

`rules/testing.md:3-20,25-36` и ADR0007 допускают тесты по прямому task/plan, default gate types+lint. Это не запрещает включить в будущий план проверку полного сохранения поведения, изоляции и SDK/iframe; нужно явно назвать такие проверки и требуемые средства. `vitest.config.ts:5-7` passWithNoTests=true и apps/* projects при отсутствующих apps не доказывают полноту даже при будущем exit0. Templates исключены из lint: `eslint.config.js:51-59`.

Будущая acceptance включает сценарии A/B клиентов и подчинённых пользователей, отказ на чужой dialogue/media/export/events/provider config; revoke/block/SSO replay; отдельную проверку SSE/media и full V3 parity matrix. Типы/lint подтверждают лишь свой класс дефектов. Сейчас ни одна такая runtime проверка не проводилась.

## Предложенная карта модулей MessageBox (проектирование, не существующая реализация)

Названия — кандидаты для нового ADR; точное выделение по функциональному аудиту V3. Каждый backend module имеет domain/application/infrastructure/presentation/index; свои таблицы/порты. Не добавлять общий «god operations» для всего приложения.

| Модуль/область | Владение и публичная граница |
|---|---|
| platform | config, DB pool, HTTP errors/logging, transport/adapters; без бизнес-прав и знания modules |
| identity | учётные записи, credentials/внешняя identity, sessions, выдача/отзыв server identity; без копий dialogue ACL |
| workspaces/access | client workspace provisioning, owner/subordinate memberships, lifecycle и права/назначения диалогов; решение о том, где хранить dialogue grants, принять совместно с conversations |
| integrations | SDK/API credentials, внешние system/user mappings, SSO exchange, iframe bootstrap и origin policy; без доверия userId/tenantId из браузера |
| connections | все существующие provider/channel connection lifecycle, session/secrets adapters, webhook ingress и reconciliation |
| conversations | dialogues/messages/history/unread/read statuses/send/edit/delete и точные возможности V3; owning data scope и authorization-aware facade |
| contacts | контакты/карточки/привязки и lookup, только если аудит подтверждает самостоятельный bounded context |
| media | upload/download/voice/document metadata/storage, доступ через owner-context; path/ID не являются правом |
| automation/settings | отдельные существующие V3 сценарии настроек/автоматизаций по результату аудита; не изобретать необязательную платформу |
| realtime | delivery application events к авторизованным subscriptions; возможно infrastructure adapter conversations вместо отдельного schema/module |
| migration/compatibility | одноразовые import/reconciliation tools и V3 mapping; размещение отдельно от runtime business kernel |

Web: app/providers/router; pages platform-admin/client-admin/inbox/login/embed (точные routes после UX inventory); features по действию, shared/api/ui/config без бизнес-состояния и tokens в localStorage. SDK — отдельная ADR граница; iframe — режим web с server-authorized bootstrap, а не копия бизнес-прав в JS.

Ключевые договоры: ActorContext {account/workspace/membership/revision}, DialogAccessPolicy, Identity/Workspace/Connection/Conversations/Media facades, ProviderAdapter, EventEnvelope {workspace/dialogue/eventId/sequence/type/version}, SDK bootstrap/exchange/revoke. Это описания ответственности, не утверждённые DTO/поля конечного API.

## Основополагающие будущие задачи и acceptance

Эти пункты — для общего task DAG координатора, не разрешение выполнять их в текущем аудите.

| ID | Задача | Зависимости | Проверяемая готовность |
|---|---|---|---|
| TARGET-F01 | Зафиксировать MessageBox brief, target baseline и inventory reusable/history | полный V3 audit + ответы владельца | Brief описывает ALL V3 features + client copies/subaccounts/SDK/SSO/iframe; старые TakeRoom документы помечены по применимости; нет restoration/cleanup; diff scope явно задан |
| TARGET-F02 | ADR isolation/client identity/roles/dialogue grants и lifecycle | F01 | Выбран logical либо physical mode; определены platform-admin/client-owner/subordinate, создание дополнительных доступов, boundaries всех ресурсов, revoke/block/delete/backup/migration consequences; матрица allow/deny без неоднозначности |
| TARGET-F03 | ADR module map/data ownership/transaction/event guarantees | F02 + V3 inventory | Для каждого V3 feature есть владелец schema/facade и отсутствие циклов/deep imports/чужих joins; tenant invariant, consistency и idempotency, job/event scoping определены; глобальный lock TakeRoom не принят молча |
| TARGET-F04 | MessageBox contracts + SDK/API/SSO/embed ADR | F02,F03 | Совместимость V3 + версии/routes/errors/identifiers/pagination; подписанный/одноразовый server exchange, expiry/replay/origin и revoke; SDK distribution/runtime/API; approvals для new package/deps; contracts содержат только схемы |
| TARGET-F05 | Transport/media/realtime/deployment ADR | F03,F04 | Явное JSON-only exception, SSE/replay/order/reauth/revoke и media types/limits/streaming; ingress/proxy поддерживает transport; выбранная demo среда не ломает SSE; no direct storage auth bypass |
| TARGET-F06 | Согласовать package/catalog/lock и инструменты без Bash | F01,F04,F05 | Предписан минимальный diff manifests/lock/images, недостающие apps созданы по approved skeleton, все recipes POSIX-compatible; согласованные pinned runtime/deps и licenses/API validation; Docker на local, отдельный Compose scope; сохранён исходный dirty baseline |
| TARGET-F07 | Реализовать чистый foundation api/web/platform/contracts | F03,F04,F06 | Существуют apps manifests/build config/composition/config+DB+health/router/http client; check/build реально охватывают api+web+contracts, не только contracts; ни одного TakeRoom runtime export без обоснования |
| TARGET-F08 | Identity/workspace/access/SSO primitives и tenant repositories | F02,F03,F04,F07 | Два клиента + подчинённые; сервер не принимает самозаявленные права; cross-client endpoints/media/events/search/export отвергаются; revoke закрывает все поверхности, concurrent checks документированы |
| TARGET-F09 | Стратегия переноса данных/provider secrets/session continuity | F02,F03 + V3 data audit | Source→target mappings/ID strategy/credentials handling/backup/recovery/cutover/rollback/rehearsal defined; нет потерь диалогов/вложений/состояний; необратимые операции отделены от обычного rollout |
| TARGET-F10 | Explicit parity/security/browser/integration verification plan | F01–F05 + V3 audit | Каждая возможность V3 привязана к будущему task и проверке; отдельные allow/deny/revoke/replay/iframe/SSE/media/migration cases, fixtures без live secrets; инструменты/deps и Docker entrypoints согласованы; тесты в нынешнем аудите не запускаются |

F06/F07 не должны выполняться как «продолжить bootstrap0001»: это новый scoped foundation с сохранением рабочей базы. F08 и дальнейшие feature tasks могут дробиться по результатам V3 аудита. Полная реализация не считается завершённой до принятой parity matrix и migration/cutover acceptance.

## Ограничения и открытые решения

1. Физическая versus логическая клиентская «копия» не выбрана; logical mode здесь только кандидат, не обещание изоляции.
2. Полный состав MessageBox providers/настроек/медиа/событий и точный legacy protocol устанавливают source audits; приведённая module map не заменяет их.
3. Текущие npm/image версии, исторические security audit и React/UI-kit compatibility здесь не перепроверялись внешней сетью или исполнением.
4. UI-kit/Storybook TakeRoom не подтверждены как MessageBox requirement; не переносить чужие dependencies автоматически.
5. Root/prog Playbook отсутствует. Изученные канонические постоянные SSH/no-Bash правила действуют; проектные результаты созданы только на local.
