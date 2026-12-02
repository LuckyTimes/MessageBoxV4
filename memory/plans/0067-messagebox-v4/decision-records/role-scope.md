# D02 — role/scope decision evidence

- DecisionId: D02
- TaskId: MB4-004
- Revision: MB4-004-r4
- Status: Accepted — delegated technical acceptance
- Date: 2026-11-09
- Canonical ADR: [0067-messagebox-role-scope](../../../decisions/0067-messagebox-role-scope.md).
- Decision authority: explicit delegated technical acceptance by supervisor /root after executor MB4-004 proposal under [execution brief](../execution-run/brief.md); owner approval of this revision is not asserted.
- Product verification: NOT RUN. Ни одна строка ниже не означает runtime PASS.
- Document verification: structural review/checks recorded in [MB4-004 report](../execution-run/results/MB4-004.json); document acceptance complete after exact finalized MB4-002/003; runtime proof remains separate.

## Evidence classes and input boundary

| Класс | Содержание |
|---|---|
| Owner facts | Изолированные кабинеты одной платформы; дополнительные доступы; SDK/API/SSO и iframe; видимость по организации и роли. [Requirements](../requirements-confirmed.md) §§3–7. |
| Observed V3 | [INT-002/004](../audit/04-integration-security.md), [BE-001–040](../audit/02-backend.md): company-local права, role/group/history/ownership/send gates и scoped embed. Статический audit @ c5148946340d06c9549ea3a539daab723c88fad5. |
| Delegated selection | 1:1 tenant/organization, tenant-local identity + one membership, owner grant above tenant_admin, ≥1 eligible owner, explicit legacy owner mapping, tenant-specific approved connector binding. Координатор поддержал выбор 2026-11-09, а не сообщил прямое owner утверждение этой ревизии. |
| Final exact dependency | Accepted D12-r4 MB4-002 и D01-r2 MB4-003: ADR/evidence/result прочитаны и SHA проверены. Direct-source ACL facts привязаны к final D12 ACL-001–015; exact pins в ADR и report. |
| Downstream implementation | D03 identity protocol; D05 transport/leases; D07 real mapping/cutover; D13 locks/transactions/module ownership; MB4-015/021 product harness. Их проверки здесь не подменяются. |

Точечные source refs ниже относятся к read-only /home/vladimir/Documents/MessageBox/worktrees/v3 @ c5148946340d06c9549ea3a539daab723c88fad5: Store.php/Groups.php/DialogDeletion.php/Calls.php/Api.php — solutions/messagebox/service/src/; SQL005 — solutions/messagebox/service/migrations/005.sql. Сам MB4-004 повторно source не открывал; exact facts получены из финального D12-r4 evidence исполнителя MB4-002, выполнившего direct-source сверку. Его дополнительное пояснение claimGroups (Groups.php:47–48; SQL005:42) конкретизирует ACL-005 без изменения правила.

Непосредственные dependency paths и статус указаны в ADR. Hash каждого прочитанного базового документа фиксируется в report. Shared tasks.json/plan/status/specification/architecture не редактировались.

## Terms

- P — platform principal, отдельно от tenant user; не получает tenant content от platform role.
- A — tenant_admin; W — A с active owner grant; S — supervisor; M — manager.
- responsible owner — текущий оператор рабочей responsibility session, не W.
- auth session — проверенный login/embed контекст; не responsibility session.
- current group — текущее назначение subject; history group — snapshot session.group_id или message.history_group_id по V3, не автор сообщения.
- launch scope — cabinet, full iframe либо single-dialog iframe; отсутствие integration не отменяет tenant ACL.
- eligible owner — enabled local identity + enabled A membership + owner grant + usable local password; auth session может отсутствовать.
- ALLOW ниже всегда условен всеми названными predicates; любой false/unknown даёт DENY. N/A означает отсутствие измерения, а не обход.

## Common predicates

