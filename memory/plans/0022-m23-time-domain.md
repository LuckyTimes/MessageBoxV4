# 0022. М23 — правила времени, расписаний и границ интервалов

- Status: Done — 2026-11-01; принятый scope М23 выполнен.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true — только весь М23 по поручению владельца.
- Roadmap: [М23 и T01](0002-development-plan.md); зависимости: М00 — Done, [М15](0013-m15-geography.md) — Done.
- Решения: [ADR 0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0015](../decisions/0015-calendar-library.md); новый ADR времени/денег ещё не создан.
- Исходный Draft/readiness gate ниже исторические; актуальный принятый scope см. S01/ADR0024.

## Goal
Дать backend проверяемую основу локальных расписаний, исключений дат, зон и пересечений на фиксированной 15-минутной сетке, чтобы последующие API расписаний и единый механизм availability использовали согласованную семантику времени.

## Scope
Сейчас меняется только `memory/plans/0022-m23-time-domain.md`; общую память обновляет координатор.
Будущий пакет: ADR времени/денег, domain расписания в rentals, минимальная техническая граница zone conversion и meaningful targeted `schedule.spec.ts` с gate T01. Все пути ниже относительно `prog/`; размещение новых типов/адаптеров подтверждает S01.
ADR фиксирует представление денег для М26; М23 не реализует тарифы, стоимость, min/max, horizon или servicing.

## Constraints
- Все действия только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS. Никаких проектных файлов/копий/временных материалов на VM, Bash, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать AGENTS, rules/workflow, architecture, backend, testing; перед кодом — code-quality, при согласованной зависимости — versions. Playbook не применяется, Superpowers не вызывались.
- Rentals владеет room schedules и availability; practitioners — собственным информационным расписанием. Не переносить бизнес-правила в shared, не импортировать rentals/domain из practitioners, не создавать общий workspace package.
- Domain без NestJS/Drizzle/Zod/contracts и чтения системной зоны/часов. Зона приходит из проверенного города, не из браузера и не из отдельной ручной настройки.
- ADR0012 уже принимает полуоткрытые интервалы [start,end): соседние интервалы сами по себе не конфликтуют. При расчёте денег — целые копейки/точное отношение и одно round-half-up, без float/minimum charge; это сохраняется в новом ADR.
- Weekly hours/date exceptions сохраняют local clock values при смене города; actual booking/manual-block instants не сдвигаются. Не реализовывать миграцию отсутствующих бизнес-записей в М23.
- Один milestone за отдельный запуск, ≤10 файлов включая память. Не добавлять зависимости или менять принятые решения без согласования. Без commit/push, reset данных, фиктивных тестов конфигурации и full suite.
- Targeted domain-тест предусмотрен roadmap, но создаётся/запускается только после утверждения соответствующего этапа; подготовка этого Draft не является таким запуском.

## Out of scope
Persistence/contracts/API/UI расписаний — М24/М25; тарифы/horizon — М26/М27; availability — М28; bookings/manual blocks — М29–М33; календари — М42/М43. Нет recurring bookings, клиентской записи, внешней синхронизации или нового продукта для DST.

