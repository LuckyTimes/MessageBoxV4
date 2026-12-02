# D07 — Матрица migration/cutover/rollback

- Task: MB4-010; revision 2026-11-09 r1; status **prepared_waiting_dependencies**.
- ADR: [0067-messagebox-migration-policy](../../../decisions/0067-messagebox-migration-policy.md).
- Источник полномочий: [execution brief](../execution-run/brief.md), 2026-11-09. Выбор технической основы сделал агент MB4-010; business SLA и production действия владелец не утверждал.
- Traceability: FR-023, FR-024, INT-001; OPS-001–021 — supporting evidence, без изменения зарегистрированных capabilities.
- Source baseline: V3 c5148946340d06c9549ea3a539daab723c88fad5. [Аудит](../audit/05-data-operations.md) статический; deployed state, размеры, backup health и валидность provider auth неизвестны.
- Проверено исполнителем: taskstree-local → vladimir-CompName, /home/vladimir/Documents/MessageBoxV4+. Проектные действия/документы только local; source/runtime/secrets не читались.

## 1. Состояние решения и зависимости

MB4-002, MB4-003, MB4-004 должны быть завершены и сверены до финального принятия D07. На r1 их финальные результаты не получены. Координатор передаёт точные revisons/hashes; исполнитель этой же задачи сверяет соответствие и добавляет запись к ADR. Ни наличие файла, ни статус другого агента без evidence не закрывают gate.

Подготовленная техническая часть задаёт безопасное поведение реализации. Отдельный **pending_release** означает неизвестные значения/операционные разрешения и не запрещает после финализации зависимостей разрабатывать offline importer, synthetic fixtures и restore/reconciliation/rollback tooling. Нельзя объявлять D07 целиком production-approved или считать будущие репетиции уже выполненными.

Каждый выбор ниже наследует metadata: decisionId D07; revision r1; decisionMaker агент MB4-010 по execution brief; personalOwnerApproval отсутствует; source baseline выше. Варианты и причины — в ADR. Inputs D01/D02/D12 и production budgets не подменяются предположениями.

## 2. IDs, tenant bootstrap и ACL

| Класс | Правило migration contract | Reject/quarantine и evidence |
|---|---|---|
| Company → tenant | Immutable manifest source-company UUID→target-tenant UUID; предпочтение сохранения company UUID ждёт D01. Сопоставление total и injective: никакие A/B не схлопываются; tenant не создаётся из contact | Missing/duplicate mapping блокирует активацию затронутого tenant. MB4-090 сверяет ID sets и связность; исходный граф остаётся неизменным |
| Legacy entities | Сохранить UUID user/subject/contact/account/conversation/message/attachment/responsibility/call/history; scope provider identity неизменен. Если D01 потребует target ID, сохранять отдельный legacy key и полное обратимое соответствие | Collision не лечить regeneration или merge. Fingerprint provenance и reason code в закрытом exception journal без PII |
| Provider identities | Стабильные account/company/connector refs, SDK identity, session paths, MAX outgoing device UUID и external message IDs | Account ownership конфликтует с manifest — stop. Нельзя повторно авторизовать аккаунт, чтобы скрыть потерю state |
| External namespaces | Conversation external ID scoped account; message ID scoped account/conversation/provider согласно baseline. Provider send key и command actor/key/request hash сохраняются | Совпадение external ID в разных accounts/chats допустимо, глобальный dedup запрещён |
| Owner и роли | Bootstrap manifest на каждый tenant задаёт конкретный legacy user или отдельно создаваемого owner, основание полномочий и D02 mapping. Не угадывать owner по email, первому admin или имени. Legacy admin сохраняет tenant scope | Неопределённый/disabled/несовместимый owner не активируется. Нужны D02, before/after role projections; platform admin не получает чтение данных |
| Исторические ACL | Group snapshots, current/history groups, group_transfer, responsibility, assignment_version, access/config/scope revisions, ownership, generation, send policy сохраняются | ACL = organization AND role AND group/history AND ownership AND scope. Разница allow/deny блокирует открытие tenant, даже при равных counts |
| Новый tenant C | Пустой бизнес-граф, собственные доступы/owner и те же возможности продукта; нет клонирования сообщений, credentials, auth sessions и provider authorizations A/B | A/B/C сценарий проверяет rows/media/events/credentials, а также isolation API/UI; реальная проверка downstream |
| Schema precision | UUID, bigint sequences, timestamptz precision, JSON/null semantics, UNIQUE scopes и guard/function semantics сохраняются; next sequence выше imported max | Неизвестные столбцы/семантика не отбрасываются. MB4-090 inventory, MB4-013 atomicity и MB4-092 importer; D07 не добавляет cross-schema FK |

