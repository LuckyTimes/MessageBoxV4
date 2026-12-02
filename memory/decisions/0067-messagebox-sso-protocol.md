# 0067. D03 — настраиваемый RS256 signed launch для MessageBox V4+

- Status: Accepted — delegated technical acceptance
- Version: 1.0-accepted
- Date: 2026-11-09
- Task: MB4-005; decision: D03.
- Supersedes: —; legacy dialog profile сохраняется отдельно.
- Decision maker: supervisor /root, delegated technical acceptance после review 0.1 и выполнения условий correction + final D01/D02; исполнитель MB4-005 подготовил и зафиксировал решение.
- Owner approval of this revision: отсутствует; не подменяется разрешением разработки.
- Authorization: [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md). Уточнение владельца: «нужна возможность связывать потом будем».
- Evidence and handoff: [карточка D03](../plans/0067-messagebox-v4/decision-records/sso-protocol.md).
- Dependency acceptance: exact finalized D01-r2/MB4-003 и MB4-004-r4/D02 потреблены; все шесть ADR/evidence/result SHA256 совпали. Document task complete with runtime limitations.

## Context

- Нужна конфигурируемая возможность SDK/API/SSO/full iframe; имя внешней системы, реальные issuer/audience/origins и ключи будут заданы при её подключении. Неизвестный IdP не блокирует выбор механизма и не подтверждает OIDC/SAML.
- [INT-003, INT-005, INT-006, INT-010](../plans/0067-messagebox-v4/audit/04-integration-security.md) описывают local password/cookie/CSRF, существующий RS256 dialog launch, active-user mapping и browser bearer. Это статический source audit, не текущий runtime PASS.
- Подтверждена одна multi-tenant платформа. Accepted D01-r2: server-derived tenant, scoped repositories + mandatory RLS, отдельные non-DB fences. Accepted D02 MB4-004-r4: tenant=организация 1:1, tenant-local user, unique tenant+normalized email, одна membership на учётку, owner grant поверх tenant_admin. Exact predecessor hashes проверены в этой финализации.
- Доступ = active tenant AND active user/membership AND local role AND resource tenant AND current/history ACL AND session/send policy AND integration purpose/scope. Platform admin не получает контентный bypass.
- Этот ADR выбирает семантику; MB4-019 закрепляет wire DTO/routes/error names, MB4-013 — transaction/revision fences. Ни таблицы, ни endpoints, ни зависимости в этой задаче не добавляются.

## Decision

### 1. Протокол и закрытая конфигурация

Использовать существующий server-to-server RS256 signed launch как базу, сохранив legacy dialog profile и добавив явно версионированный cabinet profile. Внешний backend аутентифицирует пользователя собственным способом; MessageBox принимает только подтверждённый server assertion, привязанный к integration. Это специальный протокол MessageBox, не OIDC или SAML.

Новая интеграция изначально disabled; пустые allowlists означают deny. Активация требует всех несекретных параметров и trusted credentials:

| Параметр | Правило |
|---|---|
| Tenant и integration ID | Tenant задаёт доверенный control plane при создании; принадлежность integration неизменяема |
| Issuer | Непустая точная строка; один доверенный issuer на integration; смена — новая generation и явный review mapping |
| Audience | Отдельная непустая точная строка для каждого разрешённого profile/purpose; cabinet audience не совпадает с legacy dialog audience |
| Purpose/profile | Явный allowlist; legacy dialog и cabinet не включаются друг через друга |
| Trusted keys | Заранее внесённые RS256 public keys RSA >= 2048; private key остаётся у backend интегратора |
| Server credential | Отдельный integration credential, хранимый MessageBox как hash; plaintext выдаётся один раз, не браузеру |
| Browser policy | Точные разрешённые parent origins, MessageBox origin и разрешённые return destinations; без wildcard/null/неявных subdomains |
| Logout mode | Явно выбран backchannel или bounded-session; unset запрещает cabinet activation |
| Mapping | Существующие enabled локальные пользователи того же tenant; JIT отсутствует |

Реальных значений в этом ADR нет. Значение placeholder, отсутствующий key, origin или logout mode не превращается в рабочую конфигурацию. HTTPS обязателен для реального подключения; локальные fixture origins — отдельная тестовая конфигурация, не production wildcard. Конкретный IdP/домены подключают позже через MB4-081/082/087, с отдельной operational проверкой.

