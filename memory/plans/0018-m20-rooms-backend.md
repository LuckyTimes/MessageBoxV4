# 0018. М20 — backend комнат и их оборудования

- Status: Done — согласованный scope реализован; make check повторно PASS 2026-11-02, историческое media-ограничение снято.
- Owner: владелец проекта.
- Created / completed: 2026-11-01.
- autonomous: true — только полный М20; следующие пакеты не запускались.
- Authority: «1, 2, 3 все ок делай задачу» после объяснения предложений S01.
- Dependencies: М12/М16/auth/transaction foundation Done; minimal rentals foundation входит в этот пакет.
- ADRs: [0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md),
  [0020](../decisions/0020-shared-catalogs.md), [0022](../decisions/0022-holding-location-drafts.md),
  [0026 Accepted](../decisions/0026-room-drafts-rental-foundation.md).

## Goal
Дать backend сохраняемую комнату внутри принадлежащей хозяину локации: имя, описание,
выбранное оборудование и непубличный draft, с защищёнными операциями и фасадом для
последующих UI, расписаний и аренды.

## Scope
Room descriptor/equipment в places; минимальный room_settings в rentals; operations/private HTTP,
Zod contracts, generated migration0007, owned acceptance и связанная memory/roadmap.
Точные кодовые файлы и причины перечислены в «Changed files». Пути относительно prog/.

## Constraints
- Все чтения/правки/проверки только ssh taskstree-local с cd /home/vladimir/Documents/TakeRoom;
  shell=/bin/sh, login=false. Host/cwd подтверждены: vladimir-CompName и указанный корень.
  Файлы/артефакты только внутри проекта на local; без Bash, VM-копии, дополнительных sandbox
  и переноса авторизации. Tooling только Docker/Make с SHELL=/bin/sh; Playbook не применяется.
- Places владеет descriptor/equipment IDs; catalogs — definitions/visibility;
  rentals — settings/schedules/availability. Нет копий names, cross-module SQL joins/FK/deep imports.
- Owner определяется по location/holding, не доверяется клиентский ownerId. Admin сохраняет ACC-02 доступ.
- Мутации проходят operations и общий WriteContext после lock; актуальные actor/ownership/catalog
  facts перечитываются внутри. Descriptor, links и defaults коммитятся вместе, ошибка откатывает всё.
- GET/list используют один read-only repeatable-read snapshot через BusinessUnitOfWork.read.
  AccountsFacade.authorize расширен до TransactionContext; прежний session touch остаётся write-only.
- Модель/API/S02–S09 согласованы до кода; этапы выполнены последовательно, ≤10 файлов на этап с memory.
  Добавочный S05a: три accounts application файла + PlacesAccessPolicy для read snapshot.
  Добавочный S07b: bootstrap-app.ts для no-store на ошибках /rooms, по фактическому probe failure.
- Новые dependencies/config не вводились этим пакетом; generated SQL/snapshot не правились вручную.
  Чужие М17/М22b/media/dependency изменения сохраняются. Commit/push разрешены отдельным поручением владельца 2026-11-02; demo deployment не входит.

## Принятые модель и API
1. Имя обязательно: trim, well-formed Unicode, 1–200 code points. Description nullable,
   trim/пустое → null, до10000 code points. NUL отклоняется как технически непредставимый в PG text.
   PATCH omitted сохраняет поле; null очищает description. Пустой PATCH/unknown keys отклоняются.
   Нет номера, уникальности имени, лимита комнат или переназначения location/owner.
2. Создание в существующем private location draft разрешено, включая локацию без географии.
   Собственные publication/closure flags и public endpoints остаются М34.
3. Rentals.room_settings: room_id PK, booking_horizon_days=30, created_at/updated_at.
   Price/minimum/hours не выдумываются. М24/М26/М27 расширяют ту же identity/основу.
4. Equipment — явные addIds/removeIds. Omission сохраняет hidden links; существующий hidden
   add идемпотентен, новый hidden choice запрещён, явное removal допускается.
   Дубликаты, overlap add/remove, пустая команда и некорректный UUID отклоняются400.
   Unknown definition422; hidden new choice422. Rename/restore читаются из catalogs.
   Owner получает только visible id/name; admin — также hidden и поле visible.
