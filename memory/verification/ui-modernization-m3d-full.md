# M3d full — public room availability calendar

Host: vladimir-CompName. SSH cwd: /home/vladimir/Documents/TakeRoom.
Worktree: prog/.cache/ui-modernization/worktrees/m3d-full.
Plan0046 M3d; business policies and API contracts unchanged.

## Manifest and behavior
Seven files: pages/public-room/PublicRoomPage.tsx; features/public-availability/model/use-availability-context.ts; ui/PublicAvailability.tsx; ui/AvailabilityControls.tsx; scripts/public-room-availability-ui-probe.mjs; scripts/public-room-availability-cases.mjs; this report.
Room page composes the existing public availability feature only after a visible room and its authoritative parent location load. The location timezone and current authenticated actor remain explicit inputs.
Rooms default to week; day/week/month use existing shared CalendarNavigation and calendarRange. Month selects a day; arrows move the displayed period. Locations retain original day-only controls and force day range even for a stray view URL parameter. Native date values reject non-date ISO forms; invalid view falls back to the resource default and noninteger/nonfinite offsets normalize to0.
The existing server-driven grid/panel retain exact UTC selection across navigation, reload and new tab, display overnight intervals and room bounds, and suppress confirmation for an unrelated roomId, unknown/failed current data, hidden page or unauthorized role. No frontend occupancy, price, horizon or publication policy was added.
Standalone prerequisite70a2d58 preserves sanitized original search returnTo in calendar room links; coordinator integrates it separately. M2a owns the corresponding selection-panel return fix.

## Verification
Commands executed through SSH from the verified root, using existing Docker via make:
- make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3d-full tools" check
- Same RUN + sh: pnpm --filter @app/contracts run build; pnpm --filter @app/api run build
- Same RUN + sh: node scripts/public-room-availability-ui-probe.mjs
- git diff --check

Evidence: .cache/ui-modernization/m3d-full/{check.log,browser.log,results.json,room-mobile.png,room-week.png} within this worktree. Real HTTP API and owned database fixtures use normal server evaluation/mutations; resources are cleaned in finally. Browser timezone America/Los_Angeles intentionally differs from Europe/Moscow. No production rebuild/restart, migrations, shared data reset or dependency installation. Lock/workspace files are environment-only overlays excluded from commits.

Probe corrections: scope timezone text to the calendar because static room hours show the same zone; wait for the resulting URL before asserting asynchronous navigation. Canonical no-servicing input is null, not0; fixture corrected without policy changes. No arbitrary sleeps and no relaxed acceptance.
A dedicated rapid-input regression then reproduced a genuine lost edit: while the router was committing the first field, selection fell back to the previous URL. The hook now retains the pending draft for its in-flight URL keys, then removes those keys immediately when the target URL commits. Guarded same-component render adjustment follows React useState documentation (https://react.dev/reference/react/useState#storing-information-from-previous-renders), verified via SSH on2026-11-03; no effect/lint exemptions. Back/Forward therefore use their actual prior URL selection after commit. Rapid start23:00/end01:00 without an intermediate wait and Back/Forward pass; invalid draft remains visible and never enables a stale CTA.
Lint complexity split into view parsing and selection parameter generation; rules not disabled.
Final: make check PASS (types+lint, after pending-draft correction); contracts/API build PASS; final real API Chromium11/11 groups PASS; git diff --check PASS. Covered default views/ranges and month→day; UTC/location-zone/context/reload/newtab/Back; keyboard90min and overnight120min; rapid edits with invalid intermediate draft and Back/Forward; min45/max90 and foreign-room rejection; actual booking/service tail and touching boundary with null servicing; horizon1 rejection and date exception; current-data failure/retry; practitioner personal overlap, owner restriction and hidden room;640px internal scrolling,1280px desktop and zero JS errors. Both screenshots visually inspected.
Existing pg warning about concurrent client.query in the fixture was observed; no product/database change was made for it. Phase M3e owns inline quote/confirmation and login return; these are not claimed by this M3d report. Production remains unchanged.
