# MB4-097 · Приёмка надёжности и восстановления

**Локальная дельта завершена. Полная карточка остаётся BLOCKED по всем десяти NFR.** Подтверждены десять ограниченных проверок на конкретных синтетических профилях. Из них одна выполнена заново в рамках MB4-097. Четыре исходных FAIL сохранены с условиями и первичными артефактами. [Машиночитаемая матрица](nfr-acceptance-evidence.json) · [Карточка](../../memory/plans/0067-messagebox-v4/tasks/MB4-097.md)

## Доказанная дельта

| Критерий | Наблюдение и область доказательства |
| --- | --- |
| NFR-04 · QA-045, UI-043 | В MB4-052 B07–B12 на `052_001` запоздалый capability v4 после перехода на v5 стал `unavailable`, запоздалый readiness v5 при v6 стал `unknown`. Актуальный account-scoped источник вернул `ready` при `connected: false`. Просроченный permit дал ноль stop POST. Это внутренний platform transport. Браузерное отображение именно этих ответов и матрица provider/queue/disk/DB остаются открыты. [MB4-052](../../.cache/messagebox-v4/MB4-052/platform-storage-transport-audit-stage-b-20261129/report.md) |
| NFR-05 · INT-012, UI-043 | В MB4-072 на `052_001` в Chromium → AppModule → PostgreSQL прошли 7/7 без сериализации прокси. S1 под T30X вернул один start POST 200 и GET transfer-state 409→200→200. D1 под T30S вернул archive POST 409 `TRANSACTION_BUSY`, сохранил версии, поколение и пустой archive ledger. Перечитывание оставило один POST, новое подтверждение дало 200 и одну запись. Сохранились отдельные 409 у Inbox и Provider Accounts, а при T30X также у Timeline. [MB4-072](../../.cache/messagebox-v4/MB4-072/session-archive-browser-recovery-20261130/report.md) |
| NFR-05 · INT-012, UI-043 | На точной Page MB4-079 F1 один активный resync объединил Space/Enter. F9 сохранил draft в том же scope/revision и очистил его при изменении ACL. F8 подтвердил resync через AppModule. Сохранение позиции прокрутки при этом resync и owning WSS reconnect остаются открыты. [MB4-079](../../.cache/messagebox-v4/MB4-079/owning-freshness-protected-page-resync-20261130/report.md) |
| NFR-06 · INT-012, UI-043 | F2/F3 отменили зависший GET при watchdog и expiry. F7 после 503 скрывал действия до успешного ручного чтения. F4 после 403 закрыл Page, F5 отменил удержанный запрос, поздний ответ организации A не вернул её данные в B. Guard MB4-079 подтвердил блокировку stale-записи перед fetch. Точная граница Page измерена ниже. [Chromium](../../.cache/messagebox-v4/MB4-079/owning-freshness-protected-page-resync-20261130/runs/published-browser/browser-results.json) · [Guard](../../.cache/messagebox-v4/MB4-079/owning-freshness-protected-page-resync-20261130/published-guard.log) |
| NFR-07 · INT-012, UI-043 | R1 в MB4-072 и F8 в MB4-079 закрыли приватный cabinet scope после отзыва членства. Действующий AppModule вернул 401 `SESSION_UNAVAILABLE` на последующих запросах. R1 подтвердил удаление заполненного composer, Timeline и controls. Требуются остальные виды отзыва и совместная очистка активных Media/Calls и WSS. [MB4-072 R1](../../.cache/messagebox-v4/MB4-072/session-archive-browser-recovery-20261130/browser-live-published/browser-results.json) · [MB4-079 F8](../../.cache/messagebox-v4/MB4-079/owning-freshness-protected-page-resync-20261130/runs/published-live/browser-results.json) |
| NFR-08 · QA-045 | MB4-093 повторно применил согласованный backup fixture в две изолированные PostgreSQL-цели. Обе дали 25 строк, 18 канонических групп и ожидаемые ACL-проекции. Фаза restore заняла 7,25 с для A и 6,49 с для B. Planner V4 остался `BLOCKED`, `readyForImport=false`, `activationAllowed=false`. Время фазы относится к fixture runner. [MB4-093](../../.cache/messagebox-v4/MB4-093/synthetic-rehearsal-input-and-reconciliation-20261128/report.md) · [Фазы](../../.cache/messagebox-v4/MB4-091/restore-rehearsal/mb4-093-synth-a-01/timing.tsv) |
| NFR-09 · QA-045, INT-012 | D2 в MB4-072 после потери уже полученного archive 200 сохранил один forwarded POST и одну durable запись через refresh/reconnect. D2/F6 в MB4-079 сохранили блокировку команды с неизвестным исходом. MB4-094 отдельно отказал до записи с `account_checkpoint` при недостоверном ACK и `target_identity` при отсутствии receipt. После фактического recovery новые V4 writes, tombstones, revoked ACL и provider effects ещё предстоит сверить. [MB4-072](../../.cache/messagebox-v4/MB4-072/session-archive-browser-recovery-20261130/report.md) · [MB4-094](../../.cache/messagebox-v4/MB4-094/local-rollback-prerequisite-rehearsal-20261128/report.md) |
| NFR-10 · QA-045 | B02–B06 в MB4-052 подтвердили откат платформенного Audit при ошибке COMMIT и отзыве сессии, минимальные права и ноль утечек canary в B05. Матрица фиксирует provenance по отдельным профилям. Полная корреляция send/revoke/migration и общий манифест release candidate остаются открыты. [MB4-052](../../.cache/messagebox-v4/MB4-052/platform-storage-transport-audit-stage-b-20261129/report.md) |

