# 0007. М09 — persistence аккаунтов, сессии и первый администратор

- Status: Done — S01–S08 завершены, итоговый probe 45/45 и CLI PTY 5/5 PASS.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true — владелец разрешил завершить весь М09 без остановок 2026-11-01; М10 не входит.
- Roadmap: [0002, M09](0002-development-plan.md).
- Depends on: M08 — Done; ADR [0012](../decisions/0012-booking-transactions.md) и [0017](../decisions/0017-accounts-auth.md) — Accepted.
- S01 конкретизировал четыре исходных вопроса; актуальные решения, scope и команды находятся в разделе «S01 — результат уточнения 2026-11-01».
- 2026-11-01 владелец поручил начать задачу. Выполнен S01; кодовые этапы S02–S08 не запускались.

## Goal

Дать backend работающие адаптеры хранения аккаунтов и сессий, хеширования паролей и атомарного изменения credentials, а оператору — безопасную Docker-команду однократного создания первого администратора. М10 сможет подключить HTTP/UI к этой основе без временного хранения в памяти или записи без общего lock.

## Scope

S01 изменяет этот план и `memory/status.md`. Все следующие пути относительны `prog/`; будущие изменения перечислены по milestones и требуют запуска владельцем. Общие `memory/status.md` и roadmap сейчас синхронизирует координатор.

Будущая реализация охватывает `apps/api/src/modules/accounts/`, минимальный технический transaction port и PostgreSQL adapter, generated migrations, composition root и CLI provisioning через Make. Публичные auth routes и web не входят в М09.

## Constraints

