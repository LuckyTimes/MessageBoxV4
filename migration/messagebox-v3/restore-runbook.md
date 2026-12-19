# MB4-091. Проверка снимка и изолированное восстановление

## Снимок B для 0107 и QA-045

**12 декабря 2026 года. Исполнение NOT_RUN. Допуск закрыт.** [Поручение владельца](../../memory/plans/0067-messagebox-v4/execution-run/admissions/owner-front-code-20261212.json) разрешает разработку и разбор полученных квитанций. У этой задачи нет Web-кода. Следующие действия выполняют только при отдельном разрешении на соответствующие синтетические прогоны. Реальные данные, провайдеры, смена владельца сессии, отправка, ACK, очистка, эксплуатационное восстановление и переключение исключены.

[Зафиксированные входы](../../memory/plans/0067-messagebox-v4/execution-run/admissions/MB4-091-accepted-inputs-20261212.json) связывают [MB4-121](../../.cache/messagebox-v4/MB4-121/handoff.json) со статусом `INPUTS_ONLY` и [MB4-122](../../.cache/messagebox-v4/MB4-122/handoff.json) со статусом `PROCEDURES_ONLY`. У них один логический снимок и граница. Кандидат, физический B, архив до импорта, `ready.json`, повторные чтения и результаты репетиций отсутствуют.

| Вход | Значение для сравнения |
| --- | --- |
| Исходная публикация MB4-121 | `f92e643f10b98281b5c96ea35b00c93123c771db5f050e3af3e89fe87c87e786` |
| V3 и граница | `c5148946340d06c9549ea3a539daab723c88fad5`, `synthetic-mb4-121-b-0107-1` |
| Логический B, SHA-256 фикстуры | `9bab11bb8bff11d3566755d838b31f84429745a5672838dad9e88667e512b02a` |
| SHA-256 B/manifest.json, поле index.logicalB | `62026a04fcab84ec587d6144b23f4fb686239f82bc72b8c878300bb832d958c4` |
| Карта, состояние, схема | `MB4-090-offline-0107-r3`, `MB4-090-state-0107-r2`, 108 миграций по `0107_mb4_security_052_003` включительно |
| Объём | A/B, 5 аккаунтов, 49 таблиц, 339 столбцов, 210 строк, 2 последовательности bigint, 34 таблицы SQLite и 83 целевые таблицы |

### Порядок после отдельного разрешения

Каждая команда идёт с `shell=/bin/sh`, `login=false` через `ssh taskstree-local -F /home/vladimir/.ssh/config -o StrictHostKeyChecking=yes -o BatchMode=yes` с одним аргументом, начинающимся на `cd -- /home/vladimir/Documents/MessageBoxV4+ &&`. Сначала подтвердить `hostname && pwd` и прочитать действующие правила. Нужен local `vladimir-CompName`, закрытый профиль Make/Docker, изолированные ресурсы проекта и новые имена запусков. Не брать DSN, сетевые ключи и данные из окружения. При отказе остановиться, оставить следы и не переиспользовать назначение.

