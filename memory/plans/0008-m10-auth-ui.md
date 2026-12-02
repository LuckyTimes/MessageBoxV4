# 0008. М10 — HTTP-авторизация, вход, смена пароля и выход

- Status: Done — S01–S08 завершены; HTTP/config/security 23/23, browser 17/17 PASS.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: completed for М10; последующие пакеты не запущены.
- Roadmap: [М10](0002-development-plan.md); зависимости: [М09](0007-m09-auth-persistence.md) — Done, S01–S08 завершены; М05b — завершён.
- Решения: [ADR 0017](../decisions/0017-accounts-auth.md), [0012](../decisions/0012-booking-transactions.md), [0016](../decisions/0016-ui-kit-delivery.md).
- Approval: владелец принял UI/fixtures («подходит»), конкретный S01 («отлично делай») и продолжение после retry gate («продолжай»). API/config/probes реализованы и проверены.

## Goal
Дать активному пользователю вход по email/паролю, проверку текущей сессии, смену собственного пароля и выход через защищённый HTTP API и русский desktop-интерфейс; приватные запросы защищены сервером независимо от route guards.

## Scope
Реализованы конфигурация origin, auth HTTP transport, session state, страницы входа/аккаунта/пароля, route guards и постоянные HTTP/browser probes. Точные пути и бюджеты этапов приведены в S01 и Execution; планы/status/дашборд обновлены.
Фактический scope: auth presentation accounts, техническая проверка сессии/роли/Origin, конфигурация origin/proxy, существующий HTTP-клиент, auth feature, экраны входа/пароля и router. Все пути ниже относительны `prog/`; уточнения размещения и названий отмечены в Execution.

## Constraints
- Любые действия — только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Перед работой проверить hostname/pwd и актуальные AGENTS. Проектные файлы и временные материалы только на local внутри проекта; без копии на VM, Bash, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Следовать AGENTS и rules/workflow, architecture, backend, frontend, contracts, security; перед кодом — code-quality. Playbook не используется, Superpowers не вызывались.
- ADR 0017 сохраняется: opaque DB session; cookie __Host-takeroom-session, HttpOnly/Secure/SameSite=Lax/Path=/, без Domain. Без JWT, localStorage token, remember-me или выключения Secure ради LAN HTTP.
- Изменяющие browser-запросы, включая login/logout, требуют точный APP_ORIGIN и X-TakeRoom-Request: 1; JSON только application/json. CORS закрыт. Cookie/пароли/токены не попадают в URL, логи и отчёты.
- Guard проверяет актуальную сессию и роль, но не заменяет повторную проверку actor внутри транзакции М09. Нельзя реализовать временный обход отсутствующей persistence.
- UI использует установленный UI-kit ADR 0016, TanStack Query и существующие слои; fetch остаётся только в shared/api. API/config/probes приняты владельцем в S01; новые зависимости не добавлены.
- Владелец запросил весь М10: после принятия конкретного S01 выполнять этапы последовательно без повторного разрешения, ≤10 файлов на этап вместе с памятью. Без commit/push, reset демо и полного test suite; постоянные функциональные probes входят в предложение ниже.

## Out of scope
Admin create/edit accounts — М11; persistence/hash/provisioning — М09; профиль/выбор города — М22a; блокировка/удаление и последствия броней — М35–М37. Нет регистрации, восстановления пароля, email-рассылок или готовых предметных кабинетов. М10 не устраняет зависимость создания обязательных holding/profile в М11 от предметных модулей.

