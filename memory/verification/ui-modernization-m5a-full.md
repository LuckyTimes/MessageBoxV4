# M5a full execution verification

Host: `vladimir-CompName`. Project: `/home/vladimir/Documents/TakeRoom`.
Worktree: `prog/.cache/ui-modernization/worktrees/m5a-full`.
All changes, checks and artifacts were produced through SSH on taskstree-local.

## Foundation — A26, ADR0053

Manifest (9 files): navigation index, registry context/provider, router provider, hook,
registry unit test, interactive story, AppLayout, this report.

One aggregate registry owns one router blocker and beforeunload listener. Missing provider
throws. Explicit registry-only story provider is exported for isolated form stories.
`useUnsavedChanges(dirty: boolean): () => void` returns synchronous markClean. Call it
only after successful save and before success navigation; update the form saved baseline too.
Unchanged stale dirty render does not re-register because registration effect depends on
the dirty boolean and stable registry. Failed saves leave the registration untouched.

Verified:
- Docker make check: PASS (typecheck all packages and ESLint).
- Targeted Vitest registry aggregation test: PASS.
- Own Storybook production build: PASS.
- Chromium router story: aggregate forms, one save retains second guard, failed save,
  stay preserves input, Back discard reaches requested destination, successful save then
  navigate unblocked, actual native beforeunload dismissal retains input, Escape stays,
  repeated link discard and 200% zoom without horizontal overflow: PASS; no page errors.
- Evidence: `.cache/ui-modernization/m5a-full/foundation-check.log`,
  `foundation-build.log`, `foundation-browser-results.json`, `foundation-dialog.png`.
- Initial probe asserted Escape synchronously; corrected probe waits for detached dialog.
  One combined build shell wrapper had a misplaced heredoc redirection after successful
  build; standalone make check rerun passed. No product defect was hidden.

No business rule, API or mutation changed in this package.

## Holding, rental terms and room schedule — A26

Manifest (7 files): HoldingForm and story, useRentalTermsEditor and story,
useScheduleEditor and story, this report.
Dirty state compares draft against last successful saved baseline; failed save preserves
input and registration. Stories explicitly use the production router-aware provider.
Docker make check, own Storybook build and Chromium integration probe: PASS.
For each actual form, probe changes a field, checks guard/stay/input, saves successfully
and leaves unblocked; failure story retains guard and draft until explicit discard.
Evidence: `.cache/ui-modernization/m5a-full/place-forms-check.log`,
`place-forms-browser-results.json`. No page errors. Payloads and validation unchanged.

## Room editor — A26

Manifest (5 files): useRoomForm, RoomForm, RoomEditorPage, RoomForm story, report.
Room success navigation now runs through onSaved after the awaited mutation, baseline
update and synchronous markClean. Existing create ID and mutation are preserved.
Docker make check and Storybook build PASS (`room-check.log`).
Chromium actual-form edit success, save failure, create success immediate navigation PASS;
dirty guard/stay retains input, failed save still guards, create reaches target without
extra modal. Evidence: `room-browser-results.json`. No page errors.

## Location editor — A26

Manifest (7 files): location form hook, address hook, LocationEditor, LocationForm,
AddressPicker, LocationForm story, report. Raw city/address selection draft contributes
to form dirty state without changing the validated geography payload.
LocationEditor now awaits mutateAsync rather than returning an immediate resolved promise;
the form updates baseline and synchronously clears before onSaved navigation. Error retains
all input. Existing map preparation, revisions and business validation are unchanged.
Docker make check and Storybook PASS. Chromium filled save, save failure, immediate success
navigation and unselected raw city draft/validation guard PASS; no page errors.
Evidence: `location-check.log`, `location-browser-results.json`.

## Private publication readiness metadata — A25

Manifest (7 files): publication contract, PublicationPage, PublicationStateService,
GetPublicationUseCase, publication-issues helper, publication-readiness-probe, report.
Additive optional visibilityIssues and ownerAccountId are returned only by authorized private
GET after existing owner/admin access check. Issue metadata reuses evaluated state, account
active fact and parent issues; evaluateVisibility/evaluateRoom and mutation policies unchanged.
Owner account ID enables existing admin editor routes; public DTOs are not expanded.
Docker make check, own API build and real HTTP probe on a newly owned database: PASS.
Probe verifies room/parent missing requirements, own published flag versus hidden parent,
parent closure, account blocked/admin read, guest/foreign denial, empty issues when visible,
public and hidden responses with no issue/account metadata or private account ID.
Evidence: `readiness-backend-check.log`, `readiness-api-results.json`.
Fixture database closed/dropped and owned generated map removed. No running app restarted.

## Publication readiness UI and field navigation — A25

Final manifest (10 files): PublicationControls, PublicationReadiness, readiness-links,
Publication stories, LocationForm anchors, RoomScheduleEditor anchor, use-route-anchor,
navigation index, AppLayout, report. Coordinator approved expansion for reliable async anchors.
Own publication and effective public visibility remain separate statuses. Actual private
issues explain own/parent missing data, unpublished parents, closure and inactive account.
Links reuse existing owner/admin routes and real field IDs; optional ownerAccountId permits
authorized admin routing without feature-to-feature auth dependency. Inactive account has
no unauthorized action. Old responses without optional metadata retain local readiness.
SPA links retain unsaved guard. useRouteAnchor scrolls/focuses an existing or asynchronously
rendered field; observer exists only for a valid nonempty hash and is disconnected on
match/route change. Malformed fragments are ignored.

Verified: Docker make check and own Storybook build PASS; Chromium readiness browser probe
PASS for owner/admin links, keyboard focus, 200% zoom, inactive-account no action, legacy
response, preserved two-step cancellation (required comment, single final POST with trimmed
reason and confirmed:true), async field focus/scroll after dirty discard, stay input retention,
malformed hash. No page errors. Owner 200% screenshot visually inspected: no clipping.
Evidence: `readiness-frontend-check.log`, `readiness-final-check.log`,
`readiness-browser-results.json`, `readiness-owner-zoom200.png`,
`readiness-admin-zoom200.png`. Initial inactive-account probe counted Storybook's own anchors;
it now scopes to readiness region and waits for the actual inactive-account copy.

## Reproduction and completion

All commands use SSH host taskstree-local with project cwd above and shell /bin/sh.
Docker command prefix:
`make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m5a-full tools"`.
Gates: prefix + `check`; prefix + `sh` with commands:
- `pnpm exec vitest run apps/web/src/shared/navigation/unsaved-changes.spec.ts`
- `pnpm --filter @app/web run storybook:build`
- `node .cache/ui-modernization/m5a-full/foundation-probe.mjs`
- `node .cache/ui-modernization/m5a-full/place-forms-probe.mjs`
- `node .cache/ui-modernization/m5a-full/room-probe.mjs`
- `node .cache/ui-modernization/m5a-full/location-probe.mjs`
- `pnpm --filter @app/api run build && node scripts/publication-readiness-probe.mjs`
- `node .cache/ui-modernization/m5a-full/readiness-probe.mjs`

M5a original full scope complete: A25 actual readiness reasons/actions; A26 shared guard and
holding/location/room/terms/schedule integrations. Practitioner editors belong to M5b.
No dependencies installed, production restarted, business policy changed, or unrelated files
committed. Worktree lock/workspace overlays remain local environment differences only.
