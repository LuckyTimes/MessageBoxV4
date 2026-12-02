# 0028. М34 — публикация, вычисляемая видимость и обычное закрытие

- Status: Done — реализация и приёмка завершены 2026-11-02.
- Owner: владелец проекта
- Created: 2026-11-02
- Related ADRs: 0011, 0012, 0017, 0022, 0026, 0028, 0030, 0035.
- Authority: поручение проверить №34 и выполнить полный объём при отсутствии вопросов; после решения выполнить весь S01–S06.
- Roadmap: 0002-development-plan.md / M34; prerequisites M16/M20/M22b/M24/M27 отмечены завершёнными.
- Execution: taskstree-local, /home/vladimir/Documents/TakeRoom; Git/package root prog.

## Проверка описания
В roadmap есть цель, зависимости и часть Done when, но нет отдельного исполняемого ExecPlan, Scope файлов и локальных Constraints.
Этот Draft дополняет постановку; реализация не начата. Модель own flags/public API ранее прямо отложены ADR0026 до М34.
Workflow §1/§8 требует вопроса при отсутствующей постановке и запрещает угадывать модель/API.

## Goal
Владелец публикует/скрывает страницы и обычно закрывает/открывает локации и комнаты; мастер публикует/скрывает профиль.
Backend вычисляет эффективную видимость из собственного состояния, родителей, аккаунта и готовности,
не раскрывает скрытый контент по прямому публичному URL, сохраняет private доступ по правам и стабильные идентификаторы.

## Scope
Все пути относительно prog/.
- apps/api/src/modules/places/: собственные состояния holding/location/room, persistence, domain visibility.spec.ts и фасады.
- apps/api/src/modules/practitioners/: собственная публикация профиля, persistence и фасад.
- apps/api/src/modules/operations/: composition готовности/account/parent, guarded mutation и safe public read controllers/use cases.
- apps/api/src/modules/accounts/ и rentals/: только необходимые публичные фасады чтения существующих account/settings/schedule данных.
- packages/contracts/src/: publication/public read DTO и exports; отдельные private/public представления.
- apps/api/drizzle/: только генератор миграций; заполненная БД и сохранность существующих данных.
- Makefile, scripts/: целевые Docker probes/API/upgrade/restart; новые targets являются частью предлагаемого плана.
- memory/plans/0028-m34-publication.md, 0002-development-plan.md, 0025-task-descriptions-index.md,
  0002-development-map.html, memory/status.md; ADR принятого решения.

## Constraints / Out of scope
- VIS-01/02/03, private account access и ADR0011/0012 обязательны; права повторно проверять в write transaction.
- Не переписывать состояния потомков при блокировке/закрытии родителя. Восстановление не публикует вручную скрытых потомков.
- Не раскрывать login email, скрытые определения справочников, rental prices гостю или другому неподходящему actor.
- Контент скрытой страницы и статичная карта недоступны публично; private доступ проверяется отдельно.
- Никаких отмен бронирований при ordinary hide/close. Lifecycle/cancel/block orchestration — М35; booking engine — М29–М31.
- Полные public web страницы/каталоги — М40/М41b; API возвращает нейтральное «Страница недоступна».
- Фото/сертификаты — B009; сохранённая карта М19 остаётся в объёме безопасного public read.
- Только SSH на local, инструменты приложения в Docker через Make. Без новых зависимостей, сброса demo, commit/push.
- Существующие многочисленные незакоммиченные изменения не перезаписывать.
- До кода прочитать code-quality/backend/contracts/database/security/testing и применимые вложенные AGENTS.
- Этапы реализации дробить до примерно10 файлов; фиксировать точные файлы перед каждым этапом.

## Предложение для решения владельца
1. Хранить published=false на каждой странице; на location/room дополнительно closed=false.
   Существующие private drafts после миграции остаются неопубликованными; заполненность сама по себе не публикует.
   Effective visibility вычисляется, не хранится; данные/readiness могут временно скрывать опубликованную страницу,
   не стирая её собственный published. Открытие/разблокировка возвращает видимость только при всех условиях.
2. Идемпотентный PUT /api/<holdings|locations|rooms|practitioners>/:id/publication с {published:boolean};
   PUT /api/<locations|rooms>/:id/closure с {closed:boolean}; повтор сохраняет тот же результат.
   Safe GET /api/public/<holdings|locations|rooms|practitioners>/:id; неизменный UUID в URL.
   Использовать фактический общий prefix приложения при реализации. Last-write-wins под существующим write-lock.
   Для missing/hidden одинаковый404 с нейтральным сообщением, без полей содержимого.
