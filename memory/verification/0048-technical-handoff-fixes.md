# 0048 — Technical handoff: implementation and verification

2026-11-03. Host vladimir-CompName, root /home/vladimir/Documents/TakeRoom, repository prog/.
Plan: ../plans/0048-technical-handoff-fixes.md.
Owner explicitly approved deployment preserving DB/tunnel and locationName/practitionerName in the association list API.

## Per-card results

| Card | Result | Evidence / limits |
|---|---|---|
| D01 | Delivered existing implementation | Known images/source manifest; direct HTTPS room/location calendars and availability200. Source baseline plus uncommitted manifest, not a falsely claimed clean commit. Hidden-room/role owned check PASS. |
| D02 | Disappeared after delivery | Direct HTTPS search→room→booking,75min, reload, Back/Forward PASS. Existing context reused. |
| D03 | Disappeared after delivery | Direct HTTPS guest→login→original booking URL/interval PASS. Safe-return unit3/3 and role check PASS. |
| D04 | Disappeared after delivery | Exact UI-generated URL saved by original E-new restores Moscow after reload/new tab on direct HTTPS.8 source/runtime canonical/forged-zone/Back/error/retry tests PASS. Fresh provider search separately returned GEOGRAPHY_TIMEOUT504. |
| D05 | Disappeared after delivery | Direct HTTPS Russian404 for guest/owner/practitioner/admin; no developer instructions. |
| D06 | Disappeared after delivery | Direct HTTPS75min quote125000 minor RUB; correct no-online-payment copy. |
| S02 | Reproduced and fixed | Character9 used to change URL/remove selection. Draft applies on Enter/blur;90/120/45, empty/14, URL stability/history PASS. |
| S03 | Reproduced and fixed | Both owned lists lost page2 on Back. URL offset, detail/list links, reload, malformed/negative/out-of-range handling PASS with21 bookings/22 applications. |
| S04 | Reproduced and fixed | Cold20-row list1+20 detail reads→1+0; separate new-application location read remains. Participant/owner/admin names; outsider list empty. No unsupported latency claim. |
| S05 | Reproduced and fixed | Create-route and credential same-page drafts previously lost. Shared guard+Stay/Discard, owned save clears dirty; no password persistence. |
| S06 | No additional defect established | Native200% via chrome.tabs.setZoom/getZoom: outerWidth1440 unchanged, innerWidth1440→720, DPR1→2. Duration keyboard/focus PASS. Admin Tab/Shift+Tab/Enter and inline quote pending/disabled PASS; repeated Enter produces one request. No visual redesign. |

## Changed files (relative to prog)

- apps/web/src/features/public-availability/ui/AvailabilityControls.tsx — editable duration draft and validation.
- apps/web/src/features/manage-bookings/ui/BookingList.tsx — validated URL pagination and contextual links.
- apps/web/src/features/associations/ui/AssociationList.tsx — URL pagination and list names.
- apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx — preserve validated list offset.
- apps/web/src/pages/associations/AssociationsPage.tsx — preserve validated list offset.
- packages/contracts/src/associations.ts — approved optional display-name fields; backend always fills them.
- apps/api/src/modules/operations/application/list-associations.use-case.ts — enrich only authorized rows.
- apps/api/src/modules/operations/application/association-view.service.ts — existing facades, unique-ID name cache per list.
- apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx — register nonsecret dirty fields.
- apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx — register email draft, clear after success.
- apps/web/src/shared/navigation/index.ts — expose existing registry for same-page guard.
- apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx — guard selection and discard reset.
- apps/web/src/pages/admin-accounts/ui/DiscardAccountDraft.tsx — existing-kit confirmation dialog.
- apps/web/src/features/admin-accounts/ui/AdminAccountForms.stories.js — required registry decorator.
- apps/api/Dockerfile — add source provenance labels; pre-existing changes preserved.
- apps/web/Dockerfile — add source provenance labels.
- scripts/availability-duration-regression.mjs — duration regression.
- scripts/workspace-list-context-regression.mjs — pagination/names/privacy regression.
- scripts/admin-draft-regression.mjs — draft/save regression.
- memory/plans/0048-technical-handoff-fixes.md, memory/status.md — plan, evidence and next state.

No commit/push, new dependencies, migrations/reset, photo concept or B009. Existing dirty changes retained.

## Deployed version

Baseline ee633f02768f57c65ab6e103c3a077e978c8bc5d PLUS current working-tree changes. Not a clean commit.
906 source/build files in .cache/technical-handoff-fixes/release/source-manifest.json; tracked deltas in source.patch.
Manifest SHA256 9a03573b6832f703f7aff3f35b3c79f1a990fd0d11ce3324359cf839a24c3477.
Storybook-only decorator added after image build; stories excluded by Docker context. Application code unchanged since build.

- Web sha256:c244e4107bd3f5d1059058cfacc468b2cf0ead2d55a1e27390d7dd4ab0c5407e.
- API sha256:66a5caa8da3149769cd6cd62507b8aa5481d68373536b3a9c6b96611c41a1e9d.
- Both label baseline revision and manifest hash; asset /assets/index-CQwBPj18.js.
- Only api/web recreated with --no-deps; DB/tunnel container IDs unchanged, no migrations.
- Previous images tagged takeroom-web:before-handoff-0048 and takeroom-api:before-handoff-0048.
- Same public URL: https://karma-northwest-notify-technological.trycloudflare.com.

## Verification

