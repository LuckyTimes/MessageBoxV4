# K19a — 40 routes: static trace

Audited candidate B12 816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea. Final static closeout complete after coordinator acceptance of K19b/K19e B12 receipts. Paths relative to prog on taskstree-local.

K01 denominator R01–R40; actual router 40 declarations/40 unique. Missing/extra: {"missing":[],"extra":[]}. AppLayout is not an extra URL.

Common chain: main.tsx → App.tsx → ThemeProvider/QueryClientProvider/RouterProvider → router/AppLayout/UnsavedChangesProvider → Outlet → page. Router aliases pass through pages/<slice>/index.ts; rendered concrete imports are below. AuthRoute preserves pending, 403/role denial, transient error/retry and guest login redirect; public access does not grant private actions. Source guard review is not backend permission acceptance.

K01 states: N normal, L loading, E empty, X error, R retry, V validation, S saving, D disabled, P permission/unavailable, F keyboard/labels/focus, U unsaved guard, B conflict/reconfirmation. These are required scenarios, not a new 40-route runtime PASS. A01–A34 remain business obligations of the required evidence type.

## R01 — /public/locations

- Actual pattern/page: /public/locations → [apps/web/src/pages/location-search/LocationSearchPage.tsx](../../apps/web/src/pages/location-search/LocationSearchPage.tsx) / LocationSearchPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: LocationSearch → [apps/web/src/features/location-search/ui/LocationSearch.tsx](../../apps/web/src/features/location-search/ui/LocationSearch.tsx).
- Design: `catalog() / round4.catalog(false)` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/locations`.
- K01 kit intent: SearchBar, FilterDialog, SpaceCard, Pagination. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/D/P/F; submit поиска сохраняет URL, S только pending запроса, U не нужен для фильтров.
- Acceptance: A03, A09, A17, A18, A32. Historical scoped reports: [K07a](0063-K07a-results.md), [K07b](0063-K07b-searchbar.md), [K07c](0063-K07c-filters.md), [K07d](0063-K07d-shell.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R02 — /public/holdings/:id

- Actual pattern/page: /public/holdings/:id → [apps/web/src/pages/public-holding/PublicHoldingPage.tsx](../../apps/web/src/pages/public-holding/PublicHoldingPage.tsx) / PublicHoldingPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: PublicHolding → [apps/web/src/features/public-places/ui/PublicHolding.tsx](../../apps/web/src/features/public-places/ui/PublicHolding.tsx).
- Design: `publicPlace('holding')` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/holdings/6b775312-fab1-465e-8798-b773a440cd60`.
- K01 kit intent: LocationGroup, SpaceCard. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Acceptance: A02, A04, A05. Historical scoped reports: [K09a](0063-K09a-public-holding.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R03 — /public/rooms/:id

- Actual pattern/page: /public/rooms/:id → [apps/web/src/pages/public-room/PublicRoomPage.tsx](../../apps/web/src/pages/public-room/PublicRoomPage.tsx) / PublicRoomPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: PublicAvailability → [apps/web/src/features/public-availability/ui/PublicAvailability.tsx](../../apps/web/src/features/public-availability/ui/PublicAvailability.tsx); PublicRoom → [apps/web/src/features/public-places/ui/PublicRoom.tsx](../../apps/web/src/features/public-places/ui/PublicRoom.tsx); PublicBooking → [apps/web/src/features/booking/ui/PublicBooking.tsx](../../apps/web/src/features/booking/ui/PublicBooking.tsx); InlineBooking → [apps/web/src/features/booking/ui/InlineBooking.tsx](../../apps/web/src/features/booking/ui/InlineBooking.tsx).
- Design: `publicPlace('room')` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/rooms/7abaa6dd-a026-4c87-8a72-71b0c489dc7d`.
- K01 kit intent: TimeSlots, AvailabilityCalendar, BookingSummary. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Acceptance: A02, A04, A05, A12, A13, A14, A15, A16, A17, A18, A22, A32. Historical scoped reports: [K09c](0063-K09c-public-room.md), [K10a](0063-K10a-availability-shell.md), [K10b](0063-K10b-availability-grid.md), [K10c](0063-K10c-calendar-navigation.md), [K10d](0063-K10d-booking-summary.md), [K10f](0063-K10f-public-booking.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R04 — /public/practitioners

- Actual pattern/page: /public/practitioners → [apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx](../../apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx) / PractitionerSearchPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: PractitionerSearch → [apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx](../../apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx).
- Design: `catalog(true) / round4.catalog(true)` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/practitioners`.
- K01 kit intent: SearchBar, FilterDialog, SpecialistCard, Pagination. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/D/P/F; submit поиска сохраняет URL, S только pending запроса, U не нужен для фильтров.
- Acceptance: A03, A08, A30, A31, A32. Historical scoped reports: [K08a](0063-K08a-practitioner-results.md), [K08b](0063-K08b-practitioner-search-fields.md), [K08c](0063-K08c-practitioner-filters.md), [K08d](0063-K08d-practitioner-shell.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R05 — /public/locations/:id

- Actual pattern/page: /public/locations/:id → [apps/web/src/pages/public-location/PublicLocationPage.tsx](../../apps/web/src/pages/public-location/PublicLocationPage.tsx) / PublicLocationPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: PublicAvailability → [apps/web/src/features/public-availability/ui/PublicAvailability.tsx](../../apps/web/src/features/public-availability/ui/PublicAvailability.tsx); PublicLocation → [apps/web/src/features/public-places/ui/PublicLocation.tsx](../../apps/web/src/features/public-places/ui/PublicLocation.tsx); PublicBooking → [apps/web/src/features/booking/ui/PublicBooking.tsx](../../apps/web/src/features/booking/ui/PublicBooking.tsx); InlineBooking → [apps/web/src/features/booking/ui/InlineBooking.tsx](../../apps/web/src/features/booking/ui/InlineBooking.tsx).
- Design: `publicPlace('location')` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/locations/d329e161-ef27-46f0-b06e-df023969218e`.
- K01 kit intent: SpaceCard, SpecialistCard, AvailabilityCalendar, BookingSummary. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Acceptance: A02, A03, A04, A05, A18, A28, A29, A32. Historical scoped reports: [K09b](0063-K09b-public-location.md), [K09e](0063-K09e-public-associations-audit.md), [K10a](0063-K10a-availability-shell.md), [K10b](0063-K10b-availability-grid.md), [K10c](0063-K10c-calendar-navigation.md), [K10f](0063-K10f-public-booking.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R06 — /public/practitioners/:id

- Actual pattern/page: /public/practitioners/:id → [apps/web/src/pages/public-practitioner/PublicPractitionerPage.tsx](../../apps/web/src/pages/public-practitioner/PublicPractitionerPage.tsx) / PublicPractitionerPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: PublicPractitioner → [apps/web/src/features/public-associations/ui/PublicPractitioner.tsx](../../apps/web/src/features/public-associations/ui/PublicPractitioner.tsx).
- Design: `publicMaster()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/practitioners/5a431fc5-5937-4d38-a634-1835a53c7c77`.
- K01 kit intent: SpecialistCard, LocationGroup. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Acceptance: A03, A05, A08, A10, A28, A29, A31, A32. Historical scoped reports: [K09d](0063-K09d-public-practitioner.md), [K09e](0063-K09e-public-associations-audit.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R07 — /associations

- Actual pattern/page: /associations → [apps/web/src/pages/associations/AssociationsPage.tsx](../../apps/web/src/pages/associations/AssociationsPage.tsx) / AssociationsPage.
- Roles/guard: owner, practitioner, admin; AuthRoute any authenticated account.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); AssociationList → [apps/web/src/features/associations/ui/AssociationList.tsx](../../apps/web/src/features/associations/ui/AssociationList.tsx); AssociationDetail → [apps/web/src/features/associations/ui/AssociationDetail.tsx](../../apps/web/src/features/associations/ui/AssociationDetail.tsx); SubmitAssociation → [apps/web/src/features/associations/ui/SubmitAssociation.tsx](../../apps/web/src/features/associations/ui/SubmitAssociation.tsx).
- Design: `associations() / associationDetail()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/associations`.
- K01 kit intent: Badge, Modal, TextField, Pagination. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A07, A28, A29. Historical scoped reports: [K17a](0063-K17a-association-views.md), [K17b](0063-K17b-association-forms.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R08 — /associations/:id

- Actual pattern/page: /associations/:id → [apps/web/src/pages/associations/AssociationsPage.tsx](../../apps/web/src/pages/associations/AssociationsPage.tsx) / AssociationsPage.
- Roles/guard: owner, practitioner, admin; AuthRoute any authenticated account.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); AssociationList → [apps/web/src/features/associations/ui/AssociationList.tsx](../../apps/web/src/features/associations/ui/AssociationList.tsx); AssociationDetail → [apps/web/src/features/associations/ui/AssociationDetail.tsx](../../apps/web/src/features/associations/ui/AssociationDetail.tsx); SubmitAssociation → [apps/web/src/features/associations/ui/SubmitAssociation.tsx](../../apps/web/src/features/associations/ui/SubmitAssociation.tsx).
- Design: `associations() / associationDetail()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/associations/0c74592c-50fb-4a8e-b36e-2e8c00bc99d3`.
- K01 kit intent: Badge, Modal, TextField, Pagination. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A07, A28, A29. Historical scoped reports: [K17a](0063-K17a-association-views.md), [K17b](0063-K17b-association-forms.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R09 — /account/calendar

- Actual pattern/page: /account/calendar → [apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx](../../apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx) / PractitionerCalendarPage.
- Roles/guard: practitioner; AuthRoute 'practitioner'.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); PractitionerCalendar → [apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.tsx](../../apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.tsx).
- Design: `calendarPage()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/calendar`.
- K01 kit intent: SegmentedControl, IconButton, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F/U; selected interval, view/range, timezone, busy anonymization, expired action.
- Acceptance: A12, A18, A20, A26, A27. Historical scoped reports: [K16b](0063-K16b-practitioner-calendar.md), [K14c](0063-K14c-calendar-grid.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R10 — /rooms/:id/calendar

- Actual pattern/page: /rooms/:id/calendar → [apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx](../../apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx) / PractitionerCalendarPage.
- Roles/guard: practitioner; AuthRoute 'practitioner'.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); PractitionerCalendar → [apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.tsx](../../apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.tsx).
- Design: `calendarPage()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/calendar`.
- K01 kit intent: SegmentedControl, IconButton, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F/U; selected interval, view/range, timezone, busy anonymization, expired action.
- Acceptance: A12, A18, A20, A26, A27. Historical scoped reports: [K16b](0063-K16b-practitioner-calendar.md), [K14c](0063-K14c-calendar-grid.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R11 — /locations/:id/calendar

- Actual pattern/page: /locations/:id/calendar → [apps/web/src/pages/owner-calendar/ui/OwnerCalendarPage.tsx](../../apps/web/src/pages/owner-calendar/ui/OwnerCalendarPage.tsx) / OwnerCalendarPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); OwnerCalendar → [apps/web/src/features/owner-calendar/ui/OwnerCalendar.tsx](../../apps/web/src/features/owner-calendar/ui/OwnerCalendar.tsx).
- Design: `calendarPage()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/859d88b2-ad29-4b4c-943b-66151317e12f/calendar`.
- K01 kit intent: SegmentedControl, IconButton, Modal, TextField, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F/U; selected interval, view/range, timezone, busy anonymization, expired action.
- Acceptance: A19, A24, A25, A26, A27. Historical scoped reports: [K14a](0063-K14a-owner-calendar.md), [K14b](0063-K14b-owner-calendar-panel.md), [K14c](0063-K14c-calendar-grid.md), [K14d](0063-K14d-owner-legend-contrast.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R12 — /bookings

- Actual pattern/page: /bookings → [apps/web/src/pages/bookings/BookingsPage.tsx](../../apps/web/src/pages/bookings/BookingsPage.tsx) / BookingsPage.
- Roles/guard: owner, practitioner, admin; AuthRoute any authenticated account.
- Import → render: BookingList → [apps/web/src/features/manage-bookings/ui/BookingList.tsx](../../apps/web/src/features/manage-bookings/ui/BookingList.tsx).
- Design: `bookingList()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/bookings`.
- K01 kit intent: BookingTable, Pagination, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A04, A06, A07, A23, A33. Historical scoped reports: [K11a](0063-K11a-booking-list.md), [K11c](0063-K11c-booking-stories.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R13 — /rooms/:id/book

- Actual pattern/page: /rooms/:id/book → [apps/web/src/pages/booking/ui/BookingPage.tsx](../../apps/web/src/pages/booking/ui/BookingPage.tsx) / BookingPage.
- Roles/guard: practitioner; AuthRoute 'practitioner'.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); BookingForm → [apps/web/src/features/booking/ui/BookingForm.tsx](../../apps/web/src/features/booking/ui/BookingForm.tsx).
- Design: `booking()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/book`.
- K01 kit intent: AvailabilityCalendar, TimeSlots, BookingSummary. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F/B; quote/confirm pending, stale quote и explicit reconfirm, duplicate prevention, selection recovery.
- Acceptance: A12, A13, A14, A15, A16, A18, A20, A21, A22. Historical scoped reports: [K10d](0063-K10d-booking-summary.md), [K10e](0063-K10e-standalone-booking.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R14 — /bookings/:id

- Actual pattern/page: /bookings/:id → [apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx](../../apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx) / BookingDetailsPage.
- Roles/guard: owner, practitioner, admin; AuthRoute any authenticated account.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); CancelBooking → [apps/web/src/features/manage-bookings/ui/CancelBooking.tsx](../../apps/web/src/features/manage-bookings/ui/CancelBooking.tsx); ShortenServicing → [apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx](../../apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx); BookingDetails → [apps/web/src/features/booking/ui/BookingDetails.tsx](../../apps/web/src/features/booking/ui/BookingDetails.tsx).
- Design: `bookingDetail()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/bookings/831acd01-994f-4279-a1c6-8d1c4ef85aff`.
- K01 kit intent: BookingSummary, Badge, Modal, TextField. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A04, A05, A06, A19, A23, A33. Historical scoped reports: [K11b](0063-K11b-booking-details.md), [K11c](0063-K11c-booking-stories.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R15 — /rooms/:id

- Actual pattern/page: /rooms/:id → [apps/web/src/pages/room/ui/RoomPage.tsx](../../apps/web/src/pages/room/ui/RoomPage.tsx) / RoomPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); PublicationControls → [apps/web/src/features/publication/ui/PublicationControls.tsx](../../apps/web/src/features/publication/ui/PublicationControls.tsx); RoomDetails → [apps/web/src/features/view-room/ui/RoomDetails.tsx](../../apps/web/src/features/view-room/ui/RoomDetails.tsx).
- Design: `roomPrivate()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/19a90a47-804e-48d5-bf43-7da7759516d9`.
- K01 kit intent: Badge, Modal, SpaceCard. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A03, A04, A05, A09. Historical scoped reports: [K12i](0063-K12i-room-overview.md), [K12g](0063-K12g-publication.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R16 — /rooms/:id/edit

- Actual pattern/page: /rooms/:id/edit → [apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx](../../apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx) / RoomEditorPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); RoomForm → [apps/web/src/features/room-editor/ui/RoomForm.tsx](../../apps/web/src/features/room-editor/ui/RoomForm.tsx).
- Design: `roomForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/edit`.
- K01 kit intent: TextField, SelectField, Checkbox. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A02, A09. Historical scoped reports: [K12j](0063-K12j-room-editor.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R17 — /locations/:locationId/rooms/new

- Actual pattern/page: /locations/:locationId/rooms/new → [apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx](../../apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx) / RoomEditorPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); RoomForm → [apps/web/src/features/room-editor/ui/RoomForm.tsx](../../apps/web/src/features/room-editor/ui/RoomForm.tsx).
- Design: `roomForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/859d88b2-ad29-4b4c-943b-66151317e12f/rooms/new`.
- K01 kit intent: TextField, SelectField, Checkbox. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A02, A09. Historical scoped reports: [K12j](0063-K12j-room-editor.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R18 — /rooms/:id/rental-terms

- Actual pattern/page: /rooms/:id/rental-terms → [apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx](../../apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx) / RoomRentalTermsPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); RentalTermsForm → [apps/web/src/features/room-rental-terms/ui/RentalTermsForm.tsx](../../apps/web/src/features/room-rental-terms/ui/RentalTermsForm.tsx).
- Design: `terms()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/rental-terms`.
- K01 kit intent: TextField, SelectField, Switch. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A13, A15, A16, A17, A19. Historical scoped reports: [K13a](0063-K13a-rental-terms.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R19 — /account/profile/schedule

- Actual pattern/page: /account/profile/schedule → [apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx](../../apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx) / PractitionerSchedulePage.
- Roles/guard: practitioner; AuthRoute 'practitioner'.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); PractitionerScheduleEditor → [apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx](../../apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx).
- Design: `schedule()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/profile/schedule`.
- K01 kit intent: TextField, SelectField, Checkbox. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A11, A26, A31. Historical scoped reports: [K16a](0063-K16a-informational-view.md), [K16c](0063-K16c-practitioner-schedule-editor.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R20 — /admin/practitioners/:id/schedule

- Actual pattern/page: /admin/practitioners/:id/schedule → [apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx](../../apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx) / PractitionerSchedulePage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); PractitionerScheduleEditor → [apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx](../../apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx).
- Design: `schedule()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/practitioners/8531db53-e592-4a17-acc0-a51dd628cb72/schedule`.
- K01 kit intent: TextField, SelectField, Checkbox. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A11, A26, A31. Historical scoped reports: [K16a](0063-K16a-informational-view.md), [K16c](0063-K16c-practitioner-schedule-editor.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R21 — /locations/:id

- Actual pattern/page: /locations/:id → [apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx](../../apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx) / LocationEditorPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: PublicationControls → [apps/web/src/features/publication/ui/PublicationControls.tsx](../../apps/web/src/features/publication/ui/PublicationControls.tsx); LocationEditor → [apps/web/src/features/location-editor/ui/LocationEditor.tsx](../../apps/web/src/features/location-editor/ui/LocationEditor.tsx); LocationRooms → [apps/web/src/features/location-rooms/ui/LocationRooms.tsx](../../apps/web/src/features/location-rooms/ui/LocationRooms.tsx).
- Design: `locationForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/c100507a-44d9-42f6-a895-ea3600f11899`.
- K01 kit intent: TextField, SelectField, LocationGroup, Modal. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A02, A03, A04, A05, A26. Historical scoped reports: [K12d](0063-K12d-location-form.md), [K12e](0063-K12e-location-geography.md), [K12f](0063-K12f-contact-value.md), [K12g](0063-K12g-publication.md), [K12h](0063-K12h-location-rooms.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R22 — /holdings/:holdingId/locations/new

- Actual pattern/page: /holdings/:holdingId/locations/new → [apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx](../../apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx) / LocationEditorPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: PublicationControls → [apps/web/src/features/publication/ui/PublicationControls.tsx](../../apps/web/src/features/publication/ui/PublicationControls.tsx); LocationEditor → [apps/web/src/features/location-editor/ui/LocationEditor.tsx](../../apps/web/src/features/location-editor/ui/LocationEditor.tsx); LocationRooms → [apps/web/src/features/location-rooms/ui/LocationRooms.tsx](../../apps/web/src/features/location-rooms/ui/LocationRooms.tsx).
- Design: `locationForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/holdings/170efc41-c328-463b-8b48-102f04b87632/locations/new`.
- K01 kit intent: TextField, SelectField, LocationGroup, Modal. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A02, A03, A04, A05, A26. Historical scoped reports: [K12d](0063-K12d-location-form.md), [K12e](0063-K12e-location-geography.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R23 — /rooms/:id/schedule

- Actual pattern/page: /rooms/:id/schedule → [apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx](../../apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx) / RoomSchedulePage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); RoomScheduleEditor → [apps/web/src/features/room-schedule/ui/RoomScheduleEditor.tsx](../../apps/web/src/features/room-schedule/ui/RoomScheduleEditor.tsx); LocationGeographyEditor → [apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx](../../apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx).
- Design: `schedule()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/schedule`.
- K01 kit intent: TextField, SelectField, Checkbox. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A03, A11, A12, A13, A26. Historical scoped reports: [K13b](0063-K13b-room-schedule.md), [K13d](0063-K13d-location-geography.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R24 — /locations/:id/schedules

- Actual pattern/page: /locations/:id/schedules → [apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx](../../apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx) / LocationSchedulesPage.
- Roles/guard: owner, admin; AuthRoute 'owner', 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); EmptyState → [apps/web/src/shared/ui/EmptyState.tsx](../../apps/web/src/shared/ui/EmptyState.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx).
- Design: `schedules()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/859d88b2-ad29-4b4c-943b-66151317e12f/schedules`.
- K01 kit intent: LocationGroup, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Acceptance: A11, A26. Historical scoped reports: [K13c](0063-K13c-location-schedules.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R25 — /account/profile/edit

- Actual pattern/page: /account/profile/edit → [apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx](../../apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx) / PractitionerEditPage.
- Roles/guard: practitioner; AuthRoute 'practitioner'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); ProfileEditor → [apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx](../../apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx).
- Design: `profileForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/profile/edit`.
- K01 kit intent: TextField, SelectField, Checkbox, Modal. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A08, A10, A26, A32. Historical scoped reports: [K15b](0063-K15b-profile-content.md), [K15c](0063-K15c-activities-services.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R26 — /account/profile

- Actual pattern/page: /account/profile → [apps/web/src/pages/practitioner/ui/PractitionerPage.tsx](../../apps/web/src/pages/practitioner/ui/PractitionerPage.tsx) / PractitionerPage.
- Roles/guard: practitioner; AuthRoute 'practitioner'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); EmptyState → [apps/web/src/shared/ui/EmptyState.tsx](../../apps/web/src/shared/ui/EmptyState.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); PublicationControls → [apps/web/src/features/publication/ui/PublicationControls.tsx](../../apps/web/src/features/publication/ui/PublicationControls.tsx); PractitionerScheduleView → [apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx](../../apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx); PractitionerDetails → [apps/web/src/features/view-practitioner/ui/PractitionerDetails.tsx](../../apps/web/src/features/view-practitioner/ui/PractitionerDetails.tsx).
- Design: `publicMaster(true)` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/profile`.
- K01 kit intent: SpecialistCard, Badge, Modal. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A03, A05, A08, A10, A26. Historical scoped reports: [K15a](0063-K15a-own-profile.md), [K12g](0063-K12g-publication.md), [K16a](0063-K16a-informational-view.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R27 — /admin/accounts/:id/practitioner

- Actual pattern/page: /admin/accounts/:id/practitioner → [apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx](../../apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx) / AdminPractitionerPage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); PractitionerCityPanel → [apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx](../../apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx); PublicationControls → [apps/web/src/features/publication/ui/PublicationControls.tsx](../../apps/web/src/features/publication/ui/PublicationControls.tsx); PractitionerScheduleView → [apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx](../../apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx); ProfileEditor → [apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx](../../apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx).
- Design: `profileForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts/066cfd8b-506e-4c1c-977b-73db68eac2ae/practitioner`.
- K01 kit intent: TextField, SelectField, Checkbox, Modal. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A01, A03, A05, A08, A10, A26, A32. Historical scoped reports: [K15b](0063-K15b-profile-content.md), [K15c](0063-K15c-activities-services.md), [K15d](0063-K15d-practitioner-city.md), [K16a](0063-K16a-informational-view.md), [K18g](0063-K18g-admin-practitioner-shell.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R28 — /account/holding

- Actual pattern/page: /account/holding → [apps/web/src/pages/holding/ui/HoldingPage.tsx](../../apps/web/src/pages/holding/ui/HoldingPage.tsx) / HoldingPage.
- Roles/guard: owner; AuthRoute 'owner'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); PublicationControls → [apps/web/src/features/publication/ui/PublicationControls.tsx](../../apps/web/src/features/publication/ui/PublicationControls.tsx); HoldingDetails → [apps/web/src/features/view-holding/ui/HoldingDetails.tsx](../../apps/web/src/features/view-holding/ui/HoldingDetails.tsx).
- Design: `holdingPrivate() / round4.holdingPrivate()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/holding`.
- K01 kit intent: OwnerNavigation, LocationGroup, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A02, A03, A04, A05. Historical scoped reports: [K12a](0063-K12a-holding.md), [K12f](0063-K12f-contact-value.md), [K12g](0063-K12g-publication.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R29 — /admin/accounts/:accountId/holding

- Actual pattern/page: /admin/accounts/:accountId/holding → [apps/web/src/pages/holding/ui/HoldingPage.tsx](../../apps/web/src/pages/holding/ui/HoldingPage.tsx) / HoldingPage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); PublicationControls → [apps/web/src/features/publication/ui/PublicationControls.tsx](../../apps/web/src/features/publication/ui/PublicationControls.tsx); HoldingDetails → [apps/web/src/features/view-holding/ui/HoldingDetails.tsx](../../apps/web/src/features/view-holding/ui/HoldingDetails.tsx).
- Design: `holdingPrivate() / round4.holdingPrivate()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts/90e29fd8-e1a2-4573-a136-b8365c101ec8/holding`.
- K01 kit intent: OwnerNavigation, LocationGroup, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A02, A03, A04, A05. Historical scoped reports: [K12a](0063-K12a-holding.md), [K12f](0063-K12f-contact-value.md), [K12g](0063-K12g-publication.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R30 — /account/holding/edit

- Actual pattern/page: /account/holding/edit → [apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx](../../apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx) / HoldingEditPage.
- Roles/guard: owner; AuthRoute 'owner'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); HoldingForm → [apps/web/src/features/edit-holding/ui/HoldingForm.tsx](../../apps/web/src/features/edit-holding/ui/HoldingForm.tsx).
- Design: `holdingForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/holding/edit`.
- K01 kit intent: TextField. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A02. Historical scoped reports: [K12c](0063-K12c-holding-edit.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R31 — /admin/accounts/:accountId/holding/edit

- Actual pattern/page: /admin/accounts/:accountId/holding/edit → [apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx](../../apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx) / HoldingEditPage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx); HoldingForm → [apps/web/src/features/edit-holding/ui/HoldingForm.tsx](../../apps/web/src/features/edit-holding/ui/HoldingForm.tsx).
- Design: `holdingForm()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts/90e29fd8-e1a2-4573-a136-b8365c101ec8/holding/edit`.
- K01 kit intent: TextField. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A02. Historical scoped reports: [K12c](0063-K12c-holding-edit.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R32 — /admin/catalogs/services

- Actual pattern/page: /admin/catalogs/services → [apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx](../../apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx) / AdminServicesPage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); ServicesList → [apps/web/src/features/admin-services/ui/ServicesList.tsx](../../apps/web/src/features/admin-services/ui/ServicesList.tsx).
- Design: `catalogAdmin()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/catalogs/services`.
- K01 kit intent: TextField, SelectField, Checkbox, Modal, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A08, A09. Historical scoped reports: [K18d](0063-K18d-catalogs.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R33 — /admin/catalogs/activities

- Actual pattern/page: /admin/catalogs/activities → [apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx](../../apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx) / AdminActivitiesPage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); ActivitiesList → [apps/web/src/features/admin-activities/ui/ActivitiesList.tsx](../../apps/web/src/features/admin-activities/ui/ActivitiesList.tsx).
- Design: `catalogAdmin()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/catalogs/activities`.
- K01 kit intent: TextField, Modal, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A08. Historical scoped reports: [K18d](0063-K18d-catalogs.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R34 — /admin/catalogs/equipment

- Actual pattern/page: /admin/catalogs/equipment → [apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx](../../apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx) / AdminEquipmentPage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); EquipmentList → [apps/web/src/features/admin-equipment/ui/EquipmentList.tsx](../../apps/web/src/features/admin-equipment/ui/EquipmentList.tsx).
- Design: `catalogAdmin()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/catalogs/equipment`.
- K01 kit intent: TextField, Modal, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A09. Historical scoped reports: [K18f](0063-K18f-catalogs.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R35 — /admin/accounts

- Actual pattern/page: /admin/accounts → [apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx](../../apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx) / AdminAccountsPage.
- Roles/guard: admin; AuthRoute 'admin'.
- Import → render: DiscardAccountDraft → [apps/web/src/pages/admin-accounts/ui/DiscardAccountDraft.tsx](../../apps/web/src/pages/admin-accounts/ui/DiscardAccountDraft.tsx); WorkspacePage → [apps/web/src/shared/ui/WorkspacePage.tsx](../../apps/web/src/shared/ui/WorkspacePage.tsx); Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); EmptyState → [apps/web/src/shared/ui/EmptyState.tsx](../../apps/web/src/shared/ui/EmptyState.tsx); CityPicker → [apps/web/src/features/practitioner-city/ui/CityPicker.tsx](../../apps/web/src/features/practitioner-city/ui/CityPicker.tsx); CreateAccountForm → [apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx](../../apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx); EditCredentialsForm → [apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx](../../apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx); AccountsBrowser → [apps/web/src/pages/admin-accounts/ui/AccountsBrowser.tsx](../../apps/web/src/pages/admin-accounts/ui/AccountsBrowser.tsx).
- Design: `adminTable()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts`.
- K01 kit intent: TextField, SelectField, Modal, Badge, Pagination. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A01, A04, A06, A07. Historical scoped reports: [K18a](0063-K18a-accounts-list.md), [K18b](0063-K18b-account-create.md), [K18c](0063-K18c-account-edit.md), [K18e](0063-K18e-account-lifecycle-shell.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R36 — *

- Actual pattern/page: * → [apps/web/src/app/NotFoundPage.tsx](../../apps/web/src/app/NotFoundPage.tsx) / NotFoundPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: local semantic composition; no direct imported project UI rendered.
- Design: `notFound()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/audit-all-pages-not-found`.
- K01 kit intent: EmptyState, Button. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/F; L/E/X/R/V/S/D/U не нужны для статического 404; общая session оболочка сохраняется.
- Acceptance: A34. Historical scoped reports: [K06e](0063-K06e-access.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R37 — /

- Actual pattern/page: / → [apps/web/src/pages/home/ui/HomePage.tsx](../../apps/web/src/pages/home/ui/HomePage.tsx) / HomePage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: LocationSearch → [apps/web/src/features/location-search/ui/LocationSearch.tsx](../../apps/web/src/features/location-search/ui/LocationSearch.tsx); PractitionerSearch → [apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx](../../apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx); SegmentedControl → [apps/web/src/shared/ui/SegmentedControl.tsx](../../apps/web/src/shared/ui/SegmentedControl.tsx).
- Design: `home() / round4.home()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/`.
- K01 kit intent: TopNav, SearchBar, RoleChooser. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/D/P/F; submit поиска сохраняет URL, S только pending запроса, U не нужен для фильтров.
- Acceptance: A01, A17, A30, A31, A32. Historical scoped reports: [K078](0063-K078-home.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R38 — /login

- Actual pattern/page: /login → [apps/web/src/pages/login/LoginPage.tsx](../../apps/web/src/pages/login/LoginPage.tsx) / LoginPage.
- Roles/guard: guest, owner, practitioner, admin; public, no AuthRoute.
- Import → render: Alert → [apps/web/src/shared/ui/Alert.tsx](../../apps/web/src/shared/ui/Alert.tsx); Button → [apps/web/src/shared/ui/Button.tsx](../../apps/web/src/shared/ui/Button.tsx); RoleChooser → [apps/web/src/shared/ui/RoleChooser.tsx](../../apps/web/src/shared/ui/RoleChooser.tsx); LoginForm → [apps/web/src/features/auth/ui/LoginForm.tsx](../../apps/web/src/features/auth/ui/LoginForm.tsx).
- Design: `login() / round4.login()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/login`.
- K01 kit intent: RoleChooser, TextField, Button, Alert. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/X/V/S/D/F; session L/P — общая оболочка; E/R/U не отдельные состояния формы, retry через новый submit.
- Acceptance: A01. Historical scoped reports: [K06c](0063-K06c-login.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R39 — /account

- Actual pattern/page: /account → [apps/web/src/pages/account/AccountPage.tsx](../../apps/web/src/pages/account/AccountPage.tsx) / AccountPage.
- Roles/guard: owner, practitioner, admin; AuthRoute any authenticated account.
- Import → render: PractitionerCityPanel → [apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx](../../apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx); LogoutButton → [apps/web/src/features/auth/ui/LogoutButton.tsx](../../apps/web/src/features/auth/ui/LogoutButton.tsx); Badge → [apps/web/src/shared/ui/Badge.tsx](../../apps/web/src/shared/ui/Badge.tsx); Skeleton → [apps/web/src/shared/ui/Skeleton.tsx](../../apps/web/src/shared/ui/Skeleton.tsx).
- Design: `dashboard()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account`.
- K01 kit intent: OwnerNavigation, LocationGroup, Badge. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Acceptance: A01, A26. Historical scoped reports: [K06d](0063-K06d-account-password.md), [K15d](0063-K15d-practitioner-city.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## R40 — /account/password

- Actual pattern/page: /account/password → [apps/web/src/pages/password/PasswordPage.tsx](../../apps/web/src/pages/password/PasswordPage.tsx) / PasswordPage.
- Roles/guard: owner, practitioner, admin; AuthRoute any authenticated account.
- Import → render: ChangePasswordForm → [apps/web/src/features/auth/ui/ChangePasswordForm.tsx](../../apps/web/src/features/auth/ui/ChangePasswordForm.tsx).
- Design: `password()` в [app.js](../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/password`.
- K01 kit intent: TextField, Button, Alert. Actual accepted compositions/adapters may use native sections/links; not a claim all demo components render at every listed URL.
- Required states: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Acceptance: A01. Historical scoped reports: [K06d](0063-K06d-account-password.md). Current shared source/build gate [B12](0063-B12.md). Each browser report retains its own revision/attempt history; it was not rerun by K19a.

## Boundaries

Home uses final K078 embedded search composition, superseding earlier K06b Home composition only. Account typography compatibility remains intentional pending final K19b composition. K19b B11 landmark findings at R21/R22/R25/R30/R31/R38 received separate K19e four-wrapper correction in B12. [K19e](0063-K19e-main-landmarks.md)12/12 GREEN and [K19b](0063-K19b-composition.md)12 affected composition views PASS on B12 close that finding. Home two-direction readout PASS attempt3. The68 unaffected B11 views remain historical, not80 B12 replays. R11 combined slot→POST is STOP3/NOT VERIFIED. K19d separately handles K12a/d/e. See [open checks](0063-K19a-open-checks.md).

Final static source comparison: B12 manifest583/583 unchanged. K19b source/build793-entry before/after comparison is separately reported by its executor; K19a did not run browser checks.
