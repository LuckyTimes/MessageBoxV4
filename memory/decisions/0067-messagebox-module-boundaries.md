# 0067. MessageBox D13 — module ownership, transactions and durable work

- Status: Accepted — delegated technical acceptance.
- Revision: D13-r2; date: 2026-11-09.
- Task: [MB4-013](../plans/0067-messagebox-v4/tasks/MB4-013.md); FR-025, FR-027, TARGET-003.
- Decision maker: supervisor /root under delegated technical mandate, 2026-11-09; executor recorded the decision after fulfilling three explicit conditions. No personal owner approval is asserted.
- Authority: [execution brief](../plans/0067-messagebox-v4/execution-run/brief.md) supersedes historical planning-only text.
- Evidence, exact inputs, races and scope handoff: [D13 record](../plans/0067-messagebox-v4/decision-records/module-boundaries.md).
- Supersedes: —. Existing modular-monolith/schema ownership ADRs remain in force.

## Context

V3 commits message, command, outbox and attempt together; ingress commits inbox, message, media descriptor and checkpoint before ACK. Responsibility, historical ACL, routing assignment and purge generation are coupled to these transactions. The backend and operations audits identify those invariants at source c5148946340d06c9549ea3a539daab723c88fad5. Source/runtime was not reread or executed by this task.

The proposal in architecture.md calls this bounded context conversations, but downstream scopes use modules/messaging. Creating both would produce competing message/outbox authorities. The same issue affects calls history, audit/diagnostics, and a central AccessFacade that imports all the modules which depend on it.

Initial review saw prepared inputs. Final preparation consumed Accepted D01-r2, D02 MB4-004-r4, D05-r3 and D07-r2 with exact ADR/evidence/result hashes. All dependency gates are closed. Supervisor acceptance is recorded below with exact reviewed r1 hashes and fulfilled conditions. Changed predecessor bytes require re-review.

## Accepted decision

1. **One dialog context, physically messaging.** Logical Conversations = modules/messaging, PostgreSQL schema messaging. Do not create a second conversations schema/module. It exclusively owns subjects, contacts and source bindings, conversations, responsibility and immutable historical groups, messages, local/provider reads, dialog command ledger, send attempts, outbound outbox, connector inbox/checkpoints, routing/reply exceptions, purge/tombstones and durable Telegram call history/publication stamps. MB4-040 defines message+command+attempt+outbox creation through one owner; MB4-047 adds worker claims/state transitions to that same storage. Neither creates a second writer abstraction.

2. **Current authority has explicit owners.** Identity owns local users, credentials/auth sessions, tenant memberships, roles and owner grants. Access owns work groups, user-group/account-group memberships, selected/inherit send policy and tenant access revision. Workspaces owns lifecycle/provisioning intent and lifecycle revision. Integrations owns integration/mapping/launch/session/scope revisions. Connections owns account registry/configuration/capabilities, account generation and native runtime binding. Messaging owns current subject assignment, responsibility and historical snapshots. Access does not mirror identity grants or dialog ACL rows: it composes facts and evaluates policy. Historical session/message groups never become a second writable current membership source. Preserve exact D12/D02 semantics: responsibility.group_id and already non-NULL message.history_group_id cannot be changed; initial NULL→group assignment remains allowed by the evidenced claim/transfer/bind rules.

3. **Separate independent lifecycles.** Media owns attachment descriptors/storage/jobs/cleanup, story metadata/TTL/revocation/GC and community snapshots. Messaging keeps canonical content and references, never file paths or a second attachment table. Calls owns live control authority, tickets and leases; durable call history remains messaging-owned. Audit owns durable sanitized audit/account logs; platform logging is technical diagnostics without another business schema. Realtime owns delivery/observation state for private hints, not the authoritative message or business event.

