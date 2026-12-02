# 0038. M44 — завершение административных экранов

- Status: Done — S01–S06 приняты; ограничение M31 upgrade отмечено отдельно.
- Owner: владелец проекта
- Created: 2026-11-02
- Execution: autonomous; пользователь поручил описание по prog и выполнение полного объёма при отсутствии вопросов.
- Dependencies: M35b, M38, M42, M43 Done.
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make root: prog/.
- Sources: 0002-development-plan/M44, project.md ACC-02/03, VIS-03, A06/A07/A23.
- Existing decisions: ADR0023 (город), ADR0044 (lifecycle), ADR0045/0047 (календари), ADR0046/0048 (связи).

## Goal
Администратор из своего кабинета находит и просматривает/редактирует холдинги,
локации, комнаты, профили и расписания, видит все бронирования и историю,
скрытые записи и внутренние комментарии, выполняет разрешённые существующие
действия без нарушения неизменяемости роли, истории и правил отмены.

## Scope
Пути относительно prog/. Использовать существующие API, формы и TasksTree UI-kit.
S01–S06 разделены по ресурсу и действиям; готовые функции проверяются, а не переписываются.
- pages/admin-accounts/ui/AdminAccountsPage.tsx — входы в бронирования/историю связей.
- pages/holding/ui/HoldingPage.tsx и pages/location-editor/ui/LocationEditorPage.tsx —
  административная навигация; существующие holding/location/room editors, schedules,
  owner-calendar и rental-terms проверяются без необязательных правок.
- features/practitioner-city/api/practitioner-city.ts,
  model/use-practitioner-profile.ts, ui/PractitionerCityPanel.tsx —
  повторное использование формы города для конкретного admin target.
- pages/admin-practitioner/ui/AdminPractitionerPage.tsx — город и существующие
  content/services/activities/publication/schedule, корректные состояния доступа.
- scripts/m44-admin-probe.mjs, scripts/m44-admin-cases.mjs, scripts/m44-admin-extra-cases.mjs — адресная приёмка
  существующим Playwright/fixtures; запускается через существующий make sh.
- memory/plans/0038-m44-admin-screens.md, 0025-task-descriptions-index.md,
  0002-development-plan.md, 0002-development-map.html, memory/status.md —
  постановка и фактический прогресс; .cache/m44/ — evidence.
- При обнаружении дефекта в готовом ресурсе сначала назвать точные дополнительные
  файлы и причину. Новые API/data model/dependencies не входят в текущее решение.

## Constraints
Все проектные операции только прямым SSH taskstree-local с cd в указанный корень;
shell=/bin/sh, login=false. Runtime/Node/pnpm/browser — Docker через Make.
Playbook не применяется. Применимые prog rules соблюдаются.
Чужой dirty overlay (media/migrations/прочие исправления) сохранять.
Demo/main DB/runtime не менять; собственные fixtures удалять с проверкой cleanup.
Не коммитить, не push/deploy. Новых dependencies/config/migrations/API нет.
Медиа B009 и остальные backlog-функции исключены прямым решением владельца.
Существующие backend permissions обязательны: заблокированные/скрытые ресурсы
доступны admin, данные удалённых аккаунтов сохраняются read-only согласно действующим
политикам; роль не редактируется. Нельзя менять booking snapshots/цену/интервал
или восстанавливать отменённые брони. Администратор не impersonates пользователя.
A06/A07/A23 проверяются отдельно: выполнение lifecycle не доказывается одним UI.
Не объявлять Done при непройденных проверках или неустранённых blocker.

## Done when
- Все S01–S06 выполнены; для каждого ресурса есть воспроизводимая запись результата.
- make -C prog SHELL=/bin/sh check PASS; scoped git diff --check PASS.
- Адресная browser/API приёмка через make -C prog SHELL=/bin/sh sh:
  node scripts/m44-admin-probe.mjs; evidence .cache/m44/, browser JS errors=0,
  данные сохраняются при reload, есть negative-access checks и owned cleanup PASS.
- Существующие адресные проверки: make -C prog SHELL=/bin/sh lifecycle-api,
  lifecycle-browser, association-ui-test, targeted booking-cancellation API/browser,
  owner-calendar-probe — PASS для затрагиваемого admin поведения.
- Скрытые объекты доступны только по разрешённым private paths; guest/чужой owner/
  practitioner не получают admin данные. История отмен и связей доступна admin.
- Город admin-профиля меняется существующим API; target изоляция и обновление
  города/зоны/расписания проверены. Неизменяемость role сохранена.
- Схема/roadmap/index/status отражают реальный результат, не преждевременное Done.

## Milestones
### S01. Холдинги
Проверить admin accounts → holding → edit, сохранение названия/контактов,
скрытый/blocked/read-only deleted target. Навигация назад в admin accounts.
Done when: соответствующие m44 browser/API cases PASS.

### S02. Локации и комнаты
Проверить путь от holding, content/contacts/map viewing, room editor/equipment/
rental settings, скрытые записи; сохранить существующую map semantics.
Done when: m44 cases PASS; нет новых запросов карты при обычном просмотре.

### S03. Профиль мастера
Добавить admin city target в существующую форму; проверить content/contacts/
activities/services и повторное чтение после сохранения, errors/empty/loading.
Done when: m44 city/profile cases PASS, check PASS.

### S04. Расписания и календарь
Проверить room weekly/exceptions, practitioner informational weekly/exceptions,
day/week/month, location timezone и внутренние комментарии manual blocks.
Done when: m44 cases и owner-calendar-probe PASS.

