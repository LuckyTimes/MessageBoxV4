# D12 — матрица решений о parity V3

- Task: MB4-002; revision: **D12-r1**; prepared: 2026-11-09.
- Acceptance state: **prepared_waiting_dependencies**. Row choices ниже — конкретное предложение исполнителя MB4-002 в пределах delegated technical scope; D12 не закрыт до финального D11 и записи координатора о принятии точной ревизии.
- Source baseline: `c5148946340d06c9549ea3a539daab723c88fad5`, `/home/vladimir/Documents/MessageBox/worktrees/v3`; provenance — целевые статические аудиты. В MB4-002 исходный checkout не перечитывался; не заявляется новая source/code/runtime аттестация.
- Checked execution host/cwd: `vladimir-CompName` / `/home/vladimir/Documents/MessageBoxV4+`, direct SSH `taskstree-local`.
- D11: при подготовке `memory/decisions/0067-messagebox-baseline.md` и `decision-records/baseline.md` отсутствовали. Historical target HEAD `5d2f32ef0ca42d7582840528a91cba08a749be0f` не выдан за текущий. Final source/target HEAD, owner-dirty inventory и стратегия наследия будут потреблены из MB4-001.
- Authority: [execution brief](../execution-run/brief.md), прямое поручение владельца 2026-11-09 выполнить backlog автономно; routine reversible technical choices делегированы. Подпись владельца под D12-r1 не получена и не выдумывается; технический review сам по себе не согласование.
- Policy: [specification](../specification.md), [architecture](../architecture.md), [confirmed requirements](../requirements-confirmed.md), [task](../tasks/MB4-002.md). Historical planning-only записи superseded execution brief; live/cutover/real data/production/commit gates остаются.
- Evidence taxonomy: **observed_static_via_audit** — найден путь, **historical_claim** — обещание/документ, **unverified_runtime** — не запускалось. Во всех строках runtime=**NOT RUN**; неизвестное не становится PASS/false.
- Revisions append-only: изменения выбора оформляются новой явно superseding записью; прежний текст/история сохраняются. SHA256 полных UTF-8 bytes данной ревизии записан в ADR и служебном JSON, а не вычислен из собственного hash-поля.
- Feature exceptions: **none**; ни одна подтверждённая функция не исключена. D12 относится к противоречиям; полный реестр 202 audit capabilities сохраняет общий каталог и итоговая MB4-098, не 12 строк этого файла.

## Источники и интерпретация

Все source path:line ниже относятся к указанному SHA и приведены из [UI audit](../audit/01-ui.md), [backend audit](../audit/02-backend.md), [connector audit](../audit/03-connectors.md), [integration audit](../audit/04-integration-security.md). Это не новые прямые чтения source. Product-memory за пределами checkout не считается проверенным исходником. При расхождении приоритет имеют подтверждённые требования и актуальная спецификация; отсутствие evidence не доказывает глобальное отсутствие API.

Каждая строка наследует tenant membership AND role AND текущие session/dialog permissions, server-derived principal, различие current/history group и send policy; iframe дополнительно ограничен launch scope. Platform admin не получает содержимое переписок; tenant admin не становится platform admin. Capability true/false/unknown, incoming/outgoing, connector ready/account connected и static implemented — независимые измерения.

## Решения по строкам

### PAR-001 — Локальный поиск диалогов

- **Audit / FR:** UI-005; UI-G03 / FR-001, FR-028; supporting FR-005
- **Поверхность:** UI кабинета
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `apps/console/src/App.tsx:223,229`
- **Observed static:** Case-insensitive substring по display_name только уже загруженных subjects; не поиск по тексту сообщений.
- **Historical claim / противоречие:** Называть поле полным серверным поиском или поиском истории нельзя. UI-G03 фиксирует отсутствие такого UI; это граница обследованной поверхности, не запрет серверного поиска.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранить локальный фильтр загруженных имён и явно обозначить этот объём пользователю.
- **Альтернативы:** Заменить локальный фильтр только API — теряется подтверждённый быстрый сценарий. Обещать полную историю — новое требование без evidence.
- **Последствия / ограничения:** Пользователь понимает, почему незагруженный диалог отсутствует; обе поверхности поиска остаются. Конкретное сочетание controls и тексты выбирает MB4-008/D06.
- **Pending blocking decision:** D11/D12 перед acceptance; D06/MB4-008 определяет совместный UX, не право удалить локальную поверхность.
- **Positive / negative / regression / race:** Positive: при query ALPHA загруженный display_name aLpHa находится; незагруженный Alpha remote локально не появляется. Negative: совпадение только в preview не даёт локальный hit. Regression: пустой query возвращает текущий загруженный набор после ACL. Race: поздняя страница старого filter/tenant не добавляет имя в новый контекст.
- **Будущая проверка:** Будущий synthetic component/browser сценарий плюс API fixtures из PAR-002; exact Make/Docker target определяет MB4-021 после MB4-015.
- **Consumers:** MB4-008, MB4-014, MB4-019, MB4-098

### PAR-002 — API-поиск имени и доступного preview

- **Audit / FR:** BE-004; UI-005 / FR-001, FR-028; supporting FR-005, FR-026
- **Поверхность:** API / subjects list
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `solutions/messagebox/service/src/Api.php:117`, `solutions/messagebox/service/src/Store.php:36`, `solutions/messagebox/service/src/Groups.php:50`
- **Observed static:** API ищет display_name и доступный preview, после mb_dialog_access; фильтры групп/аккаунта и pagination остаются самостоятельными.
- **Historical claim / противоречие:** Ограниченность UI-005 не означает отсутствия API-поиска. Поиск preview не доказывает полнотекстовый поиск всей сохранённой истории.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранить серверную поверхность name+visible preview независимо от локального фильтра.
- **Альтернативы:** Удалить API как якобы отсутствующий — потеря BE-004. Искать все сообщения — новое расширение. Объединить результаты без указания source/query — неоднозначный UX.
- **Последствия / ограничения:** Сервер вычисляет hits, counts, preview и ordering после ACL; hidden/history-only совпадение не раскрывается. Контракт query/pagination оформляет MB4-019, UX — MB4-008.
- **Pending blocking decision:** D11/D12; D06 UI coordination и D13/MB4-019 contract/revision — downstream.
- **Positive / negative / regression / race:** Positive: query needle находит видимое имя и отдельный subject с needle только в доступном preview, включая незагруженный UI subject. Negative: needle только в более старом сообщении, закрытом preview или tenant B не создаёт hit/count/metadata. Regression: локальный ALPHA всё ещё ограничен загруженным именем. Race: revoke между page requests отклоняет старый cursor и убирает прежний preview.
- **Будущая проверка:** Будущие tenant A/B API/integration fixtures и browser переключение query; exact target пока NOT_DEFINED, MB4-021/MB4-015.
- **Consumers:** MB4-004, MB4-008, MB4-014, MB4-019, MB4-098

### PAR-003 — Supervisor и исторические группы

