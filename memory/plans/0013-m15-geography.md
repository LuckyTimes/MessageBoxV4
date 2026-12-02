# 0013. М15 — серверная география и контракты выбора города/адреса

- Status: Done — implementation, controlled and live acceptance PASS, 2026-11-01.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true; весь пакет принят владельцем «ок делай» 2026-11-01.
- Roadmap: [М15](0002-development-plan.md); зависит от М06 — Done и [М10](0008-m10-auth-ui.md) — Done по текущей memory/status.md (2026-11-01).
- Related ADRs: [0011](../decisions/0011-domain-boundaries.md), [0014](../decisions/0014-geography-static-map.md), [0017](../decisions/0017-accounts-auth.md).
- **М15 завершён.** Controlled, live и dev/runtime transport acceptance PASS. Исторические вопросы/блокеры ниже сохранены; актуальный результат — в Final acceptance.

## Goal
Дать backend и будущим формам проверяемый ручной поиск российских городов и адресов с различением одноимённых городов по региону, зоной из выбранного города и безопасным обращением к Geoapify без раскрытия ключа браузеру.

## Scope
Реализованы contracts в `packages/contracts/src/geography.ts`, adapter/port/selection signatures в `apps/api/src/platform/geography/`, HTTP/use cases и persistent quota в `apps/api/src/modules/operations/`, AppConfig/env/wiring, проектный proxy route и Make/probe scripts. Точный состав P1–P6/H1/H2 и runtime R1–R3 сохранён в execution table и журнале ниже.
Places/practitioners используют verifier и сохраняют city/region/timezone в своих пакетах. М15 не включает административную таблицу городов, формы М18, карту М19 или публичный поиск каталогов.

## Constraints
- Все действия только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS. Проектные файлы/проверки/временные материалы только на local внутри проекта; без Bash, VM-копий, дополнительных sandbox и переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать AGENTS, rules/workflow, architecture, backend, contracts, security; при env/Docker изменениях — docker, перед кодом — code-quality. Playbook не применяется, Superpowers не запрошены.
- Принят Geoapify Free, type=city для городов, countrycode:ru и lang=ru; place_id является provider identity, подпись city+state не уникальным ключом. Нельзя подставлять первый результат при неоднозначности.
- Зона определяется городом, не устройством/UTC-offset/перемещённой точкой. Address city/state должен соответствовать выбранному городу, address timezone — его IANA-зоне; некорректные/неполные данные не заменять догадкой.
- Ключ только server env через валидируемый AppConfig. Не читать .env ради описания и не выводить ключ, полный provider URL, payload или trace с секретом. Browser получает только проверенные данные.
- Внешняя сеть вне DB-транзакции/общего lock. Не добавлять provider fallback, cache/очередь/БД/новую зависимость без решения. Пользовательские лимиты и защита квоты требуют явной политики S01.
- Последовательные milestones по принятому поручению владельца, ≤10 файлов включая память; без commit/push, сброса демо и новых тестов по этому описанию. Изменения API/config согласуются до реализации.

## Out of scope
Интерактивная карта и формы — М18/М22a; сохранённый PNG/рендер/ревизии и media — М19/М14. Нет автоопределения города, ручного admin city directory, отдельного timezone selector, замены провайдера, платного тарифа или перенастройки общего VPN. М15 не закрывает A02/A26 целиком.

## Current readiness — проверка 2026-11-02

М15 уже Done. ADR0021 Accepted; вопросы HTTP/access, signed selection, quota, runtime route и smoke закрыты. Contracts, adapter, operations use cases/controller и persistent budget присутствуют. Повторно прочитаны сохранённые отчёты приёмки: controlled13/13, quota5/5, live6/6 PASS. Это проверка evidence, не новый запуск приложения или Geoapify. Новый незавершённый объём М15 не выявлен.

Исторические формулировки ниже про отсутствующий код, proposed API и открытые gates относятся к подготовке до реализации. Актуальны Status/Scope/Done when, принятый ADR0021 и Final acceptance. Перенос пользовательских медиа в B009 не изменяет М15; статичная карта остаётся М19.