1. Взять точные шаблоны `commands` и замены `procedure` из передачи MB4-122. Под общей блокировкой MB4-121 выполнить `refreshInputs` с изменёнными файлами миграции, импортёром и тремя спецификациями. Перед этим MB4-099 обновляет `pinned_inputs` и границу исходников. Сохранить исходные квитанции MB4-091 и MB4-092. Принять [семь файлов MB4-098](../../.cache/messagebox-v4/MB4-098/b0107/files.sha256) с SHA-256 `1880e32362e9d36b1577474df47284042fc24fc59955f98a65c2481a976066a5`. Изменён только snapshot_b.py. Исходный перечень MB4-092 относится к предыдущей версии. Независимо закрепить новые SHA `source.json` и `index.json`. Сохранить исходную публикацию. Проверить одинаковые B, J, SDK, неизменяемые рецепты, каталог, версии провайдеров и миграции. Не заменять несовпавший эталон найденным значением.
2. Выполнить `assemble` и `emptyReadback` на одном новом RUN. [MB4-121](../../release/messagebox/mb4-121/rehearsal.py) собирает парные Core, проверяет gateway, SDK, Realtime, образы, версии и девять ответов smoke. Сохранить SHA `candidate.json` и `ready.json` раздельно. `physical` равен SHA компактного JSON карты candidate.B. Для `empty.pgdump`, `empty-files.tar`, `readback.json` обязательны шесть отказов absent/altered. На новой пустой PostgreSQL 18.7 сверить roles, schema, data и весь ledger. Пустое хранилище содержит media, telegram, whatsapp и max с режимом 0700. Это исходная точка до импорта.
3. [MB4-122](mb4-122/import_b.py) выполняет `import`, `repeat`, `readback`, `rejectWrongReceipt`. Отдельный JOB проходит `interrupt`, `resume`, `recoveredReadback`. Сохранить SHA двух readback, паузы и дампов. После abort P3 и потери подтверждения P4 читать результат по исходному ключу. Нужны cursor 6 и repeatWrites 0. В [MB4-093](../../docs/acceptance/migration-rehearsal.md) до эффектов выполнить третий JOB возврата R0. Для всех копий сверить binding, журнал J, ACL, исходные и целевые строки, файлы и пять потоков с ACK 1, checkpoint 2, durable 3. Не выдавать J marker за полную загрузку B.
4. На отдельной копии `imported_target("MB4-094")` зафиксировать S0, затем S1 с новыми записями A/B/C. [MB4-094](../../docs/acceptance/rollback-rehearsal.md) требует изоляции и восстановления вперёд. При любом возможном эффекте исключить возврат одного S0. Удерживать неопределённые исходы, запретить повтор отправки, восстановление отозванных прав и продвижение ACK. Сверить recovered и повтор с S1. Не заменять полные наблюдения строкой draft из журнала.
5. Сохранить `selection.json`, `run-manifest.json`, `results.json`, `summary.json`, журналы и коды Make и дочерних процессов. Требуются полные результаты MB4-093 (42), MB4-094 (31) и [MB4-097](../../docs/acceptance/nfr-acceptance.md) (60) с seed `MB4-D10-1` без пропусков, сигналов и дрейфа. После успешного R07 и полной квитанции MB4-094 передать в MB4-097 точное значение draft как `recovery.json`. Не добавлять поля в строгую схему R07. Изменение RUN, сборки, B или версий аннулирует цепочку.

### Сверка квитанций без доступа к службам

`preflight(input)` обслуживает формат 1 исторического набора 0073. Текущий B имеет отдельный формат. Входы 0107 читает [модуль квитанций 0107](qa045/receipts-0107.mjs), который использует `preflightRecovery` из того же исходного дерева. Кодек формата 1 и его привязки остаются прежними. `MATCH` означает только совпадение состояний и контрольных точек. При отсутствии наблюдений или результата сравнение возвращает `BLOCKED`, при расхождении — `MISMATCH`. Один такой ответ не выдаёт разрешений.

В R07 SHA-256 проекции вычисляется по `[target, storage]`, журнала по `[journal, streams]` в компактном UTF-8 JSON с порядком ключей MB4-122. Отдельно воспроизвести 31 группу `storage.closed` по исходным rows.json и причинам holds из [матрицы MB4-093](../../docs/acceptance/migration-rehearsal-evidence.json). В attachment удерживаются пять строк без message_id, в call_history две строки вне Telegram. Для остальных групп сохранить все исходные строки. Сопоставить причину, число и SHA каждого подмножества. Хеш всей карты хранится отдельно в `quarantine` S0, S1, recovered и repeat. Нулевая потеря новых данных в reconciliation допускает сохранение этих исходных удержаний. В открытом отчёте исключить оригиналы, приватные пути, хеши секретов и содержимое сообщений.

Для последующего чтения использовать неизменяемые каталоги `prog/.cache/messagebox-v4/MB4-{093,094,097}/selected/` и каталоги запусков из их протоколов. Передать отдельным каналом SHA-256 следующего индекса в `MB4-091/selected/<sha256>.json`. Его фиксирует ответственный за проверенные входы с привязкой к конкретным запускам. Не искать последний RUN по времени.

