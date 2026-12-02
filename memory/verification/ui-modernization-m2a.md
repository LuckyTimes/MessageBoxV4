# Plan0046 M2a — compact location search UI

Date: 2026-11-03. Status: UI-only slice Done; original URL/context/validation requirements remain outside the owner's UI-only authorization.
Host: taskstree-local → vladimir-CompName. Verified cwd: /home/vladimir/Documents/TakeRoom.
Worktree: prog/.cache/ui-modernization/worktrees/m2a, branch feat/ui0046-m2a.
Base: 8e7bc79 plus M1a prerequisite 672fdcc (local cherry-pick 2317867).

## Manifest

- apps/web/src/features/location-search/ui/LocationFilters.tsx — native disclosure for equipment/price.
- apps/web/src/features/location-search/ui/LocationResults.tsx — result count and readable card metadata grouping.
- apps/web/src/features/location-search/ui/LocationSearch.module.css — compact spacing, wrapping columns, focus.
- apps/web/src/features/location-search/ui/LocationSearch.stories.js — real filter/result composition story.
- scripts/location-catalog-ui-cases.mjs — four disclosure clicks before existing interactions.
- memory/verification/ui-modernization-m2a.md — result and evidence.

No hooks, query keys, request parameters, role predicates, handlers, money/date calculations, input constraints or backend/contracts source changed. Native details keeps inputs mounted and values in FormData while collapsed. Existing test assertions unchanged.

## Verification

Every command ran over direct SSH from the verified root, tools in existing Docker only.
Make argument used throughout:
RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m2a tools".

- make -C prog RUN="..." check → PASS (final source, types and lint).
- make -C prog RUN="..." sh with pnpm --filter @app/web run storybook:build → PASS, isolated output.
- Same make sh with pnpm --filter @app/contracts run build && pnpm --filter @app/api run build → PASS, isolated output; existing DB already healthy, not restarted.
- Same make sh with node scripts/location-catalog-ui-probe.mjs → 13 PASS, including owned DB/map/runtime cleanup.
- Inline Node/Playwright through make sh → 9 targeted Storybook checks PASS: keyboard disclosure, closed-default, checked/value persistence and FormData while collapsed, 1280/1440/640 layouts, CSS zoom200%, error/loading/empty, guest/practitioner prices, JS errors0.
- Read-only browser of worktree-built app with real demo GET API forwarding → 1280/1440/640 PASS, overflow0, JS errors0. At1280×900 and1440×900 first card heading y=579.98px with content visible above fold.
- git -C prog/.cache/ui-modernization/worktrees/m2a diff --check → PASS.
- Baseline and final1280 screenshots visually inspected. Final card metadata no longer touches holding link.

Evidence relative to worktree:
- .cache/check.log, .cache/storybook-build.log.
- .cache/ui-modernization/m2a/{browser-results.json,live-ui-results.json,location-probe.log}.
- .cache/ui-modernization/m2a/baseline-live-1280.png (pre-existing deployed runtime).
- .cache/ui-modernization/m2a/app-after-{1280,1440,640}.png (worktree frontend, real demo GET).
- .cache/ui-modernization/m2a/compact-{1280,1440,640}.png and zoom-*.png.
- .cache/m40/20d36b0d-e085-41c6-b9f6-9d18680767dc/results.json and screenshots.

Full location probe initially passed9 and stopped on a fourth hidden-checkbox interaction. Added missing disclosure click without changing assertions; second run passed13. First visual check found CSS200% overflow from fixed columns; intrinsic auto-fit fixed it. Final checks used corrected source. No framework/dependency added.

## Limitations and preserved state

- Storybook fixture data verifies real UI, not provider availability. Existing isolated probe replaces only its own provider, as before. Real Geoapify503 restoration unverified/outside UI-only.
- Existing duration max527040 and URL/booking-context behavior preserved; full original A02/A05/A12 additions not claimed.
- CSS zoom200% plus narrow viewport checks are not native browser zoom attestation.
- Baseline deployment has prior dirty project state; final frontend includes M1a prerequisite. Not a claim that before/after source differs only by M2a.
- No deployment, DB reset, migration, tunnel change, push or unrelated commit. Owned fixture cleanup PASS.
- Dependencies reused via local-only symlinks. Current main pnpm lock/workspace copied as uncommitted validation overlay; excluded from commit. Main dependency files unchanged.
