# 0021. М15 — доверенный выбор географии и бюджет Geoapify

- Status: Accepted by owner «ок делай», 2026-11-01.
- Date: 2026-11-01.
- Related: ADR0011, ADR0014, ADR0017; план 0013.
- Requested execution: gpt-6.1-terra / ultra. Фактические параметры текущего вызова не аттестованы.
- Профиль: сложная backend-интеграция (описание задачи, не именованный Codex profile).

## Context
М06 доказал возможности провайдера; М10 предоставляет session/Origin guards.
platform не может импортировать accounts. Временный proxy М06 доступен на loopback хоста;
это не подтверждает доступность из bridge-контейнера API.
Владелец разрешил подготовить S01; впервые предложенные API/config/схема/probes требуют принятия.
Параллельно выполняется М11: operations и exports accounts перечитать непосредственно перед правками.

## Decision

### HTTP и доступ
Все маршруты POST, JSON, /api/v1/geography; обязательны действующая session, Origin
и X-TakeRoom-Request: 1 по существующему RequestOriginGuard.
Города: admin/owner/practitioner; адреса: admin/owner; гостю 401, запрещённой роли 403.
blocked/deleted/revoked/expired обрабатываются существующим accounts; проверки до внешнего запроса.
Публичный city search будущих каталогов сюда не входит.

| Route | Strict request | Response 200 |
|---|---|---|
| /cities/search | {query: string} | {items: CitySelection[]} |
| /addresses/search | {query: string, cityToken: string} | {items: AddressSelection[]} |
| /selections/verify | {selectionToken: string, point?: {longitude, latitude}} | {kind, city, address?, point?} |

query: trim, 3–200 символов; server limit=5, lang=ru, countrycode:ru, city type=city.
Ни client limit, ни provider URL, ни zone override не принимаются.
CitySelection: {city: {providerPlaceId, name, region, countryCode: "ru", timezone}, selectionToken}.
AddressSelection: {city, address: {providerPlaceId, formatted, originalPoint}, selectionToken}.
providerPlaceId — непрозрачная строка 1–4096, НЕ внутренний UUID.
Ответы Cache-Control: no-store. Поиск с нулём валидных результатов возвращает items: [].
Неполные/некорректные provider records отбрасываются; malformed envelope даёт 502.
Адрес допустим только при совпадении country/city/state/IANA с подписанным городом
(Unicode NFC, trim и схлопывание пробелов; без fuzzy matching и выбора первого совпадения).
Несовпадающие варианты не подписываются; смена города требует нового явного выбора.
Исходная точка и скорректированная point независимы; point разрешена только для адресного token.
Longitude [-180,180], latitude [-90,90], только конечные числа. Drag не вызывает провайдера.

### Доверие выбранному результату
HMAC-SHA256 через node:crypto, без новой зависимости. Token = base64url(payload).base64url(mac).
Payload: version=1, purpose=city|address, actorId, issuedAt, expiresAt, строго проверенные данные.
TTL 30 минут; MAC проверять timingSafeEqual с предварительной проверкой длины.
Максимум token 16 KiB; strict schema, bounded fields, единственный формат кодирования.
GEOGRAPHY_SELECTION_SECRET — отдельный 32-byte random secret в hex (64 символа),
не GEOAPIFY_API_KEY; только env → AppConfig. Ротация инвалидирует старые tokens.
Повторное использование до expiry допустимо; token не заменяет session/ownership.
verify не продлевает TTL и не делает внешних запросов.
Будущие consumers обязаны сами вызвать общий verifier на сервере и проверить ownership,
а не доверять тому, что браузер ранее вызвал /verify. Обычное сохранение остальных полей
использует ранее сохранённую географию и не требует нового token.
Подписывание не доказывает абсолютную точность провайдера; оно предотвращает подмену DTO клиентом.

