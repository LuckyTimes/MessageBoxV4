# 0039. M39b — цены в поиске комнат

- Status: Done
- Owner: владелец TakeRoom
- Created: 2026-11-02
- Authority: поручение оформить Goal/Scope/Constraints/Done when и выполнить M39b полностью, если нет вопросов.
- Execution: после решения вопроса ниже — autonomous S01–S04, без промежуточных согласований этапов.
- Related: roadmap0002 M39b; завершённая M39a (plan0038, ADR0049-location-room-search); SRCH-03, RENT-02, A16/A17/A32.

## Goal
Авторизованный мастер получает арендные цены комнат в существующем поиске локаций: стоимость выбранной длительности, включительный фильтр стоимости и минимальную стоимость среди подходящих комнат каждой локации. Без даты часовая цена является справочной и не обещает возможность часовой аренды. Гости, хозяева и администраторы в публичном поиске не получают арендные цены; управление тарифами и публичные цены услуг мастеров сохраняют свои правила.

## Scope
Пути относительно prog/. Точные необходимые файлы сгруппированы по этапам, до десяти файлов на этап.
- S01 — packages/contracts/src/location-search.ts; memory/decisions/0050-location-search-prices.md: согласованный дополнительный HTTP-контракт и политика доступа.
- S02 — apps/api/src/modules/rentals/application/rental-search.facade.ts; infrastructure/persistence/drizzle-rental-search.facade.ts; domain/rental-terms.ts только при необходимости минимального переиспользования существующего расчёта. Расчёт остаётся внутри rentals, без копирования money-алгоритма в operations.
- S03 — apps/api/src/modules/operations/application/location-search.service.ts, location-search-projection.ts, search-locations.use-case.ts; при необходимости новый location-search-price.ts в том же application. Существующий LocationSearchActorService определяет действительную practitioner session; отдельной пользовательской identity в query нет.
- S04 — scripts/location-search-cases.mjs, location-search-fixture.mjs, location-search-probe.mjs, location-search-dashboard.mjs, при необходимости отдельный scripts/location-search-price-cases.mjs; Makefile для адресного format/probe; memory/plans/0002-development-plan.md, 0002-development-map.html, 0025-task-descriptions-index.md, этот план и memory/status.md.
- Evidence: .cache/m39b/ на local. Существующая приёмка M39a сохраняется и адаптируется только там, где M39b намеренно добавляет цены для мастера.

## Constraints
- Все проектные операции только прямым SSH на taskstree-local, начиная с cd -- /home/vladimir/Documents/TakeRoom. Проверены hostname=vladimir-CompName и pwd=/home/vladimir/Documents/TakeRoom.
- shell=/bin/sh, login=false; Node/pnpm и проверки только Docker через Make. Playbook не применяется по project-root AGENTS.md.
- Без новых зависимостей, таблиц/миграций, изменения demo/main DB, сброса данных, запуска M40 UI, commit/push/deploy.
- Сохранить существующие чужие media/migration/audit изменения. Не исправлять посторонние дефекты.
- Переиспользовать RentalTerms.priceForDuration с целочисленным расчётом и единственным half-up округлением итоговой суммы; не считать через floating point. Деньги в API — строка целого количества копеек и RUB, как текущий booking quote.
- Не менять availability/visibility/личные пересечения М39a, equipment AND, порядок createdAt/id, временные зоны и пагинацию. Фильтрация по цене до подсчёта total и pagination.
- Цена «от» считается только среди комнат, прошедших все активные room-фильтры, включая цену и полный временной интервал. Если активен ценовой фильтр, локация без подходящих комнат исключается.
- Без room-фильтров локация без комнат остаётся в общем каталоге и не получает выдуманную цену. Без start availability остаётся not_checked; min/max длительности не превращают справочную цену в проверенную доступность.
- Цены, тарифы, price-bound side channels не раскрываются гостю. Сервисные цены мастеров и private owner/admin API не меняются.

## Accepted HTTP contract
Расширяется только GET /api/v1/public/locations.
- Дополнительные optional query: minTotalMinor, maxTotalMinor — неотрицательные целые десятичные строки копеек; минимум не больше максимума. Сравнение по итоговой округлённой стоимости query.durationMinutes (по умолчанию60), обе границы включены. Максимум30 цифр, как в BookingConfirmationRequest.
- Для practitioner room получает optional rentalPrice: { totalMinor: string, hourlyReferenceMinor: string, currency: 'RUB', durationMinutes: number }. totalMinor относится к выбранной длительности, hourlyReferenceMinor всегда к60 минутам. Эти величины справочные при interval=null.
- Location получает optional rentalPrice: { fromTotalMinor: string, hourlyReferenceFromMinor: string, currency: 'RUB', durationMinutes: number }, минимумы по matching rooms. При отсутствии комнат поле отсутствует.
- Для остальных ролей/отсутствующей, истёкшей, заблокированной сессии ценовые поля полностью отсутствуют, а не равны null/0.
- Согласованная защита: любая переданная ценовая граница без действительной practitioner session возвращает403, даже если город неизвестен/выдача пуста. Запрос без цены остаётся обычным публичным поиском. Фильтр нельзя применять скрыто: иначе выдача становится oracle стоимости.
- Новых endpoints и изменений booking quote/confirm нет.

