# 0038. M41a — публичный поиск мастеров

- Status: Done — полный согласованный объём и все gates PASS
- Owner: владелец проекта
- Created: 2026-11-02
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make root: prog/.
- Dependencies: M25 и M38 Done; ADR0011/0012/0024/0034/0036/0048.
- Execution: полный объём S01–S05 autonomous; поручение «начинай ее делать в полном обьеме», подтверждение гостевого поиска городов «отлично давай сделаем».
- Sources: roadmap0002/M41a; SRCH-01/04/05, CAT-02, SCH-03/04/05, VIS-02/03, ASC-01, A03/A30–A32.

## Goal
Гость получает публичный каталог мастеров и фильтрует его по городу, выбранной локации,
явно выбранной деятельности, всем выбранным услугам и информационным рабочим часам.
Временной поиск возвращает каждое непустое пересечение отдельно в зоне города поиска;
перерывы сохраняются, фактические брони из информационных часов не вычитаются.

## Scope
Все пути относительно prog/. Перед этапом фиксируются точные файлы, до10 на этап.
- packages/contracts/src/practitioner-search.ts, index.ts — additive search contracts.
- apps/api/src/modules/practitioners/application/{search.ts,search.spec.ts,practitioners.facade.ts,default-practitioners.facade.ts}, domain/ и infrastructure/persistence/ — batch read profiles/offering/schedule, createdAt ordering, чистые фильтры и пересечения.
- apps/api/src/modules/accounts/{application,domain,infrastructure/persistence}/ — минимальный batch read активных account IDs через facade без PII.
- apps/api/src/modules/operations/{application,presentation}/, operations.module.ts — поиск, effective visibility, approved location precedence, safe public DTO, guest city lookup.
- apps/api/src/platform/geography/ — отдельный подписанный public city token; private selection tokens сохраняются.
- scripts/practitioner-search-*.mjs, Makefile — targeted unit/real API/dashboard acceptance в существующем Docker tooling.
- memory/decisions/0049-practitioner-search.md — ADR принятого API/read composition.
- memory/plans/{0038-m41a-practitioner-search.md,0002-development-plan.md,0025-task-descriptions-index.md,0002-development-map.html}, memory/status.md — актуальный результат.
- .cache/m41a/ — evidence, логи и manifest собственных ресурсов только на local.

## API and behavior
- POST /api/v1/public/practitioners/search: JSON {cityToken?,locationId?,activityId?,serviceIds?:UUID[],interval?:{startDate,startMinute,endDate,endMinute},offset?,limit?}.
- offset>=0, limit1..100/default20, как M38. Строгая валидация, даты ADR0024, сетка15; положительный полуоткрытый интервал. Никаких rental horizon/minimum/maximum/price filters.
- cityToken — подписанный результат public city lookup. Без locationId он определяет город/зону; без времени и города допустим общий каталог.
- locationId имеет приоритет над cityToken: город/зона берутся из сохранённой географии эффективно видимой локации, profile city игнорируется. Недоступная/несуществующая локация имеет одну нейтральную404 «Страница недоступна». Только текущие approved pairs с видимым мастером.
- Ответ {items:[{practitioner:PublicPractitionerResponse,matchingIntervals:[{startAt,endAt}]}],total,searchCity:GeographyCity|null}. Intersections — ISO8601 с offset зоны searchCity; без time filter matchingIntervals=[]. Public service prices разрешены; account IDs/login/history/internal comments/rental prices отсутствуют.
- Сортировка createdAt ASC, id ASC как стабильный tie-break; pagination/total после всех фильтров и visibility. Услуги AND, activity AND services, категории услуг не подставляются вместо activity.
- Global hidden activity/service не возвращаются и не дают совпадение по соответствующему фильтру. Скрытие категории не удаляет независимо выбранную услугу. Реактивация возвращает сохранённые выборы.
- POST /api/v1/public/geography/cities/search {query}: существующий CityListResponse с подписанными city-only public tokens (audience public-city-search, TTL30min). Нет address lookup/verification/mutations для гостей.
- Общие provider quota/cooldown/abort М15 сохраняются; отдельный public budget key использует существующие лимиты без новых настроек. Public tokens не принимаются authenticated mutations и не требуют аккаунта. Поиск по token не вызывает provider повторно.
- Когда locationId задан, невалидный/просроченный cityToken не меняет его город и не блокирует поиск. Без locationId time interval требует cityToken; самостоятельная timezone от клиента запрещена.
- Часы интерпретируются в profile city, сопоставляются по реальным instant с запросом в search city. Исключения заменяют неделю; [] закрывает дату; midnight и соседние local dates корректны. Касание границ не совпадает; разрывы не склеиваются.
- Нет schedule: общий каталог сохраняется, time-filter исключает. Брони, servicing, blocks и association changes не изменяют schedule; association только ограничивает location filter.

