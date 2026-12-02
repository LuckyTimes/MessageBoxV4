# 0020. М22a — город при создании профиля мастера

- Status: Done — 2026-11-01; owner changes implemented.
- autonomous: true — владелец поручил выполнить весь пакет после уточнений.
- Owner decisions: «1. ок 2. пусть пересохранит сам будет виноват 3. сделай выбор города обязательным при регистарции и все».
- Dependencies: М10/М11/М12/М15 Done; М11 foundation переиспользуется.
- ADR: [0023](../decisions/0023-practitioner-city-gate.md) Accepted с исправлениями владельца.

## Goal
При создании аккаунта мастера администратор обязан выбрать российский город.
Account и named profile с проверенным городом сохраняются атомарно. Мастер/администратор
может позднее сменить город; последнее успешное сохранение побеждает. Отдельного
onboarding при входе, запрета кабинета до выбора и conflict409 по версии нет.

## Scope
Пути относительно prog/. Изменения только в contracts/accounts.ts, новом practitioners.ts/index.ts;
существующем practitioners domain/application/persistence/public index; operations create-account,
новой orchestration создания profile и private/admin profile reads/city writes/controllers/module;
web feature practitioner-city, admin CreateAccountForm, AdminAccountsPage, AccountPage,
HttpClient POST signal; stories и существующих M11 fixtures/cases, затронутых новым контрактом.
Generated migration в apps/api/drizzle. Документы: этот план, ADR0023, project/status, roadmap/map/index.
Точные файлы сгруппированы ниже; не создавать новый profile или копию city в accounts.

## Constraints
Только SSH taskstree-local, cwd=/home/vladimir/Documents/TakeRoom, shell=/bin/sh/login=false;
tooling только Docker/Make. Без Playbook/Superpowers, новых dependencies/config, cross-module
joins/FK, изменения AccountResponse, reset/demo deploy. Commit/push разрешены отдельным поручением владельца после реализации.
City берётся из actor-bound city selectionToken М15, с повторной проверкой session/role/target/token
в общей write transaction. Сырой city/zone из HTTP body не принимается.
Создание practitioner без citySelectionToken →400; invalid/foreign/expired/address token →422,
никаких частичных account/profile. Owner creation не требует city и не принимает лишние поля.
Старые профили сохраняются с city=null: неизвестный город не выдумывать. Миграция не блокирует
вход/кабинет; legacy master может выбрать город в существующем /account. Новые регистрации
всегда имеют city. Publication остаётся отдельным будущим действием.
Повторные city PUT — обычные last-write-wins под BusinessUnitOfWork, без expectedRevision/revision.
Исходный first-login gate и onboarding routes отменены владельцем; будущие booking/time сценарии
всё равно используют фактически сохранённую зону, а не зону браузера.
До10 файлов в каждом этапе включая память. Сохранять параллельный М23 и сторонние Draft.
Существующие probes, создающие мастеров через admin API, обновить под новый обязательный body;
это явное изменение принятого contract, не ослабление regression expectations.

## Out of scope
Полный profile content/медиа/услуги — М22b; schedule — М25; bookings/calendar — последующие пакеты.
Полный admin profile UI — М44; здесь admin read/update API и создание аккаунта через UI.
Нет public signup, city auto-detection, manual timezone override, публикации/associations или
полной A26. Новые тестовые framework/файлы unit tests не добавляются.

## API и совместимость
ADR0023 фиксирует breaking note для единственного MVP client:
CreateAccountRequest practitioner дополнен обязательным citySelectionToken; owner без изменений.
GET /api/v1/practitioners/mine →{id,name,city:null|GeographyCity}.
PUT /api/v1/practitioners/mine/city body{selectionToken} →тот же response.
GET /api/v1/admin/accounts/:id/practitioner (account ID) →тот же response.
PUT /api/v1/admin/practitioners/:id/city (profile ID) body{selectionToken} →тот же response.
Self только active practitioner; admin читает active/blocked/deleted, пишет active/blocked.
Role/ownership проверяются в transaction; unknown target404, forbidden403, auth401.
Никаких version/expectedRevision/onboarding/profile-publication fields.

