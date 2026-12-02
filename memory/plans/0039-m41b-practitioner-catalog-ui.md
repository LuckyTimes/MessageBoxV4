# 0039. M41b — публичный каталог и страницы мастеров

- Status: Done — полный согласованный объём и все gates PASS.
- Owner: владелец проекта
- Created: 2026-11-02
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make root: prog/.
- Dependencies: M41a, M22b Done; M25/M38 Done.
- Sources: roadmap0002/M41b, SRCH-01/04/05, CAT-02, PRF-01/02/03, SCH-03/04/05, VIS-02/03, A03/A08/A10/A30–A32; B009.
- Execution: поручено описание и полное выполнение при отсутствии вопросов. После согласования Scope выполнять S01–S05 autonomous без повторных согласований этапов.
- Existing decisions: ADR0028 (профиль), ADR0048 (публичные связи), ADR0049 (поиск); UI-kit уже подключён.

## Goal
Гость открывает публичный каталог мастеров, выбирает город или локацию, деятельность,
все нужные услуги и информационный временной интервал; получает карточки в порядке
создания и отдельные совпавшие интервалы в зоне поиска. Из карточки открывает публичную
страницу с описанием, образованием, контактами, деятельностями, услугами с необязательными
ценой/длительностью, общим расписанием и видимыми approved links.

## Scope
Пути ниже относительно prog/. Использовать существующие API и contracts без расширения
публичного API. Точный список до начала реализации:

### S01 — запросы и состояние каталога (8 файлов)
- apps/web/src/features/practitioner-search/api/search.ts — поиск мастеров, guest cities, visible catalogs и список локаций через существующие endpoints.
- apps/web/src/features/practitioner-search/model/search-params.ts — URL-параметры фильтров и валидация.
- apps/web/src/features/practitioner-search/model/use-practitioner-search.ts — query, offset, ошибки, отмена устаревших запросов.
- apps/web/src/features/practitioner-search/model/use-public-city-search.ts — ручной выбор подписанного города.
- apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx — доступный выбор города.
- apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx — даты/время, 15 минут, явная зона.
- apps/web/src/features/practitioner-search/ui/SearchFilters.tsx — город/локация/activity/services AND.
- apps/web/src/features/practitioner-search/index.ts — публичный экспорт feature.

### S02 — результаты и маршруты (8 файлов)
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx — форма, состояния, пагинация.
- apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx — карточки, все пересечения, ссылки.
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css — стили на tokens.
- apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx — композиция страницы.
- apps/web/src/pages/practitioner-search/index.ts — экспорт.
- apps/web/src/app/router.tsx — публичный маршрут /public/practitioners.
- apps/web/src/pages/home/ui/HomePage.tsx — вход в каталог.
- apps/web/src/features/public-associations/ui/PublicAssociationPage.tsx — навигация в каталог; переход от локации с locationId.

### S03 — полный публичный профиль (5 файлов)
- apps/web/src/features/public-associations/ui/PublicPractitionerContent.tsx — education/activities/services/price/duration.
- apps/web/src/features/public-associations/ui/PublicPractitionerSchedule.tsx — weekly/exceptions/zone, informational explanation.
- apps/web/src/features/public-associations/ui/PublicPageContent.tsx — подключение содержимого профиля, корректные названия контактов.
- apps/web/src/features/public-associations/ui/PublicPractitionerContent.stories.js — состояния публичного профиля.
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js — состояния каталога.
Feature→feature imports запрещены; не передавать выдуманные private response поля ради reuse.
Существующие публичные approved links, error/404 и pagination сохраняются.

### S04 — адресная приёмка (6 файлов)
- scripts/practitioner-search-ui-probe.mjs — owned API/browser runtime и cleanup по существующим probes.
- scripts/practitioner-search-ui-cases.mjs — реальные browser сценарии фильтров/профиля.
- scripts/practitioner-search-ui-fixture.mjs — только собственные данные и controlled geography.
- scripts/practitioner-search-ui-storybook.mjs — проверка тех же UI компонентов.
- scripts/practitioner-search-ui-dashboard.mjs — проверка живой схемы и статического файла.
- Makefile — адресные targets practitioner-search-ui-{probe,storybook,dashboard,format}.
Новые зависимости и конфиги не нужны; использовать установленные browser инструменты.
Evidence хранить в .cache/m41b/ на local.

