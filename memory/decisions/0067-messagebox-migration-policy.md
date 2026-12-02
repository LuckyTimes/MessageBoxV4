# D07 — Migration, cutover и rollback MessageBox V3 → V4

- Task: MB4-010; traceability: FR-023, FR-024, INT-001.
- Revision: 2026-11-09, r1.
- Status: **prepared_waiting_dependencies**. Техническая политика подготовлена; окончательное принятие ждёт MB4-002, MB4-003, MB4-004 и сверки их точных ревизий.
- Decision maker: агент MB4-010 в пределах делегированной разработки. Персональное утверждение владельцем значений RPO/RTO, downtime или production cutover отсутствует.
- Authorization: [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md), поручение владельца от 2026-11-09. Историческое planning-only ограничение заменено разрешением разработки; отдельные live/production/destructive gates сохранены.
- Нормативная детализация: [матрица D07](../plans/0067-messagebox-v4/decision-records/migration-policy.md).
- Evidence: [результат MB4-010](../plans/0067-messagebox-v4/execution-run/results/MB4-010.json).

## Контекст и границы доказательств

V3 baseline: c5148946340d06c9549ea3a539daab723c88fad5, read-only. [OPS-001–021](../plans/0067-messagebox-v4/audit/05-data-operations.md) устанавливают зависимость сервиса от business SQL, полного provider state, ledgers, media и закрытых ключей. Это статический аудит; действующие stores, размеры, backups, controller topology, валидность provider sessions и время восстановления не проверены. Release archive содержит код и не является backup.

Изолированные кабинеты одной платформы уже выбраны владельцем. Новый tenant не получает копию данных другого; перенос существующей company сохраняет её собственный граф. Точная tenant/role модель принадлежит D01/D02, а межмодульные транзакции — D13. Это решение задаёт инварианты миграции и не разрешает cross-schema JOIN/FK.

## Входы решения

| Вход | Состояние r1 | Условие финализации |
|---|---|---|
| MB4-002 / parity-decisions | Ожидается финальный evidence | Ни одна сохраняемая capability или спорная история не исключена без явного решения |
| MB4-003 / tenant-isolation-design | Ожидается финальный evidence | Company/tenant mapping, ownership, namespace и DB/app fences совпадают |
| MB4-004 / role-scope | Ожидается финальный evidence | Owner bootstrap, legacy roles и before/after ACL projections совпадают |

Названия ожидаемых документов и их SHA фиксируются в result при получении координатором. D03/MB4-005 — дополнительная сверка входа и отзыва сессий перед реальным переключением origin, не новая DAG-зависимость. Предлагаемая безопасная политика не переносит активный browser auth автоматически.

## Подготовленный выбор для разработки

| Предмет | Выбранная техническая основа r1 | Альтернатива и последствия |
|---|---|---|
| IDs и tenant bootstrap | Сохранить legacy UUID и provider account IDs; явный immutable company→tenant manifest. Предпочтение company UUID=tenant UUID проверяется по D01. Один source graph получает ровно один tenant; неоднозначный owner блокирует его активацию | Новые UUID допустимы только как доказанный total/bijective mapping по D01; автоматическое объединение по email/телефону/имени отклонено |
| Auth | Сохранить password hashes без rehash неизвестных паролей, enabled/roles и SSO mapping/revisions. Новый контролируемый вход в V4; старые active cabinet/embed/media authorities по умолчанию не активировать в целевом runtime. Не менять source auth в документной задаче | Carry-over cabinet sessions при том же origin требует совместимости D03 и отдельного evidence; новый origin не переносит cookie. Secrets/provider authorizations сохраняются закрыто и не равны browser sessions |
| Coexistence | V3 active + V4 offline/read-only shadow без provider egress. Раздельные SDK files/WAL. В каждой provider session и каждом job scope один действующий writer | Одновременные активные системы на непересекающихся accounts могут быть рассмотрены только после доказательства отсутствия общих mutable stores; сейчас не выбраны. Active/active для одного аккаунта запрещён |
| Import | Для локальной разработки — повторяемый холодный import fixture под полным freeze. Для будущего release — pre-copy разрешена как оптимизация, финальная delta под тем же freeze обязательна и должна быть отдельно доказана | Полный freeze проще доказать, но его длительность неизвестна. Online CDC/delta без финального freeze не выбран. Решение не обещает допустимый production downtime |
| State preservation | SQL + все connector trees/registry/SDK/SQLite/WAL/keys/device IDs + ledgers/ACK/cursors + media/paths/pending + ACL/tombstones/TTL на одной quiescent boundary | SQL-only restore, копия живого SQLite без backup protocol, regenerate provider identity и reset unknown→queued отклонены |
| До новых V4 effects | Fenced V4, доказанное отсутствие новых writes/ingress/ACK/network attempts; затем проверенный возврат frozen V3 и routing | Один URL switch недостаточен; неизвестность пересечения boundary означает позднюю ветвь rollback |
| После новых V4 effects | Default engineering recovery — containment и сохранение V4 state с восстановлением вперёд. Reverse delta допускается лишь для доказанно полного представления всех новых entities/effects в V3, с rehearsal и новым fencing | Старый snapshot поверх новых данных отклонён. V4-only tenant/user/owner/media/ACL не удаляются. Внешняя отправка необратима; повторно её не исполнять |
| Budgets | Структура измерений и запрет скрытой потери обязательны; business RPO/RTO/downtime/observation/retention пока pending_release | Нулевой RPO или произвольные минуты RTO не назначаются из статического аудита. Нулевые необъяснённые расхождения — критерий reconciliation, а не измеренный SLA |
| Authority | При нарушении инварианта tooling останавливает дальнейшую активацию/отправку; назначенный release incident commander решает путь восстановления, data custodian проверяет целостность. Имена и контакты pending_release | Автоматическое destructive restore, автоматическое назначение platform admin и скрытое продление окна отклонены |

