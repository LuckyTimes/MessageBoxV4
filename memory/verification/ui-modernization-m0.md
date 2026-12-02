# Plan0046 M0 — UI-only execution map

Date: 2026-11-03. Status: M0 UI-only scoping complete; original full M0 and full Plan0046 acceptance not claimed.
Host verified: `vladimir-CompName`. SSH root: `taskstree-local:/home/vladimir/Documents/TakeRoom`.
Source repository: `prog/`, HEAD `5688078b600b8a4ed38cb342b9555ed6fd65d9e1`, branch `feat/ui-functional-audit-2026-11-03`.
Document worktree: `prog/.cache/ui-modernization/worktrees/m0`, branch `feat/ui0046-m0`.

## Authorization and execution constraints

The owner explicitly scheduled all packages autonomously, one subagent per task, maximum parallelism, status polling every three minutes and Git commits after verification. The owner also prohibited application logic changes: UI only. This later instruction limits the original Draft plan. It does not authorize public APIs, availability rules, backend fixes, new dependencies, database changes, deployment, or push.

Read the original `memory/plans/0046-ui-modernization.md` from the source repository: it is currently untracked and is not automatically included in a commit. All project operations and evidence stay under the verified local root through SSH, with tool shell `/bin/sh`, `login=false`. Node and browsers run only in Docker via make. Playbook is not used. Keep inherited AGENTS unchanged.

Allowed: layout, visual hierarchy, CSS Modules, labels, semantically correct contact links, accessibility/focus and local presentation controls that preserve existing actions and data flow. Not allowed: changing API requests/contracts, query identity/invalidation semantics, validation, calculations, authorization, filtering rules, booking attempt handling or business state. New styles or presentation components are allowed within an explicit package manifest; dependencies/configuration are not.

Do not declare the original calendar requirements complete using a styled schedule, placeholder or invented free intervals. A missing public API remains a blocker. A coordinator can resolve implementation questions within UI scope, but cannot override the owner's logic prohibition.

## Baseline and evidence

Source tree already has unrelated dirty changes in backend/domain, contracts, dependency manifests, Makefile/tools, CityPicker and memory. Preserve all; do not stage automatically. A worktree of HEAD does not contain these changes and is not byte-equivalent to the running demo. Record that difference in final verification.

Fresh read-only Chromium baseline, 1280×900, current runtime at http://127.0.0.1:8080:

| Route | HTTP | Observation | Overflow |
|---|---|---|---|
| /public/locations | 200 | Catalog and three existing location headings | none |
| /public/practitioners | 200 | Practitioner catalog heading | none |
| /not-a-route-ui0046 | 200 | Unexpected Application Error! | none |

JavaScript page errors: zero. HTTP200 is the SPA fallback, not proof of a correct404. No login, mutation, data reset or runtime restart occurred. Screenshots were captured; this record does not claim a full visual review of every screenshot. This is a fresh three-route baseline, not a repeated39-route acceptance.

Evidence: `prog/.cache/ui-modernization/worktrees/m0/.cache/m0-baseline/summary.json` and three PNGs. Existing historical39-pattern evidence remains `prog/.cache/ui-audit-2026-11-03/routes.json`; it is historical, not a fresh pass. Browser ran with `make -C prog sh`, inline Node importing installed Playwright, visiting those three URLs, collecting headings/overflow/errors and screenshots. No temporary runner was added.

## Package manifests and scheduling

Paths below are relative to `apps/web/src/` unless specified. Braces enumerate exact names, not wildcard ownership. Maximum10 changed application files per execution subpackage; its dedicated report may be additional only if the total still remains10. Agents must confirm exact existing names before editing. Additions are explicitly marked. An agent may use a subset, never expand silently. Shared files are serialized.

### M0 — scoping (this document)

Manifest: `memory/verification/ui-modernization-m0.md` only. Document commit after `git diff --check`; no application check required. No new API ADR is accepted. Full original M0's39-route baseline, API design and F16 measurements remain unperformed.

### M1a — shell/navigation/error presentation