- **Audit / FR:** BE-010; INT-004 / FR-001, FR-028; supporting FR-003, FR-026
- **Поверхность:** API, UI и embed projections/history/media
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `solutions/messagebox/service/migrations/005.sql:38–61`, `solutions/messagebox/service/src/Store.php:25,32–33`
- **Observed static:** Current subject ACL обязателен; history дополнительно ограничен session.group_id либо message.history_group_id. Admin ограничен своей company; manager/supervisor не имеют отдельной глобальной SQL ветки.
- **Historical claim / противоречие:** Старое обещание глобального supervisor из README отмечено спецификацией §8.2 и BE-010. Сам старый README в MB4-002 не читался и его точная ревизия не подтверждалась; обещание не является правом.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранить group-filtered manager/supervisor, current AND historical permissions; прежнее владение само по себе не разрешает чтение.
- **Альтернативы:** Выдать supervisor глобальную историю по названию роли — неподтверждённое расширение доступа. Пересчитать историю по текущей группе контакта — потеря исторической границы.
- **Последствия / ограничения:** Platform admin не получает content ACL; tenant admin не становится platform admin. Дальнейшая роль owner, multi-membership и любые расширения — D02, не D12.
- **Pending blocking decision:** D11/D12 для baseline; D02/MB4-004 для итоговой role matrix. Никакое расширение supervisor здесь не согласовано.
- **Positive / negative / regression / race:** Positive: A manager/supervisor с current access и нужной history group видят одну разрешённую projection. Negative: historical-only membership без current ACL, чужая session group и tenant B не дают list/detail/history/preview/attachment/replay. Regression: transfer не переписывает old group и не даёт новой группе всю историю. Race: revoke или membership edit инвалидируют cursor/media и поздний ответ.
- **Будущая проверка:** Будущая дифференциальная ACL fixture matrix A/B × manager/supervisor/admin × own/other/no session × groups/send policy; exact target MB4-021.
- **Consumers:** MB4-004, MB4-014, MB4-019, MB4-098

### PAR-004 — MAX incoming/outgoing audio

- **Audit / FR:** CH-018, CH-019; UI-G07; integration audit discrepancy / FR-001, FR-028; supporting FR-010, FR-024
- **Поверхность:** Provider calls, cabinet и embed
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `solutions/max/calls.py:33`, `solutions/max/calls_media.py:71`, `docs/embedded-dialog.md:85`
- **Observed static:** Аудит CH-018 подтверждает статические пути персональных входящих и исходящих audio; CH-019 — отдельную защищённую media boundary. Спецификация §8.7 требует сохранить uncertainty ledger/device UUID.
- **Historical claim / противоречие:** docs/embedded-dialog.md:85 содержит incoming-only MAX. Историческая ссылка product-memory T105 за пределами checkout не использовалась как прочитанный source или live proof.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранить outgoing и incoming MAX раздельно; static implemented, runtime unverified; capability true/false/unknown не сводить к одному boolean.
- **Альтернативы:** Удалить outgoing по старому тексту — потеря статически реализованного пути. Пометить MAX calls рабочими по UI/DTO — ложный live PASS.
- **Последствия / ограничения:** Connector ready, account connected, направления и действительные provider возможности учитываются отдельно. Недоступность провайдера означает blocked/unverified проверки, а не исключение функции; live gate D08 остаётся.
- **Pending blocking decision:** D11/D12; D08/MB4-011 provider support и live readiness, D05/MB4-007 media transport.
- **Positive / negative / regression / race:** Positive: synthetic own active direct session + outgoing=true допускает start, incoming=true — answer/reject по действующим правам. Negative: unknown/false, group chat, чужая сессия, disconnected и чужой tenant не отправляют команду. Regression: incoming-only текст не отключает statically supported outgoing; device identity и ledger сохраняются. Race: lost start response ведёт к reconcile без autodial; revoke закрывает lease/media/microphone.
- **Будущая проверка:** Будущие controlled connector/native/fixture/browser проверки раздельно; физический duplex и реальные вызовы только отдельный разрешённый live D08. Exact target MB4-011/MB4-021.
- **Consumers:** MB4-007, MB4-011, MB4-014, MB4-019, MB4-098

### PAR-005 — Миграция уже сохранённой истории

- **Audit / FR:** UI-014; UI-G06; BE-010; CH-011 / FR-001, FR-028; supporting FR-023
- **Поверхность:** Stored data, ACL и migration
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `apps/console/src/ConversationTimeline.tsx:30`, `apps/console/src/AccountPage.tsx:44`, `solutions/messagebox/service/migrations/005.sql:38–61`
- **Observed static:** Есть сохранённая V3 история с current/history ACL; UI предупреждает о границе до подключения. Содержимое live БД и полнота фактического архива здесь не исследованы.
- **Historical claim / противоречие:** Фразу про отсутствие импорта до подключения нельзя трактовать как разрешение потерять уже сохранённые V3 сообщения; требование миграции прямо закреплено спецификацией.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: переносить сохранённые сообщения и смысловые границы истории отдельно от повторного запроса провайдера.
- **Альтернативы:** Пересоздать историю из provider history endpoint — возможная потеря неполучаемых старых сообщений/ACL. Пообещать нулевую потерю без сверки — недоказанное утверждение.
- **Последствия / ограничения:** D07 определяет mapping/counts/checksums/ACL projections, неоднозначные строки, rollback и RPO/RTO. Оригинал не уничтожается; никакая реальная миграция этим ADR не разрешена.
- **Pending blocking decision:** D11/D12; D07/MB4-010 mapping, losses, restore/rollback/cutover. Owner operational approval остаётся отдельным.
- **Positive / negative / regression / race:** Positive: synthetic migration сохраняет ID mapping, текст/статусы/session groups и разрешённые projections. Negative: потеря строки или расширенная projection делает сравнение FAIL, даже при равных counts. Regression: disconnect/reconnect не меняет cutoff. Race: повтор dry-run не создаёт дублей и не становится вторым sender.
- **Будущая проверка:** Будущая synthetic differential migration/reconciliation, затем отдельно разрешённые rehearsal/cutover; exact target D07/MB4-010/MB4-021.
- **Consumers:** MB4-010, MB4-014, MB4-098

### PAR-006 — Telegram bounded provider history

- **Audit / FR:** CH-011; UI-G06 / FR-001, FR-028; supporting FR-023, FR-024
- **Поверхность:** Telegram provider history API/import
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `solutions/telegram/worker.py:607`, `solutions/telegram/worker.py:86–195`
- **Observed static:** Не более 100 dialogs × 100 messages, offset_id=0, partial; повторный import key может породить event снова, consumer dedup по внешнему message key обязателен.
- **Historical claim / противоречие:** history POST либо common history schema не доказывают полный архив. Полнота сохранённой истории и предел запроса — разные свойства.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранить bounded partial, checkpoint/ACK и дедупликацию; не увеличивать старую историю автоматически.
- **Альтернативы:** Назвать 100×100 полным архивом — ложная полнота. Удалить импорт как будто его нет из-за UI пояснения — потеря CH-011.
- **Последствия / ограничения:** UI/API показывают partial; счётчики проверки отражают реально наблюдённые данные. Immutable first-connected cutoff остаётся отдельным системным ограничением из спецификации, не заявлением о его конкретной реализации в worker.py.
- **Pending blocking decision:** D11/D12; D08 provider acceptance, D07 сохранённые данные/migration.
- **Positive / negative / regression / race:** Positive: fixture с >100 dialogs и >100 messages возвращает bounded partial. Negative: частичный ответ не меняет статус на full. Regression: replay внешнего message key не создаёт duplicate message. Race: crash между durable ingest и ACK допускает повтор event без потери/дубля.
- **Будущая проверка:** Будущие offline connector/import fixtures; live archive недоказан, exact target MB4-011/MB4-021.
- **Consumers:** MB4-010, MB4-011, MB4-014, MB4-019, MB4-098

### PAR-007 — WhatsApp SDK HistorySync

