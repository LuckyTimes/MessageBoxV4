# 0059 — Public location page follows the selected Anthropic audit
2026-11-07. Accepted within the owner's explicit request to match Anthropic round4 on dev.

Reference: http://192.168.56.102:21470/?route=%2Fpublic%2Flocations%2F%3Aid&role=guest&place=0&resource=0
Source: artifacts/design-round4-2026-11-04/anthropic.

The location route uses the reference block order, widths, calendar, duration/slot controls,
sticky reservation card, gallery, editorial content, amenities, room links and contacts.
The room route retains its existing availability component. Public API, pricing permissions,
booking validation and recovery are unchanged. Real availability replaces mock intervals;
guest pricing stays hidden, and multiple rooms remain selectable below the calendar.

Missing editorial fields/photos and a review example are explicit fixtures restricted to
the thirteen known demo location IDs, not inferred properties of arbitrary locations.
Their labels distinguish illustrations and example reviews from actual photos/visits.
Existing API contacts and saved maps remain authoritative.

Save stores only a location's saved flag in browser localStorage under
takeroom.saved-location.<id>, with a visible browser-only confirmation and failure handling.
It does not introduce server favourites, user accounts, secrets or cross-device sync.
Share exposes the current link; photo/equipment/review buttons open accessible shared dialogs.

Tweaks starts collapsed so its sidebar does not change the selected design's viewport.
Its controls remain accessible through the reopen button.
