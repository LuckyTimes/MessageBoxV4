# 0042. M46 — бизнес-демо, HTTPS и сохранность данных

- Status: Done (localhost scope; HTTPS deferred by owner)
- Owner: владелец проекта
- Created: 2026-11-02
- Execution: autonomous D01–D04; прямое поручение описать M46 и выполнить полностью при отсутствии вопросов.
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make: prog/.
- Dependencies: M45 Done; roadmap0002, DEL-03/04, A34; ADR0009, ADR0035.
- Rules: AGENTS.md, workflow.md, docker.md, security.md, testing.md. Playbook не применяется.

## Goal
Предоставить работающее бизнес-демо на http://localhost:8080 на taskstree-local: гости видят каталоги без входа, личные кабинеты и администрирование защищены; существующие данные и сохранённые карты переживают перезапуск production-like runtime.

## Scope
Пути относительно prog/:
- memory/plans/0042-m46-business-demo.md — постановка и ход D01–D04.
- memory/verification/m46-acceptance.md — evidence и результат A34.
- memory/status.md — состояние и следующий шаг.
- memory/plans/0002-development-plan.md и 0002-development-map.html — фактический статус M46.
- .cache/m46/ — проверочные сценарии, приватные baseline и логи, результаты.
Read-only аудит существующих Dockerfile API/web, nginx.conf, .dockerignore, compose.yaml/compose.demo.yaml, Makefile, env schema. Использовать существующие make targets; конфигурация APP_ORIGIN=http://localhost:8080 в имеющемся git-ignored .env. Конфигурация/код при найденном дефекте — отдельная конкретизация, не скрытое расширение приёмки.

## Constraints
- Всё через SSH taskstree-local, cd в указанный корень; shell=/bin/sh, login=false; JS/browser/application tooling только Docker через make.
- Не сбрасывать/пересоздавать БД, не seed повторно, не менять существующие бизнес-записи. Сохранить Compose project name, db-data и location-map-data; одинаковый COMPOSE_DEMO для up/restart/health.
- B009 (фото/галереи/сертификаты) отложен; D02 проверяет реально согласованные static maps PLC-02. Не подключать отложенные media-модули.
- Не менять чужие правки, зависимости, API или миграции; без commit/push.
- Секреты/пароли/cookies не публиковать; приватные материалы 0600. Гостевой каталог не закрывать авторизацией tunnel.
- Найденные дефекты фиксировать отдельно; не подменять PASS частичным результатом. Максимум три исправления одной failing check.

## Done when
1. make check, make build, make demo-build проходят на текущем дереве; runtime non-root, без исходников/secrets/dev tools.
2. Имеющееся хранилище карт смонтировано, API читает карты и имеет non-root права; DB volume и имя проекта сохранены.
3. make db-migrate проходит штатный guard. make demo-up, make demo-restart и последующий make demo-up (health wait) используют compose.yaml + compose.demo.yaml; полные business row fingerprints и байты карт совпадают до/после.
4. http://localhost:8080 открывается на taskstree-local; браузер гостя видит оба каталога и сохранённые карты, private/admin API без сессии отвергаются; вход и доступ всех трёх ролей работают, чужая роль не получает admin access.
5. Локальная часть A34 PASS и URL/команды/результаты записаны. Публичная HTTPS-часть A34 отложена владельцем и не объявляется проверенной; локальная M46 не имеет открытых блокеров.

Все make-команды: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh <target>'.
COMPOSE_DEMO: docker compose -f compose.yaml -f compose.demo.yaml.

## Milestones
### D01 — runtime readiness
Аудит файлов и текущего runtime, baseline, check/build/demo-build. Done: три gate PASS и проверка non-root/runtime содержимого.
### D02 — постоянное хранилище
Проверить volume maps, DB mount, реальные map references и права. Done: mount identity сохранён, карты доступны; B009 явно исключён.
### D03 — миграции и restart
Read-only fingerprint business tables/maps, штатные миграции, demo-up, demo-restart, ожидание health тем же overlay, повтор fingerprint и local browser. Done: данные/карты неизменны, healthy.
### D04 — локальная приёмка и передача
Проверить гостевые каталоги/карты, вход и выход администратора/хозяина/мастера, private401/admin403, Secure-cookie и Origin guard на localhost:8080. Записать локальный URL и команды управления без сброса данных; обновить память/схему. Done: локальная приёмка PASS.

### Отложено владельцем — публичный HTTPS
По сообщениям «клаудфаер потом» и «долделывай на локалхосте» Cloudflare и публичная часть A34 переносятся на отдельное поручение. Не запускать tunnel/сетевую диагностику автоматически. История трёх неудачных попыток сохранена в отчёте.

## Progress
- [x] D01
- [x] D02
- [x] D03
- [x] D04 — локальная приёмка PASS; публичный HTTPS отложен владельцем.

## Surprises & discoveries
- Git-корень prog/. rg отсутствует; применяется grep.
- Имеются чужие незакоммиченные изменения; сохраняются.
- demo-audit из skeleton требует ноль mounts API, что несовместимо с принятой persistent static-map volume. Не использовать этот устаревший критерий: выполнять содержательный read-only audit с разрешённым единственным volume /app/data.

## Decision log
- 2026-11-02: владелец изменил текущую границу выпуска: «клаудфаер потом», «долделывай на локалхосте». Завершить M46 в локальном scope; общий DEL-03/HTTPS не отменён, а отложен.
- Прямое поручение разрешает последовательное автономное выполнение всех D01–D04. Новые функции и отложенный B009 не входят.

## Outcome
M46 Done в согласованном localhost scope. D01–D04 PASS: runtime/build/migrations, сохранность23 tables/3 maps, public guest pages и защищённые кабинеты всех3 ролей. http://localhost:8080 на taskstree-local. APP_ORIGIN локальный, tunnel containers остановлены/удалены. HTTPS/A34 public deferred; полного PASS A34 нет. Без reset/commit/push.

## Commands and evidence
See ../verification/m46-acceptance.md and .cache/m46/. The temporary HTTP/2 trials used the existing tunnel service with --protocol http2 (third: --region us --edge-ip-version 4); no product config file was added. The local .env APP_ORIGIN was temporarily set for each HTTPS trial, then restored.

Final local verification: restored23-table/3-map snapshot PASS; local login/logout/CSRF/role guards3 roles PASS; static/live dashboard4+4 PASS, M46 В работе. Evidence .cache/m46/final-local.log, local-roles.json. Это исторический результат до решения владельца; текущий локальный scope Done, HTTPS deferred.
