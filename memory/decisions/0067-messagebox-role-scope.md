# 0067. MessageBox D02 — роли, организация и dialog scope

- DecisionId: D02
- TaskId: MB4-004
- Revision: MB4-004-r4
- Status: Accepted — delegated technical acceptance
- Date: 2026-11-09
- Decision maker: supervisor /root, 2026-11-09, delegated technical acceptance после чтения подготовленного ADR r3; исполнитель MB4-004 подготовил и зафиксировал решение.
- Owner revision approval: отсутствует; прямое утверждение владельцем этой ревизии не заявляется.
- Supersedes: —; исторические предложения ТЗ уточняются только в области D02.
- Evidence: [матрица и сценарии](../plans/0067-messagebox-v4/decision-records/role-scope.md).
- Authority: [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md). Исторический planning-only запрет заменён поручением разработки; внешние/live/cutover разрешения этим не выдаются.

## Context

Владелец подтвердил изолированные кабинеты одной платформы, дополнительных сотрудников, видимость по роли и организации, SDK/API и iframe. Это owner facts из [requirements](../plans/0067-messagebox-v4/requirements-confirmed.md); конкретные cardinality, owner grant и role matrix являются техническим выбором.

Статические аудиты V3 @ c5148946340d06c9549ea3a539daab723c88fad5 показывают company-local admin, manager/supervisor с group-filtered текущим и историческим ACL, отдельные send policy, рабочую ответственность и dialog bearer. Supervisor не получает глобальную историю по устаревшему README. Current subject group не заменяет historical session/message group. V3 не содержит готового platform owner/multi-membership lifecycle.

[Задание](../plans/0067-messagebox-v4/tasks/MB4-004.md) охватывает FR-003/011/016/021, INT-002/004 и TARGET-007. Здесь принимается политика; endpoint DTO, locks, таблицы и продуктовые проверки принадлежат потребителям.

## Exact dependency inputs

| Непосредственный вход | Артефакты | Положение этой ревизии |
|---|---|---|
| MB4-002 / D12 | memory/decisions/0067-messagebox-parity-decisions.md; memory/plans/0067-messagebox-v4/decision-records/parity-decisions.md | Потреблены Accepted D12-r4 ADR/evidence/result. PAR-001–012 и ACL-001–015 сохранены; exact hashes ниже и в report. Исторический pending сохранён в r3 revisionHistory. |
| MB4-003 / D01 technical | memory/decisions/0067-messagebox-tenant-isolation-design.md; memory/plans/0067-messagebox-v4/decision-records/tenant-isolation-design.md | Потреблены Accepted D01-r2 ADR/evidence/result: server-derived tenant, scoped repositories + mandatory RLS, independent non-DB fences. Все три exact hashes совпали. |

MB4-001 транзитивен: отдельное ребро DAG не добавляется. D11-r3 consumed через оба финальных входа: preserve in-place, archive=[], named minimal delta; source c5148946340d06c9549ea3a539daab723c88fad5, target 5d2f32ef0ca42d7582840528a91cba08a749be0f и owner-dirty/deleted history сохраняются. Это upstream measurements, не самостоятельное повторное измерение MB4-004. Hash прочитанных требований/аудитов и текущих выходов записан в [отчёте](../plans/0067-messagebox-v4/execution-run/results/MB4-004.json). Перепроверка неизменности upstream обязательна при финализации.

## Decision

Все пункты ниже приняты supervisor /root в рамках delegated technical mandate. Финальные D12-r4 и D01-r2 потреблены и побайтово совпали с handoff; собственная продуктовая реализация не входит в эту документную приёмку.

1. **Организация = workspace = tenant, 1:1.** Один immutable tenant ID задаёт границу. Внутри кабинета нет вторых организаций, отдельной schema-per-user или установки продукта на каждого сотрудника. Указанный в пути tenant ID только сравнивается с уже аутентифицированным контекстом.

2. **Локальная identity.** Пользователь принадлежит одному tenant и имеет одну локальную membership. Email uniqueness — tenant + normalized email; конкретная нормализация закрепляется D03. Один человек в A и B имеет две отдельные учётные записи; одинаковый email не объединяет записи. Global identity и multi-membership switch не добавляются. Межкабинетное перемещение учётки не является update: нужен отдельно назначенный доступ в другом tenant и новый login/launch. Контакт переписки не login principal.