## 3. Минимальный согласованный набор state

| Источник / классы | Что обязательно входит в snapshot/delta/rollback | Источник и будущая проверка |
|---|---|---|
| Business SQL | Company, users, subject/contact, accounts, conversation, responsibility, messages/attachments, author/direction/source/content/sender/status/timestamps/version; audit/account logs и sequences | OPS-001–004; ID sets/relations/canonical timelines/checksums, no orphans |
| ACL/config | Group/current/history snapshots, membership и transfers, assignment/revisions/send policy, connector ownership/config, disabled/stopped states | OPS-003/016; before/after ACL projections по пользователям, groups и history, отрицательные tenants |
| Delivery/commands | Outbox queued/sending/unknown, send_attempt, claims/claimed_at, command(actor,key)/request_hash/response, provider keys и connector sends | OPS-005; idempotent command replay, no second network send, unknown не queued |
| Inbound | Connector events/cursors/checkpoints/ACK, local event sequence, dedup identities, session events/suppression | OPS-006; ACK≤durably committed event boundary; безопасный replay только с dedup/purge state |
| Purge/retention | archived_at, dialog generations/purge boundaries, purged message/call identity, suppression, document_cleanup, accept_messages_after/basis, first_connected timestamps | OPS-011/019; replay не воскрешает удалённое и историю до cutoff, cleanup не работает во время freeze |
| Media/files | Bytes, hashes/size/MIME/duration/state/error/retry, paths, .pending и retry metadata, cleanup/GC очереди, hidden directories | OPS-007; root-safe explicit path mapper для attachment/story/cleanup/pending, отдельный список unavailable без выдачи за available |
| Telegram | Registry/accounts.sqlite и весь SHA256(account) tree: worker.sqlite sends/events/meta/imports/checkpoints/live_messages, Telethon session-файлы, credentials.json, call journals/reservations | OPS-008; SDK/storage compatibility и закрытая сверка inventory, provider validity только отдельной разрешённой активацией |
| WhatsApp | registry.db ownership, SDK session.db, events.db со всей WAL-consistency, events/checkpoints/sends/media/story metadata, first_connected_at, call reservations/recovery_terminal | OPS-009; холодный snapshot либо штатный SQLite backup protocol, никаких двух writer на shared files |
| MAX | Account SDK account.db/directories, connector.sqlite WAL/FULL accounts/sends/attempts/events/acks/checkpoints/histories/media BLOB/jobs/cache_contexts/recovery/media_message_blocks, connector-calls.sqlite/device UUID, stopped/first_connected, reservations | OPS-010; полный tree и отдельная calls DB, неизвестный network outcome не повторять |
| History/read/content | Message/session/call_history identity/outcome/evidence/publication timestamps, immutable terminal states; community hierarchy/snapshot generations, local exact reads и provider watermarks раздельно | OPS-013/015; timeline ordering/tie-break ID/author/media связи, imported не значит read=true |
| Stories/avatars | Stories aliases/proofs/author/expires/revoked, story_media и pending GC; TTL исчисляется от исходного expiry | OPS-012; истёкшее не возрождается. Avatar bytes transient, могут быть прогреты вновь; отсутствующий архив не выдумывать |
| Password/SSO/auth | Password_hash без rehash, enabled/roles, SSO issuer/audience/public key/origins/mappings/revisions/revocation. Закрыто сохранить auth metadata, но не активировать старые sessions автоматически | OPS-014; D03 проверяет новый контролируемый вход. Consumed/expired launch/session/media tickets не оживают; expiry не продлевается |
| Keys/credentials/config | Закрытый inventory имён/refs/owner/mode; provider auth и .telegram-app/override directory, transport/registry tokens, WG/private keys, can_register/allowlists | OPS-007/016; encrypted bundle и доступ назначенного custodian, secret values не в manifest/logs. Rotation отдельна, не побочный эффект миграции |
| Realtime/jobs/runtime | Durable privacy invalidations и queues/observation, leases, job ownership/controller topology; reconnect заново проверяет auth/ACL | OPS-017/018; sockets/IPC создаются runtime с правами и не заменяют state. Не удалять неизвестный volume content |
| Browser/live calls | Call history переносится; active call authority завершается/истекает контролируемо. Drafts в memory и browser preferences не обещаются как server migration | OPS-015/021; maintenance UX предупреждает, новая origin требует нового входа |

