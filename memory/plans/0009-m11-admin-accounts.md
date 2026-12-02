# 0009. М11 — административное создание аккаунтов и изменение credentials

- Status: Done — 2026-11-01.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: completed; следующий пакет не запускается без поручения владельца.
- Roadmap: [М11](0002-development-plan.md); М09 и М10 завершены по status и планам 0007/0008. Код auth/UoW/guards присутствует; повторная интегральная проверка входит в М11.
- Related ADRs: [0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0017](../decisions/0017-accounts-auth.md), [0016](../decisions/0016-ui-kit-delivery.md).
- **М11 завершён в согласованном объёме.** S01 принят, foundation/API/UI и приёмка выполнены. Гостевая часть A01 остаётся открытой; итоговая приёмка в конце документа.

## Goal
Администратор через защищённые UI/API создаёт хозяина или мастера с обязательным именем и меняет login email/пароль существующего аккаунта; создание всегда сохраняет обязательный holding/profile атомарно, а бизнес-роль остаётся неизменяемой.

## Scope
S01: этот план, status, roadmap, планы М16/М22a и ADR0019 — 6 документов. Реализация: точный scope ниже; ранние holding/profile входят только в согласованный минимум.
Будущий scope: contracts административного чтения, accounts facade/use cases, operations создания аккаунтов вместе с предметным объектом, admin presentation и web-формы. Все пути ниже относительны `prog/`.
Минимальные реальные places/practitioners prerequisites должны быть выделены и утверждены в S01; это не разрешение реализовать целиком М16/М22a внутри М11. Предложенные будущие пути уточняются до кодирования.

