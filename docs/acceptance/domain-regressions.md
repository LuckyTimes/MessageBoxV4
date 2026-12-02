# MB4-043 · Исторические права и параллельные чтения

Milestone A проверяет смонтированные маршруты Nest на синтетической PostgreSQL. Фактические ответы, длительности, отпечатки данных и прогоны хранятся в соседнем JSON. Приёмка всей MB4-043 включает отдельный Milestone B. [Карточка](../../memory/plans/0067-messagebox-v4/tasks/MB4-043.md) · [Доказательства](domain-regressions-evidence.json)

## Данные и ожидания

Сценарии относятся к FR-001, FR-011 и FR-028. Ролевые ожидания следуют D02. Транзакционные границы и deadline проверяются относительно D13. [ТЗ](../../memory/plans/0067-messagebox-v4/specification.md) · [Матрица D02](../../memory/decisions/0067-messagebox-role-scope.md) · [D13](../../memory/decisions/0067-messagebox-module-boundaries.md)

- Фикстуры MB4-031 поднимают два кабинета A и B. В каждом есть отдельные owner, tenant admin без owner grant, supervisor и ответственный manager. Рабочая группа G1 открывает текущий диалог, G2 хранит прошлую историю. Дополнительные сотрудники имеют обе группы, только G2 или ноль групп. Учётные записи, cookies, группы, subject и ответственность независимы между кабинетами.
- Основной диалог имеет активную ответственность G1, разрешённый входящий и отдельное историческое сообщение G2. Для DR-05 добавляются видимый сосед и 49 контактов без сообщений. Более позднее сообщение в закрытой G2-сессии имеет время позже и соседа, и видимого preview. Администратор видит сообщение и оба события закрытой сессии. Сотрудник G1 видит прежние страницы, поиск и историю.
- Для проверяемого DR-06 используется штатный `start` с известным результатом на отдельном диалоге. Роль и группа выдаются через HTTP. Повтор одного запроса возвращает той же сессии тот же результат. Изменённый payload или операция дают 409. После штатного снятия группы cookie остаётся аутентифицированной, а replay получает 404 без проекции. Границы длины ключа измеряются в байтах ASCII.
- Диагностика использует исходную композицию API и синтетическую привязку аккаунта из фикстуры MB4-040. Сетевое пространство PostgreSQL доступно через loopback. Политика отвечает на чтение текущей пары, с `support: null` и `readiness: unavailable` на изолированном стенде. Тела наблюдаемых GET разбираются контрактами, в доказательстве у курсоров остаётся версия. Cookies, ключи, параметры SQL и содержимое строк при наблюдении lifecycle исключены.

| Case | Mounted HTTP и oracle | Audit |
| --- | --- | --- |
| DR-01 | `GET /subjects`, `GET /contacts/:id`, `GET /subjects/:id/history`. Для допуска сохраняются список, детали, история, роль и признаки ответственности. Чужие detail, history, session и transfer-state имеют такой же публичный отказ 404, как неизвестная цель. Только историческая группа не открывает текущий диалог. | BE-010, INT-004, QA-002 |
| DR-01, параллельность | Последовательный эталон каждого кабинета, затем по три одновременные пачки из пяти чтений одного кабинета и совместная пачка A/B. Пять маршрутов охватывают Inbox, history, session, transfer-state и outbound-policy. Успешные проекции должны совпадать с последовательными. Ещё один запрос политики чужого subject проверяет 404. Фаза отмены использует отдельный PostgreSQL holder и последующее восстановление. | BE-010, INT-004, QA-002 |
| DR-05 | Страницы 50 + 1, точный порядок ID, прежний видимый preview, `unread_count` и `unassigned_count`. Видимый токен ищется, закрытый токен даёт пустой результат. История сохраняет порядок и проекции вводных, включая сообщения и открытие сессии. Курсоры `lc1.dialogs` и `hc1.history`. Курсор Inbox отклоняется при переносе между tenant, actor, фильтром и ревизией. | BE-010, QA-005, UI-012, UI-013, UI-014 |
| DR-06 | `POST /subjects/:id/session-commands`. Исходный ответ и точный replay сверяются целиком. Ключи длиной 8 и 128 принимаются. Ключи 7 и 129 дают 400, изменение запроса или операции даёт 409. После revoke сравнивается отказ и сохранённое состояние. | BE-015, QA-006 |

