# MB4-020 platform session executor contract — proposed Stage A

Status: READY_FOR_SUPERVISOR_REVIEW; no source/runtime GO. Prepared on vladimir-CompName at /home/vladimir/Documents/MessageBoxV4+ through direct SSH only, /bin/sh login=false. No source changes or runtime checks in this stage. Playbooks remain absent. Requested gpt-6-astra / medium, no independent attestation.

Inputs: MB4-020-platform-executor.md (9405e7f42c9b28eb202c06b6a580c84d3761ce74bc7963f720bc504a6ec3fb8a); MB4-026-proposal.md (870b09fcb0b465f53ded87909f44f1c661c73595bb27c72785dc9dab975802ac). Existing Stage A contracts remain unchanged.

## Exact owned paths after GO

- apps/api/src/platform/database/platform-session-write.adapter.ts: new private registration and two closed executors implementing existing activation/termination ports.
- apps/api/src/platform/database/platform-control.adapter.ts: stage-aware operation/parameter validation, selectors, internal write lock helpers. Preserve provisioning, session-read and lifecycle behavior.
- apps/api/src/platform/database/platform-control.providers.ts: same pool and same private scope registry; providers/export bindings for existing three ports.
- apps/api/test/integration/platform-auth-write.spec.ts: infrastructure realDB acceptance using actual owning SQL and synthetic fixture.
- platform-session-write.ts signatures, Identity workflow/body/HTTP composition, schemas, migrations and public business APIs do not change. If file size requires a responsibility split, request exact path before editing.

## Registry, trust and finite scope

Private registry captures one activation owner and one termination owner at startup; missing owner rejects before checkout, replacement owner rejects. Only an opaque intent accepted by that owner can resolve. Copy/foreign intent, malformed principal UUID, noncanonical 64-lowercase-hex digest, and malformed predecessor reject before checkout. Copy resolved values into a frozen technical descriptor; never trust a later caller-mutated object.

Activation descriptor already returns principalId, sessionDigest (new session), bootstrapDigest and nullable predecessorDigest. Reject predecessor equal to new session digest. Termination returns principalId and sessionDigest (current session). No tenant scope/tenant GUC is issued. New stage discriminators are session-activate and session-terminate; optional private activation selector metadata is accepted only on activation. Registry open/close remains private and WeakMap-bound; copied/expired scope fails before SQL. No public raw checkout, generic caller callback or arbitrary SQL entry point.

Identity owns proof/password/CSRF verification and credential/principal/grant revision predicates; infrastructure invokes existing workflow revalidate rather than duplicating business checks. Technical tests do not claim real Identity authorization integration.

## Locks and serialization (requires explicit approval of narrow rank-0 addition)

Existing controlLock uses canonical length-prefixed ['messagebox-lock-v1', namespace, 'platform', resourceId], SHA256, rank in first int and digest bytes in signed key pair. Its current exclusive flag is rank===0, so calling platformPrincipalLock alone is insufficient for session writes.

Activation acquires transaction advisory locks in this order:
1. rank 0 X, namespace platform-auth-bootstrap, resourceId = resolved bootstrapDigest; namespace distinguishes it from platform-provisioning-intent.
2. rank 5 X, namespace platform-principal, resourceId = canonical principalId, exactly the same key encoding used by existing rank5 S readers/provisioning/lifecycle.

Termination acquires rank5 X only. Acquire strongest mode initially; no S->X upgrade. Existing readers retain S behavior and existing callers/signatures remain unchanged. These are transaction locks held through COMMIT/rollback, not session locks. Each stage takes only one rank0 and one rank5 maximum. No new tenant rank10 admission, no lock acquired after higher rank, no bootstrap row lock before principal lock.

This proposes a narrowly scoped extension to older D13 text describing rank0 only for provisioning. Supervisor acceptance must explicitly admit platform-auth-bootstrap rank0 for closed activation, not a generic rank0 capability. Same-bootstrap attempts for different principals serialize before either principal lock; second attempt revalidates consumed=true and fails. Different bootstrap/same principal serializes at rank5; different bootstrap/principal remains independent. Bootstrap cleanup/other lane consumers do not use this advisory namespace, so the existing conditional UPDATE consumed_at IS NULL AND expires_at > clock_timestamp() remains the mandatory final atomic single-use guard. Do not rely on advisory lock alone.

## Transaction lifecycle and abort

Use existing executeControlWrite with budget5000ms, one attempt, same pool checkout, READ COMMITTED, role verification, bounded cleanup. Acquire each lock within min(operation deadline, now+1000ms). Capture deadline before entering executor (checkout time counts). Propagate caller abort to checkout controller through existing helper; use checkout.controller.signal and deadline in scope registry. Aborted/expired/copy scopes cannot execute.

After locks: create private scope; workflow.revalidate(scope,intent); workflow.activate/terminate(scope,intent); workflow.revalidate(scope,intent) again; registry.assertActive immediately before returning to helper COMMIT; close scope in finally on all paths. No replay on deadlock, timeout, unknown commit or any workflow failure. Owner finish remains in existing consumer finally. Owner activation reference changes after insert and revalidation intentionally checks consumed=true plus issued session; rollback requires discarding intent, not reusing it.

