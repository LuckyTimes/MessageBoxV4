# 0053 — публикация исправлений и обновление dev

- Status: Done.
- Authority: владелец явно поручил commit GitHub, обновление dashboard21380 и dev после приёмки0053.
- Автор ТЗ: spec_publish0053; реализатор должен быть другим исполнителем.
- Host/cwd verified: vladimir-CompName, /home/vladimir/Documents/TakeRoom; Git root prog/.

## Goal
Пять принятых исправлений0053 опубликованы в GitHub и доставлены в действующий web dev на8080; dashboard21380 и memory/status.md отражают фактическую доставку и приёмку.

## Scope
- Принятые исходники и пять новых regression tests0053: только manifest отчёта memory/verification/0053-audit0052-fixes.md и .cache/0053-src02/changed-files.txt; новых изменений app-логики не требуется.
- memory/plans/0053-*.md, memory/verification/0053-*.md — публикация/точные результаты.
- memory/status.md — только записи0053 и публикации; не включать в коммит прежние чужие изменения.
- memory/plans/0002-development-map.html — отдельный блок handoff-0053 с5/5 карточками, состоянием dev и ссылками/путями отчёта; сохранить прежние блоки и graph-data побайтово.
- .cache/publication0053/ — исходные/финальные container IDs, source manifest, build/deploy/check/browser logs, scoped index patches; не коммитить cache.
- Текущая ветка feat/ui-functional-reaudit-2026-11-03, origin git@github.com:LuckyTimes/TakeRoom.git. Не переключать ветку и не изменять remote.
- Runtime: только takeroom-web-1 (web8080). API/DB/tunnel/geography/dashboard runtime не пересоздавать без доказанной необходимости; dashboard файл уже смонтирован существующим preview.

## Constraints
Все проектные действия только прямым SSH taskstree-local с cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh login=false, без Bash. Перед работой проверить hostname/pwd и актуальные AGENTS. Playbook не применяется. Tooling/Node/build/browser только через Docker и make -C prog; никаких материалов на VM. Авторизация остаётся VM.
Не менять бизнес-данные, API, зависимости, lockfile, migrations, конфигурацию, провайдеры или чужие dirty files. Не выполнять reset/restore/clean/force push. Не использовать make demo (зависит от db-migrate), demo-up или demo-restart для этого поручения: они затрагивают больше web. Сохранить прежний web image tag для отката. Не передавать credentials в отчёты.
Commit должен содержать только0053: для полностью своих source/new memory файлов использовать явный manifest, не git add .; для смешанных status/dashboard подготовить patch относительно HEAD только с собственными вставками, проверить git apply --cached --check и применить --cached. Рабочие файлы не подменять HEAD. Проверить staged diff построчно и отсутствие чужих Makefile/contracts/dependency изменений. Если index уже содержит чужие изменения — сохранить и не включать их в commit; согласовать точную index isolation с координатором.
Сборка текущего дерева включает действующий dirty baseline: записать actual source manifest и source revision, не называть её чистой сборкой commit. Это продолжение уже проверенного0053 baseline, не разрешение включать чужие изменения в GitHub commit.

## Delivery procedure
1. Зафиксировать текущие HEAD/index/diff и IDs/images web/api/db/tunnel; исходный graph-data hash. Проверить final-check0053 и scoped diff.
2. Добавить отдельный dashboard блок0053, не изменяя основной граф53/111 и0048. Обновить publication/status только фактами.
3. make -C prog check и git -C prog diff --check. Собрать фактический source manifest внутри Docker/make, как release0048.
4. Использовать одноразовые make targets через --eval, без записи новой конфигурации. Это повторяет использованный0048 handoff-build/handoff-deploy, но только web:

```make
handoff0053-build: ; $(COMPOSE_DEMO) build --build-arg SOURCE_REVISION=$$(git rev-parse HEAD) --build-arg SOURCE_MANIFEST_SHA256=$$(sha256sum .cache/publication0053/source-manifest.json | cut -d" " -f1) web
handoff0053-deploy: ; $(COMPOSE_DEMO) up -d --no-deps --wait web
```

Вызов из remote command: make -C prog --eval=<соответствующая строка выше, безопасно заключённая в кавычки> handoff0053-build, затем handoff0053-deploy. Перед deploy проверить успешный build; не выполнять оба шага одной командой без проверки exit status. Если существующий make entrypoint не допускает --eval в текущем окружении, сообщить координатору, не подменять его запуском Node на host.
5. Сравнить IDs api/db/tunnel до/после: одинаковые. Web healthy и новый image/manifest. Прочитать actual bundle/PointMap chunk, извлечь реальное имя worker, проверить HTTP200 JavaScript MIME, не проверять устаревший фиксированный URL как новый asset.
6. Через имеющийся Playwright/make проверить доставленный origin8080 и текущий HTTPS URL: первый выбор60/75, второй click90, reveal/day/week и сохранение URL; поле invalid/сохранение draft и контакты доступной роли без записи; worker/console. Dashboard21380 показывает5/5 и сохранённый graph-data. Ограничения/недоступные роли фиксировать честно.
7. Записать точные результаты dev delivery, staged diff, commit и push. Conventional Commit ≤72chars, например fix(web): publish audit0052 corrections. Push только текущей ветки; проверить remote HEAD через git ls-remote/фактический push result. Если push недоступен, сохранить локальный commit и явно указать блокер; не переносить авторизацию с VM.

## Done when
- Координатор принял scoped staged diff; commit содержит только исправления0053 и связанные memory/dashboard вставки.
- make -C prog check, git diff --check и git diff --cached --check PASS.
- GitHub push текущей ветки успешен, remote branch SHA соответствует итоговому commit; SHA указан в отчёте/status.
- Dashboard http://192.168.56.102:21380/ показывает0053 5/5 и фактическое состояние доставки, прежний graph-data hash неизменен.
- Только web обновлён и healthy, worker200 JavaScript MIME, smoke свежего delivered bundle PASS; API/DB/tunnel IDs неизменны, без migrations/reset.
- memory/status.md и отчёт0053 содержат факты, ограничения, commit и dev image/manifest. Историческое «не доставлен» не удалять: новая запись явно supersedes его.

## Publication complete
Source commit e43e74b55cd5604fb3924196774fd9043b3c6d50 pushed to origin feat/ui-functional-reaudit-2026-11-03; remote SHA matched. Web image sha256:72df8ebad06f58c50401a4d1d51f8bfa9c0013f8f93cffab20b1fb872b414393 healthy, actual source manifest 395427d9443225ce59fefe0161b2870111e5382a07d8f9eb2ab77cd0495b0b77. Dashboard21380 5/5 and graph hash preserved. Owner HTTPS smoke PASS: contact actions {"tel":1,"mail":1,"copy":2,"state":"OBSERVED"}, linked invalid email, retained draft and correction; writes0/JS0. Three initial owner harness attempts failed on return-path/wait/incorrect button locator; coordinator explicitly approved one corrected probe after reading real label Сохранить данные, then PASS. No app change for harness failures. Evidence .cache/publication0053/{smoke.json,owner-smoke.json,mime.txt,protected-containers.json,commit.log,push.log,remote-head.txt}. No remaining publication action except pushing this factual documentation update.