4. **Keep dependency graph acyclic through explicit workflow entrypoints.** Leaf owners export abstract-class facades with plain DTOs and an opaque application transaction handle. Tenant administration, integration entrypoints and media entrypoints coordinate their relevant owners without tables of their own; they contain only the corresponding workflows, not a global business dispatcher. Messaging can call MediaFacade, while MediaFacade never calls messaging. Integration storage can be checked by AccessFacade; integration launch/exchange workflows live above both access and messaging. Calls can query MessagingFacade; messaging invalidates live authority through its generation and durable events without importing CallsFacade. The exact graph and affected paths are in the record.

5. **One connection and one transaction for one database operation.** A small technical TransactionRunner/TransactionScope application port carries tenant binding, lock plan and connection identity; only owning infrastructure adapters can unwrap the connection. The coordinator opens the transaction once and passes the same opaque scope through every owning facade. Facades neither open nested independent transactions nor commit. Savepoints are allowed only for optional diagnostics or documented recoverable local substeps. An owner failure aborts all mandatory writes, including durable work intents. Cross-schema joins/FKs/raw SQL, foreign table exports, deep imports, domain framework dependencies and global business state remain forbidden.

6. **READ COMMITTED plus explicit common fences and constraints.** Before any protected query, acquire the complete deterministic lock plan and then read current authority. Tenant authority lock is shared for normal operations and exclusive for lifecycle/credential/role/group/send-policy/integration/account authority changes. It is per tenant, not a platform-global lock. Subject/resource locks serialize claim/send/transfer/bind/purge; complete rules are in record §4. Changes discovered after locking require rollback and bounded restart with a new plan, never lock upgrades or late earlier-ranked locks. Unique constraints/CAS enforce one active responsibility, canonical identities, command uniqueness and monotonic revisions. This is a new explicit MessageBox choice, not inherited TakeRoom behavior.

7. **External egress uses the same fence.** Enqueue commit does not authorize a future provider effect. A controlled dispatch gateway acquires session advisory locks compatible with normal transaction advisory locks, revalidates in one scoped transaction, commits sending+attempt+permit, and keeps the session locks while initiating the bounded provider request. Revoke needs conflicting locks. No other worker/native bridge may initiate that user command outside the gateway. A timeout/crash is unknown and is reconciled using the same provider key; lease expiry never authorizes another POST. Gateway locks use a checked-out connection with no open transaction during remote I/O and mandatory unlock/destroy on release. D09/MB4-044/047/063 must implement and prove this protocol before side effects are enabled.

8. **Durable intent before wakeup.** Each producer owns its change-intent rows in its own schema, committed with the business change. These journals differ from messaging's sole provider-send outbox. A dispatcher polls pending committed rows through public owning facades; acknowledgement is per event/consumer, not MAX(sequence). In-process notification after commit is optional acceleration. No message broker or new package is required by this ADR. Realtime wire hints contain no body, preview, count, hidden resource ID or credentials. Business envelopes are private, versioned and minimal; names are proposals until MB4-019.

9. **Recovery preserves meaning.** Distinct subject.version, assignment_version, dialog_generation, access/config/scope/account revisions and provider keys remain distinct. Replays reauthorize before returning an outcome. After purge, tombstones/generation suppress late ingest/media/call-history completion. Media deletion runs from durable cleanup after commit; failure cannot undo purge or delete another tenant's object. D07 freeze includes SQL ledgers, native state, ACK, jobs and files; post-effect rollback requires complete delta or forward recovery.

## Alternatives considered