## Context for a new agent
Источники: [SCH-01–05](../project.md#schedules), [RENT-02](../project.md#rent-02), BKG-03, A11–A13/A26 и T01 roadmap.
В `apps/api/src/modules/` пока только accounts; rentals/practitioners domain расписаний отсутствует. `apps/api/vitest.config.ts`, упомянутый в старом scaffold-плане, фактически отсутствует; root `vitest.config.ts` содержит `projects: ['apps/*', 'packages/*']` и `passWithNoTests: true`. Make test вызывает `vitest run $(F)`.
М07 выбрал Luxon для web localizer, но это не утверждение backend temporal adapter или его package placement. М15 Draft не доказывает рабочий источник city/zone. Перед реализацией сверить установленные типы и фактические зависимости.

## Acceptance (observable)
- Границы рабочих часов кратны 15 минутам от локальной полуночи; 09:07 отклоняется без округления, шаг не перезапускается от начала рабочего интервала.
- Несколько интервалов дня сохраняют перерывы. Исключение 12:00–16:00 полностью заменяет обычный понедельник 09:00–18:00 только на заданную дату; следующее понедельничное расписание не меняется.
- Явное закрытие даты отличается от отсутствия исключения. Операция 22:00–02:00 представлена 22:00–конец дня и 00:00–02:00 следующего дня; неоднозначная запись не превращается в отрицательную/24-часовую длительность.
- Пересечения используют [start,end), сохраняют разрывы; касание 10:00–11:00 и 11:00–12:00 не даёт положительного пересечения. Zero/negative interval отклоняется.
- Зона берётся из city facts; смена zone оставляет часы 09:00 часами 09:00, при conversion даёт соответствующий instant. Invalid IANA/неоднозначное либо несуществующее local time обрабатывается строго по принятому S01 решению, без silent fallback.
- Meaningful `schedule.spec.ts` действительно выполняется: count >0, нет скрытого passWithNoTests/skipped/focused-only вместо обязательных случаев.
- Принимаются только domain-подпункты A11–A13 и правила зон A26. Overnight booking A12, rental minimum A13, A14/A15 и реальные booking/manual-block последствия A26 остаются последующим пакетам.

## Questions / readiness gate
1. Утвердить ADR: representation local date/time/end-of-day, instant и zone, precision/диапазоны и ошибки; какое значение однозначно обозначает конечную 00:00? Не выбирать DST gap/fold поведение по предположению.
2. Как валидируются/упорядочиваются перекрывающиеся или соседние рабочие интервалы и повторные исключения? Уточнить canonical representation и допустимость нормализации без автоматического округления/потери перерывов.
3. Как реализуется zone conversion: конкретный runtime API/adapter, установленная библиотека и её размещение? Не считать web Luxon автоматическим разрешением backend dependency; подтвердить отсутствие системной default zone.
4. Какие технические типы допустимы в shared/platform, а какие правила отдельно принадлежат rentals и practitioners? Зафиксировать применение семантики в М25 без cross-module deep import или универсального schedule framework.
5. Подтвердить тип/serialization денег и пределы точного вычисления для М26 при уже принятом round-half-up; не добавлять продуктовые верхние лимиты или реализовывать tariff здесь.
6. Уточнить T01 по установленному Vitest: проект API, alias resolution и запрет no-tests success; определить точные fixtures и сценарии schedule.spec.ts, не добавляя DB/Nest transformer без необходимости.
S01 фиксирует ответы, Accepted ADR, scopes и исполнимые проверки. Нерешённый вопрос сохраняет частичную неготовность зависимого этапа.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в итоги). Новые paths — предложение до ADR; дополнительные config/dependency файлы заранее включить в отдельный бюджет.

### S01. ADR времени/денег и границы модулей
Changes: этот план, status и один новый ADR в `memory/decisions/` — 3 файла; свободный номер/точный путь назначить перед созданием.
Steps: закрыть Questions, описать representation/DST/end-of-day и money contract, подтвердить границы технических типов и проверок; уточнить пути S02–S05 без переопределения ADR0011/0012.
Done when: D; ADR Accepted, scope и targeted scenarios согласованы, нет скрытой зависимости от default zone; реализация денег явно оставлена М26.

### S02. Локальная дата, время и интервалы
Changes: `apps/api/src/modules/rentals/domain/local-date.value-object.ts`, `local-time.value-object.ts`, `local-time-interval.value-object.ts`, `schedule.error.ts` в том же domain; плюс память = 6.
Steps: реализовать принятую representation, grid/end-of-day validation и [start,end) операции без ORM/framework и системного времени; не создавать общий набор утилит без потребителей.
Done when: C/D; код соответствует ADR и готов к содержательной проверке S03; этап не объявляет tested rules до T01.