## Milestones
Каждый этап включает этот план/status (2 файла); перечни ниже — полный целевой scope.
S01 docs: план, status, project.md, ADR0023, roadmap row (5). Решения приняты, scope изменён владельцем.
S02 contracts/domain: accounts.ts, practitioners.ts, contracts/index.ts;
practitioner-profile.entity.ts/repository.ts, practitioner-city.value-object.ts, practitioner.error.ts (7+2=9).
S03 persistence/facade: profile table/mapper/Drizzle repository; practitioners.facade.ts,
default-practitioners.facade.ts/index.ts (6+2=8). Generated migration SQL/snapshot/journal
отдельный S03b (3+2=5), без ручного SQL; применять только owned DB.
S04 registration: operations/create-account.use-case.ts, create-practitioner-profile.use-case.ts,
operations.module.ts, practitioner-access.policy.ts; scripts/admin-accounts-fixture.mjs (5+2=7).
S05 self API: operations practitioner-access.policy.ts, get-own-practitioner-profile.use-case.ts,
update-practitioner-city.use-case.ts, practitioner-profile.controller.ts, module (5+2=7).
S05b admin API: get-admin-practitioner-profile.use-case.ts, update-admin-practitioner-city.use-case.ts,
admin-practitioner-profile.controller.ts, module (4+2=6).
S06 search UI: practitioner-city api/model/CityPicker.tsx/CitySearchFields.tsx/CityOptions.tsx/index.ts,
shared/api/http-client.ts (7+2=9), без feature→feature imports.
S07 registration UI: admin-accounts/CreateAccountForm.tsx, pages/admin-accounts/AdminAccountsPage.tsx
(composition двух features), CityPicker.stories.js, AdminAccountForms.stories.js (4+2=6).
S07b cabinet: practitioner-city model/use-practitioner-profile.ts, ui/PractitionerCityPanel.tsx,
index.ts, AccountPage.tsx (4+2=6). Кабинет не перенаправляет на onboarding.
S08 compatibility/acceptance: existing admin-accounts-browser-probe.mjs, admin-accounts-browser-cases.mjs и при необходимости
admin-accounts-create/foundation-cases.mjs (до3+2=5); manual controlled/browser/live probes в
.cache/m22a (до3 на этап), затем отдельное обновление roadmap/map/index (3+2=5).

## Done when
Создание мастера без города отклоняется сервером и формой; выбранный город сохраняется вместе
с account/profile, rollback не оставляет orphan. После login кабинет доступен без onboarding.
Repeat saves overwrite normally; master cannot mutate another profile; admin rights и token binding
сохраняются. City survives DB/API restart/migration; name/identity/publication unaffected.
Существующий кабинет показывает city/region/timezone и позволяет сменить город.
check, source review, targeted M11 probes, browser/API/Storybook и ограниченный live PASS;
owned DB удалены; ошибки/pending/stale results/role/session проверены. Полный A26 не закрывается.

## Verification
Все команды через ssh taskstree-local с cd в /home/vladimir/Documents/TakeRoom.
- make -C prog SHELL=/bin/sh check; git -C prog diff --check.
- make -C prog SHELL=/bin/sh db-generate name=m22a_practitioner_city; review generated SQL.
- make -C prog SHELL=/bin/sh admin-accounts-probe stage=foundation|create|all.
- make -C prog SHELL=/bin/sh admin-accounts-browser-probe.
- make -C prog SHELL=/bin/sh storybook-build.
- Manual probes: printf "%s\n" "node .cache/m22a/api-probe.mjs" в make -C prog SHELL=/bin/sh sh;
  аналогично browser-probe/live-probe. Reports только .cache/m22a, без tokens/passwords.
- Live≤4 city searches, ≤1/с, без auto retries; save/read не вызывают провайдера.
- Contracts build/check, API build/restart в owned runtime; запущенное demo не трогать.

## Progress
- [x] S01 — API/правила приняты с исправлениями владельца.
- [x] S02 — contracts/domain.
- [x] S03/S03b — persistence/migration0006 generated/reviewed; own-DB migration/upgrade PASS.
- [x] S04 — atomic registration (functional verification PASS).
- [x] S05/S05b — self/admin API (functional verification PASS).
- [x] S06/S07/S07b — search/registration/cabinet UI.
- [x] S08 — compatibility/acceptance.

