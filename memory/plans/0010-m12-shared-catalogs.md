# 0010. М12 — backend общих справочников и контракты

- Status: Done — 2026-11-01; implementation and isolated acceptance complete.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true — владелец 2026-11-01 согласовал предложение и поручил весь пакет («отлично меняй и делай»).
- Roadmap: [М12](0002-development-plan.md); зависимости: М00/М04 завершены, [М10](0008-m10-auth-ui.md) — Done по актуальному плану и status; runtime auth присутствует.
- Related ADRs: [0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0004](../decisions/0004-database-orm.md), [0005](../decisions/0005-contracts-validation.md), [0017](../decisions/0017-accounts-auth.md).
- 2026-11-01: владелец принял предложенные правила/API/probes и запуск всего М12. S01 требует оформить принятые решения в ADR и точных scopes; повторное согласование уже принятых пунктов не нужно.

## Выбранные параметры исполнения — 2026-11-01
- Модель: gpt-6.1-terra.
- Профиль: параметры задачи М12; именованный Codex profile не создаётся и не предполагается.
- Effort: high для S01 и сквозной реализации/приёмки с проектированием API,
  транзакционной авторизацией, rollback и согласованностью связей.
- Основание: .codex/config.toml задаёт medium для routine work и допускает повышение
  для hard design problems; М12 целиком относится ко второму случаю.
  После фиксации решений для обычных этапов без проектирования — medium.
  Для отдельно выделенных простых задач сохраняется унаследованное назначение
  gpt-6.1-terra/ultra из /home/vladimir/AGENTS.md; весь М12 простой задачей не считается.
- В prog нет матрицы моделей и именованных profiles: выбор модели — оценка исполнителя,
  не цитата из правил. Playbook не применяется.
- Это requested параметры следующего исполнения, не аттестация текущей сессии.
  Настройки запущенной сессии не переключены; агенты не запускались.
- Выбор параметров не закрывает вопросы модели данных/API и не означает их принятия владельцем.

## Goal
Дать администратору серверные операции управления оборудованием, профессиональными деятельностями и услугами, а будущим страницам и фильтрам — актуальные данные справочников с независимой видимостью и сохранением связей при скрытии/восстановлении.

## Scope
Сейчас меняется только `memory/plans/0010-m12-shared-catalogs.md`; общую память обновляет координатор.
Будущий пакет: модуль `apps/api/src/modules/catalogs/`, его схема БД, contracts трёх ресурсов и связь service–activity, административный HTTP API, публичный фасад чтения текущих фактов. Пути ниже относительны `prog/`; до S01 это кандидатный scope, не утверждённая модель/API.

## Constraints
- Все чтения/правки/проверки только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS. Никаких проектных копий/временных файлов на VM, Bash, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать AGENTS, rules/workflow, architecture, backend, contracts, database, security; перед кодом — code-quality. Playbook не применяется; Superpowers не запрошены.
- Catalogs владеет справочными definitions и service–activity many-to-many. Room equipment IDs принадлежат places, selected activities/services и price/duration — practitioners. Не создавать их копии/таблицы внутри catalogs.
- Нет cross-module joins/FK/deep imports. Чтение через публичные фасады; domain не зависит от NestJS/ORM/Zod/contracts. Не вводить универсальный CRUD framework, event bus или cache без отдельного решения.
- Записи используют общий transaction protocol ADR 0012 с повторной проверкой актуального admin-доступа внутри lock. HTTP guard М10 не заменяет её; промежуточный admin API не открывается без прав.
- Скрытие не удаляет identity или ссылки. Hide activity не меняет service visibility и выбор услуг мастера; restore activity не раскрывает отдельно hidden service.
- Новые API/модель/зависимости требуют согласования до реализации. Миграции генерируются, SQL/metadata вручную не правятся. Нет нового env или пакета по умолчанию.
- Один milestone за запуск, ≤10 файлов включая память. Без commit/push, сброса демо, прямых seed-записей мимо use cases или новых тестов по одному этому описанию.

## Out of scope
Admin UI — М13; room/profile selections и отображение — М20/М21/М22b; фильтры — М39–М41b. Нет географического справочника администратора, удаления записей вместо hiding, импорта внешнего каталога, услуги как бронирования или зависимости услуги от выбранной деятельности мастера.

