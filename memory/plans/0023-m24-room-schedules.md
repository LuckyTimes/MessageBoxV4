# 0023. М24 — расписания комнат: хранение, API и редактор

- Status: Done — 2026-11-02, в принятом scope М24.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true — только этапы М24 и принятый geography prerequisite.
- Roadmap: [М24](0002-development-plan.md); зависимости: [М23](0022-m23-time-domain.md) и [М20](0018-m20-rooms-backend.md) — Done, ADR0024/0026 приняты.
- Related ADRs: [0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0016](../decisions/0016-ui-kit-delivery.md); ADR0024 принят; решения М24 — ADR0030.
- Goal/Scope/Constraints/Done when проверены. Вопросы закрыты владельцем 2026-11-02; реализация и приёмка завершены.

## Goal
Дать хозяину и администратору сохраняемый редактор недельных часов комнаты и исключений дат, чтобы реальные API/UI использовали единую семантику М23, явно показывали зону локации и не меняли существующие брони при изменении часов.

## Scope
Реализованы contracts, rentals persistence/facade, places geography, operations API, web editor/navigation и приёмка. Точный список файлов — ниже.
Принятая реализация: persistence расписания в rentals, contracts, защищённые составные операции, фасад чтения и отдельный UI недельных часов/исключений. Пути ниже относительно `prog/`; имена и representation конкретизированы в S01/ADR0030.

## Constraints
- Все действия только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS. Без Bash, проектных копий/временных материалов на VM, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать AGENTS, workflow, architecture, backend, frontend, contracts, database, security; при кодировании code-quality. Playbook не применяется, Superpowers не вызывались.
- Rentals владеет room schedules; places предоставляет ownership/location/zone facts через фасад. Operations координирует актуальный actor/ownership и запись в общей транзакции ADR0012. Нет cross-module SQL/FK/deep imports и копии расписания в places.
- Переиспользовать domain М23, не переписывать grid/exception/zone правила в controller или UI. Часы кратны 15 минутам от локальной полуночи; нет округления, room-specific step или зависимости границ часов от min rental duration.
- Date exception полностью заменяет weekly hours данной даты; пустое закрывающее исключение отличается от отсутствия исключения. Overnight hours задаются двумя датами, конечная 00:00 однозначна по ADR М23.
- Зона берётся из города локации, видна в UI и не зависит от device zone. Смена города сохраняет local clock values; actual booking/manual-block instants и servicing duration не переписываются.
- Очистка часов не отменяет/не удаляет bookings и не меняет их сохранённые terms. Неготовая visibility/readiness не заменяется локальной UI-проверкой или автоматической публикацией.
- Новые API/модель/зависимости согласовать до кода; SQL генерируется и не правится вручную. Владелец разрешил весь пакет в одном запуске, без commit/push/reset демо; targeted API/browser/upgrade/Storybook smoke по S01.

## Out of scope
Тариф/min/max/horizon/servicing — М26/М27; availability — М28; подтверждение/отмена bookings — М29–М31; manual blocks — М33; visibility — М34; календарь занятости — М42. Нет recurring bookings, внешней синхронизации или расписания мастера М25.

