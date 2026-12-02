# Аудит реализованного TakeRoom по prog — 2026-11-02

## Вывод

В исходном аудите подтверждены **3 новых дефекта: 2 × P2, 1 × P3**. По последующему поручению все три исправлены; результаты и границы решения K1 приведены в конце отчёта. P0/P1 в проверенных путях не подтверждены. Самая существенная находка — устаревший часовой пояс в редакторе расписания после смены города мастера: интерфейс и сервер временно расходятся в трактовке времени.

Общий typecheck/lint PASS, 280 целевых тестов PASS, HTTP auth23/23 и publication17/17 PASS. Это свидетельство работоспособности проверенной основы, а не приёмка всего продуктового брифа или гарантия отсутствия иных ошибок.

Аудит выполнен на taskstree-local, hostname vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom. База: HEAD 5008bab3211fef23af01ae27b76976a81fcdd10e плюс существующее рабочее дерево. Все исходники, на которые указывают R1–R3, совпадают с HEAD; замечания не зависят от отложенного media overlay.

## R1 — P2: после смены города остаётся старый часовой пояс

**Место:** [use-practitioner-profile.ts](../apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts), строки25–28.
Связанные ключи: [view-practitioner/use-profile.ts](../apps/web/src/features/view-practitioner/model/use-profile.ts):6 и [use-practitioner-schedule.ts](../apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts):16–20.

Сохранение города инвалидирует только practitioner-profile. Кеши practitioner-details и practitioner-schedule остаются свежими по staleTime30секунд. При быстром возврате запросы не повторяются. Само истечение staleTime не вызывает обновление уже открытой страницы.

Воспроизведение:
1. Открыть профиль и расписание мастера с Москвой/Europe/Moscow.
2. Через аккаунт сохранить Владивосток/Asia/Vladivostok.
3. Сразу вернуться в профиль и расписание.
4. Профиль продолжает показывать Москву, редактор — Europe/Moscow.
5. Сохранить расписание: сервер уже трактует локальные часы в Asia/Vladivostok; подпись обновляется по ответу сохранения.

В Chromium возврат занял662мс. GET-счётчики профиля и расписания не выросли:2→2. При PUT UI показывал Europe/Moscow, а контролируемый API уже использовал Asia/Vladivostok. Это риск редактирования часов при неверно показанной зоне, а не обнаруженное повреждение сохранённых интервалов.

Нарушаются SCH-03/SCH-05: расписание и показанная зона должны соответствовать текущему городу мастера.
Исправление должно согласованно обновлять зависимые кеши после смены города.

**Доказательства:** [.cache/audit-2026-11-02/ui/city-cache-results.json](../.cache/audit-2026-11-02/ui/city-cache-results.json), city-cache-old-timezone.png. Реальный frontend/Chromium, контролируемый API; pageErrors0, unexpectedAPI0. Серверная смена зоны в этой пробе моделировалась, существующая БД не изменялась.

## R2 — P2: повторная кнопка поиска не повторяет запрос после ошибки

**Место:** [use-address.ts](../apps/web/src/features/location-editor/model/use-address.ts), строки81–85.
Связанные настройки: строки19–29 того же файла и [query-client.ts](../apps/web/src/app/query-client.ts):7.

Кнопки «Найти город» и «Найти адрес» лишь присваивают прежнее значение state. Query key остаётся тем же, refetch не вызывается. retry отключён, refetchOnWindowFocus также отключён.

Воспроизведение: поиск Москвы получает временный503; повторный клик оставляет счётчик запросов равным1 и ошибку на экране. Изменение ввода (даже добавление пробела, которое сбрасывает submitted query) позволяет сделать второй успешный запрос. То же поведение подтверждено для адреса.

Пользователь не может штатно повторить поиск после восстановления сервиса без изменения текста или перезагрузки. Plan0016/S03 требует error/retry без потери ввода. Обработчик повторного поиска должен действительно повторять запрос, сохраняя защиту от устаревших ответов.

**Доказательства:** [.cache/audit-2026-11-02/ui/retry-results.json](../.cache/audit-2026-11-02/ui/retry-results.json), city-retry.png, address-retry.png. Реальный Chromium, контролируемые503; pageErrors0, unexpectedAPI0. Geoapify/OSM не вызывались.

## R3 — P3: создание аккаунта не продлевает активную сессию администратора

**Место:** [admin-account-creation.controller.ts](../apps/api/src/modules/operations/presentation/admin-account-creation.controller.ts):10–11.
Связанные вызовы: [prepare-account-creation.use-case.ts](../apps/api/src/modules/accounts/application/prepare-account-creation.use-case.ts):31 и [create-account.use-case.ts](../apps/api/src/modules/accounts/application/create-account.use-case.ts):18.

POST /api/v1/admin/accounts имеет OriginGuard, но не обычный SessionGuard, обновляющий активность. Обе проверки сессии в use cases используют touch=false по умолчанию. Права администратора проверяются; это не обход авторизации.