- **Audit / FR:** CH-011; UI-G06 / FR-001, FR-028; supporting FR-023, FR-024
- **Поверхность:** WhatsApp provider history API/import
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `solutions/whatsapp/adapter.go:383`
- **Observed static:** История поступает через полученный SDK HistorySync; history POST не запрашивает новую историю у провайдера.
- **Historical claim / противоречие:** Наличие history endpoint не означает fetch полного прежнего архива WhatsApp и не гарантирует получение отсутствующих сообщений.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранять полученный HistorySync и честную неполноту; не превращать history POST в обещание нового provider fetch.
- **Альтернативы:** Рекламировать полный импорт или принимать пустой HistorySync за доказательство отсутствия переписки — недоказано. Убрать полученную историю — потеря существующей поверхности.
- **Последствия / ограничения:** Поставка V4 сохраняет ingestion/replay, provenance и дедупликацию; полнота не выводится из успешного HTTP ответа.
- **Pending blocking decision:** D11/D12; D08 и D07.
- **Positive / negative / regression / race:** Positive: доставленный synthetic HistorySync виден разрешённому пользователю. Negative: history POST без новых SDK events не заявляет новый full fetch. Regression: повтор sync не дублирует сообщение. Race: reconnect/replay после durable ingest не раздвигает cutoff и не ACK-ает незафиксированные данные.
- **Будущая проверка:** Будущие SDK adapter fixtures и API projection; provider live отдельно, exact target MB4-011/MB4-021.
- **Consumers:** MB4-010, MB4-011, MB4-014, MB4-019, MB4-098

### PAR-008 — MAX bounded history и immutable cutoff

- **Audit / FR:** CH-011, CH-022; UI-G06 / FR-001, FR-028; supporting FR-023, FR-024
- **Поверхность:** MAX provider import и cached media
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `solutions/max/service.py:50,750,762`, `solutions/max/service.py:548,621`
- **Observed static:** 100 recent chats × backward=100, partial; только после first_connected_at, exact milliseconds; cutoff проверяется также при выдаче старого media cache.
- **Historical claim / противоречие:** Повторное подключение/import/expired media recovery не означают разрешение получить архив до первоначального подключения.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранить ограниченность и immutable first-connected cutoff, включая media cache.
- **Альтернативы:** Сбросить cutoff при reconnect или восстановлении cache — изменение privacy/history semantics. Считать 100×100 полной историей — ложная полнота.
- **Последствия / ограничения:** Cutoff и provider IDs не теряют точность через JS Number; D07 отвечает за перенос, D08 — поведение адаптера. Pending media не уничтожает доступный текст.
- **Pending blocking decision:** D11/D12; D07 migration metadata, D08 provider behavior.
- **Positive / negative / regression / race:** Positive: fixture на допустимой временной границе обрабатывается по исходному правилу exact milliseconds; результат partial. Negative: timestamp строго до cutoff и cached pre-cutoff media закрыты. Regression: reconnect/import сохраняет первоначальное значение. Race: revoke/cutoff change fence и поздний media job не возвращают защищённое содержимое.
- **Будущая проверка:** Будущие unit/integration fixtures с граничными миллисекундами, большими signed opaque IDs и cache; точный inclusive predicate сверяет исполнитель с исходником, exact target MB4-011/MB4-021.
- **Consumers:** MB4-010, MB4-011, MB4-014, MB4-019, MB4-098

### PAR-009 — Существующие SDK/integration и scoped identity

- **Audit / FR:** INT-005–008, INT-010–013 / FR-001, FR-028; supporting FR-013, FR-017, FR-018
- **Поверхность:** Internal TS ApiClient, PHP reference, RS256 launch/dialog embed
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `packages/messagebox/typescript/sdk/client.ts:4–43`, `docs/examples/embed-dialog.php:7–28,39–56,84–86`, `solutions/messagebox/service/src/DialogIntegration.php:36–140,180–206`
- **Observed static:** Внутренний ApiClient, PHP reference и RS256 external-user mapping существуют; embed credentials:omit, bearer в closure, scope header, abort/revoke и private Blob. Launch одноразовый, mapping на существующего активного пользователя той же company.
- **Historical claim / противоречие:** Утверждение SDK отсутствует полностью неверно. Утверждение готов универсальный внешний SDK/full-cabinet SSO по наличию ApiClient также не доказано.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: сохранить существующую integration surface и compatibility либо явную versioned migration; не считать internal client готовым внешним deliverable.
- **Альтернативы:** Удалить reference/launch — потеря INT-010. Считать внешний JWT источником ролей/tenant или допустить cookie fallback — расширение полномочий.
- **Последствия / ограничения:** Новый контракт поставки принадлежит D04, identity/expiry/revoke — D03; здесь не выбираются язык SDK, OIDC/SAML, JIT, TTL или публичные пути. Существующие code<=60s и session<=min(now+900,JWT exp), assertion<=300s остаются baseline до отдельного решения.
- **Pending blocking decision:** D11/D12; D03/MB4-005, D04/MB4-006, D05/MB4-007. Конкретный внешний интегратор подключается позже.
- **Positive / negative / regression / race:** Positive: mapped external subject A открывает свой разрешённый диалог без локального пароля. Negative: unmapped/disabled/B subject, forged role/tenant, неверный issuer/aud и cabinet endpoint с dialog bearer отвергаются; браузер не получает integration secret/private key. Regression: external reference и scoped abort/revoke сохраняются. Race: concurrent exchange одного code имеет одного победителя; revoke побеждает поздний response.
- **Будущая проверка:** Будущие contract/security/fixture browser checks плюс reference smoke без реального IdP; exact target D03/D04/MB4-021.
- **Consumers:** MB4-007, MB4-014, MB4-019, MB4-098

### PAR-010 — Новый SDK/API SSO и full-platform iframe

- **Audit / FR:** INT-010; UI-G01, UI-G02; confirmed requirements 3–7 / FR-001, FR-028; supporting FR-014–020
- **Поверхность:** Новая configurable integration capability
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `solutions/messagebox/service/src/DialogIntegration.php:105–114,180–206`, `packages/messagebox/typescript/sdk/client.ts:4–43`
- **Observed static:** Наблюдаемая V3 dialog allowlist ограничивает scope и не доказывает cabinet SSO. Full iframe и управляемые клиентские кабинеты — новые подтверждённые требования, не уже реализованный V3 baseline.
- **Historical claim / противоречие:** Отсутствие названного IdP не отменяет требование возможности связывать; execution brief фиксирует подключение конкретной системы позже.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED_AND_NEW_REQUIREMENT: сохранить dialog boundary и выполнить отдельно configurable SDK/API/SSO/full iframe в пользовательском tenant/role контексте по downstream контрактам.
- **Альтернативы:** Заменить full iframe readonly dialog — не выполняет новое требование. Разрешить upgrade dialog bearer параметром URL — нарушение scope. Требовать живой внешний IdP до подготовки capability — ненужная подмена scope.
- **Последствия / ограничения:** D03/D04/D05 выбирают протокол/distribution/transports и отдельный full purpose. Новый scope не наследуется из dialog scope, platform admin не читает переписку по умолчанию.
- **Pending blocking decision:** D11/D12; D02, D03, D04, D05. Конкретные origin/keys/IdP — later configuration, не fabricated completion.
- **Positive / negative / regression / race:** Positive: synthetic trusted backend открывает отдельный full purpose с теми же разрешёнными cabinet actions. Negative: dialog token/tenant/role в browser payload не расширяют доступ. Regression: отдельный диалог остаётся доступен своим scoped launch. Race: mapping/tenant suspend при launch/exchange не открывает прежний кабинет.
- **Будущая проверка:** Будущий controlled reference integration + full/dialog browser security matrix; actual external system end-to-end pending later connection, exact target MB4-021.
- **Consumers:** MB4-007, MB4-014, MB4-019, MB4-098

