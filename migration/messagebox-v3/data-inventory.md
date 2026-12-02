# MB4-090 — инвентарь V3 → V4, Milestone A

Ревизия **MB4-090-A-static-r2** полностью описывает закреплённую цепочку V3 (`sourceDdlCoverage=complete_pinned_chain`). Готовность к импорту **blocked** (`readyForImport=false`). [Mapping формата 2](mapping.json) добавляет каталог DDL и поколоночные правила к 58 строкам A-r1 для MB4-091/092.

## Наблюдаемая база

- Commit V3 `c5148946340d06c9549ea3a539daab723c88fad5`, путь `solutions/messagebox/service/migrations/`. Из точных blobs статически восстановлены 49 таблиц, 339 колонок, 195 ограничений, 15 именованных индексов, 9 функций, 38 триггеров и 2 зависимые последовательности. Индексы под PK/UNIQUE учтены при ограничениях. У явно заданных имён ограничений заполнен `declaredName`. Остальные ключи каталога служат для идентификации деклараций.
- Сохранён снимок V4 Drizzle `0073` на HEAD `5d2f32ef0ca42d7582840528a91cba08a749be0f` с журналом из 74 записей, исходными SHA SQL, snapshot, 17 прямых входов и решений. [Карточка MB4-090](../../memory/plans/0067-messagebox-v4/tasks/MB4-090.md)
- D07-r2 задаёт офлайн-сверку и отдельный release gate. D13-r2 закрепляет Messaging для истории, контактов и delivery ledgers, Media для attachments/GC/story/community и Calls для live authority. Межмодульные связи проверяют владельцы; физический FK допускается внутри схемы. [D07-r2](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md) · [D13-r2](../../memory/decisions/0067-messagebox-module-boundaries.md)

Из 339 колонок 79 имеют статическую проекцию, 77 имеют целевого кандидата и обязательный gate, 125 требуют carrier или преобразования, 58 ограничены политикой или provenance. V3 DDL использует неквалифицированные имена и не назначает SQL owners. Фактические роли и search_path, применённые SQL, drift, значения sequence, данные и provider/session validity остаются неизвестными до отдельных допусков.

## SQL 001–016

| Номер | Закреплённый SQL | Git blob SHA-1 | Записей цепочки | Срез |
| --- | --- | --- | ---: | --- |
| 001 | `001.sql` | `35484ef7f02d5e403e24d067b053a3fe0cbad892` | 45 | Core, key replacement, backfill, cutoff и диагностика |
| 002 | `002_voice_messages.sql` | `f889420e736fdd6187c40e60bd201179fb63763a` | 2 | Вид вложения и voice duration |
| 003 | `003_dialog_deletion.sql` | `df1536c956806a6ec1856c9b64ee11fb2ee4c082` | 7 | Archive/purge, tombstones/cleanup, operation CHECK |
| 004 | `004_session_events.sql` | `d6072dd9f9629c4b7857df09f36a9d0a6ec3ccb1` | 5 | Инициаторы start/end, suppression и timeline indexes |
| 005 | `005.sql` | `761d35a928360bb76345165c735ed15aa322beda` | 42 | Группы, composite FK, SET NOT NULL, ACL и guards |
| 006 | `006_realtime.sql` | `4c5dfb9d15f40b947a2dad897a92f0405a9548be` | 13 | Durable invalidation, dynamic triggers и logout |
| 007 | `007_community.sql` | `590ddc140897680fcd8c2e97fe4a682c095d6fc4` | 2 | Community hierarchy и snapshot на root |
| 008 | `008_wa_content.sql` | `299e910c1247ec324c170589bbede05f89827b1e` | 14 | Rich content, story aliases/TTL, media/GC и upgrade-ветка |
| 009 | `009_max_parity.sql` | `b4c5ad803578fcc60c79d552dbd7a9f2b3101126` | 10 | Transport/stop retry, conversation kind, sender, media state |
| 010 | `010_calls.sql` | `597fb6b69e53fce97ee2e46dfe94c69778c34754` | 2 | Live authority, tickets и partial index по login |
| 011 | `011_embedded_dialog.sql` | `e83f4f9ded6a7ab8938e5bb32e65d0d7da1388b1` | 4 | Integration, mapping, origin и launch/session |
| 012 | `012_embed_scope.sql` | `5f9f075f9826b967ef47d2d9e2398f7f4e9348b9` | 1 | Положительный scope_revision |
| 013 | `013_embed_call_media.sql` | `6a7d700c8497e6fe8d6f798b340a26ec5428ca53` | 3 | Cabinet/embed principal и consumption media-ticket |
| 014 | `014_message_reads.sql` | `c616f4f440f3c1f49996fa9ef70b47c9d7272be9` | 2 | Local receipts и индекс по message |
| 015 | `015_provider_receipts.sql` | `5c027840141c1db049b88c902d1406278bc7c299` | 1 | Provider watermark, диапазон 1–2147483647 |
| 016 | `016_call_history.sql` | `89a646e7746a710491d6bd08d2d6480f846f5b15` | 13 | Telegram history, два stamps, tombstones, ACL и guards |