## Context for a new agent
Источник — [ACC-01–03](../project.md#accounts), [PRF-01](../project.md#prf-01), A01 и DEL-03. Читать текущий status, этот план и М09; завершённость М08 не означает готовую авторизацию.
Исходное состояние до реализации М10 (история): в коде были `packages/contracts/src/auth.ts` (CreateSessionRequest, SessionResponse, ChangePasswordRequest), accounts contracts и preparation use cases М08. Router пока содержит только HomePage. `shared/api/http-client.ts` умеет GET/POST, 204 parsing и HttpError, но не custom-header auth workflow. APP_ORIGIN отсутствует в текущем env schema.
Исторические формулировки правил о невключённой авторизации/невыбранном UI-kit не отменяют принятые ADR. Проверка API библиотек — по установленным типам при реализации.

## Acceptance (observable)
- Login выдаёт только безопасный SessionResponse и cookie; неизвестный email, неверный пароль, blocked/deleted дают одинаковый 401 INVALID_CREDENTIALS.
- После reload активная сессия восстанавливает состояние UI; expired/revoked session даёт 401 и очищает приватный клиентский cache. Чужая роль через прямой URL/API не получает приватные данные.
- Смена собственного пароля требует currentPassword, соблюдает 12–64 Unicode code points для нового пароля; успех отзывает все сессии, включая текущую, и предлагает войти заново.
- Logout очищает cookie и отзывает текущую сессию; повтор без валидной сессии даёт 204. Остальные устройства сохраняются до отдельного отзыва/expiry.
- Отсутствующий/null/чужой Origin либо custom-header отклоняется с 403 REQUEST_ORIGIN_REJECTED; invalid input не обходит контракты; auth responses имеют Cache-Control: no-store.
- Persistent rate limit М09 отображается как 429 AUTH_RATE_LIMITED с Retry-After, resource limit — AUTH_BUSY. UI не отправляет бесконечные повторы credentials.
- А01 принимается лишь в части входа/смены пароля; создание двух бизнес-ролей и полный A01 остаются М11. A06/A07 не закрываются.

## Questions / readiness gate — закрыт
1. Фасад М09 готов; точные HTTP routes/status/error mapping приняты в S01 и проверены. GET возвращает AccountResponse без расширения фасада.
2. APP_ORIGIN валидируется; trust proxy отключён, forwarded IP не принимается. За proxy действует общий IP limit — принятый режим.
3. Synthetic роли создавались только в принадлежащих проверке БД. Demo accounts/holding/profile не создавались; М11 не реализован.
4. Make HTTP/browser probes проверяют настоящий transport/UI. Probe-only admin route и role fixture не входят в production приложение.
5. /account и смена пароля доступны всем активным ролям, включая мастера без города. Предметные кабинеты/PRF-01 остаются последующим пакетам.
Chromium подтвердил сохранение и отправку Secure __Host-cookie на localhost; HTTPS blocker отсутствует. Публичный tunnel не запускался.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в итоги). При новых путях пересчитать scope до начала. Общий roadmap меняется отдельно в S08.

### S01. Конкретизировать transport и приёмку
Changes: этот план и status — 2 файла.
Steps: сверить завершённый М09, маршруты/DTO и зависимости; закрыть вопросы, зафиксировать точные smoke-команды и данные, уточнить пути S02–S07. Изменение архитектурного решения требует отдельного Proposed ADR с выбранным свободным номером и бюджетом до 3.
Done when: D; нет незафиксированных решений о security/API; зависимые этапы имеют исполнимые критерии. Нерешённые вопросы сохраняют отметку частичной неготовности.

### S02. Origin и runtime-конфигурация
Changes: `apps/api/src/platform/config/env.schema.ts`, `app-config.ts` в том же каталоге; `.env.example`, `compose.yaml`, `compose.demo.yaml`, `apps/api/src/main.ts`; плюс память = 8.
Steps: валидировать единственный APP_ORIGIN, закрыть произвольный CORS, реализовать только согласованную proxy-конфигурацию; связать dev/runtime env. Если S01 потребует дополнительных файлов proxy, сначала пересчитать этап.
Done when: C, K, D; неверный origin/config отклоняется при старте, валидный same-origin режим работает; конфигурационные выводы не раскрывают секреты.

### S03. Серверные guards и auth endpoints
Changes: `apps/api/src/modules/accounts/presentation/auth.controller.ts`, `session-cookie.ts` в том же каталоге; `apps/api/src/platform/http/session.guard.ts`, `request-origin.guard.ts`, `auth-http.error.ts`, `domain-exception.filter.ts`; `apps/api/src/modules/accounts/accounts.module.ts`; плюс память = 9.
Steps: подключить фасад М09, cookie/session/role и Origin-проверки, no-store и согласованные ошибки; controllers не читают БД. В S01 подтвердить размещение transport ошибок и wiring без deep imports; если нужен отдельный role guard, выделить следующий этап.
Done when: C, D; согласованный S01 direct-API smoke проверяет login/session/password/logout, invalid Origin/header, 401/403/429 и атрибуты cookie. Проверка роли не подменяется UI.

### S04. Клиентский auth transport и состояние
Changes: `apps/web/src/shared/api/http-client.ts`; `apps/web/src/features/auth/api/auth.ts`, `model/use-session.ts`, `model/use-auth-actions.ts`, `index.ts` внутри auth; плюс память = 7.
Steps: same-origin credentials/custom-header и необходимые методы/204 без обхода response schemas; session query и auth mutations; очистка приватных query при logout/401/смене пароля. Не хранить raw password/token в общем cache.
Done when: C, D; запросы соответствуют S03, 204 не вызывает JSON error, 401 удаляет приватное состояние, повторный вход другого пользователя не показывает прежние данные.