### PAR-011 — Полнота dialog iframe, scope transition и recovery

- **Audit / FR:** INT-009; UI-042, UI-043; UI-G04, UI-G09 / FR-001, FR-028; supporting FR-013, FR-020, FR-026
- **Поверхность:** EmbeddedDialog UI/API/media
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `apps/console/src/EmbeddedDialog.tsx:37–77`, `solutions/messagebox/service/src/DialogIntegration.php:172–177`, `solutions/messagebox/service/src/Api.php:98–101,123,149`
- **Observed static:** Composer, timeline/filter, client card, transfer/bind/archive/delete, community, stories/avatar и Calls реализованы с доменными правами. Bind/community атомарно меняют scope и увеличивают revision.
- **Historical claim / противоречие:** Readonly chat не сохраняет существующий parity. Текущий риск mobile reachability описан статически UI-G04, без нового browser defect PASS/FAIL.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** KEEP_CONFIRMED: весь разрешённый набор действий при тех же доменных правах/capabilities, что в кабинете, дополнительно ограниченный launch scope; authoritative snapshot после transition/uncertain mutation.
- **Альтернативы:** Упростить iframe до просмотра — потеря INT-009. Считать toast успехом и повторять send/transfer/bind после timeout — риск duplicate side effects. Накапливать scopes после bind/community — утечка старого subject.
- **Последствия / ограничения:** Контракты несут отдельные subject/session/access/scope revisions; старые cursor, media ticket и поздние ответы отбрасываются. UI показывает запрет по причине, а не маскирует действие; mobile также должен позволять разрешённые действия.
- **Pending blocking decision:** D11/D12; D05/MB4-007 transport/recovery, D06/MB4-008 reachability, D13/MB4-019 contract wiring.
- **Positive / negative / regression / race:** Positive: каждое действие из action matrix ниже достижимо при разрешении. Negative: чужой subject/tenant, role/ownership/capability/launch denial не вызывают side effects. Regression: cabinet и iframe дают совпадающий доменный outcome при одинаковом контексте плюс iframe scope. Race: old revision/cursor/ticket, поздний ответ после bind/community и revoke не восстанавливают прошлое; lost mutation response → snapshot, без automatic send/transfer/bind replay.
- **Будущая проверка:** Будущие API transaction/revision fixtures + browser fault injection и desktop/mobile keyboard run; call native/media отдельная проверка. Exact command после MB4-015/MB4-021, здесь NOT RUN.
- **Consumers:** MB4-007, MB4-008, MB4-014, MB4-019, MB4-098

### PAR-012 — Необнаруженные обещания и rich editors

- **Audit / FR:** UI-G03, UI-G05; specification §1, §8.6, §8.10 / FR-001, FR-028
- **Поверхность:** Обследованные UI entry/composer; общие DTO и public API claims
- **Source SHA + path:line:** Все пути @ `c5148946340d06c9549ea3a539daab723c88fad5`: `apps/console/src/App.tsx:225–234`, `apps/console/src/GroupComposer.tsx:14,24–26,50–66`, `apps/console/src/MessageContent.tsx:29–33`
- **Observed static:** Аудит обследованных UI entry/composer не подтверждает macros/bulk/edit/reply, отдельный outgoing sticker/poll/location/contact editor; общий DTO или входящий render не доказывает editor. Универсальные webhooks и пользовательский export не подтверждены представленным аудитом.
- **Historical claim / противоречие:** Источника конкретного owner promise для macros/bulk/edit/reply/webhooks/export нет в прочитанных материалах; список — guard against invented scope, а не доказанный отказ API.
- **Runtime evidence:** unverified_runtime / NOT RUN; статический аудит и наличие тестового файла не являются продуктовым PASS.
- **Выбор / рекомендация:** EVIDENCE_BOUND: не объявлять эти возможности уже существующими и не реализовывать их автоматически как parity; при новом V3 evidence дополнить реестр и связанные задачи без потери audit ID.
- **Альтернативы:** Добавить по догадке — расширение scope. Утверждать глобальную невозможность API по отсутствию UI — недоказанное отрицание. Удалить найденную later capability — требует отдельного явного owner exception.
- **Последствия / ограничения:** Ни одной подтверждённой функции этим решением не исключено. New evidence или прямое новое поручение запускает отдельную запись, а не скрытую правку baseline.
- **Pending blocking decision:** D11/D12; только новое evidence или явное scope change может добавить неподтверждённое. Owner-approved feature exceptions: none.
- **Positive / negative / regression / race:** Positive: входящие rich content render/fallback сохраняются в соответствующих задачах. Negative: common DTO не включает кнопку неподдерживаемой отправки; документация не обещает полный archive/webhooks/export. Regression: обнаруженная позже функция получает audit/task/evidence mapping. Race: позднее capability update не выполняет запрещённую мутацию и не превращает unknown в true.
- **Будущая проверка:** Будущий documentary capability/contract review + focused UI/browser fixtures; отсутствие функции проверяется только по обозначенной поверхности. Exact target MB4-021, runtime NOT RUN.
- **Consumers:** MB4-008, MB4-014, MB4-019, MB4-098

## Synthetic search fixture — заданный ожидаемый результат

| Subject | Tenant / доступ | Loaded | display_name | Доступный preview / скрытая история | Ожидаемо |
|---|---|---|---|---|---|
| S1 | A / разрешён | да | aLpHa | обычный текст | Локальный ALPHA находит S1 |
| S2 | A / разрешён | нет | Alpha remote | обычный текст | Локальный ALPHA не находит S2; серверный query по имени может найти |
| S3 | A / разрешён | да | Gamma | needle visible | Локальный needle не находит; API needle находит по preview |
| S4 | A / разрешён | да | Delta | обычный preview; needle только в старом сообщении | API needle не обещает hit полной истории |
| S5 | A / текущий доступ отозван | ранее да | needle blocked | needle hidden | Нет hit/count/preview; поздний response не восстанавливает |
| S6 | B / недоступен A | неважно | needle foreign | needle foreign | Никаких данных, counts, существования или side effects для A |

Сценарии детерминированы и синтетические. API case semantics сверх подтверждённого name+visible preview здесь не меняются; UI case-insensitive явно сохранён. Paging/query/tenant/access revision смена сбрасывает применимость старого response/cursor. Запуск не выполнен; данные в БД не создавались.

## Iframe action matrix — INT-009

Для каждой строки будущая приёмка сравнивает cabinet vs dialog iframe при одинаковом доменном контексте; iframe имеет дополнительную launch allowlist. Все разрешённые действия должны быть достижимы на desktop 1440px и mobile 320/375/768px, включая keyboard/focus, причину disabled и busy/error/recovery. Статическая UI-G04 не выдаётся за измеренный дефект.