## Constraints
- Все действия только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`, shell=/bin/sh, login=false. Перед работой проверить hostname/pwd и актуальные AGENTS; файлы/проверки/временные материалы только local внутри проекта, без копии на VM, Bash, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Следовать AGENTS, workflow, architecture, backend, frontend, contracts, security; для схем — database, для кода — code-quality. Playbook не применяется; Superpowers не вызывались.
- Accounts хранит identity/credentials, places — holding, practitioners — имя/profile; operations координирует через публичные фасады. Никаких cross-module SQL/deep imports, forwardRef, фиктивных профилей или отложенного создания обязательного объекта.
- Создание и смена credentials используют transaction protocol М09/ADR 0012: hashing до lock, повторная проверка актуального admin actor и target revision после ожидания; полный rollback при ошибке.
- Только owner/practitioner в create; admin provisioning остаётся М09. Новые пароли 12–64 Unicode code points; обязательное имя мастера 1–200. Strict DTO отвергает неизвестные поля, включая попытку смены роли.
- Login email не копируется в public contact email. Пароль администратор передаёт вручную; не возвращать его из API, не сохранять в cache/URL/логах/отчётах. После успешной операции очистить ввод.
- Изменение login email/пароля увеличивает credentialRevision и отзывает все сессии атомарно; admin reset не требует старого пароля цели. CSRF, no-store, cookie и server-side role checks наследуются от М10.
- UI — русский desktop, установленный UI-kit/Storybook и TanStack Query; fetch только shared/api. Нет новых зависимостей/API/config без согласования; нет тестов без отдельного поручения.
- По поручению владельца весь М11 выполняется последовательно после S01 gate без повторного разрешения на каждый этап; ≤10 файлов на этап включая память. Без commit/push, сброса демо и изменений вне scope.

## Out of scope
Block/unblock/delete, проверки незавершённых броней и последствия связей — М35–М37. Публичная регистрация, recovery, email-отправка, смена бизнес-роли и создание admin через UI исключены. Полные редакторы holding/location и practitioner page остаются предметным пакетам.

## Context for a new agent
Источники: [ACC-01–03](../project.md#accounts), [PLC-01](../project.md#plc-01), [PLC-04](../project.md#plc-04), [PRF-01](../project.md#prf-01), A01 и запрет смены роли A07.
Уже существуют `packages/contracts/src/accounts.ts` с CreateAccountRequest/UpdateAccountCredentialsRequest/AccountResponse и `apps/api/src/modules/accounts/application/account-creation.policy.ts`. Accounts уже содержит runtime persistence/auth HTTP; web — login/account/password. Places, practitioners, operations и admin features ещё не созданы.
ADR 0017 требует owner+holding либо practitioner+profile(name) в одном commit. Roadmap ставит М16 после М11: буквальный порядок создаёт цикл. М22a формально не зависит от М11, но его профиль нужен раньше завершения административного create. Наличие только имени в request не удовлетворяет этому требованию.

## Acceptance (observable)
- Admin создаёт owner с ровно одним holding и practitioner с сохранённым непустым именем в profile; ни один сбой не оставляет одинокую identity или предметный объект.
- Пустое/отсутствующее имя мастера, неизвестные поля, create type=admin, недопустимый пароль и занятый нормализованный email отклоняются без частичной записи.
- Admin выбирает существующий аккаунт и меняет email, пароль либо оба поля; при конфликте email не применяется также пароль. Старые сессии после успешной смены недействительны, новый вход работает.
- Гость, owner и practitioner не получают административные данные и не выполняют операции через прямые API-запросы; скрытая UI-кнопка не считается защитой.
- Type/role нельзя изменить даже admin; login email не публикуется как контакт, hashes/tokens/password отсутствуют в responses.
- М11 принимается по созданию обеих ролей, входу и самостоятельной смене пароля совместно с М10. По ответу владельца гостевой каталог не блокирует М11; полная A01 остаётся открытой до его реализации.
- A07 подтверждается только в части запрета role editing; delete/lifecycle и сохранение истории A07 здесь не закрываются.

## Questions / readiness gate — исходный Draft, закрыт S01
1. Как разорвать М11↔М16: какие минимальные реальные holding domain/persistence/facade выделить до create? Аналогично выделить профиль с обязательным именем из М22a. Зафиксировать владельцев, точные файлы, миграции и последовательность; не объявлять prerequisite выполненным по наличию Draft.
2. Каким будет начальный непубличный holding без имени (CreateAccountRequest owner имени не содержит), и какой минимальный profile допускает отсутствие города? Согласовать модели, не подставлять login email/выдуманное имя и не публиковать автоматически.
3. Уточнить admin list/detail contracts, маршруты, доступные целевые типы/состояния при смене credentials, включая собственный admin account; не выводить из ACC-02 произвольный новый lifecycle.
4. Зафиксировать безопасные приёмочные данные и точный API/browser smoke, включая rollback/concurrent create и общий A01 с М10. Секреты не писать в команды/артефакты; reset демо не разрешён.
5. Подтвердить публичную гостевую часть A01 и готовность обязательных facade APIs М09/М10. Недостающие API/зависимости требуют решения перед реализацией.
S01 документирует ответы/блокеры; до закрытия зависимого вопроса соответствующий кодовый этап не начинается. Принятые ADR не отменяются этим Draft.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в итог). Новые paths ниже — предложение; S01 утверждает точный scope. Если требуется больше файлов, разделить этап до начала.

### S01. Разрешить зависимости и конкретизировать интерфейсы
Changes: этот план, status, roadmap, планы 0014/0020, ADR0019 — 6 файлов (уточнённый необходимый scope для фиксации принятых prerequisites).
Steps: закрыть Questions, выделить prerequisite milestones holding/profile с точными путями и миграциями в соответствующих планах отдельной документальной задачей; зафиксировать admin API и проверочные сценарии. Не менять модель данных без решения.
Done when: D; нет цикла порядка реализации; у prerequisite каждого есть владелец/план/Done when; scopes и проверки согласованы. До этого описание остаётся частичным.

### S02. Административное чтение и contracts
Changes: `packages/contracts/src/accounts.ts`, `index.ts` там же; `apps/api/src/modules/accounts/application/get-admin-accounts.use-case.ts`, `accounts.facade.ts`; `apps/api/src/modules/accounts/presentation/admin-accounts-query.controller.ts`, `accounts.module.ts`; плюс память = 8.
Steps: после М09/М10 подключить утверждённые list/detail для выбора цели, безопасные DTO и admin access. Переиспользовать принятую в М09 persistence без обхода фасада; новые repository файлы требуют отдельного пересчёта.
Done when: C/D/R; прямой API не выдаёт список/детали чужим ролям, admin видит согласованные поля без secrets; UI ещё не считается готовым.

### S03. Атомарное создание двух бизнес-ролей
Changes: `apps/api/src/modules/operations/application/create-account.use-case.ts`, `presentation/admin-account-creation.controller.ts`, `operations.module.ts`, `index.ts` внутри operations; `apps/api/src/modules/accounts/application/create-account.use-case.ts`, `accounts.facade.ts`; `apps/api/src/app.module.ts`; плюс память = 9.
Steps: только после реальных holding/profile prerequisites вызвать фасады участников в общей транзакции, проверить admin/unique email/имя/роль; подготовить hash вне lock. Не писать чужие таблицы.
Done when: C/D; согласованный direct-API smoke подтверждает обе роли, единственный holding/именованный profile и полный rollback при отказе участника; нет доступного endpoint неполного создания.

### S04. Административное изменение credentials
Changes: `apps/api/src/modules/accounts/application/update-account-credentials.use-case.ts`, `accounts.facade.ts`, `presentation/admin-account-credentials.controller.ts`, `accounts.module.ts`; плюс память = 6.
Steps: reuse protocol М09, разрешённые target types/states и строгий DTO; email/password вместе коммитятся или отклоняются, все сессии отзываются. Не создавать второй независимый механизм hashing/revocation.
Done when: C/D; smoke подтверждает email conflict без частичного изменения, invalid role input, stale revision и отказ прежним сессиям; новые credentials работают.

### S05. Экран списка и создания
Changes: `apps/web/src/features/admin-accounts/api/admin-accounts.ts`, `model/use-admin-accounts.ts`, `ui/CreateAccountForm.tsx`, `index.ts`; `apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx`, `index.ts`; `apps/web/src/app/router.tsx`; плюс память = 9.
Steps: связать реальные API, admin guard, выбор type только при создании, имя для мастера, ручной ввод пароля; labels/pending/errors и очищение секретного ввода.
Done when: C/D; browser smoke создаёт обе роли, показывает серверные ошибки без дублей, прямой URL не раскрывает admin данные; без временных mocked success.

### S06. Форма credentials и проверка пакета
Changes: `apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx`, `model/use-admin-accounts.ts`, `ui/AdminAccountForms.stories.tsx`, `index.ts`; `apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx`; этот план, status, roadmap — 8 файлов.
Steps: UI-kit форма email/password без role editor и auto-copy в contacts; выполнить весь согласованный API/browser smoke и A01 с М10, зафиксировать оставшиеся зависимости.
Done when: C/D и Acceptance подтверждены; Storybook использует те же формы без реальных секретов; непроверенные части A01 явно остаются открытыми, М12 автоматически не запускается.

## Done when
S01 принят, S02–S06 и foundation завершены; фактическая приёмка подтверждена ниже. Полная A01 остаётся открытой только в части гостевого каталога.
C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'` → lint/types успешны.
D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'` → нет whitespace ошибок; новый документ дополнительно проверить через no-index.
R: после изменения contracts перезапустить уже работающий API подходящей существующей Make-целью; для dev `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'`; для runtime сначала пересобрать нужный образ, не проверять старый image.
Функциональные команды/данные уточняются S01; C не заменяет smoke, миграции prerequisites и A01. Приложение и тесты при подготовке описания не запускаются.

