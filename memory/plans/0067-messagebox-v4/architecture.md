# Предлагаемая архитектура MessageBox V4+

Дата: 2026-11-09. **Архитектурное предложение, не принятый ADR и не разрешение реализации.**
Владелец подтвердил: **«Изолированные кабинеты в одной платформе»**. D01 закрыт в части продуктового выбора логических кабинетов. Схемы БД, RLS, процессы коннекторов и конкретная topology остаются техническими предложениями.
Основание: [ТЗ](specification.md), [ответы владельца](requirements-confirmed.md), [аудит](audit-summary.md), правила prog.

## 1. Целевая форма и границы

Предлагается модульный монолит NestJS для бизнес-API, самостоятельная React SPA с обычным и embedded shell, PostgreSQL с владением schema по модулю и tenant_id в клиентских данных. Один общий control plane управляет пространствами/владельцами, data plane применяет tenant+role+dialog ACL. Это одна платформа; tenant не равен PostgreSQL schema модуля.

Существующие Telegram Python/Telethon, WhatsApp Go/HyperMeow и MAX Python/PyMax предлагается сначала сохранить отдельными приватными Docker runtime за ProviderPort. Переписывание приложения по prog не требует недоказанной замены native SDK на TypeScript или business/bot API. Их сохранение, расположение в target, упаковка и языковое исключение требуют ADR D09. Runtime может обслуживать несколько accounts при доказанной registry/process/storage изоляции; число процессов на клиента — техническая настройка, не отдельная копия продукта.

```mermaid
flowchart LR
  Parent["Соседняя система: доверенный backend + browser"] --> Integration["Integration launch / SSO"]
  Parent --> Frame["React: full iframe / dialog iframe"]
  Web["React: обычный кабинет"] --> API["NestJS API: principal + tenant + scope"]
  Frame --> API
  Integration --> API
  API --> Identity["Identity / Workspaces"]
  API --> Dialogs["Dialogs / Contacts / Media / Calls"]
  API --> Accounts["Connections / ProviderPort"]
  Dialogs --> DB[("PostgreSQL: schema per module, tenant-scoped rows")]
  Dialogs --> Files["Приватное файловое хранилище"]
  Accounts --> Runtime["Приватные TG / WA / MAX runtime"]
  Runtime --> Networks["Сети провайдеров"]
  DB --> Workers["Workers: inbox / outbox / cleanup / invalidation"]
  Workers --> Accounts
```

Ни browser, ни SDK не обращаются напрямую к provider control API, БД, секретам или файлам. Realtime hints инициируют повторное авторизованное чтение; они не становятся каналом пересылки текстов. Звонки имеют отдельную защищённую WS PCM media leg; не объявлять её WebRTC browser-to-browser или сквозным E2E-шифрованием.

## 2. Модули и собственность

Точная карта подлежит ADR D13 ([MB4-013](tasks/MB4-013.md)). Сильно связанные V3 invariants намеренно остаются внутри одного conversations bounded context; механическое выделение каждой таблицы в сервис разрушило бы транзакционные гарантии.