| Action | Разрешение и ожидаемый результат | Negative/recovery |
|---|---|---|
| Composer text/document/voice, retry | Own active session, permitted send channel, capability и актуальный generation; корректная отправка | Чужая/архивная/no session, stale или unknown не отправляют; unknown result → reconcile без blind resend |
| Timeline, messenger filter, older history, visible reads | Разрешённая current/history projection; reads только при условиях владельца/видимости | Запрещённая сессия скрыта целиком; старый cursor/late history не возвращает контекст |
| Client card, avatar/stories | Текущий разрешённый subject, media capability, expiry | Чужой media ID/ticket или истёкшая story не возвращаются; revoke очищает UI/object URLs |
| Start/claim/end session | Актуальные role/group/assignment/generation/idempotency; ответственность меняется явно | Race двух owners имеет одного победителя; open/resolve не присваивает владельца |
| Transfer | Доступная целевая группа и текущие права; исходная сессия завершается | History groups сохраняются; losing access очищает draft/thread; lost response → snapshot |
| Bind | Разрешённый контакт/new contact; cross-group только при соответствующем admin праве | Owner conflict не обходится; атомарный новый scope/revision; old subject responses отбрасываются |
| Archive/delete/purge/resume | Соответствующая admin/domain policy и подтверждение последствий | Отдельный purge выбор/key; conflict требует нового подтверждения; no automatic replay |
| Community discover/open/transition | Capability, can_open и domain/admin ограничения | Unknown/error/empty различимы; переход атомарен и не объединяет старый scope |
| Calls start/answer/reject/mute/hangup | Direct own session, per-direction capability, current lease/ticket/Origin | Чужой tenant/owner, stale revision/reused ticket запрещены; revoke закрывает microphone/media, lost start без autodial |

Fault scenarios: (1) bind/community commit перед lost HTTP response → authoritative snapshot нового subject/revision; (2) старые cursor/media ticket/revision после перехода → denial; (3) late прежний Subject response → игнорирование; (4) revoke во время upload/history/call → очистка UI, остановка последующих обращений и media lease; (5) unknown send/transfer/bind outcome → snapshot/reconciliation, без автоматического повторного side effect. Один toast не считается подтверждением.

## Audit criteria — дословная трассировка реестра

### INT-009

Iframe SPA использует полный текущий диалог: Composer, timeline/filter, client card, transfer/bind/archive/delete по роли, community, stories/avatar и Calls. EmbeddedDialog.tsx:37–77. Scope меняется атомарно с bind/community и увеличивает revision; DialogIntegration.php:172–177; Api.php:98–101,123,149. | Сохранить функциональный parity iframe и ограничения роли; использовать authoritative snapshot после перехода. Не урезать iframe до readonly chat при переписывании. | Каждое действие доступно в iframe ровно при тех же доменных правах/capabilities, что в кабинете. Старые revision, cursor, media ticket и поздний ответ прежнего Subject не восстанавливают старый контекст. Потерянный ответ мутации восстанавливается snapshot без автоматического повторного send/transfer/bind.

### UI-005

Поиск диалогов по имени; ограничено | UI/App.tsx:223,229 | Текущий поиск — case-insensitive substring по display_name уже загруженных subjects, не поиск сообщений и не полный серверный поиск. V4 должен явно выбрать и протестировать целевой объём поиска, сохранив базовый сценарий.

INT-009 → PAR-011 + action/fault matrix; UI-005 → PAR-001 + PAR-002 + synthetic search fixture. Согласованных исключений нет. Оригинальные критерии не заменены кратким пересказом.

## Evidence, принятие и handoff

Документная приёмка проверяет coverage всех 12 строк/7 обязательных предметов, original audit criteria, существование ссылок, whitespace в том числе untracked files и SHA256 связи ADR↔матрица. Служебный результат: [MB4-002.json](../execution-run/results/MB4-002.json). Продуктовые проверки, browser, native/provider, migration и live — **NOT RUN**. `make check` не требуется для двух документов по taskfile и не заменяет согласование.

Пока отсутствует final MB4-001, общий outcome — prepared_waiting_dependencies; D12 остаётся pending. Координатор должен потребить финальный D11, подтвердить source SHA/target baseline, записать точную revision/hash и принятый выбор по PAR-001–012 с действительным decision maker/source/date. При отсутствии delegated acceptance молчание не закрывает gate.

Непосредственный handoff: MB4-004 — PAR-002/003 ACL; MB4-007 — PAR-004/009/010/011 transport/embed recovery; MB4-008 — PAR-001/002/011/012 search/reachability; MB4-010 — PAR-005–008 stored history vs import; MB4-011 — PAR-004/006–008 provider direction/limits; MB4-014 — все rows как scoped parity baseline; MB4-019 — capability/error/scope/revision contracts; MB4-098 — полная трассировка и отсутствие скрытых исключений. Упомянутые D03/MB4-005 и D04/MB4-006 — предметные gate owners, не изменение DAG.

Остальные D02–D10/D13 не закрываются D12. Неизвестные provider результаты, конкретный IdP/origins и operational migration/cutover не объявляются готовыми. Все exact future Make/Docker commands формируются исполнителями после MB4-015 и MB4-021; выдуманного test target здесь нет.

## D12-r2 — D11 consumed и точные role-operation predicates

Дата: 2026-11-09. Состояние: **ready_for_supervisor_acceptance**. Этот append уточняет PAR-002/PAR-003/PAR-011 и supersedes прежние blanket «source не перечитывался», «D11 отсутствует» для текущей ревизии; прежняя r1 сохранена как история. Row choices PAR-001–012 не меняются. D12 ещё не принят координатором; отдельная owner signature не требуется для delegated routine technical acceptance и не заявляется.

### Зависимость D11

Финальная D11-r3 принята supervisor /root; outcome MB4-001 completed_with_limitations. Прочитаны ADR и relevant baseline record, измеренные hashes сверены с сообщением координатора /root → /root/implement_mb4_002 от 2026-11-09:
- ADR SHA256: `9d54cec7259d3a5fe8a9ffe2ff0ebdc03095b80f8c746f00f568c7c91ef1e1a4`.
- Baseline record SHA256: `6c84c13098bd2af98606dd2b8a4257a5b3f6eb79f0531dcc05c1b44f10cc8fb9`.
- MB4-001 result SHA256: `cfa43b9f9bd24769cfba59160f250125de48894f3b4eef8d858b84d33a227ffe`.
- Source SHA `c5148946340d06c9549ea3a539daab723c88fad5`; target HEAD `5d2f32ef0ca42d7582840528a91cba08a749be0f`, branch `feat/ui-functional-reaudit-2026-11-03`.
- D11 strategy A: preserve in-place, archiveCandidates=[], named minimal future deltas. 1083 tracked-deleted apps не восстанавливать; TakeRoom contracts/ADR не становятся MessageBox requirements. Owner-dirty provenance unclassified/preserve; будущий foundation сначала отдельно разрешает конкретное новое содержимое.
- D11 закрывает только baseline; D12 и downstream gates не закрыты автоматически.

### Прямое статическое уточнение для D02

По запросу координатора и MB4-004 выполнено bounded чтение текущих V3 Store.php, Groups.php, Api.php, DialogDeletion.php и migrations/005.sql из target cwd через SSH. Сначала самостоятельно проверены host/cwd, Git root/HEAD, source AGENTS/native canonical entry и применимые правила. Каждый из пяти файлов побайтово совпадает с Git blob указанного SHA; source SHA256 включены в result. Symbol search по migrations нашёл определения mb_dialog_access/mb_group_access/mb_message_access только в 005.sql. Ни PHP/SQL, ни DB/runtime не запускались. Остальные PAR source evidence остаются audit-derived; product-memory historical PASS не повышает runtime status.