- В индексе обязательны `sourceId`, `indexSha256`, `candidateId`, `readySha256`, `manifestSha256` и SHA файла `components.json` в поле `components`. Поле `migration` содержит `run` (RUN_ID проверки), `pins` и `summary` (SHA соответствующих JSON). В `rollback` и `nfr` нужны те же три поля и SHA файла `stdout.log` в `stdout`. Для всех хешей использовать 64 строчных hex-символа. Отдельно удостоверить, что каждый summary получен при указанных pins.
- В том же каталоге сохранить `contracts.json`, `dependencies.json`, `assets.json`, `fixtures.json`, `resources.json` и `runners.json` в точных байтах, закреплённых одноимёнными SHA манифеста MB4-094. Включить в runners SHA модуля чтения. Для каждого компонента сохранить команду, ожидаемое, фактическое, исходный журнал и его SHA в защищённом наборе. Любая недоступная возможность остаётся явным ограничением.
- Заголовок `components.json` и каждого `probes/<component>.json` содержит `sourceId, candidateId, readySha256, manifestSha256, runId, logicalB` как в recovery, а также `syntheticOnly=true`, `activationAllowed=false`, `dispatchAllowed=false`, `secretHits=0`. У сводки обязательны `network=none` и `probes` с ключами api, web, postgres, gateway, sdk, realtime, telegram, whatsapp, max. Каждая запись содержит status, exitCode, signal и sha256 детали. Деталь содержит component, status, exitCode, signal, externalRequests, expected, passed, failed, skipped и blocked. Последние три счётчика равны нулю. Успех требует PASS, кода 0, отсутствия сигнала, нулевых внешних обращений и полного положительного числа выполненных проб. Для провайдеров проверяют только холодные синтетические хранилища.

После refreshInputs и до assemble ответственный за состав MB4-099 независимо утверждает отдельный файл `MB4-091/selected/<approvalSha256>.json` по исходной публикации нового комплекта. Строго пять полей SHA-256 в нижнем регистре. `sourceId` и `indexSha256` относятся к байтам новых source.json и index.json, `sealSha256`, `readerSha256`, `runbookSha256` — к release/messagebox/mb4-121/seal.py, migration/messagebox-v3/qa045/receipts-0107.mjs и migration/messagebox-v3/restore-runbook.md. Эти три значения должны совпасть с картой source и самими файлами. Допуск хранится вне исходного комплекта и независимо от выбора запусков. В каждую команду Make для `mb4-122/import.mk` добавить аргумент `SOURCE_APPROVAL_SHA256=APPROVED_SOURCE_APPROVAL_SHA256` вместе с уже утверждёнными SOURCE_ID и INDEX_SHA256. До загрузки кода сверить SHA всех указанных файлов по независимой передаче. Подставить тот же SHA допуска при чтении квитанций. Не вычислять эталон по входам проверяемого запуска. Замены любого из пяти полей, исходного каталога или неизменяемого рецепта отклонять. Старый [модуль MB4-091](../../.cache/messagebox-v4/MB4-091/qa045-0107/receipts.mjs) остаётся только в истории.

Копировать модуль без изменения байтов ровно на четыре уровня ниже prog. Оттуда доступны `../../../../apps/api/node_modules/zod/index.js` и соседняя `compiled/migration/messagebox-v3/preflight.js`. Из каталога исходников модуль напрямую не запускать. После разрешения и сверки SHA модуля выполнить следующий ввод в стандартном `make -C prog SHELL=/bin/sh TOOLS_COMPOSE="$fixture_compose" sh` внутри указанного SSH. Использовать утверждённый профиль без внешней сети, read-only входы и право записи только в новый каталог чтения. Подставить независимо полученные SHA выбора, допуска и модуля. Выбрать свободное имя вместо `read-01`. Входы и вывод остаются в пределах проекта на local. Код команды и вывод записать в закрытую квитанцию.

```sh
set -eu
umask 077
out=.cache/messagebox-v4/MB4-091/read-01
mkdir -m 700 "$out"
cp migration/messagebox-v3/qa045/receipts-0107.mjs "$out/receipts.mjs"
printf "%s  %s\n" APPROVED_READER_SHA256 "$out/receipts.mjs" | sha256sum -c -
./node_modules/.bin/tsc -p migration/messagebox-v3/tsconfig.json --rootDir . --noEmit false --outDir "$out/compiled"
node --input-type=module - "$out" <<"JS"
const { readRehearsal } = await import("./" + process.argv[2] + "/receipts.mjs");
const result = readRehearsal("APPROVED_SELECTION_SHA256", "APPROVED_SOURCE_APPROVAL_SHA256");
process.stdout.write(JSON.stringify(result) + "\n");
if (result.status !== "PASS") process.exitCode = 1;
JS
```

Отсутствующий вход даёт NOT_RUN, несовместимый или изменённый пакет даёт FAIL. Ненулевой код, пропавший итог, пустая выборка, FAIL, SKIP, INTERRUPTED и blocked_external останавливают допуск. Не переносить статус DONE карточки на результаты исполнения.