SQL и files/connector state относятся к единой durable boundary B: source release/schema/settings digests, quiescence interval, per-account committed event/cursor/checkpoint/ACK, outbox states/provider keys, unresolved attempts, purge/cleanup pending, ACL revisions и manifest digests. Wall-clock timestamp без quiescence и ledger markers недостаточен. Нельзя копировать только SQLite main file при живом WAL. Release archive и backup state — разные артефакты.

Reports содержат opaque entity references, counts, reason codes и закрытые checksum references, без message bodies, телефонов, passwords, tokens, JWT/tickets/keys, connection strings и SQL dumps. Секретный bundle хранится отдельно с доступом custodian; его контрольные суммы/метаданные также не публикуются наружу.

## 4. Coexistence, freeze и activation gates

| Шаг | Порядок и условия перехода | Stop/abort |
|---|---|---|
| F0 — подготовка | Зафиксировать exact builds/schema/mapping versions, владельцев accounts/jobs, backup restore evidence, budget sheet, ответственных. Локальная rehearsal использует synthetic data и запрет provider egress | Любое release-only поле пусто — нет production действия; локальные offline задачи продолжаются |
| F1 — maintenance | Закрыть user/SDK/API mutations и provisioning; предупредить о drafts/повторном входе; завершить active calls в согласованное окно. Новый traffic не принимать как успешно сохранённый без durable записи | Не удалось осушить calls/transactions либо неизвестен ingress buffer — не переходить к boundary |
| F2 — quiescence/fencing | Отозвать возможность restart старых runtime у scheduler/supervisor/systemd/reconciler; закрыть ingress/egress; остановить receive/send/ACK/media/cleanup/realtime и всех job owners; дождаться SQL transactions/file writes. Нельзя делать provider logout/revoke | Любой старый процесс может рестартовать, shared session writable, ownership не доказано или in-flight send не учтён — activation запрещена |
| F3 — boundary/backup | Зафиксировать B, запечатать source store, согласованный SQL/files/SDK/keys backup и encrypted manifest. Для SQLite — остановка writers или корректный backup API/WAL protocol. Pre-copy сама по себе не authoritative | Изменение source после B, checksum mismatch или отсутствующий store — новый boundary/backup, не partial acceptance |
| F4 — import/reconcile | Импортировать в отдельные target stores без provider egress, explicit root-safe paths; idempotent transaction/checkpoint stages, quarantine errors. Финальная delta включает deletes/tombstones/ACL/keys/ledgers, не только inserts | Неполная delta, ambiguous owner, missing media state, ACL drift, ACK впереди rows — tenant закрыт, originals сохранены |
| F5 — readiness | Сверить ID sets/counts/checksums/relations/ACL/privacy/TTL/purge; restore/rollback evidence и single-writer fence проверены. V4 API остаётся в maintenance. Перед любым effect отметить activation epoch и точку утраты простой обратимости | Отсутствие marker/proof не трактуется как «эффектов не было»; применять поздний recovery |
| F6 — controlled activation | Только при отдельном разрешении real operation: account за account, доказанно fenced V3, connector lookup unknown by прежнему key до sends; durable ingest перед ACK. Переключить routing/auth и realtime refresh | Fencing/ownership loss немедленно запрещает новые sends и закрывает mutations; unknown сохраняется, команды не пересылаются в другой runtime |
| F7 — open/observe | После acceptance probes/ACL/queues открыть mutations. Наблюдать error/backlog/reconciliation/access/ACK metrics всё утверждённое окно | Если бюджет/инвариант нарушен — freeze и recovery branch; по истечении времени evidence без успеха не объявлять PASS |
| F8 — retention | Сохранить frozen V3 и V4 checkpoint/delta bundle до конца утверждённой recovery/retention политики | Не удалять volumes/keys/media по healthcheck или по неутверждённому сроку |

