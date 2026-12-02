# 0067. MessageBox V4+ — V3 parity decisions (D12)

- Status: **Proposed — prepared_waiting_dependencies**; task MB4-002.
- Date: 2026-11-09.
- Supersedes: —. Legacy TakeRoom ADR не принимаются как MessageBox решения.
- Matrix revision: **D12-r1**.
- Matrix: [parity-decisions.md](../plans/0067-messagebox-v4/decision-records/parity-decisions.md).
- Matrix SHA256 (полные UTF-8 bytes): `0c522ec7f8197528c32f70bc8a255caea9119aa8d05663fc1e64ad8f2f2d6307`.
- Decision proposer: исполнитель MB4-002; final delegated decision maker: **pending coordinator acceptance**. Владелец не подписывал эту ревизию; фактическая общая авторизация — [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md).
- Dependency: MB4-001/D11 **pending**; source/target baseline и owner-dirty стратегия ещё не потреблены.

## Context

Статические аудиты @ `c5148946340d06c9549ea3a539daab723c88fad5` обнаружили несовпадения между UI, API и устаревшими обещаниями. «Сохранить все функции» не означает ни перенести небезопасные обходы, ни добавить непроверенные возможности. Source не перечитывался этой задачей; точные source path:line и evidence level приведены в матрице. Runtime, native/provider, browser и migration checks не выполнялись.

Актуальное поручение на автономное выполнение backlog supersedes историческое planning-only состояние. Routine technical решения могут быть приняты делегированным координатором с честным provenance; принятие D12 не заменяет D02–D10/D13, operational/live/cutover approvals или будущую продуктовую приёмку. D11 final обязателен до принятия этой задачи.

## Decision

Предложено выбрать ниже перечисленные варианты без исключений подтверждённых функций. Для всех 12 строк действует tenant membership AND role AND текущие session/dialog permissions; iframe дополнительно ограничен launch scope. Unknown не является PASS.

| Rows | Конкретный выбор |
|---|---|
| PAR-001 | KEEP_CONFIRMED: case-insensitive substring только по загруженным display_name; обозначить scope локального фильтра |
| PAR-002 | KEEP_CONFIRMED: отдельный API search по display_name+доступному preview, без обещания полной истории |
| PAR-003 | KEEP_CONFIRMED: manager/supervisor group-filtered, current AND historical ACL; глобального supervisor не вводить |
| PAR-004 | KEEP_CONFIRMED: MAX incoming и outgoing audio статически сохранены, live отдельно unverified |
| PAR-005 | KEEP_CONFIRMED: обязательный перенос сохранённой V3 истории/ACL отдельно от provider import |
| PAR-006 | KEEP_CONFIRMED: TG bounded 100 dialogs ×100 messages, partial и дедупликация |
| PAR-007 | KEEP_CONFIRMED: WA полученный SDK HistorySync; history POST не обещает новый архив |
| PAR-008 | KEEP_CONFIRMED: MAX 100 chats ×100 messages partial, immutable first-connected cutoff, включая media |
| PAR-009 | KEEP_CONFIRMED: существующие ApiClient/PHP reference/RS256 scoped launch; compatibility не теряется |
| PAR-010 | KEEP_CONFIRMED_AND_NEW_REQUIREMENT: универсальный SDK/API SSO/full iframe реализуется отдельно; dialog bearer не расширяется |
| PAR-011 | KEEP_CONFIRMED: полный permitted dialog action parity, atomic scope revision и authoritative snapshot без automatic mutation replay |
| PAR-012 | EVIDENCE_BOUND: macros/bulk/edit/reply/webhooks/export и rich outgoing editors не объявлять существующими без evidence |

Concrete consumer handoff, positive/negative/regression/race сценарии, synthetic search fixture, action reachability, original INT-009/UI-005 criteria и remaining gates зафиксированы в матрице. Сочетание поисков выбирает D06; полномочия — D02; SDK/SSO — D03/D04; transport — D05; migration — D07; provider readiness — D08. D12 не выбирает за эти задачи публичные API/TTL/SDK packaging/data schema.

## Alternatives considered

