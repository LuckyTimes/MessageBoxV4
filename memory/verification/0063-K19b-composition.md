# K19b — B11 composition plus B12 bounded correction: PARTIAL

**Final outcome:**12 affected route views PASS on B12, Home direction readout attempt3 PASS at both widths.68 earlier unaffected composition views remain B11 evidence; no full80 B12 rerun claimed. All browser sessions closed. Overall acceptance remains PARTIAL because the explicit native/target-switch/modifier/K12e/K14b/K14d boundaries remain open. See current register at end.

Host vladimir-CompName. SSH cwd /home/vladimir/Documents/TakeRoom; Git/Make root prog. Executor k19b_implementation. All browser contexts and Vite preview servers closed before source window released.

B11 manifest .cache/plan0063/B11-source-sha256.json:583 files,digest493b087d054212cb31b9636487872806a1f83f30fdd5dd2c02d21fadf6cd70cb. Coordinator check/full make build/Storybook PASS, [B11](0063-B11.md). Not repeated here. Before/after include source583 plus complete apps/web/dist/Storybook tree and are byte-identical. Subsequent K19e correction does not retroactively turn B11 failures into PASS.

## Final-revision composite smoke (B11 only)

80/80 route views executed:68 PASS,12 FAIL. Six routes have no main or role=main on both widths. All40 have one visible h1, selected computed fonts and no document horizontal overflow in the exercised fixtures. The six missing-main routes received explicit #page-content font/control measurement, avoiding an empty-main false font proof.

|Route|Actual path|Role|1440×1000|390×844|
|---|---|---|---|---|
|R01|/public/locations|guest|PASS|PASS|
|R02|/public/holdings/00000000-0000-4000-8000-000000000003|guest|PASS|PASS|
|R03|/public/rooms/00000000-0000-4000-8000-000000000005|guest|PASS|PASS|
|R04|/public/practitioners|guest|PASS|PASS|
|R05|/public/locations/00000000-0000-4000-8000-000000000004|guest|PASS|PASS|
|R06|/public/practitioners/00000000-0000-4000-8000-000000000002|guest|PASS|PASS|
|R07|/associations|owner|PASS|PASS|
|R08|/associations/00000000-0000-4000-8000-000000000007|owner|PASS|PASS|
|R09|/account/calendar|practitioner|PASS|PASS|
|R10|/rooms/00000000-0000-4000-8000-000000000005/calendar|practitioner|PASS|PASS|
|R11|/locations/00000000-0000-4000-8000-000000000004/calendar|owner|PASS|PASS|
|R12|/bookings|owner|PASS|PASS|
|R13|/rooms/00000000-0000-4000-8000-000000000005/book|practitioner|PASS|PASS|
|R14|/bookings/00000000-0000-4000-8000-000000000006|owner|PASS|PASS|
|R15|/rooms/00000000-0000-4000-8000-000000000005|owner|PASS|PASS|
|R16|/rooms/00000000-0000-4000-8000-000000000005/edit|owner|PASS|PASS|
|R17|/locations/00000000-0000-4000-8000-000000000004/rooms/new|owner|PASS|PASS|
|R18|/rooms/00000000-0000-4000-8000-000000000005/rental-terms|owner|PASS|PASS|
|R19|/account/profile/schedule|practitioner|PASS|PASS|
|R20|/admin/practitioners/00000000-0000-4000-8000-000000000002/schedule|admin|PASS|PASS|
|R21|/locations/00000000-0000-4000-8000-000000000004|owner|FAIL|FAIL|
|R22|/holdings/00000000-0000-4000-8000-000000000003/locations/new|owner|FAIL|FAIL|
|R23|/rooms/00000000-0000-4000-8000-000000000005/schedule|owner|PASS|PASS|
|R24|/locations/00000000-0000-4000-8000-000000000004/schedules|owner|PASS|PASS|
|R25|/account/profile/edit|practitioner|FAIL|FAIL|
|R26|/account/profile|practitioner|PASS|PASS|
|R27|/admin/accounts/00000000-0000-4000-8000-000000000002/practitioner|admin|PASS|PASS|
|R28|/account/holding|owner|PASS|PASS|
|R29|/admin/accounts/00000000-0000-4000-8000-000000000001/holding|admin|PASS|PASS|
|R30|/account/holding/edit|owner|FAIL|FAIL|
|R31|/admin/accounts/00000000-0000-4000-8000-000000000001/holding/edit|admin|FAIL|FAIL|
|R32|/admin/catalogs/services|admin|PASS|PASS|
|R33|/admin/catalogs/activities|admin|PASS|PASS|
|R34|/admin/catalogs/equipment|admin|PASS|PASS|
|R35|/admin/accounts|admin|PASS|PASS|
|R36|/k19b-not-found|guest|PASS|PASS|
|R37|/|guest|PASS|PASS|
|R38|/login|guest|FAIL|FAIL|
|R39|/account|admin|PASS|PASS|
|R40|/account/password|admin|PASS|PASS|