## Constraints
Только прямой SSH taskstree-local с cd в проверенный корень; shell=/bin/sh, login=false.
Node/pnpm/tsc/tests/API выполняются в Docker через Make на local. Не применять Playbook.
Сохранять чужие media/migration/audit изменения. Нет новых dependencies/packages/config,
миграций, изменений demo/main DB/runtime, commit/push/deploy без отдельного поручения.
Владельцы данных — существующие modules; никакого SQL join чужих схем, N+1 по кандидатам,
search index, брокера, cache или изменения booking eligibility. Единый read context ADR0012.
Public visibility по существующему evaluator М34. Private geo permissions сохраняются.
M41b UI, каталоги комнат/цен M39/M40, media B009, auto-city B007 и DST B008 вне scope.
Не объявлять frontend/end-to-end M41b и полную room-часть A32 выполненными.

## Done when
Все команды с local через SSH из корня TakeRoom:
- make -C prog SHELL=/bin/sh check → PASS.
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/practitioners/application/search.spec.ts → PASS, не пустой запуск.
- После добавления targets: make -C prog SHELL=/bin/sh practitioner-search-probe → PASS: реальные owned DB/API fixtures, guest access, strict validation, фильтры/ordering/pagination/visibility/tokens, A03/A30/A31 и practitioner-часть A32.
- A30: profile Moscow не проходит general Kazan; approved location другого города имеет приоритет; сравнение разных IANA зон и запрет подмены timezone клиентом.
- A31: partial15–16, два отдельных интервала9–12/14–18, no schedule, exceptions/empty day/midnight; существующая реальная бронь не вычитает часы.
- A32: service без activity совпадает только с service; explicit activity разрешает combined; несколько услуг AND; hidden/reactivation без удаления selection.
- Нет утечки account/login/history/comments/rental prices, hidden/missing location одинаковы; профиль blocked/deleted/hidden не выдается даже admin session.
- Guest cities: controlled provider/quotas, signed scope/expiry/tampering, private mutation rejection; valid token search без provider запросов. Никакого реального расхода Geoapify credits для fixtures.
- git -C prog diff --check → PASS; scoped review, owned resources cleanup, source hashes/evidence в .cache/m41a/.
- Память/roadmap/index/dashboard синхронизированы; live dashboard по существующему21380 адресу владельца проверен без перезапуска чужого сервера.

## Milestones
### S01 — contracts and read foundation
ADR0049, contracts и practitioners batch candidate read; search.ts/search.spec.ts для явных selections и informational overlap. До10 implementation files на подэтап.
Gate: targeted search.spec.ts; implementation не зависит от bookings/host timezone.
### S02 — public city selection
Отдельный public token/lookup и HTTP wiring, общий budget/provider М15.
Gate: контролируемый provider, подпись/audience/expiry, private permissions сохранены.
### S03 — public search orchestration
Accounts batch read; operations query composition через facades, approved location precedence,
visibility, safe DTO, creation order и post-filter pagination. До10 файлов на подэтап.
Gate: make check и real API matrices на собственных ресурсах.
### S04 — acceptance
Unit и owned API probes, реальные bookings invariance, malformed/access/token matrices,
review/cleanup/source hashes. Только targeted tests, без full suite.
Gate: все Done when кроме итоговой синхронизации PASS.
### S05 — record
Обновить plan/status/roadmap/index/dashboard и проверить live dashboard.
Gate: документированные фактические результаты; M41b не отмечать Done.

## Progress
- [x] Host/cwd и применимые AGENTS/rules проверены; зависимости M25/M38 Done.
- [x] Подготовлены Goal/Scope/Constraints/Done when; владелец разрешил guest city scope.
- [x] S01 — batch read/contracts, final search16/account1 targeted tests PASS.
- [x] S02 — отдельные public city token/lookup, private guards сохранены.
- [x] S03 — public search/visibility/approved location и safe DTO; real API11 групп PASS.
- [x] S04 — targeted17/API11/cleanup/scoped lint и общий check3 PASS.
- [x] S05 — memory/roadmap/index/dashboard синхронизированы; live21380 4/4 PASS, M41a=Готово.

