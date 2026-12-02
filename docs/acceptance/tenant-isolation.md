# MB4-031. Изоляция организаций, Milestones A и B

## Milestone B. Локальная приёмка

Канонический набор содержит 78 принятых проверок T01–T05 и 11 проверок
T06–T09. Имена discovery и выполненных тестов совпадают с поимённым
списком. Оба синтетических tenant используют реальный HTTP API и
свежую PostgreSQL. [Поимённые результаты](tenant-isolation-evidence.json), [Отчёт и хеши](../../.cache/messagebox-v4/MB4-031/tenant-isolation-stage-b-20261128/report.md)

| Сценарий | Условия | Ожидание и наблюдение |
| --- | --- | --- |
| T06, A и B | Tenant admin успешно меняет собственное имя. Owning workflow подготавливает вторую команду с этой же cookie и текущей версией. Оснастка удерживает подготовленный объект до передачи штатному транзакционному executor. Owner отключает сотрудника штатным PATCH. | После отключения auth revision поднимается на единицу. Реальное исполнение подготовленной команды даёт `SESSION_UNAVAILABLE`. Новый PATCH с той же cookie получает `401 SESSION_UNAVAILABLE`. Имя, отпечатки наблюдаемых таблиц обеих организаций и нулевой счётчик audit событий с correlation ID удержанной команды подтверждают отсутствие новой мутации. |
| T07, общий ключ | Manager A, manager B и supervisor A подают один payload и ключ на три доступных subject. | Каждый ответ содержит свою responsibility. Повторы возвращают соответствующий результат, смена payload даёт `409 IDEMPOTENCY_CONFLICT`. Журнал содержит ровно три привязки tenant/actor/subject. Повторы и конфликты сохраняют доменные строки. |
| T07, общий внешний ID | В PostgreSQL есть два видимых сообщения с одинаковым external ID. A и B читают историю по очереди и конкурентно через тот же экземпляр API. | Каждая из четырёх первых страниц возвращает одно своё видимое сообщение с общим external ID и своим account. Все элементы страницы относятся к своей рабочей сессии. Отпечатки обеих организаций остаются прежними. Канонические UUID в схеме глобально уникальны. |
| T08, отказ authority | У обеих рабочих cookie есть положительный контроль чтения. В синтетической PostgreSQL оснастка временно держит lock таблицы сеансов. | GET session и POST session-commands в A и B получают безопасный `503 DEPENDENCY_UNAVAILABLE`. Пока lookup недоступен, доменные отпечатки и журнал команд неизменны. После освобождения lock команды дают 200 и две отдельные записи журнала. |
| T08 и T09, replay и re-enable | Manager в каждом tenant выполнил команду и подтвердил её точным повтором. Owner отключает и включает эту запись. | Прежняя cookie получает `401 SESSION_UNAVAILABLE` в обоих состояниях. Повторы сохраняют доменные строки. Новый login получает новый сеанс и доступ к своему subject. |
| T09, workspace lifecycle | Подтверждённая platform cookie выполняет suspend и resume организаций по очереди. | Lifecycle revision проходит 2 → 3 → 4. Пока целевой tenant suspended, его session GET даёт `404 RESOURCE_UNAVAILABLE`. Соседняя ревизия и доступ сохраняются. После resume возвращается прежняя локальная проекция, повтор active даёт `changed=false`. По одному исходному eligible owner и по одному audit событию suspend/resume на организацию сохраняются. |
| T09, platform deny | Та же platform cookie направляется на session GET и session-commands POST для доступного локальному manager subject. | Оба отказа совпадают с ответами без local cookie, 401. Отказы сохраняют доменные отпечатки. Локальный manager применяет ту же команду с 200. |

В T06 право проверяется на штатной границе до исполнения транзакционной
части подготовленного изменения. Timing WSS, native worker и уже выданные
байты требуют отдельного наблюдения. Сбой T08 создаётся lock в синтетической
БД. SQL ACL, RLS и миграции применены из штатной партии. Прерванный
provisioning и повтор того же intent проверены прежним T01 в этом же прогоне.
[Ожидания до прогона](../../.cache/messagebox-v4/MB4-031/tenant-isolation-stage-b-20261128/stage-b-expectations.json), [D13](../../memory/plans/0067-messagebox-v4/decision-records/module-boundaries.md)

