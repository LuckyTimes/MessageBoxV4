# 0046 — full UI modernization execution after phase 1

Status: Complete. All16 packages and original A01–A31 accepted on application source445d8ec; see ui-modernization-full-acceptance.md for evidence and limits.
Date: 2026-11-03. Coordinator: root. Source: `taskstree-local:/home/vladimir/Documents/TakeRoom/prog`.
Canonical requirements: [0046](0046-ui-modernization.md), UI-01–UI-10 and A01–A31.
Phase 1 application source: `67df3c151f50e93758a65a1647c1ae20cabab5a6`; its UI-only reports remain historical evidence.

## Authorization and invariant boundary

The owner explicitly clarified: «Да — правила сохраняем, UI и нужные API разрешаю».
This supersedes the phase-1 interpretation forbidding all API/data-flow changes.
The coordinator may decide implementation questions, approve additive contracts and dispatch one agent per original package, with independent subpackages and commits when the manifest would exceed10 files.
All original tasks are now scheduled. No A-scenario is removed merely because phase1 styled its screen.

Immutable: rental pricing/rounding,15-minute grid, min/max and24-hour bound, horizons, hours/exceptions/timezones, actor overlap, servicing, publication visibility, role/access policy, cancellation/history, booking attempts/concurrency.
Existing domain evaluators and mutation use cases remain authoritative. New reads expose their results; frontend state cannot authorize a booking.
No new dependencies, migrations, product features from backlog or blanket rewrite. No fake city/availability data in production.
All operations and artifacts remain inside the local TakeRoom root via direct SSH, tool shell /bin/sh/login=false; Node/browser run in existing Docker through make. No VM copies, Bash wrappers or extra sandbox.
Do not touch pre-existing dirty backend/contracts/CityPicker/lock/Makefile or other sessions' memory without explicit integration ownership. Preserve their current bytes.
Deployment is not implied by this execution map; final verification may use an isolated frontend over the real backend.

## Already present; preserve rather than rewrite

- BookingPage parses UTC start/end from URL, validates15-minute boundaries and derives local inputs in the current location zone.
- booking-actions already preserves one attempt after an uncertain response and requires explicit confirmation after PRICE_CHANGED.
- PublicationResponse already returns published,closed,visible,missingRequirements. Only missing parent/account cause metadata needs extension.
- Private calendars already implement day/week/month, role privacy and timezone rules.
- Current router is createBrowserRouter; installed react-router exports useBlocker/useBeforeUnload. No router/library replacement is needed.
- Phase1 provides visual layout, accessible panels and exact payment/max-duration text; keep these commits.

## Decisions and read boundaries

### Availability (M3a; [ADR0052](../decisions/0052-public-availability.md) is authoritative)

Designer owns ADR0052 and exact contracts; frozen schema commit2355722 defines PublicRoomAvailabilityQuery, PublicLocationAvailabilityQuery, PublicAvailabilityParams, PublicAvailabilityRoom and PublicAvailabilityResponse. Approved direction:
GET /api/v1/public/locations/:id/availability and /api/v1/public/rooms/:id/availability.
Request start/end are bounded ISO instants; durationMinutes is15..1440 in15-minute increments.
Only location requests paginate; room response uses offset0,limit1,total1.
Envelope includes resource identity,location identity/name,timezone,serverNow,requested range,duration and public/practitioner context.
Room entries contain visible room identity/name,effective min/max,horizon,servicing,anonymous merged busy intervals and duration-specific candidate starts with explicit states.
No prices,private booking/block IDs,occupant identity or comments. Actual service/block kinds merge to busy; hypothetical selected service tail is separate.
Candidates start in [start,end); evaluating their full rental and service may extend beyond the viewport.
Maximum43 days and20000 candidate evaluations; location response.limit is the effective adaptive cap (maximum20 rooms), with stable total/offset paging.
Missing facts never imply free. No per-cell HTTP requests or per-room N+1 state loading.
Existing availability/visibility calculations and facade boundaries are reused; quote/confirm remain final authority.