## Context for a new agent
Канонические правила: [CAT-01–02](../project.md#cat-01), [PRF-02–03](../project.md#prf-02), [SRCH-04](../project.md#srch-04), A08/A09/A32.
На 2026-11-01 М09/М10 завершены по их планам и status; auth runtime, SessionGuard и AccountsFacade реализованы. Catalogs отсутствует. Ранние сведения об отсутствии auth runtime устарели. Drizzle glob уже охватывает `modules/*/infrastructure/persistence/*.table.ts`.
Перед запуском заново проверить М10 и фактический transaction API М09: Draft-планы не означают завершённые зависимости. ADR0011/0012 приняты; конкретная модель/API catalogs ещё не определена.

## Acceptance (observable)
- Admin создаёт, переименовывает, скрывает и восстанавливает записи; non-admin не может выполнить ни одну запись прямым API-запросом.
- Одна услуга связана с несколькими деятельностями; чтение не дублирует услугу из-за many-to-many. Скрытие одной/всех деятельностей оставляет видимую услугу видимой.
- Скрытая запись исчезает из пользовательского чтения/выбора; admin получает её для управления. Фасад сохраняет возможность разрешить ранее сохранённый ID и явно сообщает актуальную видимость.
- Hide/restore сохраняет IDs и связи service–activity; переименование возвращает актуальное имя по тому же ID. Скрытая услуга остаётся скрытой после восстановления её деятельности.
- Перезапуск не теряет справочники и связи; неуспешная операция не оставляет частичных изменений.
- М12 проверяет серверную часть CAT-01/02 и A08/A09. Сохранение room/profile selections, prices/durations и их публичное отображение проверяется после соответствующих пакетов; полные A08/A09/A32 не закрываются.

## Questions / readiness gate
1. Уточнить модель и правила полей: допустимые имена, нормализация/дубликаты, исходная видимость, поведение повторного hide/restore, допустимость услуги без категорий. Не добавлять уникальность или обязательную категорию без решения.
2. Согласовать DTO, paths/methods/status/errors и разделение admin чтения скрытых записей, пользовательских списков и внутреннего batch-resolve. Определить необходимое для реальных потребителей ordering/pagination без универсальной поисковой системы.
3. Утвердить изменение service–activity связей: replace/add/remove и атомарность, поведение для неизвестных/скрытых IDs. Профильные selections при этом не меняются.
4. Подтвердить готовые М09/М10, transaction context и проверку admin под lock; уточнить безопасные данные и точный Docker/Make smoke для API/фасада. Доступ non-admin проверять существующими разрешёнными аккаунтами без обхода создания holding/profile.
5. Определить, какие проверки сохранённых внешних ссылок доступны до places/practitioners. Не имитировать полную приёмку отсутствующих модулей: записать границы М12 и обязательные поздние проверки.
S01 фиксирует решения и точные scopes/команды. Пока вопросы не закрыты, описание частично не готово к реализации; будущие файлы не создаются заранее.

## Проверка описания 2026-11-01 / предложение для решения владельца

Проверены hostname=vladimir-CompName и cwd=/home/vladimir/Documents/TakeRoom; Git root — prog.
Goal/Scope/Constraints/Done when присутствуют. Goal и границы потребителей определены;
Scope остаётся кандидатным, Done when не исполним полностью без решений ниже.
Условное поручение владельца выполнить весь М12 применяется после устранения существенных вопросов;
отдельные разрешения на каждый этап тогда не требуются. S01 пока не завершён.

### Предлагаемые правила (не приняты)
- Имя: trim по краям, 1–120 Unicode code points; запрещены управляющие символы.
  Внутренние пробелы и регистр сохраняются. Одинаковые имена разрешены; identity — UUID.
- Создание делает запись видимой. Повторный hide/restore успешен и сохраняет тот же ID.
- Услуга допускается без деятельностей. Связи заменяются целиком одним атомарным запросом.
  Повторяющиеся IDs во входе отклоняются; неизвестный activity ID отклоняет всю операцию.
  Скрытые, но существующие деятельности допустимы: их скрытие не запрещает администратору управление.
- Модель catalogs: equipment, activities, services (id/name/visible/createdAt/updatedAt);
  service_activities (serviceId/activityId, составной PK, timestamps, только внутримодульные FK).
  Удаление definitions не предоставляется.

### Предлагаемый API (не принят)
Префикс /api/v1; r = equipment, activities, services.
- GET /catalogs/:r — доступен гостю, только visible=true, ответ {items:[{id,name}]}.
  Для services дополнительно activityIds только видимых связанных деятельностей;
  услуга без видимых категорий остаётся в списке.
- GET /admin/catalogs/:r — только admin, все записи; {items:[{id,name,visible}]},
  для services — все activityIds, включая hidden.
- POST /admin/catalogs/:r — {name}, для services также activityIds (по умолчанию []);
  201 и созданная admin DTO.
- PATCH /admin/catalogs/:r/:id/name — {name}; 200 и admin DTO.
- PUT /admin/catalogs/:r/:id/visibility — {visible}; 200 и admin DTO.
- PUT /admin/catalogs/services/:id/activities — {activityIds}; 200 и admin DTO.
- Порядок списков: createdAt ASC, id ASC. На этом этапе без пагинации/поиска.
- Невалидный DTO/UUID — 400; отсутствующий ресурс — 404 CATALOG_ENTRY_NOT_FOUND;
  неизвестные activityIds — 422 CATALOG_ACTIVITY_NOT_FOUND.
  Auth/Origin ошибки и ApiError envelope — как в М10.
- Внутренний CatalogsFacade: resolveEquipment/resolveActivities/resolveServices(context, ids);
  результаты {items,missingIds}, items с текущими name/visible и полными service activityIds.
  Дубликаты входных IDs не дублируют items; чтение использует переданный TransactionContext.
  Это внутренние facts, их нельзя выдавать напрямую в публичном HTTP.
- Write use case: BusinessUnitOfWork.run → AccountsFacade.authorize(context, token)
  → обязательная проверка type=admin → изменение через repository в том же context.
  SessionGuard на HTTP — дополнительный ранний барьер, не замена проверки под lock.

### Предлагаемая приёмка и уточнение scope (не приняты)
- Постоянный Docker/Make probe по образцу М09/М10, без новых dependencies:
  Makefile; scripts/catalogs-probe.mjs, catalogs-probe-db.mjs, catalogs-probe-cases.mjs.
  Отдельный S01b: эти 4 файла + план/status = 6.
- Proposed команды через SSH из корня: make -C prog SHELL=/bin/sh catalogs-probe stage=all;
  make -C prog SHELL=/bin/sh catalogs-probe-db action=cleanup run=<owned-run>.
  Цели пока не существуют; создавать их только после принятия предложения.
- Probe создаёт собственную БД, применяет generated migrations, поднимает настоящий HTTP runtime,
  проверяет guest/admin/owner/practitioner, invalid/revoked session и Origin, CRUD/visibility,
  atomic replace/rollback, many-to-many без дубликатов, batch-resolve и restart persistence.
  Role fixtures только в этой БД по подходу М10, не demo accounts; отдельно проверить
  отзыв доступа между HTTP guard и получением write-lock.
- Отчёты .cache/m12-probe/<run>/results.json без секретов; cleanup только принадлежащей probe БД.
  Обычный db-migrate, который меняет demo DB, не является командой этой приёмки.
- Для reuse guard/cookie через публичный accounts API добавить отдельный S06b:
  apps/api/src/modules/accounts/index.ts + план/status = 3; deep imports запрещены.
- S11 также обновляет memory/plans/0002-development-map.html: итог 4 файла.
  Перед реализацией внести окончательные scopes, точные stage-команды и новый ADR;
  пока эти предложения не являются Accepted архитектурой.
- Полные A08/A09/A32 остаются зависимыми от room/profile consumers.
  Сейчас проверяется сохранность собственных IDs/links и фактов фасада, без фиктивной приёмки consumers.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в итоги). Кодовые пути ниже подтверждаются S01 после согласования модели; при расширении пересчитать бюджет. Общий roadmap — только S11.

