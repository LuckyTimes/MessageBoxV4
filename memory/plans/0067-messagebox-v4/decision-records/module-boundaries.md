# D13 — ownership, transaction and recovery evidence

- Revision: D13-r2; status: Accepted — delegated technical acceptance; date: 2026-11-09.
- Canonical [ADR](../../../decisions/0067-messagebox-module-boundaries.md); [task](../tasks/MB4-013.md); [execution result](../execution-run/results/MB4-013.json).
- Host/cwd: vladimir-CompName; /home/vladimir/Documents/MessageBoxV4+; direct SSH taskstree-local.
- Requested gpt-6-astra / ultra; independent actual-model attestation unavailable.
- Decision authority: supervisor /root accepted the complete reviewed r1 technical scheme with three conditions; r2 fulfills them. No personal owner signature.
- All walkthroughs below are normative expected outcomes, not executed product tests.

## 1. Inputs, evidence and exact-revision gate

The result records SHA-256 of every consumed predecessor ADR/evidence and the observed status. Initial review saw D01-r2 Accepted; D02 MB4-004-r3, D05-r2 and D07-r1 prepared. Before writing r1, final preparation consumed Accepted D01-r2, D02 MB4-004-r4, D05-r3 and D07-r2 plus their exact result files. Their hashes are pinned below and in the result. Re-read changed inputs before finalizing; appearance or a structural PASS is not acceptance. No upstream DAG edges are altered.

| Input | Contract consumed | Gate |
|---|---|---|
| [D01](../../../decisions/0067-messagebox-tenant-isolation-design.md), [evidence](tenant-isolation-design.md) | Server-derived tenant; scoped own repositories plus RLS; one pool, transaction-local tenant and checked connection reset; lifecycle/dispatch fences | Accepted r2 observed; exact hash must stay pinned |
| [D02](../../../decisions/0067-messagebox-role-scope.md), [evidence](role-scope.md) | Tenant-local membership/roles/owners; current/history ACL, operation-specific responsibility/send gates and scope; last eligible owner invariant | Accepted MB4-004-r4 consumed; do not replace V3 start/takeover/transfer/listing rules with blanket owner gates |
| [D05](../../../decisions/0067-messagebox-transport.md), [evidence](transport.md) | Cabinet WSS hints, dialog polling, private binary/PCM, fresh authority and independent transport clocks | Accepted D05-r3 consumed; no SSE substitution |
| [D07](../../../decisions/0067-messagebox-migration-policy.md), [evidence](migration-policy.md) | Preserved IDs/keys/state; single writer, freeze/ACK boundary; forward recovery after new effects unless complete reverse delta | Accepted D07-r2 consumed; no live authorization inferred |

Evidence references in this document are static stored audits, not new source inspection. V3 paths below are relative to solutions/messagebox/service/ at c5148946340d06c9549ea3a539daab723c88fad5, with source line references inherited from the audit.

| Ref | Source evidence and invariant |
|---|---|
| E1 | [Backend audit BE-008/011/012/014/015](../audit/02-backend.md): src/Store.php:37–65,73–80,173–185; src/Groups.php:72–88. One command outcome; send commit; sorted bind locks; independent versions. |
| E2 | BE-016/018/019/020, [OPS-005/006](../audit/05-data-operations.md): src/Worker.php:22–57,67–87; src/Store.php:192–250. Dedup separately events/messages, commit before ACK, unknown→by-key, immutable first cutoff. |
| E3 | BE-009/010/013, OPS-003: migrations/005.sql:6–61; src/Groups.php:11–44,54–74. Current group grants vs immutable session/message historical groups; selected-empty denies. |
| E4 | BE-022/023/024/030: src/MessageReads.php:10–62; src/ProviderReceipts.php:13–43; src/DialogDeletion.php:8–102; migrations/003_dialog_deletion.sql:1–6. Exact read batch, independent provider watermark, purge generation and recoverable file deletion. |
| E5 | BE-025–029/035–037: src/MediaPolicy.php:7–64, VoiceNormalizer.php:9–47, Community.php:13–135, StoryStore.php:10–98, AvatarStore.php:9–24. Bounded media, distinct story/community lifecycles, reauthorize after fetch. |
| E6 | BE-038/039, OPS-015: src/Calls.php:26–201; src/CallHistory.php:12–129; src/Timeline.php:38; migrations/010_calls.sql:1–18,016_call_history.sql:2–45. Live authority differs from durable Telegram history; immutable terminal facts/publication ordering. |
| E7 | BE-033/034, OPS-018: src/Store.php:44–49,82–111; src/Realtime.php:16–117; migrations/006_realtime.sql:2–19. Optional diagnostics isolation; durable privacy hints; no message payload. |
| E8 | [TARGET-003/007](../audit/06-target-prog.md); rules/architecture.md §§2–4, database.md §§1–5, backend.md §§2–3, frontend.md §1; ADR0002/0004. Schema ownership, abstract-class facades, one connection, no foreign SQL/import cycles. |
| E9 | [OPS-001–021](../audit/05-data-operations.md): full state inventory, native registry/SDK/WAL/ledgers, no destructive automatic cleanup or snapshot-only rollback. |

## 2. Ownership inventory

T = immutable tenant UUID; A = account UUID. All IDs from requests are compared with server-derived T. Internal UUIDs are not authority. Each owner alone writes its schema through its own repository. Same-module composite tenant constraints apply; foreign IDs are plain UUIDs validated via owning facade in the same scope. A facade below denotes a proposed abstract-class public API, not a finalized HTTP DTO.

