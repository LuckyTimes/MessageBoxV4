# MB4-047 · Внутренний writer исторического outbox

**Этап owning Messaging J / OPS-005 — PASS_LOCAL. Карточка MB4-047 — BLOCKED.**

На `vladimir-CompName`, в `/home/vladimir/Documents/MessageBoxV4+/prog`, применены три синтетических графа из неизменной проекции MB4-090. Отдельная транзакция D13 на организацию сохраняет сообщения, попытки, outbox и квитанции в существующем журнале команд. Два батча дали три сообщения, четыре попытки, три outbox и три командные строки. [Допуск владельца](../owner-voice-watchdog-outbox-writer-20261202.md) · [Проекция MB4-090](MB4-090-outbox-j-projection-078-20261202.json) · [Шлюз MB4-092](MB4-092-outbox-j-078-20261202.json).

## Квитанция и границы

`PostgresHistoricalOutboxImport.apply(request)` возвращает `HistoricalOutboxImportReceipt` после COMMIT. `readback(request)` открывает новый tenant scope с той же точной идентичностью запроса. Она включает tenant, хеши плана, батча и сверки, cursor, writer fence и номер попытки. Совпадение всех неизменяемых записей подтверждает COMMIT. При отсутствии записей readback возвращает `null`, что оставляет исход неизвестным. Несовпадение квитанции останавливает повтор.

Отдельный результат журнала резервирует исходный ключ команды и хранит SHA и ответ V3, границу snapshot и SHA его графа и проекции, первоначальную и текущую попытки, provider keys, исходные `claimed_at` и `attempts`. Для `sending` и `unknown` квитанция сохраняет исходную привязку сверки со статусом `held_missing_dispatch_proof`. Для `queued` lookup отсутствует. Планировщик worker не нашёл кандидатов, вызовов провайдера и публикаций событий 0. [Две типизированные квитанции](../../../../../.cache/messagebox-v4/MB4-047/historical-outbox-writer-078-20261202/owning-receipts.json).

В синтетической проекции отсутствуют отдельный V4 intent ID и время создания сообщения. Для обязательных полей writer использует ID исходного outbox как intent ID и микросекундную метку первой попытки как `messages.occurred_at`. Историческая ответственность разрешается по существующему tenant/session, а поколения читаются у владельцев строк. Поля активной сессии, fingerprint, lease и dispatch admission остаются пустыми. Операция доступна только локальной оснастке при совпадении SHA исходной проекции и метки тестовой БД `messagebox-fixture:mb4020_mb4047_j_078`.

## Точные пути и хеши

| Путь в PROG | Preimage SHA-256 | Опубликованный SHA-256 |
|---|---|---|
| `apps/api/src/modules/messaging/domain/dialog-command.ts` | `5b99100a602a8f494b45968d398f2db3591ea1e30b2ab198b47d93ab2513abca` | `875f02c861d3f78546c947e177b9a44e1ab951f4950eac8b12d27c6fda14e878` |
| `apps/api/src/modules/messaging/domain/historical-outbox.ts` | новый файл | `e6c353709c679faed82d86bf17907a7b5da7fa509776b625ba2e01086fcdf495` |
| `apps/api/src/modules/messaging/application/historical-outbox-import.ts` | новый файл | `e907cd244f487e0285c96ef409fefe75fce615d3bf6c3b56a369256c48540845` |
| `apps/api/src/modules/messaging/infrastructure/historical-outbox-import.adapter.ts` | новый файл | `808d5b0f60e073a945737be863988fd5af47b5bbaf627f717eb6d6e1b1ce4c24` |
| `apps/api/src/modules/messaging/infrastructure/persistence/dialog-sessions.mapper.ts` | `aed30c381ee6dc101215aff1cd9e8f5171b93c5f830b98a31c41ea6d1c385ce7` | `81ee40a481235ca253a6b280f9162de5896d6c4702269dde29b6e5465b654ccf` |

Опубликованные исходники и пять собранных файлов совпали с кандидатом. Сверены входы из очереди, preimage двух существующих путей и отсутствие трёх новых путей до публикации. При саморевью сверены D07, D13, порядок блокировок, границы SQL и отсутствие маршрута к эффекту. [Точный diff](../../../../../.cache/messagebox-v4/MB4-047/historical-outbox-writer-078-20261202/review.diff) · [Происхождение](../../../../../.cache/messagebox-v4/MB4-047/historical-outbox-writer-078-20261202/provenance.json).

## Верификация

- `/bin/sh .cache/messagebox-v4/MB4-047/historical-outbox-writer-078-20261202/verify.sh candidate-r4` и с параметром `published` — оба exit 0. Сборка API/Contracts, Prettier, ESLint, `make check` и `make mb4-api-check` на опубликованном коде прошли. [Команды и журналы](../../../../../.cache/messagebox-v4/MB4-047/historical-outbox-writer-078-20261202/published).
- Изолированная PostgreSQL 18.6, профиль `078_001`, 90 миграций, 69 FORCE RLS, ledger совпал до и после. Кандидат и опубликованные файлы дали побайтово одинаковые результаты 14/14. Проверены потеря подтверждения реального COMMIT, недоставленный COMMIT, откат при сбое второго графа, повтор и параллельный повтор, точная принадлежность квитанции, tenant mismatch и отсутствие допуска в worker. Docker использовал выделенный tmpfs, `network=none` и 0 опубликованных портов. Ресурсов после проверки 0. [Журнал PostgreSQL-проверки](../../../../../.cache/messagebox-v4/MB4-047/historical-outbox-writer-078-20261202/published/probe.log).
- Первый форматирующий запуск остановился на подстановке переменной Make. Первый кандидат не собрался из-за обязательной версии в журнале команд, в двух следующих линтер выявил длину функций и проверку optional chain. Ошибки исправлены до публикации.

Прямой SSH после ошибки `Bad owner or permissions` использовал разрешённый пользовательский конфиг, StrictHostKeyChecking и BatchMode. Playbook v3.1 отсутствует. Боевые подключения, реальные аккаунты, клиентские данные, production и cutover остаются у владельца.

## Открытые критерии всей карточки

| Критерий | Оставшийся вход и владелец |
|---|---|
| G · BE-013, UI-017 | Полная матрица D02 и происхождение исходной интеграционной сессии. MB4-047 Access, MB4-082/083 Integrations и MB4-040 producer. |
| H · BE-013, BE-016, UI-017 | Штатный MAX backend и подтверждение до нативной отправки в исходной связке account/attempt/key/admission/fingerprint/epoch. MB4-051/102 и MB4-044 Connections, затем MB4-047. |
| J · OPS-005 | Связать точный writer с MB4-092 importer journal, подтвердить D13 на его batch/fence, источник доказательства отката и сохранённый результат. MB4-092, затем Messaging / MB4-047. Допуск к lookup для `sending/unknown` требует исходной записи dispatch и подтверждённой привязки. |

Реестр, очередь, дашборд, `memory/status.md` и терминал ведёт координатор.
