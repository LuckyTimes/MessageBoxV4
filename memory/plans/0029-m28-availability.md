# 0029. М28 — общий механизм доступности комнаты

- Status: Done — полный согласованный domain/application объём принят 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-02.
- Authority: проверить М28 по prog и выполнить полностью при отсутствии вопросов.
- Execution: taskstree-local → vladimir-CompName; /home/vladimir/Documents/TakeRoom; package/Git root prog.
- Dependencies: М00/М24/М27/М22a Done по текущей памяти; ADR0011/0012/0024/0031 приняты.
- После ответа выполнить весь S01–S04 автономно в рамках текущего поручения, без отдельных разрешений на каждый шаг.

## Проверка описания
В roadmap есть строка М28 с назначением и targeted test, но нет отдельного Scope файлов и Constraints.
При первичной проверке код не был реализован. Readiness gate закрыт ответом владельца «da»; актуальные результаты ниже.
М28 — номер пакета; существующий план0028 относится к М34, а не к М28.
workflow §1 требует вопроса при отсутствующих полях; §8 запрещает угадывать модель/public API.
ADR0011 определяет направление портов и владельцев фактов, но прямо не утверждает точные signatures.

## Goal
Дать поиску, календарям и подтверждению один серверный механизм проверки полного интервала аренды:
расписание, исключения, сетка, горизонт, длительность, занятость комнаты/мастера и актуальные состояния доступа.
Одинаковые входные факты дают одинаковый результат; цена вычисляется существующим RentalTerms.

## Scope
Все пути относительно prog. Предлагаемые новые файлы:
- apps/api/src/modules/rentals/domain/availability.ts
- apps/api/src/modules/rentals/domain/availability.types.ts
- apps/api/src/modules/rentals/domain/availability.spec.ts
- apps/api/src/modules/rentals/domain/availability-occupancy.spec.ts
- apps/api/src/modules/rentals/domain/availability.fixtures.ts
- apps/api/src/modules/rentals/application/availability-facts.port.ts
- apps/api/src/modules/rentals/application/check-availability.ts
- apps/api/src/modules/rentals/application/check-availability.spec.ts

Изменяемые существующие файлы:
- apps/api/src/modules/rentals/index.ts — экспорт внутреннего application boundary.
- memory/plans/0029-m28-availability.md — исполнение и evidence.
- memory/status.md — актуальный результат/следующий шаг.
- memory/plans/0002-development-plan.md — статус М28 после приёмки.
- memory/plans/0025-task-descriptions-index.md — ссылка и статус.
- memory/plans/0002-development-map.html — статус dashboard после приёмки.
- memory/decisions/0038-availability-boundary.md — точная принятая граница; перед созданием проверить свободный номер.

## Constraints
- SSH only, shell=/bin/sh, login=false; все материалы внутри проекта на local. Никаких VM-копий, Bash или дополнительных sandbox.
- Инструменты приложения только существующими Docker/Make целями. Playbook в TakeRoom не применяется.
- Domain не импортирует NestJS/ORM/contracts/другие модули; использовать существующие Schedule, RentalTerms и ZonedTime.
- Явные now и location zone; [start,end), grid15; максимум аренды1440 минут; без округления входа.
- Не создавать HTTP endpoint, DB schema/migrations, UI, новую dependency/config или фиктивный production adapter.
- Operations получает факты через фасады в одном transaction context; rentals не читает accounts/places tables.
- Повторная проверка перед записью под lock ADR0012 остаётся М29; М28 не заявляет атомарное бронирование.
- Не менять чужие pending изменения, demo/DB, не выполнять commit/push.
- Informational schedule мастера, association и duration услуги не ограничивают аренду.
- Existing booking servicing берётся из booking snapshot, не из текущего default.
- Account/page facts нельзя принимать от HTTP-клиента или заменять разрешающими defaults.
- Максимум3 исправления одного падающего check; затем остановка по prog.