5. Actor: active owner/admin; foreign owner/practitioner403, guest/invalid/revoked session401.
   Admin читает blocked/deleted owner данные, пишет active/blocked, запись deleted запрещена.
   Missing room404 ROOM_NOT_FOUND, missing parent404 PLACE_NOT_FOUND, denied403 PLACE_ACCESS_DENIED.
   DTO400; unknown equipment422 ROOM_EQUIPMENT_NOT_FOUND; hidden new422 ROOM_EQUIPMENT_UNAVAILABLE.

| Method /api/v1 | Input / result |
|---|---|
| POST /locations/:id/rooms | name, description?, equipmentIds default [];201 composed RoomResponse |
| GET /locations/:id/rooms | offset>=0, limit1–100 default50; items/total, order createdAt/id |
| GET /rooms/:id | id/locationId/name/description/equipment, role-safe composition |
| PATCH /rooms/:id | name?/description?;200 composed RoomResponse |
| PATCH /rooms/:id/equipment | addIds/removeIds;200 composed RoomResponse |

## Out of scope
UI/media — М21; schedules — М24; tariffs/settings — М26/М27; availability/booking — М28–М30;
effective visibility/lifecycle — М34/М35. Без часов/тарифа объект остаётся private draft.
Наличие descriptor/defaults не доказывает полный отказ будущего booking API.
Полные A02/A03/A09 и публичные страницы этим пакетом не закрываются.

## Acceptance (observable)
- Room+links+defaults сохраняются в существующей owner hierarchy; default horizon30.
  Искусственный сбой после реального rentals insert откатывает все три таблицы.
- Trim/Unicode/nullable description/partial update/reload/restart подтверждены; room number отсутствует.
- Все пять HTTP routes проверены для owner/admin/foreign owner/practitioner/guest,
  blocked/deleted/revoked actor и target, CSRF/JSON/invalid session и прямых use-case вызовов.
- Hidden links не меняются при content save и независимой equipment delta; timestamps сохранены.
  Owner list/detail не содержит hidden IDs/names; admin видит hidden; rename/restore актуальны.
- Оба управляемых порядка hide/add, concurrent independent adds, revoke/delete после guard
  до lock подтверждены реальным PostgreSQL/HTTP без mocked-success owned modules.
- Каталожная запись коммитится во время room read; ответ использует один старый snapshot,
  следующий read видит новое состояние. Read context не разрешает write; authorize не делает touch.
- Actual API stop/start сохраняет комнату, links, horizon и доступ действующей сессии.
- Upgrade0000–0006→0007 сохраняет все11 прежних таблиц и9 исходных строк;
  повторная migration идемпотентна. Новые таблицы пусты до create.
  Upgrade probe ограничен0007, чтобы проверять именно М20 независимо от поздних миграций.
- Новые поля будущих tariff/booking consumers не зафиксированы как запрет в М20 smoke.

## Done when
S01 принят; contracts/domain/persistence/facades/private HTTP и атомарная rental-основа готовы;
C проходил с этим кодом, functional26/26 и М16 regression19/19 PASS; links/rights/rollback/restart
и generated migration подтверждены. Историческая посторонняя ошибка общей сборки не исправлялась вне scope; текущая перепроверка2026-11-02 PASS.

## Verification
Все команды выполнялись с ssh taskstree-local и cd в проверенный корень.
- make -C prog SHELL=/bin/sh db-generate name=room_descriptors — PASS;
  generated apps/api/drizzle/{0007_room_descriptors.sql,meta/0007_snapshot.json,meta/_journal.json}.
  Snapshot review: ровно3 новых таблицы,11 прежних полностью неизменны; FK только внутри places.
- make -C prog SHELL=/bin/sh check — PASS дважды; .cache/m20/{check.log,final-check.log}.
- make -C prog SHELL=/bin/sh rooms-probe stage=all — PASS26/26;
  .cache/m20/33d6efddfaf646a99d2cb72256eb0764/results.json, api-probe-final.log.
- make -C prog SHELL=/bin/sh places-probe stage=all — PASS19/19;
  .cache/m16-probe/1068ea8d092b44da9aab0ed3c92b1c5b/results.json, .cache/m20/m16-regression.log.
- После уточнения upgrade prefix и границы будущего booking выполнен make sh → node
  scripts/rooms-probe.mjs all на уже собранном API: PASS26/26;
  .cache/m20/59b572ee15924c729e6da67f37454005/results.json, current-runtime-probe.log.