Schema preflight: 43 fixture variants parsed with actual installed @app/contracts before navigation. Exact schema names, SHA256 payload hashes and synthetic definitions preserved in JSON/schema and browser.log exact-inline-driver records. All fixtures authored inline from contracts, no DB/script imports. AccountResponse for session; searchCity included in PractitionerSearchResponse. Synthetic UUID suffixes owner1/practitioner2/holding3/location4/room5/booking6/association7/admin9; contacts example.test.

All API/external requests intercepted before navigation; only exact allowed reads and mocked practitioner-search POST fulfilled. Unknown requests abort+ledger; Vite proxy {}. Unknown API/external0, JS errors0, unexpected HTTP resource errors0, live writes0; guest401 expected. requestfailed cancellations were not separately aggregated, so no independent transport-failure zero claim.

## Product finding: four page wrappers, six routes

Loaded DOM confirms main,[role=main] count0:
- R21/R22: apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx outer div.
- R25: apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx outer div.
- R30/R31: apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx outer section.
- R38: apps/web/src/pages/login/LoginPage.tsx outer section.

Minimal handoff: replace existing outer element, not a global shell main (would nest other pages' main). K19e separately owns source correction and subsequent12-only GREEN proof. K19b changed no product source. Fonts and document width pass on all six. No other product failure established.

## Navigation and attempts

Guest /account/password→/login (private returnTo excluded), allowlisted booking returnTo, owner denied admin, practitioner/admin denied owner-specific self holding:10 PASS across both widths, no protected-feature requests on wrong-role cases.

Account→role section→public locations: document marker preserved and correct URL. Initial6 active-navigation assertions failed because URL preceded React commit; corrected heading/aria-current waiting attempt2 yields6 PASS. History retained; no product correction.

Holding dirty SPA guard: stay retains edit, discard reaches holding,2 PASS; no save. These are DOM/SPA observations, not native unload.

Home R37 space mode composition PASS. Two-direction switch remains NOT VERIFIED after2 harness attempts per width: attempt1 used button instead of radio; attempt2 successfully clicked radio but awaited singular Найти мастера while source says Найти мастеров. Source correction is unnecessary for this harness error. No attempt3 yet; coordinator plans final corrected readout attempt3 after new build. Earlier K078-home PASS remains historical evidence.

No K12a/d/e stopped assertion, K14b combined slot→POST or K14d mobile Day focus clipping assertion repeated.

## Visual inspection and limits

All4 contact sheets visually inspected: K19b-desktop-public.png, desktop-private.png, narrow-public.png, narrow-private.png under .cache/plan0063. Each tile Rxx-width is first viewport. Large private sheets inspected via in-memory Python/Pillow crops/JPEG over SSH, no extra image files. Visible shell/content, cards, forms and narrow wrapping show no extra obvious overlap. Long forms continue below viewport; not full-page/every-action hit-test proof.

JSON stores headings, navigation labels/href/target/current, fonts, controls count, document width and internal overflow candidates. Calendar/table internal scroll is distinct from document overflow; no assumption closes the excluded Day focus clipping check. All80 document widths match viewport. Extreme/business variants and every-control reachability remain scoped per-task evidence; narrow does not launch a new mobile product.

## Completed per-task evidence registry (historical)

These original reports retain their revisions, explicit PASS assertions and limitations. Parent accepted K06–K18 packages; this does not erase individual NOT VERIFIED assertions. No business scenario suite replayed by K19b. Manifest references below are extracted from the actual reports; when absent consult their exact source/protected hashes, not B11.

|Original task evidence|Recorded revision/manifest|Boundary|
|---|---|---|
|[0063-K06-batch](0063-K06-batch.md)|K06-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06-css](0063-K06-css.md)|K06-style-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06-session](0063-K06-session.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06-style-gate](0063-K06-style-gate.md)|K06-style-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06-typography](0063-K06-typography.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06a-shell](0063-K06a-shell.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06b-home](0063-K06b-home.md)|K06-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06c-login](0063-K06c-login.md)|K06-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06d-account-password](0063-K06d-account-password.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06e-access](0063-K06e-access.md)|K06-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K06f-shared](0063-K06f-shared.md)|B06-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K078-home](0063-K078-home.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K0781215-batch](0063-K0781215-batch.md)|K0781215-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K07a-results](0063-K07a-results.md)|K0781215-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K07b-searchbar](0063-K07b-searchbar.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K07b12bc15b-batch](0063-K07b12bc15b-batch.md)|K07b12bc15b-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K07c-filters](0063-K07c-filters.md)|B04-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K07d-shell](0063-K07d-shell.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K08a-practitioner-results](0063-K08a-practitioner-results.md)|K0781215-batch-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K08b-practitioner-search-fields](0063-K08b-practitioner-search-fields.md)|B04-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K08c-practitioner-filters](0063-K08c-practitioner-filters.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K08d-practitioner-shell](0063-K08d-practitioner-shell.md)|B05-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K09a-public-holding](0063-K09a-public-holding.md)|B06-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K09b-public-location](0063-K09b-public-location.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K09c-public-room](0063-K09c-public-room.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K09d-public-practitioner](0063-K09d-public-practitioner.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K09e-public-associations-audit](0063-K09e-public-associations-audit.md)|B07-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K10a-availability-shell](0063-K10a-availability-shell.md)|B08-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K10b-availability-grid](0063-K10b-availability-grid.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K10c-calendar-navigation](0063-K10c-calendar-navigation.md)|B08-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K10d-booking-summary](0063-K10d-booking-summary.md)|B08-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K10e-standalone-booking](0063-K10e-standalone-booking.md)|B08-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K10f-public-booking](0063-K10f-public-booking.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K11a-booking-list](0063-K11a-booking-list.md)|B09-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K11b-booking-details](0063-K11b-booking-details.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K11c-booking-stories](0063-K11c-booking-stories.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K12a-holding](0063-K12a-holding.md)|K0781215-batch-source-sha256.json|4 historic failures; K19d authorized5 separately|
|[0063-K12b-owner-navigation](0063-K12b-owner-navigation.md)|K07b12bc15b-batch-source-sha256.json|OS modifier-click source-only|
|[0063-K12c-holding-edit](0063-K12c-holding-edit.md)|Exact revision/protected hashes in linked report|Admin SPA target switch source-only|
|[0063-K12d-location-form](0063-K12d-location-form.md)|K07b12bc15b-batch-source-sha256.json, B04-source-sha256.json|3 historic attempts; K19d authorized4 separately|
|[0063-K12e-location-geography](0063-K12e-location-geography.md)|Exact revision/protected hashes in linked report|3 historic attempts; K19d4 partial|
|[0063-K12f-contact-value](0063-K12f-contact-value.md)|B04-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K12g-publication](0063-K12g-publication.md)|K07b12bc15b-batch-source-sha256.json, B04-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K12h-location-rooms](0063-K12h-location-rooms.md)|B04-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K12i-room-overview](0063-K12i-room-overview.md)|B05-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K12j-room-editor](0063-K12j-room-editor.md)|B05-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K13a-rental-terms](0063-K13a-rental-terms.md)|B06-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K13b-room-schedule](0063-K13b-room-schedule.md)|B06-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K13c-location-schedules](0063-K13c-location-schedules.md)|B06-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K13d-location-geography](0063-K13d-location-geography.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K14a-owner-calendar](0063-K14a-owner-calendar.md)|B09-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K14b-owner-calendar-panel](0063-K14b-owner-calendar-panel.md)|B09-source-sha256.json|Combined slot→POST STOP3 NOT VERIFIED|
|[0063-K14c-calendar-grid](0063-K14c-calendar-grid.md)|B10-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K14d-owner-legend-contrast](0063-K14d-owner-legend-contrast.md)|Exact revision/protected hashes in linked report|Contrast PASS; Day focus clipping STOP2 retained|
|[0063-K15a-own-profile](0063-K15a-own-profile.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K15b-profile-content](0063-K15b-profile-content.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K15c-activities-services](0063-K15c-activities-services.md)|B04-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K15d-practitioner-city](0063-K15d-practitioner-city.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K16a-informational-view](0063-K16a-informational-view.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K16b-practitioner-calendar](0063-K16b-practitioner-calendar.md)|B09-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K16c-practitioner-schedule-editor](0063-K16c-practitioner-schedule-editor.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K17a-association-views](0063-K17a-association-views.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K17b-association-forms](0063-K17b-association-forms.md)|B08-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K18a-accounts-list](0063-K18a-accounts-list.md)|B07-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K18b-account-create](0063-K18b-account-create.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K18c-account-edit](0063-K18c-account-edit.md)|B09-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K18d-catalogs](0063-K18d-catalogs.md)|B07-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K18e-account-lifecycle-shell](0063-K18e-account-lifecycle-shell.md)|Exact revision/protected hashes in linked report|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K18f-catalogs](0063-K18f-catalogs.md)|B08-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|
|[0063-K18g-admin-practitioner-shell](0063-K18g-admin-practitioner-shell.md)|B10-source-sha256.json|Explicit scoped PASS only; no final-B11 business replay|