Это техническая основа для последующих задач после финализации трёх зависимостей. Устранение release-only неопределённостей не требуется для написания локального deterministic importer/fixtures/restore tooling. Такое tooling создаётся своими задачами MB4-090–094; в MB4-010 код и runtime проверки не создаются.

## Инварианты, последствия и границы обратимости

1. Company/contact различаются. Все graph IDs, ownership, historical group snapshots, author, assignment/generation/revisions, send policy, reads/calls/media links сохраняются. ACL = tenant membership AND role AND current group/history AND ownership AND scope; текущие группы не пересчитывают исторический доступ. Legacy admin не становится platform admin, control-plane доступ не читает сообщения.
2. Новая компания получает функциональный шаблон и собственные доступы; её tenant не наследует чужие messages, credentials, auth sessions, provider authorizations. Existing A/B сохраняются раздельно.
3. Freeze охватывает user/SDK mutations, connector ingress, sends/receives/ACK, media/cleanup/realtime, schedulers и restart controllers. Не делать logout/revoke provider auth как способ остановки. Fencing включает доказанное блокирование прежнего владельца; разные БД с одинаковым provider key не защищают от двух отправок.
4. Inbound ACK не опережает durable business commit. Command hashes/response, attempts/claims/provider keys, sends/events/cursors/ACK и purge identities сохраняются. Sending/unknown сначала сверяются by-key; timeout/отсутствие доказательства не разрешают blind resend.
5. Простой rollback прекращает быть доказанным при первой новой V4 business/ledger/ACL/media записи, inbound/ACK, provider attempt или неясном outcome; activation boundary отмечается до первого возможного эффекта. Сбой записи маркера не считается отсутствием эффекта.
6. После этой границы rollback — согласование state, а не восстановление прошлого snapshot. Confirmed outbound остаётся sent с тем же provider identity; ambiguous outcome остаётся unknown; новые inbound/ACK нельзя потерять или ACK повторно продвинуть без business rows. Непредставимый V4-only граф требует containment/forward recovery.
7. TTL не продлевается, consumed/expired credentials не оживают; tombstones/cutoffs/suppression не теряются. Revocation/consumption после boundary входят в delta и запрещают resurrect auth при возврате. Live call authority не является историей звонка.
8. Real cutover остаётся закрыт до inventory, parity/security acceptance, восстановленного backup, полного reconciliation, rehearsal с fault/race сценариями, измеренных и утверждённых budgets, назначенных ответственных и отдельного разрешения операции.

## Проверка и допуск

Документный walkthrough и точные downstream evidence указаны в матрице. Проверки структуры/ссылок/traceability/whitespace не доказывают provider compatibility или восстановление state. Runtime, import, restore, real migration, traffic и cutover **NOT RUN**.

| Потребитель | Что можно реализовать после принятия технической части | Что остаётся release gate |
|---|---|---|
| MB4-012 | Метрики и формы RPO/RTO/downtime, запрет выдавать гипотезы за измерения | Числа, workload, approval и operational ownership |
| MB4-013 | Атомарные бизнес/ledger границы, checkpoints, ACL revision fences | Конкретный operational transaction state и совместимость release |
| MB4-090 | Полный inventory/mapping, collision quarantine, owner/ID manifest, auth/provider/media policy | Реальный source inventory и имена owners |
| MB4-094 | До/после effects, unknown sends, controller restart, reverse delta либо containment rehearsal | Реальный runbook, результаты, budgets и разрешение выполнения |