3. **Раздельные control/data plane.** Platform principal может provision/suspend/resume кабинет и первоначально назначить его owner в атомарном provisioning. Это не tenant membership и не право читать сообщения, историю, media, search, calls, credentials или tenant audit content. Для существующего кабинета platform lifecycle не служит произвольным owner impersonation/reassignment. Break-glass/recovery за пределами D02; самостоятельное назначение platform прав из tenant API всегда deny.

4. **Локальные роли сохраняются:** manager, supervisor, tenant_admin (legacy admin). Tenant_admin сохраняет V3 admin действия только своего tenant. Supervisor сохраняет фактический V3 group/history ACL manager; его отдельные подтверждённые operation gates не заменяются admin. Полный каталог действий находится в evidence. Никакая роль не обходит active flags, tenant, session/send policy или launch scope.

5. **Owner — отдельный grant на tenant_admin membership.** Grant добавляет управление владельцами и защиту управляемого доступа, не новый content bypass. Owner не равен responsible operator и не auth session owner. Эффективная локальная роль owner обязана оставаться tenant_admin; её понижение возможно только вместе с безопасным снятием owner grant. В одном tenant разрешено несколько явно назначенных owners, минимум один eligible owner.

6. **Eligible owner:** enabled tenant-local user + enabled tenant_admin membership + active owner grant + usable local password credential. Существующая auth session или действующий внешний JWT не требуются: обычный logout не лишает структурного доступа. Внешняя интеграция не может быть единственным способом восстановления owner login. Suspend кабинета прекращает tenant data actions, но сохраняет эту структуру owner, чтобы resume не создал orphan workspace.

7. **Owner grants:** первоначальный grant создаётся вместе с workspace по одному provisioning intent; далее owner своего tenant может назначить другого существующего enabled tenant_admin или атомарно повысить локального пользователя и выдать grant. Снятие/disable/demotion/изменение credentials или membership не может оставить ноль eligible owners. Non-owner tenant_admin сохраняет управление обычными сотрудниками, но не выдаёт/снимает owner grant и не меняет authority/credential/enabled поля owner. Собственный logout owner допустим. Последний owner передаёт доступ атомарным замещением, не последовательностью revoke-then-create.

8. **Назначение ограничено authority.** Owner/tenant_admin создаёт и редактирует локальных manager/supervisor/tenant_admin, группы и send policy по V3, с password ≥12 и optimistic config version. Tenant admin назначает лишь существующие tenant-local группы/каналы; произвольные group/account IDs не доверяются. Manager/supervisor не управляют сотрудниками или интеграционными правами. Update-email/delete-user/invite/self-service reset не объявляются V3 и не добавляются.

9. **Legacy mapping:** каждая legacy company получает собственный tenant; admin → tenant_admin, supervisor → supervisor, manager → manager. Enabled/group assignments/send policy/history snapshots сохраняются. Admin никогда автоматически не становится platform admin или owner. Для каждого импортируемого tenant требуется явный owner selection manifest: существующий local admin либо явно подготовленный tenant-local admin. Отсутствующий/невалидный owner selection блокирует активацию конкретного tenant, не расширяет права по догадке. Реальные личности и credentials назначаются в D07/import, здесь не выдумываются.

10. **Authorization — пересечение.** Active tenant/user/membership, valid credential/session and revisions, role operation, all resource tenant associations, current subject ACL, applicable historical ACL, working-session/assignment/generation/send policy и launch purpose/scope должны разрешать действие одновременно. N/A допускается только с причиной для действительно отсутствующего ресурса/эффекта. Непроверенный predicate не означает allow. Внешние JWT/browser role/groups/tenant не назначают authority.