- Обобщённое «сохранить всё» без разделения поверхностей — не проверяет различия local/API/history/integration.
- Следовать историческому README вопреки текущему static evidence — теряет MAX outgoing либо расширяет supervisor ACL.
- Приравнять внутренний ApiClient и dialog iframe к готовым external SDK/full SSO — не выполняет подтверждённые новые требования.
- Удалить API search, outgoing MAX, bounded import или iframe mutations при переписывании — недопустимое необоснованное исключение.
- Объявить отсутствующие в просмотренном UI функции невозможными для любого API — выходит за границу evidence.

## Consequences

- Positive: статически подтверждённые поверхности и защитные инварианты сохранены как отдельные проверяемые обязанности; no feature exceptions.
- Cost: нужны отдельные UI/API, роли/tenant, migration/provider и iframe race suites; один общий smoke или lint не даёт parity.
- Risk: provider support/current deployment не аттестованы. Исторические claims остаются evidence limitations, не runtime guarantees.
- Follow-ups: MB4-004/007/008/010/011/014/019/098 потребляют указанную матрицу; shared registry/status/dashboard/plan меняет только координатор.
- Finalization gate: получить и проверить обе D11 записи и result MB4-001; затем append принятия с date/source/decision maker, exact row choices и hash. До этого outcome prepared_waiting_dependencies.
- Operational gates: реальные сообщения/звонки, customer migration, cutover, production, commit/push не разрешаются этим ADR.

## Evidence and revision protocol

Проверенный execution host/cwd: `vladimir-CompName` / `/home/vladimir/Documents/MessageBoxV4+`, все операции direct SSH. Parent AGENTS и owner-rules snapshot имеют одинаковый SHA256 `f953a4ac70d23cbfffe2397e2d1d871192e6a35938d00ef96086722fd1ab8fa1`. Playbook v3/v3.1 в корне отсутствуют; чужие правила не подставлялись. Requested gpt-6-astra/ultra; runtime model attestation недоступна.

Документные проверки и SHA256 результата: [execution result](../plans/0067-messagebox-v4/execution-run/results/MB4-002.json). Согласование не выводится из успешного script review. Append-only: при finalization прежний Proposed context остаётся историей, новая явная запись задаёт текущую acceptance revision; при содержательном изменении — явное supersession. Hash матрицы вычисляется по bytes, не по скриншоту/названию.

## D12-r2 — уточнение baseline и legacy operation gates

- Date: 2026-11-09; current status: **Proposed — ready_for_supervisor_acceptance**. Supersedes r1 waiting-dependency/evidence-provenance state; r1 bytes сохранены prefix.
- Matrix revision: D12-r2; full-file SHA256 `5a89b841f62fc55126348aaeb2318874fd2985c07e9d735fdd5380f2fdb966b5`.
- D11-r3 accepted delegated supervisor: обе финальные записи и result прочитаны/проверены по exact hashes из coordinator handoff. Source SHA совпадает; target HEAD/owner-dirty strategy A consumed. Подробности в D12-r2 dependency table.
- Матрица дополнена ACL-001–012 по прямому чтению пяти V3 файлов, совпадающих с frozen Git blobs. Особые факты: selected-empty ограничивает и admin; transfer/takeover/resume не admin-only; transfer/bind не получают выдуманного owner-only gate; NULL history semantics сохранены точно.
- Row decisions PAR-001–012 остаются предложенными выше; PAR-003/PAR-011 уточнены explicit ACL table. Archive/delete/purge admin-only не распространяется на explicit resume. API case-insensitive name+preview подтверждён напрямую.
- Никакого изменения ролей или widening beyond V3 не принято; новые роли и явные изменения legacy gates принадлежат D02. No feature exceptions; runtime NOT RUN.
- Decision maker: ожидается явное supervisor /root acceptance этой reviewable revision в рамках current delegated mandate; owner signature отсутствует и не является повторным routine approval gate.

## D12-r3 — готовая техническая матрица