## Progress
- [x] S01 — зависимости/API/приёмка.
- [x] S02 — admin read/contracts.
- [x] S03 — атомарное создание.
- [x] S04 — изменение credentials.
- [x] S05 — список/create UI.
- [x] S06 — credentials UI и приёмка.

## Surprises & discoveries
- 2026-11-01: строгие create/update DTO есть в М08; обязательные places/practitioners ещё отсутствуют, последовательность М11→М16 нельзя исполнить без декомпозиции.

## Decision log
- 2026-11-01: только Draft; вопросы записаны перед реализацией, новых архитектурных решений не принято.

## Outcome & retrospective
Foundation, admin API/UI и Storybook реализованы; результаты финальной приёмки ниже. Исторические pending/gate записи отражают состояние на момент записи.


## S01 — конкретизация 2026-11-01 (приоритет над исходным Draft)

### Принятые владельцем решения
Ответ «хорошо делай» принимает предложенное в чате:
- В М11 входит минимальный реальный непубличный holding без названия и profile с обязательным именем без города. Полные М16/М22a не запускаются.
- Admin меняет credentials активных/заблокированных owner/practitioner/admin, включая себя; deleted исключён.
- М11 принимается по административным сценариям; гостевая часть A01 остаётся открытой.
- Запрошен весь пакет, поэтому прежний режим одного milestone за запуск отменён. Это не согласование ещё не показанных конкретных API/config/probes.