| Family / source | Business owner; schema | Identity / uniqueness; writer | Public port / readers; revisions and authority |
|---|---|---|---|
| Tenant, provisioning intent E9/D01 | workspaces; workspaces | Tenant UUID; platform-deployment+actor+key, operation in fingerprint; tenant admin workflow via owner facade | WorkspaceFacade; Access/administration/import. lifecycle_revision, provisioning state; platform authorization only for lifecycle, never content |
| Local identity, credentials/login attempts, auth sessions E3/D02 | identity; identity | T+user; T+normalized email per D03; hashed session reference; identity/administration | IdentityFacade; Access/integration entrypoints. credential/auth/membership revisions; no global email merge |
| Tenant membership, local role, owner grant E3/D02 | identity; identity | T+user membership, owner grant; atomic eligible-owner count under tenant exclusive gate | IdentityFacade; Access/administration. Owner edits and credential changes serialized; no duplicated role/grant table |
| Group catalog/current user-group and account-group/send policy E3 | access; access | T+group, T+user+group, T+A+group, T+user+A; groups-policy owner mutations | AccessFacade; connections/messaging/administration. access_revision/config_version; selected mode kept when set empty |
| Integration config/keys/mapping/code/session E9/D02/D05 | integrations; integrations | T+integration+issuer+subject mapping; hash-only one-use code/token; owning storage facade | IntegrationFacade; Access/integration entrypoints. integration/mapping/scope revisions, expiry/consumed; exact purpose/origin |
| Accounts/config/registry/cutoff/native ownership E2/E9 | connections; connections, native adapter stores separately | T+connector+A; provider binding; native stable device/session IDs retained | ConnectionFacade/ProviderPort; messaging/calls/media entrypoints/administration. account_generation/config_version, enabled+connected+cutoff; registry no second writer |
| Subjects/contact card/phones/source bindings E1 | messaging; messaging | T+subject; T+A+external conversation identity; only explicit bind merges subjects | MessagingFacade; UI/integration/media/calls. subject.version/generation; current ACL and both source/target bind checks |
| Responsibility/history group/routing/reply exceptions E1/E3 | messaging; messaging | One active responsibility per T+subject; session UUID; T+subject+A exceptions | MessagingFacade; send/calls/history. immutable session.group_id/message.history_group_id; assignment_version separate |
| Canonical messages/content/sender/status/early receipts E1/E2 | messaging; messaging | T+A+conversation+provider message ID (provider namespace retained); local message UUID | MessagingFacade; timeline/worker/media entrypoints. monotonic delivery/conflict state; current AND historical ACL |
| Local exact reads/provider watermark E4 | messaging; messaging | T+reader+responsibility+message; separately T+A+peer provider watermark | MessagingFacade; timeline/reads. batch ≤100 fully checked; provider watermark does not set local read/unread |
| Dialog commands, attempts, outbound outbox E1/E2 | messaging; messaging | T+actor+client key UNIQUE; operation+canonical payload hash; T+A+provider key per attempt | MessagingFacade; request/dispatch/reconcile workers. durable replay, claim token/lease/generation; no second outbox in conversations/connections |
| Connector inbox/checkpoints E2 | messaging; messaging | T+connector+A+event ID; checkpoint same namespace, explicit pending ACK boundary | MessagingFacade; ingest/ACK worker. canonical identity is a different key; media descriptor commits before ACK |
| Purge boundaries/identities/suppression E4/E6 | messaging; messaging | T+subject+generation; scoped external message/call identities | MessagingFacade; every ingest/retry/media/history completion. tombstone and generation outrank late payload |
| Attachment metadata/bytes/normalize/download jobs/cleanup E4/E5 | media; media, private tenant storage | T+attachment+owning subject/message/generation; server object key; job purpose+target generation | MediaFacade; messaging/media entrypoints. caller supplies freshly validated resource proof tied to current transaction; uploader rule for unattached file |
| Stories/aliases/revoke/TTL/story media GC E5 | media; media | T+A+proven author identity+story identity; expires≤published+24h unchanged by replay | MediaFacade; media entrypoints/messaging ingest. author proof/current conversation ACL; no new messages/contact/session |
| Community nodes/snapshots E5 | media; media | T+A+root+node, snapshot generation; same owner as existing MB4-062 paths | MediaFacade; messaging/media entrypoints. metadata only; open child authorized/created by messaging; stale snapshot never deletes dialogue |
| Live call authority/tickets/leases E6 | calls; calls, native reservations owned by connection adapter | T+A+provider call ID+generation; login+operator+responsibility+scope; ticket hash once | CallsFacade; UI/PCM gateway. call revision/lease/authority tuple; calls reads MessagingFacade, never owns timeline history |
| Durable call history/publication E6 | messaging; messaging | T+A+provider generation+call identity; lifecycle revision and separate start/end publication stamps | MessagingFacade; history timeline/import. Telegram evidenced only; terminal immutable, known peer only, no message/unread/preview mutation |
| Audit/account logs/cursors E7 | audit; audit | T+event/correlation, sanitized action/entity/outcome; scoped dedup/throttle/keyset | AuditFacade; authorized diagnostics projection/import. optional DB savepoint; auth-failure append after failed business tx; no diagnostics business schema |
| Durable change intents/delivery receipt E7 | Each producer owns its journal in its own schema | T+event UUID+producer; consumer+event delivery receipt; no global message outbox copy | Producer public journal facade; realtime and named consumer. mandatory intent shares business commit; event state terminal ack/dead-letter |
| Private realtime client/observation/delivery E7 | realtime; realtime | T+principal+purpose+revision+connection; producer+event+consumer delivery | RealtimeFacade; cabinet refresh/worker. no dialog global subscription; private hint only; current auth on delivery |
| Ephemeral avatar/audio/process signals E5/E6 | media/calls as appropriate; no business table for bytes | Scoped request/leg/generation; bounded buffers | Facades and authorized gateway; discard on stale scope/expiry; no invented archive |

Source identity bindings and contact ownership stay messaging. Access owns **current** grants only; messaging owns **historical facts**, not current grant copies. Exact D12/D02 fence: responsibility.group_id never changes; non-NULL message.history_group_id cannot be replaced or cleared; initial NULL→group in claim/transfer/bind remains allowed. For a non-admin unassigned subject, current access requires conversation account-group ∩ user-group. A message without session uses history_group, with the precise NULL history AND NULL current group exception only after current subject ACL. Claim groups are only account groups of that subject's conversations, filtered by role/group access; an admin cannot choose an unrelated tenant group. Transfer has its own destination rule. These details are not replaced with a simpler blanket history/owner rule. Native connector ledgers belong to connections adapters for the same T/A; their separate physical durability is reconciled, never declared atomic with PostgreSQL.

## 3. Public dependency graph and workflow placement

Arrows mean actual runtime/import dependency through the callee public index only. Leaf facades perform owning persistence under the supplied scope; workflows authorize and coordinate. Schema name equals physical owning module name. The three workflow modules below have no persistent business data, so no empty schema or second grant/ledger is created. This is the final capability graph, not a new task DAG: MB4-025 initially composes only existing Identity/Workspaces; Access027, Groups028 and other later capabilities are wired by their owners when available. A missing capability cannot be a permissive mock or a claimed completed feature. In particular, no 025→027→025 task cycle is introduced.

```mermaid
flowchart TD
  Administration --> Workspaces
  Administration --> Identity
  Administration --> Access
  Administration --> Connections
  Administration --> Messaging
  IntegrationEntry --> Integrations
  IntegrationEntry --> Access
  IntegrationEntry --> Messaging
  IntegrationEntry --> Calls
  IntegrationEntry --> Media
  MediaEntry --> Media
  MediaEntry --> Access
  MediaEntry --> Messaging
  MediaEntry --> Connections
  Calls --> Messaging
  Calls --> Connections
  Calls --> Access
  Messaging --> Access
  Messaging --> Connections
  Messaging --> Media
  Connections --> Access
  Access --> Identity
  Access --> Workspaces
  Access --> Integrations
  Identity --> Workspaces
  Realtime --> Access
  Realtime --> ProducerJournalFacades
```

Audit is a leaf reachable by workflows/owners; its failure policy is §7. Producer journal facades are owning APIs, not another module or database. Realtime is never imported by a business owner. Calls is never imported by messaging. Media and integrations do not import access or messaging; their resource authorization workflow lives in media-entrypoints and integration-entrypoints respectively. Administration coordinates only workspace/user/group/config management, not messages/calls.

AccessFacade gathers identity/workspace/integration facts and evaluates current grants. Resource-specific current/history/ownership facts are supplied by messaging while its resource locks are held. It does not call messaging to obtain them, and does not accept browser-constructed proofs. Cross-module DTOs may include an opaque transaction-bound capability created by a trusted application facade; these are not contracts package exports or serializable bearer tokens. After transaction end/await the proof is invalid until reacquired.

Web graph: app → pages → features → shared; app/pages compose timeline/media/call features through their public index. No feature imports another feature. Shared API implements D05 transports; @app/contracts contains schema/types only. API/web never import each other.

## 4. Transaction and lock protocol

### 4.1 Shared transaction context