| Код | Проверка | Где N/A допустимо |
|---|---|---|
| B | Active tenant, enabled user/membership, valid server-derived credential/session, current authority revisions. | Platform lifecycle использует отдельный P context; active target не требуется для resume. |
| T | Все path/body/query/nested/cursor/resource IDs связаны с одним tenant и правильными subject/conversation/account/session. | До provisioning нового tenant используется platform intent; после создания T обязателен. |
| L | Purpose + method/action + subject/resource allowlist + current integration/mapping/scope revisions. Browser claims не authority; cookie fallback отсутствует. | Standalone cabinet не требует integration revision, но имеет собственный valid auth context. |
| G | A/W: admin branch только своего tenant. S/M: при current_group_id != NULL требуется текущее membership этой группы; при NULL требуется conversation account_group ∩ user_group != ∅. Это current subject ACL, не sendAllowed. SQL005:39. | Admin user/group/platform operation без subject. |
| H | При session_id != NULL проверяется responsibility.group_id; иначе message.history_group_id. A/W имеют company-local admin branch. Для S/M без session допускается group access ИЛИ history_group_id=NULL AND current_group_id=NULL, только при уже выполненном G. Author/старое ownership не bypass. SQL005:45. | Действие не читает/изменяет historical facts; message-less resource имеет собственный owning ACL. |
| O | Требуемый active responsibility owner = actor и допустимая login/call session binding. W/A не обходят O при send/readmark/close. | Read-only list/detail/history; операции с собственным специальным role gate. |
| V | Актуальные expected subject/config/assignment/generation/scope versions, связанные ресурсы и lifecycle state. Не один общий updated_at. | Простое чтение без command CAS всё равно сверяет access/scope revision и ресурс. |
| C | Connected/enabled/nondeleted account и directional provider capability; unavailable/unknown не true. | Действие не использует provider/account. |
| Q | Base account eligibility: admin branch либо account/user group intersection; subject-specific transfer reply exception может разрешить исходный account только этого subject. Затем final selected filter обязателен для всех ролей и exception: selected=[] всегда deny; inherit не задаёт selected subset. Account tenant/association и C отдельно обязательны. Groups.php:54–59. | Read-only действия без отправки/call start; отдельно проверяется account read context. |
| F | Authority fence в момент read/commit/dispatch + повторная проверка после await и на continuation. | Нельзя пометить N/A для protected операции. |
| Rop | Подтверждённый role-operation gate конкретного V3 действия. Неизвестный gate блокирует acceptance, не разрешает действие. | Только явно platform/new owner actions имеют новое выбранное правило. |

Историческая неизменность имеет точную границу ACL-003/D12: responsibility.group_id не изменяется UPDATE; уже non-NULL message.history_group_id нельзя заменить/обнулить. Первоначальное NULL→group при claim/transfer/bind допустимо и сохраняется. Existing session_id не переприсваивается; это не разрешение переклассифицировать ранее установленную историю.

Формула tenant content: B ∧ T ∧ L ∧ Rop ∧ G ∧ H(if applicable) ∧ O(if applicable) ∧ V ∧ C(if applicable) ∧ Q(if applicable) ∧ F.
Сначала фильтрация допустимых фактов, затем counts/preview/search/sort. Из скрытого сообщения нельзя получить даже сортировочный сигнал.

## Finite role/action matrix

Каждая строка расширяется на A/B, W/A/S/M, свои/чужие группы, own/non-own responsibility, current/history group, cabinet/full/dialog. Неприменимые измерения названы. P без отдельной локальной identity получает DENY во всех D-строках. Для W действует ровно A content policy, без новой ветки доступа.

