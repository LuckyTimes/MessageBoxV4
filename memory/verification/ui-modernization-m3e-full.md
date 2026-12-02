# M3e full — login return and inline booking
Host: vladimir-CompName. SSH cwd: /home/vladimir/Documents/TakeRoom.
Worktree: prog/.cache/ui-modernization/worktrees/m3e-full; baseline a5fddb0.
Business policies, authorization and money rules remain unchanged.

## Login return subpackage
Manifest7: shared/booking-context/login-return.ts,index.ts; app/AuthRoute.tsx; pages/login/LoginPage.tsx; features/public-availability/ui/AvailabilitySelectionPanel.tsx; scripts/booking-login-return-probe.mjs; this report.
Safe allowlisted internal return target preserves one sanitized original search returnTo; unknown/private query keys are discarded. Existing expired/password-changed flags retain their meaning. Guest calendar action returns to the same public room/location after login, then performs actor-specific availability. Protected book links preserve UTC interval and original search. Already authenticated login URLs use the same validation. Owner/admin return to the public explanation without quote/confirm.
Verification through direct SSH and existing Docker make:
- make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m3e-full tools" check — PASS.
- Same RUN sh: pnpm --filter @app/contracts run build; pnpm --filter @app/api run build — PASS.
- Same RUN sh: node scripts/booking-login-return-probe.mjs — 6/6 PASS, real owned API/database and Chromium, JS0; cleanup finally.
Covered failed login/retry with context, personal read after guest login, already authenticated return, direct protected book URL, owner/admin gates, unsafe redirects/query secrets, expired/changed notices. Browser device America/Los_Angeles while room Europe/Moscow.
Evidence worktree .cache/ui-modernization/m3e-login/results.json and .cache/ui-modernization/m3e-full/login-check.log.
Initial lint found selection panel54 lines; href expression extracted, final gate PASS, no rule weakening.
No runtime deployment, shared database reset, dependencies or authorization transfer. Existing lock/workspace copies are uncommitted environment overlays.
Inline booking is next subpackage; login completion alone does not claim full M3e.

## Persistent inline booking state/presentation subpackage
Manifest10: booking/model/{use-booking.ts,booking-actions.ts,use-public-booking.ts}; booking/ui/{BookingForm.tsx,BookingQuote.tsx,PublicBooking.tsx,InlineBooking.tsx}; booking/index.ts; scripts/inline-booking-state-probe.mjs; this report.
Actor-keyed PublicBooking owns attempt state above refreshable calendar slots. Stateless InlineBooking can disappear/reappear without losing attempt. Resolved external intent changes clear quote; pending/uncertain attempts retain captured room/timezone and disable changes. Async lifecycle guard prevents completion callbacks from a disposed actor/session. Existing confirmation payload, same-attempt retry and M4a onSettled invalidation remain unchanged. PRICE_CHANGED records only previous authoritative minor-unit amount for display alongside the new server quote, followed by another explicit confirmation.
BookingForm shares the extracted confirmation presentation and accepts unavailable state, disabling new actions while keeping uncertain retry available for the subsequent page integration.
Verification: same Docker RUN make check PASS; same RUN sh node scripts/inline-booking-state-probe.mjs — 5/5 real API/browser groups PASS, JS0. Checks resolved intent quote reset, old/new price consent and one actual booking, lost response after actual commit then slot removal/context404 and exact same retry payload, pending double-click prevention, actor disposal and no late navigation/private quote.
Evidence .cache/ui-modernization/m3e-state/results.json; .cache/ui-modernization/m3e-full/state-check.log. Owned harness cleaned finally. Existing pg concurrent-query deprecation observed.
Initial lint identified refs passed through a render helper, complexity and before-declaration cleanup callback. Helpers now create refs inside the action hook and access only event/effect paths; navigation effect follows actual booked ID; presentation responsibilities split. A second lint reported shorthand void expression; braces fixed. Final G1 PASS without exemptions.
Public calendar/page composition is next; this subpackage alone does not claim complete M3e.

## Current quote visibility follow-up
When availability is unknown or the current selection changes, the inline quote is hidden until a current validated selection exists; pending/uncertain recovery remains visible. This prevents a previous amount flashing beside the optimistic new calendar draft while URL state commits. Existing attempt and changed-price consent semantics are unchanged.
Manifest2: InlineBooking.tsx and this report. Targeted real UI resolved-new-intent scenario PASS and final make check PASS. The full page composition regression follows in its own package.

