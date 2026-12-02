# MB4-078 — Управление авторизацией, настройками и диагностикой аккаунтов

## Done

**BLOCKED по P5 / UI-036.** Owning UI опубликован в рабочем дереве. После сбоя чтения `/auth` сохраняется требование сверки, после подтверждённой авторизации обновляются детали и account health. После конфликта настроек Telegram отдельно видны сохранённый API ID и черновик. Hash очищается. Запросы Accounts ограничены 15 секундами по примеру формы организации. B14 повторно прошёл на опубликованных байтах.

## Changed

| Путь в `prog` | SHA-256 исходных байтов | SHA-256 опубликованных байтов |
|---|---|---|
| `apps/web/src/features/accounts-ui/index.ts` | `80949255c85b9ab413cd2c3962205cc8616886c667f1c7e96f7bcf82243166c7` | `3cc047444b845427d95fe7a37d50da95ab8bf1acd2c03c8fd61405ae53e52568` |
| `apps/web/src/features/accounts-ui/api/requests.ts` | `0bd0d9d5bfb854addc6583f2ed76e9cee9ec1239a8c168dc44bf23799ed19c16` | `e8b4c4199ac721b38d932871508984cb30e3dd335b6aba156ae6ade831d0e65a` |
| `apps/web/src/features/accounts-ui/model/use-state.ts` | `edc547a425c14fdd0f2b4b352becc9c40337701a05fac4d02cc2c48102d2f1b6` | `9359b40ad74e55e5e6742dbe2e01a2a59661b1ec2d6e0e1294144abba00a5d78` |
| `apps/web/src/features/accounts-ui/model/use-telegram-company-settings.ts` | `465178f98e7b0f4f9378aa6d9ecf849e51dcf04e37e2d8583bfb9f049a96d0bd` | `05ef2f385a7de07f3d4bb9f0c0e8da474dacdabb52f9aa7d041d444901b50fff` |
| `apps/web/src/features/accounts-ui/ui/TelegramCompanySettings.tsx` | `c5f56e45ebf724602f59d5d058ca057d473e63ffbe83ccabe3f9ae368ec5e71b` | `1e85d72e49892c6df1fe2e294be406ad568c00cef8e605c9fa3b4f181fdfc8a7` |
| `apps/web/src/features/accounts-ui/ui/View.tsx` | `bdfbd7a624d134688360253adb911b4be43b30c769dc10ba65eceba3ef030cb0` | `fd53d79f439dacf07667e8ca924b78ba40785c2625de5295193059925f271a09` |
| `apps/web/src/features/accounts-ui/ui/View.spec.tsx` | `56fac76e9d1fe5250be31dd2abd142b08b6ce965f4a6dd77487eb4f48a53b22e` | `95f29975e7cbfb07bca0585853d87eccb99cea003f14a378633173c819b5ec30` |
| `apps/web/src/features/accounts-ui/model/use-operations.ts` | `отсутствовал` | `f844a35dc7c758a3d3485b1a2599021a537d72ebdcd98e25911cde57d414d07b` |
| `apps/web/src/features/accounts-ui/ui/AccountAuthorization.tsx` | `отсутствовал` | `b5607084e12e11a36a1a7069cbcb528ae63e1657972e1022b1c2b2684a5d28bf` |
| `apps/web/src/features/accounts-ui/ui/view-fixtures.ts` | `отсутствовал` | `f61a9bfe10f49e0b9c3b2894ad71ba06ac3caced4cc2bea20c219ca26e99b4a7` |

## Verified

