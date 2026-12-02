# 0003. Архитектурная подготовка и работающий каркас

- Status: Complete — P01 и B01–B10 завершены
- Authorized scope: 2026-11-01 владелец поручил составить план M05 и запустить работу: B06a–B10 включая UI-kit/Storybook. Бизнес/tunnel вне scope.
- Owner: владелец проекта
- Created: 2026-10-31
- Related ADRs: 0001–0010; ADR 0011/0012 приняты владельцем 2026-11-01 в P01.
- Связанный полный трек: [0002-development-plan.md](0002-development-plan.md), редакция 2.
- autonomous: false. M05/B06a–B10 завершён; дальнейшая работа только по отдельному поручению.
- Это единственный текущий предлагаемый ExecPlan. Старый 0001-bootstrap сохраняется как исторический документ и не исполняется параллельно.

## Goal

Получить согласованные границы предметных модулей и пустой работающий каркас TakeRoom: contracts, API, DB, web, воспроизводимая локальная сборка runtime images. Подготовить основу для отдельных предметных ExecPlan без преждевременного публичного демо.

## Acceptance (observable)

- P01 содержит рассмотренные границы данных и стратегию атомарности, не нарушающую ADR 0002/0004.
- `make check` проходит после каждого кодового этапа; `make build` проходит после появления web.
- GET /api/health возвращает status=ok; через web proxy тот же ответ.
- В браузере на local отображается TakeRoom и фактический API: ok, а при недоступном API отображается ошибка.
- Runtime images собираются и локально запускаются без публичного туннеля.
- Никакой бизнес-сценарий A01–A34 этим каркасом не объявляется выполненным.

## Out of scope

Auth, предметные модули, админка, карты, календарь, медиа, бизнес-тесты и публичный tunnel. Их полный объём остаётся в 0002. Не копировать шаблон notes, unused Entity/Clock/IdGenerator и пустые модули «на будущее».

## Context for a new agent

- Обязательное решение владельца: на этапах интерфейса использовать UI-kit и Storybook из TasksTree ([ADR 0013](../decisions/0013-taskstree-ui-kit-storybook.md)). До запуска B06–B08 уточнить их scope и подключение с сохранением лимита файлов; текущие scaffold-шаги не отменяют это требование. Сейчас перенос/установка/запуск не поручены.

- Корень на local: /home/vladimir/Documents/TakeRoom; SSH: taskstree-local; проверенный hostname: vladimir-CompName. Все проектные операции и артефакты остаются там.
- Shell-инструмент: /bin/sh, login=false; каждая команда — прямой SSH с первым удалённым действием cd в корень. Node/pnpm и другое application tooling — только Docker через Makefile. Playbook не применяется.
- Читать актуальные AGENTS, memory/status.md, approved memory/project.md и этот план; rules/workflow.md, architecture.md, docker.md, versions.md. При соответствующем изменении — contracts.md, backend.md, frontend.md, database.md, security.md, code-quality.md.
- Шаблоны: templates/scaffold/. Все пути Changes ниже относительны prog/.
- После B03 созданы packages/contracts и apps/api с конфигурацией; main/app и runtime ещё отсутствуют; шаблон main.ts зависит от AppConfig, app.module.ts — от ещё не перенесённых system/database/http. Не копировать эти импорты до их этапа.
- Версии в ADR/catalog — целевые, не проверенные этой сессией. B01 проверяет доступность и совместимость. Несовместимость означает конкретный blocker и отдельное изменение плана/ADR, а не молчаливую замену версий.
- Перед каждым этапом проверить состояние Git и актуальность файлов. Не перетирать чужие изменения; не commit/add/push.
- В Scope каждого этапа автоматически входят ровно два файла памяти: этот ExecPlan и memory/status.md. Максимум 8 прочих файлов; в таблицах ниже total учитывает эти два.
- Сгенерированные node_modules/dist/cache не считаются исходниками; pnpm-lock и миграционные файлы считаются. lock генерируется только install.
- Один этап — одна сессия. После команд проверить результат, отметить его отдельный чекбокс, обновить Surprises/Decision log и status, остановиться. Следующий этап — только по поручению владельца.
- При увеличении числа исходников сверх указанного scope сначала поправить/согласовать этап; после трёх неудачных исправлений одной проверки остановиться с диагностикой.

## Команды

Для краткости обозначение K(x) означает **ровно** `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh x'`, где x — буквальный аргумент из Done when. Это не shell-функция и не разрешение запускать make на VM.

- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/plans/0003-foundation.md'`.
- H: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && curl --fail --silent --show-error http://127.0.0.1:3000/api/health'` → JSON status=ok.
- W: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && curl --fail --silent --show-error http://127.0.0.1:5174/api/health'` → JSON status=ok через dev proxy.
- R: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && curl --fail --silent --show-error http://127.0.0.1:8080/api/health'` → JSON status=ok через runtime nginx.
- C = K(check); I = K(install). После изменения contracts — C и K(restart s=api) для уже работающего API. В B02 API ещё отсутствует; первый запуск B04 использует собранные contracts.
- Команды H/W/R предполагают свободные стандартные порты 3000/5174/8080. B01 проверяет их. При конфликте выбрать свободные порты проекта в .env и обновить ровно H/W/R до утверждения запуска зависимых этапов, не занимать чужие порты.

Новые make-цели явно входят в конкретные этапы ниже. До их реализации они не считаются существующими. Если для исполнения требуется иная цель, сначала согласовать её в плане; прямой docker run не является заменой.

## Milestones

### P01. M00 — границы модулей и атомарные изменения