Fencing proof связывает deployment/process identities, provider account/session, job scope, generation/epoch, остановленные restart controllers, запрет прежнего egress и writable mounts, observed state и ответственного. Lease/epoch проверяется в mutation/dispatch boundary; если provider не понимает token, именно process/network/storage enforcement должен не позволять stale sender вызвать native send. Heartbeat, routing URL или unique key в двух БД сами по себе не доказывают fence. В V3 distributed fence не доказан — operator/runtime proof обязателен; при невозможности доказать stop-the-world cutover остаётся no-go.

Freeze временно прерывает provider ingest. Срок внешнего хранения/доступность replay и in-flight ambiguity надо измерить; static audit не гарантирует RPO=0 для внешних сообщений. Provider ingress, SQL, SDK state и ACK согласуются явно, не общим «snapshot time».

## 5. Rollback и новые V4 messages

| Состояние | Допустимый recovery | Что запрещено |
|---|---|---|
| R0: V4 никогда не получила writes/ingress/ACK и не пыталась provider operation | Fenced V4; сверить B и source auth/revocation; активировать ровно одного V3 владельца по runbook, вернуть routing и выполнить ACL/ledger probes | Считать один healthcheck или отсутствие новых message rows доказательством R0 |
| R1: только новые V4 записи, возможно новые tenants/users/media/ACL | Freeze V4, сохранить полный post-B checkpoint/delta, проверить представимость всех сущностей. Default — containment/forward recovery. Reverse delta лишь после отдельной доказанной совместимости и rehearsal | Restore B поверх новых данных, удаление V4-only tenant/owner, продолжение двух writers |
| R2: новые inbound или ACK | Post-B business rows + connector events/dedup/checkpoints/ACK/import cursor + media/purge/ACL переносить согласованно. ACK уже является внешним эффектом; downstream replay зависит от сохранённого durable state | ACK впереди business commit; возврат cursor назад без dedup; потеря принятого сообщения под видом retry |
| R3: outbound confirmed | Сохранить new message/author/media/command response, original command/provider key, attempts, external ID/status и connector ledger. Reverse переносит факт отправки; не выполняет его заново | Отменять уже произошедшую отправку записью в БД либо resend с новым key |
| R4: sending/unknown/timeout/crash near send | Сохранить uncertainty и исходные keys/attempts; lookup/reconcile по тому же provider/account; нет подтверждения — остаётся unknown, release affected sends заблокирован | Unknown→queued, blind retry, предположение «timeout значит не отправлено» |
| R5: V4-only entity, несовместимый SDK, поломанный reverse delta | Containment: закрыть mutation/provider sends, сохранить V4 data/credentials/ledgers/media, дать только безопасные read paths при доказанном ACL; forward-fix и затем reconcile. Недоказанный ACL — закрыт весь affected tenant | Молчаливое исключение entity из rollback, перенос нового owner в platform admin или раздача его данных другому tenant |

Reverse delta — транзакционные resumable stages с immutable source/checkpoint/build/mapping IDs и checksums. Она включает создававшиеся/изменявшиеся/удалённые rows, новые tenants/users/owners/messages/media, receipts, group/history/ACL revisions, revocation/consumption, tombstones, commands/claims/attempts/provider keys, connector events/checkpoints/ACK/sends и cleanup/cutoff changes. Если хотя бы один класс не поддержан V3, reverse path не считается завершённым. Partial import/reverse не открывает tenant. Повторный stage проверяет hash и checkpoint, а не повторяет native effects.

Для MB4-094 обязателен crash между COMMIT и ACK: replay распознаёт committed event, затем ACK; crash до COMMIT не ACKает событие. Сбой между provider send и response оставляет прежний intent/key в unknown до reconciliation. Фактическая необратимость внешнего сообщения не маскируется термином rollback.

Release incident commander выбирает recovery branch по доказательствам, data custodian удостоверяет сохранность checkpoint/delta, runtime owner доказывает fence. Автоматическая реакция — остановка дальнейших опасных действий, а не destructive restore. Конкретные люди, on-call/контакты и полномочия на активацию pending_release.

## 6. Бюджеты: поля измеряются, значения не выдумываются

