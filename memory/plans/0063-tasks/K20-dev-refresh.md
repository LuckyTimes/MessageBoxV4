# K20 — Обновить текущий dev web после публикации UI
Status: Done. 2026-11-05. Owner request: «обнови дев».

## Goal
Пересобрать и адресно обновить работающий dev/demo web из текущего рабочего дерева после commit 9a0caee4b33c21582897c13cd478190cd974b095; сохранить API, данные и действующий HTTPS URL.

## Scope
- Runtime: только образ takeroom-web:demo и контейнер takeroom-web-1 существующего project takeroom.
- Отчёт: memory/verification/0063-K20-dev-refresh.md.
- Логи/manifest: .cache/plan0063/K20-*; coordinator обновляет memory/status.md.
- Автор описания меняет только этот файл. Исполнитель не меняет исходники, конфигурацию, зависимости, .env или Git.

## Constraints
- Каждая проектная команда: прямой ssh taskstree-local с одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Сначала самостоятельно hostname/pwd и актуальные AGENTS.md. Только local, никаких проектных файлов на VM, Bash, дополнительного sandbox или переноса авторизации.
- Node/pnpm через существующий make -C prog sh/Docker. Без Superpowers, Playbook, Orca.
- Сохранить грязный baseline: это рабочая сборка после указанного commit, не заявлять clean-checkout provenance. Исходники web включают ранее существовавший CityPicker baseline.
- Не использовать make demo (он запускает db-migrate), make up (переключает на dev/Vite), общий restart/down/up, pull, API build/recreate, DB reset/seed/migrations.
- Не перезапускать tunnel и не менять APP_ORIGIN; текущий туннель работает. Storybook21477, graph21475, reference21476 и proposal21474/HTTPS не пересоздавать.
- Не повторять browser acceptance, STOP3 cases, make check/fullbuild/Storybook: свежий make check PASS, код не меняется.
- При трёх неудачах одной проверки остановиться и сообщить; сохранять точные результаты.

## Verified bindings (read-only author inspection)
- Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom; Git/Make root prog.
- web:196e7b6eff7c, image sha256:89a1b1cb7d939a7a2b814f06e47dddd02aa418a624dfcc6c3c8dc700b7c52129; healthy; 127.0.0.1:8080.
- api:662dd34efad2, image sha256:66a5caa8da3149769cd6cd62507b8aa5481d68373536b3a9c6b96611c41a1e9d; healthy.
- db:7c4cfef2b16c, image sha256:3a4264520e121176619f54ff867d12774bc81e95e7b84db58d63bccdb6144b81; healthy.
- tunnel:1942b27c4587 running. URL из текущей memory: https://licensed-downloadable-observe-swap.trycloudflare.com — подтвердить HTTP.
- web/API compose files: prog/compose.yaml + prog/compose.demo.yaml; project takeroom.
- Текущий web image label revision c9c47e5a2ea2ec091bc8c3db1bef7ef286f9f53f, source digest 816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea.
- Один read-only inspect первоначально вернул template error на tunnel без Health; исправленный with index .State "Health" подтвердил running. Runtime не менялся.

## Execution recipe
1. Снять адресный snapshot IDs/images/mounts/health для web/API/DB/tunnel, HEAD и dirty paths; не выводить полный env/compose config. Проверить действующий HTTPS и localhost8080.
2. Получить актуальный digest исходников web (apps/web/src и .storybook; использовать формат B12 manifest либо явно описать новый), сохранить manifest и подтвердить отсутствие source изменений до/после.
3. Сохранить прежний web image под отдельным rollback tag takeroom-web:k20-rollback-20261105 (существующий tag не перетирать без сравнения).
4. Из проверенного project root: docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml build --build-arg SOURCE_REVISION=<HEAD> --build-arg SOURCE_MANIFEST_SHA256=<digest> web. Сохранить build log, проверить labels; без pull/API build.
5. Адресно: docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml up -d --no-deps --no-build --pull never --force-recreate web. Дождаться healthy.
6. GET/HEAD проверить localhost8080 и существующий HTTPS: /, /api/health, один guest deep link, реальные JS/CSS из index.html. HTTP200, MIME и hash served assets соответствуют runtime файлам нового web. Только read-only HTTP, без мутаций.
7. Сверить прежние IDs/images/mounts API/DB/tunnel, source digest; записать текущий image/revision/digest, URL, команды и ограничения в отчёт.
8. При неуспехе после переключения вернуть прежний image под takeroom-web:demo и повторить только адресное recreate web, проверить health/HTTP; сообщить факт rollback и причину. API/DB/tunnel не откатывать.

## Done when
- Новый web image запущен healthy, revision label равен фактическому HEAD, source digest доказан; HTTP и runtime asset hashes PASS.
- Существующий HTTPS URL сохранён; API/DB/tunnel IDs/images/mounts и source файлы неизменны.
- Отчёт содержит точные команды, источник сборки с dirty boundary, итог и rollback tag.
- Scoped diff/new-file whitespace проверены; coordinator обновляет status. Исполнитель завершает одну задачу.