- Task status: ADR 0011/0012 подготовлены в статусе Proposed; ожидается рассмотрение конкретных решений. Код не создавался, приёмка P01 ещё не закрыта.
- Depends on: утверждённый бриф и ADR 0001–0010; для начала анализа не нужны установленное приложение, Docker-сборка или bootstrap.
- Goal: описать владельцев данных TakeRoom и согласованное выполнение операций, чтобы реализация могла соблюдать правила доступа, истории и отсутствия конфликтующих броней.
- Context: roadmap 0002/M00; memory/project.md (особенно ACC-03, VIS-01–03, SCH-01–05, BKG-01–08, SRV-01, BLK-01–02, ASC-01–03); rules/architecture.md, database.md, workflow.md; ADR 0002/0004.
- Scope / Changes: ровно 4 файла результата исполнения:
  1. memory/decisions/0011-domain-boundaries.md — владельцы данных, границы и связи;
  2. memory/decisions/0012-booking-transactions.md — согласованность, конкуренция и повторы;
  3. memory/plans/0003-foundation.md — Progress, Surprises и Decision log;
  4. memory/status.md — текущая стадия и следующий шаг.
- Номера 0011/0012 проверены свободными при подготовке постановки. Перед исполнением проверить снова; существующие решения не перезаписывать.

**Constraints**

- Только документация. Не создавать приложения, таблицы/миграции, компоненты, зависимости, настройки окружения или новые публичные HTTP API. Не запускать bootstrap и следующие этапы.
- Сохранить модульный монолит и pnpm monorepo; backend-модули общаются через публичные фасады/порты, не читают чужие таблицы, не используют межмодульные SQL join/FK. Не вводить микросервисы, брокер, CQRS или event bus без отдельного обоснования и решения.
- Не менять утверждённые продуктовые правила. Отложенный backlog, оплата и holds остаются вне scope.
- UI-kit/Storybook TasksTree уже выбраны ADR 0013; M00 это учитывает, но не переоткрывает выбор и не подключает инструменты.
- Архитектура остаётся Proposed до рассмотрения владельцем. Не считать отсутствие возражений утверждением. При реальном конфликте с действующим ADR показать его, а не обходить.
- Все действия — SSH/local по общим правилам. Для этой документальной задачи не запускать make check, тесты или сборки: они не проверяют архитектурный текст.

**Steps**

1. Составить перечень предметных данных и назначить каждому единственного владельца: аккаунты/доступ, холдинг/локация/комната, справочники, профиль/услуги мастера, оба типа расписаний, тарифы/горизонт, брони/снимки/отмены, обслуживание, manual blocks, заявки/связи, файлы, город/зона.
2. В ADR 0011 описать ответственность каждого предложенного модуля, то, за что он не отвечает, принадлежащие ему данные и необходимые фасады. Привести ориентированный граф вызовов без циклов; отдельно указать, кто собирает ответы каталога/календаря и вычисляет видимость. Администратор получает полномочия, а не право обходить владельцев данных.
3. Сравнить разумные границы ядра аренды. Согласованное владельцем направление: расписание комнаты, тариф, доступность, бронь, обслуживание и manual blocks в одном предметном модуле; информационное расписание мастера — в модуле профиля. Конкретные границы остальных модулей описаны в Proposed ADR 0011; копирование account/publication states в устаревающую независимую копию не допускается.
4. В ADR 0012 описать маршрут подтверждения от запроса до сохранённого результата: текущие права/состояния, сетка/часы/горизонт, конфликт комнаты и мастера, точный итог и повторное согласие при изменении цены, снимки условий и servicing duration, атомарное сохранение и ответ.
5. Определить конкретную стратегию согласованности внутри монолита: владелец транзакции через application port, участники и доступ к их данным через фасады, границы commit/rollback, единый порядок блокировок/конкурентных изменений, обработка повторов. Не оставлять формулировку «использовать транзакции» без описания механизма. Сравнить варианты и объяснить выбор; изменение будущих границ развёртывания может потребовать иной координации.
6. Составить матрицу всех действий VIS-03 и изменений availability: инициатор, владелец use case, участники, проверяемые условия, изменяемые записи, история, что атомарно и что происходит при сбое. Включить смену города/зоны, часов/тарифа/min/max/horizon/default servicing, создание/снятие блока и сокращение обслуживания.
7. Разобрать сценарии конкуренции и повторов из списка ниже в обоих порядках обработки. Записать исходы на уровне требований и предложенного алгоритма; не называть это пройденными программными тестами.
8. Заполнить ADR по шаблону: Context, Decision, Alternatives considered, Consequences. Указать ограничения и необходимые проверки реализации. Передать конкретные Proposed-документы владельцу.

**Обязательные сценарии для разбора**

- Два мастера подтверждают одно время одной комнаты; один мастер одновременно подтверждает пересекающиеся интервалы в разных комнатах.
- Бронь конкурирует с закрытием комнаты/локации, owner/practitioner blocking, manual block, изменением часов/тарифа/горизонта и сменой города.
- Повтор одного подтверждения после потери ответа: один результат/одна бронь. Определить идентичность попытки и поведение повторного ключа с иным содержимым; новая цена требует новой явно подтверждённой попытки.
- Закрытие с отменой, блокировка мастера и индивидуальная отмена администратором: набор затронутых броней, причины, время и история соответствуют VIS-03.
- Удаление аккаунта конкурирует с новой бронью и заявкой; проверка разрешения удаления и последствия для заявок/связей не расходятся.
- Две заявки одной пары не создают одновременно два pending или pending рядом с approved.
- Отмена/сокращение обслуживания/снятие manual block освобождают только своё ограничение, сохраняя остальные; начавшиеся/завершённые интервалы учитываются по брифу.
- Ошибка между проверкой и записью не оставляет половину операции; повтор после commit не создаёт дубль. Снимки названий/условий сохраняются, контакты читаются как актуальные.
- Поиск и календарь используют те же правила availability; предварительный просмотр не резервирует слот, а окончательное подтверждение повторно проверяет состояние.

**Done when**