TransactionRunner is a technical application port implemented in platform/database. A scope carries opaque connection identity, immutable T, operation ID, complete lock plan and active/closed state. It exposes no SQL, ORM row, policy function or repository. Owning infrastructure resolves its private connection handle and validates active scope/T; all facade SQL uses that same connection. No facade starts a transaction, changes tenant or commits. Commit/rollback permanently closes TransactionScope and every transaction-bound proof; reuse by any facade is rejected. Composite foreign-id existence checks are own-table facade reads, never caller SQL over another schema.

READ COMMITTED is selected so authority reads executed after lock acquisition see the latest committed state. All relevant writers honor the locks; missing writer coverage is a release-blocking implementation defect. Constraints and expected-version compare are still required. A query projection runs under the appropriate fences until its authorized result is formed; before publishing after external fetch, reacquire fresh authority/resource locks. Stream continuation follows D05 and cannot recall already sent bytes.

Technical retry policy proposal: at most 3 full DB-only attempts for deadlock/serialization/changed-discovery; same command key and input, fresh authority and transaction each time. Lock acquisition uses bounded try-lock with cancellation; interactive busy returns safe retryable conflict instead of an unbounded wait. No automatic retry executes network I/O. Exact timeout budgets integrate D10; not a fabricated SLA. Predicate/constraint conflict is not automatically retried as a new user action.

### 4.2 Complete deterministic order

Transaction advisory locks guard discovery/authority/resource invariants, including absence/phantom conditions; owning row locks follow afterwards in the same planned owner/key order. For a lock key, acquire its strongest required mode initially; never upgrade shared→exclusive. Use a versioned stable namespaced advisory key mapping, sort actual signed PostgreSQL key pairs within rank, coalesce collisions at strongest mode. Hash collisions only cause extra serialization, never equality of tenants/resources. Resource IDs are server-resolved. Limit lock-plan size; unbounded bulk work is chunked with checkpoints.

| Rank | Lock namespace and mode | Required users |
|---|---|---|
| 0 | Platform provisioning intent key X, only a new-tenant provisioning workflow | Same platform+actor+key serializes concurrent replay before tenant exists; no tenant command later asks for rank 0 |
| 10 | T authority gate S for ordinary operations; X for tenant/identity/membership/group/send-policy/integration/account authority edits | Every protected read/mutation/dispatch and every revoke/suspend/admin writer; unrelated tenants do not intentionally share this lock |
| 20 | T+A account resource, sorted; S for stable route, X for native ownership/lifecycle claim/config | Ingest/send/call/resolve/account lifecycle; no query trusts account ID alone |
| 30 | T+subject resource, sorted; X for claim/send-enqueue/bind/transfer/purge/readmark; S for authorized read and dispatch | Bind locks source+target together; discovered route/parent differs → restart |
| 40 | T+conversation/other owned resource keys, sorted; own message/call/media/integration session keys as needed | Fine-grained state transitions under already-acquired authority/subject gates |
| 50 | Command/outbox/job/event delivery keys, sorted; X for reservation/claim/ACK | Command outcome and attempt state; claims never begin by holding an outbox row and then wait for earlier authority |
| 60 | Producer publication/observation lane if ordering is required; sorted | Timeline publication under subject lock; no global commit-sequence oracle |

All protected reads take rank10 S; ordinary dialog writers rank10 S + resource X. Authority administration takes rank10 X **before** owner/cardinality/group-reference reads; it may then read all involved owners via facades under this exclusion. This makes last-owner count/group-use absence stable without a foreign join. Existing dependent identity/account/subject rows are loaded only after the authority gate. Ingestion/claim uses a tentative unlocked candidate lookup solely for scheduling; final locked lookup rechecks tenant, route and state. No claim owns a lower-level row while trying to obtain an earlier lock.

### 4.3 External dispatch bridge

Messaging dispatch coordinator obtains a dedicated checkout from the existing pool; the platform adapter holds session advisory locks for rank10 S, account S, subject S and required resource keys in the same order. Those conflict with transaction advisory locks used by administration/transfer/purge. Under these locks, one short tenant transaction reloads all authority, checks lease token/version/generation/current responsibility/send policy/purpose, marks one attempt sending with stable provider key and writes dispatch intent. Commit succeeds before remote POST. No DB transaction remains open during remote I/O, but session locks and checkout stay held.

After commit the transaction scope is closed. The gateway holds a distinct DispatchPermit: a non-serializable, non-transferable, one-attempt capability bound to its still-live session-lock handle/checkout, T/A, attempt/provider key and admitted generations. It is not a TransactionScope or a transaction proof. Only that gateway may consume it once to invoke ProviderPort send/start; release, connection loss, cancellation, reconnect or lease takeover invalidates it. A permit copied into a queue is not authority. Connections validates the local capability/handle and account binding; no callback/deep import from Connections into Messaging is allowed. Fresh result persistence uses a new TransactionScope under the held locks, never the committed scope. Detected connection loss/cancellation before network initiation forbids initiation. Connection loss during an initiated request yields unknown, even if no response arrives. A bounded HTTP completion or timeout is followed by an owning result transaction where possible; finally release exact session locks and verify clean connection state, or destroy connection. Pool release may never leak session locks, tenant settings or role. No automatic reconnect resumes the POST.

Revoke X winning first causes gateway revalidation to deny: zero new POST. Gateway S winning first admits a request before revoke; revoke waits for bounded dispatch termination. A timeout may leave an already initiated provider request completing later; that remains unknown/reconciliation, not a promise to cancel remote processing. Revoke completion blocks later admissions and old lease takeover. The linearization point is gateway admission recorded with sending, not remote delivery: if a connection fails after admission, that already admitted attempt is potentially external even when initiation cannot be observed. It stays unknown and cannot be replayed. No claim of preventing all later physical processing of a pre-revoke admitted attempt is made; strict native-egress fencing requires the D09 single-writer adapter. A second worker encountering sending/unknown uses by-key lookup only. Native single-writer fencing is independently required by D07/D09: this lock does not fence another deployment/database or provider-internal pending work. Calls use the same control-operation admission protocol; PCM streaming uses D05 lease/refresh expiry, not a DB lock held for the entire call.

