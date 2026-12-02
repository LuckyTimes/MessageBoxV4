# MB4-039 — private provider receipt authority and durable peer epochs

Accepted technical design by coordinator /root under owner autonomous execution and technical-decision delegation. NEW private protocol; no existing native compatibility or live acceptance claim.

Proposal: .cache/messagebox-v4/MB4-039/continuation-20261113-here/provider-protocol-plan-003.json. Conditions below govern implementation.

1. Select dedicated per-account HMAC ingress A and non-cascading Messaging peer boundary D1. A top-level provider-receipt-entrypoints workflow sits above Connections and Messaging without reverse cycles. POST /api/v1/internal/provider-read-receipts supports receipt and narrowly scoped epoch metadata scope operations only. No message ingestion or mixed connector batch ACK.

2. Dedicated optional inbound keys are server-configured and disabled when absent, distinct from outbound capability/STOP credentials. Each key ID binds fixed tenant/account/native identity; no request tenant authority. No default secret or secret-bearing validation/log output. Unique key IDs and no accidental shared key material across account entries.

3. Canonical flat JSON byte identity, strict UTF-8 and fixed field order reject duplicates, unknown fields and alternative representations. Inspect exact duplicate headers; reject query strings, compression and transfer encoding; require matching declared content length. Streamed body max16384 bytes, key ID max64 bytes, event ID nonempty ASCII max256 bytes, canonical epoch seconds within300 seconds. These are new wire bounds; transaction/lock deadlines stay unchanged.

4. HMAC-SHA256 input is newline-separated: messagebox-provider-read-v1, POST, /api/v1/internal/provider-read-receipts, keyId, timestamp, lowercase SHA256 hex of raw body. Canonical base64url signature decodes exactly32 bytes and uses constant-time comparison. Key ID is included in the MAC domain.

5. Signed fields explicitly identify Telegram recipient-read/outbox semantics and private user peer, excluding inbound/local/group/channel events. Concrete fixed names/order are reviewed before runtime. Peer is canonical positive signed64 decimal string; message max1..2147483647; account generation and route epoch canonical safe nonnegative decimal strings. No externally supplied observedAt authority.

6. Connections privately issues an opaque WeakMap proof only after real signature validation. One once-registered provider verifier slot is selected by private ownership, never request discriminator; Identity stays unchanged. Service principal is explicit provider-receipt:keyId, not a user membership. Exact purpose/operation and required account/peer plan prevent repurposing. First scope binds proof; another/closed scope, reuse or expiry fails. Existing facades still require their own permissions; provider proof creates no local Access context.

7. Under genuine T10S/T20S and peer fence, revalidate active workspace, enabled/nonarchived account, exact native binding and signed account generation before effects and return. Scope operation reads metadata only. Success ACK follows transaction commit; lost reply retries authenticate again.

8. Missing D1 boundary means active epoch0 for early authenticated receipt. Block increments epoch and keeps a durable blocked row; receipts/GET cannot clear it. Explicit authorized reopen increments again. Signed route_epoch must match current active epoch: old signed body/proof cannot cross block/reopen. Bridge obtains epoch through signed scope metadata and must never retag previously captured events.

9. Watermarks carry boundary_epoch and owner-derived logical native identity fingerprint. Projection requires current active epoch and matching native identity; unknown legacy provenance stays null until mapped/newly observed. Derive identity from actual provider/connector/company/nativeAccount/profile, excluding secret rotation and enable toggles alone. Current credential references still gate transport authorization. Rebinding must never apply old facts to another native account.

10. Within an epoch/identity max is monotonic; equal/lower does not change observed_at or intent. Validated new epoch starts its own maximum. Server receipt time is recorded only on actual advancement. Local reads, unread and send status stay independent.

11. Implement narrow real local-admin boundary publisher from proposal003: genuine current mutation cookie/CSRF and fresh per-transaction intent, administration/resource/route facts, version/generation/epoch CAS and T10X/T20X/T30X/peerX. Block requires actually archived existing route; reopen requires current nonarchived route. No caller archived boolean or general purge/unarchive/delete. Replay reauthorizes without duplicate effects. Future purge calls owning boundary port before route deletion; native binding write API is not added.

12. Source/schema/security/generated migration/canonical apply, workflow/raw parser, projection DTO and runtime evidence use separate gates. Real signatures/HTTP, wrong semantics/keys/bindings/epochs, monotonic replay/boundary transitions and native races are required. No live/provider/customer operations.

Handoff: future connector bridge implements the NEW receipt-only protocol; future purge publishes boundaries atomically; native identity rebinding requires new account identity or explicit epoch rotation. No whole-product or native SDK parity claim.

P5 contract evolution (root technical acceptance, 2026-11-14): HistoryMessage adds required nullable provider_read using the existing provider receipt DTO. API and shared API/web schemas evolve together; missing/unknown/inapplicable provenance is null, never an invented false fact. No local-unread or send-status change; actual native identity messenger/peer and current owning fingerprint/epoch must agree. Older external strict-schema consumers must update their schema before consuming the new response field; no existing external deployment compatibility claim.
