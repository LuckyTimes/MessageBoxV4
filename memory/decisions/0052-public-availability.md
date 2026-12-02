# ADR0052 — public availability read adapter

- Status: Accepted by coordinator after owner's explicit approval on 2026-11-03.
- Scope: Plan0046 full completion. Business rules remain unchanged; necessary UI behavior and safe API extensions are authorized.
- Host/root: taskstree-local:/home/vladimir/Documents/TakeRoom. No new dependency, configuration, migration or persistence model.

## Decision

Add GET /api/v1/public/locations/:id/availability and GET /api/v1/public/rooms/:id/availability.
The authoritative Zod schemas live in packages/contracts/src/public-availability.ts.
Both queries require ISO-offset start/end aligned to fifteen minutes, positive range no wider than43 days, and durationMinutes15–1440 in fifteen-minute increments (default60).
Only the location query accepts offset(default0) and limit(default10,maximum20); the room query strictly rejects pagination.

Both responses carry resource/id,locationId/name,timezone,serverNow,normalized start/end,durationMinutes,context(public or practitioner),visible room data and paging.
Each room carries effective min/max,horizon,servicingMinutes,anonymous busy intervals and duration-specific start decisions.
Candidate starts belong to [start,end); their rental end may cross the displayed range. This permits overnight selection without inventing a one-day rule.
Each decision calls the existing RentalsFacade.evaluate with a single consistent now and bulk server facts inside one read unit of work.
RentalSearchFacade.read retains full occupancy, including previous servicing and future collisions after a candidate rental's end. Domain rental/availability policies are not edited.

Location responses use a stable visible-room order and an effective limit capped by floor(20000/candidateCount), never more than20 rooms. The returned limit is the effective cap, so clients advance offset correctly. The room endpoint returns offset0,limit1,total1.
No database call is made per candidate start. A location-scoped optional PlaceSearchFacade filter avoids scanning other locations.
The existing room publication evaluation is extracted without semantic changes for reuse with bulk facts.

## Privacy and failures

Only published effectively visible resources/rooms appear; nonexistent and hidden resources use PAGE_UNAVAILABLE/404.
No booking IDs, block IDs, actual occupancy kind, comments, renter identity or price is returned.
Busy intervals are clipped to the viewed range and merged across rental,servicing and manual blocks. Both room occupancy and manual-block reasons become busy.
Guest/owner/admin requests have public context; authorized practitioner requests include only their own conflict decision, never another practitioner's details. Existing private calendar guards remain unchanged.
No-store headers and actor/resource/range/duration query keys are required. A response is not a hold and does not authorize a booking; existing quote/confirm remain final.
Malformed requests return existing400 validation errors. Missing/inconsistent read facts fail safely; they never become an empty/free calendar. Unknown failures remain errors, not availability.
The response has no price; existing guarded quote supplies authoritative money and final consent.

## Verification

G1 make check per implementation package. G3 targeted original booking/search probes plus owned-fixture availability/privacy probes cover all roles,hidden rooms,servicing tails,overnight,minimum/maximum,exceptions,horizon,personal conflict and response caps.
Measure bounded request timing and payload size. No full-suite or demo database reset.