### NFR-06 · Точная граница protected Page

В изолированном Chromium 156.0.8078.80 использованы 11 закреплённых Web-артефактов MB4-079 и HTTP-фикстура текущего кабинета. Подтверждение штатного Page resync выполнилось при остановленных часах Playwright. От него отсчитаны три точки. В обеих попытках браузер работал с sandbox в read-only контейнере, с `network=none` и без опубликованных портов. После выхода контейнеры удалены.

| От успешного подтверждения | Состояние Page | Видимая строка диалога | Доступный control |
| ---: | --- | ---: | ---: |
| 19 999 мс | Актуально | 1 | 1 |
| 20 000 мс | Устарело | 0 | 0 |
| 20 001 мс | Устарело | 0 | 0 |

После подтверждения наблюдалось 0 новых GET списка и 0 команд. Первая попытка завершилась exit 1 при ожидании дочернего control на замороженных часах. Во второй сохранён тот же момент успешного подтверждения и запланированным уведомлениям дочерних чтений дали отработать на тех же виртуальных часах. Второй прогон завершился exit 0. Профиль подтверждает cabinet watchdog, а scoped iframe polling 5 с и сквозное восстановление при outage остаются открыты. [Попытка 01](../../.cache/messagebox-v4/MB4-097/current-readiness-freshness-nfr-delta-20261130/runs/mb4097-watchdog01/browser-results.json) · [Попытка 02](../../.cache/messagebox-v4/MB4-097/current-readiness-freshness-nfr-delta-20261130/runs/mb4097-watchdog02/browser-results.json)

## Обязательная приёмка

| Критерий | Статус | Недостающий вход и ответственность |
| --- | --- | --- |
| NFR-01 · QA-045 | BLOCKED | MB4-021/053/083. Полный DEV-D10-1 с утверждёнными ресурсами, фазами и измерениями READ/OPEN/PUSH/POLL/INGEST/error/backlog. Выборка MB4-097 равна нулю. |
| NFR-02 | BLOCKED | MB4-021/053/056. Пороговые случаи L−1/L/L+1 по D10 и нагрузки A/B с контролем бюджета и изоляции B. |
| NFR-03 · QA-045 | BLOCKED | MB4-056/021. Матрица worker crash/restart и 60-секундный burst/outage с восстановлением age ≤5 с за 120 с, без потери или повторного эффекта. |
| NFR-04 · QA-045, UI-043 | BLOCKED | MB4-052/078/021/056/066. Отдельные provider, queue, disk и DB faults с честными UI/API, backlog и проверкой разрешённой операции после каждого сбоя. |
| NFR-05 · INT-012, UI-043 | BLOCKED | MB4-053/079/072, D05. Owning WSS при outage, private reconnect/reauth/replay, сохранность durable messaging и проверка scroll при ручном resync. |
| NFR-06 · INT-012, UI-043 | BLOCKED | MB4-083/084/079/080. Scoped polling 5 с, expiry и offline→reconnect с поздними History/Media и действующей проверкой scope. |
| NFR-07 · INT-012, UI-043 | BLOCKED | MB4-053/066/075/077/083. Отзыв user/mapping/integration/workspace при активных History/Range/recording/Call в cabinet/full/dialog с WSS/lease cleanup. |
| NFR-08 · QA-045 | BLOCKED | MB4-093/094/099 и MB4-010/владелец. Связанный upgrade→ready/smoke→backup/restore/rollback на точных V4 assets, проверка ACL/ledger и эксплуатационные RPO/RTO D07, `pending_release`. |
| NFR-09 · QA-045, INT-012 | BLOCKED | MB4-092/093/094. Owning import/D13, durable journal и single-writer fence, затем rehearsal после новых V4 writes с tombstones, revoked ACL, ACK/cursor и отсутствием resend. |
| NFR-10 · QA-045 | BLOCKED | MB4-022/093/094/099. Общая корреляция send/revoke/migration без credentials/content и версия единого кандидата вместе с полными результатами по audit IDs. |