- Оба ADR существуют и соответствуют шаблону, со статусом Proposed на момент представления.
- У каждой сущности/правила один явно указанный владелец; перечислены фасады и направления вызовов; граф ацикличен и не обходит запрет чужих таблиц.
- Вся таблица VIS-03 и перечисленные конкурирующие операции имеют строку матрицы с конкретным исходом, rollback и историей; нет «решим при реализации» для механизма атомарности.
- Для каждого сценария конкуренции объяснено, где два запроса упорядочиваются и какие записи защищаются. Нет частичного успеха или двойной брони в описанном алгоритме.
- Отличия сохранённых снимков от актуальных контактов, абсолютных моментов от локальных расписаний и servicing от времени мастера отражены явно.
- Альтернативы, ограничения и последствия решения записаны. Продуктовые требования не расширены; версии библиотек и интерфейсные решения не выбраны заново.
- Документальная проверка:
  `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/decisions/0011-domain-boundaries.md && test -s prog/memory/decisions/0012-booking-transactions.md'`.
  Дополнительно прочитать оба ADR, проверить их ссылки, матрицу покрытия и отсутствие противоречий. Успех команды не доказывает правильность архитектуры и не проверяет whitespace untracked-файлов.
- Отдельно зафиксировать решение владельца: Accepted, вернуть на доработку или оставить Proposed. P01 закрывается только после принятия необходимых решений; до этого Progress не отмечать выполненным.
- Обновить этот план и status фактическим результатом и остановиться. B01 автоматически не начинается.

**Вопросы для обсуждения постановки**

- Направление единого ядра аренды подтверждено владельцем. На рассмотрении — конкретные Proposed ADR [0011](../decisions/0011-domain-boundaries.md) и [0012](../decisions/0012-booking-transactions.md), включая operations и общий mutation lock.
- Конкретный механизм транзакций и порядок вызовов выбираются и обосновываются в ADR 0012; эта постановка не подменяет его готовым необсуждённым решением.

### B01. Инструменты, SSH-compatible Make и изолированная конфигурация проекта

- Depends on: исходно P01 завершён и рассмотрен владельцем. Прямое поручение владельца начать B01 после постановки M01 разрешает техническую подготовку окружения; P01 не закрывается, ADR 0011/0012 не считаются принятыми, зависимости бизнеса не реализуются.
- Changes (≤6 + 2 = ≤8 файлов): Makefile, docker/tools.Dockerfile, compose.yaml, .env, pnpm-lock.yaml, pnpm-workspace.yaml.
- Steps:
  1. Через SSH проверить Docker/Compose/make и свободные порты; назначить уникальный COMPOSE_PROJECT_NAME=takeroom. Существующий .env не перезаписывать; не печатать секреты.
  2. Проверить images/catalog/совместимость по установленным инструментам и первичным источникам. Не менять целевые версии в этом scope; несовместимость — отдельное решение.
  3. Заменить SHELL и make sh на /bin/sh; проверить вызываемые рецепты. Добавить api-up → compose up -d --wait db api и config-check → compose config --quiet (без вывода env).
  4. Проверить текущий кеш. Использовать существующий кеш без изменений чужих ресурсов либо разрешённый rules/docker.md NPM_REGISTRY fallback. Не менять daemon соседних проектов.
  5. K(env), K(tools-build), I. Если install требует allowBuilds, допустить только подтверждённо нужные скрипты; pnpm-workspace.yaml здесь включён именно для allowBuilds, не для обновления версий.
- Done when: K(config-check), K(tools-build), I, C, D успешны; Bash не вызывается рецептами, runtime/tooling не запускается на host. Сборка/установка — фактическая проверка версий, не только чтение номера.
- No tests: это конфигурация, новых тестов нет.

### B02. Contracts workspace

- Goal: создать общий workspace контрактов health и ошибок для будущих API и web.
- Context: roadmap M02; rules/contracts.md, code-quality.md, docker.md, versions.md; пять одноимённых файлов templates/scaffold/packages/contracts/.
- Constraints: только этот этап; без предметных схем, новых HTTP endpoints, дополнительных зависимостей сверх scaffold и новых тестов. Lock генерируется install. Два файла памяти в Scope — memory/plans/0003-foundation.md и memory/status.md; после приёмки обновить их и остановиться.

- Depends on: B01.
- Changes (6 + 2 = 8): packages/contracts/package.json, packages/contracts/tsconfig.json, packages/contracts/src/index.ts, packages/contracts/src/health.ts, packages/contracts/src/errors.ts, pnpm-lock.yaml.
- Steps: перенести пять соответствующих scaffold-файлов; в package.json использовать development вместо source согласно rules/contracts.md и согласованию владельца от 2026-11-01. I после появления workspace; C собирает dist contracts. Не добавлять предметных схем.
- Done when: I, C, D; `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && test -s prog/packages/contracts/dist/index.js && test -s prog/packages/contracts/dist/index.d.ts'` успешна.
- API ещё не создан: перезапуск неприменим; это зафиксировано, а не пропущено.

### B03. API workspace и конфигурация

- Depends on: B02.
- Changes (9 + 2 = 11, необходимое расширение для install): pnpm-workspace.yaml (allowBuilds только esbuild), apps/api/package.json, apps/api/tsconfig.json, apps/api/tsconfig.build.json, apps/api/nest-cli.json, apps/api/src/platform/config/app-config.ts, apps/api/src/platform/config/env.schema.ts, apps/api/src/platform/config/app-config.module.ts, pnpm-lock.yaml.
- Steps: перенести только эти scaffold-файлы; I для новых зависимостей API; проверить импорты config. main/app ещё нет, запуск и build API на этом этапе не требуются.
- Done when: I, C, D; typecheck реально включает apps/api и его config-файлы; нет импорта отсутствующего app/system/database.
- No tests: проверка compile/lint без фиктивного теста.

## Постановка M04 — Health API и DB lifecycle