| ID | Действие | W / A | S / M | Дополнительные predicates / source |
|---|---|---|---|---|
| D01 | list/detail, preview/count/sort, subject search | ALLOW при B,T,L,G,F | ALLOW при B,T,L,G,F | H фильтрует любые исторические projections; O,Q N/A. API case-insensitive substring по display_name+visible preview, UI local case-insensitive substring; не новая full-text history search. BE-004/005/010. |
| D02 | history/timeline/replay/read content | ALLOW при B,T,L,G,H,F | ALLOW при B,T,L,G,H,F | Current group AND historical group; cursor bound user/tenant/filter/access/scope/generation. O,Q N/A. BE-010/021. |
| D03 | send | ALLOW при O,V,C,Q | ALLOW при O,V,C,Q | Также B,T,L,G,F, собственные scoped attachments; H для цитируемых/используемых historical facts. Открытие не O. BE-014. |
| D04 | retry failed send | ALLOW при O,V,C,Q | ALLOW при O,V,C,Q | Оригинальная active responsibility; current owner; proven failed/by-key, исключение account_disconnected по V3. Unknown/новая session DENY; все D03 fences. BE-017. |
| D05 | start/claim responsibility | ALLOW при B,T,L,G,V,F | ALLOW при B,T,L,G,V,F | При чужой active session start даёт conflict; explicit takeover отдельное действие. Unassigned group_id обязателен из claimGroups: DISTINCT account groups conversations этого subject, доступные через mb_group_access; A/W допускают все такие same-tenant группы без membership, S/M — их пересечение со своим membership. Это не любые группы tenant. Groups.php:47–48; SQL005:42. Никакого admin-only/O/send-policy gate. Store.php:74–80; BE-011. |
| D06 | takeover чужой active responsibility | ALLOW при B,T,L,G,V,F | ALLOW при B,T,L,G,V,F | Явное takeover, не обычный start; закрывает old reason=takeover. Никакого admin-only/O gate, historical session IDs не переписываются. Store.php:74–80; BE-011. |
| D07 | end/close responsibility | ALLOW при O,V | ALLOW при O,V | B,T,L,G,F; закрыть чужую current session нельзя по одной admin роли. O обязателен. BE-011. |
| D08 | transfer group | ALLOW при B,T,L,G,V,F | ALLOW при B,T,L,G,V,F | O/admin gate отсутствует. Destination — любая существующая допустимая группа того же tenant, не обязательно actor membership; availableGroups(transfer=true) это отражает. Assignment CAS, закрытие current session, первоначальное NULL→history group по V3, send acknowledgement; actor может потерять G. Groups.php:11–18,76–83; BE-012. |
| D09 | bind initial/rebind | ALLOW при source+target ACL,V | Initial bind только разрешённая V3 same-group ветка; rebind из contact/cross-group DENY | B,T,L,F на оба subjects/conversation; admin не обходит T/L; history snapshots не переписывать; owner-only gate отсутствует. Compatible old active переносится; при target active либо иной группе old закрывается reason=binding. Store.php:182–185; BE-008. |
| D10 | archive/delete/purge | ALLOW при V и deletion snapshot | DENY | B,T,L,G,F; H проверяется для возвращаемой projection; специальное admin действие закрывает O, не требует actor быть O. Cancellation unknown/generation/tombstone правила сохраняются. BE-030. |
| D11 | explicit resume archived | ALLOW при B,T,L,G,V,F | ALLOW при B,T,L,G,V,F | Только action=start + resume_archived=true; generation меняется. Не admin-only; обычный start чужой active по D05 остаётся conflict. Старые uploads/read/call/commands не оживают. Store.php:75; BE-030. |
| D12 | readmark | ALLOW при O,V,G,H | ALLOW при O,V,G,H | B,T,L,F, полный batch 1–100; все IDs в active session; partial illegal batch без записей. Content read не readmark. BE-022/023. |
| D13 | media download/Range | ALLOW при G,H | ALLOW при G,H | B,T,L,F before bytes/continuation; либо собственный unattached upload + current subject ACL; foreign uploader DENY. O,Q N/A для authorized attached download. BE-025. |
| D14 | upload document/voice | ALLOW при O,V | ALLOW при O,V | B,T,L,G,F и current subject/generation; upload не отдельное право отправки, при send снова C,Q. BE-025/026. |
| D15 | avatar/story list/media | ALLOW при current context/capability | ALLOW при current context/capability | B,T,L,G,F, точный V3 account/author context, TTL/tombstone; provider fetch дополнительно проверяет свой capability/readiness, не вводит blanket sendAllowed/ownership. Повторная проверка после fetch. H N/A для самостоятельного live story/avatar, не для message attachments. BE-036/037. |
| D16 | calls listing/control/audio | Listing ALLOW при current ACL; commands по O/V/Q/binding | То же | B,T,L,G,F всегда; listing НЕ требует O/Q. Acquisition/control отдельно по таблице ниже; не превращать can_claim UI hint в authority. Calls.php:35–41,75–87,108–200; BE-038, INT-013. |
| D17 | call history | По D02 | По D02 | Historical service fact ACL, только фактически supported durable history; ownership старого caller не bypass. BE-039. |
| D18 | stream/events/subscription | Cabinet/full разрешённый per-user invalidation; dialog только scoped механизм | То же | B,T,L,G,F; reconnect/refresh/resume повторно проверяет authority; private payload не уходит в чужой channel. Dialog global realtime DENY. BE-034, INT-012. |
| D19 | community existing child/parent transition | ALLOW только current permitted context | То же | B,T,L,G,F на target; metadata не grant. Snapshot replace scope, без union. BE-035/040. |
| D20 | community refresh/create unknown child | ALLOW только admin gate + joined proof | DENY | B,T,L,G,V,C,F; неизвестный child не получает invented message/session. BE-035. |
| D21 | contacts create/list, resolve/start conversation | ALLOW при перечисленных predicates | ALLOW при перечисленных predicates | Contacts list B,T,L,G,F + name filter; create выбирает доступную группу (default first available, admin group bypass), без O/admin-only. Resolve/start: B,T,L,F + account tenant/baseSendAllowed + selected/inherit + connected/enabled + resolve/start capability; existing inaccessible target DENY G; responsibility не присваивается. Api.php:116,140; Store.php:30; BE-003/006. |

