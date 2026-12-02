# MB4-054 · Приёмка Resolve/New Talk на опубликованных исходниках

**Итог PROG — BLOCKED по CH-005.** Серверный Resolve прошёл owning-проверки на PostgreSQL. Штатный AppModule возвращает `503 DEPENDENCY_UNAVAILABLE` для phone WA/TG/MAX и username Telegram даже с настроенным коннектором и успешным чтением его capabilities. Для username WA/MAX штатный ответ `422 VALIDATION_FAILED`. Во всех шести случаях контрольный коннектор получил только GET capabilities, а Resolve сохранил девять наблюдаемых наборов PostgreSQL и вернул безопасный ответ с `Cache-Control: no-store`. [Сценарий](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/configured.spec.ts) · [Прогон](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/configured-01/configured.log)

## Исходные критерии

| Критерий | Результат |
| --- | --- |
| BE-006 / FR-005, FR-008 | PASS_LOCAL на штатных маршруте, транзакциях и PostgreSQL с синтетическим Resolve-бэкендом. Проверены повтор, конкуренция phone/username, доступ к текущему subject, чужие account/tenant, пустая send policy, revoke, rebind и архивирование во время lookup. |
| UI-007 / FR-008 | PASS_LOCAL для серверной части. Resolve сохраняет состояние сессии и отправки. Отдельный Start даёт собственную сессию, после чего Send ставится в outbox. Чужая ответственность сохраняется. Форму New Talk принимает MB4-071. |
| CH-005 | PASS_LOCAL для синтетических phone WA/TG/MAX, username Telegram, empty/error и цепочки Resolve → явный Start → queued Send. Штатный путь четырёх поддерживаемых вариантов BLOCKED. Из WA проверены PN/LID и двустороннее доказательство, из TG строковый direct ID больше `Number.MAX_SAFE_INTEGER` и передача signed native account ID без преобразования, из MAX отдельные chat ID и peer ID. |
| DTO и схема | `POST /api/v1/conversations/resolve` подключён через MessagingModule в AppModule, DTO экспортирован из `@app/contracts`. Resolve использует существующие `messaging.conversations` и `messaging.subjects`. На 078_001 применены 90 миграций, подтверждены 69 FORCE RLS и `UNIQUE (tenant_id, account_id, external_id)`. Дополнительная миграция для Resolve не требуется. |

[Матрица HTTP](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/canonical-03/http.log) · [Start/Send и сбои lookup](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/canonical-03/http-boundaries.log) · [Owning composition](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/canonical-03/composition.log) · [Данные и ACL](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/canonical-03/owning.log) · [Rebind/archive](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/canonical-03/lifecycle.log) · [Каталог PostgreSQL](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/canonical-03/conversation-schema-verified.txt)

## Блокер и владельцы

MB4-044 владеет привязкой и регистрацией Direct Resolve в Connections, MB4-102 владеет точной локальной композицией и допуском runtime/transport. Для регистрации нужен ответ lookup, привязанный к той же нативной сессии выбранного аккаунта на протяжении операции. Проверены шесть локальных файлов исходного runtime по SHA-256 исходных Git-объектов и штатные источники регистрации. `ProviderDirectResolve` подключён через ConnectionsModule. Опубликованные штатные providers не регистрируют реализацию этого порта. Ответ capabilities описывает поддержку операций, а право вызвать Resolve зависит от отдельного факта текущей сессии. [Provenance](../../../../../.cache/messagebox-v4/MB4-054/full-owning-stock-20261202/evidence/provenance.json) · [Предыдущая сверка исходного контракта](MB4-054-stock-native-registration-source-blockers-20261201.json)

В сверенных нативных исходниках WA проверяет Connected и отдельно получает SDK-клиент для `IsOnWhatsApp`, а `peer_unavailable` скрывает разницу между отсутствием и сбоем SDK. Telegram получает клиента через `require()`, который может вызвать `connect()`. MAX проверяет соединение перед `search_by_phone`, а ответ не содержит epoch, подтверждённую после ожидания. Опубликованный runtime profile содержит MAX только в режиме `max-deny`.

| Владелец | Артефакт для закрытия |
| --- | --- |
| MB4-049 | WhatsApp phone. Ответ `IsOnWhatsApp` от конкретного активного SDK-сеанса, сохраняющий доказательство его epoch после await. Раздельные authoritative not-found и SDK failure, обратное подтверждение PN↔LID при выдаче alias. |
| MB4-050 | Telegram phone и username. Наблюдение от конкретного активного клиента аккаунта с отказом при смене epoch во время lookup. |
| MB4-051 | MAX phone. Доказательство текущего клиента и epoch до и после `search_by_phone`, отдельные chat ID и peer ID. |
| MB4-044 и MB4-102 | Регистрация трёх бэкендов на текущей привязке аккаунта и изолированный штатный профиль для положительного Resolve. Приёмка должна подтвердить четыре поддерживаемых варианта и отклонить поздний ответ после reconnect. MB4-009/D09 сохраняет отдельный выпускной допуск. |

## Проверки и публикация

Синтетика выполнена через SSH `taskstree-local` на `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+/prog`. При ошибке прав системного SSH include использован проверенный `-F /home/vladimir/.ssh/config -o StrictHostKeyChecking=yes -o BatchMode=yes`. Playbook v3.1 в корне PROG отсутствует. Все БД и HTTP в Docker с loopback, без сетевого egress, реальных аккаунтов и клиентских данных. Сборка contracts, API test types и контрольный `make check` включены в квитанцию. Продуктовый diff этой сессии пуст. Новые файлы в области MB4-054 содержат контроль и доказательства. Реальные подключения, внешняя доставка первого сообщения, production и cutover отложены владельцу.

- `sh .cache/messagebox-v4/MB4-054/full-owning-stock-20261202/fixture.sh canonical-03` — 72/72 в шести базовых наборах, включая 6 штатных отказов. Дополнительный GET capabilities в том же прогоне вернул 403 для manager. Для повторного прогона использован синтетический администратор на GET, а POST Resolve сохранил исходного manager.
- `sh .cache/messagebox-v4/MB4-054/full-owning-stock-20261202/fixture.sh configured-01 configured` — 6/6 с настроенным коннектором. Сборка DTO и типизация API-тестов прошли.
- Предыдущие ошибки подготовки сохранены. Первый `make check` остановился на отсутствующем include в снимке. Первый baseline-run выполнил шесть наборов и завершился ошибкой оболочки после редактирования работающего скрипта. Следующий прогон выявил неверный доступ к полю `Headers`, исправленный до итоговой типизации. Изолированные контейнеры, сети и тома удалены.
- `sh .cache/messagebox-v4/MB4-054/full-owning-stock-20261202/check.sh check-02` — `make check` прошёл на проверенном снимке опубликованных исходников и финальном файле контроля.

[Прошлая квитанция](MB4-054-resolve-rebind-archive-20261202.json) · [Итоговая квитанция](MB4-054-full-owning-stock-20261202.json)
