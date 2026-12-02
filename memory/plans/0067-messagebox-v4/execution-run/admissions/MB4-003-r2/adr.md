# 0067. MessageBox D01 — техническая изоляция кабинетов

- Status: Accepted — delegated technical acceptance supervisor /root, 2026-11-09.
- Date: 2026-11-09.
- Revision: D01-r2. Рассмотренная D01-r1 сохранена целиком с SHA-256 в revisionHistory отчёта.
- Task: [MB4-003](../plans/0067-messagebox-v4/tasks/MB4-003.md).
- Supersedes: —. ADR 0004 о schema per module сохраняется.
- Decision maker: исполнитель MB4-003 подготовил вариант B; supervisor /root явно принял его после чтения D01-r1 и evidence/checks в рамках делегированного автономного исполнения. D01-r2 фиксирует принятие и exact upstream без изменения механизмов/WRITE scope.
- Owner confirmation: только продуктовая модель «изолированные кабинеты в одной платформе»; отдельного одобрения владельцем RLS/DB-механизмов не зафиксировано.
- Authority: [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md) заменяет историческое planning-only ограничение. Настоящий документ не разрешает live/cutover.
- Evidence and acceptance: [D01 evidence](../plans/0067-messagebox-v4/decision-records/tenant-isolation-design.md). Хеш этой ревизии записан там и в execution result; evidence не является вторым ADR.

## Context

FR-014 требует управляемого идемпотентного создания кабинета и owner; FR-015 — изоляции всех данных и побочных эффектов; FR-025 сохраняет модульные границы prog. INT-001 свидетельствует о company ownership V3, composite tenant constraints и глобальном UNIQUE email. TARGET-007 отличает schema модуля от tenant boundary. Это статические входы, а не подтверждение защищённости приложения.

Один кабинет получает весь согласованный функциональный набор V3 и собственные дополнительные доступы. Создаётся пустое пространство возможностей; сообщения, contacts, credentials, auth sessions и provider authorizations другого клиента не копируются. Контакт переписки не является организацией.

Обязательны одна PostgreSQL БД, schema по bounded context и один application pool по текущему ADR 0004/правилам. Модули читают свои таблицы, взаимодействуют через публичные owning facades/ports. Межмодульные joins/FK и перенос TakeRoom roles/cookies/global lock запрещены.

Принят точный вход MB4-001 D11-r3: стратегия A — preserve in-place, archive=[], только named minimal delta; 1083 tracked-deleted apps не восстанавливать. Его три хеша сверены с handoff supervisor и записаны в evidence/отчёте. Измеренные MB4-001 source V3 c5148946340d06c9549ea3a539daab723c88fad5, target HEAD 5d2f32ef0ca42d7582840528a91cba08a749be0f и branch feat/ui-functional-reaudit-2026-11-03 приняты как upstream evidence, не как независимый повторный замер MB4-003. D01 сохраняет эту базу, не вводит переносов/архивов/restore и не расширяет foundation scope.

## Decision

Выбран вариант B: shared DB + schema per module + tenant-bound repositories + обязательный RLS для tenant-owned persistent rows. Schema-per-tenant/user и отдельная установка приложения на клиента не вводятся. Платформенная конфигурация и инфраструктура общие; полномочия, namespaces и provider state разделены.

### 1. Доверенный контекст и граница доступа

Tenant определяется сервером из проверенной identity/session, активного membership и допустимого назначения интеграции. Path/body/header/cursor/iframe claims — вход для сравнения, а не источник полномочия. Отсутствующий, чужой или неактивный tenant закрывает пользовательский доступ; platform control use case имеет отдельную авторизацию.

Доступ есть только при пересечении tenant, current membership/role, resource ownership, current dialog ACL, historical ACL, session/send policy и integration purpose/scope, где они применимы. Ни tenant-admin, ни platform provisioning не добавляют межорганизационного чтения. Break-glass не определён. Dialog purpose не становится full-cabinet purpose, и full-cabinet purpose не снимает tenant/ACL.