## Принятый контракт (ADR0038)
Принять внутреннюю границу: чистый evaluator получает readonly snapshot расписания/условий,
now/zone, room booking intervals с сохранёнными servicing minutes, manual-block intervals,
rental-only intervals конкретного мастера и явные account/page eligibility facts.
Application port читает этот snapshot для roomId/необязательного practitionerId в переданном TransactionContext;
для анонимного/owner просмотра нет персональной проверки мастера, для practitioner она обязательна.
Результат — available + quote либо unavailable + типизированная причина; без чужих IDs/комментариев.
Недостающие обязательные факты не означают доступность: ошибка источника не превращается в свободное время.
Новая бронь проверяется вместе с её предполагаемым servicing против room occupancy/manual blocks,
но рабочие часы/horizon и конфликт мастера проверяются только для rental interval.
Эффективную page visibility поставляет operations (М34), ядро её не вычисляет заново.

Рекомендуется этот вариант: он следует ADR0011 и позволяет завершить весь М28 до М29/М33/М34.
Будущие production adapters появляются вместе с владельцами данных; tests используют явные in-memory facts,
а не объявляют ещё отсутствующие bookings/blocks persistence реализованными.

## Done when
C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`
T1: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/domain/availability.spec.ts'`
T1b: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/domain/availability-occupancy.spec.ts'`
T2: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/application/check-availability.spec.ts'`
D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`

- C/D PASS; T1/T2 выполняют ненулевое число tests без skip/focus/no-tests success.
- A12: непрерывный overnight проходит, разрыв на любой день отклоняется; exception полностью заменяет weekly.
- A13/A14: min45/max/grid15, неверные секунды/границы, past/now; соседние интервалы не пересекаются.
- A15: конец на horizon midnight разрешён, за ним запрещён; зона берётся от локации.
- A16/A17: используется точная цена М26; minimum120 исключает запрос60; нет дубля price arithmetic.
- A18/A19: room booking+servicing блокирует; candidate servicing не пересекает следующую бронь/block,
  может выйти за hours/horizon; cancellation освобождает occupancy, прежний servicing не меняется новым default.
- A20: аренда мастера в другой комнате блокирует; его servicing не блокирует новую аренду.
- A25: block outside hours/horizon/across midnight учитывается как переданный абсолютный интервал,
  не валидируется правилами длительности аренды; overlapping blocks независимы.
- Owner/account/page unavailable запрещает новую аренду; скрытый профиль активного мастера сам по себе её не запрещает.
- Application передаёт тот же transaction context; ошибки чтения не дают available; данные другого мастера не раскрываются.
- Реальные bookings, HTTP/search/calendar UI, races и lifecycle не объявлять проверенными: это поздние пакеты.

## Milestones
### S01 — согласование границы
Файлы: этот план, ADR0038, status (3).
Принять вопрос выше; зафиксировать DTO/port/result и связи с М29/М34. Done when: D и Accepted ADR.
### S02 — единые domain rules
Файлы: domain/availability.ts, availability.types.ts, availability.spec.ts, availability-occupancy.spec.ts, availability.fixtures.ts, этот план, status (7).
Реализовать evaluator на существующих time/schedule/terms primitives; проверить acceptance.
Done when: C/T1/D PASS; evidence с фактическим числом tests.
### S03 — application port
Файлы: application/availability-facts.port.ts, check-availability.ts, check-availability.spec.ts,
rentals/index.ts, этот план, status (6).
Один application entry point для будущих сценариев; immutable snapshot и transaction-aware чтение.
Done when: C/T1/T2/D PASS; нет production allow-all adapter.
### S04 — полная приёмка М28 и память
Файлы: этот план, status, roadmap0002, index0025, dashboard0002 (5).
Проверить exact diff/acceptance evidence, ссылки и согласованность статусов dashboard.
Если исходники не изменялись после успешных C/T, повтор без причины не требуется.
Done when: D PASS, обязательные cases T1/T2 PASS, все части М28 закрыты и ограничения поздних пакетов записаны.

## Progress
- [x] Проверены hostname/pwd, AGENTS, prog workflow, roadmap, существующие rental Schedule/Terms/facade.
- [x] Подготовлены Goal/Scope/Constraints/Done when и полный S01–S04.
- [x] S01 — владелец принял предложенную границу («da»), ADR0038 Accepted.
- [x] S02 — domain; 30 schedule/terms +32 occupancy/access tests PASS.
- [x] S03 — application; 11 snapshot/context/error tests PASS.
- [x] S04 — C/T1/T1b/T2 PASS; diff review и статусы синхронизированы; dashboard4/4 PASS, JS0.

## Surprises / decisions
- rg на local недоступен; использованы grep/find по точным каталогам.
- Git находится в prog, не в родительском каталоге TakeRoom.
- М34 имеет отдельный Draft0028; его не активировать и не менять в рамках М28.
- Pending изменения других пакетов сохранены; никаких исходников М28 пока нет.

## Outcome
Весь согласованный М28 реализован; C и73/73 targeted tests PASS. Production adapters/HTTP/booking races принадлежат М29/М33/М34 и поздним поиску/календарям.

- Execution clarification: domain tests split by schedule/occupancy responsibility under the300-line limit; shared typed fixtures are used by both and application tests. T1b is mandatory alongside T1. ADR0038 uses the next free number because0036/0037 belong to concurrent tasks.

## Final acceptance — 2026-11-02
- Host/cwd: vladimir-CompName / /home/vladimir/Documents/TakeRoom (SSH taskstree-local).
- C: make -C prog SHELL=/bin/sh check — PASS, typecheck всех3 workspaces и ESLint.
- T1/T1b/T2 выполнены одной targeted-командой:
  `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F="apps/api/src/modules/rentals/domain/availability.spec.ts apps/api/src/modules/rentals/domain/availability-occupancy.spec.ts apps/api/src/modules/rentals/application/check-availability.spec.ts"'`
  —3 файла,73/73 PASS (30+32+11), без skip/focus.