D05/D06/D08/D09/D11 и G/H/Q уточнены по direct-source сообщению исполнителя MB4-002 @ c5148946340d06c9549ea3a539daab723c88fad5. Они сверены с финальным D12-r4 evidence SHA504c8548134572f5359bfa251125f19ddd29296c48b8d01f12b1f8596909a91a и приняты supervisor. В D16 listing отделён от prepare/claim/start/answer/reject/hangup/lease; ниже сохранены exact V3 gates. Право смотреть call projection не означает право управлять чужим call.

| Calls sub-action | ALLOW rule для W/A/S/M | Не является разрешением |
|---|---|---|
| CALL-LIST | Valid auth, same-company connected/enabled account с хотя бы одним доступным conversation; затем direct kind + actual dialog ACL + exact embed scope. Calls.php:75–87,112–145. | O и Q не фильтры listing. Read permission не control. |
| CALL-VIEW | В разрешённой projection can_claim = operator отсутствует AND sendAllowed; mine = exact user/auth_session/auth_kind/scope либо recoverable prepared case. Calls.php:108–110. | Ни can_claim, ни mine alone не заменяют command authority. |
| CALL-ACQUIRE | prepare/claim проверяют authority: current generation, own active responsibility, sendAllowed/replyAccount, transfer ack, connected. Claim дополнительно сверяет generation/assignment/owner/responsibility и direction MAX/TG. Calls.php:35–41,147–155,180–190. | Просмотр incoming call или знание call ID не даёт claim. |
| CALL-CONTROL | start/answer/reject/hangup/lease требуют bound exact operator/auth session/auth kind/embed revision + current responsibility/send policy. Calls.php:163–169,192–200. | Reject тоже не ACL-only; другой tab/session не наследует call. |
| CALL-CLEANUP | После MAX readiness drop список сохраняет exact-owner cleanup handle по V3. Calls.php:127–131. | Это не permission для чужого operator и не общий connected bypass; сохраняется точная cleanup ветка. |

