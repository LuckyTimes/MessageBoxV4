# 0037. М38 — интерфейсы заявок, история и публичные связи

- Status: Done — полный согласованный объём принят проверками.
- Owner: владелец проекта
- Created: 2026-11-02
- Dependency: М37 Done, plan0036-m37, ADR0046; lifecycle ADR0039.
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make root: prog/.
- Execution: полный S01–S05 autonomous, разрешён 2026-11-02.
- Sources: roadmap0002/M38; ASC-01–03, VIS-02/03, A07/A28/A29.
- Findings: в roadmap есть цель и Done when, отдельных Scope/Constraints и ExecPlan нет.

## Goal
Мастер подаёт и отзывает заявки, хозяин одобряет/отклоняет их и прекращает связи,
мастер покидает локацию. Обе стороны видят всю историю и причины; администратор
просматривает также скрытые записи. Гости видят только эффективно видимые
одобренные связи локаций и мастеров.

## Scope
Все пути относительно prog/:
- apps/web/src/features/associations/ — API hooks, список, история, действия,
  выбор локации для подачи, состояния ошибок/загрузки/пустого списка, Storybook.
- apps/web/src/features/public-associations/ — двусторонние публичные ссылки.
- apps/web/src/pages/associations/, pages/public-location/, pages/public-practitioner/ —
  route composition; public pages только необходимая интеграция существующего public API,
  без реализации каталогов/фильтров М40/М41b.
- apps/web/src/app/router.tsx, pages/account/ — маршруты и входы по ролям.
- apps/api/src/modules/operations/{application,presentation}/ и operations.module.ts —
  orchestration read-models, visibility/access, HTTP wiring.
- apps/api/src/modules/associations/{application,domain,infrastructure}/ и index.ts —
  адресное чтение approved pairs; правила lifecycle и persistence М37 сохраняются.
- apps/api/src/modules/places/application/, modules/practitioners/application/ —
  только необходимые facade reads имён/публичной видимости/подходящих локаций;
  domain и persistence только если существующих read-фасадов недостаточно.
- packages/contracts/src/associations.ts, index.ts — согласованные additive read DTO.
- scripts/association-ui-*.mjs, Makefile — адресные browser/API/Storybook gates
  в существующем Docker tooling, без новых пакетов.
- memory/decisions/<next>-association-ui.md — ADR принятого read/API решения.
- memory/plans/0037-m38-association-ui.md, 0025-task-descriptions-index.md,
  0002-development-plan.md, 0002-development-map.html, memory/status.md — память.
- .cache/m38/ — результаты проверок только на local.
Перед каждым этапом перечислить точные файлы (до10 на этап); общие router/Makefile/
operations.module/contracts index менять с сохранением параллельных М43/media правок.

## Accepted API — 2026-11-02
Существующие private /api/v1/associations и пять transition endpoints М37 сохраняются.
Предлагается добавить:
1. GET /api/v1/associations/locations?offset&limit — доступные мастеру для подачи
   видимые локации: id, name, address; сервер повторно проверяет условия на submit.
   Статический путь объявляется до /:id.
2. GET /api/v1/associations/:id/view — private presentation DTO:
   существующая application/history плюс названия сторон/локации, permittedActions
   и processingSuspended. Права определяются сервером по принятой М36 политике;
   admin только чтение, участникам только свои записи. Не раскрывать чужие private данные.
3. GET /api/v1/public/locations/:id/practitioners?offset&limit и
   GET /api/v1/public/practitioners/:id/locations?offset&limit —
   {items:[{id,name}],total}; только approved и эффективно видимые обе стороны.
   Для недоступного исходного ресурса — существующая семантика unavailable;
   private history, reasons, account IDs и скрытые контрагенты не выдаются.
Pagination соответствует М37: offset>=0, limit 1..100, default20, стабильный порядок.
Public ссылки ведут на /public/locations/:id и /public/practitioners/:id;
это route shells существующих public page данных, не новые каталоги.
Private /associations — список/подача, /associations/:id — история/действия;
вход из account для owner/practitioner/admin.
Публичный поиск/ранжирование, уведомления и admin mutations не добавляются.

