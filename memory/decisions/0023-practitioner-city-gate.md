# 0023. Город при создании аккаунта мастера

- Status: Accepted with owner changes, 2026-11-01.
- Authority: «1. ок 2. пусть пересохранит сам будет виноват 3. сделай выбор города обязательным при регистарции и все».
- Related: ADR0012/0017/0019/0021; plan0020.

## Accepted decision
Город обязателен при регистрации мастера администратором (ACC01). Нет public signup,
first-login onboarding, отдельного city gate, expectedRevision, revision или409-конфликта.
Профиль остаётся собственностью practitioners, создаётся в той же transaction, что account.
Сохраняются доверенные providerPlaceId/name/region/countryCode/timezone М15.
Admin CreateAccountRequest practitioner требует citySelectionToken, проверяемый по actor admin
в общей write transaction. Owner request неизменён. Credentials response не содержит profile/city.
Существующие legacy profiles сохраняются с nullable city без выдуманного default и без запрета входа.
Новые admin registrations без города не проходят. Мастер/администратор могут менять city,
город не стирается. Последняя прошедшая transaction запись побеждает, без version protocol.
Изменение city не публикует profile и не меняет identity/name/association.
Полного admin profile UI здесь нет; ввод при создании аккаунта и self city panel в /account входят.

## Accepted HTTP/model
GET /practitioners/mine; PUT /practitioners/mine/city {selectionToken};
GET /admin/accounts/:id/practitioner (account ID);
PUT /admin/practitioners/:id/city {selectionToken} (profile ID), всё под /api/v1.
Response {id,name,city:null|GeographyCity}, private no-store; no-city legacy read разрешён.
RequestOriginGuard/SessionGuard и повторный AccountsFacade.authorize/target status/ownership
в transaction. City token обязателен, city purpose/actor/expiry проверяются внутри lock;
сырые zone/city/actor/expectedRevision не принимаются. Save без provider requests.
Admin читает active/blocked/deleted, пишет active/blocked; self только active practitioner.
Unknown404, forbidden403, auth401, malformed400, invalid selection422 по М15.
Никакой новой зависимости/config или account city copy.

## Compatibility and migration
Один MVP client обновляется совместно с API: practitioner admin POST требует новый token;
это принятый breaking contract на v1, без новой route version по rules/contracts.
Существующие fixtures/probes подстраивают валидные registration bodies, проверки отказов сохраняются.
Generated additive migration nullable city fields/all-or-none constraint; старые записи и IDs
не меняются. Atomic external registration гарантирует city независимо от nullable legacy storage.
Никакого reset и миграции запущенной demo в рамках реализации.

## Verification
План0020: owned DB, actual API/browser/transactions, registration rollback/token/roles,
last-write-wins concurrency, старые profiles/migration/restart, search/pending/session/stale,
Storybook и targeted M11 probes. Live≤4 поиска без auto retry; backend reads/saves без внешней сети.
Расписания/bookings не создаются; A26 и дальнейшее использование zone остаются в будущих пакетах.

## Implementation evidence
2026-11-01: Done по принятой редакции: migration0006, atomic required-city registration,
self/admin reads/writes и UI. Check PASS; owned API19/19, M22a browser13/13, М11 API19/19+
browser13/13, Storybook5/5, HttpClient1/1 и live4/4 (2 successful searches, 3 total attempts)
PASS. Все own DB удалены. No onboarding gate/revision protocol, no deployment or commits.
Подробные команды/артефакты — plan0020.

## Historical proposal — superseded by owner decisions above
Следующий текст — первоначальное предложение, не действующие требования.

# 0023. Город профиля мастера и доступ к личному кабинету

- Status: Proposed — требуется принятие S01 владельцем, 2026-11-01.
- Related: ADR0012, ADR0017, ADR0019, ADR0021; план0020.
- Scope: М22a; без М22b, публикации, расписаний или bookings.

## Context
М11 уже создаёт реальный named profile и account атомарно. Таблица practitioners.profiles
содержит UUID id, unique accountId, name и timestamps; city/read/update ещё отсутствуют.
М10/М12/М15 Done. ADR0021 предоставляет actor-bound city selectionToken и серверный
verifier без нового provider request; повторять city schema/каталог или AccountResponse нельзя.
Исходный Draft не определяет HTTP contract, повторную смену/конкуренцию и admin paths.

## Proposed decision: model and city changes
Расширить существующий profile: nullable city, revision integer default0; identity/name не менять.
City хранит providerPlaceId/name/region/countryCode=ru/timezone из верифицированного М15 token;
в persistence все city fields либо null, либо заполнены. Новая сущность profile не создаётся.
Отдельный publication flag не добавляется: до М34 public profile API отсутствует;
наличие city не означает публикацию. Ссылки/услуги/association не изменяются.
Первая и последующая явная установка города используют одну операцию; удалить город нельзя.
expectedRevision обязателен для предотвращения потери изменения из другой вкладки:
несовпадение →409 PRACTITIONER_PROFILE_CHANGED и предложение перечитать профиль/подтвердить снова.
Успешная запись увеличивает revision на1; неудачная оставляет профиль и revision неизменными.
Это не booking idempotency protocol. Потерянный ответ разрешается повторным чтением текущего профиля.
Изменение города не переписывает будущие local schedule clock times или booking instants:
их проверка остаётся обязательной в М25/М28–М30/М43, где появятся эти данные.

