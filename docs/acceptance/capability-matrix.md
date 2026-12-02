# MB4-057 · Направленная матрица capability

Локальная дельта UI-007 и UI-035 прошла техническую проверку. Полная MB4-057 остаётся **BLOCKED**. Матрица D08-r2 охватывает 187 обязательств и 365 ячеек. Для 13 ячеек добавлены результаты с указанием конкретного слоя и сценария. Сохраняются 46 PASS и 319 BLOCKED по исходным критериям ячеек, 8 из 12 пройденных обязательных критериев и 18 отложенных внешних проверок владельца. [Матрица JSON](capability-matrix-evidence.json) · [Исходная приёмка](../../.cache/messagebox-v4/MB4-057/synthetic-acceptance-current-20261128/report.md)

## Проверенные сценарии

| Критерий и ячейки | Наблюдение | Граница |
| --- | --- | --- |
| UI-007 · CAP-010–013, исходящие direct resolve/start | Telegram phone и username одновременно получают один канонический диалог. WA сохраняет LID и отклоняет второй target по PN. MAX сохраняет разные chat ID и peer ID. Чужие и устаревшие account/route/epoch/address отклоняются. | 19 lookup и 11 сценариев штатного AppModule на PostgreSQL 052_001 с синтетическими provider ports. [Lookup](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/workspace/.cache/messagebox-v4/MB4-057/resolve-lookup-02/results.json) · [AppModule](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/workspace/.cache/messagebox-v4/MB4-057/resolve-bound-02/results.json) |
| UI-007 · CAP-020, Telegram direct outgoing text | До собственного Start Send вернул `OWNERSHIP_CHANGED` и оставил снимок данных прежним. После явного Start ровно по одной записи message, attempt и outbox, результат `queued`. | Внутренний Send через штатную композицию с синтетическим получателем. [Сценарий AppModule](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/workspace/.cache/messagebox-v4/MB4-057/resolve-bound-02/results.json) |
| UI-035 · CAP-158 и CAP-160, диагностика TG/MAX | B22 и B23 показали разные причины на HTTP 200 при одинаковых unknown facts. B24 показал отдельный текст для HTTP 503. B25 сохранил `true/false/null` и отдельную readiness. B26 сохранил MAX после позднего ответа Telegram. Во всех пяти кейсах ноль записей к аккаунтам. | Текущая SPA, headless Chromium с sandbox, синтетический HTTP. [B22–B26](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/runs/browser-01/browser-results.json) |
| UI-035 · CAP-097, bounded recovery MAX | B25/B26 показывают поддержку операции и отдельную неизвестную readiness. | Отображение синтетического capability DTO. [B25](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/runs/browser-01/B25-observed-support-with-unknowns.json) |
| UI-035 / QA-029 · CAP-158, CAP-161, CAP-162 | B07–B10 и B12 подтвердили проверку binding, отбрасывание поздних capabilities и readiness после CAS, ноль POST со старым stop permit и GET→POST с текущим. B02/B11 сохранили отдельную ревизию соседнего WA. | 12 групп штатного AppModule и PostgreSQL, loopback Telegram, синтетический источник readiness и соседний WA mapping. 38 транспортных тестов переиспользованы после совпадения 243 входов. [B01–B12](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/runs/platform-probe-01.log) |

Три видимые причины UI-035 — «Коннектор недоступен для проверки возможностей.», «Аккаунт не подключён.» и «Возможности аккаунта недоступны.». Readiness коннектора и connected аккаунта наблюдались раздельно. [Наблюдения B22–B24](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/runs/browser-01)

## Открытые критерии

| Критерий | Условие | Владельцы |
| --- | --- | --- |
| UI-007 · внешний resolve и первый Send | Утвердить HTTP-метод, путь, DTO, authority и CSRF для создания. Подключить маршрут и подтвердить new-talk в кабинете с первым Send после явного Start. | Владелец контракта, MB4-054/044/071/040 |
| UI-007 · native resolve и dispatch | Для каждого WA/TG/MAX подключить действующий provider port с текущими account/epoch, capabilities и канонической direct identity. Подтвердить отправку за границей локального outbox. | MB4-049/050/051/102, боевой этап у владельца |
| UI-035 · история и partial | Довести авторитетный history readback до интерфейса и проверить явный partial/stale после refresh. Подтвердить TG до 100×100, MAX до 100×100 после cutoff и WA только по полученному SDK HistorySync. Сохранить `first_connected_at` через re-auth/restart. | MB4-038/048/049/050/051/052/056/078/102 |
| UI-036/P04 · внешний platform HTTP | Утвердить platform-only GET/PATCH и DTO и затем проверить штатный маршрут и форму. В синтетическом B01 предложенный GET вернул 404. | Владелец контракта, MB4-052/078 |
| Продвинутые возможности | Отдельная приёмка per-kind Media, community child, bound audio/PCM и журнала вызовов TG. | По `provider-regression.advanced` в матрице |

MB4-066 получает прежние строки Media/Calls с их границами. MB4-098 получает полную матрицу с обновлёнными ссылками, ревизиями и открытыми условиями. [Квитанция и саморевью](../../.cache/messagebox-v4/MB4-057/current-capability-and-resolve-owned-delta-20261130/report.md)
