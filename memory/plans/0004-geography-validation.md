# 0004. M06 — география и сохранённая карта

## Описание М06
М06 проверяет связку Geoapify Free + MapLibre + OpenFreeMap для российских городов, адресов и часовых поясов. При первом сохранении адреса создаётся изображение карты с точкой и атрибуцией; адресные/координатные изменения обновляют его, остальные изменения и повторные просмотры не вызывают провайдеров.

- Goal: воспроизводимо проверить географию и сохранённую карту.
- Context: G01 готов; следующий этап — Docker-среда G02a, затем probe G02b.
- Scope: точные списки файлов G02a/G02b ниже; без бизнес-API/UI.
- Constraints: SSH/local, Docker-only; бесплатные сервисы, без ключей в логах, без изменения других этапов.
- Done when: проверки среды успешны, выполнены 15 кейсов, изображение визуально проверено; без ключа/разрешённого способа рендера M06 не закрывается.
- 2026-11-01: владелец поручил «м06 описание сделай в начале а потом выполни» после представления G01/G02a; выполнение G02a разрешено.

- Status: Complete — G01/G02a/G02b завершены; ADR 0014 Accepted 2026-11-01.
- Owner: владелец проекта
- Created: 2026-11-01
- Related ADRs: 0001, 0006; 0014-geography-static-map.md (Proposed, создан в G01).
- autonomous: false. G01 выполнен по поручению владельца «делай согласно prog м06»; следующие этапы требуют рассмотрения результата.
- Depends on: M01/B01 выполнен. Roadmap: 0002-development-plan.md, M06.
- Activation: 2026-11-01 владелец поручил M06. Текущий ExecPlan — 0004; 0003 приостановлен без изменения его выполненных этапов. После G01 остановиться.

## Goal
Получить согласованное техническое решение и воспроизводимые доказательства работы Geoapify Free + MapLibre + OpenFreeMap для российских городов, адресов, часовых поясов и сохранённой карты.

## Acceptance (observable)
- ADR фиксирует источник города/региона/зоны, сохранение координат, создание изображения, атрибуцию, фиксированный zoom, обработку ошибок и квот.
- Отчёт разделяет документальные сведения, реальные проверки и блокеры; содержит дату, версии, официальные источники, команды и ожидаемый/фактический результат.
- Проверены российские адреса, одноимённые города с регионами и города в разных часовых поясах; корректировка точки сохраняет адресный город/зону.
- Получено изображение с точкой и атрибуцией; повторное чтение использует сохранённый файл. Изменения адреса/координат обновляют изображение, прочие поля — нет.
- Без ключа или разрешённого способа генерации live-проверка остаётся заблокированной; M06 не объявляется полностью выполненным.
- Это проверка интеграции, не закрытие всей пользовательской приёмки A02.

## Out of scope
Бизнес-API, UI локаций, загрузка фотографий, публичная интерактивная карта, смена провайдера, платные услуги, автоматическое определение города, реальные пользовательские данные, публичный tunnel.

## Context for a new agent
- Root: /home/vladimir/Documents/TakeRoom на taskstree-local, hostname vladimir-CompName. Все проектные чтения, изменения, проверки и артефакты только там через SSH.
- Shell: /bin/sh, login=false; remote command начинается с cd в корень. Никакого Bash, копии проекта или временных файлов на VM. Авторизация модели остаётся на VM.
- Перед работой проверить hostname/pwd, прочитать актуальные применимые AGENTS.md, memory/status.md, memory/project.md (PLC-02/03, SCH-04/05, DEL-02, A02), этот план, rules/workflow.md, docker.md, versions.md, security.md. Перед кодом также code-quality.md.
- Playbook не применяется; Superpowers автоматически не вызываются; субагенты не запускаются.
- Все пути ниже относительно prog/. Новые номера ADR перепроверить перед созданием; при конфликте обновить план, не перезаписывать существующий документ.
- Проверки приложения только в Docker через Make. Текущий Makefile не имеет цели geography-probe.
- Ключ не печатать и не сохранять в отчёте, URL логов или fixtures. Наличие проверять без вывода значения. Новую env-конфигурацию сначала включить в согласованный scope вместе с её потребителями.
- Официальные сведения сверять в момент исследования. Числа квот из брифа не выдавать за свежую проверку условий.

## Milestones

### G01. Документальное решение и протокол живой проверки
- Goal: подготовить конкретное Proposed ADR и воспроизводимый протокол проверки.
- Scope / Changes (4 файла):
  1. memory/decisions/0014-geography-static-map.md
  2. memory/plans/0004-geography-validation-report.md
  3. memory/plans/0004-geography-validation.md
  4. memory/status.md
