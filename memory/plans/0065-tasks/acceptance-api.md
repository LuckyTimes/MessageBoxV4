# 0065 — Приёмка API/data

Дата: 2026-11-09. Исполнитель: acceptance_api; назначены gpt-6-astra / ultra, независимой аттестации фактической модели нет.

Проверенные host/cwd: `vladimir-CompName`, `/home/vladimir/Documents/TakeRoom` через `ssh taskstree-local`. Git и все пути ниже — в `prog/`, если не указано иначе. Прочитаны актуальные home/root/prog AGENTS (включая §8), status, approved project brief, plan0065/tasks и применимые rules. Все проектные команды — SSH, shell=/bin/sh, login=false; ESLint — Docker через Make. Playbook/Superpowers не применялись.

## Результаты

| Task | Статус | Основание приёмки |
|---|---|---|
| D1 | PASS | Проверка точности стоит перед Date/grid; реальные HTTP-потребители используют изменённые схемы, прежний RED→GREEN и допустимая нормализация подтверждены. |
| D2 | PASS | Обе реальные Param pipes подключены к canonical UUID; прежняя поздняя HTTP/PostgreSQL регрессия комнаты сравнивает весь ответ кроме serverNow. |
| D3 | PASS | Все изменённые request-схемы отклоняют NUL/unpaired surrogate до use case; прежний HTTP GREEN подтверждает400, сохранность записи и корректный Unicode. |
| S1 | PASS | Обе PNG actions выставляют no-store/nosniff; контроль доступа сохранён; прежняя HTTP-регрессия подтверждает заголовки и неизменные bytes. |
| T20 — API | PASS | Свежий ESLint текущего booking-instant-contracts.spec.ts завершился с exit0. Исправление не требуется; frontend-половина и общий gate принадлежат другим исполнителям/координатору. |

Это независимая приёмка уже выполненных исправлений0064, без нового широкого аудита. Исходники не менялись. Подтверждённых пробелов, требующих corrective task, нет.

## D1 — точность времени

Scope: `packages/contracts/src/booking-confirmation.ts`; `packages/contracts/src/public-availability.ts`; `apps/api/src/modules/rentals/application/booking-instant-contracts.spec.ts`.

Сейчас: ISO-проверка и запрет четырёх/более fractional digits выполняются до преобразования confirmation/quote в ISO UTC; public availability не принимает такие значения и проверяет сетку. `packages/contracts/src/booking-details.ts:13` получает BookingQuoteRequest через pick из confirmation. Реальные потребители: `apps/api/src/modules/operations/presentation/booking-confirmations.controller.ts:19`, `booking-quotes.controller.ts:18`, обе Query pipes `public-availability.controller.ts`. Валидное `12:00+03:00` остаётся тем же моментом `09:00Z`.

Ранее: `.cache/technical-audit-20261109/data-instant-red2.log` — содержательный RED (ожидалось false, получено true). `data-tests.log` —281 целевой тест PASS; `data-regressions-final.log` — D1/D3 contract regressions PASS. Первый `data-instant-red.log` был ошибкой quoting теста, не доказательством бага. Новый прогон этих успешных тестов не нужен: исходный trigger, исправление и реальное wiring сверены.

## D2 — UUID доступности

Scope: `packages/contracts/src/public-availability.ts`; `apps/api/src/modules/operations/presentation/public-availability.controller.ts`; `apps/api/src/modules/rentals/application/public-availability-contracts.spec.ts`; `scripts/public-availability-uuid-regression.mjs`.

Сейчас: PublicAvailabilityParams.id приводит UUID к lowercase; controller объявляет `PublicAvailabilityParams.pick({ id: true })` и использует его в Param обеих actions. Проверен потребитель `apps/api/src/modules/operations/application/public-availability-source.service.ts`: сравнение room.id === target.id теперь получает canonical id. Регрессия запускает реальный API с owned PostgreSQL fixture, требует200 для обоих UUID, deepEqual всего JSON после удаления только serverNow, и cleanup. Текущий test runner требует обе строки PASS из дочернего процесса.

Ранее: `data-uuid-http-red.log` — canonical200/uppercase404; `data-uuid-http-build.log` — сборка после исправления controller; `data-integration-final.log` — поздний GREEN реального UUID HTTP test +8 confirmation integration tests, всего9/9. Ранний `data-regressions-final.log` содержит прежний слабый schema-only D2 test и НЕ используется как HTTP-доказательство. Отдельный runtime uppercase location в прежней регрессии отсутствует; его подключение подтверждено исходником. Для подтверждённого room404 дефекта доказательство полное; интеграции повторно не запускались.

## D3 — причины до PostgreSQL

Scope: `packages/contracts/src/booking-cancellation.ts`; `packages/contracts/src/page-lifecycle.ts`; `packages/contracts/src/associations.ts`; `apps/api/src/modules/rentals/application/lifecycle-reason-contracts.spec.ts`.

Сейчас: request-only reasons используют `isWellFormed() && !includes("\\0")`; прежние trimming/length semantics сохранены. Общий requestReason подключён к reject/withdraw/revoke/leave; output AssociationReason не ужесточён. Реальные consumers проверены: `apps/api/src/modules/operations/presentation/bookings.controller.ts:68`, `lifecycle.controller.ts:42`, `associations.controller.ts:91,108,125,141`. `apps/api/src/platform/http/zod-validation.pipe.ts` возвращает400 при safeParse failure до вызова use case.