| ID | Управление | W | A без owner | S/M | P |
|---|---|---|---|---|---|
| A01 | Создать/редактировать/disable non-owner local user, roles/groups/send policy/password | ALLOW | ALLOW | DENY | DENY через tenant API |
| A02 | Создать/переименовать/удалить разрешённую группу | ALLOW | ALLOW | DENY | DENY |
| A03 | Tenant accounts, auth/config, Telegram app settings, safe account diagnostics | ALLOW | ALLOW | DENY для administration | DENY tenant credentials/content |
| A04 | Tenant integration config/mappings/rotation | ALLOW | ALLOW | DENY | DENY через tenant API |
| A05 | Назначить/снять owner grant; изменить authority/credential/enabled поля owner | ALLOW с last-owner fence | DENY | DENY | Только initial owner в P01; не generic existing-user mutation |
| A06 | Platform role grant через tenant user/owner API | DENY | DENY | DENY | DENY через tenant API |
| A07 | Tenant-specific approved connector binding | ALLOW | ALLOW | DENY | Platform profile operation P04 |
| A08 | Shared endpoint/service token/tunnel/foreign registry | DENY | DENY | DENY | Только отдельная operational capability; не content |
| P01 | Provision workspace + initial owner | DENY | DENY | DENY | ALLOW отдельным platform action/intent |
| P02 | Suspend/resume workspace | DENY | DENY | DENY | ALLOW отдельным platform lifecycle, без удаления owner |
| P03 | Читать tenant messages/history/media/search/calls | Tenant policy D01–D21 | Tenant policy D01–D21 | Tenant policy D01–D21 | DENY по platform role |
| P04 | Platform-approved connector profile/binding policy | DENY | DENY | DENY | ALLOW в operational scope, без tenant secret disclosure |
| N01 | Invite/delete user/update email/self-service reset | N/A | N/A | N/A | N/A — неподтверждённые новые функции |
| N02 | Generic user audit browsing/export, break-glass | N/A | N/A | N/A | N/A — не вводятся этой задачей |

Для A01–A07 обязательны B,T,L,F, config CAS и разрешённая локальная роль. H/O/Q N/A: это управление, не переписка/отправка. A02 не удаляет используемую/history-referenced группу. A03 не даёт operator права читать account secrets; минимальные scoped projections для send/calls не administration. Dialog L всегда запрещает A01–A08/P01–P04. Full iframe допускает лишь тот же A-контур в явном full-purpose allowlist. Tenant API не назначает P.

## Scope matrix

| Action family | Standalone cabinet | Full iframe | Dialog iframe |
|---|---|---|---|
| Tenant-wide lists/search/admin | Role+tenant policy | Та же policy, только permitted full purpose | DENY; отдельная server-scoped projection targets/groups/accounts не global API |
| D02–D17 своего разрешённого subject | Domain predicates | Domain predicates + integration revisions | Domain predicates + exact subject/nested resource allowlist |
| Чужой subject в том же tenant | Только если G/H разрешает | То же | DENY, кроме атомарного разрешённого bind/community перехода |
| Чужой tenant | DENY | DENY | DENY |
| Global realtime | Только per-user authorized tenant channel | Отдельный разрешённый full purpose | DENY |
| Cookie + менее привилегированный bearer | Cabinet request отдельно по contract | Политика предъявленного purpose, без fallback | Dialog principal остаётся ограниченным, cookie не повышает |
| Платформенные lifecycle actions | Отдельный platform entry/purpose | Не выдаются tenant full iframe | DENY |

## Synthetic examples: deterministic expectations

Все примеры — документный разбор, NOT EXECUTED PRODUCT TEST.

