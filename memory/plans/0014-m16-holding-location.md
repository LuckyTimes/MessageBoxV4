# 0014. М16 — backend холдинга и локаций

- Status: Done — 2026-11-01; принятый scope полностью реализован и проверен.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true — только полный М16 по текущему поручению.
- Roadmap: [М16](0002-development-plan.md); М00/М11 завершены; расширена реальная holding foundation ADR0019.
- Related ADRs: [0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0017](../decisions/0017-accounts-auth.md), [0014](../decisions/0014-geography-static-map.md).
- Исходные Draft/gate записи ниже исторические; актуальные принятые решения и итог находятся в S01 и Final acceptance.

## Goal
Дать backend сохраняемые холдинг и локации с проверяемым владением, ровно одним холдингом на хозяина и независимым наследованием каждого публичного контакта; предоставить фасады и защищённые операции для последующих UI без смешения с аккаунтами, географией и арендой.

## Scope
Сейчас меняется только `memory/plans/0014-m16-holding-location.md`; общую память обновляет координатор.
Будущий scope: holding/location domain и persistence внутри `apps/api/src/modules/places/`, contracts, фасад владения/данных и разрешённая private/admin presentation. Пути ниже относительны `prog/`, кандидатные имена уточняются S01 до кодирования.
Минимальный holding prerequisite для атомарного создания owner должен быть выделен совместно с планом М11. Этот Draft не разрешает менять порядок дорожной карты или реализовать остальные пакеты.

## Constraints
- Все действия только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Перед работой hostname/pwd и актуальные AGENTS; проектные файлы, проверки и временные материалы только на local внутри проекта. Без Bash, VM-копий, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать AGENTS, workflow, architecture, backend, database, contracts, security; при кодировании code-quality. Playbook не применяется, Superpowers не запрошены.
- Places владеет holding/location данными и публичными контактами; accounts — identity/login email/access. Нет cross-module SQL/FK/deep imports, копии account status или передачи repository наружу.
- Ровно один holding на owner; создание account+holding координирует operations в одной транзакции ADR0012. Нельзя создать второй holding, «потом достроить» обязательный объект или подменить его фиктивной записью.
- Каждая запись проверяет актуального actor, ownership и состояние после общего lock; admin сохраняет ACC-02 права. HTTP guard не заменяет проверку внутри транзакции.
- Контакты: phone, contact email, Telegram, WhatsApp, website. Каждый location override независим; пустое поле наследует соответствующее поле holding. Login email не становится contact email автоматически.
- Draft/own state не равно эффективной публикации. Не вводить публичный bypass до М34; изменение контактов/описания не меняет publication/closure state и не запускает генерацию карты.
- Схема/API/новые зависимости требуют согласования; миграции только generated с review, без ручного SQL. Нет новых тестов по одному этому описанию, commit/push, сброса демо или незапрошенных правок.
- Один milestone за отдельный запуск, ≤10 изменяемых файлов с памятью; новые paths сначала включить в бюджет.

## Out of scope
Holding/location UI — М17/М18; provider search и доверенные геоданные — М15; uploads — М14, сохранённая карта/фото — М19; rooms — М20. Полная публикация/закрытие/lifecycle — М34/М35; расписания, тарифы, бронирования и associations не входят в М16. Полный A02 не закрывается.

