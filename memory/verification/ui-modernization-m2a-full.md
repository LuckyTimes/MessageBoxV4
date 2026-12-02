# UI0046 M2a full context and duration

- Host independently verified: vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m2a-full, branch feat/ui0046-full-m2a.
- Scope approved by coordinator: location-search UI/results/model; PublicRoomTerms; AvailabilitySelectionPanel; existing catalog probe cases; context probe; this report (9 files).
- Dependencies: M2b verified-city restore c9d5a96; shared booking-context safe parser; M3c af2f6f0 integrated here as a1edccc. Calendar header return-context correction is owned separately by M3d.
- Search result links carry exact server-returned interval.start/end/timezone. Location links select the first returned matching room; each room link has its own ID. No device timezone reconstruction.
- Shared bookingContextParams/publicRoomHref/bookingHref and safeReturnTo used; no duplicate URL validator, nested return URLs or selection secrets.
- Public room booking CTA preserves only same-room valid selection. Calendar CTA prioritizes original validated search return URL, then current page.
- Search duration input and URL parser reject above1440; existing15-minute step/minimum retained. Backend rules/contracts unchanged.
- Existing city restoration, pricing authorization and no-time availability semantics retained.

## Verification

Docker entry point throughout:
make -C prog RUN="docker compose run --rm -T -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m2a-full tools" sh
Commands inside: pnpm --filter @app/contracts run build; pnpm --filter @app/api run build; node scripts/location-catalog-ui-probe.mjs; node scripts/location-context-ui-probe.mjs.
No dependency installation, shared main dist write, runtime restart, deployment or production-data mutation.

- Own contracts/API build PASS.
- make check PASS on initial implementation; final integrated check recorded below.
- Existing catalog browser13 groups PASS: .cache/m40/a29b22ed-5bb1-491c-a985-b96df768a1c9/results.json. Includes guest hierarchy, AND filters, practitioner prices, owner/admin/guest privacy, city/time/minimum, lifecycle, schedules/overnight display, error/retry, stale requests, pagination, JS0 and owned DB/map cleanup.
- Existing test expectations updated for already-shipped empty-state text, semantic dt/dd schedule rows and explicit failed city restoration; location legacy link scoped to its region after addition of calendar header links.
- Normal navigation tests respect actual geography2/sec policy. The first rapid new-tab tests received real HTTP429 GEOGRAPHY_RATE_LIMITED (not an auth/bootstrap defect).
- Separate real429 saturation test confirmed Retry-After and manual retry restoring identical canonical city, filters, UTC interval and return URL without reentry. No server limits changed.
- Context integration exposed calendar links overwriting original search returnTo; fixed in this panel and separately in M3d-owned calendar header, with regression checking both.
- Intermediate failed checks and coordinator-approved continuations retained in .cache/m40 and .cache/ui-modernization/m2a-context-*; no failure reclassified as a pass.

## Environment / limitations

- Real dependency directories use relative per-entry links; @app/contracts resolves to this worktree. Current main lock/workspace files copied as environment overlays only and excluded from commit.
- Existing pg warning about concurrent client.query is observed in fixture execution; not introduced or fixed.
- Browser fixture owns and removes its API server/database/maps; no production DB reset or deployment.
- Guest login-return/quote/confirmation behavior belongs to M3e; this package verifies search/public/booking URL continuity for existing authenticated booking.

## Final result

- M3d header fix70a2d58 integrated as cbdbb22 before final verification.
- Context browser8 groups PASS: .cache/ui-modernization/m2a-context-63ae7f80-331c-473a-b967-90f81acf5295/results.json.
- Real API/browser on America/Los_Angeles device versus Europe/Moscow location: exact server UTC preserved through search→location calendar header/legacy card→room→booking; booking local fields13:00–14:15; reload/new tab/Back preserve filters.
- Guest calendar CTA and room booking CTA keep original safe search returnTo; other rooms do not inherit selected-room availability context.
- Actual429 response includes Retry-After; delayed manual retry restores same request, without editing any field.
- Duration1440 accepted by input and actual timed search;1455 rejected by input/URL and no matching room returned by unchanged server rules. Room min45/max90 allows45/75/90 and excludes15/105; null maximum restored in owned fixture.
- Final make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m2a-full tools" check PASS after all implementation/probe changes.
- git diff --check PASS. No pending product issue in this package; no publication/deployment performed.