[D10-r3 и утверждённые условия DEV-D10-1](../../memory/plans/0067-messagebox-v4/decision-records/nfr.md) · [D07-r2 и release budgets](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md)

## Сохранённые исходы и provenance

- **NFR-01.read-conflict — FAIL.** В двух исторических JIT-профилях по 17 HTTP 409 из 34, T10/T30, ноль DML. Исходный хеш evidence MB4-043 подтверждён по его архивному snapshot после обновления канонического файла. [Зафиксированный MB4-043](../../.cache/messagebox-v4/MB4-043/domain-reads-stage-a-20261128/snapshot/docs/acceptance/domain-regressions-evidence.json)
- **NFR-01.embed-baseline — FAIL.** MB4-083 получил 500/503/503 после исчерпания 5 с в третьей DB-транзакции. [Профиль MB4-083](../../.cache/messagebox-v4/MB4-083/scoped-read-exchange-correction-20261128/evidence/profile-summary.json)
- **NFR-04.diagnostics-baseline — FAIL.** Исторические MB4-052 baseline06 и candidate06 дали по четыре health 503 из шести health/log GET. В baseline предел исчерпан во второй транзакции, в candidate в первой до provider GET. Повтор candidate06b дал 6/6 HTTP 200 в своём профиле. [Первичные попытки и повтор](../../.cache/messagebox-v4/MB4-052/health-http-split-correction-20261128/report.md)
- **NFR-05.cabinet-parallel — FAIL.** В исходном параллельном MB4-072 3 PASS и 2 FAIL на transfer-state и archive confirm. Отдельная серия с сериализацией дала 6/6. [Параллельная серия](../../.cache/messagebox-v4/MB4-072/current-session-archive-acceptance-20261128/browser-live-002/browser-results.json) · [Сериализованная серия](../../.cache/messagebox-v4/MB4-072/current-session-archive-acceptance-20261128/browser-live-003/browser-results.json)

Историческая матрица сохраняет 13 PASS, 4 FAIL и 1 SKIP на уровне отдельных проверок. Дельта добавляет десять ограниченных PASS. Сбой первой попытки watchdog хранится отдельно как исход оснастки. Сверены квитанции шести отчётов, архивы исходных результатов, Web bundle и 296 Contract-артефактов браузерной фикстуры. Совпали шесть текущих postimages MB4-072 и четыре MB4-079. Для MB4-052 совпали 36/36 архивных postimages, в рабочем дереве 34/36. Два изменённых файла композиции Connections перечислены в журнале. Результаты readiness привязаны к архивным опубликованным байтам. [Исходная матрица](../../.cache/messagebox-v4/MB4-097/synthetic-reliability-acceptance-20261128/matrix.tsv) · [Проверка входов](../../.cache/messagebox-v4/MB4-097/current-readiness-freshness-nfr-delta-20261130/input-verification.log)

MB4-098 получает точечные связи с INT-012, UI-043 и QA-045. MB4-099 получает условия readiness, restore и точные пробелы по релизному манифесту. MB4-103 получает границы synthetic и список открытых live проверок. Боевые проверки, реальные аккаунты, эксплуатационные backup/restore и выпуск остаются у владельца.
