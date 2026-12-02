# 0040. M40 — публичный каталог площадок

- Status: Done — полный согласованный объём реализован, все gates PASS.
- Owner: владелец проекта
- Created: 2026-11-02
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make: prog/.
- Sources: roadmap0002/M40; PLC-01–04, VIS-01–03, SRCH-01–03, SCH-01/02/04, A02/A03/A05/A17/A32.
- Dependencies: M39b, M21, M19 Done; M34/M38/M30/M43 доступны.
- Decisions: ADR0026/0037 (комнаты), ADR0048 (связи), ADR0049 (поиск комнат), ADR0050 (цены).
- Execution: пользователь поручил описание и полное выполнение при отсутствии вопросов.
  После решения API-вопроса — S01–S06 autonomous, без согласования каждого этапа.

## Goal
Гость открывает каталог площадок с карточками локаций и подходящими комнатами,
фильтрует по городу, оборудованию и точному периоду аренды, переходит на самостоятельные
публичные страницы холдинга, локации и комнаты. Авторизованный мастер дополнительно
видит цены и ценовой фильтр и переходит к существующему бронированию.
Публичные страницы показывают контакты, сохранённую карту, расписание и approved links,
соблюдают видимость родителей и аккаунта; скрытая страница не раскрывает содержимое.

## Scope
Пути относительно prog/. Полный scope разделён на проверяемые этапы.

### S01 — ограничение существующего поиска страницей (3 файла)
- packages/contracts/src/location-search.ts — optional UUID holdingId/locationId.
- apps/api/src/modules/operations/application/location-search.service.ts — пересечение
  этих ограничений до пагинации и total с сохранением существующего visibility gate.
- memory/decisions/0051-public-place-navigation.md — решение после согласования API.
Предложение: оба поля AND, без precedence; неизвестный/скрытый родитель даёт пустой
поиск, отдельная public page сохраняет neutral404. Старые запросы/response не меняются.
Не извлекать весь каталог в браузер ради фильтрации одной страницы.

### S02 — каталог и фильтры (10 файлов)
- apps/web/src/features/location-search/api/search.ts — существующие search/city/equipment endpoints.
- apps/web/src/features/location-search/model/search-params.ts — URL/валидация фильтров.
- apps/web/src/features/location-search/model/use-location-search.ts — query/actor keys/пагинация.
- apps/web/src/features/location-search/model/use-city-search.ts — ручной выбор города.
- apps/web/src/features/location-search/ui/LocationSearch.tsx — композиция каталога.
- apps/web/src/features/location-search/ui/LocationFilters.tsx — city/time/duration/equipment/price.
- apps/web/src/features/location-search/ui/LocationResults.tsx — локации, matching rooms, цены.
- apps/web/src/features/location-search/ui/PublicCityPicker.tsx — выбор города/зоны.
- apps/web/src/features/location-search/ui/LocationSearch.module.css — существующие UI tokens.
- apps/web/src/features/location-search/index.ts — public export.
Каждый этап завершается адресным review; общие gates перечислены ниже.

### S03 — публичное содержание площадок (9 файлов)
- apps/web/src/features/public-places/api/public-places.ts — public page и scoped search.
- apps/web/src/features/public-places/model/use-public-place.ts — загрузка/роль/ошибки.
- apps/web/src/features/public-places/ui/PublicPlace.tsx — holding/location/room composition.
- apps/web/src/features/public-places/ui/PublicPlaceDetails.tsx — содержание/контакты/иерархия.
- apps/web/src/features/public-places/ui/PublicRoomSchedule.tsx — weekly/exceptions/зона.
- apps/web/src/features/public-places/ui/PublicRoomTerms.tsx — practitioner-only условия/booking.
- apps/web/src/features/public-places/ui/PublicPlace.module.css — оформление.
- apps/web/src/features/public-places/index.ts — export.
- apps/web/src/features/public-associations/index.ts — экспорт существующих approved links
  для композиции в page; feature→feature imports не вводить.

