# Техническое задание MessageBox V4+

Дата: 2026-11-09. Статус: **проект для согласования**, реализация не разрешена.
Источник: MessageBox/worktrees/v3, SHA `c5148946340d06c9549ea3a539daab723c88fad5`.
Результат размещается в `/home/vladimir/Documents/MessageBoxV4+/prog` на `vladimir-CompName`.
Подтверждённые ответы: [requirements-confirmed.md](requirements-confirmed.md). Предлагаемая архитектура: [architecture.md](architecture.md). Приоритет: прямое поручение владельца → постоянные SSH-правила → применимые правила prog → предложения этого документа.

## 1. Цель, границы и статус доказательств

Переписать MessageBox V3 согласно правилам prog, сохранив **все существующие функции и значимые ограничения**, и добавить создаваемые администратором клиентские пространства полного сервиса, дополнительные доступы, SDK/API и единый вход из соседней системы, iframe всей платформы и отдельного диалога с доступом по организации, роли и разрешениям сессии/диалога.

На данном этапе создаются аудит, ТЗ, архитектурные предложения, задачи и дашборд зависимостей. Изменение продукта, запуск сервисов, подключение провайдеров, миграция действующих данных, переключение, commit/push не входят в поручение. Все проверки продукта ниже — **будущие критерии**, не проведённые проверки.

«Сохранить всё» означает каждый обнаруженный UI/API/domain/provider/integration/storage сценарий, включая редко используемые действия и защиту от гонок. Это не перенос дефектов или небезопасных обходов. Отказ от подтверждённой функции требует отдельного решения владельца; смена архитектуры не является причиной исключить функцию. Статический код доказывает наличие реализации, но не успешную работу текущего провайдера или развёртывания. Документированные пожелания и неподтверждённые сценарии не становятся реализованным baseline.

Не включаются автоматически: массовые рассылки/макросы, полнотекстовый поиск сообщений, редактирование/реакции/forward/reply, импорт переписки до подключения, исходящие poll/location/sticker/contact, публичный чат-виджет, универсальные webhooks, экспорт пользователем, биллинг, самостоятельная регистрация клиентов. Добавлять их можно только по найденным доказательствам V3 либо новому поручению. Миграция уже сохранённой V3 истории обязательна и отличается от импорта истории мессенджера.

## 2. Термины и роли

- **Платформа** — управляющий контур всех клиентских пространств.
- **Клиентское пространство / tenant** — изолированная копия возможностей MessageBox для организации. Владелец подтвердил «Изолированные кабинеты в одной платформе»: логическая модель принята (D01); конкретная DB/process стратегия остаётся техническим решением.
- **Организация** — граница доступа, подтверждённая владельцем. Предложение: одно пространство соответствует одной организации; несколько организаций внутри клиента требуют отдельной модели до реализации (D02).
- **Владелец клиента** — управляющий своим пространством и дополнительными доступами. Не тождественен платформенному администратору.
- **Сотрудник** — пользователь клиента с локальной ролью V3 manager/supervisor/admin и назначениями групп/каналов. Роль владельца является предлагаемым новым полномочием, а не молчаливым переименованием legacy admin.
- **Subject / диалог** — агрегированная клиентская переписка; **conversation** — конкретный канал/account; **рабочая сессия** — владение обработкой и историческая граница доступа; **auth session** — сеанс входа. Они не взаимозаменяемы.
- **Интеграция** — доверенная конфигурация конкретного клиента и внешней системы; **external subject** — непрозрачный идентификатор пользователя внутри конкретного issuer/integration.

Предлагаемая матрица полномочий, требующая D02:

| Субъект | Разрешённый контур | Ограничения |
|---|---|---|
| Администратор платформы | Создать/приостановить пространство, назначить владельца, состояние provisioning | Управление клиентом не даёт автоматически чтения переписки; аварийный доступ только отдельным согласованным механизмом и аудитом |
| Владелец клиента | Возможности tenant admin, сотрудники/группы/каналы/интеграции своего пространства | Не создаёт platform admin; не меняет чужие tenant; не повышает собственный интеграционный scope |
| Tenant admin | Подтверждённые V3 admin действия внутри организации | Межгрупповой доступ только по V3 правилам; без межорганизационного доступа |
| Supervisor | Подтверждённые V3 supervisor права | Не считать полным admin по названию; точные ACL следуют backend-аудиту |
| Manager | Разрешённые группы/история, свои рабочие сессии и каналы | Открытие диалога не присваивает владение; пустая selected send policy запрещает отправку |
| Внешний пользователь | Пересечение локального membership, роли, ACL и launch scope | Внешние claims не могут выдать роль/tenant/dialog произвольно |