В inline-пробе актуального кода успешные создания на0/10/20/29-й минутах не обновляли lastSeenAt, touchCount=0. На31-й минуте следующее создание получило INVALID_CREDENTIALS, хотя предыдущее прошло две минуты назад. Контроль через обычную validateSession успешно прошёл все пять моментов, touchCount=5.

ADR0017:41–45 задаёт30 минут бездействия и обновление lastSeenAt после успешной проверки. Успешное создание должно учитываться как активность. Изменение должно сохранить повторную проверку прав после ожидания lock/хеширования.

Ограничение: обычный web UI дополнительно обновляет список аккаунтов и маскирует проблему. Подтверждён сценарий прямого API, работающего только через создание аккаунтов.

**Доказательство:** [.cache/audit-2026-11-02/access-probe.log](../.cache/audit-2026-11-02/access-probe.log). Актуальные исходники, in-memory порты и управляемые часы в Docker; без БД/сети.

## K1 — ранее известное ограничение выпуска: локальная история миграций

Это отдельный уже зафиксированный риск текущего рабочего дерева, не четвёртый новый дефект и не требование вернуть медиа в scope.

Локальный [journal](../apps/api/drizzle/meta/_journal.json):61–100 отличается от HEAD: присутствуют pending0008/0010/0012/0013; опубликованная0009 также изменена media-добавлениями. Наиболее поздняя опубликованная миграция0012_m34_publication имеет timestamp1793622451428, а локальная0013 —1793620289502. Все pending записи старше последней опубликованной.

Inline-проба настоящего PgDialect установленного Drizzle с моделью уже обновлённой БД выполнила **0 migration statements**: runner выбирает миграции по timestamp. Успешный upgrade внутри локальной цепочки не подтверждает переход с опубликованной цепочки на этот overlay.

Перед выпуском pending изменений нужна новая согласованная forward-only цепочка от опубликованной базы. Уже применённые миграции переписывать нельзя. Реальная demo-БД не мигрировалась; состояние её journal в этой проверке не заявляется.

**Доказательства:** [.cache/audit-2026-11-02/migration-history.log](../.cache/audit-2026-11-02/migration-history.log), published-journal.json; правила database.md §4 и текущая запись status о pending migrations.

## Охват

- Auth/session/password/credentials, ownership/admin access, повторная авторизация в UoW.
- Публикация/закрытие, readiness, hidden URLs, public DTO/maps, видимость тарифов по роли.
- Frontend auth, holding/location/room, practitioner content/services/city, schedules/rental terms.
- М23–М28: сетка15мин, интервалы [start,end), замена исключений, перерывы/overnight, calendar horizon, bigint/half-up, servicing, независимые блокировки, practitioner rental-only conflicts, fail-closed availability.
- Соответствующие contracts/repositories, конфигурация/Docker, хранение/очистка карт и миграции.
- Регрессии прошлого ревью R1–R3 проходят в текущем дереве. Их публикация/деплой этим аудитом не выполнялись.

## Выполненные проверки

Все команды запускались через ssh taskstree-local с первым cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Node/TypeScript/Vitest/Chromium исполнялись только Docker через Make.

1. make -C prog SHELL=/bin/sh check — PASS, TypeScript contracts/API/web и ESLint.
2. make -C prog SHELL=/bin/sh config-check — PASS.
3. make -C prog SHELL=/bin/sh test F="apps/api/src/modules/rentals/domain apps/api/src/modules/rentals/application apps/api/src/platform/time" —8 файлов,269/269 PASS.
4. make -C prog SHELL=/bin/sh test F="apps/api/src/modules/places/domain/visibility.spec.ts apps/api/src/modules/places/domain/place-content.value-object.spec.ts apps/api/src/modules/catalogs/domain/catalog-name.spec.ts apps/web/src/features/practitioner-city/ui/CityPicker.spec.ts" —4 файла,11/11 PASS.
5. Через make -C prog SHELL=/bin/sh sh последовательно:
   - pnpm --filter @app/contracts run build && pnpm --filter @app/api run build — PASS.
   - node scripts/auth-http-probe.mjs all 5008bab3211fef23af01ae27b76976a81fcdd10e dirty —23/23 PASS.
   - node scripts/publication-probe.mjs —17/17 PASS, включая local-chain upgrade/reconnect, скрытие/восстановление, public prices, ownership, transaction rollback и own-resource cleanup.
6. Inline Node/Playwright через make sh: R1/R2 REPRODUCED; R3 reproduction/control PASS; миграционный selector подтвердил K1.