### S05 — память (5 файлов)
- memory/plans/0039-m41b-practitioner-catalog-ui.md — ход и результаты.
- memory/status.md — статус и следующий шаг.
- memory/plans/0002-development-plan.md — M41b progress.
- memory/plans/0025-task-descriptions-index.md — ссылка и описание.
- memory/plans/0002-development-map.html — статус и согласованные счётчики.

## Constraints
- Только прямой SSH taskstree-local с cd /home/vladimir/Documents/TakeRoom;
  shell=/bin/sh, login=false. Node/pnpm/browser/build только Docker через Make на local.
- Не применять Playbook. Сохранять чужие правки, включая Makefile, media/migrations,
  CityPicker, shared/api и память; снимать scoped diff перед/после собственных изменений.
- Нет новых зависимостей/packages/config, API/schema изменений, миграций,
  main/demo DB/runtime changes, reset, commit/push/deploy.
- Фото/сертификаты исключены текущим решением владельца B009 от02.11; историческая
  строка roadmap про сертификаты не возобновляет медиа. Не показывать фиктивные медиа.
- M39b/M40, календарь бронирования, клиентская запись, автоматический город, advanced
  sorting и DST B008 вне scope. Не объявлять room-price часть A32 принятой.
- Источник истины фильтрации — M41a. City selection ручной; выбранная локация определяет
  город/зону. Время без города/локации не отправлять; не подменять зону зоной браузера.
- Услуги AND; activity AND services; не выводить activity из категории услуги.
  Временной поиск частичный; все отдельные пересечения сохраняют разрывы.
- Нет schedule: общий каталог включает, time-filter исключает. Часы информационные,
  не означают присутствие, свободное окно записи или аренду; брони часы не вычитают.
- Отображать только public DTO; никакого login/accountId/history/internal comments
  или rental prices. Цена услуги публичная; 25/50 минут допустимы, не округлять.
- Сохранять порядок создания, server pagination/total; loading/error/empty/retry/reset.
  После смены фильтров offset сбрасывается; stale responses не перезаписывают новые.
- Истечение city token сообщает о необходимости повторного выбора города; location
  precedence сохраняется. Названия/видимость услуг и деятельностей берутся из API.
- Фильтры восстанавливаются из URL; raw city tokens не включать в URL/логи.
  После reload город для time-filter при необходимости выбирается повторно.

## Done when
Команды выполняются через SSH из корня TakeRoom; новые targets создаются на S04:
- make -C prog SHELL=/bin/sh check → PASS.
- make -C prog SHELL=/bin/sh practitioner-search-ui-probe → PASS, реальные API+browser:
  гостевой вход, открытие профиля, navigation/back/reset/pagination/loading/error/empty;
  A03 профиль без услуг, A08 hidden/reactivation/independent selection, A10 optional
  price/duration25/50, A30 location precedence и разные зоны, A31 partial15–16,
  два раздельных интервала и no schedule, practitioner-часть A32 service/activity AND.
- Публичный профиль: description/education/contacts, services ровно один раз,
  weekly/exceptions/replacement/empty day/midnight/timezone и approved links.
  Hidden/missing/blocked одинаково недоступны без содержимого, включая admin session.
- Браузер с отличающейся зоной показывает search-city время; реальные booking fixtures
  не вычитают informational hours. Fixtures не расходуют live provider credits.
- make -C prog SHELL=/bin/sh practitioner-search-ui-storybook → PASS; UI-kit тот же,
  истории проверены в браузере, нет console errors; без нового E2E framework.
- make -C prog SHELL=/bin/sh practitioner-search-probe → PASS как regression M41a.
- git -C prog diff --check → PASS; scoped review, подтверждение cleanup owned DB/runtime,
  evidence и hashes в .cache/m41b/. Не использовать отдельный sandbox/worktree.
- make -C prog SHELL=/bin/sh practitioner-search-ui-dashboard url=http://192.168.56.102:21380/
  → PASS; точное содержание/статус/счётчики, без перезапуска чужого сервера.
- Память/roadmap/index/dashboard синхронизированы только после фактической приёмки.

