# V3 module contract
Base: /home/vladimir/Documents/TakeRoom/prog/artifacts/airbnb-full-v3-2026-11-09/prototype.
All page modules export:
```js
export const pages = {
 'owner-spaces': {title:'Мои площадки',role:'owner',render(ctx){return '<section>...</section>';}}
};
export const actions = {'own-save': (button,ctx)=>{ /* mutate state.owner only; ctx.render(true); ctx.toast(...) */ }};
export const forms = {'own-location-form': (form,ctx)=>{ /* FormData(form), validate, save */ }};
```
ctx = {state,id,go(target),render(keepScroll=false),toast(message),openDialog(title,body,footer='',wide=false),closeDialog()}.
Hash #name/id sets ctx.id = decoded string after first slash. Unrecognized => designed notfound. Global app owns document click/submit/change listeners, passes current ctx. Form handlers dispatched by getAttribute('id'), never form.id (named input clobbering).
Optional export changes = {'own-field': (element,ctx)=>...}, app dispatches on change by element.dataset.change. Optional inputs same on input by data-input.
Core helpers from ./data.js: state, rooms, locations, practitioners, icon(name,size), button(label,action,cls='btn',extra=''), esc, money, time, duration, dateLabel, locationFor.
Existing rooms r1–r6, locations garden/line/north, practitioners anna/ivan; use same objects rather than inventing disconnected copies. Extension state: state.owner, state.practitioner, state.admin, state.expansion (initialize lazily with ??=). Core state.role values guest/master/owner/admin. Keep existing state.bookings/saved/compare coherent.
Namespace own-/pr-/adm-/ex-/site- for routes/actions/forms/CSS. Routes admin/owner/practitioner top-level entry names should be owner-home/pr-home/admin-home. Do not mutate another module's slice without explicit contract. For cross-context features use established state.bookings and shared objects; never silently reinitialize on each render.
Global app renders role-aware shell/sidebar/bottom-nav plus main inner content. Modules return only inner HTML and rely on shared .btn, .primary, .notice, .badge, .content-page, .field-grid, .summary-box etc. Prefix added styles to prevent collisions. CSS files linked by index foundation.
For route catalog all page descriptors should also carry optional group (public/owner/practitioner/admin/new/system), description and isNew. Foundation compiles registry and visible page index.
No false affordances: every visible button must navigate, mutate meaningful prototype state or show relevant full detail/action dialog. Readiness and validation states essential.
All demonstration actions stay in browser; mark global demo, no real account/password capture. Shell review role switch clearly identified.

## Required cross-module journeys
These are acceptance paths, not isolated screens:
1. Public discovery → list/map → concrete room → demo login preserving room/time → booking → practitioner booking detail → contextual message → owner inbox with the same room/booking.
2. Practitioner profile/service edit → public practitioner page reflects changes → service appointment request → practitioner responds → requester sees the same request/status. Appointment request is a new concept, not a claim of instant availability.
3. Owner holding → new/edit location → room/equipment/tariff/schedule/media/readiness → publish → public listing/detail reflects edited data.
4. Practitioner requests location association → owner sees same application → approve/reject with history → practitioner sees status and related public link.
5. Admin account → managed profile/holding/location/room edit → return to admin context; catalog changes reflected in catalog list and relevant controls.
6. Save rooms → collection → compare identical time interval → share-preview/detail → return to room/booking.
All inter-page context persists within the same prototype session. Route catalog is a reviewer aid, not the only way to access a page.
