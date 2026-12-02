# 0067 / D10. Development NFR, retention, quotas и проверочный контур

- Status: Accepted — delegated technical acceptance; completed_with_limitations.
- Revision: D10-r3; date: 2026-11-09.
- Decision maker: supervisor /root после чтения D10-r2-prepared; исполнитель MB4-012 фиксирует принятие и точные зависимости, делегированный технический выбор в пределах [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md).
- Owner approval of this revision: отсутствует; owner production SLA, RPO/RTO и destructive policy не определены этим решением.
- Supersedes: —. История и прежние решения не удаляются.
- Applied contract: [D10-r3](../plans/0067-messagebox-v4/decision-records/nfr.md).
- Scope: FR-026, FR-027, FR-028; INT-012, INT-014, TARGET-010. Только документы; продуктовые проверки NOT RUN.

## Context

V3 сохраняет scoped dialog polling 5 s, freshness watchdog 20 s, отдельные cabinet user channels и текущие ACL. Proposal ТЗ — read p95 500 ms, event→UI p95 2 s, cabinet open 3 s; фактического workload/baseline/SLA не было. D10 выбирает измеримый development envelope, а не объявляет достигнутую производительность. Принятые D05-r3/D08-r2 различают call polling 2 s, authorized renewal 5 s, fallback lease 15 s от последнего допустимого renewal, ticket TTL 30 s и stage deadlines 45 s. Продление раз в 5 s не является гарантией revoke за 5 s. Сохранённые сообщения, media, unknown command/inbox/ACK/tombstone state нужны также для безопасной миграции.

Новая [автономная авторизация](../plans/0067-messagebox-v4/execution-run/brief.md) разрешает обратимые инженерные решения; старые planning-only запреты taskfile исторические. Она не является личным подтверждением владельцем чисел, production SLA или разрешением реального cutover/удаления.

## Dependency gate

Все четыре finalized входа прочитаны в релевантном предметном scope, их восемь document hashes и четыре report hashes проверены: MB4-003/D01-r2, MB4-007/D05-r3, MB4-010/D07-r2, MB4-011/D08-r2. Точная таблица — applied contract §1. D01 задаёт tenant/RLS/fences; D05 сохраняет X1–X5, отдельное dialog polling и operation-specific call/read/upload authority; D07 требует полного state preservation и containment/forward recovery после новых V4 effects; D08 сохраняет 187 направленных true/false/unknown строк и разные fixture/live evidence.

Supervisor /root принял DEVELOPMENT envelope DEV-D10-1, раздельные budgets, retention OFF, bounded admission и suspension/recovery fences после чтения D10-r2-prepared. D10-r3 фиксирует это принятие и requested dependency reconciliation; не утверждается чтение ещё не созданной r3. Документный gate закрыт; production/live/destructive gates и runtime evidence остаются отдельными.

## Decision

1. Выбрать DEV-D10-1: два tenant A/B, по 24 сессии, по 200000 синтетических сообщений, фиксированная смесь запросов/ingress, ограниченные Docker ресурсы, localhost fake provider и контролируемая сеть. Реальные величины и условия заданы в applied contract §2–4. Это инженерная целевая планка development, статус measured отсутствует. Capacity иных объёмов/production и availability percentage не обещаются.
2. Принять для будущей проверки read p95 ≤500 ms, standalone/full first open p95 ≤3000 ms, committed event→cabinet/full authorized render p95 ≤2000 ms; dialog polling — отдельный end-to-end p95 ≤6000 ms при poll 5000 ms. Provider delay измеряется отдельно. D05-r3 подтверждает WSS/Centrifugo для authorized standalone/full и scoped HTTP polling для dialog; watchdog/revoke не превращаются в latency allowance.
3. Retention/delete по умолчанию OFF для сохранённой истории/media/audit/ledger/ACK/tombstones/backups/evidence. Существующие auth/story expiry и явно санкционированные пользовательские deletion semantics сохраняются. Нет удаления suspended tenant, unknown commands или дедупликационных ключей ради освобождения места. Новый destructive schedule требует конкретной политики/авторизации и D07-согласованного восстановления.
4. Выбрать ограничение admission/concurrent work, rate budget и durable pending watermark в development профиле; tenant-scoped атомарные reservations и idempotency не допускают overspend/leak/повторного provider send. Ограничение постоянного объёма истории и коммерческие квоты не вводятся. Перегрузка даёт безопасный отказ/ожидание, не удаление.
5. Suspension закрывает новые бизнес-операции всех principals и workers. Commit/dispatch/stream lease используют текущие tenant/ACL revisions и fencing; уже принятый внешний эффект фиксируется только в recovery ledger без повторной отправки. Необработанный ingress не ACK; принятие/ACK ранее committed события отделено от нового ingest. Возобновление проверяет права заново; call никогда не autodial.
6. Явно поручить последующим named tasks synthetic positive/negative/race/fault, parity и browser/media/native проверки согласно matrix applied contract §8. MB4-021 создаёт точные Docker/Make runners и manifest; MB4-022 реализует безопасную наблюдаемость; MB4-097 измеряет; MB4-095 использует evidence для runbook. D10 не требует MB4-097 PASS до создания MB4-021, скрытого цикла нет.