| Модуль | Собственные данные / обязанности | Публичная граница |
|---|---|---|
| workspaces | tenant lifecycle, provisioning, owner grants, control-plane audit | WorkspaceFacade: active tenant, provisioning, suspend/revision |
| identity | credentials, auth sessions, tenant memberships, role/group membership snapshots и credential/access revisions | IdentityFacade выдаёт server-derived principal; revoke/validate в транзакционном контексте |
| integrations | tenant integration configs, public keys/origins, external mappings, launch codes, embed sessions/scope revisions | Launch/Exchange/Revoke use cases; не возвращает integration secrets после создания |
| connections | provider accounts, account-group/send configuration, registry binding, Telegram app secret references, capabilities, diagnostics | ConnectionFacade и ProviderPort; DTO без provider credentials |
| conversations | subjects, conversations, responsibility sessions, groups/assignment/history scope, messages, local/provider reads, commands, inbox/outbox, purge tombstones, timeline/call-history facts | DialogFacade: авторизованные проекции и команды; владелец атомарности send/claim/bind/transfer |
| contacts | Контактная карточка/телефоны, если самостоятельность оправдана; source identity bindings остаются у conversations | ContactFacade; либо вложенная часть conversations, чтобы bind был атомарен — решить в ADR |
| media | attachment metadata, private paths, normalization/jobs, cleanup; stories/media как отдельный lifecycle | MediaFacade требует owning-resource proof и повторную ACL после await |
| calls | live call authority/leases/tickets/provider reservations, без смешивания с бизнес-историей | CallsFacade требует текущую auth+responsibility+assignment+generation+scope |
| diagnostics | Санитизированные security/operational события, если отдельный модуль оправдан | Append-only port; сбой необязательного журнала не отменяет бизнес-команду |
| platform | Config, pools, HTTP error mapping, clock/id ports, logging, storage/transport primitives | Без бизнес-прав, импорта modules и глобального mutable state |

Membership групп нуждается в одном источнике истины: окончательное разделение identity/conversations фиксирует ADR; копирование независимых разрешений в оба модуля запрещено. Reference tables в чужой schema не читаются напрямую. Schema owner экспортирует facade, включая bulk authorization/projection для отсутствия N+1.

Backend: presentation → application → domain ← infrastructure; cross-module только public index/facade, без deep imports, чужих joins/FK и циклического forwardRef. Контракты — только Zod DTO/types; без auth/SDK logic. Web: app → pages → features → shared; страницы composing features, единый transport client. SDK runtime не добавляется в contracts; новый workspace package только D04 ADR.

## 3. Tenant isolation и доступ

Предлагаемый principal: authenticated identity, active tenant membership, локальная роль, auth kind, session reference, access revision, optional integration/scope revision. Это внутренний server-derived контекст, а не доверенный DTO от браузера.

Правило доступа:
**active tenant ∧ active user/membership ∧ role operation ∧ resource.tenant = principal.tenant ∧ current dialog ACL ∧ historical message ACL ∧ session/send policy ∧ integration scope**.
Не все части применяются к каждой операции, но отсутствие scope не означает platform-admin bypass.

- Tenant определяется аутентифицированным контекстом. Path tenantId сравнивается с ним, а не устанавливает его. Для platform operations отдельно проверяется платформенное право и целевой tenant.
- В каждом tenant-owned unique/index/key namespace присутствует tenant или доказанная immutable account принадлежность; одинаковые внешние IDs в разных tenants/providers/accounts/chats не сливаются.
- Repository обязательным аргументом получает tenant-scoped context; запросы не имеют публичного unscoped overload. Row-level security предлагается вторым рубежом, но конкретная политика/роль/SET LOCAL и pool reset требуют ADR и проверки; RLS не заменяет ACL.
- У каждой записи media/job/event/ledger/cache есть tenant binding. Пути — непрозрачные server-generated IDs в отдельном namespace, не пользовательский filename. Cache ключ включает tenant, ресурс, scope/revision; ошибка cache не выдаёт stale protected projection.
- Cursor привязан к user/tenant/filter/scope/access revision и не даёт продолжить ранее разрешённую историю после revoke. Counts/preview/sort вычисляются после ACL; скрытое сообщение не меняет видимую сортировку.
- Admin клиента имеет расширение только внутри своей организации. Platform admin по предложению не читает переписку по умолчанию; break-glass отсутствует до отдельного решения.
- Legacy supervisor не получает global history: BE-010 показывает одинаковую group-filtered ветку manager/supervisor. Разрешить больше можно только явным новым D02, не по старому README.
- Изменяющая команда проверяет права при commit/lock и worker повторяет их перед side effect; один HTTP guard не обеспечивает revoke race. Предлагаемый fence: coordinator открывает один transaction context; owning facades берут разделяемые блокировки актуальных tenant/membership/access revision rows, затем resource locks в стабильном порядке и повторно проверяют projection; revoke/change-access берёт несовместимую блокировку тех же authority rows и увеличивает revision. Все facades используют один connection/context, а не отдельные транзакции. Ни один модуль не читает чужую таблицу; соответствующие locks выполняет владелец через facade. После commit для внешнего I/O остаются generation/lease fences и повторная авторизация worker. Точный lock ordering, deadlock retry и срок snapshot требуют ADR и race tests, без автоматического переноса глобального TakeRoom lock.

