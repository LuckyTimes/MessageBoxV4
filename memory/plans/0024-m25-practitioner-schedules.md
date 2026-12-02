# 0024. М25 — информационное расписание мастера

- Status: Done; accepted implementation and verification 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true for full М25 after readiness questions are resolved; owner request 2026-11-02.
- Roadmap: [М25](0002-development-plan.md); зависимости [М23](0022-m23-time-domain.md) и [М22b](0021-m22b-practitioner-profile.md) — Done; подтверждены по текущим планам, runtime и ADR0024.
- Решения: [ADR0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0016](../decisions/0016-ui-kit-delivery.md), [0017](../decisions/0017-accounts-auth.md).
- Readiness закрыт владельцем 2026-11-02; ADR0034. Полный S01–S07 реализован и проверен.

## Goal
Дать мастеру и администратору сохранение и редактирование общего недельного информационного расписания с исключениями дат, а разрешённому просмотру — часы с явно указанной зоной города профиля, независимо от аренды комнат и связей с локациями.

## Scope
Владелец поручил полный М25 после проверки постановки и закрытия вопросов. S01–S07 завершены; результаты и фактический scope ниже.
Реализованный scope: practitioners schedule domain/persistence/contracts/facade, защищённые API, редактор недели/исключений и отображение расписания на странице мастера. Пути ниже относительны `prog/`; будущие названия подтверждаются S01, не являются утверждённым API.

## Constraints
- Все действия только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS. Без Bash, проектных файлов/копий/временных материалов на VM, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать AGENTS, rules/workflow, architecture, backend, frontend, contracts, database, security; перед кодом — code-quality. Playbook запрещён, Superpowers не вызывались.
- Practitioners владеет своим расписанием; rentals владеет комнатными расписаниями/занятостью. Нельзя импортировать rentals/domain, читать его таблицы или делать cross-module FK/joins. Технические типы/zone adapter — только по принятому ADR М23, без общего business schedule framework.
- Одна недельная схема мастера, несколько интервалов в день, 15-минутные границы и date exceptions с полным замещением. Никаких per-location schedules, association prerequisite, min/max rental или вычитания bookings.
- Зона только из города профиля и видна рядом с часами; нет ручного override/device-zone fallback. Смена города сохраняет local clock values недели и исключений, реальные booking instants не переписывает.
- Запись требует актуального actor/profile access и общего transaction protocol ADR0012; frontend guard не заменяет server checks. Отдельного city gate для кабинета нет (PRF-01/М22a); публикация не является условием редактирования активным мастером. Legacy profile без города требует явной обработки в редакторе расписания, без фиктивной зоны.
- Новые модель/API/зависимости требуют согласования; миграции генерируются, SQL вручную не правится. После закрытия readiness владелец разрешил все milestones последовательно в полном объёме; ≤10 файлов с памятью на этап; без commit/push, reset демо, новых тестов по одному этому описанию.
- UI использует принятый UI-kit, те же компоненты в Storybook и существующий HTTP-клиент; без календарной зависимости только ради редактирования часов.

## Out of scope
Фактическая аренда, booking availability, календарь броней М43, клиентская запись, recurring bookings, внешняя синхронизация и associations. Поиск с partial overlap — М41a, public visibility — М34; М25 предоставляет данные, не выдаёт часы за свободные приёмные слоты или доказательство присутствия.

