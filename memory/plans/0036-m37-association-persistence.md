# 0036. М37 — persistence и API связей мастер–локация

- Status: Done — полный согласованный backend объём М37 принят проверками.
- Created: 2026-11-02
- Owner: владелец проекта
- Dependencies: М36 и М35a Done по планам0031-m36/0034.
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make root: prog/.
- Execution: полный М37 autonomous = true; S01–S05 разрешены.
- Sources: roadmap0002/M37; ASC-01–03, VIS-03, A07/A28/A29; ADR0039 association lifecycle.

## Goal
Сохранять заявки и историю в PostgreSQL и предоставить API подачи, одобрения, отказа,
отзыва заявки, прекращения связи обеими сторонами; обеспечить единственное активное
состояние пары при конкуренции и атомарные последствия удаления аккаунта.

## Scope
Пути относительно prog/:
- apps/api/src/modules/associations/{application,infrastructure,presentation}/,
  associations.module.ts, index.ts — repository/facade/use cases/HTTP/module.
- apps/api/src/modules/associations/domain/ — только необходимая интеграция существующей
  принятой модели, без изменения её правил.
- apps/api/src/modules/operations/ — подключение закрытия заявок/связей к account delete
  в общей транзакции; фактический путь coordinator уточнить перед реализацией.
- apps/api/src/modules/accounts/, apps/api/src/modules/places/ — только требуемые
  facade reads текущей принадлежности/статуса/видимости в существующем WriteContext.
- apps/api/src/app.module.ts, apps/api/src/platform/database/ — wiring/schema export
  по фактическому принятому устройству проекта.
- apps/api/drizzle/ — только сгенерированная миграция associations и metadata.
- packages/contracts/src/associations.ts, index.ts — pagination/list contracts.
- scripts/association-*.mjs, Makefile — адресная real DB/API/concurrency приёмка.
- memory/decisions/<next>-association-persistence.md — ADR после принятия.
- memory/plans/0036-m37-association-persistence.md, memory/status.md,
  memory/plans/0025-task-descriptions-index.md, 0002-development-plan.md,
  0002-development-map.html — фактическая память/статусы.
- .cache/m37/ — evidence на local.
Перед каждым этапом записать точные файлы (до10); проверить дочерние AGENTS.
Пути wiring/coordinator выше являются предложением, их наличие ещё не проверено.

## Accepted API and persistence — 2026-11-02
- Одна запись на цикл заявки по принятой М36 модели. Таблица заявок с UUID identity,
  snapshot ownerAccountId, state/submittedAt; отдельные append-only события истории.
- Частичный unique index (practitionerAccountId, locationId) для pending/approved.
- Все mutations используют существующий BusinessUnitOfWork/WriteContext и общий lock;
  actor/access/status/visibility повторно читаются внутри транзакции.
- Private /associations: POST подача {locationId}; GET список с offset/limit;
  GET /:id детали/история; POST /:id/{approve,reject,withdraw,revoke,leave}.
  Префикс/точный формат pagination согласовать с текущими HTTP conventions при реализации.
- Actor и принадлежность вычисляются сервером. Мастер подаёт/withdraw/leave;
  хозяин своей локации approve/reject/revoke; admin читает все записи, включая скрытые.
  Новые admin mutations не входят в М37.
- Стороны читают свою историю; посторонние и гости доступа не получают.
  Блокированные/deleted accounts не получают private access; история сохраняется
  для второй стороны/admin. Причины общие, DTO уже утверждены в М36.
- Account deletion атомарно закрывает pending и завершает approved с точными причинами
  VIS-03, сохраняет события и identity. Повторное использование email не переносит связь.
- Hide/block ничего не закрывают: submit/approve/reject/withdraw приостановлены;
  revoke/leave следуют принятой М36 политике. После восстановления processing возобновляется.
- Новые public approved-link endpoints и UI относятся к М38.

## Constraints
Только SSH taskstree-local, cd в указанный корень, /bin/sh login=false; без VM-копий.
Код/DB/проверки исключительно Docker через Make. До реализации прочитать relevant
code-quality/architecture/backend/contracts/database/security/testing/docker rules.
Не менять зависимости, package/config, бронирования, расписания, UI, scope М38.
Сохранить чужой media/migration/audit overlay; не редактировать SQL миграции вручную.
Сначала проверить миграционную цепочку, не смешивать чужие pending migrations с М37.
Не менять основную/demo DB и runtime, не делать reset/deploy/commit/push.
Собственные тестовые данные/DB очищать. Не более3 попыток одного failing check.
Проверки A07/A28/A29 — backend/API; UI-приёмку М38 не объявлять выполненной.

## Done when
- make -C prog check PASS.
- make -C prog test F=apps/api/src/modules/associations PASS, ненулевое число тестов.
- После добавления target: make -C prog association-persistence-test PASS:
  real PostgreSQL + HTTP permissions/validation/history, миграция на существующей
  цепочке и повторное применение без потерь, persistence после restart.
