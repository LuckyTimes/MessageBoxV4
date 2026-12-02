# 0031. М29a/М29b — persistence и подтверждение аренды

- Status: Done — М29a/М29b приняты по проверкам 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-02.
- Authority: проверить Goal/Scope/Constraints/Done when по prog; выполнить оба пакета полностью, если нет вопросов.
- Execution: taskstree-local → vladimir-CompName; /home/vladimir/Documents/TakeRoom; Git/app root prog/.
- Dependencies: М09, М28 Done; ADR0011/0012/0024/0031/0038 Accepted.
- Execution: autonomous=true, S01–S05 целиком разрешены ответом владельца «да ок, давай».

## Проверка описания
М29a/М29b имеются в roadmap0002, но отдельных исполняемых постановок не было.
Goal и acceptance указаны кратко; отдельные Scope/Constraints отсутствуют.
workflow §1 требует уточнить недостающее; §8 запрещает угадывать публичный API и модель данных.
ADR0012 уже утверждает общий lock, границы данных, снимки, idempotency и алгоритм подтверждения.
Повторно выбирать транзакционную стратегию не требуется. HTTP/Zod контракт ADR0011 оставляет этапу contracts.
2026-11-02: владелец принял предложенный Scope и HTTP-контракт после подробного объяснения.

## Goal
Надёжно сохранять аренду с неизменяемыми снимками и подтверждать её активному мастеру:
актуальная доступность и цена проверяются под общим lock; конкурирующие запросы не создают
пересечений, а повтор одной попытки возвращает сохранённый исход без дубля.

## Scope
Все пути относительно prog:
- apps/api/src/modules/rentals/domain/, application/, infrastructure/persistence/,
  rentals.module.ts, index.ts — booking entity, persistence/facade, production occupancy и availability.
- apps/api/src/modules/operations/application/, infrastructure/, presentation/, operations.module.ts —
  confirmation use case, участники, сохранение terminal attempts и private endpoint.
- apps/api/src/modules/accounts/, places/, practitioners/ — только необходимые facade reads
  текущих разрешений, иерархии, снимков и publication facts в том же TransactionContext.
- apps/api/src/platform/database/ — проверить существующий BusinessUnitOfWork/WriteContext,
  менять лишь при подтверждённом пробеле ADR0012.
- packages/contracts/src/booking-confirmation.ts и index.ts — Zod request/result.
- apps/api/drizzle/ — только новая сгенерированная миграция и metadata после сверки текущей цепочки.
- apps/api/src/modules/rentals/application/confirmation.integration.spec.ts — обязательный real DB test.
- scripts/booking-confirmation-*.mjs, Makefile, integration config/env wiring при необходимости —
  T02 в отдельном milestone, без новых зависимостей; точный список до реализации.
- memory/decisions/ — конкретизация модели/контракта после ответа; этот план, memory/status.md,
  plans/0025-task-descriptions-index.md, plans/0002-development-plan.md и 0002-development-map.html.
- .cache/m29/ — evidence только на local внутри проекта.

## Constraints
- Все проектные операции только direct SSH, /bin/sh, login=false; tooling через Docker/Make.
- Сохранять чужие pending changes и данные. Без commit/push, demo reset/deploy, новых dependencies.
- Общий READ COMMITTED/advisory lock ADR0012 до предметных чтений. Повторная auth под lock;
  единый decisionAt после ожидания lock. Ответ успеха только после commit.
- Facade boundaries, никаких cross-schema joins/FK; rental данные принадлежат rentals,
  confirmation attempts — operations; контекст один, без nested transactions/fallback pool.
- Реиспользовать М28, Schedule/RentalTerms: 15 минут, location zone, horizon, half-open intervals,
  room servicing и rental-only конфликты мастера, точные копейки/одно half-up округление.
- Сохранять price/terms, names/address snapshots и servicing duration; contacts остаются текущими.
- Attempt уникален по actor+attemptId, normalized payload неизменяем; terminal rejection сохраняется,
  PRICE_CHANGED требует нового explicit confirmation/new attemptId. Technical failures откатываются.
- Нет slot holds, платежей, отдельной servicing entity, придуманного TTL.
- UI/details М30, cancellation М31, shortening М32, manual blocks М33, lifecycle М35 не подменять.
  Использовать реальные доступные adapters; отсутствие М33 не маскировать якобы проверенной block race.
- Проверки затрагивают только принадлежащие запуску записи, с finally cleanup и восстановлением после сбоя.

## Предложение HTTP-контракта — readiness gate
Private POST /api/v1/booking-confirmations, только активный practitioner с валидной session/CSRF.
Body: attemptId UUID, roomId UUID, start/end ISO instants с offset,
confirmedTotalMinor — строка целых неотрицательных копеек; RUB задан существующими terms.
Actor берётся из session, не из body.
Успех HTTP200: outcome=confirmed, attemptId, bookingId и принятые interval/price/terms/snapshots.
Повтор возвращает тот же terminal result после проверки текущего доступа.
Business rejection HTTP409: outcome=rejected, attemptId, code;
PRICE_CHANGED дополнительно возвращает актуальный quote, но не создаёт booking.
Другой payload с тем же attemptId: HTTP409 ATTEMPT_PAYLOAD_MISMATCH.
Ошибки формы/auth используют существующий 400/401/403 protocol.
Новые GET/details/list endpoints не нужны для этих пакетов: их граница — М30.
Хранилище: rentals.bookings и operations.confirmation_attempts по уже принятому ADR0012;
точные typed columns/indexes фиксируются в S01, без независимой сущности servicing.

## Done when
- make -C prog SHELL=/bin/sh check PASS.
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/application/confirmation.integration.spec.ts
  действительно выполняет tests на PostgreSQL после T02 (либо отдельная явно подключённая Make цель
  при необходимости integration config; точная команда фиксируется в T02 до запуска).