## Historical Draft context (superseded by execution scope)
Источники: [SCH-02/03](../project.md#sch-02), [SCH-05](../project.md#sch-05), [PRF-01](../project.md#prf-01), [SRCH-05](../project.md#srch-05), ACC-02, A11/A26/A31.
В backend пока только accounts domain/application; practitioners runtime отсутствует. Router содержит HomePage, редакторов расписания нет. М22a/М22b и М23 описывают будущие prerequisites, не готовые API.
ADR0011 уже назначил информационные часы practitioners. М23 должен согласовать temporal representation и техническую conversion boundary; его rentals schedule нельзя переиспользовать deep import. М07/RBC относится к календарям, не определяет автоматически этот редактор.

## Acceptance (observable)
- Мастер меняет только своё расписание, admin — разрешённый целевой профиль. Чужой practitioner/owner/guest не получает private данные и не выполняет запись прямым URL/API.
- Несколько интервалов недели сохраняют перерыв; 09:07 отклоняется без округления. Часы не зависят от room minimum, тарифа или доступной аренды.
- Исключение 12:00–16:00 полностью заменяет обычный понедельник 09:00–18:00 только на выбранную дату; следующий понедельник остаётся обычным. Пустое исключение закрывает дату, удаление исключения возвращает weekly rule.
- Ночная работа задаётся двумя интервалами соседних дней, с однозначной конечной 00:00; сохраняются правильные даты/часы. Не вводится overnight booking или клиентская запись.
- Рядом с редактором/просмотром указана profile-city zone; смена device zone не сдвигает часы. При смене города 09:00 остаётся 09:00, включая дату исключения; неподтверждённая клиентская zone отклоняется.
- Reload/restart сохраняет расписание; ошибка validation/auth/revision не оставляет частично применённые изменения и не показывается как успех.
- Создание/отмена реальной аренды в М30 и approval/revoke association в последующих пакетах не меняют эти часы и не вычитают интервалы. До появления операций поздняя проверка явно открыта.
- A11/A26 принимаются в части информационных часов; public read после М34, intersections/search A31 после М41a. Пустое расписание не скрывает профиль из общего каталога, но не проходит time filter; реализация фильтра сюда не переносится.

## Historical questions / readiness gate (closed by ADR0034)
1. Уточнить representation из ADR М23 для недели, local date/end-of-day, отсутствующего/пустого exception и overlap validation; как применить согласованную семантику внутри practitioners без зависимости от rentals?
2. Согласовать schema/DTO/routes/errors для read, weekly update и date upsert/remove, revision и атомарность формы; какой безопасный read facade нужен странице и будущему search?
3. Подтвердить реальные profile/city/auth/transaction prerequisites и получение актуальной zone после lock; определить race между редактированием часов и сменой города, не пересчитывая wall clocks в старой зоне.
4. Уточнить practitioner/admin маршрут редактора, UX конца дня/закрытой даты/возврата к weekly rule и read integration в профиль. Как обозначить информационный характер часов без обещания записи?
5. Зафиксировать точный Docker/Make API/browser smoke, безопасные accounts/profiles, restart и concurrent edit; назначить проверки неизменности после booking/association и public/time-filter проверки поздним пакетам.
S01 записывает ответы/блокеры и точные scopes/команды. Принятые независимость расписания и city-zone правила не пересогласуются; нерешённый вопрос блокирует зависимую реализацию.

## Original milestone outline (actual execution scope below)
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, учтены в итогах). Будущие пути подтверждаются S01; дополнительные CSS/metadata/конфиги сначала включить в бюджет.

### S01. Representation, API и границы приёмки
Changes: этот план, status — 2 файла; при новом архитектурном решении отдельный ADR со свободным номером, до 3.
Steps: сверить принятый М23 и реальные М22a/М22b, закрыть Questions, утвердить scope и точные сценарии; определить владельцев поздних checks.
Done when: D; нет business imports из rentals, модель/API согласованы и проверки исполнимы; нерешённые вопросы остаются явными.

### S02. Practitioners domain и contracts
Changes: `packages/contracts/src/practitioner-schedules.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/practitioners/domain/informational-schedule.ts`, `informational-schedule.repository.ts`, `practitioner.error.ts` в том же domain; плюс память = 7.
Steps: реализовать согласованные local schedule rules и DTO без framework/ORM в domain; использовать только допустимые технические типы М23, не вызывать rentals availability.
Done when: C/R/D; representation отличает exception absence/closed и midnight boundary; контракт не принимает room/location/association как владельца расписания.

### S03. Persistence и миграция
Changes: `apps/api/src/modules/practitioners/infrastructure/persistence/informational-schedule.table.ts`, `schedule-exception.table.ts`, `drizzle-informational-schedule.repository.ts`, `informational-schedule.mapper.ts`; generated `apps/api/drizzle/` (резерв 3 файла); плюс память = до 9.
Steps: собственная practitioners schema, local clocks/date representation по ADR, общий context; G, review точных generated имён, M. Превышение резерва требует переразбиения.
Done when: C/D/G/M; неделя/исключения переживают restart, rollback не оставляет частичной записи, SQL вручную не редактировался.