### S04 — маршруты и навигация (10 файлов)
- apps/web/src/pages/location-search/LocationSearchPage.tsx
- apps/web/src/pages/location-search/index.ts
- apps/web/src/pages/public-holding/PublicHoldingPage.tsx
- apps/web/src/pages/public-holding/index.ts
- apps/web/src/pages/public-room/PublicRoomPage.tsx
- apps/web/src/pages/public-room/index.ts
- apps/web/src/pages/public-location/PublicLocationPage.tsx — composition content + approved links.
- apps/web/src/app/router.tsx — /public/locations, /public/holdings/:id, /public/rooms/:id.
- apps/web/src/pages/home/ui/HomePage.tsx — вход в каталог площадок.
- apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx — связь двух каталогов.
Сохраняются private URLs /rooms/:id, booking/calendar routes и страницы мастеров.
Если approved links требуют wrapper-hook, применить существующий export без переноса
доменных правил в UI; обязательную уточнённую правку назвать до изменения.

### S05 — адресная приёмка (8 файлов)
- scripts/location-catalog-ui-probe.mjs — owned API/browser lifecycle и cleanup.
- scripts/location-catalog-ui-fixture.mjs — собственные данные, controlled geography.
- scripts/location-catalog-ui-cases.mjs — A02/A03/A05/A17/A32 и UI состояния.
- scripts/location-catalog-ui-storybook.mjs — браузерная проверка UI-kit stories.
- scripts/location-catalog-ui-dashboard.mjs — static/live схема.
- apps/web/src/features/location-search/ui/LocationSearch.stories.js
- apps/web/src/features/public-places/ui/PublicPlace.stories.js
- Makefile — location-catalog-ui-{probe,storybook,dashboard,format}, только Docker.
Новые зависимости/config/framework не нужны; существующие probes используются как
образец. Evidence .cache/m40/; fixtures и cleanup только собственных ресурсов.

### S06 — память (5 файлов)
- memory/plans/0040-m40-public-location-catalog.md
- memory/status.md
- memory/plans/0025-task-descriptions-index.md
- memory/plans/0002-development-plan.md
- memory/plans/0002-development-map.html
Done/счётчики менять только после приёмки. Не запускать M45/M46.

## Constraints
- Все проектные действия через прямой SSH taskstree-local с cd в проверенный корень;
  shell=/bin/sh, login=false. Node/pnpm/browser/build только Docker через Make.
- Playbook в TakeRoom не применяется. Чужие изменения сохраняются, особенно
  Makefile, shared/api, holding/media, migrations, contracts/index и memory.
- Без новых dependencies/packages/config, миграций и изменения main/demo DB/runtime;
  без reset, commit/push/deploy. Только согласованное additive API S01.
- Фото/галереи/сертификаты B009 не включать. Статичная карта М19 входит: сохранённый
  PNG с атрибуцией, без интерактивной карты, geocoding/provider requests при просмотре.
- UI-kit и Storybook уже подключены; одна реализация для приложения и историй.
- Источник истины поиска/цен — М39. Equipment AND, полный интервал, шаг15,
  длительность по умолчанию60, min/max и персональная доступность на сервере.
- Без даты нельзя заявлять доступность или обещать возможность часовой аренды.
  При дате город обязателен, показывать его IANA-зону; не использовать зону браузера.
- Цены/фильтр только действительному practitioner, включая logout/смену роли/
  истечение сессии без сохранения прежних цен из query cache. Owner/admin на публичных
  страницах цен не получают. Private tariff management не меняется.
- Границы цены включительные, сумма за выбранную длительность; from только по
  matching rooms. Денежные значения не переводить через float; округление серверное.
- Видимые локации без комнат остаются в общем каталоге/по прямому URL, исчезают при
  room-фильтрах. Холдинг имеет отдельную страницу даже с одной локацией.