## Context for a new agent
Канонические требования: [PLC-01–04](../project.md#places), [ACC-02](../project.md#acc-02), [VIS-01–03](../project.md#visibility), A02 и [SCH-04](../project.md#sch-04).
В текущем `modules/` есть только accounts domain/application, places/operations отсутствуют; composition root подключает config/database/health. Drizzle glob уже покрывает `modules/*/infrastructure/persistence/*.table.ts`.
М11 требует реальный holding в момент owner creation, но roadmap ставит М16 после М11. Цикл отмечен в [0009](0009-m11-admin-accounts.md), его нельзя считать решённым наличием двух Draft.
М06/ADR0014 приняты; карта не должна сохраняться отдельно от соответствующих location data с частичным успехом. М16 создаёт основу и границы, а не ранний обход географии/карты.

## Acceptance (observable)
- Атомарный owner creation через согласованный prerequisite оставляет ровно один принадлежащий ему holding; повтор/конкурентная попытка не создаёт второго. Ошибка участника откатывает всю операцию.
- Owner читает и меняет только свои holding/locations; подмена holdingId/locationId не меняет чужой объект. Guest/practitioner не получают private данные, admin может работать с разрешёнными ACC-02 объектами.
- При заполненном только location phone он переопределяет holding phone, остальные четыре контакта наследуются независимо. Очистка override снова включает наследование, а изменение holding contact видно там, где override пуст.
- API различает сохранённые overrides и эффективные контакты согласно принятому DTO; у аккаунта с иным login email он не появляется в публичных контактах сам.
- Holding сохраняется даже при одной или нуле локаций; локации принадлежат его иерархии. Переименование/описание/контакты переживают restart и не перепривязывают владельца.
- Незавершённые drafts не публикуются автоматически; private/admin доступ не выдаётся за public readiness. Адрес/город/зона/карта не получают несогласованный частичный commit.
- A02 подтверждается только для hierarchy/ownership/contact resolution на API; публичная страница, фотографии, адресный редактор и полный map lifecycle остаются последующим пакетам.

## Questions / readiness gate
1. Как документально разорвать М11↔М16: какие минимальные holding domain/table/repository/facade этапы выполняются до М11? Согласовать точный порядок и владельца orchestration; не переносить весь М16 в М11.
2. Как выглядит начальный непубличный holding без имени при owner create, и какие поля допускает location draft? Утвердить состояния/validation, не подставлять login email или выдуманное название и не смешивать draft с готовностью публикации.
3. Уточнить поля, длины/нормализацию названия/описания/пяти контактов, семантику omitted/null/пустой строки для update и effective DTO. Не придумывать новые обязательные поля, лимит локаций или смену владельца.
4. Определить private/admin HTTP API, facade signatures, правила target state и отказа чужому actor; подтвердить фактические auth/transaction интерфейсы М09/М10. Не публиковать незащищённый CRUD.
5. Где проходит граница первого сохранения location с М15/М18/М19: какие внутренние drafts допустимы до готовности геоданных/карты и какие endpoints остаются закрыты? Доверенный city/zone источник и атомарность ADR0014 сохраняются.
6. Утвердить проверочные owner/admin данные, сценарии rollback/concurrent create и точный Docker/Make smoke. Проверки общей A02 и future city-change effects не подменять проверкой контактов.
S01 фиксирует решения, scopes и команды; нерешённый вопрос блокирует только зависимый этап и сохраняет отметку частичной неготовности описания.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в итоги). Пути будущего кода — предложение до S01; новые файлы не создавать заранее. Общий roadmap меняется документально в S01/S08.

### S01. Модель и последовательность prerequisites
Changes: этот план, status, `memory/plans/0002-development-plan.md`, `memory/plans/0009-m11-admin-accounts.md` и один новый ADR в `memory/decisions/` — до 5 файлов; свободный номер/точный ADR path выбрать перед созданием.
Steps: закрыть Questions, определить минимальный holding prerequisite и согласовать модель/API, scope и проверочные команды. Сохранить принятые ADR0011/0012/0017 и явно разделить internal draft и доступный location save.
Done when: D; ADR/API и декомпозиция приняты, нет циклического порядка, каждому зависимому коду назначены точные prerequisites. Неотвеченные вопросы запрещают запуск соответствующей части.

### S02. Holding domain и contacts
Changes: `packages/contracts/src/holdings.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/places/domain/holding.entity.ts`, `holding.repository.ts`, `public-contacts.value-object.ts`, `places.error.ts` в том же domain; плюс память = 8.
Steps: модель единственного holding/owner identity, согласованные draft fields/contacts и repository port; domain без ORM/framework/contracts.
Done when: C/R/D; контракты не раскрывают login email и не разрешают перепривязку owner, contact semantics соответствует S01.

### S03. Holding persistence и prerequisite facade
Changes: `apps/api/src/modules/places/infrastructure/persistence/holding.table.ts`, `drizzle-holding.repository.ts`, `holding.mapper.ts`; `apps/api/src/modules/places/application/places.facade.ts`; generated `apps/api/drizzle/` (резерв 3 файла); плюс память = до 9.
Steps: своя схема places, уникальность ownerId без cross-module FK; фасад создания holding использует переданный write context, не открывает отдельную транзакцию. G, review generated paths, M; wire включается S04.
Done when: C/D/G/M; согласованная проверка подтверждает уникальность и rollback; точные generated имена записаны, превышение резерва требует разбиения.