| Поле | Единицы, начало → конец / объект измерения | Значение r1 и необходимые evidence |
|---|---|---|
| RPO business/ACL/history/media | Допустимый временной разрыв в секундах и число/классы допустимо потерянных durable changes: последний гарантированно восстановимый commit → момент отказа; отдельно exact ID/hash gaps | pending_release; владелец определяет допустимость, MB4-090/093/094 измеряют. Скрытая/необъяснённая потеря не разрешена |
| RPO provider inbound | Events/bytes и секунды от последней подтверждённой durable event boundary; отдельно provider-received-but-not-persisted и provider retention/replay capability | pending_release; наличие файла/session не доказывает получение всей истории |
| Outbound side-effect integrity | Duplicate network sends, lost confirmed results, unresolved unknown count и age по account/provider key | Engineering acceptance: ни один duplicate или lost confirmed outcome не разрешён; unknown сохраняется, раскрывается в evidence и блокирует affected release sends. Это не измеренный SLA |
| Planned downtime | Секунды: maintenance rejects mutations F1 → успешные probes и разрешение mutations F7; отдельно доступность read/auth/provider ingress | pending_release; duration measured cold import и pre-copy/final-delta варианты, PII-free отчёт, workload |
| Recovery RTO | Секунды: detection/объявление инцидента → подтверждённые agreed read/write/provider/ACL probes; отдельно detection latency, containment, restore/import/reconcile/activation | pending_release; MB4-094 fault timelines с named operational owner |
| Observation window | Секунды/часы после F7, workload/events coverage и условия reset окна после существенной ошибки | pending_release; MB4-012/093/094. Само elapsed время не заменяет coverage |
| Recovery bundle retention | Секунды/дни + storage/access owner, начало/окончание, связь с максимальной recovery window | pending_release/D10; автоматическое удаление отключено до решения, freeze не задаёт бесконечную бизнес-retention |
| Calls drain и maintenance notice | Секунды/минуты, точное поведение до истечения и при невозможности завершить call; notice lead time | pending_release; active calls не обещаны бесшовными. Не выполнять forced terminal history backfill |

Каждый measured report содержит exact build/schema/manifest, workload sizes, start/end UTC и monotonic durations, fault injection point, observed recovery/data differences, PASS/FAIL/SKIP/blocked_external, accountable person и ограничения. Неизвестный объём, backup, window, approved RPO/RTO либо provider state = production no-go. В локальной разработке фиксируются фактические timings fixture без превращения их в production budgets.

## 7. Документный walkthrough и downstream evidence

Ни один сценарий ниже не запускался; результат колонки — ожидаемое нормативное поведение, проверенное чтением политики.

| ID / условие | Ожидаемый результат и источник выбора | Требуемое evidence |
|---|---|---|
| S01 positive freeze/final delta | F1–F7: один B, остановлены controllers/jobs, delta/reconcile до writes; OPS-005–010/017–018, ADR | MB4-093 exact freeze timeline и manifest SQL/files/provider, no egress rehearsal |
| S02 positive rollback pre/post writes | R0 отдельно; R1–R5 требуют полного delta либо containment/forward recovery; ADR и FR-024 | MB4-094 две ветви с новыми inbound/outbound/ACK/media/ACL/tenant |
| S03 negative old snapshot after send | Отклонён: потеря rows/media/command outcomes и риск duplicate; R3/R4 | MB4-094 подтверждённая отправка остаётся в истории, no second network send |
| S04 race V3 controller restart | Fencing loss закрывает sends/activation; одинаковый provider key не оправдывает двух владельцев | MB4-094 restart controller/ownership loss probe, old native egress blocked |
| S05 fault COMMIT/ACK и unknown | ACK только после commit, replay dedup; by-key reconcile, неизвестное не retry | MB4-093/094 crash points, ledgers before/after, counts/IDs, no lost inbound/duplicate |
| S06 interrupted import/reverse, checksum/owner ambiguity | Resumable exact checkpoint; source сохранён, quarantine и tenant closed, counts не скрывают ошибки | MB4-090/092/094 restart at stage, mismatch/collision/ambiguous-owner fixtures |
| S07 security A/B/new C, INT-001 | Раздельные ownership/ACL; C имеет функциональный набор и свои доступы без чужого content/auth | MB4-090/093 плюс downstream provisioning tests: all scopes rows/media/events, platform admin content denied |
| S08 historical group changed | Immutable snapshot/author/media/revisions preserved; current group не расширяет history | MB4-090/093 before/after ACL projections, timeline/call/read fixtures |
| S09 purge/replay/TTL/new origin | Tombstones/cutoffs/consumed/expired сохраняются, cookie не мигрирует; D03 новый контролируемый вход | MB4-093/094 negative replay/auth/ticket/revocation/media tests |
| S10 UX calls/drafts/login | Notice, call drain, повторный вход; browser-memory drafts не server migration | MB4-093 maintenance scenario, no fake live call continuity/history |
| S11 gate missing budgets/backup/provider state | pending_release сохраняется; production cutover no-go, разрешена только авторизованная разработка | MB4-012/091/093/094/103 и отдельный operation approval с точными bounds |