[OWASP Multi-Tenant Security](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html) используется как дополнительное обоснование identity-bound tenant context и изоляции cache/storage/jobs. Это не свидетельство уже выполненной проверки.

## 4. Контракты API и транзакции

Предлагаемый внешний namespace — /api/v1. Ресурсы: auth, workspaces/platform provisioning, users/memberships/groups, accounts/connectors, contacts/subjects/conversations, messages/timeline/reads, attachments/stories/communities, calls, integrations/mappings/launches. Точные method/path/DTO/errors — отдельный reviewed contract milestone, а не принятый API этого документа.

Сохранить V3 endpoints для внешних потребителей через compatibility adapter либо согласовать их versioned migration. Новая React SPA и iframe переходят контролируемо, а не требуют одновременной перепрошивки всех интеграторов. Legacy SDK внутренний TS ApiClient уже существует (INT-010); новый внешний SDK расширяет документированную интеграционную поверхность, а не начинается с утверждения «SDK не было».

Базовые правила:
- Internal IDs — UUID; external IDs/cursors всегда opaque strings, включая numeric/signed большие IDs. Не приводить их к JS Number. Время — UTC с сохранением microseconds/ordering там, где нужны tie-breakers.
- Error DTO соответствует prog ApiError; mapping legacy 401/403/404/409/410/422/429/503 фиксируется в compatibility matrix. Скрытый ресурс не раскрывает current_version/наличие другого tenant.
- Optimistic versions: config/access/subject/assignment/dialog_generation и embed scope revision имеют разные причины изменения. Не заменять одним updated_at.
- Idempotency uniqueness scope: tenant+actor+key; operation входит в canonical request fingerprint, а не расширяет пространство уникальности. Совпадение key с другим payload → conflict; replay проходит актуальную авторизацию и не выдаёт старый закрытый response.
- Send transaction атомарно создаёт message/outbox/send_attempt/command. Worker claim с lease и fencing; crash после acceptance → by-key reconciliation, не новый POST/key.
- Ingest transaction фиксирует inbox dedup + messages + checkpoint + durable media descriptor/job, затем ACK. Dedupe separate event identity и canonical message identity.
- Late receipts monotonic, local exact read receipts независимы от provider read watermark. Stories/call facts не меняют unread/preview сообщения.
- Bind/transfer/deletion сериализуются по стабильному порядку subject/account locks; mutable current grouping не переписывает immutable historic session groups.
- Межмодульная атомарность через явный coordinator/application transaction port, реализованный владельцами repos в одном DB transaction; без чужих SQL. Для нетранзакционных эффектов — durable outbox/saga с recoverable состояниями, не обещание distributed exactly-once.
- Events — после commit. In-process bus без durable outbox недостаточен для миграции/доставки; первое использование требует ADR prog. Event content минимален; персональный WebSocket invalidation остаётся baseline, SSE только отдельный выбранный вариант.

## 5. Вход, SDK и два режима iframe

### Существующая база

INT-005–013 фиксируют RS256 external-user assertion (max300с, skew30с, RSA≥2048), заранее созданный active-user mapping, integration server token, exact origin, одноразовый code max60с и session до min(now+900, JWT exp). Existing dialog bearer не авторизует cabinet/auth/admin/global realtime. Эти границы — parity baseline; изменения сроков/протокола должны быть явны.

