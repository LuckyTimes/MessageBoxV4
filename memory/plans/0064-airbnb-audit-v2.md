# 0064. Airbnb principles audit and mockups V2

- Status: Done
- Owner: project owner
- Created: 2026-11-09
- Execution: autonomous within owner request; one milestone, mockups only.
- Agents: visual_audit, flow_audit, prototype — gpt-6-astra / ultra, as explicitly requested.

## Goal

Audit graphical fidelity and interaction principles against Airbnb, including mobile; create an independently viewable new mockup version with coherent missing functionality, visual treatment and Russian demonstration content.

## Scope and files

- artifacts/airbnb-audit-v2-2026-11-09/{visual-audit.md,flows-audit.md,audit.html,README.md,server.mjs}: findings, evidence and preview delivery.
- artifacts/airbnb-audit-v2-2026-11-09/prototype/{index.html,styles.css,data.js,views.js,booking.js,app.js,assets/*}: separate interactive responsive version; author may split cohesive responsibilities inside this directory.
- .cache/airbnb-audit-v2-20261109/: measured browser evidence, screenshots, logs.
- memory/plans/0064-airbnb-audit-v2.md and memory/status.md: task record.

## Constraints

All project actions via direct SSH taskstree-local, cwd /home/vladimir/Documents/TakeRoom; independently verified hostname vladimir-CompName. Node and browser work inside existing Docker through make. No VM project files. Current dev, prior mockups, API/DB and dirty baseline preserved. No dependency/config additions, commits or public deployment. Project excludes Playbook. Superpowers not invoked.
Keep native forest identity; borrow discovery and booking principles rather than Airbnb branding. Rental prices and reservation actions only practitioner scenario. Public practitioner services stay informational. Demo-only proposed features do not alter production scope/backlog.

## M1 — audit, design, independent acceptance

1. Inspect current dev and accepted historic mockups, desktop/mobile; substantiate comparisons with official current Airbnb sources.
2. Produce separate visual and functional findings and coherent screen/state plan.
3. Build V2: intent-led search; grouped locations and rooms; filters/empty recovery; detail/gallery; time/total/confirmation; price-conflict/occupied/success; saved and comparison; practitioner catalog/profile; booking management and owner day.
4. Serve locally with existing tools image at port21478. Verify responsive views, interaction chains and absence of JS errors.
5. Record limitations, proof and entry links in report and memory.

## Acceptance

- Reports distinguish observed findings, preserved business constraints, and mock-only proposals.
- Responsive 360/390/768/1440 layouts show useful first-screen content, nonoverlapping navigation/CTA and readable controls.
- Search/filter/save/compare, role switching, booking success/recovery/cancellation and master contacts work as prototype interactions.
- Photos local, populated example content, no fake verification/rating claims.
- Browser verification through make sh, make check default gate, git diff --check; do not invent production feature completion.

## Progress

- [x] Host/cwd/instructions and current scope verified.
- [x] Astra ultra audit and prototype agents launched with explicit SSH rules.
- [x] Findings and V2 complete.
- [x] Independent browser acceptance and preview available.
- [x] Report and memory finalized.

## Decisions / discoveries

- Current brief excludes Playbook. Applied project workflow directly; request is audit/prototype, not production implementation.
- Current forest design is intentional. Current desktop/mobile structural issues are independently measured rather than assessed by color similarity.
- Airbnb official fall2026 release includes comparison; use simple deterministic comparison appropriate for hourly rooms, no AI dependency.
- The existing production working tree is dirty; edits remain confined to this new artifact and memory.

## Outcome
V2 and illustrated audit available at http://192.168.56.102:21478/ and /audit. Independent acceptance: artifacts/airbnb-audit-v2-2026-11-09/acceptance.md. Source manifest: .cache/airbnb-audit-v2-20261109/release.sha256. Responsive36 views plus targeted interactions and manual screenshots; cancellation raw automated FAIL reconciled with preserved-state assertions and independent visual verification (uppercase label mismatch). General make check types pass, unrelated lint errors preserved. git diff --check passes. No production migration or commit.
