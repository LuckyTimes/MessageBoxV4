# UI kit — семантическая приёмка (plan0044)
Дата: 2026-11-03. Host: vladimir-CompName. Project: /home/vladimir/Documents/TakeRoom/prog.
Status: PASS / Done. All S01–S06 accepted.

## Goal / Scope / Constraints / Done when
Полная постановка и автономные S01–S06: [plan0044](../plans/0044-ui-kit-semantic-components.md).
Вопросов о требованиях не было; S01–S06 выполнены. Владелец разрешил дополнительный запуск servicing;20/20 PASS.

## Изменения
- 115 UI files: semantic primary/secondary/ghost/danger actions; real kit inputs, select/radio/checkbox/textarea; Spinner, Alert, LoadError, EmptyState, AccessState, Status.
- 5 Storybook categories: Actions, Fields and choices, Feedback and states, Content, Specialized;13 stories.
- WorkspacePage no longer overrides severity colors by ARIA role. Labels/required/validation/step/FormData/pending preserved.
- Calendar navigation/date field uses real kit; existing grid/event logic preserved.
- Practitioner cards use Stack to separate inline Text content.
- 3 existing probe source files: precise main/servicing-region locators. Same intended controls/assertions; no assertions removed or relaxed.
- No backend/domain/model/API/schema/dependency changes; subsequent authorized publication recorded below.
- Data and foreign changes preserved; CityPicker baseline hash matches.

## Component exceptions
Installed kit3.0.0 Input lacks datetime-local; FieldShell is not exported.
Only6 authored native JSX controls remain, all datetime-local with step900 and exported kit Label/token styles:
- features/location-search/ui/LocationFilters.tsx — start.
- features/practitioner-search/ui/SearchTimeFields.tsx — start/end.
- features/booking/ui/BookingInterval.tsx — start/end.
- features/owner-calendar/ui/ManualBlockFields.tsx — reusable start/end BlockTime.
Existing react-big-calendar grid generates internal controls; retained as specialized widget because kit has no resource/event/slot/timezone equivalent. Authored toolbar/navigation uses kit.
Native ordinary textarea/select/checkbox/input:0; product Button without variant:0.
Required composed fields use public primitives to keep exact accessible labels (composites append '*').

## Verification
| Gate | Result / evidence |
|---|---|
| Final make check | PASS .cache/ui-types/check-complete.log |
| make build | PASS .cache/ui-types/build-final.log |
| Final make storybook-build | PASS .cache/ui-types/storybook-build-complete.log |
| make demo-build / demo-up | PASS .cache/ui-types/demo-build-complete.log / demo-up-complete.log |
| Scoped diff | PASS .cache/ui-types/diff-check.log |
| Independent source/API review | PASS .cache/ui-types/review-public-agent.json |
| UI inventory | .cache/ui-types/review-public-inventory.json |
| Storybook semantic interaction |24/24PASS;13stories ×2viewports; .cache/ui-types/storybook/acceptance-summary.json |
| Existing public Storybook |20stories +2JS guards PASS, same assertions |
| Browser routes |39patterns,88/88PASS at1440/1280; routes/final-summary.json |
| Calendar switching |6/6 route checks,18views PASS; routes/calendar-final.json |
| Workspace severity styles |7elements/5pages match kit tokens; routes/calendar-final.json and workspace-variants.json |
| Data/maps preservation |23table hashes/3map hashes unchanged; before/after-snapshot.json, after.log |
| HTTPS |Existing Cloudflare URL preserved; roles/login/logout/guards/Secure cookie PASS; final3 test accounts + public-card spacing4/4 PASS, live-final.json |

Все evidence пути выше относительно .cache/ui-types/, кроме явно указанных.
Live: https://karma-northwest-notify-technological.trycloudflare.com.

## Existing functional probes
167 checks PASS across10 accepted targeted probes:
- location-catalog-ui13; practitioner-search-ui13; room-ui26.
- booking-ui19; booking-cancellation20; booking-servicing20.
- owner-calendar17; practitioner-calendar17.
- lifecycle-browser7; association-ui15.
Per-run paths/attempts: functional-ui-audit-summary.json; lifecycle log; association-2 log.

