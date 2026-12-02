# 0017. Авторизация, credentials и история аккаунтов

- Status: Accepted
- Date: 2026-11-01
- Supersedes: —
- Task: [М08 / 0006 S01](../plans/0006-accounts-auth.md).
- Related: ADR 0005, 0011, 0012; ACC-01–03, VIS-03, PRF-01.
- Approval: 2026-11-01 владелец уточнил «пароль от 12 до 64 символов», затем подтвердил «остальное согласовано» и «начинай работу». ADR/API приняты с этим изменением; начат S02a.
- Реализация: М08 — contracts/domain/application; persistence/adapters/provisioning — М09; HTTP/UI — М10/М11.

## Context

Сессии должны прекращать доступ сразу после блокировки/удаления или смены credentials. Авторизация не должна раскрывать пароли и login email публично. Accounts владеет identity, practitioners — именем/городом, operations — атомарными межмодульными действиями. ADR 0012 уже требует общий transaction lock и повторную проверку credential revision при login.

Существующий DomainError имеет только validation/not_found/conflict/forbidden. Для 401 нужно явное расширение kind и HTTP mapping. Contracts errors.ts уже задаёт совместимый общий ApiError, его формат сохраняется. В установленном @types/node доступны async crypto.argon2 и scrypt; новый npm-пакет для хеширования не предлагается.

## Decision — принято владельцем

### 1. Identity, роли и поля

- AccountType = owner | practitioner | admin. Тип задаётся при создании и не меняется; публичный create допускает только owner/practitioner. Admin создаётся отдельным provisioning path.
- AccountStatus = active | blocked | deleted. Deleted — терминальное состояние, данные identity сохраняются. Blocked email остаётся занятым; только deleted освобождает адрес для новой identity.
- Login email: trim, ASCII-адрес, максимум 254 символа, весь адрес приводится к lowercase; проверка формы согласована с текущим z.email(). Это продуктовая политика сравнения, не утверждение о регистронезависимости всех почтовых систем. Не применять Gmail-specific правила точек/plus. Хранить нормализованный адрес; уникальность в М09 — partial unique index для status != deleted.
- Имя мастера: trim, 1–200 Unicode code points. Create practitioner требует name; owner не принимает поле name. Имя сохраняет practitioners, а не accounts.
- Login email/статус доступны только самому аккаунту и администратору, не в публичном каталоге. Contact email остаётся независимым.
- credentialRevision — положительное целое с начальным значением 1; изменение пароля/email увеличивает его. Смена роли отсутствует даже в admin DTO. Строгие схемы отвергают неизвестные поля вместо молчаливого игнорирования role.

### 2. Пароль

Предлагается native async Node crypto.argon2("argon2id") с memory=19456 KiB, passes=2, parallelism=1, tagLength=32; random salt 16 bytes на каждое хеширование. Параметры соответствуют одному из вариантов OWASP [S1]; API присутствует в официальной документации Node [S2] и установленных типах. Это не выполненная runtime-проверка: адаптер и измерение времени на Docker runtime входят в М09, молчаливого fallback нет.

Хранить версионированную строку формата argon2id с параметрами, salt и hash; парсер принимает только поддерживаемый формат/пределы и не исполняет произвольные параметры из повреждённой записи. Сравнение вычисленных bytes одинаковой длины — timingSafeEqual. Пароли не шифруются обратимо; raw password живёт только в памяти на время обработки и не входит в DTO ответа/логи/URL.

Новый пароль: 12–64 Unicode code points, корректная Unicode-строка без unpaired surrogates; пробелы и Unicode разрешены. Никаких trim, normalization, автоматической обрезки или требований к регистрам/цифрам. Login/currentPassword: 1–64 code points, та же проверка Unicode, чтобы правила создания не подменяли проверку существующего пароля. Размеры заданы владельцем 2026-11-01; минимум 12 отличается от рекомендации [S3] для входа без MFA. Это проектная политика, не заявление о полной NIST-сертификации. Внешняя проверка утечек и новые зависимости не включены.

Собственная смена пароля требует currentPassword и newPassword. После успеха отзываются все сессии, включая текущую; UI предлагает войти заново. Admin reset не требует старого пароля целевого аккаунта, но требует актуального admin-доступа и также отзывает все его сессии. Новый пароль может совпадать со старым: неподтверждённый запрет не добавляется.

### 3. Session

