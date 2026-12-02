# 0026. М26 — тарифы, ограничения аренды и обслуживание

- Status: Done; final acceptance 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true within М26, owner requested full execution.
- Roadmap: [М26 и T01](0002-development-plan.md); зависимости: [М23](0022-m23-time-domain.md), [М20](0018-m20-rooms-backend.md) — Done; актуальная проверка постановки ниже.
- Решения: [ADR 0005](../decisions/0005-contracts-validation.md), [0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md) Accepted; ADR0024 времени/денег и ADR0026 минимальной rental-основы Accepted.
- Readiness gate закрыт ответами владельца 2026-11-02; актуальное решение ADR0031 и раздел ниже имеют приоритет над историческим Draft.

## Goal
Дать rentals единые проверяемые правила тарифа, min/max duration, календарного горизонта и default servicing, а будущим настройкам и подтверждению — согласованные contracts без расхождения цены и условий.

## Scope
Реализация разрешена владельцем; актуальный scope указан в execution section ниже.
Будущий пакет: pure domain rental terms, точный расчёт цены, ограничения длительности и горизонта, значение обслуживания для снимка новой брони, Zod contracts и targeted `rental-terms.spec.ts`.
Все пути ниже относительно `prog/`; будущие имена и DTO утверждаются S01. Ранний rentals prerequisite М20 требует согласованного порядка, а не переноса всего М26/М27 в создание комнаты.

