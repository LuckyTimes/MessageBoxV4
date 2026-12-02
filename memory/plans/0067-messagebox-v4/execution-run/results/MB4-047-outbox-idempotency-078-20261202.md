# MB4-047 · локальная проверка идемпотентности outbox

**BLOCKED.** Локальный критерий E проверен и опубликован. Для полной приёмки действуют открытые критерии F, G, H, I и J.

Работа выполнена через `taskstree-local` на `vladimir-CompName` в `/home/vladimir/Documents/MessageBoxV4+/prog`. Системный SSH вернул `Bad owner or permissions` для `20-systemd-ssh-proxy.conf`. Разрешённый прямой SSH с пользовательским конфигом, строгой проверкой ключа хоста и BatchMode подтвердил host/cwd. Playbook v3.1 отсутствует. Запуск MB4-047 и четыре DONE зависимости сверены в очереди и реестре. Предыдущая квитанция сверена по SHA-256 `e0195f70929a283d775a223013093a470923603a20baea8e7eb7cb5db4e5ffe2`.

## Публикация и саморевью

- `apps/api/test/integration/outbound-worker-http.spec.ts` — добавлен HTTP-004 на штатном `AppModule` с PostgreSQL и управляемым локальным транспортом worker. Два одновременных точных replay возвращают одинаковый DTO. После завершения replay изменённый текст и Close с тем же ключом получают `409 IDEMPOTENCY_CONFLICT`. До worker граф строк и попытка совпадают с исходными, число POST не меняется.
- Worker сохраняет accepted с прежними attempt ID и provider key. После отзыва через штатный Access API повтор возвращает `404 RESOURCE_UNAVAILABLE` без идентификаторов ранее принятого результата. Trace подтверждает один POST, ноль by-key и неизменность принятой записи. HTTP-005 подтверждает независимость одинакового клиентского ключа у другого actor той же организации и в другой организации. HTTP-006 проверяет 409 при подмене аккаунта с тем же actor и ключом.
- Просмотрен точный diff. Публикация выполнена после сверки preimage, обратное применение проверено с `git apply --reverse --check`. Сверены входы runtime, HEAD и Git index. Путь адаптера из новой квитанции MB4-042 совпал с её postimage.

| Исходник | SHA-256 |
|---|---|
| Preimage | `7cf98316821ddf613466d1c14feb6b985dc2203e2e521602fdd3b0a1519ca158` |
| Опубликованный тест | `739e2dfc8385e078110a0bc83f5cacef9132a4abf9800ac90db125f883d87c68` |
| Точный diff | `b6ec51ad39b8af83b22ca0b1f2725da3d5a2e87868cc685bbadeb9a3346f3434` |

## Проверки

`make mb4-contracts-build mb4-api-build`, целевой Prettier, `make check` и `make mb4-api-check` прошли в Docker. Тесты вызваны через `make test F=<точный spec> TASK_ID=MB4-047 RUN_ID=<выделенный ID> SEED=MB4-D10-1`. Первая типизация API-тестов выявила несовместимость строкового ключа Send с UUID-типом helper. Прямой запрос к Close устранил это ограничение. На втором прогоне четыре параллельных запроса достигли штатного лимита ожидания блокировки и дали `TRANSACTION_BUSY`. В итоговом тесте параллельны два точных replay, проверки конфликтов выполняются после них. Три исторических spec MB4-040 остановились на setup из-за отсутствующего pin MB4-037 в изолированном стенде. Проверки namespace выполнены свежими HTTP-005/006. В первом прогоне итоговых байтов четыре новых сценария прошли, а прежний HTTP-001 превысил лимит 5 секунд. В повторе проверки стенда выполнялись последовательно. Кандидат и опубликованный тест имеют одинаковый SHA-256. После публикации HTTP-spec повторён в свежей БД с теми же хешами приложения и контрактов.

| Прогон | Spec | PASS | FAIL | SKIP |
|---|---|---:|---:|---:|
| candidate-final | `outbound-worker-http.spec.ts` | 8 | 0 | 0 |
| published | `outbound-worker-http.spec.ts` | 8 | 0 | 0 |

На обоих стендах PostgreSQL `078_001` применены 90 миграций, подтверждены 69 FORCE RLS и побайтово неизменный ledger. Сетевой режим DB `none`, ноль опубликованных портов. После прогона ресурсов стендов нет. Боевые подключения, реальные аккаунты, клиентские данные, production и cutover отложены владельцу.

## Открытые критерии

- **F · BE-013, BE-016.** Отдельные штатные Transfer и Delete до dispatch fence в интеграционной матрице worker. Владельцы — MB4-036, MB4-045, MB4-047, Connections account lifecycle.
- **G · BE-013, UI-017.** Полная матрица ролей D02 и оригинальной интеграционной авторизации для read/retry/dispatch. Владельцы — MB4-047 Access, MB4-082/083 Integrations, MB4-040 producer.
- **H · BE-013, BE-016, UI-017.** Штатный MAX backend, привязанный к аккаунту, и допущенное доказательство до нативной отправки с исходными key, attempt, dispatch admission, fingerprint, generation и runtime epoch. Владельцы — MB4-051/102 native MAX, MB4-044 Connections, MB4-047 after admission.
- **I · UI-015, UI-017, QA-008.** Свежая полная HTTP DTO-матрица состояний, автора и безопасного fallback для неподдерживаемого содержимого. Владельцы — MB4-038, MB4-041, MB4-047.
- **J · OPS-005.** Синтетическое применение V3 queued/sending/unknown с исходным lookup provenance и квитанцией D13. Согласование порядка входа MB4-090/092 при их зависимости от MB4-047. Владельцы — MB4-090 source/target mapping, MB4-092 apply/D13 receipt, MB4-047 Messaging readback.

Артефакты и точные команды сохранены в `/home/vladimir/Documents/MessageBoxV4+/prog/.cache/messagebox-v4/MB4-047/idempotency-078-20261202`. Реестр, очередь, дашборд и `memory/status.md` ведёт координатор.