## Context for a new agent
Источники: [SCH-01/02/04](../project.md#schedules), [VIS-03](../project.md#vis-03), [BKG-05](../project.md#bkg-05), [ACC-02](../project.md#acc-02), A11–A13/A26.
Сейчас API composition root содержит config/database/health, router — HomePage; rentals/room schedule runtime отсутствует. Drizzle glob уже включает `modules/*/infrastructure/persistence/*.table.ts`.
М20 требует room+default rental settings атомарно; его минимальный rental prerequisite ещё не согласован. Не создавать второй rental record в М24 и не считать Draft М20/М23 готовой основой.
М23 должен принять representation/DST/end-of-day и закрыть T01 реальным schedule.spec.ts. UI-kit уже поставлен ADR0016; редактор часов не требует календарной библиотеки М42.

## Acceptance (observable)
- Owner меняет часы только собственной комнаты, admin — разрешённой целевой; чужой owner/guest/practitioner не читает private редактор и не выполняет запись прямым API.
- Несколько интервалов одного дня сохраняются с перерывами после reload/restart. 09:07 отклоняется без округления; допустимость 15-минутных границ не зависит от двухчасового rental minimum.
- Обычный понедельник 09:00–18:00 и исключение 12:00–16:00 дают только 12:00–16:00 на выбранную дату; следующий понедельник неизменён. Удаление исключения возвращает weekly rule, явное закрытие даты оставляет её без часов.
- 22:00–00:00 и 00:00–02:00 на последовательных днях сохраняются корректно; один рабочий интервал 22:00–02:00 не проходит как same-day. Возможность единой overnight booking проверяется позже М28/М30.
- UI показывает location zone; смена device zone не сдвигает введённые часы. После разрешённой смены города часы 09:00 остаются 09:00 в новой зоне.
- Неуспешная validation/auth mutation не оставляет частичного недельного расписания или исключения; форма показывает ошибку и сохраняет исправляемый ввод.
- Очистка часов сохраняет существующие bookings/terms; поздняя проверка М30/М34 подтверждает запрет новых booking/публичную неготовность без отмены старых. Пока bookings отсутствуют, этот интегральный подпункт явно открыт.
- М24 принимает A11/A12/A13 только для сохранения/редактирования часов комнат; полный A26 с bookings/blocks и реальные rental constraints не закрываются одним editor smoke.

## Исторические вопросы Draft — закрыты S01/ADR0030
1. Утвердить точную persistence/wire representation из ADR М23: weekday/local date/end-of-day, отсутствие и пустое exception, порядок/overlap validation и error mapping. Не хранить wall clocks как произвольные UTC instants.
2. Как согласовать раннюю rental-основу М20 и дальнейшую schema М24 без циклического порядка/дубликатов? Зафиксировать реальные room identity, rentals facade и migration prerequisites.
3. Уточнить HTTP methods/routes/DTO для read, weekly replacement, date upsert/removal, revision conflict и атомарность формы. Какие private/admin read данные нужны без будущего public API?
4. Подтвердить готовый transaction/auth/places context, получение актуальной zone после lock и race со сменой города; не встраивать независимый lock или доверенную клиентскую zone.
5. Уточнить owner/admin навигацию, UX конечной 00:00, закрытой даты и возврата к weekly rule; определить способы наблюдаемой проверки без будущего календаря/booking API.
6. Зафиксировать безопасные room/account данные и точный Docker/Make browser/API smoke, restart, concurrent edit; назначить поздние проверки сохранности bookings и visibility пакетам М30/М34.
S01 сохраняет ответы/блокеры и исполнимые scopes/команды. Неотвеченный вопрос блокирует зависимый этап, а не сохранение этого Draft.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в итог). Новые пути уточняет S01; больше файлов/metadata — пересчитать и разделить этап до начала.

### S01. Модель, API и готовность prerequisites
Changes: этот план, status — 2 файла; при новом архитектурном решении отдельный ADR со свободным номером, до 3.
Steps: сверить принятый М23 и минимальную rental-основу М20, закрыть Questions, согласовать scopes и точные проверки. Изменения соседних планов оформить отдельным перечисленным scope.
Done when: D; representation/API согласованы, нет циклического порядка или повторного создания rental settings, поздние checks имеют владельца.

### S02. Contracts и persistence расписаний
Changes: `packages/contracts/src/room-schedules.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/rentals/domain/room-schedule.repository.ts`; `infrastructure/persistence/room-schedule.table.ts`, `room-schedule-exception.table.ts` внутри rentals; generated `apps/api/drizzle/` (резерв 3 файла); плюс память = до 10.
Steps: использовать domain М23 и собственную schema rentals; хранить clock/date semantics без timezone drift. G, review точных generated имён, M; не дублировать таблицы prerequisite М20.
Done when: C/R/D/G/M; schema/DTO различают absent/closed exception, нет cross-module FK; превышение 3 generated файлов требует переразбиения.

