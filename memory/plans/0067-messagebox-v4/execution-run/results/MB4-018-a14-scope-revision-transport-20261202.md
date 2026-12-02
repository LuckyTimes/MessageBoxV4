# MB4-018 · Корректировка Web transport A14

## Выполнено

**DONE.** Устранён блокер общего транспорта из отчёта MB4-086 по A14 / E04–E06, E09, E13. Квитанция подтверждает ранее принятый статус MB4-018. Предыдущая приёмка и три прямых зависимости проверены по SHA-256 в очереди. [Предыдущая приёмка](MB4-018-credentialless-embed-exchange-transport-20261129.json). [Отчёт MB4-086](MB4-086-a14-web-controls-transport-blocked-20261202.md).

## Изменено

- `apps/web/src/shared/api/http-client.ts` принимает числовой `scopeRevision` в существующих `requestJson`, `requestMultipartJson` и `requestPrivateBlob`. Заголовок `X-MessageBox-Scope-Revision` формируется по схеме `MessageBoxDialogRevision` для запросов с bearer на том же origin. Допуск соответствует методам и путям bind, transfer, community open, upload, association, history и чтения вложения.
- `apps/web/src/shared/api/http-client.spec.ts` проверяет передачу ревизии для JSON, multipart и Blob, а также отказ до fetch для cookie, кабинетного маршрута, другого origin и дробной ревизии.

| Путь | SHA-256 до правки | SHA-256 проверенных байтов |
|---|---|---|
| apps/web/src/shared/api/http-client.ts | `e0fdef80c4b43af7fd41989b552fea85445fd00c4ed650638c6be95cc77593c0` | `e24b5346f555b184d70b682518439734804ae4635a42a5d9045c0279a2e90e43` |
| apps/web/src/shared/api/http-client.spec.ts | `f421e85511c0e300e0a355f4ed4fb9a6961e0e91f88c76727d82fb2d9f175285` | `1593707e7a065d48c707380b5bab7064022c91fce5c099b0dbeb5c1eaf6fac92` |

Preimage, точный diff и логи сохранены в `.cache/messagebox-v4/MB4-018/a14-scope-revision-20261202/`. Сверены входные SHA-256 контракта, двух файлов Gateway и Compose из отчёта MB4-086.

## Саморевью

Проверены отказ при недопустимой ревизии, `credentials: 'omit'` для bearer, CSRF для cookie, отмена, запрет перенаправлений и повторной отправки мутаций, Zod-проверка ответов и ограничения MIME/размера Blob. Сокращено дублирование сборки запросов локальной авторизации в пределах лимита PROG на размер файла. Существующие входы локальной авторизации покрыты регрессиями. Публикация двух путей выполнялась после побайтовой проверки preimage.

## Проверено

Хост `vladimir-CompName`, рабочий каталог `/home/vladimir/Documents/MessageBoxV4+/prog`. Для SSH использован явный пользовательский конфиг после ошибки Bad owner в системном конфиге. Playbook v3.1 отсутствует. Все проверки синтетические и выполнены в Docker с `network_mode: none` и `pull_policy: never`. После прогона по метке проекта осталось 0 контейнеров, сетей и томов.

| Целевой spec | PASS |
|---|---:|
| apps/web/src/shared/api/http-client.spec.ts | 45/45 |
| apps/web/src/shared/api/contact-json.spec.ts | 30/30 |
| apps/web/src/shared/api/local-auth-request.spec.ts | 14/14 |
| apps/web/src/shared/api/embed-exchange.spec.ts | 22/22 |
| apps/web/src/features/media-ui/ui/View.spec.tsx | 9/9 |
| apps/web/src/features/dialog-iframe-ui/ui/View.spec.tsx | 16/16 |

**136/136 PASS.** Точные команды `make test` и SHA-256 свидетельств перечислены в JSON-квитанции. `make check`, адресные ESLint и Prettier, `git diff --check` и сверка итоговых SHA-256 прошли. На первом прогоне 135/135, затем ESLint указал на объявление интерфейса и сложность обработчика. После исправления повторены все целевые проверки и `make check`.

## Memory

Очередь, реестр, дашборд и `memory/status.md` ведёт координатор. Подключение контролов и их Chromium-приёмка на штатном A14 остаются у MB4-086.