### A01–A34 traceability

Canonical [K01](../plans/0063-tasks/K01-route-matrix.md) route/acceptance links below connect to migration packages' original reports above. Composition does not prove business acceptance.

|Acceptance|K01 routes / migration packages|
|---|---|
|A01|R27/K18, R35/K18, R37/K06, R38/K06, R39/K06, R40/K06|
|A02|R02/K09, R03/K09, R05/K09, R16/K12, R17/K12, R21/K12, R22/K12, R28/K12, R29/K12, R30/K12, R31/K12|
|A03|R01/K07, R04/K08, R05/K09, R06/K09, R15/K12, R21/K12, R22/K12, R23/K13, R26/K15, R27/K18, R28/K12, R29/K12|
|A04|R02/K09, R03/K09, R05/K09, R12/K11, R14/K11, R15/K12, R21/K12, R22/K12, R28/K12, R29/K12, R35/K18|
|A05|R02/K09, R03/K09, R05/K09, R06/K09, R14/K11, R15/K12, R21/K12, R22/K12, R26/K15, R27/K18, R28/K12, R29/K12|
|A06|R12/K11, R14/K11, R35/K18|
|A07|R07/K17, R08/K17, R12/K11, R35/K18|
|A08|R04/K08, R06/K09, R25/K15, R26/K15, R27/K18, R32/K18, R33/K18|
|A09|R01/K07, R15/K12, R16/K12, R17/K12, R32/K18, R34/K18|
|A10|R06/K09, R25/K15, R26/K15, R27/K18|
|A11|R19/K16, R20/K16, R23/K13, R24/K13|
|A12|R03/K09, R09/K16, R10/K16, R13/K10, R23/K13|
|A13|R03/K09, R13/K10, R18/K13, R23/K13|
|A14|R03/K09, R13/K10|
|A15|R03/K09, R13/K10, R18/K13|
|A16|R03/K09, R13/K10, R18/K13|
|A17|R01/K07, R03/K09, R18/K13, R37/K06|
|A18|R01/K07, R03/K09, R05/K09, R09/K16, R10/K16, R13/K10|
|A19|R11/K14, R14/K11, R18/K13|
|A20|R09/K16, R10/K16, R13/K10|
|A21|R13/K10|
|A22|R03/K09, R13/K10|
|A23|R12/K11, R14/K11|
|A24|R11/K14|
|A25|R11/K14|
|A26|R09/K16, R10/K16, R11/K14, R19/K16, R20/K16, R21/K12, R22/K12, R23/K13, R24/K13, R25/K15, R26/K15, R27/K18, R39/K06|
|A27|R09/K16, R10/K16, R11/K14|
|A28|R05/K09, R06/K09, R07/K17, R08/K17|
|A29|R05/K09, R06/K09, R07/K17, R08/K17|
|A30|R04/K08, R37/K06|
|A31|R04/K08, R06/K09, R19/K16, R20/K16, R37/K06|
|A32|R01/K07, R03/K09, R04/K08, R05/K09, R06/K09, R25/K15, R27/K18, R37/K06|
|A33|R12/K11, R14/K11|
|A34|R36/K06|

