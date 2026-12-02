---
tags:
  - process/review
  - knowledge/product
---
# Аудит коннекторов Telegram, WhatsApp и MAX для MessageBox V4+

Дата: 2026-11-09. Статический аудит, без исполнения продукта, подключения аккаунтов, сообщений, звонков, чтения секретов или live DB.

Проверены SSH taskstree-local → hostname vladimir-CompName; исходный cwd /home/vladimir/Documents/MessageBox, активный код worktrees/v3, HEAD c5148946340d06c9549ea3a539daab723c88fad5. Результат записан только в /home/vladimir/Documents/MessageBoxV4+/prog/memory/plans/0067-messagebox-v4/audit/03-connectors.md. Все ссылки на код ниже относительно worktrees/v3 этого исходного проекта, а не prog. Нумерация CH-* локальна этому отчёту. Сокращения путей telegram/, whatsapp/ и max/ далее означают solutions/telegram/, solutions/whatsapp/ и solutions/max/ соответственно; номера после двоеточия — строки исходного файла.

## 1. Вывод и границы доказательств

V3 содержит три самостоятельных account connector runtime: Telegram Python/Telethon, WhatsApp Go/HyperMeow, MAX Python/PyMax. Это пользовательские аккаунты с QR и сохранёнными сессиями; исходники не подтверждают заменяемость на bot/business API. Общая поверхность HTTP JSON v1 уже отделяет основной backend от SDK. Переписывание основного приложения на NestJS/React не требует переписывать эти SDK на TypeScript.

Предлагается сначала сохранить существующие коннекторы как отдельные Docker-сервисы, перенести их публичный протокол и consumer в новый backend, затем отдельно решать дальнейшую замену runtime. Это предложение, не принятый ADR и не разрешение реализации. Новые кабинеты/iframe должны использовать application ACL backend; company/account service binding коннектора не заменяет права конкретного пользователя на диалог.

Уровни: **К** — обнаружен исполняемый путь в исходниках; **Д** — документация/историческое утверждение без новой проверки; **Н** — в обследованном адаптере не реализовано или explicit false; **?** — неизвестно, нельзя обещать. К не означает успешную работу с живым провайдером сегодня. Новые unit/browser/live проверки в этом аудите не выполнялись. Vendored SDK, их криптография и внутренние транспортные реализации не подвергались повторному аудиту; проверялись first-party границы их использования, pins и provenance.

Нормативный протокол: solutions/connectors/contracts/openapi.json:232 (capabilities), :341 (auth), :567 (resolve), :717 (history), :846 (send), :965 (by-key), :1083 (events), :1219 (ack), :1356 (media), :1475 (metadata), :1604 (hierarchy), :1743 (avatar), :1845 (calls), :2898 (Telegram maintenance metadata). README описывает целевой контракт, но фактическое поведение определяется кодом.

## 2. Реестр возможностей и сохранения