### S04. Holding application и wiring
Changes: `apps/api/src/modules/places/application/get-holding.use-case.ts`, `update-holding.use-case.ts`, `places.facade.ts`; `presentation/holdings.controller.ts`, `places.module.ts`, `index.ts` внутри places; `apps/api/src/app.module.ts`; плюс память = 9.
Steps: подключить реальные auth/transaction prerequisites, private/admin read/update и facade для М11. Orchestration owner creation остаётся в согласованном этапе М11, без независимого public create holding.
Done when: C/D; API ownership/contact smoke успешен; совместный gate М11 подтверждает account+holding атомарность до открытия admin create.

### S05. Location domain и contracts
Changes: `packages/contracts/src/locations.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/places/domain/location.entity.ts`, `location.repository.ts`, `public-contacts.value-object.ts`; плюс память = 7.
Steps: иерархия holding/location и согласованный draft/геоданный boundary, независимые contact overrides; не вычислять city/zone из перемещения точки.
Done when: C/R/D; модель поддерживает пять независимых fallback-полей и не добавляет автоматическую публикацию либо обход ADR0014.

### S06. Location persistence
Changes: `apps/api/src/modules/places/infrastructure/persistence/location.table.ts`, `drizzle-location.repository.ts`, `location.mapper.ts`; generated `apps/api/drizzle/` (резерв 3 файла); плюс память = до 8.
Steps: сохранять собственные поля и hierarchy в places, читая effective contacts без stale копии holding значений; G, review, M. Межмодульные IDs без FK/joins.
Done when: C/D/G/M; сохранность после restart и rollback проверены; очистка override и изменение holding отражаются в effective read.

### S07. Location application и фасады
Changes: `apps/api/src/modules/places/application/create-location.use-case.ts`, `get-location.use-case.ts`, `update-location.use-case.ts`, `places.facade.ts`; `presentation/locations.controller.ts`, `places.module.ts`, `index.ts` внутри places; плюс память = 9.
Steps: повторная авторизация/ownership под lock, DTO read с raw/effective contacts, операции только в разрешённых S01 границах. Location save, требующий географии/карты, не открывать до соответствующих prerequisites.
Done when: C/D; согласованный API smoke A02/contact subset и отказ чужому owner успешны; отсутствие готового map prerequisite явно блокирует зависимый save, не имитируется success.

### S08. Приёмка основы
Changes: этот план, status, roadmap — 3 файла.
Steps: выполнить согласованные migration/API сценарии и интеграцию минимального holding с М11; записать результаты и незакрытые части A02/М18/М19/М34.
Done when: C/D и Acceptance подтверждены в scope М16; непроверенные обязательные prerequisites отмечены blocker, не Done. Следующие пакеты автоматически не запускаются.

## Done when
Вопросы/S01 закрыты, согласованные prerequisites реально готовы; holding/location сохраняются, права и наследование контактов подтверждены API, миграции применены без потери данных. Draft и lint/typecheck не доказывают готовность М16 или полного A02.

## Verification
Будущие команды, при описании не запускались:
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`; untracked документы отдельно проверять на структуру, ссылки и whitespace.
- G/M: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=places_holding'` (S06: name=places_location); после review — `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-migrate'`.
- R: после изменения contracts — C и restart уже работающего API: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'`; для runtime сначала обновить образ согласованной Make-целью.
- Точные API smoke команды/данные фиксируются S01. Артефакты только внутри проекта; новая Make-цель требует включения в отдельный scope, запуск Node на host не заменяет её.

## Progress
- [x] S01 — модель и зависимости.
- [x] S02–S04 — holding и prerequisite М11.
- [x] S05–S07 — location и contact API.
- [x] S08 — приёмка основы.

## Surprises & discoveries
- 2026-11-01: places ещё отсутствует; М11 требует атомарный holding раньше полного М16. Карта/геоданные ограничивают ранний location save, даже при готовой contact модели.

## Decision log
- 2026-11-01: подготовлен только Draft, вопросы сохранены перед реализацией; новые архитектурные решения не приняты.

## Outcome & retrospective
Реализация не запускалась; результаты приёмки отсутствуют.

## Уточнение prerequisite — 2026-11-01
По ответу владельца «хорошо делай» на проверку М11 минимальный реальный holding создаётся в М11/F1–F4, S03; точные файлы/Done when в [0009/S01](0009-m11-admin-accounts.md), модель — [ADR0019](../decisions/0019-admin-account-subjects.md).
Владелец реализации — исполнитель М11; порядок foundation → atomic admin create → расширения данного пакета. Цикл полной реализации снят.
Минимум не реализован: конкретные API/probes ещё ожидают gate S01. Этот пакет не запущен и его остальные Questions не закрыты.
После foundation переиспользовать таблицу/identity/facade, не создавать второй предметный объект; прогресс отметить только по фактической приёмке.