Внутренний scoped context несёт неизменяемый tenant, actor/service identity, проверенное назначение и требуемые access/scope/generation revisions. Он создаётся доверенным application boundary, не десериализуется как authority из пользовательского DTO и не хранится в глобальной mutable переменной. Все owning repositories получают этот context явно; публичных unscoped overload для tenant data нет.

### 2. DB fence и межмодульные ссылки

Каждая tenant-owned строка имеет непустой неизменяемый tenant binding. List/count/lookup/exists/write/delete/upsert/bulk queries ограничены tenant до применения resource ACL и формирования проекции. Predicate проверяется также при update/delete и конфликтной ветке upsert; смена tenant через update запрещена.

Tenant-local business uniqueness включает tenant; provider identity дополнительно account/provider/chat namespace по смыслу ключа. Глобально уникальные internal UUID допустимы, но не становятся разрешением. Внутримодульные связи используют совместимую пару tenant+resource и composite constraints, если обе стороны принадлежат модулю. Межмодульная ссылка проверяется owning facade в общем application transaction/fence по D13; чужие joins/FK не добавляются. Смысл legacy composite FK сохраняется, SQL topology не копируется механически.

Минимальные global control-plane записи: каталог tenant ID/lifecycle и ledger provisioning команд. Их отдельные repositories доступны только platform use cases и не содержат переписку/секреты клиента. Tenant memberships, integration mappings, media descriptors, jobs и provider accounts — tenant-owned. Global identity namespace и email uniqueness остаются D02/D03; новые глобальные business uniqueness constraints без такого решения не вводятся.

### 3. RLS, DB roles и pool lifecycle

RLS — дополнительный барьер от пропущенного tenant predicate; он не заменяет ACL и не защищает от полностью скомпрометированного приложения, которое может подменить свой DB session context.

- Runtime API и workers используют один application pool с непривилегированной ролью: не table owner, не superuser, без BYPASSRLS и без возможности SET ROLE в migration/owner роли. Только необходимые schema/table privileges; нет runtime DDL/TRUNCATE/управления policies/ролями.
- Tenant-owned таблицы имеют ENABLE и FORCE RLS. Coverage включает SELECT, INSERT, UPDATE, DELETE и новые значения при insert/update; tenant predicate обязателен в каждой разрешающей policy либо дополнительно ограничивает их через restrictive policy. Broad permissive OR не должен открыть другие tenants.
- Views, partitions, functions и административные paths не создают обход: runtime не получает прямой доступ к child partition/owner-executed view или SECURITY DEFINER, обходящим tenant fence. Каждая доступная DB поверхность включается в policy/grant inventory MB4-020.
- Missing/empty/malformed context означает deny, не all-rows. Установка tenant — transaction-local из проверенного контекста, до любого tenant SQL; контекст не меняется внутри транзакции. SQL policy, GUC name и DTO не определяются этим ADR.
- На checkout проверяется исходное отсутствие tenant/session-role contamination, затем начинается transaction и устанавливается tenant. Все reads/writes/facades используют тот же connection/transaction port. Контекст ставится до вложенных savepoints; rollback не должен возвращать старую authority.
- После commit, exception, rollback или cancel transaction завершается, исходный пустой context проверяется/восстанавливается до release. Непроверяемый/сломанный connection уничтожается. Session-level tenant assignment запрещён: transaction-local сам по себе не устраняет ранее установленное session значение.
- Prepared statements, reuse A→B, pool exhaustion/reconnect и job handlers проверяются как отдельные fault cases. Ни logger, ни retry callback не выполняют tenant SQL вне scoped transaction.
- Migration/table-owner роль существует вне application pool и не используется API/jobs. Её доступ с обходом RLS допускается только для отдельно разрешённой миграции/maintenance с manifests/reconciliation. FORCE не ограничивает superuser/BYPASSRLS и не мешает owner изменить policy; эти credentials не являются tenant-facing механизмом.