| ID | Состояние → действие | Ожидаемая оценка |
|---|---|---|
| E01 | A:W создаёт A:M с группой G1 и selected=[a1], current config version | ALLOW A01; пароль ≥12, membership только A, grant не превышает локальную authority. |
| E02 | A:A создаёт A:S/A:A | ALLOW A01; не owner/platform grant. Попытка изменить enabled/роль/credential A:W → DENY A05. |
| E03 | A:W передаёт tenant=B или role=platform_admin либо B:group/account | DENY T/A06 до записи/connector; ни B IDs/counts/existence. |
| E04 | P создаёт A с initial W, затем GET A/messages | P01 ALLOW; P03 DENY. P не может использовать tenant API для auto-membership. |
| E05 | A:S и A:M, current G1 разрешена, message history G2 запрещена, собственный author | Current detail ALLOW; G2 message/preview/search/count/media/history DENY H, даже если actor раньше owner/author. |
| E06 | Transfer G1→G2; old M только G1, new M только G2 | Old G deny, UI очищается; new current G allow, но old G1 history deny H. Смена автора/контакта не меняет H. |
| E07 | A:M читает current G1, responsibility у другого | D01/D02 могут ALLOW; D03/D07/D12 DENY O. Один admin title не обходит O. |
| E08 | Same owner, разрешённый account, selected=[] | Send/call send branch DENY Q по точному V3 policy; не inherit fallback. Это относится и к W/A: base admin bypass не отменяет final selected filter. |
| E09 | inherit, current permitted account и все O/V/C | Send ALLOW только при точном Q; другой tenant/account association DENY независимо inherit. |
| E10 | Transfer reply exception для конкретного subject/account, selected разрешает его, assignment acknowledgement актуально | Возможен send ALLOW при остальных predicates; account admin/details и другой subject DENY. Missing/stale acknowledgement DENY V. |
| E11 | failed original message, active original session+owner, provider by-key failed | Retry может ALLOW D04; unknown/new session/current stranger DENY. Lost response требует reconcile, не blind resend. |
| E12 | Dialog token A:S + валидная A:admin cabinet cookie → /users, global list/events или B nested message | DENY L/T; credentials не объединяются; безопасная ошибка без existence leak. |
| E13 | Full iframe A:A → разрешённая tenant admin страница | ALLOW только full-purpose allowlist+local role, тот же ресурс B → DENY. Unknown external mapping/JWT claims не создаёт local principal. |
| E14 | Same email в A/B | Две tenant-local users, login/launch выбирает verified tenant; A cookie/mapping не входит в B, global-email fallback DENY. |
| E15 | Attached media A:G1 message исторически G2, caller не в G2; Range с известным attachment ID | DENY H/T/L before bytes; URL/Range не credential. Own unattached upload требует uploader+current subject. |
| E16 | Allowed bind/community меняет subject scope r→r+1; приходит старый ответ r | Server scope заменён; old cursor/ticket/response DENY/ignored, old subject не остаётся в разрешениях. |
| E17 | A:A меняет собственный connector binding на approved profile; подставляет shared URL/service token/registry B | Binding ALLOW только tenant-approved policy; shared/cross-tenant mutation DENY A08/T. |
| E18 | Tenant admin изменяет group/send policy с устаревшей config version | Conflict без частичной записи/grant; fresh state сохраняется; новая попытка только после reread и reconciliation. |
| E19 | Authority service недоступен или cached response revision не проверяема | DENY/temporary failure без protected bytes и side effect; stale cache не fallback. |
| E20 | Контакт имеет телефон/email, но нет local user/mapping | Login/SSO DENY; contact не principal. |
| E21 | Suspend A во время iframe/call/media | Следующий защищённый шаг DENY B/F; leases/subscriptions закрываются; UI скрывает и очищает draft/blob/mic; received bytes не обещано стереть. |
| E22 | Manager пытается rebind из contact/cross-group или purge | DENY Rop. Same-group initial bind при source/target ACL+CAS может ALLOW, own responsibility не обязательна. |
| E23 | A:M не responsible owner; current G доступна; explicit takeover либо transfer в чужую для M группу G2 того же A | Takeover ALLOW при D06; transfer ALLOW при D08 и assignment CAS, затем actor теряет G. Не ужесточать до admin/owner-only. Start вместо takeover при чужой active → conflict. |
| E24 | A:S открывает доступный archived subject, action=start+resume_archived=true и fresh versions | ALLOW D11, generation меняется. Право purge остаётся DENY; resume не требует admin. |
| E25 | Unassigned current_group=NULL; M имеет intersection account_group/user_group; message без session и history_group=NULL | G=true; H=true по точному NULL/NULL исключению. У другого M без account/user intersection G=false и всё DENY. Если history_group=G2 не разрешена либо current_group уже G1 — NULL/NULL shortcut отсутствует. |
| E26 | M видит direct subject, connected/enabled account, но не responsible owner и selected=[] | Calls listing ALLOW CALL-LIST; prepare/claim/control DENY O/Q. UI can_claim не обходит authority; чужой reject DENY. |
| E27 | M создаёт contact в доступной G1 или resolve через разрешённый account | ALLOW D21 без admin/owner-only, при resolve все capability/send gates; ответственность не возникает автоматически. Чужой existing subject не раскрывается. |
| E28 | A:A без group memberships, selected=[], unassigned subject с conversation account в G1 | Claim в G1 может ALLOW D05 при fresh versions, send DENY Q. Произвольная G2 без account-group связи этого subject не принадлежит claimGroups и DENY; transfer destination использует отдельную D08 policy. |

