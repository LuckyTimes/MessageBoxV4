# MB4-095 · STOP, abort и recovery

**Статус `draft/review` · Текущий вердикт F0 `STOP` · Операционная authority `NOT GRANTED`.**

Оператор может объявить STOP при первом отклонении. Incident commander выбирает разрешённую ветвь по D07, custodian подтверждает B/S1 и сохранность данных, runtime owner доказывает fence. Действия по fencing/recovery выполняются только в активном разрешённом scope через entrypoints exact bundle. [Runbook](cutover-runbook.md) · [Допуск](authorization.md) · [D07 §5](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md)

## STOP по наблюдаемым признакам

| Когда | Что считать отказом | Что приложить и кто фиксирует |
| --- | --- | --- |
| F0, до внешних действий | Нет authority на действие, одного RC с точными пинами, применимых QA-040/QA-045 или независимого native witness. Решение истекло, отозвано или расходится с фактическим scope. Отсутствует inventory, допустимая ветвь, named owner, окно или бюджеты. | Оператор записывает незакрытые условия локально. Внешние queries, probes, mutations и fence actions остаются за пределами F0 STOP. |
| F1–F2, freeze/drain | Остались calls/writes, неучтённый ingress или in-flight effect. Второй запуск, stale epoch, живой или возрождаемый writer, shared writable mounts либо потерянное доказательство fence. | Runtime/job owners и наблюдатель фиксируют process/account/job/lease/epoch, restart, write и egress proof. Calls/Connections дают состояние tickets и unknown ledger. До новой сверенной квитанции fence переход к B и resume закрыты. |
| F3–F5, snapshot/verify | ACK опередил durable business COMMIT. Отсутствуют WAL/media, выявлены corrupt backup, mismatch digest/IDs/counts/ACL/owner/version, недостаток места, неполная delta, потерянный journal/marker/readback. | Custodian сохраняет исходный B, reason code, deltas/quarantine. Connections сверяет независимый native/version witness; D13 owners сверяют commit и owning readback. Потерянная квитанция удерживает fence до установления durable исхода. Оператор не продолжает активацию по частичной receipt. |
| F6–F7, activation/observation | Потерян fence/owner/readiness, TG/MAX DNS/netns/tunnel или mounts/sockets не прошли probe, WA недоступен, возникло неясное внешнее событие, ошибка routing/auth/ACL/privacy, budget violation, breach безопасности или истёк срок. | Независимый наблюдатель регистрирует первый fault, scope, начало отсчёта RTO, metrics/readiness/ACL и marker. Runtime owner подтверждает закрытие пути. |
| F8, хранение | Утрата custody/digest/защищённого доступа, срок и ответственный не подтверждены. | Custodian удерживает пакет и эскалирует. |

Таймаут использует конкретный дедлайн утверждённого этапа и оставшийся резерв до окончания окна. При действующем переходе любой факт или неопределённость, нарушающие инвариант, закрывают GO сразу. Обычный HTTP health, живой lease без enforcement или отсутствие строк в одной таблице не заменяют квитанции.

## Первые действия при разрешённом переходе

1. Зафиксировать STOP, UTC и монотонный отсчёт, bundle/scope/epoch, последний подтверждённый этап, обнаруженный drift и первые признаки эффектов. Вызвать incident commander, runtime owner, custodian и наблюдателя.
2. По разрешённому плану закрыть новые UI/API/SDK/provisioning mutations, connector ingress/egress, scheduled claims и рестарты. Оградить оба набора writers, включая старый процесс, receive/send/ACK, realtime, media, repair/cleanup и контроллеры. Подтвердить отключение writable state и stale egress с точным process/account/epoch receipt. При недоказанном fence применяется containment без возобновления traffic. Logout provider, revoke/rotation credentials и destructive cleanup требуют отдельного разрешения.
3. Сохранить B, snapshots, manifest, текущий checkpoint, полный outcome ledger, histories/journal и логи в закрытых артефактах. Учитывать timed-out native requests и уже принятые внешние outcomes по прежним ключам. Отсутствие квитанции — неопределённость. Возобновление по памяти оператора запрещено.

## Развилка по первой записи или внешнему эффекту

### R0 · Доказано отсутствие новых V4 effects

- Собрать независимые подтверждения за весь интервал после импортного baseline: нет новых business/ledger/ACL/media writes, ingress, ACK, provider attempts или внешнего эффекта. Сверить журнал этапов с evidence от DB, файловых хранилищ, connectors, routing и epochs. Недостоверный или потерянный marker, разрыв наблюдения и неясный outcome направляют в R1–R5.
- Custodian сверяет сохранённый frozen V3/B и auth/revocation state. Runtime owner подтверждает fence V4 и возможность одного V3 владельца. Incident commander подтверждает R0 на разрешённом bundle. Оператор использует проверенный V3 return path и восстанавливает routing в согласованном порядке.
- Перед возобновлением приёма writes подтвердить отсутствие resurrection consumed/revoked/expired authorities, целостность ACK/checkpoint/outbox и контролируемый новый вход (при смене origin). Сверить agreed read/write/provider/ACL probes и текущее окно. STOP сохраняется при любом расхождении.