Один identity может иметь несколько memberships только после решения D02. Переключение организации требует новой server-validated сессии/контекста, очистки cache/draft/media и не наследует scope другой организации.

## 3. Функциональные требования и приёмка

ID стабильны и используются в tasks.json. Каждый критерий применяется к standalone и embed, когда действие доступно по scope; сервер обязан проверять запрет независимо от наличия кнопки.

| ID | Требование | Проверяемый результат |
|---|---|---|
| FR-001 | Полный реестр паритета | Каждая capability аудита привязана к будущей задаче и сценарию проверки; нет молча отброшенных ID. Статус «не поддерживается провайдером» сохранён явно; неизвестное не считается passed. |
| FR-002 | Вход, восстановление и завершение auth session | Вход по email/паролю, restore, logout; ошибочный вход безопасен; блокировка/revoke/выход прекращают API и очищают UI, draft, media, subscriptions; поздний ответ не возвращает данные (UI-001,043). |
| FR-003 | Пользователи и дополнительные доступы | Создание/редактирование/блокировка, роли manager/supervisor/admin, группы и inherit/selected send policy; временный пароль и секреты не возвращаются повторно; пустой selected запрещает отправку (UI-038–039). |
| FR-004 | Аккаунты и авторизация провайдеров | Create/rename/enable/disable/delete, QR refresh/expiry, code/password, Telegram app ID/hash, connector endpoint/readiness и диагностика; отключение не продолжает новые send/receive; удаление сохраняет предусмотренную историю/контакты (UI-033–037). |
| FR-005 | Рабочее место, диалоги и история | Deep links/back/forward, Все/Очередь/Мои, группы/account filters, пагинация, текущий локальный поиск имени, unified timeline/session events; доступная история не расширяется передачей. Не объявлять локальный поиск полным серверным (UI-002–005,012–014). |
| FR-006 | Отправка, статусы, чтение и вложения | Text/emoji/document/voice, drafts in memory, sender identity, receipts, retry только retryable, read только видимого inbound при own session; upload/send связаны с tenant/subject/generation. Сохранить все фактические лимиты и safe fallback (UI-015–026). |
| FR-007 | Realtime, отзыв и восстановление | Упорядоченные scoped events, dedup/resync, ручное обновление; stale блокирует mutations, критическое отсутствие подтверждения маскирует workspace; revoke отменяет незавершённые requests/recording/calls. V3 20с mask сохраняется до отдельного согласования (UI-043). |
| FR-008 | Контакты, разрешение адресов и привязка | Create/list/search/pagination, multiple messenger identities, new conversation по capabilities, bind существующего/нового контакта с conflict handling; resolve не начинает сессию/отправку (UI-006–007,011–012). |
| FR-009 | Расширенное входящее содержимое, сторис и сообщества | Protected avatars, text/image/video stories с expiry, stickers/TGS/WAS/webm и reduced-motion, polls read-only/vCard/location fallback; hierarchy discovery/open и can_open сохраняются (UI-024–028). |
| FR-010 | Голосовые звонки и медиатранспорт | Отдельные входящий/исходящий capabilities, direct-only при своей сессии, start/answer/reject/mute/hangup, lease/ownership, prepared recovery без autodial, Telegram service lines. UI не считается доказательством live E2E WA/MAX/TG (UI-029–031). |
| FR-011 | Рабочие сессии, группы и очереди | Start/claim/end/transfer, version/generation/assignment/idempotency; явное подтверждение канала после transfer, исторические group boundaries, archive/purge/resume с подтверждением; blind retry опасных действий запрещён (UI-008–010,032,039). |
| FR-012 | Существующие интеграции и API | Создание/изменение/disable, RS256 issuer/audience/public key/origins, rotation integration token, external-subject mapping только на active user; bearer секрета показывается один раз. Контракты V3 инвентаризировать до замены (UI-040). |
| FR-013 | Существующий iframe отдельного диалога | Сохранить одноразовый code, независимый обмен без ambient cabinet cookie, bearer только в памяти, scoped role/ACL, bind/community scope revisions, полный допустимый набор диалоговых действий; не расширять его до глобального кабинета (UI-041–042). |
| FR-014 | Администратор создаёт клиентское пространство | В одной управляемой операции создаются изолированный tenant и владелец; состояния provisioning/active/failed, повтор с тем же ключом не дублирует клиента; неполный tenant не становится доступным. Копируются возможности/шаблон, а не чужие данные и credentials. |
| FR-015 | Изоляция и жизненный цикл клиентов | Tenant обязателен для всех ресурсов, файлов, provider accounts, events, jobs, cache и integration mappings; приостановка перекрывает новые пользовательские операции и обработку согласно согласованной политике. Удаление/retention/возобновление требуют D10, не реализуются как скрытый purge. |
| FR-016 | Владелец, сотрудники и локальное управление | Клиент получает полный предусмотренный сервис и свои дополнительные доступы; назначение роли/группы не превышает actor authority; последний владелец не удаляется без согласованного переназначения; все действия аудируются. |
| FR-017 | Внешняя identity и единый вход | Сервер проверяет доверенного issuer/client, подпись/ключ, audience, exp/nbf, replay и локальный mapping; отсутствующий/disabled mapping не создаёт автоматически привилегированного пользователя. Соседняя система и IdP выбираются D03. |
| FR-018 | SDK/API интеграции | Документированный версионированный серверный launch API и браузерный mount/openDialog/dispose/events lifecycle; SDK не содержит integration secret/private key, не доверяет browser role/tenant. Повтор/timeout/revoke имеют явные результаты, compatibility policy и примеры обеих интеграций. |
| FR-019 | iframe всей платформы | Внешний пользователь открывает полный разрешённый кабинет своей организации без повторного ввода локального пароля; доступны все его функции, включая управления при соответствующей роли. Full scope выдаётся отдельно от dialog scope; deep navigation не теряет организацию. |
| FR-020 | Отдельный диалог и standalone переход | Диалог доступен в пользовательском контексте отдельно от full iframe. Подмена dialogId/tenant/URL не расширяет доступ; открытие новой вкладки проходит новый проверенный bootstrap/локальную auth, bearer в URL не переносится. |
| FR-021 | Пересечение organization, role и session/dialog ACL | Любой read/list/search/send/readmark/media/story/call/stream/bind/delete проверяет active membership AND role AND resource tenant AND актуальный ACL AND launch scope. Обход через прямой API, списки, counts, URL медиа и события даёт нулевую утечку. |
| FR-022 | Администрирование, диагностика и внешний вид | Account logs с pagination/filter/refresh, capability truth, connector settings, appearance themes/accents с безопасным storage fallback; новый UI сохраняет действия и объяснения uncertain outcome, не маскирует их toast success (UI-035–037,044–045). |
| FR-023 | Миграция сохранённых данных и поведения | Инвентарь схем/файлов/credentials metadata, mapping legacy IDs, организации/группы/пользователи/история/receipts/session boundaries/media; сверка counts/checksums/ACL projections, quarantine неоднозначных строк без потери оригинала. |
| FR-024 | Совместная работа, переключение и откат | Единственный владелец provider session и исходящих команд, fencing ingress/egress; повторяемый dry-run, согласованное окно, backup restore drill, критерии abort и обработка новых V4 записей при rollback. Простое переключение URL не считается откатом данных. |
| FR-025 | Соответствие правилам prog | Nest modular monolith, React FSD, Zod contracts, schema/module ownership, Docker/Make/local SSH; новые пакеты/API/dependencies/transport/UI исключения через ADR до реализации; TakeRoom history не используется как MessageBox requirement. |
| FR-026 | Безопасность и конфиденциальность | No secrets in logs/URL/localStorage; exact allowed origins, CSRF/CORS/CSP, replay protection, минимальный scope/TTL, ограничение загрузок и provider endpoints, безопасные errors и немедленный revoke; негативная матрица tenant/role/iframe обязательна. |
| FR-027 | Надёжность, производительность и наблюдаемость | Durable commands/outbox/inbox и idempotency где нужны внешние side effects, measured latency/error/backlog per tenant без содержимого сообщений; budgets/quotas согласуются после baseline, нет выдуманного SLA. |
| FR-028 | Доказательная приёмка | Для каждого audit ID: источник → FR → task → acceptance evidence. Матрица positive/negative/race/recovery/role/provider/embed/mobile, отдельные runtime и static результаты. Все gates закрыты до запуска соответствующих работ. |

