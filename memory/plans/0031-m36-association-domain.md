# 0031. М36 — domain и contracts заявок на связь мастер–локация

- Status: Done
- Owner: владелец проекта
- Created: 2026-11-02
- Execution: полный М36 S01–S04 разрешён текущим поручением после разрешения вопросов; владелец принял модель ответом «да»; autonomous = true.
- Dependencies: М34 и М22b Done по текущей памяти, без пользовательских медиа B009.
- Related ADRs: 0011 (границы), 0012 (транзакции), 0036 (visibility).
- Source: roadmap0002/M36; project ASC-01–03, VIS-02/03, A28/A29.
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make root: prog/.

## Goal
Реализовать чистую предметную модель заявки и согласованные DTO: уникальное активное
состояние пары мастер–локация, переходы с общими причинами и неизменяемой историей,
приостановка обработки при скрытой локации или блокировке стороны.
Полный объём М36 — domain/contracts и их проверка; persistence/API/UI входят в М37/М38.

## Scope
Все пути относительно prog/:
- apps/api/src/modules/associations/domain/application.ts — состояния, переходы, история.
- apps/api/src/modules/associations/domain/association-policy.ts — pair exclusivity и доступность обработки.
- apps/api/src/modules/associations/domain/application.spec.ts — обязательные targeted сценарии roadmap.
- packages/contracts/src/associations.ts — DTO заявки, истории, причин и команд без HTTP routes.
- packages/contracts/src/index.ts — экспорт новых contracts.
- memory/decisions/<next>-association-lifecycle.md — точная модель после ответа владельца.
- memory/plans/0031-m36-association-domain.md, memory/status.md,
  memory/plans/0025-task-descriptions-index.md — постановка и фактическая приёмка.
- memory/plans/0002-development-plan.md, memory/plans/0002-development-map.html —
  статус М36 только после полной приёмки.
- .cache/m36/ — evidence проверок на local, без секретов.

## Constraints
- Только SSH taskstree-local с cd в подтверждённый корень; shell=/bin/sh, login=false.
- Кодовые проверки через Docker/Make в prog; не запускать Node/pnpm на host.
- Следовать prog/AGENTS.md, workflow, architecture, code-quality, backend, contracts,
  testing, security; перед реализацией дочитать нужные правила и соседние domain patterns.
- Domain без Nest/Drizzle/Zod/contracts imports; не копировать account/publication flags
  в сохраняемое состояние связи. Актуальные факты передаются доверенным вызывающим слоем.
- Не вводить зависимости, конфиги, DB schema/migrations, HTTP endpoints или UI.
- М36 не заявляет доказанную DB concurrency или реальную A07/A28/A29 end-to-end:
  это М37/М38. Не подменять production facade фиктивным разрешающим адаптером.
- Связь не даёт права бронирования, не меняет брони и informational schedule.
- Блокировка/скрытие не удаляют заявки и approvals. Скрытие профиля мастера само по себе
  не равно блокировке account и не входит в ASC-03 как запрет подачи.
- История сохраняется; повторная подача получает новый ID. Email не используется как identity.
- Сохранить чужие pending изменения; не делать demo reset/restart; commit/push разрешены отдельным поручением владельца02.11.2026.
- Не выполнять full suite; не более трёх попыток исправления одной падающей проверки.

## Accepted model — 2026-11-02
Предлагается одна запись заявки на каждый цикл подачи с UUID identity пары
(practitionerAccountId, locationId, ownerAccountId), submittedAt и состояниями
pending / approved / rejected / withdrawn / revoked / left / closed.
Approved означает действующую связь; отдельная вторая бизнес-сущность не нужна.
История содержит actor ID, вид действия, фактический момент и общую причину.
Reject/withdraw/revoke/leave требуют непустую после trim причину.
Закрытие из-за удаления account сохраняет точные причины из VIS-03;
его реальная транзакционная интеграция остаётся М37.
Submit проверяет отсутствие pending/approved; approve/reject/withdraw требуют
доступной обработки ASC-03. Revocation/departure не приостанавливаются из-за
скрытия локации, но доступ/полномочия действующего пользователя проверяются.
Повторная обработка terminal state запрещена, прежняя история не переписывается.

Contracts: UUID IDs, ISO timestamps, enum state/action, shared reason и history;
submit с locationId, отдельные reason-bearing команды, approval без обязательной причины.
Конкретные HTTP paths/pagination/DB representation определяются в М37.
Владелец принял вариант; ADR0039 фиксирует модель и DTO. Открытых вопросов нет.
Не считать существующий ADR0011 утверждением точных signatures — он явно это исключает.

## Done when
- Все перечисленные ASC-01–03 domain-инварианты и DTO реализованы.
- Targeted application.spec.ts проверяет submit, approve/reject/withdraw/revoke/leave,
  обязательные причины, exclusivity pending/approved, новую запись после terminal,
  неизменность прошлой истории, недоступность обработки и возобновление,
  сохранение approved при скрытии/блокировке, отсутствие зависимости от bookings/schedule,
  отказ для чужой пары/неподходящего actor и последствия deleted facts.
- `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog check'` PASS.
- `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog test F=apps/api/src/modules/associations/domain/application.spec.ts'` PASS:
  число реально выполненных тестов >0; нет skipped/focused-only вместо acceptance.
- Diff review подтверждает отсутствие persistence/API/UI и чужих изменений.
- Plan/status/index/roadmap/dashboard согласованы с фактическим результатом;
  при изменении dashboard выполнить существующую targeted browser-проверку через Make.