### City restoration and provider503 (M2)

The public city provider currently supports search(query), while practitioner search requires a current signed CitySelection token.
A stable URL cityId must be resolved server-side against canonical provider data and returned as CitySelection with a fresh public token; URL cityName/timezone are display hints, not authority.
Use an additive bounded public city-resolution read (exact request/route fixed by its implementer before edits) and existing token/budget/no-store/origin protections.
Do not persist selectionToken in URLs or trust client metadata. Search/resolve errors retain input and offer retry.
Diagnose the real503 through the existing provider/proxy environment; a fixture response cannot close A03. If infrastructure needs a narrow correction, record its actual cause and owner approval; do not reset neighboring services.

### Admin search (M6a)

Add optional q (case-insensitive email substring, bounded length), type and status to existing AccountListQuery.
The admin-only GET /api/v1/admin/accounts applies the same predicates before count and pagination, with stable existing order.
UI says “Поиск по email”, not “search all names”. No cross-module name joins or policy/lifecycle changes.
Filter changes reset offset; reload/Back restore filters. Deleted-account read-only behavior remains.

### Unsaved input (M5)

[ADR0053](../decisions/0053-unsaved-navigation-guard.md) approves one shared navigation provider and one router blocker for all mounted forms.
Forms report dirty against their last successful-save baseline; failed saves retain both draft and dirty. No autosave, payload or server validation changes.
Native tab close/reload uses beforeunload. Internal navigation shows a clear stay/discard confirmation, preserving the attempted destination.
No silent production no-op when provider is missing. Standalone stories must explicitly provide an appropriate router/provider decorator.

### Publication and booking state

Add authorized read metadata for parent/account effective-invisibility causes and safe target resource IDs; reuse the existing publication evaluation, not a second policy.
Frontend maps missing requirements to existing edit routes/field anchors and distinguishes own publication from effective visibility.
Display upcoming/in-progress/completed/cancelled from existing instants/cancellation, with a refreshed clock; server remains authority.
Hide/disable ordinary cancellation after start, admin after end, and servicing after its actual end using unchanged policy and a clear reason. Reuse existing servicing clock where suitable.

## Package manifests and ownership

Paths are relative to prog/. Each listed code package plus its report/probe must remain≤10 changed files.
A listed set is a maximum; an agent can use fewer. Confirm actual names and a precise manifest before edits. Extra required files must be approved and split before exceeding10.
New slices/files below are explicit proposed additions, approved in principle by the coordinator; final export names follow the contract owner.
Contracts/index/module registration are serialized between backend agents.

