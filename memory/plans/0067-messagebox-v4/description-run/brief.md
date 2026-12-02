# Description authoring — 103 separate fresh agents

## Goal
Уточнить ОДНО назначенное описание MB4-XXX по prog/templates/prompts/task.md. Это работа над описанием, НЕ выполнение описываемой продуктовой задачи. Прямое поручение владельца: на каждое описание новый агент, requested model gpt-6-astra, reasoning ultra; 12 одновременно. Владелец отдельно требует точные разделы Goal / Scope / Constraints / Done when.

## Scope
WRITE ровно tasks/MB4-XXX.md и description-run/results/MB4-XXX.json внутри prog/memory/plans/0067-messagebox-v4. Других файлов не менять, включая status, tasks.json, tasks-data.js, spec, architecture, audit, review, AGENTS. Shared memory ведёт координатор.
READ: актуальные применимые AGENTS; prog/memory/status.md, project.md; prog/rules/workflow.md; prog/templates/prompts/task.md; свой taskfile и свою запись tasks.json; requirements-confirmed.md; нужные разделы specification.md/architecture.md; релевантные prog/rules и аудит. Можно читать baseline/tasks/MB4-XXX.md. Не читать все 103 полных описания. У зависимостей использовать неизменяемые поля tasks.json. Если нужны исходники, read-only source /home/vladimir/Documents/MessageBox/worktrees/v3, только пути из аудита, с отдельной проверкой hostname/pwd и source AGENTS. Не просматривать runtime, .env, bindings, secrets, реальные данные.

## Constraints
- Проверенный SSH host taskstree-local → vladimir-CompName; target ROOT /home/vladimir/Documents/MessageBoxV4+. Первая проектная команда каждого агента проверяет hostname/pwd и читает применимые актуальные /home/vladimir/AGENTS.md, родительские при наличии и prog/AGENTS.md. Все команды начинаются прямым ssh taskstree-local и одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/MessageBoxV4+. Для source только его проверенный абсолютный ROOT. shell=/bin/sh, login=false. Никакого Bash или Bash-обёрток.
- Всё проектное чтение, поиск, анализ файлов, запись, проверки, временные материалы, логи и отчёты только на local через SSH внутри target. Ни VM-файлов, ни локальной копии проекта, ни дополнительного sandbox, ни переноса авторизации. При недоступном SSH остановить зависимую работу и сообщить блокер. rg сейчас отсутствует на local: использовать grep/точечное чтение Python.
- Не перезаписывать/удалять/сокращать/ослаблять permanent rules в AGENTS, bootstrap, prompt или handoff. Перечитать полные актуальные правила, они обязательны. Superpowers только по прямому вызову владельца; текущая задача их не вызывает.
- Не создавать субагентов. Один новый агент пишет только одно описание и завершает работу. Не брать соседнюю задачу. Не запускать CLI модели на local. Аккаунт и модельные соединения остаются на VM.
- Нет продуктового кода, тестов/сервисов, DB/Docker, зависимостей, миграций, live messenger traffic, commit/push, cleanup/reset/restore. Будущие команды только документировать как NOT RUN, по правилам Docker/Make. Сейчас проверяются лишь документы.
- Brief DRAFT и отсутствие playbook не запрещают прямо порученную детализацию документации; не объявлять brief Approved и не запускать onboarding/реализацию. В корне нет the-playbook-v3.md/v3.1.md; чужие правила не переносить.
- Сохранять ID, название, implementation status, FR, capabilities, непосредственные dependencies, все исходные auditCriteria, отдельные live/cutover approval gates. Tasks.json — неизменяемый реестр. Пожелания изменить DAG/пути/решения вынести в limitations, не менять автоматически. Pending решения D01–D13 не утверждать за владельца.
- Базовые исходники V3 @ c5148946340d06c9549ea3a539daab723c88fad5; target historical HEAD 5d2f32ef0ca42d7582840528a91cba08a749be0f; текущие owner-dirty изменения сохраняются. Не подменять наблюдаемый факт предложением.

## Done when
1. Переписано одно назначенное описание на русском с точными разделами второго уровня: "## Goal", "## Scope", "## Constraints", "## Done when". Подразделы допускаются. Дополнительные разделы только если полезны; не дублировать простыню шаблона.
2. Goal: конкретный результат/поведение, границы и что задача не делает. Scope: Context/ссылки, READ и будущий WRITE поименованно; текущий WRITE автора — только описание. Для каждого существенного будущего файла роль; предложенные отсутствующие пути так и обозначить.
3. Scope включает непосредственные зависимости с конкретными входными артефактами/инвариантами и выходами для потребителей; milestones A/B по prog при >10 путях или нескольких модулях, общие wiring/index/router/migration journal сериализуются. Не выдавать весь крупный feature за один бесконтрольный milestone.
4. Constraints: tenant/role/ACL, идемпотентность/параллелизм/состояния/ошибки где применимо; правила prog, решения/разрешения, неизменяемые инварианты V3. Точное устройство, не решённое ТЗ, явно "proposal" или blocking decision, не утверждённый контракт. У decision-задач описать входы, варианты, формат записи выбора и downstream gates; не объявлять решения принятыми.
5. Done when: наблюдаемые positive/negative/regression, нужные race/security/fault/UX случаи именно этой задачи, ожидаемый результат и evidence; критерии сохранения каждого audit ID. Точные будущие команды по известному harness либо честный blocker "target должен быть создан MB4-021" без выдуманного существующего target. Документная приёмка сейчас отделена от будущей продуктовой; никаких ложных PASS.
6. Сохранены все исходные audit criteria и traceability (можно сохранить исходный раздел целиком и улучшить окружающее). Добавить конкретный конечный порядок работ вместо одинаковых пунктов "реализовать/проверить". Никакой новой бизнес-функции сверх ТЗ.
7. Локально через SSH проверить структуру четырёх разделов, ссылки и сохранение ID/deps/FR/capabilities. Результат честно записать в description-run/results/MB4-XXX.json: taskId, authorAgent, requestedModel:"gpt-6-astra", requestedEffort:"ultra", actualModelAttestation:"not_available", host, cwd, changedFiles, artifactSha256, checks, limitations, proposals. Указать фактические проверки, не только намерения.
8. Итог координатору: ID, host/cwd, пути, проверки и unresolved. Агент завершает turn; новая задача потребует НОВОГО агента. Не писать общий status.

Пример каркаса:
# MB4-XXX — исходное название
Статус реализации: исходный planned/awaiting_decision; описание уточнено, выполнение не поручено.
## Goal
...
## Scope
### Context and dependencies
...
### READ
...
### Future WRITE and milestones
...
### Steps and handoff
...
## Constraints
...
## Done when
### Acceptance matrix
...
### Audit traceability
...
### Future verification — NOT RUN
...