- Concurrent submit одной пары: ровно одна pending; approve/withdraw, approve/reject,
  revoke/leave не переписывают историю; повторная подача создаёт новый ID.
- A28/A29: все transitions/reasons, запрет чужой пары, hidden/blocked pause/resume,
  approved сохранён; брони и расписания неизменны.
- A07: delete обеих ролей с pending/approved и оба порядка гонок delete/submit/approve;
  атомарный rollback при ошибке, exact reasons, история, email reuse без переноса.
  Действующий запрет удаления при незавершённых бронях М35 сохранён.
- Scoped diff review; cleanup; source hashes/evidence .cache/m37/;
  roadmap/index/dashboard обновлены только после gates, dashboard проверен адресно.

## Milestones
- S01: принять Scope/API/storage, ADR, подтвердить точные пути и миграционную цепочку.
  Gate: нет открытых вопросов; не более10 точных файлов на последующий этап.
- S02: schema/repository/migration; gate association-persistence-test migration/pair/history.
- S03: facade/use cases/HTTP/read access; gate association-persistence-test API/A28/A29.
- S04: account delete integration; gate association-persistence-test A07/concurrency/rollback.
- S05: итоговая приёмка и память; все команды Done when PASS, dashboard и cleanup.

## Progress
- [x] Проверены roadmap, постановка М36, contracts и зависимости.
- [x] S01 — Scope/API/storage приняты.
- [x] S02
- [x] S03
- [x] S04
- [x] S05

## Findings
2026-11-02: roadmap М37 содержит цель и Done when, но не отдельные Scope/Constraints.
ExecPlan М37 отсутствовал. ADR/plan М36 явно откладывает HTTP, pagination и DB representation
в М37; они не считаются уже утверждёнными. Продуктовый код/DB/runtime не менялись.

## Implementation decisions
- 2026-11-02: coordinator находится в operations; используем существующий PublicationStateService. HTTP /api/v1/associations, offset/limit как текущие списки. SQL schema glob уже подключает таблицы без app.module изменений.
- S02 files: associations domain/repository, infrastructure table/mapper/repository, application facade/default facade, module/index; generated migration/meta.
- S03 files: operations association-context.service, submit/transition/read/list use cases, associations.controller, operations.module, contracts associations.
- S04 files: account-lifecycle.use-case; scripts/association-* и Makefile.

## Acceptance evidence
- make check PASS после исправления explicit return types и выделения lifecycle helpers; финальная перепроверка выполняется после offset bound.
- Targeted associations: 3 files, 66 tests PASS.
- Real PostgreSQL/API: 33/33 PASS (.cache/m37/179a9144-d246-4b81-9eea-a15bc792aeec/results.json), включая owner/practitioner delete обе последовательности, hide/block races, rollback, email reuse, migrated upgrade/repeat и fresh API instance persistence.
- М35 regression lifecycle-api PASS; оба пакета, cleanup PASS.
- Generated0019_m37_associations содержит только associations; продолжает локальную цепочку0018, опубликованная цепочка отличается из-за ранее существовавшего overlay. Commit/deploy не выполнялись.
- Первый runner имел неверный путь к publication response (state.visible вместо visible); исправлен runner, продуктовая проверка без ослабления. Предупреждение pg concurrent client.query идёт из существующих fixture/domain services, unrelated.

## Closure — 2026-11-02
- Final make -C prog check PASS; make test F=apps/api/src/modules/associations 66/66 PASS.
- make -C prog association-persistence-test 33/33 PASS, migration upgrade/repeat и собственный cleanup PASS.
- make -C prog lifecycle-api: 11+19 checks PASS, включая прежние booking/delete/block гонки.
- make -C prog association-dashboard 4/4 PASS: HTTP exact HTML, SVG/aria/details М37, counters/hash, JS0.
- Scoped source/migration review и git diff --check PASS; source-hashes28 сохранены .cache/m37/source-hashes.json.
- Сохранены чужие M42/media/audit изменения. Основная/demo DB/runtime и Git index/commit/push не менялись.
- Все S01–S05 завершены; новых открытых вопросов нет. Пользовательские экраны и public approved links по-прежнему М38.

## GitHub publication preparation
- 2026-11-02: владелец поручил diff/check/commit/GitHub. Scoped34-file diff проверен; общий и exact-tree make check PASS, exact-tree real DB/API33 PASS, live dashboard21380 4/4 PASS. Canonical generated0017_m37_associations продолжает опубликованную0016, schema diff только associations. Чужой media/migration overlay сохранён, опубликованная М42 включена как база. Evidence .cache/m37/release/.

- Publication complete: a3d2b793399d9e081f4137bf8e9d12369149600d в origin/main; remote SHA и exact committed tree подтверждены. Live21380 М37 Готово, 4/4 PASS; все gates PASS.
