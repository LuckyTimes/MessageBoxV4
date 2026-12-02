# K078-home — Финальная общая композиция поиска на главной

Status: Ready after accepted K06b, K07a–K07d and K08a–K08d.
Parent: plan0063 K07/K08; ADR0057. Date: 2026-11-05.
Автор описания: отдельный k078_home_description; реализация — другой новый агент.

## Goal

Завершить обязательную интеграцию главной: выбранная Anthropic hero-композиция, равноценный переключатель «Специалиста / Пространство» и действующий поиск каждого направления. Обе формы используют один production SearchBar из K07b через свои feature-компоненты, реальные справочники, фильтры и URL. Сохранить существующую встроенную выдачу помещений, восстановление города, booking context и возврат по истории. Это закрывает промежуточность K06b только после фактической browser-приёмки; не подменять результат двумя ссылками или mock-формой.

## Scope

Пути относительно /home/vladimir/Documents/TakeRoom/prog. Ровно восемь разрешённых файлов:

1. apps/web/src/pages/home/ui/HomePage.tsx — page-level композиция двух feature public exports, URL direction, hero и переключатель.
2. apps/web/src/pages/home/ui/HomePage.module.css — финальные локальные layout/типографика/равные входы/узкая ширина.
3. apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx — минимальный optional embedded prop, отсутствие собственного main/h1 в embedded, сохранение Home marker в submit/reset.
4. apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css — только необходимый embedded layout без изменения standalone и принятых K08 стилей.
5. apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js — сохранить существующие exports, добавить адресную embedded композицию на той же реализации, если нужен Browser/Storybook reference.
6. memory/verification/0063-K078-home.md — baseline, точные команды/inline probe, результаты, source comparison, ограничения и host/cwd.
7. .cache/plan0063/K078-home-desktop.png — реально проверенная финальная главная, desktop.
8. .cache/plan0063/K078-home-narrow.png — реально проверенная финальная главная, narrow.

Не менять LocationSearch TSX/CSS, оба model/search-params.ts/API/hooks, SearchFilters/LocationFilters и их дочерние controls, shared SearchBar/FilterDialog/core, shared/public-city, router/AuthRoute/AppLayout, contracts, feature indexes, Home model/use-api-health.ts, конфиги/Make/dependencies и исходный proposal. Оба feature indexes уже экспортируют нужные компоненты. Если принятая реализация предшественников требует дополнительного файла — сообщить координатору до записи, не расширять scope молча.
Существующий ignored apps/web/dist и dist/storybook могут обновляться сборкой. Не создавать отдельные probe/server/fixture/test файлы; scripts только stdin Make/Docker. Общие plan/status/graph ведёт координатор.

## Sources and verified boundaries

- Актуальные применимые AGENTS.md; status/project, plan0063, ADR0057, K01 R01/R04/R37; rules/frontend.md, architecture.md, workflow.md, code-quality.md, testing.md.
- K06b.md; K07a/b/c/d.md; K08a/b/c/d.md и их фактические принятые reports/source. Эти описания подготовлены до реализации: не восстанавливать legacy JSX поверх принятого кода.
- pages/home/ui/HomePage.tsx и CSS; features/location-search/index.ts и ui/LocationSearch.tsx; features/practitioner-search/index.ts и ui/PractitionerSearch.tsx/CSS/stories.
- Оба model/search-params.ts; shared/public-city/use-restored-city.ts; features/practitioner-search/api/search.ts; shared/booking-context.
- artifacts/design-round4-2026-11-04/anthropic/round4.js home/searchBox и round4.css .r4-home/.r4-intro/.r4-paths; production SearchBar/SegmentedControl и K05 conventions.
- Current Home использует useSession(30000), actorId и practitioner-only canPrice, embedded LocationSearch. PractitionerSearch пока не имеет embedded prop; public index уже есть.
- LocationSearch formParams создаёт новый query из поддерживаемых полей и holdingId/locationId; PractitionerSearch formParams также создаёт query заново. Любой неизвестный marker потеряется после submit, если ограничиться чтением mode в Home.
- PractitionerSearch submit/reset/paginate находятся в локальном useSearchState; model parseSearch выбирает только реальные business fields. useRestoredCity не пишет URL и не передаёт UI marker в API.
- Mock home показывает specialists первым и default masters; production default без marker сохраняется room-поиском для совместимости прежних Home URL. Это явная адаптация состояния, а не иной визуальный дизайн; оба входа равнозначны.

## Constraints