### Предлагаемый новый поток

1. Доверенный backend соседней системы аутентифицирует своего пользователя. Его integration credential выбирает tenant; issuer+sub разрешается только через локальный mapping. Browser не задаёт роли/организацию как authority.
2. Server-to-server launch запрашивает **назначение** full-cabinet либо single-dialog, permitted parent origin и идентификатор диалога при нужном режиме. Backend пересекает запрос с membership/role/ACL и выдаёт одноразовый короткий code, связанный с purpose/tenant/user/origin/scope.
3. Browser создаёт frame только на заранее настроенном MessageBox origin. Exchange consumes code атомарно. Code немедленно удаляется из URL; no-store/no-referrer, санитизация gateway logs. Долгоживущий bearer/JWT/service secret в URL запрещён.
4. Frame держит scoped bearer только в памяти, credentials:omit. Для full iframe нужен отдельный full-cabinet token purpose/allowlist; dialog token не «апгрейдится» query-параметром. Отдельные full-frame routes допускаются CSP только для зарегистрированного origin.
5. Renewal не расширяет scope: требует актуального доверенного identity/mapping и пересчёта прав. Истечение/revoke требует нового launch либо согласованного refresh flow. Silent fallback на более привилегированную cabinet cookie запрещён.
6. Top-level standalone вход сохраняет password/cookie/CSRF. Переход из frame в новую вкладку использует новый одноразовый server-authorized bootstrap; не копирует bearer в URL/localStorage.
7. SDK dispose очищает frame/listeners/request state; события ready/error/expired/revoked/selection не передают сообщения/токены. mount/openDialog/close/refresh — предлагаемые названия, подлежащие contract review.

OIDC Authorization Code + PKCE может быть подходящим способом federation, если IdP соседней системы это поддерживает; текущий RS256 launch может сохранить совместимость. OIDC/SAML/JIT auto-provisioning не объявлены выбранными. Identity namespace, logout propagation, session durations, clock skew и key rotation должны быть согласованы D03.

### Browser security и transport

Точный frame-ancestors разрешает только зарегистрированные origins. CORS — отдельная защита HTTP, он не разрешает framing. Отсутствующая/ошибочная frame policy — fail-closed; gateway очищает клиентские X-Embed-* headers. Остальные страницы по умолчанию не frameable.

Если SDK использует postMessage, sender задаёт точный targetOrigin, receiver проверяет origin, source конкретного iframe, schema/version/type и request nonce; сообщения не могут повышать привилегии. См. [MDN postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).

SameSite=None; Secure само по себе не гарантирует работу при блокировке third-party cookies. Основной iframe bootstrap предложен без ambient cookie; для иных IdP flows нужны browser tests и объяснимый first-party fallback. См. [MDN Third-party cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies). Parent microphone permissions/secure context и явное действие пользователя проверяются отдельно; autoplay не заменяет согласие.

### Calls/media/realtime

Сохранить existing одноразовый media ticket, WS subprotocol/forward-auth sanitization, exact Origin/session/tenant/scope binding и lease cleanup; bearer не передаётся в URL. PCM contract и native conversions описаны CH-019/QA-031; generic WebRTC library не является эквивалентной заменой.

Existing cabinet использует WebSocket invalidation/Centrifugo, iframe — scoped polling5с и watchdog20с. Не вводить глобальный subscription в dialog iframe и не заменять realtime idle polling ради JSON-only шаблона. SSE — допустимое предложение только D05 со своими reconnect/cursor/replay/proxy/reauth условиями; текущий выбор не принят.

## 6. Секреты, настройки и изоляция коннекторов

Provider credentials, app API hash, integration secrets, session DB и private keys остаются server-side, имеют минимальные файловые права и отдельную backup policy. В документах/логах сохраняется inventory имён и владельцев, не значений. Encryption-at-rest/key management — техническое решение перед эксплуатацией, не заявление о существующей реализации.

