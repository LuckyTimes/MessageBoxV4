# 0048. Technical handoff fixes

- Status: Done
- Owner: project owner
- Created: 2026-11-03
- Execution: autonomous within the requested technical corrections; separately required deploy/API approvals remain gates.
- Source: http://192.168.56.102:21450/technical-handoff.md
- Snapshot: .cache/technical-handoff-fixes/technical-handoff.md
- Baseline: ee633f02768f57c65ab6e103c3a077e978c8bc5d; existing dirty changes preserved.

## Goal
Resolve the eleven D01–D06/S02–S06 observations, distinguishing runtime fixes, delivery of existing fixes, non-reproduction and unverified candidates.

## Constraints
Follow root/prog AGENTS and relevant rules. All work through SSH taskstree-local in /home/vladimir/Documents/TakeRoom; JS/tooling only existing Docker/make. No commits, dependencies, resets or changes to other work. Preserve demo DB and access. No photo implementation or B009. V01–V12 are evidence groups, not twelve additional defects. No API expansion without explicit approval.

## Milestones
### M1 — D01 build provenance and delivery
Scope: runtime inspection, existing Docker/build targets, .cache/technical-handoff-fixes, this plan, memory/status.md.
Identify images/revision and prepare consistent source/build manifest. Deploy only with owner's answer to the explicit deployment question. Verify real visible/hidden availability and room/location calendars. Record precise image IDs/source state; do not invent old image SHA.
Done when: version evidence saved and visible availability succeeds with hidden-resource privacy on the delivered build; otherwise explicitly blocked.

### M2 — D02–D06 delivery recheck
Scope: existing booking-context, AuthRoute/login, public-city, NotFoundPage/router, BookingForm; edit only a reproduced remaining fault.
Check search→room→book interval, history/reload, login return and role guards, canonical city restore/retry, Russian404, payment copy/quote. Existing source implementations must be reused.
Done when: per-card real browser evidence, targeted regression for any remaining fixed bug, make check.

### M3 — S02 duration entry
Scope: apps/web/src/features/public-availability/ui/AvailabilityControls.tsx, model/use-availability-context.ts if needed, one browser regression script.
Reproduce character entry; keep local draft until blur/Enter, validate15..1440 in15min steps, preserve selection/URL while editing.
Done when: keyboard90/120/45/empty/14 and history cases, request count evidence, make check.

### M4 — S03 list context
Scope: features/manage-bookings/ui/BookingList.tsx, features/associations/ui/AssociationList.tsx, their detail return links only if needed, one regression script.
Reproduce using owned fixtures, use established URL-offset pattern, retain context through Back/list-link/reload, validate invalid/out-of-range input.
Done when: targeted browser regression and make check; ownership/privacy unchanged.

### M5 — S04 association name reads
Scope: association list/query API and current contracts read-only initially, evidence/report.
Measure cold20-row waterfall and errors. Prepare concrete list-display-name contract proposal if fan-out confirmed; implementation requires explicit API approval per prog/AGENTS. No speculative speed claims.
Done when: measured before/after if approved, one list request for20 distinguishable rows and privacy proof, or explicit approval gate.

### M6 — S05 admin drafts
Scope: admin-accounts CreateAccountForm.tsx, EditCredentialsForm.tsx, AdminAccountsPage.tsx, existing shared navigation integration, one regression script.
Reproduce navigation/same-page record selection; protect nonsecret drafts using existing guard, clear after successful save, no password persistence.
Done when: Stay/Discard and owned save browser regression, make check.

### M7 — S06 accessible control behavior
Scope: targeted existing availability/admin/inline controls; no redesign.
Reproduce keyboard/focus/disabled/pending and native200% zoom. Correct only confirmed behavior defects using existing kit.
Done when: explicit evidence and limitations, make check for code changes. CSS zoom is not native zoom evidence.

## Progress
- [x] M1 — approved deployment complete; source manifest/baseline labels and exact images recorded; DB/tunnel unchanged.
- [x] M2 — D02–D06 final direct HTTPS PASS; original UI-generated city URL restores.
- [x] M3 — Duration keyboard draft regression PASS.
- [x] M4 — Both owned lists history/reload/return links and invalid offsets PASS.
- [x] M5 — Approved list display names;20 detail requests removed; role privacy PASS.
- [x] M6 — Create/edit draft loss reproduced and fixed; Stay/Discard/save PASS.
- [x] M7 — Native200%, admin keyboard, inline pending/disabled/double Enter PASS; no further defect reproduced.

## Discoveries
- 2026-11-03: Git repository is prog/, not the enclosing TakeRoom directory.
- 2026-11-03: rg absent on local; use grep for targeted searches.
- 2026-11-03: old web c0e56581fadcaee81ec98ea9d795b31f7d6408f006963e02a2090b47998cf582 and API f6b361999cb1f269a84c160e3d599ea7806ae5f5a3e57f1716949db3cac24a6f have no source revision labels.
- 2026-11-03: root explicitly excludes Playbook. Source already contains duration normalization described in S02; runtime reproduction pending.

## Outcome
Done. All11 cards have distinct results and evidence in memory/verification/0048-technical-handoff-fixes.md. D01–D06: delivery of existing fixes; S02–S05: reproduced and corrected; S06: no additional defect reproduced in targeted keyboard/native200% checks.
Owner approvals: deployment preserving DB/tunnel; locationName/practitionerName list API.
Final source gate make check/build PASS; targeted regressions PASS; direct public HTTPS D01–D06 PASS; JS0.
Runtime source: baseline ee633f0 plus working-tree manifest9a03573b… (not a clean commit). Web c244e410…; API66a5caa8….
Fresh city provider search separately observed504 GEOGRAPHY_TIMEOUT; canonical stored-city restore works. Provider recovery not claimed.
No commits/push, dependencies, reset, migrations, photo/B009. Existing dirty changes preserved.
Additional required scope: DiscardAccountDraft.tsx split keeps file/function limits; AdminAccountForms.stories.js gets required registry; Dockerfile provenance labels support D01.
Next: no remaining implementation from these11 cards. Fresh provider-search timeout remains an external integration observation; N01–N07 and B009 remain unscheduled.

## Owner-requested publication follow-up
Repeat check, direct public HTTPS D01–D06 and dashboard browser check PASS. Added missing0048 dashboard marker7/7; preserved53/111 graph. Existing local GitHub key works. Scoped commit8984b08 pushed to GitHub feat/ui-functional-reaudit-2026-11-03.

Publication complete: [8984b08](https://github.com/LuckyTimes/TakeRoom/commit/8984b08), branch feat/ui-functional-reaudit-2026-11-03. Dashboard and memory updated; unrelated dirty changes excluded.

## Handoff21451 reconciliation
Same technical sections3–7 as21450, no new technical cards.801 source-file hashes unchanged; current images healthy. Direct HTTPS D01–D06 repeated PASS; fresh provider search200 and UI-generated city URL reload/new tab PASS/JS0. Updated report/status/dashboard with reconciliation; no application changes required. Visual/photo recommendations are future scope.