### S03. Weekly/date schedule и T01
Changes: `apps/api/src/modules/rentals/domain/schedule.ts`, `schedule.spec.ts`; `apps/api/vitest.config.ts`, `vitest.config.ts`, при необходимости `Makefile`; плюс память = до 7.
Steps: реализовать weekly intervals и replacement exceptions; настроить API test project/aliases и запрет успеха при отсутствии выбранных тестов, проверив installed types/CLI. Создать один meaningful spec на grid, breaks, exceptions и midnight split, не тест на конфигурационную константу.
Done when: C/T/D; выбран именно schedule.spec.ts, count >0; несуществующий F не завершается успешной приёмкой, обязательные scenarios не skipped/focused-only. Записать фактическое число tests; full suite не запускать.

### S04. Явная зона и conversion boundary
Changes: `apps/api/src/shared/zoned-time.port.ts`; `apps/api/src/platform/time/zoned-time.adapter.ts`; `apps/api/src/modules/rentals/domain/schedule.ts`, `schedule.spec.ts`; плюс память = 6.
Steps: только после S01 реализовать минимальную техническую conversion capability и её использование расписанием; backend library/package/config changes при необходимости оформить отдельным согласованным этапом. Не помещать business schedule в shared.
Done when: C/T/D; targeted случаи независимых зон, local clock preservation, invalid zone и принятых gap/fold решений проходят; не менять глобальную zone и actual instants.

### S05. Пересечения и границы будущих потребителей
Changes: `apps/api/src/modules/rentals/domain/local-time-interval.value-object.ts`, `schedule.ts`, `schedule.spec.ts`; плюс память = 5.
Steps: завершить нужные пересечения/сопоставление локальных интервалов, сохраняя перерывы и midnight semantics; зафиксировать передачу правил М24/М25/М28 без реализации availability/информационного поиска.
Done when: C/T/D; adjacency, positive overlap, gaps и две соседние даты проверены; нет ложного утверждения, что свободные часы уже доказывают bookability.

### S06. Приёмка domain основы
Changes: этот план, status, `memory/plans/0002-development-plan.md` — 3 файла.
Steps: выполнить C/T/D, записать test count и покрытые acceptance подпункты; передать ADR/остаточные проверки владельцам М24–М28.
Done when: Acceptance в границах М23 подтверждены, T01 закрыт реальным выполнением; A14/A15 и полный A26 остаются открытыми, следующие пакеты не запускаются автоматически.

## Done when
S01/ADR согласованы, зависимости подтверждены, domain соответствует Acceptance и targeted тест реально прошёл после T01. М23 не считается завершённым по одному Draft или успешному lint; money implementation и пользовательские сценарии не принимаются заранее.

## Verification
Будущие команды, сейчас не запускались:
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`.
- T: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/domain/schedule.spec.ts'` → >0 реально выполненных tests, обязательные scenarios passed.
- T01 negative selection: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/domain/__m23_missing__.spec.ts'` → ненулевой exit из-за отсутствия выбранного файла; такой файл не создавать.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`; новый untracked документ отдельно проверить по структуре/ссылкам/whitespace.
- Если S01 разрешит dependency change — отдельный точный scope и Docker Make install до C. Миграции, API restart и browser smoke не требуются чистому domain пакету.

## Progress
- [x] S01 — ADR и вопросы.
- [x] S02 — local time types.
- [x] S03 — schedule и T01.
- [x] S04–S05 — зоны и пересечения.
- [x] S06 — domain приёмка.

## Surprises & discoveries
- 2026-11-01: API Vitest config отсутствует, root допускает no-tests success; T01 ещё не закрыт. Полуоткрытые интервалы и точное денежное округление уже приняты ADR0012.

## Decision log
- 2026-11-01: создан только Draft; вопросы сохранены перед реализацией, новые архитектурные решения не приняты.

