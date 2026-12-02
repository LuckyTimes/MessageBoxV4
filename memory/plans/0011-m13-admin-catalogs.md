# 0011. М13 — административный интерфейс общих справочников

- Status: Done — 2026-11-01.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true — владелец поручил проверить описание и выполнить М13 в полном объёме при отсутствии вопросов.
- Roadmap: [М13](0002-development-plan.md); зависимости: [М11](0009-m11-admin-accounts.md) и [М12](0010-m12-shared-catalogs.md) — Done, подтверждены реализацией, ADR0020 и актуальным status.
- Related ADRs: [0011](../decisions/0011-domain-boundaries.md), [0016](../decisions/0016-ui-kit-delivery.md), [0017](../decisions/0017-accounts-auth.md).
- **Описание готово:** Goal/Scope/Constraints/Done when присутствуют; вопросы ниже разрешены действующими контрактами и инфраструктурой. Запуск разрешён владельцем 2026-11-01.

## Goal
Дать администратору русский desktop-интерфейс создания, переименования, скрытия и восстановления оборудования, профессиональных деятельностей и услуг, включая управление связями услуги с несколькими деятельностями через готовый API М12.

## Scope
Пути относительно prog/: apps/web/src/features/admin-{equipment,activities,services}/, apps/web/src/pages/admin-{equipment,activities,services}/, apps/web/src/app/router.tsx; формы и stories используют установленный UI-kit. Для доступной навигации нужны также apps/web/src/pages/account/AccountPage.tsx и apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx (отдельный этап S02b).
Документы: этот план, memory/status.md, roadmap, development-map и индекс описаний. Backend, contracts, зависимости и конфигурация не меняются. Одноразовые ручные browser/API probes и отчёты — только .cache/m13/ на local через существующий make sh, без новых тестовых исходников в Git.

## Constraints
- Все чтения/изменения/проверки только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS; без Bash, проектных копий/временных материалов на VM, дополнительных sandbox и переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Следовать AGENTS, rules/workflow, frontend, contracts, security; перед кодом — code-quality. Playbook не применяется; Superpowers не запрошены.
- Использовать установленный UI-kit и Storybook по ADR 0016, без смены версий/новых зависимостей. Приложение и stories используют одни формы.
- app → pages → features → shared; нет feature→feature imports. Fetch только в shared/api, ответы проходят schemas contracts, server state — TanStack Query.
- Admin-only UI не заменяет серверные права М10/М12. Origin/header/session policy ADR 0017 сохраняется; сессии/пароли не попадают в URL, stories или отчёты.
- Скрытие сохраняет IDs и связи, не равно удалению. Hide activity не скрывает service; restore activity не раскрывает отдельно hidden service. Настройки выбранных услуг мастера не изменяются.
- Полный М13 разрешён этим поручением; этапы выполняются последовательно, каждый ≤10 файлов с учётом памяти. Не создавать универсальный CRUD framework, новые фильтры/импорт/массовые операции или product limits без согласования.
- Первоначальная реализация — без commit/push; отдельное поручение владельца 2026-11-01 разрешило diff/check/commit/GitHub push М13. Без reset демо, новых тестов в Git и исправления постороннего кода. Изменение API/зависимостей/config требует отдельного согласованного scope.

## Out of scope
Backend/миграции справочников — М12. Выбор оборудования комнат, деятельности/услуги профиля, цены/длительности, публичные страницы и поисковые фильтры — последующие пакеты. Нет удаления definitions, администрирования городов или редактора услуг как бронирований. М13 не закрывает полные A08/A09/A32.

