# 0017. М19 — сохранённая карта локации
- Status: Done (current approved scope excludes photos B009).
- Owner: владелец проекта.
- Created: 2026-11-01; accepted: 2026-11-02.
- autonomous: true (owner explicitly requested full completion).
- Dependencies: М15/М16 и private editor М18 готовы.
- ADRs:0014,0032,0033,0035.

## Goal
Сохранить согласованный с адресом/точкой PNG с атрибуцией; повторные просмотры и non-geo saves не обращаются к провайдеру. Сбой/crash не уничтожает прежнюю согласованную запись; непривязанные файлы очищаются.

## Scope
platform/location-map, operations prepare/save/read/cleanup, places geography repository/facade, API Docker data directory и persistent compose volume; SavedMap/lazy editor view; scripts/location-editor*, Make targets, plans/status/dashboard.

## Progress
- [x] S01 — joint save/DTO/revision/provider/runtime/storage решения приняты.
- [x] S02 — Geoapify PNG800×450 zoom15 marker/attribution, dimensions/CRC/bounded decode checks, timeout/limit.
- [x] S03 — fsync file + atomic rename + fsync directory; reference/checksum persisted, pinned while transaction unresolved.
- [x] S04 — атомарный save; повторная проверка прав/revision, content-only reuse, cleanup after rollback/commit ambiguity через DB reconciliation.
- [x] S05 — пользовательские фотографии перенесены владельцем в B009; к текущему gate не относятся.
- [x] S06 — private/admin PNG read с checksum/error UI, без map engine/geocoding/provider; SHA/mtime стабильны.
- [x] S07 — live/controlled/API/browser/Storybook/visual и crash+container-recreate приёмка.

## Done when
Все критерии подтверждены: lifecycle12/12, live10/10, browser11/11, Storybook10/10; real runtime build и non-root SIGKILL/recreate PASS. Проверены отказ render/storage/commit, потеря доступа во время render, конкурентный stale save, corrupt/missing PNG, referenced/active/fresh preservation, orphan/tmp cleanup. Новый контейнер сохранил DB link, SHA и mtime при отключённом provider key; owned DB/volume удалены. Реальный PNG визуально содержит marker, улицы/русские подписи и полную атрибуцию.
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