PostgreSQL отдельно предупреждает о bypass для владельцев/привилегированных ролей и integrity checks, а SET LOCAL ограничен текущей транзакцией. Поэтому coverage, privileges, tenant-aware constraints и sanitization ошибок — обязательные условия решения, а не автоматические свойства включённого RLS. Источники и проверенная дата — в evidence.

### 4. Cache, cursors, browser и события

Namespace защищённого cache включает tenant, resource/query/filter и необходимый actor/scope/access revision. Общий provider/object ID не образует общий cache key. Hit не обходит актуальную авторизацию; ошибка cache не разрешает stale protected projection.

Cursor привязан к tenant, actor, query/filter и authority revision; mismatch/revoke запрещает продолжение. Count/preview/order вычисляются по доступной проекции без следов скрытых строк. Browser state разделён по tenant и epoch; logout/revoke/смена контекста очищает sensitive cache/drafts/media и игнорирует late response. Appearance preferences не становятся authority.

Durable события сохраняют tenant/account и generation binding, создаются после соответствующего commit либо через transactional outbox. Subscription/delivery проверяет текущую authority; global fan-out tenant payload запрещён. Invalidation hints не несут переписку и инициируют авторизованное чтение. Transport, event taxonomy и порядок транзакций — D05/D13.

### 5. Media, storage и provider state

Storage key генерируется сервером внутри tenant namespace; filename/path/resource UUID не разрешают доступ. Metadata, preview, download/Range, upload completion, normalization и cleanup требуют tenant+owning-resource proof. Staging/pending artifacts тоже tenant-bound. Cache/CDN/public bucket не обходят серверную авторизацию.

Credential refs, native session files/SQLite/WAL, provider registry и диагностические artifacts имеют tenant+account ownership; secret values не входят в DTO/events/logs. Credentials не копируются при provision. Process/runtime число — D09; отдельный процесс не заменяет проверки, общий процесс не разрешает общий mutable account state.

Входящий callback проверяет private service credential и server-maintained connector/account→tenant binding; payload tenant не выбирает адресата. Worker/provider command сверяет тот же binding, действующее состояние account и generation/lease непосредственно на dispatch boundary. Shared endpoint/service token управляет платформа; tenant не регистрирует чужой UUID и не меняет общий transport.

### 6. Jobs, ledgers, replay и fence внешнего эффекта

Durable job/outbox/inbox/command содержит tenant, account/resource reference, actor/service purpose и revisions/generation, необходимые для восстановления доверенного контекста. Payload — доказательство намерения, а не бессрочное разрешение. Dedup/lease/reconciliation/routing keys включают tenant и owning account namespace; canonical provider event/message identities сохраняют собственные разные ключи.

Worker заново загружает принадлежащий tenant ресурс через owning port, проверяет актуальные lifecycle/ACL/scope и account generation. Пустой scope, чужой account, stale lease/revision или отключённый tenant не приводят к provider I/O. Service ingestion получает ограниченный service principal для конкретного binding, а не tenant-admin bypass. Точный разрешённый служебный режим во время suspension определяет D10; до него новые side effects от такого tenant закрыты.

Линеаризация DB действия определяется commit/fence через D13. Для внешнего эффекта это принятие команды контролируемым dispatch gateway с действующим generation/lease, сериализованное с revoke/suspend. После того как revoke fence победил, старая authority не может пройти gateway. Уже принятый провайдером эффект не обещается отменить; outcome сохраняется и reconciles by key, без нового send.

Проверка «ещё активен» перед await без синхронизации с dispatch недостаточна. Конкретный протокол gateway/lease, renew, lock order, bounded in-flight work и recovery выбирают D09/D10/D13; пока он не реализован и не проверен, внешняя race-гарантия не считается доказанной. Отключённый/stale worker не получает возможность оживить старое событие, файл или send после restart.

### 7. Provisioning и lifecycle