### Открытое покрытие B

| Группа | Пробел и зависимость |
| --- | --- |
| T06/T08 | Повторная проверка после enqueue, фактические worker/dispatch fences и ошибки внешних cache в связанных раннерах. |
| T06/T09 | WSS subscribe/revoke, остановка будущих кадров и закрытие media/stream. |
| T07 | Отдельный cold/warm cache, tenant binding native job и provider account routing, storage locator и общий endpoint. |
| T09 | Опубликованный lifecycle DTO поддерживает active/suspended. Workspace retire/delete/purge и полное произведение HTTP verbs, associations, media, events и SDK/embed остаются открыты. |

Полное покрытие INT-001/002/004/007 и QA-001/041/042 остаётся частичным.
Для двух организаций открыта полная матрица QA-001…040. Боевые подключения
и проверки у владельца. [Карточка](../../memory/plans/0067-messagebox-v4/tasks/MB4-031.md)

## Milestone A. История принятой матрицы

## Корпус и ожидания

D02 задаёт tenant-local identity, несовместимость платформенной и клиентской
ролей и сохранение хотя бы одного eligible owner. D12 задаёт current group,
immutable history group и отдельные права чтения и изменения. D13 задаёт
границы commit и наблюдаемые последствия отказа. [D02](../../memory/plans/0067-messagebox-v4/decision-records/role-scope.md), [D12](../../memory/plans/0067-messagebox-v4/decision-records/parity-decisions.md), [D13](../../memory/plans/0067-messagebox-v4/decision-records/module-boundaries.md)

| Сценарий | Разрешено | Ожидаемый отказ |
| --- | --- | --- |
| T01, provisioning и staff | Платформенная роль создаёт A и B. Конкурентные повторы intent возвращают одного workspace и его первого owner. Одинаковый email привязан к каждому tenant отдельно. Owner создаёт manager, supervisor и tenant_admin через штатный HTTP. | Tenant admin не может сохранить grant platform_admin. Roster содержит только сотрудников своей организации. |
| T02, last owner | Текущая версия позволяет обновить имя owner. При двух eligible owner один из них может отключить себя. | Disable с устаревшей версией даёт доменный VERSION_CONFLICT, с актуальной при единственном owner даёт LAST_OWNER. Публичный маппер выдаёт 409 VERSION_CONFLICT в обоих случаях. Demotion с активным grant даёт 403 ACCESS_DENIED. |
| T03, principal | Штатный login выдаёт cookie с серверной tenant, ролью и owner grant. Owner получает свой roster. | Anonymous read и bearer с действующей local cookie отвергаются. Запись требует действующей local cookie и CSRF. Manager и supervisor не управляют staff. Platform cookie не даёт доступа к roster и subject list. Ранее валидная local cookie после disable получает 401 SESSION_UNAVAILABLE на чтении и записи. |
| T04, current/history и ответственность | Manager и supervisor читают текущую доступную группу и разрешённые исторические факты. Owner и tenant_admin видят обе свои группы. Responsible manager ставит read-факт в своей сессии. | Current group вместе с авторством не открывает сообщение закрытой historical group. Owner может читать состояние чужой responsibility внутри tenant. Read-факт за её оператора запрещён. |
| T05, nested и tenant scope | Оба направления имеют собственные позитивные контроли по contact detail, history и readmark. | Для foreign и unknown subject/user ответы совпадают по статусу и безопасной ошибке. Own subject с foreign message и foreign subject с own message не создают read-фактов. |

В A и B есть два различимых subject, две группы, три сотрудника и owner. Один
штатный account в каждой организации остаётся unbound. Fixture истории
добавляет различимые сообщения с совпадающим внешним ID. Видимое сообщение
привязано к текущей responsibility manager. Второе сообщение имеет другую
immutable history group и ссылку на того же автора. Ожидания записаны до
запуска. Результат определяется из runner receipt.

Отказы сравниваются с предсостоянием обеих организаций по количеству и
отпечаткам строк в наблюдаемых таблицах. Сравнение охватывает сообщения,
ответственность, read-факты, доменные intents, jobs/outbox и состояние accounts.
Security audit может фиксировать отказ и учитывается отдельно от доменных
изменений.

