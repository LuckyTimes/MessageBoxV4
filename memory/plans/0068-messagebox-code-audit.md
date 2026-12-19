# 0068. Аудит кода MessageBox V4+

- Статус — завершено 20.12.2026 по поручению владельца от 19.12.2026.
- Цель — проверить код фронтенда и бэкенда и устранить подтверждённые ошибки, сохранив текущие пользовательские изменения и публичные контракты.
- Область — apps/web/src, apps/api/src, связанные тесты и контракты. Правила из AGENTS.md и rules для TypeScript, веб-клиента, API, БД и тестов.
- Исключения — тестирование UI, внешние подключения, реальные данные, развёртывание и изменение ранее принятых протоколов.

## План и критерии завершения

- [x] Сверить типы, линт, состав модулей, обработку запросов и ответов.
- [x] Проверить состояние клиента, отмену запросов, повторное чтение и обработку данных. Исправить ошибки и выполнить точечные проверки логики без UI.
- [x] Проверить обработчики API, выборки и запись, порядок событий и пограничные случаи. Исправить ошибки и выполнить точечные регрессии на синтетических данных.
- [x] Выполнить make check через Docker, проверить собственные изменения и записать результаты.

## Итог на 20.12.2026

Аудит завершён. Исправлены подтверждённые ошибки, включая 8 ошибок TypeScript и 32 нарушения ESLint. Проверены 14 файлов серверного кода с правками, 14 файлов клиента, скрипт подготовки БД и 29 файлов тестов и их вспомогательного кода. Ранее сделанные изменения сохранены. Зависимости, общие настройки проверок, внешние контракты и файлы SQL-миграций не менялись.

| Область | Что исправлено | Подтверждение |
|---|---|---|
| История | При смене направления часть сообщений или служебных записей выпадала из выборки. Границы курсоров и чтение из БД согласованы для обоих потоков. | Двойной разворот на 193 записях через HTTP и PostgreSQL. Отдельно проверены 5 994 синтетических варианта, включая одинаковые метки времени. |
| Диалог | События с одним ID и разными типами перезаписывали друг друга. Для прежних страниц терялся фильтр мессенджера. | Отдельные тесты объединения, фильтрации и ключей записей. |
| Сеансы | Перевод часов назад продлевал локальный доступ. Посторонние данные сокета сдвигали срок установления соединения. | Контроль абсолютного срока и прошедшего времени с управляемыми часами и WebSocket. |
| HTTP-клиент | Принимались неверный тип содержимого и ответ о другом контакте, участнике, аккаунте, группе или кабинете. | Проверка MIME-типа, привязки к идентификатору и версии изменения кабинета. |
| Списки | При смене регистра UUID и на неполной последней странице возникали повторы аккаунтов. Клиент мог повторять запросы участников и событий по тому же курсору. | Проверены порядок UUID, короткая страница, восстановление чтения и продвижение курсора. |
| API | Тип полномочий администратора мешал сборке. При недоступной авторизации кабинета сервер сообщал о недоступности ресурса. | Сборка API, тесты отказа в доступе, отзыва сессий, прав и отката транзакций. |
| PostgreSQL | При создании пустой БД три схемы создавались и скриптом, и миграциями. | Применены 108 миграций, проверены права на 83 таблицы. Повторный запуск дал идентичный результат. |

## Проверки и границы

| Область | Файлов | Прошло |
|---|---:|---:|
| Логика клиента без UI | 13 | 219 |
| Модули API | 36 | 529 |
| Интеграционные тесты API | 38 | 571 |
| Контракты | 5 | 65 |
| **Итого** | **92** | **1 384** |

