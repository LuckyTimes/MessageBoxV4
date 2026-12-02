# Plan0046 M3c — existing public location presentation

- Date: 2026-11-03. Status: **UI slice verified; original public day×rooms availability calendar blocked** by UI-only authorization and the missing approved public availability API (M3a).
- Host: vladimir-CompName; SSH cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m3c, branch feat/ui0046-m3c, baseline672fdcc.
- All work ran through direct SSH; Node/Playwright ran in the existing Docker tools via make. No VM project files, DB mutations, dependency installation or runtime deployment.

## Manifest

- apps/web/src/features/public-places/ui/PublicPlace.tsx — labelled room/location section, contextual empty copy and room-card presentation; RoomCard extraction keeps the existing conditions, links and data unchanged.
- apps/web/src/features/public-places/ui/PublicPlace.module.css — compact spacing, intrinsic card columns, contact/heading wrapping and visible link focus; wrapping pagination.
- apps/web/src/features/public-places/ui/PublicPlace.stories.js — full-location and empty-location fixtures using the real component and existing query client.
- memory/verification/ui-modernization-m3c.md — this report.

PublicLocationPage already composes the existing feature correctly and was not changed. PublicPlaceDetails/PublicRoomTerms from M1b were preserved. API/hooks/handlers, data filtering, price arithmetic, pagination behavior, role checks and navigation targets are unchanged. Published rooms are not represented as free intervals.

## Verification

Commands were run with:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3c tools" check'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3c tools" sh'
```

Inside the Docker shell:
- `node_modules/.bin/prettier <three scoped UI files> --write`.
- `pnpm --filter @app/web run storybook:build`: PASS, output only inside worktree.
- `node .cache/ui-modernization/m3c/browser-probe.mjs`: PASS, five actual component states (location with three rooms, empty location, holding, room, terms),1440/1280/640 widths and CSS zoom200%; room links/focus outline, telephone/email, empty state retains contacts, guest has no rental price; JS errors0.
- Separate real catalog/location GET requests to current demo:200. A live baseline location screenshot was captured from the unchanged runtime. It is not acceptance of new code or a like-for-like before/after comparison.
- Final `make check`: PASS (contracts/API/web types and lint).
- `git diff --check`: PASS.
- Visually inspected location screenshots at1280 and640; room cards, contact block and keyboard outline remain readable.

Evidence relative to worktree: `.cache/ui-modernization/m3c/`: check logs, Storybook log, retained browser runner/results and screenshots. The first lint pass caught an oversized JSX function; RoomCard extraction resolved it. The first live baseline navigation returned ERR_NETWORK_CHANGED; its read-only retry passed. No expectation was weakened.

## Limits and handoff

- Stories are presentation fixtures. The real GET smoke is separate and does not claim production UI deployment, role authorization testing, native browser zoom or full original A04/A05/A08/A29.
- No public availability grid, new day selection or availability inference was implemented. M3a remains the dependency blocker.
- Current main lock/workspace files and dependency links were used as uncommitted environment overlays, excluded from the commit.
- M3d may now edit PublicPlace.module.css after integrating this change; preserve these responsive/focus styles.