All commands through ssh taskstree-local with cd -- /home/vladimir/Documents/TakeRoom; shell /bin/sh, login=false. JS/tooling via existing make/Docker. All evidence on local.

- make -C prog check → PASS.
- make -C prog build → PASS.
- printf '%s\n' 'node scripts/availability-duration-regression.mjs' | make -C prog sh → PASS.
- printf '%s\n' 'node scripts/workspace-list-context-regression.mjs && node scripts/admin-draft-regression.mjs' | make -C prog sh → PASS.
- printf '%s\n' 'M3D_CASE=A18-A19-role-gates-and-hidden-room node scripts/public-room-availability-ui-probe.mjs' | make -C prog sh → PASS.
- make -C prog test F=apps/web/src/shared/booking-context/booking-context.spec.ts →3/3 PASS.
- printf '%s\n' 'node scripts/city-restoration-ui-probe.mjs' | make -C prog sh →8/8 PASS, .cache/m2b-full/b8d65065-591f-40a7-b0fd-ccd81222fa97.
- printf '%s\n' 'node .cache/technical-handoff-fixes/runtime-recheck.mjs' | make -C prog sh → final direct HTTPS D01,D04,D03-D06,D02,D05-roles PASS; pageerror0.
- printf '%s\n' 'node .cache/technical-handoff-fixes/native-zoom.mjs' | make -C prog sh → native200%, admin keyboard and inline pending/disabled/one-request PASS.
- printf '%s\n' 'pnpm exec eslint apps/web/src/features/admin-accounts/ui/AdminAccountForms.stories.js' | make -C prog sh → PASS.
- git -C prog diff --check → PASS.

One-shot make targets handoff-build/handoff-deploy invoked existing Docker Compose build/up; logs release/build.log and release/deploy.log. Build passed SOURCE_REVISION and SOURCE_MANIFEST_SHA256 arguments. Deploy: up -d --no-deps --wait api web.

## Evidence and limitations

Root .cache/technical-handoff-fixes/: duration-{before,after}.json; list-context/{before,after}.json; admin-drafts/{before,after}.json; runtime-all.json (FINAL DIRECT HTTPS PASS); runtime-local-all.json with separate successful runtime-local-D01.json/runtime-local-D04.json; native-zoom.json/native-zoom-200.png; release/.

Initial direct HTTPS attempts had ERR_CONNECTION_CLOSED/ECONNRESET; final direct HTTPS pass succeeded. Local browser transport separately identified as actual local HTTP with canonical origin, never presented as external E2E.

Fresh city-provider search separately returned504 GEOGRAPHY_TIMEOUT. Original UI-generated URL restores canonical stored city correctly. Provider recovery is not claimed. No blanket screen-reader/contrast certification, full product regression/all V01–V12, photo or B009 implementation. S06 visual approval separate.

Pre-existing warnings: >500KB build chunks; pg concurrent-query deprecation in fixtures. Not fixed outside scope.

S06 final evidence: native-zoom.json includes adminKeyboard and inlineBooking.quoteRequests=1, pending.disabled=true, pending.busy=true. Browser test profile removed after acceptance; screenshots/JSON retained.

## Publication follow-up requested by owner

Rechecked make check and direct public HTTPS D01–D06: PASS, pageerror0.
Dashboard http://192.168.56.102:21380/ now includes visible0048 progress7/7 and an expandable seven-task result list. This marker was missing in the previous completion turn and is now corrected. Browser HTTP200,7 tasks, unchanged graph53/111 and JS0 confirmed; evidence .cache/technical-handoff-fixes/publication-dashboard.json.
The existing project SSH key on local can access GitHub. Only this task is staged; unrelated dirty changes remain. Commit8984b08 successfully pushed to GitHub feat/ui-functional-reaudit-2026-11-03.
Additional changed file: memory/plans/0002-development-map.html — completed0048 marker, no graph-data changes.

Publication complete: [8984b08](https://github.com/LuckyTimes/TakeRoom/commit/8984b08), branch feat/ui-functional-reaudit-2026-11-03. Dashboard and memory updated; unrelated dirty changes excluded.

## Follow-up: technical-handoff on port21451

The owner requested investigation of http://192.168.56.102:21451/technical-handoff.md.
Sections3–7 are byte-identical to the earlier21450 handoff: SHA2568e2f971c350a145bc592aeb3b160a07a8e8ddd4d88574d19ac14dd25b56cbbb2. Same11 technical cards,12 explicitly untested groups and7 future photo proposals. The new text adds visual coverage of40 routes and explicitly says technical cards were not reaccepted.
Its cited images c0e56581…/f6b36199… predate the delivered c244e410…/66a5caa8… images. Current containers remain healthy;801 source files match the accepted source manifest, no changed application source.
Direct public HTTPS D01–D06 repeated PASS. Fresh Moscow provider search returned200; selecting the city in UI, generating a search URL, reloading and opening a new tab all passed with JS0. The earlier provider timeout did not recur in this run; this is a current observation, not an availability guarantee.
Evidence: .cache/technical-handoff-21451/{technical-handoff.md,comparison.json,fresh-city.json}; latest .cache/technical-handoff-fixes/runtime-all.json.
Command: printf '%s\n' 'node .cache/technical-handoff-21451/fresh-city.mjs' | make -C prog sh, through the mandatory local SSH wrapper.
The existing0048 dashboard marker now explicitly records the21451 reconciliation. No duplicate implementation, new product code, deploy, schema or dependencies were needed. Future visual/photo requirements remain separately scoped.