### S03. Repository и RentalsFacade
Changes: `apps/api/src/modules/rentals/infrastructure/persistence/drizzle-room-schedule.repository.ts`, `room-schedule.mapper.ts`; `application/get-room-schedule.use-case.ts`, `replace-room-weekly-hours.use-case.ts`, `set-room-date-exception.use-case.ts`, `remove-room-date-exception.use-case.ts`, `rentals.facade.ts` внутри rentals; плюс память = 9.
Steps: сохранить/прочитать validated domain через переданный transaction context, атомарные weekly/exception mutations и безопасные facade DTO; existing booking rows не изменять.
Done when: C/D; согласованный API/adapter smoke подтверждает replacement/closed/removal/restart/rollback; отсутствие booking runtime не выдаётся за интегральную сохранность истории.

### S04. Защищённая orchestration и wiring
Changes: `apps/api/src/modules/operations/application/get-room-schedule.use-case.ts`, `change-room-schedule.use-case.ts`, `presentation/room-schedules.controller.ts`, `operations.module.ts` внутри operations; `apps/api/src/modules/rentals/rentals.module.ts`, `index.ts`; `apps/api/src/app.module.ts`; плюс память = 9.
Steps: после готовности auth/places/rentals проверить actor/ownership/zone и вызвать фасад в общем context; подключить только готовые endpoints, без переноса domain в operations.
Done when: C/D; direct API подтверждает права, grid/midnight/exception ошибки и отсутствие partial update; клиентская zone/roomId не обходят проверку.

### S05. Недельный редактор
Changes: `apps/web/src/features/room-schedule/api/room-schedule.ts`, `model/use-room-schedule.ts`, `ui/WeeklyHoursForm.tsx`, `ui/TimeIntervalsFields.tsx`, `index.ts`; `apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx`, `index.ts`; `apps/web/src/app/router.tsx`; плюс память = 10.
Steps: UI-kit поля нескольких интервалов, явная зона и конец дня, pending/errors; связывать с настоящим API, не вычислять bookability из часов.
Done when: C/D; browser smoke проверяет reload, перерывы, 15-minute rejection, midnight и чужой owner; минимум аренды не меняет шаг формы.

### S06. Исключения дат и приёмка
Changes: `apps/web/src/features/room-schedule/ui/DateExceptionsForm.tsx`, `model/use-room-schedule.ts`, `ui/RoomSchedule.stories.tsx`, `index.ts`; `apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx`; этот план, status, `memory/plans/0002-development-plan.md` — 8 файлов.
Steps: закрытая/изменённая дата и удаление exception, stories тех же компонентов; выполнить согласованный API/browser smoke и записать границы поздних проверок.
Done when: C/D и Acceptance в scope М24 подтверждены; непроверенные bookings/visibility явно переданы поздним пакетам, полные A12/A13/A26 не объявлены пройденными.

## Done when
Вопросы/S01 закрыты, М23 и согласованная rental/room/auth основа готовы; persistence/API/UI сохраняют weekly hours/exceptions и соблюдают права/зону, миграции и функциональная приёмка успешны. Draft и lint/typecheck не заменяют проверку поведения.

## Verification
Будущие команды, сейчас не запускались:
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`; untracked документ отдельно проверить по структуре/ссылкам/whitespace.
- G/M: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=room_schedules'`, после review — `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-migrate'`.
- R: после contracts для работающего dev API `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'`; runtime требует актуального пересобранного image через согласованную Make-цель.
- Точные browser/API smoke команды и данные фиксирует S01; только local Docker/Make, без reset демо/секретов. Новые тесты/runtime этим описанием не запускаются; существующий targeted test М23 повторять только при затронутом domain по разрешённому scope.

## Progress
- [x] S01 — модель/API/prerequisites.
- [x] S02–S04 — contracts, persistence и защищённый API.
- [x] S05–S06 — редактор и приёмка.

