# M3c full — public location availability

Host vladimir-CompName; SSH cwd /home/vladimir/Documents/TakeRoom.
Worktree prog/.cache/ui-modernization/worktrees/m3c-full. Business policies unchanged.

## Foundation

Manifest: shared/booking-context/index.ts,booking-context.ts,booking-context.spec.ts and this report.
UTC quarter-hour positive ranges up to24hours, bounded internal return routes and allowlisted query fields.
Selection tokens never propagate through generated return URLs. URL timezone is a display hint only; real calendar uses the public page/API zone.
Verification: make check PASS (contracts/API/web TypeScript and ESLint); targeted booking-context Vitest 3/3 PASS. Adapter and real location calendar follow in separate scoped commits.

## Typed adapter

Manifest: features/public-availability/api/public-availability.ts, model/use-public-availability.ts, index.ts and this report.
Shared HTTP client validates every response with the public contract. Query identity includes actor, resource, zone, range, duration and paging; cancellation is forwarded to HTTP. No placeholder data or availability inference.

Adapter verification: make check PASS. Foundation malformed protocol-relative regression PASS; all non-single-slash return paths rejected before URL parsing.

## Public location calendar integration

Manifest (10): public-availability/index.ts, model/use-public-availability.ts, model/use-availability-context.ts, ui/PublicAvailability.tsx, ui/AvailabilityControls.tsx, ui/AvailabilitySelectionPanel.tsx, ui/PublicAvailability.module.css; public-places/ui/PublicPlace.tsx; pages/public-location/PublicLocationPage.tsx; this report.
The public-place slot is rendered only after the current public page succeeds. Page supplies actor identity/type and authoritative location timezone; the feature does not import auth or booking features. Same-resource/actor/zone/offset placeholders preserve room metadata but strip ALL starts and busy intervals. Grid stays mounted during drag while its cells become unknown; confirmation uses only successful, nonfetching, nonplaceholder current data and exact UTC start/end membership. 403/404 discards even metadata. API failure is explicit and never treated as an empty location.
Date navigation and native interval inputs use location time, including overnight intervals and invalid-draft explanations. Duration changes clear prior selection. Cross-room errors cannot persist as a valid URL. Guest receives no price; owner cannot book as practitioner. Valid choices link to existing booking flow with UTC context; inline quote/confirm and login return are later M3e scope. Actual booking policies remain server-owned.
Room pages reuse the exported PublicAvailability resource prop; room-specific page composition/view controls are M3d scope.

Verification environment: existing project tools container via make, own contracts/API builds and owned location-catalog-ui-fixture API/database with cleanup; no production deploy/reset. All evidence under .cache/ui-modernization/m3c-full/ in this worktree. make check PASS after integration; final browser groups recorded in browser-results.json. Screenshot location.png inspected for readable controls/grid, horizontal room layout and no guest prices. Browser zone America/Los_Angeles versus server Europe/Moscow.

Verification commands (through SSH from project root):
- make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3c-full tools" check
- Same prefix + sh, then pnpm --filter @app/contracts run build; pnpm --filter @app/api run build (own outputs only).
- Same prefix + sh, then node .cache/ui-modernization/m3c-full/browser-probe.mjs.
- git diff --check.

Real browser coverage includes A04/A05/A08/A29 behaviors: real anonymous API/no prices; exact UTC selection and matching legacy/header room links; failed refresh clears a previously valid CTA; duration invalidation; explicit503/retry;350ms latency drag with stable grid and exact60min; real empty location; invalid URL; native overnight120min selection with invalid intermediate draft; cross-room draft clears previous confirmation; context-only links derive local date and duration;640px viewport without document overflow; practitioner and owner sessions;12-room server paging; unpublished location hides calendar; zero browser JS errors. No private busy type is inferred or shown. Public metadata is reused only for matching actor/resource/zone/page and without busy or candidate decisions.
Screenshots location.png and location-mobile.png visually inspected. Probe fixture lifecycle cleans its owned DB and map resources; production state untouched. Dependency lock/workspace changes are environment overlays and excluded from every commit.

Final result: make check PASS; real API Chromium16/16 groups PASS; zero page errors; foundation3/3 unit tests PASS. Final browser-results.json records all16 PASS. Legacy room cards preserve only matching-room UTC context and sanitized returnTo; other-room links do not relabel a checked interval.