### S05. Экран входа
Changes: `apps/web/src/features/auth/ui/LoginForm.tsx`; `apps/web/src/pages/login/LoginPage.tsx`, `index.ts` в login; `apps/web/src/features/auth/index.ts`; `apps/web/src/app/router.tsx`; плюс память = 7.
Steps: форма UI-kit с labels, pending/error, запретом повторного submit во время запроса; русский текст, обработка uniform 401 и 429. Добавлять только согласованные внутренние переходы.
Done when: C, D; в browser smoke успешный/неуспешный вход и reload соответствуют Acceptance, секретов нет в URL/выводе.

### S06. Смена пароля и выход
Changes: `apps/web/src/features/auth/ui/ChangePasswordForm.tsx`, `LogoutButton.tsx`, `index.ts` внутри auth; `apps/web/src/pages/password/PasswordPage.tsx`, `index.ts` в password; `apps/web/src/app/router.tsx`; плюс память = 8.
Steps: current/new password, pending/error и повторный вход после успеха; logout использует защищённый API и очищает клиентское состояние. Отсутствие города не запрещает эти действия.
Done when: C, D; неверный currentPassword не меняет credentials; после успеха прежние сессии недействительны, новый вход работает; повторный logout безопасен.

### S07. Route guards и интеграция UI-kit
Changes: `apps/web/src/app/AuthRoute.tsx`, `router.tsx`, `query-client.ts` в app; `apps/web/src/features/auth/ui/AuthForms.stories.tsx`; плюс память = 6.
Steps: session loading/unauthorized/forbidden без показа приватного содержимого; подключить к согласованным доступным маршрутам; stories используют те же формы/UI-kit, без реальных credentials. Не создавать предметные кабинеты ради guard.
Done when: C, D; browser smoke прямых URL/reload/logout не показывает чужие данные; API проверяет роль независимо; localhost cookie проверена либо зафиксирован HTTPS blocker.

### S08. Приёмка пакета
Changes: этот план, status, `memory/plans/0002-development-plan.md` — 3 файла.
Steps: выполнить согласованные сценарии на настоящих API/UI и разрешённых данных; записать результаты и ограничения, очистить только принадлежащие проверке данные при отдельном разрешении.
Done when: C, D и все Acceptance подтверждены; непроверенные роли/cookie помечены blocker, а не Done. A01 целиком и М11 не запускаются автоматически.

## Done when
М09 и М05b готовы, вопросы закрыты; S02–S08 завершены с проверенными HTTP/UI/security сценариями выше. План и память фиксируют факты. Успешный lint/typecheck без функциональной приёмки не закрывает М10.

## Verification
Команды реализации и приёмки; окончательные результаты и артефакты приведены в Outcome ниже:
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`.
- K: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh config-check'`.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/plans/0008-m10-auth-ui.md'`; untracked документ отдельно проверяется на whitespace/структуру/ссылки.
- Если S01 обоснует изменение contracts: добавить точные файлы в отдельный бюджет, выполнить C и `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'`.
- Browser smoke выполняется на local через существующий Docker/Make-вход, точная команда и данные фиксируются S01. Проверить localhost:8080 с соответствующим APP_ORIGIN; LAN-IP HTTP не является auth-приёмкой. Артефакты только внутри проекта, без cookies/passwords. Новые тесты и полный test suite не разрешены этим описанием.

## Progress
- [x] S01 — transport/config/probes приняты владельцем.
- [x] S02–S04 — config, backend и клиентское состояние; S02b/S03a/S03b включены.
- [x] S05–S07 — формы, guards, Storybook и S07b role fixture.
- [x] S08 — функциональная приёмка: C/K, HTTP 23/23, browser 17/17, Storybook build PASS.

## Surprises & discoveries
- 2026-11-01: auth contracts уже существуют, persistence М09 ещё нет; текущий router содержит только HomePage. Эти факты исключают запуск М10 по одному готовому М08.

## Decision log
- 2026-11-01: подготовлен только Draft по поручению описать задачу; вопросы сохранены до реализации, новые архитектурные решения не приняты.

## Outcome & retrospective
М10 завершён в согласованном объёме. Вход/сессия/смена пароля/выход и UI работают с настоящим М09; создание бизнес-аккаунтов и весь A01 остаются М11. Подробная финальная приёмка — в конце документа.

## S01 — уточнение от 2026-11-01