## Constraints
- Все действия только через `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Проверить hostname/pwd и актуальные AGENTS; проектные материалы только на local внутри проекта, без Bash/VM-копий/дополнительных sandbox.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать workflow, architecture, contracts, testing; перед кодом — backend/code-quality. Playbook не применяется; Superpowers не вызывались.
- Rentals владеет тарифом/условиями; places — описанием комнаты. Domain не импортирует NestJS, ORM, Zod или contracts; contracts содержат только схемы/типы, без расчёта цены.
- ADR0012 уже задаёт точное отношение целых копеек и минут и одно round-half-up; не использовать float, промежуточное округление или minimum charge.
- RUB — единственная валюта; положительные base price и base duration, min duration >0; длительности настроек кратны 15 минутам без автоматического округления.
- Решение владельца02.11/ADR0031: minimum15..240, rental<=1440; дополнительного потолка тарифной базы нет. Техническую точность/serialization согласовать отдельно, не выдавать ограничение JS number за бизнес-правило.
- Grid старта фиксирован М23 от локальной полуночи; ни min duration, ни tariff base не задают новый шаг. Domain получает now/zone явно, без системной зоны и часов.
- Один milestone за запуск, ≤10 файлов с памятью; без новых dependencies, commit/push, runtime изменений или тестов во время подготовки Draft.

## Out of scope
Persistence/API/UI rental settings — М27; расписания — М24; общий availability — М28; booking snapshots/подтверждение — М29–М30; shortening servicing — М32; поиск цены — М39b. Нет оплаты, minimum lead time, отдельной servicing entity, новых продуктовых лимитов или реальной записи брони.

## Historical Draft context (superseded by execution section)
Источники: [RENT-01](../project.md#rent-01), [RENT-02](../project.md#rent-02), [RENT-03](../project.md#rent-03), [SRV-01](../project.md#srv-01), [BKG-05](../project.md#bkg-05), A13–A16/A19.
В `apps/api/src/modules/` пока только accounts; rentals отсутствует. `packages/contracts/src/index.ts` экспортирует errors/health/accounts/auth, rental contracts ещё нет.
Root `vitest.config.ts` использует projects и passWithNoTests:true; T01 М23 не закрыт. Наличие команды Make test не доказывает запуск API domain tests.
М20 требует атомарного room + default rental settings по ADR0011; до его create endpoint нужен минимальный согласованный prerequisite без фиктивного тарифа/часов.
М23 описывает будущий ADR времени/денег: его Draft не утверждает representation, backend zone adapter или JSON precision.

## Acceptance (observable)
- Min=45, max отсутствует: длительности 45/60/90 допустимы по этому правилу, 30 отклоняется; max=60 принимает 60 и отклоняет 75, max<min недопустим.
- Min/base duration=0, отрицательные и некратные 15 значения отклоняются; maximum либо отсутствует, либо ≥min и кратен 15. Нет молчаливого округления 25/50 минут.
- Base price строго положительна и задаётся целыми копейками, пользовательский ввод не более двух десятичных знаков; валюта кроме RUB недопустима. Нулевую итоговую цену после законного округления не поднимать искусственно.
- 1000 RUB/60 минут даёт 500 RUB/30 и 1500 RUB/90; при min=60 запрос на 30 отклоняется, а не превращается в оплату минимума.
- 1001 RUB/120 минут ×15 = точно 125.125 RUB →125.13; соседние случаи ниже/выше половины копейки и точное целое значение рассчитываются без промежуточного округления.
- Изменение tariff base на 120 и min на 45 не отменяет старты 10:00/10:15/10:30; проверка границ переиспользует семантику М23, не новый tariff grid.
- Default horizon=30 календарных дней: 1 ноября разрешён rental interval до 1 декабря 00:00 включительно по end; конец 1 декабря 01:00 отклоняется. Today — день 1 в зоне локации, не rolling 30×24 часа.
- At now=12:14 start=12:00 отклоняется, 12:15 может пройти временное правило; отсутствие configurable lead time не обещает availability без остальных проверок.
- Horizon охватывает весь rental interval, включая переход полуночи; настройки/clock другой зоны не сдвигают границы, рассчитанные в location zone.
- Default servicing отсутствует → снимок 0; включённое значение положительно и кратно 15. Снимок 30 остаётся 30 при новом default=45, не меняет цену и rental duration.
- Servicing начинается в rentalEnd, может выйти за closing/horizon, не оплачивается и не занимает мастера; М26 готовит значение, а occupancy/сохранение/shortening проверяются позднее.
- Targeted spec действительно выполняет обязательные случаи: count>0, нет no-tests success или skipped/focused-only вместо требуемой проверки. A13–A16/A19 здесь закрываются только на уровне domain.

## Historical questions / readiness gate (closed by ADR0031)
1. Какие точные domain/JSON типы и технический диапазон приняты в ADR М23 для копеек, минут и промежуточного произведения? Contracts сохраняют integer minor units + currency; не допускать потери точности или придумывания продуктового ceiling.
2. Каковы request/response/error names, null/omitted semantics для maximum/default servicing и представление ещё не настроенного тарифа? Подтвердить DTO до public API changes; не смешивать draft room с валидными booking terms.
3. Как валидируется horizon setting (тип, допустимые значения, поведение некорректного ввода) и как трактуется start ровно now? Calendar-day/today=1/full-interval semantics уже приняты, повторного решения не требуют.
4. Как ранняя rental-основа М20 получает default horizon и ненастроенные условия без dependency cycle? Зафиксировать точный prerequisite/порядок в М20 до открытия create, повторно использовать его в М26/М27.
5. Какие принятые М23 zone/date/instant операции используются для horizon и elapsed duration, включая DST? Не вводить второй adapter и не угадывать gap/fold поведение.
6. Где T01 фактически закрыт и как выбранный spec запрещает no-tests success? Если не закрыт, выделить T01 с точными config-файлами до S03, а не считать Draft М23 выполненным.
S01 фиксирует ответы и ссылки на Accepted решения; нерешённый вопрос оставляет соответствующий этап неготовым.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в бюджет). Новые paths — предложение до S01; необходимость иных файлов сначала меняет scope.

### S01. Согласование prerequisites и contracts
Changes: этот план, `memory/status.md`, `memory/plans/0022-m23-time-domain.md`, `memory/plans/0018-m20-rooms-backend.md` — 4 файла.
Steps: закрыть Questions, сослаться на принятый ADR М23, зафиксировать minimal rental prerequisite М20, DTO/errors и точные проверки; отдельное архитектурное решение при необходимости получает свой согласованный ADR-этап.
Done when: D; вопросы закрыты, зависимости действительно готовы или имеют явный блокирующий gate; принятые ADR0011/0012 не пересогласованы.

### S02. Тариф и min/max
Changes: `apps/api/src/modules/rentals/domain/rental-terms.ts`, `apps/api/src/modules/rentals/domain/rental-terms.error.ts`; плюс память = 4.
Steps: реализовать валидацию тарифа/min/max и exact total с одним округлением, без нового grid и minimum charge; использовать представление М23.
Done when: C/D; реализация соответствует RENT-01/02; не объявлять A16 проверенным до S03.

### S03. T01 и проверка денег/длительности
Changes: `apps/api/src/modules/rentals/domain/rental-terms.spec.ts`, `apps/api/vitest.config.ts`, `vitest.config.ts`, `Makefile`; плюс память = до 6.
Steps: готовые config из М23 не менять без причины; при незакрытом T01 согласовать его подготовку отдельно до теста. Добавить meaningful cases min/max, precision и 125.125→125.13.
Done when: C/T/D; count>0 и все обязательные случаи выполнены; неверный F не маскирует отсутствие тестов успешной приёмкой; full suite не запускается.

### S04. Calendar horizon и snapshot servicing
Changes: `apps/api/src/modules/rentals/domain/rental-terms.ts`, `apps/api/src/modules/rentals/domain/rental-terms.error.ts`, `apps/api/src/modules/rentals/domain/rental-terms.spec.ts`; плюс память = 5.
Steps: добавить horizon с явными now/location zone и default 30; подготовку независимого servicing value для будущей брони. Проверить midnight/overnight, now boundary по S01 и неизменность ранее взятого значения.
Done when: C/T/D; domain-подпункты A14/A15/A19 проходят; нет DB snapshots, второй availability или standalone occupancy.

### S05. Rental contracts и завершение domain-пакета
Changes: `packages/contracts/src/rental-terms.ts`, `packages/contracts/src/index.ts`, `memory/plans/0002-development-plan.md`; плюс память = 5.
Steps: добавить согласованные schemas/types для rental settings/ошибок, экспортировать; передать М27/М28/М29 контракт snapshot без реализации API/DB/UI. Обновить roadmap только после полной приёмки М26.
Done when: C/T/R/D; schemas не содержат бизнес-вычислений, результат проверок записан; остаточные A13–A16/A19 integration gates переданы следующим пакетам.

## Done when
Зависимости и технические решения приняты; domain/контракты реализованы, targeted rental-terms.spec.ts прошёл T01, C/T/R/D успешны. Полные UI/booking сценарии не объявлены закрытыми одним unit-тестом.

## Verification commands
Все команды через SSH из корня local; результаты реализации и проверки записаны ниже.
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog check'`.
- T: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog test F=apps/api/src/modules/rentals/domain/rental-terms.spec.ts'`.
- R: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog restart s=api'` после contracts при работающем API; состояние runtime проверить перед запуском.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`; новый untracked план отдельно проверять no-index против /dev/null. Exit 1 без diagnostics означает наличие diff.