### S01. Согласовать модель и API
Changes: этот план, status и один новый ADR в `memory/decisions/` — 3 файла; свободный номер/точный путь ADR назначить перед созданием.
Steps: закрыть Questions, согласовать модель/контракты/фасад и проверочные данные, уточнить S02–S10 и smoke-команды. Не менять принятые границы ADR0011/0012.
Done when: D; новый ADR Accepted и API/scope согласованы; оставшиеся блокеры явно останавливают зависимые этапы.

### S02. Equipment domain и contract
Changes: `packages/contracts/src/equipment.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/catalogs/domain/equipment.entity.ts`, `equipment.repository.ts`, `catalog.error.ts` в том же domain; плюс память = 7.
Steps: реализовать согласованные definition/visibility rules и repository port, безопасные DTO без DB rows.
Done when: C/R/D; правила create/rename/hide/restore соответствуют S01, нет удаления ссылок и зависимости от places.

### S03. Activity domain и contract
Changes: `packages/contracts/src/activities.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/catalogs/domain/activity.entity.ts`, `activity.repository.ts`; плюс память = 6.
Steps: отдельный ресурс деятельности с независимой видимостью, без каскадного скрытия услуг.
Done when: C/R/D; contract/domain не выражает hide activity как изменение service state.

### S04. Service domain и contract
Changes: `packages/contracts/src/services.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/catalogs/domain/service.entity.ts`, `service.repository.ts`; плюс память = 6.
Steps: услуга и согласованные правила service–activity links; без профильной цены/длительности или зависимости от selected activities.
Done when: C/R/D; many-to-many и независимость visibility выражены без дублирования услуги.