## Constraints
Только прямой SSH taskstree-local с cd в подтверждённый корень; shell=/bin/sh,
login=false. Код/DB/browser tooling только Docker через Make, без Node/pnpm на host.
Не применять Playbook. Прочитать code-quality/architecture/backend/frontend/contracts/
security/testing/docker rules перед соответствующими правками.
Использовать установленный TasksTree UI-kit, общие компоненты приложения и Storybook.
Не добавлять зависимости/config/миграции; не менять booking eligibility, bookings,
информационные расписания и state machine. Не сбрасывать/обновлять demo/main DB/runtime.
Не коммитить и не публиковать без отдельного поручения. Чужие изменения сохранять.
Публичные API и permission DTO согласованы владельцем до реализации по AGENTS §2/workflow §8.
Все записи сохраняются при hide/block, processing возобновляется по ASC-03;
доступ к истории и действиям проверяется сервером, UI не заменяет авторизацию.

## Done when
- make -C prog SHELL=/bin/sh check PASS.
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/associations PASS.
- После принятия и добавления targets:
  make -C prog SHELL=/bin/sh association-ui-test PASS — адресные real API/browser
  A28/A29, роли и межаккаунтная изоляция; только собственные fixtures/resources.
- make -C prog SHELL=/bin/sh association-ui-storybook PASS — формы, обязательная
  причина, paused, история, empty/loading/error, публичные списки и JS errors=0.
- A28: reject/reapply, approve/revoke/reapply, withdraw и leave с причинами;
  новая заявка имеет новый ID, старая история доступна обеим сторонам/admin.
- A29: hide/block останавливают submission/processing, сохраняют pending;
  восстановление возобновляет действия, устаревший экран корректно показывает ошибку.
- Guests/посторонние не читают private history. Admin видит hidden history без
  кнопок mutation. Удаление аккаунтов сохраняет историю оставшейся стороне/admin.
- Approved links двусторонние; hide/block/delete/revoke/leave убирают публичную связь
  без утечки причин/истории. Unhide/unblock возвращают сохранившийся approved link.
- Бронирования/расписания не изменяются от association действий.
- git -C prog diff --check PASS; scoped review; cleanup собственных fixtures/resources.
- Память/roadmap/index/dashboard отражают фактический итог; live dashboard проверен
  существующим механизмом с добавлением М38 assertions. Evidence в .cache/m38/.

## Milestones
### S01 — согласование и read API
Принять предложенные routes/DTO, записать ADR, точные файлы и подключить read models.
Gate: новые endpoints выполняют visibility/permissions, существующие М37 работают.
### S02 — private UI
Список, выбор локации/подача, detail/history, role actions, причины, повторная подача.
Gate: A28 и private permissions через адресный browser/API runner.
### S03 — публичные связи
Read endpoints и двусторонние ссылки на public route shells.
Gate: approved-only, обе visibility, отсутствие private fields, рабочие переходы.
### S04 — pause и admin
Paused/errors/stale state, admin hidden history; Storybook состояний.
Gate: A29, admin read-only и Storybook.
### S05 — финальная приёмка
Все Done when, review/cleanup, синхронизация roadmap/index/dashboard и evidence.

## Progress
- [x] Проверены host/cwd, AGENTS/prog workflow, roadmap и завершённая М37.
- [x] Подготовлены Goal/Scope/Constraints/Done when и полный ExecPlan.
- [x] S01 — API принят, ADR0048, read models реализованы.
- [x] S02
- [x] S03
- [x] S04
- [x] S05

## Discoveries
2026-11-02: корень Git/Make — prog, не внешний TakeRoom.
На local отсутствует rg; адресные поиски выполняются grep/find.
В рабочем дереве идут М43 и media/прочие изменения; их нельзя включать в М38.
М37 не предоставляет public approved-links read API и UI presentation/lookup DTO.

## Outcome
М38 выполнена: private UI/history/actions, admin read-only hidden history, public approved links и route shells; gates PASS.

## Execution record
- 2026-11-02: весь план/API принят владельцем, ADR0048 Accepted; S01–S05 autonomous.
- S01a files (8): associations repository/facade/default/repository adapter; places
  location.repository/drizzle-location.repository/places.facade/default-places.facade.
- S01b files (10): contracts associations/index; operations association-view.service,
  read-association-view, association-locations.service, list-association-locations,
  public-associations.service, list-public-associations, association-views.controller,
  public-associations.controller.
- S02a files (8): associations api, hooks, labels, pagination, history, actions,
  detail, detail-view.
- S02b files (7): association list, submit, feature index, page/index, router, account.
- S03 files (9): public-associations api/hooks/links/page/index, public-location
  page/index, public-practitioner page/index.
