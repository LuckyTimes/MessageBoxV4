# Ревью кода TakeRoom по prog — 2026-11-01

## Результат

При первоначальном ревью подтверждены **3 замечания: 2 × P2, 1 × P3**. По последующему поручению владельца все три исправлены; результаты приведены в разделе исправлений в конце отчёта. В проверенных путях P0/P1 не подтверждены.
Это ревью реализованной части проекта, а не приёмка всего продуктового брифа.

| ID | Приоритет | Проблема | Доказательство |
|---|---|---|---|
| R1 | P2 | Повторный поиск города оставляет просроченный selectionToken | Chromium, реальный frontend, перехваченные API-ответы |
| R2 | P2 | NUL проходит валидацию сохраняемого текста и вызывает ошибку PostgreSQL | Реальные контракты + SELECT в READ ONLY transaction |
| R3 | P3 | Некорректный Unicode в названиях справочников незаметно изменяется при передаче в PostgreSQL | Контракт, доменный валидатор и реальный PostgreSQL round trip |

P2 — дефект рабочего сценария/валидации, подлежащий исправлению. P3 — ограниченный случай некорректного ввода через административный API. В сессии первоначального ревью исходный код не исправлялся; последующие исправления записаны ниже.

## R1 — [P2] Обновлять выбор после повторного поиска города

