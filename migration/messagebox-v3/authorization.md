# MB4-095 · Допуск к переключению V3 → V4

**Статус `draft/review` · Документы подготовлены к рассмотрению · Операционный допуск `NOT GRANTED` · F0 `STOP`.**

Данное поручение покрывает подготовку документов и синтетический tabletop через local SSH. Техническое принятие D07-r2/D10-r3 определяет условия проверки. Операционный переход требует отдельного решения владельца для точного пакета и отдельного запуска MB4-100. Результат review может ссылаться на эти документы независимо от решения по выпуску. [Runbook](cutover-runbook.md) · [Abort и recovery](abort-checklist.md) · [MB4-099](../../memory/plans/0067-messagebox-v4/tasks/MB4-099.md) · [MB4-100](../../memory/plans/0067-messagebox-v4/tasks/MB4-100.md)

## Незакрытые условия допуска

Все пункты обязательны для начала переключения. До любого более раннего внешнего discovery/probe владелец отдельно согласует точную среду, read-only scope, исполнителя и окно этого действия. Оператор проверяет наличие, активность и точное совпадение такого допуска до первого запроса. Локальное чтение подготовленных квитанций относится к документному review.

| Проверка | Состояние | Владелец и ожидаемое доказательство |
| --- | --- | --- |
| Фактический source/target, tenants, accounts, origins, объёмы, store versions, владельцы, backup/capacity, probes | BLOCKED. Статический mapping и PostgreSQL fixture `052_001` приняты в своих контурах; независимый native provenance открыт. | Владелец, custodian, Connections и MB4-090/091. Exact deployment inventory и backup/restore receipts, независимый per-account TG/WA/MAX store/version witness, проверка подмены версии с пересчитанным caller SHA и D01/D02/D03/D12/D13 conditions. [Требования MB4-093](../../.cache/messagebox-v4/MB4-093/current-052-synthetic-reconciliation-20261130/owner-blockers.md) |
| Повторяемый V4 import/replay/reconcile (QA-040) | BLOCKED. `052_001`: 18 квитанций и 25 проекций в каждой journal-only трассе, readback cursor 7, target baseline сохранён. Оба допуска false. | MB4-092/093 и D13 owners дают sealed source B, штатный owning apply/commit/readback/replay/resume, A/B ACL/media/native сверку, fault/race coverage и `docs/acceptance/migration-rehearsal-evidence.json`. [Квитанция MB4-093](../../.cache/messagebox-v4/MB4-093/current-052-synthetic-reconciliation-20261130/report.md) |
| Abort до effects и восстановление после effects | BLOCKED. В MB4-094 G-ACK/G-BINDING и локальные PostgreSQL checkpoints приняты в своих контурах. Restore в заполненную БД отказал, отдельная пустая цель восстановила baseline, fixture-запись сохранилась. | MB4-094/021, runtime/data owners дают product S0/S1 и durable delta, owning readback, fence и применимые R0/R1–R5 с rehearsal и entrypoint на точном RC. Владелец утверждает ветвь recovery. [Квитанция MB4-094](../../.cache/messagebox-v4/MB4-094/current-052-rollback-checkpoints-20261130/report.md) |
| Job inventory и safe stop/fence/resume | BLOCKED. Есть локальные Compose/controller и scoped результаты MB4-101/102. | MB4-101/102 и runtime/job owners дают exact deployed process/job/restarter inventory, `docs/operations/messagebox-maintenance.md` и owning результаты maintenance/runtime-controller, проверенную процедуру stop/fence/resume для RC. F2 требует фактической квитанции по каждому writer/restarter и действующему epoch. [Синтетические результаты MB4-102](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-102-namespace-generation-published-synthetic-20261130.json) |
| Принятые RPO/RTO, downtime, calls/notice, health thresholds, workloads, observation/retention и ответственные | `pending_release`. DEV и fixture квитанции изолированы от операционных значений. | Владелец, incident commander, custodian, наблюдатель и MB4-012/097. Подтверждённые измерения и утверждённый лист бюджетов для окна и exact release. |
| Точный release и deploy/upgrade/rollback rehearsal QA-045 | BLOCKED. Stage A — локальный документный набор, `releaseCandidate=null`, `qa045=BLOCKED`, QA-045 NOT RUN. | MB4-099 предоставляет один immutable RC с manifest, evidence/rollback indexes и актуальными SHA трёх файлов MB4-095; MB4-021/094/097 подтверждают upgrade → smoke → rollback/restore на нём. Отсутствующий RC, stale SHA или разный build/scope дают STOP. [Квитанция stage A](../../.cache/messagebox-v4/MB4-094/current-052-rollback-checkpoints-20261130/release-proof.json) |
| Parity/security/ACL, runtime и provider acceptance для требуемого scope | BLOCKED. Локальные контуры частичны, live у владельца. | MB4-096/098/099, владелец и MB4-103. Подтверждённые результаты и ограничения по exact candidate в release evidence-index. Боевые подключения и проверки проводит владелец. |
| Действующее решение владельца и операционный допуск | `NOT GRANTED`. | Владелец и MB4-099. Атрибутированный ответ в `release/messagebox/authorization.md`. Оператор MB4-100 сверяет действие, target, scope, окно и условия. |