## 8. Допуск потребителей и operational release checklist

| Потребитель | Точный передаваемый контракт | Поздний gate |
|---|---|---|
| MB4-012 | Раздел 6, наблюдаемые RPO/RTO/downtime/loss semantics | Числа/нагрузка/окно/ответственные не согласованы |
| MB4-013 | Durable B, business commit перед ACK, atomic command/ledger + ACL revision/checkpoint requirements | D13 выбирает модульные boundaries/ports, не D07 |
| MB4-090 | Разделы 2–3, all stores/IDs/owner/collision/auth/ephemeral/path rules | Реальный inventory, total mapping и named bootstrap owners |
| MB4-094 | Разделы 4–7, R0–R5, loss of fence, crash/unknown, V4-only containment | Реальный reverse/forward rehearsal, timings и operational approval |

Перед отдельной real operation нужны: актуальные finalized D01/D02/D12/D07 и совместимость D03; exact source/target/deployment inventory; parity/security/provider acceptance; consistent encrypted backup с восстановлением; полное reconciliation без необъяснённых расхождений; доказанный single writer; rehearsed post-write recovery; утверждённые RPO/RTO/downtime/observation/retention и персональный incident commander/custodian; user notice; отдельное разрешение точного окна/tenant/account scope. MB4-103 live evidence не заменяет production approval.

## 9. INT-001 — исходный критерий

Источник: [audit/04-integration-security.md](../audit/04-integration-security.md).

company и company_id у пользователей, субъектов, каналов, сообщений, вложений; app_user имеет роли manager/supervisor/admin, глобально UNIQUE email. migrations/001.sql:1–11. Composite tenant FK для групп, пользователей, каналов добавлены migrations/005.sql:16–34. | Переиспользовать принципы tenant ownership. Добавить жизненный цикл полноценного workspace и owner, платформенный provisioning API/UI. Различать клиентскую организацию и contact в переписке. | Создать A/B через platform admin; обе получают весь согласованный функциональный набор V3 и собственное управление пользователями; ресурсы A никогда не появляются у B. Не копировать сообщения, credentials, auth sessions и провайдерские авторизации в новую организацию.

Проверка этого критерия здесь документная. Реальное создание A/B/C и API/UI/negative tests не выполнялись; полный downstream evidence остаётся обязательным.

## 10. D07-r2 — финальное принятие и сверка зависимостей

- Current status: **Accepted — delegated technical acceptance**; outcome **completed_with_limitations**, 2026-11-09.
- Эта запись supersedes все r1 waiting-dependencies/pending-technical формулировки выше. Исторические r1 bytes сохранены prefix; технический gate D07 закрыт, **pending_release** для production остаётся.
- Decision maker: supervisor **/root**, same-task finalization message /root → /root/implement_mb4_010 от 2026-11-09 в рамках автономного поручения владельца; исполнитель проверил финальные зависимости и зафиксировал выбор. Transport message ID не предоставлен.
- Actual acceptance: «Прочитал ADR D07-r1 и принимаю как супервизор техническую политику: полный state preservation, cold fixture import, single-writer/freeze, no blind resend; после новых V4 effects containment/forward recovery, reverse delta только при доказанном полном отображении. Production budgets/реальные операции остаются pending_release.»
- Рассмотренный supervisor ADR r1: SHA-256 b055b87bf0a0cc7c949e425a4ec4b85582e35bd445b0e210f9d21ed79a160646. Подготовленная матрица r1: 0cb2d4d85c39404db67d5ebe28ea8bad1de1f5030d30b2dd66724567349f156f. Не утверждается, что supervisor читал ещё не созданные r2 bytes или лично утверждал release budgets.
- Owner signature этой ревизии отсутствует; повторное личное утверждение владельцем routine технического выбора не требуется и не подменяется документным PASS.

