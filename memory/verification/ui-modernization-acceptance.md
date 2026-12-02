# Plan0046 M6b — phase 1 presentation acceptance

Date: 2026-11-03. **Phase 1 UI-only verification: PASS within the stated scope. Original Plan0046 is NOT complete.**
The owner subsequently authorized remaining UI interaction and necessary safe API work while preserving business rules. This report records only the already completed presentation source; that subsequent implementation is not included in its tested SHA.

## Identity and scope

- Tested application source: `67df3c151f50e93758a65a1647c1ae20cabab5a6`, branch `feat/ui-functional-audit-2026-11-03`.
- Committed comparison baseline: `5688078b600b8a4ed38cb342b9555ed6fd65d9e1`.
- Host/cwd independently checked: `vladimir-CompName`, `/home/vladimir/Documents/TakeRoom`; repository `prog/`.
- Every project command used direct SSH to `taskstree-local`, tool shell `/bin/sh`, login=false. Node/browser ran in existing Docker through make. No project copy or artifacts on the agent VM.
- Application verification used the actual main working tree: the source SHA plus its preserved pre-existing dirty baseline. This is not asserted to be a pristine checkout or identical to the deployed production build.
- Documentation-only worktree: `prog/.cache/ui-modernization/worktrees/m6b`. Only this report is committed by M6b.
- No deployment, production service restart, migration, seed, reset, dependency installation, push or business mutation was performed by M6b. Login created ordinary real sessions.

## Source and preservation review

The committed diff from baseline through the tested SHA contains presentation/components/styles, stories, existing UI-probe adaptations, reports and progress tooling. The committed diff is empty for `apps/api`, `packages/contracts`, feature `model/` modules, `shared/api`, lockfile and workspace dependency manifest.

JSX review confirmed retained form handlers, request parameters, validation, money/time calculations, role branches, booking attempt flow, permissions and existing action conditions. Presentational extraction preserves calls and conditions. Explicitly authorized UI behavior consists of the wildcard404 renderer, native disclosure of mounted filter controls, calendar keyboard scroll region, and owner-panel focus/Escape calling the existing close action when not pending. These are not new availability, query invalidation or business rules.

All recorded pre-existing dirty-file SHA256 values matched after integration except `memory/status.md`; the coordinator identified its additional unrelated21st-bookmarks lazy-load entry from a concurrent session. That entry was preserved. Progress JSON and generated dashboard are coordinator-owned evolving artifacts, not application source changes. No unrelated dirty changes were staged by M6b.

Evidence: `.cache/ui-modernization/final/{source-sha.txt,changed-files.txt,change-stat.txt,protected-scope.txt,dirty-hashes.txt,ui-review.diff}`. The protected-scope file has zero lines.

## Exact verification commands

All commands began with `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`.

```sh
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false tools" check
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false tools" build
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false tools" storybook-build
make -C prog sh <<'SH'
node .cache/ui-modernization/final/capture-before.mjs
SH
make -C prog sh <<'SH'
SOURCE_SHA=67df3c151f50e93758a65a1647c1ae20cabab5a6 node .cache/ui-modernization/final/capture-after.mjs
SH
git -C prog diff --check
```

- Final check: PASS, contracts/API/web typecheck and ESLint.
- Application build: PASS. Existing large-bundle/chunk-size warning remains; no bundling policy was changed.
- Storybook build: PASS, using actual application components.
- Final diff whitespace check: PASS.
- No full test suite was run. Targeted behavioral/story probes already performed for the scoped implementation commits are recorded in the individual M1–M6 reports; they were not rerun without an integration reason.

Logs: `.cache/ui-modernization/final/{check.log,build.log,storybook-build.log,before.log,after.log}`.

## Fresh browser evidence

Before:43 observations at1440×1000 of the currently deployed UI,39 actual route patterns plus an extra practitioner-price context. Real owner/practitioner/admin login succeeded. Navigation errors0, page errors0, horizontal overflow0. This is fresh evidence, separate from the historical0045 audit.

After:86 observations of the integrated built UI, covering the same39 route patterns and role/price contexts at1440×1000 and1280×900. Navigation failures0, technical error screens0, page errors0, horizontal overflow0.

The browser retained the actual configured HTTPS origin. An ephemeral HTTP server served the exact `apps/web/dist` build; Playwright forwarded only API requests to existing localhost8080 and preserved origin/cookies. API responses were real, not mocked. The asset server and browser were closed at runner completion. No tunnel or deployed frontend was changed. This validates combined frontend/real-backend compatibility, not external-tunnel availability.

23 additional checks PASS:
- Three real role logins; Russian404 for all four roles.
- Guest private-route redirect and owner→admin403 presentation.
- Twelve CSS200% samples across public search, calendars, editors, accounts; no page overflow and a reachable keyboard focus target.
- Twenty-one guest public location/room responses inspected: no non-null rental-price/terms or booking/block/private identity fields from the checked key set.
- JavaScript page errors zero.