### Основание и факты
- Владелец поручил весь М10 и принял post-login страницу аккаунта со сменой пароля/выходом и проверки ролей на изолированных данных.
- Проверены vladimir-CompName и /home/vladimir/Documents/TakeRoom; Git-root — prog/. М09 Done подтверждён по плану 0007.
- AccountsFacade имеет login/validateSession/logout/changePassword. validateSession возвращает AccountIdentity БЕЗ expiresAt. Поэтому GET ниже возвращает существующий AccountResponse; SessionResponse остаётся ответом login. Расширять фасад и contracts не требуется.
- AccountIdentity содержит credentialRevision: mapper выбирает только id/type/email/status, не сериализует identity целиком.
- ZodValidationPipe, упомянутого rules/backend.md, в проекте нет. Его создание включено в S03a.
- AppConfig имеет CORS_ORIGINS, но не APP_ORIGIN. nginx дописывает X-Forwarded-For; предлагаемый API его игнорирует.
- Есть Make browser-install/sh/auth-probe/auth-probe-db, Playwright, Vite и UI-kit; специального М10 HTTP/browser target пока нет.
- Предсуществующие правки http-client.ts и untracked http-client.spec.ts сохранить. Перед S04 сверить актуальный diff.
- При расхождениях с исходными Milestones/Verification выше действует это уточнение. Историческая запись об отсутствии persistence устарела.

### HTTP transport — Proposed
| Method/path | Input | Success | Access |
|---|---|---|---|
| POST /api/v1/auth/sessions | CreateSessionRequest | 201 SessionResponse + cookie | Origin/header; предыдущий cookie передать login для отзыва заменяемой сессии |
| GET /api/v1/auth/sessions/current | без body | 200 AccountResponse | валидная сессия |
| DELETE /api/v1/auth/sessions/current | без body | 204 + очистка cookie | Origin/header; logout идемпотентен без валидной сессии |
| PUT /api/v1/auth/password | ChangePasswordRequest | 204 + очистка cookie | Origin/header + сессия; targetId только из actor |

- Controller вызывает фасад; guard не заменяет повторную авторизацию внутри transaction М09. Нет targetId/role из body, публичного admin reset или create.
- Cookie: __Host-takeroom-session, Secure/HttpOnly/SameSite=Lax/Path=/, без Domain; Expires из М09. Очистка теми же атрибутами с Max-Age=0. Дублированный/некорректный cookie не выбирается произвольно.
- Cache-Control: no-store ставится до guards/body и сохраняется на ошибках auth routes.
- Изменяющие запросы требуют точного Origin == APP_ORIGIN и X-TakeRoom-Request: 1. Missing/null/foreign/duplicate значения отвергаются. POST/PUT требуют application/json (charset допустим); DELETE без body не требует Content-Type.
- Credentials/blocked/deleted/expired/revoked -> 401 INVALID_CREDENTIALS; чужая роль -> 403 ACCOUNT_ACCESS_DENIED; Origin/header -> 403 REQUEST_ORIGIN_REJECTED.
- Invalid body/malformed JSON -> 400 VALIDATION_ERROR; неподдерживаемый media type -> 415 UNSUPPORTED_MEDIA_TYPE. Ошибки следуют ApiError, без input/raw exception/секретов.
- Domain kind mapping сохраняется (422/403/409/401); ACCOUNT_CHANGED остаётся 409. Неверный currentPassword не меняет credentials.
- AUTH_RATE_LIMITED -> 429, Retry-After=max(1,ceil((retryAt-serverNow)/1000)); AUTH_BUSY -> 429, Retry-After: 1. Нет автоматических повторов credentials.
- Transport mapping не добавляет domain kind 429. Raw token/hash/digest/credentialRevision не возвращаются JSON.

### Origin/proxy — Proposed
- Один APP_ORIGIN: сериализованный origin без userinfo/path/trailing slash/query/fragment. HTTPS либо HTTP только localhost/127.0.0.1/[::1]. Проверять URL parser и точное равенство origin.
- Dev default: http://localhost:<WEB_PORT, default 5173>; demo: http://localhost:<WEB_DEMO_PORT, default 8080>. Override APP_ORIGIN для текущего HTTPS tunnel описать в .env.example.
- Убрать CORS_ORIGINS/enableCors: только same-origin /api proxy. Не вводить cross-origin allow-list.
- Не включать trust proxy; X-Forwarded-For и CF-Connecting-IP не определяют client IP. Использовать socket.remoteAddress; при отсутствии отказ, без произвольного fallback.
- За proxy лимит 100/IP/15 min общий для его пользователей; 10/email/15 min сохраняется. Это безопасный режим М10, не per-user IP за Cloudflare.
- Настройка доверенной proxy-цепочки требует отдельного решения. Tunnel не запускать/не менять ради приёмки, Secure не ослаблять ради LAN HTTP.
- Неверный конфиг останавливает startup без печати значений. Origin проверяется раньше credentials; это CSRF boundary, не аутентификация небраузерных клиентов.