## Progress
- [x] SSH host/cwd: vladimir-CompName, /home/vladimir/Documents/TakeRoom.
- [x] Применимые AGENTS и relevant rules, M41a/M22b/B009 прочитаны.
- [x] Goal/Scope/Constraints/Done when подготовлены.
- [x] Согласован точный Scope (>5 ранее не названных файлов, AGENTS §2).
- [x] S01 — запросы/состояние/фильтры.
- [x] S02 — каталог/маршруты.
- [x] S03 — публичный профиль.
- [x] S04 — проверки/review/cleanup.
- [x] S05 — итоговая память/схема; static/live21380 4/4 PASS.

## Discoveries
- 2026-11-02: корень Git/Make — prog; rg отсутствует, адресный поиск через grep.
- 2026-11-02: PublicPractitionerResponse уже содержит education/activities/services/schedule;
  текущая public page выводит только общий content/contacts и approved links.
- 2026-11-02: public catalogs activities/services, guest cities и location search уже существуют.
- 2026-11-02: media исключено владельцем в B009, не является блокером немедийной M41b.
- 2026-11-02: working tree содержит многочисленные чужие изменения; они сохраняются.

## Outcome
Реализован полный немедийный M41b: публичный каталог, city/location/activity/services/time filters, пагинация и профиль. Финальный make check PASS; real API/browser13, regression M41a11 и Storybook9+JS0 PASS. Cleanup собственных DB/maps/runtime PASS. Нет новых dependencies/config/API/migrations; demo/main DB, чужие правки, commit/push/deploy не менялись.

## Scope clarification during S04
2026-11-02: scripts/practitioner-search-fixture.mjs получает optional origin и передаёт в associationFixture; прежний default сохраняется. Это необходимо для browser acceptance на свободном owned port:8080 занят. Изменение только тестовой fixture, без API/config/dependencies.


## Acceptance evidence — 2026-11-02
- Owner approval: «делай» — полный Scope и autonomous S01–S05.
- Final make check PASS: .cache/m41b/check-final.log; check3 также PASS.
- Browser13 PASS: .cache/m41b/bb65f09e-9fe1-481b-af49-538aaf649203/results.json.
  Реальные API/DB: guest, A03/A08/A10/A30/A31/practitioner-A32, разные зоны,
  настоящая бронь, breaks/exceptions/midnight, error/retry/reset, stale response,
  URL grid validation, hidden/missing/blocked/admin, pagination21, no private leaks.
- Storybook9+JS0 PASS: .cache/m41b/storybook/results.json; финальная сборка и browser.
- M41a regression11 PASS: .cache/m41a/3124479a-b301-4417-a514-a2b1a0abc181/results.json.
- Scoped lint PASS: .cache/m41b/scoped-lint.log; итоговый общий check включает scripts.
- Review: скриншоты просмотрены; слитные строки карточки/часов разделены.
- Attempts: check1 —9 собственных lint замечаний, check2 —3 browser-global замечания
  в scripts; исправлены без ослабления правил. Check3 и final PASS.
  Browser1 —занятый8080, browser2 —test cookie setup; optional origin/free port и
  реальный login исправили harness. Browser3=12 PASS, final=13 PASS.
- Технические предупреждения существующего pg client.query и orphan tools container
  записаны в логах; сторонние контейнеры не удалялись.
- Дополнительный Make target practitioner-search-ui-lint служит только scoped review.
- Media B009, room-price часть A32/M40, demo, commit/push/deploy остаются вне scope.

## Final gate
2026-11-02: static и live http://192.168.56.102:21380/ dashboard4/4 PASS, M41b Готово; exact HTML/hash/counters/JS0. S01–S05 Done, вопросов нет. Финальные скриншоты просмотрены. Итог .cache/m41b/acceptance-summary.json; source hashes и список файлов .cache/m41b/source-hashes.json.

## Publication — 2026-11-02
Владелец поручил commit/GitHub и проверку memory/status.md/живой схемы.
M41b опубликована в main:90b4145ff0144d1cdc7e5fc301f03c3e5948c8cb. Scoped33-file diff поверх main 4cce1f50cdaa395241c7a02cd5627a4be04936ca.
Working/exact make check, exact real API/browser13 и owned cleanup PASS; static/live dashboard21380 4/4 PASS, M41b Готово.
Первый exact browser остановился до сценариев на EACCES собственного .cache; права исправлены, повтор PASS. Код при публикации не менялся.
Чужой overlay/demo/main DB сохранены. Evidence .cache/m41b/release/. Поручение выполнено, вопросов нет.