- Opaque token: 32 random bytes, base64url. В БД accounts хранить SHA-256 digest токена, accountId, credentialRevision, createdAt, lastSeenAt, expiresAt, revokedAt. Raw token только в Set-Cookie, не в JSON.
- Абсолютный срок — 8 часов; inactivity timeout — 30 минут, без remember-me и без refresh token/JWT. Эти сроки — предлагаемая настройка продукта.
- На каждом приватном запросе проверять токен, оба срока, revokedAt, актуальный статус аккаунта и совпадение credentialRevision. Администратор проходит такую же проверку.
- Login каждый раз выдаёт новый токен. Если в браузере была валидная текущая сессия, она отзывается при замене; другие устройства допускаются до logout/revocation/expiry.
- Logout отзывает текущую сессию и очищает cookie; отсутствие валидной сессии также даёт 204. Изменение пароля/email, block и delete отзывают все сессии в одной транзакции с изменением аккаунта. Unblock не оживляет старые сессии.
- Условия активности: now < expiresAt и now < lastSeenAt + 30 minutes. В М09 время определяется на сервере после ожидания lock; lastSeenAt обновляется только после успешной проверки, не реанимирует истёкшую сессию.
- Cookie: __Host-takeroom-session; HttpOnly; Secure; SameSite=Lax; Path=/; без Domain; Max-Age=28800. Очистка с теми же атрибутами и Max-Age=0. Серверные сроки остаются обязательными. Основания — [S4], [S5].

### 4. HTTP, Origin и CSRF

Все изменяющие browser API требуют X-TakeRoom-Request: 1 и точный Origin из единственного настроенного APP_ORIGIN; отсутствующий/null/чужой Origin отклоняется. Для запросов с JSON — только application/json; logout/DELETE могут быть без тела, но не без заголовка и Origin. GET/HEAD не меняют бизнес-данные. Это стратегия custom-header + strict same-origin, описанная в [S6]; заголовок не является секретом. Она распространяется и на login/logout, не только на уже аутентифицированные запросы.

CORS закрыт; wildcard/отражение Origin и разрешение произвольных subdomains не допускаются. APP_ORIGIN поступает из валидируемого config, а не из Host/X-Forwarded-Host запроса. Ошибка CSRF — 403 REQUEST_ORIGIN_REJECTED. Формы/multipart для будущих media требуют той же защиты; исключение по Content-Type не снимает Origin/custom-header.

Для login, session, password и admin account responses — Cache-Control: no-store. Не логировать Cookie/Set-Cookie, пароли, токены, полные payload и credential hashes.

Secure не выключается ради HTTP: локальный браузерный smoke М10 выполняется на http://localhost:8080 на local (исключение localhost браузера по [S5]) с соответствующим APP_ORIGIN и same-origin /api proxy. Поддержку __Host-cookie надо подтвердить используемым Chromium. Доступ по LAN-IP через HTTP не является поддерживаемым auth-режимом. Удалённая проверка — через отдельный HTTPS demo origin; смена URL требует обновления APP_ORIGIN и перезапуска. Если localhost smoke не проходит, это блокер до подготовки HTTPS, а не разрешение отключить Secure. В S01 туннель/HTTPS/config не меняются.

### 5. Защита login и гонок credentials

Предлагаемые ограничения М09/М10: максимум 10 попыток за 15 минут на нормализованный email и 100 за 15 минут на доверенный client IP; считать попытки до хеширования независимо от существования аккаунта, фиксированное окно; возврат 429 AUTH_RATE_LIMITED и Retry-After до окончания окна. Счётчики — persistent accounts storage с атомарным резервированием попытки; хранить digest ключа, истёкшие окна чистить без сброса демо. Это проектные лимиты; они требуют smoke и не являются подтверждённым SLA.

IP берётся из socket; forwarded headers принимаются только через отдельно проверенную доверенную proxy-цепочку. Не включать trust proxy=true для любого источника. Пока цепочка не проверена, общий proxy IP может ограничивать всех пользователей — это явная runtime-зависимость, не основание доверять произвольному X-Forwarded-For.

Неверный пароль, неизвестный email, blocked/deleted на login дают одинаковый 401 INVALID_CREDENTIALS. Для отсутствующей/недоступной identity выполнить dummy verify с теми же параметрами, не раскрывать причину и не обещать строгого равенства сетевых таймингов. Конкурентное число hash jobs ограничить двумя на API process без неограниченной очереди; при занятости вернуть 429 AUTH_BUSY. Это ограничение ресурса адаптера, не глобальная статическая переменная.