### Бюджет и ошибки
Предложенный внутренний бюджет М15: 1000 outbound requests/UTC day на deployment;
2 старта/rolling second глобально, 20/rolling minute на account; одновременно не более 2
provider requests при единственном API process. Масштабирование API не входит в этот этап.
Без очереди и автоповторов; timeout 10s; response body ≤256 KiB; redirects запрещены.
Локальная занятость даёт 429 без расхода credits. После выдачи permit попытка считается,
включая ошибку сети/abort; компенсации счётчика нет.
Дневной и частотные лимиты сохраняются в operations.geography_request_budgets:
UUID id, unique scope_key/window identity, counters/timestamps, created_at/updated_at.
Таблица содержит только технические окна/actor ID, не запросы, адреса, ключи или городские справочники.
Резервирование атомарно: все ограничения проверяются в короткой DB transaction с фиксированным
порядком блокировок; внешняя сеть только ПОСЛЕ commit. Провал transaction запрещает запрос.
Это отдельный технический quota port, не BusinessUnitOfWork/global business lock.
Rolling limits хранят последние timestamps в ограниченных массивах (≤2/≤20); очистка старых
actor windows при резервировании. UTC day берётся из DB clock; разные API рестарты не сбрасывают budget.
1000 — бюджет проекта, НЕ гарантия остатка общего Geoapify account. Другие приложения расходуют
его независимо; условия Free и соответствие request→credits перепроверить до live.
Отмена соединения клиента отменяет provider fetch; уже начатый запрос остаётся учтённым.
Не делать cancel-by-actor (одна вкладка не должна отменять другую); stale-response UX — будущие формы.

Ошибки: 400 VALIDATION_ERROR; 422 GEOGRAPHY_SELECTION_INVALID/EXPIRED;
429 GEOGRAPHY_RATE_LIMITED с Retry-After; 502 GEOGRAPHY_PROVIDER_INVALID_RESPONSE;
503 GEOGRAPHY_UNAVAILABLE/GEOGRAPHY_PROVIDER_LIMITED; 504 GEOGRAPHY_TIMEOUT.
Provider 401/403 не отдавать как auth-ошибку пользователя; безопасный 503.
Provider 429 включает общий persisted cooldown минимум 60s, bounded Retry-After до 24h.
Никаких URL с ключом, request payload, tokens, cookies, сырых provider errors в логах/ответах.
Логировать только whitelist: outcome, duration, количество элементов, безопасный request id.

### Размещение и wiring
platform/geography: pure DTO/port, parser, adapter, HMAC verifier, технический config.
operations: orchestration use case, quota port/repository/table и HTTP controller.
SessionGuard/RequireRoles/sessionActor доступны через согласованный public export accounts;
platform по-прежнему не импортирует accounts. Контроллер вызывает один use case.
Модуль operations уже создаётся М11: расширять актуальные файлы, не заменять их заготовкой.
HTTP error filter расширить конкретным GeographyHttpError; не менять существующие auth semantics.

### Сетевой маршрут — обязательное открытое решение
Предлагается runtime прямой HTTPS к фиксированному api.geoapify.com:443 либо явный
GEOGRAPHY_HTTPS_PROXY, доступный ИЗ сети API, без автоматического fallback.
Секрет GEOAPIFY_API_KEY передаётся только tools/API, включая demo environment override.
Proxy URL — server config, без credentials/query/fragment, никогда из HTTP DTO.
TLS verification не отключается. Поддержку per-client proxy штатным Node API сначала проверить
в установленном runtime; если нужен новый пакет, отдельное согласование до установки.
М06 URL 127.0.0.1:18087 нельзя записывать в bridge API; не менять сеть API на host.
Не расширять bind существующего proxy и не использовать MessageBox credentials без разрешения.
Нужен выбор владельца: предоставить доступный API proxy либо разрешить отдельную проектную
подготовку runtime-маршрута с уточнением инфраструктурного scope. До этого live blocked.
Контролируемая реализация может идти после принятия остальных решений, но М15 нельзя закрыть
без проверки реального dev/runtime маршрута.

## Verification proposal
Постоянные Docker probes (не одноразовые тестовые файлы) требуют принятия вместе с S01.
Реальные HTTP endpoints/bootstrap, отдельная owned БД takeroom_m15_probe_<random>,
отдельный порт, собственные fixture accounts всех ролей. Demo не мигрировать и не сбрасывать.
Подмена только внешнего provider transport для controlled cases; реальные accounts/session/DB/HTTP.
Live ≤12 запросов на согласованный запуск, ≤1/с, без автоматического повторения;
повторный live budget согласуется отдельно, failed попытки тоже учитываются.
Controlled: роли/Origin, strict DTO, два одноимённых города, invalid provider fields,
city/address mismatch, подмена/expiry/actor/purpose tokens, coordinate bounds/drag,
timeout/abort/401/403/429, cooldown, concurrency, day boundary/restart и redaction.
Live: Москва/Екатеринбург/два Советска, адреса и зоны; evidence через настоящий API.
Не скачивать карту/тайлы и не расходовать квоту ради симуляции 429.
Отчёты .cache/m15-probe/<run-id>/results.json, whitelist без токенов/секретов/полных адресов;
owned DB cleanup в finally и проверка отсутствия оставшихся принадлежащих запуску БД.

