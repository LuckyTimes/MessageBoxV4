# 0049. M41a — public practitioner search
- Status: Accepted within the owner's full M41a/guest-city instruction, 2026-11-02.
- References: plan0038, ADR0011/0012/0024/0034/0036/0048; SRCH-01/04/05.

Search is POST /api/v1/public/practitioners/search with strict JSON contracts.
A selected visible location supplies city/timezone and approved account IDs; otherwise
a signed public city token supplies the city. Client timezones are never authoritative.
Public city lookup POST /api/v1/public/geography/cities/search has a separate signed
audience/TTL30min and shares M15 provider/global budget and a public budget key.
Private actor tokens and guards remain; public tokens cannot authorize mutations.

Practitioners owns a batch read of its published profiles, offerings and informational
schedules, creation order ASC/id ASC, and pure selection/instant overlap logic.
Operations composes minimal account-state and catalog batch facts through facades,
reuses M34 visibility evaluation, and paginates after all filters.
No foreign-schema joins, booking occupancy reads, schema migrations or dependencies.
The safe response reuses PublicPractitionerResponse, with distinct intersections in
the search-city offset and the search city/zone in the envelope.
M41b UI, rental search and media are separate.