### S04. Application, фасад и защищённый API
Changes: `apps/api/src/modules/practitioners/application/get-informational-schedule.use-case.ts`, `update-weekly-schedule.use-case.ts`, `set-schedule-exception.use-case.ts`, `remove-schedule-exception.use-case.ts`, `practitioners.facade.ts`; `practitioners.module.ts`, `index.ts` внутри practitioners; плюс память = 9.
Steps: use cases/facade работают с переданным контекстом и профилем; операции read/write не читают аренду/associations. HTTP orchestration/auth вынесены S05.
Done when: C/D; согласованный smoke подтверждает replacement, сохранность local clocks, rollback и отсутствие вычитания занятости; protected endpoint ещё не объявляется открытым.

### S05. HTTP orchestration и права
Changes: `apps/api/src/modules/operations/application/get-practitioner-schedule.use-case.ts`, `update-practitioner-schedule.use-case.ts`; `presentation/practitioner-schedules.controller.ts`, `operations.module.ts`, `index.ts` внутри operations; плюс память = 7.
Steps: связать фасады accounts/practitioners, повторить actor/profile/city проверки в общей транзакции, дать безопасный DTO. Публичный read открывать только с М34, без обхода own/parent/account visibility.
Done when: C/R/D; direct-API smoke проверяет своего мастера/admin/чужого actor, invalid boundaries/zone и атомарность; ошибки не раскрывают private профиль.

### S06. Редактор недели и исключений
Changes: `apps/web/src/features/practitioner-schedule/api/schedule.ts`, `model/use-schedule.ts`, `ui/WeeklyScheduleEditor.tsx`, `ui/DateExceptionsEditor.tsx`, `index.ts`; `apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx`, `index.ts` внутри page; `apps/web/src/app/router.tsx`; плюс память = 10.
Steps: реальный API/UI-kit, несколько интервалов, закрытая дата/удаление exception, явный конец дня и profile zone; labels/loading/pending/errors. Дополнительные CSS files включить отдельно до превышения 10.
Done when: C/D; browser smoke A11 и local-clock subset A26 проходит после reload, прямой URL не обходит права; UI не показывает часы как свободные appointments.

### S07. Отображение и приёмка
Changes: `apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.tsx`, `ScheduleEditors.stories.tsx`, `index.ts` внутри feature; `apps/web/src/pages/practitioner/ui/PractitionerPage.tsx`; этот план, status, `memory/plans/0002-development-plan.md` — 7 файлов.
Steps: page композирует feature через public API, показывает часы/zone без вычитания bookings; stories тех же компонентов; согласованный API/browser/restart smoke и явная передача поздних проверок.
Done when: C/D и Acceptance в границах М25 доказаны; public часть проверяется после М34, неизменность после реальных операций — М30/association пакеты. Непроверенное не отмечать Done.

## Done when
Вопросы/S01 закрыты, М23/М22b и auth/transaction prerequisites фактически готовы; реальное сохранение/API/editor/read соблюдают независимость расписания, replacement и profile-zone semantics. Поздние public/booking/association/search checks явно назначены; Draft и lint/typecheck не заменяют функциональную приёмку.

## Original verification outline (actual commands/results below)
Команды первоначальной постановки:
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`; untracked документ отдельно проверить по структуре/ссылкам/whitespace.
- G/M: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=practitioner_schedule'`, затем после review `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-migrate'`.
- R: после contracts, для работающего dev API `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'`; runtime проверять после пересборки нужного image согласованной Make-целью.
- Точные функциональные команды/данные задаёт S01. Проверки только на local в Docker/Make, без reset демо/секретов в отчёте. Новые тесты/full suite этой постановкой не запускаются.

## Progress
- [x] S01 — владелец принял JSONB snapshot, atomic GET/PUT и last-write-wins; ADR0034.
- [x] S02–S03 — собственный domain/contracts/JSONB persistence; generated0011, upgrade PASS.
- [x] S04–S05 — фасад/API/auth/lock/atomicity; API15 PASS.
- [x] S06–S07 — редактор/private read/browser13/Storybook7/check PASS.

## Surprises & discoveries
- 2026-11-01: practitioners runtime и schedule UI отсутствуют; согласованная семантика М23 не разрешает deep import его rentals domain.

## Decision log
- 2026-11-01: создан только Draft, вопросы сохранены перед реализацией; новые архитектурные решения не приняты.