Manifest10: `app/{AppLayout.tsx,AppLayout.module.css,WorkspaceNavigation.tsx,router.tsx}`, `pages/home/ui/{HomePage.tsx,HomePage.module.css}`, `pages/account/{AccountPage.tsx,AccountPage.module.css}`, `pages/login/LoginPage.tsx`, `app/RouteError.tsx` (new if needed).
Depends on M0 scope. Keep routes, guards and role decisions; router change only attaches presentational error UI. Gate: check plus unknown URL, existing role navigation and focus/zoom.

### M1b — accurate text and contacts

Manifest7: `features/booking/ui/{BookingForm.tsx,BookingDetails.tsx,Booking.module.css,Booking.stories.js}`, `features/public-places/ui/{PublicRoomTerms.tsx,PublicPlaceDetails.tsx,PublicPlace.stories.js}`.
Depends on M0 scope. Correct payment wording and explain existing effective maximum without changing limits/calculation. Safe tel/mailto/web links preserve content. Does not own PublicPlace.module.css.
Gate: check, targeted booking presentation and public terms/contact scenarios.

### M2a — location search presentation

Manifest6: `features/location-search/ui/{LocationSearch.tsx,LocationFilters.tsx,LocationResults.tsx,PublicCityPicker.tsx,LocationSearch.module.css,LocationSearch.stories.js}`.
UI slice may run after M1 layout is stable, independently of M2b. Compact layout/filter disclosure/result cards and existing states only. URL/context plumbing or new duration validation is outside this UI-only package.
Gate: check and location-catalog-ui-probe; verify first result visible1280×900, existing filter actions and role-based prices unchanged.

### M2b — practitioner search presentation

Manifest7: `features/practitioner-search/ui/{PractitionerSearch.tsx,SearchFilters.tsx,SearchTimeFields.tsx,PractitionerSearchResults.tsx,PublicCityPicker.tsx,PractitionerSearch.module.css,PractitionerSearch.stories.js}`.
Depends on stable M1 layout. Preserve city selection, query parameters and existing retry handlers. New city restoration adapter and provider503 repair blocked.
Gate: check and practitioner-search-ui-probe, state/labels/1280px verification. Do not replace real city results with fixtures.

### M3a — public availability contracts/backend

No application manifest permitted. Separate agent should record the precise existing-API limitation in its own report and mark original package blocked by UI-only scope. No new endpoint/DTO, removed guard or reused owner payload. Original G3 cannot be claimed as implementation acceptance.

### M3b — existing calendar visual foundation

Manifest3: `shared/calendar/{Calendar.module.css,CalendarGrid.tsx,CalendarNavigation.tsx}`.
Only existing grid/navigation appearance, labels, visible focus and readability. No new selection algorithm, availability inference or changes to `calendar-time.ts`/`use-calendar-selection.ts`.
UI slice can run without M3a; full original gesture/availability package remains blocked. Complete before M4 shared-grid verification.
Gate: check and relevant existing calendar browser scenarios. A07–A17/A30 are not newly implemented.

### M3c — existing public location page presentation

Manifest3: `features/public-places/ui/{PublicPlace.tsx,PublicPlace.module.css}`, `pages/public-location/PublicLocationPage.tsx`.
Run after M1b to avoid shared-slice integration surprises. Layout of existing real location content/room cards and states. No new public calendar or adapter.
Gate: check, public location existing-content/role/overflow scenarios. Full day×rooms availability acceptance blocked.

### M3d — existing public room schedule presentation

Manifest3: `features/public-places/ui/{PublicRoomSchedule.tsx,PublicPlace.module.css}`, `pages/public-room/PublicRoomPage.tsx`.
Run after M3c because CSS is shared. Preserve existing public schedule data. Do not label informational hours as a verified booking calendar.
Gate: check and existing public room schedule/terms states. Full week/day/month availability/selection acceptance blocked.

### M3e — existing booking panel presentation