- Constraints: только документы; без установки, запуска кода, изменения env и подключения провайдеров.
- Steps:
  1. По официальным источникам проверить поля города/региона/зоны, покрытие РФ, ограничения и права хранения результатов/изображений.
  2. Описать получение статичного изображения именно с выбранной связкой; явно разобрать атрибуцию, загрузку тайлов и ошибки. Не предполагать существование готового static API.
  3. В отчёте задать конкретные адресные примеры и два одноимённых города с регионами; ожидаемые города/зоны проверять по источникам, а не выдумывать.
  4. Предложить числовой zoom и порядок его визуальной проверки; предложить UX ошибки/квоты отдельно от утверждённых требований.
  5. Конкретизировать G02: зависимости, версии, команды, env-потребители и бюджет файлов. Если нужны новые зависимости или настройки, внести точный перечень в этот план до согласования G02.
  6. Записать вопросы владельцу: ключ и способ его предоставления, zoom, ошибка/квота, зависимости. Предложение: при ошибке не сохранять выдуманный адрес/зону; точное поведение требует решения.
- Done when: отчёт содержит матрицу кейсов с ожидаемым результатом и статусом «не запускался»; ADR имеет Proposed; G02 конкретизирован до запуска; выполнена команда:
  `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/decisions/0014-geography-static-map.md && test -s prog/memory/plans/0004-geography-validation-report.md'`
- После G01 обновить Progress/status и остановиться для рассмотрения ADR и G02. G01 сам по себе не закрывает M06.

### G02a. Подготовка среды проверки (предложение от G01)
- Gate: владелец рассмотрел G01, согласовал ADR 0014 и этот точный scope. autonomous=false.
- Goal: подготовить Docker-инструменты без запросов к geocoding/картам.
- Scope (10 файлов относительно prog/):
  1. package.json — root devDependencies maplibre-gl, playwright и zod через catalog (Zod уже есть в каталоге; версия не меняется).
  2. pnpm-workspace.yaml — новые exact catalog pins maplibre-gl 6.16.0, playwright 1.64.1; прочие версии/allowBuilds не менять.
  3. pnpm-lock.yaml — только генерация make install.
  4. docker/tools.Dockerfile — системные библиотеки Chromium через закреплённый playwright 1.64.1 install-deps chromium при сборке; браузер отдельно в кеше проекта.
  5. compose.yaml — только tools env: GEOAPIFY_API_KEY из .env, PLAYWRIGHT_BROWSERS_PATH=/workspace/.cache/ms-playwright; без нового сервиса/порта.
  6. .env.example — пустой GEOAPIFY_API_KEY с описанием потребителя.
  7. Makefile — geography-browser-install (pnpm exec playwright install chromium), geography-runtime-check (версии и запуск/закрытие Chromium), geography-probe (node scripts/geography-probe.mjs); все через $(RUN).
  8. rules/versions.md — документировать согласованные probe pins.
  9. memory/plans/0004-geography-validation.md — факт/версии/следующий шаг.
  10. memory/status.md — результат milestone.
- Дополнительно только после согласования способа передачи: игнорируемый .env (0600), без вывода значения. Потребитель ключа — серверная часть будущего probe, не браузер и не бизнес-API.
- Генерируемые node_modules/.pnpm-store/.cache остаются в prog на local; системные браузерные библиотеки в Docker image. Никаких установок на хост.
- Текущий node:26-trixie-slim сохраняется. Проверить поддержку Debian trixie, возраст пакетов ≥1 дня и соответствие install-deps. При несовместимости не менять базовый образ/версии молча.
- Done when: следующие команды отдельно успешно выполнены:
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh tools-build'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh install'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh geography-browser-install'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh geography-runtime-check'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh config-check'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'
- geography-runtime-check не загружает внешние страницы. geography-probe станет исполнимой после G02b; отсутствие скрипта сейчас не выдавать за выполненную проверку.
- После G02a остановиться; не запускать G02b автоматически.

### G02b. Живая проверка согласованного решения
- Gate: G02a завершён; отдельное поручение; согласованы ADR, ключ/квота, zoom, ошибки и допустимость получения PNG из public OpenFreeMap. Не считать просто наличие ключа разрешением на нерешённый способ получения карт.
- Goal: выполнить 15 кейсов отчёта с честным разделением live и контролируемых имитаций.
- Scope (8 файлов; уточнён для проверки):
  1. scripts/geography-probe.mjs — Node orchestration, Zod validation, встроенный HTML renderer/preview, локальная запись и счётчики. Не создавать бизнес-API/UI.
  2. memory/plans/0004-geography-validation-report.md — фактические результаты.
  3. memory/decisions/0014-geography-static-map.md — согласование/факты, Accepted только по решению владельца.
  4. memory/plans/0004-geography-validation.md — Progress.
  5. memory/plans/0002-development-plan.md — M06 только после полного gate.
  6. memory/status.md — результат и следующий разрешённый шаг.
  7. scripts/geography-map.mjs — ограниченный рендер/сохранение PNG.
  8. scripts/geography-cases.mjs — проверка ошибок и жизненного цикла файла.