3. Publish при собственной неготовности отклонять с предметными причинами; скрытый parent/account не переписывает own flag.
   Обычное закрытие независимо от публикации; открытие не равно публикации.
   Администратор действует в пределах существующих account-access правил.
Вопрос: принять пункты1–3 или скорректировать конкретное поведение?

## Milestones
### S01. Решение и конкретизация
Принять/скорректировать предложения; ADR; подтвердить actual prefixes/DTO, фасады и доступные Make targets.
Done when: нет открытых решений модели/API; перечислены точные файлы и команды каждого подэтапа.

### S02. Domain/contracts
Реализовать state transitions и единое вычисление own/parent/account/readiness; целевой visibility.spec.ts.
Done when: make -C prog SHELL=/bin/sh test F=apps/api/src/modules/places/domain/visibility.spec.ts проходит с ненулевым числом тестов.

### S03. Persistence
Сгенерировать additive migration, обновить entity/mapper/repository; сохранить текущие данные.
Done when: целевой Docker upgrade/restart probe проходит на owned populated DB; команды закрепить S01.

### S04. Mutations
Own/admin публикация и ordinary closure с повторной проверкой прав и общим write-lock.
Done when: целевой API probe подтверждает auth/ownership/validation/idempotency/rollback и сохранность потомков.

### S05. Public reads
Безопасные DTO и effective visibility, private/public distinction, статичная карта и current visible catalog items.
Done when: API probe доказывает отсутствие утечек по прямым URL, стабильность URL после restore, role-aware prices.

### S06. Полная приёмка и фиксация
Done when: make -C prog SHELL=/bin/sh check и все целевые probes проходят; план/roadmap/index/dashboard/status согласованы.
Live dashboard проверить по принятому проектному сценарию после обновления; evidence хранить только в prog/.cache/m34/.

## Acceptance / Done when
- Holding name; location name/address/point/inherited-or-own contact; room name/schedule/tariff; practitioner name/city.
- Location без комнат и practitioner без услуг/медиа публикуются при выполненных обязательных условиях.
- Room без часов или тарифа не становится публичной/bookable; очистка часов не удаляет данные.
- Parent/account hiding исключает descendants; restore соблюдает их own flags/readiness.
- Hidden/missing public URLs дают одинаковый404 без контента, включая доступ к карте.
- Private own/admin данные доступны только по действующим правам; чужие изменения запрещены.
- Ordinary hide/close не вызывает отмен и не меняет связанные сохранённые данные.
- A03/A04/A05 проверяются в backend объёме; реальные bookings/associations и полные web сценарии поздних пакетов
  нельзя объявлять проверенными при их отсутствии. Такие зависимости явно перечислить при финальной приёмке.
- Populated upgrade/restart, targeted domain/API проверки и make check успешны.

## Progress
- [x] Описание и действующий код проверены; Draft подготовлен.
- [x] S01 — владелец подтвердил предложения ответом «da» после пояснения; полный S02–S06 разрешён.
- [x] S02 — domain/contracts; visibility8 PASS.
- [x] S03 — generated0013; populated upgrade/reconnect PASS.
- [x] S04 — guarded mutation/access/idempotency/rollback PASS.
- [x] S05 — safe public DTO/map/price/catalog visibility PASS.
- [x] S06 — общий и publication-tree make check PASS, API17/unit8, dashboard4 PASS.

## Surprises & discoveries
- 2026-11-02: rg на local отсутствует; использован grep. Git корень — prog/, не внешний TakeRoom.
- 2026-11-02: Playbook отключён проектной инструкцией; используется prog.
- 2026-11-02: в рабочем дереве чужие изменения и pending migrations; их не присваивать и не откатывать.

## Outcome
М34 Done. Исторический общий блокер устранён параллельным М28; общий и точный publication-tree check/API17/unit8 PASS.

## Execution — 2026-11-02
S02/S03: четыре entity/table/mapper (holding/location/room/practitioner-profile), room/profile repository update, PlacesFacade/DefaultPlacesFacade, PractitionersFacade/DefaultPractitionersFacade, domain visibility/spec, contracts publication/index. Generated migration только после сверки текущего journal. S04/S05: operations publication access/state/mutation/public-read/map use cases и controllers, module wiring. S06: scripts/publication-{probe,cases,fixture}.mjs, Make publication-probe/format, targeted unit/check; owned upgrade/restart входят в probe. Подэтапы: состояния places; состояние practitioner; composition/mutation; public read; probes/acceptance.