| ID | Возможность / инвариант V3 | Доказательство | Обязательство V4 |
|---|---|---|---|
| CH-001 | Изолированные provider/company/account registry, Bearer service token; неизвестный/чужой аккаунт 404 | telegram/worker.py:675; whatsapp/registry.go:53; max/service.py:881 | Сохранить серверный binding, не принимать browser company/account как доказательство |
| CH-002 | Динамическая регистрация свободного UUID только auth/start с can_register_accounts | telegram/worker.py:695; whatsapp/registry.go:84; max/service.py:913 | Не допускать захват чужого UUID, регистрацию через media/health/GET |
| CH-003 | QR start/refresh и состояния waiting/confirming/expired/error; provider-specific 2FA | telegram/worker.py:446; whatsapp/adapter.go:218; max/service.py:238 | Локальная отрисовка QR, expiry, отдельный flow каждого аккаунта, отсутствие QR в журнале |
| CH-004 | Сохранённая сессия и first_connected_at | telegram/worker.py:386; whatsapp/service.go:175; max/service.py:369 | Сохранить session files, registry, первое время без переустановки авторизации |
| CH-005 | Resolve и первая отправка в новый личный диалог | telegram/worker.py:510; whatsapp/adapter.go:317; max/service.py:816 | Phone всех трёх; username только TG; пустой результат не маскировать фиктивным контактом |
| CH-006 | Текст без форматирования Telegram/MAX, native WA text | telegram/worker.py:533; whatsapp/adapter.go:327; max/service.py:824 | Сохранить текст и ограничения, не вводить скрытую Markdown-интерпретацию |
| CH-007 | Исходящий один document либо voice + caption/text | telegram/worker.py:736; whatsapp/service.go:554; max/service.py:824 | Одно вложение, base64 с фактическим размером, нативная голосовая семантика |
| CH-008 | Входящие сообщения, собственные echo, source live/history и ID | telegram/worker.py:550; whatsapp/adapter.go:427; max/service.py:714 | Дедуп account+conversation+message; echo не создаёт self-contact |
| CH-009 | Входящие файлы/аудио/изображения/видео/стикеры и unsupported placeholders | telegram/worker.py:550; whatsapp/content.go:169; max/service.py:548 | Сохранить реальные различия каналов, не считать schema видом реально поддержанного контента |
| CH-010 | Read-only polls/contacts/location WhatsApp; contacts/polls MAX | whatsapp/content.go:457; max/service.py:734 | Структурные безопасные DTO; не добавлять голосование, карты, импорт vCard как существующее |
| CH-011 | Partial history и восстановление | telegram/worker.py:607; whatsapp/adapter.go:383; max/service.py:762 | Честно показывать неполноту, не обещать полный архив |
| CH-012 | Durable events, checkpoint, monotonic ACK, replay | telegram/worker.py:136; whatsapp/service.go:497; max/service.py:937 | Consumer transaction до ACK, повтор batch не создаёт дубликаты |
| CH-013 | Durable send key+fingerprint до native send; конфликт payload, unknown без blind resend | telegram/worker.py:867; whatsapp/service.go:588; max/service.py:843 | Перенести ledger и сохранить unknown как самостоятельное состояние |
| CH-014 | Квитанции разных каналов | telegram/worker.py:578; whatsapp/adapter.go:408; max/service.py:879 | WA delivered, TG native direct read, MAX без ложных delivered/read |
| CH-015 | Аватары личных WA/MAX | whatsapp/avatar.go:408; max/service.py:792 | Приватные bounded bytes, ACL до/после async, epoch fences |
| CH-016 | WA group metadata и community hierarchy | whatsapp/group_metadata.go:26; whatsapp/community_metadata.go:43 | Сохранить title отдельно от автора, подтверждённые links, unknown membership не даёт доступ |
| CH-017 | WA live stories, отдельный поток, TTL/revoke | whatsapp/stories.go:101; :321; :492 | Не превращать story в сообщение/сессию/непрочитанное, сохранять tombstones/expiry |
| CH-018 | Персональные входящие/исходящие аудиозвонки трёх провайдеров | telegram/calls.py:33; whatsapp/calls.go:367; max/calls.py:33 | Сохранить направления, busy/account, доказанный native active; live gate отдельно |
| CH-019 | Call owner/operator/session, ticket/lease/HMAC/Origin, PCM | telegram/calls_media.py:26; whatsapp/calls_media.go:35; max/calls_media.py:71 | Единая защищённая browser-media граница с backend ACL, без service token в UI |
| CH-020 | Telegram call lifecycle journal → call events, restart interruption | telegram/calls_history.py:18; :48 | Сохранить историю начала/окончания и evidence; не приписывать её WA/MAX |
| CH-021 | Провайдерное восстановление без параллельных циклов/старых callback | telegram/worker.py:405; whatsapp/recovery.go:15; max/service.py:354 | Один владелец reconnect, generation/epoch fences, revoke не лечится blind retry |
| CH-022 | MAX media jobs, отложенная загрузка и provenance/cutoff | max/service.py:548; :621; :750 | Descriptor/job durable до ACK; pending не уничтожает текст; старое/защищённое media недоступно |
| CH-023 | Независимые сетевые профили Telegram и MAX | telegram/deploy/tunnel/start.py:24; max/network.py:8; max/compose.yaml:93 | Не терять namespace/firewall/DNS readiness при новой композиции |
| CH-024 | Административные Telegram api_id/api_hash через backend, per-account worker credentials | telegram/worker.py:451; solutions/messagebox/service/src/TelegramAppSettings.php | Перенести защищённую server-side настройку и binding; секреты не попадут в обычные DTO |
| CH-025 | Read-only Telegram maintenance repair по доказанным owned conversations/media | telegram/worker.py:70; :615; :819 | Сохранить отдельный privileged maintenance сценарий, не открывать generic lookup произвольных peer |
| CH-026 | Privacy/control fences и исторические quarantine tombstones | whatsapp/content.go:235; :393; whatsapp/history_refresh_guard.go:10; max/service.py:714 | Защищённое/view-once/control не становится обычной downloadable bubble |

