# M46 — бизнес-демо и A34
Дата: 2026-11-02. Root: taskstree-local:/home/vladimir/Documents/TakeRoom; Git/Make: prog/.
Plan: ../plans/0042-m46-business-demo.md. Status: PASS — owner-approved localhost scope; public HTTPS/A34 deferred.

## Проверки
| Проверка | Результат | Evidence относительно prog/ |
|---|---|---|
| check | PASS | .cache/m46/check.log |
| build | PASS | .cache/m46/build.log |
| demo-build | PASS | .cache/m46/demo-build.log |
| db-migrate, applied history guard | PASS | .cache/m46/db-migrate.log |
| non-root API/web, отсутствие src/.env/dev tooling | PASS | команды аудита и mounts-before.txt |
| постоянные DB/maps volumes | PASS | .cache/m46/mounts-before.txt, mounts-after.txt; diff пуст |
| local baseline | PASS | .cache/m46/before-result.json |
| demo-up → demo-restart → demo-up health wait | PASS | .cache/m46/demo-up.log, demo-restart.log, health-after-restart.log |
| 23 таблицы, 3 карты byte equality до/после | PASS | .cache/m46/before-snapshot.json, after-restart-snapshot.json |
| guest browser catalogs/maps; anonymous private endpoints | PASS | .cache/m46/after-restart-result.json |
| Public HTTPS/A34 | DEFERRED by owner (previous attempts FAIL) | .cache/m46/https-check.log, https-http2-check.log, https-us-check.log, tls-us.log |

## Методика и ограничения
- Fingerprint каждой строки всех23 business/catalog/account/operation/migration tables, включая credentials лишь в SHA256, без раскрытия содержимого. Исключены accounts.sessions/auth_attempts: вход закономерно меняет сессии/счётчики.
- Три реальные карты проверены через браузер (decode800×450) и SHA256 HTTP bytes; guest не видит rental prices. Guest API auth/current, admin/accounts, practitioners/mine возвращают401.
- Тот же project takeroom, DB volume takeroom_db-data, map volume takeroom_location-map-data. API user=node, web user=nginx, map directory writable. Web без mounts.
- Фото/сертификаты/галереи B009 остаются отложенными. Не созданы новые бизнес-записи, нет seed/reset/commit/push.
- build выдаёт прежнее предупреждение о размере frontend chunk; сборка успешна.
- Skeleton make demo-audit требует ноль mounts API и устарел после введения static maps. Его код не менялся; вместо ложного FAIL применён аудит фактического persistent volume и runtime.
- Первый HTTPS запуск штатного QUIC tunnel нестабилен: repeated datagram timeout, наружу502/530; первая browser попытка FAIL. Это не PASS A34. Проверяется HTTP/2 транспорт существующего tunnel service отдельным runtime invocation без изменения product config.

## Воспроизведение
Все команды выполняются через ssh taskstree-local с cd -- /home/vladimir/Documents/TakeRoom.
- make -C prog SHELL=/bin/sh check
- make -C prog SHELL=/bin/sh build
- make -C prog SHELL=/bin/sh demo-build
- make -C prog SHELL=/bin/sh db-migrate
- make -C prog SHELL=/bin/sh demo-up
- make -C prog SHELL=/bin/sh demo-restart
- make -C prog SHELL=/bin/sh demo-up
- Через stdin make -C prog SHELL=/bin/sh sh: node .cache/m46/verify.mjs before; node .cache/m46/verify.mjs after-restart.
- TUNNEL_TARGET=http://web:8080 make -C prog SHELL=/bin/sh tunnel COMPOSE="docker compose -f compose.yaml -f compose.demo.yaml"
- HTTPS origin задаётся в существующем git-ignored .env, затем demo-up; security guard не ослабляется.

## История до уточнения scope
D01–D03 PASS. Three tunnel trials: QUIC/global timeout, HTTP2/global edge closed, HTTP2/US IPv4 edge closed. Health through public HTTPS returns502 (TLS verification0) or530; browser cannot open the first public location, role verification is not reached. No public URL accepted for use. Further repeats stopped by AGENTS§2. Local origin restored localhost:8080, own failed tunnels stopped/removed. No code defect proven; this is an external tunnel-connectivity blocker. No new application dependency/config/API, no business reset, no commit/push. Pre-existing tracked diffs outside status verified unchanged.

## Финальная локальная проверка
- .cache/m46/final-local.log: restored snapshot23 tables/3 maps PASS; guest catalogs/private401/JS0 PASS.
- Static и live http://192.168.56.102:21380/ dashboard по4/4 PASS: M46 В работе, актуальный plan SHA, счётчики51 Done/1 In progress/1 backlog/0 todo, JS0.
- .cache/m46/local-roles.log и local-roles.json: локальный login всех3 ролей PASS, admin200 только администратору, owner/practitioner403, Secure/HttpOnly/SameSite cookies, rejected foreign Origin403, logout204 и session401.
- Команды через stdin make sh: node .cache/m46/verify.mjs restored; node .cache/m46/dashboard.mjs; node .cache/m46/dashboard.mjs http://192.168.56.102:21380/; node .cache/m46/local-roles.mjs http://localhost:8080.
- git diff --check PASS. Своих активных tunnel containers не оставлено; local demo healthy. Дальнейшие HTTPS повторы не выполнялись.

## Согласованное завершение на localhost
2026-11-02: владелец поручил «клаудфаер потом», «долделывай на локалхосте». M46 локальная приёмка PASS; публичный HTTPS/A34 остаётся DEFERRED, без ложного PASS.
Адрес: http://localhost:8080 на компьютере taskstree-local (vladimir-CompName). Для входа использовать localhost, а не LAN HTTP IP; Secure-cookie не отключается. Существующие приватные dev credentials: .cache/m45/dev-access.json и .cache/m45/demo/credentials.json (не публиковать).
Управление без очистки: make -C prog SHELL=/bin/sh demo-up; demo-restart затем demo-up для ожидания health; demo-ps. Все команды через SSH с cd в корень TakeRoom. Не запускать make demo/tunnel: они публикуют Cloudflare, который отложен владельцем. Не выполнять reset/seed/удаление volumes.
Новые данные не создавались; существующий демонабор M45 сохранён. Остаточные caveats: прежний build chunk warning и устаревший zero-mount demo-audit, проверенный содержательным аудитом.

Приёмка после поручения localhost: .cache/m46/local-accepted.log — PASS:23 tables/3 maps unchanged, guest catalogs/401/JS0, auth3 roles/403/CSRF/logout, live dashboard4/4. make demo-ps: db/api/web healthy; git diff --check PASS.
