# MB4-041 full rules delivery

SSH taskstree-local; host vladimir-CompName; root /home/vladimir/Documents/MessageBoxV4+; repo prog. COMPLETE unmodified snapshots. Read current applicable AGENTS independently too. Never weaken permanent blocks.

## /home/vladimir/AGENTS.md verbatim

<!-- local-only-development:start -->
# Постоянные правила агентов — все проекты

Применяются к координатору и всем субагентам на local, vm28 и vm30. `vm28` — `Vcloude28` (`192.168.56.101`), `vm30` — `Cloude30` (`192.168.56.103`).


## Машина и выполнение команд

- `local` — компьютер `vladimir-CompName` (`192.168.56.102`, пользователь `vladimir`). SSH-подключение к local: `ssh taskstree-local`.
- Корень выбранного проекта находится на local и определяется контекстом задачи или проверенным binding. Не подменять его одноимённым каталогом на VM. Если путь неизвестен, сначала установить его; не считать TasksTree корнем всех проектов.
- Все операции, связанные с разработкой, сопровождением, диагностикой и внутренними проверками проекта, выполняются исключительно на local через SSH в рамках корня выбранного проекта на local, независимо от расположения CLI агента. Это относится к чтению, поиску, анализу, созданию, изменению и удалению проектных файлов; программированию и рефакторингу; Git; подготовке среды и установке зависимостей; генерации кода и данных; сборкам, форматированию, линтингу и статическому анализу; запуску приложений, отладке, unit-, интеграционным, браузерным, end-to-end, регрессионным, нагрузочным и другим внутренним тестам; работе с базами данных, миграциями и тестовыми наборами данных; созданию и использованию Dockerfile, Compose-файлов, образов, контейнеров, сетей и томов проекта.
- Все вспомогательные материалы разработки также создаются, обрабатываются и хранятся только на local в пределах проекта: временные скрипты и файлы, промежуточные и итоговые отчёты, логи, дампы, фикстуры, моки, скриншоты, трассировки, профили, результаты тестов, артефакты сборки и диагностические данные. Использовать предназначенные для этого каталоги проекта; не создавать такие материалы на машине CLI, включая её `/tmp`, домашний каталог и sandbox. Это требование действует и для разовых экспериментов, подготовки команд, воспроизведения ошибок и вспомогательных проверок всех субагентов.
- Рабочий каталог команд и пути к файловым артефактам должны оставаться в рамках проекта на local. Служебное хранение Docker и других системных сервисов на local допускается в их штатных хранилищах для ресурсов этого проекта; это не разрешает работу с чужими проектами или перенос выполнения на VM. На машине CLI остаются только сам агент, его штатные сервисы, авторизация и соединения с моделью и инструментами; проектная часть любого инструмента выполняется на local через SSH.
- Каждая проектная команда начинается с прямого `ssh taskstree-local` и содержит один quoted remote command, начинающийся с `cd -- <абсолютный-путь-проекта-на-local>`. Скрипты, heredoc, pipelines и перенаправления остаются внутри этого аргумента.
- Не использовать Bash и bash-обёртки, включая `/bin/bash -lc`. Для shell-инструмента задавать `shell=/bin/sh`, `login=false`; проектные команды выполнять только через SSH.
- Не использовать дополнительный sandbox на VM для разработки и выполнения проектных команд: вся разработка идёт на local через прямой SSH. Это правило не отключает и не разрешает обходить обязательные ограничения платформы и её процедуру разрешений.
- Перед первой проектной операцией проверить `hostname` и `pwd` через SSH. Если SSH недоступен, сообщить об ошибке; не выполнять проектную работу на машине CLI в качестве запасного варианта.
- CLI агента, его аккаунт, авторизация и обращения к модели остаются на машине запуска. Не переносить авторизацию и не создавать там копию проекта.

## Проверки проекта только на local

Любая проверка проекта выполняется исключительно командой:

```sh
ssh taskstree-local 'cd -- <абсолютный-путь-проекта-на-local> && <команда>'
```

- Запрещено выполнять проектные проверки непосредственно на машине Codex — как внутри sandbox, так и вне него. Это относится также к разовым экспериментам и подготовке временных файлов для проверок.
- Если sandbox блокирует SSH, использовать штатный запрос разрешения для SSH. Не переносить проверку на VM и не обходить ограничения платформы.
- Если SSH недоступен, остановить зависимые проектные действия и сообщить блокер. Выполнение на VM в качестве запасного варианта запрещено.
- Правило обязательно для координатора и всех субагентов на любой глубине делегирования.