### Проверенное состояние
- AccountsFacade содержит authorize(context, token), validateSession, changePassword и changeLoginEmail; AccountStore пока без list.
- Нельзя последовательно вызвать changeLoginEmail + changePassword: нужны общий commit, один revision increment и единый session revoke.
- SessionGuard/RequireRoles находятся внутри accounts/presentation. Operations не импортирует их глубоко: controller проверяет token через публичный AccountsFacade, use case повторно проверяет admin внутри WriteContext.
- BusinessUnitOfWork находится в shared/business-unit-of-work.ts, реализация PostgreSQL — platform/database. Никакого второго lock или вложенных UoW.
- modules содержит только accounts; первый migration — 0000_accounts_auth. Номер новой generated migration фиксируется после генерации.
- М10 fixture создаёт синтетические accounts напрямую; для М11 бизнес-роли создаются через настоящий HTTP create. Только первый admin готовится через существующий provisioning/use case в owned БД.
- Рабочая Git-репозитория: prog/. Имеющиеся изменения М10 и прочие Draft сохраняются; commit/push не разрешались.

### HTTP API (приняты владельцем 2026-11-01)
Все маршруты /api/v1, admin-only, no-store, стандартные ApiError; mutating requests наследуют Origin/custom header.
- GET /admin/accounts?offset=0&limit=50 → { items: AccountResponse[], total: number }; strict query, offset integer >=0, limit 1..100. Все статусы видны, deleted только read-only. Порядок createdAt ASC, id ASC; без поиска/дополнительных фильтров.
- GET /admin/accounts/:id → AccountResponse; UUID, отсутствующий id → 404.
- POST /admin/accounts → 201 AccountResponse; существующий strict CreateAccountRequest, только owner/practitioner. Занятый нормализованный email → 409; hash saturation → 503 с существующим AUTH_BUSY.
- PATCH /admin/accounts/:id/credentials → 204; существующий strict UpdateAccountCredentialsRequest (email, password или оба). Deleted → 403, отсутствующий → 404, email/revision conflict → 409. revision не добавляется в HTTP contract: сервер снимает snapshot перед hashing и перепроверяет после lock; это защита concurrent mutation, не optimistic UI versioning.
- Ответы никогда не содержат password/hash/token/name из чужой таблицы. Существующий AccountResponse остаётся без изменений. ListResponse/Query добавляются в accounts.ts/index.ts.
- Web /admin/accounts: список с предыдущей/следующей страницей, создание, выбор существующей цели и credentials form. Admin link на /account; deleted без формы изменения.
- Собственное изменение credentials очищает session/query state и переводит на login. Все секретные поля очищаются после успеха; mutation cache не хранит password variables. При смене actor старый ответ не восстанавливает admin данные.

### Модель и внутренние границы
ADR0019 фиксирует согласованный минимум: places.holdings(id, owner_account_id unique, name nullable, created_at, updated_at); practitioners.profiles(id, account_id unique, name not null, created_at, updated_at). Отсутствие city до М22a означает «не выбран», поля города не выдумываются заранее. Public endpoints отсутствуют; статус publication будет введён в своём пакете, сейчас публикация невозможна.
- UUID генерирует приложение; schema ownership и отсутствие cross-module FK сохраняются.
- PlacesFacade.createHolding(context: WriteContext, input: { id, ownerAccountId }): Promise<void>.
- PractitionersFacade.createProfile(context: WriteContext, input: { id, accountId, name }): Promise<void>.
- AccountsFacade получает подготовку create вне lock и createPrepared(context, prepared); тип prepared включает hash и остаётся строго internal, не HTTP/log.
- Operations: authorize до hash; hash вне lock; внутри uow.run повторная авторизация/сверка actor revision, identity create и обязательный предметный create. Любой отказ rollback всех записей.
- Credentials use case аналогично revalidates actor/target revision, проверяет email conflict, один раз меняет credentials и отзывает все target sessions; blocked остаётся blocked.
- Не добавляются публичные createHolding/createProfile, editable role, contacts, city onboarding или lifecycle операции.