### 2. Identity и tenant resolution

Namespace mapping: (tenant, integration, issuer, external subject) -> existing tenant-local user и его единственная active membership. External subject — непрозрачная строка без trim/casefold/приведения к числу. Нельзя искать пользователя по email assertion, выдавать role по claims или создавать user/membership на launch.

Tenant выводится из аутентифицированной integration, затем сверяется с mapping, user и ресурсами. Подписанный либо браузерный tenant/user/role не заменяет эту проверку. Для локального входа workspace selector — только указатель на namespace: сервер проверяет пароль внутри выбранного active tenant, а не принимает selector как authority. Глобального поиска первой записи по email нет. Legacy вход без selector может использовать только явно закреплённый миграцией legacy tenant; отсутствие такого binding даёт safe selection/error, не догадку.

| Ситуация | Решение |
|---|---|
| Один enabled user/membership в выбранном tenant, верный пароль | Одна tenant-bound local session |
| Нет mapping/account/membership, disabled user, suspended tenant | Deny без auto-provision, fallback и раскрытия чужого tenant |
| Одинаковый normalized email в A и B | Разные учётки; credentials проверяются только в выбранном namespace |
| Более одной membership или неоднозначный mapping для одной учётки | Ошибка целостности, deny; не выбирать первую запись |
| Переход в другую организацию | Новый local login или отдельный tenant-bound launch; multi-membership/switch feature не вводится |
| Platform principal | Отдельный control-plane контекст; нельзя получить tenant content через SSO |

Нормализация local email выбрана явно: normalized email = lower(email), с тем же серверным PostgreSQL lower и одной закреплённой DB collation для создания, lookup и uniqueness. Это сохраняет audited V3 case-insensitive login и переносит uniqueness в tenant namespace. Оригинальный display email не становится external identity. Не удалять точки, +suffix или внутренние/краевые символы, не применять provider aliases/Unicode transliteration и не объединять почтовые адреса по внешним эвристикам. Синтаксис email валидируется контрактом; несовпадающая collation/нормализация между API и persistence недопустима. При migration пары, ставшие одинаковыми после lower внутри tenant, блокируют соответствующий slice для явного разрешения — не первая найденная учётка. MB4-019/026 проверяют смешанный регистр, Unicode согласно закреплённой collation, A/B и коллизии.

Owner/tenant-admin управляет mappings только в своём tenant и при разрешённой D02 capability; integration launch credential не имеет права сам provision/переназначать users/mappings. Отдельный service principal для control API, если нужен интегратору, получает явный ограниченный grant; браузерный SDK его не содержит. Owner grant и требование пригодного local login не возникают из external mapping. Правило последнего owner остаётся D02.

### 3. Assertion, key и replay policy

Legacy: RS256, pinning public key, строгие iss/aud/sub/iat/exp, max lifetime 300 секунд, clock skew 30 секунд, RSA >= 2048. Legacy assertion не объявляется одноразовой: одноразовым доказан code. Не добавлять обязательный jti существующему wire profile.

Новый cabinet profile:

- RS256 — единственный алгоритм. Ключ выбирается из заранее настроенных ключей данной integration, optional key ID только выбирает внутри allowlist. none, HS256, неподдержанный crit, встроенный JWK, jku/x5u и иной внешний key URL отвергаются; по claims сеть для получения ключа не используется.
- iss, одиночный aud и sub — обязательные строки с точным сравнением; iat/exp — обязательные целые NumericDate, nbf при наличии проверяется. exp > iat, exp-iat <= 300; iat <= now+30; nbf <= now+30 и nbf <= exp. Expiry допускает validation skew до 30 секунд, но code/session никогда не выдаётся или не действует после самого exp.
- Дополнительно обязательны уникальный assertion ID (jti), подписанные purpose, integration generation и внешний session reference. Это семантические поля; окончательные имена дополнительных полей/профиля закрепляет MB4-019. Purpose должен совпасть с разрешённым purpose launch и соответствующим audience, integration generation — с текущей разрешённой конфигурацией. Это binding нового профиля; legacy assertion не получает нового обязательного поля.
- Внешний session reference — opaque namespace-local идентификатор актуальной внешней сессии. Это не cookie/password и не token. Он нужен для адресного revoke; не логируется открытым идентификатором пользователя.
- Привилегированные claims roles/admin/groups/tenant/user, неизвестные критические поля, дублирующиеся JSON keys или неверные типы отклоняются. Никакое внешнее поле не назначает локальные права. MB4-019 задаёт размеры и strict schemas без тихого coercion.
- Подпись проверяется до replay/mapping side effects. Атомарный consume jti и создание code происходят вместе с проверкой актуальных authority revisions. Replay namespace = tenant+integration+issuer+jti, без разделения по purpose/key: повтор не становится новым launch при смене purpose/key.
- Replay tombstone хранится как минимум до exp+30; disabled generation остаётся неприменимой независимо от очистки tombstone. Ошибка storage/replay service закрывает issuance. Повтор jti не выдаёт новый code/bearer.
- Новый code и session bearer — CSPRNG secrets не менее 256 бит; в БД только hash. Ключи/credentials не пишутся в logs/URLs/browser storage.

