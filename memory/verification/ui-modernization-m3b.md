# Plan0046 M3b — existing calendar presentation

- Date: 2026-11-03. Status: UI slice verified; full original public selection/availability package remains blocked by UI-only scope.
- Host: vladimir-CompName. SSH cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m3b, branch feat/ui0046-m3b.
- Source baseline: 672fdcc (includes M1a/M1b).

## Manifest

- apps/web/src/shared/calendar/Calendar.module.css — contained horizontal scrolling, readable headings/time gutter/events, visible focus and selected view.
- apps/web/src/shared/calendar/CalendarGrid.tsx — named focusable section around the existing grid.
- apps/web/src/shared/calendar/CalendarNavigation.tsx — labelled date/view control groups.
- apps/web/src/features/owner-calendar/ui/OwnerCalendar.stories.js — interactive example of existing navigation.
- memory/verification/ui-modernization-m3b.md — this result.

Existing event mapping, handlers, timezone, day/week/month selection, step15, resources and date bounds remain unchanged. No availability inference, new API, selection algorithm, query behavior or business rule.

## Verification

All commands use direct SSH to local, shell /bin/sh, login=false. Node/browser execute inside existing Docker tools through make:

```sh
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3b tools" check
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3b tools" sh
```

Docker shell commands: `pnpm --filter @app/web run storybook:build`, `node .cache/ui-modernization/m3b/browser-probe.mjs`.

- Final make check: PASS (contracts/API/web types and ESLint).
- Isolated Storybook build: PASS.
- Five browser scenarios: day/week/month/empty grids and interactive navigation. PASS at1440/1280/640; CSS zoom200 no document overflow; named region receives visible keyboard focus and ArrowRight scroll; existing day/week/month date movement, typed date and keyboard pressed state preserved. JS errors0.
- Visual review of day640 screenshot: events/room names readable; narrow view intentionally scrolls horizontally within the calendar.
- git diff --check: PASS.
- First check found53-line component due multiline wrapper. Semantic named section reduced wrapper lines; no lint limit weakened. Final check passed.

## Evidence and limitations

Evidence relative to worktree: `.cache/ui-modernization/m3b/`: baseline-sha256.txt, check.log, storybook-build.log, browser-probe.mjs, browser-results.json and screenshots.
Fresh before screenshots were not captured; pre-edit source hashes retained. 640px and CSS zoom200 are accessibility layout checks, not native browser zoom certification. Storybook scenarios do not certify production privacy, availability or owner mutations. No new test framework, DB writes, shared dist overwrite, demo/runtime restart or push.
Current main lock/workspace were used only as uncommitted environment overlays with auto dependency verification disabled; no dependency installation. Original M3b A07–A17/A30 new selection behavior not implemented, because it needs forbidden logic/API changes.