- `001` удаляет прежний `message_account_id_external_id_key` при наличии. В чистой цепочке остаются UNIQUE constraint и UNIQUE index по `(account_id,conversation_id,external_id)` с обычным NULLS DISTINCT. `connector_event_pkey` заменяется ключом `(connector_id,account_id,event_id)`. PK `connector_cursor` — один SQL `connector_id text`. Закодированный `connector:account` следует из сохранённого аудита Worker, а V4 stream origin устанавливается отдельной проверкой. `provider_key=message_id::text` и seed попыток относятся к историческому backfill. Финальный `outbox.provider_key` nullable, а `send_attempt.key` имеет тип text и является PK. [OPS-аудит](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md)
- `003` заменяет operation CHECK у `account_log`. `005` условно выполняет bootstrap по маркеру `005-groups`, заполняет группы до SET NOT NULL у `responsibility.group_id` и сохраняет nullable `subject.current_group_id` и `message.history_group_id`. Функции и immutable triggers устанавливаются после условного блока. Требуются актуальный ACL и применимый исторический ACL. Сохраняются прежние non-NULL группы и допускаемые исторические NULL. [V4 scoped keys](../../apps/api/drizzle/0010_mb4_foundation_025_026_034_035_038.sql)
- `006` устанавливает 17 пар material-change/delete triggers с точными аргументами и отдельный logout-trigger. Сверяются фильтр изменений, privacy OR, определение компании, revoke и durable delivery. `016` содержит отдельные start/end publication stamps, Telegram access function и terminal/identity guard. `call_session` фиксирует отдельную live authority, включая nullable тройку operator/hash/responsibility, которая допускает только все NULL либо все non-NULL.
- `008` расширяет attachment kind CHECK. Для существовавшего `contact_story` с отсутствующим `author_ids` ветка ALTER добавляет bare jsonb, затем backfill и NOT NULL. Inline CHECK массива относится к CREATE-ветке, а фактическое наличие CHECK на обновлённом экземпляре требует сверки. Guarded ADD `created_at` в `008` и `started_published_at` в `016` учитываются как clean-chain no-op. В цепочке отсутствуют rename и drop таблиц или колонок.
- В `011` отдельно заданы `dialog_integration.allowed_origins` и `dialog_embed_launch.parent_origin`. У cabinet и embedded session нет SQL-колонки origin. Для cabinet действуют D03/D07, исходные expiry и CSRF. `012` добавляет embedded session положительный `scope_revision`, а `013` различает cabinet/embed principal для звонков.
- V4 `original_command_key` и `original_session_reference` либо оба NULL, либо присутствуют оба с проверками SQL 0059. V3 provider key и V4 stream origin имеют самостоятельные правила. `account.accept_messages_after_basis` nullable и ограничен двумя значениями CHECK. `provider_read_watermark.max_message_id` — bigint в пределах `1..2147483647`. [V4 origin check](../../apps/api/drizzle/0059_mb4_foundation_040_003.sql) · [V4 receipt keys](../../apps/api/drizzle/0012_mb4_foundation_026_039_006.sql)
- `audit.id` и `account_log.id` — bigserial с последовательностями, принадлежащими колонкам. Runtime last_value/is_called и DB roles неизвестны. Обратимое V4 UUID provenance и переполнение относятся к `LEGACY_FIELDS`. Для message content раздельно сравниваются SQL NULL, JSON null, отсутствующий ключ и пустой объект.