## Owner and revoke concurrency

| ID | Последовательность | Linearization boundary / итог |
|---|---|---|
| R01 | Owners W1,W2; concurrent revoke W1 и revoke W2 | Обе операции сериализуются по общему authority/cardinality fence. Первая может оставить одного; вторая видит актуальное множество и отклоняется. Итог ≥1 eligible, не 0. |
| R02 | Единственный W1; transfer ownership на W2: grant/credential/membership validation падает | Нет частичного revoke W1. Старый managed owner остаётся; создание невалидного W2 не считается replacement. |
| R03 | W1 пытается одновременно role-demote и remove grant; другой запрос disable W2 | Одна согласованная проверка всех owner eligibility изменений. Запрет пути, обходящего fence через identity/password/role endpoint. |
| R04 | Повтор owner assignment/provisioning после lost response | Один логический intent не создаёт второго grant/workspace. Повторное чтение результата проходит актуальную авторизацию; retry сам не повышает права. Key/HTTP/locks — будущий contract. |
| R05 | HTTP проверил rev=n, revoke n+1 committed до чтения/commit | Повторная проверка в F обнаруживает n+1; protected read/write DENY, данные/команда не публикуются. |
| R06 | Read/command линейризовался до revoke, ответ/worker позже | Уже принятое локальное действие не отменяется задним числом. Protected response проверяется до выдачи; queued provider effect требует новой authority проверки при dispatch. После revoke provider effect не начинается со старым snapshot. |
| R07 | Provider dispatch разрешён и принят до revoke, ответ потерян | Не обещать отмену внешнего эффекта; состояние unknown/by-key reconciliation, без второго send. D13 фиксирует точку fencing dispatch; capability cleanup не создаёт повтор. |
| R08 | Fetch media/avatar/story awaited network; revoke/bind произошёл до bytes | Повторить B/T/L/G/H/revision после await; stale result не отдавать. Новый Range требует свежую проверку, уже ушедшие байты не вернуть. |
| R09 | Subscription/call/audio уже открыты; revoke/logout/transfer | Invalidation + reauth/revoke/lease; следующая renewal/continuation запрещена; mic/socket закрываются. Deadlines D03/D05, без выдуманной моментальной отмены network I/O. |
| R10 | UI отправил request epoch n; revoke/reset до late response n | Скрыть данные, очистить drafts/object URLs/media/mic/context; поздний ответ игнорировать, не восстанавливать scope. |
| R11 | Stale command result в idempotency cache после смены групп | Replay проверяет текущую authority и возвращает только доступную projection либо denial; historical cached response не bypass. |
| R12 | Owner logout/revoke auth sessions; структура identity/membership/credential не меняется | Можно ALLOW; eligible owner остаётся, новый local login возможен. Block последней identity без replacement DENY. Workspace suspend не удаляет owner grant. |

F означает семантический порядок, не утверждённый SQL lock. D13 должен обеспечить его через owning facades/one transaction context и dispatch fences. Нельзя держать foreign table joins или считать отдельные facades transactions атомарными по названию. До race evidence соответствующая реализация не PASS.

## Audit criteria mapping