Ниже все refs относительно V3 `solutions/messagebox/service/` @ `c5148946340d06c9549ea3a539daab723c88fad5`.

| Fact ID / операция | Точное наблюдаемое статическое правило | Source refs |
|---|---|---|
| ACL-001 / current subject | Enabled user той же company AND [admin OR membership current_group OR (current_group NULL AND существует conversation, account_group которого пересекается с user_group)]. Не все unassigned subjects общедоступны. Supervisor не имеет отдельной ветки. | migrations/005.sql:38–39; src/Groups.php:46–48; src/Store.php:25 |
| ACL-002 / history | Обязателен mb_dialog_access. Далее admin OR (session_id NOT NULL AND mb_group_access(responsibility.group_id)) OR (session_id NULL AND [mb_group_access(history_group_id) OR (history_group_id NULL AND current_group_id NULL)]). NULL history на assigned subject сам по себе не даёт non-admin доступ. Автор/бывший owner не является ACL. | migrations/005.sql:41–45; src/Store.php:32–33 |
| ACL-003 / immutable groups | responsibility.group_id не меняется UPDATE; non-NULL message.history_group_id не меняется на иной/NULL. NULL→group допускается и выполняется при claim/transfer/bind. Граница «immutable» не означает запрет первоначального назначения NULL-группы. | migrations/005.sql:47–61; src/Store.php:77–78,183–184; src/Groups.php:78 |
| ACL-004 / sendAllowed | fresh user + dialogAllowed; затем baseSendAllowed OR exact subject_reply_account(subject,account,conversation). Base — same-company enabled user и [admin OR user/account group intersection]. Финальный режим inherit OR selected account membership обязателен для ВСЕХ, в том числе admin и transfer exception. Selected-empty никогда не становится inherit. | src/Groups.php:27–33,54–64; src/Api.php:140 |
| ACL-005 / start | Same-company current subject ACL, generation fence, required expected_version и optional expected_assignment_version. При no active создаёт собственную session; при own active возвращает существующий результат; при чужой active start→409 already_owned. Нет отдельного admin/supervisor или send-policy gate для start. При unassigned group_id обязателен из claimGroups. | src/Store.php:73–80,133–137; src/Groups.php:47–48; src/Api.php:139 |
| ACL-006 / takeover и close | takeover допускается пользователю с current subject ACL и version/generation, закрывает чужую active reason=takeover и создаёт свою. Никакого admin-only/supervisor-only gate в методе нет. close, напротив, вызывает owned: только own active, совпадающие version/session/generation; admin не обходит own-owner условие. | src/Store.php:73–80; src/Api.php:139 |
| ACL-007 / resume archived | Только session action=start AND resume_archived=true, с current ACL и прежним generation/version. Снимает archive, увеличивает generation, начинает новую session. Не admin-only. Это уточняет прежнюю совместную строку archive/delete/purge/resume в action matrix: admin gate относится к delete/archive/purge, не к resume. | src/Store.php:75–80,133–137 |
| ACL-008 / transfer | Current subject ACL, accessLock, idempotent responseCommand, required expected_assignment_version. validateGroups требует существующую same-company target group, НЕ membership actor в target. Нет проверки admin, current session owner или наличия active. availableGroups(transfer=true) возвращает все группы company. Перенос закрывает active, фиксирует NULL historical group, сохраняет reply account exception, меняет assignment/version и requires_send_acknowledgement. Потерявшему доступ actor возвращается access_revoked, не чужая projection. | src/Groups.php:11–18,76–83; src/Api.php:111–114 |
| ACL-009 / bind/rebind | Source conversation same company, current source ACL; explicit target тоже ACL, kind=contact, source!=target; locks в стабильном порядке, source/target CAS. Admin требуется при source.kind=contact (rebind) ИЛИ разных source/target current_group_id. Для same-group первоначального bind нет owner-only gate. New contact наследует source group; unassigned создаётся ограниченным внутренним binding context, не общим ACL bypass. | src/Store.php:30,182–185; src/Api.php:148–149 |
| ACL-010 / bind active history | Old active рассматривается для source.kind=conversation. Если target active уже есть или group отличается — old закрывается reason=binding; иначе переносится responsibility.subject_id с сохранением owner/session identity. Переносятся conversation/message/call_history subject; существующие session_id не переписываются. | src/Store.php:183–184 |
| ACL-011 / delete/archive/purge | admin + current subject ACL до command cache; 64hex expected deletion snapshot, subject/account NOWAIT locks и повтор snapshot CAS. purge_history boolean optional false; закрывает active, archive/version/generation++. Удаление — admin-only, resume — ACL-007. | src/DialogDeletion.php:16–29,69–80; src/Store.php:24,124; src/Api.php:139 |
| ACL-012 / API case search | Api.php использует mb_strtolower(display_name + visible preview text) и mb_strtolower(query), затем str_contains. API case-insensitive substring подтверждён прямым кодом; до этого PAR-002 не обещал дополнительной case semantics. | src/Api.php:117; src/Store.php:32,36 |

Решение D12: **сохранить эти точные статические gates**; не добавлять owner-only/admin-only запреты transfer/takeover/bind/resume под видом parity и не удалять selected-empty guard ради admin. D02 вправе определить новые platform/owner roles, но любое изменение legacy operation gate обязано быть явным решением с последствиями, а не молчаливой догадкой. Permission to send остаётся отдельным от permission to claim/transfer; это не обещание успеха provider операции.

Дополнительные будущие acceptance scenarios:
- ACL-004: admin + selected-empty → send forbidden; manager with transfer reply exception + selected-empty → forbidden; inherit + exact allowed exception допускает только разрешённую subject/conversation отправку, не full account read.
- ACL-001/002: unassigned subject с пересечением account groups виден; без пересечения скрыт. Sessionless message с обеими NULL groups допускается только после current ACL; NULL history при non-NULL current group non-admin закрыт.
- ACL-005/006: manager с current ACL может takeover чужой active при точном version, но не close чужую active; selected-empty не блокирует сам claim, только send. Stale version проигрывает без частичного изменения.
- ACL-007/011: manager с current ACL может explicit resume, но не delete/archive/purge. Неверный generation или resume flag запрещает старую команду.
- ACL-008: non-owner manager с current ACL может transfer в same-company группу вне membership и затем теряет доступ. Cross-company target запрещён; lost response не порождает автоматический второй transfer.
- ACL-009/010: same-group initial bind не требует владельца active; rebind/cross-group требуют admin; concurrent target version change отклоняет без потери старых session_id.

Receipt semantics как неизменённый supporting baseline для D08: спецификация §8.5 и CH audit Receipt row — WA delivered реализован; TG delivery=false, native direct recipient read реализован; MAX delivered/read не обещаются. Общий DTO/status UI не доказывает provider receipt. Это audit-derived, отдельный direct receipt/runtime review MB4-002 не выполнялся.

R2 supersedes r1 evidence provenance только в перечисленных ACL/source фактах; сохраняет все 12 решений, 2 original audit criteria и отсутствие исключений. До supervisor acceptance общий результат — ready_for_supervisor_acceptance; другие gates и все NOT RUN продуктовые сценарии остаются.

## D12-r3 — calls listing/control и contacts gates

Дата: 2026-11-09; state **ready_for_supervisor_acceptance**, supersedes r2 только дополняющей точностью evidence. PAR-001–012 и ACL-001–012 сохранены. По дополнительному запросу MB4-004 напрямую прочитан Calls.php; файл соответствует frozen Git blob @ c5148946340d06c9549ea3a539daab723c88fad5. Store/Api уточнения используют уже прочитанные источники. Продуктовые проверки **NOT RUN**.