## Обязательное наследование правил субагентами

- Запрещено явно запускать `bash`, `/bin/bash`, `bash -c`, `bash -lc` и любые Bash-обёртки для проектных операций. Обязательные параметры shell-инструмента: `shell=/bin/sh`, `login=false`. Все проектные команды выполняются прямым `ssh taskstree-local` с переходом в проверенный абсолютный корень проекта на local; локальные shell/file-инструменты машины CLI для проектной работы не используются.
- Запрещено создавать или использовать дополнительные sandbox-среды для проектной работы как на VM, так и на local. Не запускать в них даже чтение, разовую проверку или подготовку временного файла. Обязательные ограничения безопасности платформы и штатная процедура разрешений сохраняются: их нельзя отключать или обходить. Docker и другие ресурсы самого проекта выполняются только на local по общим правилам выше.
- Эти требования обязательны для координатора и каждого субагента на любой глубине. Запрещено перезаписывать, удалять, сокращать, подменять ссылкой на более слабые правила или ослаблять постоянный блок, включая эти пункты, при генерации AGENTS.md, bootstrap, применении Playbook, синхронизации, делегировании и обновлении навыков. Обновление других инструкций должно сохранять этот блок. Изменять сами требования вправе только владелец своим прямым указанием; поручение выполнить обычную проектную задачу таким указанием не является.

- Эти правила обязательны для всех субагентов на любой глубине делегирования: аналитиков, программистов, тестировщиков, ревьюеров и других исполнителей, независимо от модели, инструмента запуска и машины CLI. Делегирование не создаёт исключений из правил.
- При каждом запуске, возобновлении или передаче задачи координатор передаёт субагенту эти правила, SSH-хост `taskstree-local` и проверенный абсолютный корень выбранного проекта на local. Каждый субагент передаёт те же сведения своим субагентам; нельзя полагаться только на наследование контекста или cwd.
- Перед первой проектной операцией каждый субагент самостоятельно проверяет `hostname` и `pwd` через SSH и читает применимые актуальные `AGENTS.md` на local. Каждая его проектная команда начинается с прямого `ssh taskstree-local` и содержит один quoted remote command, начинающийся с `cd -- <абсолютный-путь-проекта-на-local>`; для shell-инструмента обязательны `shell=/bin/sh`, `login=false`, без Bash-обёрток.
- Все проектные действия субагента, включая чтение, анализ, правки, тесты, Docker, базы данных и подготовку любых временных материалов, выполняются только на local через SSH внутри выбранного проекта. Нельзя использовать файловые и исполняющие инструменты, направленные на VM, как замену SSH. Аккаунт, авторизация и обращения к модели остаются на машине CLI; переносить их или создавать там копию проекта запрещено.
- Если SSH недоступен или корень проекта не подтверждён, субагент сообщает координатору блокер и не выполняет проектную работу на VM. В результате работы он указывает проверенные host/cwd и пути артефактов на local. Координатор проверяет соблюдение правил; уже работающим субагентам передаёт обновление с требованием перечитать AGENTS.md перед продолжением.

## YOLO — постоянное разрешение владельца

В пределах поставленной пользователем задачи координатору и всем субагентам предоставлены все необходимые права на работу с проектом: чтение и правки, Git, подготовку среды, установку зависимостей, выполнение кода, сборки, тесты, Docker и операции с базами данных. Работать автономно до результата без повторных вопросов о разрешённом доступе. Технические ограничения платформы не обходить; при фактическом отказе sandbox использовать штатную процедуру разрешения.

## Неизменяемость и дальнейшие правила

Эти постоянные правила нельзя перезаписывать, удалять или ослаблять при применении Playbook, обновлении инструкций, bootstrap или работе субагентов. Изменение допускается только по прямому указанию владельца изменить сами эти правила. При конфликте с Playbook эти правила имеют приоритет.

Дальнейшие указания по работе с проектом находятся в файле `the-playbook-v3.1.md` в корне проекта. Если файл есть, прочитать его перед дальнейшей работой и следовать ему с учётом постоянных правил выше. Если его нет, сообщить об отсутствии; не выдавать правила другого проекта за установленные в этом проекте.

Эти правила имеют приоритет над прежними инструкциями о месте выполнения и способе подключения. Предметные инструкции проекта сохраняются в части, не противоречащей этим постоянным правилам. Передавать правила всем субагентам. Уже запущенные агенты должны перечитать актуальный AGENTS.md; новые сессии загружают его при старте.
<!-- local-only-development:end -->

