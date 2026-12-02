# MB4-047 · локальная приёмка outbox и worker claims

**BLOCKED.** Владелец выдал карточку по очереди с прямыми зависимостями MB4-020, MB4-030, MB4-040 и MB4-044 в DONE. Предыдущая квитанция `MB4-047-worker-claim-recovery-053-20261201.json` сверена по SHA-256 `335b70af3068ee1d829709de25dc63a2b429b1acba650ee6be90f14467797d5c`.

Работа и проверки выполнены через `taskstree-local` на `vladimir-CompName`, `/home/vladimir/Documents/MessageBoxV4+/prog`. Системный SSH вернул `Bad owner or permissions` для `20-systemd-ssh-proxy.conf`. Проверенный прямой SSH с пользовательским конфигом, строгой проверкой ключа хоста и BatchMode подтвердил хост и cwd. Playbook v3.1 в корне и `prog` отсутствует.

## Изменения и саморевью

- `apps/api/test/integration/outbound-worker-recovery.spec.ts`. WORKER-009 удерживает восстановление tenant A на барьере by-key. Tenant B успевает завершить собственную попытку с теми же внешними идентификаторами диалога и собеседника. Проверены раздельные аккаунты, provider keys, результаты и один POST на tenant.
- `apps/api/test/integration/outbound-worker-bindings.spec.ts`. BIND-008 заменяет ожидание успешной сверки без исходной привязки на проверку действующего правила допуска. После рестарта отсутствующий `prepared_dispatch` оставляет `unknown`, исходные ключ и попытку, ноль запросов by-key и ноль повторных POST. При возврате точной записи, ранее созданной штатным V4 worker, исход подтверждается одним by-key по прежнему ключу. Это проверка считывания V4, а полный синтетический импорт V3 остаётся открыт.
- Просмотрен точный diff двух тестов и проверено его обратное применение в режиме `--check`. Сохранены preimage, опубликованные байты и SHA-256. Сверены входы AppModule, Messaging, Connections, Contracts и миграций, а также HEAD и Git index. Канонические исходники для Docker смонтированы только на чтение. Временные выходы сборки и стенда находятся в каталоге этой проверки.

## Открытые критерии

- **H · BE-013 / BE-016 / UI-017.** Штатный AppModule возвращает `PROVIDER_OUTBOUND_UNAVAILABLE` для MAX при нуле провайдерских обращений. В точном сохранённом MAX-источнике проверки сети и upload находятся перед `MSG_SEND`, но HTTP ошибка не несёт долговечного факта для конкретного V4 допуска. MAX runtime MB4-051/102 должен предоставить факт неинициации, связанный с original key, attempt и dispatch admission, fingerprint payload и нативной identity, generation аккаунта и epoch runtime. MB4-044 допускает источник и привязывает backend к аккаунту. MB4-047 после этого проверяет `waiting_network`, прежний ключ и повторную ACL. Неопределённый ответ штатно сохраняется как `unknown`.
- **J · OPS-005.** MB4-090 владеет отображением исходных ключей, статусов и связей. MB4-092 владеет реальным synthetic apply и квитанцией D13 для полного графа command/message/outbox/send_attempt и подтверждённого источника lookup. Сейчас `migration/messagebox-v3/import.ts` выполняет dry-run и fixture journal без такого apply. По текущему правилу Messaging отсутствующее свидетельство не заменяется современным выбором сессии, ключом из чужого контекста или созданной задним числом записью допуска. Очередь MB4-090/092 также содержит зависимость от MB4-047. Для полной приёмки нужен согласованный порядок передачи этого входа.
- Полный свежий набор E, F, G, I требует дополнительных строк матрицы из предыдущей квитанции. E включает параллельный replay с изменённой операцией и отзывом. F требует отдельных штатных Transfer и Delete на пути worker. G требует полного набора ролей и launch scopes D02. I требует DTO для всех состояний и safe fallback. Результаты отдельных выполненных проверок приведены ниже.

## Проверки

`make mb4-contracts-build mb4-api-build`, `make check`, `make mb4-api-check` и целевой Prettier прошли в Docker. Первая попытка сборки стенда выявила неверный pnpm store и read-only путь TS build info. Первый `make check` выявил два нарушения `no-unsafe-assignment` в новом утверждении. Первый сбор списка Vitest не мог записать временный Web-конфиг на read-only mount. Исправления и первоначальные логи сохранены рядом с прогонами.

PostgreSQL 18.6, batch `078_001`, роль `mb4_runtime`, 90 применённых миграций и 69 FORCE RLS. Ledger после прогона совпал побайтово с исходным. У стенда сетевой режим `none` и ноль опубликованных портов. Целевые тесты используют локальный управляемый провайдер. Боевые подключения, реальные аккаунты, клиентские данные, production и cutover отложены владельцу.

Команда для каждой строки — `make test F=<путь> TASK_ID=MB4-047 RUN_ID=<уникальный ID> SEED=MB4-D10-1`.
Точные shell-команды, журналы и версия Node/Vitest сохранены с результатами.

| Spec | PASS | FAIL | SKIP |
|---|---:|---:|---:|
| `outbound-worker-bindings.spec.ts` | 8 | 0 | 0 |
| `outbound-worker-fences.spec.ts` | 5 | 0 | 0 |
| `outbound-worker-http.spec.ts` | 4 | 0 | 0 |
| `outbound-worker-lifecycle.spec.ts` | 5 | 0 | 0 |
| `outbound-worker-policy.spec.ts` | 11 | 0 | 0 |
| `outbound-worker-races.spec.ts` | 4 | 0 | 0 |
| `outbound-worker-recovery.spec.ts` | 8 | 0 | 0 |
| **Итого** | **45** | **0** | **0** |

Первые 84 записи ledger совпали с предыдущим запуском на `053_001`. После завершения у стенда 0 контейнеров, сетей и томов.

## SHA-256 опубликованных тестов

| Путь | До | После |
|---|---|---|
| `apps/api/test/integration/outbound-worker-bindings.spec.ts` | `2441be140813d08089d1af8d08a68013aa9fe750831973fd6a854e7637a12963` | `33461feb35318318df945bf75acc3ed1f6a16b17af700f47e620910c02a82075` |
| `apps/api/test/integration/outbound-worker-recovery.spec.ts` | `144a8a3d1d7170c9143e4b9e6c04d86b49d0c3c52e8c1050a6b4931afeb54102` | `4f43063cc7e7cb76bc31a51934267ec22bcce795577f896f28bde7eb8de1e4ad` |

Каталог артефактов — `/home/vladimir/Documents/MessageBoxV4+/prog/.cache/messagebox-v4/MB4-047/worker-boundaries-078-20261201`. Реестр, очередь, дашборд и `memory/status.md` ведёт координатор.