- `make check`, `make mb4-api-check`, `make mb4-web-check`, `make mb4-contracts-check`, `make mb4-api-build` и `make mb4-web-build` завершились с кодом 0. Все выбранные тесты прошли. Пропущенных проверок нет.
- `make mb4-api-http-smoke RUN_ID=audit-20261219-final-unavailable` подтвердил код готовности 503. `make mb4-api-http-db-smoke RUN_ID=audit-20261219-final-ready` подтвердил 200 и закрытие пула. Проверено 57 локальных HTTPS-запросов. Дополнительные прогоны не увеличивают число пройденных тестов в таблице.
- Для каждой спецификации учитывается последний прогон `make --silent test TASK_ID=MB4-000 SEED=MB4-D10-1 RUN_ID=<запуск> F=<файл>`. Сверены 1 153 исходных файла и 15 файлов конфигурации по протоколам. [Точные команды и результаты](../../.cache/messagebox-v4/MB4-000/audit-20261219/verification.md) · [Машиночитаемая сводка](../../.cache/messagebox-v4/MB4-000/audit-20261219/results.json) · [Патч аудита](../../.cache/messagebox-v4/MB4-000/audit-20261219/changes.patch).
- Исправлены устаревшие ожидания тестов. При отключении аккаунта старое наблюдение подключения устаревает до подтверждения остановки. После отзыва сессии проверены 403 при отсутствии CSRF и 401 с исходным CSRF. Для административного журнала учтены 19 событий. В тесте записи голоса проверяется связь загрузки, вложения и сообщения, у которых разные идентификаторы.
- Вспомогательные тестовые процессы сверяют текущую схему `052_003`. На подготовку отдельных HTTP-сценариев с повторным запуском NestJS выделено больше времени. Общие таймауты сохранены. Для голосовых записей и внешних ограничений использованы синтетические данные с серверной проверкой доступа. Для HTTPS скорректированы заголовки в копии тестового драйвера. Архивные доказательства остались без изменений.
- Браузер и UI не запускались. Не выполнялись обращения к внешним провайдерам, производственная отправка, приёмочные прогоны из `acceptance` и `live` и развёртывание. Тестовые файлы вне программных прогонов проверены статически. Аудит не заменяет приёмку выпуска.
- Vite предупредил о размере основного JS-файла 896,91 кБ после минификации, 265,16 кБ gzip. Предупреждение и порог 500 кБ сохранены. Существующее форматирование вне затронутых строк оставлено как было. Файл `the-playbook-v3.1.md` отсутствует в рабочем каталоге и корне проекта.
- Оба временных окружения PostgreSQL удалены вместе с данными доступа. Проверено отсутствие контейнеров, сетей и томов этих окружений. Ресурсы других запусков оставлены без изменений. Работа выполнялась через `ssh taskstree-local` на `vladimir-CompName` в `/home/vladimir/Documents/MessageBoxV4+/prog`. Коммиты не создавались.

## Изменённые файлы