| Fact ID / поверхность | Точный static baseline | Source refs относительно solutions/messagebox/service |
|---|---|---|
| ACL-013 / calls listing | Authenticate; candidate accounts same-company, enabled, connected, not deleted, supported messenger/connector, с хотя бы одним доступным mb_dialog_access conversation. Затем exact/alias conversation разрешается с current dialog ACL, direct kind и embed subject scope. Своя responsibility и sendAllowed НЕ являются фильтром всего listing. view.can_claim = operator_id NULL AND sendAllowed; это hint, не достаточная авторизация команды. mine = exact operator/auth_session/auth_kind/scope либо recoverable prepared. Отозванные rows скрыты; MAX readiness drop не скрывает cleanup handle от exact прежнего call owner session. | src/Calls.php:75–87,108–145 |
| ACL-014 / calls mutations | prepare и claim требуют authority: dialogFence + owned active responsibility + replyAccount/sendAllowed + transfer acknowledgement + connected/enabled account. Claim дополнительно current dialog/assignment/provider generation, непротиворечивый operator/auth session/responsibility и per-direction capability для MAX/TG. start/answer/reject/hangup/lease проходят bound: exact operator/auth_session/auth_kind/embed revision, current generation/assignment/responsibility/send policy. reject не разрешён одному лишь читающему participant. can_claim из listing не обходит эти проверки. | src/Calls.php:26–42,147–200 |
| ACL-015 / contacts create/list/resolve | create/list не admin-only: list same-company current dialog ACL + display_name ILIKE; createContact требует имя/phones и разрешённую group (default first available), admin имеет group-selection bypass; internal binding_unassigned не передаётся public API whitelist. Resolve требует доступный account, baseSendAllowed плюс inherit/selected membership, available connected/enabled account и capabilities resolve-kind/start_conversation; existing subject проходит current ACL. Resolve не присваивает responsibility и не является send. | src/Api.php:116,140; src/Store.php:25,30; src/Groups.php:54–59 |

Решение: сохранить различие listing и control. PAR-004/PAR-011 «own active» относится к call mutations, а не к каждому элементу разрешённого списка. D02 не должен вводить blanket owner-only calls read или admin-only contacts create/list/resolve как якобы существующий V3 gate.

Будущие fixtures: non-owner current-ACL пользователь видит разрешённый call metadata, но command/claim без own responsibility получает denial; selected-empty пользователь может читать допустимый список, can_claim=false и mutations запрещены; чужой tenant/dialog/launch scope исключён. Call reject без exact bound identity запрещён. Контакт manager создаёт только в доступной группе; public payload не включает internal binding_unassigned. Resolve со selected-empty не вызывает provider и не открывает session. Старый call scope после bind/revoke не возвращает metadata/control/media. Exact test targets остаются MB4-021, запуск здесь не выполнен.

Текущая reviewable matrix revision: **D12-r3**. Dependency D11-r3 consumed; ready for delegated supervisor technical acceptance, owner signature не заявляется. Всего 12 PAR решений, 15 scoped ACL clarifications, два исходных audit criteria; no feature exclusions.

## D12-r4 — final delegated technical acceptance

- Current status: **Accepted — completed_with_limitations**; date 2026-11-09; recorded 2026-11-09T16:22:12.358391+00:00.
- Decision maker: **supervisor /root**, delegated technical authority из актуального поручения владельца выполнить backlog автономно. Owner signature не получена, не заявляется и не требуется как повторный routine gate.
- Provenance: сообщение /root → /root/implement_mb4_002 в этой task session, 2026-11-09: «Как supervisor принимаю все PAR-001–012 и direct-source уточнения ACL-001–015 без feature exceptions». Отдельный transport message ID инструментом не предоставлен; не выдумывается.
- Точная рассмотренная ревизия: **D12-r3**; ADR SHA256 `e49d7bc777ac233847373cf6388c162f0e13d7bf780d751303cc8d20cae60106`; matrix SHA256 `1c72fadd4a8850c21d8f092bcf55ec37cce9c081466f38f9af23398ad9b54c39`.
- Выбранные строки: PAR-001 KEEP_CONFIRMED; PAR-002 KEEP_CONFIRMED; PAR-003 KEEP_CONFIRMED; PAR-004 KEEP_CONFIRMED; PAR-005 KEEP_CONFIRMED; PAR-006 KEEP_CONFIRMED; PAR-007 KEEP_CONFIRMED; PAR-008 KEEP_CONFIRMED; PAR-009 KEEP_CONFIRMED; PAR-010 KEEP_CONFIRMED_AND_NEW_REQUIREMENT; PAR-011 KEEP_CONFIRMED; PAR-012 EVIDENCE_BOUND.
- Все уточнения **ACL-001–015** приняты в точной редакции r3. Ни legacy ACL, ни supervisor/owner permissions не расширяются догадкой; no feature exceptions.
- Приняты обе поисковые поверхности, exact current/history/NULL/send-policy gates, static MAX directions отдельно от live, сохранённая V3 история отдельно от bounded provider import, существующий SDK/dialog scope отдельно от новых full-purpose требований и полный разрешённый iframe с recovery.
- Эта запись **supersedes** все более ранние pending D11/D12/acceptance statements в данном append-only документе. D11-r3 consumed; D12 technical gate **closed** для документного результата. Остальные D02–D10/D13 и downstream product criteria остаются за своими задачами.
- R4 только фиксирует реально полученную техническую приёмку; r3 choices/границы не меняются. Финальные bytes появились после решения координатора, поэтому его чтение именно r4 до её создания не заявляется.
- Ограничения принятия: **document-only**; runtime parity, provider/native/live sound, browser/mobile, migration/cutover и реальная внешняя система **NOT RUN**. Техническое принятие не является owner operational authorization.
- Final matrix SHA256 по всему файлу записан в ADR r4 и execution JSON; исторические hash r1/r2/r3 относятся к прежним bytes. Shared registry/dashboard/status/plan изменяет координатор.


## QA-044/revoke-login — дополнение к D12-r4 от 2026-11-26

- **Решение владельца — B.** Для второго запроса отметки прочтения после отзыва login-сессии требуется одинаковый публичный исход V3 и V4 по наблюдаемой проекции QA-044: HTTP 403, точный регистрозависимый код `csrf_invalid`, отказ ACL и отсутствие полей успешного чтения. Запись допуска от 2026-11-26T16:47:14.100541+00:00 фиксирует ответ «1. б». Вариант A из предложения от 2026-11-25 больше не рассматривается. [Допуск владельца](../execution-run/continuation-20261115-sequential/owner-unblock-20261126.json)
- **Статус продукта — FAIL до повторной проверки.** В двух синтетических сравнениях итог был 3 PASS / 1 FAIL / 0 SKIP. Первый запрос вернул 200, второй со старой парой cookie/CSRF и другим непрочитанным сообщением вернул V3 `403 csrf_invalid`, V4 `401 SESSION_UNAVAILABLE`. В обеих версиях отказ сохранил состояние после отзыва, первую квитанцию и ноль прикладных provider requests. Реальный локальный logout V4 подтвердил отзыв и очистку обеих cookie, а контроль с прежней парой воспроизвёл 401. [Предложение с исходными данными](../../../../.cache/messagebox-v4/MB4-002/qa044-revoke-login-proposal-20261125/proposal.md) · [Сводка сравнений](../execution-run/results/MB4-021-qa044-read-batches-20261125.json) · [Контроль logout](../../../../.cache/messagebox-v4/MB4-026/read-authority-20261125-TH5oZI/report.md)
- **Связи.** QA-044, FR-001/002/011/026/028, PAR-003 и PAR-011. D12-r4 остаётся принятым техническим baseline PAR-001–012 и ACL-001–015. Допуск относится к исходу QA-044. Следующий контракт — предложение MB4-002 для согласования Identity и API по отдельному поручению. [Критерий QA-044](../audit/07-acceptance.md) · [Трассировка](../traceability.md)