## 3. Матрица сохранения по провайдерам

| Область | Telegram | WhatsApp | MAX |
|---|---|---|---|
| Auth | К: api_id/api_hash → QR → при необходимости пароль 2FA; start/refresh/submit | К: pairing QR start/refresh; submit credentials не реализован | К: QR 180s, пароль 2FA до 3 попыток, ожидание password до 300s; start/refresh/submit/stop |
| Session recovery | К: Telethon session, catch_up=True, sequential updates, обработчики до connect | К: SQLite device/session; auth GET возобновляет сохранённое устройство; новый GET не запускает QR | К: account.db; автозапуск non-stopped аккаунтов, reconnect loop и transport state |
| Resolve | К: phone E.164 и username | К: phone → IsOnWhatsApp → JID | К: phone → search_by_phone → chat_id и отдельный peer |
| Identity | К: marked peer ID строкой, signed groups/channels; direct по entity metadata | К: PN @s.whatsapp.net, LID @lid, group @g.us; account-local reciprocal alias proof | К: conversation/chat ID отдельно от direct peer; XOR только cached DIALOG; sender отдельно |
| Text send | К: 4096 Unicode chars | К: 65536 runes | К: 4096 chars |
| Document send | К: один, 50 MiB | К: один, 50 MiB | К: один, 50 MiB |
| Voice send | К: audio/ogg, 20 MiB, voice_note=True | К: audio/ogg, 16 MiB, MediaAudio/PTT | К: audio/ogg, 20 MiB, PyMax Voice |
| Incoming media | К: document, voice, document-backed sticker; photo без document — unsupported_type | К: document/image/video/audio/native PTT/sticker, captions | К: document/image/video/audio/sticker, captions; AUDIO не отличает music/voice |
| Sticker formats | К: PNG/WebP/WebM/TGS, unsupported MIME сохраняется явным состоянием | К: PNG/WebP/WebM/TGS/WAS, WAS только native Lottie provenance | К: PNG/WebP/WebM/TGS, bounded gzip/JSON |
| Other incoming | Н: dedicated poll/contacts/location не нормализуются этим worker | К: original poll creation, contacts/vCard как текст, static location; live location unsupported | К: contacts display_name + synthetic FN vCard, read-only poll; ? location |
| Outgoing rich media | Н: отдельные image/video/sticker/poll/contact/location endpoints отсутствуют; файл отправляется document | То же, кроме voice | То же, кроме voice |
| History | К: максимум 100 dialogs ×100 messages, offset_id=0, всегда partial | К: только SDK HistorySync, history POST не запрашивает новую историю | К: 100 recent chats × backward=100, partial, только после first_connected_at |
| Receipt | К: outgoing direct native UpdateReadHistoryOutbox→read; delivery=false | К: provider delivered/read/read-self → delivered; read=false | Н: delivery=false/read=false |
| Avatar | Н: dedicated endpoint не обнаружен | К: bounded JPEG/PNG, personal PN/LID | К: direct cached peer, JPEG/PNG до 2 MiB, cache 30s/100 |
| Groups/channels | К: receive/type group/channel; calls только real direct user | К: groups; metadata + community hierarchy, own membership proof | К: DIALOG/CHAT/CHANNEL → direct/group/channel; title/sender; hierarchy ? |
| Stories | Н: flow не найден | К: только live status@broadcast text/image/video, max 24h; audio unsupported | ? stories=null; flow не найден |
| Calls | К: personal audio incoming/outgoing, PyTgCalls/NTgCalls | К: personal audio incoming/outgoing, meowcaller; group/video исключены | К: personal AUDIO incoming maxion.calls, outgoing source-derived WebMAX bridge; group/video не заявлены |
| Call history | К: durable revision/evidence, interrupted on restart | Н: аналогичного durable call event journal нет | Н: reservations есть, аналогичного Telegram history journal нет |
| Live evidence в этом аудите | Не проверено | Не проверено | Не проверено |