В [mapping.json](mapping.json) ключ `sourceBaseline.ddl.tables` содержит точные колонки, nullable/default, ограничения и их actions, CHECK-значения, индексы, triggers и ответственных за перенос. В `sourceBaseline.ddl.operations` учтены 166 записей цепочки, в том числе исторические DML и условные ветки. Checklist содержит также SHA-256 каждого файла.

## Порядок зависимых срезов

- **P0** — Проверить SHA/coverage, коллизии, exact DDL и совместимость snapshot B до планирования записи.
- **P1** — Зафиксировать immutable company→tenant и новый lifecycle/owner intent. Tenant остаётся закрыт.
- **P2** — Owning credentials/membership с проверкой eligible owner, connections/config/account/profile, groups и revisions.
- **P3** — Group assignments/send grants; subjects, contacts и conversations; integration config/mappings.
- **P4** — Responsibility anchors и архив/поколение, boundaries и tombstones до replay; затем facts/messages/call history с owning refs. Historical responsibility links use stable same-tenant session IDs.
- **P5** — Message IDs → Media descriptors/bytes → attach references through owners; exact reads, community/story links и suppression; call publication stamps. Subject/media links and accepted storage are reconciled without executing cleanup.
- **P6** — Restore outbox/attempt/command, inbox/dedup/checkpoints вместе. SQL inbox/queues и provider ledgers под одним B; без dispatch/ACK. Put stored attempts and their message IDs in place before referencing current attempt from outbox.
- **P7** — Сверка и карантин, передача proof MB4-091/092. Новый login/reconnect следует D03, активация по отдельному разрешению.

Подтверждённое перемещение conversation переносит subject binding сообщения и call history с сохранением исторической ответственности. Две стороны референса сначала сверяются по tenant/account и стабильным IDs. Для Messaging→Media сначала помещается owning message, затем descriptor/bytes у Media, затем authorized attachment references; cross-module FK и доступ к чужой схеме запрещены. Неполная группа обязательных владений, версий или target-required полей удерживает срез закрытым. Account/contact external identities остаются в прежнем scope; совпадение имён/телефонов права объединять не даёт.

## Файлы, job owners и единая граница B