Добавление нового public key может быть этапом подготовки, но activation/retirement/rotation меняет integration revision и отзывает прежние codes/sessions; старые assertions с retired key отвергаются. Если требуется overlap ключей, он задаётся явным ограниченным allowlist периодом; текущая политика не обещает безразрывной ротации. При компрометации отключается key/integration и выполняется тот же revoke fence, а не только удаление ключа из UI.

### 4. Credential и purpose boundary

| Credential | Разрешённая authority | Запрет |
|---|---|---|
| Local cookie + CSRF | Local auth и tenant operations в текущих локальных правах | Не выбирает чужой tenant; не заменяет embed credential |
| Integration server credential + assertion | Launch только разрешённого purpose в этой integration | Сам по себе не даёт content API, mapping admin или platform control |
| Legacy dialog code | Один exchange в dialog session | Cabinet/local-login/platform endpoints |
| Dialog bearer | Только выбранный dialog scope, текущие ACL/role/send/calls | Global cabinet/list/admin/auth/realtime; cookie fallback |
| Cabinet code | Один exchange в cabinet-purpose session | Dialog code upgrade, выдача local cookie/platform principal |
| Cabinet bearer | Tenant cabinet, его страницы и tenant-admin операции лишь в локальных правах и разрешённом scope | Platform control; смена tenant; password-cookie endpoints; расширение прав по URL |
| Media ticket | Назначенный ресурс/transport, tenant/session/scope и lease | Общая аутентификация и bootstrap |

Session содержит server-derived tenant/user/membership, auth kind, purpose, integration/mapping generations, access revision, origin, external-session binding, expiry и scope. UI hints не являются этой записью. Наличие одновременно dialog bearer и admin cookie не усиливает запрос: embed path использует только соответствующий bearer, credentials:omit; смешанные/неверные credential modes отклоняются.

Full cabinet scope означает весь разрешённый кабинет данного пользователя, не superuser. Для отдельного диалога нужен отдельный launch. New-tab/standalone переход требует нового server-authorized code и пересчёта прав; bearer не копируется.

### 5. Lifetime, bootstrap и renewal

| Элемент | Legacy | Новый cabinet profile |
|---|---|---|
| Password auth session | 12 часов; hashed mb_session, HttpOnly/SameSite=Lax/Secure по Request | Сохраняется local flow; production Secure и CSRF обязательны |
| Password throttling | 15 попыток/15 минут на IP+email | Сохраняется общий лимит; tenant-specific bucket не позволяет обходить его переключением tenant |
| Assertion | <=300 с, skew30 с | <=300 с, skew30 с; jti и purpose обязательны |
| Launch code | <=60 с | min(issued_at+60, assertion exp), одноразовый |
| Session | min(exchange_now+900, assertion exp) | min(exchange_now+300, assertion exp), без продления из старой assertion |
| Refresh token | Не заявлен | Не выдаётся |
| External logout без сигнала | Уже выданный bearer не отзывается автоматически | Остаточное окно <=300 с после последнего launch, если backend перестал выдавать новые assertions |

