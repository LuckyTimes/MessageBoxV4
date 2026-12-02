# Plan0046 M1b — UI copy and contacts

- Date: 2026-11-03. UI-only scope approved by coordinator under owner's autonomous milestone instruction.
- Verified host: vladimir-CompName; SSH cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m1b; branch feat/ui0046-m1b.
- Source baseline: 5688078b600b8a4ed38cb342b9555ed6fd65d9e1.
- Status: scoped UI implementation verified. Original full-plan acceptance is not claimed.

## Manifest

- apps/web/src/features/booking/ui/BookingForm.tsx — precise payment copy.
- apps/web/src/features/booking/ui/BookingDetails.tsx — payment copy, telephone/email links.
- apps/web/src/features/booking/ui/Booking.module.css — contact rows and keyboard focus.
- apps/web/src/features/public-places/ui/PublicRoomTerms.tsx — effective maximum text (1440 minutes for null), servicing/payment explanations.
- apps/web/src/features/public-places/ui/PublicPlaceDetails.tsx — telephone/email links.
- memory/verification/ui-modernization-m1b.md — this report.

Hooks, handlers, quote/confirmation, money arithmetic, permissions, constraints and stored data were not changed. The maximum is a display correction to the existing 1440-minute policy. PublicPlace.module.css deliberately remains untouched for later composition packages.

## Verification

All commands ran via direct SSH with /bin/sh, login=false, inside TakeRoom. Tools and browser ran in Docker. Base commands:

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m1b tools" check'
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m1b tools" sh'
```

- make check: PASS (contracts/API/web typecheck and ESLint).
- Docker shell command `pnpm --filter @app/web run storybook:build`: PASS; isolated output only in this worktree.
- Docker shell command `node .cache/ui-modernization/m1b/browser-probe.mjs`: PASS, four existing real component stories (booking interval/confirmed, public holding/terms). Exact runner retained in evidence.
- Checks: payment copy, effective maximum and servicing explanation, tel/mailto semantics, keyboard focus, no horizontal overflow at1440/1280, CSS zoom200, pageErrors0.
- Visual review of public contacts, terms and booking details screenshots: readable, controls reachable.
- `git -C prog/.cache/ui-modernization/worktrees/m1b diff --check`: PASS.

Evidence relative to worktree: .cache/ui-modernization/m1b/ (baseline-sha256.txt, check.log, storybook-build.log, browser-probe.mjs, browser-results.json, screenshots).
Fresh before screenshots were not taken; baseline file hashes were captured before edits. CSS zoom200 is not a claim of native browser zoom validation. This isolated Storybook acceptance does not substitute production booking API or full A01–A31 acceptance.

## Environment and limits

- Existing dependency directories were linked; real root node_modules/state directory was required by pnpm12.
- Current main pnpm-lock.yaml/pnpm-workspace.yaml were copied only as uncommitted environment overlays, excluded from this commit.
- Initial pnpm exec printed an implicit up-to-date dependency check; subsequent runs explicitly set verified PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false.
- Infrastructure setup failures (unsafe symlink state), then two nullable JSX operand lint errors, were resolved; final gates passed.
- Website/Telegram/WhatsApp remain plain text; no URL parser, messaging integration or new dependency was introduced.
- No DB mutations, runtime deployment, shared dist overwrite or push. Existing dirty main files were not committed.