| Единица и source evidence | Владелец среза | Что ожидается под общей B |
| --- | --- | --- |
| API mutation/provisioning и callers; `Api.php:54–55,92,104` | Workspaces, Identity, Integrations; release coordinator | Закрытый вход для mutations, drain calls, фиксация outstanding transactions; old browser auth не активируется автоматически |
| Connector poll/ACK, `Worker.php:22–37,68–87` | Messaging + Connections | Общее состояние dedup/event queues/cursor и provider ACK. ACK допускается после durable commit; ACK ahead блокирует eligibility |
| Outbox/worker, `Worker.php:42–48` | Messaging + единственный Connections dispatch gateway | Claim, attempts, original provider key, response, lease/permit; in-flight учитывается, unknown только lookup прежнего ключа |
| Documents UUID/.pending/retry, `Worker.php:82–83,89–113`; purge cleanup `DialogDeletion.php:57–67,92–99` | Media owns bytes/cleanup, Messaging owns purge intent | Остановка writers и rename/cleanup; связанный snapshot SQL/store, безопасные roots, сверка size/hash в закрытом контуре |
| Stories, aliases, story UUID, GC, avatar; `StoryStore.php:20–57`, `AvatarStore.php:4` | Media, Messaging Ingest для доставки | Original TTL/revocation и pending GC; transient avatars могут быть прогреты повторно через разрешённый путь |
| Telegram account registry/dirs, worker.sqlite, Telethon session family, calls history/reservations | Connections; history consumer Messaging | Целый согласованный account tree и registry; имя session-файла и точная схема неизвестны |
| WhatsApp registry.db, events.db/WAL, SDK session.db, media/recovery/calls reservations | Connections; Media для долговечных refs | Registry/account+company/connector, durable sends/ACK, privacy/recovery markers; согласованная остановка или корректный SQLite/WAL backup protocol |
| MAX connector.sqlite, SDK account.db, connector-calls.sqlite, device UUID | Connections, Calls для live reservations | Stable device UUID, WAL/FULL metadata, pending media jobs/blocks, recovery и sends/ACK; account owner один |
| Live call control/tickets, `010_calls.sql`, `013_embed_call_media.sql` | Calls | Зафиксировать drain и expiry/revoke inputs, сохранить history отдельно; live ticket V3 не превращается в active V4 |
| Realtime invalidation/observation, `006_realtime.sql:2–19`, `console.php:13` | Realtime и owners durable intents | Preserve pending privacy_changed; reconnect с новой авторизацией; доставка ветвится per event/consumer |
| Maintenance cleanup, `HistoryCleanup.php:4,13–26,52–67`; `console.php:14` | Connections scheduler, Messaging/Media cleanup owners | Stopped-account cutoff, basis, counts and leases; ручной cleanup не запускается для подготовки |
| Private secrets, `TelegramAppSettings.php:57–95`, compose refs | Отдельные store owners + release custodian | Метаданные имён/путей/owner/mode в закрытом manifest, V3 mode 0700/0600 где задокументирован. Runtime sockets/IPC создаются владельцем заново после проверки содержимого volumes |

Точная карта production process/lease IDs, runtime Compose/controller bindings и фактическая `B` неизвестны. Release proof включает запрещённый restart прежнего writer, остановку ingress/egress, drained SQL/SDK/files writes, совместный B для SQL/ACK/stores, activation epoch и первый новый V4 write или внешний эффект. До первого эффекта rollback требует доказанной точки; после — полной проверенной обратной delta либо containment/forward recovery. Длительности и ответственные лица — `pending_release`. [F0–F8 и R0–R5](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md)

## Строки, ожидающие владельцев