### Зафиксированные границы V3, которые нельзя исказить

UI и backend документируют: документ — один файл, effective min(provider, 50MiB = 52 428 800 байт); voice — до 10мин/20MiB, но effective WhatsApp limit 16MiB; avatar JPEG/PNG до 2МБ; read batch до 100/debounce 200мс; звонки polling 2с/lease 5с. Эти значения взяты из кода через UI-аудит, а не измеренный предел производительности; backend/provider аудит может уточнить effective contract. Сервер и UI должны использовать единый согласованный лимит.

Три состояния capability: true/false/unknown; отдельно incoming/outgoing и connector ready/account connected. Telegram accepted не означает доставку устройству; read подтверждается provider. История до подключения не обещается. При неопределённой отправке/удалении/звонке требуется reconciliation, не автоматический повтор. Исторический group access не эквивалентен текущей группе контакта.

## 4. Сквозные сценарии приёмки новых возможностей

1. Platform admin создаёт A и B, каждому owner. Owner A создаёт сотрудника и подключает разрешённый provider account; owner B не видит его IDs, counts, avatars, diagnostics, credentials или events. Повтор provisioning не создаёт второго владельца/пространство.
2. Сотрудники A с разными группами открывают один subject: каждому выдаётся собственная разрешённая projection истории. Manager не отправляет в чужой active session; после claim/version race один победитель, второй получает conflict.
3. Доверенная внешняя система запускает full iframe для A:user1. User1 видит только доступные страницы/диалоги A. Подмена внешним браузером role/admin/org или dialogId не действует; mapping изменяется только доверенным control API.
4. Та же система запускает dialog iframe. Навигация/подмена API не открывает глобальный список. Явно разрешённые bind/community переходы используют серверно пересчитанный scope, без накопления прежних разрешений.
5. Tenant/user/integration блокируется при активном iframe, upload и звонке. Новые команды запрещены, сервер закрывает subscriptions/media leases, UI скрывает содержимое, очищает draft и микрофон; поздние ответы игнорируются.
6. Проверка Safari/Firefox/Chromium с запретом third-party cookies: login loop отсутствует; bootstrap либо работает через согласованный bearer flow, либо даёт объяснимый переход в first-party с восстановлением безопасного контекста. Это будущая browser-матрица, не заявление о поддержке уже сейчас.
7. Повтор launch code, чужой origin, истёкший token, неверный issuer/audience/key, удалённый mapping и подпись не из tenant A отклоняются. Ошибки не раскрывают существование B.
8. Полный parity UI-001–045 проверяется в доступных ролях и типах channel/direct/group/community; 320/375/768/1024/1440px и keyboard-only сохраняют достижимость bind/logout/account filter.
9. Migration dry-run повторяется без дублей. На контрольных данных доказано равенство смысловой истории, разрешений и статусов, а не только количества строк.
10. Откат после новых сообщений V4 не теряет их и не отправляет повторно. При невозможности reverse import используется согласованная forward recovery; невыполнимый RPO блокирует cutover.