Pre/post revalidation uses DB clock freshness from owning bootstrap/session SELECTs and current principal/credential/grant revisions on this connection. Rank5 excludes compliant authority mutation and logout/read races. Final precommit freshness is checked at the last DB revalidation; no claim of indefinite freshness after COMMIT. No success/cookie result escapes before helper observes COMMIT tag. Unknown acknowledgement maps to existing CommitUnknownError and never automatic replay; caller must not issue cookie. Known rejected COMMIT/ROLLBACK tag is failure. Cleanup releases/reset/discards through existing helper.

## Exact operation admission and selectors

Keep current pinned SQL digests unchanged. Validate operation, exact arity, parameter types and scope selector equality before any SELECT set_config or owning SQL. Existing provisioning stages continue to reject all four new write operations.

| Operation | Stage | Required parameters |
| --- | --- | --- |
| identity.platform-authority.current | existing allowed stages and both write stages | exactly principalId matching private entry |
| identity.platform-session.current | both write stages and existing read stages | exactly principalId and 32-byte Buffer matching entry.sessionDigest; activation reads only newly issued session, never predecessor |
| identity.platform-bootstrap.current | session-activate only | one 32-byte Buffer matching entry.bootstrapDigest |
| identity.platform-bootstrap.consume | session-activate only | matching bootstrap Buffer plus 32-byte CSRF Buffer; CSRF correctness remains owning conditional SQL/workflow |
| identity.platform-session.issue | session-activate only | UUID sessionId, exact principalId, exact new-session 32-byte Buffer, 32-byte CSRF Buffer, three canonical positive decimal bigint revision strings <= signed bigint max |
| identity.platform-session.revoke | session-terminate | exact principalId and current-session 32-byte Buffer |
| identity.platform-session.revoke | session-activate | exact principalId and non-null predecessor 32-byte Buffer; current new session and all other digests rejected |

Issue sessionId/CSRF/revision values are owner workflow data, not generic caller data; bound principal/token selectors enforce scope. Revoke policy combines principal equality and digest, so even a foreign-principal predecessor digest cannot mutate a foreign row. Consumer026 already drops a predecessor from another principal. Same-principal predecessor revocation is atomic with consume+issue; zero predecessor rows is owner026-defined benign absence and must not be turned into an infrastructure success claim for logout.

For each admitted operation set transaction-local:
- control_purpose = exact admitted operation;
- platform_principal_id = entry principal;
- platform_session_sha256 = entry current/new session (read selector);
- platform_write_session_sha256 = new session for issue, validated predecessor/current digest for revoke, empty for other operations;
- bootstrap_sha256 = entry bootstrap only for activation bootstrap operations, empty otherwise;
- tenant_id stays empty; existing provisioning selectors continue to be entry-owned (empty in write stages).

Clear purpose, write selector and bootstrap selector after statement and assert active; all reads are bounded and scopes closed even on thrown errors. GUC reset at transaction/pool boundary remains defense in depth. Never set write selector from unchecked parameters. Exact owning SQL executes only after pinned registration.

Existing platform-auth.table.ts has select/write policies for writeSelected plus exact issue/revoke purpose; local-auth-bootstraps.table.ts has exact platform current/consume policies and digest equality. Existing generated batch026_039_006 reportedly applied these and grants; fresh fixture tests must prove actual permission behavior. Any mismatch blocks Stage A; no handmade SQL/migration or grant widening.

## RealDB Stage A acceptance plan (not yet run)

Use existing synthetic fixture only, serial runtime lease. Actual owning four SQL constants register through PinnedPlatformStatements; no copied SQL. Minimal closed technical workflows exercise selectors/protocol; owning Stage B tests are separate.

1. Missing/replaced workflow and forged intent reject before pool checkout; copied/closed scope and wrong-stage operations reject before SQL.
2. Consume+issue+same-principal predecessor revoke commits atomically; emitted session readable by exact selector, no tenant authority.
3. Foreign principal, other/new digest revoke, foreign bootstrap, wrong arity/Buffer length/UUID/revision reject; no side effects.
4. Same bootstrap two principals, coordinated attempts: at most one commit and exactly one new session; failed attempt leaves no session; conditional consume remains decisive.
5. Failure after consume or issue rolls back bootstrap/session/predecessor together; expiry between pre/post checks rolls back.
6. Aborted request and lock-budget exhaustion leave no new session and no retained scope; pool reusable without selectors.
7. Rank5 reader S versus logout X in both controlled orderings; same key verified, no stale committed read after winning revoke. Principal/credential/grant changed before first revalidation denies via owner workflow; actual revision facts are Stage B owner evidence.
8. Inject acknowledgement loss after real COMMIT: CommitUnknownError, exactly one work invocation, no replay; cleanup/reuse works.
9. Existing 12 provisioning technical cases rerun only if changed control adapter dependency requires closure evidence.

Commands after GO: make -C prog SHELL=/bin/sh mb4-file-format / mb4-file-lint F=<changed path>; make test F=apps/api/test/integration/platform-auth-write.spec.ts TASK_ID=MB4-020 RUN_ID=<unique> SEED=MB4-D10-1; targeted existing provisioning integration regression; mb4-api-check only after explicit new-delta approval given prior three failure history. Store unique logs/results in project cache; report passed/failed/skipped and source hashes, never full task completion solely from technical fixtures.

## Decisions requested

Approve rank0 bootstrap namespace extension and exact stage/selector contract, then grant source/runtime GO after021 releases its window. Stage B Identity composition stays with026. No approval requested for ordinary SSH access. Until GO only this contract and its input-hash manifest are written.