## Foundation завершён в М11 — 2026-11-01
Реальный holding, unique account relation, facade и общая transaction интеграция реализованы в М11/F1–F4/S03 (ADR0019). API all 19/19 и browser 13/13 PASS; отчёты в 0009.
Это выполненный минимальный prerequisite, не завершение данного пакета. При запуске расширять существующие domain/table/facade; schema/name/identity повторно не создавать. Остальные Questions и функциональные этапы сохраняются.

## Проверка постановки — 2026-11-01

Проверено по запросу владельца «m16 проверь задачу ... согласно prog».
Этот раздел уточняет исходный Draft; предложения ниже **не приняты** и код не запускают.
Полный пакет М16 запрошен владельцем: после закрытия вопросов разрешено пройти все его этапы в этой
сессии, без повторных вопросов о доступе и без запуска М17/М18/М19. Новые API/схема требуют
отдельного принятия согласно `prog/AGENTS.md` §2 и Questions/S01.

### Результат Goal / Scope / Constraints / Done when
- Goal: достаточно конкретен; сохраняется без расширения.
- Scope: исходный «только описание» исторический. Holding foundation уже есть; реализация расширяет
  его, а не создаёт второй. Требуются операции в `modules/operations/`: ADR0011 запрещает
  lower-module imports accounts и межмодульные mutations через самостоятельный places controller.
  Точный обновлённый бюджет файлов S01 записывается после принятия модели/API.
- Constraints: SSH/Docker, ownership, независимые контакты и отсутствие публичного обхода определены.
  Правило одного milestone не ограничивает новый запрос всего М16; согласование ещё не выбранной
  модели/API и сохранение атомарности адреса/карты остаются обязательны.
- Done when: наблюдаемые критерии есть, но точные API-smoke и допустимый location draft не приняты.
  Одного `make check` недостаточно; до ответа нельзя объявлять описание готовым либо начать код.

### Уже закрыто существующей реализацией
- Q1 и начальная часть Q2: ADR0019 Accepted, М11 Done. Реальные Holding, HoldingRepository,
  places.holdings и PlacesFacade.createHolding(context, input) существуют; owner_account_id unique,
  name nullable. Operations атомарно создаёт account+holding. Повторная реализация foundation не нужна.
- Auth/transaction prerequisites существуют: AccountsFacade.authorize(context, token),
  общий BusinessUnitOfWork/WriteContext и RequestOriginGuard. Places не получает зависимость accounts.
- М15 Done; GeographySelectionToken.verify(token, actorId) проверяет подписанные геоданные без
  запроса к провайдеру. Это не готовое атомарное сохранение локации/карты.
- М14 In progress; М19 Draft, runtime location/map save отсутствует. Probe М06 его не заменяет.
- Git root: `/home/vladimir/Documents/TakeRoom/prog`. Чужие изменения памяти/dashboard и Draft сохранены.

### Вопросы для владельца и конкретное предложение
1. **Поля и PATCH.** Предлагается: nullable name до 200 Unicode code points, nullable plain-text
   description до 10 000; phone/Telegram/WhatsApp как строки до 200 без нового формата номера/handle;
   contactEmail до 254 с email validation, website до 2048 с http/https. Обрезать внешние пробелы,
   пустую строку приводить к null; omitted PATCH сохраняет старое значение, null очищает.
   PATCH contacts изменяет только переданные ключи; null/пустой override включает наследование.
   Неизвестные поля, owner/holding reassignment и пустой PATCH запрещены.
   В ответе holding.contacts и location.contactOverrides/effectiveContacts с пятью nullable полями;
   login email не используется. Принять эти ограничения или указать другие.
2. **Граница location draft.** Предлагается сохраняемый непубличный location draft с nullable
   name/description и overrides, без адреса/города/зоны/точки/карты. М16 не принимает эти поля через
   HTTP и не сохраняет «адрес без карты». Будущая операция М19 впервые запишет географию вместе
   с PNG в одном commit; текущие внутренние drafts не являются готовыми страницами.
   Альтернатива — вообще не открывать create-location до М19; тогда приёмка М16 по HTTP неполна.
