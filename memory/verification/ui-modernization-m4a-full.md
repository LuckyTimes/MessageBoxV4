# Plan0046 M4a — immediate calendar and search refresh

- Date: 2026-11-03. Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m4a-full; branch feat/ui0046-full-m4a.
- Baseline: 6f04ecd. Scope authorized by coordinator under full UI/API authorization, business rules unchanged.
- Status: implementation and targeted integration verification complete; owner workspace visual behavior retained.

## Manifest (10 files)

- apps/web/src/shared/query-invalidation/index.ts — public helper export.
- apps/web/src/shared/query-invalidation/invalidate-availability.ts — actual query-prefix invalidation.
- apps/web/src/features/booking/model/use-booking.ts — confirmation settles refresh before result callback.
- apps/web/src/features/manage-bookings/model/use-bookings.ts — successful cancellation refresh.
- apps/web/src/features/manage-bookings/model/use-servicing.ts — servicing refresh after settlement.
- apps/web/src/features/owner-calendar/model/use-owner-calendar.ts — successful block create/edit/delete refresh.
- apps/web/src/features/publication/model/use-publication.ts — publication/lifecycle dependencies refresh.
- scripts/availability-refresh-harness.mjs — reusable actual-hook browser entry.
- scripts/availability-refresh-ui-probe.mjs — actual hooks, owned API and cache observations.
- memory/verification/ui-modernization-m4a-full.md — verification/handoff.

## Behavior and boundaries

The helper invalidates existing booking, owner-calendar, practitioner-calendar, public-availability and public-location-search prefixes in parallel. Publication/lifecycle additionally invalidates publication, public-place and public-practitioner-search. Active observers refetch immediately; inactive actor-partitioned queries become stale without fetching protected data under another actor. Query identities, permissions, request payloads and policies are unchanged. No new polling, provider calls, packages or dependencies.

Promise.allSettled prevents refresh failures from turning a successful mutation into an error. Confirmation mutation settlement awaits refresh before confirmSelection sees the result and calls onBooked/navigation. Existing uncertain response handling retains the identical attempt and input; invalidation never clears or remounts its state. Existing error invalidation for manual blocks remains scoped as before. Failed publication/servicing settlement keeps its previous refresh behavior with expanded dependent groups.

## Verification

All execution used direct SSH to the verified project, shell /bin/sh/login=false. Node, browser and API ran inside existing tools Docker via make. Base invocation:

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m4a-full tools" check'
```

Same make invocation with sh ran:

- pnpm --filter @app/contracts run build && pnpm --filter @app/api run build — PASS.
- node scripts/availability-refresh-ui-probe.mjs — 27 groups PASS.
- node scripts/owner-calendar-probe.mjs — 17 existing API/browser groups PASS, including navigation, block edits, error/retry and owned cleanup.
- make check and git diff --check — PASS.

Targeted probe mounts actual production mutation hooks in React with a real QueryClient. Real owned-API reads use active observers with Infinity stale time and no polling; assertions occur immediately when the mutation resolves, before any 30-second polling. It verifies persisted booking/cancellation/block/servicing/publication changes in real response data, affected inactive cache invalidation and preserved actor keys. This is an integration harness, not a claim that all original application routes have been accepted.

Eight browser groups cover confirmed booking, shortened servicing, cancellation, block creation/removal, publication hide/show, uncertain response followed by same-attempt retry, read-refetch failure after successful confirmation and no JavaScript errors. Nineteen existing owner-calendar/cancellation API groups preserve role/privacy/time/concurrency/manual-block rules. Three independent fixture databases are cleaned through ownership-checked fixture close; no shared application database reset or deployment.

Evidence relative to worktree:

- .cache/ui-modernization/m4a-refresh-9320eb2c-94ef-476b-9b75-572c1f75bb51/results.json
- .cache/m42/c906c15f-51e2-4aee-ac17-6328e9fcb282/results.json
- .cache-check.log, .cache-build.log, .cache-probe.log, .cache-owner.log, .cache-final2.log

Initial harness cookie injection failed because of the existing secure-cookie constraints; replaced with real same-origin login, without production authentication changes. Final run passed. PostgreSQL emitted an existing concurrent client.query deprecation warning; no test or product errors followed.

## Handoff and limits

M3e may now extend booking/model/use-booking.ts while retaining useBookingConfirmation() and its settlement invalidation. No changes to booking-actions.ts, attempts, pricing or server domain policy were made. M4b temporal labels/actions remain its separate task. Main branch and foreign changes were untouched. Only copied environment pnpm-lock/workspace overlays remain dirty and are excluded from the commit.

Final probe cleanup removes only its generated entry in apps/web/.cache/m4a-refresh; tracked harness remains reproducible. Final G1 after splitting the harness passed with browser globals expressed as globalThis and no lint suppression. Both probe files satisfy the 300-line limit (300 and 60 lines).