### S05. Схема и миграция catalogs
Changes: `apps/api/src/modules/catalogs/infrastructure/persistence/equipment.table.ts`, `activity.table.ts`, `service.table.ts`, `service-activity.table.ts` в том же каталоге; generated `apps/api/drizzle/` (резерв 3 файла); плюс память = до 9.
Steps: своя схема catalogs, индексы реальных запросов и внутримодульная целостность; G, review generated paths, M. Точные generated имена записать после генерации; превышение резерва требует переразбиения.
Done when: C/D/G/M; данные/связи сохраняются, межмодульных FK нет, SQL не правился вручную.

### S06. Persistence adapters
Changes: `apps/api/src/modules/catalogs/infrastructure/persistence/drizzle-equipment.repository.ts`, `equipment.mapper.ts`, `drizzle-activity.repository.ts`, `activity.mapper.ts`, `drizzle-service.repository.ts`, `service.mapper.ts`; плюс память = 8.
Steps: адаптеры портов, корректный transaction context, batch-resolve и отображение rows в domain; связи читаются без дубликатов/N+1.
Done when: C/D; согласованный S01 smoke доказывает hide/restore без потери IDs/связей, rollback и сохранность после restart.

### S07–S09. Application/presentation по одному ресурсу
Каждая строка — отдельный запускаемый milestone; пути относительно `apps/api/src/modules/catalogs/`, каждый итог 10 файлов вместе с памятью:
- S07 equipment: `application/create-equipment.use-case.ts`, `rename-equipment.use-case.ts`, `set-equipment-visibility.use-case.ts`, `list-equipment.use-case.ts`; `presentation/equipment.controller.ts`; `catalogs.module.ts`, `index.ts`, `apps/api/src/app.module.ts` (последний путь от prog).
- S08 activities: `application/create-activity.use-case.ts`, `rename-activity.use-case.ts`, `set-activity-visibility.use-case.ts`, `list-activities.use-case.ts`; `presentation/activities.controller.ts`; `catalogs.module.ts`, `index.ts`, `application/catalogs.facade.ts`.
- S09 services: `application/create-service.use-case.ts`, `rename-service.use-case.ts`, `set-service-visibility.use-case.ts`, `list-services.use-case.ts`; `presentation/services.controller.ts`; `catalogs.module.ts`, `index.ts`, `application/catalogs.facade.ts`.
Steps каждого: реализовать согласованный API/use cases, безопасные DTO, admin guard и повторную авторизацию в общей транзакции; подключить только готовые handlers. Wiring фасада не означает публикацию незавершённых методов.
Done when каждого: C/D; S01 direct-API smoke доказывает create/rename/hide/restore, отказ non-admin и пользовательское исключение hidden; сохранность и семантика соответствующего ресурса подтверждены.