| Отдельные пробы для следующей репетиции | Условие приёмки | Сейчас |
| --- | --- | --- |
| OPS-007/016 | Контроль ACL A/B, приватных режимов, скрытых файлов, pending, отсутствия ссылок, смены владельца, выдачи секретов или побочных эффектов | NOT_RUN |
| OPS-008/009/010 | Telegram registry, дерево и Telethon, WhatsApp registry, events и SDK, MAX ledger, SDK, calls и неизменный UUID. Отсутствие store, неподтверждённое закрытие SQLite или потеря ACK дают отказ | NOT_RUN |
| OPS-020 | Удалить и повредить каждый член в отдельном проверяемом описании. Воспроизвести остановку, конкуренцию, EACCES, ENOSPC и отказ БД. Требовать отказа до публикации, неизменности источника и принятой копии | NOT_RUN |
| QA-045 | Одна сборка, точные assets, upgrade, smoke, пустое восстановление, три чтения, S1 и повтор. Подменить candidate, копию, quarantine или один результат, убрать probe и summary по одному. Ожидать закрытый допуск во всех отрицательных случаях | NOT_RUN |

### Отложенные измерения и передача

По [D07-r2](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md) отдельно зафиксировать время и длительность backup, import, восстановления пустой цели и восстановления после записей. На одной монотонной шкале нужны fault, detected, contained, restored, reconciled, activated и четыре успешные пробы. RTO равен `(max(read, write, provider, acl) − detected) / 1000`, плановый простой — `(F7 − F1) / 1000`. RPO каждого из business, acl, history, media и inbound равен `(fault − lastGuaranteedMs) / 1000` после поимённой сверки. Дополнительно нужны gaps и bytes, receivedUncommitted и байты, retention/replay, возраст unknown, дубликаты отправки, потерянные подтверждения, ранние ACK, возвращённые права и удаления. Все эти наблюдения сейчас неизвестны. Бюджеты, окно и ответственные остаются pending_release.

MB4-092 получает версии, процедуры, SHA и причины остановки. До успешных измерений и проверки каждого компонента пригодность снимка для итоговой приёмки не подтверждена. Даже успешная синтетическая сверка не открывает выдачу доступа, отправку, переключение и эксплуатацию.

## Исторические результаты 0073 и 052_001

Профиль ниже относится к прежним данным. [Квитанция MB4-090](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-090-offline-acceptance-20261212.json) сохраняет 31 успешную проверку прежней версии и отдельно блокировку старого dry-run из-за отсутствующих входов. [Публикация 052_001](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-091-synthetic-target-052-exact-restore-publication-20261130.json) подтверждала 14 из 14 проб PostgreSQL 18.6. Старые каталоги Milestone A и accepted-a отсутствуют. Не восстанавливать их подстановкой 0107 и не использовать этот профиль для текущей приёмки.

### Milestone A. Локальный preflight

Исторический вход — явно заданный синтетический снимок. В Milestone A входом служат байты manifest, отдельно полученное ожидаемое свидетельство захвата и список наблюдавшихся файлов с байтами, типом, количеством ссылок, UID/GID и mode. `preflight.ts` сопоставляет входы в памяти. Сбор доказательств с реальных корней, чтение DSN, запуск служб и сетевые обращения требуют отдельного этапа. Запрос `kind: 'real-source'` возвращает `BLOCKED` для отсутствующих метаданных и carriers 042/061/062/065.

`backup-manifest.ts` формирует manifest формата 1. Компактный UTF-8 JSON содержит `formatVersion`, `pins`, `bodySha256` и `body`. SHA-256 тела вычисляется по его точным байтам после сериализации тем же кодеком. Принимается его компактное представление. Дублирующиеся ключи, лишние поля и другая версия формата отклоняются. Закреплены [MB4-090 A-r2](../../.cache/messagebox-v4/MB4-090/pinned-v3-ddl-coverage-20261128/report.md), [MB4-090 B-static-r1](../../.cache/messagebox-v4/MB4-090/bootstrap-and-provider-state-manifest-20261128/report.md), source commit, V4 snapshot 0073 и [D07-r2](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md). [Список классов и правила scope](fixtures/inventory-0073/provider-state-manifest.json)

