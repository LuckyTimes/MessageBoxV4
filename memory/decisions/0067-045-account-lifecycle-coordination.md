# MB4-045 account lifecycle coordination

Administration coordinates Connections and Messaging through their public owning ports.
Account disable/archive, durable stop intent and queued outbound cancellation share one
transaction under tenant-authority and account exclusive fences. History, media, provider
sessions, sending and unknown outcomes are preserved. No foreign table joins or imports.

Config version, account generation and resource revision remain independent.
CRUD derives tenant and authority from a current local cookie; mutations require CSRF.
Catalog is bounded and tenant scoped. Create allocates a server UUID without registering
a connector account. Browser input never supplies a binding, credential or endpoint.

A stop executor recovers a persisted intent through an explicitly authenticated admin
retry. It uses genuine session advisory locks around external I/O, without a SQL
transaction across the call. A fresh explicit lifecycle_stop true is necessary but
does not itself grant dispatch. An opaque single-use permit binds current admission,
account generation, resource revision and native binding; stale acknowledgements cannot
alter a newer account generation. Public disabled capability reads remain network-free.

V3 Transport.php at c5148946340d06c9549ea3a539daab723c88fad5 establishes the fixed
POST /v1/accounts/{encoded native account ID}/auth with action stop and empty fields.
Only a validated disconnected response completes stop; timeout remains durable unknown.
Stop does not log out or delete native session materials. Native connected observations
must be invalidated or fenced for every consumer before reenable can expose them.

This task provides the current owning queued cancellation and dispatch boundary.
Future full send outbox, native SDK registration/auth flows, live provider traffic,
browser UI and cutover remain outside this implementation and unverified here.

## Held-session admission correction

The native runtime rejected nested cookie lookups during a held session checkout.
The public route verifies the real cookie and CSRF immediately before acquiring the
lease. Each runWithSessionLocks phase revalidates that immutable genuine admission
against current database session, authority and owner facts before and after work.
No nested checkout, fabricated fresh proof or weakened pool/identity check is used.
Revocation serializes on the held authority fence; expiration still denies completion.
This differs from MB4-044 diagnostic reads, which hold no session lease and obtain a
new cookie proof after external observation.

Every effective enable/disable/archive invalidates nativeConnected to null in the same
generation/resource-revision CAS. Rename and no-op preserve the observed value.
Stop ACK updates only the fenced intent and never writes native connection state.
Account detail reports durable stop state with its generation and a current-generation
flag; older pending/unknown intents remain persisted and are not called completed.