## Consequences
Дополнительные secret и quota persistence обоснованы доверием и перезапусками.
Нет городского каталога, cache ответов, новых npm dependencies или девятого предметного модуля.
S01 остаётся Proposed до принятия API/config/DDL/probes и решения о runtime route.

## Acceptance
2026-11-01: владелец принял API/config/DDL/probes и поручил подготовить проектный runtime route ответом «ок делай». Исторические ожидания согласования выше заменены этой записью. ADR перенумерован 0021 из-за параллельного ADR0020 М12; содержимое М12 не менялось.

## Runtime implementation scope
R2: отдельный geography-proxy profile, read-only tools image, host network только relay, bind на gateway сети TakeRoom, source subnet allowlist, только CONNECT api.geoapify.com:443 к local SOCKS18086. API остаётся bridge. Make geography-proxy-config/up/down. Secret генерируется на local в .env без вывода. Сам SSH upstream не создаётся до ответа о доступах MessageBox.

Условия Geoapify перепроверены 2026-11-01: Free 3000/day и 5/s, geocoding обычно 1 credit/request: https://www.geoapify.com/pricing/ и https://apidocs.geoapify.com/docs/geocoding/. Attribution обязателен в будущих consumer UI.

R2 уточнение по факту: bridge→host gateway также timeout. Принятый проектный маршрут реализуется двумя контейнерами: geography-proxy только в compose bridge без published ports → защищённый Unix socket .cache/m15-route/egress.sock → geography-egress(host network) → local SOCKS18086. API не меняет network mode, firewall/VPN не меняются. Host gateway listener удалён. chmod directory0700/socket0600, UID проекта, target allowlist api.geoapify.com:443 остаётся. Скрипт geography-api-relay.mjs добавлен к scope R2 (9 файлов с памятью).

## SSH verification — 2026-11-01
Владелец ответом «если нужно сделай» разрешил восстановление отдельного TakeRoom туннеля
через credentials MessageBox без их копирования. Добавлен Make geography-tunnel action=up|status|down.
SSH отказал до auth: новый host key не совпадает с сохранённым. StrictHostKeyChecking сохранён.
Нужна независимая верификация fingerprint владельцем; после неё own known_hosts TakeRoom,
не изменение MessageBox. Runtime/live до этого blocked, исходные решения не отменяются.

## Подтверждение ключа
Владелец ответом «да делай» подтвердил новый fingerprint; повторный keyscan совпал,
публичный ключ закреплён только в .cache/m15-tunnel/known_hosts TakeRoom.
Host-key gate снят. Следующий SSH отказал по authentication; нужны актуальные credentials.
StrictHostKeyChecking остаётся yes; новые подключения без смены данных не повторяются.

## Восстановление upstream
Владелец предоставил новые данные; пароль введён только в SSH password prompt с отключённым
echo, не сохранён в файлы/переменные окружения/argv/отчёты. MessageBox binding не менялся.
Туннель TakeRoom восстановлен, strict host-key pin сохранён. Helper с чтением старого binding
удалён из постоянного скрипта: при отсутствии master нужен интерактивный make geography-tunnel,
пароль не хранится для автоматического рестарта. Постоянный автозапуск не создавался.
Dev и runtime-image no-key HTTPS probes PASS (корень Geoapify отвечает 503, TLS успешен;
это проверка транспорта, не geocoding). Геокодирование подтверждается отдельным live probe.

## Результат реализации
М15 Done: live6/6 (6 outbound attempts), controlled13/13, quota5/5, config2/2, dev/runtime TLS PASS. Все прежние блокеры сняты. Пароль только transient SSH prompt; runtime route оставлен работающим без автозапуска. Проверочные БД удалены; demo не мигрировалась. Evidence в плане0013 Final acceptance.