### UI — принято владельцем; техническая конкретизация
- /login: русский текст, labels/autocomplete, pending/единичный submit, явные 401/429/network errors.
- После входа -> /account: только собственный email/type, ссылка /account/password и выход. Все три роли, включая мастера без города; предметные кабинеты не имитируются.
- /account/password: current/new password по contracts (12–64 Unicode code points без trim/normalization); успех -> очистка cache и /login с сообщением о повторном входе.
- Приватный URL ждёт session query без приватного содержимого; 401 -> /login; forbidden -> отказ; network/5xx -> ошибка с ручным повтором. Без произвольного returnTo.
- Reload использует GET. Logout/401 отменяют in-flight приватные queries и удаляют cache до следующего входа. Поздний ответ предыдущего пользователя не восстанавливает данные.
- Пароли живут только локально на время ввода/запроса, не в Query/Mutation cache, localStorage, URL или глобальном state. Нельзя сохранять password-bearing mutation variables.
- AuthRoute поддерживает допустимые роли; /account и пароль доступны всем. Проверка чужой роли — в probe-only fixture, без фиктивного production admin endpoint.
- UI-kit и Storybook используют те же формы. fetch только в shared/api; responses через schemas, 204 как отсутствие тела.

### Постоянные функциональные probes — Proposed
- scripts/auth-http-probe.mjs создаёт UUID-run/БД через существующий auth-probe-db.mjs, проверяет ownership и применяет существующие миграции только туда.
- М09 allocator сохраняет prefix takeroom_m09_probe_<runId> и marker в .cache/m09-probe/<runId>/state.json; отчёт М10 — .cache/m10-probe/<runId>/results.json.
- Synthetic admin/owner/practitioner существуют только в owned БД, случайные пароли только в памяти. Это auth fixtures, не реализация М11/holding/profile.
- Настоящее Nest приложение/БД/guards на свободном loopback-порту. Probe-only GET /api/v1/probe/admin: anonymous 401, owner/practitioner 403 без payload, admin 200. Controller подключается только runner, отсутствует в AppModule/runtime.
- Общий bootstrap-app.ts используется main.ts и probe, чтобы prefix/versioning/filter wiring совпадали.
- Browser runner запускает настоящий web с same-origin proxy на свободном localhost-порту; APP_ORIGIN равен точному origin запуска. Playwright работает через tools Docker/Make на local.
- Chromium должен реально сохранить и отправить Secure __Host-cookie при reload. Если откажет — blocker и отдельное согласование HTTPS, не Secure=false.
- HTTP cases: happy path; uniform login errors; missing/foreign/null/duplicate Origin/header; invalid/non-JSON body; flags/очистка cookie; no-store; 429/Retry-After; forged forwarded IP; password change revokes все sessions; logout сохраняет другое устройство.
- Session cases: expired/inactive/revoked/blocked/deleted; login replacement; wrong role direct API.
- UI cases: login success/failure, pending double submit, reload/direct URL, неверный currentPassword, Unicode new password, повторный вход, logout/repeat logout, второй пользователь без stale cache, 401/403/429/network states, late response после logout.
- AUTH_BUSY mapping допустимо детерминированно проверить через DI adapter, явно отметив это в отчёте как mapping case, не нагрузочную приёмку.
- Browser role fixture использует реальный AuthRoute и API; отдельные probe-only router/routes отсутствуют в production router.
- Cleanup закрывает только свои browser/server/pool, удаляет только owned БД после marker check. Это входит в scope; demo не мигрируется/не сбрасывается.
- Отчёт: scenario id/PASS/FAIL/safe reason/revision/dirty. Без raw errors, bodies, rows, cookies, паролей, HAR/traces; screenshot только безопасного UI.
- Пустой case list/неподдерживаемый этап — FAIL. Не выдавать план проверки за результат.

### Точный scope этапов (заменяет старые бюджеты)
Пути относительно prog/. Каждый этап включает этот план и memory/status.md (2 файла). После принятия предложения этапы выполняются последовательно без повторного разрешения.

