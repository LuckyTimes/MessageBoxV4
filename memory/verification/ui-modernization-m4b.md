# Plan0046 M4b — practitioner calendar presentation

- Date: 2026-11-03. Scope: UI-only under owner's autonomous milestone instruction.
- Verified host: vladimir-CompName; SSH cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m4b; branch feat/ui0046-m4b.
- Baseline: c50f3cb (M3b shared calendar foundation included).
- Status: scoped presentation complete. Original cross-query refresh/new time-derived statuses remain outside scope.

## Manifest

- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendarBody.tsx — existing grid and visible event agenda side by side on desktop.
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendarList.tsx — separate titles, existing time text and existing action links.
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.module.css — agenda cards, wrapping and visible link focus.
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.stories.js — multiple-location/long-title actual-component state.
- memory/verification/ui-modernization-m4b.md — this report.

No data adapters, hooks, handlers, route targets, state derivation, timezone conversions, permissions, allowed actions or query invalidation changed. Existing cancellation/history/servicing components already provide status, reasons and read-only/pending behavior; verified and deliberately unchanged. Shared calendar and owner calendar files untouched.

## Verification

All project commands used direct SSH, /bin/sh, login=false. Node/browser ran only in existing Docker via make.

Base command:
`ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m4b tools" check'`

- make check: PASS — contracts/API/web types and ESLint.
- Same make RUN with sh, then `pnpm --filter @app/web run storybook:build`: PASS, isolated output.
- Same make RUN with practitioner-calendar-probe: PASS, all17 existing API/browser cases including role/privacy, timezone, midnight/cancelled history, existing selection→booking, loading/error/retry and owned API/browser cleanup.
- Same make RUN with sh, then `node .cache/ui-modernization/m4b/browser-probe.mjs`:10 PASS — seven calendar states and three existing cancellation states. Viewports1440/1280/640, CSS200%, desktop agenda visibility, keyboard link focus, role-safe busy-only list, empty/cancelled/long titles, required reason without mutation, pageErrors0.
- Same make RUN with sh, then `node .cache/ui-modernization/m4b/servicing-probe.mjs`:6 PASS — future/in-progress editable and finished/removed/cancelled/practitioner read-only, without mutations, pageErrors0.
- Desktop multiple-location screenshot visually reviewed: list visible beside grid, long names wrap, links reachable.
- `git diff --check`: PASS; scoped diff reviewed before commit.

Evidence relative to worktree:
- .cache/ui-modernization/m4b/ — baseline hashes, logs, browser runners/results and screenshots.
- .cache/m43/3486c5a4-7afb-4ca9-bae7-3fde87d2b084/ — existing probe owned-resource evidence/results.

## Limits and environment

- CSS zoom200% and equivalent640px viewport are checked, not native browser zoom.
- Fresh before screenshot not taken; pre-edit source hashes retained. Scoped Storybook checks are distinguished from real owned-database probe.
- Existing main DB was Running/Healthy; no restart/reset/seed/demo mutation. Probe owned fixtures cleaned by existing runner.
- Current main lock/workspace files copied only as uncommitted environment overlays; existing dependencies linked, no installation/new packages. Environment overlays excluded from commit.
- Existing pg client.query deprecation warning observed, not modified.
- Full original M4b additions to derived time statuses/allowed-actions/refresh were not implemented under the strict UI-only restriction.