## Контракт HTTP и контрольные версии

- По `MessageBoxMembershipDirectoryResponse` запись roster имеет `id`,
  равный `principal.userId` из `MessageBoxLocalSessionResponse`. Этот UUID
  используется в `PATCH /memberships/:userId`. `principal.membershipId` и
  `sessionId` идентифицируют membership и сеанс. `configVersion` берётся
  из roster или ответа изменения и передаётся строкой в
  `MessageBoxUpdateMembershipRequest.expectedConfigVersion`. Principal
  отдельно несёт `membershipRevision`, `credentialRevision` и `authRevision`.
  Сохранённые факты сверяются с PostgreSQL. [Membership DTO](../../packages/contracts/src/messagebox/memberships.ts), [Auth DTO](../../packages/contracts/src/messagebox/local-auth.ts)
- Успешное изменение имени поднимает конфигурационную версию owner с v до v+1.
  На той же записи и с той же cookie реальный self-membership use case
  различает `VERSION_CONFLICT` для v и `LAST_OWNER` для v+1. Безопасный HTTP
  envelope содержит `409 VERSION_CONFLICT` для обоих доменных отказов.
  Проверены прежние ревизии и сохранение последнего eligible owner.
  Параллельные изменения staff с общей версией дают одно применение и
  один `409 VERSION_CONFLICT`. [Домен](../../apps/api/src/modules/identity/domain/memberships.ts), [HTTP-маппер](../../apps/api/src/platform/http/errors.ts), [Публичные коды](../../packages/contracts/src/messagebox/errors.ts)
- Без cookie membership read и write получают 401. Неприменимый bearer
  с local cookie и неверный CSRF дают 403. Успешный вход с predecessor создаёт
  новый сеанс. Старый cookie и cookie завершённого сеанса теряют право
  чтения. До disable временный tenant_admin читает roster и успешно меняет
  staff. Disable увеличивает membership и auth ревизии и отзывает ту же
  cookie. Запись с ещё актуальной версией staff, чтение roster и
  `GET /auth/session` с этой cookie дают `401 SESSION_UNAVAILABLE`.
  `GET /auth/session` без cookie возвращает `200` с anonymous. Owner
  подтверждает сохранение staff после отказа. [Local Auth](../../apps/api/src/modules/identity/presentation/local-auth.controller.ts), [Транспорт](../../apps/api/src/modules/identity/presentation/local-auth.transport.ts)
- В истории допустима страница продолжения с разрешённым маркером сессии.
  Проверяется точный состав полной выдачи и отсутствие пустой страницы,
  а также применение настоящего курсора в своём контексте и отказ 409
  CURSOR_EXPIRED для того же курсора в другой организации.
- Внутри своего tenant readmark для чужой responsibility даёт 409
  OWNERSHIP_CHANGED. Отсутствующий или чужой tenant/resource остаётся
  404 RESOURCE_UNAVAILABLE. GET transfer-state и GET session проверяются
  своими положительными контролями.


## Дополнительные операции, заявленные к итоговой выборке

| Сценарий | Штатный вход | Ожидание |
| --- | --- | --- |
| T01 | POST platform/workspaces | Повтор B после ошибки хранения получает исходную reservation. До повтора нет workspace, owner identity и send policy. Tenant admin получает 401 на этом входе и не создаёт intent. |
| T02 | PATCH memberships/:userId | Два eligible owner одновременно отправляют свои актуальные версии. Один получает 200, другой публичный 409 VERSION_CONFLICT. Его версия и ревизии сохранены. Повтор через реальный use case подтверждает доменный LAST_OWNER для оставшегося owner. |
| T04 | POST subjects/:id/transfers | Supervisor без responsibility может перенести свой subject в существующую группу этой организации. Новая assignment сохраняется, актор теряет прежний доступ. |
| T04 | POST subjects/:id/deletion-commands | Owner архивирует доступный subject и увеличивает generation. Manager с доступом к тому же subject получает 404. Публичная операция этого контракта — archive. |
| T04 | POST conversations/:id/bind | Manager привязывает локальный conversation к контакту той же разрешённой группы. |
| T05 | POST subjects/:id/transfers | Чужая группа даёт такой же 404, как неизвестная, без изменения состояния. |
| T05 | POST conversations/:id/bind | Чужой contact даёт такой же 404, как неизвестный. Неподходящий account даёт одинаковый 409 для чужого и неизвестного account. |
| T05 | GET provider-accounts/:accountId | Администратор получает свой account, чужой и неизвестный получают одинаковый 404. |


