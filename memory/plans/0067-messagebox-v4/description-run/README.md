# Детализация 103 описаний MessageBox V4+

Один taskfile — один новый агент. Запрошены gpt-6-astra / ultra; фактическая аттестация модели недоступна. До 12 авторов одновременно. Сессии запускает встроенный механизм субагентов Codex, не Orca Dispatch. Проектная работа — исключительно taskstree-local через SSH.

Обязательные разделы: **Goal / Scope / Constraints / Done when** по prog/templates/prompts/task.md.

Состояние описания не является состоянием реализации. ID, зависимости, FR, audit criteria и implementation status сохраняются. Тесты продукта не запускались; нерешённые вопросы отмечены в описаниях и авторских отчётах.

Обновлено: 2026-11-09T15:15:51.575983+00:00. Проверено: 103; в работе: 0; ожидают: 0.

[Поручение авторам](brief.md) · [Очередь](queue.json) · [Структурная проверка](validation.json) · [Вопросы согласования](coordination-findings.md)

| Задача | Состояние описания | Новый агент | Отчёт |
|---|---|---|---|
| [MB4-001](../tasks/MB4-001.md) — Базовая линия и разрешённая стратегия отделения наследия | Документ проверен | /root/describe_mb4_001 | [JSON](results/MB4-001.json) |
| [MB4-002](../tasks/MB4-002.md) — Разрешить противоречия поведения V3 и матрицу parity | Документ проверен | /root/describe_mb4_002 | [JSON](results/MB4-002.json) |
| [MB4-003](../tasks/MB4-003.md) — Спроектировать техническую изоляцию кабинетов одной платформы | Документ проверен | /root/describe_mb4_003 | [JSON](results/MB4-003.json) |
| [MB4-004](../tasks/MB4-004.md) — Утвердить роли, организации и пересечение dialog scope | Документ проверен | /root/describe_mb4_004 | [JSON](results/MB4-004.json) |
| [MB4-005](../tasks/MB4-005.md) — Утвердить внешний IdP, SSO, membership и logout | Документ проверен | /root/describe_mb4_005 | [JSON](results/MB4-005.json) |
| [MB4-006](../tasks/MB4-006.md) — Утвердить границу и дистрибуцию SDK | Документ проверен | /root/describe_mb4_006 | [JSON](results/MB4-006.json) |
| [MB4-007](../tasks/MB4-007.md) — Утвердить realtime/binary/voice transport и JSON исключения | Документ проверен | /root/describe_mb4_007 | [JSON](results/MB4-007.json) |
| [MB4-008](../tasks/MB4-008.md) — Выбрать UI поставку, CSS и доступность | Документ проверен | /root/describe_mb4_008 | [JSON](results/MB4-008.json) |
| [MB4-009](../tasks/MB4-009.md) — Утвердить версии, API совместимость и зависимости | Документ проверен | /root/describe_mb4_009 | [JSON](results/MB4-009.json) |
| [MB4-010](../tasks/MB4-010.md) — Утвердить migration/cutover/rollback политику | Документ проверен | /root/describe_mb4_010 | [JSON](results/MB4-010.json) |
| [MB4-011](../tasks/MB4-011.md) — Утвердить provider capabilities и границы live проверки | Документ проверен | /root/describe_mb4_011 | [JSON](results/MB4-011.json) |
| [MB4-012](../tasks/MB4-012.md) — Утвердить NFR, retention, quotas и тестовый контур | Документ проверен | /root/describe_mb4_012 | [JSON](results/MB4-012.json) |
| [MB4-013](../tasks/MB4-013.md) — Согласовать module ownership, транзакции и события | Документ проверен | /root/describe_mb4_013 | [JSON](results/MB4-013.json) |
| [MB4-014](../tasks/MB4-014.md) — Подготовить утверждённый MessageBox brief и scoped foundation | Документ проверен | /root/describe_mb4_014 | [JSON](results/MB4-014.json) |
| [MB4-015](../tasks/MB4-015.md) — Сделать Make/Docker recipes POSIX и изолировать ресурсы | Документ проверен | /root/describe_mb4_015 | [JSON](results/MB4-015.json) |
| [MB4-016](../tasks/MB4-016.md) — Согласовать manifests/catalog и сгенерировать lock | Документ проверен | /root/describe_mb4_016 | [JSON](results/MB4-016.json) |
| [MB4-017](../tasks/MB4-017.md) — Создать API composition/config/health skeleton | Документ проверен | /root/describe_mb4_017 | [JSON](results/MB4-017.json) |
| [MB4-018](../tasks/MB4-018.md) — Создать web router/client/query skeleton | Документ проверен | /root/describe_mb4_018 | [JSON](results/MB4-018.json) |
| [MB4-019](../tasks/MB4-019.md) — Ввести MessageBox contracts и версионирование ошибок | Документ проверен | /root/describe_mb4_019 | [JSON](results/MB4-019.json) |
| [MB4-020](../tasks/MB4-020.md) — Ввести persistence/transactions и tenant repository ports | Документ проверен | /root/describe_mb4_020 | [JSON](results/MB4-020.json) |
| [MB4-021](../tasks/MB4-021.md) — Создать явный fixture/test/verification harness | Документ проверен | /root/describe_mb4_021 | [JSON](results/MB4-021.json) |
| [MB4-022](../tasks/MB4-022.md) — Создать observability/audit redaction и correlation | Документ проверен | /root/describe_mb4_022 | [JSON](results/MB4-022.json) |
| [MB4-023](../tasks/MB4-023.md) — Реализовать workspace lifecycle persistence | Документ проверен | /root/describe_mb4_023 | [JSON](results/MB4-023.json) |
| [MB4-024](../tasks/MB4-024.md) — Реализовать provisioning platform admin API | Документ проверен | /root/describe_mb4_024 | [JSON](results/MB4-024.json) |
| [MB4-025](../tasks/MB4-025.md) — Реализовать owner/membership и дополнительные доступы | Документ проверен | /root/describe_mb4_025 | [JSON](results/MB4-025.json) |
| [MB4-026](../tasks/MB4-026.md) — Реализовать local login/cookie/CSRF и tenant resolution | Документ проверен | /root/describe_mb4_026 | [JSON](results/MB4-026.json) |
| [MB4-027](../tasks/MB4-027.md) — Реализовать principal/revision и серверную authz facade | Документ проверен | /root/describe_mb4_027 | [JSON](results/MB4-027.json) |
| [MB4-028](../tasks/MB4-028.md) — Реализовать группы пользователей/каналов и send policy | Документ проверен | /root/describe_mb4_028 | [JSON](results/MB4-028.json) |
| [MB4-029](../tasks/MB4-029.md) — Реализовать revoke/suspend fences HTTP/jobs/streams/media | Документ проверен | /root/describe_mb4_029 | [JSON](results/MB4-029.json) |
| [MB4-030](../tasks/MB4-030.md) — Реализовать tenant scoping инфраструктурных ресурсов | Документ проверен | /root/describe_mb4_030 | [JSON](results/MB4-030.json) |
| [MB4-031](../tasks/MB4-031.md) — Проверить изоляцию tenant и ролей доменного доступа | Документ проверен | /root/describe_mb4_031 | [JSON](results/MB4-031.json) |
| [MB4-032](../tasks/MB4-032.md) — Реализовать tenant admin/settings audit API | Документ проверен | /root/describe_mb4_032 | [JSON](results/MB4-032.json) |
| [MB4-033](../tasks/MB4-033.md) — Перенести контакты, identities и поиск | Документ проверен | /root/describe_mb4_033 | [JSON](results/MB4-033.json) |
| [MB4-034](../tasks/MB4-034.md) — Перенести subject/conversation projection и очередь | Документ проверен | /root/describe_mb4_034 | [JSON](results/MB4-034.json) |
| [MB4-035](../tasks/MB4-035.md) — Перенести start/claim/finish session state machine | Документ проверен | /root/describe_mb4_035 | [JSON](results/MB4-035.json) |
| [MB4-036](../tasks/MB4-036.md) — Перенести transfer и подтверждение исходящего канала | Документ проверен | /root/describe_mb4_036 | [JSON](results/MB4-036.json) |
| [MB4-037](../tasks/MB4-037.md) — Перенести bind/rebind и разрешение конфликтов | Документ проверен | /root/describe_mb4_037 | [JSON](results/MB4-037.json) |
| [MB4-038](../tasks/MB4-038.md) — Перенести history timeline и access-aware pagination | Документ проверен | /root/describe_mb4_038 | [JSON](results/MB4-038.json) |
| [MB4-039](../tasks/MB4-039.md) — Перенести read/unread и receipts projection | Документ проверен | /root/describe_mb4_039 | [JSON](results/MB4-039.json) |
| [MB4-040](../tasks/MB4-040.md) — Перенести исходящую command и idempotency ledger | Документ проверен | /root/describe_mb4_040 | [JSON](results/MB4-040.json) |
| [MB4-041](../tasks/MB4-041.md) — Перенести retry/unknown/reconciliation сообщения | Документ проверен | /root/describe_mb4_041 | [JSON](results/MB4-041.json) |
| [MB4-042](../tasks/MB4-042.md) — Перенести archive/purge/delete/resume диалога | Документ проверен | /root/describe_mb4_042 | [JSON](results/MB4-042.json) |
| [MB4-043](../tasks/MB4-043.md) — Проверить concurrency и исторические ACL домена | Документ проверен | /root/describe_mb4_043 | [JSON](results/MB4-043.json) |
| [MB4-044](../tasks/MB4-044.md) — Реализовать provider adapter и capability контракты | Документ проверен | /root/describe_mb4_044 | [JSON](results/MB4-044.json) |
| [MB4-045](../tasks/MB4-045.md) — Перенести account CRUD/config version и lifecycle | Документ проверен | /root/describe_mb4_045 | [JSON](results/MB4-045.json) |
| [MB4-046](../tasks/MB4-046.md) — Перенести provider auth/secrets/session state storage | Документ проверен | /root/describe_mb4_046 | [JSON](results/MB4-046.json) |
| [MB4-047](../tasks/MB4-047.md) — Реализовать durable outbound outbox и worker claims | Документ проверен | /root/describe_mb4_047 | [JSON](results/MB4-047.json) |
| [MB4-048](../tasks/MB4-048.md) — Реализовать inbound persist-before-ACK/dedup/cursor | Документ проверен | /root/describe_mb4_048 | [JSON](results/MB4-048.json) |
| [MB4-049](../tasks/MB4-049.md) — Перенести WhatsApp connector core и ограничения | Документ проверен | /root/describe_mb4_049 | [JSON](results/MB4-049.json) |
| [MB4-050](../tasks/MB4-050.md) — Перенести Telegram connector core и credentials config | Документ проверен | /root/describe_mb4_050 | [JSON](results/MB4-050.json) |
| [MB4-051](../tasks/MB4-051.md) — Перенести MAX connector core и limitations | Документ проверен | /root/describe_mb4_051 | [JSON](results/MB4-051.json) |
| [MB4-052](../tasks/MB4-052.md) — Перенести connector configuration/logs/health | Документ проверен | /root/describe_mb4_052 | [JSON](results/MB4-052.json) |
| [MB4-053](../tasks/MB4-053.md) — Реализовать realtime events/reconnect/reauth adapter | Документ проверен | /root/describe_mb4_053 | [JSON](results/MB4-053.json) |
| [MB4-054](../tasks/MB4-054.md) — Перенести contact/conversation resolve и new talk | Документ проверен | /root/describe_mb4_054 | [JSON](results/MB4-054.json) |
| [MB4-055](../tasks/MB4-055.md) — Перенести proxy/network/account connection policies | Документ проверен | /root/describe_mb4_055 | [JSON](results/MB4-055.json) |
| [MB4-056](../tasks/MB4-056.md) — Проверить provider state/outbox/ACK fault recovery | Документ проверен | /root/describe_mb4_056 | [JSON](results/MB4-056.json) |
| [MB4-057](../tasks/MB4-057.md) — Проверить полную направленную capability matrix | Документ проверен | /root/describe_mb4_057 | [JSON](results/MB4-057.json) |
| [MB4-058](../tasks/MB4-058.md) — Перенести attachment upload/storage/authorization | Документ проверен | /root/describe_mb4_058 | [JSON](results/MB4-058.json) |
| [MB4-059](../tasks/MB4-059.md) — Перенести private download/range и media viewer | Документ проверен | /root/describe_mb4_059 | [JSON](results/MB4-059.json) |
| [MB4-060](../tasks/MB4-060.md) — Перенести voice record/preview/send lifecycle | Документ проверен | /root/describe_mb4_060 | [JSON](results/MB4-060.json) |
| [MB4-061](../tasks/MB4-061.md) — Перенести stories/avatar incoming rich content | Документ проверен | /root/describe_mb4_061 | [JSON](results/MB4-061.json) |
| [MB4-062](../tasks/MB4-062.md) — Перенести community/group/channel hierarchy | Документ проверен | /root/describe_mb4_062 | [JSON](results/MB4-062.json) |
| [MB4-063](../tasks/MB4-063.md) — Перенести call control/ownership/lease state machine | Документ проверен | /root/describe_mb4_063 | [JSON](results/MB4-063.json) |
| [MB4-064](../tasks/MB4-064.md) — Перенести call media tickets и transport adapters | Документ проверен | /root/describe_mb4_064 | [JSON](results/MB4-064.json) |
| [MB4-065](../tasks/MB4-065.md) — Перенести call events/history и provider call parity | Документ проверен | /root/describe_mb4_065 | [JSON](results/MB4-065.json) |
| [MB4-066](../tasks/MB4-066.md) — Проверить advanced/media/calls негативную матрицу | Документ проверен | /root/describe_mb4_066 | [JSON](results/MB4-066.json) |
| [MB4-067](../tasks/MB4-067.md) — Создать UI primitives/theme и доступный layout | Документ проверен | /root/describe_mb4_067 | [JSON](results/MB4-067.json) |
| [MB4-068](../tasks/MB4-068.md) — Создать local login/logout и workspace navigation UI | Документ проверен | /root/describe_mb4_068 | [JSON](results/MB4-068.json) |
| [MB4-069](../tasks/MB4-069.md) — Создать platform provisioning и client admin UI | Документ проверен | /root/describe_mb4_069 | [JSON](results/MB4-069.json) |
| [MB4-070](../tasks/MB4-070.md) — Создать inbox/queue/search/filter UI | Документ проверен | /root/describe_mb4_070 | [JSON](results/MB4-070.json) |
| [MB4-071](../tasks/MB4-071.md) — Создать contacts/details/resolve/bind UI | Документ проверен | /root/describe_mb4_071 | [JSON](results/MB4-071.json) |
| [MB4-072](../tasks/MB4-072.md) — Создать session/transfer/archive/delete controls UI | Документ проверен | /root/describe_mb4_072 | [JSON](results/MB4-072.json) |
| [MB4-073](../tasks/MB4-073.md) — Создать timeline/unread/history/receipts UI | Документ проверен | /root/describe_mb4_073 | [JSON](results/MB4-073.json) |
| [MB4-074](../tasks/MB4-074.md) — Создать composer/drafts/emoji/retry UI | Документ проверен | /root/describe_mb4_074 | [JSON](results/MB4-074.json) |
| [MB4-075](../tasks/MB4-075.md) — Создать attachments/voice/media viewer UI | Документ проверен | /root/describe_mb4_075 | [JSON](results/MB4-075.json) |
| [MB4-076](../tasks/MB4-076.md) — Создать community/story/avatar UI | Документ проверен | /root/describe_mb4_076 | [JSON](results/MB4-076.json) |
| [MB4-077](../tasks/MB4-077.md) — Создать call console и mic lifecycle UI | Документ проверен | /root/describe_mb4_077 | [JSON](results/MB4-077.json) |
| [MB4-078](../tasks/MB4-078.md) — Создать account auth/config/diagnostics UI | Документ проверен | /root/describe_mb4_078 | [JSON](results/MB4-078.json) |
| [MB4-079](../tasks/MB4-079.md) — Создать freshness/revoke/error recovery UI | Документ проверен | /root/describe_mb4_079 | [JSON](results/MB4-079.json) |
| [MB4-080](../tasks/MB4-080.md) — Проверить UI parity/keyboard/mobile матрицу | Документ проверен | /root/describe_mb4_080 | [JSON](results/MB4-080.json) |
| [MB4-081](../tasks/MB4-081.md) — Перенести integration CRUD/key rotation/mapping API | Документ проверен | /root/describe_mb4_081 | [JSON](results/MB4-081.json) |
| [MB4-082](../tasks/MB4-082.md) — Реализовать full-cabinet SSO launch/exchange/revoke API | Документ проверен | /root/describe_mb4_082 | [JSON](results/MB4-082.json) |
| [MB4-083](../tasks/MB4-083.md) — Перенести dialog launch/exchange/scope/snapshot API | Документ проверен | /root/describe_mb4_083 | [JSON](results/MB4-083.json) |
| [MB4-084](../tasks/MB4-084.md) — Реализовать gateway origins/CSP/private route boundary | Документ проверен | /root/describe_mb4_084 | [JSON](results/MB4-084.json) |
| [MB4-085](../tasks/MB4-085.md) — Создать полный workspace iframe UI | Документ проверен | /root/describe_mb4_085 | [JSON](results/MB4-085.json) |
| [MB4-086](../tasks/MB4-086.md) — Перенести scoped dialog iframe UI со всеми действиями | Документ проверен | /root/describe_mb4_086 | [JSON](results/MB4-086.json) |
| [MB4-087](../tasks/MB4-087.md) — Поставить SDK/API versioning и reference integrations | Документ проверен | /root/describe_mb4_087 | [JSON](results/MB4-087.json) |
| [MB4-088](../tasks/MB4-088.md) — Создать integration setup/mappings/SSO UI | Документ проверен | /root/describe_mb4_088 | [JSON](results/MB4-088.json) |
| [MB4-089](../tasks/MB4-089.md) — Проверить SDK/SSO/full+dialog iframe security matrix | Документ проверен | /root/describe_mb4_089 | [JSON](results/MB4-089.json) |
| [MB4-090](../tasks/MB4-090.md) — Подготовить полный source→target mapping и inventory | Документ проверен | /root/describe_mb4_090 | [JSON](results/MB4-090.json) |
| [MB4-091](../tasks/MB4-091.md) — Подготовить snapshot/preflight/backup validation tools | Документ проверен | /root/describe_mb4_091 | [JSON](results/MB4-091.json) |
| [MB4-092](../tasks/MB4-092.md) — Реализовать resumable fixture import и reconciliation | Документ проверен | /root/describe_mb4_092 | [JSON](results/MB4-092.json) |
| [MB4-093](../tasks/MB4-093.md) — Репетировать миграцию всех tenant/provider данных | Документ проверен | /root/describe_mb4_093 | [JSON](results/MB4-093.json) |
| [MB4-094](../tasks/MB4-094.md) — Репетировать rollback после новых V4 записей | Документ проверен | /root/describe_mb4_094 | [JSON](results/MB4-094.json) |
| [MB4-095](../tasks/MB4-095.md) — Подготовить cutover runbook и явный authorization gate | Документ проверен | /root/describe_mb4_095 | [JSON](results/MB4-095.json) |
| [MB4-096](../tasks/MB4-096.md) — Провести независимый security/privacy review | Документ проверен | /root/describe_mb4_096 | [JSON](results/MB4-096.json) |
| [MB4-097](../tasks/MB4-097.md) — Проверить NFR/reliability/operations и restore budgets | Документ проверен | /root/describe_mb4_097 | [JSON](results/MB4-097.json) |
| [MB4-098](../tasks/MB4-098.md) — Свести полный V3→V4 acceptance traceability matrix | Документ проверен | /root/describe_mb4_098 | [JSON](results/MB4-098.json) |
| [MB4-099](../tasks/MB4-099.md) — Подготовить release bundle и запросить разрешение cutover | Документ проверен | /root/describe_mb4_099 | [JSON](results/MB4-099.json) |
| [MB4-100](../tasks/MB4-100.md) — Выполнить отдельно разрешённый cutover и наблюдение | Документ проверен | /root/describe_mb4_100 | [JSON](results/MB4-100.json) |
| [MB4-101](../tasks/MB4-101.md) — Перенести privileged maintenance/repair и адресную очистку | Документ проверен | /root/describe_mb4_101 | [JSON](results/MB4-101.json) |
| [MB4-102](../tasks/MB4-102.md) — Упаковать provider native runtimes и runtime controller | Документ проверен | /root/describe_mb4_102 | [JSON](results/MB4-102.json) |
| [MB4-103](../tasks/MB4-103.md) — Провести отдельно разрешённую live канальную приёмку | Документ проверен | /root/describe_mb4_103 | [JSON](results/MB4-103.json) |

**Завершено: 103/103.** [Итоговая фиксация](completion.json).
