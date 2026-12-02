# M45 — интегральная приёмка, 2026-11-02

План: [0041](../plans/0041-m45-integral-acceptance.md). Текущий рабочий код, а не только HEAD; чужие изменения сохраняются. Все запуски на taskstree-local/vladimir-CompName, /home/vladimir/Documents/TakeRoom/prog, инструменты в Docker через Make. Исторические PASS не перенесены автоматически.

## Gates
- `make -C prog SHELL=/bin/sh check`: PASS, `.cache/m45/check.log`.
- `make -C prog SHELL=/bin/sh build`: PASS, `.cache/m45/build.log`; предупреждение Vite о chunks >500kB не является ошибкой.
- API/browser: существующие probes через `make -C prog SHELL=/bin/sh sh`; точные argv и exit codes записаны в .cache/m45/final/run-probes.sh и *.exit. Логи `.cache/m45/<group>.log`, `.exit`.

## Матрица A01–A33
Итоговая матрица: все A01–A33 PASS. Текущие результаты — .cache/m45/final/acceptance-summary.json; точные argv — run-probes.sh в том же каталоге.

| ID | Предмет | Проверки/группы | Итог |
|---|---|---|---|
| A01 | Создание, обязательные имя/город, login/password, гость | auth-http, admin-accounts, admin-browser, public-places | PASS |
| A02 | Иерархия, contacts inheritance, ввод адреса/карта без повторных provider calls | public-places; отдельно editor/static-map | PASS |
| A03 | Публикация без комнат/услуг, draft без часов | public-places, practitioners, publication | PASS |
| A04 | Block/unblock сохраняет собственные состояния комнат/брони | lifecycle, lifecycle-browser | PASS |
| A05 | Closure/hide, unavailable, double-confirm cancel future only | lifecycle, lifecycle-browser, public-places | PASS |
| A06 | Block practitioner: future/in-progress cancellation/history | lifecycle, admin-screens | PASS |
| A07 | Delete guards, associations, reasons, email reuse, immutable role | associations, admin-accounts, lifecycle, admin-screens | PASS |
| A08 | Независимость services/activities и сохранение values при hide | practitioners, catalogs, compound A08 | PASS |
| A09 | Hide/reactivate/rename equipment and services | catalogs; отдельно room equipment | PASS |
| A10 | Optional price/duration, 25/50 minutes | practitioners; отдельно profile rules | PASS |
| A11 | Weekly/date replacement для комнаты и мастера | room-schedules, practitioner-schedules | PASS |
| A12 | Overnight operation и continuous booking | booking-ui; отдельно availability rules | PASS |
| A13 | Min45/grid15, reject без rounding | rental-terms, booking-guards; availability rules | PASS |
| A14 | Earliest next boundary; смежные брони | availability rules, booking-concurrency | PASS |
| A15 | Horizon/end-midnight | availability rules | PASS |
| A16 | Proportional price/half-up/minimum | rental-terms, location-search; money rules | PASS |
| A17 | Default60/min120, min45 и hourly reference | public-places, location-search | PASS |
| A18 | Servicing исключает интервал во всех каналах | location-search, servicing, owner-calendar, booking-ui | PASS |
| A19 | Snapshot/default, shortening future/current/ended, closing | servicing | PASS |
| A20 | Личная занятость без servicing другого помещения | booking-concurrency, practitioner-calendar, location-search | PASS |
| A21 | Concurrent confirm/lifecycle, идемпотентность | booking-concurrency, booking-retry, lifecycle-races | PASS |
| A22 | Changed price -> explicit reconfirm; immutable accepted total | booking-retry, booking-ui, booking-storage | PASS |
| A23 | Cancel boundaries/role/reason/history | cancellation, admin-screens, lifecycle | PASS |
| A24 | Overlapping blocks, booked room, ended immutable, past rejected | manual-blocks, owner-calendar | PASS |
| A25 | Blocks outside hours/horizon/overnight, no rental min/max | manual-blocks, owner-calendar | PASS |
| A26 | City/timezone changes preserve instants/local hours | room-schedules, practitioner-schedules, practitioner-calendar, booking-storage, compound A26 | PASS |
| A27 | Day/week/month, room columns, combined/private busy-only | owner-calendar, practitioner-calendar | PASS |
| A28 | Apply/reject/reapply/revoke/withdraw reason/history | associations, associations-ui | PASS |
| A29 | Hidden/blocked pause processing without deleting pending | associations, associations-ui | PASS |
| A30 | City vs selected-location precedence | practitioners, practitioner-search | PASS |
| A31 | Partial overlap/breaks/no schedule/bookings independent | practitioners, practitioner-search | PASS |
| A32 | AND/explicit activity, price bounds/matching cheapest/no guest rental prices | public-places, practitioners, location-search, practitioner-search | PASS |
| A33 | Booking name/address snapshot and current contacts | booking-storage, booking-ui, booking-retry | PASS |

