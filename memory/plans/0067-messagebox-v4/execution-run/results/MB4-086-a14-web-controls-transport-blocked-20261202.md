# MB4-086 · Локальный A14 и блокер Web-транспорта

## Выполнено

**Этап Web controls A14 — BLOCKED.** В Chromium подтверждён контракт ревизии для уже доступных действий. Тот же диагностический набор прошёл 9/9 на изолированном кандидате и 9/9 на опубликованной конфигурации MB4-084. Приёмка UI-контролов и полный DONE карточки остаются открыты.

## Изменено

Добавлены диагностические runner, результаты и манифесты в `.cache/messagebox-v4/MB4-086/local-a14-controls-20261202/`. Продуктовых изменений нет. Сверены SHA-256 36 входных путей Web, API, контрактов и harness. Канонические байты Gateway совпали с ранее принятым кандидатом. Опубликованный Compose использует синтетический tmpfs для Media, поэтому повтор выполнен на его новых точных байтах.

- `docker/gateway/dialog-request-admission.js` · `1976005e6eb35dd5d1117b05cd6fd1829afb99269779c352d17925d7b19c498c`
- `docker/gateway/dialog-ingress.conf` · `efcc0215f03da2ead33b77380b73ed204f6e00879295cfe45eb3dd9d5722ae83`
- `compose.yaml` · `cfd8ee5c64ebdcfe30b7545b008311800eca2c45f5637ac3f22d166d4f2cea32`

## Проверено

Хост `vladimir-CompName`, рабочий каталог `/home/vladimir/Documents/MessageBoxV4+/prog`. Стандартный SSH вернул Bad owner для системного файла настроек. Прямой SSH с явным пользовательским конфигом подтвердил тот же host и cwd. Playbook v3.1 отсутствует.

```sh
make -f .cache/messagebox-v4/MB4-086/local-a14-controls-20261202/diagnostic.mk SHELL=/bin/sh mb4-086-a14-transport-diagnostic
make -f .cache/messagebox-v4/MB4-086/local-a14-controls-20261202/canonical.mk SHELL=/bin/sh mb4-086-a14-canonical-diagnostic
```

| Синтетический Chromium | Наблюдение |
| --- | --- |
| Bind и transfer | Без ревизии HTTP 409. С текущей ревизией HTTP 200, следующий snapshot подтвердил новую ревизию, PostgreSQL подтвердил изменение связи контакта и группы. |
| Community open | Пропущенная и устаревшая ревизии дали HTTP 409. Для fixture без joined pair текущая ревизия вернула 404, snapshot сохранил scope. Положительная joined pair сохранена в квитанции MB4-084. |
| Загрузка и привязка вложения | Оба POST без ревизии дали HTTP 409. С текущей ревизией HTTP 200, повтор исходного ключа вернул ту же запись. |
| Чтение вложения | Полное содержимое 200, Range 206, HEAD 200 без байт. После transfer прежняя или отсутствующая ревизия дала 409, текущая 200. |
| Среда | Contracts, API, Web, `make check`, `nginx -t` и readiness прошли в обоих стендах. PostgreSQL 078_001, 90 миграций, 69 FORCE RLS. Семь сервисов на внутренних сетях без опубликованных портов и маршрута IPv4 по умолчанию. По ярлыкам всех трёх запусков осталось 0 контейнеров, сетей и томов. |

Браузерная оснастка отправляла запросы из смонтированного iframe и проверяла credentials и HTTP-ответы. Первый запуск остановился до Docker, поскольку относительные пути манифеста артефактов Gateway разрешались из снимка. Повтор проверил манифест из корня проекта и прошёл.

## Блокеры

- **Ближайший блокер A14 / E04–E06, E09, E13 · MB4-018 Web transport.** Опубликованный `apps/web/src/shared/api/http-client.ts` не принимает `X-MessageBox-Scope-Revision` в options. Он собирает заголовки для `requestJson`, `requestMultipartJson` и `requestPrivateBlob` сам. Bind, transfer, community open и обе мутации вложений требуют ревизию, чтение вложений требует её после перехода. Координатору нужно поручить MB4-018 изменение либо дать точный WRITE на `apps/web/src/shared/api/http-client.ts` и `apps/web/src/shared/api/http-client.spec.ts`. Обновление должно передавать существующий заголовок только в текущих bearer-запросах scoped dialog. После поставки MB4-086 владеет подключением и проверкой контролов.
- **A14 / E02, E04–E06, E09 / INT-009, UI-042, QA-035.** Snapshot публикует transfer targets и reply candidates. Для выбора community нужны авторитетные `accountId/rootId/rootRevision/childId` от MB4-062/076/083. Для existing bind нужен scoped источник целей и версий от MB4-071/083. Текущий MediaView MB4-075 запрашивает metadata по кабинетному пути, для повторного использования нужен scoped вход. Для полного E02 также открыты scoped Send, Read, session/client, archive/delete.
- **E03, E07–E08 / INT-012.** Предыдущий прогон подтвердил revoke интеграции, watchdog и поздний snapshot. Полная матрица revoke пользователя, mapping, workspace и изменения прав при незавершённых media/upload/call остаётся открытой у MB4-083/086/089 и владельцев Media/Calls.
- **A06/A08/A14 / E09 / BE-040, QA-036.** Открыты атомарный create-unassigned (MB4-062/083), story/avatar/call association и scoped D05 `call_media` ticket/WSS/lease (MB4-059/061, MB4-064/065, MB4-077/083/084). Эти входы остаются у их владельцев.
- **A13 / E01, E11–E12 / UI-041, FR-020.** Для полного E11 открыт переход из опубликованного iframe через D03/MB4-083 и публичный SDK peer MB4-087. Полная матрица навигации и responsive остаётся открытой. Предыдущий локальный A13/A14 10/10 сохранён.

## Memory

Очередь, реестр, дашборд и `memory/status.md` ведёт координатор. Боевые подключения и выпуск остаются у владельца.