Лимиты — ограничения приложения/адаптера V3, не утверждение о текущих максимумах сетей. Расширение глубины истории/лимитов — новая функция и отдельная задача, а не условие «сохранить всё». Отсутствие capability поля не равно true: WA legacy capabilities не перечисляет все реально имеющиеся avatar/hierarchy/stories возможности, TG legacy не имеет directional incoming map; MAX уже использует tri-state directional map (max/service.py:879).

## 4. Протокол, надёжность и расхождения

### Доставка событий и send ledger

Telegram хранит account-local worker.sqlite (sends/events/imports/checkpoints/live_messages) и opaque issued random checkpoints, batch 100, monotonically increasing ack; live duplicate подавляется до enqueue (worker.py:86–195). History replay с новым import key может повторно создать event, поэтому dedup consumer по внешнему message key обязателен.

WhatsApp хранит account-local service ledger/media/event descriptors, registry отдельно (service.go:148; registry.go:93). События дедуплицируются ключом message:peer:id; by-key и send записаны до SDK I/O; native message ID детерминирован от idempotency key (service.go:617). Correlation принимает только accepted result с точным account-local peer+message ID (adapter.go:484). Неопределённое echo не даёт доказательства принятия и не разрешает resend.

MAX использует connector.sqlite WAL/FULL с account-scoped таблицами, отдельный connector-calls.sqlite для call ledger, чтобы calls не откатывали message/auth transaction (service.py:102). Send фиксирует unknown после upload, до MSG_SEND; сохраняет CID в send_attempts и использует native response либо однозначный own echo как proof accepted (service.py:409; :843). Upload может повториться до commit send ledger; это не доказательство повторной отправки сообщения, но побочный upload учесть при fault injection.

MAX cursor — account-hash prefix + выданный numeric checkpoint, а не криптографически непрогнозируемый token (service.py:937). Сам формат нельзя использовать как авторизацию. Event_id тоже числовая строка, TG event_id UUID, WA event_id из journal; V4 не должен требовать UUID для всех внешних event IDs.

Общий перенос: уникальность inbox по connector/account/event ID; сообщения по account/conversation/message ID; cursor и предметные изменения в одной DB transaction; ACK только после commit. Нельзя reset ACK ради «чистого запуска», повторно импортировать старую историю как новые сообщения или создавать новый send key автоматически после timeout.

### Auth и recovery

Telegram Telethon connection_retries=2, request_retries=0, flood_sleep_threshold=0; FloodWait нормализуется rate_limited, но retry_after здесь не публикуется (worker.py:46; :411). Catch-up native difference не доказывает безграничный backfill. Credentials persisted mode0600, state dir0700; worker README прямо отмечает отсутствие прикладного disk encryption (README.md:28). API hash и session должны оставаться секретами, не мигрировать в browser/localStorage.