- Status: Done; B04 и B05 выполнены по согласованной постановке 2026-11-01. Следующие этапы не запускались.
- Goal: получить локально запускаемый API TakeRoom с GET /api/health и подключённым модулем PostgreSQL/Drizzle, закрывающим pool при штатном завершении.
- Context: roadmap 0002/M04; завершённые M02/B02 contracts и M03/B03 API/config; ADR 0001, 0004, 0005, 0006, 0010. Читать rules/backend.md, database.md, contracts.md, code-quality.md, docker.md, security.md, workflow.md. Исходники берутся из templates/scaffold/apps/api/ только по перечням B04/B05.
- Scope: два последовательных этапа ниже; для каждого — собственный список файлов и приёмка. Подготовка этого описания меняет только memory/plans/0003-foundation.md и memory/status.md.
- Constraints: только каркас; без auth, предметных модулей, таблиц/миграций, web, UI-kit/Storybook, новых зависимостей, тестов и публичного tunnel. Не менять версии, contracts и правила безопасности ради прохождения проверки. Не принимать Proposed ADR 0011/0012 автоматически. Все действия на taskstree-local через SSH, application tooling только Docker/Make.
- Порядок: сначала согласовать эту постановку. Затем B04 и его проверки; B05 — отдельный milestone после разрешения владельца. Поручение всему M04 разрешает оба этапа только если владелец явно подтверждает такой порядок исполнения.
- Done when: оба B04/B05 приняты по критериям ниже; API отвечает HTTP 200 с {"status":"ok"}, DB service healthy, DatabaseModule подключён и pool закрывается через OnApplicationShutdown. Health показывает работоспособность HTTP API, а не доказывает SQL-соединение или выполнение бизнес-сценариев.
- Проверки до реализации: API customConditions сейчас содержит development, а contracts экспортирует source по этому же условию; при первом импорте contracts проверить совместимость с rootDir API. Если требуется изменение конфигурации за пределами B04, сначала описать конкретную поправку scope и согласовать её.
- Ограничение DB-проверки: scaffold создаёт Pool лениво; успешный health сам по себе не подтверждает SQL-запрос из API. Если для приёмки понадобится отдельный connection probe, сначала согласовать точную Make-цель и scope; не добавлять фиктивные таблицы или ручную миграцию.

### B04. Запускаемый API с health и фильтром ошибок

- Goal: запустить API с согласованным health-контрактом и зарегистрированным фильтром доменных ошибок.
- Context: M04 выше; существующие AppConfigModule и @app/contracts; scaffold main/app/health/domain-error/filter.
- Constraints: без DatabaseModule и SystemModule на этом этапе; не переносить ZodValidationPipe, Clock, IdGenerator или бизнес-модули. Новые тесты и зависимости не добавлять.
- Depends on: B03.
- Changes (6 + 2 = 8): apps/api/src/main.ts, apps/api/src/app.module.ts, apps/api/src/platform/health/health.module.ts, apps/api/src/platform/health/health.controller.ts, apps/api/src/shared/domain/domain-error.ts, apps/api/src/platform/http/domain-exception.filter.ts.
- Steps:
  1. Перенести main, health, DomainError и filter. В app.module подключить только AppConfigModule, HealthModule и APP_FILTER; пока без SystemModule и DatabaseModule.
  2. Использовать уже созданные config и contracts; сохранить URI versioning и unversioned /api/health.
  3. K(api-up) запускает только DB/API. Наличие web не требуется.
- Done when: C, K(api-up), H, D успешны; HTTP 200 и тело {"status":"ok"} соответствует HealthResponse. AppModule регистрирует AppConfigModule, HealthModule и APP_FILTER; API не импортирует отсутствующий system/database. Фильтр сопоставляет validation/not_found/conflict/forbidden с 422/404/409/403 и формой ApiError; это проверяется чтением реализации, без искусственного error endpoint. Проверки C и H не выдаются за runtime-тестирование всех ветвей фильтра.
- Не копировать ZodValidationPipe до первого реального request endpoint; его файл назначается соответствующему предметному ExecPlan.

### B05. DB lifecycle и миграционная конфигурация