11. **История и отправка.** Открытие диалога не claim. Старый author/responsible owner не получает history навсегда; применяется текущее membership и сохранённая группа исторической сессии/сообщения. Empty selected не превращается в inherit. Transfer не открывает старую группу истории, закрывает прежнюю responsibility и меняет assignment; reply exception ограничен конкретным subject/account и не открывает account admin/detail. Перед первым send/call после transfer требуется явное подтверждение актуальных assignment_version + account_id. Start/takeover/resume и transfer доступны всем трём локальным ролям при точных V3 predicates; transfer не требует ownership и допускает любую валидную группу своего tenant, включая не назначенную actor. Close требует собственной active responsibility. Initial bind не owner-only; rebind из contact/cross-group требует admin. Responsibility.group_id и уже non-NULL history_group_id неизменны; первоначальное NULL→group при claim/transfer/bind сохраняется как V3 правило. Конкретные source refs и NULL-history исключение записаны в evidence и сверены с финальным D12.

12. **Integration scope не повышает права.** Cabinet и full iframe используют одинаковый tenant role/ACL. Full iframe имеет отдельное purpose и allowlist; dialog bearer разрешает только свой subject и связанные ресурсы/разрешённые scope transitions. Dialog bearer + admin cookie остаётся dialog principal, без fallback и global realtime. Bind/community scope заменяется авторитетным snapshot с новой revision, не объединяется со старым. Управление локальными интеграциями/owner grants из dialog scope запрещено.

13. **Legacy connector configuration:** выбирается tenant-specific binding к platform-approved connector endpoint/profile. Tenant_admin/owner управляет своим binding, permitted accounts и tenant-owned настройками; не меняет shared endpoint, service token, tunnel, чужой registry или другие tenant bindings. Legacy общая настройка переносится в platform profile с явным company→binding mapping; при одной старой company она получает эквивалентный binding. Произвольный URL не проходит как tenant choice; compatibility endpoint должен принимать только разрешённый tenant-specific target и сохранять эквивалентные локальные действия. Эта граница согласуется с D01/D09, а точный DTO/allowlist/SSRF policy остаётся соответствующим implementation milestone.

14. **Revoke и in-flight:** protected read/command имеет определённую точку принятия относительно изменения authority. Если revoke/change победил до неё — deny без чтения/commit/side effect; если операция линейризовалась раньше — уже принятый результат не отменяется задним числом. Для отложенного worker/provider effect требуется новое решение непосредственно перед dispatch; permission snapshot enqueue недостаточен. Media/streams/calls повторно проверяются после await и на следующих запросах/Range/refresh; уже переданные байты неотзываемы. UI очищает draft/blob/mic/context и отвергает поздние ответы старой epoch. Механизм cross-module locks/transactions — D13; lease/transport deadlines — D03/D05. Без доказательства этих fences реализация не принимается.

## Alternatives considered

| Вариант | Решение и причина |
|---|---|
| Несколько организаций в workspace | Отклонён для текущего scope: новая модель не требуется owner facts; расширила бы ACL и provisioning. |
| Global identity + несколько memberships + switch | Отклонён: V3 этого не доказывает, у владельца нет такого дополнительного сценария; локальные учётки предотвращают неявное объединение. |
| Owner как новая самостоятельная role enum | Не выбран: отдельный grant сохраняет V3 три локальные роли и позволяет ограничить owner administration без неоднозначности content permissions. |
| Ровно один owner | Не выбран: требует атомарного переназначения при каждом переходе и не помогает безопасной совместной работе; несколько явных grants допускаются с тем же last-owner fence. |
| Все legacy admins → owners/platform admins | Отклонён как недоказанное повышение полномочий. |
| Supervisor видит всё | Отклонён: противоречит фактическим group-filtered SQL и безопасному parity. |
| Tenant admin меняет глобальный connector endpoint | Отклонён: влияет на чужие кабинеты. Tenant-specific approved binding сохраняет локальную настройку. |
| Один HTTP guard / cached permission навсегда | Отклонён: revoke races, worker/media и replay обходят такой guard. |

## Consequences and handoff

- Один tenant в каждой auth context упрощает доказуемую изоляцию; человек с несколькими кабинетами повторно входит в разные локальные учётки. Login требует tenant resolution; global email lookup запрещён.
- Owner grant расширяет только управление owners; требует атомарной cardinality-проверки, совместимой с role/credential edits и provisioning retry.
- Выбор owner для реального legacy tenant остаётся обязательным migration input. Это операционное назначение, не незавершённость схемы политики.
- Сохраняются schema-per-module и facades: access выдаёт server-derived context, owning repository ограничивает tenant + scope. Чужие tables/joins запрещены. D02 не назначает schema owner и не утверждает RLS/lock implementation.