## 5. Приёмка и процесс решений

Baseline собирается будущими контролируемыми тестами без отправки реальным адресатам; live provider E2E требует отдельной разрешённой среды и безопасных учётных записей. Для провайдера, который недоступен, статус blocked/unverified, а не passed. Безопасность не проверяется на чужих tenant данных.

Предлагаемые первоначальные performance budgets для D10: p95 обычного read API ≤500мс, p95 появления принятого события в UI ≤2с без задержки внешнего провайдера, первоначальное открытие рабочего кабинета ≤3с на согласованном устройстве/наборе данных; нагрузка, объём истории, число tenants/users и измерительный контур ещё не определены. Это **предложения**, не V3 baseline, договорённость или SLA. Цели RPO/RTO до D07 отсутствуют; запрещено выдумывать нулевую потерю без проверки.

Критерий готовности плана: все ID аудита имеют mapping; все unresolved вопросы имеют decision task; future tasks не помечены done. Критерий допуска реализации: отдельное поручение владельца на реализацию плюс согласованные ТЗ и ADR/контракты для конкретного milestone. Согласование документов само по себе не запускает кодирование. Критерий допуска cutover: parity/security/migration/provider evidence, restore/rollback rehearsal и явное разрешение переключения.

## 6. Реестр решений

| Gate | Требуется выбрать | Блокирует |
|---|---|---|
| D01 | **Подтверждено владельцем:** изолированные кабинеты в одной платформе. DB/RLS/process детали — отдельное техническое ADR | Продуктовая развилка закрыта; техническое проектирование продолжается |
| D02 | Соответствие tenant и организации, owners, multi-membership, mapping legacy admin, точная role matrix | Identity/ACL/SSO/import |
| D03 | Соседняя система, IdP, OIDC или существующий signed launch, logout/renewal | SDK/SSO/full iframe |
| D04 | SDK deliverable, язык/упаковка/versioning, ADR нового workspace package | SDK публикация/интеграция |
| D05 | Исключения HTTP JSON для SSE/media/multipart/WebRTC/provider RPC и схема durable events | Realtime/media/calls/adapters |
| D06 | Перенос дизайна V3/UI kit vs CSS Modules target, сохранение accessibility/тем | Новая UI foundation |
| D07 | Источники данных, mapping, cutover/coexistence, RPO/RTO/rollback ownership | Migration/cutover |
| D08 | Подтверждённая матрица providers и работа со статически найденными противоречиями | Provider acceptance/release |
| D09 | Проверенные доступные версии target stack, зависимости/лицензии и runtime provider strategy | Build/adapter implementation |
| D10 | Retention/delete/quotas, workload/performance budgets, suspension jobs policy | Lifecycle/destructive ops/load acceptance |
| D11 | Базовая линия и разрешённая стратегия отделения наследия TakeRoom без восстановления/очистки чужих изменений; [MB4-001](tasks/MB4-001.md) | Согласование source/target baseline и будущий foundation |
| D12 | Разрешение противоречий поведения V3 и утверждение матрицы parity; [MB4-002](tasks/MB4-002.md) | Ролевая/provider матрица, compatibility и доказательная приёмка |
| D13 | Module ownership, транзакции, ACL revision fences и события; [MB4-013](tasks/MB4-013.md) | Contracts/data model, атомарные команды/ingest, workers и миграция |