| Package | Exact scope / proposed new files | Dependency and result |
|---|---|---|
| M0-full | this file; ADR0053 | Documents only; preserves phase1 history |
| M3a-contracts | packages/contracts/src/public-availability.ts (new),index.ts; ADR0052; one targeted contract probe/report | Designer fixes schemas before consumers;≤10 |
| M3a-backend | Exact facade/use-case/controller manifests in ADR0052, split registration/privacy probe as needed | Existing rules → bounded anonymous read, no mutations |
| M2-city-backend | packages/contracts/src/geography.ts; platform/geography/{geography.port.ts,geoapify.adapter.ts}; operations/presentation/public-city-search.controller.ts; new resolve-public-city.use-case.ts; operations.module.ts; targeted probe/report | Canonical-ID restore and actual provider503 verification;≤10 |
| M2-city-frontend | features/practitioner-search/{api/search.ts,model/search-params.ts,model/use-public-city-search.ts,ui/PractitionerSearch.tsx,ui/PublicCityPicker.tsx}; location-search/{api/search.ts,model/use-city-search.ts,ui/PublicCityPicker.tsx}; probe/report | Fresh token after reload/Back/newtab, retained input/retry; split if additional slice export is required |
| M2-context | new shared/booking-context/{index.ts,booking-context.ts}; location-search/ui/{LocationResults.tsx,LocationSearch.tsx,LocationFilters.tsx}; location-search/model/search-params.ts; public-places/ui/{PublicPlace.tsx,PublicRoomTerms.tsx}; probe/report | Copy server-checked interval/timezone and allowlisted internal return path to links; duration UI≤1440 |
| M3b-grid | shared/calendar/{index.ts,AvailabilityGrid.tsx,AvailabilityGrid.module.css,availability-selection.ts,AvailabilityGrid.stories.js} (new except index); targeted gesture probe/report | Generic day/week/month presentation and same-room15min selection; no feature imports |
| M3c-adapter | new features/public-availability/{index.ts,api/public-availability.ts,model/use-public-availability.ts,ui/PublicAvailability.tsx}; pages/public-location/PublicLocationPage.tsx; relevant public-places composition file if required; probe/report | Real day×rooms location calendar, bounded paging, loading/error/unknown states |
| M3d-room | pages/public-room/PublicRoomPage.tsx; public-availability/ui/{PublicAvailability.tsx,PublicAvailability.stories.js}; shared/calendar/availability-selection.ts only if agreed ownership; probe/report | Same adapter/grid, room defaultweek; month opens day; overnight input/selection and URL continuity |
| M3e-return | new shared/booking-context/login-return.ts; shared/booking-context/index.ts; app/AuthRoute.tsx; pages/login/LoginPage.tsx; pages/booking/ui/BookingPage.tsx; public-availability/ui/PublicAvailability.tsx; probe/report | Safe internal returnTo, same room/range after login; owner/admin never impersonate practitioner |
| M3e-panel | booking/{model/use-booking.ts,model/booking-actions.ts,ui/BookingForm.tsx,ui/BookingInterval.tsx,api/booking.ts}; public-availability integration at page level; probe/report | Selected interval invalidates prior quote, stale response cannot replace new intent; preserve same-attempt retry |
| M4-refresh | new shared/query-invalidation/{index.ts,invalidate-availability.ts}; booking/model/use-booking.ts; manage-bookings/model/{use-bookings.ts,use-servicing.ts}; owner-calendar/model/use-owner-calendar.ts; publication/model/use-publication.ts; probe/report | Invalidate affected booking/owner/practitioner/public-availability/location-search keys immediately after success |
| M4-status | manage-bookings/ui/{BookingList.tsx,CancelBooking.tsx,ShortenServicing.tsx}; new manage-bookings/model/booking-state.ts or existing clock file; relevant stories/probe/report | Actual temporal state/allowed controls; server policy unchanged |
| M5-guard-core | new shared/navigation/{index.ts,UnsavedChangesProvider.tsx,unsaved-changes-context.ts,use-unsaved-changes.ts}; app/AppLayout.tsx; regression probe/report | One blocker with aggregate form registration, native beforeunload, explicit decorator in tests |
| M5-holding | edit-holding/ui/{HoldingForm.tsx,HoldingForm.stories.js}; shared guard hook usage; report | Existing dirty flag, save-success baseline, stay/discard |
| M5-location | location-editor/{model/use-location-form.ts,model/use-editor.ts,ui/LocationForm.tsx,ui/LocationForm.stories.js}; report/probe | All name/contact/address draft changes; same geography save payload |
| M5-room-terms | room-editor/{model/use-room-form.ts,ui/RoomForm.tsx,ui/RoomForm.stories.js}; room-rental-terms/{model/use-rental-terms-editor.ts,ui/RentalTermsForm.tsx,ui/RentalTermsForm.stories.js}; report/probe | Dirty vs saved room/terms baseline; failed saves remain dirty |
| M5-room-schedule | room-schedule/{model/use-schedule-editor.ts,ui/RoomScheduleEditor.tsx,ui/RoomSchedule.stories.js}; report/probe | Weekly and exception draft guard |
| M5-profile | practitioner-editor/{model/use-profile-form.ts,ui/ProfileForm.tsx,ui/ProfileEditors.stories.js}; report/probe | Existing dirty projection, same fields and save semantics |
| M5-services | practitioner-editor/ui/{ActivitiesEditor.tsx,ServicesEditor.tsx,ServiceForm.tsx}; relevant existing form model only if needed; story/probe/report | Protect unsaved service forms without changing25/50min durations or independent activities |
| M5-practitioner-schedule | practitioner-schedule/{model/use-schedule-editor.ts,ui/PractitionerScheduleEditor.tsx,ui/PractitionerSchedule.stories.js}; report/probe | Same guard foundation; informational hours remain separate from rental |
| M5-readiness-backend | packages/contracts/src/publication.ts; operations/application/{publication-page.ts,publication-state.service.ts,get-publication.use-case.ts}; targeted probe/report | Additive effective-invisibility cause/target metadata, same evaluation/access |
| M5-readiness-frontend | publication/{ui/PublicationControls.tsx,ui/Publication.stories.js}; new ui/PublicationReadiness.tsx if needed; relevant existing page anchors≤4; probe/report | Real causes and actionable links, existing double confirmation preserved |
| M6-search-backend | packages/contracts/src/accounts.ts; accounts/application/{accounts.facade.ts,default-accounts.facade.ts,get-admin-accounts.use-case.ts,account-store.port.ts}; accounts/infrastructure/persistence/drizzle-account.repository.ts; probe/report | q/type/status global before count/offset, same admin guard |
| M6-search-frontend | admin-accounts/{api/admin-accounts.ts,model/use-admin-accounts.ts}; pages/admin-accounts/ui/{AdminAccountsPage.tsx,AdminAccountsPage.module.css}; existing browser probe/report | URL filters/pagination; selected editor remains visible |
| M6-final | memory/verification/ui-modernization-acceptance.md plus existing targeted probes only as needed | Full A01–A31 evidence, G7 and real roles on final combined source |