## Closed acceptance

B11: all80 views recorded;68 full composition PASS; all40 h1/font/document-width checks;10 bounded role/return guards;6 settled active SPA transitions;2 holding dirty SPA checks;4 PNG visual reviews; source/dist unchanged; no live writes. K19a owns 25-component/87-story static mapping, independent of this browser report.

## B11 open register (historical; B12 closure below)

1. Twelve missing-main FAIL views, four-file K19e correction handoff. Subsequent evidence must name its new build.
2. Home two-direction final readout NOT VERIFIED after2 harness attempts per width, plural locator known; coordinator plans bounded attempt3.
3. Native window focus/session recovery and native unload NOT VERIFIED: headless browser offers no real OS transition proof. Synthetic events are not equivalent. See native-proof.json.
4. K12b OS modifier-click and K12c admin SPA target switch remain source-only, not closed by ordinary navigation.
5. [K19d](0063-K19d-additional-acceptance.md) coordinator reports K12a attempt5 PASS and K12d attempt4 PASS, explicitly authorized by owner “Да, по одному дополнительному прогону”. Original4/3 failures preserved; separate K19d proof, no K19b duplicate.
6. K12e authorized attempt4 PARTIAL: map internal width assertion after resize failed; recovery NOT VERIFIED; invalid PNG tile fixture IDAT CRC confirmed read-only, but sole cause not established. No further retry authorized. Consult exact K19d outcomes before closing any individual historical gap.
7. K14b combined selected-room→grid-slot→POST STOP3 NOT VERIFIED. Separate slot-open and POST PASS do not imply combined PASS.
8. K14d mobile Day focus viewport clipping STOP2 boundary retained; no replay/new product diagnosis.
9. K19a audit and K19c delivery independent; no production/backend enforcement claim.