- Wiring: operations.module + Makefile необходимы для DI и Docker gates.
- Picker фильтрует active pair до pagination; public links фильтруют visibility
  обеих сторон до pagination. Read DTO содержит только имена/id, без private history.

## Acceptance — 2026-11-02
- make -C prog SHELL=/bin/sh check PASS (m38-check-3.log).
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/associations: 66/66 PASS.
- make -C prog SHELL=/bin/sh association-ui-test: 15/15 PASS, real API/browser,
  включая paused/stale mutation, admin hidden read-only, foreign denial, public
  visibility/recovery, delete, причины/reapply и отсутствие booking/schedule изменений.
  Evidence .cache/m38/0eaabb12-8f3a-455d-b2f2-a9706f62b556/.
- make -C prog SHELL=/bin/sh association-ui-storybook: 11 stories + JS0 PASS.
  Evidence .cache/m38/storybook/.
- Visual QA: pending practitioner, public links, admin hidden history — читаемые
  заголовки/действия/история, перекрытий нет; установленный TasksTree UI-kit.
- Реальные проверки выполнялись в собственных временных БД/runtime, cleanup PASS.
  Основной DB service был уже running; demo/main data не изменялись.
- Дополнительный необходимый путь scripts/association-fixture.mjs: optional origin
  для повторного использования М37 fixture в browser proxy; старый вызов совместим.
- S04 files: action form/location choices/public content, 2 story files,
  association-ui-{cases,browser-cases,browser,probe,storybook}.mjs.
- При review убран избыточный explicit re-export: contracts index уже export * associations.
- Ошибки первых gates: nullable labels/history parse, Text не принимает role,
  размер компонентов/void callbacks. Исправлено без ослабления правил; check PASS.
- Ограничение реализации: picker/public read фильтруют кандидатов в application
  через фасады до pagination; оптимизация запросов для больших каталогов не входит в М38.
- Commit/push/deploy не выполнялись; чужой М43/media overlay сохранён.

## Final record
- Final make check PASS (.cache/m38/logs/m38-check-final.log).
- git diff --check PASS; scoped review завершён; 55 source paths/hashes:
  .cache/m38/{owned-paths,source-hashes}.json. Общие файлы содержат также чужие
  изменения; manifest не является разрешением включать их целиком в будущий commit.
- association-ui-dashboard: HTTP exact-content, M38 SVG/aria/details,
  counters/plan hash и JS0 — 4/4 PASS на собственном временном HTTP server.
- Прежний dashboard endpoint 21380 недоступен (connection refused, также с local);
  опубликованный endpoint не проверен/не перезапущен. Файл схемы обновлён и проверен.
- .cache/m38/acceptance-summary.json содержит итог. Открытых вопросов по М38 нет.

## GitHub publication — 2026-11-02
Владелец поручил diff, make check, commit и GitHub. Публикуется только М38.
Working make check PASS. Live dashboard по точному адресу владельца
http://192.168.56.102:21380/ — HTTP exact HTML, М38 SVG/aria/details,
plan hash/counters и JS0: 4/4 PASS. Предыдущие connection refused получены
для других адресов (localhost/host.docker.internal); точный адрес сейчас доступен.
Готовится reviewed candidate из HEAD + только М38, с сохранением чужого overlay.

- Reviewed candidate: 61 files, только М38 поверх main2aada603 (М43 уже опубликована).
  Working и exact-tree make check PASS; exact-tree API/browser15 + cleanup PASS.
  Live dashboard192.168.56.102:21380 HTTP/М38 details/hash/counters/JS0 — 4/4 PASS.
  Изолированный source snapshot находится внутри проекта на local, tooling только Docker.
- При подготовке снимка исправлены права owned cache и обновлён baseline после
  параллельной публикации М43; продуктовый код М38 не менялся.
- Готово к авторизованным commit/push. Evidence .cache/m38/release/.

## Publication complete
- Implementation commit: c1f96a5e12d94470469232dfcc9ef1e16b59662d, origin/main подтверждён.
- Точный commit tree41bf63ab92340f64a29aa7a6c1fefa5590008865 совпал с reviewed candidate.
- Working/exact-tree make check, exact-tree API/browser15, owned cleanup PASS.
- Live dashboard http://192.168.56.102:21380/ повторно 4/4 PASS после push; М38 Готово.
- Чужой media/migration overlay сохранён, demo/main DB не менялись.
