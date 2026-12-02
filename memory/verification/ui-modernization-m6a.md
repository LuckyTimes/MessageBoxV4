# Plan0046 M6a — administration UI-only

- Verified host: vladimir-CompName; project cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m6a; branch feat/ui0046-m6a.
- Baseline: f72dc4d. All project actions used direct SSH; Node/browser executed in Docker via make.
- Scope: accounts, activities, equipment and services in separately verified commits. No global admin search, API, permissions, mutation handlers, lifecycle or validation changes.

## Accounts

Manifest: pages/admin-accounts/ui/AdminAccountsPage.tsx and AdminAccountsPage.module.css; scripts/admin-accounts-browser-cases.mjs; this report.

The list and editor now share a desktop layout, with selected credentials above registration in the side panel. On narrow/zoom-equivalent layouts the editor precedes the list. Account card/status/lifecycle controls and existing state/handlers are preserved. Navigation wraps and links have visible focus.

Verification commands:
- make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m6a tools" check — PASS.
- Same RUN, admin-accounts-browser-probe — initial12/13 PASS; one existing stale selector expected email/role/status as one text, although baseline already renders separate Text and Status. Corrected to the same row's deleted status; absence of Edit remains asserted.
- Same RUN, sh: node .cache/ui-modernization/m6a/accounts-layout.mjs — extended existing browser runner:14/14 PASS, JS0, owned cleanup PASS (.cache/m11-probe/cbfd998a076d408890b8dc59c5b45512).
- Same Docker shell: node scripts/admin-accounts-probe.mjs all f72dc4d dirty — 19/19 PASS, owned cleanup PASS (.cache/m11-probe/e5c9476cf18447ff8761f8959c35856e).
- Desktop1280 screenshot visually reviewed; editor visible adjacent to list. 1440/1280/640, CSS200%, focus and reachable submit checked by the extended real API/browser runner.
- Evidence: worktree .cache/ui-modernization/m6a/accounts-*.log and accounts-{1280,1440,640}.png; owned API fixtures and databases cleaned by existing runners.

Environment: real root node_modules with symlink entries to existing dependencies; current main lock/workspace files are uncommitted environment overlays only. No dependency install, shared dist overwrite, demo reset, migrations, deployment or push.
Native browser zoom is not claimed; CSS200% and equivalent640px access were checked. No fresh before screenshots; HEAD source is the before baseline.

## Activities

Manifest: admin-activities/ui/ActivitiesList.tsx, ActivityForm.tsx, ActivityCatalog.module.css, ActivityForm.stories.js; this report.
Selected rename form precedes the list; heading includes the existing selected name. Card layout, focus and form boundaries are presentation only; query/actions/validation unchanged.
Verification: make check PASS; isolated Storybook build PASS; scoped story ESLint PASS; Docker node .cache/ui-modernization/m6a/catalog-browser.mjs activity —5/5 PASS (create/pending/rename/failed-save/list),1440/1280/640/CSS200%, keyboard focus, retained draft, selected editor before list, cancel unchanged, JS0. Screenshot visually reviewed.
Evidence: .cache/ui-modernization/m6a/activities-*.log, activity-*.png and activity-browser-results.json. Cached queries are Storybook fixtures only, not production API evidence. One temporary runner syntax error was corrected before the passing run.

## Equipment

Manifest: admin-equipment/ui/EquipmentList.tsx, EquipmentForm.tsx, EquipmentCatalog.module.css, EquipmentForm.stories.js; this report.
Selected rename form precedes the long list; current object name is visible in the form heading. Existing visibility/actions/validation remain unchanged.
Verification: make check PASS; isolated Storybook build PASS; Docker node .cache/ui-modernization/m6a/catalog-browser.mjs equipment —5/5 presentation states PASS at1440/1280/640/CSS200%, focus, retained failed-save draft, selected editor placement and unchanged cancel; JS0. Rename screenshot visually reviewed.
Evidence: .cache/ui-modernization/m6a/equipment-*.log, equipment-*.png and equipment-browser-results.json. Storybook fixtures do not claim a new backend scenario.

## Services

Manifest: admin-services/ui/ServicesList.tsx, ServiceForm.tsx, ServiceActivitiesEditor.tsx, ServiceCatalog.module.css, ServiceForm.stories.js; this report.
Existing rename and activity-link editors precede the list. Current service name remains visible; compact cards and editor boundaries match the other catalogs. Selected/linked state, mutation handlers, visibility and associations remain unchanged.
Verification: final make check PASS; isolated Storybook build PASS; Docker node .cache/ui-modernization/m6a/catalog-browser.mjs service —5/5 states PASS,1440/1280/640/CSS200%, focus, failed-save draft retention, rename/cancel, activity-link editor before list and hidden activity selectable/cancel without mutation, JS0. Screenshot visually reviewed.
Evidence: .cache/ui-modernization/m6a/services-*.log, service-*.png and service-browser-results.json.

## Outcome

All four authorized M6a presentation subpackages verified separately. Accounts commits include actual isolated API/browser flows; catalog stories use cached presentation data and do not assert new backend behavior. No global account search or new API was added. No business logic, hooks, contracts, permissions or destructive-action policy changed. Original global-search/API requirements remain outside UI-only scope.
Main project dirty changes were not staged; only this worktree's explicit manifests were committed. Coordinator integrates each commit serially. Environment lock/workspace overlays remain uncommitted.