- Одна задача — один новый исполнитель; не делегировать и завершить работу после результата. Автономное выполнение разрешено владельцем, реальные вопросы сообщать координатору.
- Каждая проектная команда — прямой ssh taskstree-local с одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom. Shell=/bin/sh, login=false; без Bash. Самостоятельно hostname/pwd до первого чтения актуальных /home/vladimir/AGENTS.md, AGENTS.md и prog/AGENTS.md.
- Все чтения, анализ, правки, browser, отчёты и временные материалы только local внутри проекта через SSH. Node/pnpm/browser только существующий Make/Docker, включая make -C prog sh stdin. VM только agent/model/auth; никаких копий проекта/credentials и дополнительных sandbox.
- Постоянные блоки и чужой dirty baseline сохранить. Playbook исключён; Superpowers и Orca не применять. Без API/DB/dependencies/packages/config, commit/push/reset/restore/clean.
- Не добавлять новый бизнес-поиск, data fetching в Home, feature→feature imports, shared state/context/store, копию форм, speculative options или helpers. Page импортирует только публичные #features/location-search, #features/practitioner-search, #features/auth и #shared/ui.
- Optional embedded?: boolean — внутренний presentation contract существующего PractitionerSearch, default false. Самостоятельный /public/practitioners сохраняет прежние semantics и query handling. Это не изменение HTTP API.
- Не передавать marker в backend/query keys manually; бизнес-модели не менять. Не переносить demo Москва/список городов/даты/фиксированные длительности/опыт/услуги/фотографии/регистрацию. Реальные поддерживаемые поля двух поисков различаются и остаются таковыми.
- Формы и результаты монтируются только для активного направления. Не держать два скрытых active query-модуля, две формы или вложенный main. Не синхронизировать URL в effect: направление выводится из query; изменения — обработчики.
- После трёх неуспешных исправлений одного check остановиться и сообщить, сохранив счётчик. Не ослаблять проверки, не маскировать browser locator failures под продуктовые дефекты или наоборот.

## Work

1. Проверить принятые prerequisites и baseline восьми путей; SHA256 неизменяемых LocationSearch, обоих search-params/API, shared SearchBar/FilterDialog/city/booking-context, router/guards. Сохранить текущие экспорты stories и важные standalone стили.
2. Home читает URL marker search=practitioners: только точное значение включает masters, отсутствие/неизвестное значение означает rooms. Это UI-only marker; для rooms canonical URL marker отсутствует. Не переименовывать существующие business keys.
3. Переключатель production SegmentedControl имеет два равных пункта «Специалиста» и «Пространство», понятное имя группы и видимый keyboard focus. Не создавать третью собственную реализацию выбора. Выбранное значение отражает URL; same-value click не добавляет history entry.
4. При смене направления создать новый query с имеющимися cityId/cityName/timezone и marker только для specialists. Не переносить holdingId/locationId, equipmentIds/price, activityId/serviceIds, start/end/durationMinutes и offset между разными направлениями: их значения/семантика несовместимы. Использовать normal push navigation, чтобы browser Back восстановил точный предыдущий URL вместе со всеми фильтрами. Токен города не сериализовать; useRestoredCity восстанавливает его обычным способом. Несохранённый draft не превращать скрыто в применённый фильтр.
5. Home рендерит один feature: LocationSearch с прежними actorId/canPrice и embedded; либо PractitionerSearch embedded. Home владеет единственным main/h1; оба embedded модуля — section без собственного catalog intro/h1. В embedded masters сохранить предупреждение об информационных часах, все feedback/validation/options states, формы и результаты. Standalone masters остаётся прежним main/intro.
6. В PractitionerSearch прокинуть embedded в локальное useSearchState только ради URL marker:
   - submit: после существующего formParams установить search=practitioners только при embedded; parseSearch и одинаковый-query refetch сохранить;
   - reset: прежняя очистка city/validation/resetVersion, но query в embedded равен только search=practitioners; standalone по-прежнему пустой;
   - paginate уже клонирует текущие params, marker должен оставаться; не добавлять новый offset алгоритм;
   - city change, filter apply/reset/cancel, native validation и retry не должны переключать направление. Marker сохраняется при каждом принятом submit. Room submit/reset остаются прежними и всегда дают default rooms без marker.
7. Не добавлять marker через hidden input, который model не читает. Не менять formParams ради сохранения произвольных query keys. Внешние каталожные ссылки из Home сохраняют обычные /public/locations и /public/practitioners; активный query можно передать только соответствующему каталогу с удалённым UI marker, без смешения ключей двух направлений.
8. Финальный Home CSS следует .r4-home/.r4-intro/.r4-paths и реальным production tokens. Один нейтральный заголовок про специалиста/пространство, без нового слогана; одинаковый визуальный вес направлений. Формы используют уже принятый SearchBar, реальный FilterDialog и реальную выдачу, не копию demo searchBox. Desktop/narrow не имеют горизонтального overflow. Room-only guide не возвращать после K06b.
9. Добавить только необходимую embedded story в existing PractitionerSearch.stories.js по принятому K05/K08 стилю; legacy exports сохранить. Данные демонстрации допустимы только в story/перехваченных browser fixtures и не идут в production source. Если файл уже проверяет embedded без новой story, не менять ради формальности.
10. Выполнить checks и адресный браузерный сценарий ниже. Отчёт явно отличает verified UI/mock-API от реальной серверной приёмки. Передать координатору результат, не начинать K09/K19.