## Commands and exactly10 artifacts

Every command: direct ssh taskstree-local, one quoted remote argument beginning cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh,login=false. Initial hostname/pwd/AGENTS and relevant rules/parent/K01/K19b/contracts/API/source read through SSH. No Playbook/Superpowers/Orca.

Runtime exact wrapper: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh', stdin nested node --input-type=module heredoc. Full executable sources retained in browser.log JSONL kind=exact-inline-driver, chronological names driver (80 views), supplement (semantic12/guards10/SPA6 attempt1/dirty2), supplement2 (SPA6 attempt2/Home2 attempt1), home2 (Home2 attempt2). That log contains all payload definitions and route allowlist, not just hashes. No separate script file created.

Preservation exact command:
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && cmp prog/.cache/plan0063/K19b-source-before.sha256 prog/.cache/plan0063/K19b-source-after.sha256'
PASS. Recomputed manifests match; browser/server cleanup in finally.

Exactly10 evidence files: this report plus .cache/plan0063/K19b-{source-before.sha256,source-after.sha256,route-results.json,browser.log,desktop-public.png,desktop-private.png,narrow-public.png,narrow-private.png,native-proof.json}. No source/deps/config/API/DB changes, no commit/push/reset/restore/clean, foreign dirty baseline preserved. Parent/status/graph untouched per scope.

