# MB4-045 — independent account resource revision

- Status: Accepted technical contract; source stage A5, 2026-11-13.
- Decision maker: coordinator /root under delegated execution authority.
- Admission: ../plans/0067-messagebox-v4/execution-run/resume-20261112/MB4-045-resource-revision-A5-source-go.json.
- Actual database migration and runtime acceptance remain separately gated.

## Context

Connections owns account registry and native binding under D13. The existing configVersion and accountGeneration permit zero; Access infrastructure proof requires an independent positive resourceRevision. Deriving it from another counter or a timestamp would misrepresent ownership.

## Decision

Persist a required safe positive resourceRevision in Connections accounts. Genuine creation initializes configVersion=0, accountGeneration=0, resourceRevision=1. A later reviewed tool-generated migration establishes existing rows at revision 1; this is explicit initialization before the first genuine producer, never a runtime fallback.

Effective enabled/archive changes advance the resource revision atomically with the existing configuration, generation and durable stop intent under genuine T10/T20 exclusive fences. Repository CAS includes the current resource revision as well as configuration and generation. Overflow refuses before writes. Rename keeps resource revision because the protected capability/native-binding projection excludes the display name; configuration still advances. No-op and rollback preserve revisions.

The mapper rejects missing, zero, unsafe or invalid revisions. No public wire DTO or authority role changes. Future genuine native binding, connector/company/native account, credential reference/profile or nativeConnected writers must advance the revision in the same owning transaction. Such writers are not introduced or claimed by A5. A revision is neither a native process epoch nor a DispatchPermit.

## Preservation and verification

Preserve the MB4-038 history cutoff and all current policy/history/send readers. Accepted canonical 038_001 remains the database basis (28 SQL migrations, 39 tables); source declarations do not imply an applied schema.

A5 checks API production/test types and lint. Separately reviewed focused behavior tests must prove persisted initialization, effective transitions, rename/no-op, rollback, CAS, overflow and process restart. Canonical generation/apply must preserve old columns/data, ledger prefix and metadata except the explicit new column/check and least-privilege update grant. Existing accepted suites are retained without repetition.