При exchange повторно проверяются actual tenant/mapping/user/integration state и revisions, purpose, origin binding, expiry и ACL; code consumed и новая session фиксируются атомарно. GET/HEAD не consumes code; только отдельный изменяющий exchange. Parent origin берётся из зарегистрированного и связанного launch контекста, а не из Origin самого fetch из frame, который указывает на MessageBox. В новом bootstrap сервер по несекретному launch reference получает exact parent origin из своей записи и выставляет CSP frame-ancestors только для него; reference без секретного code ничего не авторизует, GET его не consumes. Code в fragment обменивается из этого shell, с проверкой соответствия reference/code/purpose. Browser headers или parentOrigin body не меняют эту binding. MB4-019/087 закрепляют и проверяют proof/binding, CSP на всех bootstrap ответах и gateway sanitization.

Для bootstrap допускается только одноразовый code в специальной launch URL, по возможности fragment; page сразу удаляет его из history. Это узкое исключение для legacy-compatible code, не разрешение помещать JWT/bearer/server secret в URL. Response no-store, Referrer-Policy no-referrer, sanitization request logs; code не пересылается в postMessage. Browser держит bearer только в памяти, приватные Blob fetch используют его, object URLs удаляются при cleanup.

Renewal = новый server-to-server launch после проверки актуальной внешней сессии, новый jti, пересчёт прав и новый exchange. Нет refresh из истёкшего/revoked bearer. Автоматический бесконечный login loop запрещён. Более широкий scope требует нового отдельного явно авторизованного launch, а не renewal прежней dialog session. Для обычной непрерывной работы cabinet SDK может начать один fresh-auth renewal за 30 секунд до hard expiry; новый bearer всё равно получается только через свежую внешнюю аутентификацию, assertion и code.

Renewal связывается с server-owned session lineage: replacement reference — только selector, backend подтверждает тот же external session, tenant/user/membership/integration/purpose, сервер пересекает прежний scope с текущими правами. Replacement не создаёт новую привилегию. Перед завершением текущего credential сервер атомарно устанавливает successor и авторизует перенос разрешённых workflow references; старый bearer не получает продления. Каждый auth bearer по-прежнему имеет собственный hard expiry <=300 секунд. Current logout/revoke этой lineage охватывает successor и pending renewal codes, поэтому гонка продления не обходит выход. Новый независимый explicit launch создаёт отдельную lineage.

При успешном своевременном renewal same-principal/scope draft может остаться в памяти; API/WS/media получают новую authority, разрешённый call проходит server reauthorization/lease handover без пересоздания business command. Нельзя слепо переносить прежние media tickets или повторять send/bind/transfer после смены bearer. Любое изменение tenant/user, revoke, потеря права на текущий dialog или истечение без успешного successor требует cleanup. При unavailable UI заранее показывает окончание доступа; до hard expiry остаётся текущая разрешённая работа, после — закрытый контекст. Новая сессия не обещает физически непрерывный звук: continuity drafts/upload/calls и отсутствие duplicate mutations — обязательные проверки MB4-082 и SDK/browser consumers. Exact lineage/atomic handover contract определяется вместе с D13 и MB4-019, а не маскируется обычным повторным login.

Надёжность одноразового code не означает идемпотентность exchange с повторной выдачей bearer. При потерянном ответе code не повторяют: trusted backend отзывает исходный launch по безопасному reference/jti, получает подтверждение и создаёт новый launch. Если confirmation недоступен, UI остаётся закрытым до подтверждения либо истечения предшествующего credential. Outcome lookup, если нужен, отдаёт только состояние аутентифицированному backend; не возвращает повторно code/bearer. Закрытие frame/abort не отменяет уже committed server action.

### 6. Logout и revoke

Точка прекращения новой authority — commit revoke/generation change в авторитетном хранилище; последующие HTTP/renew/exchange/dispatch не принимают старую generation. Grant/re-enable не уменьшает generation и не воскрешает старые credentials.

