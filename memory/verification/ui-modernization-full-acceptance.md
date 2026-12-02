# Plan0046 — full integration acceptance

Status: integrated application acceptance on source 445d8ecfa186a2813617b852b5694ff52c95070e. G7, exact A04 fixture, and focused tests passed. Production demo remains on the older image.

## Scope and independence

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom, project operations via direct SSH and Docker make only. Fixture resources are owned by the run and cleaned by existing fixture code. The new frontend/API are exercised in isolation; the shared production demo remains on its older deployed image. No deployment, shared DB reset or new dependency.

M1b contacts were implemented by this acceptance agent; the coordinator independently reviewed parser, link safety, copy/fallback and accessibility, and the final integration check separately exercises the resulting code. This is not a fully independent author review of those contact changes. Other package implementations were authored by other agents. Phase1 acceptance is historical and remains in ui-modernization-acceptance.md.

## Source and gates

Application source: `445d8ecfa186a2813617b852b5694ff52c95070e`, branch feat/ui0046-full-m6b. Tracked application files match this commit. The three acceptance files are new; copied pnpm lock/workspace files and node_modules links are environment-only overlays and are not part of the commit. Main later received documentation-only checkpoint 8438582; it is not the tested application source. Coordinator checked that from phase1 67df3c1 to 445d8ec there are no domain, migration, lock or dependency manifest diffs.

Every command below was run from TakeRoom root via `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && …'`, with shell /bin/sh and login=false. No host Node was used. The following RUN selects the existing tools container at the isolated worktree:

```sh
RUN='docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m6b-full tools'
make -C prog RUN="$RUN" check
make -C prog RUN="$RUN" build
make -C prog RUN="$RUN" storybook-build
make -C prog RUN="$RUN" test F=apps/api/src/modules/rentals/domain/rental-terms.spec.ts
make -C prog RUN="$RUN" sh
# In the tools shell:
node scripts/booking-confirmation-probe.mjs retry
node scripts/public-availability-probe.mjs
node scripts/inline-booking-ui-probe.mjs
node scripts/ui-modernization-a30-probe.mjs
SOURCE_SHA=445d8ecfa186a2813617b852b5694ff52c95070e node scripts/ui-modernization-full-acceptance-probe.mjs
# Back in the SSH command at TakeRoom root:
git -C prog/.cache/ui-modernization/worktrees/m6b-full diff --check
```