- Все действия только через `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell-инструмент: `/bin/sh`, `login=false`. Никаких проектных файлов, копий, проверок или временных материалов на VM. Tooling только в Docker через Make с `SHELL=/bin/sh`.
- Следовать `AGENTS.md`, `rules/workflow.md`, `rules/architecture.md`, `rules/backend.md`, `rules/database.md`, `rules/security.md`; при кодировании также `rules/code-quality.md`, для Docker/проверок — соответствующим правилам. Playbook не применяется.
- ADR 0017 уже принят: Argon2id без новой зависимости и fallback; новые пароли 12–64 Unicode code points; нормализованный login email и partial unique index для не-deleted аккаунтов.
- Общая транзакция ADR 0012: READ COMMITTED, advisory lock (1413565253, 1) первым предметным gate; hashing вне lock, повторная проверка статуса/revision и actor-доступа после ожидания. Репозитории не уходят на pool вне transaction context.
- Raw password/token, hashes, cookies и connection strings не попадают в вывод, файлы отчёта, URL или логи. Реальные credentials вводит владелец самостоятельно.
- Не добавлять зависимости, config/API или менять принятые архитектурные решения без соответствующего согласования. Новые таблицы — через generated migration, SQL не править вручную.
- Один milestone за запуск; ≤10 изменяемых файлов с учётом плана/status. Никаких commit/push, сброса демо или изменения чужих данных. Новые тесты не авторизованы этим описанием.
- Block/delete бизнес-аккаунтов не открывать до полного lifecycle. Наличие adapter не закрывает A01/A06/A07.

## Out of scope

HTTP controllers, cookie/CSRF/proxy и login UI — М10; admin accounts UI/API и создание owner+holding/practitioner+profile — М11 с предметными зависимостями. Логическое удаление/блокировка и их межмодульные последствия — М35–М37. Public registration, recovery, email sending, JWT, универсальный RBAC и новые роли исключены.

## Context for a new agent

М08 завершён. Уже существуют `domain/account.entity.ts`, `domain/account-credentials.policy.ts`, `domain/account.error.ts`, `domain/login-email.value-object.ts`, `application/password-hasher.port.ts`, `application/prepare-login.use-case.ts`, `application/prepare-password-change.use-case.ts`, `application/account-creation.policy.ts` внутри accounts. Prepare-use-cases не выполняют commit: это обязательство М09.

`apps/api/src/platform/database/database.ts` и `database.module.ts` предоставляют инфраструктуру БД. `apps/api/drizzle.config.ts` уже сканирует `modules/*/infrastructure/persistence/*.table.ts` и пишет миграции в `apps/api/drizzle/`; каталог миграций на момент описания отсутствует. Цели `db-generate`, `db-migrate`, `check`, `restart` существуют; `admin-provision` пока отсутствует.

Канонические требования: [ACC-01–03](../project.md#accounts), [VIS-03](../project.md#vis-03), DEL-03 и ADR 0017, включая login throttling, two-job hash limit, dummy verification и отзыв сессий. Принятый ADR важнее устаревших общих примеров правил, не учитывающих М08.

## Acceptance (observable)

- После миграции сохраняются identity, credential revision, sessions и rate-limit windows; restart не теряет данные.
- Дубликат активного/blocked email отклоняется; deleted identity сохраняется, а адрес может принадлежать новой identity без переноса истории.
- Session хранит только digest токена; absolute 8h / idle 30m проверяются вместе со статусом, revision и revokedAt. Истёкшая сессия не возобновляется lastSeen.
- Login issuance и credentials commit повторно проверяют актуальность под lock; конфликт не оставляет частичной записи. Change/reset отзывает все сессии атомарно.
- Argon2id проходит проверку в фактическом Docker runtime; неверный/отсутствующий hash не раскрывает существование аккаунта; максимум две hash jobs, без бесконечной очереди.
- Provisioning создаёт ровно одну admin identity, включая конкурентный запуск. Повтор при ранее существовавшем blocked/deleted admin также отклоняется без изменения данных; не-TTY/прерывание/несовпадение паролей не создают запись.

## Исходные Questions / readiness gate (конкретизированы в результате S01 ниже)

1. **Точный transaction context API.** ADR 0012 определяет алгоритм, но в М08 нет рабочего BusinessUnitOfWork. В S01 согласовать конкретные signatures, передачу context и размещение runtime providers; не вводить альтернативный lock или временные independent transactions.
2. **Безопасный provisioning smoke.** Уточнить принадлежащую проверке БД/данные и способ передачи её конфигурации в Docker. Нельзя удалить реальную admin identity ради повторного теста или считать проверку повторного запуска разрешением на reset демо. Если нужны новые env — включить `env.schema.ts`, `.env.example`, `compose.yaml` и при необходимости runtime compose в отдельный этап с пересчитанным бюджетом.
3. **Проверка адаптеров до HTTP.** Согласовать конкретную Make-цель и сценарий локального Docker smoke либо отдельное разрешение на targeted tests. Существующий `make test` не доказывает М09. До этого функциональная приёмка адаптеров частично не определена.
4. **Клиентский IP и transport errors.** Persistent счётчики и reserve выполняются здесь; доверенная proxy-цепочка, 429/Retry-After и cookie/CSRF проверяются М10. Зафиксировать внутренний результат busy/rate-limited без преждевременного изменения HTTP mapping.

Эти вопросы не отменяют уже принятые параметры ADR 0017. S01 закрывает конкретизацию scope и проверки; кодовые S02–S08 не начинают до утверждения уточнённого плана. Недостающая Make-цель не заменяется запуском Node на host.

## Milestones

Ниже — предложенные точные пути, не утверждённые signatures. Если S01 меняет пути, сначала обновить план. Для каждого этапа дополнительно меняются этот ExecPlan и `memory/status.md` (2 файла); они уже включены в итог. Не создавать заготовки без потребителя.

### S01. Уточнить transaction, provisioning и проверки

Changes: этот план, `memory/status.md` — 2 файла. Если требуется новое архитектурное решение, добавить отдельный ADR с заранее выбранным свободным номером и пересчитать бюджет до 3.
Steps: сверить ADR 0012/0017 с текущим кодом; закрыть четыре вопроса; утвердить scopes и точные команды smoke, входные данные и cleanup только своих записей. Имена новых файлов в следующих этапах подтвердить до кодирования.
Done when: вопросы имеют явные решения или блокеры; нет неоговорённых env/API/dependencies; D успешен. Пока остаётся блокер, статус описания частичный.

### S02. Общий transaction context

Changes: `apps/api/src/shared/business-unit-of-work.ts`, `apps/api/src/platform/database/postgres-business-unit-of-work.ts`, `apps/api/src/platform/database/database.module.ts` + 2 памяти = 5 файлов.
Steps: реализовать порт и context без ORM в предметных слоях; adapter использует один connection/transaction и фиксированный lock; обеспечить rollback и закрытие context.
Done when: C/D; согласованный S01 smoke показывает commit/rollback, освобождение lock и актуальное чтение после ожидания. A21 не закрывается: бронирования отсутствуют.

### S03. Accounts tables и миграция

Changes: `apps/api/src/modules/accounts/infrastructure/persistence/account.table.ts`, `session.table.ts`, `auth-attempt.table.ts` в том же каталоге; generated migration outputs `apps/api/drizzle/` (резерв 3 файла) + 2 памяти = до 8.
Steps: определить accounts schema, timestamps/indexes, partial email uniqueness, session digests/revisions, persistent windows; G; просмотреть точные generated пути и записать их сюда до применения; M.
Done when: C/D/G/M; схема соответствует ADR; generated metadata не правилась вручную. Если генератор создаёт более 3 файлов — пересчитать и разделить этап до превышения 10.

### S04. Persistence adapters

Changes: `apps/api/src/modules/accounts/application/account-store.port.ts`, `session-store.port.ts`, `auth-attempt-store.port.ts` в том же каталоге; `apps/api/src/modules/accounts/infrastructure/persistence/drizzle-account.repository.ts`, `account.mapper.ts`, `drizzle-session.repository.ts`, `drizzle-auth-attempt.repository.ts` + 2 памяти = 9.
Steps: маппинг rows↔domain; операции через context S02; атомарное резервирование login attempts и очистка истёкших окон без сброса данных.
Done when: C/D; согласованный smoke подтверждает uniqueness, сохранение ссылочной identity, digest-only sessions и persistent лимиты 10/email + 100/IP за 15 минут. Нет cross-schema joins или утечки DB rows.

### S05. Пароль и токен

Changes: `apps/api/src/modules/accounts/infrastructure/argon2-password-hasher.ts`, `application/session-token.port.ts`, `infrastructure/crypto-session-token.ts` + 2 памяти = 5.
Steps: реализовать принятый формат/пределы Argon2id, dummy verify, two-job limit; token 32 random bytes/base64url и SHA-256 digest; проверить установленные runtime/types, без fallback.
Done when: C/D; Docker smoke проверяет правильный/неверный пароль, неподдерживаемую запись, Unicode policy, разные salts, resource limit и token digest; записать время без выдуманного SLA и без секретов.

### S06. Auth commit и session operations

Changes: `apps/api/src/modules/accounts/application/login.use-case.ts`, `validate-session.use-case.ts`, `logout.use-case.ts`, `change-password.use-case.ts`, `change-login-email.use-case.ts`, `accounts.facade.ts` + 2 памяти = 8.
Steps: подготовка hashing вне lock; повторная проверка actor/target/revision под lock; выдача, validation/lastSeen, отзыв и expiry; reuse preparation М08. Admin reset использует тот же протокол, не отдельный bypass.
Done when: C/D; smoke показывает отказ stale revision, атомарный revoke при password/email change, обе границы времени и невозможность оживить revoked/expired session. HTTP/UI A01 ещё не пройдены.

### S07. Wiring и безопасная команда первого admin

Changes: `apps/api/src/modules/accounts/accounts.module.ts`, `index.ts`, `application/provision-admin.use-case.ts`, `presentation/admin-provision.cli.ts`, `apps/api/src/app.module.ts`, `apps/api/package.json`, `Makefile` + 2 памяти = 9.
Steps: связать adapters/ports; добавить `admin-provision` с Docker TTY и скрытым вводом двух паролей; восстановление terminal state при exit/signal; hash до lock, проверка любой прежней admin identity внутри lock.
Done when: C/D; P на согласованных данных создаёт одну identity; повтор возвращает ADMIN_ALREADY_PROVISIONED; concurrent/abort/non-TTY проверки не оставляют частичной записи и секретов. Если для команды нужны compose/env правки, выделить согласованный этап до реализации.

### S08. Приёмка пакета

Changes: этот план, `memory/status.md`, `memory/plans/0002-development-plan.md` — 3 файла.
Steps: выполнить согласованные S01 проверки, сверить отсутствие утечек и сохранение данных после согласованного restart; записать реальные результаты/ограничения.
Done when: все Acceptance подтверждены, C/D успешны; прогресс М09 отражает факты. М10 не стартует автоматически; A01/A06/A07 не помечены полностью принятыми.

## Done when

Описание готово к реализации после закрытия Questions и утверждения S01. Пакет М09 готов только после S02–S08, успешных миграций, проверок адаптеров и однократного provisioning на согласованных данных. Создание этого Draft не считается ни запуском, ни завершением М09.

Обозначения будущих команд (не запускались при подготовке):

- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'` — lint/typecheck успешны.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'` — нет whitespace errors; новые untracked документы дополнительно проверять через `git diff --no-index --check /dev/null <path>`.
- G: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=accounts_auth'` — миграция с проверенными generated файлами.
- M: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-migrate'` — миграция применена к согласованной БД без потери данных.
- P: `ssh taskstree-local -t 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh admin-provision'` — только после реализации цели; интерактивно, без секретов в аргументах.
- Runtime/dev restart выбирать по фактическому работающему стеку: существующие `make -C prog SHELL=/bin/sh restart s=api` или `demo-build`/`demo-up` через тот же SSH. Не считать restart старого image проверкой нового кода.

## Progress

- [x] S01 — уточнение описания и gates; предложение передано владельцу для утверждения.
- [x] S02 — transaction context; C/D и Docker probe 8/8 PASS.
- [x] S03 — tables/migration; check и migration probe 5/5 PASS.
- [x] S04a — accounts/session persistence; check и storage probe 8/8 PASS.
- [x] S04b — persistent login-attempt limits; check и полный persistence probe 15/15 PASS.
- [x] S05 — password/token adapters; check, crypto 7/7, runtime crypto 6/6 PASS.
- [x] S06 — auth operations; operations probe 13/13 PASS.
- [x] S07 — wiring/provisioning; provision 5/5 и реальные CLI PTY 5/5 PASS.
- [x] S08 — итоговая приёмка; all 45/45 PASS, process restart проверен.

## Surprises & discoveries

- 2026-11-01: в М08 есть preparation, но нет persistence/session runtime; `admin-provision` ещё отсутствует. М09 обязан реализовать общий transaction protocol, не ждать М29.

## Decision log

- 2026-11-01: оформлен только Draft по поручению владельца; нерешённые вопросы сохранены в описании, новые решения не приняты.

## Outcome & retrospective

S01 завершён: конкретизированы transaction API, данные, probes и команды. Реализация S02–S08 не запускалась; результаты runtime-приёмки отсутствуют.

## S01 — результат уточнения 2026-11-01

Этот раздел заменяет предварительные ответы Questions / readiness gate и уточняет Changes/Done when этапов выше. S01 выполнен как проектирование; код, команды ниже и проверки runtime ещё не выполнены. Уточнённый план представлен владельцу для утверждения перед S02. Нового архитектурного решения не вводится: используются ADR 0012/0017 и существующий подход постоянных Docker probes из scripts/.

### 1. Transaction port и wiring

- В `shared/business-unit-of-work.ts`: opaque `TransactionContext`, его write-capability `WriteContext` и abstract class `BusinessUnitOfWork` с `run<T>(work: (context: WriteContext) => Promise<T>): Promise<T>` и `read<T>(work: (context: TransactionContext) => Promise<T>): Promise<T>`.
- `run`: READ COMMITTED, первым предметным SQL получает `pg_advisory_xact_lock(1413565253, 1)`, только затем выдаёт context callback. `read`: короткий READ ONLY REPEATABLE READ, без advisory lock; нужен уже для account snapshot до hashing. Оба завершаются до возврата результата; исключение откатывает транзакцию.
- Postgres adapter хранит registry context → transaction в собственном экземпляре. Infrastructure получает tx через `resolveRead(context)` / `resolveWrite(context)`; resolver проверяет принадлежность, открытость и write-capability. Завершённый, чужой, поддельный context и read-context при записи отклоняются. Никакого pool fallback.
- DatabaseModule создаёт один PostgresBusinessUnitOfWork, экспортирует его для infrastructure и связывает BusinessUnitOfWork через useExisting. Application использует только abstract port; repositories получают явный context. Не передавать Drizzle в application.
- Accounts use cases открывают транзакцию только на верхнем уровне. Методы фасада для будущих operations принимают существующий WriteContext и не открывают вложенную транзакцию. Публичный facade — abstract class; реализация отдельная, wiring через useExisting.
- Время снимается серверным AuthClock после ожидания lock. Порт `now(): Date` и production adapter SystemAuthClock добавляются в S05; подстановка часов допускается только при прямом создании объектов probe, не через env/HTTP.
- Локально проверены installed Drizzle declarations: `NodePgSession.transaction(callback, config)`, `NodePgTransaction` и `NodePgDatabase`; runtime не проверен. Type alias adapter выводится из установленного Database, без any и приведения через unknown.

### 2. Данные и provisioning

- Проверки работают в отдельных БД внутри существующего PostgreSQL TakeRoom, без нового контейнера, sandbox или Compose service. Имя каждой БД создаётся runner из фиксированного префикса `takeroom_m09_probe_` и случайного UUID; совпадение с уже существующим именем — отказ, не очистка.
- Runner читает существующий DATABASE_URL внутри tools, в памяти заменяет только database name и передаёт соединение дочернему процессу в env. Не печатает URL, пароли или сообщения драйвера с параметрами. Новые переменные приложения, .env, compose и config не нужны.
- Runner создаёт БД и фиксирует владение ею до любых миграций. Применяет generated migrations через существующий установленный migrator; S02 не требует accounts migration. По завершении закрывает свои подключения и удаляет только БД, созданную этим запуском. Чужие БД/схемы/записи не изменяет; отсутствие CREATE DATABASE privilege — явный blocker без повышения прав.
- Для CLI interactive-проверки `auth-probe-db action=create` сохраняет в `.cache/m09-probe/<runId>/state.json` только runId, имя созданной БД и этап, без credentials/URL. `admin-provision-probe run=<runId>` валидирует runId и ownership record, подменяет DATABASE_URL только внутри процесса tools и вызывает тот же production CLI.
- `admin-provision` использует обычную БД приложения и предназначен владельцу; автоматические проверки его против демо не запускают. Синтетические credentials вводятся в TTY вручную, не записываются в отчёт. Реальные credentials вводит только владелец.
- Проверить обычный ввод, повтор, две конкурирующие TTY-сессии, Ctrl-C, несовпадение паролей, отсутствие TTY и восстановление echo. Для случаев pristine/blocked/deleted admin используются разные принадлежащие проверке БД. Автоматическая проверка use case не заменяет ручную проверку terminal UX.

### 3. Проверочный вход и budgets

Предлагается постоянный probe, аналогичный существующим geography/calendar probes, без нового test framework или dependency. Не создавать временные .spec-файлы; новые Vitest tests не входят в пакет. Для утверждения S01 владелец принимает этот способ функциональной приёмки вместе с уточнённым планом.

- S02 дополнительно: `scripts/auth-probe.mjs`, `scripts/auth-probe-db.mjs`, `Makefile`; итог **8 файлов** с памятью. Добавить цели `auth-probe stage=<transaction|persistence|crypto|operations|provision|all>` и `auth-probe-db action=<create|verify|drop> run=<runId>`. Нереализованный/неизвестный stage завершается ошибкой, никогда PASS/skip.
- S03 дополнительно изменяет `scripts/auth-probe-db.mjs` для применения generated migrations; итог **9 файлов** при трёх generated outputs.
- S04 дополнительно изменяет `scripts/auth-probe.mjs`; итог **10 файлов**.
- S05 дополнительно: `application/auth-clock.port.ts`, `infrastructure/system-auth-clock.ts` внутри accounts и `scripts/auth-probe.mjs`; итог **8 файлов**.
- S06 дополнительно: `application/default-accounts.facade.ts` внутри accounts и `scripts/auth-probe.mjs`; итог **10 файлов**. Существующий `accounts.facade.ts` содержит abstract port и DTO/result types, не framework/HTTP ошибки.
- S07 дополнительно изменяет `scripts/auth-probe.mjs`; итог **10 файлов**. Makefile уже входит в исходный scope; добавить `admin-provision-probe` и `admin-provision-no-tty-probe`. CLI-specific package script указывает на скомпилированный `dist/modules/accounts/presentation/admin-provision.cli.js`.
- S08 — **3 документа**, как выше. Выходные артефакты всех probes: `.cache/m09-probe/<runId>/results.json`, только scenario id / PASS|FAIL / безопасная причина, без DB rows, credentials и raw error dumps. Эти генерируемые файлы не добавляются в Git.
- Make-цели выполняют build contracts/API и runner внутри существующего tools через RUN; стартуют только существующий db через Compose, не api/web/tunnel. Probe импортирует реально собранные `apps/api/dist/` файлы; не меняет compiler config или package imports. В отчёте фиксируется git revision + dirty flag, чтобы не выдавать старый dist за проверку текущих исходников.
- Если реализация потребует иных путей или превысит бюджет, сначала обновить scope/разделить этап; не маскировать файлы внутри wildcard.

### 4. Auth results и обязательные сценарии

- Login application input содержит нормализуемый email, password, clientIp и optional currentSessionToken. IP в М09 передаёт доверенный вызывающий слой/probe; из HTTP headers accounts его не извлекает. В М10 проверяется transport trust chain.
- Фасад возвращает discriminated result для `AUTH_BUSY` и `AUTH_RATE_LIMITED`; для rate limit — время окончания блокирующего окна. Если блокируют оба окна, взять более позднее. HTTP 429/Retry-After и mapping остаются в М10; не добавлять новый DomainError kind или менять contracts М08 в М09.
- Reserve обоих счётчиков выполняется атомарно и commit до hashing. Неверный пароль, неизвестный/blocked/deleted account и последующий AUTH_BUSY не откатывают учтённую попытку. При исчерпанном лимите отказ возвращается после завершения reserve-транзакции, без hashing; превышение лимита не создаёт session.
- Login после verify повторно проверяет identity/email/status/revision под lock. Создание новой session и отзыв валидной current session происходят атомарно; остальные устройства остаются действующими. Невалидный/истёкший текущий токен не препятствует новому login.
- Change/reset/email change повторно авторизуют actor session/state и target revision; revoke и изменение account в одном commit. Отказы оставляют account и sessions неизменными. Email uniqueness проверяется для active и blocked; deleted сохраняет старую identity.
- Fake clock применяется для проверки точных границ 8h/30m; отдельный сценарий удерживает lock на другом connection, переводит clock за expiry и доказывает проверку времени после ожидания. Fake clock не является заменой реальной PostgreSQL-конкурентности.
- Login token возвращается только внутреннему transport adapter; его выдача в JSON запрещена ADR. CLI/probe не выводят token/hash.

### 5. Точные Done-when команды

Каждая строка ниже выполняется через один quoted SSH command с корнем проекта; `run=<runId>` заменяется на идентификатор, который вернул create, а не на имя/URL произвольной БД.

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe stage=transaction'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe stage=persistence'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe stage=crypto'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe stage=operations'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe stage=provision'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe stage=all'
```

- S02: C/D + transaction: commit, rollback, lock release, чтение актуального состояния после ожидания двумя connections, read-only context, rejection completed/foreign/forged context и отсутствие pool fallback.
- S03: C/D/G + migration в принадлежащей runner БД через `auth-probe-db action=create`; `action=verify run=<runId>` сверяет таблицы/indexes и migration bookkeeping, повторный migrate ничего не разрушает; `action=drop` удаляет только эту БД. Обычный M против демо не требуется для приёмки generated migration.
- S04: C/D + persistence: active/blocked unique email, reuse deleted email с новой identity, digest-only sessions, оба лимита на границах окна и конкурентное reserve, сохранение счётчика при последующем отказе, cleanup только истёкших окон.
- S05: C/D + crypto: correct/wrong/dummy/unsupported hash, Unicode, salts, digest и two-job limit. Время измеряется без SLA.
- S06: C/D + operations: полный перечень §4, logout в том числе повторный, uniform invalid credentials, concurrent login/password change, admin reset и email conflict, session status/revision/revocation, both expiry boundaries.
- S07: C/D + provision проверяет use case и concurrent one-winner, blocked/deleted admin, revision=1, отсутствие partial commit. Отдельная TTY-проверка ниже обязательна для закрытия этапа.
- S08: C/D + all; runner закрывает/открывает соединения, затем создаёт новый процесс и подтверждает сохранение accounts/sessions/counters. Это проверка process restart, не заявления о Docker/host crash recovery. Полный рестарт демо не требуется; финальная проверка сохранности выпуска остаётся М46.
- Любая команда probe: exit 0 только если все предусмотренные для этапа scenarios выполнены, PASS > 0 и FAIL/BLOCKED/SKIP = 0. Отсутствующий сценарий не считается успешной приёмкой.

TTY-команды S07 (в двух терминалах для concurrent case, без секретов в аргументах):

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe-db action=create'
ssh taskstree-local -t 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh admin-provision-probe run=<runId>'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh admin-provision-no-tty-probe run=<runId>'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe-db action=verify run=<runId>'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh auth-probe-db action=drop run=<runId>'
```

non-TTY wrapper использует tools без TTY/interactive stdin и требует отказ CLI до записи. verify показывает только количество admin identities и результаты invariant checks; не выводит email/hash. После каждого cancel/mismatch/non-TTY на свежей БД должно остаться 0 admin, после конкурентной успешной пары — 1. Ручной результат echo/cancel фиксируется в плане без transcript секретного ввода.

### 6. Статус решения S01

Все четыре исходных вопроса получили конкретное предложение: transaction API, принадлежащие проверке данные, Docker probe и internal auth results. Реализационных smoke-результатов пока нет. Следующий этап — S02 после утверждения владельцем уточнённого плана, включая постоянные probe-скрипты и Make-цели; текущий запуск не запускает S02.

## S02 — результат реализации 2026-11-01

- Поручение владельца «реализуй» принято как утверждение уточнённого плана и запуск следующего этапа S02. Исторические формулировки ожидания перед S02 выше больше не актуальны.
- Реализованы все 8 файлов scope S02: порт, Postgres adapter, DatabaseModule, Makefile, два постоянных probe-скрипта, этот план и status.
- `BusinessUnitOfWork.run` получает общий lock до callback; `read` использует read-only repeatable read. Instance registry отклоняет закрытый/чужой/поддельный context; write resolver отвергает read context. Результат возвращается после commit, ошибка commit не превращается в успех.
- Реальная Nest composition проверена; abstract port и Postgres adapter разрешаются в один экземпляр.
- Проверки на local/vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom:
  - `make -C prog SHELL=/bin/sh check` через SSH — PASS (types/lint).
  - `make -C prog SHELL=/bin/sh auth-probe stage=transaction` через SSH — **8 PASS / 0 FAIL**; contracts/API предварительно собраны внутри Docker.
  - Git whitespace проверен для изменённых tracked и новых файлов.
- Отчёт: `prog/.cache/m09-probe/11dff2f747434ceaaec77c38806d0f30/results.json` на local. Данные проверки находились в созданной runner БД, она удалена после завершения; demo accounts/data не менялись.
- В S02 реализован только stage=transaction. Остальные stages отклоняются; action=verify пока подтверждает ownership БД, не accounts migration. Миграции и остальные проверки добавляются соответствующими следующими этапами, без ложного PASS.
- Полный М09, HTTP auth и A01/A06/A07 не завершены. S03 не запущен согласно правилу одного milestone за запуск. Новые зависимости/config и commit/push отсутствуют.

## S03 — реализация 2026-11-01

Владелец поручил продолжить («делай»). Scope — 9 файлов: три *.table.ts, scripts/auth-probe-db.mjs, план/status и три generated outputs: `apps/api/drizzle/0000_accounts_auth.sql`, `apps/api/drizzle/meta/0000_snapshot.json`, `apps/api/drizzle/meta/_journal.json`. SQL просмотрен до применения; ручных правок generated files нет.

Accounts schema хранит accounts, sessions и auth_attempts. Revision — bigint в пределах Number.MAX_SAFE_INTEGER согласно domain; email unique только для status != deleted. Sessions содержит digest, accountId (FK только внутри accounts), revision и сроки. Attempts содержит digest ключа, kind email/ip, начало/конец 15-минутного окна и счётчик; unique(kind, digest, windowStartedAt). Runtime reserve/expiry остаются S04–S06. Все таблицы имеют UUID id, createdAt/updatedAt; raw tokens/passwords отсутствуют.

CLI action=create теперь применяет generated migration только к созданной probe БД; при ошибке удаляет свою БД. action=verify проверяет таблицы/indexes, digest-only session columns, повторную миграцию с сохранением записи и журнала, email uniqueness/reuse. Export createProbeDatabase остаётся без миграции для независимого S02 transaction probe. Реальная БД демо не мигрируется в S03.

S03 завершён: `make -C prog SHELL=/bin/sh db-generate name=accounts_auth`, `check`, `auth-probe-db action=create`, `action=verify run=429d38fb72f44b32b6254e4187e75de7` и `action=drop run=429d38fb72f44b32b6254e4187e75de7` выполнены через SSH на local. Types/lint PASS, migration checks 5/5 PASS; повторное применение миграции проверено с существующей записью. Отчёт `.cache/m09-probe/429d38fb72f44b32b6254e4187e75de7/migration-results.json`. Проверочная БД удалена; generated SQL/metadata вручную не менялись. S04 не запускался; runtime auth ещё не реализован.

## Проверка перед S04 — 2026-11-01

По поручению владельца начать следующую задачу проверены Goal/Scope/Constraints/Done when по prog/AGENTS.md и rules/workflow.md.

- Goal: задан; ближайшая работа — persistence adapters, без HTTP/crypto/wiring.
- Scope: семь adapter/port/mapper файлов, общий auth-probe и два документа памяти — ровно 10 файлов.
- Constraints: заданы; SSH/local, Docker/Make, явный transaction context, без секретов в отчётах, один milestone и ≤10 файлов.
- Done when: задан; check, diff-check и auth-probe stage=persistence с перечисленными сценариями.
- Реализационная проблема scope: scripts/auth-probe.mjs уже 243 строки. Для полноценного persistence probe предлагается отдельный файл, чтобы не нарушать лимит 300 строк rules/code-quality.md. Это увеличивает исходный S04 до 11 файлов; изменение разбивки ниже пока предложено, не утверждено. Само наличие четырёх разделов подтверждено; код не начат.

### Предложение разделения S04 (ожидает решения владельца)

**S04a — accounts и sessions persistence.**

Goal: хранение domain accounts и digest-only sessions через transaction context S02.

Scope (9 файлов):
- application/account-store.port.ts и application/session-store.port.ts внутри accounts;
- infrastructure/persistence/account.mapper.ts, drizzle-account.repository.ts и drizzle-session.repository.ts внутри accounts;
- scripts/auth-probe.mjs и новый scripts/auth-persistence-probe.mjs;
- этот план и memory/status.md.

Constraints: общие ограничения М09 сохраняются; attempts, crypto, HTTP и Nest wiring не входят. Новый probe не содержит secrets и работает только в принадлежащей запуску БД. Старый stage=persistence до готовности S04b продолжает завершаться ошибкой, а не выдаёт частичную проверку за полную.

Done when: make -C prog SHELL=/bin/sh check; git -C prog diff --check; make -C prog SHELL=/bin/sh auth-probe stage=persistence-storage. Все команды только через SSH с корнем TakeRoom. Probe проверяет active/blocked email uniqueness, deleted email reuse с новой identity и сохранением прежних ссылок, account round-trip, digest-only session round-trip, отзыв сессий и отказ записи с недопустимым context. Exit 0 только при выполнении всех сценариев без FAIL/SKIP.

**S04b — persistent login-attempt limits.**

Goal: атомарное резервирование двух persistent лимитов и cleanup истёкших окон.

Scope (6 файлов): application/auth-attempt-store.port.ts и infrastructure/persistence/drizzle-auth-attempt.repository.ts внутри accounts; scripts/auth-probe.mjs и scripts/auth-persistence-probe.mjs; этот план и memory/status.md.

Constraints: общие ограничения М09 сохраняются; reserve commit отдельно от последующего hashing/отказа. Нельзя очищать действующие окна или использовать pool вместо context.

Done when: make -C prog SHELL=/bin/sh check; git -C prog diff --check; make -C prog SHELL=/bin/sh auth-probe stage=persistence. Полный stage включает S04a и оба лимита, точные границы окна, конкурентное reserve, сохранение счётчиков при последующем отказе и cleanup только истёкших окон. Exit 0 только при полном покрытии без FAIL/SKIP.

После принятия разбивки следующий отдельный milestone — S04a; запуск S04b автоматически не разрешается.

2026-11-01: владелец принял разбивку поручением «да раздели и делай». Запущен S04a в перечисленном scope 9 файлов; S04b не запущен. Историческое ожидание решения выше закрыто.

## S04a — результат реализации 2026-11-01

Разбивка принята владельцем. Изменены 9 файлов утверждённого scope: два application ports, account mapper, два Drizzle repositories, runner и отдельный persistence probe, план/status. Новые зависимости, config, HTTP и Nest wiring не добавлялись.

AccountStore передаёт domain Account, нормализует email для поиска и исключает deleted из login lookup. Upsert по identity сохраняет type и createdAt. SessionStore принимает/возвращает явный внутренний snapshot с digest, поддерживает создание и идемпотентный отзыв одной/всех сессий аккаунта. ORM rows наружу не выходят; все методы разрешают transaction context через один UoW без pool fallback. Полная проверка session status/revision/expiry и lastSeen остаётся S06, crypto — S05.

На local/vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom выполнены через SSH:
- make -C prog SHELL=/bin/sh check — PASS.
- make -C prog SHELL=/bin/sh auth-probe stage=persistence-storage — 8 PASS/0 FAIL; отчёт prog/.cache/m09-probe/f0ccf917034a4c61b69d056ee6ea86cd/results.json.
- make -C prog SHELL=/bin/sh auth-probe stage=transaction — 8 PASS/0 FAIL; отчёт prog/.cache/m09-probe/9a506b0a62ab4ed0938a519b6350b2da/results.json.
- Targeted Prettier через make sh в tools; git -C prog diff --check — PASS.

Probe проверяет account round-trip/credential update, active/blocked uniqueness, digest-only session round-trip и ограничения, deleted email reuse с сохранением ссылочной identity, scoped/idempotent revoke, совместный rollback и отказ closed/forged/foreign/read-only contexts. Обе принадлежащие проверкам БД удалены; demo не мигрировалась и не сбрасывалась. После разделения функций probe устранены три unused destructuring bindings, повторный check успешен. Новый probe 252 строки, общий runner 248; функции нового probe ≤50 строк.

S04b не запускался; stage=persistence остаётся не реализован и отклоняется runner, чтобы не выдавать storage-проверки за приёмку лимитов. Commit/push не выполнялись.

2026-11-01: по поручению владельца запущен S04b. Уточнение scope до реализации: сценарии attempts вынесены в новый scripts/auth-attempt-probe.mjs; всего 7 файлов вместо 6, в пределах ≤10. Это сохраняет лимит 300 строк для существующего storage probe. Fixed window начинается с первой зарезервированной попытки каждого ключа; при исчерпании любого лимита оба счётчика остаются без изменений, retryAt — более поздний срок блокирующего окна.

## S04b — результат реализации 2026-11-01

Завершён по поручению владельца «следующий делай». Фактически изменены 6 файлов: auth-attempt-store.port.ts, drizzle-auth-attempt.repository.ts, scripts/auth-attempt-probe.mjs, scripts/auth-probe.mjs, этот план и memory/status.md. Ранее разрешённый storage probe не потребовал изменений; бюджет ≤7 соблюдён.

AuthAttemptStore принимает digests нормализованного email/доверенного IP и серверное время, снятое вызывающим слоем после ожидания write lock. Reserve обоих ключей выполняется через явный context; общий advisory lock S02 сериализует конкурентные операции. Окно каждого ключа начинается первой принятой попыткой, длится 15 минут; максимум 10/email и 100/IP. При блокировке возвращается более поздний retryAt исчерпанных окон, счётчики не увеличиваются. Cleanup удаляет только expiresAt <= now. Raw email/IP не сохраняются. Reserve commit до hashing — обязанность application S06, здесь проверена сохранность commit при последующей отдельной ошибке и rollback самой reservation.

Проверено на local/vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom через SSH:
- make -C prog SHELL=/bin/sh check — PASS.
- make -C prog SHELL=/bin/sh auth-probe stage=persistence — 15 PASS / 0 FAIL, включая 8 проверок S04a/composition и 7 scenarios attempts.
- git -C prog diff --check — PASS; targeted Prettier выполнен через make sh в Docker tools.
- Отчёт prog/.cache/m09-probe/1824cad9c0c54c5db9dc516a51a1a2c6/results.json. Проверочная БД удалена.

Проверены оба лимита и expiry boundary, независимые ключи email для IP, поздний retryAt, 24 конкурентные reservation на двух UoW с ровно 10 успехами, rollback и сохранность commit после отказа, cleanup без удаления текущих окон/accounts, invalid/closed/foreign/read-only contexts и invalid input. В первом прогоне конкурентный probe-клиент не имел production casing snake_case; исправлен только probe, повторный полный прогон успешен. Предыдущий отчёт 77cfbad60b754ec3a60023d98f958acc содержит 14 PASS/1 FAIL и не является итоговой приёмкой. Лимит размера reserve исправлен выделением private increment без изменения поведения.

Runtime HTTP/auth wiring, зависимости, схема и demo не менялись. Commit/push не выполнялись. Следующий milestone S05 — password/token adapters; не запускался.

2026-11-01: запущен S05. Scope уточнён до 10 файлов: исходные 8, отдельный scripts/auth-crypto-probe.mjs и изменение существующего application/password-hasher.port.ts для внутренней типизированной AUTH_BUSY. Формат hash: фиксированный prefix argon2id/v19/m19456/t2/p1, canonical unpadded base64url salt/tag; произвольные параметры не исполняются.

## S05 — результат реализации 2026-11-01

Реализовано 10 файлов уточнённого scope: Argon2PasswordHasher, SessionToken/CryptoSessionToken, AuthClock/SystemAuthClock, существующий PasswordHasher port с PasswordHasherBusyError (code AUTH_BUSY), crypto probe, runner, этот план/status.

Native async Argon2id: memory 19456 KiB, passes 2, parallelism 1, tag 32 bytes, random salt 16 bytes. Формат: $argon2id$v=19$m=19456,t=2,p=1$ + canonical unpadded base64url salt/tag (97 символов). Parser принимает только этот формат и параметры; malformed/unsupported/null выполняет dummy derive с теми же затратами и возвращает false. Сравнение — timingSafeEqual. Новый пароль проходит NewPassword; verify сохраняет login policy, без trim/normalization. Активных jobs не более двух на экземпляр adapter, без очереди; busy — типизированная внутренняя ошибка, HTTP mapping остаётся М10, единый singleton provider — S07. finally освобождает слот при завершении derive.

Token — 32 random bytes/base64url; digest SHA-256 от canonical token string, invalid token возвращает null. AuthClock выдаёт server Date; fake clock возможен через прямую передачу порта будущим use cases, не через env.

Проверено на local/vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom через SSH:
- make -C prog SHELL=/bin/sh check — PASS. Первые два lint-прогона нашли сложность parser; canonical decoding выделен в отдельную функцию, правила не ослаблялись.
- make -C prog SHELL=/bin/sh auth-probe stage=crypto — 7 PASS/0 FAIL (composition + 6 crypto scenarios), Node v26.13.0, суммарно 1247 ms. Отчёт prog/.cache/m09-probe/8d3d840a9b8a46bdacd674a9b8a6a75c/results.json; собственная probe БД удалена.
- Через make sh с RUN docker run --rm -i --mount type=bind,src=/home/vladimir/Documents/TakeRoom/prog,dst=/workspace,readonly --workdir /workspace node:26-trixie-slim те же 6 crypto scenarios выполнены на собранных adapters: 6/6 PASS, Node v26.13.0, 1163 ms. Это проверка runtime base image с read-only исходниками/dist/dependencies, не сборка или пересоздание demo.
- Targeted Prettier в tools, git -C prog diff --check — PASS.

Проверены correct/wrong/dummy/unsupported hash, независимый native derive, разные salts, Unicode границы 12/64 code points и unpaired surrogate rejection, отсутствие trim/normalization, занятость от hash и dummy jobs, восстановление ёмкости, token format/digest и clock. Время — длительность всего набора, не SLA отдельного запроса. Hash/token/пароли не печатались.

Новых dependencies/config/schema нет; demo не менялось; commit/push не выполнялись. S06 auth operations не запускался.

## Продолжение М09 целиком — 2026-11-01

Владелец прямо поручил выполнить весь М09 без остановок. Это отменяет ожидание отдельного поручения между S06–S08, но сохраняет технические ограничения и проверки. Уточнённые подэтапы:
- S06a session core: session-store.port.ts, drizzle-session.repository.ts, validate-session.use-case.ts, logout.use-case.ts, accounts.facade.ts + план/status (7).
- S06b login: login.use-case.ts, auth-runtime.ts, default-accounts.facade.ts + план/status (5).
- S06c credentials: change-password.use-case.ts, change-login-email.use-case.ts, auth-runtime.ts, accounts.facade.ts, default-accounts.facade.ts + план/status (7).
- S06d verification: scripts/auth-operations-probe.mjs, scripts/auth-operations-races.mjs, scripts/auth-probe.mjs + план/status (5).
- S07a provisioning: account-store.port.ts, drizzle-account.repository.ts, provision-admin.use-case.ts, accounts.module.ts, index.ts, app.module.ts + план/status (8).
- S07b CLI: presentation/admin-provision.cli.ts, presentation/secret-prompt.ts, apps/api/package.json, Makefile, scripts/admin-provision-probe.mjs + план/status (7).
- S07c verification: scripts/auth-provision-probe.mjs, scripts/auth-probe.mjs, scripts/auth-cli-probe.py + план/status (5). PTY driver запускается внутри tools через Make; синтетические credentials не выводятся/не сохраняются.
- S08: итоговые probes, process-restart через scripts/auth-restart-probe.mjs и runner; roadmap/дашборд, план/status (6).
Пути TS без полного префикса относятся к accounts/application или существующему persistence; точные новые пути фиксируются фактическими файлами. Public HTTP/М10 исключены, demo не мигрируется и не сбрасывается. Новые зависимости не нужны.

S06d scope дополнен scripts/auth-operations-fixture.mjs для соблюдения лимита 300 строк; итого 6 файлов с памятью. CLI использует собственный composition module (Config/Database/Accounts), чтобы не нарушать запрет relative imports вне bounded context.

S07c: в tools отсутствует Python, но установлен util-linux script. Вместо предложенного auth-cli-probe.py используется auth-cli-probe.mjs + существующий script для реальных PTY. Новых зависимостей нет, каждый transcript только в памяти; проверяется восстановление echo через stty.

## S06–S08 — итог исполнения 2026-11-01

По прямому поручению владельца весь оставшийся М09 выполнен без межэтапных остановок. Scope уточнялся подэтапами выше; М10/HTTP/UI не запускались.

S06: AccountsFacade и use cases login/validate/logout/change-password/change-email. Login reserve commit до hashing, uniform invalid credentials, discriminated AUTH_BUSY/AUTH_RATE_LIMITED; повторная проверка email/status/revision перед issuance. Валидная заменяемая session отзывается в той же транзакции, остальные устройства сохраняются. Session validation проверяет status/revision/revocation/absolute 8h/idle 30m; время после lock, lastSeen только после успешной проверки. authorize принимает внешний WriteContext для повторной авторизации защищённых business writes. Change/reset повторно проверяет actor session/revision и target revision после hashing; credentials/revoke атомарны. Admin email change проверяет занятость active/blocked email. DTO identity не содержит passwordHash; raw login token предназначен только transport adapter, не JSON endpoint.

S07: AccountsModule связывает singleton hasher/ports, AccountsFacade и ProvisionAdminUseCase. Первичный admin создаётся только при отсутствии любой admin identity, включая blocked/deleted; hash до lock, revision=1. Создание business accounts без обязательных объектов не публикуется. CLI и Make-команды admin-provision, admin-provision-probe, admin-provision-no-tty-probe готовы. Email/оба пароля скрыты, mismatch/cancel/non-TTY не создают запись; echo восстановлено. CLI использует собственный Config/Database/Accounts composition. После штатной миграции оператор запускает make -C prog SHELL=/bin/sh admin-provision; реальные credentials вводит владелец в TTY. В этой сессии команда не запускалась против demo.

Проверки на local/vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom, через SSH, код/тесты в Docker:
- make -C prog SHELL=/bin/sh check — PASS.
- make -C prog SHELL=/bin/sh auth-probe stage=operations — 13 PASS/0 FAIL. Отчёт .cache/m09-probe/2d6c06180f794b1b979b8d1abd65df2f/results.json.
- make -C prog SHELL=/bin/sh auth-probe stage=provision — 5 PASS/0 FAIL. Отчёт .cache/m09-probe/e481a70c14984fd49fc4bc2e2764aaf4/results.json.
- make -C prog SHELL=/bin/sh auth-cli-probe — 5 PASS/0 FAIL на реальных PTY через установленный util-linux script. Driver автоматически вводит синтетические credentials; это проверка настоящего CLI/терминала, не тест только use case. Последний накопительный отчёт .cache/m09-probe/fb69bcd310ab4089bf695d7cb762abb7/cli-results.json. Проверены success/repeat, Ctrl-C, mismatch, no-TTY, две конкурентные TTY-сессии и blocked/deleted admin; transcripts не сохранялись, отсутствие password в выводе и восстановление echo проверены.
- make -C prog SHELL=/bin/sh auth-probe stage=all — 45 PASS/0 FAIL. Отчёт .cache/m09-probe/a5569bc720b748219c110287f44aa7dc/results.json.
- Targeted Prettier в tools; git -C prog diff --check — PASS.

All включает 1 composition, 7 transaction, 14 persistence/attempts, 6 crypto, 12 operations/races, 4 provisioning и 1 restart scenario. Реальные PostgreSQL races: stale login при смене пароля, stale target revision, отзыв actor во время hashing, expiry за время ожидания advisory lock. Forced revoke failure доказывает rollback credentials. Restart закрывает отдельное соединение и дважды проверяет сохранённую session/account/counter в новых процессах через AppModule/AccountsFacade; это не обещание Docker/host crash recovery.

Все собственные probe БД удалены, demo не мигрировалась/не сбрасывалась; migrations/schema не изменялись в S06–S08. Финальные roadmap и диаграмма отмечают М09 Done: 11 готово, 1 в работе (М14), 41 не начат. Полные browser A01/A06/A07 не заявляются: HTTP/UI/lifecycle остаются в своих пакетах. Commit/push не выполнялись.

В ходе работы исправлены lint return types/сложность validation и запрещённый import AppModule из CLI; правила не ослаблялись. При подключении all один предварительный запуск корректно отверг ещё не подключённый stage, затем итоговый полный прогон прошёл. Ошибка разового Python-edit не затронула проектные исходники; повторная правка выполнена на local.

Финальная сверка S08: login теперь вызывает cleanupExpired внутри той же reserve-транзакции, с единым now после lock. Старые rate-limit окна не накапливаются без вызова обслуживающего кода. После этой правки повторены make check и auth-probe stage=all: PASS, 45/45. Финальный отчёт .cache/m09-probe/f091785e24cd44ad934f2df90c627fe7/results.json; прежний a5569bc720b748219c110287f44aa7dc относится к предыдущему прогону. Probe БД удалена; остальные результаты CLI сохраняются.