| Trigger | Доверенный инициатор | Охват |
|---|---|---|
| Current logout/dispose revoke | Principal текущей session | Текущая session lineage, включая renewal successor/pending codes/descendant tickets/subscriptions/calls; независимые устройства/lineages остаются |
| Revoke-all | Сам tenant-local пользователь после действующей авторизации либо разрешённый tenant admin | Все local/external sessions и ещё не обменённые codes этой tenant-local учётки; чужой tenant email не затрагивается |
| Password reset/change | Авторизованное изменение credential по D02, owner changes только с owner/last-owner fence | То же revoke-all; новая local session только после свежего входа, автоматической выдачи нет; self-service recovery/invite не добавляются |
| External logout, backchannel mode | Аутентифицированный backend данной integration | Все launch/code/session этого tenant+integration+external-session reference; не посторонние local sessions |
| External logout, bounded-session mode | Backend прекращает launch, browser best-effort revoke | В отсутствие успешного сигнала — hard expiry <=300 с; не называть instant single logout |
| Mapping disable/delete/repoint | Разрешённый owner/tenant-admin | Все credentials этого mapping, включая pending codes; repoint создаёт новую generation, не переносит session к другому user |
| User/membership disable | Разрешённый D02 actor | Все credentials tenant-local user/membership |
| Integration disable/secret/key/origin/profile change | Разрешённый integration admin | Все credentials integration; launch запрещён до полной корректной конфигурации |
| Tenant suspension | Platform control authority по D01 | Все tenant credentials; freeze новых HTTP/WS/media/background authorities |
| Explicit credential expiry | Серверное время | Данный credential и производные lease/tickets |

External-session reference относится к одной внешней login generation. После logout его hashed tombstone остаётся revoked на всё время текущей integration generation; повторный launch с этим reference не создаёт live запись заново. Новая внешняя login session получает новый reference. Очистка такого tombstone допустима только после смены integration generation и завершения всех окон приёма старых assertions/codes/sessions; до этого забывание revocation запрещено. D10/081 определяют хранение без raw identity и ресурсные ограничения.

Backchannel требует authenticated, replay-safe server revoke с event ID и namespace checks. ACK означает committed revoke, не получение HTTP запроса. Повтор event ID идемпотентен и не включает доступ обратно. При timeout backend хранит retry и UI не заявляет confirmed logout; до ACK действует bounded остаточное окно. Имена endpoints/status codes и durable delivery contract — MB4-019/082.

При отзыве server закрывает subscriptions/leases, новые Range/download/tickets запрещены; активный media transport требует server stop/lease, а не только HTTP403. Сохранить раздельные V3 величины из [D05 transport](0067-messagebox-transport.md): call state polling 2 секунды, lease renewal 5 секунд, fallback server lease 15 секунд, одноразовый media ticket TTL 30 секунд. Renewal interval 5 секунд не является hard-revoke deadline. Direct stop/revoke notification, проверка current authority при новой операции/renewal и hard expiry auth session — отдельные механизмы. При потере stop-сигнала fallback закрывает active leg по истечению последней разрешённой lease (V3 baseline 15 секунд); renewal после revoke запрещён, ticket TTL не продлевает открытую session/lease. Session hard expiry также не продлевается lease. D05/D10 определяют согласованный bounded in-flight fallback без молчаливого сокращения legacy 15 секунд; точный измеряемый bound от commit revoke до прекращения audio/transport и его fault cases доказывают MB4-013/082 и профильные media tasks. Это требуемое поведение, не уже измеренная гарантия instant/5-second revoke. UI очищает защищённые данные/cache/draft/Blob URLs, stops recording/calls, aborts requests, удаляет bearer и игнорирует late responses по generation. Уже переданные байты не отзываются.

Exchange/revoke и renewal/revoke имеют два допустимых порядка: issuance commit раньше revoke -> credential немедленно попадает под revoke; revoke commit раньше issuance -> issuance deny. Между commit и внешним effect необходим worker/transport fence; алгоритм locks принадлежит D13, бумажная таблица не является доказательством его работы.

### 7. Failure и browser policy

Invalid/expired/replayed/disabled/forbidden/ambiguous дают закрытый контекст и безопасный класс ошибки без B existence, JWT/code/body. Unavailable допускает ограниченный повтор только ещё не выполненного безопасного чтения/подтверждения, не слепой повтор launch/exchange или business mutation. Действующая ранее выданная session может работать до hard expiry, пока локальная authority разрешает; продлить её без свежей external auth нельзя.

Iframe работает с bearer и credentials:omit, без зависимости от third-party cookies. Parent policy, exact-origin CSP, CORS и microphone permissions решаются отдельно: CSP не заменяется CORS. Если browser не может выполнить разрешённый bootstrap, показывается объяснимая ошибка и explicit новый first-party launch; dialog не повышается до cabinet, local cookie не подмешивается. Dispose и поздний callback не восстанавливают закрытый frame.

## Alternatives considered