- G7 check, build and Storybook build: PASS; logs `.cache/ui-modernization/final-g7/{check,build,storybook}.log`.
- Frozen-clock rental terms: 87/87 PASS, including 12:14→12:15 and 30-day midnight boundary. Retry API: 8/8 PASS including actual 1001 RUB/120 min ×15 min=125.13 RUB and owned DB cleanup. Availability API: 13/13 PASS including hidden rooms, guest/practitioner/admin privacy, real service beyond viewport and owned cleanup; 43-day sample: 16,512 evaluations, one bulk read, 1,519,987 bytes, 1,311 ms, effective 4-room page. One local sample, not a load guarantee. Exact outputs `.cache/ui-modernization/final-g7/{rental-terms,api-tests}.log`, `.cache/m29/retry-7f509e0b-75fe-44fa-ac3d-f4262788c3f6/results.json`, `.cache/m3a-full/probe-dbcf34d3-f2de-43ad-8fec-872889061be6/{results,performance}.json`.
- Integrated inline real API/browser: 10/10 PASS, zero page errors; guest login selection, 23–01 and 125.13, changed-price consent, conflict refresh, lost response/hidden room and same-attempt retry, pending freeze, standalone recovery, session500→200 private recovery. Evidence `.cache/ui-modernization/m3e-inline/results.json` and `.cache/ui-modernization/final-g7/inline.log`.
- Actual built app and isolated real API/owned DB route sweep: 86/86 observations (43 role cases, 39 route patterns at 1440×1000 and1280×900), four-role404, owner403/guest private redirect, three real logins, 12 inspected public response privacy checks, 12 CSS200% focus/overflow samples and JavaScript errors0. Evidence `.cache/ui-modernization/full-acceptance-577479b4-ec95-404e-85bc-004cfab3ee9d/results.json` and `.cache/ui-modernization/final-g7/routes.log`. The route sweep is read-only render coverage, not 86 complete workflows. Its city provider and map rendering use fixture doubles and are not evidence of live provider recovery.
- A30 exact final-source browser/API race: PASS; two real availability responses for distinct dates completed in reverse order (the stale A response was actually delivered after B), while the current date and grid remained B. A separately delayed real quote locked calendar input until completion; after the 90-minute selection changed, the old quote disappeared and a new quote matched. Zero page errors and owned cleanup. Evidence .cache/ui-modernization/a30-138783b1-e021-4873-b142-f8128568853b/results.json; script scripts/ui-modernization-a30-probe.mjs.
- A04 exact final-source API/grid fixture: PASS, 3 visible rooms and one hidden; API asserted all three visible IDs and absent hidden ID, browser asserted third room header and hidden header absent, and visual screenshot review confirmed all three headers. Rerun 86/86, 15 privacy responses, JS0; evidence .cache/ui-modernization/full-acceptance-23b83bec-c0f8-4f18-8180-b784a669d3b0/results.json, guest 1280 location screenshot in that directory, .cache/ui-modernization/final-g7/routes-a04.log.
- Before: phase1 real deployed UI `prog/.cache/ui-modernization/final/before/`, 43 observations of the deployed UI before phase1 acceptance, with deployed source SHA not independently verified, as described in [phase1 report](ui-modernization-acceptance.md). After: final isolated build screenshots in the above evidence directory. Visually inspected before guest catalog, after guest location calendar including three distinct room headers and after admin accounts. Fixtures/data and viewport differ; this is not a pixel-identical A/B comparison. Actual page booking sidebar screenshots were inspected in M3e. No claim of full pixel review.
- CSS zoom is not native browser zoom; responsive/keyboard results do not certify native zoom. Mobile is outside original desktop acceptance.
- Preparatory route attempt on 37a0e66 had four timing assertions before asynchronous 404/403/redirect rendering; fixed by waiting for the actual result. Preparatory rerun and final route run passed. No product failure was reclassified.
- Fixture databases/maps are created for the run and cleanup ran through existing ownership checks/finally; no production deploy/restart, shared database reset or dependency install. Existing PostgreSQL client.query deprecation and Storybook/Vite large-chunk warnings remain unchanged. Local evidence paths are relative to the M6b worktree except the explicitly prefixed phase1 path.

## Evidence references and source identification

Package identifiers below name the commit containing the corresponding implementation/report in the combined history; where a report describes checks on an implementation plus uncommitted test changes, it does not claim a pristine checkout at that commit.

- M2a [context](ui-modernization-m2a-full.md) 6f04ecd87bc726561d7279e535c7ab8585b36346; M2b [city](ui-modernization-m2b-full.md) c9d5a9628d166ab502b22f75ca5a2c4e5c9ac53a.
- M3a [actual API](ui-modernization-m3a-full.md) 7ec5a1f9ed4dfceba65a710a2edf8b2134c7660a; M3b [grid](ui-modernization-m3b-full.md) f2af55f; M3c [location](ui-modernization-m3c-full.md) dacdf3c; M3d [room](ui-modernization-m3d-full.md) 0760202eea3f944aa06436275af833709f15914d.
- M3e [booking](ui-modernization-m3e-full.md) 89eccb114f3b07624e1b1bc31afa637bebb5c3e8 plus session recovery 445d8ecfa186a2813617b852b5694ff52c95070e; independently rerun on final source above.
- M4a [refresh](ui-modernization-m4a-full.md) a5fddb0725d7059959a141285158ce455e19ad1c; M4b [time states](ui-modernization-m4b-full.md) 45b2a660ddbd6c1442e84542548df923ff6234b0.
- M5a [place editors/readiness](ui-modernization-m5a-full.md) 92d15eaf19dbaa57a35b98be2e25602050fb69fe; M5b [practitioner editors](ui-modernization-m5b-full.md) 81c4c1851d172418e7dfbe566427582b9dce8895; M6a [admin](ui-modernization-m6a-full.md) c1dc3b0b4aa29cee93b68ae062eb9f6e3266936f.
- M1b [contacts](ui-modernization-m1b-full.md) 37a0e666ea12ee1a7f3e513a53bb1ecf0dd48850; coordinator independent review separately recorded above.

