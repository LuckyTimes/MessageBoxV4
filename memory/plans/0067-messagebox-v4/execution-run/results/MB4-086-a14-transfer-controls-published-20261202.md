# MB4-086 · Передача диалога в локальном iframe A14

**Этап A14 transfer · PASS_LOCAL. Карточка MB4-086 · BLOCKED.**

В `/embed/launch` можно подтвердить передачу в группу из авторитетного snapshot. Запрос проходит через опубликованный браузерный транспорт MB4-018 с текущей scope revision. При подтверждённой потере доступа iframe показывает успешную передачу, скрывает историю и прекращает polling. Потерянный ответ разрешается чтением snapshot. Ответ с прежней ревизией оставляет содержимое скрытым, повторная команда автоматически не отправляется.

## Изменено

| Путь в PROG | Preimage SHA-256 | Опубликованный SHA-256 |
| --- | --- | --- |
| `apps/web/src/features/dialog-iframe-ui/api/requests.ts` | `b25e01709284705b8b5b758af9dc41ac093946a9b097a4202c5594db6bf3cdbb` | `355be818e0ac11580b3cdf2ad8679f368d1504bfbd9e86a8ab2792fbbdb39bbe` |
| `apps/web/src/features/dialog-iframe-ui/index.ts` | `306c71f748eddd8aa43d6c71757212257fa08804534c2f7989ac4b3c51c28c51` | `c0aafc0a1b085feb3701fabc8eb2643cac4eb2a74658ab3ab7220b2bfcd743cf` |
| `apps/web/src/features/dialog-iframe-ui/model/use-state.ts` | `55389b254fe218bb26fe0e64d3be82935b3ff577e36cca7d5dac1277d7f18fda` | `ea22b4dcf320f18f3023138349e56dcfd4192366dbf93a5ef52b684a5c72a1bc` |
| `apps/web/src/features/dialog-iframe-ui/ui/View.module.css` | `e8305b8949453de52b12a2006a664eadfe51da539d24aefd1df5df88ae51e463` | `5e8e98254a1110c35cb73a8859c5bf1eaab1f9e7f679631886ebbc53f99cde92` |
| `apps/web/src/features/dialog-iframe-ui/ui/View.tsx` | `ac60fcfd85bd6f3f938cd4e32d702384b852e1b4cc8e171c75a8f4a751ad0f7c` | `1c67b332943a6c7db2e0c15340ce8d8db379dc70ef9e2dc31648de7bb5c8bded` |

Хост `vladimir-CompName`, рабочий каталог `/home/vladimir/Documents/MessageBoxV4+/prog`. Использовано прямое SSH-подключение с явным пользовательским конфигом после ошибки прав системного SSH. Playbook v3.1 отсутствует. Проверены публикация Gateway MB4-084 и обе опубликованные записи HTTP-клиента MB4-018. [Отчёт Gateway](MB4-084-a14-published-20261202.json) · [Квитанция транспорта](MB4-018-a14-scope-revision-transport-20261202.json)

## Проверено

```sh
make -f .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/prepare.mk SHELL=/bin/sh format-transfer
make -f .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/prepare.mk SHELL=/bin/sh check-runner
make -f .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/verify.mk SHELL=/bin/sh verify-transfer MODE=candidate
make -f .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/verify.mk SHELL=/bin/sh verify-transfer MODE=candidate-lifecycle
/bin/sh .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/publish-controls.sh .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/mb4-a14-transfer-candidate.Tbb2SvEn .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/mb4-a14-transfer-candidate-lifecycle.rlRTHsBW
make -f .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/verify.mk SHELL=/bin/sh verify-transfer MODE=published
cmp .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/mb4-a14-transfer-candidate.Tbb2SvEn/web-build.sha256 .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/mb4-a14-transfer-published.hfTTq4Fd/web-build.sha256
cmp .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/mb4-a14-transfer-candidate.Tbb2SvEn/checks/transfer-ui.json .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/mb4-a14-transfer-published.hfTTq4Fd/checks/transfer-ui.json
sha256sum -c .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/candidate.sha256
sha256sum -c .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/published-inputs.sha256
sha256sum -c .cache/messagebox-v4/MB4-086/a14-transfer-controls-20261202/transport.sha256
```

