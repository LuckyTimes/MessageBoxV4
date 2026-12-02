# MB4-042 · Сверка отправок при архивировании после rebind

**Итог карточки — BLOCKED.** В штатном archive опубликовано исправление признака `send_reconciliation_required` после перепривязки канала. Полный purge остаётся открытым по BE-030, OPS-011, QA-027 и UI-032.

## Изменение и проверка

Адаптер архива вычисляет флаг по текущей привязке разговора и сообщения, связывая попытку с исходной записью outbox по tenant, account, conversation и message. После rebind владельцем текущей истории становится новый контакт. Исходная попытка, ключ и подготовленная запись dispatch сохраняются для последующей сверки. [Адаптер архива](../../../../../apps/api/src/modules/messaging/infrastructure/dialog-delete-adapter.ts#L99)

Штатный AppModule выполнил отправку с синтетическим провайдером, зафиксировал `unknown`, перепривязал канал, архивировал оба контакта и повторил команду по исходному ключу. На исходных байтах новый контакт получил `false`, прежний — `true`. На кандидате и опубликованных байтах новый контакт получил `true`, прежний — `false`. Сохранены оба контакта, история и исходный `unknown`. Точный повтор вернул записанный результат без второго изменения. Новых отправок и запросов сверки было 0. [Фикстура](../../../../../.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202/fixtures/archive-http.mjs) · [Исходный отказ](../../../../../.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202/baseline-archive.log) · [Опубликованные байты](../../../../../.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202/published-archive.log)

Команды выполнены через `taskstree-local` на `vladimir-CompName` в `/home/vladimir/Documents/MessageBoxV4+/prog`. Системный SSH отклонил include по правам. Подключение подтверждено с `-F /home/vladimir/.ssh/config -o StrictHostKeyChecking=yes -o BatchMode=yes`. Playbook v3.1 в корне и `prog` отсутствует. Стенд использовал PostgreSQL 18, батч `078_001`, 90 миграций, 69 FORCE RLS и роль `mb4_runtime` без superuser и BYPASSRLS. Сеть PostgreSQL отключена, API и синтетический провайдер общались по loopback. После проверок осталось 0 контейнеров, сетей и томов стенда.

```sh
d=.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202
make --no-print-directory SHELL=/bin/sh -f "$d/verify.mk" snapshot build
make --no-print-directory SHELL=/bin/sh -f "$d/verify.mk" archive
make --no-print-directory SHELL=/bin/sh -f "$d/verify.mk" check
```

Сборка прошла для исходных байтов, кандидата и публикации. Целевой HTTP/PG сценарий сначала воспроизвёл дефект и затем прошёл на кандидате и публикации. `make check` прошёл на кандидате с теми же байтами, что и у публикации. Сохранены preimage, SHA-256, точный diff и вывод проверок. Саморевью сверило прямую и обратную применимость diff, права файла, HEAD, индекс целевого пути и общие входы. Из 1338 исходных путей кандидат отличался только адаптером. С опубликованным снимком совпали манифесты всех исходных и 1104 скомпилированных файлов. Сверены SHA-256 предыдущей квитанции и квитанций четырёх прямых зависимостей со статусом DONE. [Make check](../../../../../.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202/candidate-check.log) · [Diff](../../../../../.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202/product.diff) · [Очередь и область записи](../../../../../.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202/queue-evidence.json) · [Саморевью](../../../../../.cache/messagebox-v4/MB4-042/archive-rebind-reconciliation-20261202/publication.log)

## Оставшиеся критерии

| Критерий | Владелец и требуемый вход |
| --- | --- |
| BE-030, OPS-011, QA-027 · транзакционный purge | MB4-065/035/020 — Call History и привязка pending-звонка при Start/Takeover. Последняя квитанция MB4-065 фиксирует HTTP 503 с откатом и SQLSTATE `42501` для `session_id` и `history_group_id`. В канонической схеме `078_001` отсутствуют `messaging.call_histories` и `messaging.dialog_purge_boundaries`. MB4-042 с координатором подключает owning участников на согласованном successor и проверяет штатный HTTP/PG. [Квитанция MB4-065](MB4-065-pending-call-association-owner-permissions-blocker-20261130.json) |
| BE-030, OPS-011, QA-027 · late delivery и redaction | MB4-047/053/042 — owning disposition outbox, сохранение исходного доказательства при сверке, redaction связанных payload и late delivery. Исторический worker lookup связывает запись с исходным subject. Для восстановления попытки после rebind нужен отдельный owning вход. [Worker repository](../../../../../apps/api/src/modules/messaging/infrastructure/outbound-worker.repository.ts#L122) · [Предыдущая квитанция MB4-042](MB4-042-archive-proven-unsent-published-20261201.json) |
| BE-030, QA-027, UI-032 · новый inbound | MB4-048/Connections и MB4-035/042 — trusted proof свежего создания в том же stream/epoch, новое поколение атомарно с inbox/checkpoint и ACK после commit. [Текущий guard](../../../../../apps/api/src/modules/messaging/infrastructure/inbound-target-adapter.ts#L112) |
| BE-030, OPS-011, QA-027 · Media и replay | MB4-058/101 — owning invalidation и durable cleanup после commit. MB4-090 — точное отображение границ, tombstones и suppression при повторном импорте. [Предыдущая квитанция MB4-042](MB4-042-archive-proven-unsent-published-20261201.json) |
| UI-032, QA-027 · пользовательский путь | MB4-042/владелец — согласованный публичный purge и авторизованный исход по первоначальному ключу. MB4-072 — браузерная проверка явного подтверждения и восстановления после неопределённого ответа. [Квитанция MB4-072](MB4-072-parallel-session-archive-recovery-published-20261130.json) |

Проверка этой сессии ограничена новым локальным сценарием после предыдущей квитанции MB4-042. Боевые проверки остаются у владельца. Реестр, очередь, дашборд и `memory/status.md` ведёт координатор. [JSON-квитанция](MB4-042-archive-rebind-reconciliation-20261202.json)