## Original scenarios

Each row identifies its supporting evidence. Fresh integrated/API tests are explicitly identified; other bounded package checks are historical, on the implementation/report commits above. The availability API/domain probe files, M3d draft/selection files, and M6a search files have no relevant changes between their listed source commits and final 445d8ec. Package reports retain full commands and limitations.

| ID | Evidence and disposition |
|---|---|
| A01 | Phase1 real-role404/403; M3a hidden resources and privacy; final four-role route sweep. |
| A02 | M2a catalog/context browser and M2b canonical reload/Back/newtab; final integration sweep. |
| A03 | M2b real provider HTTP503 and repaired actual HTTP200, then retry/input preservation in browser; fixture is not evidence of provider recovery. |
| A04 | Fresh final-source 3-visible/1-hidden API, grid check and screenshot inspection PASS; M3a/M3c supplemental. |
| A05 | M2a context and M3c/d real API navigation/zone; integration flow after M3e. |
| A06 | M3d real API room default week, day/month, month→day. |
| A07 | M3b selection gesture browser and M3d real room keyboard/overnight; fresh final inline flow passed. |
| A08 | M3b grid gesture and M3c real API cross-room rejection. |
| A09 | M3a actual API occupancy and M3d real room availability; no free-by-default. |
| A10 | M3a/M3d actual booking and service occupancy; real API. |
| A11 | M3a/M3d actual service tail and zero-service boundary. |
| A12 | M3a duration boundaries, M3d min45/max90; M1b null max copy. |
| A13 | M3a past/horizon and M3d horizon rejection; fresh 87-test frozen-clock suite covers exact 12:14 and day30 midnight. |
| A14 | M3a/M3d real overnight interval and timezone; fresh final inline quote and 23–01 flow PASS. |
| A15 | M3a/M3d date exception actual API. |
| A16 | M3c/M3d America/Los_Angeles client vs Europe/Moscow location; M4b practitioner calendar zone. |
| A17 | M3a/M3d real practitioner personal conflict, privacy; M4b practitioner calendar. |
| A18 | M3a anonymous privacy and M3e login-return owned API/browser. |
| A19 | M3a private guards/roles; M3e login-return owner/admin; final role sweep. |
| A20 | Existing authoritative quote calculations and M3e inline flow; fresh retry real API/DB and inline browser confirm 1001/120→125.13. |
| A21 | M3e actual old/new price consent and stale input handling; fresh integrated calendar/quote checks passed. |
| A22 | M3a original confirmation integration concurrency/retry, M3e real lost-response same-attempt recovery even after slot removal; session HTTP500→200 same-attempt recovery and fresh final inline run passed. |
| A23 | M4a real successful mutation + active query invalidation including uncertain response recovery; fresh integrated hidden-page remount/same-attempt recovery passed. |
| A24 | M4b time-boundary UI and existing cancellation real API. |
| A25 | M5a/b actual editor dirty/success/failure and shared guard; no autosave. |
| A26 | M5a readiness real parent/account reasons and authorized links. |
| A27 | M6a real backend global paginated search and browser editor/filter/roles. |
| A28 | Package keyboard/focus and CSS 200% checks plus final role sweep. CSS zoom is not native browser zoom. |
| A29 | M3a fail-closed and M3c/d real error/retry/unknown states; fresh session HTTP500→200 recovery passed. |
| A30 | Fresh real API/browser reverse-date responses B→A PASS: B grid retained after A delivered. Delayed quote freezes selection, then new 90-minute selection clears old quote and recalculates. Historical M3d rapid edits/Back/Forward also passed. |
| A31 | M3a actual API servicing outside viewport and M3d tail checks; do not infer availability from visual cells. |

## Limits

No production deployment or live-demo refresh is claimed. Provider repair is supported by real pre/post HTTP evidence in M2b; fixture-based runs here do not re-establish upstream availability. CSS zoom is not native zoom. Scoped historical checks remain differentiated from fresh final-source integration tests above.