- **SOURCE** — Закрыт для закреплённой цепочки. Другая ревизия, несовпадение blob, unknown source field или drift deployed schema требуют отдельного admission и карантина затронутого среза.
- **042** — MB4-042 Messaging, MB4-048 Ingest, MB4-058 Media. Точные owning purge/tombstone/suppression/cleanup carriers, archive media/fresh inbound и late-event cutoff; root grant archived_at 0071 и отчёт 042 подтверждают узкий archive/resume. Строки: `subject:archive_generation`, `dialog_purge_boundary`, `purged_message_identity`, `document_cleanup`, `session_event_suppression`, `purged_call_identity`.
- **061** — MB4-061 Media / MB4-048 Ingest. Media SQL для stories/aliases/revoke/GC, approved bytes locator и ingress participant без ACK при rollback; доменные DTO и vCard UI не подтверждают persistence. Строки: `contact_story`, `story_media`, `story_media_gc`, `files:stories_avatars`.
- **062** — MB4-062 Media / Messaging owner для lookup. Отобразить exact legacy edges/multiplicity в пределах вместимости V4; product fresh joined root proof, scoped lookup+DI, rename/create/scope transition отсутствуют в принятом B1. Строки: `community_node`, `community_snapshot`.
- **065** — MB4-065 Messaging / MB4-042 tombstones. Принятое owning Messaging persistence для Telegram history/publications/terminal guard и tombstones. calls.live_calls не заменяет durable history; WA/MAX durable variants требуют собственного evidence. Строки: `call_history`, `purged_call_identity`.
- **AUTH** — MB4-090 B / D03 и владелец. Отдельная same-origin compatibility, исходная CSRF/expiry, явная B-policy; default новый контролируемый вход. Строки: `auth_session`, `api_cursor`, `dialog_integration`, `dialog_embed_launch`, `dialog_embed_session`, `call_session`.
- **DELIVERY** — MB4-047 / MB4-048 Messaging и MB4-092. Versioned transform command-family / stored response и original prepared dispatch; event schema/fingerprint, source stream cardinality и boundary identity; без egress/ACK. Строки: `command`, `outbox`, `send_attempt`, `connector_event`, `connector_cursor`, `provider_read_watermark`.
- **OWNER** — MB4-090 B / MB4-025 Identity / MB4-092. Явный owner manifest и provenance; exact target-required generated IDs/values; новые тенанты пустые. Строки: `company`, `app_user`.
- **RELEASE** — Владелец; MB4-012/093/094/103 готовят evidence. Точные B, activation epoch и first V4 write/external-effect marker, персональные операционные владельцы, downtime/RPO/RTO/observation/retention, tested restore/rollback и отдельный допуск. Офлайн A продолжается.
- **LEGACY_FIELDS** — MB4-090 / MB4-092 при участии Identity, Access, Connections, Messaging, Media и Audit. Целевое владение legacy revisions/mode/facts, cutoff basis/first-connected/stopped and config profile, attachment duration/error/retry/state, audit/account-log UUID provenance, diag/cursor and throttling carrier. Target NOT NULL/default is no substitute for a source fact. Строки: `app_user`, `subject`, `work_group`, `user_send_account`, `group_transfer`, `subject_reply_account`, `account`, `connector_config`, `attachment`, `audit`, `account_log`, `login_attempt`, `account_log_cursor`.
- **REALTIME** — MB4-053 Realtime и владельцы durable change intents. Classify delivery/receipt/observation obligations, preserve pending privacy_changed and force authorized reconnect; omitted receipts must not silently disappear. Строки: `realtime_invalidation`, `realtime_client`, `realtime_observation`.
- **B_PROVIDER** — MB4-090 Milestone B / Connections / владелец. Versioned full provider tree/schema/registry/WAL/mode manifest and independent owner evidence; no live activation inferred. Строки: `files:secrets`, `provider:telegram`, `provider:whatsapp`, `provider:max`, `files:ipc`.

## Сверка и синтетические входы

Ожидаемая сверка для MB4-091/092 формирует по каждому tenant/table/key-scope counts, sorted sets сохранённых IDs и связей, duplicate/orphan/collision/quarantine counts и детерминированные canonical digests. Сравнивать в closure каждой фазы и между исходной и целевой projections. Canonical input различает SQL NULL/JSON null/missing, UTC-эквивалентность микросекунд, типы/форматы bigint и порядок. Checksums байтов/метаданных медиа проверяются раздельно и только закрыто. Identity/ACL projections сверяются по current subject и применимому history, по группам, disabled пользователям, видимости истории, send gates, reply exceptions, reads и privacy. Допустимые изменения требуют именованного правила, причину и счётчик. Необъяснённое расхождение блокирует допуск. Resume привязан к тем же SHA/snapshot/phase и idempotency-key. Reject сохраняет original.