## Исходная инвентаризация (до выполнения)
Read-only SQL transaction через tools container: `.cache/m45/demo-inventory.json` и `.log`.
- accounts: 1 active admin; хозяев 0, мастеров 0.
- holdings/locations/rooms/profiles/room schedules/rental settings/bookings/manual blocks: 0.
- associations schema в инвентаризации отсутствует.
- Следовательно, DEL-03/M45 набор (2 хозяина, несколько площадок/комнат, 3 мастера, окна/брони/блоки/заявки) НЕ готов. Очищаемые probe fixtures не являются демоданными.
- Runtime: api/web dev-e93ef11, read-only inventory не меняет DB. Автоматический reset, запуск M46 и подмена админской сессии не выполнялись.

## Дефекты и ограничения
- D45-01: постоянный демонстрационный набор отсутствует; актуальность runtime/schema требует проверки перед заполнением через готовые формы. Не считать исправленным тестовыми fixtures.
- Известное до M45 ограничение synthetic upgrade M31 проверяется отдельно от browser acceptance; старую ошибку не переносить как новую без воспроизведения.

## Итог
M45 Done. Все A01–A33 приняты, постоянный демонабор заполнен.

## Итоговые доказательства
- Финальные check/build PASS: `.cache/m45/final/check.log`, `build.log`; demo-build/demo-up PASS: runtime-build.log/runtime-up.log. Миграции применены штатным guard без reset: 16 → 17 canonical entries.
- 487 проверок сценариев PASS, 0 оставшихся FAIL; 160 targeted domain tests PASS. Ранние ошибки и superseded runs сохранены в acceptance-summary.json, не скрыты.
- `.cache/m45/final/compound.mjs`: A08 — услуга с двумя видами деятельности сохраняет цену/длительность при удалении связей, hide/reactivate; A26 — изменение города через API сохраняет instants броней/блоков, servicing/snapshots и локальные часы.
- Cleanup: 33 owned database runs и 6 tracked maps; оставшихся собственных тестовых БД/карт нет.
- Точные команды probe-групп: `.cache/m45/final/run-probes.sh`, запуск через `make -C prog SHELL=/bin/sh sh` со stdin этого файла. Дополнительные compound.mjs, verify-demo.mjs и summarize.mjs запускались тем же target.
- Domain: `make -C prog SHELL=/bin/sh test F="apps/api/src/modules/rentals/domain/rental-terms.spec.ts apps/api/src/modules/rentals/domain/availability.spec.ts apps/api/src/modules/rentals/domain/availability-occupancy.spec.ts apps/api/src/modules/rentals/application/check-availability.spec.ts"`.


## Финальные запуски после согласования истории

Все команды выполнены через SSH с cd в TakeRoom. Driver: `make -C prog SHELL=/bin/sh sh < prog/.cache/m45/final/run-probes.sh`; точные argv сохранены в driver. Остальные команды и scripts перечислены в плане.

| Группа | Результат | PASS checks | Evidence |
|---|---|---:|---|
| admin-accounts | PASS | 19 | .cache/m45/final/admin-accounts.log |
| admin-browser | PASS | 13 | .cache/m45/final/admin-browser.log |
| admin-screens | PASS | 14 | .cache/m45/final/admin-screens.log |
| associations-ui | PASS | 15 | .cache/m45/final/associations-ui.log |
| associations | PASS | 33 | .cache/m45/final/associations.log |
| auth-http | PASS | 23 | .cache/m45/final/auth-http.log |
| availability-money | PASS | — | .cache/m45/final/availability-money.log |
| booking-concurrency | PASS | 6 | .cache/m45/final/booking-concurrency.log |
| booking-guards | PASS | 5 | .cache/m45/final/booking-guards.log |
| booking-retry | PASS | 8 | .cache/m45/final/booking-retry.log |
| booking-storage | PASS | 4 | .cache/m45/final/booking-storage.log |
| booking-ui | PASS | 19 | .cache/m45/final/booking-ui.log |
| build | PASS | — | .cache/m45/final/build.log |
| cancellation | PASS | 20 | .cache/m45/final/cancellation.log |
| catalogs | PASS | 15 | .cache/m45/final/catalogs.log |
| check | PASS | — | .cache/m45/final/check.log |
| compound | PASS | 3 | .cache/m45/final/compound.log |
| demo-verification-2 | PASS | — | .cache/m45/final/demo-verification-2.log |
| lifecycle-browser | PASS | 7 | .cache/m45/final/lifecycle-browser.log |
| lifecycle-races | PASS | 19 | .cache/m45/final/lifecycle-races.log |
| lifecycle | PASS | 11 | .cache/m45/final/lifecycle.log |
| location-editor-browser | PASS | 11 | .cache/m45/final/location-editor-browser.log |
| location-editor | PASS | 10 | .cache/m45/final/location-editor.log |
| location-search | PASS | 20 | .cache/m45/final/location-search.log |
| manual-blocks | PASS | 24 | .cache/m45/final/manual-blocks.log |
| map-lifecycle | PASS | 12 | .cache/m45/final/map-lifecycle.log |
| owner-calendar | PASS | 17 | .cache/m45/final/owner-calendar.log |
| practitioner-calendar | PASS | 17 | .cache/m45/final/practitioner-calendar.log |
| practitioner-schedules | PASS | 15 | .cache/m45/final/practitioner-schedules.log |
| practitioner-search | PASS | 11 | .cache/m45/final/practitioner-search.log |
| practitioners | PASS | 13 | .cache/m45/final/practitioners.log |
| public-places | PASS | 13 | .cache/m45/final/public-places.log |
| publication | PASS | 17 | .cache/m45/final/publication.log |
| rental-terms | PASS | 13 | .cache/m45/final/rental-terms.log |
| room-schedules | PASS | 14 | .cache/m45/final/room-schedules.log |
| rooms-fixed | PASS | 26 | .cache/m45/final/rooms-fixed.log |
| runtime-build | PASS | — | .cache/m45/final/runtime-build.log |
| runtime-up | PASS | — | .cache/m45/final/runtime-up.log |
| servicing | PASS | 20 | .cache/m45/final/servicing.log |