## Surprises & discoveries
- 2026-11-01: runtime расписаний отсутствует; М20 требует раннюю rental-основу, М23 ещё Draft. UI расписания не является календарём занятости.

## Decision log
- 2026-11-01: создан только Draft; вопросы записаны перед реализацией, новые решения не приняты.

## Outcome & retrospective
Реализация и приёмка завершены 2026-11-02; результаты и ограничения ниже.

## Проверка постановки — 2026-11-02

Владелец поручил проверить Goal/Scope/Constraints/Done when и выполнить весь М24,
если вопросов нет. Все четыре раздела присутствуют, но readiness gate не закрыт.
Реализация пока не начата; прежние сведения о prerequisites выше исторические.

- М20 завершён и опубликован e21f28d; ADR0026 принят: room identity и атомарная
  room_settings основа уже существуют, второй rental record создавать не нужно.
- М23 завершён и опубликован96b95c; ADR0024 принят: weekday1..7, minutes0..1440,
  end1440, нормализация интервалов, absent/empty exception определены.
- Подтверждено на local vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom.
  Git root находится в prog; rg на host отсутствует, использован grep.
- Фактический blocker полного scope: location.table.ts не содержит city/zone,
  PlacesFacade.getLocation не предоставляет географию. ADR0022 оставляет
  первое сохранение географии М19. Без отдельного решения нельзя подставлять
  device zone/фиксированную зону или считать полную приёмку М24 выполненной.
- Нужен выбор владельца: включить необходимую географическую основу локации
  и согласовать границу с М18/М19 либо отложить полную приёмку М24 до неё.
- Второй незакрытый продуктовый выбор: параллельное редактирование расписания.
  Предложение: revision conflict409, сохранение локального ввода и явная
  перезагрузка актуальной версии; альтернативой является last-write-wins.
  ADR0029 last-write-wins относится только к holding media.
- Точные API/model/UX и Docker/Make probes остаются S01 после решения зависимости.
  Миграции, проверки приложения, demo, commit/push не запускались.
- Чужие изменения в рабочем дереве сохранены; изменены только этот план и status.

## S01 — решения владельца и исполнимый scope, 2026-11-02
Географическая основа включена; concurrent save = last-write-wins без revision409.
ADR0030 фиксирует конкретные schema/API/UX. Новые routes/model необходимы прямо
для одобренного scope. Старые Draft scopes/questions выше заменяются этим разделом.
Полный пакет выполняется последовательно, milestone stop отменён поручением владельца.

- S01: этот план, status, ADR0030.
- S02a: contracts room-schedules/index; rentals repository/table/adapter/facade/module/index.
- S02b: places geography repository/table/adapter, facade/default facade/module/index.
- S03: operations get/replace room schedule, update location geography, controllers/module.
- S04: features room-schedule (api/model/ui), pages room-schedule/location-schedules;
  router и ссылка из HoldingDetails. Geography search в том же feature использует API М15.
- S05: generated drizzle SQL/snapshot/journal; Makefile scoped m24 tools/probe commands;
  scripts room-schedules fixture/API/browser/upgrade cases, screenshots только .cache/m24.
- S06: check, acceptance и memory roadmap/index/dashboard. Каждый набор production
  файлов ≤10 до следующего этапа, суммарный scope разрешён полным пакетом.
- Проверки: make -C prog SHELL=/bin/sh check; make -C prog SHELL=/bin/sh
  room-schedules-probe; git -C prog diff --check. Probe строит текущие contracts/API,
  мигрирует только owned DB, проверяет auth/atomicity/LWW/restart/timezone/API/UI.
- Не трогать demo DB/runtime, чужие pending media migration0008/0009.
  Новая generated migration добавляется после текущего snapshot без редактирования SQL.
- М30: реальная сохранность bookings/terms; М34: visibility/readiness.

## Итоговая приёмка — 2026-11-02

- Goal: private owner/admin сохраняют недельные часы и исключения комнаты;
  готов географический prerequisite и пользовательский редактор с навигацией.
