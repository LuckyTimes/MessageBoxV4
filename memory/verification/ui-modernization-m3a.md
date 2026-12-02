# Plan0046 M3a — public availability boundary

Date: 2026-11-03. Status: **blocked by the owner’s UI-only scope**. This is a source inspection, not an implementation or acceptance pass. Worktree `feat/ui0046-m3a`, based on `5688078b600b8a4ed38cb342b9555ed6fd65d9e1`; source `prog/` has unrelated dirty changes and the running demo is not asserted to match this worktree. Host `vladimir-CompName`; project root `taskstree-local:/home/vladimir/Documents/TakeRoom`. Plan0046 was read from the untracked source document; M0 is `memory/verification/ui-modernization-m0.md` in the source tree.

## Inspected boundaries

Paths are relative to the M3a worktree. Controller paths below are relative to the API prefix.

- `apps/api/src/modules/operations/presentation/public-pages.controller.ts`, `application/get-public-page.use-case.ts`, `application/public-page-composer.service.ts`, `packages/contracts/src/public-pages.ts`: `GET public/:resource/:id` returns a visible public page. The location response has no availability grid; the room response contains an informational schedule and optional rental terms. The composer supplies rental terms only for an authorized practitioner. Schedule alone is not proof of a free bookable interval.
- `presentation/location-search.controller.ts`, `application/search-locations.use-case.ts`, `packages/contracts/src/location-search.ts`: `GET public/locations` accepts one optional start and duration; its room result says `not_checked` or `available`, with optional role-dependent price, and is a paginated search result. This is not a range calendar or a free-slot feed; `not_checked` must not be rendered as free.
- `presentation/practitioner-calendar.controller.ts`, `application/get-room-calendar.use-case.ts`, `packages/contracts/src/practitioner-calendar.ts` and `owner-calendar.ts`: `GET rooms/:id/booking-calendar` requires `SessionGuard` and practitioner role. It verifies visible room, rentable owner and geography; it returns room/location/timezone plus events with only start/end and literal `Занято`. It contains no free windows, availability decision, servicing classification or price. Calendar query requires offset-bearing start/end with positive range up to 43 days. `GET practitioners/me/calendar` shares the practitioner guard and is a private personal calendar.
- `presentation/owner-calendar.controller.ts`, `application/get-owner-calendar.use-case.ts`, `packages/contracts/src/owner-calendar.ts`: `GET locations/:id/calendar` requires session and owner/admin role, and checks location access. Its events include kind, IDs, booking/block IDs and comment. This private response cannot be used as a public feed.
- `presentation/booking-quotes.controller.ts` and `presentation/booking-confirmations.controller.ts`: both POST routes require origin and session guards and practitioner role; result codes are 200 for available/confirmed and 409 otherwise. `apps/api/src/modules/rentals/application/check-availability.ts` evaluates a server snapshot for a specific request. Neither the individual quote nor a busy-only list is a public availability range contract.

## Plan consequences

| Original scenarios | Consequence under current authorization |
|---|---|
| A04, A05, A06 | The requested actual public location day×rooms and room calendar navigation/selection cannot be delivered as full availability calendars by presentation changes alone. Existing public content may be styled; hidden-room privacy must remain intact. |
| A07–A08 | Visual treatment of existing controls is possible, but the requested shared range selection and cross-room behavior are not delivered by M3a. |
| A09–A17, A31 | Busy overlap, servicing tails including beyond viewport, duration, horizon, overnight, exceptions, timezone and personal-conflict requirements cannot be established as a complete public grid from the existing busy-only response or schedule. Existing server decisions remain authoritative; no new acceptance claimed. |
| A18 | Guest public calendar and selection/login continuity are blocked as a full flow; preserve price and private-field restrictions. |
| A19 | Existing role guards must remain. Source inspection confirms the declared controller restrictions, but is not a fresh authorization test or acceptance pass. |
| A20–A22 | Existing practitioner quote/confirm endpoints remain available under their current contracts and guards; new calendar-to-booking continuity and behavioral acceptance are not established by this report. |
| A23 | Existing actions and invalidation remain unchanged; this report does not establish immediate refresh after every action. |
| A29–A30 | No public range response exists here to verify its empty/error/stale or out-of-order handling; do not invent free intervals or claim these scenarios passed. |

Original M3a requires new Zod read contracts and backend use cases/facade integration. Those, new endpoints, changed guards or authorization, reusing owner payload publicly, inferred/fake availability, changes to requests, calculations, business state, booking/quote logic, persistence and DB are outside the owner’s UI-only authorization. Do not remove or relax guards. M3b–M3e may proceed only as their separately documented existing-UI presentation slices; the original calendar gates and G3 are not passed by this diagnostic.

Verification: source and contracts inspected at the paths above; no application, runtime, DB or dependency changes, and no app tests run for this documentation-only task. Scoped `git diff --check` is run before commit; this report makes no claim about runtime model attestation.