Frontend paths in the table that start with features/slice names are under apps/web/src/features/; app/pages/shared are under apps/web/src/.
Backend module/platform paths are under apps/api/src/; explicit packages/contracts paths are repository-relative.
Each implementation agent must expand the exact paths in its own manifest; no wildcard “all forms” scope is allowed.

## Calendar and context behavior acceptance details

1. Use UTC instants in URLs; render dates in server zone. URL returnTo is a validated internal path, never a scheme or protocol-relative URL; no tokens/passwords.
2. Initial room/duration can come from checked search response. Range/room changes key queries by actor/resource/zone/range/duration; cancel fetch via AbortSignal. Never display a prior query as current availability.
3. Shared grid exposes24h, visual and text states. Click two cells, drag and keyboard use one interval reducer; reverse selection normalizes endpoints and includes the final15-minute cell. Cross-room drag is rejected, not combined.
4. Arbitrary selected duration causes a duration-specific availability request. Confirmation requires an exact available candidate start for that request and the current selection. Invalid draft stays visible with its reason; previous valid selection cannot remain confirmable.
5. Adjacent-day/explicit start-end selection supports overnight≤24h; server validates min/max/horizon/hours/personal conflict/service tails. The UI does not reimplement those policies.
6. Guest may prepare range with no rental price. Login restores it and reruns personal availability; owner/admin get an explanation, never a practitioner booking action.
7. Quote/confirm use existing server money and attempts. During uncertain confirmation retain/freeze the attempt; do not remount away its recovery state. A changed room/range clears only a resolved old quote/attempt.
8. On conflict, keep selected context, explain the rejection and refetch the calendar; on changed price require another explicit confirmation.
9. Successful booking/cancel/block/servicing/publication updates all affected visible query groups. Anonymous and authenticated caches remain partitioned; logout clears protected data.

## Parallel scheduling