## Discoveries
- 2026-11-02: Git/Make root — prog; на local нет rg, адресный поиск через grep.
- 2026-11-02: прежний city lookup имеет SessionGuard и actor-bound token; нужен отдельный guest audience, а не снятие private guards.
- 2026-11-02: profiles.createdAt уже хранится; миграция для сортировки не нужна.
- 2026-11-02: существующие facade reads по одному профилю/account создали бы N+1; нужен минимальный batch.

## Outcome
Полный M41a выполнен: public search/guest city lookup, explicit selections AND, approved location precedence, public visibility, зональные информационные пересечения без вычитания броней. Общий make check3, targeted17, real DB/API11, scoped lint, live dashboard21380 4/4 и owned DB/maps cleanup PASS. M41b UI остаётся отдельной задачей. Source/API implementation не менялся при снятии blocker; только dashboard assertions переведены на Готово. Новых зависимостей/миграций, main/demo DB/runtime changes, commit/push/deploy не было. Вопросов нет.

## Exact implementation files
S01a: packages/contracts/src/{practitioner-search.ts,index.ts}; modules/practitioners/{domain/practitioner-search.repository.ts,infrastructure/persistence/drizzle-practitioner-search.repository.ts,application/practitioners.facade.ts,application/default-practitioners.facade.ts,practitioners.module.ts,index.ts} (API prefix apps/api/src).
S01b: modules/practitioners/application/{search.ts,search.spec.ts}.
S02: platform/geography/{public-city-token.ts,geography.module.ts,index.ts}; modules/operations/{application/search-public-cities.use-case.ts,presentation/public-city-search.controller.ts,operations.module.ts}.
S03a: modules/accounts/{application/account-store.port.ts,application/accounts.facade.ts,application/find-account-identity.use-case.ts,application/default-accounts.facade.ts,application/create-account.use-case.spec.ts,infrastructure/persistence/drizzle-account.repository.ts}; test fake requires the additive batch method; expectations unchanged.
S03b: modules/operations/{application/practitioner-search-context.service.ts,application/practitioner-search-results.service.ts,application/search-public-practitioners.use-case.ts,presentation/public-practitioner-search.controller.ts,operations.module.ts}.
S04: scripts/practitioner-search-{fixture,cases,access-cases,probe,dashboard}.mjs; Makefile.

## Acceptance evidence
Targeted17 (search16/account1): .cache/m41a/unit-final.log. Real DB/API11 с реальной бронью/servicing/manual block и owned DB/maps cleanup: .cache/m41a/27e1a359-87be-4287-a70c-4abd7455ea9d/results.json. Общий make check3 PASS: .cache/m41a/check-3.log. Live dashboard21380 4/4, M41a Готово: .cache/m41a/dashboard-final.log; dashboard lint PASS. Summary/review/source hashes в .cache/m41a/.

История попыток: check1 потребовал добавить batch method в существующий account test fake без смены ожиданий; check2 types PASS, lint блокирован M44 complexity11. После ответа владельца «согласовано»/«делай» check3 PASS. Блокирующую строку до нашей правки уже убрал исполнитель M44; чужой файл сохранён.

## Resume — owner authorization
2026-11-02: владелец подтвердил адресное снятие M44 blocker и завершение gate («согласовано», «делай»). При возобновлении M44 уже удалил добавленную строку. Повторное изменение LocationEditorPage не выполнялось; разрешение и история попыток сохранены.

## Final gate — 2026-11-02
make check3 PASS; live dashboard21380 4/4 PASS, Готово; diff --check PASS. S01–S05 завершены. Открытых вопросов нет.

## Publication — 2026-11-02
Владелец поручил diff/make check/commit/GitHub и проверку памяти/живой схемы.
Реализация опубликована в GitHub LuckyTimes/TakeRoom main:d1d6e139bc3d0a0e5b39813c2a18be5622586483.
Scoped38-file diff поверх опубликованного main d2a911152773d2bf82899d1bde024cda23dff4a9.
Working/exact make check, exact targeted17/API11/owned cleanup и static/live dashboard21380 4/4 PASS.
M41a Готово; code tree 1ebe48ab8a8be54fd169e1fffaf9a94e95dbeae2 проверен до commit.
127 рабочих файлов сохранены, staged index содержит только M41a; чужой overlay/main/demo DB/runtime не менялись.
Evidence .cache/m41a/release/; поручение выполнено, открытых вопросов нет.