- OIDC Authorization Code + PKCE — не выбран для первого capability: реальный IdP/metadata ещё отсутствуют, а совместимая signed-launch база уже есть. Возможный будущий adapter — отдельное versioned решение после подключения, не скрытый fallback.
- SAML — нет подтверждённой потребности, отдельный scope позднее.
- Tenant/email equality или JIT — отвергнуто: не доказывают тождество, обходят provisioning/D02.
- Global identity/multi-membership — не вводится по переданному D02; иной выбор требует его новой редакции.
- Долгий cabinet bearer/refresh по старой assertion — отвергнуто для первой версии: увеличивает окно внешнего logout и требует иной protocol contract.
- Только third-party cookie SSO либо dialog-to-cabinet upgrade — отвергнуто из-за boundary/cookie ambiguity.

## Consequences

- Positive: V3 local/dialog пути сохраняются; SDK/API capability можно реализовать до выбора реальной соседней системы; tenant и purpose определяются сервером.
- Cost: короткие внешние sessions требуют частых fresh launches; без backchannel logout ограничен lifetime, новые credentials при remote outage не выдаются.
- Cost: integrations должны явно provision mappings и предоставлять authenticated backend; статический browser-only embed без доверенного backend не поддерживается.
- Follow-ups: MB4-006 — deliverable SDK; MB4-019 — wire contract; MB4-026 — local login/email/reset; MB4-081 — config/mapping/key lifecycle; MB4-082 — issuance/exchange/revoke; MB4-013 — атомарность, MB4-087 — browser policy.
- Acceptance: финальные D01/D02 потреблены, media correction согласована с переданным D05 baseline, делегированное техническое принятие зафиксировано ниже. Содержательная матрица и pins в карточке; runtime/real external integration/browser/provider/cutover остаются NOT RUN/отдельными gates. Подпись владельца точной ревизии не выдумывается и не становится повторным gate.

## Acceptance provenance — 1.0-accepted

Supervisor /root reviewed the prepared D03 and accepted its protocol/mapping/purpose/replay/legacy-versus-cabinet/renewal choices, conditional on correcting the media timing statement and consuming final D02. The same-task followup on 2026-11-09 says: «прочие протокол/mapping/purpose/replay/legacyvsnew300s/renewal выбраны корректно; technical acceptance после correction+final004». No transport message ID was supplied. Prepared ADR SHA256 b45eb4193713e5ff0bf80a79ec180aef1cef5c641bd8a89b029338ddb6b6522c and record SHA256 c7762679268d6d27d816497e0044f31119aa38a9550ae25338bbfe24d2ecec2d are preserved with full bytes in the result revisionHistory.

Conditions fulfilled: media now distinguishes polling2s, renewal5s, fallbacklease15s and ticket30s; no 5-second hard-revoke promise. Final Accepted D01-r2 and D02 MB4-004-r4 were read and six handoff hashes verified. Finalization also spells out lower(email) normalization assigned by D02 and confines password-reset effects to authorized credential changes; self-service recovery is not added. The supervisor is not claimed to have read these final bytes before their creation. Owner exact-revision signature remains absent and is not required again for this delegated technical milestone.

The final policy does not claim runtime, browser, real IdP or provider evidence. Concrete external-system setup is a later operational input; absence of that setup does not leave D03 design blocked. D13/wire contracts/runtime tests and operational/live/cutover gates remain with consumers.

| Final predecessor artifact | SHA256 verified |
|---|---|
| prog/memory/decisions/0067-messagebox-tenant-isolation-design.md | 49072160d7b98619e37627b81dba8a28a9617501f7d4fcb2e2bdfce7dee1a110 |
| prog/memory/plans/0067-messagebox-v4/decision-records/tenant-isolation-design.md | 4ee9405e985d3f2d27a4fb291763f06aa26296f924cf5d3332831a6bfe644753 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-003.json | 398a02cc5ea3abde3fbe3f29b5984e9c3cf217faee214f3a048ca6300a226d2d |
| prog/memory/decisions/0067-messagebox-role-scope.md | 383bf5362f963bcecd4424a7a24ea6acb8ac69f8838d17a23530f8056cd87da0 |
| prog/memory/plans/0067-messagebox-v4/decision-records/role-scope.md | 0ceedf568586e599b30a2a9711d6d83713bb9c129900b90713c88078d708a29b |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-004.json | a580e1f097a01130f8483b323e9d6991bf48402ec6d8df0b27fcbd6d253746df |
