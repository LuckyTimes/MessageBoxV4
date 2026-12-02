# Plan0046 M3e — existing booking panel presentation

- Status: UI slice verified; original public-calendar/login-return enhancements remain outside UI-only scope.
- Date: 2026-11-03.
- Host: vladimir-CompName, SSH cwd /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m3e, branch feat/ui0046-m3e.
- Baseline: 672fdcc (includes M1a/M1b). Exact initial file hashes in .cache/ui-modernization/m3e/baseline-sha256.json.

## Manifest and invariant review

- apps/web/src/features/booking/ui/BookingForm.tsx — interval beside feedback/quote, presentational quote extraction, existing formatter displays both selected dates and zone.
- apps/web/src/features/booking/ui/BookingInterval.tsx — date input grouping and existing pending state shown by kit button.
- apps/web/src/features/booking/ui/Booking.module.css — responsive two-column/stack layout and accessible input sizing.
- memory/verification/ui-modernization-m3e.md — this record.

BookingDetails and Booking.stories.js already cover suitable existing states and were left unchanged. M1b payment/contacts text remains intact. Hooks, API, quote arithmetic, attempt management, invalidation, login return, input values, validation, disabled predicates and handler calls were not changed. Quote is displayed only for the existing selection; the dates use the existing bookingTime formatter and selection input. No new booking capability or public availability is implied.

## Commands and results

All commands ran through SSH on local. Node/pnpm/browser ran only inside existing Docker tools through make. Common prefix:

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3e tools" check'
```

- `make -C prog RUN="..." check` — PASS, contracts/API/web types and lint.
- `make -C prog RUN="..." sh` → `pnpm --filter @app/web run storybook:build` — PASS, isolated worktree output.
- `make -C prog RUN="..." booking-ui-probe` — PASS, all19 existing API/browser cases. Includes real quote/price change/reconfirmation, lost-response same attempt, pending fields, auth/foreign booking, midnight/overlap, exact arithmetic and owned-resource cleanup.
- `make -C prog RUN="..." sh` → `node .cache/ui-modernization/m3e/visual-probe.mjs` — PASS,5 existing component scenarios (interval/confirmed/cancelled/large total/overnight quote).
- Visual checks:1440/1280/640, CSS zoom200%, overflow0, keyboard confirmation focus, desktop columns and narrow stacked form, dates/zone in quote. JS errors0.
- Desktop1280 and CSS zoom200 screenshots visually inspected: text readable, controls visible, no overlap.
- `git diff --check` and scoped staged diff review — PASS.

Evidence relative to worktree: .cache/ui-modernization/m3e/ (logs, hashes, screenshots, visual-probe.mjs, visual-results.json); existing full probe .cache/m30/f9098bc3-181c-4326-a5a8-41378dcaf5e0/.

## Limits and environment

- Visual overnight quote uses a contract-shaped Storybook response fixture only. Existing19-case probe independently exercises actual API and owned databases. No production response is replaced.
- CSS zoom/640-width evidence is not native browser zoom validation. Fresh before screenshots were not captured; initial source hashes and prior M1b baseline evidence remain available.
- New public calendars, login context transfer and other behavior requested by original M3e are blocked by current UI-only scope; this report does not claim full A18–A22 additions.
- Current main lock/workspace copies and links to existing dependency directories are local verification overlays, excluded from commit. PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false prevents automatic dependency synchronization.
- Existing main DB remained Running/Healthy; probe-owned DB/runtime/data were cleaned by existing runner. No demo restart, migration, reset, new dependency, shared-dist overwrite or push.
- Existing pg deprecation warning was observed, not changed.