S03 уточнение: drizzle-holding.repository.ts и drizzle-location.repository.ts также входят в persistence scope: явные update списки должны сохранять новые flags. Первая API проверка обнаружила этот пропуск, исправлен без изменения прежних полей.

## Acceptance evidence — 2026-11-02
- Host/cwd: vladimir-CompName /home/vladimir/Documents/TakeRoom; всё выполнение через SSH на local.
- make -C prog SHELL=/bin/sh db-generate name=m34_publication: generated0013, ровно6 additive bool columns; прежние SQL не редактировались.
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/places/domain/visibility.spec.ts: 8/8 PASS.
- make -C prog SHELL=/bin/sh publication-probe: 17/17 PASS, .cache/m34/56d44f3a-522e-4bc0-9df8-e129f4503ee3/results.json.
- API17 включает populated upgrade/repeat/reconnect, drafts/readiness, own/parent/account states, role/private/origin guards,
  public DTO/rental prices, empty location/profile, hidden catalog restore, rollback/concurrent saves, ordinary closure,
  readiness loss/return, blocked/deleted admin access, real saved PNG visibility, app recreation, owned cleanup.
- Map provider rendering заменён deterministic PNG только на внешней границе probe; actual storage/read/SHA/HTTP используются.
  Чтения не вызывают provider; это проверка М34, не повторная приёмка провайдера М19.
- Account blocked/deleted состояния задавались только в owned test DB: М35 lifecycle orchestration сюда не переносилась.
- make -C prog SHELL=/bin/sh check сначала PASS; финальный повтор выявил14 lint errors в параллельно созданных
  apps/web/src/features/location-rooms, room-editor, view-room. Typecheck PASS. .cache/m34/final-check.log.
- make -C prog SHELL=/bin/sh publication-lint F="$(cat prog/.cache/m34/source-files.txt)": PASS,42 source files.
- Source evidence: .cache/m34/source-sha256.json. Чужой frontend не менялся.
- Existing bookings/association history: М34 не выполняет их mutations; real integration gates остаются М29–М31/М35/М37.
  Не объявлять эти поздние сценарии проверенными. Public web presentation/catalogs — М40/М41b.
- Приватные content DTO holding/location/room принимают additive optional isPublished/isClosed; публикация меняется только отдельными guarded PUT.
- Current local migration chain содержит pending чужие миграции; публикация в GitHub требует обычной сверки chain с remote.
  Эта задача не меняет прежние SQL/journal entries и не делает commit/push/deploy/demo reset.

## Source manifest
- apps/api/src/modules/operations/application/change-publication.service.ts
- apps/api/src/modules/operations/application/get-public-page.use-case.ts
- apps/api/src/modules/operations/application/get-publication.use-case.ts
- apps/api/src/modules/operations/application/public-page-composer.service.ts
- apps/api/src/modules/operations/application/public-page.error.ts
- apps/api/src/modules/operations/application/publication-access.service.ts
- apps/api/src/modules/operations/application/publication-page.ts
- apps/api/src/modules/operations/application/publication-state.service.ts
- apps/api/src/modules/operations/application/read-public-location-map.use-case.ts
- apps/api/src/modules/operations/application/set-publication.use-case.ts
- apps/api/src/modules/operations/operations.module.ts
- apps/api/src/modules/operations/presentation/public-pages.controller.ts
- apps/api/src/modules/operations/presentation/publication.controller.ts
- apps/api/src/modules/places/application/default-places.facade.ts
- apps/api/src/modules/places/application/places.facade.ts
- apps/api/src/modules/places/domain/holding.entity.ts
- apps/api/src/modules/places/domain/location.entity.ts
- apps/api/src/modules/places/domain/room.entity.ts
- apps/api/src/modules/places/domain/visibility.spec.ts
- apps/api/src/modules/places/domain/visibility.ts
- apps/api/src/modules/places/index.ts
- apps/api/src/modules/places/infrastructure/persistence/drizzle-holding.repository.ts
- apps/api/src/modules/places/infrastructure/persistence/drizzle-location.repository.ts
- apps/api/src/modules/places/infrastructure/persistence/drizzle-room.repository.ts
- apps/api/src/modules/places/infrastructure/persistence/holding.mapper.ts
- apps/api/src/modules/places/infrastructure/persistence/holding.table.ts
- apps/api/src/modules/places/infrastructure/persistence/location.mapper.ts
- apps/api/src/modules/places/infrastructure/persistence/location.table.ts
- apps/api/src/modules/places/infrastructure/persistence/room.mapper.ts
- apps/api/src/modules/places/infrastructure/persistence/room.table.ts
- apps/api/src/modules/practitioners/application/default-practitioners.facade.ts
- apps/api/src/modules/practitioners/application/practitioners.facade.ts
- apps/api/src/modules/practitioners/domain/practitioner-profile.entity.ts
- apps/api/src/modules/practitioners/infrastructure/persistence/drizzle-practitioner-profile.repository.ts
- apps/api/src/modules/practitioners/infrastructure/persistence/practitioner-profile.mapper.ts
- apps/api/src/modules/practitioners/infrastructure/persistence/practitioner-profile.table.ts
- packages/contracts/src/holdings.ts
- packages/contracts/src/index.ts
- packages/contracts/src/locations.ts
- packages/contracts/src/public-pages.ts
- packages/contracts/src/publication.ts
- packages/contracts/src/rooms.ts
- apps/api/drizzle/0013_m34_publication.sql + generated meta/0013_snapshot.json/_journal.json
- scripts/publication-{fixture,cases,catalog-cases,lifecycle-cases,probe,upgrade,dashboard}.mjs; Makefile