| Файл и строка | Причина |
|---|---|
| [`apps/api/src/modules/access/application/current-access.use-case.ts#65`](../../apps/api/src/modules/access/application/current-access.use-case.ts#L65) | Уточнён тип доступных аккаунтов кабинета |
| [`apps/api/src/modules/administration/application/cabinet-credentials.ts#37`](../../apps/api/src/modules/administration/application/cabinet-credentials.ts#L37) | Уточнены типы полномочий и изменений |
| [`apps/api/src/modules/connections/application/connector-operations.ts#235`](../../apps/api/src/modules/connections/application/connector-operations.ts#L235) | Сохранён идентификатор проверенной сессии коннектора |
| [`apps/api/src/modules/connections/application/read-provider-capabilities.use-case.ts#34`](../../apps/api/src/modules/connections/application/read-provider-capabilities.use-case.ts#L34) | Исправлен отказ при недоступном входе кабинета |
| [`apps/api/src/modules/integration-entrypoints/presentation/voice-recording.controller.ts#38`](../../apps/api/src/modules/integration-entrypoints/presentation/voice-recording.controller.ts#L38) | Вынесена проверка версии диалога |
| [`apps/api/src/modules/integrations/index.ts#44`](../../apps/api/src/modules/integrations/index.ts#L44) | Разделены проверки источника и заголовков |
| [`apps/api/src/modules/media-entrypoints/application/cabinet-credentials.ts#23`](../../apps/api/src/modules/media-entrypoints/application/cabinet-credentials.ts#L23) | Уточнён жизненный цикл медиасессии |
| [`apps/api/src/modules/media-entrypoints/presentation/private-rich-content.controller.ts#170`](../../apps/api/src/modules/media-entrypoints/presentation/private-rich-content.controller.ts#L170) | Выделена авторизация выдачи закрытых вложений |
| [`apps/api/src/modules/messaging/application/cabinet-credentials.ts#79`](../../apps/api/src/modules/messaging/application/cabinet-credentials.ts#L79) | Проверяется наличие несовместимых заголовков |
| [`apps/api/src/modules/messaging/application/delivery-recovery-lookup.ts#12`](../../apps/api/src/modules/messaging/application/delivery-recovery-lookup.ts#L12) | Определяется способ входа для восстановления |
| [`apps/api/src/modules/messaging/application/history-page.ts#191`](../../apps/api/src/modules/messaging/application/history-page.ts#L191) | Согласованы границы выборки с пагинацией |
| [`apps/api/src/modules/messaging/application/private-delivery-credentials.ts#71`](../../apps/api/src/modules/messaging/application/private-delivery-credentials.ts#L71) | Уточнён тип адреса кабинета |
| [`apps/api/src/modules/messaging/domain/history.spec.ts#176`](../../apps/api/src/modules/messaging/domain/history.spec.ts#L176) | Проверены развороты между страницами истории |
| [`apps/api/src/modules/messaging/domain/history.ts#126`](../../apps/api/src/modules/messaging/domain/history.ts#L126) | Устранены пропуски при смене направления |
| [`apps/api/src/modules/messaging/infrastructure/outgoing-policy-authority.adapter.ts#190`](../../apps/api/src/modules/messaging/infrastructure/outgoing-policy-authority.adapter.ts#L190) | Согласован выбор текущей сессии отправителя |
| [`apps/api/test/acceptance/final-parity.spec.ts#224`](../../apps/api/test/acceptance/final-parity.spec.ts#L224) | Разделены проверки доказательств и результата |
| [`apps/api/test/acceptance/migration-rehearsal.spec.ts#173`](../../apps/api/test/acceptance/migration-rehearsal.spec.ts#L173) | Уточнены проверки отложенных данных миграции |
| [`apps/api/test/acceptance/security-review.spec.ts#254`](../../apps/api/test/acceptance/security-review.spec.ts#L254) | Исправлено чтение участника из ответа |
| [`apps/api/test/fixtures/call-history-http.mjs#377`](../../apps/api/test/fixtures/call-history-http.mjs#L377) | Сверены версия доступа и тестовая БД |
| [`apps/api/test/fixtures/history-closure.ts#212`](../../apps/api/test/fixtures/history-closure.ts#L212) | Проверяются текущая схема и файлы истории |
| [`apps/api/test/fixtures/provider-account-administration-lifecycle.ts#159`](../../apps/api/test/fixtures/provider-account-administration-lifecycle.ts#L159) | Повтор поддерживает исходный токен CSRF |
| [`apps/api/test/fixtures/tenant-admin-http-child.mjs#22`](../../apps/api/test/fixtures/tenant-admin-http-child.mjs#L22) | Сверяется версия БД дочернего процесса |
| [`apps/api/test/fixtures/tenant-admin-http.ts#55`](../../apps/api/test/fixtures/tenant-admin-http.ts#L55) | Подтверждается актуальная схема тестовой БД |
| [`apps/api/test/fixtures/voice-recording-child.mjs#134`](../../apps/api/test/fixtures/voice-recording-child.mjs#L134) | Изолированы синтетические записи и лимиты |
| [`apps/api/test/fixtures/voice-recording-ledger.ts#43`](../../apps/api/test/fixtures/voice-recording-ledger.ts#L43) | Подготовлены данные привязки и очистка |
| [`apps/api/test/integration/contacts-http.spec.ts#43`](../../apps/api/test/integration/contacts-http.spec.ts#L43) | Подключена проверка доступа к контактам |
| [`apps/api/test/integration/history-http-pagination.spec.ts#5`](../../apps/api/test/integration/history-http-pagination.spec.ts#L5) | Выделено время подготовки базы истории |
| [`apps/api/test/integration/history-http-reversal.spec.ts#26`](../../apps/api/test/integration/history-http-reversal.spec.ts#L26) | Проверена полнота двойного разворота истории |
| [`apps/api/test/integration/local-auth-security-http.spec.ts#13`](../../apps/api/test/integration/local-auth-security-http.spec.ts#L13) | Создаётся родительская папка тестовых данных |
| [`apps/api/test/integration/provider-account-lifecycle-recovery.spec.ts#182`](../../apps/api/test/integration/provider-account-lifecycle-recovery.spec.ts#L182) | Разделены отозванная сессия и отсутствие CSRF |
| [`apps/api/test/integration/provider-account-lifecycle.spec.ts#262`](../../apps/api/test/integration/provider-account-lifecycle.spec.ts#L262) | Проверен повтор после отзыва сессии |
| [`apps/api/test/integration/provider-accounts.spec.ts#97`](../../apps/api/test/integration/provider-accounts.spec.ts#L97) | Сверено состояние после смены поколения |
| [`apps/api/test/integration/tenant-admin-overview.spec.ts#238`](../../apps/api/test/integration/tenant-admin-overview.spec.ts#L238) | Учтён запуск второго сервера обзора |
| [`apps/api/test/integration/tenant-admin.spec.ts#21`](../../apps/api/test/integration/tenant-admin.spec.ts#L21) | Проверены оба новых события администрирования |
| [`apps/api/test/integration/voice-recording.spec.ts#60`](../../apps/api/test/integration/voice-recording.spec.ts#L60) | Проверена связь загрузки, вложения и сообщения |
| [`apps/api/test/live/provider-live.spec.ts#26`](../../apps/api/test/live/provider-live.spec.ts#L26) | Уточнены типы автономной проверки допуска |
| [`apps/web/src/features/accounts-ui/api/catalog.spec.ts#1`](../../apps/web/src/features/accounts-ui/api/catalog.spec.ts#L1) | Проверено сравнение UUID разного регистра |
| [`apps/web/src/features/accounts-ui/api/requests.ts#84`](../../apps/web/src/features/accounts-ui/api/requests.ts#L84) | Устранён повтор аккаунта из-за регистра |
| [`apps/web/src/features/client-admin-ui/api/access-requests.spec.ts#1`](../../apps/web/src/features/client-admin-ui/api/access-requests.spec.ts#L1) | Проверены адресат, версия и курсоры |
| [`apps/web/src/features/client-admin-ui/api/access-requests.ts#65`](../../apps/web/src/features/client-admin-ui/api/access-requests.ts#L65) | Сверяются получатели прав и порядок аккаунтов |
| [`apps/web/src/features/client-admin-ui/api/platform-requests.ts#52`](../../apps/web/src/features/client-admin-ui/api/platform-requests.ts#L52) | Проверены кабинет, состояние и версия |
| [`apps/web/src/features/client-admin-ui/api/requests.ts#28`](../../apps/web/src/features/client-admin-ui/api/requests.ts#L28) | Проверены идентификаторы участников и курсоры |
| [`apps/web/src/features/dialog-iframe-ui/index.ts#140`](../../apps/web/src/features/dialog-iframe-ui/index.ts#L140) | Экспортирован ключ записи истории диалога |
| [`apps/web/src/features/dialog-iframe-ui/model/projection.spec.ts#1`](../../apps/web/src/features/dialog-iframe-ui/model/projection.spec.ts#L1) | Воспроизведены коллизия событий и фильтрация |
| [`apps/web/src/features/dialog-iframe-ui/model/projection.ts#260`](../../apps/web/src/features/dialog-iframe-ui/model/projection.ts#L260) | Сохранены события и фильтр канала |
| [`apps/web/src/features/freshness-ui/api/requests.spec.ts#1`](../../apps/web/src/features/freshness-ui/api/requests.spec.ts#L1) | Воспроизведены ошибки срока подключения |
| [`apps/web/src/features/freshness-ui/api/requests.ts#145`](../../apps/web/src/features/freshness-ui/api/requests.ts#L145) | Ограничены ожидание соединения и срок билета |
| [`apps/web/src/features/full-iframe-ui/model/use-state.spec.ts#1`](../../apps/web/src/features/full-iframe-ui/model/use-state.spec.ts#L1) | Воспроизведён перевод часов назад |
| [`apps/web/src/features/full-iframe-ui/model/use-state.ts#20`](../../apps/web/src/features/full-iframe-ui/model/use-state.ts#L20) | Ограничена длительность доступа к кабинету |
| [`apps/web/src/features/inbox-ui/api/requests.ts#122`](../../apps/web/src/features/inbox-ui/api/requests.ts#L122) | Проверяется и последняя страница аккаунтов |
| [`apps/web/src/features/inbox-ui/model/read-recovery.spec.ts#86`](../../apps/web/src/features/inbox-ui/model/read-recovery.spec.ts#L86) | Проверен повтор на короткой странице |
| [`apps/web/src/features/inbox-ui/model/read-recovery.ts#100`](../../apps/web/src/features/inbox-ui/model/read-recovery.ts#L100) | Проверен порядок аккаунтов после повтора |
| [`apps/web/src/pages/dialog-iframe-ui/Page.tsx#74`](../../apps/web/src/pages/dialog-iframe-ui/Page.tsx#L74) | Уникальный ключ учитывает вид события |
| [`apps/web/src/shared/api/contact-json.spec.ts#154`](../../apps/web/src/shared/api/contact-json.spec.ts#L154) | Проверены тип ответа и идентификатор контакта |
| [`apps/web/src/shared/api/http-client.ts#273`](../../apps/web/src/shared/api/http-client.ts#L273) | Сверяется идентификатор запрошенного контакта |
| [`apps/web/src/shared/api/http-response.ts#20`](../../apps/web/src/shared/api/http-response.ts#L20) | Проверяются тип JSON и порядок UUID |
| [`apps/web/src/shared/api/index.ts#10`](../../apps/web/src/shared/api/index.ts#L10) | Доступна общая проверка порядка UUID |
| [`scripts/database/bootstrap-roles.mjs#62`](../../scripts/database/bootstrap-roles.mjs#L62) | Устранено повторное создание схем миграций |
| [`memory/status.md`](../status.md) | Зафиксирован результат аудита и проверок |
| [`memory/plans/0068-messagebox-code-audit.md`](0068-messagebox-code-audit.md) | Собраны результаты и ссылки на протоколы |

## Ход работ

- В рабочем дереве до аудита были изменения от прошлых этапов. Для сравнения используются файлы на момент начала работ. План 0067 завершён, его исторические результаты не меняются.
- Исправлены блокирующая ошибка типа контекста администратора и замечания ESLint в обработчиках авторизации, медиа, сообщений и проверках API. Исправлен пустой старт PostgreSQL в scripts/database/bootstrap-roles.mjs.
- Проверены HTTP-клиент, сопоставление карточки контакта, доступ к состоянию провайдера и переход по курсору истории. Регрессии воспроизведены и исправлены в shared/api, connections и messaging.
- Следующий шаг — сверить работу через скомпилированный API. Для текущей БД в history-closure.ts нужны фактические контрольные суммы текущего кода и проверенного набора миграций вместо отсутствующих промежуточных протоколов 2026 года. В voice-recording-child.mjs и voice-recording-ledger.ts проверить подключение существующего имитатора метаданных и завершение его транзакций. Архивные проверки и ожидаемые результаты сохраняются.
- Два HTTP-теста истории требуют отдельного бюджета подготовки PostgreSQL. В history-http-reversal.spec.ts и history-http-pagination.spec.ts ограничить подготовку 30 с и отдельный сценарий 20 с. Общие лимиты и проверки порядка, уникальности и полноты сохранить.
- При объединении истории диалога в projection.ts обнаружены пересечение идентификаторов звонка и сессии и неполное применение фильтра каналов. Проверить на чистых данных в projection.spec.ts. Согласовать ключ записи в index.ts и Page.tsx, без запуска UI.
- Тест voice-recording.spec.ts сравнивал ключ загрузки с ключом созданного вложения. Текущий контракт разделяет их. Проверить обе стороны связи и фактическую запись по образцу outgoing-attachment-binding.spec.ts. Сохранить проверки числа эффектов и ошибок.
- У маршрута голосовых сообщений раздельная проверка внешней операции и данных голосовой записи. В сценарии 060-HTTP используется имитатор подготовленной записи без файла провайдера. Сохранить проверки подлинной авторизации, поколения, транзакции, количества записей и привязки. Для реальной схемы возможностей провайдера запустить provider-operation-capabilities.spec.ts отдельно.
- Контроль времени WebSocket в freshness-ui/api/requests.ts сбрасывался на любом входящем тексте, даже до подтверждения подписки. Добавить проверку с синтетическим транспортом и часами в requests.spec.ts.
- Дополнительно сравнить оба направления на 2 025 сочетаниях числа и порядка сообщений, сессий и звонков. Случай 51 сообщения и одного последнего события обнаружил пропуск граничного события при возврате из страницы без событий. Проверить симметричное возвращение к более ранним строкам в messaging/domain/history.ts, messaging/application/history-page.ts и history.spec.ts.
- Доменная модель истории после исправлений возвращает все записи без дубликатов при проходе назад, вперёд и повторно назад. На 2 025 временны́х рядах дополнительно сверены выборки до 51 строки на поток с выборками из полного массива. Отдельно проверяется реальный HTTP/SQL.
- Исправлен таймер подписки WebSocket. Прошли проверки логики диалога, протокола и защиты карточки контакта. Веб-интерфейс и браузерные сценарии не запускались.
- Протоколы исходящих сообщений, голосовых записей и приватных медиа выполняются с синтетическими данными. Для HTTPS обновлены только заголовки тестового диалогового запроса в отдельной копии оснастки. Пройдены 57 запросов, 20 проверок реестра голосовых сообщений, 23 проверки исходящей политики, 35 проверок операций провайдера.
- В модели full-iframe-ui/model/use-state.ts сверить абсолютный срок с монотонным временем. При переводе часов назад уже выданная сессия не должна продлеваться. Проверить через createCabinetSession и имитацию времени без рендера интерфейса.
- Подтверждены сроки сессии full-iframe с имитацией перевода часов. Повторный обход 193 сообщений и событий в HTTP и PostgreSQL не теряет записи. В `apps/api/test/integration/contacts-http.spec.ts` исправлено связывание реальных cookie с актуальной зависимостью контроллера. Проверены все 9 POST, 19 сценариев списка и 22 сценария карточки контакта.
- Для `messaging/domain/history.ts` и `history.spec.ts` расширить проверку обратным переходом после каждой промежуточной страницы. Обнаружен пропуск 50 событий на обратном переходе в 15 выборках, где все события предшествуют сообщениям.
- После исправления границы пройдены 39 806 сравнений на 2 025 рядах и 96 563 сравнения на 3 969 рядах с одинаковыми метками времени. В `freshness-ui/api/requests.ts` и `requests.spec.ts` проверить срок уже открытой подписки при изменении системного времени и последующих ping.
- Подтверждена потеря срока активной подписки после ping и перевода часов. Добавлена монотонная граница действия билета, обе проверки прошли. В `apps/api/test/integration/local-auth-security-http.spec.ts` устранить зависимость от заранее существующего каталога доказательств, сохранить уникальность директорий каждого прогона.
- В `client-admin-ui/api/access-requests.ts`, `requests.ts` и `access-requests.spec.ts` сверить привязку данных к UUID пути. Применяется к чтению и обновлению назначений канала, группам и политике пользователя, профилю пользователя, переименованию группы. Учитывать смену регистра UUID. Вход, изменение и чтение в локальной сессии проверены через действующий HTTP с PostgreSQL.
- Привязка ответа к аккаунту, пользователю и группе воспроизведена на 6 тестах до исправления и подтверждена после него. В `client-admin-ui/api/platform-requests.ts` и `access-requests.spec.ts` сверить ID, целевое состояние и ревизию кабинета по модели `WorkspaceLifecycle`. В `access-requests.ts` проверить строгое продолжение каталога по ключу на странице после курсора.
- Подтверждены 12 сценариев клиентского API администрирования. Тестовые модули `tenant-admin-http.ts` и `tenant-admin-http-child.mjs` обновить для текущей проверенной 052_003 в дополнение к 045_001. Сохранить строгий выбор synthetic localhost, контрольные суммы и верификацию входных файлов.
- В `tenant-admin.spec.ts` число административных событий сверено с контрактом. В список 17 событий добавлены `provider_read.boundary_block` и `provider_read.boundary_reopen`. В этом тесте и `tenant-admin-overview.spec.ts` двум сценариям с дополнительным запуском NestJS без ключа дать отдельное время на запуск и штатную остановку.
- `make check`, компиляция обеих частей, 53 проверки корпуса администрирования и 39 проверок доступности операций провайдера успешно завершены. В `provider-accounts.spec.ts` сверить R05 с `ProviderAccountEntity.replace`. Смена поколения при отключении делает прошлое наблюдение подключения устаревшим, пока не подтверждён stop. Для R12 с двумя отдельными процессами нужен локальный таймаут. Проверить чтение сохранённой записи и намерения stop.
- Исправлено ожидаемое состояние подключения при отключении. Подтверждены 12 сценариев реестра, включая последовательный перезапуск двух процессов. В `apps/api/test/fixtures/call-history-http.mjs` тестовая выдача диалога лишена `accessConfigVersion`, обязательной для обмена. Заполнить версией созданной политики. Для `call-history.spec.ts` используется проектный сценарий MB4-065 с локальным синтетическим журналом, поскольку общий запуск очищает `DATABASE_URL`.
- В HTTP-сценарии MB4-065 пройдены все 9 проверок звонков. В `provider-account-administration-lifecycle.ts` повтор остановки должен предъявлять исходный CSRF. Повторный GET после отзыва сессии возвращает анонимный ответ и подменяет причину 401 ошибкой 403. Проверить оба набора lifecycle и отсутствие второго запроса провайдеру.
- Сверка с `provider-account-lifecycle-races.spec.ts` показала, что автоматическое обновление CSRF требуется для отдельной проверки 403. Сохранить стандартное поведение общего помощника. В двух тестах L15 (`provider-account-lifecycle.spec.ts` и `provider-account-lifecycle-recovery.spec.ts`) раздельно проверить 403 без заголовка и 401 с исходным CSRF, неизменность количества внешних вызовов.
- В двух вариантах L15 и отдельном наборе гонок прошли все 30 проверок. Дополнительно перенести подмену источника внешних лимитов голоса в `voice-recording-child.mjs` после реального открытия транзакции и повторной проверки полномочий. Для `call-history-http.mjs` проверить обычный `make test` с явным синтетическим журналом и данными допуска 052_003 вместо зависимости от удаляемой переменной DATABASE_URL.
- Сверены зависимости выполненных тестов. При проверке продолжения каталога обнаружен тот же пропуск для страниц участников и журнала аудита. В `client-admin-ui/api/requests.ts`, `access-requests.ts` и `access-requests.spec.ts` проверить строгое продолжение по правилам серверных адаптеров и отклонение повторного курсора до добавления страницы в кэш.
- В обеих ветках загрузки входящих принимается последняя короткая страница с уже загруженными аккаунтами. В `accounts-ui` для одинаковых UUID в разном регистре возможен повтор или ложное отклонение. Сверить общий порядок UUID в `shared/api`, `client-admin-ui`, `accounts-ui/api/requests.ts`, `inbox-ui/api/requests.ts` и `inbox-ui/model/read-recovery.ts`. Воспроизвести на запросах без UI.
- Подтверждены отдельные проверки списка участников, журнала, каталога и повтора чтения. Все итоговые проверки сверены с текущими файлами. Тестовые окружения очищены, план завершён.
