# Plan0046 M1b full — contacts

- Date: 2026-11-03; source baseline 45b2a660ddbd6c1442e84542548df923ff6234b0 plus this change.
- Host vladimir-CompName; SSH cwd /home/vladimir/Documents/TakeRoom; worktree prog/.cache/ui-modernization/worktrees/m1b-full, branch feat/ui0046-full-m1b.
- Scope: public holding/location and practitioner contact displays and booking location/practitioner contacts. Existing phone/email links preserved. Website and messenger values become links only when an absolute HTTP(S) URL parses safely; other values remain selectable text. Copy has success feedback and an accessible failure instruction. No generated destinations, API, policy, dependencies or network on render.

## Verification

All execution on local through direct SSH with /bin/sh, login=false. Commands from TakeRoom root:

```sh
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m1b-full tools" check
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m1b-full tools" sh
# Inside Docker:
pnpm --filter @app/web run storybook:build
node scripts/ui-modernization-m1b-full-probe.mjs
git -C prog/.cache/ui-modernization/worktrees/m1b-full diff --check
```

- Final make check: PASS (typecheck and lint). Earlier runs fixed restricted imports/complexity then probe globals; final pass includes the probe.
- Storybook build and browser probe: PASS; real PublicPlaceDetails, BookingDetails and PublicPageContent fixtures; HTTP/HTTPS links, tel/mail, javascript/data/protocol-relative values and plain handles, success feedback and keyboard activation, selectable manual fallback, real Chromium clipboard permission denial, 1440/1280 overflow and CSS zoom 200%, zero page errors and external requests.
- Screenshot public-zoom200.png visually inspected; CSS zoom is not native browser zoom. Browser probe and results: scripts/ui-modernization-m1b-full-probe.mjs and .cache/ui-modernization/m1b-full/browser-results.json; screenshots and build log in same ignored evidence directory. Real production pages and full A01–A31 acceptance are outside this scoped check.
- Environment overlays: copied main pnpm-lock.yaml/pnpm-workspace.yaml and node_modules links excluded from commit; no dependency installation, shared database mutation, deployment or push. No unrelated main-worktree changes touched.