## Outcome & retrospective
Реализация и тесты не запускались; заполнить после фактической приёмки.

## Проверка постановки — 2026-11-01

Поручение владельца: проверить Goal/Scope/Constraints/Done when и выполнить весь М23 при отсутствии
вопросов. Четыре обязательных раздела присутствуют; описание пока **не готово к кодированию**:
S01/ADR и перечисленные ниже решения не приняты. Запрос полного пакета снимает прежнее
ограничение одного milestone за запуск только для М23; следующие пакеты не запускаются.

### Goal / Scope / Constraints / Done when
- Goal: конкретен — domain локальных расписаний, исключений, зон, пересечений и15-минутной сетки.
- Scope: предложенные rentals/domain, shared zone port, platform/time adapter и targeted schedule.spec.ts
  соответствуют цели. Исходный scope «только описание» исторический. Нужны принятые representation
  и правила нормализации; точные файлы/конфиги S01 уточнить перед кодом.
- Constraints: SSH/local/Docker, границы модулей, отсутствие default zone, сохранение local clock
  и actual instants заданы. Новый HTTP API, БД, availability, деньги/tariff implementation не входят.
- Done when: требуется фактический targeted spec count>0 и T01 negative selection с ненулевым exit.
  Root passWithNoTests:true и отсутствие API Vitest config пока не дают этот gate.
  Полные A12/A13/A26 и A14/A15 не принимаются в этом domain пакете.

### Уже определено и не требует повторного выбора
- М15 Done: доверенный выбор city/IANA доступен; фраза «М15 Draft» в исходном контексте устарела.
  Rentals/schedule и platform/time пока отсутствуют; accounts/places/practitioners/catalogs/operations есть.
- ADR0012 уже принимает [start,end), отсутствие конфликта при касании и одно round-half-up.
- SCH-01/02/03: сетка15 от локальной полуночи без округления, несколько интервалов с перерывами,
  исключение полностью заменяет неделю, пустое исключение означает закрытый день.
- SCH-04/05: смена city zone сохраняет local clock расписания и actual instants существующих событий.
- Docker introspection через make sh: Node v26.13.0, globalThis.Temporal — object.
  У установленного TypeScript6.0.3 есть lib.esnext.temporal.d.ts.
  Web Luxon остаётся web dependency; API его не имеет. Новую библиотеку можно не добавлять.
- Root Vitest уже настроен на projects apps/*/packages/* с passWithNoTests:true;
  apps/api/vitest.config.ts отсутствует. T01 остаётся обязательным этапом М23.

### Вопросы и предлагаемое решение (пока не принято)
1. **Часы при переводе времени.** Рекомендуется отклонять несуществующее local time (DST gap)
   и неоднозначное local time (fold), без автоматического сдвига или выбора первого/второго instant.
   Invalid IANA тоже ошибка. Использовать native Temporal с explicit zone и disambiguation reject,
   без чтения default zone/Date.now. Технические DST fixtures не расширяют географию продукта.
2. **Канонические рабочие интервалы.** Рекомендуется сортировать и объединять пересечения,
   дубли и касающиеся интервалы в их точное объединение: реальные перерывы сохраняются,
   границы не округляются. Для initial schedule повтор одной даты в exceptions отклоняется;
   явная установка исключения существующей даты заменяет его, удаление исключения возвращает
   недельные часы, [] закрывает дату. Подтвердить это вместо произвольного last-wins.
3. **Representation и технический scope.** Рекомендуется local date YYYY-MM-DD Gregorian
   (годы0001–9999), ISO weekday1–7, local time как целые минуты0..1440 на сетке15;
   1440 допускается только как конец интервала и переводится в 00:00 следующей даты.
   Start1440, zero/negative, одной записью22:00–02:00, дробные/off-grid значения — ошибки.
   Actual instant — целое epoch milliseconds с явной зоной только при conversion/display.
   Для М26 записать в ADR: bigint копейки в domain/DB, decimal integer string через будущий JSON,
   точное вычисление и одно round-half-up, без нового продуктового ценового лимита.
   Здесь только ADR, без реализации money/контрактов тарифов.
   Принять также native Temporal adapter, добавление esnext.temporal lib в apps/api/tsconfig.json,
   новый apps/api/vitest.config.ts (Node environment, aliases, только src/**/*.spec.ts)
   и отключение no-tests success для targeted приёмки. Новых пакетов/зависимостей не нужно.