Login: прочитать snapshot для проверки hash вне lock → verify → короткая транзакция ADR 0012 → перечитать account, email, revision и статус → создать session только при совпадении. При смене revision вернуть INVALID_CREDENTIALS и запросить новый login; не повторять hashing под lock.

Change/reset: проверить права и подготовить hash вне lock → под lock перечитать actor session/state и target revision → применить hash/email и revoke sessions атомарно. При устаревшей подготовке — 409 ACCOUNT_CHANGED, без частичной записи. lastSeen/logout/session creation/revocation используют тот же accounts protocol; protected business write повторно авторизует actor внутри своей транзакции. Предварительный HTTP guard не заменяет эту проверку.

### 6. Удаление, профиль и границы

Логическое delete сохраняет id и audit identity, не переносит данные при email reuse. Block/delete уже потребуют operations + rentals/associations и VIS-03; в М08 нет публичных endpoints этих действий и нет предположения «броней ещё нет, значит можно удалить».

Создание owner+holding и practitioner+profile(name) — одна операция operations под общим lock согласно ADR 0012. До появления соответствующих модулей admin create нельзя публиковать с потерей обязательного объекта. Это зависимость будущего М11, не поручение расширить М08.

Выбор города проверяется через practitioners при входе в предметные сценарии (кабинет/бронь/календарь). Login, logout, смена своего пароля и ввод города остаются доступны активному мастеру без города; публикация не является условием доступа. AccountResponse не дублирует city/profile state.

### 7. Первый администратор

Предлагаемая цель М09: make -C prog SHELL=/bin/sh admin-provision, через Docker tools и интерактивный TTY. Ввод email и двух совпадающих паролей; пароль не echo, не аргумент, не env, не файл и не лог. Прерванный/не-TTY ввод завершается без записи; exit/signal восстанавливает режим терминала.

Hash готовится до lock. Внутри общей транзакции проверить отсутствие ЛЮБОЙ ранее созданной admin identity, включая blocked/deleted, затем create admin с revision=1. При повторном запуске — ADMIN_ALREADY_PROVISIONED, без смены существующих данных; конкурентно допускается один победитель. Эта команда не создаёт бизнес-аккаунты без holding/profile и не служит обходом восстановления пароля.

М09 проверяет создание на принадлежащих проверке данных, повтор и отсутствие утечки секретов; реальные credentials владелец вводит сам. Секреты в текущей задаче не запрашиваются.

## Alternatives considered

- JWT как самостоятельное доказательство доступа: требует отдельного отзыва/проверки статуса, не упрощает нужную немедленную блокировку.
- Сторонний auth-framework/native npm addon: не требуется для выбранных функций; новые зависимости не предлагаются.
- Scrypt Node (N=131072, r=8, p=1) — документированный вариант [S1/S2], но native Argon2id уже есть в установленном API; выбран Argon2id, без автоматического fallback.
- Secure=false на LAN HTTP: противоречит rules/security; не выбран.
- Имя/город внутри accounts или независимое создание профиля после account commit: противоречит ADR 0011/0012.

## Consequences и приёмка

М08 поставляет правила и схемы, не работающий вход. М09 должен реализовать transaction port до первой auth-записи: ждать М29 и временно писать без lock нельзя. Точные файлы инфраструктуры определяются его отдельным ExecPlan. М10 должен проверить cookie/CSRF/proxy и uniform errors. М11 — атомарность создания обязательных holding/profile; М35 — полные block/delete effects.

S01 не запускает код, миграции, нагрузочные/браузерные проверки и не принимает A01/A06/A07. Код М08 — по [S02a–S02c](../plans/0006-accounts-auth.md). ADR и перечисленный API приняты владельцем 2026-11-01; запущен S02a, дальнейшие этапы идут по workflow. Все runtime-утверждения выше — требования к реализации, не результаты эксперимента.

## Sources — проверены 2026-11-01

- S1: [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) — Argon2id и альтернативы.
- S2: [Node.js crypto](https://nodejs.org/api/crypto.html#cryptoargon2algorithm-parameters-callback) — native async API; локально сверены apps/api/node_modules/@types/node/crypto.d.ts. Наличие types не подтверждает измеренную производительность.
- S3: [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) — длина, ошибки, throttling.
- S4: [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) — cookie/expiry/revocation.
- S5: [MDN Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) — Secure, localhost и __Host.
- S6: [OWASP CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#employing-custom-request-headers-for-ajaxapi) — custom header/CORS strategy.