## Progress
- [x] S01 — ADR0031, owner answers accepted; М20/М23/T01 готовы.
- [x] S02 — domain tariff/min/max реализован; own lint/typecheck PASS, общий C gate перенесён в S05.
- [x] S03 — targeted domain87 PASS, T01 missing-file nonzero PASS.
- [x] S04 — horizon/grid/servicing реализованы, real-zone integration PASS.
- [x] S05 — contracts52 PASS; финальный общий make check PASS, source SHA256 unchanged; dashboard/roadmap/status синхронизированы.

## Surprises & discoveries
- 2026-11-01: runtime rentals отсутствует; М20 требует раннего default-rental prerequisite, а М23/T01 пока Draft.

## Decision log
- 2026-11-01: подготовлен только Draft; product rules и Accepted ADR сохранены, новых технических решений нет.

## Outcome & retrospective
Код М26 реализован и адресно проверен. Общая приёмка пока блокирована параллельным М24; итог и next step ниже.

## Проверка постановки — 2026-11-02

Поручение: проверить М26 по prog и выполнить весь пакет, если вопросов нет.
Goal/Scope/Constraints/Done when присутствуют. Исходный Draft описывал подготовку;
исторические Context/Questions/Surprises выше не отражают завершённые М20/М23.
Код не начат: остаются решения по contracts/диапазонам, которые workflow §8
и AGENTS §2 требуют согласовать. После ответа поручение охватывает S01–S05
без дополнительных остановок между этапами, только в пределах М26.

### Проверено и закрыто существующими решениями

- Q1 (деньги): ADR0024 Accepted — bigint копейки в domain, decimal integer string
  в JSON, PostgreSQL bigint с проверкой ёмкости при persistence; округление ADR0012.
  Промежуточное произведение bigint не теряет точность.
- Q4: ADR0026 Accepted и существующие RoomSettings/room_settings обеспечивают
  атомарное создание с horizon30 без фиктивного тарифа. Использовать эту основу;
  М26 не меняет БД, create-room и facade.
- Q5: ADR0024 и shared/zoned-time.port.ts, platform/time/zoned-time.adapter.ts;
  второй адаптер не нужен. Перевод часов исключён владельцем в B008.