Итого: 487 API/browser checks, 160 domain tests; owned DB: 33, оставшихся 0; проверено owned map IDs: 6, оставшихся 0. Повторные успешные запуски заменяют только итог соответствующей группы; исходные FAIL сохранены, не удалены.

## Отдельные исправления — итог
- D45-01 PASS: с разрешения владельца согласована опубликованная история миграций, зависимые отложенные B009 media-правки убраны из рабочего runtime. Оригиналы: `.cache/m45/reconciliation/original-files.tar.gz`, before.patch, parked/, точные списки restore-files.txt/park-files.txt. Основная БД не сбрасывалась; прочие чужие изменения сохранены. Existing migration-history regression PASS.
- D45-02 PASS: M31 synthetic upgrade использует только миграции до целевой, исключая более поздние timestamps.
- D45-03 PASS: pagination browser ждёт две новые карточки вместо неизменного total.
- D45-04 PASS: editor browser проверяет конкретное сообщение отказа вместо неоднозначного alert.
- D45-05 PASS: rooms strict response keys учитывают принятые isPublished/isClosed. Сохранены проверки payload/access/validation. Понадобились две коррекции ожидания; исходники в acceptance-harness-before.tar.gz.
- Внешний static-map provider один раз отказал; явная повторная попытка сохранила все три реальные карты. Диагностика API-container: HTTP200, PNG800×450; подмены изображений нет.
- Не исправлялись предупреждения Vite chunks >500kB и pg concurrent client.query deprecation.

## Постоянные демоданные — итог
- 1 существующий admin сохранён; по разрешению владельца сгенерирован dev password. Приватный файл `.cache/m45/dev-access.json` (0600); пять dev-аккаунтов — `.cache/m45/demo/credentials.json` (0600). Пароли не помещены в Git/память.
- 2 хозяина, 2 площадки, 3 локации (Север — Тверская, Север — Арбат, Баланс — Покровка), 4 опубликованные открытые комнаты, 3 публичных мастера.
- У комнат ежедневные окна09–21, min45, tariff60, servicing30, horizon30. У двух мастеров услуги2500/3000 рублей, 50/25 минут и графики; третий без услуг/графика.
- На 2026-11-05: 3 подтверждённые брони, 2 ручных блока, 3 заявки (approved/pending/rejected); свободные окна остаются.
- Создание через готовые формы: `.cache/m45/demo/` accounts/places/profiles/flows.mjs и JSON/log/screenshots. Независимая итоговая read-only SQL/browser сверка: `.cache/m45/final/demo-verification.json` PASS, три карты decoded800×450, гостю не раскрыты цены аренды.
- Runtime обновлён локально для заполнения данных. M46/A34/HTTPS/restart acceptance не выполнялись. Commit/push не выполнялись.

## Финальная сверка памяти
- `.cache/m45/final/dashboard-static.log`: 4/4 PASS (актуальный HTML через HTTP, M45 SVG/ARIA/details, hash/counters, JS errors0).
- Старый сервер схемы21380 сейчас недоступен: dashboard-live.log фиксирует connection refused; live-публикация схемы не заявляется. Локальный файл синхронизирован.
- `.cache/m45/final/migration-history.log`: `node --test scripts/migration-history.spec.mjs` через make sh — 1/1 PASS.
- `git -C prog diff --check` PASS; оба файла dev credentials имеют права0600.

## Публикация M45 — 2026-11-02
- Повторный `make -C prog SHELL=/bin/sh check` PASS: `.cache/m45/release/check.log`.
- Исправление прежнего заключения о недоступности: сервер привязан к192.168.56.102, а не loopback. Браузерная проверка `node .cache/m45/final/dashboard.mjs http://192.168.56.102:21380/` через make sh — 4/4 PASS, exact HTML/M45 Готово/ARIA/details/hash/counters/JS0. Evidence `.cache/m45/release/dashboard-live.log`.
- Scoped diff: четыре acceptance scripts, plan0041/report, M45 roadmap/dashboard и только M45 hunks в index/status. Другие незакоммиченные изменения не включаются.