## Итог выбранного набора

На свежем PostgreSQL выполнились все 78 утверждённых проверок T01–T05.
Итог локальной самопроверки Milestone A — 78 PASS, 0 FAIL, 0 SKIP.
Поимённая выборка совпала с прежним утверждённым набором. Хеши spec и
трёх TypeScript-фикстур совпали с хешами исполнявшихся входов. [Итог runner](../../.cache/messagebox-v4/MB4-031/portable-tenant-fixtures-20261128/snapshot/.cache/messagebox-v4/MB4-031/portable-verified/summary.json)

| Case | Прошло / выполнено | Наблюдение |
| --- | ---: | --- |
| T01 | 8/8 | A/B provisioned с одинаковым email owner и раздельными ролями. Конкурентный повтор сохранил идентификаторы. Пустая reservation B восстановилась. Tenant admin получил отказ в платформенной операции и при недопустимых полях staff. |
| T02 | 7/7 | A и B различили stale и last owner на уровне use case. На HTTP подтверждены оба маппинга в 409. Demotion, CAS staff и race двух owners проверены. A и B сохранили исходных owners. В отдельной гонке сохранился один из двух. |
| T03 | 21/21 | Auth, CSRF, rotation/logout и platform cookie проверены. Явно переданная отозванная cookie в A и B больше не читает roster и не изменяет staff при актуальной версии. Публичный ответ на записи в обоих случаях — 401 SESSION_UNAVAILABLE. |
| T04 | 18/18 | List, history с маркерами продолжения, readmark по responsibility, transfer и потеря прежнего просмотра, same-group bind, archive admin и отказ manager. |
| T05 | 24/24 | В обе стороны проверены user, subject, account, target group, contact binding, nested message/subject и history cursor. Безопасные ошибки foreign и unknown сопоставлены там, где применимо. |

Отдельная read-only выборка подтвердила по одному активному owner в A, B
и race. В гонке один owner отключён. Леджер 72 миграций сохранился.
Зафиксированы три завершённых provisioning intent и ноль outbox,
send attempt, stop intent и call command. [PostgreSQL](../../.cache/messagebox-v4/MB4-031/portable-tenant-fixtures-20261128/portable-verified-db-postconditions.txt)

## Оснастка и запуск

Канонический spec использует обычные TypeScript-модули в `test/fixtures`.
Установка данных использует штатные helpers platform provisioning, истории
и self-membership. Для запуска нужны собранные API и контракты, отдельная
синтетическая PostgreSQL по манифесту MB4-020 и тестовый API на loopback
стенда. Снимок собран из исходников и зависимостей рабочего дерева без
прежних каталогов MB4-031 и проектного `.env`. [Spec](../../apps/api/test/acceptance/tenant-isolation.spec.ts), [Подготовка](../../.cache/messagebox-v4/MB4-031/portable-tenant-fixtures-20261128/prepare-snapshot.sh), [Стенд](../../.cache/messagebox-v4/MB4-031/portable-tenant-fixtures-20261128/verify-stand.sh)

Селектор MB4-021 отклонил канонический `test/acceptance` до discovery.
В отдельном снимке те же байты временно поданы в `test/integration`.
Хеши до и после совпали, временная копия удалена. Поддержка канонического
пути остаётся у MB4-021. [Отказ](../../.cache/messagebox-v4/MB4-031/portable-tenant-fixtures-20261128/portable-verified-canonical.log), [Хеши до](../../.cache/messagebox-v4/MB4-031/portable-tenant-fixtures-20261128/portable-verified-spec-before.sha256), [Хеши после](../../.cache/messagebox-v4/MB4-031/portable-tenant-fixtures-20261128/portable-verified-spec-after.sha256)

