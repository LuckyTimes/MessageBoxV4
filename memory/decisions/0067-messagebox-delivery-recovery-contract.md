# MB4-041 delivery recovery — coordinator technical boundary

2026-11-14. Authorized task continuation; coordinator decisions, no owner signature. Existing040 and039 history remains unchanged. Exact schema and runtime gates remain pending.

## D041-1

Approve local-only routes and safe recovery DTO. GET is read-only/no-store and available to any CURRENT exact historical-message ACL holder, not original actor only. Existing command-ledger replay remains tenant+actor+key and exact current historical ACL. NEW retry requires immutable original actor+original active owned session; no admin bypass. Existing040202 unchanged. Define factual retryable separately from current caller eligibility/denial; no provider keys/native errors/identity leakage. Authorization transport never cookie fallback; POST Origin/CSRF enforced.

## D041-2

Approve strict captured-request retry fingerprint/common ledger variant with all submitted selectors and path messageId. Expected attempt ID must match durable current attempt plus internal revision CAS; different client keys cannot authorize two retries. Same-key replay performs no new lookup/new attempt and uses current read ACL, not new-send ownership. No text/attachments/key caller override; original attachments/message reused.

## D041-3

Approve only authenticated owning evidence: exact old provider key+tenant/account/conversation/original native identity+generation+attempt revision; failed and qualified retryable, or durable genuine-dispatch no-external-initiation account_disconnected evidence. Missing producer/not_found/timeout/ambiguity never authorizes. Account generation equality mandatory. Config version equality NOT blanket gate: fresh current authorization/policy/consent/readiness required; original immutable config stamp preserved; old lookup may not silently switch native identity after reconfiguration. Evidence shape/issuer/correlation still requires exact schema review before persistence.

## D041-4

Approve two-transaction external lookup workflow and fresh scope proofs/fences/CAS. No external I/O in DB transaction, provider POST, polling, or new key during unknown reconciliation. GET stays read-only; explicit application reconciliation facade for authenticated owning callers, no new public reconcile route now. Read existing transport timeout definitions first and report precise reusable bound; no arbitrary new SLA/config dependency. No actual lookup runtime until root runtime gate.

## D041-5

Approve deterministic fact projection: exact correlated delivered never downgrades; accepted+failed conflict retained suppressing retry and projecting accepted unless delivered proved. Canonical status may reflect genuine success of ANY exactly correlated attempt while current_attempt_status remains latest attempt's independent truth. Late success also suppresses future retry, preserving historical attempt failures and any duplicate-risk conflict. No stale observation overwrites current attempt or blind numeric ladder. Unknown never becomes failed without qualified evidence; queued/sending owned047.

## D041-6

Choose narrow Connections-owned verified nonserializable observation seam, production unavailable until actual bridge, controlled transport fixture labelled. No new HMAC/config/ingress;039peer-read and STOP-only permit untouched. Token is issuer-bound scoped evidence, not mutable client verified:true, not transferable TransactionScope proof. No dependency addition.

## D041-7

Approve append-only early-event storage principle, pending EXACT schema. Tenant/account/native identity/generation/conversation must be owning-authenticated even before local message. Correlate exact server-issued key or unique scoped external identity with authoritative linkage, never generic peer echo. Retain changed-payload same-event collision as durable conflict, so schema must not simply reject and lose conflicting fact under unique event ID. Specify event/digest/idempotency/conflict semantics and safe provenance metadata. No duplicate message/attachments. Production ingress absent must remain explicitly unavailable.

## D041-8

Approve existing attempts revision/evidence/safe-status and outbox pointer update principle only. Exact fields/checks/FKs/indexes/nullability/invariants/UPDATE privileges must be proposed and root approved BEFORE editing table definitions, inventory or generation. Root alone installs inventory/runs existing generator+migrate; preserve040_001. No lease or duplicate ledger.

## D041-9

Approve known-target T10S/T20S/T30X/T50 deterministic keys, same-subject serialization plus durable attempt revision CAS. Unknown-target early receipt can acquire account X from outset only with independent actual tenant/account owning authorization; complete replan when subject found, never lower-rank late lock/upgrade. Need precise handoff/no gap double-application story in schema proposal. Existing5000ms transaction/1000ms lock bounds.

## D041-10

Approve no arbitrary pruning/TTL/backoff/autoretry. Verified per-channel support and exact correlation required; provider names/profile advertisements alone insufficient. Preserve039provider_read/local read/unread and message sender/time/content fallback. Future purge042 must receive explicit new append-only storage linkage, not reverse gate.

## D041-11

Approve native test intent only; no runtime/build/DB writes yet. Own finite041 auth budget/new UUID required,04016 exhausted. Real Make/Docker native app/migrated DB + clearly controlled observation transport, no live sends. Actual047dispatch leases/SDK remain forward qualification, no fabricated PASS or reverse gate.