Scope ключа provisioning выбран явно: platform-deployment ID + stable authenticated platform actor ID + client idempotency key. Operation и canonical validated payload входят в fingerprint; другой payload с тем же key конфликтует без выдачи прежнего результата. Session ID не заменяет actor ID. Целевой tenant ещё не существует и не может быть scope этого ключа.

Первый запрос атомарно резервирует ledger и server-generated tenant/owner-operation IDs. Параллельный replay получает ту же операцию после текущей platform authorization; права actor на retry проверяются заново. Идентификаторы и fingerprint сохраняются при crash; автоматический новый tenant на retry запрещён. Retention ledger до решения D10 не должен позволять повторно использовать старый key.

Tenant остаётся provisioning/failed и не получает пользовательского доступа, пока tenant, owner grant и обязательные базовые namespaces не подтверждены. Повтор достраивает ту же операцию через owning ports; failed не превращается в active частично. Неявный rollback с удалением owner/tenant или копирование другого клиента запрещены. Конкретную atomic transaction/recoverable state machine закрепят D13 и MB4-023; owner identity/grants — D02/D03.

Suspended закрывает новые пользовательские действия и старую authority на её fences. Возобновление не оживляет старые leases/sessions/jobs автоматически; допустимый replay, pause/drain, retention/delete/quota — D10. Сроки, destructive policy и SLA здесь не заданы.

### 8. Legacy и совместимость

Legacy company отображается в tenant явно, отдельно для каждой компании. Пользователи, группы, каналы/accounts, messages/sessions и attachments сохраняют ownership, historic ACL и parent associations. Межорганизационные/orphan/ambiguous rows блокируют соответствующий import slice и требуют решения D07; default/bootstrap tenant для них не придумывается.

Глобально UNIQUE email V3 не выбирает новую identity модель. Owner mapping, роли и multi-membership — D02/D03; ID mapping, freeze/cutover/rollback — D07. Существующие TakeRoom данные/ADR/dirty deletions не мигрируют автоматически и не восстанавливаются в рамках D01.

## Alternatives considered

| Вариант одной платформы | DB/app защита и ограничения | Pool, jobs, migration, стоимость |
|---|---|---|
| A: общая БД + schema/module + обязательные scoped repositories, без RLS | Parameterized tenant predicates, composite constraints и public facades защищают при правильном коде. Пропущенный predicate/raw query или ошибочный bulk update не останавливается БД; application role читает все tenants. Storage/jobs всё равно нуждаются в отдельных fences. | Один pool; проще DDL и эксплуатация, меньше policy tests. Миграция ownership остаётся обязательной; application-level isolation regression становится единственным tenant DB барьером. Отклонён из-за размера V3 поверхности и реального риска одного пропущенного scope. |
| B: A + RLS для всех tenant-owned rows | Принятый выбор: второй DB барьер ограничивает пропущенный WHERE. Не закрывает неверно установленный context, ACL внутри tenant, superuser/owner, ошибки constraints, storage и внешние эффекты. | Один pool со строгим transaction/reset lifecycle; workers используют тот же режим. Нужны policy/grant inventory, fault fixtures и review каждого нового table/view. Migration credentials отделены; изменения схемы дороже, fail-closed coverage оправдывает цену. |
| C: DB-per-tenant внутри общей платформы | Сильнее разделение хранения и некоторые blast-radius границы; общий control plane/маршрутизация всё равно должны быть доверенными. Это не отдельная полная установка приложения. | Конфликт с одним pool; потребуются отдельный ADR, routing, множество migrations/backups/leases. Не выбран: нагрузка и эксплуатационный бюджет не заданы, текущие правила не разрешают такую topology. |
| D: schema-per-tenant/user | Не заменяет ACL, shared roles/storage/jobs сохраняют риски; смешивает module ownership и tenant dimension. | Нарушает текущую schema/module модель, умножает migrations и routing. Не выбран; молчаливого компромисса нет. |

## Consequences

Positive: один набор возможностей для всех кабинетов; tenant boundary охватывает DB и недатабазовые поверхности; ошибка одного query predicate дополнительно ограничена RLS.

