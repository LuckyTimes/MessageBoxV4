# RT-02 — worker delivery and map recovery

Host/cwd: vladimir-CompName, /home/vladimir/Documents/TakeRoom, verified through SSH. Implementer: /root/implement_rt02, separate from specification author.

## Changes

- PointMap imports installed MapLibre worker through Vite URL asset and calls setWorkerUrl before creating a map. No Vite/Docker/dependency change.
- Successful load of a new map clears prior error; errors in that map prevent that success reset, and subsequent errors remain visible.
- One browser-backed Vitest regression: tile error, successful new address, then another tile error. Controlled PNG responses; no business writes.
- Coordinator approved one existing probe locator repair: wait for the specific Локация сохранена status instead of any status.

## Verification

- make -C prog test F=apps/web/src/features/location-editor/ui/PointMap.spec.ts: PASS, exactly one test. First attempt used an invalid PNG fixture; corrected to canvas-generated PNG. See .cache/0053-rt02-map-worker/test2.log.
- Production build performed by existing make -C prog location-editor-browser; output .cache/m18/browser-b3b37df2-1871-405b-988a-6836aa6a32e9/web. First browser run: create/address/drag/real save with controlled map PASS, cleanup PASS; later content-save case stopped on obsolete ambiguous status locator, corrected with coordinator approval.
- Production worker requested by real Chromium Worker: maplibre-gl-worker-CMkqA50c.mjs, HTTP200, text/javascript, errors[]. PointMap-D4yRfbdj.js references this emitted file. Evidence .cache/0053-rt02-map-worker/worker-http.json; diagnostic run via make -C prog sh, existing Vite preview/Playwright. First diagnostic invocation corrected module resolution (Vite belongs to web workspace).
- make -C prog check first run blocked by concurrent SRC02 field-errors.ts TS1294; coordinator notified. Final check pending.
- git -C prog diff --check: PASS.

## Limits

Shared demo/deployed upstream unchanged; source and built runtime verification do not claim deployment. Existing shared data untouched. Owned probe resources cleaned. No dependencies/API/providers/security relaxation/commit/push.

## Acceptance

Coordinator diff acceptance pending. Stable-tree make check pending. Existing browser probe second run (.cache/m18/browser-bef82f59-4e84-4951-b568-a99c426d5b26/results.json): guest redirect, create/address/drag/save, reload/content-only save without provider, other-owner denial, cleanup PASS. Later save-failure test stopped on an unrelated ambiguous alert locator (two current form alerts); no full-probe PASS claimed. RT-02 save/map reuse acceptance passed with controlled providers.

Coordinator handoff: a second make check was already running before the coordinator requested deferral; it stopped on concurrent practitioner-schedule/ui/TimeIntervalsFields.tsx:53 missing id (check2.log), not RT-02. Coordinator owns final stable-tree make check and diff acceptance. No further retries by this executor.

## Coordinator final acceptance
2026-11-03: scoped diff and new files reviewed; final combined make -C prog check PASS, git diff --check PASS. Task accepted for source correction. Earlier pending coordinator/check notes are superseded by this entry. Runtime limitations remain as recorded. Full report: memory/verification/0053-audit0052-fixes.md. Shared demo not deployed.

## Delivery correction — nginx MIME
The publisher found that the actual nginx image serves emitted .mjs with application/octet-stream. Earlier Vite preview verification was accurate for Vite but insufficient for the delivery server. Coordinator approved apps/web/nginx.conf: nested .mjs asset location sets text/javascript, retains asset cache inheritance and explicit try_files $uri =404. JS/CSS and SPA/API locations are unchanged. Actual nginx syntax/runtime/MIME verification belongs to publisher after the single web-only rebuild/deploy. No new regression test or dependency/config file added.
