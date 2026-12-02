# UI kit / Airbnb structure acceptance
Status: PASS — completed.
Host: vladimir-CompName; project cwd: /home/vladimir/Documents/TakeRoom; repo: prog.
Request: all public and internal pages using the existing TasksTree UI kit, with Airbnb structure.
Reference: https://www.airbnb.com/ (navigation/categories/search/footer inspected).
Runtime: http://localhost:8080 on taskstree-local. No Cloudflare, commit or push.

## Implementation
- Existing vendor @taskstree/voice-ui-kit3.0.0, warm-light-v2/cobalt retained.
- AppLayout covers39 existing routes; shared header, catalog links, role tabs, footer.
- Home contains real catalog search. Catalogs have compact segmented search and card grids; details have contact/action columns.
- WorkspacePage covers internal forms, admin lists, booking/calendar pages; account has role action cards.
- Native date/time fields retain validation/FormData semantics with kit tokens.
- Backend/API/data model/authorization unchanged; B009 media remains deferred.
- Preserved pre-existing CityPicker edits/spec and all unrelated working tree changes.

## Verification
All commands prefixed with ssh taskstree-local and project cd, runtime executed inside Docker:
- make -C prog check build: PASS (.cache/ui-layout/final-check-build.log).
- make -C prog location-catalog-ui-probe practitioner-search-ui-probe:26/26 PASS incl owned cleanup (.cache/ui-layout/public-probes-final.log).
- make -C prog sh RUN='docker compose run --rm -T tools': pnpm --filter @app/web storybook:build; node scripts/location-catalog-ui-storybook.mjs; node scripts/practitioner-search-ui-storybook.mjs:20 stories +2 JS checks PASS (.cache/ui-layout/storybook-final.log).
- make -C prog demo-build; make -C prog demo-up: PASS (demo-*-final.log).
- git -C prog diff --check: PASS.
- Inline browser inspection through make sh:88/88 PASS (39 routes ×2 viewports1440×1000/1280×900 plus dashboards, role price/redirect/denial checks); JS0, no horizontal overflow, single main/header/footer, active calendar aria-pressed.
- All50 used kit tokens resolved (token-audit.json).
- Existing .cache/m46 verify/local-roles scripts run inline with output relocated to .cache/ui-layout:23 table hashes and3 map hashes unchanged, three-role login/logout/secure cookies/origin guards PASS (preservation-final.log, after-result.json, local-roles.json).
- Evidence: .cache/ui-layout/routes-final.log, routes-results.json; final-*.png. Root visually inspected final home and public practitioner profile; independent QA also inspected dashboard/admin/calendar.
- Source/ui changes63 files; memory project/status/plan0043/report updated. No new test files.
- Initial matrix84/86 found anonymous profile cancellation; fixed initial session ordering before Outlet mount.
- Initial location probe found nested article wrappers; fixed markup, test expectations unchanged.
- A Storybook recheck met ENOENT because simultaneous app build cleared dist; rebuilt/reran sequentially, PASS.

## Limitations / noticed
Build retains large-chunk warnings. No dependency changes or bundle optimization in this UI task.
Desktop scope1440×1000 /1280×900; mobile product remains outside approved scope.

## Changed UI files
- apps/web/src/app/AppLayout.module.css — общая оболочка, навигация и оформление.
- apps/web/src/app/AppLayout.tsx — общая оболочка, навигация и оформление.
- apps/web/src/app/AuthRoute.tsx — общая оболочка, навигация и оформление.
- apps/web/src/app/WorkspaceNavigation.tsx — общая оболочка, навигация и оформление.
- apps/web/src/app/router.tsx — общая оболочка, навигация и оформление.
- apps/web/src/app/styles/global.css — общая оболочка, навигация и оформление.
- apps/web/src/app/styles/tokens.css — общая оболочка, навигация и оформление.
- apps/web/src/features/booking/ui/Booking.module.css — токены оформления бронирования.
- apps/web/src/features/location-search/ui/LocationFilters.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/location-search/ui/LocationResults.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/location-search/ui/LocationSearch.module.css — компоновка поиска и публичных данных.
- apps/web/src/features/location-search/ui/LocationSearch.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/location-search/ui/PublicCityPicker.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css — компоновка поиска и публичных данных.
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/practitioner-search/ui/SearchFilters.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/public-associations/ui/PublicAssociationLinks.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/public-associations/ui/PublicAssociationPage.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/public-associations/ui/PublicPageContent.module.css — компоновка поиска и публичных данных.
- apps/web/src/features/public-associations/ui/PublicPageContent.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/public-associations/ui/PublicPractitionerContent.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/public-places/ui/PublicPlace.module.css — компоновка поиска и публичных данных.
- apps/web/src/features/public-places/ui/PublicPlace.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/public-places/ui/PublicPlaceDetails.tsx — компоновка поиска и публичных данных.
- apps/web/src/features/public-places/ui/PublicRoomTerms.tsx — компоновка поиска и публичных данных.
- apps/web/src/pages/account/AccountPage.module.css — структура внутренней страницы на kit.
- apps/web/src/pages/account/AccountPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.module.css — структура внутренней страницы на kit.
- apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/associations/AssociationsPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/booking/ui/BookingPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/bookings/BookingsPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/holding/ui/HoldingPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/home/ui/HomePage.module.css — главная с настоящим поиском.
- apps/web/src/pages/home/ui/HomePage.tsx — главная с настоящим поиском.
- apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/login/LoginPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/owner-calendar/ui/OwnerCalendarPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/password/PasswordPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/practitioner/ui/PractitionerPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx — структура внутренней страницы на kit.
- apps/web/src/pages/room/ui/RoomPage.tsx — структура внутренней страницы на kit.
- apps/web/src/shared/calendar/Calendar.module.css — токены и интервалы календаря.
- apps/web/src/shared/calendar/CalendarNavigation.tsx — токены и интервалы календаря.
- apps/web/src/shared/ui/WorkspacePage.module.css — единая рабочая область страниц.
- apps/web/src/shared/ui/WorkspacePage.tsx — единая рабочая область страниц.
- apps/web/src/shared/ui/index.ts — единая рабочая область страниц.

## Publication preparation — 2026-11-02
Independent scoped diff review63 files PASS. Repeat make -C prog check PASS (.cache/ui-layout/release/check.log). make -C prog demo-build demo-up PASS (release/dev-refresh.log). GitHub publication in progress by explicit owner request; unrelated1220 working files preserved.

## GitHub publication complete — 2026-11-02
Code commit: 7423cc5b7e8c1d49854f6fa95eef2d01fa0b1f1d; origin/main SHA confirmed. Repeat make check and scoped diff review PASS. Dev localhost:8080 rebuilt, guest/API/three-role smoke PASS;23 tables/3 maps unchanged. Evidence .cache/ui-layout/release/. No Cloudflare, no unrelated files included.