Ранее: `data-reasons-http-red.log` —400 ещё не было: cancellation NUL/surrogate, bulk NUL, association-reject NUL давали500. `data-reasons-http-green.log` — те же4 запроса400, `invalid-reasons-rollback-and-valid-unicode-cancellation PASS`, `owned-database-cleanup PASS`; `data-regressions-final.log` — contract regression PASS. Реальный допустимый Unicode проверен в cancellation; остальные association actions используют тот же validator, их все комбинации runtime не заявляются. Исходники/контракты не дают нового повода повторять DB probes.

## S1 — заголовки карт

Scope: `apps/api/src/modules/operations/presentation/location-geography.controller.ts`; `apps/api/src/modules/operations/presentation/public-pages.controller.ts`; `scripts/map-response-regression.mjs`.

Сейчас: обе map actions имеют `@Header("Cache-Control", "no-store")` и `@Header("X-Content-Type-Options", "nosniff")`, возвращают StreamableFile с image/png. Git diff обеих controllers ограничен добавлением nosniff. Private SessionGuard/RequireRoles и вызов access.location сохранены (`apps/api/src/modules/operations/application/read-location-map.use-case.ts`); public effective visibility остаётся обязательной (`read-public-location-map.use-case.ts`). Требование сверено с ADR0018 §4.

Ранее: `security-map-red.log` — обе200/png/no-store, sniffing:null; `security-map-green.log` —1/1 PASS после согласованной сборки; `security-lint-2.log` — scoped lint PASS. Регрессия запускает настоящие compiled controllers/HTTP bootstrap, но подставляет identity/map ports; подтверждает transfer policy и bytes, не является новым runtime-доказательством всех правил доступа. Доступ независимо сверен по текущему исходнику/diff.

## T20 — текущая истина API lint

Точная новая команда:

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog room-schedules-lint F=apps/api/src/modules/rentals/application/booking-instant-contracts.spec.ts'
```

PASS, exit0; Make-цель вызывает `docker compose run --rm tools pnpm exec eslint <file>` без cache/фиксирования. Лог: `.cache/task-acceptance-0065/api-t20-lint.log`. Текущий regression не нарушают lint; прежняя запись о его ошибках не описывает текущий результат. Исторический FAIL в status не удалён, `.cache/technical-audit-20261109/check-final-2.log` с прежним общим PASS также сохранён. Общий make -C prog check координатора после T21: PASS; лог .cache/task-acceptance-0065/check-final.log прочитан, все три typecheck и lint завершены успешно. В этом потоке общий gate повторно не запускался.

## Сохранность и границы

- Dirty baseline сохранён: `.cache/task-acceptance-0065/api-baseline-status.txt`; source не редактировался, commit отсутствует.
- Не менялись зависимости/lock, build/dist; сервисы/БД не перезапускались и не изменялись. Единственный новый runtime check — targeted ESLint.
- Прежние успешные интеграции повторно не запускались; их логи прочитаны напрямую, а не только пересказ из отчётов.
- Reconnect STOP3 не возобновлялся и не относится к этим задачам.
- Новые сохранённые проверки: `.cache/task-acceptance-0065/api-preservation.log` — SHA25613/13 и scoped diff --check PASS.
- Изменён только данный итоговый документ; вспомогательные доказательства находятся в `.cache/task-acceptance-0065/`. tasks.md/AGENTS/status/plan не редактировались.

## Текущие SHA256 owned source

Manifest снят до приёмки и сверён после неё: все13 файлов неизменны. Пути ниже относительно `/home/vladimir/Documents/TakeRoom`.

```text
16bd1d850114da08d2e444ec229de525f4af8ff72f301b925e146710c9dd8e9d  prog/packages/contracts/src/booking-confirmation.ts
d48398c32178f0861b7a578229fa654a46d4f0d55929bcc265434925ba32e83f  prog/packages/contracts/src/public-availability.ts
e408b0cf30e60eaa390a83380b0e15a77fb831ed4a20ea9af235bd6f9e7a7ebb  prog/packages/contracts/src/booking-cancellation.ts
58afe319ae45d1086350120faaa1d2f392537aa57b4de37df07a49c15953aae1  prog/packages/contracts/src/page-lifecycle.ts
39dd705e846ab779b586461662c5482854e6d0c284ebc8ca302fec32512453b2  prog/packages/contracts/src/associations.ts
e081af6a481debfb1530dd465f0852775de5c2e9112d4f50650efb1b46e711a8  prog/apps/api/src/modules/operations/presentation/public-availability.controller.ts
94dd89cf3b96d3a7ea2f6e78e5dbea14062592877804f6982bb155e79fdda256  prog/apps/api/src/modules/operations/presentation/location-geography.controller.ts
4d2f07b7c5a4e1982a6970b44b119a15be66d77ca0bf9f67b95d852f423ed2d2  prog/apps/api/src/modules/operations/presentation/public-pages.controller.ts
9ed3535d9ddc205804ba941e3529d824e6223d5841e576b31ca0b84160cd3a57  prog/apps/api/src/modules/rentals/application/booking-instant-contracts.spec.ts
a099dfa6b481c636295b816a649084cba4323c6f87469fac221ecf8c41245d79  prog/apps/api/src/modules/rentals/application/public-availability-contracts.spec.ts
ddaa6546d873e6414eede82c708a20c24ae43e0c37fd920345b126b94f1568f1  prog/apps/api/src/modules/rentals/application/lifecycle-reason-contracts.spec.ts
ca8184f884767697da9085c25a82efa00a602691803f6468c64d4083a4c35dfc  prog/scripts/public-availability-uuid-regression.mjs
dfa32eec82f5744c899899ad4f8a24aaecb2ddd94847df1185f1ba6563c39396  prog/scripts/map-response-regression.mjs
```