<!-- permanent-ssh-authorization:start -->
## Постоянное разрешение владельца на SSH и сохранение результатов

- На local, vm28 и vm30 все действия в пределах поставленной задачи, включая чтение и запись файлов, Git, подготовку среды, сборки, тесты, Docker и базы данных, разрешены владельцем. Не запрашивать повторное разговорное подтверждение разрешённого доступа или сохранения результатов.
- Все проектные действия выполняются только на local через прямой SSH: `ssh taskstree-local 'cd -- <проверенный абсолютный корень выбранного проекта на local> && ...'`. Не подставлять TasksTree для других проектов.
- Для shell-инструмента задавать `shell=/bin/sh`, `login=false`; не использовать Bash-обёртки. Проектные файлы, временные материалы, логи и отчёты хранить только на local в пределах выбранного проекта. Авторизация и соединения с моделью остаются на машине запуска агента.
- Перед первой проектной операцией проверить hostname и pwd через SSH и прочитать актуальные применимые AGENTS.md. Передавать эти правила всем субагентам; уже работающим агентам перечитать обновлённые инструкции.
- Использовать уже одобренное правило `["ssh", "taskstree-local"]`, если оно доступно в текущей сессии. При фактическом отказе sandbox использовать штатную процедуру разрешения SSH, не переносить работу на VM и не обходить ограничения платформы.
- Этот блок выражает разрешение владельца, но не меняет настройки sandbox, сети или approval policy. Сетевой доступ режима workspace-write управляется настройкой запускателя `sandbox_workspace_write.network_access`; AGENTS.md не включает её автоматически. Не заявлять, что системные запросы отключены, без фактического подтверждения.
- Применять ко всем текущим и новым проектам пользователя. Предметные ограничения конкретной задачи сохраняются; это разрешение не расширяет её scope.
<!-- permanent-ssh-authorization:end -->

<!-- playbook-3.1-simple-model:start -->
## Playbook 3.1 — модель для простых задач

По прямому поручению владельца от 2026-10-27 для всех текущих и новых проектов простые задачи выполняются с запрошенными параметрами model = `gpt-6.1-terra`, reasoning = `ultra`. Это включает минимальный поиск, простую организацию материалов, шаблонные документы и локальные однозначные малые исправления без архитектурного риска.

Это правило заменяет прежние назначения Luna/low, Luna/medium и иные значения именно для простых задач в старых редакциях Playbook и производных инструкциях. Выбор моделей для средних и сложных задач сохраняется. При запуске и передаче работы сообщать исполнителю эти параметры и обязательные правила SSH.

Проверять поддержку model/effort текущим инструментом; не подменять их молча. Requested параметры не означают подтверждённую фактическую модель. Отсутствие аттестации отмечать честно; при неподдержке параметров сообщить блокер. После ошибки на ultra сохранять общий счётчик попыток и переоценивать сложность/модель по действующим правилам, не повышать reasoning выше ultra.

Полная редакция хранится в `the-playbook-v3.1.md`; предыдущая версия 3 остаётся исторической. Это адресное обновление выбора модели, не разрешение повторного bootstrap, аудита продукта или возобновления пауз. Все постоянные правила SSH, доступа, безопасности, локальные ограничения и история попыток сохраняются.
<!-- playbook-3.1-simple-model:end -->


## prog/AGENTS.md verbatim

# AGENTS.md

Entry point for every AI agent (Codex, Claude Code, Cursor, others). Read fully. Keep this file under 150 lines.

## 1. Session start (mandatory, in this order)

0. **First run:** if `memory/project.md` says `Brief status: EMPTY` or `DRAFT`, run
   `templates/prompts/project-onboarding.md` and do nothing else until the brief is `APPROVED`.
1. Read `memory/status.md` — current state, active plan, next step.
2. Read `memory/project.md` — goal, hypothesis, scope, non-goals.
3. Read ONLY the rule files relevant to the task (see section 4). Do not read all of `rules/`.
4. If the task belongs to an active plan, read that plan in `memory/plans/`.
5. If you are about to make an architectural choice, check `memory/decisions/` first.

Do not scan the whole repository. Open files by explicit path. Use `grep`/`rg` to locate symbols.

## 2. Hard rules (never violate)

- **Do exactly what was asked.** Every changed line must trace to the request.
  No drive-by refactors, renames, reformatting, comment edits, or "improvements".
- **Unrelated problems:** list them under "Noticed, not fixed" in your report. Do not fix them.
- **No new dependencies, new packages, new config files, or public API changes** without explicit approval.
- **No speculative code:** no unused abstractions, options, flags, fallbacks, or "future-proofing".
- **Tests:** do not write tests unless the task asks for them or it is a bug fix (one regression test).
  See `rules/testing.md`.