booking-servicing accepted20/20 on attempt4 after explicit owner approval («да»). Previous attempts retained for transparency:
1. global exact navigation link became ambiguous after earlier layout — scoped main locator fixed;
2. global role=status counted newly typed entity statuses — scoped to unchanged servicing region, assert0 kept;
3. concurrent root API build temporarily removed imported dist file — infrastructure failure; owned DB cleanup verified.
After explicit owner approval per AGENTS§2, the unchanged existing probe passed with no concurrent build. API/browser owned cleanup and JS0 passed. Result: .cache/m32/ed1d6259-d4f5-4aec-a2b0-829cc04f956b/results.json; log .cache/ui-types/functional-booking-servicing-4.log. No UI acceptance blockers remain.

## Transparent limitations / incidents
- First worktree pnpm calls relinked shared dependencies; restored with pnpm install --frozen-lockfile at main root, no lockfile/dependency additions.
- Initial M46 smoke timed out on a practitioner heading in old runtime; snapshot verification separated DB/maps from current UI acceptance.
- Initial route check incorrectly required kit classes on calendar-library generated buttons. Exact widget exception documented, authored buttons still checked; six routes rerun independently.
- Two inline Storybook assumptions corrected: label association instead of aria-label, native controlled time step-base. Actual keyboard/form/pending/error checks pass.
- One agent tool-output accidentally printed credentials of5 existing demo accounts. No values in code/reports/memory; passwords unchanged. Incident disclosed to owner; rotation outside current UI scope.
- Existing build chunk-size/deprecation warnings remain, gates PASS.