| Потребитель | Контракт D02 / оставшийся gate |
|---|---|
| MB4-005 | Tenant-local identity, explicit tenant login, existing-user mapping, purpose isolation; D03 выбирает federation/logout/renewal. |
| MB4-007 | Revisions и reauthorization для events/binary/media/calls; D05 выбирает transport/leases. |
| MB4-010 | Company→tenant и roles/grants/history mapping; D07 выбирает реальные owner inputs и cutover/rollback. |
| MB4-013 | Семантическая linearization граница и last-owner concurrency; D13 фиксирует module ownership и atomic mechanism. |
| MB4-023 | Platform provisioning, initial owner, suspend/resume без content access. |
| MB4-025 | Local user/group/send-policy editing, owner grants/protection, stale config version. |
| MB4-027 | Полная conjunction/matrix, safe denial, denial across all surfaces. |

## Acceptance and limitations

D02 accepted как документная техническая политика; outcome completed_with_limitations. Supervisor /root явно принял tenant-local 1:1, owner grant/last-owner fence, platform/data separation, exact V3 ACL-001–015, selected-empty deny и scoped integration. Его условие exact D12-r4 fulfilled: оба финальных upstream комплекта проверены. Это основано на фактическом сообщении принятия, не выводится из структурного PASS; отдельная owner signature не получена, не выдумывается и не становится повторным gate.

Текущая работа — документы и синтетические разборы, без runtime/product PASS. MB4-015/021 создают Docker/Make/harness для будущих продуктовых проверок. Source read-only; live/cutover/real migration не выполнялись. Playbook v3/v3.1 в target отсутствует. Все действия выполнены через direct SSH на vladimir-CompName, cwd /home/vladimir/Documents/MessageBoxV4+.

## Final acceptance provenance and dependency pins

- Рассмотренный supervisor ADR: MB4-004-r3 SHA256 433be45df94686d711d6a868c28f72c44e2c0c7201604b03f95b4e87f56f99e0. Review-ready matrix SHA256 2f7dcb8718aef3b3f3e59dddea9172be3b5958e69cc7a4efcfbf95e47046e83d передана вместе; отдельное утверждение о полном её чтении supervisor не добавляется.
- Source: /root → /root/implement_mb4_004, same-task message 2026-11-09. Supervisor принимает перечисленную техническую policy, требует final exact MB4-002 D12-r4. Transport message ID недоступен.
- MB4-004-r4 фиксирует fulfilled dependency condition и acceptance; уточняет уже выбранное сохранение V3: NULL→group initial assignment, admin claimGroups только из account groups conversations subject, case-insensitive API search. Новых полномочий/исключений не вводит.
- Полные рассмотренные r3 bytes и оба SHA сохранены в revisionHistory execution result. Чтение supervisor ещё не созданной r4 не заявляется.
- Hash r4 ADR/evidence и exact checks — в execution result; downstream получает r4, не историческое pending.

| Final upstream artifact | Revision | SHA256 verified |
|---|---|---|
| prog/memory/decisions/0067-messagebox-parity-decisions.md | D12-r4 | 9b67c342b46007ae5f0bc0a2eb5b1c709bea3fba87192dd2bf0fbc1afbbe5b08 |
| prog/memory/plans/0067-messagebox-v4/decision-records/parity-decisions.md | D12-r4 | 504c8548134572f5359bfa251125f19ddd29296c48b8d01f12b1f8596909a91a |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-002.json | D12-r4 | b5b8ba7ddfca045bb4cde21e33d63402a575aed18e606086c66821d21d6afa1a |
| prog/memory/decisions/0067-messagebox-tenant-isolation-design.md | D01-r2 | 49072160d7b98619e37627b81dba8a28a9617501f7d4fcb2e2bdfce7dee1a110 |
| prog/memory/plans/0067-messagebox-v4/decision-records/tenant-isolation-design.md | D01-r2 | 4ee9405e985d3f2d27a4fb291763f06aa26296f924cf5d3332831a6bfe644753 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-003.json | D01-r2 | 398a02cc5ea3abde3fbe3f29b5984e9c3cf217faee214f3a048ca6300a226d2d |
