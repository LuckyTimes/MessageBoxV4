# 0067-038 — Authorized history timeline

Status: phase A contract accepted by coordinator /root; implementation evidence pending.
Task: MB4-038. This ADR extends D13 without changing mutation authority.

## Context

Canonical Messaging messages and responsibilities already preserve microseconds,
current subject bindings and immutable historical session groups. Accepted domain
pagination has independent quotas of fifty messages and fifty service facts.
Existing encrypted history cursors are keyset state, distinct from list cursors.

## Decision

Expose GET /api/v1/subjects/:subjectId/history with strict messenger, paired
cursor/direction and optional singular literal include_calls=1. Reject request
bodies and bearer credentials on this local-cookie endpoint; responses are no-store.
The validated response contains only authorized stored message/session facts,
safe author/sender/account/status/content projections and recorded Media references.
Session group IDs are stored historical facts. Actor identity/display is loaded
through existing IdentityFacade.findMemberships after history ACL under T10S;
missing startedBy/endedBy yields null actor, distinct from responsibility owner.
References convey neither bytes availability nor download permission.

Every page requires current active tenant/user/membership/role authority, current
subject ACL and each historical session/history-group ACL before projection,
ordering or continuation. Hidden sessions contribute no markers or metadata.
Linked closed sessions retain their original subject and group after bind.
Session markers are deduplicated by session ID plus start/end phase. Direct subject sessions remain visible under a messenger filter, matching V3.
Linked old-subject sessions require an actual matching visible message under that
filter. Sessions without accounts can form service-only pages without invented
account metadata or cutoff.

Retain the existing total-order tuple and two-stream m/e/floor algorithm, including
six-digit UTC timestamps and stable identities. Fetch bounded authorized SQL windows,
never a global page followed by client filtering. Reads never claim, mark read,
send, import, mutate status or call a provider.

Retain AES/GCM, hc1/history envelope, keys and list codec behavior unchanged.
An optional strict 64-hex authorityDigest extends the internal cursor context.
The new HTTP path must derive and supply it from genuine current role, Access
config version, subject assignment version and canonically sorted account
provider/config/generation/effective-cutoff facts. It is not authorization.
Old contexts without the digest remain primitive-compatible; old tokens cannot
match the new endpoint's mandatory digest. Subject version/generation retain their
existing meanings; new message arrival does not introduce a global content hash.
Current resource denial precedes cursor decoding. Malformed cursors are validation
errors; changed context is CURSOR_EXPIRED without resource details.

Connections and Media must provide owning safe batch reads. Messaging must never
read their tables or receive credentials. Disabled or archived accounts alone do
not erase stored history. A genuine effective first-connection cutoff is required
for relevant account history; missing cutoff fails closed with dependency
unavailable. Exact owning persistence and first-connection semantics require
separate source/schema review, with no createdAt or process-clock inference.

Only local-cookie purpose is supported by phase A. An integration read must later
use a finite history_read restriction with genuine current integration evidence;
it must not impersonate local_cookie, reuse session_replay or mint mutation
SessionResource authority from a read DTO. Actual bearer ingress belongs to MB4-083.

The default path returns messages and session facts. include_calls=1 is validated
and context-bound, but fails dependency unavailable while the real Calls participant
from MB4-065 is absent. No successful empty-call parity claim is permitted.

## Evidence and limits

Retain existing fifteen domain pagination and forty-seven cursor PASS cases.
Two historical thirteen-case SQL executions each passed behavior but failed their
aggregate source-drift gate; those failures remain failures and are preserved.
New compiled HTTP/PostgreSQL evidence will use separately named exact specs.
Source quality, canonical generation/application and actual runtime need their
own admissions. No schema or runtime is authorized by this ADR.

BE-021 backend behavior is owned here. Browser anchoring/late-response behavior
remains MB4-073; real Calls persistence MB4-065, first-connection ingestion MB4-048,
and actual iframe ingress MB4-083 remain forward consumers, with no reverse Done gate.

## R2: reverse traversal after the message stream is exhausted

The first real mixed HTTP traversal retained a failure: 73 messages and 120
session events were complete going older, but reversing from only the final
event-only page returned 192 of 193 independently expected IDs. The missing ID
was the oldest message, excluded by the retained newer message boundary.

For an older page containing no messages, the newly emitted newer continuation
uses a null message boundary. Its next newer request starts that independently
exhausted stream from its beginning. The older continuation, service boundaries,
floor, quotas and current/historical authorization stay unchanged. Initial
empty pages still have no cursor; empty newer polling keeps its prior boundary.
The encrypted envelope and key/TTL algorithms are unchanged.

The original failing HTTP declaration is relocated unchanged into the focused
history-http-reversal.spec.ts, removed from the broader pagination spec, and
retained with its raw first-run evidence under phase-H10. Other eight pagination
declarations are unchanged. Earlier fifteen domain PASS results remain historical
proof for the pre-R2 selector version, without a fresh current-version PASS claim.