## Alternatives considered

| Область | Выбрано | Отклонено / причина |
|---|---|---|
| NFR/load | Фиксированный небольшой DEV-D10-1; отдельная измерительная граница каждой поверхности | Единый 2 s для polling/provider; unsupported production capacity/SLA; отсутствие чисел делает проверку невоспроизводимой |
| Retention | Сохранение данных, disabled новый purge; expiry отдельно | Общий TTL для истории/ledger; удаление при suspension/перегрузке уничтожает rollback/dedup evidence |
| Quotas | Ограниченный concurrent/rate admission + watermark, fairness A/B | Только observation оставляет unbounded work; новый business storage limit/billing меняет объём продукта |
| Suspension | Freeze новых business effects, разрешить только fenced safety/fact reconciliation | Drain всей очереди со старыми правами; destructive queue purge; полная остановка записи уже свершившегося результата теряет provenance |
| Tests | Имеющийся Vitest для domain/HTTP; профильные browser/native/PCM/restore runners у MB4-021 | Один exit0/types/lint вместо поведения; live sends ради unit acceptance; новая библиотека без tool/dependency решения |

## Consequences

- Все consumers получают точные units, знаменатели, fixture cases и schema evidence; NOT RUN/blocked_external не маскируются PASS.
- Защищённая B должна выдерживать свой baseline при перегрузке A; tenant counters не становятся каналом доступа или утечки.
- Disabled retention требует мониторинга свободного места и fail-closed admission; достаточное хранение и рабочая эксплуатационная политика должны появиться до production.
- Production capacity, business availability, RPO/RTO/window/downtime, external IdP/origins и live provider quality остаются отдельными gates. D10 не меняет D07 и не разрешает включать purge.
- D05/D08 exact operation gates и clocks, D08 avatar 2 MiB, D07 preservation/forward recovery и D01 namespace/fence инварианты согласованы; product proof остаётся downstream.

## Verification and history

2026-11-09: первоначальная подготовка D10-r1-prepared; затем D10-r2-prepared потребил D01-r2, уточнил выборки и явный SSO/replay case. Полные r1 документы сохранены в revisionHistory JSON; просмотр явных локальных источников и согласованности документов. Source V3 runtime, .env, live данные, Docker и продуктовые тесты не запускались. Результаты статических проверок, hashes и актуальное ожидание входов: [MB4-012 result](../plans/0067-messagebox-v4/execution-run/results/MB4-012.json). Root/prog the-playbook-v3.md и the-playbook-v3.1.md отсутствуют; чужой Playbook не применялся.

## D10-r3 acceptance provenance

- Actual acceptance source: /root → /root/implement_mb4_012, same-task finalization, 2026-11-09; message ID unavailable. Supervisor: «принимаю supervisor DEVELOPMENT envelope DEV-D10-1, раздельные read/realtime/polling budgets, retention OFF, admission quotas без удаления сохранённой истории, suspension/recovery fences».
- Reviewed r2 ADR SHA-256: efa490a837097ad3a7a465f74bdee7a5d29a79272880c97e83f013b96c268fb5; contract: 97861857df13e9d8e1d7cba19e16a1439441fc93a5454e597750a5c13105e1b5; report: 5fcd5fe9c84c71382aab2362adc082bf3bdb64525304085b94d3fca5718f8a8b.
- The full r1/r2 preparation history is retained in execution result revisionHistory. No personal owner signature, measured capacity, production SLA/RPO/RTO or runtime PASS is fabricated. Routine delegated technical acceptance requires no repeated owner confirmation.
- Final changes clarify already-accepted upstream behavior: read-only call listing versus acquisition/control/tickets; exact-owner MAX readiness-loss cleanup; upload staging versus send; renewal cadence versus fallback; avatar limits; D07 freeze/retention/rollback boundaries. DEV workload and performance targets unchanged.