### Финальные входы и конкретные уточнения r1

| Final input | Проверенный выбор и применение в D07 | Результат сверки |
|---|---|---|
| MB4-002 / D12-r4 | PAR-001–012 и ACL-001–015 приняты без feature exceptions. Сохранённая V3 история мигрирует полностью в границах исходного сохранённого состояния, отдельно от bounded provider import | Совместимо: SQL/media/ACL/source history не заменяются повторным provider fetch; отсутствие provider archive не разрешает потерю строки |
| MB4-003 / D01-r2 | Одна DB/schema per module, scoped repositories + обязательный RLS; runtime nonowner NOBYPASSRLS, transaction-local context и pool sanitation; independent media/provider/jobs fences | Совместимо: privileged offline import отдельно от application pool; до открытия нужны runtime-role/RLS и non-DB isolation probes. Другая tenant topology и cross-module SQL не вводятся |
| MB4-004 / MB4-004-r4 | Organization=workspace=tenant 1:1; tenant-local identity и одна membership; manager/supervisor сохраняются, legacy admin→tenant_admin; owner отдельный grant над tenant_admin, минимум один eligible owner | Подставлено в mapping и activation gate ниже. Email не объединяет пользователей, admin не получает автоматически owner/platform grants |

**Company/tenant IDs — выбранное уточнение D07.** Для переноса legacy company сохраняется её UUID как target tenant UUID, с обязательной явной immutable записью source company→target tenant и provenance. D01 требует явную карту, не навязывает regeneration; D02 подтверждает 1:1. Новые кабинеты по D01 получают server-generated UUID из provisioning intent, а не копию existing company. Collision с иным target tenant, duplicate source identity или несогласованный resume manifest блокирует slice и уходит в quarantine. Нельзя скрыто сгенерировать другой UUID, объединить companies или назначить default tenant. Иное преобразование потребует отдельной явной ревизии mapping/решения с проверкой всего графа; текущий импорт не получает автоматического fallback.

**Identity/owner — обязательный контракт D02.** Сохраняются legacy user IDs, password hashes, enabled, роли, группы, send policy, history и ACL revisions. Локальная identity имеет ровно одну tenant membership; email uniqueness — tenant + normalized email по D03, без global lookup/merge и без самостоятельного выбора алгоритма нормализации импортёром. Коллизии после нормативной нормализации quarantined, исходные значения сохранены закрыто. Owner selection manifest явно выбирает существующего local admin либо отдельно подготовленного tenant-local admin; admin→tenant_admin не выдаёт grant автоматически. Eligible owner = enabled local user + enabled tenant_admin membership + active owner grant + usable local password credential. Пока этот predicate и минимум один eligible owner не подтверждены, tenant не активируется; synthetic fixtures используют явно заданных owners, реальные личности остаются operational input. Пароль неизвестного пользователя не rehash/reset, unusable credential не считается usable; внешняя SSO-сессия не заменяет local recovery credential. Owner не равен responsible operator или auth session owner. Reverse delta включает grants/credentials/memberships и атомарный last-owner fence; если V3 не может представить новые V4 grants безопасно, применяется R5 containment/forward recovery.

**Точная историческая семантика.** Current subject ACL и applicable historical ACL сохраняются раздельно. Responsibility.group_id и уже non-NULL message.history_group_id нельзя менять/обнулять; исходное NULL не выдумывается заново, первоначальное NULL→group при будущих claim/transfer/bind сохраняется по D12 ACL-003/D02. Non-admin sessionless history допускает NULL/NULL исключение только после current ACL; author/старое ownership не bypass. Selected-empty остаётся deny для send у всех, включая admin/owner и transfer exception; read, claim и calls listing не получают лишнего send/owner gate. Полная before/after projection опирается на [D02 common predicates, D01–D21, CALL и A/P matrix](role-scope.md), а не на упрощённую общую формулу r1. Новая роль owner не расширяет content ACL.