D01 подтверждён в указанной продуктовой части; D02–D13 открыты. Архитектура предлагает технические варианты, но не утверждает их. Вопросы, на которые владелец уже ответил, повторно не задаются.

Сопоставление decision → задача: D01 → [MB4-003](tasks/MB4-003.md), D02 → [MB4-004](tasks/MB4-004.md), D03 → [MB4-005](tasks/MB4-005.md), D04 → [MB4-006](tasks/MB4-006.md), D05 → [MB4-007](tasks/MB4-007.md), D06 → [MB4-008](tasks/MB4-008.md), D07 → [MB4-010](tasks/MB4-010.md), D08 → [MB4-011](tasks/MB4-011.md), D09 → [MB4-009](tasks/MB4-009.md), D10 → [MB4-012](tasks/MB4-012.md). D11–D13 указаны в таблице. Полные зависимости находятся в [tasks.json](tasks.json). Подтверждение продуктовой части D01 не означает завершение технической задачи MB4-003; все реализации остаются будущими.

## 7. Источники и ограничения

[UI-аудит](audit/01-ui.md) содержит UI-001–045 и точные source path:line. Остальные аудит-реестры включаются в итоговую трассировку этого пакета и расширяют спецификацию без ограничения функционального охвата только UI. Наличие audit acceptance не означает выполненный тест.