Wave A after approved schemas/ADR: M3a backend; M2 city/context/login-return; M5 guard foundation/admin search backend (distinct files, serialize contracts/index/operations.module).
Wave B: M3b grid after schema, M3c adapter/location after backend; M5 form integrations after guard; M4 refresh/status after query-key contract; M6 search frontend after backend.
Wave C: M3d room and M3e panel after shared location/grid integration; readiness frontend after read metadata; all form subpackages finish.
Wave D: final G7 plus all31 scenarios on one source revision. Only mark full original nodes Done after their functional acceptance, not after a styling subset.
The coordinator polls active agents every3 minutes and updates the dashboard at starts/checks/commits/blockers. Completed agents yield their slot to a new task. Shared file ownership is explicit.

## Verification gates

Every executable package: make check and git diff --check, plus its required existing targeted probe; use owned fixtures and addressable cleanup.
Bug fixes get the necessary regression per prog/testing; no new framework, full-suite run or snapshot expansion.
M2: location-catalog-ui-probe/practitioner-search-ui-probe; actual city search/resolve503→retry, URL reload/Back/newtab.
M3: existing booking-confirmation-test/location-search-probe and new bounded availability/privacy/selection probes; all A04–A22,A29–A31 with nonprototype data. Measure20k cap/noN+1 and include service beyondviewport.
M4: owner-calendar-probe/practitioner-calendar-probe/booking-cancellation-probe and live cache refresh after owned mutations.
M5: actual dirty navigation/reload, failed save retains draft, successful save removes warning, multiple forms aggregate correctly; parent hidden readiness links; preserve destructive double confirmation.
M6: admin-accounts-probe/admin-accounts-browser-probe with more than one page and query matches beyond firstpage; stable total.
G7: make check,make build,make storybook-build on exact combined source, real43role observations covering39route patterns at1440×1000 and1280×900,200%access/keyboard/focus, before/after and JS0. Distinguish native zoom from CSS/equivalent width.
The phase1 source67df3c1 acceptance remains a baseline; it cannot substitute functional acceptance after new API/UI behavior.
Record original A01–A31 individually, verified source/dirty scope, exact commands,evidence/cleanup. Remaining real failures block full completion, not the other independent packages.

## Progress

- [x] Owner clarified full functional/API authorization while preserving business rules.
- [x] Phase1 presentation changes integrated; independent phase1 acceptance is separate.
- [x] Full implementation lanes/manifests and central guard architecture recorded.
- [x] M3a bounded public read API/privacy/performance.
- [x] M2 city restore/provider recovery/context and M3e login return.
- [x] M3b/c/d full interactive public calendars and M3e continuous booking.
- [x] M4 immediate refresh/temporal states.
- [x] M5 dirty guards and actionable readiness.
- [x] M6 global admin search.
- [x] Full original A01–A31 and G7 final acceptance.

## Record

Prepared read-only against current source by M0-full; host vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom verified independently.
This documentation commit adds no application code, API implementation, runtime deployment, dependencies or data mutations.

### Integration checkpoint — 2026-11-03

- M2 city/context and M3 public location/room calendars complete; login return integrated d579b8d. Inline booking foundation27cdd77 passed real API recovery checks; final page composition remains in progress.
- M4 immediate invalidationa5fddb0 and temporal states45b2a66 complete; existing server policies preserved.
- M5 place/practitioner guards and private readiness complete through81c4c18; existing foreign CityPicker change preserved.
- M6 global admin search completec1dc3b0 with read validationae2f6e0; existing foreign account validation preserved.
- M1b safe external links/copy and final A01–A31/G7 acceptance remain. Original phase1 evidence is not substituted for full functional acceptance.
- New-agent and completed-session followup calls reached the tool thread limit. The active contacts executor will continue a separate final acceptance task/worktree; coordinator independently reviews contacts.

- Final implementation checkpoint:445d8ec. M1b contacts37a0e66 and full M3e composition89eccb1/session-recovery445d8ec complete. Final acceptance is running on this exact source; no production deployment is claimed.

- Final acceptance completed: G7 PASS, A01–A31 recorded in memory/verification/ui-modernization-full-acceptance.md. Exact A04 3-visible/1-hidden and real reverse-order A30 passed; acceptance commits19346c6 and61dfd14. No production deployment is claimed.
