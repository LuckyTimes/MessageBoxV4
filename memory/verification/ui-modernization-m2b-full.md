# M2b full — city restoration and recovery

Host: vladimir-CompName. Project: /home/vladimir/Documents/TakeRoom. Branch: feat/ui0046-full-m2b.

## Transport diagnosis

Live city search returned HTTP 503 GEOGRAPHY_UNAVAILABLE. Geography proxy/egress containers were healthy but the egress depended on absent localhost SOCKS port 18086. An authenticated provider search from the host-network tools container returned HTTP 200; the existing API bridge direct-connect probe failed. No credentials were printed or changed.

Approved repair: retain the existing restricted CONNECT proxy and replace only its upstream SOCKS handshake with direct TCP 443. Preflight: make check passed; focused egress regression verifies exact allowlist, TLS byte passthrough, connection cap, timeout cleanup and capacity recovery. Runtime integration and live API verification are coordinated separately.

## Runtime repair result

Integrated transport commit d64dda6 (main e253fde). Only geography-egress was recreated. Before container 20921063b168 used image bd666b7d07b7; the tools:local tag had drifted and that old image was no longer available. Coordinator explicitly approved the already-existing current image 433c8e079f9b; final egress 17733d0ae488 is healthy with that pinned image. Read-only root, cap-drop ALL, no-new-privileges, host network, uid 1000:1000 and socket mode 0600 were preserved. API, DB, web, tunnel and geography-proxy IDs were unchanged.

Real API search: Moscow HTTP 200 (one city); Kazan HTTP 200 (two cities including the administrative city). Evidence on local: prog/.cache/ui-modernization/m2b-runtime-{before.txt,after.txt,final.json}. No credentials, APP_ORIGIN, DB or business rules changed.

## Canonical provider primitives (subpackage A)

ResolveCityRequest reuses GeographyCity provider ID bounds. Details lookup uses the existing HTTPS transport, timeout, body limit and abort handling. Decoder accepts canonical RU city metadata and valid IANA timezone; classification is deliberately deferred to the existing cities-only search, because real Kazan results include both populated_place.city and administrative.county_level. Parser regression covers re-encoded IDs, invalid country/timezone/envelope and both provider classifications. Details are never directly signed by the new use case.

## Additive resolve API (subpackage B)

GET /api/v1/public/geography/cities/resolve?cityId=... returns a fresh public CitySelection with Cache-Control no-store. Invalid query is 400; existing geography failures retain the existing 429/503 mapping. The route aborts on response close. Exact persisted canonical city lookup uses BusinessUnitOfWork and PlaceSearchFacade, without cross-schema joins or writes. Unknown IDs use authoritative details followed by existing cities-only search, requiring exact requested ID and resultType city before signing. Search and resolve share concurrency and public budget; each external call reserves separately and provider cooldown is retained.

Verified: API build; exact-ID/type/budget/cooldown regression; owned real API/DB canonical persisted lookup and token verification without provider call. Live Geoapify round trips through the actual new adapter/use case restored all three accepted IDs: Москва, городской округ Казань, Казань. No external calls exceeded the existing two-per-second limit; diagnostic calls were spaced at least 1100 ms.

Integration follow-up: public city providers are grouped in an explicit registration array to keep the combined operations module within its 300-line limit after parallel availability integration. No provider lifetime or behavior changes.

## Browser restoration (subpackage C)

Both public catalogs resolve canonical city metadata from cityId on reload, Back and a new tab. URL cityName/timezone are no longer trusted for display. Draft edits remain separate from the applied URL search, reset/history discard obsolete drafts, and abortable query keys isolate city changes. Tokens remain only in memory. Both applied and unsubmitted selections refresh after 20 minutes, with a 25-minute freshness cutoff below the server's 30-minute TTL. A failed refresh immediately stops treating cached data as usable and exposes explicit recovery. A successful refresh supplies the actual token used by practitioner search.

Final owned-browser probe: 8/8 PASS at .cache/m2b-full/ba47a990-6534-409a-8702-0ac2e9d6cb17/results.json (relative to the m2b-full worktree), screenshot restoration.png. Covers persisted canonical API/no provider; both catalogs reload, new tab, Back, forged metadata rejection, 503 retry preserving typed input; 20-minute clock-driven failed refresh, stale same-ID draft rejection, successful retry and the actual fresh cityToken in the subsequent search request; no URL token or local/session storage. Owned fixture API/DB/maps were closed/cleaned by the existing fixture. Current historical practitioner UI assertion was updated from manual reselection to successful restoration.

Verification: make check PASS, API build PASS, canonical parser/use-case regression PASS, restricted-egress regression PASS, real provider restoration for Moscow and both Kazan IDs PASS, final real API city searches HTTP 200. No business rules or production seed data changed.

Noticed: existing pg client emits a deprecation warning during fixture setup; it does not fail the probe and was not changed in this UI/API task. Uncommitted pnpm lock/workspace files in the isolated worktree are environment overlays only and are intentionally excluded from commits.