Проверены host/cwd через SSH; прочитаны /home/vladimir/AGENTS.md, prog/AGENTS.md, применимые prog/rules и архитектурные ADR. В корне target отсутствуют AGENTS.md и the-playbook-v3.md/the-playbook-v3.1.md; действуют родительские правила и prog. Наследованные предметные ADR TakeRoom не утверждают роли/сессии/дизайн MessageBox. Отдельные модификации чужой истории не выполнялись.

## 8. Итог аудита всех поверхностей и уточнение baseline

Этот раздел уточняет общие FR после поступления всех семи отчётов. Все критерии сохранения в реестрах UI-001–045, BE-001–041, CH-001–026, INT-001–014, OPS-001–021, TARGET-001–010 и QA-001–045 являются приложениями к ТЗ. Точные source path:line находятся в соответствующей строке отчёта. Их нельзя заменить сокращённым перечнем UI-функций. Реестры будущих CON/INT/OPS/TARGET task proposals — вход задач, а не дополнительные доказательства реализации.

| Реестр | FR и содержание |
|---|---|
| [UI-001–045](audit/01-ui.md) | FR-002–013,022,026,028: все пользовательские сценарии, состояния/recovery/темы/mobile |
| [BE-001–002](audit/02-backend.md) | FR-002–003: auth и user configuration |
| BE-003–008 | FR-005,008: contact/subject/search/cursor/resolve/identity/bind |
| BE-009–013 | FR-003,011,021: groups/history ACL/responsibility/transfer/send policy |
| BE-014–024 | FR-005–007,011,027: transactional send/idempotency/outbox/receipts/ingest/cutoff/timeline/local и provider read |
| BE-025–029 | FR-006,009,026: media/voice normalization/bounded sticker parsing/MAX echo projection |
| BE-030–034 | FR-004,007,011,022: purge/account lifecycle/app settings/diagnostics/realtime |
| BE-035–040 | FR-009–010,013,021: community/avatar/story/calls/call history/embed |
| BE-041 | FR-022–024: targeted maintenance cleanup и process modes, без автоматического cleanup |
| [CH-001–005](audit/03-connectors.md) | FR-004,008,015,026: registry/auth/recovery/addressing |
| CH-006–014 | FR-005–007,027: text/media/partial history/events/ledger/receipts |
| CH-015–020 | FR-009–010: avatar/community/stories/calls/media protection/TG call history |
| CH-021–026 | FR-004,009–010,022–027: reconnect/media jobs/network/app credentials/maintenance/privacy tombstones |
| [INT-001–004](audit/04-integration-security.md) | FR-002–003,014–016,021: company baseline и новая platform hierarchy |
| INT-005–014 | FR-012–013,017–021,026: existing mapping/crypto/exchange/scope/SDK/gateway/revoke/calls/audit |
| [OPS-001–021](audit/05-data-operations.md) | FR-023–024,027: весь manifest SQL/media/SDK/ledger/credentials/cutoffs/cleanup/history/restore, не только business rows |
| [TARGET-001–010](audit/06-target-prog.md) | FR-025,028: dirty baseline/rules/modules/contracts/SDK/transports/schema/versioning/tooling/explicit tests |
| [QA-001–040](audit/07-acceptance.md) | FR-001–013,021–028: regression/race/recovery/provider/migration |
| QA-041–045 | FR-014–028: новая tenant matrix/provisioning/SSO/differential/release gates |

### Обязательные уточнения после backend/provider аудита

