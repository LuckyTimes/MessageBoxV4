# Plan0046 M3b — public availability grid and selection

- Status: implemented and verified as the shared grid package; endpoint/page integration belongs to M3a/M3c/M3d.
- Authorization: owner approved UI interactions and necessary safe APIs while preserving business rules.
- Host/root: vladimir-CompName, taskstree-local:/home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m3b-full, branch feat/ui0046-full-m3b.
- Source baseline: 6a38122; approved availability contract/ADR0052 included.

## Manifest (10 files)

- apps/web/src/shared/calendar/index.ts — public exports.
- availability-selection.ts — normalized UTC selection and text states.
- use-availability-selection.ts — one click/drag/keyboard selection flow.
- AvailabilityGrid.tsx — controlled grid/summary/legend composition.
- AvailabilityTimeline.tsx — location columns, room week, accessible quarter-hour cells.
- AvailabilityMonth.tsx — actual month dates opening a day.
- AvailabilityGrid.module.css — internal scrolling, sticky headers, states/focus.
- AvailabilityGrid.stories.js — actual component interaction and response fixtures.
- availability-selection.spec.ts — seven requested selection regressions.
- memory/verification/ui-modernization-m3b-full.md — this report.

The shortened frontend paths above are under apps/web/src/shared/calendar/.
Existing private CalendarGrid, calendar-time, data hooks, business rules and API guards are untouched.

## Integration contract

AvailabilityGrid props: rooms (readonly PublicAvailabilityRoom[]), zone, date (local YYYY-MM-DD), view (day/week/month), mode (locations/room), durationMinutes, selection, onSelectionChange, onDateChange, optional getRoomHref.
AvailabilitySelection is {roomId,start,end,error?}, with UTC instants and exclusive end.
The location mode renders rooms as columns for a day; room week renders local dates. Month emits a concrete date; the caller switches view to day.
A room-link factory lets the page preserve its URL context without teaching shared code page routes.

First click/keyboard activation emits a15-minute draft; second activation, reverse selection or drag includes the final15-minute cell.
Cross-room selection emits an invalid replacement draft instead of keeping an earlier valid interval.
Selections beyond24h stay visible with an error rather than being clamped. Overnight same-room selection works across week columns.
Escape clears the selection; externally clearing the controlled selection also invalidates the previous click anchor.
Arrow keys move focus; Enter/Space use the same native button activation as clicks. Drag completion followed immediately by keyboard activation is covered.

The grid does not calculate free time or validate minimum/horizon/hours/personal conflicts.
Each start is painted only from the supplied duration-specific server decision; missing starts remain unknown.
Actual anonymous busy intervals are rendered distinctly from a candidate start whose proposed duration conflicts with occupancy.
The current checked duration is explicit in the caption. Selected service tail uses the room's server-supplied servicingMinutes and is marked separately as hypothetical.
The consuming feature must refetch for the selected duration and require the exact current start decision before quote/confirmation.
No booking confirmation action exists in the shared grid.

## Verification

All commands ran through direct SSH, /bin/sh, login=false, inside the verified project. Node/Playwright/Vitest ran only in Docker.
Docker command prefix:

```sh
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3b-full tools"
```

- Prefix + check: PASS (contracts/API/web types and ESLint).
- Prefix + test F=apps/web/src/shared/calendar/availability-selection.spec.ts: PASS,7 tests.
- Prefix + sh, then pnpm --filter @app/web run storybook:build: PASS, own isolated output.
- Prefix + sh, then node .cache/ui-modernization/m3b-full/browser-probe.mjs: PASS,17 browser groups, pageErrors0.
- Browser coverage: forward/reverse/drag/keyboard90-minute equality; cross-room invalid draft; Escape; projected service; keyboard after drag; external reset; location/week/month/unknown/empty/invalid draft at1440/1280/640 and CSS200%; overnight; month opens day; actual occupancy vs candidate conflict.
- Browser device zone America/New_York while grid zone Europe/Moscow; selected UTC instants remain location-correct.
- Location selection and room-week screenshots visually inspected: readable text, internal scrolling, accessible headers and selected/service differentiation.
- git diff --check and staged diff check: PASS.

Evidence relative to worktree: .cache/ui-modernization/m3b-full/ (unit.log, check.log, final-browser.log, browser-probe.mjs, browser-results.json, screenshots).
Stories contain explicit response fixtures; these checks do not replace real API availability/privacy acceptance or full A01–A31 integration.
CSS zoom200 and equivalent640px width were tested, not a claim of native browser zoom automation.
No runtime deployment, main dependency writes, shared dist rebuild, DB mutation or new dependency.
Current main lock/workspace files remain uncommitted environment overlays; own package resolution points to own contracts.