1. Передать ожидаемые SQL schema fingerprint, версии, counts, карту tenant/account и свидетельство захвата из доверенного fixture-плана. Manifest и наблюдения сверяются с этим планом. SHA-256 защищает целостность. Доверие к захвату и происхождение main/WAL обеспечивает отдельно полученное свидетельство, поэтому вычисление ожидаемых хешей из полученного архива не служит доказательством.
2. Сверить монотонный durable/checkpoint/ACK порядок, cursor и generation из SQL и provider metadata на одном `boundary.id` и `boundary.snapshot`. SQL, files и provider units указывают одну границу с подтверждённой quiescence. Сохранять company → tenant и account → account без изменения UUID. Физический общий ledger перечислить один раз для connector. Registry owner/connector и native lineage сверять по scoped account.
3. Перечислить весь ожидаемый набор archive members с безопасными относительными путями, отдельными media/private units, UID/GID, mode, размером и SHA-256. Проверяются регулярные файлы с одной ссылкой, `0600` и ожидаемая принадлежность media тенанту. Метаданные capture не заменяют будущую сверку effective ACL. IPC пересоздаётся отдельно и не входит в принимаемый набор файлов.
4. Для SQLite передать либо запечатанную пару main/WAL с provenance одного capture, либо свидетельство clean checkpoint и закрытия writers для main-only. В fixture-профиле SHM восстанавливается из WAL на отдельной writable копии. Проверяются режим и размер страницы, заголовок, salt, rolling checksum и committed tail WAL. Для закрытого файла проверяются согласованность заголовка и размер. Произвольный hot main-only, смесь snapshot refs и неподтверждённые sidecars отвергать. SQLite integrity и логическая сверка принадлежат restore.
5. Сохранить `status`, число проверенных units, фиксированные reason codes и порядковый номер scope. Частичный, изменившийся или повреждённый снимок получает `FAIL`. Закрытый manifest с путями, хешами и metadata хранится рядом с защищёнными данными. В отчёт передавать только сводку и статические pins.

### Повтор синтетической проверки

Историческая команда. Старый скрипт отсутствует.

```sh
ssh taskstree-local -F /home/vladimir/.ssh/config -o StrictHostKeyChecking=yes -o BatchMode=yes 'cd -- /home/vladimir/Documents/MessageBoxV4+ && /bin/sh prog/.cache/messagebox-v4/MB4-091/offline-snapshot-preflight-milestone-a-20261128/verify-offline.sh a-repeat-01'
```

Скрипт вызывает существующий `make -C prog SHELL=/bin/sh sh` с закреплённым tools image, `--network none` и read-only mount проекта. Он выделяет writable каталог только для runtime текущей проверки. Исходники и SQLite fixture сверяются до и после. Именованный spec покрывает два тенанта, четыре аккаунта и 19 сохранённых units, включая настоящий SQLite WAL из синтетического генератора. SQL/provider metadata, документы и закрытые данные в тесте синтетические. Для `migration/` использованы конфигурации проверок в каталоге карточки. [Профильный harness MB4-021](../../memory/plans/0067-messagebox-v4/verification-harness.md)

### Milestone B. Штатное синтетическое восстановление

Локальный профиль MB4-021 принят для MB4-091 по запуску [`mb4-021-admission-03`](../../.cache/messagebox-v4/MB4-021/restore-profile-admission-and-migration-tooling-20261128/report.md). Историческая команда. Входы старого профиля недоступны.

```sh
ssh taskstree-local -F /home/vladimir/.ssh/config -o StrictHostKeyChecking=yes -o BatchMode=yes 'cd -- /home/vladimir/Documents/MessageBoxV4+ && RUN_ID=mb4-091-rehearsal-01 make -C prog SHELL=/bin/sh mb4-restore-rehearsal'
```

Для каждого запуска выберите новый `RUN_ID` длиной 1–32 символа из строчных латинских букв, цифр и дефиса. Первый символ — буква или цифра. Нужны доступ к локальному Docker socket, установленные зависимости проекта, образы Linux/amd64 в локальном Docker и артефакты Milestone A, включая [архив принятого runbook](../../.cache/messagebox-v4/MB4-091/admitted-restore-runbook-and-capacity-20261128/accepted-a/restore-runbook.md). Runner запускает образы с `--pull never`:

- PostgreSQL `postgres:18-trixie@sha256:e3d24f6906d0760bf4da0dae872415391ededefad23fd471c47dc53b0ddf3c42`. В принятом запуске сервер 18.6.
- Tools `sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53`. В принятом запуске Node v26.13.0. Профиль требует один файл `migration/messagebox-v3/backup.spec.ts` и 31 успешный тест с отключённой загрузкой dotenv.

