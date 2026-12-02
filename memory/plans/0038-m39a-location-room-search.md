# 0038. М39a — поиск локаций и доступных комнат

- Status: Done
- Owner: владелец TakeRoom
- Created: 2026-11-02
- Authority: поручение оформить Goal/Scope/Constraints/Done when и выполнить М39a полностью; ответ владельца «Да, скрывать: показывать только то, что мастер сможет забронировать».
- Execution: autonomous S01–S06 в рамках М39a. Новые вопросы только при фактической неоднозначности/блокере.
- Related: roadmap0002, ADR0011/0012/0038/0049; SRCH-01/02/05, VIS, BKG-02/03, A03/A17/A18/A20.

## Goal
Предоставить публичный backend-поиск: карточки видимых локаций с подходящими видимыми комнатами, фильтрация по городу, всем выбранным предметам оборудования и доступности всего выбранного интервала. Для авторизованного мастера исключать пересечения его существующих аренд в любых комнатах.

## Scope
Все пути ниже относительно prog/. Код организован по существующим границам модулей.
- S01: этот план; memory/decisions/0049-location-room-search.md; packages/contracts/src/location-search.ts и index.ts.
- S02: apps/api/src/modules/places/application/place-search.facade.ts; infrastructure/persistence/drizzle-place-search.facade.ts; places.module.ts; index.ts.
- S03: apps/api/src/modules/rentals/application/rental-search.facade.ts; infrastructure/persistence/drizzle-rental-search.facade.ts; rentals.module.ts; index.ts.
- S04: apps/api/src/modules/accounts/application/search-accounts.facade.ts; infrastructure/persistence/drizzle-search-accounts.facade.ts; accounts.module.ts; index.ts.
- S05: apps/api/src/modules/operations/application/location-search-source.service.ts; location-search.service.ts; location-search-projection.ts; location-search-actor.service.ts; search-locations.use-case.ts; presentation/location-search.controller.ts; operations.module.ts.
- S06: Makefile; scripts/location-search-probe.mjs; scripts/location-search-cases.mjs; scripts/location-search-fixture.mjs; scripts/location-search-dashboard.mjs; memory/plans/0002-development-plan.md, 0002-development-map.html, 0025-task-descriptions-index.md; memory/status.md.
До 8 рабочих файлов на этап плюс план/status. Артефакты: .cache/m39a/ только на local.

- Дополнение владельца «исправляй»: apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx — минимальное устранение complexity без изменения поведения; повтор общего gate разрешён, прежние3 попытки сохранены.

## Constraints
- Только taskstree-local (vladimir-CompName), /home/vladimir/Documents/TakeRoom; прямой SSH, shell=/bin/sh, login=false. Node/pnpm/сборки/проверки только Docker через Make.
- Сохранять существующие чужие media/migration/audit изменения. Не менять основную/демо БД, не сбрасывать данные; приёмка на собственной БД существующего probe harness с проверкой владения и cleanup.
- Без новых зависимостей, схем/миграций, пользовательских медиа B009, UI М40, цен/фильтра цены М39b, сортировок B004, deploy/commit/push.
- Никаких cross-schema join: каждый модуль читает только свои таблицы, operations собирает read snapshot через фасады. Пакетная загрузка вместо SQL на каждую комнату.
- Повторно использовать общий rentals.evaluate и places.evaluateVisibility; не вводить второй алгоритм доступности. Поиск ничего не резервирует; подтверждение повторно проверяет условия.
- Общий каталог без времени не заявляет доступность и сохраняет локации без комнат. При времени/оборудовании локация должна иметь хотя бы одну подходящую комнату.
- Оборудование AND, глобально скрытые элементы не участвуют в выдаче/совпадении. City по providerPlaceId; время трактуется в зоне города из сохранённых серверных данных, не из устройства.
- Порядок createdAt ASC, id ASC как текущие списки; пагинация после фильтрации, total по совпавшим локациям.
- Никаких цен, внутренних комментариев, чужих броней/персональных данных в поисковом DTO. Сессия задаёт личность мастера; query не принимает practitionerId.
- При ошибках данных/источника не выдавать доступность. Неполный/невалидный интервал отклоняется без округления.

## HTTP contract
GET /api/v1/public/locations
- query: cityId? (providerPlaceId), equipmentIds? (UUID через запятую), start? (локальный ISO YYYY-MM-DDTHH:mm:ss), durationMinutes? (по умолчанию60, положительное кратное15), offset=0, limit=20 (1..100).
- start требует cityId; start без зоны, секунды=00 и минуты на сетке15. duration без start не проверяет availability.
- result: items[] с id/name/description/holdingId/city/address/contacts/mapUrl/rooms; rooms: id/name/description/equipment/availability ('not_checked'|'available'). total — после фильтрации; interval с UTC start/end и зоной на карточке при временном поиске.
- Гость/хозяин/admin: общая доступность; действительная practitioner session: additionally rental-only conflicts. Невалидная/истёкшая сессия — публичный гостевой режим как существующие public pages; ошибки БД не скрываются.
- М39b позднее добавляет role-safe цены отдельной задачей. М38 public approved links остаются доступными существующим endpoint.