Manifest5: `features/booking/ui/{BookingForm.tsx,BookingInterval.tsx,BookingDetails.tsx,Booking.module.css,Booking.stories.js}`.
Run after M1b; can run independently of blocked M3 calendar delivery. Visible summary and form hierarchy using existing state/handlers.
No quote/confirm/attempt/login-return logic changes.
Gate: check and booking-ui-probe. Original A18–A22 behavioral additions are not implied by styling.

### M4a — owner event panel presentation

Manifest8: `features/owner-calendar/ui/{OwnerCalendarBody.tsx,OwnerCalendarPanel.tsx,CalendarEventDetails.tsx,OwnerCalendarControls.tsx,OwnerCalendarGrid.tsx,OwnerCalendarEvents.tsx,OwnerCalendar.stories.js,OwnerCalendar.module.css}` (last new).
After M3b visual core. Keep hooks/event actions/timezone unchanged; visible panel and focus are UI work. No cross-query invalidation changes.
Gate: check, owner-calendar-probe and panel visibility/focus/zoom. Original refresh-after-mutation enhancement remains outside scope.

### M4b — practitioner calendar/history presentation

Manifest8: `features/practitioner-calendar/ui/{PractitionerCalendarBody.tsx,PractitionerCalendarList.tsx,PractitionerCalendar.stories.js,PractitionerCalendar.module.css}` (CSS new), `features/manage-bookings/ui/{BookingList.tsx,CancelBooking.tsx,ShortenServicing.tsx,Bookings.stories.js}`.
After M3b; can run with M4a because ownership differs. Preserve actual statuses, allowed actions, handlers and timezone.
Gate: check, practitioner-calendar-probe and relevant booking history/cancel existing behavior. Do not implement new business-derived status rules.

### M5a — place editors (separate agents/subpackages)

All depend on stable M1 presentation only. Preserve drafts, validation, submit payloads and destructive confirmation steps.

- M5a-holding3: `features/edit-holding/ui/{HoldingForm.tsx,HoldingForm.module.css,HoldingForm.stories.js}`.
- M5a-location5: `features/location-editor/ui/{LocationEditor.tsx,LocationForm.tsx,AddressPicker.tsx,LocationEditor.module.css,LocationForm.stories.js}`. No map/provider behavior change.
- M5a-room4: `features/room-editor/ui/{RoomForm.tsx,RoomFields.tsx,RoomForm.module.css,RoomForm.stories.js}`.
- M5a-terms3: `features/room-rental-terms/ui/{RentalTermsForm.tsx,RentalTermsForm.module.css,RentalTermsForm.stories.js}`.
- M5a-schedule5: `features/room-schedule/ui/{RoomScheduleEditor.tsx,WeeklyHoursForm.tsx,DateExceptionsForm.tsx,TimeIntervalsFields.tsx,RoomSchedule.stories.js}`.
- M5a-publication3: `features/publication/ui/{PublicationControls.tsx,CancelFutureBookings.tsx,Publication.stories.js}`. Shared owner of publication UI; M5b must not edit concurrently.

Gate each: check and its existing targeted object probe/browser state verification. Readiness API changes and new unsaved-navigation behavior are outside this presentation slice. Do not infer unavailable parent readiness reasons.

### M5b — practitioner editors (separate agents/subpackages)

- M5b-profile4: `features/practitioner-editor/ui/{ProfileEditor.tsx,ProfileForm.tsx,ContactsFields.tsx,ProfileEditors.stories.js}`.
- M5b-services3: `features/practitioner-editor/ui/{ActivitiesEditor.tsx,ServicesEditor.tsx,ServiceForm.tsx}`. Preserve independent activities/services and25/50min service durations.
- M5b-schedule7: `features/practitioner-schedule/ui/{PractitionerScheduleEditor.tsx,WeeklyHoursForm.tsx,DateExceptionsForm.tsx,TimeIntervalsFields.tsx,InformationalSchedule.tsx,PractitionerScheduleView.tsx,PractitionerSchedule.stories.js}`.