### S10. Связи service–activity и общий read facade
Changes: `apps/api/src/modules/catalogs/application/set-service-activities.use-case.ts`, `catalogs.facade.ts`; `presentation/services.controller.ts`; `catalogs.module.ts`, `index.ts`; `packages/contracts/src/services.ts` (от prog); плюс память = 8.
Steps: атомарное управление links и согласованный batch-read текущих имён/visibility; переиспользовать repository S06, если его изменение требуется — добавить точный путь, итог 9.
Done when: C/R/D; один service под двумя activities возвращается один раз, hide обоих activities не скрывает service, restore activity не раскрывает hidden service; IDs/links не потеряны.

### S11. Приёмка пакета
Changes: этот план, status, `memory/plans/0002-development-plan.md` — 3 файла.
Steps: выполнить согласованные API/DB сценарии на работающем backend; записать результат/границы и поздние проверки room/profile consumers.
Done when: C/D и Acceptance подтверждены в границах М12; М13 и полные A08/A09/A32 не объявлены завершёнными.

## Done when
М00/М04/М10 фактически готовы, вопросы/ADR/API согласованы, S02–S11 выполнены; миграция и серверная приёмка доказали корректные права, независимую видимость, many-to-many и сохранение ссылок. Описание Draft и успешный lint сами по себе не закрывают пакет.