## Входы и оставшееся покрытие

| Поверхность | Состояние наблюдения |
| --- | --- |
| Platform provision и tenant memberships | Проверены реальные POST, GET и PATCH. Общий endpoint для выдачи owner grant или переноса ownership в этой матрице отсутствует. Второй grant для гонки создан как fixture state. Lifecycle suspend/resume, retire и delete относятся к B и owning задачам. |
| Accounts и groups | Реальные POST групп и accounts, GET/PUT account group policy использованы для установки данных. Проверены GET account, foreign target group и account в bind. Остальные catalog, filters, account lifecycle, endpoint policy и tenant infrastructure открыты. |
| Messaging | Проверены GET subjects, contact detail, session, transfer-state и history, POST read, bind, transfer и archive. Изменение рабочего сеанса, channel consent, provider-read boundary, send/retry и режимы inherit/selected с dispatch остаются без runtime evidence этой матрицы. |
| Purge и durable call history | В проверенном deletion controller доступен archive. Включение call history блокируется текущим HistoryPage. У этих вариантов нет PASS. |
| Calls и private media | Контроллеры смонтированы. Для call/query/control, upload, nested attachment и выдачи байтов не подготовлены отдельные synthetic bound account/media контексты в этой выборке. Наблюдение пустых effect rows не проверяет их положительные операции. |
| Cabinet SSO, full/dialog, SDK и realtime | Выбранный cookie runner проверяет отказ лишнего bearer в local transport. Выпуск, expiry, revoke и scope настоящего integration bearer, media/export, WSS и browser/SDK пути остаются открыты. |
| Боевые подключения | Проверки владельца. |
| T06–T09 и QA-001…040 для обоих кабинетов | Открыты в полном плане. Полный INT-001/002/004/007 и QA-001/041/042 остаётся неприёмочным по этой выборке. |

Закреплённые входы runtime MB4-021, платформа MB4-024, memberships MB4-025,
группы MB4-028, revocation MB4-029 и инфраструктура MB4-030 учитываются в
границах готовых entrypoints. В этой выборке revoke наблюдался через local
disable/logout. Commit/worker fences и tenant infrastructure входят в
отдельное покрытие B. [Карточка](../../memory/plans/0067-messagebox-v4/tasks/MB4-031.md), [Harness](../../memory/plans/0067-messagebox-v4/verification-harness.md)


## Открытый Milestone B

| Сценарий | Оставшаяся проверка |
| --- | --- |
| T06 | Управляемые гонки revoke, смены ролей/групп и lifecycle на admission, commit и dispatch. Подтверждение границы побочного эффекта, WSS и media/stream cleanup на профильных раннерах. |
| T07 | Совпадения provider/external IDs и idempotency keys с холодным и тёплым кэшем. Привязка job/account/storage к tenant и запрет изменения общего endpoint. |
| T08 | Fail-closed при ошибке lookup/кэша, прерывание и восстановление provisioning и повтор ранее допустимой команды после revoke. |
| T09 | Позитивные повторы A/B после отказов и гонок, полный инвентарь HTTP/association, lifecycle disable/re-enable/delete и подтверждение отсутствия platform content bypass на оставшихся входах. |

## Версия и история прогонов

Предыдущие три запуска и их FAIL сохранены. Первый корректирующий прогон
дал 76 PASS и 2 FAIL. Оба исправленных membership PATCH уже возвращали
`401 SESSION_UNAVAILABLE`. Уточнения потребовал дополнительный контроль
`GET /auth/session` с отозванной cookie. Итоговый прогон проверил также
разницу с GET без cookie. Общий `make check` и отдельная типизация API-тестов
в составе `make mb4-api-check` прошли. Переносимая ревизия повторила
оба статических прогона и 78/78 runtime в отдельном снимке. Хеши,
результаты запусков и границы покрытия записаны в evidence.
[Evidence](tenant-isolation-evidence.json), [Прежний отчёт](../../.cache/messagebox-v4/MB4-031/tenant-isolation-stage-a-20261128/report.md), [Отчёт исправления](../../.cache/messagebox-v4/MB4-031/tenant-isolation-corrections-20261128/report.md)