| ID | Синтетический вход и oracle | Строки / принимающий владелец |
| --- | --- | --- |
| S01 | A и B имеют одинаковый внешний ID, два account и два чата; независимые scoped keys. Exact повтор одного key+payload сохраняет ID; конфликт payload/UUID — quarantine. Новый C пустой; такое же имя/телефон не меняет contact binding. | company, account, conversation, contact, message; MB4-091/092 |
| S02 | Signed extrema `-9223372036854775808` и `9223372036854775807`, разница 1 µs, SQL NULL, JSON null, `{}` и missing; значения и ordering сохраняются. Out-of-range target revision и sequence exhaustion получают block. | message, account, audit, account_log; MB4-092 |
| S03 | Legacy admin без owner grant; enabled manager, disabled user, historical group G1/current G2, selected-empty policy. Старая история закрыта без applicable ACL; selected-empty deny даже admin/owner; legacy admin только tenant_admin. | app_user, user_send_account, responsibility, message; MB4-025/028/038/092 |
| S04 | Archived timestamp сохраняется; purge поколения g и tombstone подавляют late ingress и call publication. Pending cleanup не исполняется. Archived media/fresh inbound требуют отдельной сверки. | subject:archive_generation, purged_message_identity, purged_call_identity, document_cleanup; MB4-042/048/058/065 |
| S05 | Crash после provider accept в unknown и истёкшая lease. Результат — zero second send, lookup того же key; повтор stable fingerprint возвращает тот же outcome. | command, outbox, send_attempt; MB4-047/092 |
| S06 | Crash до COMMIT оставляет ACK прежним. Crash после COMMIT до ACK позволяет replay только после dedup/purge proof. ACK ahead, новый source writer, отсутствие WAL, mismatch owner или unknown envelope блокируют; unknown без ACK. | connector_event, connector_cursor, provider stores; MB4-048/091/093 |
| S07 | Незавершённый файл и отсутствующие bytes сохраняют pending/unavailable; root escape/symlink escape, защитный/view-once/control и secret location недоступны для публичной выдачи. | attachment, files:documents, files:secrets; MB4-058/091/092 |
| S08 | Story expires exactly T, revoke до T и GC pending. Story до T доступна при ACL, начиная с T закрыта; revoked закрыта всегда; никакого TTL renewal. Transient avatar не образует архив. | contact_story, story_media, story_media_gc; MB4-061 |
| S09 | Receipt двух читателей в разных сессиях и pre-message watermark Telegram direct. Tuple sets сохранены; меньший/equal watermark не обновляет observed_at, не создаёт беседу и не даёт read для WA/MAX/group. | message_read, provider_read_watermark; MB4-039/092 |
| S10 | Два community roots в разных accounts; 256 vs 257 children, stale root/foreign child. 257 вне текущей target границы; child-open без свежего joined proof deny. | community_node, community_snapshot; MB4-062 |
| S11 | Terminal-first Telegram history и повтор старой revision. При наличии полного carrier ожидается ordered start/end один раз; unknown peer и WA/MAX не формируют историю. Live call authority/tickets не переносятся. | call_history, purged_call_identity, call_session; MB4-065/042 |
| S12 | Same-origin с и без отдельного compatibility evidence; иной origin либо consumed/expired/revoked launch. Обычный вход по умолчанию новый; старый code/bearer запрещён. | auth_session, dialog_embed_launch, dialog_embed_session, call_session; D03 и MB4-090 B |
| S13 | Повтор той же stage/checkpoint и несовпадающий manifest, затем rollback до и после нового эффекта. Stable repeat без дублей; mismatch quarantine; после эффекта без reverse delta только forward recovery. | QA-040, D07-r2; MB4-092/093/094 |
| S14 | Один event дважды доставлен Realtime после reconnect; privacy_changed ещё pending. Delivery сверяется per event/consumer, после revoke старый client deny. | realtime_invalidation, realtime_client, realtime_observation; MB4-053 |

Эти oracles описывают будущую QA-040. Самопроверка A выполняет статические проверки JSON и синтетические проверки формы, ключей и вариантов. Import/repeat/resume/restore runtime evidence остаётся у потребителей.

## Трассировка карточки