- Evidence в .cache/m36/; итог сообщает точные команды/результат и границы приёмки.

## Milestones
### S01 — постановка и принятое решение
Files: этот план, status, index, ADR (4).
Проверить описание и зависимости, разрешить question, записать принятую модель.
Done when: все четыре обязательных раздела есть; модель и DTO согласованы.

### S02 — предметная модель
Files: application.ts, association-policy.ts, application.spec.ts, этот план (4).
Реализовать переходы/историю/политику без persistence и framework.
Done when: targeted domain tests PASS для A28/A29 в пределах чистой модели.

### S03 — contracts
Files: associations.ts, contracts/index.ts, application.spec.ts, этот план (4).
Добавить согласованные схемы; проверить соответствие domain и границ доверия.
Done when: make check и targeted tests PASS.

### S04 — приёмка и память
Files: plan, status, index, roadmap, dashboard (5).
Проверить diff и evidence, актуализировать фактический статус.
Done when: все критерии выше выполнены; нет необоснованного заявления о М37/М38.

## Progress
- [x] Проверены hostname/pwd и применимые инструкции; отсутствующий rg заменён grep.
- [x] Найдено только описание roadmap; отдельного ExecPlan М36 и кода associations нет.
- [x] Подготовлен Draft с Goal / Scope / Constraints / Done when.
- [x] S01 — модель принята владельцем, ADR0039 Accepted.
- [x] S02 — domain, 57/57 tests PASS.
- [x] S03 — contracts, 9/9 tests PASS; exact-tree make check PASS.
- [x] S04 — повторный общий make check PASS; итоговая приёмка закрыта.

## Surprises / decisions
- 2026-11-02: Git находится в prog/, не в родительском корне TakeRoom.
- 2026-11-02: Working tree содержит чужие source/media/migration/memory changes; не изменять.
- 2026-11-02: prog workflow §1 требует спросить при недостающих разделах; §8 запрещает
  самостоятельно угадывать data model/public API. Подготовлен конкретный вариант для решения.

Дополнение scope: apps/api/src/modules/associations/application/association-contracts.spec.ts — проверка DTO отдельно от framework-free domain; команда make test F=apps/api/src/modules/associations.

Дополнение scope: domain/application-access.spec.ts — отдельные проверки доступа, удаления и истории, чтобы соблюдать лимит 300 строк на файл; общий targeted путь modules/associations включает оба domain-файла и contracts.

## Verification — 2026-11-02
- Host/cwd: vladimir-CompName /home/vladimir/Documents/TakeRoom, через taskstree-local.
- make -C prog test F=apps/api/src/modules/associations: PASS, 3 файла, 66 tests
  (application40/access17/contracts9), skipped0; .cache/m36/tests.log.
- Scope ESLint: исправлены только void-arrow wrappers в собственных тестах через --fix;
  без изменений поведения, отключений правил и повторного working теста после форматирования.
- Проверена отдельная композиция HEAD5008bab3211fef23af01ae27b76976a81fcdd10e + 6 новых
  source/test файлов М36 + один export associations из index; чужие media/booking/block exports исключены.
  Артефакт исходников: .cache/m36/check-tree, на local внутри проекта, тот же tools Docker.
  make check PASS; targeted associations66/66 PASS; exact-check.log/exact-tests.log.
  source-sha256.json подтверждает совпадение всех6 файлов с working tree.
- Общий make -C prog check выполнен3 раза; ошибки только в параллельной М29:
  (1) отсутствовавшие BookingConfirmation exports;
  (2) nullable price в booking-confirmation.service.ts;
  (3) typecheck PASS, ESLint5 ошибок missing return type:
  operations/application/booking-participants.service.ts:17,24,33 и
  rentals/application/default-rentals.facade.ts:25,31.
  Логи check.log/check-final.log/check-working-final.log. Эти файлы не исправлялись.
- После третьего общего неуспеха дальнейшие повторы остановлены по workflow/testing.
- Полный М36 не помечен Done: S04 ожидает общего gate после завершения параллельных правок.
  Следующий шаг — make -C prog check на согласованном рабочем составе, затем закрыть S04
  и синхронизировать roadmap/dashboard. Не требуется новое решение по модели.
- DB/runtime/demo/commit/push не изменялись; persistence и real concurrency остаются М37.

- Dashboard partial-статус проверен в browser через make sh: HTTP/exact HTML, M36 SVG/aria/details, counters/hash, JS0 — 4/4 PASS. .cache/m36/dashboard.json; итог .cache/m36/acceptance-summary.json.

## Closure and publication — 2026-11-02

Предыдущий блокер снят: общий make -C prog check PASS после готовности параллельных изменений. Все S01–S04 завершены; исходники6 совпадают с проверенными SHA256. Владелец поручил diff/check/commit/GitHub и live dashboard21380; публикуется только М36, включая scoped memory. Предыдущие неуспехи выше — история, не текущие блокеры. Тесты66/66 и exact-tree check PASS; live dashboard проверяется по HTTP/exact HTML/SVG/aria/details/counters/hash/JS.

Publication evidence: общий и exact publication-tree make check PASS; live http://192.168.56.102:21380/ HTTP/exact HTML/M36 Done/SVG/aria/details/counters/hash/JS0 — 4/4 PASS. Scoped diff13 файлов проверен, остальные graph nodes неизменны, hashes6 исходников подтверждены.