- Goal: подключить общий PostgreSQL pool и Drizzle provider, штатное закрытие pool и конфигурацию будущих миграций.
- Context: M04 выше; принятый B04, AppConfig.databaseUrl, rules/database.md, scaffold platform/database и drizzle.config.ts.
- Constraints: одна DB проекта и прежний volume; без таблиц, генерации/применения пустых миграций, сброса данных, чужих ресурсов и новых зависимостей. Не выводить DATABASE_URL и секреты.
- Depends on: B04.
- Changes (4 + 2 = 6): apps/api/src/platform/database/database.ts, apps/api/src/platform/database/database.module.ts, apps/api/drizzle.config.ts, apps/api/src/app.module.ts.
- Steps: перенести DB adapter/config; подключить DatabaseModule к app.module; проверить namespace glob и соединение. Не создавать фиктивную бизнес-таблицу или пустую ручную миграцию ради проверки.
- Done when: C, K(api-up), H, D успешны; API запускается с DatabaseModule, DB service проходит healthcheck. Код использует AppConfig.databaseUrl, один Pool, Drizzle casing snake_case, OnApplicationShutdown вызывает pool.end(), main включает shutdown hooks. drizzle.config.ts содержит glob src/modules/*/infrastructure/persistence/*.table.ts. Отдельный SQL-запрос из API этими проверками не подтверждается. Генерация/применение первой реальной миграции назначается предметному плану, где появится таблица.
- Никаких схем public для бизнеса, ручного SQL или сброса volume.

## Постановка M05a–M05b — web, UI-kit/Storybook и runtime

- Status: Done; M05a/M05b приняты 2026-11-01, включая runtime build и restart/browser. P01/ADR 0011/0012 остаются отдельным незавершённым вопросом.
- Goal: открыть TakeRoom с реальным состоянием API, компонентами TasksTree UI-kit и Storybook; получить локальные non-root runtime images с сохранением DB после перезапуска.
- Context: M04 принят; roadmap M05a=B06/B07, M05b=B08–B10; ADR 0013 требует UI-kit/Storybook до интерфейса. Читать frontend/contracts/docker/security/testing/code-quality и актуальные типы пакетов.
- Scope: B06a (поставка UI-kit), B06 (web), B07 (router/providers), B07s (Storybook), B08 (health), B09 (runtime), B10 (приёмка). Каждый этап включает этот план и status. Выполнять последовательно в одной задаче по явному поручению владельца.
- Constraints: React 19.3.1 сохраняется по ответу владельца; UI-kit 3.0.0 фиксируется локальным архивом без изменения TasksTree; исключение peer только после проверки совместимости и только для UI-kit. Нет бизнеса, auth, новых таблиц, миграций, публичного tunnel или изменения ADR 0011/0012. Данные DB не сбрасывать.
- Новые зависимости: @taskstree/voice-ui-kit из vendor/voice-ui-kit-3.0.0.tgz; storybook и @storybook/react-vite 10.6.2, как в TasksTree. React/Vite/Router/Query из существующего catalog. Playwright уже установлен M06; нового E2E framework не добавлять.
- Способ поставки: готовый dist TasksTree → воспроизводимый tar.gz внутри TakeRoom, checksum в ADR 0016. Один архив в scope; распаковка только install/node_modules. Node 22 source-toolchain TasksTree не переносится. Storybook на framework react-vite, общий ThemeProvider и тот же установленный UI-kit; переносить только используемые компоненты каталога.
- Done when: install/check/build, browser dev/health/error, Storybook build/browser, runtime build/up/restart/health/browser успешны. Не выдавать эту приёмку за A01–A34.
- Артефакты браузера: .cache/m05/ внутри prog на local. Проверки через make sh и Playwright в tools контейнере; никаких временных скриптов на VM. Screenshot/report в .cache, не новые тестовые исходники.

### B06a. Фиксированная поставка UI-kit и подготовка проверки
- Goal: зафиксировать поставку выбранного UI-kit без изменения его проекта и стека TakeRoom.
- Changes (4 + 2): vendor/voice-ui-kit-3.0.0.tgz, memory/decisions/0016-ui-kit-delivery.md, pnpm-workspace.yaml (Storybook catalog и, после проверки, scoped peer rules), Makefile (storybook-build, storybook, browser-install).
- Steps: упаковать существующий dist; записать SHA256 и peer mismatch в ADR; добавить pinned Storybook catalog. Исходный архив не изменять ради peer mismatch. Браузерный smoke использует Vite dedupe React; после успеха добавить точное allowedVersions для UI-kit > react/react-dom 19.3.1.
- Done when: архив соответствует исходному dist; Storybook peer поддерживает React 19/Vite 8 по установленному manifest; D успешна. Совместимость UI-kit считается подтверждённой только после B06/B07s browser.
- Новые команды K(storybook-build), K(storybook), K(browser-install) запускают соответственно web storybook build/dev и Playwright install chromium через tools Docker. Storybook dev только 127.0.0.1:6006, никакого tunnel.
- Источник формата scoped peer rules: https://github.com/pnpm/pnpm/blob/main/pnpm/docs/settings/peer-dependencies.md.

### B06. Минимальный web workspace

- Depends on: B05.
- Changes (8 + 2 = 10): apps/web/package.json, apps/web/tsconfig.json, apps/web/vite.config.ts, apps/web/index.html, apps/web/src/vite-env.d.ts, apps/web/src/main.tsx, apps/web/src/app/App.tsx, pnpm-lock.yaml.
- Steps:
  1. Перенести manifests/config/index/vite-env; при переносе vite.config.ts и tsconfig.json согласовать resolve.conditions и customConditions с development из contracts вместо scaffold source (согласовано владельцем 2026-11-01). I после появления workspace.
  2. Создать минимальный App с заголовком TakeRoom. main монтирует App без ещё отсутствующих CSS/router/query imports.
  3. Не показывать выдуманный API: ok; связность появится в B08.
- Done when: I, C, K(up), W, D; в браузере local http://127.0.0.1:5174 отображается TakeRoom; proxy health отвечает через API.
- B06 использует UI-kit archive B06a и согласованные Storybook dependencies; подключает ThemeProvider/Heading/Stack/Text. Vite dedupe react/react-dom исключает вторую копию React при проверке peer mismatch.

### B07. Router, providers и оболочка страницы

- Depends on: B06.
- Changes (8 + 2 = 10): apps/web/src/main.tsx, apps/web/src/app/App.tsx, apps/web/src/app/router.tsx, apps/web/src/app/query-client.ts, apps/web/src/app/styles/global.css, apps/web/src/app/styles/tokens.css, apps/web/src/pages/home/index.ts, apps/web/src/pages/home/ui/HomePage.tsx.
- Steps: подключить Router/Query providers, CSS и HomePage; страница пока отображает только TakeRoom, без импорта ещё отсутствующего health hook. Проверить API router по установленным типам.
- Done when: C, K(up), W, D; / открывается, провайдеры не вызывают ошибок. Слои и импорты проходят lint.
- Это законченная оболочка экрана, а не незадействованный будущий компонент.

### B07s. Каталог используемых компонентов
- Goal: показать в Storybook те же компоненты UI-kit, что использует TakeRoom.
- Changes (5 + 2): apps/web/.storybook/main.js, apps/web/.storybook/preview.js, apps/web/src/shared/ui/UiKit.stories.js, apps/web/package.json, pnpm-lock.yaml.
- Context: ADR 0013/0016, TasksTree .storybook/main.ts и preview.tsx; адаптация без чужих fixtures и addon-vitest, так как новые тесты вне scope.
- Constraints: один UI-kit/React, без копии реализации; framework react-vite 10.6.2, telemetry disabled. JS config/stories используют createElement, без JSX или ослабления lint.
- Done when: I, C, K(storybook-build), K(storybook); браузер открывает story и отображает ThemeProvider/Heading/Stack/Text; ошибок React нет. Статическая сборка сохраняется в apps/web/dist/storybook.

### B08. Реальный health в интерфейсе

- Depends on: B07.
- Changes (5 + 2 = 7): apps/web/src/shared/api/http-client.ts, apps/web/src/shared/api/query-keys.ts, apps/web/src/shared/api/index.ts, apps/web/src/pages/home/model/use-api-health.ts, apps/web/src/pages/home/ui/HomePage.tsx.
- Steps: перенести HTTP client и hook из scaffold, подключить реальный ответ к HomePage; локализовать пользовательские loading/error подписи. Не создавать тесты для glue-кода.
- Done when: C, K(build), K(up), H, W, D; на local в браузере видны TakeRoom и API: ok; контракт парсится Zod, ошибка доступности не скрывается. Проверка интерфейса обязательна, curl её не заменяет.

### B09. Runtime images и команды локальной проверки

- Depends on: B08.
- Changes (6 + 2 = 8): apps/api/Dockerfile, apps/web/Dockerfile, apps/web/nginx.conf, .dockerignore, compose.demo.yaml, Makefile.
- Steps:
  1. Перенести Dockerfile/nginx из scaffold и привести runtime к rules/docker.md: non-root, без devDependencies/исходников/secrets; web writable dirs настроены под выбранного non-root пользователя без нового сервиса.
  2. Проверить .dockerignore и healthchecks; не добавлять media storage до ADR медиа.
  3. Добавить demo-build → COMPOSE_DEMO build api web; demo-up → COMPOSE_DEMO up -d --wait db api web (без tunnel и без несуществующих миграций); demo-restart → COMPOSE_DEMO restart db api web; demo-ps → COMPOSE_DEMO ps.
  4. Добавить K(demo-audit) для проверки runtime users, отсутствия исходников/dev dependencies и bind mounts через Compose; эта цель только читает состояние. Сохранить одно имя compose-проекта и DB volume. Будущий бизнес-demo применяет реальные миграции отдельным обязательным шагом.
- Done when: C, K(build), K(demo-build), D; оба runtime image собраны. Статический review Dockerfiles подтверждает non-root/no secrets; фактический запуск в B10.
- Публичный tunnel не запускается. Новые Compose services не создаются.

### B10. Локальная приёмка каркаса и передача

- Depends on: B09.
- Changes: только этот план и memory/status.md (2 файла).
- Steps:
  1. K(demo-up), K(demo-ps), R; в браузере local http://127.0.0.1:8080 проверить TakeRoom / API: ok.
  2. K(demo-restart), K(demo-up) для ожидания health, K(demo-ps), R. Убедиться, что api/web используют runtime images, DB тот же.
  3. Зафиксировать результаты и ограничения. Это health-проверка без бизнес-данных; A34 остаётся будущей приёмкой настоящего демо.
- Done when: команды выше и D успешны; оба отображения до/после restart подтверждены; записано, что договорённости P01 и последующие предметные ExecPlan обязательны до разработки функций.
- Stop: не запускать следующий предметный пакет и tunnel автоматически.

## Отложенные scaffold-файлы с конкретной причиной

- apps/api/vitest.config.ts: T01 в 0002, одновременно с первым утверждённым meaningful domain test; отсутствие bootstrap-тестов не маскируется passWithNoTests.
- shared/application/clock.ts и id-generator.ts, platform/system/system.module.ts: первый предметный use case, которому они нужны, через свой ExecPlan; переносить вместе с wiring.
- shared/domain/entity.ts: только при первом реальном aggregate, если он нужен.
- platform/http/zod-validation.pipe.ts: первый endpoint с входными параметрами, до его открытия.
- Тестовый SQL/fixtures, media config, auth и дополнительные пакеты: отдельные утверждённые планы. Ограничение исходников распространяется и на эти вспомогательные файлы.

## Progress

- [x] P01 — ADR 0011/0012 приняты владельцем 2026-11-01; М00 завершён.
- [x] B01 — окружение, Make, tools image и зависимости подготовлены; config-check, tools-build, install, check и D успешны. На момент B01 typecheck был без apps/packages.
- [x] B02 — contracts health/errors перенесены; development согласован; I, C, D и проверка dist/index.js + dist/index.d.ts успешны. API отсутствует, перезапуск неприменим.
- [x] B03 — семь файлов API workspace/config перенесены; install, check (contracts + API typecheck, ESLint) и D успешны. Разрешён только esbuild в allowBuilds; main/app и runtime не создавались.
- [x] B04 — health API: check, api-up, H (HTTP 200/status ok), D успешны; DB/API healthy.
- [x] B05 — DatabaseModule/pool/Drizzle и migration config подключены; check, api-up, H (HTTP 200/status ok), D успешны; DB/API healthy.
- [x] B06a — UI-kit 3.0.0 archive/checksum/ADR 0016; scoped peer exception после browser smoke React 19.3.1.
- [x] B06 — install/check/up/W успешны; браузер показал TakeRoom, React 19.3.1, pageErrors=[]; screenshot .cache/m05/b06-ui-kit.png.
- [x] B07 — router/providers: check и браузер успешны, TakeRoom отображается без pageErrors.
- [x] B07s — Storybook 10.6.2: install/check/build/browser успешны, те же UI-kit components, .cache/m05/storybook.png.
- [x] B08 — check/build/up/H/W успешны; browser live API: ok и simulated network failure отображаются корректно, pageErrors=[]; .cache/m05/health-{ok,error}.png.
- [x] B09 — runtime API/web images собраны; check/build и D успешны. Build использует локальные tools/store/metadata offline, nginx 1.30-alpine закреплён по digest.
- [x] B10 — demo-up/ps/audit/restart/up/R и browser до/после restart успешны; API/web/DB healthy, прежний volume takeroom_db-data, non-root/no bind mounts.

## Surprises & discoveries

- 2026-11-01 B09/B10 завершение: nginx 1.30.6 из закреплённого образа использует /run/nginx.pid; исправлена настройка pid по директиве на /tmp/nginx.pid, config принадлежит nginx. Повторный runtime запуск успешен. Сетевой bootstrap npm заменён локальным toolchain и offline cache; метаданные подключены отдельно, supply-chain policy сохранена и прошла.

- 2026-11-01 B09: Docker Hub auth для nginx:1.30-alpine недоступен с local: build #1 EOF, build #2 и #3 TLS handshake timeout; прямые curl и curl -4 к auth.docker.io дают timeout/HTTP 000. Локальный mirror 127.0.0.1:5000 недоступен. Версии, daemon и чужие контейнеры не менялись. dev web/API и Storybook остаются работающими; B09/B10 не объявлены выполненными.

- 2026-11-01 M05: UI-kit 3.0.0 проверен на React 19.3.1; web/Storybook browser без pageErrors. Scaffold http-client parameter properties несовместимы с erasableSyntaxOnly; заменены обычными readonly полями без ослабления TS. Vite env bracket accesses исправлены под lint. Сборки успешны, предупреждают о chunk >500 kB; дальнейшая оптимизация вне scope. Runtime build удаляет source maps из поставки.

- 2026-11-01 B05: make check и Nest watch build прошли; dist содержит DatabaseModule и shutdown wiring. api-up подтвердил DB/API healthy, H — HTTP 200/status ok. pool.end/shutdown hooks проверены статически, SQL-запрос из API и фактическое завершение процесса не тестировались; бизнес-таблиц/миграций нет. Во время проверки параллельная работа M06 обновила tooling/dependencies (maplibre-gl/playwright); make check установил эти зависимости автоматически. Они не добавлялись задачей M04; чужие изменения сохранены.

- 2026-11-01 B04: check и Nest watch build успешны с текущими customConditions; изменения конфигурации экспорта не потребовались. Первое api-up загрузило postgres:18-trixie, создало volume takeroom_db-data и запустило DB/API healthy. GET /api/health вернул HTTP 200 и status=ok. Фильтр ошибок проверен статически, искусственные error endpoints не создавались.

- 2026-11-01 B03: повторный install после allowBuilds.esbuild=true успешно выполнил postinstall трёх версий esbuild. make check выполнил contracts tsc -b, API tsc --noEmit -p tsconfig.json и ESLint; всё успешно. Семь файлов совпадают со scaffold, config импортирует только zod, @nestjs/common и соседние config-файлы.

- 2026-11-01 B03: первая попытка install распознала три workspace projects, обновила lock и установила зависимости, но завершилась ERR_PNPM_IGNORED_BUILDS: esbuild 0.18.20/0.25.12/0.28.2 (цепочки drizzle-kit и tsx). allowBuilds не менялся; pnpm-workspace.yaml вне текущего scope B03. Deprecated warnings: @esbuild-kit/core-utils и @esbuild-kit/esm-loader.

- 2026-11-01 B02: make install распознал два workspace projects и обновил lock; make check фактически выполнил tsc -b для contracts и ESLint. Сборка создала dist/index.js и dist/index.d.ts. Новые тесты не добавлялись по scope.

- 2026-10-31 B01: Docker 29.1.3, Compose 2.40.3, Make 4.4.1; tools image фактически использует Node 26.13.0 и pnpm 12.16.1. Целевые ограничения версий не менялись; lock создан install, allowBuilds остался пустым.
- 2026-10-31 B01: npm на bridge зависал; первая сборка и диагностическая повторная остановлены. Build с network: host завершился успешно. Отдельный fetch из tools на bridge подтвердил UND_ERR_CONNECT_TIMEOUT; tools использует network_mode: host, его DATABASE_URL направлен на опубликованный локальный DB_PORT. API/web сохраняют bridge; их доступ к внешним интеграциям ещё не проверялся.
- 2026-10-31 B01: install первоначально не смог создать сеть — все автоматические address pools исчерпаны. После проверки сетей/маршрутов выделена 10.213.94.0/24 для takeroom_default; чужие ресурсы и daemon не изменены.
- 2026-10-31 B01: Compose интерполировал обязательный TUNNEL_ALLOWED_MAIL даже у отключённого профиля. Убрана обязательность из Compose, сохранена проверка непустого значения перед make tunnel-protected; tunnel не запускался.
- 2026-10-31 B01: make check успешен; typecheck сообщает отсутствие workspace-пакетов (apps/packages появятся позже), ESLint успешен. Это не проверка компиляции будущего приложения и не приёмка бизнес-сценариев.

- 2026-10-31: существующий bootstrap объединял много scaffold-файлов; новый план распределяет их по этапам с бюджетом 2–10 файлов.
- 2026-10-31: source export condition в scaffold contracts/web отличается от формулировки contracts.md (development). Это не разрешение поменять контракт экспорта молча; при переносе сверить согласованность и при необходимости оформить поправку до зависимого этапа.

## Decision log

- 2026-11-01: по «так завершай» M05 доведён до приёмки. Nginx image digest sha256:0e52bd054126cdc040b1276c0af347aeb02a41b9cfe305d6094767ac30e97949 — тот же 1.30-alpine; версии не заменялись. Offline build требует B01 tools-build/install, .pnpm-store и .cache/pnpm; все ресурсы проекта на local, кеши не попадают в runtime.
- 2026-11-01: B09/B10 закрыты: runtime API/web собраны, demo-up/ps/audit/restart/up успешны; H/R HTTP 200/status ok, браузер до/после restart TakeRoom/API: ok без pageErrors. DB использует прежний takeroom_db-data. API/web non-root, без bind mounts, исходников приложения, env/secrets и build cache; production API без TypeScript/Nest CLI. Бизнес-данные, SQL-сценарии и A34 этой технической проверкой не принимаются.

- 2026-11-01 B09 продолжение по «так завершай»: Docker Hub auth восстановился (HTTP 200), nginx 1.30-alpine загружен. npm registry остался недоступен; зависшие собственные сборки остановлены. Build stage использует подготовленный tools:local (проверка pnpm=12.16.1) и именованный project-local контекст .pnpm-store через временный bind mount, fetch/install/deploy offline по lockfile. Для чистой машины обязательны B01 tools-build/install; runtime остаётся node/nginx non-root без toolchain/cache. Исходные три неудачные network-попытки сохраняются в истории.

- 2026-11-01 M05: B06a/B06/B07/B07s/B08 выполнены; install/check/build/up, dev/browser health/error и Storybook build/browser успешны. UI-kit и web используют одну React 19.3.1 (проверена идентичность модулей); scoped peer exception применён только для UI-kit. Архив SHA256 записан в ADR 0016.
- 2026-11-01 B09: после трёх неудачных demo-build с EOF/TLS timeout auth.docker.io дальнейшие попытки остановлены по rules/workflow.md §3. Dockerfiles/Compose/Make подготовлены; pnpm deploy --prod отдельно успешен, API production dependencies не содержат TypeScript/Nest CLI. Образы и runtime restart/browser НЕ проверены; B09/B10 открыты. Продолжение требует восстановления Docker Hub или согласованного доступного mirror, не смены версии nginx и не сброса счётчика неудачных попыток.

- 2026-11-01: M04/B04–B05 завершён. Перенесены только заявленные scaffold-файлы; app.module сначала включал config/health/filter, затем добавлен DatabaseModule без SystemModule. API оставлен доступным на 127.0.0.1:3000, DB на 127.0.0.1:5432. Следующий foundation-шаг — подготовить и согласовать описание M05a с ADR 0013, не начинать автоматически.

- 2026-11-01: владелец согласовал описание M04 и поручил оба этапа B04/B05. Текущая работа возвращена к 0003; результаты G01/C01 и Proposed ADR 0014/0015 сохраняются, это поручение не запускает их продолжение.

- 2026-11-01: владелец остановил M04 до изменения кода и потребовал сначала составлять описание каждой задачи по prog. Подготовлена Draft-постановка M04 с Goal/Context/Scope/Constraints/Done when для B04/B05; ждёт рассмотрения, исполнение не запущено.

- 2026-11-01: последующее уточнение владельца «делай тогда м03» отменяет разрешение продолжать весь каркас. M03/B03 завершён и остановлен; B04–B10 не начаты. Необходимое расширение B03 на pnpm-workspace.yaml сохранено для успешной установки API, иных build scripts не разрешено.

- 2026-11-01: поручение «да весь каркас» разрешает B03–B10. Для B03 требуется allowBuilds esbuild: установленные зависимости drizzle-kit/tsx вызывают проверенные postinstall esbuild 0.18.20/0.25.12/0.28.2; остальные скрипты запрещены. В scope добавлен pnpm-workspace.yaml, версии не меняются.

- 2026-11-01: владелец поручил B02 и явно подтвердил development вместо source согласно rules/contracts.md. Пять файлов contracts перенесены в рамках scope; согласование web conditions назначено B06 без изменения scaffold сейчас. B03 и следующие этапы не запущены; ADR 0011/0012 остаются Proposed.

- 2026-10-31: владелец поручил выполнение сформулированного M01/B01. Scope — только окружение; принятие ADR и закрытие P01 не подразумеваются. WEB_PORT=5174, поскольку 5173 занят; registry.npmjs.org используется по разрешённому fallback из-за недоступного кеша на 4873.

- 2026-10-31: владелец подтвердил выполнение M00 и единое ядро аренды; подготовлены Proposed ADR 0011 (8 модулей) и 0012 (единая короткая write-транзакция/общий gate). Это не утверждение ещё не рассмотренного механизма и не запуск B01.

- 2026-10-31: план подготовлен как Draft по запросу пересмотреть трек; код и конфигурация не изменены.
- 2026-10-31: будущие API/DB/библиотечные решения не выдаются за уже принятые; stages P01/B01–B10 не начаты.

## Acceptance update — 2026-11-01
М00 завершён 2026-11-01: владелец принял ADR 0011/0012 — восемь модулей, единое ядро аренды и короткие атомарные транзакции с общим lock для бизнес-записей. Реализация и конкурентные тесты — последующие этапы. ExecPlan 0003 завершён; дальнейшая работа только по отдельному поручению. Scope закрытия: ADR 0011/0012, этот план, roadmap 0002, его HTML-диаграмма и memory/status.md. Сверка статусов и git diff --check успешны; код и runtime не изменялись. История ниже сохраняет прежнее ожидание принятия, заменённое этой записью.

## Outcome & retrospective

P01: подготовлены два Proposed ADR, выполнена документальная сверка owners, направлений вызовов и покрытия VIS-03/гонок. Runtime-проверки относятся к последующим этапам. Закрытие P01 ожидает принятия ADR. B01 выполнен по отдельному поручению владельца: env/config-check/tools-build/install/check/D успешны. B02 выполнен: contracts health/errors, development export, install/check/D и наличие dist подтверждены. B03 завершён по последнему поручению «делай тогда м03»: семь файлов API/config перенесены, install/check/D успешны после разрешения esbuild. API typecheck реально проверил конфигурацию; запуск и build API на этом этапе не требуются. M04/B04–B05 выполнен: check/api-up/H/D успешны на обоих этапах, DB/API healthy; lifecycle проверен по реализации, SQL и business runtime не проверялись. M05/B06a–B10 выполнен; результаты ниже. Новые предметные этапы не запущены.

### M05 outcome на 2026-11-01
M05a и M05b выполнены. На local работает runtime http://127.0.0.1:8080 (nginx → API), API http://127.0.0.1:3000/api/health; dev web 5174 заменён runtime сервисом. Storybook 6006 — отдельный dev-каталог.
- Runtime images: takeroom-api:demo и takeroom-web:demo; DB postgres:18-trixie, прежний volume takeroom_db-data.
- Проверки: make check, demo-build, demo-up, demo-ps, demo-audit, demo-restart, повторные demo-up/audit/R/browser и git diff --check успешны.
- Артефакты: .cache/m05/runtime-build-offline.log, runtime-audit.txt, runtime-before.json/png, runtime-after.json/png. Browser оба раза HTTP 200, TakeRoom, API: ok, pageErrors=[].
- Offline сборка использует существующий tools:local с pnpm 12.16.1, .pnpm-store и .cache/pnpm; source policy checks сохранены. Для нового окружения сначала B01 tools-build/install и базовые images.
- Сетевые неудачные попытки сохранены в истории; текущий блокер B09 устранён. Без tunnel, commit/push, бизнес-таблиц или миграций. P01 и Proposed ADR 0011/0012 не закрыты автоматически; следующие предметные задачи не запускались.