## Verification
Будущие команды, не выполнявшиеся при описании:
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/plans/0010-m12-shared-catalogs.md'`; untracked документ отдельно проверить на структуру/ссылки/whitespace.
- R: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'` — после contracts для работающего dev API; для runtime выбрать актуальный build/restart, не тестировать старый image.
- G/M: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=catalogs'`, затем review и `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-migrate'`.
- Точные smoke-команды/данные фиксируются S01; до этого функциональная приёмка частично не определена. Артефакты только внутри проекта без session secrets; новые тесты не запускаются по этому Draft.

## Progress
- [x] S01 — решения и готовность описания.
- [x] S02–S04 — отдельные domain/contracts.
- [x] S05–S06 — persistence.
- [x] S07–S10 — серверные операции и связи.
- [x] S11 — приёмка.

## Surprises & discoveries
- 2026-11-01: catalogs и его contracts ещё отсутствуют; М09/М10 описаны, но не реализованы. Глобальное hiding требует актуальных facts у будущих consumers, не удаления их ссылок.

## Decision log
- 2026-11-01: подготовлено только описание; вопросы сохранены, новые архитектурные/API решения не приняты.

## Outcome & retrospective
Реализация не запускалась; заполнить после фактической приёмки.

- 2026-11-01: повторная проверка описания выявила незакрытые product/API решения; подготовлен конкретный пакет предложений выше. М09/М10 больше не являются документальным блокером. Код и проверки продукта не запускались.

## Execution update — 2026-11-01
- Ответ владельца «отлично меняй и делай» принят как согласование предложенного пакета
  правил/API/probes и requested gpt-6.1-terra/high, с выполнением всего М12.
  Заголовки «не приняты» выше относятся к состоянию предложения до этого ответа.
- Попытка доступа к Orca для применения параметров остановлена фактической ошибкой:
  relay socket ECONNREFUSED. Команда skills get orca-cli не смогла связаться с runtime.
- Фактическая модель текущей сессии не переключена и не аттестована.
  Код, runtime и БД не менялись; S01 не объявляется завершённым.
- Следующий шаг: восстановить Orca relay или запустить сессию с gpt-6.1-terra/high;
  затем оформить ADR/S01 и выполнить весь согласованный пакет без нового запроса доступа.

- 2026-11-01: текущая модель предоставлена платформой как gpt-6.1-terra; effort не аттестован. Создан Accepted ADR 0020 на основании решения владельца. М11 одновременно меняет общую схему/миграции: генерацию миграций М12 нельзя проводить одновременно; S01 scopes/probes ещё требуют уточнения, этап не завершён.

## Resume implementation — 2026-11-01
Owner explicitly requested completing missing M12/M15. M15 backend Done remains valid.
S01 accepted ADR0020 is authoritative; historical proposed/draft labels above are superseded.
No model switch or new agent is required/claimed. Entire M12 is autonomous.
Stages S02/S03/S04 retain their listed files; shared catalog validation adds domain/catalog-name.ts to S02 (8 total).
S05 adds four table files and generated migration/snapshot/journal (9 with memory).
S06 retains six adapters/mappers (8 with memory).
S06b: accounts/index.ts exports sessionToken; domain/catalog-admin.error.ts plus application/catalog-access.ts centralize admin reauthorization (5 with memory).
S07/S08/S09 each implement four use cases, controller, module wiring; S07 additionally composition root/index (10 with memory).
S10: set-service-activities use case, facade port+implementation (application/catalogs.facade.ts, application/default-catalogs.facade.ts), controller/module/index (8 with memory).
S01b acceptance harness after wiring: Makefile, scripts/catalogs-probe.mjs, catalogs-probe-cases.mjs, catalogs-probe-security.mjs (6 with memory).
Reuse adminFixture/auth-http-fixture owned DB lifecycle, sessions and real business-account creation; no new dependencies.
Exact commands: make check at each stage; make catalogs-probe stage=all for HTTP access, DTO, independent visibility, links/rollback, batch resolve, fresh runtime persistence and revocation under lock; existing auth-http-db audit verifies no owned databases remain.
Final S11: plan/status/roadmap/map (4), demo backup/migrate/build/up/audit and read-only HTTP smoke. No consumer UI/full A08/A09/A32 claimed.

S01/S02/S03/S04 complete: accepted ADR applied; separate domains/contracts; three make check PASS. S05 schema underway, demo unchanged.

S05/S06 complete: generated 0004_m12_catalogs.sql/snapshot/journal reviewed (additive, catalogs-only FK), repositories and check PASS. Migration application acceptance follows in isolated harness; demo untouched. S06b adds transactional admin access and public cookie parser.

S06b/S07/S08/S09/S10 code wired; all stage make check PASS. HTTP acceptance now runs via catalogs-probe stage=all using existing owned DB lifecycle (auth-probe-db audit/cleanup, not a new duplicate helper). S10 service-links.controller.ts separate to keep DI <=4. Public/admin routes match ADR0020.

## Final implementation acceptance — 2026-11-01
- M12 backend Done: catalogs domains/contracts/HTTP/facade, generated migration0004, transactional admin authorization. No new dependency. M13 UI and consumer A08/A09/A32 remain outside scope.
- make check PASS at every code stage and after targeted formatting. catalogs-probe stage=all 15/15 PASS, .cache/m12-probe/8ecddd8a56fd49ac90696764e74eccb1/results.json. Includes actual HTTP roles/Origin/DTO, independent visibility, many-to-many, atomic invalid replacement, transaction rollback, facade dedup/missing, fresh runtime and revoke while awaiting lock. Owned DB cleanup PASS.
- M15 regression controlled13/13 PASS: .cache/m15-probe/fe6fa0485c5e4216a4c54a2356e858fa/results.json. No live provider calls in this continuation.
- Demo: backup .cache/m12-deploy/database-before.dump with checksum, pg_restore TOC validated; build/migrate/up/audit PASS; before/after digests and final HTTP/browser smoke in same artifact directory. No reset, no demo fixtures or accounts created.
- Probe cleanup command correction: auth-probe-db supports create/verify/drop, not audit/cleanup. Attempted audit rejected without modifying DB; final read-only pg_database audit used make sh in Docker.
- Historical Draft/readiness/model-blocker notes above are retained history; owner authorized implementation and accepted ADR0020, so they no longer block M12. Actual current model/effort not asserted or changed. No commit/push in this implementation turn.

- Final deployed smoke10/10 PASS (.cache/m12-deploy/smoke.json), existing non-migration table count/digests unchanged, migration count5, owned probe DB0. Dashboard browser confirms M12/M15 done, 15 done/1 partial/37 todo; JS errors0.