1. **Поиск:** UI-005 выполняет локальный display_name substring, а BE-004 API также ищет по display_name+видимому preview. Сохранить обе имеющиеся поверхности; это не полнотекстовый поиск всей истории. Queue unassigned_count — видимые сообщения без session_id по текущим правилам, не синоним inbound unread.
2. **Supervisor:** BE-010 текущие SQL predicates и каноническая спецификация показывают group ACL как у manager; устаревший README о глобальном просмотре не становится правом. Утвердить итоговую role matrix D02, сохраняя безопасную фактическую границу до решения.
3. **Пользователи:** V3 admin меняет имя/роль/пароль/enabled/группы/send policy, но update email/delete/self-service reset/invite не подтверждены. Owner transfer/protection — новое требование проектирования; не заявлять всю account lifecycle реализацией V3.
4. **Идентичность:** глобально уникальный email V3 и company-scoped users не являются готовой multi-membership моделью. Existing company_id не доказывает законченное создание клиентских кабинетов; connector_config/cursors/ledgers требуют отдельной tenancy ревизии.
5. **Receipts:** WA delivered реализован; TG delivery=false, но native direct recipient read реализован; MAX delivered/read не обещаются. UI accepted и Telegram галочки имеют точную семантику, их нельзя унифицировать ложным «доставлено».
6. **Media:** входящий Telegram photo без Document сейчас unsupported_type; dedicated polls/contacts/location там не доказаны. WA имеет расширенный inbound и live stories; MAX contacts/polls реализованы, location/hierarchy не обещаются; MAX story flow не обнаружен и frontend обязан честно закрывать unavailable. Avatar реализован WA/MAX, не TG. Исходящие editor всех rich types не появились от общего DTO.
7. **Calls:** current code всех трёх providers имеет персональные incoming/outgoing audio; старые incoming-only MAX docs устарели. Сохранить outgoing MAX и отдельный uncertainty ledger/device UUID. Durable service call history — только TG. Provider live звук требует самостоятельного подтверждения.
8. **History:** TG bounded100 dialogs×100 messages partial; MAX100 chats×100 messages partial и cutoff; WA только полученный SDK HistorySync, history POST не означает запрос полного архива. First-connected cutoff immutable; импорт не увеличивает старую историю автоматически.
9. **Изоляция не только HTTP:** CH-001 registry service credential + company/account binding, can_register_accounts, jobs/events/media files/cache/network/leases обязательны. Native provider session нельзя клонировать в несколько active runtime.
10. **Операции:** BE-041 targeted cleanup, TG maintenance repair, account diagnostics сохраняются как ограниченные административные инструменты с runbook и dry-run, не публичный generic peer lookup. Универсальный audit browsing/export API не найден; FR-022 не требует его выдумывать.
11. **Frontend parity:** in-memory drafts не переживают browser reload; appearance localStorage не хранит токены. Недостижимость bind/logout/filter на narrow UI — проверяемый риск, а не основание убрать функции.
12. **Ограничения целевой базы:** apps отсутствуют, dirty TakeRoom deletions/ADR/contracts не чистить. Makefile требует будущей POSIX правки; текущие declared versions не доказывают working installation. Никакой bootstrap старого плана не разрешён.

### Минимальная негативная и race матрица

Для каждого endpoint/verb, nested ID, query/cursor, media Range, WS/call ticket, SDK launch и background job перебрать tenant A/B, admin/supervisor/manager/owner, active/blocked, свою/чужую/нет responsibility, current/history group, dialog/full/no integration scope. Проверять отсутствие **данных, метаданных, counts, ошибки существования и side effects** чужого ресурса.

Гонки обязательны: claim/claim; send/close; send/transfer; enqueue/revoke; ingest/ACK crash; unknown/restart/by-key; bind двух subjects; purge/media completion/late event; read/ingest/close; story expiry/fetch; launch exchange/exchange; scope transition/late response; call lease/revoke. Ожидается один разрешённый effect и никакого resurrection после поколения/revision fence.

QA-043 формулирует запрет превращать **dialog-scoped iframe** в глобальный кабинет. Это не запрет нового full-platform iframe FR-019: он получает отдельный подтверждённый purpose, остаётся tenant/role-scoped и не наследуется из dialog bearer. Исторические audit remarks о незаданной physical/logical копии superseded подтверждением владельца D01; неизменённые отчёты сохраняют хронологию.

## 9. Внешние опорные источники

Для будущей browser/security приёмки используются официальные [MDN postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage), [MDN third-party cookies](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies) и [OWASP Multi-Tenant Security](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html), проверенные координатором при подготовке пакета. Их практические следствия описаны в architecture.md: проверка origin/source, отсутствие ставки только на third-party cookies, identity-bound tenant context. Они не заменяют V3 evidence и не являются выполненной проверкой V4.