Evidence: `.cache/ui-modernization/final/before/routes.json`, `after/routes.json`, before/after PNGs, and retained runners `capture-before.mjs`, `capture-after.mjs`.

Visual inspection specifically covered the before catalog, after1280 catalog, owner calendar and administrator account list. The catalog presents the first card inside the900px viewport and keeps filters compact; calendar labels and internal scrolling remain legible; administration places the create/editor area beside the list. Other pages have screenshots and measured render checks, not a claim that every pixel received independent visual review.

CSS zoom200% and640px equivalent tests in component reports are not certification of native browser zoom. The route sweep is read-only render coverage; it is not86 complete business workflows. Existing feature reports supply separate focused pending/error/focus/Escape/input-retention checks. No new public calendar was substituted with a styled schedule.

## Original A01–A31 disposition after phase 1

“Preserved/regression” below means the existing mechanism was retained and relevant scoped evidence exists; it does not declare the entire original scenario newly implemented. “Remaining” means it must be planned and verified in the next authorized phase.

| ID | Phase1 evidence / remaining original requirement |
|---|---|
| A01 | Russian404 all roles and owner403 PASS; known public pages render. A full hidden-object lifecycle/privacy scenario was not recreated in this read-only sweep. |
| A02 | Existing filter actions tested in M2 probes; city restoration/reload continuity requiring additional logic remains. |
| A03 | Existing error/retry presentation retained. Real503 recovery was not implemented or demonstrated; no production fixture substituted for the provider. |
| A04 | Existing public location cards render with role-safe responses. Required day×rooms availability grid remains. |
| A05 | Existing object links retained. Selected room/range/timezone/search-return continuity across public calendars remains. |
| A06 | Existing private day/week/month rendering tested. Public room availability calendar/default-week and month→day selection remain. |
| A07 | No new public quarter-hour range-selection gesture implemented; remains. |
| A08 | No new cross-room selection algorithm implemented; remains. |
| A09 | Existing server overlap validation retained; complete public-range selection scenario remains. |
| A10 | Existing servicing occupancy logic retained; public availability representation/selection scenario remains. |
| A11 | Existing servicing-tail rules retained; new public-grid tail validation remains. |
| A12 | Null maximum display corrected to1440min; existing limits unchanged. Full requested public selection/limits scenario remains. |
| A13 | Earliest-start/horizon rules unchanged; no new public-grid horizon behavior implemented. |
| A14 | Existing overnight schedule and booking presentations covered by scoped probes; public overnight selection remains. |
| A15 | Existing real date exceptions preserved/displayed; no new public availability evaluator implemented. |
| A16 | Existing timezone formatting/controls retained and calendar probes pass; cross-public-calendar continuity remains. |
| A17 | Existing practitioner conflict/role-safe private behavior preserved in targeted probes; complete new public context remains. |
| A18 | Guest rental/private fields absent in checked real responses; guest public calendar and selection→login continuity remain. |
| A19 | Existing guards unchanged, real private-route presentation checked and booking probe authorization regressions pass. No new public endpoint or impersonation was added. |
| A20 | Existing server money calculation unchanged; quote display preserved. Exact1001/120→125.13 example was not independently rerun by M6b. |
| A21 | Existing quote/price-change behavior covered by M3e19-case probe; new calendar stale-selection response handling remains. |
| A22 | Existing same-attempt/retry behavior covered by booking probe; no new concurrency algorithm or complete two-master public-flow race acceptance. |
| A23 | Existing actions preserved. New immediate cross-query refresh/invalidation behavior was not implemented. |
| A24 | Existing cancel/servicing states exercised in M4b component/probe checks; new derived time statuses/allowed-action logic remains. |
| A25 | Existing pending/error/input retention checked per editor. New router/beforeunload unsaved-navigation protection remains. |
| A26 | Existing readiness and destructive confirmations preserved/tested. New parent-visibility explanations or API reasons remain where absent. |
| A27 | Account/catalog editor placement and existing lifecycle probes pass. Global server-backed admin search remains. |
| A28 | Focus/keyboard/Escape and CSS200% checks pass in scope. Native browser zoom/full long-content matrix is not certified by this report. |
| A29 | Existing empty/error presentation retained; no new public range response exists to establish the full requested calendar scenario. |
| A30 | Existing query logic unchanged; new date/room reverse-response public selection handling remains. |
| A31 | Existing server servicing policy unchanged; new public availability viewport-tail contract/scenario remains. |

M3a's API boundary is documented in `ui-modernization-m3a.md`. The coordinator has separately received owner authorization for the subsequent safe contracts/adapters and UI interaction work with unchanged business rules. Phase1 does not relax privacy/auth/business invariants and does not mark the original milestone Done.

## Outcome

The integrated phase1 presentation source passes G7 build/check and the stated fresh real-browser matrix. Scoped implementation commits and detailed probes remain traceable in `ui-modernization-m1a.md` through `ui-modernization-m6a.md`. The next action belongs to the coordinator: execute and verify the newly authorized remaining original functional/API scope; do not treat this phase1 evidence as full A01–A31 acceptance.