3. **Private/admin API и доступ.** Предлагаются под /api/v1:
   GET /holdings/mine; GET /admin/accounts/:id/holding (admin);
   GET/PATCH /holdings/:id; GET/POST /holdings/:id/locations; GET/PATCH /locations/:id.
   GET mine только active owner; обычные routes доступны active владельцу объекта и active admin.
   Admin читает объекты blocked/deleted owner, редактирует active/blocked, deleted read-only.
   Practitioner/чужой owner ->403, guest ->401, отсутствующий объект ->404.
   POST draft ->201, GET/PATCH ->200; все ответы no-store; mutations с Origin/custom header.
   List: offset>=0, limit 1..100 (default 50), createdAt ASC/id ASC, items/total.
   Holding create/delete/owner change, lifecycle и public routes отсутствуют.
   Orchestration в operations через facades: повторная auth/target/ownership проверка после общего lock.
   Принять эту конкретную модель/API либо указать изменения.

### Приёмка после принятия S01 (предложение, не выполнена)
- Отдельная owned probe DB по существующему lifecycle auth-probe-db; никакого reset demo.
- Дополнительный scope: Makefile + scripts/places-probe.mjs, places-fixture.mjs,
  places-holding-cases.mjs, places-location-cases.mjs; точные команды
  `make -C prog SHELL=/bin/sh places-probe stage=holding`,
  `make -C prog SHELL=/bin/sh places-probe stage=location`.
  Текущей Make-цели ещё нет; до согласования её не создавать и не запускать.
- Реальные HTTP: owner/admin access; guest/practitioner/чужой owner; invalid/blocked/deleted actor;
  PATCH omitted/null/blank; пять independent fallbacks; отсутствие login-email leak;
  неизменность owner и отсутствие public endpoint; ошибки неподдерживаемой географии.
- Реальная БД: unique holding/owner и rollback account+holding, reload после restart API,
  наследование после изменения holding/очистки override, сохранность существующего holding.
  Повторить существующий targeted admin-accounts foundation/create probe для затронутой интеграции.
- Generated migration с review и применением только в owned DB, `make check` и `git diff --check`;
  отчёт в .cache/m16-probe/<run>/, аудит отсутствия оставшихся owned DB.
- Полные A02, media, публичная публикация и М19 не объявляются завершёнными.

S01 остаётся незавершённым до ответа на 1–3. Никакие runtime/API/DB операции этой проверкой не выполнены.

## S01 принято — 2026-11-01
Ответ владельца «окей делаем» принимает все три конкретных предложения проверки выше,
включая field validation/PATCH, location draft без географии, private/admin API, probes и Make-цель.
Предложения теперь приняты; исторические pending формулировки выше заменены этой записью.
ADR0022 фиксирует модель. S02–S04 расширяют готовую основу М11; новую holding create не вводят.
API orchestration размещается в operations (исходный proposed places presentation не применяется).
Target account читается через новый узкий AccountsFacade.findIdentity(context, id), без nested UoW.

### Точный scope исполнения (все пути относительно prog)
Каждый этап включает этот план и status; максимум 10 файлов за этап.
- D1: memory/decisions/0022-holding-location-drafts.md, этот план, status, roadmap.
- C1: packages/contracts/src/{holdings.ts,locations.ts,index.ts};
  places/domain/{public-contacts.value-object.ts,places.error.ts,place-content.value-object.ts}.
- H1: places/domain/{holding.entity.ts,holding.repository.ts};
  places/infrastructure/persistence/{holding.table.ts,holding.mapper.ts,drizzle-holding.repository.ts}.
- L1: places/domain/{location.entity.ts,location.repository.ts};
  places/infrastructure/persistence/{location.table.ts,location.mapper.ts,drizzle-location.repository.ts}.
- F1: places/application/{places.facade.ts,default-places.facade.ts}; places/{places.module.ts,index.ts};
  accounts/application/{find-account-identity.use-case.ts,accounts.facade.ts,default-accounts.facade.ts}.
- O1: operations/application/{places-access.policy.ts,get-holding.use-case.ts,
  get-my-holding.use-case.ts,get-owner-holding.use-case.ts,update-holding.use-case.ts}.
- O2: operations/application/{list-locations.use-case.ts,create-location.use-case.ts,
  get-location.use-case.ts,update-location.use-case.ts}.
- P1: operations/presentation/{holdings.controller.ts,locations.controller.ts};
  operations/operations.module.ts.
- G1: generated apps/api/drizzle/<next>_m16_places.sql, meta/<next>_snapshot.json, meta/_journal.json;
  точные generated имена записать после генерации; SQL руками не менять.