Depends on M1. Publication changes owned by M5a-publication. Gate each: check and appropriate existing profile/schedule browser scenarios. No new navigation guard or save lifecycle logic.

### M6a — administration (separate agents/subpackages)

- M6a-accounts5: `pages/admin-accounts/ui/{AdminAccountsPage.tsx,AdminAccountsPage.module.css}`, `features/admin-accounts/ui/{CreateAccountForm.tsx,EditCredentialsForm.tsx,AdminAccountForms.stories.js}`.
- M6a-activities3: `features/admin-activities/ui/{ActivitiesList.tsx,ActivityForm.tsx,ActivityForm.stories.js}`.
- M6a-equipment3: `features/admin-equipment/ui/{EquipmentList.tsx,EquipmentForm.tsx,EquipmentForm.stories.js}`.
- M6a-services4: `features/admin-services/ui/{ServicesList.tsx,ServiceForm.tsx,ServiceActivitiesEditor.tsx,ServiceForm.stories.js}`.

Depends on M1 only for UI slice. Account list/detail visual placement permitted; backend/global search not permitted. Never market a current-page filter as global. Preserve account lifecycle/credentials guards and handlers.
Gate: check; accounts use admin-accounts-browser-probe and relevant existing lifecycle checks only as necessary; catalogs targeted existing states/actions.

### M6b — final verification/documentation

Manifest proposed2: `memory/verification/ui-modernization-acceptance.md` (new), `memory/status.md` (only coordinator's append, preserve pre-existing dirty changes and avoid staging unrelated history).
Depends on every allowed UI slice, with blocked original requirements explicitly recorded.
Gate G7: check, build, storybook-build; fresh39-pattern/role matrix at1440/1280, focus/keyboard/200% zoom and targeted regression scenarios. Classify original A01–A31 individually as preserved, verified UI change, outside authorized scope, or blocked; never blanket PASS.
No new framework, runtime deployment, DB reset, or full test suite.

## Existing data/query boundaries (read-only inventory)

- `booking/model/use-booking.ts`: ['booking','context',actorId,roomId], ['booking','details',actorId,id].
- `manage-bookings/model/use-bookings.ts`: ['booking','list',actorId,offset], cancellation invalidates ['booking'].
- `owner-calendar/model/use-owner-calendar.ts`: ['owner-calendar',actorId,locationId,range], existing block actions invalidate owner-calendar by actor/location.
- `practitioner-calendar/model/use-practitioner-calendar.ts`: ['practitioner-calendar',actorId,roomId,range].
- `public-places/model/use-public-place.ts`: ['public-place',input].
- Location search: ['public-location-equipment'], ['public-location-search',actorId,request?.toString()].
- Practitioner search: ['public-practitioner-search-options'], ['public-practitioner-search',input].
- Both city search hooks: ['public-city-search',submitted].

These are boundaries to preserve, not a proposal to rewrite caching. Public room booking calendar is practitioner-only and busy-only; owner location calendar contains private details. Neither proves general public free availability. City restore/admin global search need separate logic/API scope.

## Verification coordination

Commands always begin `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`.
Use `make -C <assigned-worktree> check` for the exact completed package tree, or an explicitly coordinated equivalent Docker mount, not a shared tree undergoing parallel edits.
Existing targets verified in Makefile: location-catalog-ui-probe, practitioner-search-ui-probe, booking-ui-probe, owner-calendar-probe, practitioner-calendar-probe, admin-accounts-browser-probe, storybook-build.
Several probes depend on booking-confirmation-build and mutate shared dist or create fixture records: serialize shared-runtime builds, use isolated owned fixture identities and cleanup. A probe against old production assets does not verify unbuilt worktree UI. Agent must document the actual tested source/runtime.

Record file baseline hashes before editing, scoped diff review, checks and evidence in each agent report. Never stage broad directory changes in the dirty source. Commit only assigned logical changes using Conventional Commits. Coordinator integrates serially, preserves source dirty changes and records blocked requirements. M0 document passed source `git -C prog diff --check`; its own diff gate is run before commit.