## Changed UI paths
- apps/web/src/app/AppLayout.tsx
- apps/web/src/app/AuthRoute.tsx
- apps/web/src/features/account-lifecycle/ui/AccountLifecycle.tsx
- apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx
- apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx
- apps/web/src/features/admin-activities/ui/ActivitiesList.tsx
- apps/web/src/features/admin-activities/ui/ActivityForm.tsx
- apps/web/src/features/admin-equipment/ui/EquipmentForm.tsx
- apps/web/src/features/admin-equipment/ui/EquipmentList.tsx
- apps/web/src/features/admin-services/ui/ServiceActivitiesEditor.tsx
- apps/web/src/features/admin-services/ui/ServiceForm.tsx
- apps/web/src/features/admin-services/ui/ServicesList.tsx
- apps/web/src/features/associations/ui/AssociationActionForm.tsx
- apps/web/src/features/associations/ui/AssociationActions.tsx
- apps/web/src/features/associations/ui/AssociationDetail.tsx
- apps/web/src/features/associations/ui/AssociationDetailView.tsx
- apps/web/src/features/associations/ui/AssociationList.tsx
- apps/web/src/features/associations/ui/AssociationLocationChoices.tsx
- apps/web/src/features/associations/ui/AssociationPagination.tsx
- apps/web/src/features/associations/ui/SubmitAssociation.tsx
- apps/web/src/features/auth/ui/ChangePasswordForm.tsx
- apps/web/src/features/auth/ui/LoginForm.tsx
- apps/web/src/features/auth/ui/LogoutButton.tsx
- apps/web/src/features/booking/ui/BookingDetails.tsx
- apps/web/src/features/booking/ui/BookingForm.tsx
- apps/web/src/features/booking/ui/BookingInterval.tsx
- apps/web/src/features/edit-holding/ui/HoldingForm.tsx
- apps/web/src/features/location-editor/ui/AddressPicker.tsx
- apps/web/src/features/location-editor/ui/LocationEditor.tsx
- apps/web/src/features/location-editor/ui/LocationForm.tsx
- apps/web/src/features/location-editor/ui/PointMap.tsx
- apps/web/src/features/location-editor/ui/SavedMap.tsx
- apps/web/src/features/location-rooms/ui/LocationRooms.tsx
- apps/web/src/features/location-rooms/ui/RoomCard.tsx
- apps/web/src/features/location-search/ui/LocationFilters.tsx
- apps/web/src/features/location-search/ui/LocationResults.tsx
- apps/web/src/features/location-search/ui/LocationSearch.tsx
- apps/web/src/features/location-search/ui/PublicCityPicker.tsx
- apps/web/src/features/manage-bookings/ui/BookingList.tsx
- apps/web/src/features/manage-bookings/ui/CancelBooking.tsx
- apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx
- apps/web/src/features/owner-calendar/ui/CalendarEventDetails.tsx
- apps/web/src/features/owner-calendar/ui/ManualBlockActions.tsx
- apps/web/src/features/owner-calendar/ui/ManualBlockFields.module.css
- apps/web/src/features/owner-calendar/ui/ManualBlockFields.tsx
- apps/web/src/features/owner-calendar/ui/ManualBlockForm.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendar.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendarControls.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendarEvents.tsx
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.tsx
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendarBody.tsx
- apps/web/src/features/practitioner-city/ui/CityOptions.tsx
- apps/web/src/features/practitioner-city/ui/CitySearchFields.tsx
- apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx
- apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx
- apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx
- apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx
- apps/web/src/features/practitioner-editor/ui/ServiceForm.tsx
- apps/web/src/features/practitioner-editor/ui/ServicesEditor.tsx
- apps/web/src/features/practitioner-schedule/ui/DateExceptionsForm.tsx
- apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.tsx
- apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx
- apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx
- apps/web/src/features/practitioner-schedule/ui/TimeIntervalsFields.tsx
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx
- apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx
- apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx
- apps/web/src/features/practitioner-search/ui/SearchFilters.tsx
- apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx
- apps/web/src/features/public-associations/ui/PublicAssociationLinks.tsx
- apps/web/src/features/public-associations/ui/PublicAssociationPage.tsx
- apps/web/src/features/public-associations/ui/PublicPractitionerContent.tsx
- apps/web/src/features/public-associations/ui/PublicPractitionerSchedule.tsx
- apps/web/src/features/public-places/ui/PublicPlace.tsx
- apps/web/src/features/public-places/ui/PublicPlaceDetails.tsx
- apps/web/src/features/public-places/ui/PublicRoomSchedule.tsx
- apps/web/src/features/publication/ui/CancelFutureBookings.tsx
- apps/web/src/features/publication/ui/PublicationControls.tsx
- apps/web/src/features/room-editor/ui/RoomFields.tsx
- apps/web/src/features/room-editor/ui/RoomForm.tsx
- apps/web/src/features/room-rental-terms/ui/RentalTermsForm.tsx
- apps/web/src/features/room-schedule/ui/DateExceptionsForm.tsx
- apps/web/src/features/room-schedule/ui/LocationAddressSearch.tsx
- apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx
- apps/web/src/features/room-schedule/ui/RoomScheduleEditor.tsx
- apps/web/src/features/room-schedule/ui/TimeIntervalsFields.tsx
- apps/web/src/features/view-holding/ui/HoldingDetails.tsx
- apps/web/src/features/view-practitioner/ui/PractitionerDetails.tsx
- apps/web/src/features/view-room/ui/RoomDetails.tsx
- apps/web/src/pages/account/AccountPage.tsx
- apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx
- apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx
- apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx
- apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx
- apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx
- apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx
- apps/web/src/pages/booking/ui/BookingPage.tsx
- apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx
- apps/web/src/pages/holding/ui/HoldingPage.tsx
- apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx
- apps/web/src/pages/login/LoginPage.tsx
- apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx
- apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx
- apps/web/src/pages/practitioner/ui/PractitionerPage.tsx
- apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx
- apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx
- apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx
- apps/web/src/pages/room/ui/RoomPage.tsx
- apps/web/src/shared/calendar/CalendarNavigation.tsx
- apps/web/src/shared/ui/ActionTypes.stories.js
- apps/web/src/shared/ui/FeedbackTypes.stories.js
- apps/web/src/shared/ui/FieldTypes.stories.js
- apps/web/src/shared/ui/SpecializedTypes.stories.js
- apps/web/src/shared/ui/UiKit.stories.js
- apps/web/src/shared/ui/WorkspacePage.module.css

## Publication — 2026-11-03
- Explicit owner request authorizes commit/GitHub after completion.
- Scope122 files:115 UI +3 existing locator scripts +4 memory files; only task-related status entries enter the index.
- Separate working changes preserved. Release evidence .cache/ui-types/release/.
- Scoped diff/review and repeated make check PASS; .cache/ui-types/release/check.log and review.json.
- Published code commit: 19d8bebbcb30daa991f8ee8e1535d91abb384764; GitHub origin/main SHA verified.1172 foreign file hashes preserved.
- Publication status recorded in memory/status.md; runtime and data unchanged during release.
