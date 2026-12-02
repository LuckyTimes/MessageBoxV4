# UI0046 M1a — shell and access presentation

- Date: 2026-11-03. Status: UI-only implementation verified.
- Authorization: owner requested autonomous UI milestone execution and per-task commits; application logic changes prohibited. Coordinator approved this manifest and unknown-route presentation fallback.
- Verified host: vladimir-CompName; command cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m1a; branch feat/ui0046-m1a.
- Auth guards, existing routes, role link sets, login handler, queries, API and business rules unchanged.

## Manifest (10 files)

1. apps/web/src/app/AppLayout.module.css — compact shell, active account, keyboard focus, narrow viewport wrapping.
2. apps/web/src/app/AuthRoute.tsx — denied-state wording and safe navigation links only.
3. apps/web/src/app/router.tsx — unknown-route presentation fallback only.
4. apps/web/src/app/NotFoundPage.tsx — Russian404, public safe exits within existing shell.
5. apps/web/src/app/styles/global.css — remove960px body minimum that prevents200% access; minimum320px.
6. apps/web/src/pages/home/ui/HomePage.module.css — compact hero and wrapped helper card.
7. apps/web/src/pages/account/AccountPage.tsx — guidance and accurate calendar copy.
8. apps/web/src/pages/account/AccountPage.module.css — card spacing, focus, readable narrow layout.
9. apps/web/src/pages/login/LoginPage.tsx — account credential guidance.
10. memory/verification/ui-modernization-m1a.md — this manifest and verification.

## Verification

All commands run via SSH from the verified root, with shell=/bin/sh and login=false.

- make -C prog check RUN="docker compose run --rm -T -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m1a tools" — PASS after final CSS change (contracts/API/web typecheck and lint).
- git -C prog/.cache/ui-modernization/worktrees/m1a diff --check — PASS.
- make -C prog sh with same RUN and node --input-type=module from stdin: existing Vite createServer on127.0.0.1:21563 + Playwright chromium;21 checks PASS, page errors0.
- Live API guest: home/login/unknown URL at1280×900,1440×1000 and640px CSS viewport; anonymous account redirect; keyboard skip link.
- Rendering fixtures: owner/practitioner/admin account at same widths; one active workspace link; owner403 admin access presentation and safe return. These are UI fixture checks, not real-auth integration evidence.
- No page overflow in checked screens.640px CSS viewport exercises layout equivalent of200% at1280px; native browser zoom not claimed.
- Visual inspection:404 desktop and owner640 screenshot; no clipping or inaccessible actions.
- Evidence: worktree .cache/ui-modernization/m1a/ contains baseline.sha256, browser-results.json and screenshots. No DB writes or main runtime changes.
- Fresh before screenshots were not captured; baseline source hashes retained. Whole39-route matrix and real-role integration remain M6b.

## Tooling and limitations

- Worktree dependency directories reference installed main dependencies; no dependencies committed.
- Initial pnpm exec automatically synchronized dependencies (reported -29 packages); coordinator notified. Subsequent runs disable verifyDepsBeforeRun explicitly. Two initial check attempts were blocked by pnpm safety checks on symlink dependency/task-state directories; real directories resolved this without source-rule weakening.
- Main current lock/workspace were copied only as uncommitted verification environment, then restored to the worktree baseline before commit. Shared existing dirty changes are not included.
- Browser harness first exposed the960px global minimum, fixed within approved scope. Role fixtures initially allowed unrelated401 responses to invalidate session; then a broad route intercepted Vite source imports. Final fixture scope is /api/v1 only;21 checks passed after corrections.
- No return-context logic, new auth behavior or generic data-error handling added. This package does not claim all original UI0046 acceptance.