### Предлагаемый контракт Identity → API

Поверхность — только локальная cookie-мутация `POST /api/v1/subjects/:id/read`, после проверки формы запроса, точного разрешённого Origin и режима credentials. Identity через свой публичный порт возвращает типизированный отказ перед выдачей proof, если предъявлена согласованная каноническая пара `mb_session` и `X-CSRF-Token`, а lookup по tenant selector и хешу целой cookie видит отзыв или отсутствие записи. Привязка предъявленного CSRF к cookie использует существующую V4-деривацию и сравнение в постоянное время. При наличии строки проверка сохранённого CSRF-хеша обязательна для любой выдачи proof. Проверка пары при отсутствии записи пригодна только для классификации отказа. Единую категорию отказа используют для отозванной и удалённой/неизвестной пары, включая результат очистки строки. API получает категорию без признака существования сессии, tenant/actor IDs, cookie, CSRF и данных subject. Для неё нет ни proof, ни tenant binding, ни продуктового чтения/записи.

| Условие | Ожидаемый HTTP V4 |
| --- | --- |
| Согласованная пара для отозванной или отсутствующей записи, отказ в подготовке отметки прочтения | **403 `csrf_invalid`**, JSON в каноническом envelope `MessageBoxApiError`. |
| Активная сессия с отсутствующим, неверным или чужим CSRF, включая корректный по форме заголовок от другой cookie | **403 `ACCESS_DENIED`**. Та же категория для несогласованной пары при отзыве или отсутствии строки. |
| Нет login-cookie, одиночное значение cookie некорректно по формату credential | Действующий **401 `SESSION_UNAVAILABLE`**. |
| Origin отсутствует, чужой или `null`, есть Authorization, дубликат или пустая именованная cookie | Действующий **403 `ACCESS_DENIED`**. Проверка транспорта предшествует совместимому отказу. Некорректный UUID/DTO сохраняет действующий ответ валидации. |
| Пара допущена к транзакции, но финальная проверка сессии, membership или ревизий отклоняет операцию | Существующий fail-closed отказ и откат. `SESSION_UNAVAILABLE` на этапах admission/revalidation сохраняет 401. Действующие ACL/conflict и инфраструктурные ошибки сохраняют свои контракты. |
| Подтверждённый logout, restore, прочие cookie-мутации и bearer/iframe API | Действующие контракты. Контроль старой пары после logout меняется только для указанного read-маршрута. |

Пример тела совместимого отказа на V4. Статус и машинный код сопоставляются с наблюдением V3. V4 сохраняет свой envelope и серверную корреляцию.

```json
{"error":{"code":"csrf_invalid","message":"Access denied.","correlationId":"cda8126a-c69b-4443-9791-6003232512c7"}}
```

Ответ JSON с `Cache-Control: no-store`, без `details`, данных чтения и `Set-Cookie`. Запрещены bootstrap, продление и ротация сессии при отказе. API отображает только типизированный отказ этого маршрута. Остальные 401/403 и общий error mapping сохраняют свою семантику. Если отзыв произошёл между discovery и подготовкой записи, повторная подготовка также отказывает. Если отзыв выиграл гонку после admission, действующая транзакционная проверка блокирует commit. После смены контекста разрешено восстановление из авторитетного snapshot, без автоматического повтора мутации. [Действующий порт Identity](../../../../apps/api/src/modules/identity/application/local-mutation-session.facade.ts) · [Маршрут read](../../../../apps/api/src/modules/messaging/presentation/message-reads.controller.ts) · [Действующий error schema](../../../../packages/contracts/src/messagebox/errors.ts)

### Порядок согласования и приёмки

1. **Identity (MB4-026)** и **API/Contracts (MB4-017/019 с владельцем read в MB4-043)** согласуют таблицу, тип отказа на публичной границе Identity и точные пути реализации. Потребитель отказа получает только категорию. API добавляет точное значение `csrf_invalid` в версионированный контракт ошибки read и ограничивает его выдачу этим маршрутом. Общий error parser клиента должен понимать новый код. Допуск владельца фиксирует требование к исходу, отдельное поручение определяет реализацию.
2. **API и владельцы Web/SDK** согласуют ADR совместимости и миграцию существующего `/api/v1` до включения нового ответа. Старый strict parser отвергает новый код как protocol error, а cabinet lifetime сейчас завершает контекст по 401. Сначала обеспечить клиентам понимание 401 `SESSION_UNAVAILABLE` и новой точной пары 403/`csrf_invalid` для read. Для неё завершать текущий контекст кабинета, очищать защищённые кэши и останавливать старые запросы/подписки как при 401. Обычный 403 `ACCESS_DENIED` не завершает контекст, поздний отказ прежнего контекста не завершает новый. Проверить также SDK/PHP или другие фактические потребители маршрута. До подтверждения совместимости оставить прежний ответ. Если безопасный переход на v1 невозможен, согласовать отдельную версию и явное изменение целевой поверхности QA-044 до rollout. [Правила версионирования](../../../../rules/contracts.md) · [Парсер Web](../../../../apps/web/src/shared/api/http-response.ts) · [Жизненный цикл кабинета](../../../../apps/web/src/app/cabinet-lifetime.ts)
3. **Identity и API** при отдельном запуске проверяют точную пару на подтверждённом logout и управляемом revoke, повтор после физического удаления строки, синтетическую неизвестную согласованную пару, неверный/чужой/отсутствующий CSRF, transport/Origin, изоляцию tenant и запрет fallback bearer→cookie. Для разрешённого запроса и гонки read/revoke проверить обе очередности commit. При выигравшем отзыве сравнить снимки после отзыва и после отказа: сообщения, квитанции, версии subject/assignment, аудит операции, инвалидации, outbox и attempts. Первая квитанция сохраняется, второй нет, provider requests = 0. Проверить контракт ошибок, отсутствие `Set-Cookie` и реакцию клиентов, включая отсутствие повтора. [HTTP-спецификация read](../../../../apps/api/test/integration/message-reads-http.spec.ts) · [Матрица Identity](../tasks/MB4-026.md)
4. **MB4-021** после согласованной реализации повторяет QA-044 на двух отдельных синтетических PostgreSQL с прежним закреплённым входом и fake providers. Обновляет ожидаемый V4 wire-результат этой строки и требует точное совпадение сырых HTTP-статусов и кодов `403 csrf_invalid` с обеих сторон, включая регистр. 401, альтернативный код, утечка, мутация после отзыва или provider request дают FAIL. Прежние FAIL-артефакты остаются доказательством первоначального расхождения. Соседние close/transfer/remove-group проходят свои прежние assertions. **MB4-098** учитывает результат после появления нового evidence. Боевые подключения отложены владельцем. [Предыдущий отчёт MB4-021](../execution-run/results/MB4-021-qa044-read-batches-20261125.json)