Логи находятся в .cache/audit-2026-11-02/: check.log, config-check.log, domain-tests.log, access-regression-tests.log, http-probes.log, access-probe.log, migration-history.log, ui/*.json.
HTTP raw results: .cache/m10-probe/b4157c41ca314272acad003dd92b093f/results.json и .cache/m34/c39e8f27-b945-4479-bf67-f59dfb93038a/results.json.
SHA256 исходников замечаний: .cache/audit-2026-11-02/finding-source-sha256.txt.

Проверочные БД создавались существующими harness с ownership-маркерами, затем удалены; оба HTTP-набора подтвердили cleanup. Owned Vite/Chromium закрыты. Никакие зависимости, продуктовые исходники, данные demo, live-provider quota или миграции существующей БД не менялись. Созданы только материалы аудита и штатные артефакты проверок/сборки.

Технические ошибки подготовки проб: в tools нет git (published journal затем прочитан на local через SSH); в первой UI-пробе скорректирован перехват /api/; во второй — сравнение фактических initial GET counters. Это ошибки диагностического harness, не дополнительные дефекты продукта. Финальные пробы завершились успешно.

## Границы выводов

Не проводились полный test suite, нагрузочные проверки, live Geoapify/OSM, production deployment, полный browser tour всех экранов, независимая приёмка всех API и всех вариантов миграции. UI-пробы проверяют реальный frontend с контролируемыми ответами, а не полный live end-to-end. Runtime API проверялся на отдельных owned БД.

Будущие booking persistence/races, публичные каталоги/search/calendar UI и остальные незавершённые milestones не объявляются реализованными или принятыми. DST/B008 и пользовательские медиа/B009 отложены владельцем; их отсутствие не считается дефектом. Сохранённые карты входят в текущий scope.

Код не исправлялся, commit/push и demo restart не выполнялись. Следующий шаг — отдельное поручение владельца на исправления.

## Исправления по поручению владельца — 2026-11-02

После аудита получено поручение «Все исправь и залей на гит». R1/R2/R3 исправлены; K1 защищён обязательным fail-closed preflight перед штатной миграцией.

- R1: после смены города удаляются inactive кеши details/schedule и инвалидируются соответствующие запросы. Пока новый GET не завершён, редактор показывает загрузку без старой зоны и без кнопки сохранения. Один browser regression проверяет и задержанный ответ.
- R2: каждый явный поиск получает новую попытку/query key; предыдущий выбор сбрасывается. Один browser regression проверяет повтор города и адреса после503 с тем же текстом и сохранением полей формы.
- R3: успешное создание обновляет session lastSeenAt в той же write transaction. Ошибочные попытки и истёкшие сессии не продлеваются. Один regression проверяет создания20/40мин, отказ дубликата65мин и expiry70мин.
- K1: make db-migrate получает архив SQL/journal из Git HEAD, проверяет неизменность tag/timestamp/SHA256 опубликованного префикса, строгий рост timestamps и соответствие применённой истории БД. Несовместимая цепочка отклоняется до drizzle-kit migrate. Существующие SQL/meta не переписывались, B009 не реализовывался, legacy-БД на другую цепочку не переводились. Текущее несовместимое pending-дерево теперь явно блокируется; его будущий выпуск потребует регенерации от canonical history в рамках соответствующей задачи.

Выполнено в отдельных Git worktree внутри проекта на local. Orca relay был недоступен (ECONNREFUSED), состояние Orca не менялось. По одному regression test на R1/R2/R3 и один на K1: все воспроизвели RED до исправления, затем GREEN.

Проверки итогового набора:
- working make check и exact publication-tree pnpm run check через make sh — PASS;
- exact tree vitest: R1/R2/R3 —3/3 PASS; node --test scripts/migration-history.spec.mjs —1/1 PASS;
- сборки contracts/API — PASS;
- auth-http all23/23, admin-accounts create6/6, location-editor browser11/11 — PASS, JS0/owned cleanup PASS;
- K1 canonical CLI с READ ONLY existing DB0000–6 — PASS; dirty journal — ожидаемый отказ до DB; реальная Make recipe со stub-командами подтверждает остановку до migrate;
- независимое review9 файлов и diff-check — PASS.

Evidence: .cache/audit-fixes-2026-11-02/{working-check.log,publication-check.log,publication-acceptance.log}; отдельные RED/GREEN в ui/.cache/ui-fixes/, auth/.cache/r3/, migration/.cache/k1/.
HTTP/browser evidence относительно publication tree: .cache/m10-probe/b0ab0e70963d4f8faafbcc6c0a749649/results.json; .cache/m11-probe/469acd723e07457b9ff8bb321b1fb4f5/results.json; .cache/m18/browser-8494cd58-c3f7-4f66-8868-e6de08d5edd4/results.json.

Чужие pending media/М29/М33/М36 и их память сохранены вне scoped публикации. Demo не перезапускалась и не мигрировалась. Исправления опубликованы в GitHub LuckyTimes/TakeRoom main:0d29bd381978ecb45bd43bae5d029d6d1c6123d6; remote SHA подтверждён. Коммиты c9fec40 (R1), b901eb9 (R2), 8ee4a11 (R3), 0d29bd3 (K1). Все девять опубликованных code/test/Make файлов побайтно совпали с проверенным publication tree.