- Наследование контактов по каждому полю уже вычисляется API. Показывать только
  public DTO; без email аккаунтов, внутренних комментариев и истории заявок.
- Hidden/missing/blocked страницы одинаково «Страница недоступна», включая admin
  session. Ошибки сети отличать от404; старое содержимое на ошибке скрывать.
- Порядок создания и server total/pagination; loading/error/empty/retry/reset,
  back/forward и сброс offset при фильтрации. Не загружать все страницы каталога.
- Расписание комнаты не равно фактической доступности; weekly/exceptions, замена
  дня и полночь отображаются в зоне локации. Бронирование через существующие М30/М43.
- Advanced sort, auto-city, DST B008, платежи, client booking, новые доменные правила вне scope.

## Done when
Все команды через SSH из TakeRoom, SHELL=/bin/sh.
1. make -C prog SHELL=/bin/sh check → PASS (lint/typecheck).
2. make -C prog SHELL=/bin/sh location-catalog-ui-probe → PASS:
   - A02: holding→location→room и back, одна локация, inherited contacts, PNG+атрибуция,
     повторный просмотр без provider calls, отдельный прямой URL комнаты.
   - A03: location без rooms, public description/contacts/approved practitioners;
     исключение при time/equipment, скрытые комнаты/родители отсутствуют.
   - A05: одинаковая нейтральная страница missing/closed/blocked; существующие booking
     details доступны участнику; публичный UI не раскрывает скрытое через admin.
   - A17: default60, min120 не подходит, подходящая длительность появляется;
     без времени hourly reference не обещает доступность.
   - A32: equipment AND, inclusive price bounds, from по matching rooms, роль/сессия;
     гость/owner/admin без rental prices, публичные service prices сохраняются.
   - Смена фильтров/offset, pagination за пределами первой страницы, URL reload/back,
     невалидные15-min/цены, loading/empty/error/retry, stale response, другая зона браузера.
   - holdingId/locationId фильтруются сервером до total/pagination; оба AND;
     hidden/missing/чужой родитель не раскрывает данные.
3. make -C prog SHELL=/bin/sh location-catalog-ui-storybook → PASS, визуальная
   проверка каталога/страниц/ошибок, keyboard labels и отсутствие console errors.
4. make -C prog SHELL=/bin/sh location-search-probe → PASS: regression М39a/М39b
   (проверить фактический охват existing target перед запуском).
5. git -C prog diff --check → PASS; scoped review и source hashes .cache/m40/.
6. Собственные DB/runtime/fixture/maps ресурсы очищены; main/demo и чужие файлы сохранены.
7. make -C prog SHELL=/bin/sh location-catalog-ui-dashboard url=http://192.168.56.102:21380/
   → PASS: static/live HTML, M40 статус, счётчики, JS0; без рестарта чужого сервера.
8. Progress, roadmap/index/status/dashboard согласованы с фактическими результатами.
Максимум3 неудачные попытки одной проверки, затем остановка и вопрос по prog/AGENTS.

## Progress
- [x] SSH hostname/cwd проверены: vladimir-CompName /home/vladimir/Documents/TakeRoom.
- [x] Прочитаны prog instructions, brief/roadmap и existing public/search API.
- [x] Подготовлены Goal/Scope/Constraints/Done when.
- [x] Согласован additive API S01 и перечисленный полный Scope.
- [x] S01 — серверные ограничения.
- [x] S02 — каталог/фильтры.
- [x] S03 — публичные страницы.
- [x] S04 — маршруты/навигация.
- [x] S05 — gates/приёмка/review/cleanup.
- [x] S06 — финальная память/схема.

## Discoveries / resolved question
2026-11-02: public pages уже имеют holding/location/room DTO, room schedule и
practitioner-only rentalTerms. Нет публичного списка локаций холдинга; LocationSearchQuery
не принимает holdingId/locationId. Полный scoped список нельзя получать фильтрацией
одной страницы общего каталога. Предложено совместимое расширение двух optional UUID
параметров существующего поиска; требуется согласование по prog/AGENTS §2 и workflow §8.
Общий scope >5 ранее не названных файлов также представлен здесь для согласования.
Код, DB/runtime, deps и чужие правки до ответа не менялись.