В каноническом spec проверки неизменности используют отпечатки разделов MB4-031. Диагностика параллельных GET дополнительно сравнивает SHA-256 и число строк всех FORCE RLS таблиц вокруг опытов. Значения 409 сохраняются как расхождение с последовательным oracle. Опыт отмены запускается отдельно от измеряемых параллельных запросов. [D02](../../memory/decisions/0067-messagebox-role-scope.md) · [D13](../../memory/decisions/0067-messagebox-module-boundaries.md) · [Приёмка MB4-031](tenant-isolation.md)

## Открытые сценарии

| Case | Подготовленный вход для следующей проверки | Требуемое доказательство |
| --- | --- | --- |
| DR-02 · QA-003, UI-008 | `POST /subjects/:id/session-commands`, текущий `GET /subjects/:id/session`, `apps/api/test/integration/dialog-sessions-http.spec.ts`. | Две реальные connections и обе очередности claim/claim, takeover/send, close/send. Сохранённые истории, один owner либо корректный close, ноль лишних Send/outbox. |
| DR-03 · BE-012, QA-004, UI-009/010 | `GET /subjects/:id/transfer-state`, `POST /subjects/:id/transfers`, `POST /subjects/:id/channel-consents`, `apps/api/test/integration/dialog-transfer.spec.ts` и fixture MB4-040. | Transfer/ingest/queued Send, CAS и сохранение исходной группы истории, актуальный consent для scoped reply, браузерный сброс черновика после revoke. |
| DR-04 · QA-004, UI-011 | DTO `packages/contracts/src/messagebox/contact-binding.ts`, `apps/api/test/integration/contact-binding.spec.ts` и corpus MB4-031. | Одновременный bind и ingest, unbound → existing/new, ограничения роли, атомарность и оригинальные авторы, browser conflict. |
| DR-07 · QA-003/006, INT-004 | `POST /subjects/:id/read`, `apps/api/test/integration/message-reads.spec.ts`, DTO `delivery-recovery.ts` и принятый путь Retry MB4-041. | Пересечение read/ingest/close, retry/revoke и durable proof, что `unknown` остаётся без слепого повтора. Исход до появления `message_id` остаётся внешним случаем этой стадии. |
| DR-08 · BE-030, QA-027, UI-032 | `packages/contracts/src/messagebox/dialog-delete.ts` и [проверка archived_at MB4-042](../../.cache/messagebox-v4/MB4-042/20261127-stage-b-archived-at/report.md). Общий HTTP spec `dialog-delete.spec.ts` отсутствует в снимке. | Archive/purge/resume, generation fence, rollback, durable cleanup и поздние эффекты при конкуренции. Purge остаётся внешним случаем этой стадии. |
| DR-09 · QA-044 | Канонический V3 `c5148946340d06c9549ea3a539daab723c88fad5` и согласованный перечень synthetic events. | Отдельный принятый V3 runner, независимые хранилища, V3/V4 canonical diff и разбор каждого расхождения. |

Для UI-008–011/032 остаются браузерные ветви claim, transfer, consent, bind и archive/purge/resume. Для UI-012–014 текущий корпус фиксирует серверные contact/channels/responsibility, порядок timeline и скрытие прошлой сессии. Браузерное сохранение позиции и взаимодействия проверяются отдельно. Media, Range, полнота matrix для write/provider/call и restart replay требуют своих входов и прогонов. [Каталог приёмки](../../memory/plans/0067-messagebox-v4/audit/07-acceptance.md) · [UI-аудит](../../memory/plans/0067-messagebox-v4/audit/01-ui.md)

## Запуск

