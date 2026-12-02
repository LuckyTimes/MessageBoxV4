# 0006. М08 — аккаунты, контракты и правила авторизации

- Status: Done — S01/S02a/S02b/S02c завершены; ADR 0017 Accepted; М08 закрыт 2026-11-01.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true только для завершения оставшихся S02b/S02c М08 по поручению «завершай целиком» от 2026-11-01. М09 не разрешён.
- Основание: описание запрошено ранее; 2026-11-01 владелец поручил взять М08 в работу, затем подтвердил работу согласно prog. Запущен и завершён S01.
- Roadmap: [0002, M08](0002-development-plan.md).
- Зависимости: M00 и M04 завершены по текущему status; ADR 0011/0012 Accepted.
- Связанные ADR: 0002, 0004, 0005, 0011, 0012; [0017 auth](../decisions/0017-accounts-auth.md) — Accepted.

## Goal

Подготовить основу аккаунтов и авторизации, на которую смогут опираться M09–M11: согласованный ADR безопасности, контракты входных/выходных данных и domain/application-правила аккаунта. Зафиксировать роли, обязательное имя при создании мастера, ограничения доступа, смену пароля и безопасное первичное создание администратора. Готовность М08 не означает работающий вход или готовую админку.

## Context

Источники требований: [ACC-01–03](../project.md#accounts), [VIS-03](../project.md#vis-03), [PRF-01](../project.md#prf-01), A01/A06/A07 и DEL-03. Ответственность модулей установлена ADR 0011, атомарность межмодульных изменений — ADR 0012.

В текущем scaffold есть contracts health/errors и инфраструктура API/БД; каталог apps/api/src/modules ещё отсутствует. Accounts владеет identity, login email, credentials, сессиями и состоянием доступа. Имя мастера принадлежит practitioners, а межмодульная координация — operations. Обязательное имя в запросе создания мастера не означает перенос профиля в accounts.

## Scope

Первоначальное поручение ограничивалось постановкой. Текущее поручение запускает S01: ADR 0017, этот план и memory/status.md; дополнительно строка М08 в roadmap для согласованного статуса (4 документа).

Будущая реализация М08 после отдельного поручения:
- memory/decisions/ — ADR auth с конкретными решениями и их обоснованием.
- packages/contracts/src/ — схемы запросов, ответов и ошибок аккаунтов/auth, экспорт через index.ts.
- apps/api/src/modules/accounts/domain/ — модель аккаунта, неизменяемые роли, правила состояния и необходимые порты.
- apps/api/src/modules/accounts/application/ — прикладные правила и публичные факты доступа без инфраструктурных адаптеров.
- memory/plans/0006-accounts-auth.md, memory/status.md и строка M08 в roadmap — план, результаты и статус.

Точные новые файлы и signatures определяются в документальном этапе S01 до реализации. Не создавать заранее пустые модули, универсальный RBAC или порты без конкретного потребителя.

## Требуемое поведение

1. Типы аккаунта: хозяин, мастер, администратор. Бизнес-роли хозяина/мастера взаимоисключающие и неизменяемые после создания, в том числе для администратора. Публичной регистрации нет.
2. Хозяина/мастера создаёт администратор. Создание мастера без непустого имени отклоняется. Согласовать передачу имени модулю practitioners без копии публичного профиля в accounts.
3. Вход — email и пароль. Первичный пароль задаёт администратор и передаёт вручную; пользователь меняет свой пароль. Администратор может менять login email и пароль в рамках ACC-02. Публичный контактный email не раскрывает login email.
4. Заблокированный или удалённый аккаунт не имеет доступа, включая ранее выданные сессии. Разблокировка не восстанавливает отменённые брони. Скрытие страницы мастера само по себе не блокирует аккаунт.
5. Выбор города при первом входе мастера ограничивает доступ к кабинету, бронированию и общему календарю по PRF-01; публикация страницы для этого не требуется. М08 описывает границу проверки, а не реализует профиль/город.
6. Удаление сохраняет identity и историю; повторное использование email создаёт новый аккаунт без переноса данных. Допуск к удалению зависит от будущих/идущих неотменённых броней, для хозяина — в его комнатах. Проверку чужих данных и последствия VIS-03 координирует operations через фасады; accounts не читает чужие таблицы.
7. DTO ответов не содержат паролей, хешей, session secrets или внутренних строк БД. Контракты фиксируют различие отсутствия аутентификации, запрета доступа и невалидного запроса; точные коды/формат согласуются с существующим errors.ts.

## Что должен определить ADR auth

- Способ хранения и проверки пароля, алгоритм/параметры и обоснование совместимости; политика пароля и нормализации/уникальности email. Не считать эти параметры уже выбранными.
- Модель сессии, срок жизни, отзыв/ротация, поведение при logout, смене пароля/email, блокировке и удалении; проверка актуального доступа.
- httpOnly secure cookies; атрибуты SameSite/Path и защита изменяющих запросов от CSRF. Токены не хранятся в localStorage.
- Как безопасно проверять cookies при существующем локальном HTTP и будущем HTTPS demo: явно разрешить этот вопрос до runtime-реализации, без молчаливого ослабления cookie policy.
- Защита попыток входа и безопасные ошибки/логи без credentials; конкретная политика требует фиксации, не произвольного предположения.
- Безопасная Docker/make-команда первичного администратора: ввод секрета без записи в репозиторий, аргументы команд и логи; поведение повторного/конкурентного запуска без перезаписи существующего администратора. Название цели и реализация относятся к M09.
- Логическое удаление, сохранность истории и уникальность email для доступных к повторному использованию адресов.
- Граница accounts/operations/practitioners и согласованность с ADR 0012; нельзя выдавать независимые проверки за атомарную блокировку/удаление.

## Constraints / Out of scope

- Только SSH taskstree-local, корень /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Перед работой проверить hostname/pwd и актуальные AGENTS.md. Все артефакты остаются внутри проекта на local; авторизация модели остаётся на VM.
- Playbook не применяется. Superpowers автоматически не вызываются. Делегирование этой постановкой не назначается.
- Код запускается только в Docker через существующие make-цели.
- Новые зависимости и публичные API требуют конкретного согласованного решения; подготовка описания не разрешает установку пакетов.
- M09: таблицы, миграции, password/session adapters, wiring и provisioning. M10/M11: работающие HTTP-сценарии и UI согласно roadmap. Они не запускаются в М08.
- Не реализовывать бронирования, полные block/delete lifecycle-сценарии, профили, город, recovery, email-рассылку, публичную регистрацию, оплату.
- Не менять существующие правила ролей/видимости, границы модулей и историю. Не создавать заглушки, разрешающие недоступные проверки.
- Без новых тестов по умолчанию: задача не является исправлением ошибки и не поручает тесты. Проверка lint/types не считается функциональной приёмкой входа.
- Без commit/push, изменения демо-данных, секретов и несвязанных файлов.

## Порядок дальнейшей работы

### S01. ADR и точная спецификация М08
После отдельного запуска владельцем:
1. Прочитать актуальные memory/status.md, ACC-01–03/VIS-03/PRF-01, ADR 0011/0012 и rules/workflow, architecture, contracts, backend, security, code-quality; database/versions — по затронутым решениям.
2. Подготовить Proposed ADR auth, проверить свободный номер ADR перед созданием.
3. В этом плане зафиксировать точные DTO, операции, ошибки, порты и поимённые файлы S02; разбить реализацию на независимо проверяемые milestones не более 10 файлов каждый.
4. Представить конкретные решения, API и возможные зависимости владельцу. Не переходить автоматически к коду.

Scope S01: новый ADR, этот план, memory/status.md и статус М08 в roadmap (4 документа; последнее добавлено для согласованности статуса).
Done when: все вопросы раздела ADR имеют явное решение или отмеченный блокер; есть точный scope и критерии S02; выполнен D ниже.

### S02. Контракты и domain/application
Запускается только после согласования результатов S01 и конкретного scope. Реализовать только правила М08; инфраструктурные адаптеры и рабочие endpoints остаются следующим пакетам. После выполнения одного согласованного milestone обновить память и остановиться.

Done when: выполнены критерии ниже и C/D; зафиксирован фактический результат, а не только намерение.

## Done when — М08 целиком

- ADR auth принят владельцем; конкретные механизмы, параметры и способ provisioning зафиксированы.
- Контракты отражают ACC-01–03: типы аккаунтов, обязательное имя мастера, вход/смену credentials и безопасные ответы; операции изменения бизнес-роли нет.
- Domain/application соблюдают неизменяемость роли и ограничения состояния без зависимости domain от NestJS/Drizzle/Zod/contracts.
- Границы профиля, города, удаления и истории документированы; нет чтения чужих таблиц или подмены будущих lifecycle-операций.
- make check и git diff --check успешны. A01/A06/A07 не объявляются пройденными до реализации соответствующих пользовательских сценариев.
- В roadmap и status отражён реальный результат; M09 не стартует автоматически.

## Проверки

D — документация:
`ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/plans/0006-accounts-auth.md'`

C — после будущих изменений кода:
`ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`

Для текущей постановки применяется D и сверка требований/ссылок; сборки, приложение и тесты не запускаются.

## Progress

- [x] Описание М08 подготовлено 2026-11-01.
- [x] S01 — ADR 0017 Proposed и точная спецификация; завершён 2026-11-01.
- [x] S02a — контракты; завершён 2026-11-01, check/D и API health успешны.
- [x] S02b — domain/401; check и diff-check успешны 2026-11-01.
- [x] S02c — application; итоговые check/D/targeted format-check успешны 2026-11-01.
- [x] М08 завершён в согласованном scope по поручению «завершай целиком»; M09 разрешается отдельным поручением.

## Decision log

- 2026-11-01: запрос ограничен описанием задачи. Технические решения auth не принимаются этим документом; активное исполнение не начинается.

## Outcome

М08 завершён целиком: ADR 0017 принят, contracts/domain/application реализованы, unauthorized mapping добавлен. Новый пароль 12–64 code points; make check, diff-check и targeted Prettier check успешны. М09 не запущен; persistence/session/HTTP runtime и A01/A06/A07 не заявляются готовыми.

## Результат S01 — точная спецификация

Дата: 2026-11-01. [ADR 0017](../decisions/0017-accounts-auth.md) принят владельцем с изменением нового пароля на 12–64 Unicode code points (LoginPassword/currentPassword — 1–64, без trim/normalization). Остальные решения и API согласованы; поручено начать работу. Новых зависимостей/пакетов/config в М08 не требуется.

### HTTP-контракты (схемы в М08; routes только М10/М11)

Все request objects strict: неизвестное поле, включая попытку передачи/изменения type вне create, отклоняется. UUID — z.uuid(); даты — ISO datetime UTC. Публичные routes приведены для согласования, в М08 не подключаются.

| Contract | Точный состав | Будущая операция |
|---|---|---|
| AccountType | owner / practitioner / admin | Тип аккаунта |
| AccountStatus | active / blocked / deleted | Состояние |
| AccountResponse | id: UUID, type: AccountType, email: нормализованный login email, status: AccountStatus | Только self/admin |
| CreateAccountRequest | discriminated union: {type: owner, email, password} либо {type: practitioner, email, password, name} | POST /api/v1/accounts; admin; 201 AccountResponse |
| AccountParams | {id: UUID} | Admin target; не позволяет выбрать actor |
| UpdateAccountCredentialsRequest | {email?: LoginEmail, password?: NewPassword}; хотя бы одно поле | PATCH /api/v1/accounts/:id/credentials; admin; 200 AccountResponse |
| CreateSessionRequest | {email: LoginEmail, password: LoginPassword} | POST /api/v1/auth/sessions; 201 SessionResponse + cookie |
| SessionResponse | {account: AccountResponse, expiresAt: ISO datetime} | Login/current session; без token/hash |
| ChangePasswordRequest | {currentPassword: LoginPassword, newPassword: NewPassword} | PUT /api/v1/accounts/me/password; 204 и очистка cookie |
| Без body contract | — | GET /api/v1/auth/sessions/current → 200 SessionResponse или 401 |
| Без body contract | — | DELETE /api/v1/auth/sessions/current → 204, в том числе если session уже отсутствует |

LoginEmail, NewPassword, LoginPassword и PractitionerName — локальные схемы accounts.ts; их параметры заданы ADR 0017. auth.ts переиспользует эти схемы в пределах одного contracts package. Password length считается в Unicode code points, не UTF-16 units. Email trim/lowercase до проверки; domain повторяет те же ограничения без импорта Zod/contracts. AccountResponse не содержит name/city: они принадлежат профилю. Login response не обещает разрешение на кабинет без выбранного города.

ApiError остаётся {error: {code, message, details?}}. Обязательные коды:
- 400 VALIDATION_ERROR — неверная структура HTTP-входа; zod-validation.pipe.ts в текущем API отсутствует, его реализация/ApiError mapping входят в М10.
- 422 ACCOUNT_EMAIL_INVALID / ACCOUNT_PASSWORD_INVALID / PRACTITIONER_NAME_REQUIRED / ACCOUNT_TYPE_INVALID / ACCOUNT_CREDENTIALS_INVALID / ACCOUNT_CREATION_INVALID — внутренние domain-инварианты; строки ошибок не содержат значения credentials.
- 401 INVALID_CREDENTIALS — одинаковый login отказ; SESSION_REQUIRED — отсутствующая/истёкшая/отозванная session.
- 403 ACCOUNT_ACCESS_DENIED — запрет действия для уже проверенного actor; REQUEST_ORIGIN_REJECTED — будущий CSRF middleware.
- 404 ACCOUNT_NOT_FOUND — admin target не найден.
- 409 EMAIL_IN_USE / ACCOUNT_CHANGED — конфликт адреса или устаревшая подготовка.
- 429 AUTH_RATE_LIMITED / AUTH_BUSY — будущая инфраструктурная защита входа.

Коды не означают создание всех error classes заранее: М08 реализует только реально используемые domain/application ошибки; HTTP adapter errors 400/429/CSRF — М09/М10. Для 401 DomainErrorKind получает unauthorized и единственное mapping HttpStatus.UNAUTHORIZED. Это дополнение, существующие kinds/ApiError не меняются.

### Domain/application — конкретные интерфейсы М08

Все snapshot/input/result ниже внутренние, не browser payload. Они не экспортируются из contracts и никогда не сериализуются в HTTP. Persistence/current actor берёт сервер; клиент не передаёт credentialRevision, state или результат проверки пароля.

- AccountSnapshot: readonly {id, type, email, passwordHash, credentialRevision, status}. Account.create({id, type, email, passwordHash}) задаёт revision=1/status=active и проверяет email/type/nonempty hash; Account.restore(snapshot) восстанавливает доверенные persistence-данные. Поля identity/type неизменяемы.
- Account.assertActive(): void; Account.assertType(allowedTypes): void. Типы разрешений — явный readonly список, без permission framework.
- Account.changeCredentials({email?, passwordHash?, expectedRevision}): void проверяет revision/непустое изменение, не допускает deleted, применяет изменения, увеличивает revision один раз. blocked target может изменить администратор, но это не разблокирует аккаунт. Метод не означает commit/отзыв sessions: это атомарная обязанность М09.
- Account не предоставляет публичных block/delete/unblock методов до реализации operations lifecycle; состояние для правил доступа может быть восстановлено из snapshot. Роль не имеет setter/change метода.
- LoginEmail.create(raw): LoginEmail с value; NewPassword.validate(raw): void; validatePractitionerName(raw): string — чистые проверки указанных выше правил. Raw password не хранится в entity или value object.
- PasswordHasher (abstract class, application port): hash(password: string): Promise<string>; verify(password: string, encodedHash: string | null): Promise<boolean>. null требует dummy verify и всегда false; повреждённый hash не превращается в успех. Порт используется двумя use cases ниже, инфраструктурный adapter — М09.
- PrepareLoginUseCase.execute({account: AccountSnapshot | null, password: string}): Promise<{accountId, email, expectedCredentialRevision}>. Проверить допустимую длину login password, выполнить verify; blocked/deleted/нет identity/неверный пароль дают INVALID_CREDENTIALS. Выход — проверенная подготовка, а не session или окончательный допуск.
- PreparePasswordChangeUseCase.execute({actor: AccountSnapshot, target: AccountSnapshot, currentPassword?: string, newPassword: string}): Promise<{accountId, expectedCredentialRevision, passwordHash}>. Сам пользователь обязан подтвердить currentPassword; другой target допустим только active admin, без проверки чужого старого пароля. Deleted target отклоняется. Для admin, меняющего собственный пароль через self-flow, currentPassword также обязателен. Проверка нового пароля и hash вне lock. Возврат не меняет entity/БД.
- AccountCreationPolicy.validate({actorType, actorStatus, type, name?}): {type: owner | practitioner, practitionerName?: string}. Только active admin, type admin запрещён; practitioner требует имя. Plain result для будущего operations, не создание аккаунта отдельно от профиля/holding.
- Фасад, repository, TransactionContext, sessions и Nest wiring не создаются как пустые заготовки. М09 добавляет их вместе с действительными adapter/consumers по ADR 0012; index.ts accounts появится с фасадом. М08 не экспортирует entity/hash через публичный модульный API.

### S02a. Контракты (5 файлов вместе с памятью)

Scope относительно prog/:
1. packages/contracts/src/accounts.ts — account schemas и поля валидации.
2. packages/contracts/src/auth.ts — session/password schemas.
3. packages/contracts/src/index.ts — exports двух ресурсов.
4. memory/plans/0006-accounts-auth.md — результат/Progress.
5. memory/status.md — текущий этап и следующий шаг.

Done when: схема create различает owner/practitioner и не принимает admin; имя мастера обязательно; нет role-edit DTO/credential secrets в ответах; существующие health/errors exports сохранены; C/D успешны. Проверка схем статическим чтением не объявляется выполненным runtime-тестом.

### S02b. Domain и 401 mapping (8 файлов вместе с памятью)

1. apps/api/src/modules/accounts/domain/account.entity.ts — Account и локальные types/snapshot.
2. apps/api/src/modules/accounts/domain/login-email.value-object.ts — email invariant.
3. apps/api/src/modules/accounts/domain/account-credentials.policy.ts — password/name validation.
4. apps/api/src/modules/accounts/domain/account.error.ts — ошибки, которые используют entity/policy/use cases.
5. apps/api/src/shared/domain/domain-error.ts — additive unauthorized kind.
6. apps/api/src/platform/http/domain-exception.filter.ts — mapping 401.
7. memory/plans/0006-accounts-auth.md.
8. memory/status.md.

Done when: role/id неизменяемы; active/deleted/revision checks явны; domain не импортирует framework/Zod/contracts; параметры проверок совпадают с S02a; существующие error mappings сохранены; C/D успешны.

### S02c. Application-подготовка (8 файлов вместе с памятью)

1. apps/api/src/modules/accounts/application/password-hasher.port.ts — только используемый crypto port.
2. apps/api/src/modules/accounts/application/prepare-login.use-case.ts — подготовка проверки login.
3. apps/api/src/modules/accounts/application/prepare-password-change.use-case.ts — self/admin правила и подготовка hash.
4. apps/api/src/modules/accounts/application/account-creation.policy.ts — admin/type/name.
5. apps/api/src/modules/accounts/domain/account.error.ts — только требуемые application ошибки, если ещё не добавлены.
6. memory/plans/0006-accounts-auth.md.
7. memory/status.md.
8. memory/plans/0002-development-plan.md — итог М08 только после выполнения и приёмки.

Use cases — plain injectable-by-constructor classes без Nest registration до М09. Они не принимают repository и не открывают transaction; их Prepared results требуют финальной повторной проверки под lock, как определено ADR 0017. Domain entity методы вызываются application/persistence composition следующего пакета, поэтому это специально порученный foundation, не объявленная рабочая авторизация.

Done when: self-flow не обходит текущий пароль, non-admin не меняет чужой, неактивный actor отвергается; login не раскрывает причины; passwordHash не попадает в contracts; C/D успешны. После каждого этапа остановка по workflow, если владелец явно не разрешил весь перечисленный объём. М09 не запускается.

### Приёмка S01

- Найдены и сверены ACC-01–03, PRF-01, ADR 0011/0012; архитектура не менялась.
- Native crypto API сверен с установленными types и официальными источниками; runtime/hash benchmarks не выполнялись.
- Подготовлены Proposed ADR, точные DTO/операции/ошибки и S02a–S02c с бюджетом 5/8/8 файлов.
- Найденные будущие зависимости: М09 обязан реализовать write-lock уже для auth; М11 обязан создавать holding/profile атомарно; HTTP IP не заменяет Secure-cookie режим.
- Ни один новый dependency/config/API/code file не создан. S01 не закрывает М08 и A01/A06/A07. Документальная проверка D и наличие обоих документов подтверждены; make check не запускался для документального этапа.

## Согласование и запуск S02a — 2026-11-01

Владелец: «пароль от 12 до 64 символов», «остальное согласовано», «начинай работу». ADR 0017/API приняты; выполнению назначен S02a по workflow. Помимо пяти файлов этапа обновляются ADR и строка roadmap для фиксации решения; code scope не расширен. Новых зависимостей, HTTP routes и тестов нет.

## Результат S02a — 2026-11-01

- Добавлены accounts.ts/auth.ts и exports. Строгие schemas: owner/practitioner create, обязательное имя, private account/session responses, credential update и password change; admin create/role edit отсутствуют.
- Новый пароль — 12–64 code points; ввод текущего/login — 1–64. Unicode проверяется isWellFormed; пароль не обрезается и не нормализуется. Email trim/lowercase; имя trim.
- Formatting: make sh (tools, RUN с -T), pnpm exec prettier для трёх изменённых contracts файлов. Никаких команд Node/pnpm на host.
- Первый make check: types успешны, lint отклонил string spread в трёх подсчётах. Заменён на Array.from для согласованного подсчёта code points; lint policy не менялась. Повторный make -C prog SHELL=/bin/sh check и git -C prog diff --check успешны.
- make -C prog SHELL=/bin/sh restart s=api успешен. Немедленный health после restart: connection reset; повтор с retry-all-errors дал HTTP 200 и status=ok. Это health существующего runtime, не проверка auth endpoints: в S02a они не добавляются.
- Новые тесты не писались/не запускались согласно prog; проверка схем — статическое чтение + typecheck/lint. Границы пароля в runtime отдельно не тестировались.
- Завершён один milestone S02a по workflow. S02b/S02c не запущены; М08 не закрыт, М09 не начат. Commit/push не выполнялись.

## Разрешение завершить М08 — 2026-11-01

Владелец поручил «завершай целиком», подтвердил работу по ТЗ prog и «отлично делай». S02b и S02c выполняются последовательно в этой сессии без дополнительного согласования. Scope кода сохраняется поимённым; добавлен внутренний код ACCOUNT_CREDENTIALS_INVALID для отклонения пустого изменения credentials. Правила продукта не меняются.

## Результат S02b — 2026-11-01

Account entity/Email/credentials policy/domain errors реализованы, добавлен unauthorized → 401 без изменения прежних mappings. make check: types успешны; на первых двух lint-попытках исправлены regex escapes/optional chain и вынесена проверка revision из changeCredentials для соблюдения complexity ≤10. Третья проверка check и diff-check успешны; lint policy не изменялась. S02c продолжается по явному поручению владельца завершить М08.

## Результат S02c и закрытие М08 — 2026-11-01

- Реализованы PasswordHasher port, PrepareLoginUseCase, PreparePasswordChangeUseCase и AccountCreationPolicy. Порт потребляется use cases; адаптер/DI/repositories/transactions остаются М09 согласно утверждённой границе.
- Login: malformed password и неизвестный/blocked/deleted/неверный пароль дают INVALID_CREDENTIALS; для отсутствующей/недоступной identity передаётся null hash по договору dummy verification. Даже некорректный true от port не разрешает вход без active identity.
- Self password change требует currentPassword, включая admin-self; другой target разрешён только active admin; deleted target запрещён, blocked target не разблокируется. Подготовка hash не изменяет account и не создаёт session. Финальная повторная авторизация/revision/revoke обязательны в М09.
- AccountCreationPolicy проверяет active admin, запрещает type admin в обычном create и требует имя мастера; owner name отклоняется ACCOUNT_CREATION_INVALID. Этот внутренний код добавлен в спецификацию; публичный request по-прежнему strict.
- Статически сверены отсутствие role setter/role-edit DTO, сохранение id/type/status при credentials update, проверка revision до изменения состояния, копирование snapshot, отсутствие raw password в entity/HTTP response, разделение domain и framework. Domain и contracts считают Unicode code points; shape/version boundary не ослаблены.
- Проверки: make -C prog SHELL=/bin/sh check (contracts/API/web types + lint) успешен; перед успешным запуском исправлено одно замечание prefer-optional-chain в PrepareLoginUseCase. git -C prog diff --check успешен.
- Форматирование всех 13 файлов кода М08 проверено pnpm exec prettier с явными путями внутри tools через make sh; результат All matched files use Prettier code style. Конфигурации линтера, зависимости и lockfile не менялись.
- Новые тесты не писались и не запускались согласно prog/утверждённому плану. Проверки логики — статическая сверка; runtime/конкурентность/hashing/provisioning/session/CSRF ещё не проверены и не объявлены реализованными. Рабочие endpoints/UI появятся в следующих пакетах.
- М08 Done, roadmap/status обновлены. Commit/push не выполнялись. Следующий пакет М09 самостоятельно не запускается.