[Снимок supporting paths и пинов](../../.cache/messagebox-v4/MB4-095/local-runbook-authorization-draft-20261128/inputs.json) · [Синтетические остановки](../../.cache/messagebox-v4/MB4-095/local-runbook-authorization-draft-20261128/tabletop.json)

## Сверка stage A и переход F0

Запечатанный [manifest stage A](../../release/messagebox/manifest.json) и два индекса закрепляют прежние тексты. Их три SHA сверяются с [исходным runbook](../../.cache/messagebox-v4/MB4-095/current-052-runbook-gate-update-20261130/preimage/cutover-runbook.md), [допуском](../../.cache/messagebox-v4/MB4-095/current-052-runbook-gate-update-20261130/preimage/authorization.md) и [abort-чеклистом](../../.cache/messagebox-v4/MB4-095/current-052-runbook-gate-update-20261130/preimage/abort-checklist.md). В историческом отчёте ID расходится с машинной квитанцией; для ссылки на stage A используется ID из manifest, сверенный по SHA с квитанцией MB4-094. Для будущего RC MB4-099 заново связывает актуальные документы и все квитанции с выбранными байтами.

F0 удерживает STOP, пока хотя бы одна строка выше открыта. После исправления оператор заново сверяет все условия на одном RC и получает действующее решение владельца на точные SHA, среду, действия, окно, бюджеты и ветвь восстановления. Только тогда допустим переход к F1 в разрешённом scope. При drift, утрате fence или неопределённом результате после начала действий применяется [abort-чеклист](abort-checklist.md).

## Как предоставить разрешение

1. MB4-099 передаёт владельцу проверенный immutable manifest и два индекса, SHA всех трёх документов MB4-095, пины результатов, конкретный список открытых условий, предложенный scope/окно, измерения и ограничения. Согласование шаблона или документа записывается отдельно.
2. Владелец даёт явный атрибутированный ответ по этому пакету через согласованный канал. Возможны `отказать`, `отложить до закрытия перечисленных условий` либо `разрешить перечисленные действия` после заполнения полей и проверки prerequisites. MB4-099 сохраняет дату, автора и ссылку на сообщение или запись решения в release authorization. Для `отложить` сохраняются открытые условия и требуемые доказательства.
3. Оператор сверяет identity и полномочия автора, неизменность exact pin set, актуальное UTC окно, наличие on-call и условия до внешнего запроса или изменения. Истёкшее, отозванное, неподтверждённое или частично совпадающее решение даёт F0 STOP. Изменение build/schema/manifest/evidence, окна, rollback policy, tenant/account/origin или списка действий требует повторной сверки и нового решения на изменённый scope. Возврат к прежней ревизии сам по себе не подтверждает действительность старого решения.
4. SHA manifest и индексов фиксируются до записи решения. Release authorization ссылается на эти SHA и проверенные версии MB4-095. Статическая форма ниже входит в комплект на review. Фактический ответ хранится отдельно, поэтому digest manifest не зависит от самого ответа.

## Форма решения владельца

| Поле | Текущее значение |
| --- | --- |
| Review документов, reviewer, дата, рассмотренные SHA | Ожидается review. |
| Решение по операции, личность/полномочия владельца, UTC, ссылка на фактический ответ | `NOT GRANTED`. Запись владельца отсутствует. |
| Exact release ID, manifest digest, SHA evidence-index/rollback-index, три SHA MB4-095 и применимые rehearsal pins | Не заполнено. |
| Версии source/target/deploy, schema/ordered migrations, mapping, locks/OCI/assets, connector profiles | Не заполнено. |
| Среда, opaque tenant/account refs, origins/routes и разрешённые операции/probes, последовательность accounts и исключённые действия | Не заполнено. |
| Окно UTC начала/конца, deadline каждого этапа, abort reserve, notice/calls, observation/retention | Не заполнено. |
| Утверждённые RPO отдельно по durable business и provider inbound, RTO, downtime, health/error/freshness/backlog/capacity и measured evidence | Не заполнено. |
| Оператор, incident commander, custodian, runtime/job owners, наблюдатель, резервные ответственные и контакты | Не заполнено. |
| Допустимые R0 и post-write ветви, политика V4-only, freeze/resume authority, допущенный entrypoint и recovery evidence | Не заполнено. |
| Ограничения, условия отзыва, подтверждённые допустимые исключения и срок их действия | Не заполнено. |

## Синтетический пример записи

`TABLETOP-REFUSED-01`: документы предъявлены в вымышленном scope `SIM-A`. Ревизия пакета отсутствует, import rehearsal отсутствует, авторизация `NOT GRANTED`, автор и ссылка на решение отсутствуют. Итог оператора F0 STOP с тремя причинами. Это учебная запись о результате проверки условий. Подписи и решения владельца в ней нет. Отдельные случаи из [tabletop](../../.cache/messagebox-v4/MB4-095/local-runbook-authorization-draft-20261128/tabletop.json) проверяют каждую причину при наличии остальных синтетических входов.