- Chromium 26/26 на опубликованной сборке. B01–B18 и P3-01–P3-08 включают CRUD и отмену удаления, безопасный журнал с реальным курсором, connector config, таймаут после commit, изоляцию и отзыв прав, back/forward и 320–1440 px. B18 проверяет Canvas, клавиатуру, touch refresh и expiry для двух аккаунтов каждого провайдера с синтетическими HTTP-ответами авторизации. Остальные части приложения используют собранный UI и AppModule.
- Web 32/32, включая Accounts 10/10, router 12/12 и platform view 10/10. Синтетический HTTP/PostgreSQL auth 24/24, диагностика 15/15. Сборка, Prettier, owning ESLint и `make check` прошли. Применены 90 миграций, подтверждены 69 FORCE RLS.
- Контрольная репродукция P3-04 на исходных байтах вернула в поле API ID победившей вкладки `33303` вместо черновика `33399`. На опубликованных байтах видны оба значения и пустой hash. B11 и P3-05 подтвердили одну команду и чтение после потерянного подтверждения commit.
- B16 использует штатный AppModule и шесть синтетических привязок. Первый Telegram вернул `credentials_required`, первые WhatsApp и MAX вернули `uncertain`. После каждого действия GET вернул ту же ревизию и тот же аккаунт. Соседние аккаунты остались `idle`. Всего три Start, QR в этом прогоне отсутствовал.
- `vladimir-CompName`, `/home/vladimir/Documents/MessageBoxV4+/prog`. Сеть стенда внутренняя, ресурсы прогонов удалены. Реальные подключения и аккаунты отложены владельцу. SSH использовал разрешённый пользовательский конфиг из-за ошибки прав системного файла. `the-playbook-v3.1.md` отсутствует.

## Исходная матрица

| Критерии | Доказательства |
|---|---|
| P1 / UI-033 | B14 и зависимость MB4-045 подтверждают управление жизненным циклом. В браузере отмена удаления отправила ноль запросов. |
| P2, C1, R2 / UI-034, QA-024 | B11, B16, B18, Accounts Vitest и provider-auth HTTP. Реальные native QR/connect/recovery отложены владельцу. |
| N1, P3, C2 / CH-024, UI-037 | B11, P3-01–08, Accounts Vitest и HTTP/PostgreSQL с изоляцией ролей и проверкой write-only. |
| N2 / CH-024, QA-024, UI-036 | B01, B05, B10, P3-02/03/07/08 и целевые auth/diagnostics HTTP. |
| P4, R1 / UI-035, FR-022 | B12/B13/B15, scoped diagnostic HTTP, состояния и пагинация. |
| P5 / UI-036 | B02–B09 подтверждают endpoint на конкретный connector. B12/B13 воспроизводят отсутствие account-bound runtime readiness в штатной сборке. |
| P6, R3 | B09, B17/B18 и router Vitest. |

## Оставшийся блокер

B12 и B13 получили HTTP 200 от штатного `GET /api/v1/provider-accounts/:id/health`. При `connected=false` и `connected=true` поле `runtimeReadiness` — `unknown`. Общий `/api/health/ready` вернул 200. В `platform-connector.providers.ts` штатная композиция использует fallback, поскольку `ConnectorRuntimeHealthSource` не зарегистрирован. UI выводит оба поля отдельно. Синтетический тест адаптера дополнительно подтверждает, что сервер умеет проектировать `ready` при `connected=false`, если получает актуальное наблюдение.

**Владелец снятия блокировки** — Connections / MB4-052. Необходим существующий внутренний `ConnectorRuntimeHealthSource` в штатном AppModule с наблюдением, аутентифицированным в допущенном runtime. Владелец MB4-102 совместно с MB4-049/050/051 предоставляет источник для точной связки tenant/account, provider/connector, native account, generation/config/resource/selection version и runtime epoch. После подключения повторить B12/B13 и получить независимые `ready`/ `unavailable` для актуальной привязки и `unknown` для устаревшей. Штатные приватные auth backend также требуют композиции MB4-102, чтобы повторить B16 с QR и восстановлением от провайдера.

## Memory

Именованная [JSON-квитанция](MB4-078-full-account-auth-diagnostics-20261202.json) содержит команды, снимок поручения, хеши, прогоны и условия передачи. Координатор ведёт реестр и завершает терминал.