### Scope после ответа (дополнение к исходным S01–S06)
- S01: этот план, memory/status.md, новый ADR времени/денег; свободный номер определить при старте.
- S02–S05: исходные названные domain/port/adapter/spec paths; дополнительно apps/api/tsconfig.json
  для встроенных Temporal types. Конфиги runner из S03 входят в proposed scope, но ещё не созданы.
- S06: этот план/status, roadmap/dashboard и M23 row существующего task-descriptions-index.
- Все этапы — только после принятия1–3, весь М23 за текущий запуск; другие пакеты не начинать.
- Миграции, HTTP endpoints, demo deployment, commit/push в новый запрос М23 не входят.

### Проверки текущего review
- Прочитаны актуальные instructions/brief/plan/rules/ADR и установленные конфиги/типы.
- Единственный runtime introspection — Node/Temporal availability через SSH и Docker make sh.
  Domain-тесты, full suite и product runtime не запускались; конфиги/код/зависимости не менялись.
- Следующий шаг: ответ владельца на1–3, затем Accepted ADR, точный исполняемый scope,
  реализация всего М23 и C/T/T01-negative/D с записью фактических результатов.


## S01 Accepted — 2026-11-01
Владелец принял пункты2/3; перевод часов исключён для текущего рынка РФ и вынесен в
[B008](../backlog.md#b008--поведение-при-переводе-часов). После «все записывай и делай задачу»
разрешён весь М23. ADR0024 Accepted имеет приоритет над исходными proposed gap/fold cases.
IANA zones, разные города, invalid zone validation и сохранение actual instants остаются обязательны.
Новых зависимостей, HTTP API, миграций, demo deployment, commit/push в этой задаче нет.

### Точный исполняемый scope (все пути относительно prog)
Каждый этап включает этот план/status; не более10 файлов за этап.
- D1: этот план, memory/status.md, memory/backlog.md, memory/project.md,
  memory/decisions/0024-time-schedules-money.md.
- S02: apps/api/src/modules/rentals/domain/{local-date.value-object.ts,local-time.value-object.ts,
  local-time-interval.value-object.ts,schedule.error.ts}.
- S03: apps/api/src/modules/rentals/domain/{schedule.ts,schedule.spec.ts},
  apps/api/vitest.config.ts, vitest.config.ts; existing Makefile меняется только если требуется T01.
- S04: apps/api/src/shared/zoned-time.port.ts, apps/api/src/platform/time/zoned-time.adapter.ts,
  apps/api/tsconfig.json, schedule.ts и schedule.spec.ts.
- S05: interval/schedule/spec — пересечения, continuity across midnight и сохранение breaks.
- S06: roadmap/dashboard, M23 row task-descriptions-index, этот план/status.
- Tests: только meaningful schedule.spec.ts; direct native adapter instantiation допускается в spec.
  Никаких API/DB/Nest fixtures, fake config specs или полных наборов.
- C/T/D по исходным Verification; T01-negative filename не создавать, ожидать nonzero;
  отчёты и логи только .cache/m23/ на local. Число tests фиксируется после фактического запуска.

### Scope S04 уточнение: отдельный platform spec
Добавлен apps/api/src/platform/time/zoned-time.adapter.spec.ts: запрет domain→platform imports
сохраняется; native conversion проверяется рядом с адаптером. schedule.spec проверяет port contract
с fake, реальные zones/instants/midnight — platform spec. Это два meaningful targeted файла,
без снятия ESLint boundaries и без fake config tests.
Команды: make test F=apps/api/src/modules/rentals/domain/schedule.spec.ts;
make test F=apps/api/src/platform/time/zoned-time.adapter.spec.ts.

### T01 installed-type clarification
Vitest5 defineProject запрещает passWithNoTests как per-project option (первый typecheck).
Запрет no-tests задаётся только root vitest.config.ts; API project задаёт environment/aliases/
include/allowOnly. Настройки не ослабляются; negative F проверит фактический exit.


## Final acceptance — 2026-11-01
- Все решения владельца записаны в ADR0024, brief и backlog B008; открытых вопросов М23 нет.
  Текущий scope РФ предполагает отсутствие перевода часов; DST policy не реализуется/не принимается.
- S02: immutable local date/time/interval types, Gregorian validation, fixed15 grid/end1440,
  positive half-open intervals. S03/S05: normalized union, real breaks, replacement exceptions,
  explicit closure/removal, duplicate date/weekday rejection, positive intersections/midnight split.
- S04: framework-free shared zone port, native Temporal adapter, explicit city IANA zones,
  integer epoch milliseconds and preserved seconds/milliseconds on display; local clock schedule
  не хранит zone и не меняется при смене zone. No new dependencies/packages/lockfile changes.
- T01: новый API Vitest project с aliases и Node environment; root passWithNoTests=false,
  allowOnly=false. Domain и platform spec разделены без ослабления ESLint boundaries.
- make -C prog SHELL=/bin/sh check PASS; .cache/m23/check.log.
  Две ранние ошибки настройки устранены: project не принимает passWithNoTests (root-only),
  проверка пустой zone записана через length без lint waiver.
- make -C prog SHELL=/bin/sh test F="apps/api/src/modules/rentals/domain/schedule.spec.ts apps/api/src/platform/time/zoned-time.adapter.spec.ts"
  PASS: schedule37/37, adapter16/16, total53/53, 2 files, no skipped/focused tests;
  .cache/m23/tests.log.
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/domain/__m23_missing__.spec.ts:
  expected nonzero (Vitest1/Make2), No test files found; T01 negative selection PASS,
  .cache/m23/missing-test.log и missing-test-exit.txt; отсутствующий файл не создавался.
- git diff --check PASS. Результаты проверки/команды: .cache/m23/results.json.
- Только domain подпункты A11–A13 и правила зон A26. Нет money/price/horizon/availability,
  HTTP/API/UI/persistence расписаний, реальных booking/manual-block сценариев или full suite.
  М24/М25/М26/М28 используют ADR; М25 не импортирует rentals/domain. B008 не запланирован.
- Все действия через SSH на vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom;
  Node/pnpm/Vitest/TypeScript/ESLint только Docker/Make; артефакты только local prog/.cache/m23.
- Demo не менялась; Git commit/push не выполнялись. Следующие пакеты не запускались.

## Подготовка публикации — 2026-11-01
Владелец поручил diff, make check, commit и push согласно prog, с обязательным status update.
Source diff review и повторный make check PASS (.cache/m23-publish/check.log).
Приёмка53/53 и T01-negative сохраняются; код М23 после неё не менялся.
Публикуются только М23/B008 и связанная memory; параллельный М22a, сторонние Draft и прежняя
правка dashboard остаются вне коммита. В status фиксируется также проверенный доступ к demo,
без пароля. Runtime images/DB migrations не обновляются.

## GitHub publication — 2026-11-01
- 96b95cfdcfbd86e25aac9de16e3f98d6967c1955 — feat(rentals): add schedule domain and explicit time zones.
- origin/main SHA подтверждён после push; source/check/staged/credential scan PASS.
- 19 файлов только М23/B008 и memory; М22a/Draft/dashboard fix сохранены вне коммита.
- Итог и следующий шаг записаны в memory/status.md; пароль demo отсутствует в Git/memory.
