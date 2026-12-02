# MB4-089 — локальная матрица интеграций

**Этап A — на ревью.** Пять новых сценариев на собранном Nest AppModule и PostgreSQL сравнили ожидаемые и фактические результаты в двух синтетических организациях. Архив браузерного SDK проверен в изолированном Chromium с отдельным synthetic peer. Полная карточка остаётся открытой до допуска точного селектора MB4-021 и оставшихся проверок S01–S11.

[Машиночитаемые результаты](integration-acceptance-evidence.json) · [Точный API-spec](../../apps/api/test/acceptance/integration-acceptance.spec.ts) · [Карточка](../../memory/plans/0067-messagebox-v4/tasks/MB4-089.md) · [Отчёт и команды](../../.cache/messagebox-v4/MB4-089/owning-integration-acceptance-matrix-20261128/report.md)

## Проверенные входы и режимы

- **Обычный вход.** Синтетические cookie и CSRF проверялись реальным API. Manager в A вошёл через `auth/bootstrap` и `auth/login`. У администратора A были права на собственную настройку. Свой GET настройки дал 200, GET той же настройки из B дал 404, manager получил 403 на список интеграций. У второго tenant отдельные локальные UUID, группа и диалог.
- **Полный кабинет по SSO.** Два server launch с одинаковыми внешним subject и external session дали своих tenant/user и роль manager. Backchannel revoke для A дал 200, subsequent current для этой сессии — 410, current B — 200. В этой проверке запросы current явно содержали Origin, разрешённый синтетической конфигурацией API. Действующий full Page, браузерное восстановление current без Origin и trusted renewal для маршрута остаются в ревью MB4-082/084/085.
- **Диалог.** Свой snapshot дал 200 и идентификатор своего subject в проекции и истории. Вход интеграции A в диалог B дал 404. Параллельные exchange дали 200 и 410, повтор — 410. Передача dialog code в cabinet exchange и dialog bearer в cabinet current или admin GET с ambient admin cookie дали 403. После rotation ранее выданный dialog bearer и старый integration credential дали 403.
- **Chromium.** Test peer обслуживал архив `@messagebox/browser-sdk@1.0.0` без внешней сети. Восемь групп проверили credentialless mount, ready/revoke, origin/source/correlation, неподдержанную версию, late callbacks, dispose и изоляцию двух экземпляров. Для launch и трёх синтетических exchange обнаружено ноль ambient credentials, Referer и внешних запросов. Отдельные подтверждения mounted dialog и Nginx MB4-084/086 относятся к сохранённому candidate ingress. SHA этих квитанций сверены.
- **Входы.** Проверенная сборка API и Contracts получена с актуальных owning путей. SHA шести опубликованных MB4-083, шести MB4-085 и шести MB4-088 путей сверены и в проекте, и в снимке. Кандидат SDK получен из неизменённого `.tgz`. MB4-085 и MB4-088 feature есть в дереве, их Page отсутствуют, как и канонический dialog Page и оба reference.

## Инвентарь интеграционной поверхности

Пути в таблице относительны `/api/v1/`. Политика относится к указанной поверхности. Полное покрытие всех продуктовых контроллеров и вложенных ресурсов ожидает отдельной сверки S03. В HTTP подтверждены только перечисленные в evidence сценарии.

| Путь | Метод | Требуемый контекст |
| --- | --- | --- |
| `auth/bootstrap`, `auth/session` | GET | Bootstrap и текущая обычная cookie-сессия соответственно. |
| `auth/login`, `auth/logout` | POST | Обычная cookie и CSRF соответствующего потока. |
| `integrations` | GET, POST | Свой tenant admin, для POST также cookie + CSRF и ожидаемый Origin. |
| `integrations/:id` | GET, PATCH, DELETE | Свой tenant admin. Запись и удаление требуют CSRF, Origin и expected revision. |
| `integrations/:id/rotate` | POST | Свой tenant admin, CSRF, Origin и expected revision. Секрет возвращается в ответе на принятую rotation. |
| `integrations/:id/mappings` | GET | Свой tenant admin. |
| `integrations/:id/mappings/:mappingId` | PUT, DELETE | Свой tenant admin, CSRF, Origin и expected revision. |
| `cabinet-sso/bootstrap/:reference` | GET | Метаданные существующего cabinet launch. |
| `cabinet-sso/launch`, `cabinet-sso/revoke` | POST | Доверенная integration credential и cabinet assertion. |
| `cabinet-sso/exchange` | POST | Cabinet code/reference, разрешённый HTTP Origin. При renewal требуется проверка предшественника. |
| `cabinet-sso/current` | GET | Активный cabinet bearer и разрешённый HTTP Origin. |
| `cabinet-sso/logout` | POST | Cabinet bearer и разрешённый HTTP Origin. |
| `dialog-embed/launch` | POST | Доверенная integration credential, dialog assertion и разрешённый subject. |
| `dialog-embed/exchange` | POST | Одноразовая dialog пара code/reference, допустимый Origin. |
| `dialog-embed/current`, `dialog-embed/snapshot`, `dialog-embed/history` | GET | Текущий dialog bearer, scoped ACL и политика запроса соответствующего ingress. |
| `dialog-embed/bind`, `dialog-embed/transfer` | POST | Текущий dialog bearer и разрешение действия для актуальной scope revision. |
| `/embed/launch` | GET, HEAD | Зафиксированный dialog candidate MB4-084/086 требует exact launch и проверенный parent. Приватный callback закрыт с edge. |

