# 0033. OpenStreetMap для редактирования, Geoapify для сохранённой карты

- Status: Accepted by owner; provider switch verified, full M18/M19 acceptance incomplete.
- Date: 2026-11-02.
- Supersedes: provider/runtime portion of ADR0032 and OpenFreeMap selection in ADR0014.
- Authority: owner requested OpenStreetMap and approved the proposed OSM + Geoapify Static Maps combination.

## Decision
- Keep MapLibre in web; use https://tile.openstreetmap.org/{z}/{x}/{y}.png only for user-driven interactive editing. Preserve attribution, normal browser caching and referrer. No prefetch/offline/bulk downloads; browser acceptance mocks tiles.
- Save PNG through server-side https://maps.geoapify.com/v1/staticmap: osm-carto,800×450,zoom15,scale1,red marker. Store PNG and checksum; repeated reads/content-only saves do not call the provider.
- Reuse existing server-only Geoapify key and configured proxy; allow only api.geoapify.com:443 and maps.geoapify.com:443. No new account, payment or budget.
- Native HTTPS with fixed endpoint, no redirects,30s deadline,5MB limit,PNG signature/dimensions/chunk CRC checks. One in-flight request per process and minimum1s between starts; upstream credit limits still apply.
- Remove API MapLibre/Playwright/Chromium dependency; keep web MapLibre and tooling browser tests. Atomic save, signed selection, access/revision rules and stored PNG reference from ADR0032 remain.
- Public OSM tile infrastructure is not used to generate persistent screenshots.

## Evidence and limits
- Real Geoapify PNG:800×450,229566 bytes,250ms through project proxy; Russian labels, marker and attribution visually verified.
- Live editor API10/10, browser6/6, proxy guard2/2, make check PASS. Browser uses controlled OSM tile responses.
- Full M18/M19 lifecycle/orphan/restart/Storybook acceptance remains open. Runtime image rebuild blocked by missing offline @emnapi/runtime metadata in parallel media dependencies.
- Direct Geoapify timed out; configured project proxy succeeded. Shared free credit quota remains finite.

## Sources
- [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
- [OSM attribution](https://www.openstreetmap.org/copyright)
- [Geoapify Static Maps](https://apidocs.geoapify.com/docs/maps/static/)