- Chromium 156.0.8078.80 прошёл 6/6 групп на кандидате и 6/6 после публикации. Хеши Web-сборки и JSON наблюдений обеих проверок совпали. Подтверждены опубликованный локальный Gateway, список целей, отсутствие формы без доступной группы, управление с клавиатуры при ширине 320px, HTTP 200 и прирост ревизии, завершение сессии и смена группы в PostgreSQL, отзыв после успешной передачи, HTTP 409 и обновление, потерянный ответ после принятия, поздний HTTP 200 после watchdog. В каждой группе с командой ушёл ровно один POST.
- В каждом стенде прошли сборка Contracts/API/Web, `make check`, точный Vitest lifecycle 16/16 и `nginx -t`. PostgreSQL 078_001 применил 90 миграций, 69 таблиц FORCE RLS. Синтетические контейнеры работали без опубликованных портов и маршрута IPv4 по умолчанию во внутренних сетях. Сверка после teardown вернула 0 контейнеров, сетей и томов обоих стендов.
- Первый кандидат остановился до выполнения сценариев Chromium на проверке имени проекта оснастки. Второй прошёл negative snapshot и показал срыв клавиатурного подтверждения при фоновой проверке. После исправления обработчик отменяет текущий poll синхронно и отправляет выбранную версию, которую проверяет владеющий сервер. В снимке третьего кандидата отсутствовал корневой vitest.config.ts. Повтор только Vitest с добавленным конфигом применён к тем же байтам кандидата. Первый повтор после публикации остановило необработанное ожидание ответа в Chromium. В оснастке отдельно дождались чтения после фокуса и привязали проверки к подтверждению с клавиатуры.
- BE-040 подтверждён для transfer по snapshot и PG. INT-009, QA-035 и UI-042 подтверждены для transfer, stale snapshot и no replay. INT-012 подтверждён для transfer revoke и watchdog. UI-041 повторён по scrub перед загрузкой, credentialless exchange и отсутствию записи в браузерные хранилища. QA-036 опирается на опубликованный Gateway для данного маршрута, полный микрофонный сценарий открыт.

## Оставшиеся критерии

- **E02, E04, E13 · MB4-071, MB4-083**. Нужны scoped список существующих целей bind и версии выбранной цели.
- **E02, E04, E13 · MB4-062, MB4-076, MB4-083**. Нужна scoped проекция дерева с accountId/rootId/rootRevision/childId и вход атомарного create-unassigned.
- **E02, E05, E07, E09, E13 · MB4-075, MB4-077, MB4-083, MB4-084, MB4-059, MB4-061, MB4-064, MB4-065**. Открыты scoped UI/контракты для Media, story/avatar и Calls, включая call_media ticket/WSS/lease и отзыв.
- **E02, E03, E07, E08, E12 · MB4-071, MB4-072, MB4-079, MB4-083, MB4-086, MB4-089**. Открыты остальные scoped действия, полная матрица ролей, пользователь/mapping/workspace revoke, периферийные сценарии навигации и responsive.
- **E01, E11, E12 · MB4-083, MB4-087**. Открыт опубликованный server-authorized standalone переход из iframe через D03 и пару public SDK.

Snapshot поставляет разрешённые группы и версии. Он не содержит признака архивации для контрола, поэтому владеющий API сохраняет решение по архивированному диалогу через штатный конфликт. Сценарий архивации в этом прогоне открыт. Операции провайдеров, реальные среды и выпуск остаются у владельца.

Реестр, очередь, дашборд и `memory/status.md` сопровождает координатор.