- V1: Makefile, scripts/{places-probe.mjs,places-fixture.mjs,places-holding-cases.mjs,
  places-location-cases.mjs,places-security-cases.mjs}; при необходимости один дополнительный
  scripts/places-concurrency-cases.mjs для проверки повторной auth/target под lock.
- A1: roadmap, dashboard, task-descriptions-index, этот план, status.

places/accounts/operations означают apps/api/src/modules/<name>/.
Команды: places-probe stage=holding/location/all, admin-accounts-probe stage=foundation/create,
make check, git diff --check. Все через SSH и Docker/Make. Миграция только в owned DB,
demo deployment не входит. No dependencies/config changes, commit/push не запрошены.

### Scope уточнение P1
apps/api/src/bootstrap-app.ts добавлен: существующий no-store/Origin middleware охватывал
только auth/admin/geography. Private holdings/locations должны получать те же headers и на
ошибках guard/parser, поэтому regex расширяется этими двумя ресурсами.

## Final acceptance — 2026-11-01

- S01: все три решения приняты владельцем «окей делаем», ADR0022 Accepted; весь М16 разрешён.
- S02–S04: существующий holding расширен nullable description/contacts, domain/repository/facade;
  unique owner сохранён. Identity/holding создание М11 не дублируется.
- S05–S07: location drafts без географии, собственные overrides, вычисляемые effective contacts;
  private/admin HTTP через operations, auth/target/ownership повторно проверяются после lock.
  Контракты strict; reassignment, geography, public/lifecycle mutations отсутствуют.
- Migration generated: apps/api/drizzle/0005_m16_places.sql,
  meta/0005_snapshot.json, meta/_journal.json. Review: только CREATE locations и nullable holding
  additions, внутримодульный FK/index; DROP/перезаписи существующих данных нет.
  Применена в owned DB; существующий holding/id/owner/name/timestamps сохранены при обновлении с0004.
- make check PASS (после исправления трёх lint замечаний Object.values/undefined; правила не ослаблены).
- make places-probe stage=all: 19/19 PASS,
  .cache/m16-probe/137b272ef1304aa0ab40567498974138/results.json.
  Проверены все пять fallback полей, raw/effective DTO, PATCH omitted/null/blank/limits,
  role/ownership/admin blocked/deleted, strict geography boundary, no-store/Origin,
  fresh API instance, unique concurrent holding, concurrent partial PATCH, rollback и
  revoke actor/delete target между guard и write-lock.
- M11 regression: make admin-accounts-probe stage=foundation 4/4
  (.cache/m11-probe/7fe23d019b414244b34df6f0fe34490f/results.json);
  stage=create 6/6 (.cache/m11-probe/96de2c250ab94c79a17b17edba360799/results.json).
- Все команды через SSH на vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom;
  Node/pnpm/Drizzle/API/Chromium только Docker/Make. Все артефакты на local внутри prog/.cache.
- Demo DB/production images не обновлялись; commit/push не выполнялись.
  A02 закрыт только для hierarchy/ownership/contact API; М14/М17–М19/М34 и полный A02 не закрывались.
- Открытых вопросов М16 нет; следующие пакеты не запущены.

### Final audit
- git diff --check PASS.
- .cache/m16-probe/final-audit.json: три М16 owned runs, survivingDatabases=0.
- Docker/Chromium: visible node-M16/status and details «Готово», JS errors0;
  screenshot .cache/m16-probe/final-map.png. Dashboard 17 done / 1 partial / 35 todo.
- М16 Done; runtime demo не развёртывался, открытых вопросов нет.

## Подготовка публикации — 2026-11-01
По прямому поручению владельца разрешены review diff, повторный make check, commit и push в
GitHub LuckyTimes/TakeRoom main. Source review и повторный make check PASS; runtime код после
приёмки19/19 не менялся. В индекс включаются только М16 и его memory; сторонние Draft и
прежняя отдельная правка dashboard сохраняются вне коммита. Параллельный М13 уже опубликован,
его новые коммиты проверены; основание публикации обновлено без изменения кода М16.

## GitHub publication — 2026-11-01
- ebb795d010aa6d9a67c2bc17520a3448ba45e2a1 — feat(places): add holdings and location drafts.
- origin/main remote SHA проверен после push; diff/check/credential scan PASS.
- Только М16, 51 файл; сторонние Draft/dashboard fix сохранены, demo не обновлялось.