### Исполняемая разбивка после gate
Все пути относительно prog; каждый этап включает этот план и memory/status.md (2 файла). Ниже уточнённый scope заменяет приблизительные budgets исходного Draft.
1. F1 holding domain/port/table/mapper/repository: modules/places/{domain/holding.entity.ts,domain/holding.repository.ts,infrastructure/persistence/holding.table.ts,infrastructure/persistence/holding.mapper.ts,infrastructure/persistence/drizzle-holding.repository.ts} под apps/api/src/ — 7 файлов.
2. F2 profile domain/port/table/mapper/repository: аналогично modules/practitioners/{domain/practitioner-profile.entity.ts,domain/practitioner-profile.repository.ts,infrastructure/persistence/practitioner-profile.table.ts,infrastructure/persistence/practitioner-profile.mapper.ts,infrastructure/persistence/drizzle-practitioner-profile.repository.ts} — 7.
3. F3 фасады/wiring: application/places.facade.ts, application/default-places.facade.ts, places.module.ts, index.ts в places; соответствующие practitioners.facade.ts/default-practitioners.facade.ts/practitioners.module.ts/index.ts в practitioners — 10.
4. F4 миграция: generated apps/api/drizzle/<next>_account_subjects.sql, meta/<next>_snapshot.json, meta/_journal.json — 5; generated paths проверить до дальнейших изменений.
5. P1 harness: Makefile; scripts/admin-accounts-probe.mjs, admin-accounts-fixture.mjs, admin-accounts-foundation-cases.mjs — 6. Reuse ownership lifecycle scripts/auth-probe-db.mjs без изменений.
6. S02a чтение: packages/contracts/src/accounts.ts,index.ts; accounts/application/account-store.port.ts,get-admin-accounts.use-case.ts; accounts/infrastructure/persistence/drizzle-account.repository.ts; accounts/domain/account.error.ts — 8.
7. S02b read HTTP/wiring: accounts/application/accounts.facade.ts,default-accounts.facade.ts; accounts/presentation/admin-accounts-query.controller.ts; accounts/accounts.module.ts; scripts/admin-accounts-read-cases.mjs — 7.
8. S03a create preparation/in-transaction: accounts/application/prepare-account-creation.use-case.ts,create-account.use-case.ts,accounts.facade.ts,default-accounts.facade.ts; accounts/index.ts — 7.
9. S03b orchestration: operations/application/create-account.use-case.ts,presentation/admin-account-creation.controller.ts,operations.module.ts,index.ts; apps/api/src/app.module.ts; scripts/admin-accounts-create-cases.mjs — 8.
10. S04 credentials: accounts/application/update-account-credentials.use-case.ts,accounts.facade.ts,default-accounts.facade.ts; accounts/presentation/admin-account-credentials.controller.ts; accounts/accounts.module.ts; scripts/admin-accounts-credentials-cases.mjs — 8.
11. S05a frontend transport/model: apps/web/src/shared/api/http-client.ts (PATCH если отсутствует), features/admin-accounts/api/admin-accounts.ts,model/use-admin-accounts.ts,index.ts; scripts/admin-accounts-browser-probe.mjs,admin-accounts-browser-cases.mjs — 8.
12. S05b экран: features/admin-accounts/ui/CreateAccountForm.tsx,ui/EditCredentialsForm.tsx,index.ts; pages/admin-accounts/ui/AdminAccountsPage.tsx,index.ts; app/router.tsx; pages/account/ui/AccountPage.tsx под apps/web/src — 9.
13. S06 stories/приёмка: features/admin-accounts/ui/AdminAccountForms.stories.tsx; scripts/admin-accounts-browser-cases.mjs; memory/plans/0002-development-plan.md,0002-development-map.html,0025-task-descriptions-index.md; этот план/status — 7.
Пути accounts/places/practitioners/operations выше под apps/api/src/modules; относительные frontend paths под apps/web/src. При фактической необходимости дополнительного файла сначала уточнить scope/budget, не нарушать 10 файлов.