- Q6: T01 реализован: API project включает src/**/*.spec.ts; root
  passWithNoTests:false, allowOnly:false. Историческая приёмка М23 53/53.
  В М26 повторно проверить именно новый targeted spec и отрицательный missing-file
  запуск; конфиги/Makefile без необходимости не менять.
- Зависимости М20/М23 готовы. М24/М25 не являются prerequisite М26.
- Текущее дерево содержит посторонние изменения: сохранять их, commit/push не делать.

### Предложения, ожидающие ответа владельца

1. Точные contracts в packages/contracts/src/rental-terms.ts:
   RentalTermsResponse { tariff: { basePriceMinor: string, currency: "RUB",
   baseDurationMinutes: number } | null, minimumDurationMinutes: number | null,
   maximumDurationMinutes: number | null, bookingHorizonDays: number,
   defaultServicingMinutes: number | null }.
   UpdateRentalTermsRequest — полная замена тех же полей; omission отклоняется,
   null снимает maximum/default servicing. Tariff/minimum могут быть null для
   ненастроенного draft; расчёт/проверка аренды требует обоих настроенных значений.
   Это только schemas/types, без HTTP endpoints, DB или UI М27.
   RentalTermsErrorCode: INVALID_TARIFF, INVALID_DURATION, INVALID_HORIZON,
   INVALID_SERVICING, TERMS_NOT_CONFIGURED, DURATION_OUT_OF_RANGE,
   START_IN_PAST, OUTSIDE_HORIZON, INVALID_INTERVAL.
   Формат ошибок HTTP использует существующую общую оболочку в будущем М27.
2. Длительности — safe integer minutes, положительные и кратные15
   (nullable maximum/servicing по пункту1); никаких float/автоокруглений.
   Horizon — integer1..2147483647 дней, соответствует существующему PostgreSQL
   integer: техническая ёмкость, не дополнительный продуктовый лимит.
   Невычислимую дату за пределами ADR0024 (0001–9999) отклонять явно,
   не обрезать диапазон молча. Валидация начала допускает start===now только
   на точной границе15 минут с нулевыми секундами/миллисекундами; start<now
   отклоняется. Это соответствует запрету уже начавшихся слотов RENT-03.
   JSON money — каноническая строка положительных целых копеек; форматирование
   и разбор пользовательских рублей с максимум2 знаками остаются будущему UI М27.

### Scope после согласования

Domain rental-terms.ts/rental-terms.error.ts/rental-terms.spec.ts; contracts
rental-terms.ts/index.ts; этот план и status; roadmap/map/index описаний для
финального статуса. ADR с согласованными решениями нужен перед реализацией
контракта; номер выбирать по актуальному свободному имени. В рамках отдельных
этапов сохранять бюджет до10 файлов. М20/М23 и test config не менять без причины.
Done when сохраняет domain acceptance и C/T/R/D; добавить targeted проверки
schemas (валидные draft/configured, omission/null, precision, invalid settings).
Полные booking/UI сценарии остаются будущим пакетам.

Результат проверки: описание структурно полное, но readiness gate открыт.
Следующее действие — ответ владельца по предложениям1–2, затем весь М26.

## Принятый execution scope — 2026-11-02

Владелец принял draft/null семантику и уточнил: minimum15..240,
сама аренда не дольше1 дня. Сохраняется overnight: это24 часа/1440 минут.
Maximum null означает отсутствие пользовательского предела, общий1440 сохраняется.
ADR0031 и обновлённый RENT-01 заменяют старые утверждения «нет верхнего лимита».
Вопросов нет; S01 завершён. Предложения по технической точности/полной замене
и существующие Accepted ADR применяются; перевод часов остаётся B008.

Файлы реализации: rentals/domain/rental-terms.ts, rental-terms.error.ts,
rental-terms.spec.ts; packages/contracts/src/rental-terms.ts, index.ts.
Для проверки schemas и интеграции с existing zone adapter specs контракта размещаются в apps/api/src/modules/rentals/application/rental-terms-contracts.spec.ts
и импортируют только публичный @app/contracts; domain не импортирует contracts.
Новых test config/dependencies не требуется.
Память: этот план/status; ADR0031/project для решения владельца;
roadmap/map/index для статуса приёмки. Каждая стадия ≤10 изменяемых файлов.
При проверке/форматировании использовать существующий Make sh с передачей команды
через stdin в tools; project code/tooling остаётся внутри local Docker.