| Alternative | Assessment |
|---|---|
| Contacts and strongly coupled dialog state together in messaging | Recommended. Bind has one owner, sorted subjects and unchanged historical snapshots; extraction moves one larger bounded context. |
| Independent contacts owner + transaction-aware facades | Feasible with the same shared connection and a top bind coordinator; adds locks, reference validation and coordination for little evidenced independent behavior. Not selected. |
| Current group grants in identity | Feasible if all group/send relationships move there, with access stateless. Larger identity scope and changes to MB4-028; not selected. |
| Current group grants in access, identity membership/role separate | Recommended: matches task scopes, one writable source per fact and an explicit same-transaction composition. |
| Current grants in messaging or copies in several modules | First option overburdens dialog context; writable copies are rejected because revoke becomes inconsistent. |
| Messages in messaging, outbox/inbox/history in other schemas | Feasible only with a real shared transaction and more coordinators; no benefit demonstrated. Rejected here to minimize atomicity surface. Independent transactions are not atomic. |
| Tenant SERIALIZABLE everywhere without lock protocol | Does not stop remote side effects or solve authorization after await. More retry pressure; not selected. |
| Authority SELECT then remote await with no held dispatch fence | Rejected: revoke can commit before a stale new send. |
| External I/O inside the business transaction | Rejected for send/ingest: rollback cannot undo provider acceptance; connection/row locks would span network latency. |
| Global access facade imports every resource owner, each resource imports access | Rejected: an actual dependency cycle; forwardRef or hidden callbacks do not resolve ownership. |

## Consequences and gates

Per-tenant shared authority fences allow concurrent ordinary work but authority changes wait for bounded dispatches; bursty administration and long native requests can contend. Advisory-lock memory, checked-out connection limits and deadlock/timeout telemetry must be measured by MB4-020/021/012. No throughput/SLA is claimed.

Facade extraction into independent services is not a mechanical HTTP replacement for these atomic calls: it requires a new distributed consistency decision. Keeping module ownership now supports later extraction without pretending cross-database atomicity.

The record specifies exact downstream scope adjustments, including call-history ownership and three stateless workflow modules. They are proposals for coordinator serialization; this task edits no registry, task description, rules, app module, migration or code. Exact finalized MB4-003/004/007/010 inputs have been consumed; supervisor reviewed the complete r1 ADR and record and accepted the technical scheme subject to the three clarifications recorded below, now fulfilled in r2. Runtime race/SQL/provider evidence remains downstream, not a condition fabricated as PASS here.

## Revision history

- D13-r1: prepared under delegated execution; exact dependencies consumed; supervisor acceptance and scope handoff remain explicitly gated. No runtime tests, real provider sends, migration or cutover were run.

## Renewal integration addendum before supervisor review

Accepted D03 adds a server-owned renewal lineage; D04's same-origin staged-successor handoff must preserve it. Integrations owns lineage, pending code, predecessor/successor relation and generation. Integration-entrypoints coordinates fresh authority, one-use exchange and atomic activation, calling CallsFacade and MediaFacade only for approved workflow references. This adds outgoing edges from the top workflow to calls/media and no reverse edge. Full protocol and expected race outcomes are in record §11; exact wire contract remains MB4-019/082.

Activation and lineage revoke take tenant authority X at the start, then sorted resource locks in the same transaction. They cannot race past each other. Existing bearer hard expiry is unchanged; no expired/revoked renewal, no scope union, no old media-ticket reuse, no repeated send/bind/transfer. Gateway control dispatch locks end at the bounded control request; neither DB transaction nor DB connection/session lock is held for the lifetime of an audio socket.

## D13-r2 delegated acceptance and clarified implementation boundaries

Supervisor /root read the complete D13-r1 ADR (SHA-256 2d2def8f32201fdd3c679efdf97f45290fe6bcc24d214f55ca981c02cd109cd2) and record (78cbb8f7f218593c86ed1852d086f4cc61e49a640c243575a73cded01e7dd88b). Same-task message /root → /root/implement_mb4_013, 2026-11-09, accepted messaging ownership, split current grants, acyclic specific workflow modules, one opaque transaction, ordered tenant fences, durable journals/ACK and bounded dispatch, with three concrete conditions:

