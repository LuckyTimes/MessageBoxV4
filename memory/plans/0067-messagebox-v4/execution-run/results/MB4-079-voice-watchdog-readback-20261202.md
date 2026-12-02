# MB4-079 · Сверка Voice Send после watchdog

**Локальный этап — PASS_LOCAL. Полная карточка — BLOCKED.** Chromium на штатном маршруте кабинета получил через GET с исходным ключом ту же квитанцию `queued` после watchdog и ручного обновления. Проверены 20 001 мс, снятие Composer и превью, прекращение запроса, один POST Send и один набор эффектов в PostgreSQL. GET начался после подтверждения сессии, прав кабинета, выбранного диалога, истории и outbound policy. При смене выбора с возвратом через историю браузера, выходе и отзыве сессии старый ключ не использовался.

## Изменено

- Сохранение реквизитов одной прерванной отправки. [scoped-state.ts](../../../../../apps/web/src/features/composer-ui/model/scoped-state.ts)
- Проверка актуальности перед GET квитанции. [use-state.ts](../../../../../apps/web/src/features/composer-ui/model/use-state.ts)
- Регрессия отсечки и позднего результата. [scoped-state.spec.tsx](../../../../../apps/web/src/features/composer-ui/model/scoped-state.spec.tsx)
- Явная причина завершения проекции watchdog. [use-state.ts](../../../../../apps/web/src/features/freshness-ui/model/use-state.ts)
- Подключение сверки в штатном Composer. [Page.tsx](../../../../../apps/web/src/pages/composer-ui/Page.tsx)
- Проверка текущего сеанса и канала. [send-recovery.ts](../../../../../apps/web/src/pages/composer-ui/send-recovery.ts)
- Очистка сверки при смене контекста. [Page.tsx](../../../../../apps/web/src/pages/freshness-ui/Page.tsx)

Действующая авторизация сохранена. Пока сервер проверяет выбор канала и согласие, ожидание сохраняется без чтения. После подтверждённой смены владельца, сессии, поколения, диалога, аккаунта либо ревизии прав ожидание очищается. После отсечки в памяти остаются ключ и селекторы запроса. Preview, запись, черновик и исходный запрос снимаются по действующему жизненному циклу.

[Точный diff](../../../../../.cache/messagebox-v4/MB4-079/voice-watchdog-recovery-20261202/owning.diff) · [Хеши preimage](../../../../../.cache/messagebox-v4/MB4-079/voice-watchdog-recovery-20261202/preimage.sha256) · [Новые пути](../../../../../.cache/messagebox-v4/MB4-079/voice-watchdog-recovery-20261202/absent-preimage.paths) · [Опубликованные хеши](../../../../../.cache/messagebox-v4/MB4-079/voice-watchdog-recovery-20261202/published.sha256)

## Проверено

| Проверка | Результат |
| --- | --- |
| `make check`, Prettier, целевой ESLint, сборка Contracts и Web | PASS. Рабочая копия для проверок использовала исходники и установленные зависимости проекта в Docker без сети. |
| Vitest по точным файлам | 29/29. Сверка 1/1, Composer 7/7, Freshness 13/13, Cabinet Auth 8/8. |
| Chromium до публикации | 15/15 браузерных и 5/5 HTTP/PostgreSQL. Watchdog, обычная потеря HTTP 202, смена диалога, локальный выход, отзыв этой сессии из независимого контекста. |
| Chromium после публикации | 3/3 и 1/1 HTTP/PostgreSQL. Новая Web-сборка из опубликованных исходников побайтово совпала с проверенным кандидатом. |
| PostgreSQL и Docker | Изолированный 078_001, 90 миграций, 69 таблиц. Снимки БД до и после каждого принятого прогона совпали. Оба слота private worker освобождены, ресурсы прогонов удалены. |