Primary references retrieved through SSH on local 2026-11-09: [PostgreSQL 18 explicit locking](https://www.postgresql.org/docs/18/explicit-locking.html) documents transaction/session advisory locks sharing conflicts, session lifetime and lock-pool limits; [transaction isolation](https://www.postgresql.org/docs/18/transaction-iso.html) documents statement snapshots under READ COMMITTED. No claim that pg/Drizzle adapter APIs have already been implemented or verified.

## 5. Operation/commit matrix

Every row uses §4 and current D02 predicates specific to the operation. Workspace/identity/access/integration authority is checked before any command replay projection. Rollback means zero mandatory writes/events; optional diagnostics are separate. HTTP code/error names belong to MB4-019 global mapping, including legacy 410; foreign resource/version/existence never enter an error.

| Operation / coordinator | Authority owners and one transaction write set | Locks/CAS and external boundary |
|---|---|---|
| Provision tenant / administration | Platform principal; workspaces reserve intent/create inactive tenant; identity create eligible owner; access initialize groups/revision; workspaces activate only after all required DB state exists | Rank0 then new T10X; one connection; rollback leaves no partial active tenant. Non-DB namespaces from durable provisioning work remain initializing until verified. Retry same intent/IDs, no copied customer data |
| Owner/user/group/account authority edit / administration | Workspaces+identity+access, connections as applicable; cardinality/use checks through facades; all owning writes+access revision+producer intents atomic | T10X then sorted resource locks; expected config; last eligible owner cannot disappear. Revoke does not scan/rewrite all message payloads or synchronously depend on realtime |
| Send enqueue / messaging | Fresh authority/route; media validates uploader/subject/generation attachments in same scope; messaging inserts command+message+attempt+outbox+intent | T10S,A20S,S30X,resources40,command50; compare subject/assignment/generation, unique key. Commit returns accepted intent, zero provider POST yet |
| Outbox claim/dispatch / messaging gateway | All owners rechecked; owning outbox lease claim and sending transition; provider result updated by same owner | Candidate read unlocked; lock plan then conditional claim, never lock inversion via SKIP LOCKED. §4.3 gateway holds fences across one bounded initiation; crash→unknown/by-key |
| Ingest/ACK / messaging | Connection binding/cutoff; messaging inbox+canonical message or receipt+checkpoint+intent; media descriptors/jobs via facade in same scope | T10S,A20S,subject30X,resources40,inbox50. Reject/suppress stale generation/tombstone; ACK only after full commit. Story/call-history events follow their own owner logic without message counters |
| Claim/takeover/close / messaging | D02 operation-specific role/active-session predicates; messaging responsibility, subject version, eligible pending facts/history group and intent | Subject X; one-active partial unique, expected version/assignment. Two start commands cannot create two sessions; takeover/close semantics are not inferred from generic send ownership |
| Transfer / messaging | Access validates tenant destination (not necessarily actor membership); messaging closes active reason=transfer, records reply exceptions, assignment+subject revisions and intent | Subject X, expected assignment; actor may lose access; fresh safe outcome. Old queued dispatch fails new owner/assignment even if formerly permitted |
| Bind/rebind / messaging | Both subject ACLs, D02 admin/same-group branches; messaging moves conversation/message/call-history references, preserves historical session groups; media updates owned resource references; integration scope transition via facade when required | T10X when replacing an existing embed scope, otherwise T10S; full sorted source+target subject plan, expected versions; existing active target/incompatible group closes old responsibility reason=binding. One shared commit; rollback no half-bind/scope |
| Archive/purge / messaging | Admin branch; stable deletion snapshot; messaging generation/boundary/tombstones, session closure, commands redaction, cancel/suppress sends, history erasure; media invalidate and durable cleanup intents | Subject X + generation/deletion CAS; gateway shared lock blocks until admitted send boundedly finishes. Preserve unknown evidence; no claim remote cancellation. Commit precedes file deletion; archive preserves history |
| Exact read batch / messaging | Current+historical ACL and active responsibility owner; messaging inserts all valid receipts and updates authorized projection | Subject X, generation+assignment+session checks; illegal member → zero rows. Provider receipt update separate monotonic owner operation |
| Media stage/complete/download / media-entrypoints | Access + MessagingFacade derives resource proof; MediaFacade owns staging metadata/normalization/file jobs; proof checked again after filesystem/network await before commit/bytes | Acquire authority/resource before each effect publication; staged orphan cleanup durable. Purge first makes completion obsolete; cleanup only private immutable tenant key |
| Community open / messaging, refresh / media-entrypoints | Media owns snapshot/joined proof; messaging authorizes existing child or admin creates ordinary unassigned conversation | Account+subject keys sorted; stale metadata cannot grant ACL or invent message/session; post-await discovery rechecked |
| Launch/exchange/scope transition / integration-entrypoints | Access current facts + messaging authorized scope snapshot; integrations one-use consume/create scope or replace revision | T10S for new launch/exchange; T10X planned from the start for replacement/revoke of an existing scope, then relevant subject/resource; scope replacement atomic with bind when required. No cookie fallback or union; expire/revoke before commit → zero bearer |
| Live call control / calls | Access+connections+messaging current authority and D02 acquisition/control branch; calls reserve/ticket/lease intent | Same ordered plan, exact login/responsibility/assignment/generation; external control through §4.3; purge invalidates via fresh messaging proof without reverse import |
| Durable call-history ingest / messaging | Connection binding+known conversation+purge/history rules; messaging lifecycle revision/conflict/publication and inbox/checkpoint | Subject X; terminal-first produces start then end once; zero new chat for unknown peer and zero message/unread/preview effects |
| Revoke / administration or integration-entrypoints | Owning identity/access/workspace/integration revision changes + durable privacy intent | T10X first; conflicts with enqueue/dispatch/read fences. Old response cache no authority; resumed tenant does not revive old lease/session automatically |

## 6. Event and job inventory

Envelopes are private proposals: eventId, schemaVersion, producer, tenantId, aggregateId/type, aggregateVersion/generation, occurredAt, correlationId and minimal reason code. No body/preview/phone/provider credential/raw token. A required reference may be an internal opaque ID; external wire hints remove it. Contracts and safe error mapping are MB4-019's responsibility.

Default durable consumer: claim by producer+T+eventId+consumer with lease token, commit consumer state+receipt in one scope; ACK producer after consumer commit. Crash between commits replays into receipt uniqueness. Retry only idempotent local action; 3 immediate transient attempts then durable scheduled backoff; poison payload becomes quarantined/dead-letter with operator visibility, never a silent success. Cleanup/transient media retain retryable work; do not discard unknown provider state. Concrete backoff/budgets integrate D10 and worker tasks.

| Intent/job | Producer/business owner → consumer | Binding/order/dedup and checkpoint | Privacy, failure and terminal state |
|---|---|---|---|
| authority/lifecycle/scope changed | identity/access/workspaces/integrations → realtime/calls/cache invalidators | T+producer+event, relevant revision; owner change+intent same commit; receipt per consumer | Restricted IDs/revision only; current revision check is synchronous so notification loss grants nothing; terminal acknowledged or quarantined |
| conversation/responsibility/bind/transfer changed | messaging → realtime/projections | T+subject+version/generation; ordered subject lock, per-event receipt | No content; old subject scope not leaked; refresh current authorized state; acknowledged |
| outbound dispatch/reconcile | messaging → messaging worker+connections ProviderPort | T+A+message+attempt+provider key, lease token; one provider intent | Body stays private owning storage/authorized provider call, not business notification. queued→sending→accepted/failed/unknown; unknown only lookup, explicit proven-failed retry creates new attempt |
| connector ingest/ACK | messaging owns backend inbox; connections adapter owns native event ledger → messaging/media | T+connector+A+event; separate canonical key; checkpoint+descriptor same commit | Private normalized event payload validated; no ACK-before-commit; committed then acked; malformed quarantined without fake canonical message |
| receipt reconcile | messaging → own status/read projection | T+A+peer/message identity, monotonic version/watermark; early receipt durable | No downgrade delivered; no fabricated provider read; applied/obsolete/quarantined |
| media fetch/normalize/complete | media → media-entrypoints worker | T+A+attachment+generation+purpose; lease; canonical inbox references same descriptor | Private key/descriptor only; recheck after await; available/failed/unsupported/obsolete, staged file cleanup recoverable |
| object cleanup | media → media worker | T+opaque object key+purge generation, unique cleanup job, conditional lease | No arbitrary pathname; missing file idempotent success; delete failure rescheduled, never resurrects message; deleted |
| story expire/revoke/GC | media → media-entrypoints/cleanup | T+A+author+story+original expiry/revision; separate object namespace | No message counters; replay cannot extend TTL; revoked/expired→GC pending→deleted |
| community refresh | media → media-entrypoints | T+A+root+snapshot generation, one conditional refresh job | Bounded metadata, no child ACL grants; stale/partial retained safely; refreshed/failed/obsolete |
| live call reservation/lease cleanup | calls → calls/connection adapter | T+A+call+login/session/generation+claim token; native reservation bound | No PCM persistence; stale/expired closes authority; external unknown reconciled, no redial; ended/expired/unknown |
| call-history ingest/publication | messaging → own timeline/realtime | T+A+provider generation+call identity+revision; separate start/end stamps | No fabricated WA/MAX durable history; terminal immutable; applied/duplicate/conflict/suppressed |
| realtime publish/client observation | producer journals → realtime → authorized personal channel | Pending state scans, per-event ACK and client revision; no MAX(sequence) checkpoint | Minimal refresh/privacy hint; outage retry, reconnect refetch; duplicate/reorder allowed; delivered/obsolete |
| audit/account-log append | operation owner → audit | T+correlation/action+dedup interval, optional savepoint; separate denial append | Strict redaction; failure cannot undo successful business command; recorded/throttled/failed-safe with diagnostic metric |
| provisioning/stop/recovery maintenance | workspaces/connections → named owner workers | Immutable provisioning intent or T+A+generation; stage checkpoint; single writer | Secrets stay native/private; inactive until verified, stop pending durable; completed/failed/quarantined |
| targeted legacy cleanup/import reconciliation | messaging and each state owner → authorized maintenance tooling | Explicit frozen manifest/cutoff/count hash; per-owner checkpoint | Default dry-run; no automatic destructive cleanup, real release gates separate; validated/applied only under authorization |

Realtime pending rows are discovered by state, not by increment-only global sequence: transaction A can reserve a smaller sequence and commit after B. Per-row pending scans eventually include A. Cross-producer total order is not promised; consumers use current versions and authorized reads. Timeline/call publication order is separate messaging-owned state serialized per subject, preserving microsecond/tie-breaker semantics.

## 7. Analytical race/fault walkthroughs

All IDs/states here are synthetic symbols, not customer data. Expected counts are normative and **NOT RUN**.

| Case | Initial state and interleaving | Expected final state / effects; evidence |
|---|---|---|
| W01 ownership/atomic rollback | T active, no command K; send inserts message then media/intent fails before commit | messages/outbox/attempt/command/intents for K all 0; provider POST 0. No other schema write commits independently. E1/E8, §5 |
| W02 cross-tenant/stale actor | Actor in A supplies B subject/account/media or stale membership/scope; retry old K | Protected rows/counts/current_version/old cached response revealed 0; new rows/effects 0. Safe denial before projection. E3/D01/D02 |
| W03 claim/claim | Subject v7 unowned; A/B both start expected7 | Sorted same subject X: one active session, v8; loser conflict, no second session, no history reassignment. E1 |
| W04 send/close or transfer | Queued M bound session S, assignment3; transfer wins subject X before dispatch | Old S closed, assignment4, immutable S.group unchanged; dispatch POST0, stale command safe failure. If dispatch admitted first, at most1 POST, then transfer commits; no post-transfer old-route admission. E1/E2 |
| W05 enqueue/revoke both orders | (a) revoke takes T X first; (b) enqueue commits before revoke X, dispatch later | (a) zero message/send; (b) one durable intent allowed but dispatch revalidation denies, POST0. A cached enqueue response cannot bypass revoke. §4/E1/E3 |
| W06 dispatch/revoke and crash | Gateway S admits K then provider receives POST; process dies before result; revoke later commits; lease expires | One POST; sending/unknown retains K, new worker performs by-key GET only; confirmed accept preserved if found. Lost reply never makes queued/new key. Already initiated remote effect not claimed cancelled. E2 |
| W07 idempotency/replay | Same T/actor/K/payload concurrently; then different payload/op; then rights revoked | One command/message/attempt/outbox; first two return same currently authorized outcome, mismatch conflict; revoked replay no original body/preview. Different tenant K never collides semantically. E1 |
| W08 commit/ACK boundaries | E received with media descriptor; crash before commit, or after commit before ACK | Before: message/inbox/job/checkpoint advancement0, ACK0. After: one message+inbox+job, checkpoint advanced once; replay no duplicates then ACK. Distinct event IDs sharing canonical message still one message. E2 |
| W09 bind/bind | A→B and B→A concurrent, initial versions supplied | Sorted actual lock keys prevent circular wait; one valid mutation, other stale/conflict/re-discovery; no partial media/history/scope mapping, original historical groups preserved. E1/E3 |
| W10 purge versus late completion | Subject generation5; purge commits gen6+tombstone+cleanup; media download/history/receipt for5 resumes | No canonical message/history resurrection and no downloadable stale object; completion obsolete, cleanup durable. Failed file delete leaves cleanup pending, not restored content; other tenant files removed0. E4/E5/E6 |
| W11 publication/consumer failure | Business commit creates event E; process dies before wakeup; consumer writes then loses producer ACK | Poll finds pending E; consumer retry dedup yields one projection effect; possibly multiple hints, no payload. Rollback publishes0. Sequence A-before-B allocation/after-B commit not skipped. E7 |
| W12 media/revoke after await | Authorized fetch starts; revoke/scope bind/transfer commits while storage/provider waits | Fresh gate detects change; old bytes/projection publication0, staged object cleanup queued. Already sent bytes not recallable; later Range denied. E5/D05 |
| W13 group deletion/last owner | Concurrent delete group vs assign reference; two owners concurrently disable each other | T X serializes: used group is not removed; at least1 eligible owner survives, loser conflict; zero copied grant sources. E3/D02 |
| W14 call-history terminal-first | Known peer, empty history; terminal snapshot then older start/replay | One history identity, at most2 service publications ordered start/end; no message/preview/unread; older snapshot cannot change immutable terminal fact. Unknown peer creates0 chats. E6 |
| W15 migration frozen boundary | Freeze user/worker/native egress, snapshot all owners; new V4 send or inbound ACK occurs after activation | Preserve exact keys/checkpoints/tombstones/revisions; simple old snapshot restore disallowed after effect. Reconcile or forward recovery; concurrent native writer count≤1. E9/D07 |
| W16 connection/lock sanitation | Gateway timeout/connection drop; normal pooled request from B follows A | Destroy unsafe checkout, no session lock/tenant/role leak; prior attempt unknown, no automatic POST; B receives only B. D01/§4 |
| W17 source invariant regressions | Late history, selected-empty, lower read watermark, story replay, call listing without responsibility | History not assigned invented session; selected-empty denies send; watermark observation unchanged; original story expiry; listing uses current ACL without blanket send/owner gate. E2–E6/D02 |

Deadlock argument: every operation acquires the same rank order, then sorted real advisory keys; no upgrade and no higher→lower acquisition. A discovered missing key aborts before continuing. Authority edits use T X before all resources, workers use T S before resource/job rows. Session dispatch and transaction locks share this same order and conflict namespace. This rules out the documented inversion, not every future implementation bug; DB fault tests must prove all actual writers comply.

Audit failure is intentionally separate: failed optional audit INSERT is contained in a savepoint, mandatory business state/intent still commits; auth denial audit runs after rollback in its own scoped append. A mandatory privacy/event intent failure aborts the business mutation. Diagnostic best-effort policy must never be applied to command/inbox/outbox/checkpoint/tombstone rows.

## 8. TARGET-003 prohibition coverage

| Constraint | Design evidence / rejected example | Required implementation verification |
|---|---|---|
| One shared package; apps isolated | @app/contracts DTO only; API entity import in web rejected | MB4-017/019 lint/import fixture, no new runtime package inferred |
| Backend layer direction/domain purity | Facade and opaque application port; Drizzle row in domain/public DTO rejected | Domain import AST/lint + adapter integration |
| Public index + abstract-class facades | §3 graph; #modules/media/infrastructure/table import rejected | Negative deep-import fixture; index exports inspection |
| No cycles/forwardRef | Leaf owners + three specific workflow entrypoints; Access↔Messaging and Media↔Messaging rejected | Actual graph/topological check and Nest DI startup; no facade callback hiding reverse owner dependency |
| Own schema/no foreign joins/FK | §2 matrix, per-owner same-connection adapter | Generated SQL ownership/FK inventory, repository query review and A/B DB fixtures; lint alone insufficient |
| Tiny technical platform/shared | TransactionRunner/clock/ID/error/logging only; global ACL policy or business dispatcher there rejected | Imports platform→modules forbidden, public scope no SQL/policy |
| Frontend layers | app→pages→features→shared; timeline imports calls feature rejected | MB4-067+ composition and import checks |
| Isolation/atomicity/recovery | §4–7; schema name or HTTP guard alone rejected | Actual role/RLS/SQL/lease/race/crash tests under MB4-020/021 and owners |

## 9. Downstream exact scope proposals and sequencing

Paths below are relative to prog. They are requested scope changes/clarifications for coordinator approval, not edits made by D13. Common exports/app.module/migration journal must have one serialized writer. No task is marked ready merely because it appears below.

| Consumer | Exact scope / decision needed |
|---|---|
| MB4-014 | Consume Accepted D13 revision and record remaining runtime/release gates; no DRAFT→APPROVED inference |
| MB4-017/020 | Add application ports apps/api/src/platform/database/transaction-runner.ts and transaction-scope.ts; infrastructure transaction-runner.adapter.ts and advisory-lock.adapter.ts. No business policy in these files. Own adapters receive opaque same-connection scope, RLS/context cleanup and dispatch checkout locks. Exact class split before coding |
| MB4-019 | Contracts preserve distinct versions/opaque external IDs; command uniqueness excludes operation, fingerprint includes it; private event schema vs wire hint; global compatibility error mapping incl410 |
| MB4-022 | Use modules/audit only, no modules/diagnostics persistence. Add apps/api/src/modules/audit/application/audit.facade.ts; place repository at infrastructure/persistence/drizzle-audit.repository.ts and mapper alongside, replacing proposed infrastructure/audit-repository.ts by explicit scope revision. Failure tests/savepoint owned here |
| MB4-023 | Own modules/workspaces domain/lifecycle persistence, WorkspaceFacade and lifecycle behavior only. No provisioning application/controller ownership; those belong to MB4-024. Preserve named lifecycle schema path and same-transaction participation |
| MB4-024 | Own apps/api/src/modules/administration/application/provision-workspace.use-case.ts and presentation/platform-provisioning.controller.ts, replacing proposed workspaces/application/platform-provisioning.ts and workspaces/presentation/platform-provisioning.controller.ts through explicit scope revision. Dependencies023/025/027 already provide required lifecycle/owner/platform authority; no new DAG cycle |
| MB4-025 | Introduce apps/api/src/modules/administration/administration.module.ts and index.ts plus application/manage-membership.use-case.ts and presentation/memberships.controller.ts. Initially import only available Identity/Workspaces facade capabilities; owner/membership persistence remains identity. No premature Access027/Groups028 import, no fake full authz PASS. Later consumers wire their actual capability only after their own prerequisites |
| MB4-028/029/030 | Later add administration/application/manage-groups.use-case.ts, revoke-access.use-case.ts, manage-tenant-infrastructure.use-case.ts and presentation/groups.controller.ts, revocation.controller.ts, tenant-infrastructure.controller.ts respectively. These owners serialize actual Access/Connections/reference-facade wiring as available. Do not require a future Messaging capability to bootstrap025; once that state owner is installed, its required reference checks must be installed too, with missing wiring failing readiness. No second state in administration |
| MB4-027/028/029 | Access policy composition reads only identity/workspace/integration public facades and its current group/send tables. access-policy.table.ts creates no duplicate identity/subject grants. groups-policy.table.ts owns current group relationships; revocation.table.ts only if it contains a genuinely owned revision/intent, not copies of other owners. Resource facts supplied by locked caller |
| MB4-030/044 | Connections owns native registry, capability/cutoff/account generation/binding; tenant-infrastructure table in access must not duplicate registry/secret state. Add apps/api/src/modules/connections/application/provider-dispatch.facade.ts and infrastructure/provider-dispatch-gateway.ts for non-bypassable permit/egress; compile against D09 ProviderPort, prove session-lock/network failure |
| MB4-035–048 | Existing modules/messaging remains single owner. No modules/conversations. MB4-040 owns one atomic create operation; MB4-047 extends same outbox/attempt rows. Connector-inbox and provider watermarks remain messaging. Media references plain UUID + owning facade, no foreign tables |
| MB4-053 | Producer-owned change-intent APIs plus realtime-owned delivery/observation; poll by pending state, not MAX ID. Add each producer's infrastructure/persistence/change-intents.table.ts and application/change-intents.facade.ts only when that producer first emits; serialize migration generation. No business rows in realtime |
| MB4-058/059/061/062 | Introduce apps/api/src/modules/media-entrypoints/media-entrypoints.module.ts and index.ts; application/attachments.use-case.ts, media-delivery.use-case.ts, rich-content.use-case.ts, communities.use-case.ts and presentation/attachments.controller.ts, media-delivery.controller.ts, rich-content.controller.ts, communities.controller.ts. These orchestrate messaging/access/connections/media; media domain/tables/jobs remain owner media. No resource-check callback creating hidden Media→Messaging cycle |
| MB4-063/064 | Live calls/tickets/leases stay modules/calls; consume messaging authority; no reverse import for purge. Revoke/purge immediately fails new proof, asynchronous stop plus D05 lease expiration closes existing leg |
| MB4-065 | Move proposed calls/domain/call-history.ts, application/call-history.ts, infrastructure/call-history-adapter.ts, presentation/call-history.controller.ts, infrastructure/persistence/call-history.table.ts to corresponding modules/messaging paths; repository placement finalized per database rule. Wire messaging/index.ts and messaging.module.ts, not calls ownership. Existing calls control unaffected |
| MB4-081/082/083 | Introduce apps/api/src/modules/integration-entrypoints/integration-entrypoints.module.ts and index.ts; application/integration-admin.use-case.ts, cabinet-sso.use-case.ts, dialog-embed.use-case.ts; presentation/integration-admin.controller.ts, cabinet-sso.controller.ts, dialog-embed.controller.ts. Storage/crypto/domain/owning facade remain integrations, no access/messaging import there. Atomic bind+scope replacement through one top workflow/same scope |
| MB4-090 | Map V3 company→workspaces; app_user/auth_session→identity; work_group/user_group/account_group/user_send_account→access; account/connector_config→connections; subject/contact/conversation/responsibility/message/command/outbox/attempt/inbox/cursor/reads/purge/call_history→messaging; attachment/story/community/GC→media; call_session→calls; integration*→integrations; audit/account_log→audit; realtime_*→realtime. Preserve IDs/revisions/native ledger+freeze boundaries |

No automatic new DAG edges are requested. Scope revisions for administration/media/integration entrypoints must be recorded before their implementation; these are cycle prevention and ownership corrections, not new product capabilities. Unit scope growth is split into serialized per-task milestones by coordinator. MB4-015/021 must supply exact Docker Make runner and race/SQL fault specs; no recipe is invented here.

## 10. Document verification and acceptance record

D13-r2 is Accepted by delegated supervisor decision after the complete r1 review and explicit conditions below. The executor checks: exactly three named files written; UTF-8/newline/whitespace; all relative markdown links; unique owned family rows; required operation/event/job/scenario coverage; graph acyclic; no claimed runtime PASS. Result includes hashes and actual commands. make check/build/tests/provider I/O are NOT RUN because this task creates architecture/evidence only.

Final input reconciliation consumed exact Accepted MB4-003/004/007/010 ADR/evidence/report hashes, including D02 r4 NULL/claim gates and D05 operation-specific media/call gates. Supervisor reviewed the exact r1 pair, accepted the scheme and required three clarifications now fulfilled in r2. Reviewed bytes are preserved in result history. This is document technical acceptance; shared scope updates and implementation/runtime/live gates remain separate.

### Exact finalized upstream pins

| Artifact | Revision | SHA-256 |
|---|---|---|
| prog/memory/decisions/0067-messagebox-tenant-isolation-design.md | D01-r2 | 49072160d7b98619e37627b81dba8a28a9617501f7d4fcb2e2bdfce7dee1a110 |
| prog/memory/plans/0067-messagebox-v4/decision-records/tenant-isolation-design.md | D01-r2 | 4ee9405e985d3f2d27a4fb291763f06aa26296f924cf5d3332831a6bfe644753 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-003.json | D01-r2 | 398a02cc5ea3abde3fbe3f29b5984e9c3cf217faee214f3a048ca6300a226d2d |
| prog/memory/decisions/0067-messagebox-role-scope.md | MB4-004-r4 | 383bf5362f963bcecd4424a7a24ea6acb8ac69f8838d17a23530f8056cd87da0 |
| prog/memory/plans/0067-messagebox-v4/decision-records/role-scope.md | MB4-004-r4 | 0ceedf568586e599b30a2a9711d6d83713bb9c129900b90713c88078d708a29b |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-004.json | MB4-004-r4 | a580e1f097a01130f8483b323e9d6991bf48402ec6d8df0b27fcbd6d253746df |
| prog/memory/decisions/0067-messagebox-transport.md | D05-r3 | 938e58a5e558975ac5b3a6e69ef1cc2f225bca31340b651f034c81593ae3f553 |
| prog/memory/plans/0067-messagebox-v4/decision-records/transport.md | D05-r3 | 68fe2f79b07c4e008b08495bfe7827f53d6ab05293d65e7c0c00e9bbdd7d80c4 |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-007.json | D05-r3 | 7ad3eabeaf1b96c05f4d3cd07eac1707e449fc2fb44b1ea5df914340b1d3503e |
| prog/memory/decisions/0067-messagebox-migration-policy.md | D07-r2 | 4a2560b89f4b8e07a0265f5dc6f93a3fa5c82094e6b7923a61a5a85c2a2ae0a4 |
| prog/memory/plans/0067-messagebox-v4/decision-records/migration-policy.md | D07-r2 | bc90aa5027bba457c072520d9a9faefc810180f5b793f5030c20ab2005020dad |
| prog/memory/plans/0067-messagebox-v4/execution-run/results/MB4-010.json | D07-r2 | cc100c8916a7c9f514cb263843cbf55367c2bed81efa3876029c7d061123c231 |

## 11. D03/D04 staged renewal and workflow handover

This is a supporting compatibility check requested by supervisor, not a new immediate DAG dependency. [Accepted D03](../../../decisions/0067-messagebox-sso-protocol.md) and its [evidence](sso-protocol.md) define lineage/scope/expiry and fresh external authentication. [Final D04-r2 distribution evidence](sdk-distribution.md) now fixes the two-proof same-frame HTTPS handoff; exact wire DTOs remain MB4-019/082. The abstract same-origin staged-successor mechanism below supplies concrete atomicity for MB4-019/082/087.

**Ownership:** integrations owns lineage ID/generation/status, predecessor and staged successor, consumed launch/code hashes and activation outcome. Calls alone owns call authority/session-binding/lease; media alone owns permitted upload/workflow references. Browser-only drafts remain browser memory. No second lineage in identity/access, no browser role assignment.

1. **Stage:** fresh external authentication/assertion and current mapping establish the same external-session lineage, tenant/user/membership/integration/purpose. A new jti/code is obtained through fresh authenticated server-to-server launch, then the trusted backend presents that fresh code to stage its hash and authorized metadata with bounded D03 expiry. Replacement selector alone proves nothing. Staged candidate has no bearer and no general data/control authority. Old bearer keeps its original hard expiry. Request scope is intersected with prior scope and current rights.
2. **Same-frame HTTPS exchange:** the existing iframe creates a bound non-authorizing intent selector using its current bearer over MessageBox same-origin HTTPS. Parent postMessage coordination carries selector/correlation only, never a bearer/code/assertion or authority fields. The trusted backend stages the fresh code after external authentication. That same iframe finalizes through authenticated HTTPS with its exact predecessor bearer plus selector; server requires both staged fresh-code proof and current-session proof, consumes once, and returns the bearer only in this response. Ordinary bootstrap exchange rejects a renewal-intent code. Iframe identity/DOM/src do not change on timely renewal. Exact channel/nonces/wire DTO are MB4-019/082.
3. **Activate atomically:** integration-entrypoints plans T10X plus sorted subject/call/media/lineage resources, then rechecks both credential lifetimes, lineage generation, current identity/scope, responsibility, assignment and dialog generation. It invokes IntegrationsFacade to consume/activate the unique successor and supersede predecessor; CallsFacade may rebind only an explicitly authorized same-call workflow; MediaFacade may rebind only eligible existing uploader/workflow references. Owner writes and durable invalidations share one transaction/connection. Invalid references are not silently carried; activation result explicitly states which workflow was denied. If mandatory handover fails, rollback all activation writes. No duplicate call start/send/bind/transfer is issued.
4. **After commit:** the current same-origin UI swaps only to the confirmed successor authority and epoch. A permitted draft may stay in memory. New HTTP/WS/Range requests and renewed call leases use new authority; old tickets are invalidated and newly authorized tickets are issued as needed. No promise of gapless audio: a media leg may stop/reconnect. Dispatch locks are held only for a bounded control initiation/completion, never the lifetime of WS/PCM streaming.
5. **Revoke wins:** current-lineage logout/revoke uses T10X, increments lineage generation and revokes current predecessor/successor, pending codes and descendant tickets/subscriptions/call authority. If it commits first, activation sees tombstone and creates zero active successor. If activation commits first, revoke follows the lineage and revokes the successor too. Independent explicit lineages/devices are unaffected unless the separate broader revoke policy applies.
6. **Expiry/failure:** no activation from an expired/revoked bearer; staged expiry or failed fresh authentication does not extend predecessor expiry. At old hard expiry without a committed usable successor, cleanup closes the context. Lost final activation response never repeats bearer material. The protected context closes while D03 authenticated recovery determines state; no fallback to a superseded predecessor or selector-only bearer retrieval. Known pre-finalize outage may retain valid old authority only until its unchanged hard expiry. Late frame responses cannot revive old epoch.

| Additional walkthrough (NOT RUN) | Expected final state/effects |
|---|---|
| W18 two renewals with one expected lineage generation | One active successor after CAS; other attempt returns its authorized known status or stale conflict; zero repeated message/call-start business commands |
| W19 stage→logout→activate | Lineage tombstoned; active successor count0; pending code cannot exchange; draft/media cleanup required |
| W20 activate→logout using predecessor lineage context | Successor is also revoked; active descendants0; no stale ticket/lease continuation beyond D03/D05 authorized expiry/fallback |
| W21 activation reply lost | Same persisted activation outcome, successors≤1; bearer is not replayed, protected context closes until authorized D03 recovery; no duplicate sender/provider command |
| W22 scope/bind/transfer changed while staging | X gate serializes change; activation reauthorizes current subject/scope/responsibility; no union or old-route call/upload transfer |
| W23 slow PCM/long call | Control dispatch checkout released after bounded request; media socket retains no DB connection/advisory lock; lease/current authority governs continued media |

Scope proposal addition: MB4-082 gets apps/api/src/modules/integration-entrypoints/application/activate-successor.use-case.ts and apps/api/src/modules/integrations/application/renewal-lineage.facade.ts; owning persistence in existing cabinet-sso.table.ts. Calls and media expose narrow same-transaction handover methods in their public facade scopes; implementation of those methods belongs to MB4-063/064 and MB4-058/059 respectively with coordinator-approved serialized scope. No call-history writes or new package are needed.

Supporting input SHA-256 at this review: D03 ADR b9da49302f39473e0999c25a6dcdec6621696e7b6bfb474c9c1c23dee5ddd4c9; D03 record 60e32978dbf565839db1b51606d9c3d4fe51c1fc87a27a19f64b750c265a48e5; D04 record observed initially 5fff2aba4afb9d7dbccd517d5a1917cbca9e74611afbd5fe1d242345e3474dbd before clarification. Final D04-r2 record SHA-256 397692fc9ea15148174ad73a10e17016ce5bbab3bc5b6984512ffd397cee9ad7, ADR 413a0167ca67add7b860366eb16532ab11a41a07bf36ab9b014c3dc4489125ce, final report 7f6ef535277d1aaa5245762729939205f476feddf633682158202ec0d85508e5 were read/verified for the same-frame two-proof HTTPS handoff. Exact wire/browser runtime evidence remains downstream; no extra immediate DAG edge is added.

## 12. D13-r2 acceptance provenance and fulfilled review conditions

Actual decision maker: supervisor /root, same-task message /root → /root/implement_mb4_013, 2026-11-09. No transport message ID supplied. Supervisor explicitly said he read the entire r1 ADR/record and accepted the core architecture conditional on three concrete clarifications. Reviewed hashes: ADR 2d2def8f32201fdd3c679efdf97f45290fe6bcc24d214f55ca981c02cd109cd2; record 78cbb8f7f218593c86ed1852d086f4cc61e49a640c243575a73cded01e7dd88b.

| Condition | Exact fulfillment in r2 |
|---|---|
| Provisioning workflow/controller owned by024, lifecycle persistence by023 | §9 separate023/024 rows; MB4-024's actual dependency list019/023/025/027 read; no provisioning work assigned early to023 |
| Administration025 must not force task-cycle through027/028 | §3 final-vs-staged graph and §9 task-scoped wiring;025 uses only existing Identity/Workspaces. Later tasks install their capabilities and prove readiness; missing stages have no product PASS |
| Closed transaction proof differs from post-commit permit | §4.1 permanently closes scope; §4.3 distinct live-handle-bound, non-transferable, one-attempt DispatchPermit; fresh result transaction, no Connections→Messaging callback, no DB connection for PCM lifetime |

The executor also reconciled finalized D04-r2 same-frame HTTPS two-proof handoff in §11 as requested earlier. No scope/authority expansion or unrelated changes were introduced. Conditional supervisor acceptance is fulfilled and recorded as Accepted / completed_with_limitations. This is not a personal owner signature and not a claim that the supervisor read uncreated r2 bytes. Exact final hashes and repeated document checks are in the execution result; reviewed r1 full bytes remain there. Shared registry/task scopes/rules and implementation are untouched.


## MB4-039 bounded unread-list snapshot exclusion — 2026-11-13

Decision maker: coordinator /root under the owner's current autonomous development and technical-decision delegation; this does not claim a separate owner signature on these bytes.

The existing full authorized dialog-list snapshot includes unread counts before cursor fingerprinting. Its account set can exceed the unchanged 128-key lock-plan bound. A page-first count, truncated account set or independent unfenced cutoff read would alter accepted list semantics.

Approve one narrow stronger-lock path: the local dialog-list snapshot takes rank10 tenant-authority **exclusive from the outset**, retains genuine Access authorization and the existing transaction/lock deadlines, and releases it with that transaction. It may collect only H-visible unread-relevant account IDs and read Connections-owned cutoff facts in batches of at most100 through a separate facade method that asserts the live rank10 exclusive lock. The existing per-account HistoryAccountsFacade.read contract still requires every rank20 lock and is unchanged.

Every protected writer must continue taking its rank10 gate. Thus the list's exclusive gate stabilizes relevant account/message/session/receipt facts without an unbounded rank20/30 lock plan. No locks confer content permission, no cross-schema SQL is introduced, no resource-lock requirement is relaxed for ordinary history/readmark/dispatch workflows, and no shared-to-exclusive upgrade is allowed. Contacts uses a separate projection and retains its existing lock behavior.

This trades same-tenant read/write concurrency for one bounded coherent list projection. The existing 5000ms transaction and1000ms lock-acquisition maxima remain hard limits, not measured latency guarantees. Tests must cover130+ actual accounts, complete snapshot/cursor semantics, relevant versus irrelevant NULL cutoff, actual same-tenant contention in both orders, and different-tenant progress. Failure must remain explicit rather than truncate or invent zero counts. Preview/unassigned behavior is outside this narrow correction.


## MB4-040 outgoing command ownership refinement — 2026-11-14

Root technical acceptance under current execution delegation: Messaging reuses dialog_commands common tenant+actor+key ledger across session/transfer/binding/send operations. Messaging owns outgoing_outbox/send_attempts, immutable original sender/authority context and atomic local enqueue; attempts are1:N, exactly one initial attempt040, replay reads current authorized status without dispatch/retry. change_intents remains atomic producer journal, not work queue. Actual uploader authority absent means nonempty production send attachments fail closed; reference facade is not uploader grant. Worker/reconciliation041/047 and Media058/060 remain forward owners. Exact contract and qualifications: memory/decisions/0067-messagebox-outgoing-command-contract.md. No new reverse module edge or provider I/O in transaction.