WA выключает SDK autoreconnect и ведёт свой single-flight recovery с 1/2/5/10/30s delays, затем minute cooldown, bounded Connect; logged-out, outdated, temporary ban и stream replaced имеют terminal classification (recovery.go:15; :100; :247). GET auth имеет разрешённый побочный эффект восстановления уже сохранённой сессии. V4 generic read-only/cache слой не должен случайно убрать recovery или вызвать его до ACL.

MAX использует PyMax reconnect/relogin=false; reconnect контролирует адаптер (service.py:288), delay 1→60s с jitter ±20%, network readiness перед I/O, terminal login/QR expiry → auth_required (service.py:354). stop durable сохраняет stopped=1; restart не оживляет остановленный аккаунт (service.py:262; :961). Первое время подключения сохраняется до history; cutoff проверяется по exact milliseconds (service.py:50; :750), пограничные данные и отрицательные/большие ID нельзя пропускать через JS Number.

### Media и privacy

MAX media_id детерминирован account-scoped контекстом chat/message/kind/attachment; pending jobs и cache contexts persist. Восстановление expired URL идёт через точные метаданные прежнего message; epoch, protected/revoked context и first_connected cutoff проверяются также при чтении старого cache (service.py:548; :621). До 8 попыток загрузки, exponential pause min(300,2**attempts); offline/stale work не тратит budget. Ошибка одного вложения не должна уничтожать текст и остальные вложения.

MAX download разрешает HTTPS exact a.oneme.ru/i.oneme.ru и перечисленные provider subdomains, публичный DNS, без redirects; content signatures и size bounds (media.py:16; :24; :67). URL/credentials остаются внутри provider, consumer получает bytes или pending/error. Нельзя упрощать до arbitrary URL proxy.

WA protobuf descriptor имеет versioned envelope с поддержкой legacy voice descriptor (content.go:23; :84); его нужно сохранять как provider-private, не преобразовывать в «локальный файл» без migration. Media byte limits: audio/voice16 MiB, остальные50 MiB; TGS compressed64 KiB, WAS1 MiB (content.go:43). View-once/ephemeral/private markers проверяются до extraction; edits/control не создают bubble (content.go:235; :393). Durable private_recovery_request tombstones намеренно не имеют expiry (history_refresh_guard.go:5): не удалять их при переносе metadata.

Telegram document metadata/sticker/voice вычисляются из реальных DocumentAttribute, а signed conversation type подтверждается User/Chat/Channel entity (worker.py:58; :550). Dedicated maintenance read ограничен 20 conversations/100 media IDs, 8KiB body/15s и durable ownership proof; это не публичный метод извлечения любой истории (worker.py:70; :819).

WA avatars требуют private account-local PN/LID mapping, bounded cache/resource budget, public target и decode validation JPEG/PNG, max2MiB/4096dimension/4MP, epoch recheck (avatar.go:24; :393; :408). MAX avatar слабее по image decode validation: проверка signature/mime в media.py, cache 30s, direct peer (service.py:792). Это наблюдаемое различие защиты, предлагаемое унифицирование — отдельная будущая задача.

### Calls

Control owner = company_id/operator_id/session_hash. Один active call/account. Prepare/claim не звонят; start/answer требуют media_ready и свежие права. Ticket32 random bytes, hash only, TTL30s; lease15s; prepared/ringing и connecting deadline45s независимо от heartbeat. Media leg: backend forward-auth, HMAC exact encoded claims с максимум10s, exact Origin, generation и одноразовый ticket; WS auth frame≤1024 bytes в3s, затем PCM16LE mono16kHz,1920bytes/60ms, queues≤5. TLS browser leg, audio остаётся в памяти. Code: telegram/calls_media.py:26; whatsapp/calls_media.go:35; max/calls_media.py:71. Backend получает доступ к PCM; browser-to-browser E2E этим не доказан.