- Evidence: .cache/m28/check.log, tests.log, source-sha256.json; финальный dashboard — .cache/m28/dashboard.json.
- Исправления при проверке: формат строк it.each и полнота clock fake; затем boolean literal lint заменён
  строгим unknown type guard без ослабления правила. Ожидаемые результаты тестов не менялись.
- Core review: reuse Schedule/RentalTerms/ZonedTime, no cross-module imports, no DB/HTTP/dependency/config changes;
  snapshots/query не изменяются, отказ источника не превращается в available, результат не раскрывает occupancy details.
- Значения occupancy/account/page получаются только из доверенного server port; нет allow-all runtime adapter.
  В S03 test context — отдельная opaque identity, не действительная PostgreSQL capability; forwarding проверен по reference.
- A12–A20/A25 проверены на уровне правил М28. Реальные записи/конкурентность/публикация/UI поздних пакетов не заявлены завершёнными.
- Demo/DB/commit/push не выполнялись. Чужие source/memory изменения сохранены; новый порученный пакет не запускался.

- Dashboard final probe PASS: HTTP200/exact HTML, SVG/aria/details М28 Done, counters53 nodes/current roadmap hash, JS0. Owned temporary HTTP server/browser closed. Source SHA256 всех9 файлов совпадает с принятой версией.

## Publication verification
- 2026-11-02: user requested diff/check/commit/GitHub. Working make check PASS; exact publication-tree check and160/160 targeted tests PASS (М28 73 + prerequisite rental terms87). Live21380 dashboard4/4 PASS, JS0. Scoped19 files include pure rental terms prerequisite only; unrelated working changes preserved. No dependency upgrades, migrations or demo changes. Evidence .cache/m28/publication/.