| Этап | Файлы сверх двух memory | Всего | Gate |
|---|---|---:|---|
| S02 | apps/api/src/platform/config/env.schema.ts; app-config.ts там же; .env.example; compose.yaml; compose.demo.yaml; apps/api/src/main.ts | 8 | C/K/D; startup cases в S02b |
| S02b harness | Makefile; scripts/auth-http-probe.mjs; scripts/auth-http-fixture.mjs; apps/api/src/bootstrap-app.ts; apps/api/src/main.ts | 7 | C/D/P config |
| S03a foundation | apps/api/src/platform/http/session.guard.ts; request-origin.guard.ts; auth-http.error.ts; zod-validation.pipe.ts; domain-exception.filter.ts там же; apps/api/src/modules/accounts/presentation/session-cookie.ts; scripts/auth-http-cases.mjs | 9 | C/D; функциональная проверка в S03b |
| S03b endpoints | apps/api/src/modules/accounts/presentation/auth.controller.ts; apps/api/src/modules/accounts/accounts.module.ts; scripts/auth-http-probe.mjs; scripts/auth-http-cases.mjs; scripts/auth-http-fixture.mjs | 7 | C/D/P http |
| S04 client | apps/web/src/shared/api/http-client.ts; apps/web/src/features/auth/api/auth.ts; model/use-session.ts; model/use-auth-actions.ts; index.ts внутри auth; apps/web/src/app/query-client.ts | 8 | C/D; функциональная проверка B |
| S05 login/account | apps/web/src/features/auth/ui/LoginForm.tsx; apps/web/src/pages/login/LoginPage.tsx; index.ts в login; apps/web/src/pages/account/AccountPage.tsx; index.ts в account; apps/web/src/features/auth/index.ts; apps/web/src/app/router.tsx | 9 | C/D; визуальная проверка B |
| S06 password/logout | apps/web/src/features/auth/ui/ChangePasswordForm.tsx; ui/LogoutButton.tsx и index.ts внутри auth; apps/web/src/pages/password/PasswordPage.tsx; index.ts в password; apps/web/src/app/router.tsx; apps/web/src/pages/account/AccountPage.tsx | 9 | C/D; функциональная проверка B |
| S07 guards/browser | apps/web/src/app/AuthRoute.tsx; router.tsx в app; apps/web/src/features/auth/ui/AuthForms.stories.tsx; scripts/auth-browser-probe.mjs; scripts/auth-browser-cases.mjs; scripts/auth-http-probe.mjs; Makefile | 9 | C/D/B |
| S07b role fixture | scripts/auth-role-probe/index.html; scripts/auth-role-probe/main.tsx; scripts/auth-browser-probe.mjs; scripts/auth-browser-cases.mjs | 6 | C/D/B |
| S08 acceptance | memory/plans/0002-development-plan.md; memory/plans/0002-development-map.html | 4 | C/D/P all/B; все cases PASS + cleanup |

Если лимит 300 строк потребует ещё case-модуль, заранее пересчитать scope; не превышать 10 молча. C не заменяет функциональную приёмку; промежуточные этапы не доказывают весь М10.

### Точные команды
Каждая выполняется с префиксом ssh taskstree-local и одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom &&.
- C: make -C prog SHELL=/bin/sh check.
- K: make -C prog SHELL=/bin/sh config-check.
- D: git -C prog diff --check; untracked план дополнительно проверить на trailing whitespace.
- P config: make -C prog SHELL=/bin/sh auth-http-probe stage=config.
- P http: make -C prog SHELL=/bin/sh auth-http-probe stage=http.
- P final: make -C prog SHELL=/bin/sh auth-http-probe stage=all.
- B: make -C prog SHELL=/bin/sh auth-browser-probe.
- Если нет Chromium: существующий make -C prog SHELL=/bin/sh browser-install через тот же SSH.
- Новые P/B targets пока НЕ существуют: их создание — S02b/S07. Рецепты запускают db/build contracts/api/runner в tools; browser использует установленный Vite и Playwright. Нет новых сервисов/зависимостей.
- Форматирование только изменённых файлов установленным Prettier через make sh, не глобальный format чужих правок.

### Исторический итог S01 (gate затем принят владельцем)
S01 конкретизирован. Новые dependencies/contracts schemas/services/миграции не требуются. Нужно принять конкретные API/config/probes выше: prog/AGENTS.md §2 требует explicit approval для public API/config, §3 — согласование plan milestones. UI и isolated fixtures повторно не согласуются.
После принятия выполнить весь М10 по исходному поручению, без остановки после каждого milestone. S02+ пока не запускались; runtime/БД не менялись, функциональных результатов нет, М10 не завершён.

## Execution 2026-11-01
- Owner accepted concrete S01 and full М10 execution. S02 implemented; checks pending. API/config/probes no longer Proposed for execution.
- S03a scope correction: session.guard.ts lives in modules/accounts/presentation (not platform/http): platform cannot import AccountsFacade per ESLint/architecture. Same budget, no dependency weakening.

- S02: C/K/D PASS. S02b: shared bootstrap + config harness written; validation pending.

