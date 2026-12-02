# Plan0046 M3d — public room informational schedule

- Date: 2026-11-03. Status: UI slice verified; the original public week/day/month availability calendar remains blocked by the owner's UI-only scope and missing approved public availability API (M3a).
- Verified host: vladimir-CompName; SSH cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m3d, branch feat/ui0046-m3d, baseline f72dc4d.
- All project operations used direct SSH; Node/Playwright used the existing Docker tools through make. No project files on VM, new dependencies, DB mutations or runtime deployment.

## Manifest

- apps/web/src/features/public-places/ui/PublicRoomSchedule.tsx — semantic weekday/date rows, visible timezone and clearer availability explanation.
- apps/web/src/features/public-places/ui/PublicPlace.module.css — schedule-specific row layout, notice, numeric alignment and narrow-width wrapping.
- apps/web/src/features/public-places/ui/PublicPlace.stories.js — empty and split/overnight informational schedule states using the actual component.
- memory/verification/ui-modernization-m3d.md — this report.

PublicRoomPage already composes the feature correctly and remains unchanged. Existing clock/hours functions, weekday lookup, exception condition, timezone value, data access, permissions and routing are unchanged. M3c layout/contact/focus styles remain intact. Working hours are explicitly not presented as free bookable time.

## Verification

All commands used the SSH project prefix above. The worktree make invocation was:
```sh
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3d tools" check
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3d tools" sh
```

Inside Docker:
- Scoped `node_modules/.bin/prettier ... --write`: PASS.
- `pnpm --filter @app/web run storybook:build`: PASS; isolated output only.
- `node .cache/ui-modernization/m3d/browser-probe.mjs`: PASS, four actual presentation states at1440/1280/640 and CSS zoom200%. Checked seven weekday labels, unchanged split intervals, midnight end wording, next-day00:00–02:00, exception date/time markup, exact timezone, empty states, existing booking link focus and no horizontal overflow. Page errors0.
- Separate real catalog and public room GET:200; a screenshot of the unchanged live room was captured. This is baseline evidence, not acceptance of deployed new UI.
- `make check`: PASS (contracts/API/web types and ESLint).
- `git diff --check` and scoped cached diff: PASS before commit.
- Visually inspected split/overnight schedule at1280: weekdays, times, timezone, exception and notice readable.

Evidence relative to worktree: `.cache/ui-modernization/m3d/` (check.log, storybook.log, browser-probe.mjs, browser-results.json and screenshots).

## Limits

No free-slot inference, new public calendar views, selection continuity, quote/confirm or duration/time arithmetic was implemented. Original A05–A17/A30 full-flow acceptance is not claimed. Stories are presentation fixtures, CSS zoom is not native browser zoom, and the live GET evidence is separate from worktree rendering.

Current main lock/workspace files and dependency symlinks were used only as uncommitted environment overlays and are excluded from this commit. No shared build output, app hooks/API, business data or published runtime was changed.