| Audit ID и исходный criterion | Правила / ячейки | Positive, negative, race evidence | Ограничение |
|---|---|---|---|
| INT-002: admin создаёт/обновляет сотрудников только своей company; роли, пароль минимум12, group_ids/send policy, optimistic config version; contacts не login principals. В V4 отделить platform/tenant owner, не выдать P через tenant API, сохранить last owner. Источники Api.php:172–173; Groups.php:21–35; migrations/001.sql:5. | ADR2–9; B/T/L/V/F; A01/A05/A06/P01/P03. | E01–04/E14/E18/E20; R01–04/R12. Password12 и stale config отмечены явно; A:A не меняет owner authority. | Synthetic policy walkthrough; реальные legacy owner selections и credential handoff — D07/provisioning. |
| INT-004: current company/group/role dialogAllowed/mb_dialog_access; history mb_message_access по session/history group, не author; sendAllowed selected/inherit/transfer reply. Сохранить roles/groups/ownership/read/send; external JWT не отдельный ACL. Источники Groups.php:46–64; migrations/005.sql:38–45; Store.php:25,32–33. | B/T/L/G/H/O/V/C/Q/F; D01–D21; Scope matrix. | E05–13/E15–16/E22–27; R05–11. A/B × roles × groups × owner × current/history × scopes задаётся conjunction, не default allow. | Exact V3 gates связаны с принятым D12-r4 artifact/SHA; содержание сверено. Product harness MB4-021. |
| TARGET-007: schema-per-module — граница кода, не tenant isolation; actor/workspace/access context через facade, owning repo tenant+scope; no foreign joins/FK; revoke действует на media/search/subscriptions/background/iframe; HTTP guard недостаточен. TakeRoom roles/cookies/global lock/5MB не contract. Источники rules/database.md:7–18; template database module; historical TakeRoom ADR refs в аудите. | ADR1/3/10/12/14; B/T/L/F; A/P rows; scope matrix; R05–11. | E03–04/E12–19/E21; R05–11. Platform content denied, cross-tenant nested IDs и authority failure закрыты; иные tenants не копируются. | Owner подтвердил logical cabinets позже audit; historical logical/physical uncertainty superseded. D01 tenant fences и D13 implementation не подменяются. |

## Document acceptance ledger

| Проверка | Состояние ревизии |
|---|---|
| Два документа имеют одинаковые decisionId/status/revision | PASS document checks; matching D02/MB4-004-r4/Accepted, exact hashes в report. |
| Options/decision maker/owner fact distinction и downstream consumers | PASS document review; supervisor acceptance записано, прямого owner revision approval нет и оно не выдумывается. |
| Finite action families, administration/scope/negative/race coverage | PASS document review; 21 action families, 5 call subactions, 28 examples, 12 races; exact D12-r4 binding. |
| INT-002/INT-004/TARGET-007 individual criteria→rule→examples | PASS document review; отдельная трассировка, никакое исключение из ACL не утверждено. |
| Exact MB4-002/003 final status/revision/hash incorporated | PASS — шесть exact hashes финальных ADR/evidence/report совпали. |
| Exact source role gates внесены без admin/owner-only ужесточения | PASS document review — final D12 ACL-001–015 и source refs сохранены; runtime NOT RUN. |
| Runtime lint/type/integration/browser/provider tests | NOT RUN — документы, продуктовое поведение не реализовано. |

## Final acceptance and handoff

Same-task finalization завершена 2026-11-09: прочитаны финальные MB4-002 D12-r4 и MB4-003 D01-r2, шесть SHA из handoff совпали. Baseline D11-r3 и preserve in-place/dirty-history constraints приняты транзитивно. Exact dependency table находится в canonical ADR и machine-readable result.

Supervisor /root принял техническую policy после чтения ADR r3 с SHA433be45df94686d711d6a868c28f72c44e2c0c7201604b03f95b4e87f56f99e0 и описанных source corrections; принятие было условно до final D12-r4, условие выполнено. Владелец дал делегированное поручение разработки, но подпись под конкретной ревизией не утверждается и дополнительное согласование не требуется. Transport message ID недоступен.

R4 записывает acceptance и уточнения уже выбранных V3 правил: NULL initial group assignment, admin claimGroups, case-insensitive API search. Exact reviewed r3 bytes/hashes сохранены в result revisionHistory; r4 не выдаётся за прочитанную supervisor до создания.

Outcome completed_with_limitations: D02 policy/document task завершена, runtime/product parity не заявлена. Downstream consumers MB4-005/007/010/013/023/025/027 используют эту matching revision; D03/D05/D07/D13, harness MB4-015/021 и operational/live/cutover gates сохраняются. Координатор один обновляет общий registry/status; source и чужие файлы не изменялись.