## Decisions and history
М11 уже создал named profile foundation (ADR0019); первоначальный Draft устарел.
Предложение first-login gate+409 заменено прямым решением владельца: city at admin registration,
ordinary overwrites, без gate. Историческое предложение сохранено в ADR0023 и .cache/m22a.
М23 идёт параллельно и не изменяется исполнителем М22a. Открытых вопросов нет.

## Outcome
Город обязателен в admin registration и сохраняется атомарно с account/profile; first-login
onboarding/gate отсутствуют. Self/admin смена — обычная перезапись, без revision/409.
Старые profiles/name/IDs сохранены с nullable city, legacy кабинет доступен.
Migration0006 additive JSONB, сгенерирована Drizzle; demo DB не мигрировалась.

Финальные проверки:
- make check PASS (.cache/m22a/final-check.log); source review и diff-check PASS.
- Owned API19/19 (.cache/m22a/api-results.json): required city/atomic rollback, HMAC purpose/
  actor/expiry/tamper, rights/status, no publication, concurrent saves200/200, revoke before lock,
  actual API restart, populated pre-city DB upgrade/repeat. Own DB cleanup PASS.
- Browser M22a13/13 (.cache/m22a/browser-results.json): registration, regions, first login
  и reload без onboarding, empty/error/retry/stale, failed save keeps selection, two tabs last save
  wins, pending, legacy access, role distinctions и session expiry. JS errors0.
- М11 regression API19/19 (.cache/m11-probe/fe3c26740aaf4cb9bfe4f1cfd74f67df/results.json),
  browser13/13 (.cache/m11-probe/cf254d42b1874f608b86272c615f9948/browser-results.json).
- Storybook build и5/5 browser stories (.cache/m22a/storybook-results.json, storybook-city.png).
- Existing HttpClient regression1/1: make test F=apps/web/src/shared/api/http-client.spec.ts.
- Live4/4 (.cache/m22a/live-results.json): 2 successful provider city-search requests,
  3 total attempts including initial tools DNS/route failure; budget≤4 соблюдён. No provider calls
  on registration save/read or city save. Initial failure отдельным live-initial-route-results.json.
  Tools host network does not resolve geography-proxy; TLS via actual existing proxy IP10.213.94.3
  PASS, live process used GEOGRAPHY_HTTPS_PROXY=http://10.213.94.3:18088 only for this run.
  Application config/network/credentials не менялись, действующий SSH upstream не перезапускался.
- Manual probes remain .cache/m22a; missing helper export/overlapping dist build в подготовке
  harness исправлены до финального прогона, продуктовые проверки финально PASS.

Следующие пакеты/полный A26 не запускались и не закрыты. Demo web/API images не обновлялись,
commit/push не выполнялись. Вопросов/блокеров М22a нет.


## Handoff
- Backend paths/contracts/compatibility описаны выше; register practitioner теперь требует
  citySelectionToken администратора, owner unchanged. Admin fixture включает валидный signed city.
- Новые consumers используют practitioners facade city; first-login city policy/409 не добавлять —
  они отменены прямым решением владельца. М25/booking/calendar должны сохранить SCH05 semantics.
- Для обновления running demo нужны отдельные build+migration+deploy с сохранением admin/data;
  эта сессия работала только с owned probes и готовила код.

- Final live dashboard21380: HTML current, visible SVG/details M22a Done, counts19готово/1вработе/33не начато, JS errors0 —3/3 PASS (.cache/m22a/dashboard-results.json).

## Публикация
- 2026-11-01: Владелец поручил diff/make check/commit/GitHub push и подтвердить status.md.
  Diff review и повторный make check PASS (.cache/m22a/publish-check.log); source не менялся.
  Публикуется только М22a с migration0006, ADR0023, исправлениями brief и нужной memory.
  Сторонние Draft/общий индекс описаний и прежний dashboard fix исключены; demo не обновляется.
  Следующий шаг — commit/push и сверка remote SHA.
- 2026-11-01: Code commit 1bf3b406ae15664651e053be42500d038a0e7cf6 опубликован в LuckyTimes/TakeRoom main; git push успешен, git ls-remote подтвердил SHA. Status обновлён, source не менялся после check/приёмки; demo не обновлялась.