- Current status: **Proposed — ready_for_supervisor_acceptance**, 2026-11-09; supersedes r2 evidence completeness.
- Matrix revision D12-r3; full-file SHA256 `1c72fadd4a8850c21d8f092bcf55ec37cce9c081466f38f9af23398ad9b54c39`.
- PAR-001–012 без изменений; добавлены ACL-013–015: calls listing шире owner-only command authority, selected-empty влияет на send/claim; contacts create/list/resolve не admin-only. Direct Calls.php frozen-blob match подтверждён.
- D11-r3 consumed; остальные gates/operational limitations сохранены. Статические права не подменяют runtime PASS.
- Final technical selector пока pending supervisor /root; отсутствие отдельной owner signature не блокирует routine delegated approval.

## D12-r4 — Accepted, final technical record

- Current status: **Accepted — delegated technical acceptance supervisor /root**; 2026-11-09; supersedes previous Proposed/pending states in this append-only ADR.
- Matrix current revision: **D12-r4**; full-file SHA256 `504c8548134572f5359bfa251125f19ddd29296c48b8d01f12b1f8596909a91a`.
- Accepted choices: **PAR-001–012** и **ACL-001–015** без feature exceptions; все row choices перечислены в final matrix acceptance record и остаются содержательно равны r3.
- Actual acceptance source: /root → /root/implement_mb4_002, 2026-11-09: «Как supervisor принимаю все PAR-001–012 и direct-source уточнения ACL-001–015 без feature exceptions». Transport message ID недоступен; owner signature не получена и не заявляется.
- Reviewed revision: D12-r3; ADR SHA256 `e49d7bc777ac233847373cf6388c162f0e13d7bf780d751303cc8d20cae60106`; matrix SHA256 `1c72fadd4a8850c21d8f092bcf55ec37cce9c081466f38f9af23398ad9b54c39`.
- Dependency D11-r3 accepted и exact hashes consumed. Current D12 technical gate closed; task outcome **completed_with_limitations**.
- R4 records acceptance only; no new behavior or permissions. Product/runtime parity, operational/live/cutover and other gates not accepted by this document. Все прошлые r1–r3 bytes сохраняются как prefixes/history.
- Финальные hashes/targeted document checks и воспроизводящие команды — в [result](../plans/0067-messagebox-v4/execution-run/results/MB4-002.json). Координатор один обновляет shared progress.


## QA-044/revoke-login — выбор владельца B, дополнение к D12-r4

- **Дата и источник:** 2026-11-26T16:47:14.100541+00:00, ответ владельца «1. б». SHA256 записи допуска `2593ffdd59ce3190eb80a385ae0162f49b64fb49bb2d2a14701fa64fbf9675c4`. [Допуск владельца](../plans/0067-messagebox-v4/execution-run/continuation-20261115-sequential/owner-unblock-20261126.json)
- **Выбор B:** для `QA-044/revoke-login` требуются одинаковые публичные HTTP-статус 403 и код `csrf_invalid`, отказ ACL и отсутствие защищённого результата. Это закрывает выбор из предложения от 2026-11-25 с SHA256 `c6ba4611c071b84724961b1bc1edce7f1bcfbf8b4a614277a3e24fe782eb814b`. Вариант A с допуском двух разных ответов отклонён. [Рассмотренное предложение](../../.cache/messagebox-v4/MB4-002/qa044-revoke-login-proposal-20261125/proposal.md)
- **Действующая база:** принятые PAR-001–012 и ACL-001–015 в D12-r4 задают границы прав. Прежние байты матрицы и ADR сохранены. SHA256 полной матрицы с этим дополнением `c85fb6bef15e108877e4064d01846e1378a76c50e6a590dfd90b10f0c88849a3`. [Матрица и контракт для согласования](../plans/0067-messagebox-v4/decision-records/parity-decisions.md#qa-044revoke-login--дополнение-к-d12-r4-от-2026-11-26)
- **Следующий шаг:** Identity и API согласуют ограниченный read-маршрутом контракт `403 csrf_invalid` и миграцию Web/SDK. Точное wire-оформление и совместимость предложены MB4-002. Отдельное согласование требуется для включения нового ответа. Уже полученные синтетические сравнения остаются **FAIL** до нового строгого QA-044. Боевые подключения отложены владельцем.