## Public calendar composition and final acceptance
Manifest10: features/public-availability/ui/{PublicAvailability.tsx,PublicAvailability.module.css}; features/public-places/ui/{PublicPlace.tsx,PublicPlaceError.tsx}; pages/public-room/PublicRoomPage.tsx; pages/public-location/PublicLocationPage.tsx; pages/booking/ui/BookingPage.tsx; scripts/{inline-booking-ui-probe.mjs,inline-booking-ui-cases.mjs}; this report.
Both public pages compose booking and availability through a page-level actor-keyed PublicBooking wrapper. The current server-evaluated exact selection gates new quote/confirmation. Grid/controls are inert during a pending/uncertain attempt, and central navigation protection warns before leaving. The sidebar is beside the visible grid on wide screens and follows it before the long page description at narrow widths. Existing selected interval summary supplies room bounds and service information; authoritative quote displays integer minor-unit money, paid duration and dates/timezone.
PublicPlace keeps its content mounted during background fetch and renders an independent recovery slot on error. Its existing error component was extracted without changing messages/access behavior to keep the file under300 lines. A hidden room404 can therefore hide ordinary public content while the same authorized actor retries their existing uncertain attempt. Standalone BookingPage similarly retains its form with cached context on refresh failures, disables new actions and keeps uncertain retry; actor/room key remains, timezone-only refetch no longer remounts the form.
Personal context query requires a resolved practitioner session. Actor/session disposition remounts the persistent state owner; late callbacks from the former component cannot navigate or expose its quote. No backend/domain/payload/rental policy changed.

Final verification using the same SSH/Docker RUN:
- make check — PASS (final composition, rules unchanged).
- make booking-confirmation-test — 8/8 integration groups PASS,46.55s: concurrency,retry,guards,blocks,storage,lifecycle,lifecycle-races,lifecycle-boundaries.
- make sh: node scripts/inline-booking-ui-probe.mjs — 9/9 real API/owned-DB Chromium groups PASS, JS0.
- Earlier independent login6/6 and state5/5 PASS as documented above.
- git diff --check — PASS.
Evidence .cache/ui-modernization/m3e-inline/results.json,location-wide.png,location-narrow.png; .cache/ui-modernization/m3e-full/{composition-check.log,confirmation-eight-groups.log}. Screenshots viewed directly from the local host: readable sidebar1440 and below-grid900 layout, controls visible before long details; device timezone America/Los_Angeles differs from room Europe/Moscow. Native200% zoom is not claimed by this package; final G7 owns the combined accessibility matrix.
Full UI checks: guestlogin exactUTC selection then personal quote; location/sidebar placement; server1001rub/120min×15min=125.13rub;23–01 overnight dates; resolved new selection removes old quote; changed price shows previous/new server sums and requires explicit consent; occupied interval retains context and refreshes busy grid; actual successful confirmation with lost HTTP response plus room hidden404 retries identical request/attempt once; pending freezes grid/double-confirm; standalone booking context404 retains recovery. Actual owned resources are cleaned finally, not production/demo data.

Probe corrections and limitations:
- Wide/narrow layout initially compared the full intrinsic table height, including rows clipped inside the620px scroll viewport. It now compares the visible semantic calendar region, without loosening placement requirements.
- URL history can commit before React's visible selection; the new-intent check waits for the semantic quote removal, with no arbitrary delay. The product also hides the prior quote while the new current availability is unknown.
- PublicPlace polling is30s and global focus refetch is disabled. The hidden-page test waits up to40s for the actual404; runtime polling was not changed. Coordinator explicitly approved continuation after three distinct probe failures.
- An accidental direct invocation of the historical default booking-confirmation-probe smoke group failed its old upgrade row assertion because current rows include cancellation:null. This unrelated historical test was not changed. The required named booking-confirmation-test eight-group suite passed.
- Existing pg fixture concurrent-query deprecation warning remains; no dependency/database changes made.
Final scope complete for M3e. No production deployment/restart or shared database changes. Only local dependency environment overlays remain uncommitted.

## Transient session verification recovery
Coordinator review found that tying the persistent component key to session.isSuccess discarded an uncertain attempt when a background session read returned500 despite retaining the same authenticated identity. Follow-up manifest6: booking/ui/PublicBooking.tsx; booking/model/use-public-booking.ts; both public page components; existing inline UI cases; this report.
The persistent key now follows actual cached actor ID/role only. Verification is separate: unresolved/error verification disables personal context reads and hides private booking UI, while preserving the attempt in its same-actor component. An explicit status explains the retained attempt and offers retry of the existing session query. Successful booking navigation also waits for verification. Actual401/logout/actor-role replacement still disposes the former component and its asynchronous callbacks.
Targeted real API Chromium case A22-auth-refresh-error-keeps-attempt-private-until-reverified PASS, JS0: actual server booking followed by lost reply; session500; private panel absent and session retry shown; session200; exact identical confirmation request/attempt retried with one booking total. Final make check PASS; no rules relaxed. First lint noted complexity12, the readiness predicate was extracted without behavior changes.
Evidence .cache/ui-modernization/m3e-inline/auth-recovery-results.json and .cache/ui-modernization/m3e-full/auth-recovery-check.log. The prior full9-run output is preserved as full-results.json from its captured successful tool output, because the targeted runner subsequently overwrote results.json; this provenance is explicit in that artifact.
