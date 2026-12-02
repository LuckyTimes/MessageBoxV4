# MB4-075 · Браузерная сверка Voice после watchdog

**Локальный этап — BLOCKED по UI-023 / QA-012 / V01, V07–V09. Полная карточка — BLOCKED.** В Chromium на штатной странице кабинета подтверждены запись, Prepare через частный Unix worker, один Send и сверка по исходному ключу после потери ответа в пределах действующей проекции. После watchdog та же команда сохранилась на сервере, но автоматическая сверка после восстановления кабинета отсутствует.

| Прогон | Результат |
| --- | --- |
| h3 | Chromium записал и освободил треки. Prepare закреплённого WebM вернул 200. Сервер вернул 202 на один POST, прокси удержал ответ. После перевода часов Chromium на 20 001 мс фактический watchdog прервал запрос с AbortError, убрал preview и отозвал Blob URL. «Обновить данные» восстановило Composer. За отведённые 20 секунд интерфейс не отправил GET исходного ключа и не показал регистрацию. Диагностический GET вернул 200 и исходную квитанцию queued. PostgreSQL подтвердил одну команду, сообщение, попытку, outbox, voice descriptor и voice association, а также один change intent. GET сохранил эти эффекты и строки Media. |
| d2 | Playwright пропустил один POST к штатному API и оборвал выдачу ответа браузеру после 202. Автоматический GET предъявил исходный ключ и получил 200 с той же квитанцией queued. Интерфейс показал «Команда зарегистрирована». Chromium 3/3 и HTTP/PostgreSQL 1/1. |
| h1, h2 | Запись и отказ 422 для байтов вне допуска прошли. Третий сценарий остановился до Send на ожидании Prepare в h1 и кнопки записи при остановленных часах в h2. Сохранены оба исхода. |
| d1 | При обрыве сокета прокси получил три POST, при этом приложение выполнило один вызов fetch и PostgreSQL сохранил один набор эффектов. Интерфейс получил исход по ключу. Для проверки одного POST использован d2 с перехватом Playwright. |

[Матрица прогонов](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verified-runs.json) · [Watchdog](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-20261202/runs/h3/browser-results.json) · [Контроль потери ответа](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-20261202/runs/d2/browser-results.json)

## Открытые критерии

- **UI-023 / QA-012 / V01, V07–V09.** MB4-074 хранит исходный ключ в query cache проекции и связывает запись с её AbortSignal. MB4-079 при watchdog завершает этот сигнал и удаляет cache. Штатный Composer создаётся заново и теряет ссылку на Send. Для исправления требуется согласовать точные пути с владельцами MB4-074/079 и координатором. Владелец MB4-040 сохраняет серверный случай исчерпания бюджета без подтверждённой автоматической сверки после отката. [Предыдущая квитанция MB4-060](MB4-060-cabinet-watchdog-original-send-20261202.json)
- **G02 / UI-023 / BE-026 / V05, V10, V11.** Обязательная зависимость MB4-060 остаётся BLOCKED. Выпускной допуск D09 и штатное долговременное исполнение Voice закреплены за MB4-009/102 при проверочном профиле MB4-021. Этот этап проверил локальный private transport и один допущенный синтетический WebM.
- **G01 / UI-025.** MB4-061/059 остаются владельцами привязки TGS/WAS к digest хранимого вложения и текущему scope, проверки защищённой выдачи и допуска рендерера.
- **M01–M03 / UI-024.** MB4-059/082/083 остаются владельцами пары штатных full/dialog iframe scopes. Открыты describe, HEAD, GET/Range и отказы по чужим, истёкшим и отозванным grants, включая browser composition MB4-084/086. [Предыдущая квитанция MB4-075](MB4-075-browser-g02-verified-runtime-and-scoped-media-pending-20261130.json)

## Проверка и пути

Хост `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+/prog`. Для SSH использован разрешённый конфиг владельца с StrictHostKeyChecking и BatchMode после Bad owner системного include. `the-playbook-v3.1.md` отсутствует в PROG и родительском корне. Применён допуск локального этапа и регламент саморевью владельца. [Provenance и хеши входов](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-20261202/provenance.json)

Продуктовых изменений 0. Сверены 293 исходника Web и Contracts, 11 файлов dist, 14 хешей карточки и совместных путей, 16 квитанций и семь опубликованных исходников Voice с compiled JS. Сборка Contracts и Web прошла в b2. В b1 тонкому снимку не хватало подключаемого Makefile. В b2 pnpm записал предупреждение проверки установленного дерева в контейнере с read-only rootfs. Сборка завершилась на готовых локальных зависимостях. [Сборка](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-20261202/build/b2/build.log) · [Проверка dist](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-20261202/web-dist-check.log)

Chromium 156.0.8078.80 работал с sandbox и синтетическим WAV. Браузерный MediaRecorder дал настоящий preview. Для положительного Prepare закреплённый WebM подставлен на multipart-границе. PostgreSQL 18.6 применил 90 миграций по 078_001. HTTP/PostgreSQL прошёл 1/1 в каждом прогоне. Снимки БД до и после побайтово совпали. Девять jobs завершены, оба слота свободны после каждого прогона, остаток тестовых Docker-ресурсов 0. Использованы сетевой namespace без внешнего интерфейса и loopback. Реальные аккаунты и проверки выпуска остаются у владельца.

```sh
make -f .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verify.mk build-web RUN_ID=b1
make -f .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verify.mk build-web RUN_ID=b2
make -f .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verify.mk g02 RUN_ID=h1 JIT=off FAULT=hold FORWARD=serial
make -f .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verify.mk g02 RUN_ID=h2 JIT=off FAULT=hold FORWARD=serial
make -f .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verify.mk g02 RUN_ID=h3 JIT=off FAULT=hold FORWARD=serial
make -f .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verify.mk g02 RUN_ID=d1 JIT=off FAULT=drop FORWARD=serial
make -f .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/verify.mk g02 RUN_ID=d2 JIT=off FAULT=cut FORWARD=serial
python3 -B .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/summarize.py .cache/messagebox-v4/MB4-075/voice-watchdog-20261202 h1 h2 h3 d1 d2
sha256sum -c .cache/messagebox-v4/MB4-075/voice-watchdog-20261202/build/b2/sources.sha256
```

Общую память и статусы ведёт координатор. [JSON-квитанция](MB4-075-cabinet-voice-watchdog-20261202.json)
