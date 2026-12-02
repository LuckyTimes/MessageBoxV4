# MB4-084 · Допуск штатных действий A14 через локальный Dialog Gateway

## Done

Локальный этап **PASS_LOCAL, 9/9 групп**. В изолированной копии `dialog-ingress-b` Chromium подтвердил bind, transfer, загрузку и привязку вложения, приватную выдачу и открытие существующей joined community через штатный AppModule. Карточка **BLOCKED** по обязательной зависимости MB4-083 и оставшимся критериям gateway.

## Changed

Дельта трёх файлов, исходные байты, два runner и проверки находятся в `.cache/messagebox-v4/MB4-084/local-a14-actions-20261202/`. Хеши общих `compose.yaml`, `docker/gateway/dialog-ingress.conf` и `docker/gateway/dialog-request-admission.js` совпали с preimage. Дельта проверена в изолированном кандидате. Публикацию общих путей координирует координатор.

Опубликованный профиль пропускает `exchange`, `current`, `snapshot` и `history`. Кандидат допускает точные пары method/path ниже. Штатный API проверяет полномочия, текущую ревизию и связи ресурсов. На POST gateway требует точный renderer Origin. Смешанные и неоднозначные credentials отклоняются. Runner готовит приватное хранилище в `DIALOG_INGRESS_INPUT_DIR/media`. Автоматический upstream retry отключён.

## Verified

Хост `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+/prog`. Использовано прямое SSH-подключение с явным конфигом после ошибки прав системного SSH. `the-playbook-v3.1.md` отсутствует.

```sh
make -f .cache/messagebox-v4/MB4-084/local-a14-actions-20261202/verification.mk SHELL=/bin/sh mb4-084-local-a14-actions
make -f .cache/messagebox-v4/MB4-084/local-a14-actions-20261202/verification-community.mk SHELL=/bin/sh mb4-084-local-a14-community
patch --dry-run -p1 < .cache/messagebox-v4/MB4-084/local-a14-actions-20261202/candidate.patch
git diff --check -- compose.yaml docker/gateway/dialog-ingress.conf docker/gateway/dialog-request-admission.js
```

| Маршрут или граница | Наблюдаемый итог |
| --- | --- |
| `POST /api/v1/dialog-embed/bind` | 200. Новые subject и revision совпали со snapshot и актуальной связью в PostgreSQL. |
| `POST /api/v1/dialog-embed/transfer` | 200. Группа в PostgreSQL изменилась, snapshot подтвердил новую ревизию, запрос вложения со старой ревизией получил 409. |
| `POST /api/v1/dialog-embed/community/open` | 200 на существующей joined pair. Snapshot 200, история содержит только новый scope, перенос subject и revision подтверждён в PostgreSQL. Повтор со старой ревизией получил 409. В основном прогоне отсутствующая пара дала безопасный 404. |
| `POST /api/v1/dialog-embed/attachments` и `POST /api/v1/dialog-embed/messages/{messageId}/attachments` | 200 и 200. Повторы с теми же ключами вернули те же upload и association. |
| `GET /api/v1/dialog-embed/attachments/{attachmentId}` и `GET/HEAD /api/v1/dialog-embed/attachments/{attachmentId}/content` | Metadata 200, полные байты 200, Range 206 с точным Content-Range, HEAD 200 с нулём байт, If-Range 200. Организация B получила 404 на вложение A без выдачи байт. |
| Защитные отказы gateway | 7 × 404 на недопущенные методы/пути, приватный renderer и кабинетные маршруты. 5 × 403 на смешанные credentials, чужой или отсутствующий Origin, отсутствующий bearer и дублированную ревизию. Browser probes использовали `credentials: omit`. |
| Сборка и качество | Две офлайн-сборки Contracts, API и Web. `nginx -t` прошёл в обоих стендах. `make check` на основном снимке exit 0. Readiness 200. Batch 078_001, 90 миграций и 69 таблиц FORCE RLS в каждом стенде. |
| Изоляция | В каждом успешном стенде семь сервисов на внутренних сетях Docker, ноль опубликованных портов и маршрутов IPv4 по умолчанию. Синтетический WA peer слушал loopback в контейнере API и подтвердил последовательность epoch → joined_pair → epoch. Все пять стендов завершены, по точным ярлыкам ноль контейнеров, сетей и томов. |

Browser probes выполнили штатные HTTP-действия из смонтированного iframe. Подключение соответствующих UI-контролов и восстановление после потери HTTP-ответа остаются у MB4-086. Первые попытки остановили отступ локального Compose, тип параметра в fixture SQL и прежнее имя переменной синтетического peer. Исправленные прогоны подтверждены отдельными логами и хешами. [JSON-квитанция](MB4-084-a14-owning-actions-local-20261202.json)

## Блокеры полной карточки

- **MB4-083 / A06, A08, A13, A14.** IntegrationEntrypoints, Media и Calls должны доставить scoped story/avatar/call. MB4-062/083 владеют атомарным create-unassigned. MB4-086/087 владеют полным набором действий Page, переходом в новую вкладку и проверками восстановления и очистки Blob/cursor/draft/mic после мутации или отзыва. Для send/text/media/voice, команд client/session/read и archive/delete нужен scoped контракт владельцев. Кабинетные маршруты остаются за отдельной границей полномочий. [Квитанция MB4-083](MB4-083-snapshot-discovery-fence-20261202.json)
- **FR-019, INT-011, QA-036.** MB4-084 вместе с MB4-082/085 должны подключить согласованный `GET/HEAD /embed/cabinet/launch?reference=<uuid>` с настраиваемым HTTPS origin, owning first-party выдачей code и полной навигацией. [Допуск кабинета](MB4-084-local-contract-accepted-predecessor-pending-20261201.json)
- **INT-013, QA-036, TARGET-006.** Scoped `call_media` grant, ticket/renew/WSS, revoke, lease 15 с и microphone остаются у MB4-064/077/083/084/086. Кабинетный WSS/Centrifugo через gateway ждёт подтверждения с MB4-053.
- Настоящая топология WA и account-bound runtime остаются у MB4-049/062/102. Боевые подключения, внешние домен и IdP, production и cutover остаются у владельца.

## Memory

Очередь, реестр, дашборд и `memory/status.md` ведёт координатор. Вопросов по завершённому локальному этапу нет.