### R1–R5 · Есть новые V4 effects или их отсутствие недоказано

Сохранить исходный B и post-write S1 под fence. S1 охватывает всё после B: inserts/updates/deletes, inbound/ACK, outbox/provider attempts, confirmed/unresolved outcomes, receipts/reads, assignments/groups, ACL/revocation/consumption, tombstones/cutoffs, media/pending, new tenants/users/owners и registry/generation. Идентификация per tenant/account/epoch, доказанные checkpoint/commit и exact checksums обязательны. Восстановление старого snapshot поверх нового состояния запрещено.

| Состояние | Применимое восстановление |
| --- | --- |
| R1 · Новые записи | Сохранить полный delta и проверить модель V3 по каждому классу. Предпочтительная ветвь D07 — разрешённый containment с forward recovery. |
| R2 · Inbound / ACK | COMMIT до ACK. Crash до COMMIT сохраняет событие не ACKed. Crash после COMMIT допускает dedup replay и ACK только durable checkpoint. Business rows, media, cursors, dedup и ACK идут одной границей. |
| R3 · Confirmed outbound | Сохранить исходные command/provider keys, attempts, external ID, response/receipt и факт отправки. Reverse delta переносит факт. Повторная отправка запрещена. |
| R4 · Sending/unknown | В пределах действующего допуска проверить результат по прежнему key на том же provider/account. Пока результат неизвестен, сохранить unknown и заблокировать affected sends. Timeout не разрешает возвращать команду в queued. |
| R5 · V4-only данные/owners, несовместимый state, отказ reverse | Сохранить данные и закрыть mutations/sends. Разрешить read-only только после owning ACL proof, иначе закрыть весь affected tenant. Продолжать по утверждённому forward recovery. |

**Reverse delta** допустима только при полном доказанном отображении новых сущностей/эффектов, rehearsed procedure на exact bundle, новом fence и активном разрешении на эту ветвь. Каждый stage требует immutable input digests, single writer и readback итогового commit. Частичная reverse delta остаётся ограждённой. **Containment/forward** сохраняет V4 state и закрывает опасные действия до согласованного исправления и reconciliation. При отсутствии допуска на recovery или доказательства полноты сохраняется STOP с удержанием данных и эскалацией владельцу.

## Resume и безопасное завершение

- Incident commander сверяет решение владельца, exact scope, текущий epoch/fence, оставшееся время и допустимую ветвь. Утраченный допуск или изменившиеся входы требуют F0 review и нового решения на этот scope.
- Оператор и custodian сверяют последний фактически завершённый durable этап, ID/digests/checkpoint, readback после interrupted commit и сохранность B/S1. Результат journal-only MB4-093 подтверждает синтетический readback cursor 7. Для operational resume нужен owning D13 readback на том же B, batch и RC. Повтор допускается только от доказанного этапа через проверенный idempotent entrypoint. Новые writes/ACK/sends остаются закрыты до квитанции. Не воспроизводить native effects при повторе. [Сверка MB4-093](../../.cache/messagebox-v4/MB4-093/current-052-synthetic-reconciliation-20261130/report.md)
- Наблюдатель проверяет read/write/provider/ACL, revoke/old tickets, durable `privacy_changed`, media bytes/references, no duplicate effects и сохранение unknown/tombstones. Зафиксировать recovered/contained verdict, измеренные RPO/RTO, оставшиеся ограничения и custody/retention. При неуспешном probe сохраняется fence для affected scope.

[MB4-093 · import rehearsal](../../docs/acceptance/migration-rehearsal.md) · [MB4-094 · recovery evidence](../../docs/acceptance/rollback-rehearsal-evidence.json) · [MB4-091 · restore runbook](restore-runbook.md)

В `published-03` MB4-094 разрыв до COMMIT оставил 0 новых строк PostgreSQL. Для R0 incident commander отдельно требует полное наблюдение DB/files/ingress/ACK/provider attempts и доказанный fence. Один COMMIT оставил fixture-строку; это учебный вход R1. Restore в заполненную цель отклонён; отдельное пустое назначение восстановило baseline, а post-write экземпляр сохранил строку. MB4-094/021 и владельцы D13 ещё должны доказать product S0 → effects → S1 → recovery с полным durable delta и штатным readback на RC MB4-099. До этого recovery после эффектов и QA-045 остаются BLOCKED. RPO/RTO и конкретную ветвь подтверждает владелец. [Квитанция MB4-094](../../.cache/messagebox-v4/MB4-094/current-052-rollback-checkpoints-20261130/report.md)
