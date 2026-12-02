# MB4-047 · Transfer и Delete на PostgreSQL 078_001

**Критерий F — PASS_LOCAL. MB4-047 — BLOCKED по G, H и J.**

Проверки выполнены через `taskstree-local` на `vladimir-CompName` в `/home/vladimir/Documents/MessageBoxV4+/prog`.
Системный SSH вернул `Bad owner or permissions` для `20-systemd-ssh-proxy.conf`.
Прямой SSH с пользовательским конфигом, строгой проверкой ключа хоста и BatchMode подтвердил хост и cwd.
Playbook v3.1 отсутствует. Очередь назначила проверку следующего собственного локального критерия после I.
Все четыре прямые зависимости имели DONE. SHA-256 принятой квитанции I:
`d207058c476a827f2c7413b0c39caf427cda3fa593ca4d4a15c7084c02b0fd30`.

## Изменение и саморевью

Опубликован `apps/api/test/integration/outbound-worker-races.spec.ts`.
К существующим takeover/close добавлены по два направления гонки для штатных
`POST /api/v1/subjects/:id/transfers` и `POST /api/v1/provider-accounts/:id/lifecycle` с `kind: archive`.
Архивирование — текущая операция Delete аккаунта из MB4-045.
Тест наблюдает попытки захвата одного advisory lock из разных PostgreSQL соединений.
Доступ sender к обеим группам оформлен через штатную политику, версия конфигурации аккаунта прочитана через HTTP.
Условия fixture используют свежие синтетические записи и контролируемый loopback-транспорт.

| Порядок | Transfer | Delete |
|---|---|---|
| Операция завершается раньше dispatch | HTTP 200, группа изменена, assignment version увеличена, responsibility закрыта. Worker вернул `ACCESS_DENIED`. | HTTP 201, аккаунт архивирован и выключен. Сообщение стало `failed`. Worker вернул `busy`, поскольку claim исключает сообщения с этим состоянием. |
| Worker первым удерживает dispatch fence | Ровно один синтетический POST. Worker фиксирует `accepted`, после чего Transfer возвращает HTTP 200. | Ровно один синтетический POST. Worker фиксирует `accepted`, после чего Delete возвращает HTTP 201. |

При победе операции ноль POST, by-key и новых синтетических эффектов. Claim revision не меняется.
Архивирование сохраняет исходную запись попытки `queued`, а `failed` на сообщении исключает её из claim.
При победе worker обе записи сохраняют `accepted`. Во всех случаях совпали исходные attempt ID, provider key, автор и responsibility session.
Приёмка F включает ранее проверенные локальные сценарии полномочий, перечисленные в квитанции worker boundaries.

| Артефакт | SHA-256 |
|---|---|
| Preimage spec | `2459dd2f0cc6926c1a6fbe6288bee8c4dbb01c039ca48a6e96e58c1a36e00ceb` |
| Опубликованный spec | `58201f00ea27cfd99ced770ef7ebc2080497e4c09ecf9491e135772d6706ad41` |
| Точный patch | `b490b0b379253f29393023f042309d030f21ad1fe61e8fc295d44616c5a5eb25` |

Просмотрен точный diff, проверено прямое и обратное применение patch в режиме `--check`.
Сверены 1475 входов API, fixtures, контрактов и миграций, Git HEAD/index и опубликованный тест I.

## Проверки

- `make mb4-contracts-build mb4-api-build`, `make check`, `make mb4-api-check` — PASS. Итоговые quality gates выполнены на байтах, совпавших с опубликованным spec.
- `make test F=apps/api/test/integration/outbound-worker-races.spec.ts` — 8/8 на исправленном варианте и 8/8 на опубликованном файле.
- `make test F=apps/api/test/integration/outbound-worker-lifecycle.spec.ts` — 5/5. `make test F=apps/api/test/integration/outbound-worker-policy.spec.ts` — 11/11.
- Prettier и ESLint для опубликованного spec — PASS.
- Во всех трёх стендах 90 миграций `078_001`, 69 FORCE RLS и побайтно одинаковый ledger до и после. Сеть PostgreSQL `none`, опубликованных портов 0. Все Docker-ресурсы этих стендов удалены.

Первый вариант получил 7/8 из-за неверного ожидания ошибки worker после архивирования.
По коду claim и трассе подтверждён корректный `busy`, итоговое утверждение проверяет его вместе с `failed`, неизменным claim и нулём вызовов транспорта.
Первый lint выявил лишнюю проверку в teardown. Восстановлен прежний teardown, оба прогона сохранены.
Боевые подключения, реальные аккаунты, клиентские данные, production и cutover отложены владельцу.

## Открытые критерии

- **G · BE-013, UI-017.** Полная матрица D02 для read/retry/dispatch и долговечное происхождение исходной интеграционной сессии. Владельцы MB4-047 Access, MB4-082/083 Integrations и MB4-040 producer.
- **H · BE-013, BE-016, UI-017.** Нужны привязанный к аккаунту MAX backend и допущенное доказательство до нативной отправки с исходным key, attempt, dispatch admission, fingerprint, поколением аккаунта и epoch. Владельцы MB4-051/102 native MAX, MB4-044 Connections, затем MB4-047.
- **J · OPS-005.** Открыто синтетическое применение V3 queued/sending/unknown с lookup provenance и квитанцией D13. Владельцы MB4-090 mapping, MB4-092 apply/D13 и MB4-047 Messaging readback. Порядок передачи входа при зависимости MB4-090/092 от MB4-047 ведёт координатор.

Квитанция и точные команды сохранены рядом с отчётом и в `/home/vladimir/Documents/MessageBoxV4+/prog/.cache/messagebox-v4/MB4-047/transfer-delete-078-20261202`.
Реестр, очередь, дашборд и `memory/status.md` ведёт координатор.