- Историческая попытка rebuild2026-11-01 с параллельным media остановилась на TS2416 MediaError.kind
  (apps/api/src/modules/media/domain/media.error.ts); .cache/m20/api-probe-current.log.
  Тот исторический rebuild не заявлялся зелёным. Чужой файл не менялся; перепроверка2026-11-02 PASS.
- Owned probe DB cleanup PASS; общий db-migrate против demo не выполнялся.
- git -C prog diff --check и документальная структура/links/whitespace — PASS.
- Focused ESLint source + Chromium SVG/details/counters/JS-errors:4/4 PASS;
  .cache/m20/final-audit.json. Статический HTML проверен в Chromium, live server21380 не запущен.

## Progress
- [x] S01 — предложения1–3 приняты; ADR0026.
- [x] S02 — room domain/contracts (7 файлов с memory).
- [x] S03 — minimal rental foundation (9).
- [x] S04 — room persistence +3 generated файла (9).
- [x] S05 — facades/module wiring (8).
- [x] S05a — read-context authorization (6).
- [x] S06 — atomic mutations/equipment (8).
- [x] S07 — private read/HTTP (7); S07b bootstrap cache matcher (3).
- [x] S08 — owned probes/Make,26/26 и regression19/19 (8).
- [x] S09 — plan/status/roadmap/map/index (5).

## Проверка постановки — 2026-11-01
Goal/Scope/Constraints/Done when присутствовали. Устаревшие ссылки на Draft М12/М16
исправлены. Q1–Q5 сведены к трём предложениям: модель/private API, atomic minimal rentals,
equipment deltas/verification. После подробного объяснения владелец принял все три.
Исторический Draft scope «только документ» заменён принятым полным М20.

## Surprises & decisions
- Разрыв цикла М20→М24/М26 решён minimal rentals horizon30 по ADR0026.
- ADR комнаты перенумерован0025→0026 из-за параллельного ADR М22b; чужой ADR сохранён.
- Первый probe24/26: обнаружен no-store пропуск /rooms и лишнее ожидание no-store на
  несуществующем public URL. Private error cache policy исправлена; public проверяет404.
- Параллельно появились migration0008/media и общий TS2416; их scope/файлы не менялись.

## Changed files
Публичные module APIs/types изменяются только для реальных room operations.
- `packages/contracts/src/rooms.ts` — Room request/response schemas.
- `packages/contracts/src/index.ts` — Export room contracts.
- `apps/api/src/modules/places/domain/room.entity.ts` — Room content and equipment invariants.
- `apps/api/src/modules/places/domain/room.repository.ts` — Room persistence port.
- `apps/api/src/modules/places/domain/room.error.ts` — Room validation/not-found errors.
- `apps/api/src/modules/places/infrastructure/persistence/room.table.ts` — Owned room descriptor table.
- `apps/api/src/modules/places/infrastructure/persistence/room-equipment.table.ts` — Retained catalog ID links.
- `apps/api/src/modules/places/infrastructure/persistence/drizzle-room.repository.ts` — Context-bound persistence and batch reads.
- `apps/api/src/modules/places/infrastructure/persistence/room.mapper.ts` — Room row/entity mapping.
- `apps/api/src/modules/places/application/places.facade.ts` — Room facade DTO and methods.
- `apps/api/src/modules/places/application/default-places.facade.ts` — Room facade implementation.
- `apps/api/src/modules/places/places.module.ts` — Room repository DI binding.
- `apps/api/src/modules/places/index.ts` — Export room facade DTO.
- `apps/api/src/modules/rentals/domain/room-settings.entity.ts` — Default horizon30 foundation.
- `apps/api/src/modules/rentals/domain/room-settings.repository.ts` — Settings creation port.
- `apps/api/src/modules/rentals/application/rentals.facade.ts` — Transactional settings initialization.
- `apps/api/src/modules/rentals/application/default-rentals.facade.ts` — Initialize actual rental record.
- `apps/api/src/modules/rentals/infrastructure/persistence/room-settings.table.ts` — Owned initial rental settings.
- `apps/api/src/modules/rentals/infrastructure/persistence/drizzle-room-settings.repository.ts` — Same-context settings insert.
- `apps/api/src/modules/rentals/infrastructure/persistence/room-settings.mapper.ts` — Settings persistence mapping.
- `apps/api/src/modules/rentals/rentals.module.ts` — Settings/facade DI binding.
- `apps/api/src/modules/rentals/index.ts` — Export rentals module/facade.
- `apps/api/src/modules/operations/application/room-access.policy.ts` — Room hierarchy and access.
- `apps/api/src/modules/operations/application/room-equipment.policy.ts` — Catalog validation/private composition.
- `apps/api/src/modules/operations/application/create-room-draft.service.ts` — Atomic descriptor/settings participant calls.
- `apps/api/src/modules/operations/application/create-room.use-case.ts` — Authorized room creation.
- `apps/api/src/modules/operations/application/update-room.use-case.ts` — Authorized content changes.
- `apps/api/src/modules/operations/application/set-room-equipment.use-case.ts` — Authorized explicit equipment deltas.
- `apps/api/src/modules/operations/application/get-room-details.use-case.ts` — Single-snapshot room details.
- `apps/api/src/modules/operations/application/list-location-rooms.use-case.ts` — Paginated batch room composition.
- `apps/api/src/modules/operations/presentation/rooms.controller.ts` — Protected detail/content/equipment routes.
- `apps/api/src/modules/operations/presentation/location-rooms.controller.ts` — Protected create/list routes.
- `apps/api/src/modules/operations/operations.module.ts` — Room scenarios/controller DI wiring.
- `apps/api/src/modules/accounts/application/accounts.facade.ts` — Authorize in read/write context.
- `apps/api/src/modules/accounts/application/default-accounts.facade.ts` — Read-only session validation path.
- `apps/api/src/modules/accounts/application/validate-session.use-case.ts` — Preserve explicit writable session touch.
- `apps/api/src/modules/operations/application/places-access.policy.ts` — Reuse hierarchy checks in snapshots.
- `apps/api/src/bootstrap-app.ts` — No-store on rooms errors.
- `apps/api/drizzle/0007_room_descriptors.sql` — Generated three-table migration.
- `apps/api/drizzle/meta/0007_snapshot.json` — Generated M20 schema snapshot.
- `apps/api/drizzle/meta/_journal.json` — Generated migration journal entry.
- `scripts/rooms-fixture.mjs` — Owned fixtures/upgrade/restart support.
- `scripts/rooms-probe.mjs` — Targeted acceptance and reports.
- `scripts/rooms-equipment-cases.mjs` — Equipment retention/read scenarios.
- `scripts/rooms-security-cases.mjs` — Access/session/context scenarios.
- `scripts/rooms-concurrency-cases.mjs` — Deterministic writer/snapshot scenarios.
- `Makefile` — Docker rooms-probe command.