Работа выполнена через SSH на `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+/prog`. После ошибки системного SSH include применён проверенный конфиг владельца с `StrictHostKeyChecking=yes` и `BatchMode=yes`. Playbook v3.1 отсутствует. Проверка шла на синтетических входах через loopback в сетевом пространстве без внешнего интерфейса. Использованы оснастка MB4-075, закреплённая сборка AppModule из стенда MB4-078 и private worker MB4-060. Chromium 156.0.8078.80 работал с sandbox и синтетическим WAV. Допущенный WebM подставлен на multipart-границе Prepare.

```sh
stage=.cache/messagebox-v4/MB4-079/voice-watchdog-recovery-20261202
make -f "$stage/verify.mk" build-web RUN_ID=c5
make -f "$stage/verify.mk" quality RUN_ID=c5
make -f "$stage/verify.mk" g02 RUN_ID=c5hold JIT=off FAULT=hold FORWARD=serial BOUNDARY=
make -f "$stage/verify.mk" g02 RUN_ID=c5-selection JIT=off FAULT=hold FORWARD=serial BOUNDARY=selection
make -f "$stage/verify.mk" g02 RUN_ID=c5-logout JIT=off FAULT=hold FORWARD=serial BOUNDARY=logout
make -f "$stage/verify.mk" g02 RUN_ID=c5-revoke JIT=off FAULT=hold FORWARD=serial BOUNDARY=revoke
make -f "$stage/verify.mk" g02 RUN_ID=c5cut JIT=off FAULT=cut FORWARD=serial BOUNDARY=
make -f "$stage/verify.mk" g02 RUN_ID=c5-selection-r2 JIT=off FAULT=hold FORWARD=serial BOUNDARY=selection
python3 -B "$stage/publish.py" "$stage"
sha256sum -c "$stage/published.sha256"
make -f "$stage/verify.mk" build-web RUN_ID=p1
cmp "$stage/build/c5/web-dist.sha256" "$stage/build/p1/web-dist.sha256"
make -f "$stage/verify.mk" g02 RUN_ID=p1hold JIT=off FAULT=hold FORWARD=serial
```

Первый кандидат сохранял ключ при watchdog, но очищал его на промежуточном `null` до чтения разрешённого канала. Диагностический Chromium подтвердил эту причину. Ранние прогоны отзыва и смены выбора остановились на HTTP 503 до проверки границ. Журналы API зафиксировали исчерпание бюджета транзакции Send. Повторы выполнены с прежним бюджетом. Первые попытки quality использовали неполный снимок зависимостей. Замечания полного lint устранены с сохранением лимитов проекта. Журналы сохранены в квитанции. [Chromium на опубликованных байтах](../../../../../.cache/messagebox-v4/MB4-079/voice-watchdog-recovery-20261202/runs/p1hold/browser-results.json) · [Полный make check](../../../../../.cache/messagebox-v4/MB4-079/voice-watchdog-recovery-20261202/quality/c5/check.log)

## Оставшиеся критерии

- **QA-023 / INT-012.** Штатная цепочка D05 Web/Gateway/Centrifugo в двух контекстах, потерянный hint, reconnect, reauth при expiry и revoke. Владельцы MB4-053 и MB4-079. Предыдущий browser12 использовал оснастку для Gateway/Web WSS. Открыта устойчивость broker binding после рестарта issuer. [Квитанция MB4-053](MB4-053-identity-privacy-ack-local-recovery-and-restart-gap-20261130.json)
- **INT-012 / UI-043.** Совместная очистка истории, Media и активного Calls при едином отзыве на штатных маршрутах. Владельцы MB4-075, MB4-077 и MB4-079. Сверка неизвестных исходов Call/Delete остаётся за MB4-077, MB4-047 и MB4-079. [MB4-075](MB4-075-cabinet-voice-watchdog-20261202.json) · [MB4-077](MB4-077-prepare-transaction-scope-fixed-published-20261130.json)
- **INT-012 для iframe.** Совместный scoped revoke/expiry history, Media и Calls на штатных путях с polling 5с и watchdog 20с. Владельцы серверных и браузерных входов MB4-082/083/085/086. Реальные операции отложены до этапа владельца.

Официальные статусы и завершение терминала ведёт координатор. [JSON-квитанция](MB4-079-voice-watchdog-readback-20261202.json)