## Outcome
Реализован полный немедийный M40. Check, API/browser13, Storybook11+JS0 и М39 regression19+cleanup PASS. Static/live dashboard21380 4/4 PASS; S01–S06 Done.

## Approval
2026-11-02: владелец ответил «да» на additive holdingId/locationId и полный Scope. Выполнять S01–S06 autonomous.

## Scope уточнения при реализации
- apps/web/src/features/auth/model/use-session.ts: optional refreshInterval, default false. Новые публичные pages включают30s для удаления price filter при истечении сессии; существующие callers не меняют поведение. Необходимо по Constraints, HTTP API неизменен.

## Acceptance — 2026-11-02
- make check PASS: .cache/m40/check-release.log; прежние check3/4/final также PASS.
- Real API/browser13 PASS: .cache/m40/2389d6d0-fbfd-4c8b-ad28-6a0fb71fb000/results.json.
  A02/A03/A05/A17/A32: public hierarchy, inherited contacts, static PNG/provider0,
  full scoped search/pagination/AND, exact duration/minimum/prices/roles,
  existing booking after closure, hidden/missing/blocked/admin, timezone,
  weekly/exceptions/midnight, URL reload/back/reset, network/retry/loading/stale,
  expired session without reload. Owned DB/maps/runtime cleanup PASS.
- Storybook11 + JS0 PASS: .cache/m40/storybook/results.json, storybook-final.log.
- M39a/M39b regression19 + cleanup PASS: .cache/m39b/1fea9dc7-7d28-4dea-9923-12383a100658/results.json.
- Scoped lint PASS, diff-check PASS. Source hashes40: .cache/m40/source-hashes.json.
- Визуально просмотрены screenshots каталога/комнаты; разделены пояснения расписания,
  восстановление города из URL исправлено и принято повторно.
- Attempts: check1 18 lint ошибок, check2 2, check3 PASS; check4 PASS;
  check5 одна max-lines после city restore, final/release PASS.
  Browser1 setup неверный contacts.email→contactEmail; browser2 owner cookie был
  аннулирован lifecycle-block, исправлен повторный login после unblock; browser3
  12 PASS, расширенный final13 PASS. Проверки не ослаблялись.
- Existing pg client.query deprecation warning записан в логах; вне M40, не исправлялся.
- Main/demo DB/runtime, чужие правки, dependencies/migrations, commit/push/deploy не менялись.
- Scope-файлы: фактический source manifest40 в source-hashes.json; memory/ADR отдельно.

## Final gate
2026-11-02: static/live http://192.168.56.102:21380/ по4/4 PASS, exact HTML/hash/счётчики/JS0. M40 Готово;50 Done/0 in progress/1 backlog/2 todo. Source hashes40 unchanged, summary .cache/m40/acceptance-summary.json. Следующее действие — отдельное поручение владельца; M45/M46 не запускались. Вопросов нет.

## Publication — 2026-11-02
Владелец поручил commit/GitHub и подтвердить status/живую схему.
M40 опубликована в main:5d38a98acdc037aeef02cfbce3e71a4a34df00a2; scoped46-file commit поверх71a73a4.
Повторный working make check PASS, live dashboard21380 4/4 PASS; GitHub push подтверждён.
Source hashes40 соответствуют принятому M40. Для проверки использовалось текущее рабочее дерево
с сохранёнными чужими правками; отдельная проверка чистого дерева коммита не заявляется.
Git index содержит только M40; Makefile/status/index staged по собственным фрагментам.
При commit сохранены 1300 рабочих файлов; main/demo DB/runtime не менялись.
Evidence .cache/m40/release/: staged.patch, scope.json, check.log, dashboard-live.log.