TG native wire conversion — 6×320byte/10ms per browser packet, bounded ingress by source (calls_audio.py:1). WA float32/MLOW conversion через meowcaller; active требует RTP readiness и фактического accept (calls.go:247; calls_sdk.go:30). MAX PyAV/aiortc преобразует16kHz wire в48kHz20ms frames (calls_media.py:24); incoming WSS только videowebrtc.okcdn.ru/ws2, bounded VCP/LZ4 and ICE config (calls_provider.py:30). Outgoing uses source-derived WebMAX SDK protocol and stable device UUID, отдельный uncertainty ledger: любой unknown reservation выключает дальнейший dial до доказанного завершения (calls.py:57). Не сбрасывать это состояние при миграции.

Обнаружено расхождение документов: calls-media.md:28–34 ещё описывает MAX incoming-only и fail-closed запрет outgoing, но max/service.py:217, :434 и calls_outgoing.py реализуют outgoing, а README V3/история работ подтверждают более поздний этап. Для ТЗ авторитетен current code + отдельная end-to-end проверка backend gates; старый абзац нельзя использовать как основание удалить исходящие MAX. Аналогично call ID, provider conversation UUID и chat ID MAX — разные сущности.

TG call_history_state и event enqueue фиксируются одной transaction с revision, immutable identity и terminal stop; restart выдаёт interrupted с evidence=process_restart и duration=null (calls_history.py:18; :48). Это нельзя заменять inferred duration по wall clock. WA/MAX не объявляются имеющими тот же журнал лишь на основании общего Call schema.

## 5. SDK, лицензии и инфраструктурные ограничения

| Runtime | Закреплено в исходниках | Ограничение переноса |
|---|---|---|
| Telegram | Telethon1.45.0, aiohttp3.13.2, qrcode8.2; py-tgcalls3.0.0, ntgcalls3.0.5 с hashes — requirements.lock:1, :17–21 | Native ABI/platform и private PyTgCalls seams; сохранить native gates и упаковку wheels. LGPL notices упоминаются README.md:44; лицензионную экспертизу распространения выполнить отдельно |
| WhatsApp | hypermeow 90f9e4ec2c88, meowcaller c48c3e2a243c, local replace third_party/meowcaller — go.mod:10, :46 | Reflection/private nodeHandlers/rawCallHookErr ABI (calls_sdk.go:50), compatibility failure отключает calls, не messages. Не заменять fork npm SDK «по похожему имени» |
| MAX | maxapi-python2.4.1 (pymax), maxion[calls]0.2.1 upstream36bbcc4, aiortc1.15.0/PyAV17.1.0 — requirements.in:1 | Private PyMax _app.invoke/opcodes/upload и source-derived outgoing protocol SDK2.8.13-beta.10 (calls_outgoing.py:20). Поддержка зависит от pinned raw hooks; API схемы сами по себе не доказывают live compatibility |

WA notices фиксируют MPL-2.0 HyperMeow и MIT local meowcaller adaptation с provenance/manifest (THIRD_PARTY_NOTICES.md:3–13). MAX включает MIT maxion license. Это инвентаризация файлов, не юридическое заключение и не проверка нынешних upstream policy/ToS. Перед выпуском отдельно проверить действующие условия сетей и распространение native/SDK зависимостей; в текущем аудите интернет и vendor internals не проверялись. Official business/bot channel не считается эквивалентом личного QR аккаунта без новой матрицы parity.

WA reservations также durable: calls.go:435–444 сохраняет call_reservations до выдачи prepared call, повтор ключа после process loss конфликтует. Отсутствие Telegram-подобного lifecycle journal у WA не означает отсутствие защиты от повторного dial.

