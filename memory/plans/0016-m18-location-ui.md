# 0016. М18 — редактор локации
- Status: Done.
- Owner: владелец проекта.
- Created: 2026-11-01; accepted: 2026-11-02.
- autonomous: true (owner explicitly requested full completion).
- Dependencies: М15/М16/М17 готовы; joint map-save gate М19 принят.
- ADRs:0014,0032,0033,0035.

## Goal
Хозяин и администратор создают/редактируют локацию с выбранным адресом, корректируемой точкой, явными городом/часовой зоной, названием, описанием и пятью независимыми контактами.

## Scope
apps/web/src/features/location-editor, pages/location-editor, app/router, view-holding links; packages/contracts/location-editor и location-geography; operations editor/read/save/access, places geography foundation; scripts/location-editor*, Make targets, plans/status/dashboard.

## Progress
- [x] S01 — DTO/routes/revision/actor checks и совместный save gate согласованы.
- [x] S02 — private owner/admin API и strict contracts.
- [x] S03 — отмена/игнорирование stale search, error/pending/retry без потери ввода.
- [x] S04 — MapLibre/OSM address picker, marker drag, city/zone retention, атрибуция; lazy engine.
- [x] S05 — форма/маршруты/название/описание/пять overrides и independent inheritance, доступные labels.
- [x] S06 — первый save и смена географии атомарны с PNG М19; non-geo save без provider.
- [x] S07 — Storybook тех же UI-kit компонентов, real API/browser/live/runtime/visual acceptance.

## Done when
Все перечисленные критерии подтверждены: API lifecycle12/12 и live10/10, browser11/11, Storybook10/10, JS0. Проверены guest/foreign owner/admin, unselected address, drag без reverse, stale response, пять контактов/наследование, исправляемый ввод после отказа, явный retry без нового ID, отсутствие ложного success и static read без engine/provider. Joint save/storage gate М19 готов.
## Constraints
- Все команды/артефакты только на taskstree-local внутри /home/vladimir/Documents/TakeRoom; tooling через Docker/Make, shell=/bin/sh. Playbook не применяется.
- Server-only Geoapify key; фиксированный HTTPS endpoint, timeout30s,5MB и bounded PNG decode. Явные city/address selections привязаны к actor; drag не меняет city/zone и не вызывает reverse geocoding.
- Подготовка вне DB lock, повторные actor/access/revision/token checks и атомарный commit content+geography+map. При отказе прежняя запись доступна, retry сохраняет UUID.
- Фото/галереи исключены владельцем в B009. Public visibility/страницы — М34/М40; реальные bookings/manual blocks и полный A26 проверяются поздними пакетами. Это границы утверждённого объёма, а не незавершённая реализация М18/М19.
- Параллельные media/М24/М26/review изменения не входят в публикацию; миграции не меняются.

## Verification
- Обычный gate: make -C prog check; git -C prog diff --check.
- Exact HEAD-based tree на том же local/обычном tools service: make -C prog -f Makefile -f .cache/m18-closure/verify.mk closure-check closure-api closure-browser closure-storybook closure-storybook-probe.
- Live: тот же Makefile, closure-live; private API10/10,1 фактический PNG request в успешном запуске.
- Runtime: geography-api-runtime-build с project override .cache/m18-closure/runtime.yaml; closure-runtime-seed/crash/read/clean/remove-volume. Реальный non-root image, SIGKILL, два контейнера, один named volume и owned DB; очищены после проверки.
- Evidence: .cache/m18-closure/final-acceptance2.log, final-live-browser.log, runtime-probe2.log, runtime-final-build.log, visual.log/live-map.jpg. Exact-tree PNG: tree/.cache/m18/9eb11960-4421-4f31-895a-5f2295b60167/map.png.

## Decisions and history
- 2026-11-01: исходный Draft описывал этапы и вопросы, без запуска.
- 2026-11-02: владелец одобрил совместную реализацию М18/М19, зависимости и основу geography М24; ADR0032.
- 2026-11-02: OpenFreeMap renderer заменён по решению владельца на OSM interactive + Geoapify Static Maps; ADR0033. Предыдущие сетевые отказы и промежуточные публикации сохранены в status/ADRs.
- 2026-11-02: владелец потребовал завершить весь остаток; ADR0035 фиксирует durable storage/cleanup. М18/М19 приняты после полной private acceptance.