- S02b: C PASS, config probe 3/3 PASS (.cache/m10-probe/e9ce8445d52247ca9be0b67ebb6f99ac/results.json). S03a: typecheck PASS; lint found redundant generic argument, corrected. S03b includes bootstrap-app.ts for pre-parser no-store/Origin middleware (8 files including memory); scope required by error-path acceptance.

- S03a/S03b: make check PASS; HTTP probe 17/17 PASS (.cache/m10-probe/8b26edb662c043fcbb765c4f2d624819/results.json), owned БД удалена. S04 реализован: credentials только в локальном async action, revision/abort предотвращают late response. Проверки pending.

- S05: LoginForm/LoginPage/AccountPage and routes added; functional UI acceptance remains S07.

- S04: C and existing HTTP-client regression 1/1 PASS. S06 password/logout UI implemented. S07 adds pages/home/ui/HomePage.tsx for discoverable account entry (10 total with memory), required for end-to-end entry flow.

- S05/S06: check PASS after replacing deprecated React FormEvent with installed SubmitEvent. S07 guards/browser runner in progress.

- S07 stories use AuthForms.stories.js (same CSF metadata pattern as existing UiKit.stories.js), replacing planned .tsx without changing budget. Production forms shared; stories never call API.

- S07b role fixture uses main.js rather than main.tsx: permanent probes follow existing JavaScript runners, import actual AuthRoute/query client, and build with installed Vite. No app test route/config/dependency added.

## История: handoff — browser retry gate, 2026-11-01 (разрешён владельцем, исправлен)

- S02 config, S02b runner, S03a/b HTTP, S04 client, S05/06 forms and S07 guards implemented; S07b fixture written but not yet executed successfully. S08 NOT complete.
- Latest successful make check preceded the final browser-driven cache fix and S07b additions; final code still needs formatting and make check. Existing HTTP-client regression 1/1 PASS; config 3/3 and HTTP 17/17 PASS.
- Three consecutive auth-browser-probe invocations failed. Run 1 f67f762d13964c07b694dcf30cc7821a: 2 PASS/8 FAIL. Run 2 3316ee0bcc814ad49f0998d5e144f84d: 1 PASS/2 FAIL, diagnostics prove /account/password stuck on session loading after HTTP 401.
- Cause fixed: QueryClient.clear removed the active session query and stranded the observer. clearSession now cancels queries, removes private queries except the observed session key, clears mutations and sets that existing session to null. Late-response revision protection remains.
- Run 3 0090dc4082bb4acb9c01871f7b1fff3a: 8 PASS/2 FAIL. Report .cache/m10-probe/0090dc4082bb4acb9c01871f7b1fff3a/browser-results.json.
- Confirmed: anonymous direct-route redirect; visible invalid-login error; real Secure __Host-cookie and reload; logout/next user without old account; rate-limit UI; pending duplicate-submit/network error; owned-resource cleanup.
- Remaining product defect: PUT /api/v1/auth/password succeeds (204), but clearSession causes AuthRoute redirect to /login which races PasswordPage navigation to /login?changed=1. Probe times out waiting for the success notice. Coordinate this transition without delaying security cleanup or weakening the assertion.
- The second FAIL row is runner stop before dependent role cases, NOT a second product defect. The revoked-session row must be revalidated independently: because the preceding password case failed, the page was already logged out, so that PASS does not prove revocation of a logged-in UI session.
- Role fixture, late HTTP/query response rejection and no-browser-error aggregate remain unverified in the final run. Fix dependent-case gating/setup so each scenario has a valid starting state, not accidental PASS after prior failure.
- AUTH_BUSY mapping is an explicit DI adapter case, not real load evidence. HTTP/browser probes create/migrate/drop only allocator-owned databases; all three browser runs recorded successful cleanup. Demo DB/runtime untouched.
- Next: owner decision to continue beyond three consecutive failing browser checks under prog/AGENTS.md §2. No automatic fourth run. After permission fix transition, isolate revoked-session case, verify role fixture and race cases, complete missing acceptance (wrong-current UI, repeated logout/browser forbidden/network session), format ONLY own changes, final check + P all + B + Storybook build, update roadmap/dashboard/status.
- Scope corrections: guard in accounts/presentation; Storybook AuthForms.stories.js follows existing JS CSF pattern; role fixture main.js imports actual application components. S07b adds no production routes.
- No commit/push, dependency install, demo migration/reset, or VM project artifacts. git diff --check PASS at handoff. Existing unrelated drafts/roadmap/http-client regression preserved.