### S05. Бронирования и история
Проверить admin list/detail для всех участников, cancelled/completed history,
snapshots/current contacts, servicing; вход из admin accounts.
Done when: m44 cases и booking-cancellation-probe PASS.

### S06. Административные действия и финальная приёмка
Проверить block/unblock/delete, A06/A07/A23, double-confirmation,
причины/историю, read-only admin associations; role mutation отсутствует.
Done when: lifecycle-api/browser, association-ui-test PASS; final check,
review, memory/dashboard и cleanup завершены.

## Progress
- [x] Проверены host/cwd, инструкции, зависимости и существующие admin routes/API.
- [x] S01 — холдинги.
- [x] S02 — локации и комнаты.
- [x] S03 — профиль мастера.
- [x] S04 — расписания и календарь.
- [x] S05 — бронирования и история.
- [x] S06 — действия и финальная приёмка.

## Surprises & discoveries
- 2026-11-02: Git/Make находятся в prog/, не в корне TakeRoom.
- 2026-11-02: большинство admin routes/forms уже существует; в admin profile
  отсутствует city editor при наличии PUT admin/practitioners/:id/city.

## Decision log
- 2026-11-02: продолжить существующие admin API/UI, без нового data model или API.
  Объём полного M44 включает проверку ранее реализованных экранов.

## Handoff — 2026-11-02
Реализация частичная: admin city panel на существующем API, cache invalidation,
navigation accounts→bookings/associations и holding→accounts; создан адресный probe.
S01–S06 не приняты. check-1: лишний аргумент http.put (исправлен).
check-2: complexity11 LocationEditorPage (добавленная ссылка ещё не удалена:
попытка точной замены не совпала с форматированием).
check-3: дополнительно чужой location-search-source.service.ts:23,
Property status does not exist on {id,name,visible}. Полные логи .cache/m44/check-{1,2,3}.log.
Build/browser/API не запускались из-за && gate.
После ответа владельца: удалить только свою дополнительную строку admin Link из
LocationEditorPage; в m44-admin-cases S01 использовать реальную кнопку
«Сохранить данные» (сейчас «Сохранить»); проверить остальные selectors до запуска.
Затем scoped format/check, build и probe через существующий make sh,
остальные planned gates и review. Не менять чужой location-search-source.
Требуется полноценная приёмка: наличие исходников probe не означает PASS.

- 2026-11-02: владелец ответил «согласовано»: продолжить исправления и полную приёмку; история3 check сохранена. Собственная admin-link complexity устранена удалением добавленной строки.

- 2026-11-02: check4 PASS; initial M44 API/browser10 PASS. Добавлены m44-admin-extra-cases для оставшихся критериев contacts/offerings, city errors и weekly/exceptions/read-only owner. M31 API10 PASS, upgrade-case FAIL undefined/null на чужом migration overlay; применяется согласованная scoped проверка: отдельно browserProbe и cleanup, без изменения чужих миграций.

## Outcome & acceptance — 2026-11-02
Полный M44 завершён существующими admin forms/API плюс city editor и навигация.
S01–S06 проверены на owned DB; медиа/backlog, данные demo/main DB и чужие изменения сохранены.
Production diff: шесть UI-файлов; LocationEditorPage не входит (своя ссылка удалена,
последующая actorId правка другого исполнителя сохранена).
- make -C prog SHELL=/bin/sh check: check4 и check-final PASS.
- make -C prog SHELL=/bin/sh booking-confirmation-build PASS.
- Через make -C prog SHELL=/bin/sh sh, node scripts/m44-admin-probe.mjs:
  финальные14 PASS (12 функциональных, JS0, verified DB cleanup).
- В том же Docker/Make: booking-confirmation-probe lifecycle11/lifecycle-races19,
  lifecycle-browser7, association-ui-probe15, owner-calendar-probe17 PASS.
- booking-cancellation-probe: API10 PASS, затем unrelated synthetic upgrade FAIL;
  отдельно booking-cancellation-browser.browserProbe8 PASS и обе owned DB
  (обычная и upgrade) проверенно удалены. Миграции не изменялись.
  Уточнение gate: для M44 приняты адресные API/browser cancellation checks;
  полный migration-upgrade PASS не заявляется и не входит в UI scope.
- make storybook-build + .cache/m44/storybook-check.mjs через make sh:
  пять состояний CityPicker + JS0 PASS.
- scoped diff --check PASS; review и hashes: .cache/m44/review.md,
  source-hashes.json; screenshots визуально проверены (profile/calendar).
- Новых API/deps/миграций нет; архитектурный ADR не требуется.
- Commit/push/deploy не выполнялись. Нет открытых вопросов по M44.

## Noticed, not fixed
scripts/booking-cancellation-upgrade.mjs исключает m31 tags из prior journal,
но оставляет последующие миграции: синтетическое обновление получает undefined
в cancellation вместо null. Это отдельный дефект старого migration probe;
история, реальные API и browser cancellation прошли.

- Live dashboard http://192.168.56.102:21380/: exact HTML, M44 SVG/ARIA/details, plan hash/counters, JS0 —4/4 PASS. Summary .cache/m44/acceptance-summary.json; hashes9 unchanged.

## Publication — 2026-11-02
По поручению владельца diff/check/commit/GitHub выполнены. Implementation 23bb2467f00b9c40cdadeba9cef52aa1648de027 опубликован в main; remote SHA подтверждён. Scoped14 файлов, working/exact-tree make check, exact M44 API/browser14/cleanup и live dashboard4 PASS. Evidence .cache/m44/release/. Чужие изменения и demo/main DB сохранены.