## Outcome & retrospective
М25 Done: informational schedule реализован, проверен на owned resources. Поздние интеграционные проверки остаются у М30/М34/М41a и association пакетов; commit/push/demo deployment не выполнялись.

## Актуальная проверка постановки — 2026-11-02

- Goal/Scope/Constraints/Done when присутствуют. Historical context о несуществующем practitioners runtime и Draft dependencies устарел; текущие М23/М22a/М22b готовы. ADR0024 определяет local dates, weekdays1..7, minutes0..1440, end1440, merge overlap/adjacency, exceptions replacement.
- Существуют PractitionersFacade, profile/city persistence, PractitionerAccessPolicy и общий BusinessUnitOfWork. Расписание не импортирует rentals business domain. Смена города сохраняет wall clocks; зона берётся из актуального профиля внутри общей транзакции.
- Условие пользователя «в полном объёме если нет вопросов» разрешает S01–S07 после ответа; повторного разрешения на каждый этап не требуется.

### Конкретное предложение для согласования

1. Одна запись practitioners.informational_schedules на profile UUID: JSONB {weekly, exceptions}, без cross-module FK. Отсутствие записи = пустое расписание; exception intervals=[] закрывает дату; отсутствие exception возвращает неделю. PUT атомарно заменяет всю неделю и исключения. Рекомендация: последнее успешное сохранение побеждает, без revision/409, аналогично принятому М24; две открытые формы могут перезаписать изменения друг друга. Альтернатива — revision/409 и предложение перечитать расписание при конфликте. Это поведение ещё не принято для М25.
2. API: GET/PUT /api/v1/practitioners/mine/schedule для своего мастера; GET/PUT /api/v1/admin/practitioners/:id/schedule для admin (id профиля). Request {weekly:[{weekday,intervals:[{startMinute,endMinute}]}],exceptions:[{date,intervals}]}; response {practitionerId,name,city,schedule}. Zone в request отсутствует; лишние поля отклоняются. Existing auth/access errors сохраняются; invalid schedule422, legacy city missing422 при записи, read city=null без фиктивной зоны. Read/write повторяют actor/profile checks внутри общей транзакции; admin следует существующей editable policy.
3. UI: /account/profile/schedule и /admin/practitioners/:id/schedule, ссылки из существующих private own/admin страниц. Одна кнопка сохранения, неделя и исключения в одной форме; конец суток «00:00 следующего дня», закрытая дата, удаление исключения возвращает неделю. Подпись «Информационные часы работы — не свободные окна для записи» и зона города. В legacy случае предложить заполнить город в существующем редакторе профиля. Без новых зависимостей.
4. Приёмка: общий make check, targeted API/browser probes через Docker/Make с owned fixtures, access/validation/atomicity/concurrent save/city race/reload/restart/populated migration, Storybook тех же UI-компонентов. Имена probe/Make-команд фиксируются S01 до реализации; full suite не запускать. Публичная видимость — М34, bookings — М30, associations — соответствующие пакеты, search/partial overlap — М41a. Demo data/services не сбрасывать.

Исторический вопрос S01 закрыт ответом владельца «да» (см. ADR0034): принят атомарный last-write-wins вариант и предложенный API. UI и остальные решения следуют принятому брифу и текущим patterns.

## Принятый execution scope — 2026-11-02

Владелец ответил «да» на предложение atomic snapshot/LWW и API; readiness закрыт, S01–S07 выполняются полностью. ADR0034. Вместо устаревших отдельных weekly/exception endpoints — единый PUT.
- S02: informational-schedule.ts, informational-intervals.ts, informational-schedule.error.ts, informational-schedule.repository.ts внутри practitioners/domain; practitioner-schedules.ts и contracts/index.ts.
- S03: informational-schedule.table.ts, drizzle-informational-schedule.repository.ts, generated migration/snapshot/journal. Mapper простой snapshot встроен в repository.
- S04: PractitionersFacade/default facade/module/index; get/replace schedule operations use cases.
- S05: own/admin practitioner-schedules controllers и operations.module.ts; используется существующая PractitionerAccessPolicy.
- S06: feature practitioner-schedule api/model/ui, page practitioner-schedule, router, own/admin profile pages; поля интервалов и drafts по существующему room editor, независимый slice без feature-to-feature imports.
- S07: InformationalSchedule + private profile read composition, stories; scripts/practitioner-schedules-{fixture,api-cases,browser-cases,browser,probe,storybook,upgrade}.mjs. Проверки через make sh (pnpm api build; node scripts/practitioner-schedules-probe.mjs api|browser|storybook|upgrade), make check, make db-generate; миграции только в owned probe DB. Отдельная Make-цель не требуется.
- Обновить memory/status.md, этот план, roadmap/map/index по фактическому результату. Документ scope охватывает перечисленные файлы; этапы ≤10 production files, общие склейки выполняются последовательно.