## Verification

Через прямой SSH из корня TakeRoom, shell=/bin/sh, login=false:

- make -C prog check → PASS.
- make -C prog sh со stdin: pnpm --filter @app/web run build → PASS; build нужен для проверки реального Home route.
- При изменении story: pnpm --filter @app/web run storybook:build через тот же Make/Docker → PASS; существующие IDs сохранены.
- make -C prog sh со stdin node --input-type=module: установленный playwright/chromium и node:http createServer на 127.0.0.1:0 раздают только apps/web/dist с корректными MIME и SPA fallback для routes. До goto перехватить все **/api/** и отвечать schema-valid fixtures по actual contracts. Read-only POST /public/practitioners/search и /public/geography/cities/search перехватить и проверить payload; ни один запрос не выпускать в реальный backend. Неизвестный API/mutation — abort и ошибка. Server/browser закрыть finally, без новых файлов сервера/туннеля.
- Точный inline script, fixtures, URLs/payload assertions и результаты сохранить в verification. Browser source взять из принятых K06/K07/K08 reports; не импортировать top-level probes и DB fixtures.
- git -C prog diff --check -- apps/web/src/pages/home/ui apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js memory/verification/0063-K078-home.md → PASS. Untracked report дополнительно проверить newline/trailing whitespace через Node stdin.

Browser cases:
1. / без marker и старый room query отображают room форму/результаты; единственный main/h1, canPrice false для guest/owner/admin, true только practitioner. Existing room bookingHref сохраняет допустимый booking context. Уточнение координатора: baseline safeReturnTo исключает /, поэтому Home returnTo не создаётся; browser Back сохраняет Home query. Shared allowlist не расширять.
2. /?search=practitioners с валидными filters сразу показывает masters; refresh сохраняет направление, город восстанавливается и markers отсутствуют в request payload. Неизвестный marker не вызывает API/redirect нового типа.
3. Pointer и keyboard switch в обе стороны: выбранный aria state, город сохранён, несовместимые keys/offset отсутствуют; один активный feature. Back/Forward восстанавливают точные URLs, активный режим и применённые фильтры/выдачу.
4. В обоих режимах выбрать/сменить/очистить реальный город через fixture city search, отправить форму; затем применить/отменить/сбросить дополнительные фильтры. Активное направление не меняется; его реальные URL/business payload корректны. In-place city draft без submit не переписывает URL и не сериализует selectionToken.
5. Masters submit повторных params делает прежний refetch; reset очищает business query, сохраняя marker, pagination сохраняет marker. Rooms submit/reset сохраняют default rooms и прежнюю семантику. Reset/submit после переключения не возвращают незаметно старое направление.
6. City restore pending/error/retry, metadata pending/error/retry, query success/empty/error/retry, invalid interval/native validation: режим и форма не теряются, нет запроса при прежних запретах. Masters informational-hour warning и раздельные совпавшие интервалы сохранены.
7. Переход из room результата в detail/booking сохраняет разрешённый booking context, browser Back возвращает Home URL; masters profile link и Back возвращают прежний Home mode/query. Standalone /public/locations и /public/practitioners smoke подтверждает прежнюю семантику без новых markers.
8. Desktop1440x1000 и narrow390x844, no JS/resource errors/overflow; два PNG из scope. Сверить выбранную композицию hero/switch/search с round4, отдельно перечислить адаптации реальных полей и сохранённой embedded выдачи.

## Done when

- Главная реально переключает два действующих поиска; оба используют один production SearchBar через свои feature-композиции, не mock и не третью форму.
- UI marker стабилен при specialists submit/reset/pagination/city/filter operations, default rooms и прежние Home URLs совместимы. Back/Forward/refresh проверены; маркер не передаётся в API. Standalone routes не изменили поведение.
- Сохранены роль/цены, city restore, URL, booking context, supported filters/интервалы и read-only nature verification. Нет вложенных main, дублированных h1, скрытого второго query UI, feature→feature imports или runtime imports artifacts.
- make check/build и требуемый Storybook build PASS; перечисленные browser cases PASS с честными ограничениями. Не объявлять backend A17/A30/A31/A32 выполненными по mocked browser.
- Изменены только восемь разрешённых файлов либо меньший набор, старые stories/принятые реализации сохранены. Report и screenshots существуют; никаких API/DB/dependency/config changes, commit/push или shared-demo deployment.
- Обязательный остаток финальной Home из K06b/K07/K08 закрывается только при этой приёмке; K19 повторно сверяет route coverage и соответствие всего продукта. Новое описание следующей задачи готовит новый агент.