MAX network readiness — свежий≤15s status и совпадение /proc/self/ns/net (network.py:8), реальное enforcement в namespace firewall, не в этом Python guard. Compose выделяет max-netns, inner/outer ciphertext relays, gateway NET_ADMIN, SDK без caps и с private state, UDS API (compose.yaml:2; :93). SDK startup pre-exec gate не должен импортировать SDK до isolation (deploy/tunnel/start.py:1). Host reconciler проверяет role/capability/mount/namespace, не имеет разрешения перезапускать SDK daemon произвольно (deploy/tunnel/reconcile.py:247). Telegram tunnel отдельный, не MAX (telegram/deploy/tunnel/gateway.py:1; start.py:24). Точные нынешние сети, handshake, DNS, systemd activation и deployed image/source parity здесь не проверялись; принадлежность этих вопросов ops-аудиту сохраняется.

## 6. Предлагаемая стратегия V4, совместимая с prog

prog/rules/architecture.md задаёт NestJS modular monolith, React FSD, только packages/contracts как общий workspace package; modules импортируют публичные facade/ports, без чужих таблиц. Создавать новые workspace packages без ADR нельзя. В prog сохраняются чужие TakeRoom ADR и шаблон EMPTY brief; они не являются подтверждёнными требованиями MessageBox.

Предлагаемый future mapping:

| Функция | Предлагаемая граница | Контракт/потребители |
|---|---|---|
| Auth/account registry/capability + provider dispatch | apps/api module messenger-accounts, domain ports и HTTP infrastructure adapters | application facade для диалогов/admin; provider HTTP private |
| Inbox ingest/cursor/dedup | apps/api module messaging, собственные таблицы inbox/cursor/message | Pull job → facade; transaction, затем remote ACK |
| Outgoing send ledger/unknown reconciliation | messaging application use cases + provider port | UI polling/events, same key, durable retry policy |
| Private media descriptors/jobs | явный media module/facade либо ownership messaging по будущему ADR | ACL-aware bytes, job state; без прямого доступа к provider session storage |
| Calls permissions/lifecycle | calls module public facade + provider control/media adapter | user session ACL, trusted forward-auth, embedded flow |
| Stories | отдельный ресурс/use case, не message event | facade для stories, TTL/tombstone/author proof |
| SDK runtime/crypto/native audio | сохранить sidecars TG Python, WA Go, MAX Python | private versioned HTTP; не делиться DB с NestJS |
| Browser DTO/schema | packages/contracts, Zod schemas для публичного V4 API | web/api; private connector schema отдельно от user DTO |

Это карта предложения, каталогов/пакетов этим аудитом не создавалось. Вариант private connector contract как отдельного workspace package требует ADR; минимальный вариант — public web API в существующем contracts, private adapter validation внутри api с проверкой против frozen connector OpenAPI. Нельзя выдавать генерацию типов за runtime validation: строгая incoming схема, неизвестные version/kind и отсутствие ACK должны иметь явный путь обработки.

Порядок: contract inventory + parity fixtures → read-only V4 consumer shadow без ACK/send → консистентная миграция inbox/cursors/ledgers/media bindings → переключение единственного consumer → разрешение send/calls после tenant/user ACL → отдельная проверка живых каналов с владельцем. Shadow не должен ACK действующему V3 consumer или создавать вторую native account session. Session/state volumes сохраняются на месте либо переносятся отдельной проверяемой процедурой; публикация новых аккаунтов/реальные sends не часть аудита.

## 7. Будущие задачи и зависимости (предложения координатору)

