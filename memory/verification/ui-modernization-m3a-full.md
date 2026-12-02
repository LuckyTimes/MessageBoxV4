# Plan0046 M3a — full public availability

- Authorization: owner explicitly approved necessary UI and API work while preserving business rules, 2026-11-03.
- Host: vladimir-CompName; SSH root /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m3a-full; branch feat/ui0046-full-m3a.
- Status: M3a complete; contracts, backend, privacy/boundary/performance acceptance and original G3 regressions passed.

## Package1 manifest

- packages/contracts/src/public-availability.ts — strict public range and response schemas.
- packages/contracts/src/index.ts — new contract exports.
- memory/decisions/0052-public-availability.md — approved read-adapter architecture.
- memory/verification/ui-modernization-m3a-full.md — this execution record.

Room pagination is rejected; location cap is server-effective. Public response has no private occupancy fields or price. Domain policy and existing private routes remain unchanged.

Package1 verification: make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3a-full tools" check PASS; eleven inline schema-boundary assertions through the same make sh PASS; git diff --check PASS.
Evidence: worktree .cache/m3a-full/contracts-check.log. Own API/web node_modules/@app/contracts resolve to this worktree's contracts; generated dist stays isolated. Existing lock/workspace copies are uncommitted environment overlays.

## Package2 backend

Implemented the approved scoped place lookup, unchanged room-publication evaluation extraction, bulk-fact source, duration-specific projection, anonymous busy merging, controller and three-provider registration group. Nine application files plus this report. The private busy helper stays in its sole consumer; providers are grouped to preserve the module's300-line gate without weakening lint.
Existing rental/availability domain files and private calendar guards are unchanged. No per-start database call. Candidate evaluation uses one now; response paging cap is effective.
Verification: isolated make check PASS after correcting RoomParams type inference and module registration size; git diff --check PASS. Evidence .cache/m3a-full/backend-check.log. G3/API/privacy/performance acceptance remains pending in the next test package.

## Package3 actual API acceptance

- Added public-availability-probe.mjs with cases/boundaries companion scripts; uses existing isolated PostgreSQL/HTTP fixture and verifies owned database cleanup.
- New probe: 13 checks PASS (contexts and response privacy; strict query/pagination; hidden room/parent/blocked owner; unchanged private guards; booking/service tails; practitioner conflict in another location; service beyond viewport; anonymous manual blocks; duration bounds; overnight/exception; past/horizon; bounded paging; missing facts fail closed; cleanup).
- 43-day request, 20 visible rooms, requested limit20: effective limit4, 16,512 policy evaluations, exactly1 bulk RentalSearch read, 980.03ms HTTP response, 1,519,987 JSON bytes. Measurement is one local fixture run, not a concurrency-load guarantee. Offset4 yields a distinct stable next page. Domain evaluators remain unchanged.
- Evidence: .cache/m3a-full/new-probe.log and .cache/m3a-full/probe-4a45e3d8-40c4-4ff4-8d1e-2c553c32783b/{results,performance,owned-run}.json in the worktree.
- Existing location-search-probe: all20 checks PASS; evidence .cache/m3a-full/regression.log and .cache/m39b/a262bc29-f6ec-4fe1-ba71-2e688f7ff8ee.
- Final make check PASS; evidence .cache/m3a-full/tests-check.log. Existing fixture pg client concurrent-query deprecation warning observed, unchanged.

- Original booking-confirmation-test PASS: 8 integration groups (concurrency, retry, guards, blocks, storage, lifecycle, lifecycle-races, lifecycle-boundaries), 47.88s. Exact execution: make -C prog RUN="docker compose run --rm -T -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3a-full tools" location-search-probe booking-confirmation-test. New probe runs through the same make sh with node scripts/public-availability-probe.mjs on stdin. git diff --check PASS.