Tenant controls разрешают только свои accounts. Shared connector endpoint/transport infrastructure принадлежит platform configuration: tenant admin не меняет общий endpoint, service token, tunnel или чужой registry. Для сохранения legacy admin endpoint setting требуется либо tenant-specific approved connector binding, либо перенос этой конкретной операции в platform control plane с явной ролевой mapping/compatibility документацией D02; это не молчаливое предоставление SSRF всем владельцам. Endpoint allowlist, DNS/redirect/private-network policy и секреты проверяются сервером; UI URL validation недостаточна. Registry binding company/connector/account и can_register_accounts проверяется приватным API, UI не может зарегистрировать чужой UUID. Capability true/false/unknown сохраняется; outage не превращается в permanent false. Secret rotation — явное действие, не побочный эффект import.

Telegram и MAX имеют разные network/tunnel boundaries. Namespace/firewall/DNS readiness, controller ownership, Unix sockets и stable MAX outgoing device UUID сохраняются. Процесс изоляции провайдера внутри project Docker не отменяет owner правила запрета дополнительных sandbox-сред. Runtime-dependent private SDK hooks, native codecs и licenses проверяются отдельной задачей; live E2E не выводится из наличия DTO.

## 7. Миграция, coexistence и возврат

План подробно grounded в OPS-001–021 и QA-040/044/045. Новые tenants получают пустые данные и функциональный шаблон, без копирования credentials/переписок/сессий другого клиента. Existing company graph переносится с явным company→tenant mapping; если компаний несколько, каждую выделить корректно, не объединять.

Manifest включает SQL001–016, UUID/sequence/timestamps/JSON/ACL functions semantics, immutable group snapshots, message/session/read/call history, outbox unknown и command hashes, inbox/ACK/cursors, purge tombstones, media bytes/paths/.pending, story TTL/GC, connector registry/SQLite/WAL/session/credentials/device UUID и configuration ownership. История сознательно удалённых сообщений не восстанавливается. Ephemeral auth codes/tickets не оживают, а expiresAt не продлевается при импорте. Смена origin требует нового browser auth; in-memory drafts не обещают миграцию.

Предлагаемая последовательность:
1. Разрешённая будущая operational inventory определяет deployed source, все stores/controllers, объём, backups и окно; текущий аудит live state не читал.
2. Консистентный backup/restore drill и повторяемый dry-run importer на synthetic/согласованных закрытых данных, без provider egress. Не копировать работающие SQLite-файлы без WAL/backup protocol.
3. Reconciliation: IDs/relations/counts/checksums, canonical timelines, ACL projections, read states, unknown ledger, cutoff/TTL/tombstones, provider ownership; отчёт не содержит переписку/секреты.
4. Перед cutover завершить calls и предупредить о drafts, остановить mutations, producers/consumers/media/cleanup и restart controllers, зафиксировать единый snapshot/ACK boundary. Не выполнять logout providers ради остановки.
5. Импортировать финальную delta, проверить consistency в maintenance. Старые provider consumers гарантированно fenced; V4 включает accounts по одному и разрешает sends только после by-key reconciliation.
6. Переключить API/UI/SDK origins/routes, заново проверить ACL/session, наблюдать backlog/error/invalidation и иметь ответственного за abort.

Coexistence допустим как V3 active + V4 read-only/synthetic/shadow без реального provider egress, либо явное раздельное ownership accounts/tenants. Общие SDK session files/WAL между двумя writer процессами запрещены. Duplicated native send нельзя сделать безопасным лишь уникальными ключами в разных базах.

Rollback до новых side effects: выключить V4 consumers, вернуть согласованный frozen V3 state и routing. После новых V4 writes/provider effects нужен tested reverse delta со всеми ledger/ACK/media/purge/ACL изменениями либо согласованный forward recovery. V4-only tenants/owners не теряются молча; невозможность их представить в V3 блокирует обещание прозрачного rollback. RPO/RTO и окно обратимости согласуются D07.