Приёмка дополнена: min15/240 принимается,0/14/25/241/255 отклоняется;
rental1440 принимается,1455 отклоняется даже при maximum=null;
настроенный maximum>=minimum и <=1440; tariff base>1440 разрешена.
C: make check; T: оба новых targeted spec + отрицательный missing-file;
R: сначала inspect runtime, restart лишь dev API при наличии, без demo redeploy.

## Реализация и проверка — 2026-11-02

- S02/S04 source реализован: immutable terms, bigint/одно round-half-up,
  min15..240, optional max<=1440, global rental1440, calendar horizon/now/grid,
  copied servicing0/positive. Ненастроенный draft не рассчитывает цену.
- S03/S05 source реализован: strict JSON schemas/types, публичный export,
  domain87 + contracts/real-zone52 =139 тестов PASS (acceptance.log).
- T01 negative missing filename: Vitest1/Make2, expected PASS (missing-file.log).
- Contracts build PASS. Runtime: API/web работают из :demo, dev API отсутствует;
  restart/deploy не выполнялись, R не применим к неподключённым domain/contracts.
- Финальная приёмка НЕ закрыта: make check трижды FAIL (check.log/check2.log/check-final.log).
  Первые свои замечания (typing fake port, deprecated matcher, max-lines,
  dynamic delete) исправлены. Осталась naming-convention для _omitted
  в application/rental-terms-contracts.spec.ts:57; предлагаемый fix:
  Object.fromEntries(Object.entries(configured).filter(([key]) => key !== field)).
- Параллельный М24: use-room-schedule.ts также имеет lint no-unnecessary-type-arguments
  (на последнем запуске строки16/51). Его файлы не менять.
- По AGENTS§2/workflow§3 после3 неуспешных make check задан async вопрос о продолжении.
  Ответ ещё не получен; повторные проверки/правки кода остановлены.
- Артефакты только local: prog/.cache/m26/. S02–S05 чекбоксы не отмечены до финального C.
  Коммиты/push/DB/dependencies/demo не менялись.
- Next: получить ответ, исправить только свой test naming, targeted check и C,
  затем обновить roadmap/map/index по фактическому результату.

## Итог после разрешённого продолжения — 2026-11-02

- Владелец ответил «Да, продолжай М26». Собственный _omitted blocker исправлен
  через Object.fromEntries/filter, правила lint не ослаблялись.
- Финальные targeted139/139 PASS: domain87, contracts+реальный zone adapter52.
  Точные команды:
  - make -C prog test F="apps/api/src/modules/rentals/domain/rental-terms.spec.ts apps/api/src/modules/rentals/application/rental-terms-contracts.spec.ts"
  - make -C prog check → typecheck PASS, lint FAIL только
    scripts/room-schedules-browser-mutations.mjs:36 document/no-undef (чужой М24).
  - make -C prog sh с pnpm exec eslint по6 source paths М26 → PASS.
  - make -C prog test F=apps/api/src/modules/rentals/domain/m26-missing-file.spec.ts
    → expected Vitest1/Make2; no-tests не маскируется успехом.
  - make -C prog sh с node .cache/m26/dashboard-probe.mjs → PASS:
    SVG/aria/details/counters/plan hash, JS0; М26 честно В работе.
- Scope review:6 source files +7 memory files; dependencies/config/DDL/facades/UI
  не менялись М26. Existing RoomSettings horizon30 сохранён; ввод рублей остаётся М27.
- Общие source/параллельные изменения сохранены, нет commit/push/demo restart/deploy.
- Own implementation завершена, продуктов/DTO вопросов нет. М26 не помечен Done:
  следующий шаг после устранения чужого М24 lint — один make check, затем закрыть
  S05 и синхронизировать roadmap/map/index/status. Собственные тесты повторять
  только при изменении проверенного source.
- Артефакты: .cache/m26/resume-tests.log, resume-check.log, scoped-lint-final.log,
  missing-file.log, dashboard-results.json, acceptance-summary.json.

## Финальное закрытие — 2026-11-02

- Общий make -C prog SHELL=/bin/sh check PASS; лог .cache/m26/closure-check.log. Прежний М24 lint blocker устранён.
- SHA256 всех6 source paths совпадает с acceptance-summary.json: targeted139/139 и missing-file gate сохраняют силу, тесты без изменения source не повторялись.
- М26 Done в пределах domain/contracts; DB/API/UI настроек и availability остаются М27/М28. Demo/restart/commit/push не выполнялись.
- Предыдущие записи о блокировке — история, заменены этим результатом.