Runner сам создаёт `mb4_source`, `mb4_destination_a` и `mb4_destination_b` в трёх отдельных контейнерах и томах запуска. PostgreSQL использует Unix socket без опубликованных портов. У контейнеров отключена сеть. Настройки Docker, source и DSN из окружения вызывающего процесса отбрасываются. Синтетический capture `synthetic-mb4-091-b` версии `mb4-091-rehearsal-r1` фиксирует границу `synthetic-freeze-b` / `synthetic-snapshot-b`, два тенанта и четыре аккаунта. Версии Telegram, WhatsApp и MAX в manifest имеют значение `fixture-1`. Preflight формата 1 сверяет 19 units, 22 файла и 499 946 байт принятого запуска. На A/B сверяются SQL schema, логический dump, ID и ACL, bytes/владельцы/mode файлов, два WAL и восемь закрытых SQLite stores, включая контроль main-only. Проверка охватывает приватные деревья и media, включая `.pending`. Сетевой вход в аккаунты, проверка живых сессий, consumers и отправка не входят в профиль.

### Приёмка результата и повтор

В каталоге `prog/.cache/messagebox-v4/MB4-091/restore-rehearsal/<RUN_ID>/` проверьте внешний код Make `0`, итоговый `status` со значением `PASS`, `runner_exit=0 teardown_exit=0` в `exit-status`, оба нулевых кода в `destination-exits` и оба файла `dest-a/ready` и `dest-b/ready`. Runner сверяет все исходные SHA Milestone A до и после, используя исторический файл для исходного пина runbook. Актуальный runbook входит в `profile.sha256`, сверяется до и после и проходит Prettier на входе и выходе. Для разбора смотрите `profile.sha256`, `images.log`, `timing.tsv`, `refusals.log` и фазовые журналы. SQL-проекции, manifest и содержимое приватных деревьев хранятся в закрытых артефактах.

Пустой, длинный, недопустимый ID, неверный режим и лишний аргумент дают код runner `64`. Занятый ID или коллизия ресурсов дают `65`. Защита назначения отклоняет запись в source с `66`, повтор в начатое назначение с `67`. Встроенные контроли проверяют SQL-откат (`1`), SIGTERM после SQL commit до доставки файлов (`143`), ошибку записи EACCES (`74`) и missing WAL (`75`). Ожидаемые отказы внутри успешной репетиции находятся в журналах соответствующих фаз. При аварии всего запуска Make обычно возвращает `2`, а исходный код runner и результат очистки записываются при наличии зарезервированного каталога.

При нехватке места в отдельном синтетическом тесте копирование завершилось с `ENOSPC` (errno 28, код файлового этапа `1`). Частичное дерево без `ready` непригодно. Повтор из того же запечатанного backup в новое назначение с достаточным местом воспроизвёл принятый инвентарь. [Проверка ёмкости](../../.cache/messagebox-v4/MB4-091/admitted-restore-runbook-and-capacity-20261128/report.md)

Любой ненулевой итог, отсутствие обязательной квитанции или незавершённая очистка исключают использование результата. Отдельный SQL commit не подтверждает готовность назначения. После ошибки проверьте `status`, `exit-status`, логи назначения и `cleanup.log`, затем повторите той же командой со свежим ID, например `mb4-091-rehearsal-02`. Новый ID выделяет новые назначения и сохраняет предыдущие квитанции.

### Замеры и выпускной допуск

`timing.tsv` фиксирует UTC и монотонную длительность отдельных фаз. В принятом запуске архив PostgreSQL занял 0,21 с, snapshot с preflight 2,97 с, запечатывание 1,19 с, A/B с проверками 8,59/8,26 с. Фазы A/B перекрываются. Совпадение данных на границе fixture относится к этому объёму и capture. По D07-r2 эксплуатационный RPO требует отдельного измерения разрыва durable business/ACL/media и provider inbound, а RTO — интервала от обнаружения до согласованных read/write/provider/ACL probes, включая containment, reconcile и activation. Эти бюджеты остаются `pending_release`.

QA-045 для полного release bundle (upgrade → smoke → rollback/restore) остаётся открытым. MB4-094 выполняет release drill, MB4-097 сводит независимую регрессию, MB4-099 собирает versioned bundle и передаёт владельцу решение по выпуску. Боевые источники, подключения, проверка аккаунтов, эксплуатационное восстановление и cutover требуют отдельного допуска владельца.
