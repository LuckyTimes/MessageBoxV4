# Anthropic public and admin follow-up — 2026-11-07

Host: vladimir-CompName; project: /home/vladimir/Documents/TakeRoom; all work through SSH taskstree-local, Node/browser/check/build in project Docker.
Reference: artifacts/design-round4-2026-11-04/anthropic; audit http://192.168.56.102:21470/.
Dev: https://licensed-downloadable-observe-swap.trycloudflare.com.

## Delivered
- Public: home search, login, both catalogs, practitioner profile, holding and room use the chosen reference composition; real routes, filters, availability and contacts retained. Existing location parity retained. Public footer and demo-only media/editorial aligned.
- Admin: 220px sidebar and plain workspace, overview with real account/location/booking data and association links, full-width account table with ten-row pagination and dialogs, three catalog tables with search/visibility filter and create/rename dialogs.
- Admin practitioner editor has wide form/preview layout and anchors; holding lists real locations and paginated rooms; holding editor has section navigation. Shared administrative schedule, booking, association and security screens inherit the sidebar/shell.
- Account dialog draft switching regression fixed: the credentials editor closes while the discard confirmation is active; stay preserves draft; discard selects requested account.
- Web-only build/recreate healthy; API/DB/tunnel not restarted, no business-data mutations or commits.

## Validation
- make -C prog check: check4.log and final check5.log PASS (contracts/API/web TypeScript and ESLint).
- Compose web build + up --no-deps --no-build --pull never --force-recreate --wait: final build5.log PASS, web healthy.
- Via make -C prog sh: node .cache/anthropic-admin-20261107/capture.mjs: 11 admin routes × 1440/390 PASS, no page errors/overflow; schedule.mjs adds administrator schedule × two widths PASS.
- functional.mjs: 22 read-only checks PASS: ten-row account pagination, email filtering, credentials dialog real values, create-dialog draft persistence; all three catalog filters/empty states/edit values/required-name validation; profile data and anchors; actual holding rooms and calendar navigation.
- draft-regression.mjs: RED reproduced two open dialogs; GREEN after fix validates single confirmation, stay, discard without server mutation. First harness attempt incorrectly targeted hidden dialog button; selector corrected before valid RED.
- https.mjs: native browser HTTPS login as administrator, real accounts and equipment, guest home searches both directions and guest admin redirect PASS; no request interception; no page errors.
- Public capture.mjs: eight routes × 1440/390 PASS, no page errors/overflow. Captured after final public changes and before admin-only final refinement.
- Reviewed reference/admin screenshots and final service/profile/holding images; corrected full-width filters, compact rows and preview image sizing.
- Initial functional holding assertion ran before room query completed; explicit visible-room wait corrected; final run PASS.
- Prior admin check1/2/3 lint failures retained. Owner explicitly authorized continuation after STOP3; final checks PASS.

## Boundaries
- Visual composition follows audit; pixel identity is not claimed: API data replaces audit mock names, totals and events. Account API has no display-name/created-date fields; catalog API has no usage/updated timestamps. No invented values or new HTTP contracts.
- Audit-only upload, fake notifications, experience/age fields and undeveloped business actions were not introduced. Existing business rules and authorization preserved.
- CRUD writes/destructive lifecycle operations were not exercised against business data; real query/validation/dialog/guard and navigation paths verified.
- Logs/screenshots/scripts: .cache/anthropic-admin-20261107/ and .cache/anthropic-public-20261107/. Credentials remain only in existing ignored local credential files and are not copied to this report.