## Final handoff — 2026-11-02
- После первого PASS общего check выполнены3 финальных попытки: frontend lint14, frontend transient syntax,
  затем apps/api/src/modules/rentals/domain/availability.spec.ts:23–24 TS2345/TS2322 (параллельный М28).
  Остановлено по prog/AGENTS §2 и testing/workflow: дальнейших повторов и правок чужого scope нет.
- Последний лог: .cache/m34/final-check-last.log. Сама реализация М34 после успешного API17 не менялась:
  SHA256 всех42 исходных файлов подтверждён. Целевой lint42, unit8, API17/upgrade/recreation/cleanup PASS.
- Dashboard HTTP exact/SVG/aria/details/hash/counters/JS0:4 PASS; статус М34 In progress, не ложный Done.
- Следующий шаг: после исправления чужого availability.spec.ts выполнить общий make check; при PASS
  закрыть S06 и синхронизировать только статус М34/roadmap/index/dashboard/status. Реализацию заново не начинать.
- Никаких новых продуктовых вопросов. Commit/push/demo не выполнялись; выбранные владельцем требования реализованы полностью в backend scope.

## Publication — 2026-11-02
Владелец поручил diff/make check/commit/GitHub и проверку live dashboard21380.
- Working make check PASS: .cache/m34/publication/working-check.log.
- Exact publication-tree check PASS: .cache/m34/publication/final-check.log; unit8 PASS.
- Exact publication-tree API17 PASS: tree/.cache/m34/0719d3d3-cfaf-45fd-94fe-d9ae4d835ed8/results.json.
- Published base включает М28 (64a653c/56d8e47); его код и exports сохранены.
- Необходимый dependency scope: backend room schedules/terms/settings М24/М27 и их HTTP для реальной приёмки;
  без UI М21/М24/М27, пользовательских медиа и посторонних review fixes.
- Published migration: generated0012_m34_publication от published0011; включает room_schedules/settings fields
  и6 publication flags. Прежние published SQL/snapshots не менялись.
- Local working migration chain с pending media/М24/М27/старой0013 сохранён: не применять обе цепочки
  на одну БД. Перед следующей публикацией pending migrations регенерировать от нового published0012.
- Probe теперь сам создаёт .cache/m09-probe, поэтому работает на чистом checkout.
- memory/status.md и roadmap/index/dashboard обновлены; live URL проверяется перед commit.
- Commit/push разрешены текущим поручением; demo не меняется.

Live dashboard http://192.168.56.102:21380/: HTTP200/exact HTML, M34 Done SVG/aria/details, counters/plan hash, JS0 — 4/4 PASS (.cache/m34/publication/live-dashboard-check.log). memory/status.md актуализирован до Done.

Published: [66e5368](https://github.com/LuckyTimes/TakeRoom/commit/66e536839ce1eb577408ddee3e9543d30c1fab39), main; push и remote SHA подтверждены. Полный М34 Done, текущий запрос публикации выполнен. Следующий шаг — отдельное поручение владельца.