## Context for a new agent
Источники: [CAT-01–02](../project.md#cat-01), [PRF-02–03](../project.md#prf-02), A08/A09; полный scope строки М13 в roadmap.
Router содержит /admin/accounts с AuthRoute roles=['admin']; AccountPage и AdminAccountsPage — точки входа. М11 и М12 реализованы. HttpClient поддерживает GET/POST/PATCH/PUT и session-revision; clearSession удаляет private queries/mutations. Все list/response/request schemas уже экспортированы из @app/contracts.
Нет room/profile consumers: приёмка касается admin UI и public catalog GET. Полные A08/A09/A32 остаются открытыми.

## Acceptance (observable)
- Admin открывает каждый из трёх справочников, создаёт и переименовывает запись, видит состояние visible/hidden и восстанавливает скрытую запись.
- Скрытые записи остаются доступны администратору для управления; пользовательский выбор/чтение М12 исключает их. Перезагрузка страницы сохраняет результат сервера и те же IDs.
- Услуга может быть связана с несколькими деятельностями и отображается один раз; изменение связей не создаёт копию услуги.
- Hide одной/всех деятельностей не скрывает связанную visible услугу. Hide услуги скрывает её независимо от деятельности; restore деятельности не восстанавливает hidden услугу.
- Ошибка сохранения не показывается как успех; pending препятствует случайному повторному submit, формы сохраняют исправляемый ввод. Состояния loading/empty/error и labels доступны в каждом экране.
- Guest/owner/practitioner не управляют справочниками через прямой URL или API. Истечение сессии не оставляет доступными административные данные.
- A08/A09 принимаются только в части справочника и уже существующих потребителей; отсутствие будущих rooms/profiles явно записывается как граница проверки, без фиктивных UI или полного закрытия сценариев.

## Questions / readiness gate
Закрыто S01 по фактическому коду 2026-11-01:
1. ADR0020 и packages/contracts/src/{equipment,activities,services}.ts: GET /api/v1/admin/catalogs/{resource} возвращает items всех записей с id/name/visible; services имеют activityIds. POST создаёт (201), PATCH /:id/name, PUT /:id/visibility, PUT services/:id/activities (200). Ошибки 400/401/403/404/422; имена trim, 1–120 Unicode code points без controls, одинаковые разрешены; порядок createdAt,id, без пагинации.
2. Связи заменяются атомарно; пустой набор разрешён. Редактор — отдельная именованная форма с checkboxes всех activities, включая hidden с явной меткой; сохранение name и links — разные действия согласно отдельным endpoint, без ложной общей атомарности.
3. /admin/catalogs/equipment, /admin/catalogs/activities, /admin/catalogs/services под существующим AuthRoute; ссылки из account и admin accounts, взаимная навигация. Hidden доступны без фильтра; действия «Скрыть»/«Восстановить». Конкурентные записи следуют текущему server processing order; нового conflict protocol нет.
4. Будущих room/profile forms нет. Инвалидация каталожных query keys после успешной записи; public GET проверяется настоящим API.
5. Приёмка: существующий adminFixture создаёт собственную БД, synthetic admin/owner/practitioner и удаляет только свои ресурсы; пароли/session не сохраняются. Browser через установленный Playwright и Vite preview на случайном localhost port, /api proxy в fixture. URL выше; команды ниже. Demo data не затрагиваются.
Открытых вопросов/блокеров нет.

## Milestones
Каждый этап включает этот план и `memory/status.md` (2 файла, учтены в итогах). Если понадобятся CSS Modules/дополнительные компоненты, перечислить их и разделить этап до превышения 10. Не создавать заранее неиспользуемые заготовки.

### S01. Уточнить API и интерфейсные границы
Changes: этот план, status — 2 файла; если возникает новое архитектурное решение, отдельный ADR со свободным номером, итог до 3.
Steps: сверить готовые М11/М12, закрыть Questions, определить маршруты/компоненты/сценарии и уточнить пути S02–S06.
Done when: D; API и UI scope согласованы, каждому сценарию соответствуют работающий endpoint/данные и точная команда проверки. Блокеры сохраняют отметку частичной неготовности.

### S02. Экран оборудования
Changes: `apps/web/src/features/admin-equipment/api/equipment.ts`, `model/use-equipment.ts`, `ui/EquipmentList.tsx`, `ui/EquipmentForm.tsx`, `index.ts` внутри admin-equipment; `apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx`, `index.ts` внутри page; `apps/web/src/app/router.tsx`; плюс память = 10.
Steps: подключить list/create/rename/hide/restore API и admin route; invalidation актуальных данных после подтверждённого ответа, labels/pending/error.
Done when: C/D; browser/API smoke S01 подтверждает операции, сохранность ID после restore и отказ non-admin; UI не скрывает неуспешную запись за optimistic success.

### S02b. Навигация администратора
Changes: AccountPage.tsx, AdminAccountsPage.tsx, этот план, status — 4 файла.
Steps: ссылки к трём справочникам из существующей admin области и аккаунта.
Done when: browser smoke открывает все три routes по ссылкам.

### S03. Экран профессиональных деятельностей
Changes: `apps/web/src/features/admin-activities/api/activities.ts`, `model/use-activities.ts`, `ui/ActivitiesList.tsx`, `ui/ActivityForm.tsx`, `index.ts` внутри admin-activities; `apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx`, `index.ts` внутри page; `apps/web/src/app/router.tsx`; плюс память = 10.
Steps: отдельный управляемый ресурс; использовать ответы сервера, не каскадировать hide/restore на услуги в клиентском состоянии.
Done when: C/D; smoke подтверждает CRUD без delete, admin доступ к hidden activity, независимость связанных услуг через API М12 и отсутствие потери связей.

### S04. Экран услуг
Changes: `apps/web/src/features/admin-services/api/services.ts`, `model/use-services.ts`, `ui/ServicesList.tsx`, `ui/ServiceForm.tsx`, `index.ts` внутри admin-services; `apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx`, `index.ts` внутри page; `apps/web/src/app/router.tsx`; плюс память = 10.
Steps: создать самостоятельный список услуг и форму definition; повторять правила S02 без универсального CRUD-слоя. Create принимает пустые activityIds; редактирование связей отдельно в S05.
Done when: C/D; smoke подтверждает create/rename/hide/restore услуги и однократное отображение, независимо от числа/видимости activities; без профильной цены/длительности.

### S05. Редактор связей service–activity
Changes: `apps/web/src/features/admin-services/api/services.ts`, `model/use-services.ts`, `ui/ServiceActivitiesEditor.tsx`, `ui/ServicesList.tsx` внутри admin-services; плюс память = 6.
Steps: реализовать утверждённый редактор нескольких связей, получать options через API/contract в этом срезе без импорта admin-activities; сохранять hidden links согласно М12 и показывать отказ атомарно.
Done when: C/D; одна услуга связывается с двумя activities, hide/restore не теряет links; restore activity не раскрывает hidden service. UI не меняет selections мастера.

### S06. Storybook и приёмка
Changes: `apps/web/src/features/admin-equipment/ui/EquipmentForm.stories.js`, `apps/web/src/features/admin-activities/ui/ActivityForm.stories.js`, `apps/web/src/features/admin-services/ui/ServiceForm.stories.js`; этот план, status, `memory/plans/0002-development-plan.md`, development-map и индекс описаний — 8 файлов.
Steps: stories тех же компонентов без credentials; весь согласованный smoke на настоящем API/UI, проверка refresh и ролей, фиксация доступных consumers и границ A08/A09.
Done when: C/D и Acceptance подтверждены в scope М13; полные A08/A09 и будущие пакеты не закрыты автоматически.

## Done when
Описание готово к реализации после закрытия Questions/S01 и проверки зависимостей. М13 готов только после работающих трёх экранов/редактора связей, S02–S06 и наблюдаемой приёмки; Draft и lint/typecheck отдельно этого не доказывают.

## Verification
Команды приёмки (только local, Docker/Make):
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'` → lint/types успешны.
- Финальный C: PASS; web targeted types/lint PASS (.cache/m13/check.log, web-check.log).
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/plans/0011-m13-admin-catalogs.md'`; новый untracked документ отдельно проверить на структуру, ссылки и whitespace.
- Browser/API: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && printf "%s\n" "node .cache/m13/browser-probe.mjs" | make -C prog SHELL=/bin/sh sh'` → 27/27 PASS, .cache/m13/results.json; собственная БД удалена.
- Storybook build: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh storybook-build'`. Browser stories: тот же SSH/cd, printf "%s\n" "node .cache/m13/storybook-probe.mjs" | make -C prog SHELL=/bin/sh sh → 13/13 PASS, .cache/m13/storybook-results.json.
- Скриншоты: .cache/m13/services.png, storybook-links.png, login.png. Ручные scripts остаются в .cache/m13; это acceptance probes, новых тестов в Git нет.
- Contracts здесь не меняются; если выявлен пробел, сначала согласовать исправление М12 с его C/restart API и пересчитать scope. Новые автотесты и полный suite этим описанием не разрешены.

## Progress
- [x] S01 — готовность описания: вопросы закрыты существующими API/ADR.
- [x] S02 — оборудование.
- [x] S02b — навигация из account/admin accounts.
- [x] S03 — деятельности.
- [x] S04 — услуги.
- [x] S05 — связи.
- [x] S06 — stories и приёмка: check PASS, browser/API27/27, Storybook13/13.

## Surprises & discoveries
- 2026-11-01: У Button UI-kit доступное имя задаётся label, не aria-label; сверены установленные action-types.d.ts, исправление подтверждено полным browser27/27.
- 2026-11-01: После PASS общего check параллельный М16 добавил lint errors в holdings.ts/locations.ts; финальный общий gate затем PASS после исправлений их исполнителем, эти файлы не изменялись исполнителем М13.
- 2026-11-01: Draft устарел: М11/М12 Done. Scope и readiness актуализированы без нового API или архитектуры. Историческая запись ниже относится к подготовке Draft.
- 2026-11-01: admin/catalog features ещё отсутствуют; М11/М12 только описаны. Проверка глобальных consumers остаётся зависимой от их фактического появления.

## Decision log
- 2026-11-01: Полный М13 выполнен по поручению владельца, без новых architectural/API решений. Smoke в owned БД, сохранён scope будущих consumers; новых пакетов не запускали.
- 2026-11-01: подготовлен только Draft; вопросы сохранены перед реализацией, новые API/архитектурные решения не приняты.

## Outcome & retrospective
Три защищённых admin screens и редактор service–activity реализованы. Browser/API27/27 и Storybook13/13 PASS. Query invalidation после server success, pending guard, ошибки и сохранение ввода, hidden links, независимость visibility и session cleanup проверены. Нет room/profile consumers, поэтому полные A08/A09/A32 не закрываются. Demo не пересобиралась, commit/push нет. Финальный общий make check PASS после исправлений М16 его исполнителем; М13 Done.

## Итоговая проверка описания и результата
- Goal: выполнен — три русских desktop admin screens и service–activity editor.
- Scope: три feature/page slices, router, две точки навигации, три story files и перечисленная память; backend/contracts/dependencies/config не менялись исполнителем М13.
- Constraints: SSH host=vladimir-CompName, cwd=/home/vladimir/Documents/TakeRoom; tooling Docker/Make, никаких проектных материалов на VM.
- Done when: S01–S06 завершены; check, targeted web lint/types, browser/API27/27, Storybook build+13/13, diff-check PASS. Проверены loading/empty/error, сохранение ввода/links при сбое, права и expiration на каждом route.
- Доступ: /admin/catalogs/equipment, /admin/catalogs/activities, /admin/catalogs/services; ссылки из /account и /admin/accounts. Live demo требует отдельной пересборки web; тестовый preview закрыт после owned приёмки.

- Live dashboard: node .cache/m13/dashboard-probe.mjs через тот же SSH/make sh → 3/3 PASS: HTML совпадает с memory/plans/0002-development-map.html, SVG/details М13 «Готово», counters актуальны, JS errors0 (.cache/m13/dashboard-results.json).

## Публикация М13
- 2026-11-01: Владелец поручил diff, make check, commit и GitHub push. Source review и повторный make check PASS (.cache/m13/publish-check.log). Scope публикации — только М13; параллельный М16 и сторонние Draft/исправление dashboard остаются вне коммита. Backend/contracts/dependencies не менялись, demo не пересобиралась. Следующий шаг — commit/push и сверка remote SHA.
- 2026-11-01: Code commit c67aa0906c6e3ec8d40193d3a99c0be7aaa3aa7d опубликован в LuckyTimes/TakeRoom main; push успешен, git ls-remote подтвердил SHA. Отдельная запись публикации в памяти; реализация не менялась, demo не пересобиралась.