B11 history above is retained. Current disposition is in the B12 addendum below.


## B12 bounded correction — final addendum

Coordinator GO after check/full make build/Storybook PASS. Source manifest B12-source-sha256.json583,digest816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea. K19b did not build or edit source.

Independent manifest comparison establishes exactly four changed source entries from B11:
- apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx
- apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx
- apps/web/src/pages/login/LoginPage.tsx
- apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx

K19e owns the wrapper-only semantic correction. B11 shared components/styles/router/API/fixtures otherwise remain at recorded hashes. The68 B11 PASS views are explicitly reused historical evidence, not B12 re-execution. B11 before/after full manifests are preserved inside browser.log phase=preserved-B11-baseline; source-before/after.sha256 now contain B12's source+dist baseline.

|B12 check|1440×1000|390×844|Attempt|
|---|---|---|---|
|R21 existing location editor|PASS|PASS|2|
|R22 new location editor|PASS|PASS|2|
|R25 practitioner editor|PASS|PASS|2|
|R30 own holding editor|PASS|PASS|2|
|R31 admin holding editor|PASS|PASS|2|
|R38 login|PASS|PASS|2|
|Home both search directions, exact plural readout|PASS|PASS|3|

All12 affected composition views now have exactly one main and exactly one main-or-role=main landmark, one visible h1, selected computed font family and no document overflow. Home observes radio selection, plural Найти мастеров visible plus URL /?search=practitioners, then space button visible plus URL /. No earlier guard or68 baseline route cases repeated. Data/fixtures validated before browser launch, requests fully mocked. Errors0 and unknown API/external0 across preserved+B12 runs; no live writes.

The four PNGs now retain the B11 sheet above and append explicitly labeled B12 corrected tiles below. All12 appended images visually inspected through in-memory crop output; no new files. No visible layout regression from semantic element correction.

B12 source-before/source-after cmp PASS,793 source/build entries. Browser/context/preview finally cleanup completed. Exact bounded script appended to browser.log as kind=exact-inline-driver,name=b12-bounded; same Make/Docker SSH wrapper as above. JSON preserves original80 B11 results, all prior attempts,12 B12 route rows and2 Home attempt3 rows with individual baseline digests.

## Current open acceptance after B12

Closed by B12: all12 missing-main views and Home pending two-direction readout. They are no longer open product/verification defects. B11 failed rows remain historical evidence.

Open or limited:
- Native OS window focus/session recovery and native unload NOT VERIFIED.
- K12b modifier/new-tab native interaction and K12c exact admin SPA target switch source-only.
- K12e4 partial: Empty internal map geometry after resize and map error/reselection/recovery NOT VERIFIED; invalid tile IDAT CRC is proven, not proven sole cause. Preserve3historic+1authorized attempts and do not retry.
- K12d original drag/query-stage ambiguities are not closed by Pending-story PASS; link matching accepted later evidence before closure.
- K14b combined selected-room→grid-slot→POST STOP3 NOT VERIFIED, separate passes remain separate.
- K14d mobile Day focus viewport clipping STOP2 retained boundary.
- Every-action reachability/full-page extreme states and backend invariants are not established by this bounded mocked composition. K19a static audit and K19c delivery remain separate outcomes.

Specific K12a LongContent390 and K12d Pending gaps are CLOSED by K19d B11 authorized5/4 targeted PASS, not by K19b. No retroactive full aggregate PASS claim. See [K19a open register](0063-K19a-open-checks.md), [route audit](0063-K19a-routes.md), [kit/story audit](0063-K19a-kit-stories.md), [legacy audit](0063-K19a-legacy-inventory.md), and [K19d](0063-K19d-additional-acceptance.md). These reports retain their own revision provenance.

Task execution complete with PARTIAL disposition; no overall K19 PASS. Exactly10 scoped evidence files retained, no parent/status/source changes.
