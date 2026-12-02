# 0035. М43 — календари мастера и доступности комнаты

- Status: Done
- Owner: project owner
- Created: 2026-11-02
- autonomous: true; владелец согласовал полный объём и поручил переиспользовать М42
- Related ADRs: 0015
- Основание: запрос владельца проверить М43 по prog и выполнить полностью при отсутствии вопросов.

## Проверка исходного описания
В roadmap есть Goal и сценарии Done when (A20/A26/A27), но отсутствуют явные Scope (files/dirs), Constraints и отдельный ExecPlan. Владелец согласовал полный объём и после завершения М42 поручил обновить постановку и реализовать.

## Goal
Мастер видит свои брони всех локаций в календаре день/неделя/месяц в зоне города профиля, открывает существующие детали с временем локации и выбирает доступный интервал комнаты через общий механизм availability и существующий процесс подтверждения М30.

## Scope — предлагается
Все пути ниже относительно prog/.
- apps/api/src/modules/operations/{application,presentation}/, operations.module.ts: приватные use cases/controllers и координация фасадов без cross-schema reads.
- apps/api/src/modules/rentals/**: ограниченные диапазоном приватные чтения календаря собственных броней и занятости доступной комнаты, серверное скрытие чужих данных; использование существующих правил доступа и availability.
- packages/contracts/src/: конкретные calendar request/response contracts и экспорты; точные HTTP routes/DTO оформить отдельным ADR перед реализацией.
- apps/web/src/shared/: общий адаптер React Big Calendar и явной зоны по ADR0015, без глобального переключения зоны.
- apps/web/src/features/ и pages/: календарь мастера, календарь комнаты, переходы в существующие детали/подтверждение; app/: маршруты и навигация.
- scripts/, Makefile: адресная API/browser/Storybook приёмка на Docker без новых зависимостей.
- memory/plans/, memory/status.md, memory/decisions/: план, решение API, статус, индекс и схема выполнения.

## Constraints
- Только taskstree-local через SSH, cwd /home/vladimir/Documents/TakeRoom; приложение и проверки в Docker через Make.
- Существующие React Big Calendar 1.20.0 + Luxon 3.7.2; реальные instants, явная зона localizer, step15/timeslots4, showMultiDayTimes; не менять глобальную зону.
- Desktop/Russian; существующий TasksTree UI-kit; без drag-reschedule, новых библиотек, платных интеграций, миграций и изменения схемы БД.
- Собственные детали доступны после закрытия комнаты/блокировки хозяина; доступ самого заблокированного мастера подчиняется существующей авторизации.
- Чужая занятость только busy: без идентификаторов брони, личности, контактов и внутренних комментариев; фильтрация на сервере.
- Servicing блокирует комнату, но не аренду мастера в другой комнате после конца его аренды; использовать общий availability, не дублировать бизнес-правила.
- Не включать owner calendar М42, admin screens М44, публичный каталог М40, информационное расписание М25, deferred features.
- Сохранить чужие изменения; не обновлять demo, не сбрасывать данные, не делать commit/push.

## Done when
- make -C prog check PASS.
- Адресная API/browser приёмка: день/неделя/месяц, брони разных локаций, переход через полночь, профильная зона отличается от браузера/локации.
- A20: обслуживание первой комнаты не блокирует мастера во второй; пересечение аренды запрещено.
- A26: смена города профиля меняет отображение без изменения instant; детали дополнительно показывают время локации.
- Части A27 для мастера/комнаты: единый календарь, локация/комната/start/end/duration; чужие события только busy. Owner часть A27 остаётся М42.
- Закрытие комнаты/блокировка хозяина сохраняет доступ мастера к своим деталям; неавторизованный/чужой доступ не раскрывает данные.
- Календарный выбор проходит существующее подтверждение с актуальной серверной проверкой; нет обхода horizon/часов/занятости/ценового подтверждения.
- Storybook использует тот же адаптер/UI; проверены loading/empty/error/retry и отсутствие JS errors.
- Все owned fixtures очищены; финальные evidence и source hashes сохранены внутри проекта; план и схема отражают фактическую приёмку.

## Milestones
### S01 — контракт и интеграционный план
Определить точные файлы/приватные routes/DTO, оформить ADR; проверить существующие read ports и границы доступа. Done when: API согласован, mapping всех acceptance cases зафиксирован.
### S02 — серверные чтения
Реализовать принятый контракт через существующие rentals/availability. Done when: check и адресные проверки прав/редакции/диапазона PASS.
### S03 — UI и календарный адаптер
Общий адаптер и обе страницы, интеграция деталей/подтверждения. Done when: check, Storybook и browser сценарии PASS.
### S04 — полная приёмка и закрытие
A20/A26/профильная часть A27, lifecycle, privacy, cleanup, scoped diff, evidence и обновление документов. Done when: все критерии выше подтверждены; М43 Done.

Точные Make targets адресной приёмки определить после проверки существующих runners в S01; не выдавать проектируемые команды за выполненные.

## Progress
- [x] Проверено исходное описание и наличие зависимостей в roadmap.
- [x] Согласована недостающая постановка.
- [x] S01
- [x] S02
- [x] S03
- [x] S04

## Questions
Нет. Полный объём принят; endpoints и DTO зафиксированы в ADR0047 в рамках разрешённых серверных чтений.

## Анализ переиспользования М42
М42 опубликована 1d1fa09. Общие calendar-time.ts (explicit-zone localizer/range/wall-time), use-calendar-selection.ts (URL date/view), grid и date/view controls переносятся в shared/calendar. OwnerCalendarGrid остаётся тонким адаптером ресурсов/событий; owner-only actions/комментарии остаются в owner-calendar. Оба экрана используют единый CSS и TasksTree kit. Допускаются необходимые изменения owner-calendar для извлечения общего кода, без изменения поведения.
OwnerCalendarFacade повторно читает фактическую занятость комнаты; отдельный use case проверяет видимость/роль и выдаёт только start/end/Занято. Личный календарь читает собственные bookings по accountId, включая отменённые с явной пометкой, без обслуживания. Смена зоны не изменяет instants. Приватный endpoint не принимает accountId извне.
Приёмка использует owned bookingFixture, dynamic-port Vite proxy и Playwright/Storybook шаблоны М42. После извлечения shared запускается owner-calendar-probe и owner-calendar-storybook как регрессия. Точные новые команды: make -C prog practitioner-calendar-probe; make -C prog practitioner-calendar-storybook.

## Дополнение Scope по конкретным файлам
shared/calendar/{calendar-time.ts,use-calendar-selection.ts,CalendarGrid.tsx,CalendarNavigation.tsx,Calendar.module.css,index.ts}; owner-calendar/model и ui импорты/адаптеры; features/practitioner-calendar/**, pages/practitioner-calendar/**; pages/account/AccountPage.tsx, pages/booking/ui/BookingPage.tsx; features/booking/{ui/BookingForm.tsx,model/use-booking.ts}; app/router.tsx. API: practitioner-calendar.facade.ts + Drizzle adapter, get-practitioner-calendar/get-room-calendar.use-case.ts, practitioner-calendar.controller.ts, module wiring и exports. Contracts: practitioner-calendar.ts/index.ts. Scripts: practitioner-calendar-{probe,cases,browser,browser-cases,storybook}.mjs.

## Outcome
М43 выполнена полностью. Анализ reuse М42 и переписанная постановка реализованы. Working и exact-tree make check PASS; М43 API/browser17 PASS, М42 regression17 PASS, М30 regression19 PASS; Storybook М43 7 и М42 8 + JS0 PASS. Owned cleanup PASS. Демо/основная БД/зависимости/commit/push не менялись; чужой overlay сохранён.


## Проверки в ходе реализации
- working check-3 PASS; API/browser16 и owned cleanup PASS; Storybook7 + JS0 PASS.
- После извлечения общей основы М42: exact-tree API/browser17 PASS, working Storybook8+JS0 PASS.
- Финальный общий gate временно пересёкся с реализацией М38: ошибки типов, затем lint в association UI; эти файлы не исправлялись в М43. Проверяется точное дерево published cc5a93a + М43 в .cache/m43/verification/tree на local. Это обычный каталог проверки исходников внутри проекта, tooling в существующем Docker tools.
- Browser slot selection: обычный локатор перекрыт слоем rbc-events-container; реальный клик мышью по координатам видимой пустой ячейки подтвердил штатный onSelectSlot и М30 quote/confirm.
- Визуальная проверка: unified day/week/month controls/grid/styles, busy-only room и собственные имена/время; ссылки под событиями вынесены на отдельную строку.
- Выбор из URL валидируется контрактом и 15-минутной сеткой без округления секунд; добавлена адресная browser-проверка.


## Финальная приёмка
2026-11-02: общий рабочий check после исправлений М38 её исполнителем PASS; М43 working API/browser17 PASS.
Exact-tree на cc5a93a: check, М43 API/browser17, М42 regression17, М30 regression19 PASS; хеши исходников без drift.
Working/candidate различаются только параллельными дополнениями associations/media в пяти integration files; diff проверен, М43 wiring не потерян.
Evidence: .cache/m43/acceptance-summary.json, source-hashes.json, verification/manifest.json, integration-overlay.diff.
Финальная проверка схемы фиксируется в .cache/m43/dashboard*.log.

### Команды
Все команды через SSH taskstree-local из /home/vladimir/Documents/TakeRoom.
- make -C prog check
- make -C prog practitioner-calendar-probe
- make -C prog practitioner-calendar-storybook
- make -C prog owner-calendar-storybook
- make -C prog check RUN="docker compose run --rm --workdir /workspace/.cache/m43/verification/tree tools"
- make -C prog practitioner-calendar-probe RUN="docker compose run --rm --workdir /workspace/.cache/m43/verification/tree tools"
- make -C prog owner-calendar-probe RUN="docker compose run --rm --workdir /workspace/.cache/m43/verification/tree tools"
- make -C prog booking-ui-probe RUN="docker compose run --rm --workdir /workspace/.cache/m43/verification/tree tools"

- Финал: dashboard static4/4 PASS, SVG/aria/details/hash/counters/JS0; live21380 connection refused (сервер не запущен), отдельно не запускался. Файл схемы обновлён; это не блокер приёмки приложения. Scoped diff --check и финальный source review PASS.


## Публикация
2026-11-02: владелец разрешил diff/make check/commit/GitHub. Готовится scoped публикация М43; М38/media исключаются.
Уточнение live: прежний отказ относился только к 127.0.0.1:21380. Сервер привязан к 192.168.56.102:21380; указанный владельцем URL проверен, HTTP exact/SVG aria/details/hash/counters/JS0 — 4/4 PASS. Схема М43 Готово.

2026-11-02: реализация опубликована commit 30668152ef43410a23a740fa719b223c99d2ccbb в GitHub main; remote SHA и проверенное дерево подтверждены. Scoped52 files; fresh working/exact make check и live192.168.56.102:21380 4/4 PASS. Приёмка API/browser17, М42 regression17/М30 regression19, Storybook7+8/JS0 и cleanup сохранена. Финальная запись публикации сохраняется отдельным служебным коммитом; исходные executable modes Makefile/status/contracts index сохраняются.
