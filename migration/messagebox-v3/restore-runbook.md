# MB4-091. Проверка снимка и изолированное восстановление

## Milestone A. Локальный preflight

Запускать для явно заданного синтетического снимка. В Milestone A входом служат байты manifest, отдельно полученное ожидаемое свидетельство захвата и список наблюдавшихся файлов с байтами, типом, количеством ссылок, UID/GID и mode. `preflight.ts` сопоставляет входы в памяти. Сбор доказательств с реальных корней, чтение DSN, запуск служб и сетевые обращения требуют отдельного этапа. Запрос `kind: 'real-source'` возвращает `BLOCKED` для отсутствующих метаданных и carriers 042/061/062/065.

`backup-manifest.ts` формирует manifest формата 1. Компактный UTF-8 JSON содержит `formatVersion`, `pins`, `bodySha256` и `body`. SHA-256 тела вычисляется по его точным байтам после сериализации тем же кодеком. Принимается его компактное представление. Дублирующиеся ключи, лишние поля и другая версия формата отклоняются. Закреплены [MB4-090 A-r2](../../.cache/messagebox-v4/MB4-090/pinned-v3-ddl-coverage-20261128/report.md), [MB4-090 B-static-r1](../../.cache/messagebox-v4/MB4-090/bootstrap-and-provider-state-manifest-20261128/report.md), source commit, V4 snapshot 0073 и [D07-r2](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md). [Список классов и правила scope](provider-state-manifest.json)

1. Передать ожидаемые SQL schema fingerprint, версии, counts, карту tenant/account и свидетельство захвата из доверенного fixture-плана. Manifest и наблюдения сверяются с этим планом. SHA-256 защищает целостность. Доверие к захвату и происхождение main/WAL обеспечивает отдельно полученное свидетельство, поэтому вычисление ожидаемых хешей из полученного архива не служит доказательством.
2. Сверить монотонный durable/checkpoint/ACK порядок, cursor и generation из SQL и provider metadata на одном `boundary.id` и `boundary.snapshot`. SQL, files и provider units указывают одну границу с подтверждённой quiescence. Сохранять company → tenant и account → account без изменения UUID. Физический общий ledger перечислить один раз для connector. Registry owner/connector и native lineage сверять по scoped account.
3. Перечислить весь ожидаемый набор archive members с безопасными относительными путями, отдельными media/private units, UID/GID, mode, размером и SHA-256. Проверяются регулярные файлы с одной ссылкой, `0600` и ожидаемая принадлежность media тенанту. Метаданные capture не заменяют будущую сверку effective ACL. IPC пересоздаётся отдельно и не входит в принимаемый набор файлов.
4. Для SQLite передать либо запечатанную пару main/WAL с provenance одного capture, либо свидетельство clean checkpoint и закрытия writers для main-only. В fixture-профиле SHM восстанавливается из WAL на отдельной writable копии. Проверяются режим и размер страницы, заголовок, salt, rolling checksum и committed tail WAL. Для закрытого файла проверяются согласованность заголовка и размер. Произвольный hot main-only, смесь snapshot refs и неподтверждённые sidecars отвергать. SQLite integrity и логическая сверка принадлежат restore.
5. Сохранить `status`, число проверенных units, фиксированные reason codes и порядковый номер scope. Частичный, изменившийся или повреждённый снимок получает `FAIL`. Закрытый manifest с путями, хешами и metadata хранится рядом с защищёнными данными. В отчёт передавать только сводку и статические pins.

### Повтор синтетической проверки

Из CLI с `/bin/sh` и `login=false`, с новым run ID:

```sh
ssh taskstree-local -F ~/.ssh/config 'cd -- /home/vladimir/Documents/MessageBoxV4+ && /bin/sh prog/.cache/messagebox-v4/MB4-091/offline-snapshot-preflight-milestone-a-20261128/verify-offline.sh a-repeat-01'
```

Скрипт вызывает существующий `make -C prog SHELL=/bin/sh sh` с закреплённым tools image, `--network none` и read-only mount проекта. Он выделяет writable каталог только для runtime текущей проверки. Исходники и SQLite fixture сверяются до и после. Именованный spec покрывает два тенанта, четыре аккаунта и 19 сохранённых units, включая настоящий SQLite WAL из синтетического генератора. SQL/provider metadata, документы и закрытые данные в тесте синтетические. Для `migration/` использованы конфигурации проверок в каталоге карточки. [Профильный harness MB4-021](../../memory/plans/0067-messagebox-v4/verification-harness.md)

## Milestone B. Штатное синтетическое восстановление

Локальный профиль MB4-021 принят для MB4-091 по запуску [`mb4-021-admission-03`](../../.cache/messagebox-v4/MB4-021/restore-profile-admission-and-migration-tooling-20261128/report.md). Команда из CLI с `/bin/sh` и `login=false`:

```sh
ssh taskstree-local -F ~/.ssh/config 'cd -- /home/vladimir/Documents/MessageBoxV4+ && RUN_ID=mb4-091-rehearsal-01 make -C prog SHELL=/bin/sh mb4-restore-rehearsal'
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