## Proposed decision: HTTP
Все paths под /api/v1. Private responses Cache-Control:no-store.
SessionGuard и RequestOriginGuard используют существующую policy ADR0017;
write повторяет authorize/target ownership/current revision/token verify внутри BusinessUnitOfWork.
PUT принимает только {selectionToken,expectedRevision}; city/zone/actor/profile ID в body запрещены.
Verifier проверяет city purpose, MAC/expiry и actorId текущего оператора.
Admin выбирает город через собственный М15 token; чужой practitioner token администратору не подходит.

| Route | Доступ | Response200 |
|---|---|---|
| GET /practitioners/mine/onboarding | practitioner, включая no-city | {city:null или GeographyCity,revision} |
| GET /practitioners/mine | practitioner с сохранённым city | {id,name,city,revision} |
| PUT /practitioners/mine/city | practitioner, включая no-city | {id,name,city,revision} |
| GET /admin/accounts/:id/practitioner | admin; id=account ID | {id,name,city:null или GeographyCity,revision} |
| PUT /admin/practitioners/:id/city | admin; id=profile ID | {id,name,city,revision} |

Отдельные response schemas для nullable onboarding/admin и city-required private profile.
Admin может читать hidden/blocked/deleted profile, менять active/blocked, но не deleted,
как принято для М16. Master меняет только собственный active account/profile.
Unknown target →404 PRACTITIONER_PROFILE_NOT_FOUND; чужой self target невозможен в URL.
Owner не имеет practitioner/admin прав →403; guest/expired/revoked — прежние401.
Нет города при GET mine →403 PRACTITIONER_CITY_REQUIRED без данных профиля.
Невалидный body/UUID →400; invalid/expired/foreign/purpose token — существующие422 М15.
Admin exception — не средство для мастера обойти city gate.

## Proposed decision: access and UI
Реальный защищаемый сценарий сейчас — чтение собственного профиля для /account:
страница после выбора показывает сохранённые name и city/region/timezone.
GET mine — настоящий read существующего предметного объекта, не placeholder booking API.
Минимальный onboarding-read сообщает city/revision для выбора и не раскрывает предметные данные.
Auth session/current, login, logout, self-password, city-search/verify и выбор города доступны без города.
Существующие owner/admin-only APIs остаются недоступны мастеру по role guards; public catalogs
не превращаются в private APIs. Новых booking/calendar endpoints ради приёмки нет.
City policy подключается к GET mine и повторяется в будущих subject operations; каждый новый
consumer обязан вызывать её в общей transaction, не полагаться на redirect.
UI /account/city под auth+practitioner, /account под auth+server profile gate; /account/password —
только auth. Owner/admin на onboarding не направляются. После save — /account, без flash
private content. С /account доступна повторная смена города; на city page доступны logout/password.
Поиск только явным submit, выбор radio с region/zone; поиск сам город не сохраняет.
Stale response не подменяет новые результаты/аккаунт; pending исключает double submit;
сетевая ошибка/409/expiry сохраняет исправляемый ввод, требует нового подтверждения при409.
Используется прежний UI-kit, без зависимости/config или изменения AccountResponse.

## Proposed verification
make check, targeted formatting/diff-check; Storybook той же формы .stories.js.
Ручные Docker/Make probes в .cache/m22a/, не новые тесты в Git:
существующий adminFixture, owned DB и реальные Nest/HTTP/session/browser/transactions.
Проверить: no-city GET403, onboarding/auth/password доступ, direct routes/reload,
первый/повторный выбор, чужой actor/подмена zone/expiry, admin active/blocked/deleted,
две concurrent writes с одним revision (один200, один409), rollback после revoke/ожидания lock,
сохранность migration данных М11/М16, reload/restart и отсутствие publication.
Для controlled search подменяется только внешний provider transport, как М15;
verifier/signature и всё внутреннее — настоящие. Все own DB удаляются в finally.
Предложен ограниченный live budget≤4 city-search запросов, ≤1/с, без автоматических повторов;
ни ключей, ни cookies/selectionTokens в артефактах, ни чтения чужих project credentials.
Транспорт проверяется существующим geography route, demo DB не мигрируется/не сбрасывается.
Если transport недоступен — явный blocker live, не выдавать controlled за live.
Команды: make -C prog SHELL=/bin/sh check; make -C prog SHELL=/bin/sh db-generate name=m22a_practitioner_city;
прочие probe/build/storybook commands через существующий make sh/storybook-build на local.
Точные cases и артефакты фиксируются в плане до запуска.

## Approval
Не принято. Код/API/DDL пока не изменены; требуется принятие предложения или корректировки
нового контракта, повторной смены/конкуренции и access policy.
