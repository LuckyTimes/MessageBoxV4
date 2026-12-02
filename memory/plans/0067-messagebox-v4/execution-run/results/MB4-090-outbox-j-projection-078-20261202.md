# MB4-090 · Синтетическая проекция outbox для J MB4-047

**Этап MB4-090 для J — PASS_LOCAL. Карточка MB4-090 — BLOCKED.**

Действующий допуск владельца охватывает проекцию `queued`, `sending`, `unknown` и исходную привязку попытки для OPS-005. Хост `vladimir-CompName`, корень `/home/vladimir/Documents/MessageBoxV4+/prog`, SSH alias `taskstree-local`. Из-за `Bad owner or permissions` в системном SSH использован разрешённый прямой SSH с пользовательским конфигом, строгой проверкой ключа хоста и BatchMode. Playbook v3.1 в PROG отсутствует. [Допуск владельца](../owner-local-integration-stages-20261202.md).

## Результат

Три синтетических графа V3 включают outbox, сообщение, исходный command, send_attempt и наблюдение connector ledger на одной границе snapshot. Маппинг сохраняет `outbox.attempts`, `claimed_at` с микросекундами, точный исходный ключ, command actor/key/hash/response и исходную привязку к tenant/account/conversation. Для исходной и текущей попыток подтверждены те же связи с сообщением и ledger. Схема 078_001 проверена по опубликованному snapshot. [Проекция и входные данные](../../../../../.cache/messagebox-v4/MB4-090/outbox-j-078-20261202/projection.json).

| V3 | Проекция V4 | Ожидаемое поведение после допуска |
|---|---|---|
| `queued` | `messages.status` и текущая попытка `queued`. Исходный provider key сохранён. | Lookup отсутствует. Допуск возможной отправки требует текущих полномочий. |
| `sending` | `messages.status` и текущая попытка `sending`. Исходный claim timestamp и счётчик сохранены в evidence. | Только lookup с ключом той же попытки, на исходном аккаунте и в исходной беседе, после допуска D13. |
| `unknown` после retry | Первая попытка сохранена как `failed` по синтетическому ledger. Текущая остаётся `unknown` со своим provider key. | Lookup по ключу текущей попытки. Автоматический retry запрещён. |

UUID попыток в этом fixture равны каноническим V3 provider keys. У V3 отдельного UUID попытки нет. Это детерминированное решение для трёх синтетических графов. У реальных строк переносимость ключа и отсутствие коллизий должны быть подтверждены. Исходный `attempts` сохранён отдельно от V4 `initiation_count` и ревизий.

`targetCandidates` содержит только частичные проекции столбцов. Исходный V3 hash/response сохранён в evidence. Штатный V4 readback требует канонический hash V4 и типизированный send result. Контрольные строки V4 содержат независимо построенный синтетический command и оригинальный dispatch record. Legacy строки не дают оснований заполнять `prepared_dispatch`, native fingerprint, claim/revision, session authority или admission. Для положительных контрольных строк подтверждён точный tuple исходного lookup. В вариантах с другим key, attempt, account, claim, ревизией, payload fingerprint или отсутствующим оригинальным dispatch record lookup не восстанавливается. [Проверка](../../../../../.cache/messagebox-v4/MB4-090/outbox-j-078-20261202/projection.mjs).

## Верификация и саморевью

- `make --no-print-directory -f .cache/messagebox-v4/MB4-090/outbox-j-078-20261202/verify.mk verify` — два финальных прогона 31/31 и повтор на окончательных байтах скрипта 31/31. `cmp` подтвердил побайтовое равенство всех результатов с принятым кандидатом. Первый кандидат остановился на ожидаемой причине отклонения отсутствующей попытки. Проверка наличия исходной и текущей попыток теперь выполняется до проверки состояния ledger.
- `python3 .cache/messagebox-v4/MB4-090/outbox-j-078-20261202/record-inputs.py` — подтверждены очередь, реестр, допуск и текущие квитанции. Сверены 16 SQL-артефактов V3, 191 путь V4 по опубликованному списку MB4-047 и опубликованный PostgreSQL ledger из предыдущего прогона. Для исполняемого readback зафиксированы SHA-256 1104 файлов опубликованной сборки API/Contracts. [Provenance](../../../../../.cache/messagebox-v4/MB4-090/outbox-j-078-20261202/provenance.json).
- `python3 -m json.tool` для проекции, `mapping.json` и `provider-state-manifest.json` — PASS. `sha256sum --check` для восьми сохранённых миграционных файлов и списка опубликованной сборки — PASS. `git diff --check -- migration/messagebox-v3` — PASS. Исходный `mapping.json` оставлен по прежнему SHA для существующего импортёра. Публикация ограничена именованными файлами этой сессии, изменение общих путей не требовалось.
- Контейнер использовал локальный закреплённый image с `--pull=never --network=none --read-only`. Оба stderr пусты, контейнер после проверки отсутствует. Вызовов провайдера и записей в БД — 0. На этом этапе выполнялся readback обработчика V4 без запуска SQL запроса. Apply, PostgreSQL readback после apply и make check в этой сессии не запускались. Боевые операции остаются у владельца.

SHA-256 опубликованной проекции `a57acb3ac167e07fa81554b6779eda7b97107c6061501b294b148d9907c9cfbd`.

## Передача MB4-092 и блокеры полного DONE

MB4-092 получает `projection.json` и provenance 078_001. Для J требуется синтетически применить граф через owning Messaging и получить квитанцию D13. Она должна связать исходный snapshot и hash проекции с неизменными tenant/account/conversation/message, command receipt, первоначальной и текущей попытками и исходным ключом. Проверка после применения должна подтвердить эти связи, различие состояний, повторяемость и отсутствие повторной отправки. MB4-047 владеет этой последующей проверкой readback. `readyForImport=false` и `activationAllowed=false`.

Полный DONE MB4-090 по FR-023 ждёт завершения следующих прямых зависимостей.

| Владелец | Открытый вход |
|---|---|
| MB4-042, Messaging | Полный purge с Call History и pending association, включая входы MB4-065/035/020. |
| MB4-047, Messaging, Access и Connections | Полный outbox acceptance. G ждёт D02 и происхождение исходной интеграционной сессии, H ждёт штатный MAX до dispatch, J ждёт MB4-092 apply/D13 и owning readback. |
| MB4-061, Media и владельцы Access/WA | Штатный WA ACK PN/LID, private delivery, avatar и G01/browser. |
| MB4-062, Media и владелец WA topology | Штатная WA topology, create-unassigned/rename и обратный переход/browser. |
| MB4-065, Calls и владельцы MB4-035/020 | Pending call association получает SQLSTATE 42501 на UPDATE `session_id/history_group_id`. |

Полные критерии MB4-090 по field mapping и активным сессиям сохраняются. Полная операционная сверка и подтверждение deploy/source состояния требуют отдельных входов владельцев. Реестр, очередь, дашборд и `memory/status.md` ведёт координатор.