- Реальная DB: два подтверждения одной комнаты → одно success; две разные комнаты одного мастера
  → нет пересечения аренды; room servicing учитывается, practitioner servicing не блокирует.
- Retry после commit/потери ответа → прежний booking ID, одна booking/attempt; другой payload отвергается.
  Terminal rejection повторяется; новая попытка после явного принятия новой цены может пройти.
- PRICE_CHANGED не пишет booking; tariff change после success не изменяет snapshot.
- Auth/ownership/visibility facts прочитаны после lock; отказ/rollback не оставляет частичных данных.
- Snapshot names/address/terms сохраняются после изменения источников; servicing не становится отдельным объектом.
- Migration и persistence после recreation проверены на owned DB; demo/чужие данные сохранены.
- T02 доказывает запуск тестов, cleanup, восстановление interrupted run и отсутствие обходных writers.
- Closure/account/manual-block races фиксируются по реальным доступным use cases; полный М35/A21
  lifecycle и М33 остаются собственными пакетами, не выдаются за PASS здесь.
- Plan/roadmap/index/dashboard обновлены по фактам; М29a и М29b Done только после своей приёмки.

## Milestones
### S01. Readiness и точная спецификация
Согласовать этот Scope/HTTP, записать ADR, перечень файлов/таблиц и current migration baseline.
Группы реализации не более ~10 файлов; проверить локальные типы Drizzle.
Done when: нет открытых вопросов модели/API и неоднозначной migration chain.
### S02. М29a — persistence
Booking/snapshots/attempts schema, repositories/facades, generated migration и context protocol.
Done when: check PASS, persistence/rollback/recreation evidence; servicing хранится duration.
### S03. T02 — readiness real DB integration
Отдельно подготовить config/Make/owned fixtures/cleanup/recovery; никаких новых frameworks.
Done when: smoke реально выполняется на DB, cleanup и повтор после сбоя проверены.
### S04. М29b — confirmation
Production facts, М28 evaluation, private HTTP/contract, terminal results и обязательные races.
Done when: confirmation.integration.spec.ts с полным набором выше PASS.
### S05. Final acceptance
Targeted checks, scoped diff, factual memory/dashboard и evidence.
Done when: все принятые Done when выполнены.

## Progress
- [x] S01 — Scope/HTTP приняты; ADR0040 фиксирует конкретизацию. Migration baseline сверяется до generation.
- [x] S02 — bookings/attempts, generated0015+0016; upgrade/recreation/rollback и точный total PASS.
- [x] S03/T02 — make booking-confirmation-smoke PASS: real PostgreSQL migrated tables, interrupted-owned-run recovery, cleanup verified. Evidence .cache/m29/t02.log.
- [x] S04 — private confirmation, real DB/Vitest5 групп PASS; same-room/practitioner, retry, цена, auth, М33 block/closure и post-lock read.
- [x] S05 — final make check, integration и T02 PASS; roadmap/index/dashboard обновлены; live dashboard21380 HTTP/exact HTML/SVG/aria/details/hash/counters/JS0 PASS4/4.

## Surprises & discoveries
- 2026-11-02: root не Git; рабочий Git/app root — prog. rg на host отсутствует, использован grep.
- 2026-11-02: есть чужие source/media/migration изменения; их не менять и не включать автоматически.

## Decision log
- 2026-11-02: ADR0012 принят ранее; предлагается только конкретизация, не новая стратегия сериализации.

## Outcome
М29a/М29b реализованы полностью. Финальные make check, booking-confirmation-smoke и booking-confirmation-test PASS. Все тестовые БД удалены с проверкой ownership; demo/commit/push не менялись. Evidence .cache/m29/acceptance-summary.json. Full М35 lifecycle остаётся отдельным пакетом; UI/details — М30.

2026-11-02: Параллельно появился М33 (ManualBlocksFacade и generated0014). Production facts подключает реальные activeIntervals; приёмка включает block races. ADR М29 перенумерован0040, чтобы не дублировать параллельные0039.

T02: точная команда make -C prog SHELL=/bin/sh booking-confirmation-test (build + targeted Vitest). Test adapter запускает существующий compiled Nest HTTP с real DB в child Node внутри Docker; 5 независимых групп, собственная БД каждой. Recovery: make -C prog SHELL=/bin/sh booking-confirmation-recover run=<owned-run-id>, ownership marker проверяется; .cache/m29/<group>/owned-run.json ссылается на durable .cache/m09-probe/<run>/state.json.

2026-11-02: владелец разрешил numeric(30,0) для total сверх int64; ADR0040 amendment. Тариф остаётся bigint, расчёт bigint, wire decimal string. Проверить max tariff ×1440/15 и replay.

Final evidence: .cache/m29/check-final.log, t02-final.log, integration-final.log. Real DB 35 checks including cleanup across6 groups; Vitest5/5. Numeric max total885443715538058477472 PASS. Generated0015/0016 продолжают локальную pending chain после0014 М33; canonical published chain и чужой media overlay не переписывались, перед отдельной публикацией потребуется согласовать их перенос.

Final scoped review: business writes используют WriteContext; attempts и bookings в одной UoW; данные модулей читаются только через фасады; generated0015/0016 содержат только М29 create/widen changes; чужие файлы и migration history не откатывались. Точное API scope и numeric exception приняты владельцем, открытых вопросов нет.

## GitHub publication — 2026-11-02
Canonical generated0014_m29_booking_confirmation +0015_m29_exact_total продолжают published0013 М33. Исторические0015/0016 выше относятся к первоначальной локальной приёмке; их pending overlay сохранён вне коммита. Exact publication-tree проверки и evidence: .cache/m29/publication/.
