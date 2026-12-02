# MB4-034: attachment presence in a visible preview

- Status: Accepted delegated technical scope, 2026-11-13T01:35:50.117393+00:00.
- Authority: owner autonomous backlog request and coordinator scope review. No claim of a separate owner signature.
- Task: MB4-034; Media lifecycle owner is MB4-058, not MB4-037.

## Context

The current list uses one Messaging-owned, current/history ACL-filtered SQL statement. Media source/storage is absent. Private unknown messages.content is not an attachment contract. A second Media read would not automatically share the list statement snapshot. A new repeatable-read/fence protocol, readT10X, foreign SQL joins or a fabricated false would not preserve the accepted boundary.

## Decision

Choose proposal B: has_attachments means a canonical message contains references to actual recorded Media-owned descriptors. It does not mean bytes are available or a download/send is authorized. Pending, failed or unsupported bytes may still have a recorded descriptor.

Introduce only the minimal Media descriptor metadata owner and private one-use same-scope staging receipt. A trusted Messaging composition loads actual message/subject/conversation/account/generation under the complete preplanned T10S/T30X/T40messageX plan, then stages actual descriptors with Media using those bindings, consumes the receipt and CAS-fills empty canonical attachment_ids once. The receipt is existence/staging evidence, never user or dispatch authority. Media does not import Messaging/Access. No browser route, upload/ingest issuer, storage keys, bytes, jobs or delivery lifecycle is introduced.

Messaging owns plain UUID canonical references, as permitted by D13. The list computes the boolean from these references within its existing single ACL statement and includes it in its visible fingerprint. Hidden refs never enter visible preview/count/order/search/digest. Wire field is additive optional for old clients; current server always emits an actual boolean for non-null previews. Raw/private content is not interpreted; legacy ingestion/import must produce canonical descriptors/references through the owning protocol.

## Persistence and verification

Minimal media.attachments uses only identity/binding/kind metadata, tenant RLS/FORCE, SELECT/INSERT and no cross-owner FK. Existing messages receives attachment_ids and only column UPDATE(attachment_ids), preserving existing SELECT/INSERT and all other restrictions. The installed generator already supports updateColumns and exact securityChanges transitions; do not change it. All SQL/snapshots/journal are tool generated and reviewed before canonical apply. Preserve all prior35 tables old columns/counts, accounting explicitly for the new messages column; only this exact column privilege transition is expected.

Retain49 accepted own cases; add actual owner-storage/receipt/rollback, ACL-visible/hidden/foreign preview and cursor cases as needed. Do not claim Media058/ingest048/native/bytes lifecycle E2E or add reverse UI/fullMedia gates. Existing128-lock bound and ordinary shared read fence remain.