## Done when
1. C: make -C prog SHELL=/bin/sh check проходит через SSH.
2. P: make -C prog SHELL=/bin/sh location-search-probe проходит через SSH на собственной real PostgreSQL БД/API.
3. A03: опубликованная готовая локация без комнат есть без room-фильтров, отсутствует с временем/оборудованием. Hidden parents/blocked owner/draft or closed room исключены.
4. A17: min120 отсутствует для default60, появляется для120 при полном свободном окне; min45 допускает60. Без времени нет available.
5. A18: servicing до10:30 исключает10:00, допускает10:30; учитываются ручные блокировки, отменённые брони, candidate servicing, hours/исключения/horizon/15-minute grid/переход суток.
6. A20: мастер с пересечением своей аренды в другой комнате не получает результат; гость получает. Обслуживание предыдущей комнаты не блокирует следующую аренду мастера.
7. AND по оборудованию, city/timezone, стабильный порядок/pagination/total и role-safe DTO подтверждены реальным API. Приватные сведения и цены не присутствуют.
8. D: git -C prog diff --check проходит; план/status/roadmap/dashboard синхронизированы, проверка схемы выполнена. Cleanup собственной БД подтверждён. М39b/М40 не помечены готовыми.

Полная форма команд: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && <команда выше>'. Форматирование только файлов М39a через целевую Make-цель. Общий make check после кодового набора; ошибки исправляются максимум3 раза по prog.

## Milestones
- S01 — зафиксировать принятую семантику и строгие query/response contracts; gate C в интеграции S05.
- S02 — пакетный read мест/родителей/географии/equipment links, только places schema; gate C/P в S06.
- S03 — пакетные schedule/terms/booking/block snapshots без потери servicing; gate C/P в S06.
- S04 — пакетные статусы владельцев + existing session authorization; gate C/P в S06.
- S05 — operations composition, shared visibility/availability, public controller; gate C.
- S06 — real API acceptance, read-only review, owned cleanup и синхронизация памяти/схемы; gates C/P/D.

## Progress
- [x] Требования, зависимости и существующие фасады проверены; вопрос персональной доступности решён владельцем.
- [x] S01
- [x] S02
- [x] S03
- [x] S04
- [x] S05
- [x] S06 — working check4 и dashboard local/live4/4 PASS; блокер снят разрешённой правкой.

## Surprises & discoveries
- 2026-11-02: Git root — prog/, project root — родитель TakeRoom. rg на local отсутствует; используется grep.
- 2026-11-02: существующие одиночные public pages и availability не предоставляют batch search; отдельные read-фасады нужны для отсутствия N+1.

## Decision log
- 2026-11-02: новый публичный поиск с персональной доступностью мастера принят владельцем после пояснения на примере14:00–15:00.
- 2026-11-02: реализация всего М39a автономно по прямому поручению; цены и UI остаются своими пакетами.

## Outcome
М39a Done: полный backend scope реализован. API12/12 и owned cleanup PASS; scoped lint и exact-tree make check PASS. После поручения «исправляй» повторяющийся actorId вынесен в переменную LocationEditorPage без изменения поведения, рабочий make check4 PASS. Схема статически и live http://192.168.56.102:21380/ проверена4/4 PASS; М39a Готово. Backend source hashes после API-приёмки неизменны.
Цены М39b/UI М40 не запускались. Demo/main DB/commit/push не менялись. Evidence: .cache/m39a/acceptance-summary.json.

- 2026-11-02: API12/12 включая cleanup PASS (.cache/m39a/a3f2d800-aa2e-4049-b21b-320b37f3946c/results.json); первый probe исправлен только в URL сценария отмены (/cancellation). Общий check1/check2 блокировался чужим activePractitionerIds fake; исправление обнаружено перед check3.
- 2026-11-02: exact-tree HEAD535cb55 + scoped М39a make check PASS. pnpm автоматически пересогласовал shared dependency mounts; выполнен make install по текущей рабочей конфигурации, PASS/Already up to date. Манифесты/lockfile этой задачей не менялись.

- 2026-11-02: владелец разрешил устранение чужого lint-блокера и продолжение после3 проверок. check4 PASS; static/live dashboard4/4 PASS. История неуспешных попыток сохранена.

## Publication — 2026-11-02
По поручению владельца выполнены scoped diff33, working/exact make check, exact API12/cleanup и static/live dashboard4/4 PASS. Реализация опубликована в GitHub main:48ff92befa33daa70bb52de18a51179abe47ee50. Публикация не включает чужие М41a/М44/media изменения; demo/main DB не менялись. Evidence .cache/m39a/release/.