- GET/PUT schedule использует один атомарный snapshot, LWW без revision/conflict.
  Применяется исходный Schedule М23; 15-minute validation/перерывы/1440/закрытая
  дата/удаление exception/нормализация проверены. Минимум аренды в editor не участвует.
- API14/14 PASS: .cache/m24/9142b30f-80ec-423f-8130-65c2cea518f8/api-results.json.
  Включает deterministic post-lock auth, owner/admin/foreign/guest/practitioner,
  blocked/deleted target, CSRF/token tampering, rollback, concurrent overwrite,
  city-change, отсутствие потери settings/room при очистке и actual API restart.
- Browser15/15 PASS: .cache/m24/7c4abc31-f259-468a-849d-3499da36692b/browser-results.json.
  Настоящие HTTP/DB/auth/UI, device America/Los_Angeles при Europe/Moscow,
  переход holding→location→room, city/address selection, save/reload,
  исключения/midnight/invalid input/server+network failure/pending/double submit,
  две вкладки LWW, admin и guards. JS0, owned cleanup PASS.
- Upgrade1/1 PASS: .cache/m24/9c7f6b19-4033-49f5-9b1d-d5f255d10c58/upgrade-results.json.
  Generated0010 additive: две таблицы; populated0009→0010 и repeat migration
  сохраняют старые rows/settings, новое расписание и migration history.
- Storybook7/7 PASS (6 состояний+JS0):
  .cache/m24/05a5d6c1-f4c7-44c2-a40e-0136b8eaa26c/storybook-results.json.
  Build PASS; визуально просмотрены filled story и настоящая страница weekly.
- make -C prog SHELL=/bin/sh check PASS: .cache/m24/final-check.log.
  git -C prog diff --check PASS. Полный suite не запускался.
- Команды: room-schedules-probe stage=api (build+owned API), room-schedules-run
  stage=browser|upgrade|storybook; storybook-build; room-schedules-format F=<scoped paths>.
  Все через SSH/local и Make/Docker. Node на host/VM не запускался.

### Интеграция параллельного М19
М19 расширила общую geography запись optional map reference и сохраняющий endpoint
подготовкой PNG. Изменения сохранены; ответы М24 явно проецируют city/address/point
и не выдают internal map id/hash. Исправлена одна startup строка MapResources:
require.resolve использует exported dist/maplibre-gl.mjs (пакет import-only).
В probes М24 provider transport и M19 map-store.prepare контролируются на внешней
границе; реальные auth/token/domain/transaction/persistence/editor не подменяются.
Живой renderer/PNG lifecycle/карта на странице принимаются М19, не этим пакетом.
Ни М18/М19, ни их полная приёмка не отмечены завершёнными.

### Передача поздних проверок
М30 проверяет фактические bookings/terms и единый overnight booking;
М34 — readiness/visibility после очистки часов. В М24 этих runtime ещё нет:
проверено отсутствие изменений room/settings, без заявления полных A12/A13/A26.
Migration0010 следует текущему локальному journal0009; pending media0008/0009
не переписывались. Будущая публикация обязана учесть цепочку опубликованного0009
и pending media отдельно; commit/push этим поручением не выполнялись.
Demo/runtime deployment не менялись. Следующие пакеты автоматически не запускать.

