# M06 — документальное исследование и протокол проверки

Дата: 2026-11-01. G01/G02a выполнены; G02b выполнен и принят владельцем; ADR 0014 Accepted, М06 закрыт.

## Принятие результата — 2026-11-01
М06 завершён: ADR 0014 принят владельцем 2026-11-01; Geoapify + MapLibre + OpenFreeMap, PNG 800×450/zoom 15. Проверки 20/20 и визуальный просмотр пройдены. Бизнес-A02 остаётся в следующих пакетах. Владелец подтвердил условия закрытия ответом «да доделывай». DaData как замена отклонена в пользу проверенной связки. Исторические ожидания согласования ниже заменены этой записью.

## Актуальный результат проверки — 2026-11-01
- По поручению владельца «проверь теперь задачу» G02b технически выполнен: **20 PASS, 0 FAIL, 0 BLOCKED**, 15 сценариев R01–R15 с отдельными вариантами ошибок. Последний запуск: [results.json](../../artifacts/m06/2026-11-01T07-42-05.873Z/results.json), exit 0. Предыдущий полный запуск 07-38-18.968Z также 20/20.
- R01–R05: реальные ответы Geoapify, Москва/Екатеринбург и два Советска с правильными регионами/IANA-зонами; неоднозначный поиск сохраняет варианты. 7 запросов за запуск, без автоматических повторов.
- R06–R11: реальные PNG через MapLibre/OpenFreeMap; смена координат сохраняет город/зону, смена адреса обновляет зону и карту, прочие поля не перерисовывают PNG. Повторное чтение сохранённого файла в новом браузере: 800×450, прежний SHA-256, 0 внешних запросов. Это lifecycle прототипа на диске, не бизнес-API/БД/форма локации.
- R12/R13 — контролируемые проверки missing key, HTTP 401/403/429, фактического fetch timeout на локальном сервере и семи некорректных вариантов географии/пустого ответа. R14 — контролируемый HTTP 503 стиля: прежние метаданные и PNG неизменны. Ошибки провайдера не провоцировались расходованием квоты.
- R15: визуально просмотрены JPEG-preview исходных PNG Москвы и Екатеринбурга; маркер, улицы и все четыре источника видны. [visual-review.json](../../artifacts/m06/2026-11-01T07-42-05.873Z/visual-review.json) содержит SHA-256 оригиналов; автоматический results.json намеренно сохраняет visualReviewRequired=true, отдельный review закрывает ручной шаг. Атрибуция повторяет часть названий из source и custom, но не обрезана.
- [preview.html](../../artifacts/m06/2026-11-01T07-42-05.873Z/preview.html), map-1.png/map-2.png/map-3.png, map-metadata.json и network-summary.json сохранены только на local внутри prog/artifacts/m06/. Артефакты игнорируются Git.
- Ограниченный offline-рендер по [OpenFreeMap ToS](https://openfreemap.org/tos/) применён как техническая интерпретация исключения для offline downloads: User-Agent TakeRoom-M06/1.0, 1 параллельный запрос, оба лимита ≤3000 запросов и ≤50 MB на изображение, allowlist хоста, redirects запрещены. Фактически 15/15/13 ресурсов и 2676469/2676469/1175883 байта. Это не отдельное подтверждение провайдера для произвольного массового server-side PNG.
- Команда: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh geography-probe RUN="docker compose run --rm -e NODE_USE_ENV_PROXY=1 -e HTTPS_PROXY=http://127.0.0.1:18087 tools"'` → exit 0.
- `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'` → exit 0 (TypeScript + ESLint); git diff --check → exit 0. Все инструменты приложения работали в Docker на vladimir-CompName.
- Проверена существующая связка Geoapify + MapLibre + OpenFreeMap. DaData не внедрена. ADR 0014 Accepted: владелец принял результаты/zoom/выбор провайдера и ограниченный offline-рендер; M06 закрыт. Полная A02 не проверена. Следующие этапы не запускались; commit/push не выполнялись.
- Туннель оставлен для М06 по поручению владельца; автозапуска нет. Секреты не входят в артефакты/отчёт. История ниже не отражает текущий статус блокеров.

## История G02 — до восстановления сети и полной проверки

- G02a завершён. tools-build, install, geography-browser-install, geography-runtime-check, config-check, check и git diff --check: exit 0, только SSH/local и Docker.
- Runtime: Node 26.13.0, pnpm 12.16.1, MapLibre 6.16.0, Playwright 1.64.1, Zod 4.6.7, Chromium 156.0.8078.4.
- Ключ предоставлен владельцем и сохранён в игнорируемом prog/.env с правами 0600; значение не выводилось. Проверка git check-ignore прошла. Блокер отсутствующего ключа снят.
- Добавлен scripts/geography-probe.mjs: запросы с проверкой Zod, ограничением частоты/бюджета, обезличенным журналом, контролируемыми ошибками. Renderer/save lifecycle не реализован до разрешения map-live gate; программа честно возвращает partial-blocked/exit 2.
- Два запуска через `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh geography-probe'`: по 5 попыток запросов, 10 всего. Нет автоматических повторов; второй запуск выполнен для проверки временного сетевого сбоя.
- Run 1: [results.json](../../artifacts/m06/2026-11-01T03-45-36.526Z/results.json). Live R04/R05 pass, R01–R03 NETWORK_OR_TIMEOUT. Контролируемые R12-key/401/403/429 и R13 pass. Итого 7 pass, 3 fail, 9 blocked подслучаев; это не 7 закрытых критериев из 15.
- Run 2: [results.json](../../artifacts/m06/2026-11-01T03-46-24.314Z/results.json). Live R01–R04 NETWORK_OR_TIMEOUT, R05 QUERY_FAILED; 5 controlled pass, 5 live fail, 9 blocked. Полного успешного прогона нет.
- В первом запуске фактически получены Советск/Кировская область/Europe/Kirov и несколько одноимённых городов с регионами, включая Калининградскую область/Europe/Kaliningrad и Тульскую область/Europe/Moscow. Покрытие российских адресов ещё не доказано.
- Таймаут 10s не увеличивали молча; ключ не признан неверным: были успешные ответы. Точная причина сетевой нестабильности не установлена.
- После добавления probe выполнен make -C prog SHELL=/bin/sh check → exit 0, TypeScript и ESLint успешны. Форматирование через make sh → pnpm exec prettier --write scripts/geography-probe.mjs package.json pnpm-workspace.yaml compose.yaml; конфиги не изменились при форматировании.
- PNG/визуальная проверка/повторное чтение/обновление карты отсутствуют. R06–R11, R14–R15 заблокированы нерешённым map-live gate. Имитация timeout также не реализована; не считать весь R12 выполненным.
- OpenFreeMap ToS повторно прочитан 2026-11-01 (редакция 2026-10-14): исключение offline downloads не содержит прямого описания server-side PNG. До его разрешения external map requests не выполнялись.
- Следующий шаг: устранить сетевой блокер для адресных запросов и определить разрешённый способ получения PNG (применимость offline exception либо отдельное разрешение провайдера). Письма не отправлялись. ADR остаётся Proposed; M06 не закрыт.

## История G01 (до live-проверок)
Проект проверен через SSH: vladimir-CompName, /home/vladimir/Documents/TakeRoom.
Документы провайдеров изучены web-инструментом; это не проверка сетевой доступности из local.
Ключ не читался; установка, env, запросы geocoding/тайлов, рендер и бизнес-код не выполнялись.

## Источники и выводы
- [Geoapify Geocoding API](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/): city/state, lon/lat, formatted, place_id, timezone.name; поля могут отсутствовать. Доступны type=city и фильтр страны. Заявлен мировой охват, но качество российских адресов требует живой проверки.
- [Geoapify Geocoding product](https://www.geoapify.com/geocoding-api/): допускает хранение результатов на своей стороне без дополнительной платы.
- [Тариф](https://www.geoapify.com/pricing/): Free — 3000 кредитов/день, до 5 запросов/с; коммерческое использование допускается с атрибуцией. Общая квота аккаунта ещё не проверена.
- [Geoapify Terms v5, 2024-02-02](https://www.geoapify.com/terms-and-conditions/): обязательны OSM и Geoapify attribution для Free; API могут требовать дополнительные подписи. Terms формулирует production-ограничения осторожнее pricing; до production перепроверить применимые условия аккаунта.
- [OpenFreeMap quick start](https://openfreemap.org/quick_start/): MapLibre + https://tiles.openfreemap.org/styles/liberty; пример показывает OpenFreeMap, OpenMapTiles и OpenStreetMap. Static endpoint не документирован на изученных страницах.
- [OpenFreeMap](https://openfreemap.org/): public instance без ключа, коммерческое использование разрешено, SLA нет.
- [OpenFreeMap ToS](https://openfreemap.org/tos/): automated collection ограничен, исключение — offline downloads (до 3000 tiles или 50 MB, ≤4 параллельных запросов, уникальный User-Agent). Автоматический PNG прямо не описан: применимость исключения остаётся открытой. Для предлагаемого probe применять оба верхних предела одновременно. Не считать отсутствие квоты просмотра разрешением на произвольный сбор.
- [OSM copyright](https://www.openstreetmap.org/copyright): данные ODbL, обязательны указание авторства и лицензии. Изображение не отменяет обязанностей источников и не даёт права убрать attribution.
- [MapLibre MapOptions](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/MapOptions/), [Map](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/): координаты lon/lat, события idle/error; готовность и отсутствие ошибок нужно проверять вместе.
- [Playwright screenshots](https://playwright.dev/docs/screenshots/): снимок элемента подходит для карты вместе с DOM-подписями; [Docker](https://playwright.dev/docs/docker) требует браузер и системные библиотеки.
- Кандидаты: [MapLibre 6.16.0](https://github.com/maplibre/maplibre-gl-js/releases/tag/v6.16.0), [Playwright 1.64.1](https://github.com/microsoft/playwright/releases/tag/v1.64.1). Версии не установлены. Перед установкой проверить metadata, возраст ≥1 дня и совместимость; замена версии требует обновления scope.
- Текущие файлы задают node:26-trixie-slim и pnpm 12.16.1; Node 26.13.0 указан в прежнем status, в G01 runtime не запускался. Версия Chromium будет определена закреплённым Playwright и записана по факту G02a. Версии внешнего стиля/тайлов плавающие: сохранить hash стиля и дату; не обещать побитовую повторяемость нового рендера.

## Независимые эталоны
- [Третьяковская галерея](https://www.tretyakovgallery.ru/): Москва, Лаврушинский переулок, 10.
- [Ельцин Центр](https://yeltsin.ru/): Екатеринбург, ул. Бориса Ельцина, 3.
- [Администрация Советска Калининградской области](https://xn--39-flcmzvudi.xn--p1ai/) и [Советское городское поселение Кировской области](https://admsovetsk.ru/): два разных города с одинаковым названием.
- [IANA tzdb zone1970.tab](https://raw.githubusercontent.com/eggert/tz/main/zone1970.tab): Europe/Moscow, Asia/Yekaterinburg, Europe/Kaliningrad, Europe/Kirov. Ожидания для Советсков выведены из подтверждённого региона и зон tzdb; это не ответы Geoapify. Разницу Europe/Kirov и Europe/Moscow нельзя молча считать эквивалентной только по текущему UTC offset.

## Матрица G02b
Матрица ожиданий, подготовленная в G01. Актуальные факты G02 и пути результатов приведены выше; исходный статус всех строк был «не запускался».

| ID | Вход/действие | Ожидаемый результат |
|---|---|---|
| R01 | Москва, Лаврушинский переулок, 10 | Адрес/дом и Москва; Europe/Moscow; конечные координаты, страна ru |
| R02 | Екатеринбург, ул. Бориса Ельцина, 3 | Адрес/дом и Екатеринбург, Свердловская область; Asia/Yekaterinburg |
| R03 | type=city: Советск, Калининградская область | Советск с этим регионом; Europe/Kaliningrad |
| R04 | type=city: Советск, Кировская область | Другой place_id, подпись с Кировской областью; Europe/Kirov |
| R05 | type=city: Советск без региона | Выбор неоднозначен; не брать первый ответ автоматически; отдельно проверить доступность R03/R04 |
| R06 | Сдвинуть точку R01 на 0.001° longitude | Координаты меняются, город/зона/адрес сохраняются; 0 новых geocoding-запросов |
| R07 | Первая запись R01 | PNG 800×450, zoom 15, видимы точка, улицы и attribution; SHA-256/метаданные |
| R08 | Закрыть renderer, повторно прочитать R07 с заблокированной внешней сетью | Тот же PNG/hash/mtime, 0 запросов к провайдерам, MapLibre не загружается |
| R09 | Изменить только название/описание | Прежняя ревизия карты; 0 рендеров/geocoding |
| R10 | Изменить только координаты | Новая ревизия PNG; прежний город/зона, без geocoding |
| R11 | Сменить адрес R01 на R02 | Повторный выбор адреса/города, новая карта, Asia/Yekaterinburg |
| R12 | Пустой ключ, неверный ключ, 429, timeout | Пустой ключ даёт blocker до запроса; прочие ошибки имитировать локально, без реального исчерпания квот |
| R13 | Пустой ответ, нет city/state/timezone, неверные координаты, другой country_code | Нет ложного успеха и подставленного города/зоны |
| R14 | Ошибка style/tile/font/WebGL или незавершённый рендер | Нет нового PNG/смены ревизии, старая запись сохранена; явная ошибка |
| R15 | Визуальная проверка R01/R02 при zoom 15 | Точка соответствует сохранённому центру, кириллица читаема, атрибуция полная, карта не пустая |

Порог адресной точности: страна, город, улица и дом совпадают с эталоном; ответ уровня города/улицы вместо дома — fail, а не успешное покрытие. Координаты не выдумывать и не задавать ожидаемый точный пиксель заранее.
R12–R14 — контролируемые имитации; отдельно маркировать их от live R01–R11. При частичном успехе не скрывать пропуски.
В G02b проверить также отсутствие внешних запросов в просмотрщике, не только hash файла. Результат probe доказывает механизм, не готовность UI/БД продукта и не полную A02.

## Воспроизведение после согласования
Все команды ниже запускаются через SSH с cd /home/vladimir/Documents/TakeRoom. Сейчас цели geography-* ещё отсутствуют; команды НЕ выполнялись.
1. G02a: make -C prog SHELL=/bin/sh tools-build; install; geography-browser-install; geography-runtime-check; config-check; check (каждая команда отдельно с make -C prog SHELL=/bin/sh).
2. G02b: make -C prog SHELL=/bin/sh geography-probe.
3. make -C prog SHELL=/bin/sh check; git -C prog diff --check.
4. Артефакты в prog/artifacts/m06/<run-id>/: results.json, map-*.png, map-metadata.json, network-summary.json, preview.html. Все URL без секретов; ошибки записывать по белому списку полей. Сырые HAR/console/trace с запросами Geoapify запрещены.
5. Фиксировать версию Node/pnpm/MapLibre/Playwright/Chromium, host/cwd, дату UTC, кейс, ожидание, факт, количество запросов, hashes и кто выполнил визуальную проверку. До появления изображения графическая проверка отсутствует.

## Блокеры и решения для владельца
- Принять или изменить Proposed ADR 0014 и редакцию G02a/G02b в плане.
- Предлагается ключ Geoapify через игнорируемый prog/.env, GEOAPIFY_API_KEY, без передачи ключа в чат. Наличие и остаток квоты не проверялись. Согласовать ≤20 запросов, ≤1/с.
- Принять zoom=15, 800×450/DPR=1 и предложенное поведение ошибок ADR.
- Согласовать зависимости MapLibre/Playwright и установку браузерных библиотек только в Docker.
- До map-live подтвердить допустимость схемы offline/screenshot по OpenFreeMap ToS; если этого недостаточно, требуется разъяснение провайдера. Письма не отправлялись; self-host и замена провайдера не согласованы.

## Фактическая проверка G01
Выполнено: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check && test -s prog/memory/decisions/0014-geography-static-map.md && test -s prog/memory/plans/0004-geography-validation-report.md' → exit 0. make check не запускался: G01 меняет только документы.
На момент G01: live 0/15, PNG отсутствовал. Актуальные факты G02 см. начало отчёта; M06 остаётся незавершённым.

### Дополнительная диагностика сети 2026-11-01
Через SSH/local и make sh в tools-контейнере: DNS api.geoapify.com возвращает два IPv4 и два IPv6. TLS: IPv4 timeout 10s, IPv6 ECONNREFUSED; отдельные TLS-соединения к 172.66.157.4 и 104.20.44.30 с SNI api.geoapify.com оба timeout 8s. Запросов geocoding и расхода кредитов при этих проверках не было. Подтверждён сбой до HTTP/API, а не ошибка ключа или формата адреса; первопричина маршрута/фильтрации ещё не установлена. Системные сетевые настройки не менялись.

### Продолжение диагностики после поручения «делай», 2026-11-01
Все проверки через SSH taskstree-local, hostname vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom; Node/Chromium только через make -C prog SHELL=/bin/sh sh в tools-контейнере.

- На local активны Throne/ThroneCore, интерфейс throne-tun и HTTP proxy 127.0.0.1:2080. Proxy принимает CONNECT api.geoapify.com:443 и registry.npmjs.org:443 (200 Connection established), но это ещё не подтверждает TLS.
- Node fetch с NODE_USE_ENV_PROXY=1 и HTTPS_PROXY=http://127.0.0.1:2080: api.geoapify.com ECONNRESET, tiles.openfreemap.org timeout.
- Прямые TLS IPv4, maxVersion TLSv1.2/TLSv1.3: Geoapify/OpenFreeMap timeout в обоих режимах; контроль registry.npmjs.org TLSv1.2 успешен, TLSv1.3 timeout.
- Chromium page.goto https://api.geoapify.com/ и https://tiles.openfreemap.org/: 10s timeout для обоих хостов напрямую и с proxy 127.0.0.1:2080.
- Дополнительная проверка TLS ecdhCurve X25519/prime256v1 при сохранённой проверке сертификата: Geoapify ECONNRESET/timeout, OpenFreeMap ECONNRESET. Успешного варианта нет, параметры приложения не изменены.
- Итого: текущий доступ с local не обеспечивает устойчивое TLS-соединение с обоими провайдерами; проблема воспроизводится вне кода geocoding, ключ не участвует в диагностике. Это не доказывает конкретную причину внутри VPN/ISP/upstream; системные маршруты, настройки VPN, чужие сервисы и проекты не изменялись.
- Geocoding-запросы после диагностики не повторялись; ключ не выводился. Нужен рабочий маршрут/VPN-сервер на local; после изменения сетевого состояния сначала проверять HTTPS без ключа, затем повторять probe. Не переносить исполнение на VM.
- Не считать неопределённость PNG установленным запретом: запрет на PNG не подтверждён. При восстановлении доступа уточнить применимость ограниченной offline-загрузки с attribution к сценарию М06; произвольный массовый сбор не предлагается.

### Выбор замены по поручению владельца, 2026-11-01
Владелец попросил выбрать другой сервис. Для следующей проверки городов/адресов выбран кандидат **DaData** вместо Geoapify. Это выбор кандидата, не завершённая интеграция и не утверждение платного тарифа или полной архитектуры М06.

- [Подсказки DaData](https://dadata.ru/api/suggest/address/) поддерживают российские адреса, структурированные города/регионы, ФИАС/ГАР и координаты; покрытие координат домов неполное. [Бесплатные подсказки](https://dadata.ru/suggestions/usage/): до 10000 запросов в день. Участие пользователя в выборе адреса обязательно; не использовать suggestions для массовой автоматической обработки базы.
- [Тарифы](https://dadata.ru/pricing/): timezone российских адресов доступен на Максимальном тарифе. Платный тариф не подключать без решения владельца. Альтернатива локального определения IANA-зоны требует отдельной технической проработки, не реализована.
- DaData не заменяет картографическую подложку/PNG. Решение по карте остаётся открытым; не объявлять выбранный сервис полной заменой Geoapify + OpenFreeMap.
- [LocationIQ caching](https://help.locationiq.com/support/solutions/articles/36000216698-can-i-cache-the-results-): Free кеш до 48 часов, поэтому не подходит как прямая бесплатная замена с постоянным сохранением данных.
- [Яндекс free terms](https://yandex.ru/dev/commercial/doc/ru/): постоянное сохранение данных требует расширенной коммерческой лицензии; платные услуги не были согласованы.
- Новая проверка с local через tools/make sh, Node fetch HTTPS к корням хостов без ключей: suggestions.dadata.ru, geocode-maps.yandex.ru, static-maps.yandex.ru, eu1.locationiq.com — все ECONNRESET. Это проверка транспорта, не функциональности API; не считать кандидата проверенным по качеству поиска.
- Следующий шаг: восстановить доступ с local; затем подтвердить хранение данных, выбрать источник IANA-зон и карты, запросить ключ DaData для пилота. Получать новый ключ до восстановления транспорта не требуется. Код, env, провайдеры продукта и утверждённый brief сейчас не изменены.

### Туннель через сервер MessageBox для М06 — 2026-11-01
Владелец разрешил туннель через 185.246.220.240 только для текущей задачи, с использованием доступов MessageBox. Подтверждён корень источника /home/vladimir/Documents/MessageBox на taskstree-local. Прочитаны binding доступа и относящиеся к SSH сведения; секреты не выводились и не копировались в TakeRoom. Сохранённый host key использован из MessageBox/runtime/domain-https/known_hosts с StrictHostKeyChecking=yes.

Планируемый туннель: local-only SOCKS 127.0.0.1:18086, SSH root@185.246.220.240:22, ControlPath prog/.cache/m06-tunnel/ssh.sock; ExitOnForwardFailure=yes, keepalive 15s/3. Никаких публичных портов, команд разработки или установок на сервере.

Три подключения не прошли до авторизации:
1. BatchMode/ConnectTimeout=10: timeout during banner exchange.
2. Запуск SSH dynamic forwarding с отдельным askpass и ConnectTimeout=20: connection closed by server, exit 255. Askpass-helper содержал только чтение binding; после попытки удалён.
3. Диагностика с IPQoS=none/ConnectTimeout=10: TCP установлен, отправлена local version string, далее banner timeout. SSH неуспешен; внешняя оболочка с tail вернула 0, это не успех SSH.

Дополнительный TCP/CONNECT probe увидел соединение/HTTP 200, но не SSH banner; probe завершился с ошибкой unsettled await из-за необработанного close. Это ограничение диагностики, не доказательство успешного туннеля.
SOCKS-порт не слушает. Новый туннель не работает. Старый messagebox-https-tunnel.service активен и не изменялся. sudo -n недоступен; системные настройки не менялись. Логи только в prog/.cache/m06-tunnel/ssh.log и ssh-debug.log на local.
После 3 неудачных SSH-проверок применён stop-and-ask из prog/AGENTS.md. Запрошено решение владельца о следующей попытке с ssh -B enp0s3: привязка адреса только текущего SSH-сеанса, без изменения глобальных маршрутов; обход VPN этой опцией не гарантирован.

### Туннель М06 успешно поднят — 2026-11-01
После явного ответа владельца «да новый тонель привяжи конечно» выполнена новая попытка с ssh -B enp0s3. SSH exit 0, контроль Master running, PID 676767. Это новый task-scoped туннель, не изменение MessageBox.
- local SOCKS: 127.0.0.1:18086 → SSH root@185.246.220.240:22.
- SSH: -fNT -M, ControlPath /home/vladimir/Documents/TakeRoom/prog/.cache/m06-tunnel/ssh.sock; IPQoS=none, StrictHostKeyChecking=yes, ExitOnForwardFailure=yes, ServerAliveInterval=15/CountMax=3.
- Host key проверен по MessageBox/runtime/domain-https/known_hosts. Пароль прочитан transient askpass из binding MessageBox; helper после подключения удалён, копия пароля не создавалась.
- Для Node fetch запущен контейнер takeroom-m06-proxy на существующем tools image, без нового пакета/образа: .cache/m06-tunnel/http-proxy.mjs преобразует HTTP CONNECT 127.0.0.1:18087 в SOCKS 18086.
- Адаптер разрешает только api.geoapify.com:443, tiles.openfreemap.org:443, suggestions.dadata.ru:443; GEOAPIFY_API_KEY очищен в его окружении. Он не расшифровывает HTTPS, сертификаты остаются проверяемыми клиентом.
- Никаких программ разработки/установок на сервере, изменений глобальных маршрутов, Throne или служб MessageBox. Приложения и probe выполняются на local в Docker. Туннель оставлен работающим только для текущей задачи; автозапуск не установлен.

Проверки через NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:18087:
- https://tiles.openfreemap.org/styles/liberty → HTTP 200, JSON стиля получен. Это ещё не проверка полной карты/тайлов/PNG.
- POST https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address без ключа → HTTP 401 (ожидаемо; транспорт доступен).
- Корень api.geoapify.com → 503, но рабочий geocoding API успешен; корневой URL нельзя использовать как критерий готовности API.
- `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh geography-probe RUN="docker compose run --rm -e NODE_USE_ENV_PROXY=1 -e HTTPS_PROXY=http://127.0.0.1:18087 tools"'`
  → [results.json](../../artifacts/m06/2026-11-01T07-28-34.300Z/results.json): 7 запросов; live R01–R05: 5 PASS/0 FAIL; controlled: 5 PASS/0 FAIL; 9 подслучаев ещё blocked. Код выхода 2 означает неполный M06, а не сетевой сбой.
- Сетевой блокер для Geoapify/OpenFreeMap/DaData снят. Выбор DaData был кандидатом замены, его интеграция/ключ не добавлены; Geoapify проверен существующим ключом, не объявлять это принятой отменой запроса владельца о смене провайдера.
- М06 целиком не закрыт: создание/повторное чтение/обновление PNG и визуальная проверка не выполнены. Прежний сетевой blocker и история попыток выше сохранены как история.

Остановка после текущей задачи (только наши процессы):
1. На local из корня проекта: `ssh -S /home/vladimir/Documents/TakeRoom/prog/.cache/m06-tunnel/ssh.sock -O exit root@185.246.220.240`.
2. На local: `docker stop takeroom-m06-proxy` (контейнер создан с --rm).
Обе команды выполнять через прямой ssh taskstree-local с cd в /home/vladimir/Documents/TakeRoom. Не останавливать messagebox-https-tunnel.service. Доступы/known_hosts MessageBox не удалять.
