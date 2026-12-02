# Plan0046 M4b temporal state and actions
Host vladimir-CompName; SSH cwd /home/vladimir/Documents/TakeRoom.
Worktree prog/.cache/ui-modernization/worktrees/m4b-full; baseline a5fddb0.
All actions direct SSH, /bin/sh login=false; all Node/browser in existing Docker via make.

## Manifest9
manage-bookings/model/booking-state.ts; model/use-booking-clock.ts; ui/BookingList.tsx; ui/CancelBooking.tsx; ui/ShortenServicing.tsx; ui/Bookings.stories.js (all under apps/web/src/features/).
scripts/booking-temporal-ui-probe.mjs; scripts/booking-cancellation-browser-cases.mjs; this report.

Derived labels prioritize cancelled, then upcoming/ongoing/completed. Ordinary cancellation deadline=start; admin=end. Existing servicing clock and backend authority preserved. Specific read-only reasons cover role, cancellation, zero service and finished service. No backend/contracts/lifecycle/money/invalidation/attempt changes. Existing BookingDetailsPage supplies admin and owner/admin capabilities.

## Verification
All commands via make -C prog with RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m4b-full tools".
- check: PASS (types and lint).
- sh / pnpm --filter @app/web run storybook:build: PASS.
- sh / pnpm --filter @app/api build: PASS.
- sh / node scripts/booking-temporal-ui-probe.mjs:9 PASS; exact start/end/servicing boundary virtualclock and cancellation priority; JS0.
- sh / node scripts/booking-cancellation-probe.mjs:20 PASS, owned realAPI/time/roles/concurrency/lock boundaries and browser; cleanup PASS.
- sh / node scripts/practitioner-calendar-probe.mjs:17 PASS, owned realAPI/roles/timezones/privacy/history and browser; cleanup PASS.
- git diff --check: PASS.

Evidence relative to worktree: .cache/ui-modernization/m4b-full/results.json; .cache/m43/05564695-8e9f-46dd-bab4-1c8fd905f37e/results.json; latest .cache/m31 run in cancel-final.log. Check/build logs at worktree root.

Old cancellation browser expected editable in-progress form/server refusal; updated with coordinator approval to reason/noform/noPOST and unchangedDB. Actual server refusal cases retained.
Initial symlink environment paths corrected to /workspace without installations. Main lock/workspace copies remain uncommitted environment overlays. Existing pg fixture deprecation warning remains. No production deployment, no sharedDB reset; owned fixtures cleaned.
