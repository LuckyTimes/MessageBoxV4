# MB4-084 · Локальная интеграция Dialog Gateway

## Done

Браузерная часть разрешённого локального этапа прошла на опубликованном профиле `dialog-ingress-b` и текущем Dialog API из MB4-083. Полная карточка остаётся **BLOCKED**.

## Changed

Проверочная оснастка и доказательства сохранены в `.cache/messagebox-v4/MB4-084/local-dialog-integration-20261202/`. Стенд использовал опубликованные байты Compose, Nginx, renderer, API и страницы iframe. Манифесты фиксируют 47 проверенных файлов снимка, 26 исходных входов и 21 документ или квитанцию. Хеш `dialog-embed-api.ts` совпал с публикацией MB4-083 `fa3c26c356eeaf8224db58ab647ab1137c66cca31617e8d5b9f17faba64779e9`.

## Verified

Хост `vladimir-CompName`, рабочий каталог `/home/vladimir/Documents/MessageBoxV4+/prog`. Использован прямой SSH с явным конфигом после ошибки прав системного SSH. `the-playbook-v3.1.md` отсутствует. Команда из PROG:

```sh
make -f .cache/messagebox-v4/MB4-084/local-dialog-integration-20261202/verification.mk SHELL=/bin/sh mb4-084-dialog-integration-serial
```

| Проверка | Результат |
| --- | --- |
| Сборка Contracts, API и Web из снимка | PASS |
| PostgreSQL MB4-020, batch 078_001 | PASS, 90 миграций, 69 таблиц FORCE RLS, SHA квитанции совпал |
| make check в offline снимке | PASS, exit 0 |
| Readiness штатного AppModule | HTTP 200 |
| GET и HEAD `/embed/launch` | 4/4 пары. 200, HEAD без тела, launch row прежняя. Для каждой организации свой exact HTTPS `frame-ancestors`, `no-store`, `no-referrer` |
| Chromium 156.0.8078.80 | 4/4 iframe. Legacy и SDK для A/B, third-party cookie restriction, по одному exchange 200, URL очищен до загрузки двух assets, видна история своего диалога |
| Scoped read | 12/12 HTTP 200 на `current`, `snapshot`, `history`, scope совпал с exchange |
| SDK | 2×201 launch, 2×204 confirm на штатном AppModule в доверенном синтетическом потоке. Родитель получил ровно одно `ready` с точной корреляцией в каждой сессии |
| Изоляция | Внутренние сети Docker, ноль опубликованных портов и default IPv4 route у семи сервисов. Использованы локальные pinned images и синтетические данные |
| Teardown четырёх прогонов | PASS, 0 контейнеров, сетей и томов |

Доказательства сборки, readiness, Chromium и модели сети находятся в `.cache/mb4-dialog-ingress-b.Muinf7ON/`. Дополнительные scoped reads сериализованы после открытия iframe через паузу часов Chromium. Сохранены три предыдущих исхода. Первый стенд остановился на миграции, в локальной копии подготовка PostgreSQL затем учла схему `realtime` по принятому MB4-062. Во втором снимке для `make check` отсутствовал `migration/messagebox-v3/tsconfig.json`. В третьем прогоне дополнительное чтение history вернуло `409 TRANSACTION_BUSY` при активном polling. Свежий прогон штатных запросов после паузы прошёл.

## Блокеры полной карточки

- Прямая зависимость **MB4-083** открыта. A06 ждёт scoped story/avatar/call от IntegrationEntrypoints, Media и Calls. A08 ждёт атомарный create-unassigned от MB4-062/083. A13/A14 ждут матрицу действий реального iframe и обработку поздних ответов от MB4-086/087. Текущий результат даёт этим карточкам проверенный вход SDK/legacy, exchange и scoped reads.
- **FR-019 / INT-011 / QA-036**. Полный кабинет ждёт подключения принятого настраиваемого HTTPS entry и подтверждения полной навигации с MB4-082/085. Отдельное доказательство кандидата 8/8 сохранено в предыдущей квитанции.
- **INT-013 / QA-036 / TARGET-006**. Сквозной scoped D05 media ticket, WSS, revoke, lease 15 с и microphone ждут владеющие входы MB4-064/077 и MB4-086. Cabinet realtime через согласованный gateway ждёт подтверждения с MB4-053. Фактические внешние домен, IdP и провайдеры остаются у владельца.

## Memory

Учет этапа, очередь и реестр ведёт координатор. Для MB4-021 зафиксирована необходимость обновить подготовку PostgreSQL в штатной оснастке для 078_001. Вопросов к владельцу для локального этапа нет.