Cost: явный scope каждого owning port, policy coverage и pool sanitation, durable generation fences и независимые runtime fault tests. RLS не даёт физической изоляции от общего privileged operator, memory/CPU/storage contention или компрометации приложения.

Residual risk: SQL с возможностью подменить context, неверный runtime grant, неправильно scoped cache/media или обход dispatch остаются опасны; timing/resource contention и уже доставленные данные нельзя объявлять устранёнными. Клиент не может «забыть» уже прочитанные bytes; гарантия revoke относится к последующим разрешениям/delivery fences, не ретроактивному удалению из памяти внешнего клиента.

## Unresolved / gates and handoff

- MB4-001: D11-r3 exact baseline ADR/evidence/report прочитаны в релевантном scope и hashes совпали; gate закрыт для документного выбора D01. Текущий outcome completed_with_limitations, D01 technical accepted.
- MB4-004 / D02: организация/tenant, owner/roles/membership; получает tenant и platform/data separation, не предрешённую матрицу.
- MB4-005 / D03: auth/IdP/mapping/logout; получает server-derived authority и purpose separation.
- MB4-010 / D07: company→tenant import и operational gates, без неявного слияния.
- MB4-012 / D10: suspension queues/in-flight, retention/delete/quotas/performance; получает обязательные fences, без заданных сроков.
- MB4-013 / D13: owning module map, transaction context, authority locks/order, atomicity и outbox/events. RLS policies не делают cross-schema ACL joins.
- MB4-020: реализовать DB/repository/RLS/pool requirements и отрицательные fixtures после собственных DAG gates.
- MB4-023: provisioning/lifecycle/idempotency after D02/persistence/contracts; полный набор функций не означает копирование клиентских данных.
- D09 runtime и D05 transport дополняют соответствующие implementation gates; это не новые обратные DAG dependencies D01.
- Только два named документа и execution result; общий status/registry/dashboard/ADR index меняет координатор. SQL, DTO, новые dependencies и product code данным milestone не созданы.

## Acceptance record and revision provenance

| Поле | Фактическая запись |
|---|---|
| Technical acceptance | Supervisor /root, 2026-11-09, в рамках текущего owner mandate; отдельной owner signature нет и она не становится повторным gate |
| Рассмотренная ревизия | D01-r1: ADR SHA-256 942bdc40f7241f952bc5e21327fb737bd31013503948137e745619a2a6a8174e; evidence SHA-256 8bf80c76af469ad490393e851ff02668cc68e85b87d7a90aff3cc29f965300c9 |
| Сообщение | /root → /root/implement_mb4_003, finalization той же задачи: «принимаю как supervisor вариант B shared DB/schema-per-module + scoped repositories + обязательный RLS/runtime nonowner NOBYPASSRLS, transaction-local context/pool sanitation и non-DB fences». Transport message ID не предоставлен |
| Accepted conditions | RLS дополняет tenant-scoped repositories, runtime role не owner/BYPASSRLS; missing context deny; pool sanitation; отдельные fences media/provider/jobs/events; запрет cross-module SQL; D13 atomicity и D09/D10 dispatch/in-flight proof остаются implementation gates |
| Upstream | MB4-001 D11-r3 FINAL, все три coordinator-supplied SHA совпали; история/owner-dirty/deleted apps сохраняются |
| Финальная фиксация | D01-r2 добавляет actual acceptance и точный upstream; смысл варианта B/границы не изменены. Финальные bytes/hashes передаются supervisor, не утверждается их чтение до создания |
| Product acceptance | Не заявляется. DB/RLS/pool/A-B/revoke/provider/browser runtime tests NOT RUN; их реализуют downstream owners после собственных gates |
| Owner acceptance | Подтверждение одной платформы уже есть; личного одобрения точной технической ревизии нет и не выдумывается |
| История | Полные D01-r1 ADR/evidence/report и hashes сохранены в revisionHistory execution-run/results/MB4-003.json |
