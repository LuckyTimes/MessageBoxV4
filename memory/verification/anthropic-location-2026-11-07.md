# Anthropic location page — dev verification, 2026-11-07

Host: vladimir-CompName, SSH taskstree-local.
Workspace: /home/vladimir/Documents/TakeRoom; repository: prog.
Reference: Anthropic round4, port 21470, public location, guest/place=0/resource=0.
Dev: https://licensed-downloadable-observe-swap.trycloudflare.com/public/locations/859d88b2-ad29-4b4c-943b-66151317e12f?tweaks=untouched

Implemented the location-page layout, calendar/slots, sticky reservation panel, gallery,
editorial/facts, equipment, room cards with thumbnails, contacts/map and labelled example review.
Known demo locations receive supplementary presentation data; no database migration was needed.
Tweaks starts collapsed and can be reopened. ADR0059 records browser-only saved flags.

Verification:
- make -C prog check: PASS (TypeScript and ESLint).
- Docker web production build: PASS; only web recreated, healthy.
- 1440px: main left edge112px, left column842px, sidebar330px at x998;
  availability/sidebar starts y376.19px vs reference376px.
- Real API slots, duration change, next-month horizon empty state, previous month,
  second room selection and guest login continuation: PASS.
- Gallery next/Escape, equipment dialog, share link, local saved flag persistence,
  tweaks open/close: PASS; no pageerror.
- 390px: no horizontal overflow; reservation before gallery.
- All ten added fixture location pages and gallery images: PASS.
- Practitioner: real login/session, selected slot, price calculation and enabled
  confirmation button: PASS. No booking was created.
- Final public HTTPS browser: page, real availability, room thumbnails and mobile overflow PASS.

The local HTTP browser harness forwards the configured HTTPS Origin and real session cookie
where applicable. It does not mock API responses or alter application security.
The final public HTTPS guest check uses the real external origin without this harness.

Material differences from the static audit are intentional business/data boundaries:
real dates/slots, actual rooms and saved map/contacts, guest price hidden until login,
real price quote through the existing booking workflow, explicitly labelled illustration/review
fixtures. No claim of a zero-pixel screenshot diff or identical mock data.

Evidence: .cache/anthropic-location-20261107/
check.log, build.log, verification.json, practitioner.log, public.log,
reference.png, top.png, final-desktop.png, dev-full.png, mobile.png,
final-rooms.png, final-mobile-rooms.png.
Rollback image: takeroom-web:before-location-parity-20261107.
No commit created; unrelated working-tree changes preserved.