На актуальном exact selector точка входа — apps/api/test/acceptance/domain-regressions.spec.ts. Ранний снимок этапа A применял копию в допущенном integration-пути. Его SHA-256 и диагностические серии сохранены в исторических данных. Версии схемы и образов, команды, статические проверки и точные пути приведены в [отчёте карточки](../../.cache/messagebox-v4/MB4-043/domain-reads-stage-a-20261128/report.md).

## Этап B · независимый синтетический прогон

На свежем AppModule и PostgreSQL 18.6 с партией 062_001 этап A повторился 4/4.
Отдельный срез B дал 10/10 штатным точным селектором того же owning-пути.
Повтор на обычном CPU-весе дал 10/10 на тех же байтах spec и сборки.
Отчёт раннего среза B фиксирует исходное ограничение размера. Решение координатора допускает два файла фикстур для общего spec A+B.
Для каждого конкурентного случая SQL-фикстура удерживает первый COMMIT после DML.
Она освобождает его только после отрицательного pg_try второго backend на том же
ключе T30 и независимой проверки ExclusiveLock первого backend в pg_locks.
Результаты отвечают за вызванные публичные команды и их эффекты на этой базе.

| Case / FR / audit                               | Исход синтетического прогона                                                                                                                                                                                                                                                                                                                                                                               | Открытая часть                                                                                                                                  |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| DR-02 / FR-011 / QA-003, UI-008                 | Driver A/B переключает порядок manager и supervisor. Во всех четырёх гонках claim выиграл первый (200), второй и его поздняя команда получили 409 VERSION_CONFLICT. Exact replay 200, чужой owner 404 без details. Одна новая активная ответственность и одна команда, старое авторство, группа и session id сохранены. Manager текущей группы не видит старое сообщение, owner видит. Outbox 0.           | Повтор takeover/send и close/send на актуальной owning-фикстуре отправки и браузерная конкуренция.                                              |
| DR-03 / FR-011/028 / BE-012, QA-004, UI-009/010 | Transfer закрывает ответственность с reason transfer, возвращает access_revoked и сохраняет исходную историю. Группа назначения не получила старый timeline. Owner своей организации видит исходное сообщение. Поздний read и replay transfer прежнего manager получили 404.                                                                                                                               | Совместный прогон transfer с публичным ingest или dispatch, stale consent и browser clear/recovery.                                             |
| DR-04 / FR-011 / QA-004, UI-011                 | Bind existing и new на одном source в обеих очередностях. Первый 200, второй 409 VERSION_CONFLICT, точный replay 200. Canonical message, author, session/history group прежние. Невыбранный существующий target при new-first побайтно совпал.                                                                                                                                                             | Bind с публичным ingest и совместная трасса pending scope, смены ролей и активного target.                                                      |
| DR-07 / FR-011/028 / QA-003/006, INT-004        | Если первым проходит exact read, осталась ровно одна локальная квитанция. Если первым проходит transfer, второй read дал 404 и квитанций 0. После transfer обе поздние команды дают 404.                                                                                                                                                                                                                   | Retry/revoke и соответствие provider requests. В повторе owning worker не подтвердился WORKER-002.                                              |
| DR-08 / FR-011/028 / BE-030, QA-027, UI-032     | Два admin с исходным fingerprint. Первый archive 200, второй немедленно получает 409 TRANSACTION_BUSY на T30; после commit тот же fingerprint получает 409 VERSION_CONFLICT. Generation 7 → 8 → 9 после явного resume. Оба exact replay 200, два ledger effects, история сохранена. Старый session id отвергнут как OWNERSHIP_CHANGED, актуальный session id со старым поколением как GENERATION_CONFLICT. | Purge, tombstones и post-commit cleanup требуют опубликованного owning-входа. Fresh/late ingress и provider/media/call fences остаются открыты. |
| DR-09 / FR-001/028 / QA-044                     | Есть сохранённые V3 synthetic receipts для двух вариантов bind и отдельных read/ingress schedules. В B bind соревнуется с другим bind, а read с transfer.                                                                                                                                                                                                                                                  | Для differential нужен сохранённый V3 receipt тех же paired commands/events, ролей, обеих очередностей и persisted/provider outcomes, что в B.  |