| ID | Результат | Зависимости | Критерий сохранения |
|---|---|---|---|
| CON-01 | Зафиксировать private connector contract и исправить противоречия documentation/current code | Утверждённый V4 scope | Все CH-* трассируются; MAX outgoing, WA legacy flags, TG receipt/call history учтены |
| CON-02 | Спроектировать company/client/user/account/dialog access и secret ownership | Кабинеты/iframe/CDK semantics | Foreign account404; пользователь не получает provider token/QR другого аккаунта; no cross-tenant aliases |
| CON-03 | Реализовать API adapters и capability normalization | CON-01, CON-02, V4 platform | true/false/unknown сохраняются; directional restrictions; signed/large IDs string |
| CON-04 | Реализовать inbox transaction, consumer lease/cursor/ACK и replay | CON-03, V4 DB | Crash до/после commit/ACK, same batch, unknown schema — без потери/дублей |
| CON-05 | Реализовать send ledger/idempotency/unknown reconciliation | CON-03, CON-04 | Timeout/restart не пересылает; конфликт409; native accepted отдельно от delivered/read |
| CON-06 | Перенести media/job/privacy pipeline | CON-04, V4 private media ACL | pending и terminal не смешиваются; expired/revoke/cutoff/SSRF/oversize и legacy descriptors сохранены |
| CON-07 | Перенести auth/admin credentials/recovery UI | CON-02, CON-03 | Каждый provider flow,2FA,expiry,immutable first_connected_at, MAX stop и WA terminal recovery |
| CON-08 | Перенести group/community/identity/stories | CON-04, CON-06 | Sender≠conversation, membership unknown не даёт доступ, TTL не продлевается replay, story не unread |
| CON-09 | Перенести calls control, HMAC media gateway, browser AudioWorklet и TG history | CON-02, CON-03, CON-04, embedded session flow | Ticket replay/Origin/lease/logout/generation,1call/account,no preaccept PCM, restart interruption |
| CON-10 | Процедура состояния/данных и переключения единственного consumer | CON-04–09, ops backup/rollback plan | Registry/session/keys/unknown/checkpoints/media/tombstones не теряются; rollback без second send |
| CON-11 | Offline parity + лицензии/native packaging + owner-assisted live acceptance | CON-10, разрешённые адресаты/аккаунты | QR/messages/files/voice/receipt/history/calls по каждому provider; реальный duplex не заменён fake codec test |

Проверки нужно построить на уже имеющихся регрессиях, а не объявлять сегодняшними PASS: TG tests/test_worker.py, test_recovery.py, test_media_metadata.py, test_outgoing_peer.py, test_receipts.py и tests/test_calls*.py; WA *_test.go (в том числе correlation_test.go:149 unknown echo, stories_test.go:375 revoke during media, calls_test.go:974 late ready, documents_limit_test.go:12 boundaries); MAX tests/test_boundaries.py, test_recovery.py, test_media_jobs.py, test_media_legacy.py, test_calls_outgoing.py, test_calls_service_outgoing.py и network tests. Существование этих файлов доказывает намерение проверки, не результат нового прогона.

## 8. Полнота инвентаризации и оставшиеся ограничения

Инвентаризированы tracked first-party зоны solutions/telegram, solutions/whatsapp (без third_party), solutions/max и solutions/connectors/contracts. По provider runtime проверены HTTP routing/auth, production normalization/send/history/recovery/media/metadata/stories/call boundaries и supporting lock/health/network/compose/tunnel interfaces. Основные производственные файлы: TG worker.py, calls.py/calls_audio.py/calls_history.py/calls_media.py/calls_provider.py; WA adapter/service/registry/recovery/content/stories/avatar/group_metadata/community_metadata/calls/calls_media/calls_sdk/history_refresh_guard/listener/main/health; MAX service/media/network/schema_diagnostics/call_diagnostics/calls/calls_provider/calls_outgoing/calls_media. Build scripts/notices/deploy and tests inspected as supporting inventory/targeted evidence; не заявляется повторная построчная проверка каждого теста, каждой строки firewall/reconciler или vendor кода.

Изменений продукта, dependencies, Docker state, remote, Git commit/push нет. Read-only кодовый audit не устанавливает полноту исторических данных/аккаунтов, текущую сетевую доступность, согласованность deployed images, реальную доставку/прочтение/звук, действующие лимиты или условия внешних сетей. Историческое состояние источника отдельно сообщает незавершённую live MAX parity; не подменять его статусом «всё поддержано». Обязательное продолжение в пределах этого атомарного отчёта отсутствует; дальнейшие CON-* — будущая реализация после общего ТЗ.