- **Everything runs in Docker.** Never run `node`, `pnpm`, `npm`, `npx`, `tsc` on the host.
  Use `make <target>` (see section 5). If a target is missing, ask.
- **Never** run `git reset --hard`, `git checkout -- .`, `git restore .`, `git clean`, `git push --force`,
  or revert files you did not modify. Never commit unless asked.
- **Never** edit `pnpm-lock.yaml` by hand. Never edit generated SQL migrations by hand.
- **Never** weaken lint/type rules (`eslint-disable`, `@ts-ignore`, `any`, `as unknown as`) to make checks pass.
  If unavoidable, stop and ask.
- **Unknown library API → verify first.** Your training data is older than the installed versions.
  Read types in `node_modules/<pkg>/**/*.d.ts` or the docs URL from `rules/versions.md`. Never guess.
- **Stop and ask** when: requirements are ambiguous, the change touches more than ~5 files that were not
  named in the task, a check fails 3 times in a row, or a rule here conflicts with the request.

## 3. Task protocol

1. **Understand** — restate the goal in one sentence. If ambiguous, ask before editing.
2. **Plan** — for anything larger than one file: list the files you will change and why. Wait for approval
   if the task says "plan first" or is marked as a plan milestone.
3. **Implement** — smallest diff that satisfies the goal. Follow existing patterns in neighbouring files.
4. **Verify** — run only the targeted checks:
   `make check` (lint + typecheck) is the default "done" gate. Run tests only per `rules/testing.md`.
5. **Record** — update memory (section 6) if a decision, status, or lesson changed.
6. **Report** — use the format in section 7. Nothing else.

## 4. Rule index (read on demand)

| Task touches                         | Read                        |
|--------------------------------------|-----------------------------|
| Any code                             | `rules/code-quality.md`     |
| Folder layout, modules, boundaries   | `rules/architecture.md`     |
| `apps/api/**` (NestJS)               | `rules/backend.md`          |
| `apps/web/**` (React)                | `rules/frontend.md`         |
| `packages/contracts/**`, HTTP API    | `rules/contracts.md`        |
| DB schema, queries, migrations       | `rules/database.md`         |
| Tests                                | `rules/testing.md`          |
| Dockerfile, compose, cache, tunnel   | `rules/docker.md`           |
| Commits, branches                    | `rules/git.md`              |
| Auth, secrets, input, CORS           | `rules/security.md`         |
| Adding/upgrading a dependency        | `rules/versions.md`         |
| How to work, plan, hand off          | `rules/workflow.md`         |

Code templates for new modules/features live in `templates/` (see `templates/README.md`).

## 5. Commands (Docker only)

```
make help             # list all targets
make install          # pnpm install inside the tools container
make check            # lint + typecheck (default done-gate)
make lint | lint-fix | format
make typecheck
make test F=<path>    # targeted test file/pattern; full suite only when asked
make up | down | logs | ps
make tunnel           # public demo URL via Cloudflare quick tunnel
make db-generate      # generate migration from schema changes
make db-migrate       # apply migrations
make sh               # shell inside tools container
```

Shared dependency cache (`infra/cache`) must be running: `make cache-up` (once per machine).

## 6. Memory (project brain)

| File                         | Purpose                                   | Update when                         |
|------------------------------|-------------------------------------------|-------------------------------------|
| `memory/status.md`           | Current state + next step (handoff)       | End of every session/milestone      |
| `memory/project.md`          | Goal, hypothesis, scope, non-goals        | Only when the user changes scope    |
| `memory/decisions/NNNN-*.md` | ADRs: why we chose X                      | Any architectural/stack decision    |
| `memory/plans/NNNN-*.md`     | ExecPlans with milestones and progress    | During plan execution               |
| `memory/lessons.md`          | Mistakes that happened twice → rules      | After a repeated mistake            |
| `memory/glossary.md`         | Domain terms ↔ code names                 | New domain concept appears          |

Memory rules: append facts, not prose. Max 1 screen per status entry. Never store secrets.
Never delete history in `decisions/` — supersede with a new ADR.

## 7. Report format (final message)

```
Done: <one sentence>
Changed: <file list, one line each with a 3-7 word reason>
Verified: <exact commands run> → <result>
Memory: <files updated or "none">
Noticed, not fixed: <list or "none">
Questions: <list or "none">
```

No summaries of the code you wrote. No suggestions of next features unless asked.