Историческое наблюдение TRANSACTION_BUSY для параллельных GET этапа A не
используется как oracle для команд. В B этот код ожидается только у второго
archive с nowait. CAS проигравшего claim и bind проверяется по VERSION_CONFLICT.

Пинованные Chromium traces MB4-072 относятся к claim/transfer/consent/archive
и resume. В них сохранены HTTP 409 параллельного сквозного профиля и отдельный
последовательный результат. MB4-071 проверил ветви existing/new и конфликт
UI-011. MB4-073 проверил UI-013/014 в компонентной и маршрутной оснастке.
Новый браузерный прогон B отсутствует. Исходные SHA-256 и границы каждого
свидетельства находятся в stageB машиночитаемого evidence.

[Результаты, команды и ограничения](../../.cache/messagebox-v4/MB4-043/domain-concurrency-and-historic-acl-b-20261128/report.md)

## Совместный A+B

Все 14 прежних имён зарегистрированы в apps/api/test/acceptance/domain-regressions.spec.ts.
Общий spec использует штатный корпус A для подготовки синтетических tenant A/B.
Сценарии B создают отдельные предметы и сохраняют барьеры первого COMMIT и второго
pg_try, ранее проверенные для каждого сценария.

На новом стенде 058_003 исходный A прошёл 4/4 штатным селектором. Совместный
селектор выбирает 14 точных имён. Лимит штатного runner 120 секунд остановил
запуски на 058_003 и 062_001, raw child exit 143. Прямой целевой Vitest с теми же
именами, конфигурацией и параметрами выбора подтвердил 14/14 на отдельной БД
058_003, с JIT off и CPU shares 4096. Сохранены все 10 SQL-барьеров и HTTP-трассы.
Сведения о выборе, отказах runner, непосредственном выполнении и пинах
сохранены в composition машиночитаемого evidence.

Канонический purge и сопоставимый сохранённый V3 receipt для DR-09 остаются
входами для следующих этапов.

[Отчёт композиции](../../.cache/messagebox-v4/MB4-043/domain-concurrency-and-historic-acl-b-20261128/composition-report.md)

## DR-09 · Сопоставление гонок V3/V4

На опубликованном V4 A+B с `052_001` переиспользованы десять SQL-трасс этапа B.
На отдельной синтетической PostgreSQL штатный V3 из ревизии
`c5148946340d06c9549ea3a539daab723c88fad5` воспроизвёл те же пары команд и
обе очередности. Первая транзакция остановлена на COMMIT после DML,
вторая начала запрос на отдельном backend. Сопоставлены claim/claim в A/B,
bind existing/new, transfer/exact read и archive/archive с resume.
В обеих средах было 0 реальных provider-вызовов. V3 fake записал один
probe, V4 scoped outbox пуст. Счётчик попыток provider-вызова у V4 отсутствует.

Claim оставляет одну активную ответственность и сохраняет историческую ACL.
Bind сохраняет сообщение, автора, группу и маршрут. Счётчики target V3/V4
отличаются, и V4 требует согласия Send. При transfer остаётся одна точная
квитанция в порядке read-first и ноль в transfer-first. После archive
обе версии доводят поколение до 9. Конкурентный archive в V3 ждёт и
получает 409 `dialog_changed`, V4 отвечает 409 `TRANSACTION_BUSY` до commit.
Exact resume replay возвращает V3 409 `dialog_changed`, V4 200.
Начальный `session_started` доступен через `older` в V3 и в первой
странице V4 при одинаковой объединённой видимости и порядке.

Открытые расхождения и оставшиеся пары, включая Send, ingress, retry,
restart и public purge, перечислены в отчёте. Полная MB4-043 остаётся
BLOCKED, MB4-021 сохраняет Done.

[Отчёт DR-09](../../.cache/messagebox-v4/MB4-043/dr09-comparable-v3-v4-races-20261130/report.md)