## Memory and outcome
Обновлены этот план, ADR0026, memory/status.md, roadmap0002, HTML map0002 и descriptions index0025.
М20 функционально завершён в принятом объёме. Следующий шаг — новое поручение владельца;
новые пакеты не запускались. Известное внешнее ограничение общей сборки указано выше.

## Публикация — 2026-11-02
Владелец поручил diff, make check, commit и GitHub push согласно prog.
Diff review: source М20 сверяется с47-path receipt; из общих файлов выбираются только М20
изменения. М17/М22b/media/исправления отдельного ревью/dependencies остаются в рабочем дереве.
Generated0007 включается с journal только до0007; поздние0008/0009 сохраняются вне коммита.
Общий untracked descriptions index0025 содержит чужие Draft и не входит в этот коммит;
его рабочая строка М20 сохранена. План/ADR/status/roadmap/map публикуются в части М20.
Повторный make -C prog SHELL=/bin/sh check PASS, .cache/m20-publish/check.log;
исторический TS2416 отсутствует. API26/26, М16 regression19/19, Chromium4/4 остаются действующими:
production source М20 не менялся. Точное подготовленное дерево проверяется отдельно тем же Make/Docker.
Никаких source/config/dependency/runtime/данных demo правок для публикации.

Точное подготовленное дерево52 файлов также прошло make check в локальном review checkout через тот же Make/Docker: .cache/m20-publish/tree-check.log. Зависимости установлены frozen-lockfile из подготовленного pnpm-lock; исходные зависимости проекта не менялись. Prepared diff-check, secret scan, old snapshot equality11/11 и отделение чужих hunks PASS (.cache/m20-publish/review.json).

Публикация выполнена: e21f28da4037e351e0e1500960bcd93e4dec80da (feat(places): add rooms with atomic rental defaults), GitHub LuckyTimes/TakeRoom main. git push и remote SHA подтверждены. В feature commit52 файла только М20; рабочие М17/М22b/media/review/Draft сохранены. Вопросов/блокеров М20 нет; следующий шаг — новое поручение владельца. Demo не обновлялось.