## Exact schema and boundary approval — 2026-11-14

Coordinator accepts schema-proposal-003 (SHA294dafd79a0dbb4b927aa074bdea31ff9f9f966cbe15d48850adc1b92acbf4c7) and nine-or-fewer source lease in MB4-041-A-schema-B-source-go.json. All independently authenticated exactly correlated variants contribute genuine success; collisions cannot make arrival order authoritative. Historical receipt preservation separated from NEWretry current readiness, exact historical authority and generation/tombstone/cutoff required. Unbound original native identity remains null/failclosed. Existing transport deadline2000ms verified in two actual source symbols; reuse selected. No generated/apply/runtime authorization.


## Column-scoped update grants

Existing generator and migrate support column UPDATE grants and exact security transition hashes. Preserve SELECT/INSERT table privileges; future root inventory admits only send_attempts status/updated_at/revision/native_identity_fingerprint/external_id/failure_reason/retryable/has_conflict/delivery_note/projection_digest and outgoing_outbox current_attempt_id/updated_at. New observations SELECT/INSERT only. No broad table UPDATE; precise decision in MB4-041-column-grant-decision.json. No generation/runtime approval.


## Early-event owning admission amendment

Lookup-only B cannot prove earlyreceipt behavior. Coordinator approves event-authority-amendment-001 (SHA3db85f1d20eecfff91ca3046be0c696f5e0253519d504c687ea250ab19fcd6af) exact4methods in6existingfiles. Fixed transport verifies opaque source reference, private one-use Connections handle is semantic evidence distinct from real admitted tenant principal. Productionservice/no-initiation issuer unavailable; future controlled source plus real synthetic LocalMutation DB driver demonstrates localcontract only. Oldorigin current/historicalpending classification never silently retags generation. No new ingress/HMAC/config/tenantregistry/servicecredential. See MB4-041-B-event-source-go.json; no runtime/schema generation approval.


## Lookup collision final-scope correction

C identified a real incompatibility: exact single-subject lookup apply cannot atomically propagate event collision to every affected attempt. Coordinator accepts private-handle planObservation metadata and apply-only accountX/fullsortedsubjectX/eventX/[commandX] plan; prepare remains exact earlier accountS/single-subject plan. Snapshot/actor/owner/revision/nativeorigin freshly revalidated; no rawfact transfer or oldscope reuse. Root gate MB4-041-lookup-final-plan-go.json names5files and pure planning responsibility split, targeted checks. After own factappend revision changes, retry uses explicitly resulting in-transaction revision while original external snapshot fence applies atconsume. No general/runtime/DB approval.


## C recovery corrections and precise deduplication

Coordinator accepts lookup-final-plan report52e708... and resumes C under MB4-041-C-resume-identity-receipt-go.json (10namedpaths). Connections owns evidence-kind issuer namespaces beforeprivateplanning; by-key eventID is fresh-per-lookup-cycle server snapshot operation UUID; native event IDs remain stable. Retry has fresh ledger intent, same validated native origin, atomic canonical queued status and mandatory nonserializable same-scope verified evidence+finalauthorization receipt. Canonical externalID belongs initialattempt only; conflicting independently verified IDs yield NULL/conflict, laterretry aliases never overwrite. Root futureinventory adds only messages.external_id columnUPDATE, third exact security transition. Duplicate fact insert is forbidden, but separately admitted reconciliation may apply an existing pending fact exactly once after genuinely newcorrelation/eligibleinputs; unchangedrepeat no effects. Commandledger replay remains entirely effect-free. This precision supersedes any earlier unconditional duplicate=>no-reconciliation wording; no polling/send/autoretry added.


## Durable no-initiation prerequisite and targeted closure

No-initiation ingestion stays separate genuine eventscope; NEWretry reads its exact immutable qualified permanent no-initiation fact under fresh originalowner/policy mutation authorization and creates a new private same-scope receipt. No eventguard extra50 loosening, no combined atomic ingest→retry claim; caches are not proof, genuine047 attestation absent remains qualified. Producer permanently fences THISattempt initiation; revision/projection trace exact. Fullaccountsubject locking declined because unrelated>125subjects would block ordinary events. Use targeted finite fixed-point closure of event/qualifiedalias claims with origin tuples and final candidate recheck,128actualkeys/5000ms/noACK overflow. Detail MB4-041-C-noinitiation-targeted-closure.json, currentCsource/check scope unchanged.


## Bounded targeted closure selection

Coordinator selects16 fixed-point rounds together with128actualkeys/5000msDB. Nonconvergence unavailable/unACKed, no partialapply or wholeaccount fallback. Future nativecase must show>=130unrelatedsubjects do not block one-message event and realrelatedoverflow no partialeffects. Proof-layout002 direction accepted4DI/private receipt, not implementation acceptance; conservative no-initiation rev+1/digest limitation explicit. CurrentC10scope unchanged.