### Файлы реализации и приёмки
Пути относительно prog; shared файлы могут также содержать сохранённые изменения
параллельных М18/М19/М26 и media. Это не разрешение публиковать чужие изменения.
- `Makefile`
- `apps/api/drizzle/0010_room_schedules.sql`
- `apps/api/drizzle/meta/0010_snapshot.json`
- `apps/api/drizzle/meta/_journal.json`
- `apps/api/src/modules/operations/application/get-room-schedule.use-case.ts`
- `apps/api/src/modules/operations/application/replace-room-schedule.use-case.ts`
- `apps/api/src/modules/operations/application/update-location-geography.use-case.ts`
- `apps/api/src/modules/operations/operations.module.ts`
- `apps/api/src/modules/operations/presentation/location-geography.controller.ts`
- `apps/api/src/modules/operations/presentation/room-schedules.controller.ts`
- `apps/api/src/modules/places/application/default-places.facade.ts`
- `apps/api/src/modules/places/application/places.facade.ts`
- `apps/api/src/modules/places/domain/location-geography.repository.ts`
- `apps/api/src/modules/places/index.ts`
- `apps/api/src/modules/places/infrastructure/persistence/drizzle-location-geography.repository.ts`
- `apps/api/src/modules/places/infrastructure/persistence/location-geography.table.ts`
- `apps/api/src/modules/places/places.module.ts`
- `apps/api/src/modules/rentals/application/default-rentals.facade.ts`
- `apps/api/src/modules/rentals/application/rentals.facade.ts`
- `apps/api/src/modules/rentals/domain/room-schedule.repository.ts`
- `apps/api/src/modules/rentals/index.ts`
- `apps/api/src/modules/rentals/infrastructure/persistence/drizzle-room-schedule.repository.ts`
- `apps/api/src/modules/rentals/infrastructure/persistence/room-schedule.table.ts`
- `apps/api/src/modules/rentals/rentals.module.ts`
- `apps/api/src/platform/location-map/map-resources.ts`
- `apps/web/src/app/router.tsx`
- `apps/web/src/features/room-schedule/api/room-schedule.ts`
- `apps/web/src/features/room-schedule/index.ts`
- `apps/web/src/features/room-schedule/model/schedule-draft.ts`
- `apps/web/src/features/room-schedule/model/use-location-address.ts`
- `apps/web/src/features/room-schedule/model/use-room-schedule.ts`
- `apps/web/src/features/room-schedule/model/use-schedule-editor.ts`
- `apps/web/src/features/room-schedule/ui/DateExceptionsForm.tsx`
- `apps/web/src/features/room-schedule/ui/LocationAddressSearch.tsx`
- `apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx`
- `apps/web/src/features/room-schedule/ui/RoomSchedule.stories.js`
- `apps/web/src/features/room-schedule/ui/RoomScheduleEditor.tsx`
- `apps/web/src/features/room-schedule/ui/TimeIntervalsFields.tsx`
- `apps/web/src/features/room-schedule/ui/WeeklyHoursForm.tsx`
- `apps/web/src/features/view-holding/ui/HoldingDetails.tsx`
- `apps/web/src/pages/location-schedules/index.ts`
- `apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx`
- `apps/web/src/pages/room-schedule/index.ts`
- `apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx`
- `packages/contracts/src/index.ts`
- `packages/contracts/src/room-schedules.ts`
- `scripts/room-schedules-api-cases.mjs`
- `scripts/room-schedules-browser-cases.mjs`
- `scripts/room-schedules-browser-mutations.mjs`
- `scripts/room-schedules-browser.mjs`
- `scripts/room-schedules-fixture.mjs`
- `scripts/room-schedules-probe.mjs`
- `scripts/room-schedules-storybook.mjs`
- `scripts/room-schedules-upgrade.mjs`

- Финальная сводка и SHA256 исходников: .cache/m24/acceptance-summary.json.
- Dashboard3/3 PASS: .cache/m24/39b0799a-3a78-4447-b6b6-718b03ea3aa8/dashboard-results.json;
  SVG/status/details/counters/plan hash/JS0 согласованы. Scoped scripts lint PASS.
- Дополнительный файл приёмки: `scripts/room-schedules-dashboard.mjs`.
- Открытых вопросов по М24 нет. Реализация сохранена на local; публикация не запрашивалась.

## GitHub publication — 2026-11-02
По поручению владельца М21 публикуется с необходимыми зависимостями. Серверная основа М24/М26/М27 уже опубликована параллельными коммитами64a653c/66e5368; canonical0012_m34_publication содержит room_schedules и поля rental settings. Повторные миграции не добавляются. Оставшиеся UI/acceptance и М21 публикуются отдельными коммитами после exact-tree проверок.