**Основное место:** [CityPicker.tsx:26](../apps/web/src/features/practitioner-city/ui/CityPicker.tsx#L26).
Связанные места: [CityOptions.tsx:20](../apps/web/src/features/practitioner-city/ui/CityOptions.tsx#L20), [use-city-search.ts:34](../apps/web/src/features/practitioner-city/model/use-city-search.ts#L34).

**Сценарий.** Мастер выбирает город, оставляет форму открытой дольше TTL выбора (30 минут по ADR0021) и получает GEOGRAPHY_SELECTION_EXPIRED при сохранении. Он снова нажимает «Найти город», получает свежий результат того же города и сохраняет его.

**Что происходит.** onSearch запускает новый запрос, но не сбрасывает родительский value. Radio сравнивает только providerPlaceId; для того же города он остаётся отмеченным. Повторное нажатие уже отмеченного radio не вызывает onChange. Поэтому в value остаётся прежний объект с просроченным токеном и повторное сохранение опять отправляет его. Этот же CityPicker используется при регистрации мастера администратором.

**Подтверждено.** В Chromium открыта настоящая страница /account через Vite. API session/profile/search/save перехвачены в памяти браузера: первый поиск возвращает условный старый токен, сохранение — 422 GEOGRAPHY_SELECTION_EXPIRED, второй поиск — новый токен того же города. После повторного выбора и сохранения оба PUT отправили старый токен. Результат: searches=2, saves=2, reusedExpiredToken=true, radioCheckedAfterNewSearch=true, pageErrors=[].

Реальные Geoapify/API/DB записи не выполнялись; истечение TTL моделировалось ответом API, ожидание 30 минут не выполнялось. Подтверждён именно дефект frontend state.

**Последствие.** Предложенное восстановление через повторный поиск не работает. Обход — изменить строку поиска либо выбрать другой город, затем нужный.

**Рекомендуемое исправление.** При новом поиске сбрасывать выбор и требовать выбрать свежий результат; альтернативно явно заменять выбранный объект свежим при совпадении города. Radio не должен представлять старый токен как актуальный выбор.

**Правила:** rules/frontend.md §2–4, rules/code-quality.md §5; ADR0021 (TTL и повторный выбор), М22a.
**Артефакт:** [.cache/code-review-2026-11-01/city-selection.json](../.cache/code-review-2026-11-01/city-selection.json).

## R2 — [P2] Отклонять NUL до сохранения в текстовые колонки

**Основное место:** [holdings.ts:6](../packages/contracts/src/holdings.ts#L6).
Связанные места: holdings.ts:12,18; [place-content.value-object.ts:5](../apps/api/src/modules/places/domain/place-content.value-object.ts#L5); [accounts.ts:27](../packages/contracts/src/accounts.ts#L27); [practitioner-profile.entity.ts:22](../apps/api/src/modules/practitioners/domain/practitioner-profile.entity.ts#L22).

**Сценарий.** Авторизованный пользователь отправляет JSON с name="Имя\u0000" при создании локации, изменении холдинга или создании мастера. Аналогично воспроизводится для текстового контакта, например phone. Это NUL внутри строки, а не строка из шести печатных символов backslash-u-0-0-0-0.

**Что происходит.** isWellFormed() проверяет корректность UTF-16, но NUL является корректным Unicode-символом. trim и ограничение длины его не запрещают. Его пропускают и HTTP-контракты, и соответствующие доменные валидаторы. Значение передаётся в PostgreSQL text/varchar через обычные repository adapters.

**Подтверждено.** CreateLocationRequest, UpdateHoldingRequest, PublicContactsPatch и CreateAccountRequest для мастера приняли строку с NUL. Реальный параметризованный SELECT $1::text в BEGIN READ ONLY / ROLLBACK завершился SQLSTATE 22021. Никаких INSERT/UPDATE/DDL не выполнялось.

**Последствие.** Вместо контролируемого отказа на входе сохранение доходит до ошибки драйвера. По цепочке обработки в коде ожидается общий HTTP 500: DomainExceptionFilter ловит DomainError/HttpException, а PostgreSQL error не преобразуется в ошибку валидации. Полный HTTP-запрос с записью в рамках этого ревью не выполнялся; вывод о HTTP 500 следует из проверенного кода, SQLSTATE получен фактически.

**Рекомендуемое исправление.** Согласованно запретить U+0000 в контрактах и доменных валидаторах полей, которые сохраняются как PostgreSQL text/varchar. Не вводить этот запрет автоматически для паролей: они хешируются, а правила паролей согласованы отдельно. Некорректные поля отклонять до repository.

**Правила:** rules/security.md (валидация внешнего ввода), rules/backend.md §4–5, rules/code-quality.md §5.
**Артефакт:** [.cache/code-review-2026-11-01/input-boundaries.json](../.cache/code-review-2026-11-01/input-boundaries.json).

## R3 — [P3] Проверять корректность Unicode в именах справочников

**Основное место:** [catalog-name.ts:4](../apps/api/src/modules/catalogs/domain/catalog-name.ts#L4).
Связанные места: [equipment.ts:6](../packages/contracts/src/equipment.ts#L6), [activities.ts:6](../packages/contracts/src/activities.ts#L6), [services.ts:6](../packages/contracts/src/services.ts#L6).

**Сценарий.** Администратор через API создаёт/переименовывает запись справочника с name="\ud800" — одиночным старшим суррогатом.

**Что происходит.** Длина проходит, а regex \p{Cc} не включает суррогаты. Проверки isWellFormed() нет ни в этих контрактах, ни в catalogName. При преобразовании строки в UTF-8 для PostgreSQL одиночный суррогат заменяется на U+FFFD.

**Подтверждено.** CreateEquipmentRequest.safeParse успешен; реальный catalogName возвращает исходную строку. Параметризованный PostgreSQL SELECT $1::text в READ ONLY transaction вернул другую строку: codePointAt(0)=65533 (U+FFFD). Записей в БД не делалось. В activities/services используется такая же проверка имени; эти два HTTP endpoint отдельно не вызывались.

**Последствие.** Модель принимает значение, которое не сохраняется без изменения. Create/rename возвращают snapshot исходной сущности после repository.save; повторное чтение получает заменённое имя. Несовпадение ответа и сохранённого значения вытекает из этого пути; полный create/read cycle с INSERT здесь не выполнялся.

**Рекомендуемое исправление.** Отклонять строки с unpaired surrogates через isWellFormed() в домене и трёх контрактах названий; существующие корректные Unicode code points, включая emoji, сохранять.

**Правила:** ADR0020 (имена в Unicode code points), rules/contracts.md, rules/security.md.
**Артефакт:** [.cache/code-review-2026-11-01/input-boundaries.json](../.cache/code-review-2026-11-01/input-boundaries.json).

## База и охват

- Подтверждённый SSH host: taskstree-local → vladimir-CompName.
- Подтверждённый cwd: /home/vladimir/Documents/TakeRoom; корень Git — prog/.
- HEAD в начале и при завершении анализа: 51d7854e5881f95f71b2c13d0e70b2ba4e1f16d7.
- Прочитаны применимые AGENTS.md, status/project и релевантные правила code-quality, architecture, backend, frontend, contracts, database, security, testing, workflow, docker, versions. Playbook не применялся согласно исключению TakeRoom.
- Выборочно проверены критические пути accounts/auth; operations; places; practitioners; catalogs; geography; rentals/schedule и zone adapter; HTTP contracts/client; session/cache/router; формы администрирования и выбора города; Docker/Compose/nginx и код относящихся к ним проверок.
- В частности проверены направления импортов, facade/context boundaries, повторная авторизация внутри бизнес-транзакций, ownership checks, hash/session lifecycle, Origin/custom header, передача секретов, проекция публичных справочников, contact inheritance и обработка ошибок.
- В этих путях не подтверждены обход авторизации, cross-module SQL access или SQL injection. Это не утверждение об отсутствии уязвимостей во всём проекте.
- Идут параллельные реализации М20, М17 и М22b: рабочее дерево менялось во время ревью. Незавершённость room/media endpoints, migrations и wiring не включена в находки готовой функциональности. На момент подтверждения R1–R3 targeted git diff их исходных файлов был пуст. При финализации в holdings.ts уже добавлены photo DTO ниже строки 48; проверки текста из R2 (строки 3–20) этим изменением не затронуты. Финальный gate этих параллельных пакетов не выполнялся.
- Обхода всех файлов подряд и полного security/нагрузочного аудита не было. Последующие пакеты, весь бриф, незавершённый media foundation и будущие бронирования не принимались.

## Выполненные проверки

1. Стандартный gate:

       ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'

   PASS: contracts/API/web typecheck и ESLint. Выполнен один раз; это gate рабочего дерева на момент запуска, а не аттестация последующих параллельных правок М20. [check.log](../.cache/code-review-2026-11-01/check.log).

2. Только выбранные существующие unit tests:

       ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F="apps/api/src/modules/rentals/domain/schedule.spec.ts apps/api/src/platform/time/zoned-time.adapter.spec.ts apps/web/src/shared/api/http-client.spec.ts"'

   PASS: 3 файла, 54 теста (37 + 16 + 1). Полная probe/integration/browser матрица не запускалась. [targeted-tests.log](../.cache/code-review-2026-11-01/targeted-tests.log).

3. Два целевых воспроизведения через существующую команду:

       ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh sh'

   В stdin /bin/sh переданы Node ESM snippets; файлы тестов/скриптов не создавались. Node и Chromium работали только в tools Docker на local.
   - input-boundaries: реальные контракт/валидатор, PostgreSQL SELECT в READ ONLY / ROLLBACK; обе аномалии подтверждены, databaseWrites=0.
   - city-selection: реальный frontend + Chromium, API intercepts в памяти; дефект подтверждён, providerCalls=0, databaseWrites=0, pageErrors=[].
   - Первый browser запуск не дошёл до формы из-за слишком широкого intercept **/api/**, который перехватил Vite source path shared/api. Это ошибка вспомогательной проверки; после ограничения **/api/v1/** воспроизведение завершилось успешно. Продуктовый код для этого не менялся.
   - Собственные Vite/browser/pool/transaction закрыты в finally.

## Ограничения и Noticed, not fixed

- При первоначальном ревью R1–R3 не исправлялись. Последующее поручение владельца выполнено; текущий статус всех трёх — исправлено.
- Статический анализ правил и целевые тесты не заменяют независимые HTTP/concurrency/migration проверки. API/probe тесты, создающие данные, перезапуск demo, миграции и live Geoapify не запускались.
- Переход на зимнее/летнее время и будущие booking/media consumers исключены из текущей приёмки; их отсутствие не записано как дефект.
- Не включены как новые дефекты уже зафиксированные решения: общий proxy IP для auth rate limit без доверия произвольному X-Forwarded-For; очистка UI-сессии при 401, включая неверный currentPassword; приватные drafts без географии до М19; target image tags из rules/versions.md.
- Поручение на исправления получено после ревью и выполнено. Вопросов, блокирующих завершение этой задачи, нет.

## Изменённые материалы

- memory/code-review-2026-11-01.md — этот отчёт.
- memory/plans/2026-11-01-code-review.md — scope, ограничения, завершение ревью.
- memory/status.md — добавлена запись результата с сохранением параллельной истории.
- .cache/code-review-2026-11-01/ — логи, JSON-доказательства и служебная фиксация версии.

В первоначальной сессии ревью код, зависимости, конфигурация, runtime demo и данные приложения не изменялись. Результат последующей сессии исправлений приведён ниже. Commit/push не выполнялись.


## Исправления по поручению владельца — 2026-11-01

Поручение после ревью: «исправляй согласно prog». **R1, R2 и R3 исправлены в рабочем дереве.** Деплой этих правок не выполнялся.

| Замечание | Результат | Постоянная регрессия |
|---|---|---|
| R1 / P2 | Новый поиск сбрасывает CityPicker.value; тот же город выбирается со свежим токеном | CityPicker.spec.ts — Chromium, 1/1 PASS |
| R2 / P2 | NUL отклоняется до сохранения в затронутых контрактах и доменных валидаторах | place-content.value-object.spec.ts — RED → GREEN, 1/1 PASS |
| R3 / P3 | Unpaired surrogates отклоняются в catalogName и трёх catalog contracts | catalog-name.spec.ts — RED → GREEN, 1/1 PASS |

### Изменения кода

Пути относительно prog/; каждый пункт относится к R1–R3.

- apps/web/src/features/practitioner-city/ui/CityPicker.tsx — сброс выбранного города при поиске.
- packages/contracts/src/accounts.ts — запрет NUL в имени мастера.
- packages/contracts/src/holdings.ts — NUL в названиях, описании, контактах; отдельно website, поскольку URL parser сам по себе не гарантирует отказ такому вводу.
- packages/contracts/src/practitioners.ts — согласованный отказ NUL в актуальном profileText.
- apps/api/src/modules/places/domain/place-content.value-object.ts — запрет NUL для сохраняемого текста.
- apps/api/src/modules/accounts/domain/account-credentials.policy.ts — та же проверка имени при подготовке аккаунта.
- apps/api/src/modules/practitioners/domain/practitioner-content.value-object.ts — запрет NUL в текущем helper имени/контента; параллельный М22b уже перенёс сюда валидацию из entity. Перенос и остальные additions сохранены.
- packages/contracts/src/{equipment,activities,services}.ts — isWellFormed() для названий.
- apps/api/src/modules/catalogs/domain/catalog-name.ts — та же гарантия в домене.

Добавлены ровно три regression test файла: CityPicker.spec.ts рядом с компонентом; place-content.value-object.spec.ts и catalog-name.spec.ts рядом с доменным кодом. Новые зависимости, конфигурационные файлы, endpoint shapes и миграции не добавлялись.

NUL не запрещался для паролей. Корректный Unicode, emoji, многострочные описания, пустые контакты для наследования и прежние лимиты сохранены. Сохранённые записи не изменялись.

### Проверки исправлений

Все команды выполнялись через ssh taskstree-local с cwd /home/vladimir/Documents/TakeRoom; Node/Chromium — только Docker tools через Make.

- make -C prog SHELL=/bin/sh check → PASS: contracts/API/web TypeScript и ESLint. Первый gate прошёл TypeScript, обнаружил два замечания только в новой browser fixture (mutable state type, string+number); они исправлены без ослабления правил, повторный gate PASS.
- make -C prog SHELL=/bin/sh test F=apps/web/src/features/practitioner-city/ui/CityPicker.spec.ts → 1/1 PASS. В реальной /account после synthetic GEOGRAPHY_SELECTION_EXPIRED повторный поиск того же города возвращает свежий token; radio сброшен, второй PUT содержит свежий token. Реальные API/provider/DB не вызываются.
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/places/domain/place-content.value-object.spec.ts → 1/1 PASS; до правки FAIL, NUL проходил.
- make -C prog SHELL=/bin/sh test F=apps/api/src/modules/catalogs/domain/catalog-name.spec.ts → 1/1 PASS; до правки FAIL, unpaired surrogate проходил.
- Через make sh: pnpm --filter @app/contracts run build и целевой Node ESM stdin → R2 contracts 18/18 PASS. В 12 invalid случаях проверен именно HTTP status400 существующего ZodValidationPipe; остальные шесть — допустимые строки/наследование/пароли.
- Через make sh: целевой Node ESM stdin → R3 contracts 24/24 PASS: create/rename трёх справочников, high/low surrogate rejected400, emoji и 120 Unicode code points сохраняются.
- Targeted git diff --check и проверка новых файлов/памяти → PASS.

На этапе подготовки R1 две первые попытки узкой HTML fixture не загрузили компонент. Они не выдаются за воспроизведение дефекта; постоянная регрессия использует настоящую /account и проходит. Исходный дефект R1 был доказан browser reproduction в предыдущем ревью. R2/R3 воспроизведены новыми постоянными тестами до исправлений. Полная suite/probe матрица и live Geoapify не запускались.

Артефакты:
- [.cache/code-review-fixes-2026-11-01/check-final.log](../.cache/code-review-fixes-2026-11-01/check-final.log)
- [.cache/code-review-fixes-2026-11-01/r1-green-final.log](../.cache/code-review-fixes-2026-11-01/r1-green-final.log)
- [.cache/code-review-fixes-2026-11-01/r2-r3-red.log](../.cache/code-review-fixes-2026-11-01/r2-r3-red.log)
- [.cache/code-review-fixes-2026-11-01/r2-green.log](../.cache/code-review-fixes-2026-11-01/r2-green.log)
- [.cache/code-review-fixes-2026-11-01/r3-green.log](../.cache/code-review-fixes-2026-11-01/r3-green.log)
- [.cache/code-review-fixes-2026-11-01/r2-contracts.json](../.cache/code-review-fixes-2026-11-01/r2-contracts.json)
- [.cache/code-review-fixes-2026-11-01/r3-contracts.json](../.cache/code-review-fixes-2026-11-01/r3-contracts.json)
- [План исправлений](plans/2026-11-01-code-review-fixes.md)

Открытых замечаний R1–R3 и вопросов этой задачи нет. М17/М20/М22b не объявляются принятыми этим исправлением. Demo images/БД не обновлялись, commit/push не выполнялись.