## Final acceptance — 2026-11-02

- Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. Все команды через SSH, Node/tooling только make sh в Docker.
- make -C prog SHELL=/bin/sh check PASS (.cache/m25/check-final.log). Первый lint выявил complexity12 страницы; выделен helper без ослабления правил; повторный общий check PASS.
- make -C prog SHELL=/bin/sh db-generate name=practitioner_schedule → generated0011: только practitioners.informational_schedules, timestamps, JSONB, profile UUID PK. SQL вручную не правился.
- make sh: pnpm --filter @app/api build; node scripts/practitioner-schedules-probe.mjs api → API15/15 PASS, включая auth после lock, CSRF/revoke, own/admin/foreign access, blocked/deleted policies, rollback, concurrent LWW/city save, wall clocks и actual API restart. .cache/m25/032fe327-4d57-4543-8dc4-6794970a894a/api-results.json.
- make sh: node scripts/practitioner-schedules-probe.mjs browser →13/13 PASS: real built web + real API/owned DB, profile links/admin editor, errors/retry, exceptions/remove/midnight, reload/device-zone, profile read, legacy null city. JS0, визуально weekly.png/profile-hours.png проверены. .cache/m25/162a9c69-3aee-4eb9-91b5-a3b4732d87c9/browser-results.json.
- make sh: pnpm --filter @app/web storybook:build; node scripts/practitioner-schedules-probe.mjs storybook →7/7 PASS (6 states+JS0), те же UI-kit/editor components. .cache/m25/1d479bae-f91f-4cfa-a4b7-a3e2a4d9db9f/storybook-results.json.
- make sh: node scripts/practitioner-schedules-probe.mjs upgrade →1/1 PASS: legacy populated profiles retained, generated migration applied/reapplied without losing persisted hours. .cache/m25/ec32723b-85ed-4348-af0a-1ee0ad48c8c9/upgrade-results.json.
- Все owned DB/browser/server resources очищены. Demo DB/services не изменялись. Нет новых dependencies, коммитов или push.
- Actual future booking/association mutation invariance — М30/association packages; public visibility — М34, partial-overlap search — М41a. Это не свободные окна клиентской записи.

- Final live dashboard21380 HTTP200/exact HTML/M25 SVG+aria+details/counters/plan hash PASS, JS0; scoped probes lint и git diff --check PASS. Summary .cache/m25/acceptance-summary.json хранит source SHA256 и report paths.

## Publication preparation — 2026-11-02

- Повторный общий make check PASS (.cache/m25/publication-check.log). Exact publication tree от GitHub/main12ed0bf: check/API15/browser13/upgrade1 PASS (.cache/m25/publish/tree-v2-check.log); свои source и UI сохранены.
- SQL0011 повторно сгенерирован Drizzle generateMigration от опубликованного snapshot0010_location_geography: только informational_schedules. Snapshot/journal продолжают опубликованную цепочку, timestamp0011 строго после0010. Исторический общий рабочий journal включает ещё неопубликованные media/М24; эти миграции перед будущей публикацией требуется регенерировать после0011. Старые опубликованные миграции не изменяются.
- В коммит входят50 файлов М25, scoped shared wiring, plan/ADR/status/dashboard. Параллельные медиа/М24/М26 source не включены; demo не менялось.

## GitHub publication — 2026-11-02

Реализация М25 опубликована в main:1aecf5cf6e6470f03ed3eca2467a6ff9de9612b0, remote SHA подтверждён. Scope50 файлов; exact-tree check/API15/browser13/upgrade1 PASS. Предыдущие записи «commit/push не выполнялись» описывают этап до публикации. Demo не обновлялось.
