# 0066 — Complete contextual TakeRoom mockups V3

- Status: In progress
- Owner request: «сделай все макеты страниц, чтобы я увидел изменения комплексно а не только их отдельно от контекста. ... разрешал добавлять функции ... расширить контекст ... airbnb»
- All assignments: gpt-6-astra / ultra, explicitly requested and current AGENTS§8.
- Execution: one autonomous milestone, complete coherent clickable prototype.

## Goal
Deliver all current page families in one navigable desktop/mobile TakeRoom prototype, including public, practitioner, owner, admin, auth and system states, plus coherent new Airbnb-informed capabilities shown in their complete journeys.

## Scope
New version artifacts/airbnb-full-v3-2026-11-09/ with prototype and supporting report. Preserve V2, current dev, API/DB, existing dirty work. No new dependencies or package/config edits. No commits. Broader product proposals expressly authorized for mockups; do not constrain design to old backlog, but identify proposals in coverage/report. Forest identity retained, meaningful Russian demo content, no dummy dead buttons. Agents may edit only their assigned paths. Coordinator edits plan/tasks/interfaces/memory and reviews; source implementation/corrections delegated.

## Constraints / environment
Every project action direct SSH taskstree-local, cwd /home/vladimir/Documents/TakeRoom, verified host vladimir-CompName. shell=/bin/sh, login=false, no Bash. No project files or execution on VM. Node/browser via existing Docker and make -C prog sh, explicit tools entrypoint to avoid bootstrap install:
make -C prog sh RUN='docker compose run --rm --no-deps --entrypoint /bin/sh tools -c "node --input-type=module"'
Use heredoc stdin within single quoted SSH remote command. Read current AGENTS on local. Playbook excluded, Superpowers not invoked.

## Tasks — written before dispatch

### T01 — page inventory and contextual product specification
- Assignee: v3_inventory; Status: In progress.
- Goal: inventory actual router + historic40 route patterns; mapping each to V3 with user journeys and coherent new capabilities.
- Exact files: artifacts/airbnb-full-v3-2026-11-09/coverage.md and concept.md.
- Read-only sources: apps/web/src/app router, memory/project.md, old routes.json, V2 modules; official Airbnb reference where needed.
- Done when: no existing route family omitted, mandatory page/modal states explicit, proposed functions in complete context, concise contract to other agents.

### T02 — foundation, public integration and preview
- Assignee: v3_foundation; Status: In progress.
- Goal: clone V2 as V3, integrate extension modules and global navigation into a coherent site; auth/home/system pages, complete route catalog, run preview.
- Exact files: new prototype/{index.html,app.js,data.js,views.js,booking.js,secondary.js,styles.css,assets/*,foundation.js,workspace.css}; new server.mjs, README.md; routes catalog integration.
- Do not edit other agent modules. Copy V2 unchanged first; public scenario refinements allowed only in V3.
- Done when: stable module contract, home→search→room→booking→workspace journeys, all extension pages routable and accessible through natural nav; role context and links preserved; 404/access/auth states; server on21479; no missing imports.
- Integrates T03–T06, announces source freeze for QA.

### T03 — complete owner workspace
- Assignee: v3_owner; Status: In progress.
- Exact files: new prototype/owner.js and owner.css.
- Goal: owner overview, holding edit, location list/detail/create/edit, rooms detail/create/edit, rental terms, weekly/date-exception schedules, multiroom/day calendar, applications/history, publication/readiness/media; meaningful actions and linkage.
- Done when: all owner route families mapped, edits persist within prototype session, draft→publish→public journey coherent, calendars/actions and confirmation states meaningful; responsive and same design system.

### T04 — complete practitioner workspace
- Assignee: v3_practitioner; Status: In progress.
- Exact files: new prototype/practitioner.js and practitioner.css.
- Goal: account overview/profile/edit/services/schedule/calendar/bookings/details/associations/history/account settings; connect existing public search and booking to private timeline.
- Done when: all practitioner route families mapped, coherent sample data and functional edits, applications and booking continuation, no disconnected duplicate context.

### T05 — complete admin workspace
- Assignee: v3_admin; Status: In progress.
- Exact files: new prototype/admin.js and admin.css.
- Goal: admin overview/accounts/list/create/edit/lifecycle; activities/services/equipment catalogs; admin practitioner/holding/location/room oversight and bookings/associations context.
- Done when: all admin route families mapped, filters/dialogs/form validation and visible state changes, admin context retained when navigating managed objects, responsive accessible tables/cards.

### T06 — coherent expanded capabilities
- Assignee: v3_expansion; Status: In progress.
- Exact files: new prototype/expansion.js and expansion.css.
- Goal: Airbnb-informed useful expansion: map/list synchronized search, collections/shared shortlist, contextual messages, notification center, help/support; optional booking-repeat request or service appointment request if designed through both sides. Prioritize useful complete flows over feature count.
- Done when: every new feature reachable from related core page, has populated content, actionable success/empty/error states where applicable, no real outbound messaging/payments; references and proposed status recorded in concept.

### T07 — independent completeness and browser acceptance
- Assignee: v3_qa; Status: Criteria preparation; browser acceptance after assembly.
- Exact files: new acceptance.md, coverage review; evidence .cache/airbnb-full-v3-20261109/qa/.
- Goal: compare all actual routes with V3 registry; inspect every page desktop/mobile and cross-role journeys, check links/actions/overflow/images/JS/focus.
- Done when: missing pages or isolated/dead contexts fixed via authors, final source fingerprints recorded, new capabilities exercised in context. Targeted checks not full project test suite. Coordinator runs make check once.

## Shared module contract
See memory/plans/0066-v3-interfaces.md (fixed before implementation assignment).
Routes use hash #name/id. Existing V2 routes preserved in V3.
Each extension exports pages object (key route name -> {title,role,render(ctx)}), actions object and forms object.
ctx: {state,id,go,render,toast,openDialog,closeDialog}. Helpers imported from ./data.js; no module imports app.js.
Each module owns only its own namespaced state slice and unique action/form prefixes.
All UI initialized with substantial demo content and fresh V3 local storage namespace.
No production calls or real credentials.

## Progress
- [x] Current instructions/environment verified.
- [ ] T01 inventory and design coverage accepted.
- [ ] T02–T06 assembled coherent complete prototype.
- [ ] T07 independent acceptance; gaps fixed.
- [ ] Delivery links/coverage/memory final.

## Acceptance boundaries
All actual current page families, not every possible database record. Each family has a concrete demo route. Shared owner/admin editors may reuse components but expose role-specific entry/context. New scope is prototype-only, expressly allowed; API/DB implementation is a separate future task, not falsely claimed.

### T08 — independent cross-role journey acceptance
- Assignee: v3_inventory after T01; Status: Waiting for assembled V3.
- Exact files: artifacts/airbnb-full-v3-2026-11-09/journeys.md; evidence .cache/airbnb-full-v3-20261109/journeys/.
- Goal: independently execute the six required cross-module journeys from interfaces; same objects and updated states must be visible across pages and role switches.
- Constraints: read-only app source; author fixes only through assigned modules; Docker/SSH rules unchanged. This agent wrote inventory/docs, not prototype code.
- Done when: explicit demo actions and observed state transitions recorded for each journey, no disconnected duplicate fixtures, source fingerprints fixed or targeted recheck after relevant corrections. Share results with T07.