[Исходные route decorators](../../.cache/messagebox-v4/MB4-089/owning-integration-acceptance-matrix-20261128/evidence/route-source.txt) · [D02](../../memory/plans/0067-messagebox-v4/decision-records/role-scope.md) · [D03](../../memory/plans/0067-messagebox-v4/decision-records/sso-protocol.md) · [D04](../../memory/plans/0067-messagebox-v4/decision-records/sdk-distribution.md) · [D05](../../memory/plans/0067-messagebox-v4/decision-records/transport.md)

## Покрытие S01–S11

| ID | Локальное наблюдение | Открытая часть и владелец |
| --- | --- | --- |
| S01 | Одинаковый subject дал два tenant-local principal. A → B dialog 404. | MB4-006/087 — executable server reference. MB4-022/031 — одно лицо с двумя memberships, supervisor/owner/platform и совпадающие email/provider IDs в интеграционной матрице. |
| S02 | 403 для dialog code на cabinet exchange. 200/410 для параллельного dialog exchange. Replay 410. | MB4-082/084/085 — owning full frame ingress и trusted renewal через реальный frame. |
| S03 | Собственный snapshot 200. Два запрета перехода dialog → cabinet/admin. | MB4-021/083/089 — принятый полный route×verb inventory с проверками media/call/story и provider/event effects. |
| S04 | Компонент full iframe проверен через MB4-021. Mounted dialog candidate подтверждён прежними квитанциями. | MB4-080/084/085/086 — оба owning Page/router и полная browser parity, включая keyboard, mobile и history navigation. |
| S05 | В приложенной dialog-матрице — bind/transfer, revision и восстановление после потери результата. | MB4-062/064/083/086 — owning community transition и consumers с барьерами поздних blob/draft/media/call. |
| S06 | Backchannel revoke A, затем current A 410 / B 200. Rotation отозвала dialog доступ. | MB4-053/066/079/082/085/086 — scoped WSS/download/upload/call fence, role downgrade и trusted browser renewal. |
| S07 | Chromium SDK peer подтвердил credentialless поведение при ограничении third-party cookies. Сверена прежняя mounted Nginx/Chromium квитанция. | MB4-021/084/085/086 — owning gateway для обоих purpose, Firefox и Safari с одобренными runner manifests. |
| S08 | Архив SDK прошёл восемь сценариев на синтетическом peer. | MB4-006/086/087 — опубликованный SDK, trusted renderer correlation и два запускаемых reference на owning маршрутах. |
| S09 | Сверена прежняя общая advanced/media квитанция MB4-066. | MB4-063/066/077/084/086 — scoped ticket, WSS/PCM, доказательство lease/cleanup под тем же iframe principal. Реальные связи и duplex — владелец/MB4-103. |
| S10 | Чужой read 404, manager read 403, rotation 201, reread 200 с новой revision без секрета. Старые bearer и credential дали 403. | MB4-088/087 — каноническая Integration Page и готовность обоих reference. |
| S11 | API подтвердил разделение purpose и tenant. | MB4-022/083/085/086/087 — standalone bootstrap/Page и browser proof очистки cache/draft/media и отсутствия bearer в URL/storage при A/B переходе. |

Каждое наблюдение имеет тип доказательства и связанные FR/audit ID в JSON. Регистрация нового spec требует согласованного изменения allowlist MB4-021 и API Vitest config. Штатная попытка выбрала ноль тестов. Изолированный точный Vitest-прогон на том же HTTP-стенде записан как отдельное независимое доказательство.

## Воспроизведение

Все команды выполняются на `taskstree-local` из `/home/vladimir/Documents/MessageBoxV4+`. Сценарии, manifests и квитанции находятся в каталоге [handoff](../../.cache/messagebox-v4/MB4-089/owning-integration-acceptance-matrix-20261128/handoff.md). Последовательность и точные параметры перечислены в [отчёте](../../.cache/messagebox-v4/MB4-089/owning-integration-acceptance-matrix-20261128/report.md). Для нового запуска нужен свежий приватный каталог и новые ID MB4-021. PostgreSQL, API и Chromium используют отдельные Docker-ресурсы без опубликованных портов. Реальные подключения и проверки выполняются владельцем.