## Исторический контекст до реализации
Источники: [PLC-03](../project.md#plc-03), [SCH-04/05](../project.md#sch-04), DEL-02, ADR 0011 §5 и Accepted ADR 0014.
[М06](0004-geography-validation-report.md) завершён: 20/20, визуальный просмотр; проверены Москва/Екатеринбург и Советск в Калининградской/Кировской областях. Старые Proposed/blocked записи — история, не текущий статус.
Есть `scripts/geography-probe.mjs` и `geography-cases.mjs`, Make geography-* и передача GEOAPIFY_API_KEY в tools. Это probe, не API: AppConfig/EnvSchema API пока не содержат географии, `platform/geography/` и geography contracts отсутствуют.
Пределы probe — ≤20 запросов за запуск, ≤1/с, timeout 10s, без автоповтора 401/403/429. Они не являются готовой политикой многопользовательского API. Утверждённый brief фиксирует общий Free budget 3000 credits/day и 5 requests/s; перед реализацией проверить действующие условия, не обещать всю квоту проекту.
М06 использовал отдельный proxy; его работа и пригодность для API runtime не доказаны этим описанием. Не переносить временный tools-маршрут молча в production API.

## Acceptance (observable)
- Ручной запрос города возвращает российские варианты с provider ID, названием, регионом и валидной IANA-зоной; два Советска различимы, неоднозначность требует выбора.
- Явный выбор адреса даёт formatted, исходные координаты и связанный город; некорректная страна/город/регион/зона/координаты и расхождение зон отклоняются.
- Скорректированная точка хранится отдельно от исходной: проверка координат не вызывает reverse-geocoding и не меняет выбранный city/zone.
- Клиент не может подменить доверенную zone/city произвольным DTO; способ серверного подтверждения результата определён S01 и проверен прямым API.
- Empty/network/timeout/401/403/429 не выглядят успешным выбором; ошибки безопасны, не запускают бесконечных повторов и не раскрывают ключ.
- API соблюдает согласованные доступ/квоту; гостевой публичный city search не открывается автоматически по наличию будущих каталогов.
- Сценарии R01–R05/R12/R13 М06 воспроизводятся через рабочий API в границах М15; успешный probe отдельно не доказывает API. Сохранение локации/PNG и реальные брони остаются позже.

## Исторические Questions / readiness gate — закрыты ADR0021 и Final acceptance
1. Согласовать HTTP paths/methods/DTO/errors, роли city/address search и размещение presentation для технического adapter без нового предметного модуля; публичный поиск будущих каталогов требует отдельного явного доступа.
2. Как сервер подтверждает выбранный provider result при сохранении в places/practitioners: повторный resolve, подписанный результат или иной конкретный механизм? Не доверять присланной zone, не вводить хранение/кеш без решения. Уточнить представление provider place_id при UUID conventions внутренних IDs.
3. Уточнить runtime-политику квоты/частоты/конкурентности и отмены устаревших запросов, timeout и обработку 429. Общая квота аккаунта и бюджет probe различаются; не исчерпывать тариф для проверки.
4. Определить рабочий сетевой маршрут API dev/runtime и конфигурацию секрета; временный М06 proxy не является согласованным постоянным сервисом. Если нужен proxy env, включить все config/compose файлы и пересчитать этап.
5. Зафиксировать точный Docker/Make smoke, роли/данные, бюджет live-запросов и локальные controlled failures без реального расходования лимита. М10 должен быть фактически готов.
S01 закрывает вопросы либо оставляет явные блокеры; принятые provider/city/zone правила повторно не выбираются.

## Milestones
Каждый этап включает этот план и `memory/status.md` (2 файла, уже в итогах). Новые пути — кандидатный scope до S01; при расширении сначала пересчитать бюджет.

### S01. Уточнить API, доверие и runtime-политику
Changes: этот план, status; при архитектурном решении новый ADR с назначенным свободным номером — 2–3 файла.
Steps: закрыть Questions, согласовать интерфейсы/роли и точные smoke-команды; подтвердить пути S02–S05 и нужный сетевой маршрут.
Done when: D; решения/API утверждены, проверочные данные/бюджет определены. Пока gate открыт, описание частично не готово.

### S02. Contracts и порт географии
Changes: `packages/contracts/src/geography.ts`, `packages/contracts/src/index.ts`; `apps/api/src/platform/geography/geography.port.ts`, `geography-result.ts`, `geography.error.ts` внутри geography; плюс память = 7.
Steps: описать согласованные city/address запросы/ответы, независимые исходные/скорректированные координаты и безопасные ошибки; plain port без provider secrets/сырых ответов.
Done when: C/R/D; DTO сохраняют region/IANA/identity и не допускают ручной zone override; нет смешения provider ID с внутренней identity.

### S03. Конфигурация API и Geoapify adapter
Changes: `apps/api/src/platform/config/env.schema.ts`, `app-config.ts`; `.env.example`, `compose.yaml`, `compose.demo.yaml`; `apps/api/src/platform/geography/geoapify.adapter.ts`, `geoapify-response.schema.ts`; плюс память = 9.
Steps: безопасно передать secret в реальный API dev/runtime, валидировать внешний ответ, фиксированный host/параметры, timeout и безопасные ошибки; выполнить согласованную проверку соединения без вывода URL с ключом.
Done when: C/K/D; корректный ответ разбирается, R12/R13 отклоняют ошибки без утечек; секрет отсутствует в web/config-выводах. Если proxy требует больше файлов, отдельный этап до превышения 10.

### S04. Проверка выбора и лимиты
Changes: `apps/api/src/platform/geography/geography.service.ts`, `geography-selection.policy.ts`, `geography-request-budget.ts`, `geoapify.adapter.ts`; плюс память = 6.
Steps: реализовать только согласованный S01 механизм доверия выбранному результату и квот; city/address matching, IANA validation, отдельную коррекцию координат. Persistence/crypto/другие новые файлы не скрывать в этом бюджете: если нужны, S01 выделяет отдельный точный milestone.
Done when: C/D; controlled smoke подтверждает отказ подмене города/зоны, несовпадению адреса, invalid coordinates; drag не вызывает provider и не меняет city; limit/timeout дают предсказуемый отказ.

### S05. HTTP presentation и wiring
Changes: `apps/api/src/platform/geography/geography.controller.ts`, `geography.module.ts`, `index.ts`; `apps/api/src/app.module.ts`; плюс память = 6.
Steps: после М10 подключить тонкие handlers/guards и безопасные DTO согласно S01; не открывать общий proxy или незавершённый публичный endpoint.
Done when: C/R/D; прямой API smoke проверяет разрешённые/запрещённые роли, R01–R05/R12/R13 и утверждённые лимиты; нет импорта probe в production API.

### S06. Приёмка пакета
Changes: этот план, status, `memory/plans/0002-development-plan.md` — 3 файла.
Steps: выполнить согласованные проверки через API и разрешённый live budget, сохранить обезличенный результат внутри проекта; указать границы будущих consumers.
Done when: C/D и Acceptance подтверждены; М18/М19/М22a и полные A02/A26 не объявлены завершёнными.

## Done when
- [x] М06/М10 готовы; HTTP paths/DTO/роли, signed selections, квоты и runtime route утверждены ADR0021.
- [x] Contracts, adapter, server verification, persistent budget и защищённый HTTP API реализованы (P1–P6/H1/H2, S02–S05).
- [x] City/address/region/IANA, одноимённые города, корректировка точки, права, подмена token, invalid input и безопасные ошибки проверены на API: controlled13/13, quota5/5, config2/2, migration3/3, harness3/3, auth23/23.
- [x] Реальный Geoapify через API: live6/6,6 provider attempts; dev/runtime TLS и proxy guards PASS.
- [x] Финальные make check/config-check/diff-check PASS по сохранённой приёмке; owned DB cleanup0, evidence приведены ниже.
М15 завершена 2026-11-01. Полные A02/A26, формы/карта и публичная доступность demo не входят в критерии закрытия этого пакета. Текущая проверка описания не подтверждает заново доступность внешнего tunnel.

## Verification
Команды приёмки (результаты выполненных запусков — Final acceptance; при проверке описания повторно не запускались):
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'` — lint/types успешны.
- K: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh config-check'` — конфигурация валидна без секретов.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`; новый untracked документ отдельно проверить на whitespace/структуру/ссылки.
- R: после contracts перезапустить работающий API; dev: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'`; runtime сначала пересобрать нужный образ.
Точные API smoke-команды/Make-цель и бюджет фиксирует S01. Существующий geography-probe проверяет М06, не заменяет М15; повторять его ради документа не требуется. Новые tests/full suite не разрешены этим описанием.

## Progress
- [x] S01 — API/доверие/квоты приняты; подготовка runtime route разрешена, доступы для upstream уточняются.
- [x] S02–S04 — contracts, adapter, signatures, persistent quota и controlled проверки.
- [x] S05 — HTTP и controlled приёмка.
- [x] S06 — live Geoapify 6/6, dev+runtime route PASS; все блокеры сняты.

## Surprises & discoveries
- 2026-11-01: проверка по prog: Goal/Scope/Constraints/Done when присутствуют; readiness gate остаётся открыт (API/access, trust, quota, runtime route и точный smoke). М10 завершён по текущей памяти; прежняя ссылка Draft исправлена. Реализация М15 не начата.
- 2026-11-01: ADR 0011 уже размещает stateless adapter в platform/geography; М06 принят, но secret сейчас подключён только к tools probe, не AppConfig API.

## Decision log
- 2026-11-01: подготовлено только описание; нерешённые вопросы записаны до реализации, новые решения не приняты.

## Outcome & retrospective
М15 реализован и принят проверками. Итоговые evidence и эксплуатационные границы — в Final acceptance.

## S01 — конкретное предложение 2026-11-01 (ожидает принятия)
Нормативный proposed design: [ADR0021](../decisions/0021-geography-selection-budget.md).
Requested gpt-6.1-terra/ultra; фактические параметры не аттестованы.
Общий prog/.codex/config.toml не меняется: он общий для параллельных М11/М12.
Это уточнение заменяет кандидатное размещение controller в platform в S05 и расширяет
scope quota persistence. Старый список S02–S06 выше — исходный draft, НЕ точный execution scope.
После принятия ниже выполнить весь М15 последовательно по поручению владельца;
до принятия готовятся только этот план, ADR0021 и memory/status.md.
S01 подготовлен, но не завершён: новая схема/API/config/probes ещё не утверждены.

### Точный execution scope после принятия
Все пути относительно prog. В каждом этапе дополнительно план 0013 и status (2 файла).
Новые migration имена определяет Drizzle относительно актуального journal: SQL/snapshot/journal
считаются тремя отдельными файлами; при большем output разделить этап до редактирования.
Перед общими файлами перечитать изменения М11/М12; не откатывать их и не коммитить.

| Stage | Файлы без двух memory-файлов | Total | Gate |
|---|---|---:|---|
| P1 contracts/port | packages/contracts/src/geography.ts, index.ts; apps/api/src/platform/geography/geography.port.ts, geography-result.ts, geography.error.ts | 7 | C/D |
| P2 config/parser | apps/api/src/platform/config/env.schema.ts, app-config.ts; .env.example; compose.yaml; compose.demo.yaml; apps/api/src/platform/geography/geoapify-response.schema.ts | 8 | C/K/D |
| P3 selection | apps/api/src/platform/geography/geography-selection.policy.ts, geography-selection-token.ts, geoapify.adapter.ts, geography.module.ts, index.ts | 7 | C/D |
| P4 quota schema | apps/api/src/modules/operations/infrastructure/persistence/geography-budget.table.ts; generated SQL/snapshot/journal (3); apps/api/src/modules/operations/application/geography-budget.port.ts | 7 | C/D + migration probe |
| P5 quota adapter/use case | apps/api/src/modules/operations/infrastructure/persistence/drizzle-geography-budget.repository.ts; apps/api/src/modules/operations/application/search-geography.use-case.ts, verify-geography.use-case.ts; apps/api/src/platform/geography/geoapify.adapter.ts | 6 | C/D + quota probe |
| P6 HTTP/wiring | apps/api/src/modules/operations/presentation/geography.controller.ts; operations.module.ts; apps/api/src/modules/accounts/index.ts, accounts.module.ts; apps/api/src/platform/http/geography-http.error.ts, domain-exception.filter.ts; apps/api/src/app.module.ts | 9 | C/D + HTTP probe |
| H1 owned harness (до P4) | Makefile; scripts/geography-api-probe.mjs, geography-api-fixture.mjs, geography-api-db.mjs, geography-api-cases.mjs | 7 | C/D + harness |
| H2 adversarial/live cases (после P6) | scripts/geography-api-cases.mjs, geography-api-edge-cases.mjs, geography-api-live.mjs, geography-api-probe.mjs | 6 | C/K/D + controlled |
| A acceptance | memory/plans/0002-development-plan.md, memory/plans/0002-development-map.html | 4 | C/K/D + live + evidence |

H1 создаётся после P3, до P4; неисполненные stages обязаны возвращать BLOCKED, не PASS.
P4/P5/P6 используют harness по мере готовности; до H2 оставшиеся cases честно pending.
Без новых npm dependencies. Если per-client proxy не поддержан имеющимся runtime —
остановить только зависимую реализацию и предложить точное дополнение ADR, не ставить пакет молча.
Runtime infrastructure вне таблицы: scope определяется ответом по сетевому маршруту,
до этого S01/runtime gate открыт.

### Точные proposed Make-команды
Каждая ниже выполняется как
`ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh <target>'`.
Новые цели пока НЕ существуют и не запускались:
- `geography-api-probe stage=harness` — ownership guards, cleanup, запрет demo DB.
- `geography-api-probe stage=migration` — generated migration twice, schema/indexes.
- `geography-api-probe stage=quota` — конкурентное резервирование, restart, UTC day, cooldown.
- `geography-api-probe stage=controlled` — HTTP + controlled failure matrix ADR0021.
- `geography-api-probe stage=live` — максимум 12 provider attempts/запуск.
- `geography-api-db action=cleanup run=<32hex>` — cleanup только по marker/name ownership.
- `geography-api-db action=status run=<32hex>` — безопасная проверка cleanup.
- `geography-api-runtime-check` — без geocoding credits: config/TLS из dev и demo API network;
  образ demo проверять без подключения demo DB и без изменения работающего demo.
- `db-generate name=m15_geography_budget` — после schema; apply только owned probe DB.
- Существующие `check`, `config-check`, D из Verification; full suite не запускается.
Make target signatures, scripts и обработка HTTP errors согласуются этим предложением.
Проверка модели не делается изменением project config или повторной постановкой в очередь.

### Что требуется принять
1. ADR0021: три POST API, роли, signed selections/30min/secret, persistent 1000/day,
   20/min/account, 2 starts/s, два одновременных вызова при одном API process, controlled probes.
2. Runtime route: существующий M06 loopback proxy НЕ переносится автоматически.
   Выбор: доступный из bridge API proxy владельца либо отдельное разрешение на подготовку
   проектного маршрута с описанием его точного scope до изменения инфраструктуры.
Утверждение предложений снимает только соответствующие gates; техническая проверка маршрута
и актуальных provider limits остаётся обязательной до live/Done.

## Execution 2026-11-01
S01 решения приняты владельцем «ок делай», включая подготовку проектного runtime route. ADR0021 (перенумерован из-за параллельного ADR0020 М12). P1 реализуется. Следующие этапы разрешены без повторного согласования; runtime acceptance остаётся обязательной.

- P1: contracts/port/errors готовы, make check PASS. P2: env/parser реализуются; пустые credentials дают fail-closed 503 географии, остальные функции приложения доступны. Непустой malformed secret/proxy отклоняется AppConfig.

- P2/P3: config-check/check PASS; native HTTPS Agent proxyEnv подтверждён установленными Node types, новая dependency не нужна. H1 harness подготовлен. P4: quota table и port; migration генерируется после проверки актуального journal.

- P6 scope уточнение: app.module.ts уже импортирует operations после М11 и не требует правки; вместо него bootstrap-app.ts — no-store и Origin до body parse для geography, включая ошибки. Generated 0003 пересоздан официальным drizzle-kit drop/generate до применения: export operations schema требовался для CREATE SCHEMA. Ручных правок SQL/journal нет.

- Runtime R1 scope: scripts/geography-api-runtime.mjs + Makefile + память (4 файла): no-key HTTPS/TLS из actual API bridge network, без запуска server/DB migrations. После результата уточняется нужен ли отдельный proxy relay.

- R1 direct API bridge TLS failed; М06 SOCKS/HTTP ports 18086/18087 выключены. Задан вопрос о восстановлении отдельного туннеля через MessageBox credentials (без копии/изменений MessageBox). Независимая реализация продолжается. R2 scope: scripts/geography-api-proxy.mjs, geography-route-config.mjs, Makefile, compose.yaml, .env.example, локальный .env и память (8 файлов). Relay bind только project bridge gateway:18088, source subnet allowlist, target api.geoapify.com:443, upstream local SOCKS18086. Без публичного bind, новых dependencies или изменения VPN. Дополнительный compose service разрешён владельцем вместе с подготовкой маршрута; ADR0021 уточняется.

- P4 migration 3/3 PASS (.cache/m15-probe/8fac256f90ab4fc7b5389c6101d65019/results.json); P5 quota 5/5 PASS (5689291039ed43c89798531ddd68d2ad); P6/H2 HTTP controlled 11/11 PASS (2abf46a269f4462289acffd17b4eab16). H1 harness 3/3 PASS (ff610997735a4f94a144c040c648de54). Owned cleanup выполнен. Live ещё не запускался. Live target исполняет настоящую fixture API в bridge-контейнере api; demo-check запускает только no-key transport script в runtime image, без server/миграций/demo writes.

- H2 transport helper перенесён в geography-api-fixture.mjs для соблюдения ≤300 lines; новых файлов нет. Добавлен stage=config (malformed secret/proxy redaction, missing credentials fail-closed). Runtime proxy guard 2/2 PASS через API bridge и Unix socket.

## Исторический handoff до live — 2026-11-01
- Выполнено P1–P6/H1/H2 (код + controlled acceptance); S06/A не закрыт.
- Финальные отчёты: config `.cache/m15-probe/79d5c7da6f5449ddb03444b868c696f3/results.json` 2/2;
  quota `9c59ac02b1444cf6808240ffcfeff2d7/results.json` 5/5 (реальный child process);
  controlled `cc5b5034b06e47168c605fd4804ce8c0/results.json` 13/13;
  migration `8fac256f90ab4fc7b5389c6101d65019/results.json` 3/3; harness `ff610997735a4f94a144c040c648de54/results.json` 3/3.
- Auth regression `.cache/m10-probe/1d7d78649cc4486181a0a654538899d5/results.json` 23/23.
- `make geography-api-runtime-build` PASS, только API image; работающий demo не обновлялся.
- `make geography-api-runtime-check mode=guard` PASS 2/2 через api bridge → relay → Unix socket.
- `make geography-api-db action=audit`: remainingOwnedDatabases=0.
- .env содержит созданный на local 32-byte selection secret (0600) и internal proxy URL;
  ключ Geoapify не изменён/не выводился. Services geography-proxy/geography-egress подняты,
  без published ports; .cache/m15-route directory0700/socket0600.
- Upstream SOCKS127.0.0.1:18086 выключен. Поставлен обязательный вопрос владельцу:
  разрешить отдельный TakeRoom туннель через 185.246.220.240 с использованием MessageBox credentials
  только для подключения, без копирования/изменения MessageBox, либо предоставить другой proxy.
  Ответ ещё не получен; не считать истечение времени согласием.
- Следующее действие после ответа: восстановить согласованный upstream; никаких VM project operations.
  Затем `make geography-api-runtime-check`, `make geography-api-demo-check`,
  один `make geography-api-probe stage=live` (≤12 attempts, сейчас израсходовано 0),
  итоговый D и проверка reports; обновить только М15 roadmap/map до Done при реальном PASS.
- Не повторять весь controlled набор без новых правок/проблем. Не мигрировать demo автоматически.
- Ошибки подготовки исправлены: Drizzle schema export (generated migration пересоздан штатным drop);
  child probe casing (snake_case), lint guards. Последовательных неуспешных controlled запусков нет.
- В соседних задачах выполнялись commit и изменения shared files; чужие изменения сохранены.
  Этот исполнитель commit/push не делал.

- Владелец разрешил восстановление TakeRoom upstream через доступы MessageBox ответом «если нужно сделай». R3 scope: scripts/geography-tunnel.sh, Makefile, этот план/status/ADR (5 файлов) + ignored .cache/m15-tunnel logs/socket/transient askpass. Credential не копируется, helper читает binding только при SSH authentication и удаляется trap. Нет команд/установок на внешнем сервере или изменения MessageBox.

## История upstream blocker после разрешения владельца
- Владелец разрешил доступы; повторно разрешение на credentials не спрашивать.
- Первая попытка `make geography-tunnel` с `-B enp0s3` и StrictHostKeyChecking=yes
  завершилась exit255 ДО password authentication: host key changed.
- Предъявленный ED25519: SHA256:Gq+WB4hqzhTKcGDJvqLUm9e/eKppFgeTaeKn1eq2Rws.
  Он не совпадает с MessageBox/runtime/domain-https/known_hosts.
- Password не передавался; временный askpass удалён, known_hosts MessageBox не менялся.
- Задан вопрос о независимом подтверждении fingerprint через доверенную консоль сервера.
  До ответа не отключать strict verification, не принимать новый ключ автоматически и не повторять login.
- После подтверждения: сохранить проверенный публичный host key в собственный
  `prog/.cache/m15-tunnel/known_hosts`; скрипт использует его при наличии, иначе исходный MessageBox file.
  Это публичный ключ сервера, не копия credentials. Затем tunnel/status, dev/demo TLS, live ≤12.
- Live по-прежнему 0 запросов. Код М15/controlled acceptance не изменялись.
- Новые файлы/правки этого продолжения: scripts/geography-tunnel.sh, Makefile, план/status/ADR.
  Shell helper читает binding только transient при auth; не запускает команды на VPS.

## История блокера — SSH authentication
- Владелец подтвердил предъявленный fingerprint ответом «да делай».
- Повторный ssh-keyscan вернул ровно подтверждённый ED25519
  SHA256:Gq+WB4hqzhTKcGDJvqLUm9e/eKppFgeTaeKn1eq2Rws.
  Ключ сохранён в .cache/m15-tunnel/known_hosts (0600), MessageBox known_hosts не менялся.
- Новый запуск make geography-tunnel прошёл проверку host key, но SSH вернул
  Permission denied (publickey,password), exit255. Это отказ авторизации, не старый host-key blocker.
- Binding host/user/port совпадают, password непустой; содержимое пароля не выводилось/не копировалось.
  Временный askpass удалён. Повторять те же credentials без новых данных не нужно.
- Запрошено обновление MessageBox binding на local либо путь к действующему SSH private key
  на local. Пароль не запрашивался в чате. При ответе использовать существующие разрешения;
  не повторять вопросы о доступе или подтверждённом fingerprint.
- Следующий шаг после актуализации данных: tunnel → dev/runtime TLS → live ≤12 → закрытие М15.
  Live attempts остаётся 0; код продукта и результаты controlled checks не менялись.

## Final acceptance — 2026-11-01
М15 Done. Следующие пакеты не запускались.

- Владелец предоставил актуальный пароль; ввод только в SSH TTY prompt, echo отключён.
  Пароль не сохранён в файлы, argv, environment, отчёты или MessageBox binding.
  Own pinned host key сохранён; strict checking не отключался.
- TakeRoom master работает (socket .cache/m15-tunnel/ssh.sock, SOCKS127.0.0.1:18086);
  gateway: api bridge → geography-proxy → Unix socket → geography-egress → SOCKS.
- Dev `make geography-api-runtime-check` и demo-image `make geography-api-demo-check` PASS:
  TLS true, proxy true. Корневой URL Geoapify ответил 503 — это ожидаемый transport-only результат,
  не результат geocoding; реальный geocoding ниже прошёл отдельно.
- `make geography-api-probe stage=live`: 6 PASS/0 FAIL, 6 provider attempts из бюджета12.
  Москва/Екатеринбург и два Советска (Калининградская/Кировская области), IANA,
  явный адресный выбор, signed verification, исходная/скорректированная точка проверены
  через настоящий API в compose bridge. Report:
  `.cache/m15-probe/fd30df18921347c1a1606d5e521f95d8/results.json`.
- Остальные evidence выше остаются действующими: harness3/3, migration3/3, config2/2,
  quota5/5 (включая новый процесс), controlled13/13, auth regression23/23, proxy guards2/2.
- Финальные `make check`, `make config-check`, `git diff --check` PASS;
  `make geography-api-db action=audit`: remainingOwnedDatabases=0.
  Предварительный audit во время live видел 1 активную owned БД; после завершения cleanup
  итоговый audit подтвердил 0. Никакой оставшейся/чужой БД не удаляли.
- Рабочая demo БД не мигрировалась, demo контейнеры не обновлялись; runtime image построен
  и проверен отдельным transport-процессом. Commit/push этим исполнителем не выполнялись.
- Перезапуск после остановки SSH master: из интерактивного терминала local в prog выполнить
  `make SHELL=/bin/sh geography-tunnel`; ввод нового пароля скрыт. Автозапуск/хранение пароля
  не настроены. Без upstream API возвращает безопасную ошибку, не подставляет данные.
  Существующий master: `make geography-tunnel action=status`; остановка только своего:
  `make geography-tunnel action=down`; proxy containers: `make geography-proxy-down`.
- Consumers М18/М22a обязаны вызывать серверный verifier и проверять ownership; М19/PNG,
  реальные формы, публичный city search, полные A02/A26 не объявлены завершёнными.

## Authorized demo refresh — 2026-11-01
Owner requested repeat verification and updating running demo/status. Scope: Makefile URL extraction, scripts/tunnel-url.sh and one shell regression, this plan/status. Backup before additive migrations; rebuild runtime; local HTTP/browser smoke. Cloudflare transport failure must not be reported as a public demo URL. No commit/push.

### Demo refresh result
- 2026-11-01: По поручению владельца повторно проверен М15 и обновлено запущенное demo. check PASS; controlled13/13, quota5/5, live6/6 (6 provider calls), owned DB0. API/web rebuilt and healthy, demo-audit PASS, четыре миграции применены без reset; до обновления пользовательских таблиц не было, accounts после обновления0. Backup+checksum+before/after+browser/HTTP smoke: .cache/m15-deploy/run.iRiplV (backup TOC validated). HTTP/browser6 PASS, pageerrors0; local http://localhost:8080 на taskstree-local. Публичное обновление BLOCKED: Cloudflare bootstrap HTTPS timeout из bridge и host; действующей public URL нет. Исправлен ложный вывод api.trycloudflare.com как demo URL, shell regression PASS. М15 остаётся Done, публичная доступность demo не заявляется. Commit/push нет.
- Recheck evidence: controlled .cache/m15-probe/97bb9d3ae7ed4480b3ab09fa0304e2bb/results.json; quota a4412a165ea5430a8ddef8b7becc0250/results.json; live 4175dd07423e4c38aeb325fe15c60ad4/results.json (paths under .cache/m15-probe).
- Deployed smoke first request omitted mandatory x-takeroom-request and correctly got403; corrected harness header → all checks PASS. Product guard unchanged.
- Public tunnel remains a network blocker. No changes to global routing, VPS software, proxy target allowlist, or authentication storage. Password not persisted. APP_ORIGIN remains localhost:8080 until a working public URL exists.

## Повторная приёмка текущего кода — 2026-11-02

По поручению «делай задачу» выполнены новые проверки на local через SSH/Docker/Make:
- make check и config-check PASS.
- geography-api-probe stage=controlled:13/13 PASS, run a2a127ec759b4d0b81524da30f9366c0.
- geography-api-probe stage=quota:5/5 PASS, run3c5cb3d79439424ba8183568345fdfd5.
- geography-api-runtime-check mode=guard:2/2 PASS; geography-api-db action=audit:remainingOwnedDatabases0.
- geography-api-runtime-check:FAIL tls=false/proxy=true. Оба project proxy containers healthy; SSH control socket отсутствует.
- По подтверждению владельца «да делай» запущен make geography-tunnel в интерактивном SSH terminal. Получен password prompt; пароль у агента отсутствует, ожидание остановлено без ввода пароля. Это недостающий credential input, не отказ в разрешении.
- Live geocoding повторно не запускался (0 provider geocoding requests); старый live6/6 остаётся историческим evidence, не подтверждением сегодняшней доступности.
- Logs: .cache/m15-review-20261102/{check,controlled,quota,runtime,config-check,proxy-guard,db-audit}.log.
- Код не менялся: функциональных дефектов выполненными проверками не выявлено. Статус реализации Done сохраняется; текущая live-приёмка BLOCKED до восстановления upstream.
- Следующий шаг на local: интерактивно cd /home/vladimir/Documents/TakeRoom/prog && make geography-tunnel; ввести пароль в SSH prompt (не сохранять в чат/файлы). После восстановления — runtime-check, demo-check и live ≤12 attempts; затем зафиксировать результаты.

## Повторная приёмка завершена — 2026-11-02

Предыдущий блокер снят. Владелец предоставил пароль для текущего SSH-входа; он введён в скрытый TTY prompt, без записи в файлы проекта/логи/argv/environment. Strict host-key checking сохранён; tunnel master успешно запущен.

- make geography-api-runtime-check: PASS tls=true/proxy=true.
- make geography-api-demo-check: PASS tls=true/proxy=true; отдельная transport-проверка runtime image, без обновления demo.
- Корневой URL Geoapify503 в этих двух transport checks — только результат endpoint без geocoding; рабочий geocoding подтверждён следующим live.
- make geography-api-probe stage=live:6/6 PASS,6 provider attempts (бюджет12), run1a51dea074d8433cbc6c06599e961b93.
- make geography-api-db action=audit:remainingOwnedDatabases0.
- С учётом свежих check/config, controlled13/13, quota5/5 и proxy guards2/2 выше повторная приёмка М15 завершена. Код не требовал исправлений.
- Evidence: .cache/m15-probe/1a51dea074d8433cbc6c06599e961b93/results.json; .cache/m15-review-20261102/{runtime-restored,demo-restored,live-restored,db-audit-restored}.log.
- М15 Done; открытых блокеров этой приёмки нет. Tunnel после остановки требует интерактивного восстановления; автозапуск и хранение пароля не добавлялись. Следующие пакеты/commit/push/deploy не запускались.

## Проверка публикации — 2026-11-02
Общий make check: types PASS, lint FAIL только в параллельных М24/М26 (rental-terms-contracts.spec.ts/use-room-schedule.ts). Они не включены в коммит. Точное дерево публикации (без посторонних изменений) прошло make check: lint/types PASS, frozen/offline install без изменения lockfile. Scoped diff-check и credential-pattern review PASS. В scope только этот план, M15 status entry и M15 dashboard note. Evidence .cache/m15-review-20261102/publish/.