## Approval — resolved
Расширение публичного контракта и отказ403 приняты владельцем.
Основание необходимости: prog/AGENTS.md §2 требует explicit approval на public API changes; rules/workflow.md §8 запрещает угадывать API shape и security behavior. SRCH-03 задаёт роли, но не поведение вручную переданного запрещённого фильтра.
2026-11-02: владелец ответил «ок» после пояснения запрета поиска по цене для гостя. Контракт и403 приняты; autonomous S01–S04 начаты.

## Done when
1. make -C prog SHELL=/bin/sh check → PASS.
2. make -C prog SHELL=/bin/sh location-search-probe → PASS на собственной real PostgreSQL БД с existing harness, без main/demo DB; owned cleanup подтверждён. Evidence помещается в .cache/m39b/.
3. A16: 1000руб/60мин →500руб/30мин и1500руб/90мин; 1001руб/120мин →125.13руб/15мин. Поиск использует тот же округлённый total, что booking quote; границы сравниваются после итогового округления.
4. A17: min120 не соответствует default60 временному поиску, но без даты видна справочная часовая цена и not_checked; выбранная duration сохраняет свою стоимость без ложного утверждения доступности.
5. A32: min/max включительны; одна граница, ноль, равные границы и отсутствие совпадений корректны. Дешёвая комната, не прошедшая equipment/visibility/availability/price, не влияет на from; duration меняет total и результат фильтра. total/pagination учитывают ценовую фильтрацию.
6. Ролевые API-проверки: practitioner видит цены; guest/owner/admin/invalid/expired/blocked session не получают цен или тарифов, а попытка фильтра следует согласованной политике403. Прямые query identity flags не дают доступ. Публичные цены услуг мастеров сохраняются.
7. Сохранены сценарии M39a: пустые локации общего каталога, интервалы/servicing/персональные конфликты, AND, visibility, стабильный порядок.
8. git -C prog diff --check → PASS; read-only review итогового scope. План/status/roadmap/index/dashboard синхронизированы; make -C prog SHELL=/bin/sh location-search-dashboard url=http://192.168.56.102:21380/ подтверждает M39b Готово после функциональной приёмки (dashboard script обновляется для M39b).
Все команды выполняются в форме ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && <команда>'.

## Milestones
- S01: согласовать и зафиксировать additive контракт/ADR; gate в общем check S03.
- S02: предоставить search price projection из rentals с повторным использованием существующего money-calculation; без N+1.
- S03: роль, matching/filter/minimum и pagination в operations; gate make check.
- S04: адресная API-приёмка A16/A17/A32 и M39a, privacy, cleanup, review, память/схема; gates check/probe/dashboard/diff.

## Progress
- [x] Проверены SSH host/cwd, применимые инструкции, roadmap/brief, завершённая M39a, существующие search contracts и money calculation.
- [x] Подготовлены Goal/Scope/Constraints/Done when и полный autonomous план.
- [x] Подтверждён предложенный публичный контракт и403.
- [x] S01
- [x] S02
- [x] S03
- [x] S04 — API19+cleanup, money87, practitioner API10+cleanup, scoped lint и общий check4 PASS; схема синхронизирована, live dashboard21380 4/4 PASS.

## Surprises & discoveries
- 2026-11-02: check1/2/3 не прошли из-за параллельного M41b: missing UI, затем lint9, затем script no-undef3. Владелец разрешил продолжение «продолжай даю добро». M41b исполнитель исправил ошибки; check4 разрешён, счётчик сохранён.
- rg на local отсутствует; адресный поиск через grep.
- Рабочий Git root — prog/; есть чужие незавершённые изменения, не тронуты.
- M39a intentionally price-free; добавление цен требует изменения существующей проверки роли, не ослабления защиты гостя.

## Outcome
M39b реализована полностью: согласованный public search price contract, practitioner-only projection/filter и403, inclusive total bounds и from по matching rooms. Общая half-up формула сохранена; hourly reference не нарушает booking min/max.
API19+cleanup, money87, practitioner API10+cleanup (service price остаётся публичной), scoped lint и make check4 PASS. Первые3 общих FAIL относились только к параллельному M41b; владелец разрешил продолжение, чужие ошибки исправил её исполнитель.
Source hashes11 unchanged после приёмки. План/ADR0050/status/roadmap/index/dashboard синхронизированы; live-проверка схемы4/4 PASS записана в .cache/m39b/dashboard-done.log. Evidence: .cache/m39b/acceptance-summary.json.
Main/demo DB, чужие правки, commit/push/deploy не менялись; M40 отдельно. Открытых вопросов нет.

## Publication — 2026-11-02
По поручению владельца diff/check/commit/GitHub выполнены. Implementation main:ef14bf76f4974ab53164bafdc46c368725d25108. Scoped19 files; working/exact make check, exact API19+cleanup, static/live dashboard21380 4/4 PASS. При коммите1267 рабочих файлов сохранены; main/demo DB и чужой overlay не менялись. Evidence .cache/m39b/release/. Первый exact API запуск остановился до setup из-за root-owned каталога отчётов; путь исправлен без изменения кода, повтор PASS.
