# Plan0046 M5a — place editor presentation

- Date: 2026-11-03; verified host vladimir-CompName; SSH cwd /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m5a; branch feat/ui0046-m5a.
- Baseline: f72dc4d. Scope: UI-only under owner's autonomous instruction.
- Coordinator decision: one agent owns original M5a; six sequential subpackages each have a manifest, targeted gate and scoped commit.
- State/validation/submit payloads/map provider/permissions/publication lifecycle are preserved. New navigation guards/readiness APIs are outside scope.
- Main status/plan and unrelated dirty work are not included in these commits.

## Verification environment

All commands use direct SSH and /bin/sh, login=false. Node/browser run in existing Docker through:
`make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m5a tools" check`
and the same prefix with `sh`.

The isolated worktree uses existing dependency symlink entries; main lock/workspace files are uncommitted environment overlays, never published. No install, API/DB/runtime change or shared build overwrite.
Existing Storybook real components are built with `pnpm --filter @app/web run storybook:build`; retained scoped runner is `node .cache/ui-modernization/m5a/browser.mjs <part>`.
Evidence lives in worktree `.cache/ui-modernization/m5a/`. CSS zoom200 and viewport640 are recorded honestly, not native browser zoom. No fresh before screenshots; committed baseline/source diff is the comparison.

## Holding

Manifest3:
- apps/web/src/features/edit-holding/ui/HoldingForm.tsx — sections and contact grid markup.
- apps/web/src/features/edit-holding/ui/HoldingForm.module.css — compact adaptive fields and visible focus.
- This report.

Checks: isolated Storybook build PASS; five actual component states (filled, empty, pending, saved, server-error) PASS on1440/1280/640 and CSS200; pending submit disabled, input retained after failure, keyboard focus reachable, overflow0, JS0. Screenshot1280 visually reviewed. Handler/state code unchanged.

Gate: make check PASS; git diff --check PASS.

## Location

Manifest3: LocationForm.tsx (contact/address headings), LocationEditor.module.css (fieldset rhythm/adaptive contacts/focus), this report.
Existing LocationEditor/AddressPicker and geography/provider behavior unchanged.
Gate: make check, isolated Storybook build, diff-check PASS. Three actual states filled/inherited/pending PASS on1440/1280/640/CSS200, pending submit disabled, keyboard focus, overflow0, JS0. Filled screenshot visually reviewed. Provider/map network scenarios not rerun because their code/handlers were unchanged; no claim of503 resolution.

## Room

Manifest3: RoomFields.tsx (equipment class only), RoomForm.module.css (equipment grouping/focus), this report.
Gate: make check, Storybook build and diff-check PASS. Five existing states filled/create/empty-equipment/save-failure/pending PASS at1440/1280/640/CSS200; pending reached by actual submit and disabled, failed save retained edited name, focus reachable, JS0/overflow0. Screenshot1280 reviewed. RoomForm/useRoomForm/save payloads unchanged.

## Rental terms

Manifest2: RentalTermsForm.module.css (adaptive field grid/grouping/focus), this report. TSX/hooks/copy/limits/money unchanged.
Gate: make check, Storybook build and diff-check PASS. Five existing states filled/draft/pending/save-failure/precision PASS at1440/1280/640/CSS200, failed save retained changed minimum, pending submit disabled, keyboard focus, overflow0/JS0. Screenshot1280 reviewed. Existing24-hour maximum and tariff precision text retained.

## Room schedule

Manifest5: RoomScheduleEditor.tsx (form class), WeeklyHoursForm.tsx (week layout), TimeIntervalsFields.tsx (interval row class), new RoomSchedule.module.css, this report.
All date/time/exception/step/timezone state and handlers unchanged; DateExceptionsForm unchanged.
Gate: make check, Storybook build, diff-check PASS. Six existing states filled/empty/missing-geography/pending/save-failure/midnight PASS on1440/1280/640/CSS200, missing-geography/pending submit disabled, failed save retains edited time, focus reachable, overflow0/JS0. Filled1280 screenshot reviewed.
The first browser harness expected raw error text; corrected to the existing Russian generic error mapping after reading the unchanged hook. Final browser rerun PASS; no product fix or expectation weakening.

## Publication — verified, no application change

The existing PublicationControls, CancelFutureBookings and Publication.stories provide separate effective visibility/publication state, actual missing requirements, explicit destructive consequences and two confirmation steps. Coordinator approved verification without cosmetic churn; no publication source changed.
Six existing states published/hidden/closed/not-ready/confirmation/pending PASS at1440/1280/640/CSS200, overflow0/JS0. Published flow: empty reason prevents next, entered reason reaches second confirmation, Back retains it, Cancel closes the actual component confirmation without an API mutation; pending disables next/cancel. Not-ready displays existing schedule/tariff reasons. Confirmation screenshot visually reviewed.
Final schedule make check/build already cover unchanged publication sources; not rerun for this docs-only subpackage. Scoped diff-check PASS.

## Outcome

All six authorized presentation subpackages completed; five minimal implementation commits and this verification record. Thirty fresh Storybook component-state scenarios passed across1440/1280/640 and CSS200 with no browser JS errors or horizontal page overflow.
No product data created, no DB/runtime/deployment changes, no model/hooks/API/contracts/business-rule edits. No new dependencies or tracked test framework.
Original new unsaved-navigation protection and new readiness/API behavior remain outside UI-only authorization. These Storybook checks verify real component presentation/existing interactions, not live backend persistence or full original A01–A31 acceptance.
Environment lock/workspace overlays remain uncommitted by design. All screenshots, runners and logs stay inside the local project worktree.