1. MB4-024 owns administration/application/provision-workspace.use-case.ts and its platform-provisioning controller. MB4-023 owns workspace lifecycle persistence/facade; it does not implement provisioning API early.
2. The diagram describes final architecture, not an added task dependency. MB4-025 assembles only available Identity/Workspaces capabilities in Administration; it does not require or import unfinished Access027/Groups028. Later owning tasks add their actual wiring serially. Missing capability stays unready and is never represented by a permissive fake or a full-product PASS.
3. A TransactionScope and all transaction-bound proofs close on commit/rollback. A post-commit DispatchPermit is a different non-serializable, non-transferable, one-attempt capability bound to the live session-lock handle/checkout. It never reuses a closed transaction, survives no reconnect/lease takeover and is consumed at most once. Connections validates this capability locally; it does not call Messaging back. Audio sockets hold neither this permit nor a DB connection/session lock for their lifetime.

These conditions are explicitly applied in record §§3–4/9/12. The finalized D04-r2 supporting handoff also clarifies §11: same existing iframe, fresh authenticated staged code plus predecessor-session HTTPS proof, one-use consume, no bearer replay after lost final response. Exact wire remains MB4-019/082. This aligns D03/D04 without expanding authority.

Full reviewed r1 bytes/hashes are preserved in execution result revisionHistory. R2 records actual conditional supervisor acceptance after conditions are fulfilled; prior reading of uncreated r2 bytes and personal owner signature are not claimed. Product/runtime/provider/live/cutover evidence remains NOT RUN; downstream implementation and shared scope/rule/wiring updates retain their own gates.


## MB4-039 bounded unread-list snapshot exclusion — 2026-11-13

Decision maker: coordinator /root under the owner's current autonomous development and technical-decision delegation; this does not claim a separate owner signature on these bytes.

The existing full authorized dialog-list snapshot includes unread counts before cursor fingerprinting. Its account set can exceed the unchanged 128-key lock-plan bound. A page-first count, truncated account set or independent unfenced cutoff read would alter accepted list semantics.

Approve one narrow stronger-lock path: the local dialog-list snapshot takes rank10 tenant-authority **exclusive from the outset**, retains genuine Access authorization and the existing transaction/lock deadlines, and releases it with that transaction. It may collect only H-visible unread-relevant account IDs and read Connections-owned cutoff facts in batches of at most100 through a separate facade method that asserts the live rank10 exclusive lock. The existing per-account HistoryAccountsFacade.read contract still requires every rank20 lock and is unchanged.

Every protected writer must continue taking its rank10 gate. Thus the list's exclusive gate stabilizes relevant account/message/session/receipt facts without an unbounded rank20/30 lock plan. No locks confer content permission, no cross-schema SQL is introduced, no resource-lock requirement is relaxed for ordinary history/readmark/dispatch workflows, and no shared-to-exclusive upgrade is allowed. Contacts uses a separate projection and retains its existing lock behavior.

This trades same-tenant read/write concurrency for one bounded coherent list projection. The existing 5000ms transaction and1000ms lock-acquisition maxima remain hard limits, not measured latency guarantees. Tests must cover130+ actual accounts, complete snapshot/cursor semantics, relevant versus irrelevant NULL cutoff, actual same-tenant contention in both orders, and different-tenant progress. Failure must remain explicit rather than truncate or invent zero counts. Preview/unassigned behavior is outside this narrow correction.


## MB4-040 outgoing command ownership refinement — 2026-11-14

Root technical acceptance under current execution delegation: Messaging reuses dialog_commands common tenant+actor+key ledger across session/transfer/binding/send operations. Messaging owns outgoing_outbox/send_attempts, immutable original sender/authority context and atomic local enqueue; attempts are1:N, exactly one initial attempt040, replay reads current authorized status without dispatch/retry. change_intents remains atomic producer journal, not work queue. Actual uploader authority absent means nonempty production send attachments fail closed; reference facade is not uploader grant. Worker/reconciliation041/047 and Media058/060 remain forward owners. Exact contract and qualifications: memory/decisions/0067-messagebox-outgoing-command-contract.md. No new reverse module edge or provider I/O in transaction.