## История

- 2026-11-09 r1: агент MB4-010 подготовил техническое решение по делегированному поручению. Входы MB4-002/003/004 ещё не финализированы; общий статус prepared_waiting_dependencies. Политика выпуска pending_release, персонального согласования владельца нет.
- Новое решение или принятие добавляется отдельной записью с точными upstream hashes; история r1 не удаляется.

## D07-r2 — Accepted, final delegated technical record

- Current status: **Accepted — delegated technical acceptance**; task outcome **completed_with_limitations**, 2026-11-09. Эта запись supersedes прежние r1 waiting-dependencies/pending-technical statements; r1 bytes сохранены неизменным prefix.
- Actual decision maker: **supervisor /root**, same-task finalization /root → /root/implement_mb4_010 от 2026-11-09, в пределах [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md). Transport message ID не предоставлен.
- Полученное решение: «Прочитал ADR D07-r1 и принимаю как супервизор техническую политику: полный state preservation, cold fixture import, single-writer/freeze, no blind resend; после новых V4 effects containment/forward recovery, reverse delta только при доказанном полном отображении. Production budgets/реальные операции остаются pending_release.»
- Reviewed ADR D07-r1 SHA-256: b055b87bf0a0cc7c949e425a4ec4b85582e35bd445b0e210f9d21ed79a160646; associated prepared matrix r1 SHA-256: 0cb2d4d85c39404db67d5ebe28ea8bad1de1f5030d30b2dd66724567349f156f. Персональное утверждение владельца и предварительное чтение ещё не созданной r2 не заявляются.
- Условие финальных зависимостей выполнено: **MB4-002 D12-r4**, **MB4-003 D01-r2**, **MB4-004 MB4-004-r4** прочитаны в релевантном scope. Три report и шесть document SHA-256 совпали с exact handoff/report pins; таблица в [матрице §10](../plans/0067-messagebox-v4/decision-records/migration-policy.md).
- D12: никакие функции/сохранённая история не исключены; bounded provider import не заменяет перенос сохранённого графа. Исторические/NULL/send-policy gates и provider cutoffs сохраняются в точности.
- D01: shared DB/schema per module + scoped repositories/RLS и separate non-DB fences. Offline migration credentials отделены от runtime pool; production opening требует доказательства runtime-role isolation, не одного privileged import.
- D07 выбирает **сохранение company UUID как tenant UUID** в immutable явном mapping; collision/ambiguous graph закрывает slice, без regeneration/default tenant/merge. Новый tenant получает отдельный provisioning ID по D01.
- D02: tenant-local user и одна membership; email scope tenant+normalized email по D03; legacy admin→tenant_admin, supervisor/manager сохраняются. Owner — явный grant tenant_admin, не automatic legacy admin promotion; минимум один enabled eligible owner с usable local password credential. Конкретные legacy owners остаются operational mapping input.
- R1 owner/history/config placeholders конкретизированы финальным D02: exact G/H/NULL predicates, selected-empty deny, last-owner fence и tenant-specific approved connector binding. Снимки responsibility/history не пересчитываются, допустимое первоначальное NULL→group в будущих V3-compatible операциях сохраняется.
- Остальные выбранные технические правила r1 сохраняются: cold fixture import и единая durable boundary; full SQL/provider/SDK/keys/media/ledgers; single writer/fencing; COMMIT-before-ACK; no blind resend; fresh controlled target login; R0 до effects и R1–R5 после них; default containment/forward recovery, reverse delta только при доказанной полной представимости/rehearsal.
- Все блокирующие **документные зависимости** D07 закрыты. Конкретные production RPO/RTO/downtime/observation/retention, inventory/backup/provider validity, operational owners и отдельные live/migration/cutover разрешения остаются **pending_release**. Отсутствие этих полей не блокирует разработку downstream offline tooling после его собственных DAG gates.
- Текущая матрица: **D07-r2**; full UTF-8 SHA-256: bc90aa5027bba457c072520d9a9faefc810180f5b793f5030c20ab2005020dad. Exact hashes/check commands/history — в [execution result](../plans/0067-messagebox-v4/execution-run/results/MB4-010.json).
- Принятие документное; runtime/import/restore/provider/live/cutover **NOT RUN**. R2 фиксирует реально полученную supervisor acceptance и final dependency alignment, не выдаёт её за owner operational approval.
