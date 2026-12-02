# 0053 RT-02 — доставка MapLibre worker и восстановление карты

- Status: Done.
- Authority: 2026-11-03, владелец поручил автономно исправить пять замечаний; один автор описания и другой исполнитель задачи.
- Execution: только taskstree-local, /home/vladimir/Documents/TakeRoom; Git root — prog.
- Related: handoff21452 RT-02; PLC-02/PLC-03; ADR0032/0033; UI-09/10 plan0046.

## Goal

Редактор адреса загружает настоящий worker MapLibre из собранных assets, позволяет корректировать точку и не сохраняет старое сообщение ошибки после успешного восстановления карты.

## Context

MapLibre установлен версии 6.16.0. package.json экспортирует ./dist/*; dist/maplibre-gl-worker.mjs существует. Типы содержат setWorkerUrl(value: string): void. PointMap импортирует Map/Marker, но не задаёт worker URL; Vite config не содержит отдельной обработки worker. Dockerfile копирует весь dist, исключая только *.map: исходных доказательств ошибки COPY нет. Handoff evidence/map-worker-origin-check.json фиксирует 404 upstream8080 и preview21452. Наличие OSM tiles и marker не доказывает успешную загрузку worker.
PointMap ставит error=true на map error, но никогда не очищает его. Повторный выбор адреса пересоздаёт Map, оставляя старую ошибку в React state.

## Scope

Пути относительно prog:

- apps/web/src/features/location-editor/ui/PointMap.tsx — зарегистрировать корректный URL worker до создания Map; восстановить состояние ошибки после успешного нового запуска без подавления настоящих ошибок.
- apps/web/src/features/location-editor/ui/PointMap.spec.ts — ровно один regression test на ошибку и последующее успешное восстановление компонента; использовать существующий тестовый инструментарий, без новых зависимостей.
- apps/web/vite.config.ts — допустима только необходимая правка доставки worker, если прямой asset import недостаточен; предпочтительно оставить без изменений.
- memory/verification/0053-rt02-map-worker.md — результат, точные команды, ограничения runtime и diff.
- Этот план — отметка прогресса исполнителя.
  Evidence только в .cache/0053-rt02-map-worker/. Общий status ведёт координатор.
  apps/web/Dockerfile читать для проверки поставки; менять только при доказанной необходимости и согласовании scope с координатором.

## Constraints

- Все команды начинаются ssh taskstree-local с одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom. shell=/bin/sh, login=false; никаких Bash-обёрток. Перед работой проверить hostname/pwd и перечитать актуальные AGENTS.md.
- Node/pnpm/build/browser/test только через Docker и make -C prog; никаких проектных материалов на VM. Playbook не применяется.
- Сначала подтвердить выбранный способ на установленных версиях. Предпочтительное минимальное решение: явно импортировать поставляемый worker как Vite URL asset и передать setWorkerUrl до new Map; не копировать вручную библиотеку и не фиксировать хеш/имя выходного файла. Это направление, не утверждение о проверенной сборке.
- Не добавлять dependencies, API, config files, providers; не менять контракты, географию, timezone, сохранение статической карты, бизнес-правила, TLS/CSP/browser security.
- Не скрывать ошибки карты и не выдавать сброс error за успешную загрузку. Успешная новая карта очищает старую ошибку, новая ошибка снова показывается.
- Сохранять attribution, координаты черновика и cleanup Map/Marker; drag не меняет город/зону. Следовать ADR0033: автоматизированные browser checks используют controlled OSM tiles, без bulk requests.
- Не менять другие RT/SRC, чужие dirty edits, DB/demo data; без commit/push/deploy/restart общего приложения. Построенная сборка и доставленная версия различаются в отчёте.
- Реальные записи для проверки PLC-02 только на явно разрешённом тестовом объекте/окружении с сохранением данных; если такой target не установлен — сообщить координатору ограничение, не писать в существующую локацию самовольно.

## Implementation

1. Снять scoped baseline diff, прочитать релевантные frontend/code-quality/testing/docker rules и ADR0032/0033.
2. Исправить asset resolution минимальным изменением, проверить фактический output worker и runtime URL.
3. Исправить recovery ошибки в PointMap без lint suppressions.
4. Добавить один regression test и выполнить проверки ниже; передать diff координатору.

## Done when

- Координатор принял scoped diff: только необходимые правки, прежние dirty edits сохранены.
- ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog check' проходит.
- ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog test F=apps/web/src/features/location-editor/ui/PointMap.spec.ts' проходит; один новый regression test доказывает error → успешное восстановление → старый alert отсутствует.
- Production web build проходит внутри tools: make -C prog sh с командой pnpm --filter @app/web build на stdin (внутри quoted SSH command). В output существует реальный worker asset; его URL связан с bundle, не с отсутствующим старым именем.
- Browser на построенной сборке: запрошенный worker получает200 и JavaScript MIME, нет Worker failed to load; карта, attribution и drag работают, город/зона не меняются. Использовать существующий проектный browser tooling через make sh, без нового test framework или sandbox.
- Проверить повторный выбор адреса после ошибки: успешная загрузка убирает alert, настоящая повторная ошибка показывается. Отдельный автоматизированный regression test для bundler не добавлять: HTTP/browser evidence проверяет реальную сборку.
- В разрешённом окружении проверить сохранение изменённой точки и обновление статической карты по PLC-02; content-only save/repeated reads не регенерируют её. Если записи запрещены/target не дан, честно выделить непройденную runtime acceptance, не объявлять полный handoff закрытым.
- Отчёт явно различает source/build verification и runtime/deployment. Старый upstream без deploy может оставаться404 и не считается проверкой исправленной сборки.

## Progress

- [x] ТЗ подготовлено отдельным автором.
- [x] Реализация другим исполнителем /root/implement_rt02; отчёт memory/verification/0053-rt02-map-worker.md.
- [x] Diff, make check, regression и build/runtime приняты координатором.

## Implementation scope clarification

- 2026-11-03: Coordinator approved scripts/location-editor-browser-cases.mjs one-line status locator fix needed by existing acceptance probe; match Локация сохранена specifically. No assertion removed.

## Coordinator final acceptance
2026-11-03: scoped diff and new files reviewed; final combined make -C prog check PASS, git diff --check PASS. Task accepted for source correction. Earlier pending coordinator/check notes are superseded by this entry. Runtime limitations remain as recorded. Full report: memory/verification/0053-audit0052-fixes.md. Shared demo not deployed.

## Delivery correction — nginx MIME
- Coordinator approved apps/web/nginx.conf scope on 2026-11-03 after real nginx delivery returned HTTP200 application/octet-stream for the emitted .mjs worker. Prior Vite preview text/javascript evidence did not cover nginx MIME configuration.
- Add a nested .mjs asset location with text/javascript mapping and explicit file-or-404 handling. Other asset mappings, cache policy, API proxy and SPA fallback remain inherited/unchanged.
- Publisher owns web-only rebuild/deploy and actual nginx worker200 JavaScript MIME verification; this executor does not rebuild/restart.
