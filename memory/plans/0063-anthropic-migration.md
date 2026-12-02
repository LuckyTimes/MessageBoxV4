# 0063 — Основной Anthropic kit и миграция приложения

Status: Done — requested UI migration and delivery accepted; verification boundaries retained in 0063-closeout.md.
Owner: владелец TakeRoom; координатор: Codex. Дата: 2026-11-05. ADR0057.

## Текущий пакет исполнения

Завершено в объёме UI migration/delivery. Все исполнители завершены; обязательных действий в этом объёме не осталось.

[Открыть приложение](https://licensed-downloadable-observe-swap.trycloudflare.com) · [Production Storybook](http://192.168.56.102:21477/) · [Итог и границы проверок](../verification/0063-closeout.md)

B12:583files digest816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea; check/fullbuild/StorybookPASS. K19g existingstackrestored,newweb/newURL/APP_ORIGIN,guest8viewsPASS. K19fexactattempt5rawharnessFAIL retained; required2mapcriteria acceptedbyindependentread-onlytrace review. Native/source-only/K14bSTOP3/K14dfocusboundaries сохранены, не объявленыPASS. Бизнес-правила/API/DBсхема не менялись; normalservicewrites/cleanupавторизованы; noreset/migrations/seed.

## Цель
Применить утверждённый Anthropic round4 kit и его сценарии ко всем действующим страницам TakeRoom, сохранив утверждённые функции и реальные API. Источник: artifacts/anthropic-ui-kit-2026-11-05/src и design-round4-2026-11-04/anthropic.

## Правила исполнения
План autonomous по прямому поручению владельца 2026-11-05: выполнить каждую задачу; вопросы выносить при необходимости. Одно описание — отдельный новый агент; одна реализация — другой новый агент; после результата агент завершает работу и не получает следующую задачу. Координатор принимает результат и запускает следующую зависимую задачу. Ниже пакеты работ: до запуска координатор перечисляет точные файлы (≤10) и делит большие пакеты на дочерние задачи, сохраняя зависимости. Каждая задача: Goal, Scope, Constraints, Done-when. Автор реализации и проверяющий указываются при запуске; текущие статусы не означают выполненную реализацию.
Все действия только ssh taskstree-local, cd /home/vladimir/Documents/TakeRoom, shell=/bin/sh, login=false. Каждый исполнитель проверяет hostname/pwd и читает AGENTS.md, prog/AGENTS.md, status, этот план и релевантные rules. Node/pnpm/browser только Make/Docker. Не использовать Playbook/Superpowers автоматически.
Координатор передаёт полные постоянные SSH-правила, scope и критерии, проверяет diff и evidence, обновляет этот план и граф после приёмки. Существующий dirty baseline сохранять. Без commit/push, новых dependencies и публичных API.

## Приёмка каждого исполнения
Команды из корня TakeRoom: make -C prog check; git -C prog diff --check. Для web build: make -C prog build на K19. Storybook K05: через make -C prog sh запустить установленный pnpm --filter @app/web exec storybook build с действующей конфигурацией после её проверки. Браузерные проверки только через существующий Make/Docker, точную команду и маршруты фиксировать в дочернем ТЗ после K01; не выдумывать непроверенные targets. Новые тесты только при явно запрошенном тестировании или bugfix (одна регрессия); существующие адресные проверки запускать по затронутому сценарию. Артефакты внутри prog/.cache или prog/artifacts.

## Границы
UI-композиции макета не изменяют бизнес-правила project.md. Саморегистрация, recovery/email, оплаты, отзывы, избранное, пользовательские медиа B009 и прочий backlog не становятся scope. Слоганы остаются предварительными. Mobile ширина компонента не означает запуск отложенной mobile версии продукта. Реальные данные не сбрасывать. Старый kit удалять только после проверки отсутствия потребителей и отдельного разрешённого scope.

## Задачи
### K00 — Выбор kit и план
- Status: Done
- Goal: Зафиксировать Anthropic round4 как основной kit, сохранить историю решений и построить граф.
- Scope (относительно prog/apps/web/src, если не указан иной корень): memory; rules/frontend.md
- Depends: нет
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: Выбор записан; карточки и зависимости доступны. Общие команды приёмки выше.

### K01 — Матрица сценариев
- Status: Done
- Task: [K01](0063-tasks/K01.md), отдельный автор завершён; новый исполнитель k01_implementation.
- Goal: Сопоставить каждый реальный route с макетом, компонентами kit и правилами project.md; отдельно перечислить расхождения и отсутствующие состояния.
- Scope (относительно prog/apps/web/src, если не указан иной корень): apps/web/src/app/router.tsx; artifacts/design-round4-2026-11-04/anthropic; memory/plans
- Depends: K00
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: Все routes учтены; demo-only регистрация, платежи, медиа B009 и прочий backlog не включены. Общие команды приёмки выше.

### K02 — Токены и базовые действия
- Status: Done
- Task: [K02](0063-tasks/K02.md); новый исполнитель k02_implementation.
- Goal: Перенести tokens и Button/IconButton/Badge; адаптировать CSS Modules, не импортировать artifacts в приложение.
- Scope (относительно prog/apps/web/src, если не указан иной корень): apps/web/src/app/styles; apps/web/src/shared/ui
- Depends: K01
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: Контраст/focus/disabled сохранены; приложение собирается; до 10 явно перечисленных файлов. Общие команды приёмки выше.

### K03 — Поля и выбор
- Status: Done
- Goal: Перенести TextField/SelectField/Checkbox/Switch и связать с существующими FieldError/fieldBindings.
- Scope (относительно prog/apps/web/src, если не указан иной корень): apps/web/src/shared/ui
- Depends: K02
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: Ошибки и labels доступны; controlled state и submit не изменены. Общие команды приёмки выше.

### K04 — Диалоги и обратная связь
- Status: Done
- Goal: Modal/Alert/Skeleton/EmptyState, затем отдельный пакет SegmentedControl/Pagination.
- Scope (относительно prog/apps/web/src, если не указан иной корень): apps/web/src/shared/ui
- Depends: K03
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: Escape/Tab/возврат focus, loading/empty/error/retry работают. Разбить на два исполнения при >10 файлах. Общие команды приёмки выше.

### K05 — Единый Storybook
- Status: Done
- Goal: Подключить истории к той же реализации, что приложение; сравнить 87 исходных историй; исходный proposal сохранить.
- Scope (относительно prog/apps/web/src, если не указан иной корень): apps/web/src/shared/ui; apps/web/.storybook
- Depends: K04
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: Нет второй runtime-копии компонентов; build Storybook и адресная визуальная проверка PASS. Общие команды приёмки выше.

### K06 — Каркас и вход
- Status: Done
- Goal: TopNav и RoleChooser, навигация по реальным ролям, home/login/password. Разбить по страницам.
- Scope (относительно prog/apps/web/src, если не указан иной корень): apps/web/src/app; pages/home; pages/login; pages/account; pages/password; features/auth/ui
- Depends: K05
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A01: вход и смена пароля; guest не получает private routes; нет фиктивной регистрации. Общие команды приёмки выше.

### K07 — Поиск помещений
- Status: Done
- Goal: SearchBar/FilterDialog/SpaceCard; URL фильтры, город, интервалы, возврат к результатам.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/location-search; features/location-search/ui
- Depends: K06
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A17,A18,A32: фильтры и цены совпадают с API; guest не видит цену аренды. Общие команды приёмки выше.

### K08 — Поиск мастеров
- Status: Done
- Goal: SpecialistCard и фильтры направлений/услуг/локации/времени.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/practitioner-search; features/practitioner-search/ui
- Depends: K06
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A30–A32: частичные интервалы и AND фильтры сохранены. Общие команды приёмки выше.

### K09 — Публичные страницы
- Status: Done
- Goal: Композиции выбранного дизайна; реальные контакты, связи, статическая карта; отдельная задача на страницу.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/public-holding; pages/public-location; pages/public-room; pages/public-practitioner; features/public-places/ui; features/view-practitioner/ui; features/public-associations/ui
- Depends: K07, K08
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A02–A05,A28: видимость, контакты и переходы; без демонстрационных фото как реальных данных. Общие команды приёмки выше.

### K10 — Выбор времени и подтверждение
- Status: Done
- Goal: TimeSlots/AvailabilityCalendar/BookingSummary подключить к существующим расчетам и подтверждению.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/booking; features/booking/ui; features/public-availability/ui; shared/booking-context
- Depends: K09
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A12–A22: шаг15, timezone, servicing, цена и конфликт; повторный запрос не дублирует booking. Общие команды приёмки выше.

### K11 — Брони и отмена
- Status: Done
- Goal: BookingTable, детали, причины отмены, история и ошибки.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/bookings; pages/booking-details; features/manage-bookings/ui
- Depends: K10
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A23,A33: запреты отмены и снимки истории сохранены. Общие команды приёмки выше.

### K12 — Кабинет хозяина
- Status: Done
- Goal: OwnerNavigation/LocationGroup и формы; отдельные задачи холдинг/локация/комната.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/holding; pages/holding-edit; pages/location-editor; pages/room; pages/room-editor; features/view-holding/ui; features/edit-holding/ui; features/location-editor/ui; features/location-rooms/ui; features/view-room/ui; features/room-editor/ui
- Depends: K06
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A02–A05: сохранение, validation, unsaved guard, публикация и контакты. Общие команды приёмки выше.

### K13 — Расписания и условия
- Status: Done
- Goal: Рабочие часы, исключения, min/max, тариф, горизонт; разделить по модулям.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/room-schedule; pages/location-schedules; pages/room-rental-terms; features/room-schedule/ui; features/room-rental-terms/ui
- Depends: K12
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A11–A19,A26: правила времени и цены сохранены. Общие команды приёмки выше.

### K14 — Календарь хозяина
- Status: Done
- Goal: День/неделя/месяц, блокировки и обслуживание в выбранном визуальном языке.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/owner-calendar; features/owner-calendar/ui
- Depends: K13, K11
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A19,A24–A27: room columns, блоки и обслуживание; сохранение данных. Общие команды приёмки выше.

### K15 — Профиль мастера
- Status: Done
- Goal: Формы города, услуг, цены/длительности и публикации; отдельные задачи.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/practitioner; pages/practitioner-edit; features/practitioner-editor/ui; features/practitioner-city/ui
- Depends: K06
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A08,A10,A26,A32: услуги и направления независимы; B009 не возобновлён. Общие команды приёмки выше.

### K16 — Расписание и календарь мастера
- Status: Done
- Goal: Информационный график и календарь реальных аренд как разные сценарии.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/practitioner-schedule; pages/practitioner-calendar; features/practitioner-schedule/ui; features/practitioner-calendar/ui
- Depends: K15, K11
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A11,A26,A27,A31: timezone и частичные интервалы корректны. Общие команды приёмки выше.

### K17 — Заявки и связи
- Status: Done
- Goal: Состояния заявок, причины, подтверждения, история.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/associations; features/associations/ui
- Depends: K12, K15
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A28,A29: повторная заявка, отзыв и ограничения доступности. Общие команды приёмки выше.

### K18 — Администратор
- Status: Done
- Goal: Раздельные задачи accounts/lifecycle и каждый справочник; таблицы, формы и опасные действия.
- Scope (относительно prog/apps/web/src, если не указан иной корень): pages/admin-accounts; pages/admin-practitioner; pages/admin-activities; pages/admin-services; pages/admin-equipment; features/admin-accounts/ui; features/account-lifecycle/ui; features/admin-activities/ui; features/admin-services/ui; features/admin-equipment/ui
- Depends: K06
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: A01,A06–A09: роли, обязательный город, причины и двойные подтверждения. Общие команды приёмки выше.

### K19 — Приёмка и доставка
- Status: Done
- Goal: Проверить route matrix и визуальное соответствие; адресные сценарии A01–A34; build и доставка только согласованного web объёма.
- Scope (относительно prog/apps/web/src, если не указан иной корень): apps/web; memory/verification; memory/plans
- Depends: K14, K16, K17, K18
- Constraints: общие границы выше; ≤10 точных файлов на исполнение.
- Done-when: Нет потерянных маршрутов/ошибок JS; make check/build PASS; demo данные и API/DB сохранены. Общие команды приёмки выше.

## Progress
- [x] K00 — Выбор kit и план; Done
- [x] K01 — Матрица сценариев; Done
- [x] K02 — Токены и базовые действия; Done
- [x] K03 — Поля и выбор; Done
- [x] K04 — Диалоги и обратная связь; Done
- [x] K05 — Единый Storybook; Done
- [x] K06 — Каркас и вход; Done
- [x] K07 — Поиск помещений; Done
- [x] K08 — Поиск мастеров; Done
- [x] K09 — Публичные страницы; Done
- [x] K10 — Выбор времени и подтверждение; Done
- [x] K11 — Брони и отмена; Done
- [x] K12 — Кабинет хозяина; Done
- [x] K13 — Расписания и условия; Done
- [x] K14 — Календарь хозяина; Done
- [x] K15 — Профиль мастера; Done
- [x] K16 — Расписание и календарь мастера; Done
- [x] K17 — Заявки и связи; Done
- [x] K18 — Администратор; Done
- [x] K19 — Приёмка и доставка; Done

## Discoveries
rg на local недоступен; использованы grep/find. Git-корень — prog. В репозитории уже есть чужие dirty изменения.

- K02 принят: check/build PASS, исходные стили сохранены. K03a реализует новый агент; K03b/K04a/K04b описания готовы. K05a описание в работе.

- K03a принят: TextField/Checkbox/Switch, check PASS; K03b SelectField реализует новый агент. K04a/K04b описания готовы; K05 и K06a описания готовятся отдельно.

- K03b: TypeScript PASS, ESLint refs FAIL после 3 попыток; агент завершён, счётчик сохранён. Новый агент готовит отдельное описание корректировки без повторного check. K03a принят, K04+ реализации ожидают.

## Уточнение разбиения после K01
- K03a обычные поля / K03b Select; для K03b отдельное исправление refs, предыдущие 3 отказа check сохраняются.
- K04a Modal/Alert/Skeleton/EmptyState; K04b SegmentedControl/Pagination.
- K05a 7 core / 31 story exports; K05b 6 core / 15 story exports. 12 patterns переносятся с потребителями K06–K18, каждый с историями той же production реализации. K19 обязательно сверяет все 87 исходных историй, отмечая обоснованные адаптации бизнес-правил. K05 не объявляет 87 историй готовыми.
- K06a каркас TopNav, K06b промежуточная Home, K06c login/RoleChooser, K06d account/password/logout, K06e guards/404. Каждый документ описан отдельным агентом, исполнение отдельным новым.
- K07/K08 обязаны завершить общую форму поиска Home по выбранной композиции; промежуточный embedded room search K06b не является финальной Home.

- K03b gate4: React refs исправлены, TypeScript PASS, ESLint FAIL только explicit-module-boundary-types (return type hook). Исполнитель остановлен; пользователю задан вопрос о минимальном исправлении и одном дополнительном gate. K04+ реализация ожидает; независимые описания продолжаются.

## Передача после check4
- Все запущенные агенты завершены; ни один не переиспользован для другой задачи.
- Новые отдельные описания: K03b-type (2 файла, pending explicit owner reply), K04a/K04b, K05a/K05b, K06a/K06b/K06c/K06d/K06e, K07a/K08a.
- K03b-type.md задаёт минимальный явный return type для useSelectModel. React refs ошибки устранены; прежние 4 отказа не сброшены. Только после ответа владельца новый исполнитель получает одну задачу и один gate5; затем K04a и далее по зависимостям.
- UI kit TasksTree по просьбе владельца доступен отдельным read-only Storybook preview http://192.168.56.102:21476/ (HTTP200/index200), исходники TasksTree не менялись. Это не меняет выбранный Anthropic kit TakeRoom.

- Владелец явно разрешил K03b-type и продолжение: «да испоавдяй и делай». Новый агент исправляет только return type; разрешён один общий gate5, прежние4отказа сохранены.

- K03 принят: поля и Select готовы, общий gate5 PASS после явного разрешения владельца; прошлые4отказа сохранены. K04a новый исполнитель переносит Modal/Alert/Skeleton/EmptyState. Browser приёмка всех primitives в K05.

- K04a принят: Modal/Alert/Skeleton/EmptyState, check PASS, source review завершён. K04b новый агент переносит SegmentedControl/Pagination; затем K05a/b реальные browser checks.

- K04 принят: все13core компонентов в production, check PASS. K05a новый агент подключает7компонентов/31исходную историю и выполняет browser matrix; K05b следует отдельно.

- K05a принят:7core/38stories,76views и targeted Controls/keyboard PASS; screenshot просмотрен координатором. K05b новый агент проверяет оставшиеся6core/15исходных stories.

- K05 принят:13core,46исходных core exports+16edge=62stories;124views и targeted/Controls PASS, screenshots просмотрены. K06a новый агент переносит TopNav/AppLayout.12patterns и страницы ещё в работе.

- K06a visual/navigation проверены: roles/SPAnavigation/dirtyguard/Controls PASS; initial403/503 loop доказан и в baseline. Новый K06-session исполнитель исправляет retryOnMount с одной red/green регрессией. До его приёмки K06 не Done.

- Session storm исправлен: valid RED/GREEN1/1, checkPASS,403/503/retry/401/intervalPASS. Native focus runtime не подтверждён Xvfb; unchanged option/source, открытый пункт K19, не объявлять PASS. K06b/c/d/e отдельные агенты пишут непересекающиеся исходники; общий gate/build после SOURCE_READY всех.

- K06b/c/d/e исходники и функциональные browser scenarios проверены на общей ревизии; shared check/build/session regression PASS. Обнаружен legacy CSS cascade conflict: primary color/font и page typography. Новые отдельные K06-css/K06-typography описания готовятся; visual acceptance K06 зависит от исправлений. Native focus остаётся честным ограничением K19.

- K06-css source-ready: valid RED/GREEN1/1, selector-only fix шести core CSS. K06-typography отдельный исполнитель исправляет три pageCSS; общий gate после SOURCE_READY обоих. K11b/K12c/K15b/K10e описывают новые отдельные авторы. Native focus verification остаётся в K19.

- K06 принят: core cascade/page typography исправлены, две RED/GREEN регрессии, shared check/build и targeted browser PASS; city legacy slot сохранён. K07a/K08a/K12a/K15a новые отдельные исполнители выполняют непересекающиеся scope, index передан последовательно. Общий gate после четырёх SOURCE_READY. Native window focus остаётся ограничением K19.

- K07a/K08a/K15a приняты: check2/build, browser и screenshots PASS, manifest485/485 unchanged. K12a source/app приняты; LongContent390 и итоговый aggregate NOT VERIFIED после4ошибок harness, обязательны K19. Следующий batch K07b/K12b/K12c/K15b выполняют новые агенты.

## Обязательные открытые проверки K19

- Native window focus session recovery: реальный hidden→visible не получен в Xvfb, refetchOnWindowFocus unchanged; synthetic event не считается подтверждением.
- K12a HoldingDetails LongContent при390px и итоговый JS/resource aggregate: НЕ ПРОВЕРЕНО после4разных ошибок harness; app функциональность, обычные story cases1440/390 и LongContent1440 проверены. Повтор только на финальной ревизии в K19, история не обнуляется и промежуточный PASS не заявляется.
- Финальная Home с двумя поисками обязательна K078-home; текущая K06 Home промежуточная.
- ContactValue native copy buttons и publication/schedule composition slots ещё требуют собственных пакетов; общий вид этих блоков не объявлен перенесённым.

- K07b/K12b/K12c/K15b приняты: check2/web/Storybook и scoped browser PASS, manifest494/494 unchanged, все PNG просмотрены. Batch B04: восемь новых исполнителей K07c/K08b/K12d/K12f/K12g/K12h/K15c/K15d; source этап, один общий gate затем browser двумя группами. Обязательные ограничения K19 сохранены.

- B04 завершён: check/build PASS, source508/508 unchanged; 7 browser PASS, K12d partial с открытой приёмкой K19. B05 шесть отдельных исполнителей получили GO_SOURCE.

### Дополнение открытых проверок K19 после B04
- K12d: Pending story обе ширины/final aggregate NOT VERIFIED после3 harness attempts. Address query/reset/drag переданы K12e для проверки в его собственной задаче.
- K15d: legacy Account font wrapper сохранён; реальные новые controls self/admin selected font подтверждены. Удаление wrapper/итоговая композиция проверить K19.
- K15b/c/d native unload не проверен; SPA guards проверены. K12c admin SPA target switch source-only; document navigation PASS. K12b modifier click source-only.
- ContactValue и publication slots уже мигрированы K12f/K12g; schedule остаётся K16.

- B05 check2/web/Storybook PASS, browser идёт на frozen516files. Дополнительный bounded K06f закрывает реальные shared WorkspacePage/dirty guard; исторические unused exports не переписываем.

- B05 source завершён, corrected check3/web/Storybook PASS, manifest516/516 unchanged; K12a/d/e открытые проверки K19d ждут решения владельца. B06: шесть новых реализаций Home/shared shell/public holding/rental terms/schedules.

### Открытая приёмка после B05
- K12e: одна CSS correction для mobile overflow внесена, check/build PASS; browser после STOP3 не повторялся. Остаток описан K19d.
- K12d drag/query/reset подтверждены отдельным K12e app evidence; Pending stories/aggregate по-прежнему открыты.
- K07d: функциональные app assertions и5stories PASS; app-wide final JS/resources/capture transcript не сохранён после story crash attempt2, не считать aggregate0. Композиционный final smoke K19 должен дать новое доказательство.
- 2026-11-05: владельцу задан один async вопрос о K19d additional runs K12a5/K12d4/K12e4. Ответ пока не получен; время не является разрешением.

- 2026-11-05 владелец ответил на K19d: «Да, по одному дополнительному прогону». Разрешены targeted K12a5/K12d4/K12e4 на согласованной frozen final revision, без дальнейших повторов. Предыдущая запись ожидания историческая, ответ теперь получен.

- Coordinator ordering: после K09a acceptance K09b/c/d выполняются в одной source-партии (непересекающиеся runtime UI); единственный public-places barrel передаётся K09b→K09c. Общий gate/browser после всех SOURCE_READY; K09 целиком принимается после всех и K09e.

- B06 Home и shared shell приняты, K06/K07/K08 Done; rental terms/room schedule/location list browser PASS. Публичный holding завершает browser. K19d доп. прогоны явно разрешены владельцем.

- B06 все6 задач приняты: check2/web/Storybook/browser PASS, manifest524/524 unchanged,8PNG просмотрены. B07 семь исполнителей public location/room/practitioner, geography, associations, admin list/catalogs; barrel K09b→K09c передан.

- Coordinator ordering: K10a–f после K09b/c acceptance допускаются одной непересекающейся source-партией, props/hooks/API неизменны. Shared/ui barrel только K10d. Один общий gate/build, затем каждый scoped browser. Это заменяет консервативную последовательность описаний без сокращения приёмки.

- Browser retry accounting уточнён по буквальному workflow: общий runhistory сохраняется, лимит3 — попытки исправить одну конкретную failing assertion/scenario, без повторения passed cases. Прежние явно зафиксированные STOP K12a/d/e не пересматриваются: действуют точные разрешённые K19d дополнительные runs5/4/4.

- B07/K09e приняты; K09 и K13 завершены. B08: девять отдельных исполнителей приступили к своим задачам. K19d: разрешён ровно один дополнительный прогон каждой из трёх проверок на финальной версии.

- B08: K10a/b/c/d и K17b приняты. K10f business/stories PASS; локальный CSS заголовка требует исправления после browser freeze. K10e/K18b/K18f проходят адресную приёмку.


## Coordinator ordering clarification — B09, 2026-11-05

Выполнение только после явной приёмки B08/K10 координатором. Консервативные последовательные prerequisites выше уточнены для общего source batch без изменения interfaces, hooks или API: K11a/K11b/K14a/K16a/K16b/K18c имеют независимые production paths и могут готовить source одновременно. K11c начинает stories только после K11b SOURCE_READY; K14b — после K14a SOURCE_READY с сохранением panel marker; K16c — после K16a SOURCE_READY и явного освобождения общего PractitionerSchedule.stories.js. До этого dependent source HOLD. shared/ui/index.ts принадлежит только K11a. Каждый сохраняет уже существующие изменения другого владельца и отмечает coordinated source differences отдельно от immutable invariants.

Это меняет только расписание source stage, не критерии приёмки и не разрешает объявить prerequisites Done заранее. После всех SOURCE_READY координатор выполняет один общий check/web/Storybook, фиксирует manifest; browser максимум4 одновременно, source/dist frozen. K11 acceptance затем dependent K14/K16 composition. Если обнаружен неучтённый общий source path или требуется изменение props/model/API, остановить соответствующую правку и сообщить координатору. Один агент выполняет только одну свою задачу до фактического результата.

- B08 все9 задач приняты: correctedcheck3/web/Storybook и адресные проверки PASS,563/563 unchanged. B09 source6 независимых задач;3 dependent ждут SOURCE_READY/release. Shared grid остаток K14c описывает отдельный автор.


## B09 additional verification boundary — K14b

K14b source/UI accepted with43uniquePASS (30storyviews+13routecases). Combined selected-room→grid-slot→POST remains NOT VERIFIED after3harness runs (paused query notifications, occupied slot, RBC overlay pointer interception); agent stopped, no additional run authorized. Existing K14a actual mouse geometry slot-open PASS verifies room/start/end separately; K14b create POST/default/manual form payload PASS separately. These are complementary evidence, NOT a claimed combined end-to-end PASS. K19 must retain this boundary and assess its relevance to UI-only unchanged behavior; do not silently rerun/reset counter or classify it as a demonstrated product bug. K19d owner authorization covers ONLY K12a/d/e, not this case. Shared-grid K14c read-only selection acceptance remains its already-defined scope, no block mutation replay.

- B09 correctedcheck3/web/Storybook PASS,578files;8 задач завершены, K11a адресная визуальная проверка. K14b combined slot→POST NOT VERIFIED/STOP3 сохранён. B10 K14c/K18e/K18g готовы к source после приёмки K11a.

- B09 принят: check3/web/Storybook PASS,578/578 unchanged,9PNG просмотрены; K11 Done. K14b combined slot→POST STOP3/NOT VERIFIED сохранён. B10 K14c/K18e/K18g source stage, затем общий gate и browser.

- B10: K18e53PASS/K18g32PASS приняты, K18 Done; K14c35PASS,3PNG просмотрены, K16 Done. Отдельный K14d исправляет ownerlegendcontrast4.43756; K14 ещё In progress. K19a/b/d готовы, ждут final source.

- B11 K14d contrast RED4.43756→GREEN6.36871 обе ширины принят; check/fullmakebuild/Storybook PASS,583/583 unchanged. K14 Done по UI migration; K14bcombinedSTOP3 и mobileTabfocusbaseline ограничение сохранены. K19a/b/d final acceptance на B11; K19c delivery ждёт решения по stoppedstack/newURL.

- B12 принят: check/fullmakebuild/Storybook PASS, K19e12/12mainGREEN; K19b40routes×2 composition unionPASS (68B11+12B12),4PNG просмотрены. K19a40routes/25kit/87storiesaudit завершён. K19d a5/d4PASS,e4partial; K19f attempt5 ждёт новогоразрешения. K19c draftStorybookpreview готовится; запускстека/newURL ждётрешения.

- Миграция исходников на Anthropic завершена; B12 check/fullbuild/Storybook PASS. Draft productionStorybook21477 опубликован/проверен, graph21475 обновлён. K12/K19 остаются In progress: два map cases K19f attempt5 и восстановление stoppedstack/newURL/APP_ORIGIN ждут явных ответов. Все агенты завершены, source583 frozen.

## Owner authorization — 2026-11-05 continuation

Owner replied «1 да / 2. да» to final two questions: (1) restore existing stack with new publicURL and corresponding APP_ORIGIN, including disclosed normalAPI cleanup ofunreferencedmapsolder24h; (2) one additional K12e attempt5 onlytwo remainingmapcases underK19f. Both authorized; no repeatedpermissionquestion. Preserve all historical attempts; no sixthmapattempt authorized.

- Владелец ответил «1 да / 2. да»: восстановление стека/newURL/APP_ORIGIN и одна K12e attempt5 явно разрешены. K19f новый исполнитель проверяет только2mapcases; K19g новый автор готовит адресную доставку безDBreset/миграций. B12source/dist frozen.

- Owner«1 да /2. да» выполнено для K19f однойattempt5: rawaggregateFAILextra heightpredicate сохранён; независимый review719frames подтвердил2requiredmapcriteria (resize22ms/recovery239ms), K12accepted. K19g новый исполнитель доставляетweb/restoresstack+requiredgeography/newURL/APP_ORIGIN; sourceB12frozen.

- UI migration и доставка завершены: B12 запущена на https://licensed-downloadable-observe-swap.trycloudflare.com ; Storybook21477 сохранён. K19g live8views/12assetsPASS, source583/dist210unchanged, APIimage/DBvolumespreserved. K19f2criteria приняты независимымtrace review, rawharnessFAIL сохранён; native/source-only/STOP3 ограничения не объявленыPASS.