| Audit ID | Сохранённая строка | Статус | Mapping rows |
| --- | --- | --- | --- |
| CH-004 | [CH-004, строка 29](../../memory/plans/0067-messagebox-v4/audit/03-connectors.md#L29) | inventory_only | `account`, `provider:telegram`, `provider:whatsapp`, `provider:max` |
| CH-011 | [CH-011, строка 36](../../memory/plans/0067-messagebox-v4/audit/03-connectors.md#L36) | inventory_only | `provider:telegram`, `provider:whatsapp`, `provider:max` |
| CH-026 | [CH-026, строка 51](../../memory/plans/0067-messagebox-v4/audit/03-connectors.md#L51) | partially_evidenced | `message`, `attachment`, `dialog_purge_boundary`, `purged_message_identity`, `session_event_suppression`, `story_media`, `files:documents`, `files:stories_avatars`, `provider:whatsapp`, `provider:max` |
| INT-001 | [INT-001, строка 27](../../memory/plans/0067-messagebox-v4/audit/04-integration-security.md#L27) | partially_evidenced | `company`, `app_user`, `subject`, `user_group`, `account_group` |
| OPS-001 | [OPS-001, строка 23](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L23) | partially_evidenced | `audit`, `account_log`, `api_cursor`, `account_log_cursor`, `schema_migration` |
| OPS-002 | [OPS-002, строка 24](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L24) | partially_evidenced | `company`, `app_user`, `auth_session`, `subject`, `contact`, `conversation`, `responsibility`, `message`, `attachment`, `account`, `connector_config`, `command`, `outbox`, `connector_event`, `connector_cursor`, `audit`, `account_log`, `login_attempt` |
| OPS-003 | [OPS-003, строка 25](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L25) | partially_evidenced | `company:access_revision`, `app_user`, `subject`, `responsibility`, `message`, `work_group`, `user_group`, `account_group`, `user_send_account`, `subject_reply_account`, `group_transfer` |
| OPS-004 | [OPS-004, строка 26](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L26) | partially_evidenced | `subject`, `contact`, `conversation`, `message`, `call_history` |
| OPS-005 | [OPS-005, строка 27](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L27) | partially_evidenced | `command`, `outbox`, `send_attempt` |
| OPS-006 | [OPS-006, строка 28](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L28) | partially_evidenced | `connector_event`, `connector_cursor` |
| OPS-007 | [OPS-007, строка 29](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L29) | partially_evidenced | `attachment`, `document_cleanup`, `files:documents`, `files:secrets` |
| OPS-008 | [OPS-008, строка 30](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L30) | inventory_only | `provider:telegram` |
| OPS-009 | [OPS-009, строка 31](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L31) | inventory_only | `provider:whatsapp` |
| OPS-010 | [OPS-010, строка 32](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L32) | inventory_only | `provider:max` |
| OPS-011 | [OPS-011, строка 33](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L33) | partially_evidenced | `subject:archive_generation`, `dialog_purge_boundary`, `purged_message_identity`, `document_cleanup`, `session_event_suppression`, `purged_call_identity` |
| OPS-012 | [OPS-012, строка 34](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L34) | partially_evidenced | `contact_story`, `story_media`, `story_media_gc`, `files:stories_avatars` |
| OPS-013 | [OPS-013, строка 35](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L35) | partially_evidenced | `community_node`, `community_snapshot`, `message_read`, `provider_read_watermark` |
| OPS-014 | [OPS-014, строка 36](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L36) | partially_evidenced | `app_user`, `auth_session`, `login_attempt`, `dialog_integration`, `dialog_integration_mapping`, `dialog_embed_launch`, `dialog_embed_session` |
| OPS-015 | [OPS-015, строка 37](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L37) | partially_evidenced | `purged_call_identity`, `call_session`, `call_history` |
| OPS-016 | [OPS-016, строка 38](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L38) | inventory_only | `connector_config`, `files:documents`, `files:secrets`, `files:ipc` |
| OPS-018 | [OPS-018, строка 40](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L40) | partially_evidenced | `realtime_invalidation`, `realtime_client`, `realtime_observation`, `files:ipc` |
| OPS-019 | [OPS-019, строка 41](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md#L41) | partially_evidenced | `account` |
| QA-040 | [QA-040, строка 78](../../memory/plans/0067-messagebox-v4/audit/07-acceptance.md#L78) | design_only | `company`, `message`, `message_read`, `outbox`, `connector_cursor`, `attachment`, `call_history` |