## Resumed 2026-11-01
- Owner explicitly authorized continuation after the three-failure gate. Prior attempt history retained.
- Correction substage (9 files including plan/status): use-session.ts, use-auth-actions.ts, auth/index.ts, AuthRoute.tsx, PasswordPage.tsx, query-client.ts, LoginPage.tsx. A non-secret session exit reason is set before clearing session; AuthRoute owns the password-success redirect, avoiding competing navigation. Unauthorized actions show a re-login notice even if the cookie is still valid (wrong current password).

- Resumed browser run 61763686af1d4024bcd7c7bead579f28: all 12 primary UI scenarios PASS, cleanup PASS; fixture setup failed because UI-kit exposes import but not require. Fixed fixture alias to installed import entry. Product password redirect and independently prepared revocation scenario now PASS. Formatting exposed function-size limits in two forms; local form-state hooks separate submit logic from markup without rule exceptions.

- S07/S07b: C PASS, browser 17/17 PASS (.cache/m10-probe/68dd21de59ff4e599208281378cb25fb/browser-results.json). Final evidence substage: auth-http-edge-cases.mjs + HTTP runner for actual duplicate raw headers, parser-order and CORS checks; browser runner/Makefile add revision/dirty and safe empty-login screenshot (6 files with memory). Existing HTTP case file already 297 lines, hence separate security-boundary module.

- Final raw-header harness initially omitted Host (Node rejected the raw request); unguarded JSON.parse interrupted cleanup. Fixed request Host and safe rejection; owned leftover ab8608dbf2a54be196b7810c6e5544b6 removed through auth-probe-db ownership guard. This was probe transport, not a product failure.

## Final acceptance — 2026-11-01

- C: make -C prog SHELL=/bin/sh check — финальная types/lint проверка после всех кодовых правок PASS.
- K: config-check для dev и COMPOSE="docker compose -f compose.yaml -f compose.demo.yaml" — PASS.
- P: make -C prog SHELL=/bin/sh auth-http-probe stage=all — 23 PASS/0 FAIL. Отчёт: .cache/m10-probe/efe92cc632cb4f808bb8b390a9b654e2/results.json.
- B: make -C prog SHELL=/bin/sh auth-browser-probe — 17 PASS/0 FAIL/0 SKIP. Отчёт с revision/dirty: .cache/m10-probe/ffb67e5383ce48098cc721ef403e7149/browser-results.json.
- Пустая форма входа визуально проверена по .cache/m10-probe/ffb67e5383ce48098cc721ef403e7149/login.png. Артефакт хранится только на local внутри проекта.
- make -C prog SHELL=/bin/sh storybook-build — PASS, каталог содержит те же LoginForm/ChangePasswordForm. Неблокирующие предупреждения: Node module.register deprecation и размер чанка Storybook >500 kB; зависимости/настройки ради них не менялись.
- Существующий regression: make -C prog SHELL=/bin/sh test F=apps/web/src/shared/api/http-client.spec.ts — 1/1 PASS; прежнее поведение HTML gateway errors сохранено. Новые unit-тесты/полный suite не добавлялись.
- HTTP подтверждает safe DTO/cookies, Origin/header/parser ordering, raw duplicate headers/cookies, no-store, closed CORS, persistent 429/Retry-After, uniform credentials failures, replacement/logout/password revocation, expired/inactive/blocked/deleted access, server role guard.
- Browser подтверждает действующую Secure cookie/reload, login/password/logout, неверный текущий пароль, независимый отзыв сессии, смену пользователя, forbidden/network/429 UI, единичный submit, роль через реальный guard и direct API, отмену/отбрасывание поздних ответов. Production не содержит probe routes.
- AUTH_BUSY — детерминированная проверка transport mapping с DI adapter; не новая нагрузочная приёмка.
- Все принадлежащие этой работе БД очищены, включая аварийный raw-header run через штатный ownership guard. Demo БД/данные/контейнеры API/web не мигрировались и не обновлялись. Публичный HTTPS tunnel не проверялся; localhost cookie gate пройден.
- Принятый proxy режим: socket IP, без trust proxy; пользователи за одним proxy делят IP limit. UI не ограничивает мастера без города в auth-действиях; предметный city gate остаётся М22a.
- Roadmap/дашборд показывают М10 Done: 12 готово, 1 в работе, 40 не начато. Следующий М11 не запущен. Commit/push не выполнялись, существующие сторонние правки сохранены.

- Final handoff verification: git diff --check PASS; dashboard JSON/SVG counters and roadmap SHA-256 consistent (12/1/40); scoped source whitespace/300-line limits PASS; pg_catalog confirms 0 remaining databases for all nine owned М10 DB runs.