**Provider history и precision.** D12 PAR-005 требует переноса сохранённой истории, не её пересоздания из провайдера. Telegram bounded ≤100 dialogs ×100 messages остаётся partial; WhatsApp использует уже полученный SDK HistorySync, history POST не доказывает новый archive fetch; MAX bounded 100 chats ×100 и immutable first_connected_at, включая cached media, сохраняются. Exact millisecond cutoff, opaque provider IDs и bigint ledgers не округляются через JavaScript Number; недоступные media отражаются отдельным state, не стирают доступный текст и не объявляются полным восстановлением. Повторный import/reconnect не сбрасывает cutoff и не расширяет архив.

**Connector configuration.** D02 переводит legacy общую настройку в platform-approved profile с явным company→tenant-specific binding. Tenant admin/owner управляет только своим разрешённым binding, accounts и tenant settings; shared endpoint/service token/tunnel/registry чужого tenant не становится его полномочием. При единственной source company её binding сохраняет эквивалентные локальные возможности. Полный private provider state и стабильный account ID не заменяются повторной авторизацией. MB4-090 включает profile/binding и ownership в inventory, D09/D13 задают конкретный runtime/atomic implementation.

Уточнения не вводят новых возможностей, owners или operational действий: они потребляют финальные D12/D01/D02 и делают r1 conditional выбор конкретным. F0–F8, R0–R5, S01–S11, полное preservation, no blind resend и production no-go из r1 остаются обязательными.

### Exact dependency pins

| Final artifact относительно project root | Revision | SHA-256 |
|---|---|---|
| prog/memory/decisions/0067-messagebox-parity-decisions.md | D12-r4 | 9b67c342b46007ae5f0bc0a2eb5b1c709bea3fba87192dd2bf0fbc1afbbe5b08 |
| prog/memory/plans/0067-messagebox-v4/decision-records/parity-decisions.md | D12-r4 | 504c8548134572f5359bfa251125f19ddd29296c48b8d01f12b1f8596909a91a |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-002.json | D12-r4 | b5b8ba7ddfca045bb4cde21e33d63402a575aed18e606086c66821d21d6afa1a |
| prog/memory/decisions/0067-messagebox-tenant-isolation-design.md | D01-r2 | 49072160d7b98619e37627b81dba8a28a9617501f7d4fcb2e2bdfce7dee1a110 |
| prog/memory/plans/0067-messagebox-v4/decision-records/tenant-isolation-design.md | D01-r2 | 4ee9405e985d3f2d27a4fb291763f06aa26296f924cf5d3332831a6bfe644753 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-003.json | D01-r2 | 398a02cc5ea3abde3fbe3f29b5984e9c3cf217faee214f3a048ca6300a226d2d |
| prog/memory/decisions/0067-messagebox-role-scope.md | MB4-004-r4 | 383bf5362f963bcecd4424a7a24ea6acb8ac69f8838d17a23530f8056cd87da0 |
| prog/memory/plans/0067-messagebox-v4/decision-records/role-scope.md | MB4-004-r4 | 0ceedf568586e599b30a2a9711d6d83713bb9c129900b90713c88078d708a29b |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-004.json | MB4-004-r4 | a580e1f097a01130f8483b323e9d6991bf48402ec6d8df0b27fcbd6d253746df |

Все девять hash совпали: три report hash переданы supervisor, шесть document hash прочитаны из этих exact reports и независимо вычислены по bytes на local. D11-r3 preserve-in-place/owner-dirty/source baseline потреблён транзитивно через D12/D01/D02; отдельное DAG-ребро не добавлялось.

### Действующий итог и пределы принятия

Техническая политика D07 **accepted_delegated_technical**, задача документации **completed_with_limitations**. Downstream MB4-012/013/090/094 получают конкретные contracts из r1 с уточнениями r2; ожидания финальных MB4-002/003/004 больше нет. D03 auth compatibility, D13 atomic implementation и их runtime доказательства остаются собственными gates, не основанием заявить неготовность этого документного выбора.

Release budgets, inventory/real bootstrap identities, named operational owners, restore/reconciliation/rollback/live evidence и отдельное разрешение migration/cutover остаются **pending_release**. Ниже/выше отсутствуют измеренные production SLA и утверждение о реальной миграции. Runtime/product tests **NOT RUN**. Shared registry/status/plan/dashboard не менялись.