### Точные принятые Make probes
Новые цели Makefile (без новых npm dependencies/config):
- admin-accounts-probe stage=foundation|read|create|credentials|all: поднять существующий db, build contracts/api, запустить scripts/admin-accounts-probe.mjs со stage/revision/dirty.
- admin-accounts-browser-probe: build contracts/api, запустить scripts/admin-accounts-browser-probe.mjs; Vite/Chromium внутри tools, изолированный localhost, без tunnel/demo rebuild.
- Отчёты .cache/m11-probe/<runId>/{results.json,browser-results.json}; только ids, PASS/FAIL, redacted reason. Credentials только в памяти.
- БД через createProbeDatabase/probeConnection/dropProbeDatabase М09 с manifest ownership; migrate только собственную БД; finally cleanup и проверка её отсутствия. Никакой миграции demo.
Команды с local:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=account_subjects'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh admin-accounts-probe stage=all'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh admin-accounts-browser-probe'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh storybook-build'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'
```
На промежуточных этапах запускать только реализованный stage, check и diff-check. HTTP probe каждый раз запускает новый API с текущим build; живую demo ради R не перезапускать.

### Матрица приёмки
- Foundation: generated schema/indexes, повторная migration, one subject/account, реальный SQL rollback обеих схем.
- Read: guest 401; owner/practitioner 403; admin list/detail, пагинация, 404, invalid query, deleted read-only, отсутствие секретных полей.
- Create: две роли с настоящими subject rows; whitespace/empty name, admin type, unknown role, bad password; normalized-email conflict; concurrent same email → ровно один account+subject; отказ subject после identity insert → ни одной записи; revoke/block admin между prepare и lock → отказ без записи.
- Credentials: email-only/password-only/both; conflict не меняет password/revision/sessions; один increment, all-session revoke, новые credentials работают; self-admin logout; blocked не разблокируется; deleted rejected; overlapping updates/revoked actor не проходят после lock.
- Browser: реальные формы/сервер, две роли, ошибки и pending без дублей, очистка password, чужие роли/прямой URL, own reset login redirect, смена actor/late response, вход и self-password обеих созданных ролей.
- Полная A01 остаётся незавершённой из-за гостевого каталога, A07 только immutable role. Ни demo reset, ни commit/push.

### Gate S01 — закрыт 2026-11-01

Владелец принял конкретный план поручением «отлично меняй и делай». Следующие два абзаца сохраняют исходное условие gate для истории; оно выполнено.
Продуктовые вопросы 1–3 приняты. Конкретные HTTP routes/query shape и новые Make probes выше впервые предложены здесь; их принятие требуется prog/AGENTS.md §2 («No ... public API changes without explicit approval» и «If a target is missing, ask»).
До ответа на этот конкретный gate не создавать код/миграции/Make targets. После принятия исполнять весь уточнённый пакет без повторного согласования этапов; фактические новые неоднозначности сообщать отдельно.
- [x] Проверены М09/М10 и реальные интерфейсы.
- [x] Согласованы минимум holding/profile, targets credentials и граница A01.
- [x] Конкретный план/API/probes подготовлены.
- [x] Владелец принял конкретные API/probes; S01 Done.

## Execution 2026-11-01
- Владелец поручил «отлично меняй и делай» после выбора gpt-6-astra/high: конкретный S01/API/probes принят, весь М11 запущен. Requested gpt-6-astra/high записаны в runtime launch config и существующий prog/.codex/config.toml; фактическое hot-switch текущей сессии не аттестовано.
- [x] S01 принят. Последующие этапы выполняются автономно.

- F1/F2/F3 реализованы: holding/profile domain, ports, tables, adapters, facades и Nest modules. Отдельный make check после каждого этапа PASS. Миграция/runtime atomic acceptance ещё pending.
- Уточнение S05b: существующий файл pages/account/AccountPage.tsx (без ui/). Для no-store/Origin всех admin ответов потребуется bootstrap-app.ts в S02b (+1, бюджет 8).

- F4/P1: generated 0001_account_subjects.sql + snapshot/journal, foundation 4/4 PASS (.cache/m11-probe/4bdea490df3347459e8bdb4dfe1c5a21). Owned БД удалена. Первая неприменённая генерация не включила CREATE SCHEMA: экспортированы pgSchema, только собственные generated файлы пересозданы, SQL вручную не менялся.
- S02a: для реального ORDER BY добавлен accounts_created_id_idx в account.table.ts (+1 файл, бюджет 9). Generated index migration выделена отдельно (3 generated + память). GetAdminAccountUseCase и GetAdminAccountsUseCase имеют по одному execute в общем read use-case файле.
- Первый check P1/S02a нашёл empty fixture module class; исправлено наследованием AppModule как в М10, повторная проверка pending.
- S02b дополнительно RequestOriginGuard: PATCH должен требовать JSON. S03b parser cookie извлекается в platform/http/session-token.ts с совместимым re-export из accounts/session-cookie.ts (итог 10 файлов); operations не использует deep import.

- S02a/b check PASS; read HTTP 3/3 PASS (.cache/m11-probe/5c0ed3ecf86042c98b704ad50ebce92c), owned БД удалена. Generated index migration 0002_admin_account_order.sql проверена; S03a в работе.

- S03a/b check PASS; create HTTP 6/6 PASS (.cache/m11-probe/51d68eaff6b24157a2dcfab278b7801e): реальные subject, validation/roles, concurrent unique email, participant rollback и revoked actor. Owned БД удалена. S04 credentials реализуется.

- S04 check PASS; credentials 9/9 PASS (.cache/m11-probe/eb8f2de1876848179f39314bc4824d98): conflict rollback, both/email/password, session revoke, blocked/deleted, concurrent revision, revoked actor, self-admin. Owned БД удалена. S05a browser harness перенесён в отдельный этап P2 после UI (3 scripts + память); frontend transport/model 4 файла + память.

- S05a/b реализованы transport/model, create/edit forms, admin route/navigation. Первый check S05b выявил 4 lint issues, исправлены без ослабления правил; targeted Prettier и повторный check PASS. P2 browser harness + origin parameter fixture: 4 script файла + память (6); собственные бизнес-аккаунты создаются через UI/API.

- P2 browser 13/13 PASS (.cache/m11-probe/c3743cf0c7d945a396e53a0596481d00/browser-results.json), owned resources удалены. Storybook использует AdminAccountForms.stories.js (как существующий AuthForms.stories.js; TS default export запрещён lint). Финальные all/check/Storybook и запись acceptance pending.

## Финальная приёмка М11 — 2026-11-01

- F1–F4/P1, S02a/b, S03a/b, S04, S05a/b, P2, S06 завершены. Новые зависимости/config files не добавлялись; существующая .codex/config.toml изменена по прямому поручению выбора gpt-6-astra/high. Hot-switch модели текущей сессии не аттестован.
- Generated migrations: 0001_account_subjects.sql, 0002_admin_account_order.sql + snapshots/journal; SQL reviewed и применён только в owned БД. Public contact email не создаётся/не копируется из login.
- C: make -C prog SHELL=/bin/sh check → PASS после targeted Prettier. Последний lint обнаружил только неиспользованный context в browser harness; исправлено, повторный check PASS.
- make -C prog SHELL=/bin/sh admin-accounts-probe stage=all → 19/19 PASS, .cache/m11-probe/289f193466e44e2599ecc4f5e9fe12da/results.json.
- make -C prog SHELL=/bin/sh admin-accounts-browser-probe → 13/13 PASS, .cache/m11-probe/c3743cf0c7d945a396e53a0596481d00/browser-results.json. После этого менялись только Storybook, удаление unused helper/unused destructuring, форматирование и документация; поведение UI/API не менялось.
- make -C prog SHELL=/bin/sh storybook-build → PASS. AdminAccountForms.stories.js использует те же create/edit компоненты; секреты отсутствуют.
- make -C prog SHELL=/bin/sh test F=apps/web/src/shared/api/http-client.spec.ts → 1/1 PASS.
- make -C prog SHELL=/bin/sh auth-http-probe stage=all → 23/23 PASS, .cache/m10-probe/fd19d93641d84f60ba77dda19e71962e/results.json.
- Проверочный read-only SQL audit через make sh: 7 run IDs, remainingOwnedDatabases=0. Команды исполнялись только ssh taskstree-local, host vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom; runtime внутри Docker.
- Приняты создание owner+holding/practitioner+profile, имена/строгие поля, атомарность/конкуренция/rollback, role guards, credentials update/revoke, self-admin reset, UI pending/ошибки/секретные поля и смена actor/late response.
- A01: бизнес-роли создаются, входят и самостоятельно меняют пароль; гостевой каталог остаётся открытым. A07: подтверждён только запрет изменения роли; deletion/lifecycle не реализованы.
- Demo/runtime deployment не выполнялся, demo DB не мигрировалась/не сбрасывалась. Commit/push отсутствуют; исходные сторонние изменения сохранены. М12/полные М16/М22a автоматически не запущены.
- Сохранены прежние неблокирующие warnings Storybook: Node module.register deprecation и chunk size.

## Публикация — 2026-11-01
Владелец поручил diff, make check, commit и GitHub push. Diff и check PASS. В коммит входят М11 и необходимая незакоммиченная основа М10; М15 и сторонние Draft остаются в рабочем дереве. Origin LuckyTimes/TakeRoom, main проверены. Историческое отсутствие commit/push выше относится к реализации до этого поручения.