## 8. Конфликты prog и необходимые ADR

| Конфликт / факт | Требуемое разрешение |
|---|---|
| JSON-only vs upload/download/WebSocket PCM/realtime | D05 ограниченные transport exceptions, схемы control DTO, private binary paths/proxy/timeouts |
| Только contracts shared package vs внешний SDK | D04 новый package либо отдельная distribution; contracts остаются чистыми схемами |
| TypeScript reference vs Python/Go native providers | D09 сохранить runtime за портами или доказанная replacement parity; не скрытая перепись библиотек |
| CSS Modules/no UI framework vs V3 kit/themes | D06 адаптация дизайна/kit с разрешёнными dependencies и visual/action parity |
| Schema-per-module без cross FK/joins vs V3 единый SQL ACL graph | ADR boundary/transaction/projection; invariants нельзя выкинуть ради удобства ORM |
| TakeRoom identities/cookies/8h/roles/5MB/locks | Не применять как MessageBox contract; отдельные D02/D03 и V3 limits |
| Makefile принуждает Bash, owner запрещает | Будущая POSIX portability задача до выполнения make; /bin/sh login=false и прямой local SSH обязательны |
| Dirty deletions/apps отсутствуют/смешанный lockfile | Зафиксировать baseline, согласованный минимальный foundation; не restore/clean/чужой bootstrap |
| Registry versions объявлены, runtime не проверен | D09 проверить доступность/совместимость/licenses/pins в Docker на local до принятия stack |
| Default testing минимален | План явно поручает parity/security/migration/browser tests; lint/typecheck не заменяют acceptance |

Документы с версиями — evidence деклараций, не актуальная внешняя проверка доступности. Product secrets не нужны для подготовки contracts/fixtures. Никакие package installs/builds/tests/services не выполнялись этой архитектурной задачей.

## 9. Готовность к реализации и открытые вопросы

D01 подтверждает одну платформу с изолированными кабинетами. D02–D13 сохраняют статус proposed/open: права owner/platform admin, identity namespace и multi-membership; IdP/protocol/logout; SDK distribution; events/media exceptions; UI; migration/RPO/RTO; actual provider support; dependencies/topology; retention/quotas/workload. До согласования нельзя выдавать schema/DTO/libraries/security TTL как утверждённые.

Будущий результат проверяется не количеством модулей, а полной traceability audit capability→FR→task→evidence, нулевой cross-tenant утечкой, сохранёнными historic ACL и send/ACK semantics, parity всех существующих сценариев и восстановимостью данных.


### Связь архитектурных решений с итоговым каталогом

Канонический реестр D01–D13 находится в [specification.md](specification.md), задачи и зависимости — в [tasks.json](tasks.json). D01 подтверждён только как выбор одной платформы; техническая изоляция остаётся предметом MB4-003. D02–D10 открыты в пределах ранее описанных вопросов.

| Решение | Статус | Задача | Архитектурный результат |
|---|---|---|---|
| D11 — базовая линия и стратегия отделения наследия | open | [MB4-001](tasks/MB4-001.md) | Зафиксированный target baseline и разрешённая дельта; без переноса предметных TakeRoom ADR или восстановления чужих удалений |
| D12 — противоречия V3 и матрица parity | open | [MB4-002](tasks/MB4-002.md) | Явное разрешение supervisor/MAX/history/SDK контрактных расхождений с source evidence; без молчаливого удаления функций |
| D13 — module ownership, транзакции и события | open | [MB4-013](tasks/MB4-013.md) | Владельцы schema/facade, единый transaction context и порядок ACL/resource locks, atomic outbox/inbox, post-commit events и recovery |

D11–D13 выделяют уже описанные в этом документе решения в отдельные отслеживаемые gates; они не расширяют продуктовый scope и не разрешают реализацию.