- Код, временные файлы и результаты только в prog на local. Генерируемые artifacts/m06/<run-id>/ не добавлять в git; разрешены PNG, обезличенные JSON, локальный preview.html. Не создавать исходные конфиги за рамками списка.
- Server-side geocoding: sequential ≤1 request/s, максимум 20 запросов за запуск, 10s timeout, без автоматических повторов. Ключ не попадает в браузер/логи. Ограничения quota общие с остальными потребителями аккаунта.
- MapLibre assets обслуживать из установленного пакета, не CDN; loopback HTTP только на время probe. Внешние ресурсы ограничить нужными OpenFreeMap style/tile/glyph/sprite endpoints; любые дополнительные хосты сначала сверить с лицензиями/назначением.
- Предлагаемое ограничение загрузки: ≤4 одновременно, ≤3000 tiles и ≤50 MB на изображение, уникальный User-Agent TakeRoom-M06/1.0. Учитывать worker-запросы, redirects и размер тела; пределы должны прерывать загрузку до успеха. Это не снимает вопрос применимости ToS к автоматическому screenshot.
- PNG: 800×450, DPR=1, zoom=15, полный DOM-контейнер с маркером и attribution; idle + fonts + отсутствие resource/WebGL ошибок; timeout 30s.
- Повторный просмотр — только сохранённый файл при запрещённой внешней сети; проверить после закрытия renderer/повторного открытия состояния. Координатное обновление не вызывает geocoding, негеографическое — рендер.
- Missing key/неразрешённый способ рендера → явный blocker, ненулевой exit, не success. Ошибки 429/401/timeouts и повреждённые данные имитировать отдельно; не расходовать тариф для получения ошибки.
- Done when:
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh geography-probe'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'
  - ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/plans/0004-geography-validation-report.md'
  - Все обязательные кейсы выполнены, нет скрытых skip, PNG визуально проверен на local, записаны версии/команды/артефакты/число запросов; ADR согласован.
- При блокере сохранить частичный результат, M06 не закрывать. Полную A02 этот probe не заменяет. Не запускать следующие пакеты, полный suite, tunnel или сброс данных.

## Progress
- [x] G01 — 2026-11-01: Proposed ADR, источники, 15 кейсов без live-запуска, конкретизированы G02a/G02b.
- [x] G02a — 2026-11-01: tools-build/install/browser-install/runtime-check/config-check/check/diff-check успешны.
- [x] G02b — 20 PASS/0 FAIL/0 BLOCKED + визуальный просмотр; владелец принял ADR 0014 и результат 2026-11-01. М06 закрыт.

## Surprises & discoveries
- 2026-11-01 G01: OpenFreeMap ToS ограничивает automated collection; применимость offline exception к PNG нужно подтвердить до map-live. Скриншот canvas не включает DOM-маркер/атрибуцию.
- 2026-11-01: отдельной Make-цели для проверки географии нет; её создание предусмотрено G02. Наличие ключа не проверялось.

## Decision log
- 2026-11-01: владелец поручил проверить задачу после восстановления сети. G02b расширен на scripts/geography-map.mjs (ограниченный renderer) и scripts/geography-cases.mjs (проверки сохранения/ошибок), чтобы не превышать лимит размера файлов. Новых зависимостей/публичного API нет. Проверяется существующая связка Geoapify/MapLibre/OpenFreeMap, а не несуществующая интеграция DaData.
- 2026-11-01: после отдельного согласования владельца создан SSH -B enp0s3 через 185.246.220.240 для М06; SOCKS 18086, HTTP CONNECT adapter 18087 на loopback local. Live R01–R05 теперь 5 PASS/0 FAIL (7 запросов); карты ещё не проверены. См. отчёт и команды остановки.
- 2026-11-01: G02a завершён. Владелец предоставил ключ после инструкции по его получению; ключ сохранён только в игнорируемом .env (0600), разрешено продолжить географические проверки.
- G02a runtime: Node 26.13.0, pnpm 12.16.1, MapLibre 6.16.0, Playwright 1.64.1, Zod 4.6.7, Chromium 156.0.8078.4. Все команды G02a выполнены через SSH/local и Docker, exit 0.
- 2026-11-01 G01: предложены zoom 15, DOM screenshot, exact pins MapLibre 6.16.0/Playwright 1.64.1; G02 разделён на два этапа с бюджетом 10/6 файлов. Предложения не приняты автоматически.
- 2026-11-01: подготовлен только Draft; исследование, ADR, live-запросы и установка не запускались.

## Acceptance record
2026-11-01: после разъяснения условий закрытия владелец ответил «да доделывай». Приняты существующая связка провайдеров, zoom/размер PNG, ошибки и ограниченный offline-рендер. Scope закрытия: ADR 0014, этот план и отчёт, roadmap 0002, его HTML-диаграмма и memory/status.md. Новых зависимостей, бизнес-кода и следующих этапов нет.

## Outcome & retrospective
М06 завершён: ADR 0014 принят владельцем 2026-11-01; Geoapify + MapLibre + OpenFreeMap, PNG 800×450/zoom 15. Проверки 20/20 и визуальный просмотр пройдены. Бизнес-A02 остаётся в следующих пакетах. Технические доказательства и ограничения сохранены в отчёте 0004. Проверка закрытия документов: git diff --check и сверка статусов ADR/плана/roadmap/диаграммы. Повторный live-прогон не нужен: после успешного 20/20 код не изменялся.
