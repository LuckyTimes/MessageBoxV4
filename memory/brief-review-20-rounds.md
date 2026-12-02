# TakeRoom brief review — 20 sequential rounds

- Agreed-brief SHA-256: bcf6e3f5362daf894d8aee8be65d060795f8863d94cf22d0828cc63d71d2ac21
- Scope: unresolved questions only; no code, plans, ADRs, dependencies or approved rules changed.
- Language: English, matching the brief.
- Discussion deferred until the owner asks.

## Round 01 — Baseline, scope and already answered questions

- Re-read/check: Full current brief, latest owner corrections, onboarding instructions, status and B001–B004; compared original three open questions with accepted rules.
- Findings: Retained original unknown business and version decisions. Excluded answered topics (RUB, approval not required to book, global practitioner schedule, full/partial availability rules). Review does not re-open approved rules or authorize implementation.
- Added: Q001, Q002, Q003, Q004; revised: none; removed: none.
- Remaining questions: 4. Input SHA-256: ef28b460282a0a1d274c92c88542b441d6133167a0ebada4d3520efa5d6b4782; output SHA-256: 4f0acdce8edb1d0e01588469fb41a11b5dcb76417640fbe8b8bc53da09375c3d.

## Round 02 — Accounts, administrator authority and login lifecycle

- Re-read/check: Re-read account/admin rules against publication, one-role-per-email and no-email/no-recovery constraints; reviewed Q001–Q004 for overlap.
- Findings: Manual creation and one business role are settled, but administrator identity and initial credential lifecycle are not. No suggestion to introduce self-registration, email delivery or user password recovery.
- Added: Q005, Q006, Q007, Q008, Q009; revised: none; removed: none.
- Remaining questions: 9. Input SHA-256: 4f0acdce8edb1d0e01588469fb41a11b5dcb76417640fbe8b8bc53da09375c3d; output SHA-256: 32f7f8ecc8813a26234360347c189e60e5a6a25fd9d62002a27dcf32b148b500.

## Round 03 — Blocking, closure, visibility and preserved bookings

- Re-read/check: Re-read owner/practitioner blocking, ordinary closure, unblocking and historical booking access together with Q005–Q009.
- Findings: The decisions to preserve owner bookings and cancel blocked-practitioner bookings are accepted. Missing consequences concern access and public association visibility, not whether to reverse those decisions.
- Added: Q010, Q011, Q012, Q013, Q014; revised: none; removed: none.
- Remaining questions: 14. Input SHA-256: 32f7f8ecc8813a26234360347c189e60e5a6a25fd9d62002a27dcf32b148b500; output SHA-256: cfab7c3585d7e05a84d7a56cea1c7d537683e5622b47e92b4053c582c74a1132.

## Round 04 — Slot geometry and schedule editing

- Re-read/check: Re-read multiples-of-15 slot/base durations, minimum-duration multiples, midnight splitting and full replacement date exceptions; checked against Q013–Q014.
- Findings: Exception replacement and cross-midnight bookings are settled. Grid origin for intervals that do not divide an hour and the consequences of editing incompatible schedule settings remain undefined.
- Added: Q015, Q016, Q017, Q018; revised: none; removed: none.
- Remaining questions: 18. Input SHA-256: cfab7c3585d7e05a84d7a56cea1c7d537683e5622b47e92b4053c582c74a1132; output SHA-256: 7f6103824df36c949de66869697668945bf122194ba39fb9cc74041b50049982.

## Round 05 — Time zones, date boundaries and booking horizons

- Re-read/check: Re-read location/city/profile time zones, owner-editable defaults, per-room lead time/horizon and preserved bookings; cross-checked Q015–Q018.
- Findings: Accepted display time zones are not reopened. Time-zone edits and horizon boundaries can change booking validity even when existing bookings are promised to remain intact.
- Added: Q019, Q020, Q021, Q022; revised: none; removed: none.
- Remaining questions: 22. Input SHA-256: 7f6103824df36c949de66869697668945bf122194ba39fb9cc74041b50049982; output SHA-256: 15bd1f85bc7b0e2fd66e581c9a22ade85bb9370edf68ce40d729170b14d3c1f6.

## Round 06 — Servicing intervals interacting with existing occupancy

- Re-read/check: Re-read unpaid servicing, setting snapshots, cancellation removal, closing-time exception and room exclusivity; compared against Q015–Q020.
- Findings: No question repeats whether servicing is charged or blocks the practitioner. Examined insertions before already confirmed bookings and the visible/manual treatment of automatic servicing.
- Added: Q023, Q024, Q025; revised: none; removed: none.
- Remaining questions: 25. Input SHA-256: 15bd1f85bc7b0e2fd66e581c9a22ade85bb9370edf68ce40d729170b14d3c1f6; output SHA-256: 3831b9e6a67407be6470ad4f475854488d6dfde55089ae21f1b8f36afa01eba2.

## Round 07 — Booking transitions, retries and historical evidence

- Re-read/check: Re-read concurrent confirmation, request retry, immutable booking terms, manual cancellation comments and administrator exceptions; revisited Q010/Q025.
- Findings: Idempotent retry and price reconfirmation are already agreed, so technical mechanisms are left to implementation. Remaining questions concern what users see after later state changes and which historical facts survive edits.
- Added: Q026, Q027, Q028, Q029; revised: none; removed: none.
- Remaining questions: 29. Input SHA-256: 3831b9e6a67407be6470ad4f475854488d6dfde55089ae21f1b8f36afa01eba2; output SHA-256: 1e1e2997e73409ce5f30a202efb308394eb4015d82e41b7c1591ddd149d83f58.

## Round 08 — Manual blocks, ordinary closure and reversibility

- Re-read/check: Re-read single-room manual blocking, overlap permission, owner-only comments, edit/remove rights and closure/reopening; compared Q010–Q014/Q024/Q029.
- Findings: Editing/removing blocks and preserving bookings are settled. The unresolved distinctions are between rental constraints and manual constraints, overlapping block records, and nested location/room visibility.
- Added: Q030, Q031, Q032; revised: none; removed: none.
- Remaining questions: 32. Input SHA-256: 1e1e2997e73409ce5f30a202efb308394eb4015d82e41b7c1591ddd149d83f58; output SHA-256: fb282f6e237683660ce02e2cf192cf3e49fc131fd3394ce9e3b59040e4d29bfa.

## Round 09 — Search entity boundaries and combined filters

- Re-read/check: Re-read separate location/practitioner catalogs, room search, profile-city matching, approved-location filters, one-hour default and partial informational overlap; compared Q021 and answered AND semantics.
- Findings: All-equipment/all-services matching, minimum-duration exclusion and partial practitioner overlap remain fixed. New cases arise when city and location filters disagree or no concrete time is supplied.
- Added: Q033, Q034, Q035; revised: none; removed: none.
- Remaining questions: 35. Input SHA-256: fb282f6e237683660ce02e2cf192cf3e49fc131fd3394ce9e3b59040e4d29bfa; output SHA-256: a65ab721a64e5044b9bc0ba838a68b1e5c207112942526e5ce678594731b3bd1.

## Round 10 — Shared catalogs, service offerings and inactive entries

- Re-read/check: Re-read administrator-only catalogs, rename propagation, deactivation/reactivation, multiple activities, global services and informational service pricing; cross-checked Q007/Q013/Q018.
- Findings: No need to revisit catalog ownership or whether services are chosen during room booking. Reviewed inactive entries in public search and service identity across several activities.
- Added: Q036, Q037, Q038; revised: none; removed: none.
- Remaining questions: 38. Input SHA-256: a65ab721a64e5044b9bc0ba838a68b1e5c207112942526e5ce678594731b3bd1; output SHA-256: 51607a3b40c09b32740d734a30d9cf725b916f6cfe5c8b98ac396b315dd4c9d2.

## Round 11 — Independent practitioner schedule versus actual bookings

- Re-read/check: Re-read the entire practitioner schedule/profile flow and accumulated questions, especially Q021/Q022/Q033/Q038; checked superseded per-location schedule rules.
- Findings: No new question justified in this pass. The general schedule is already independent of all rooms/locations and real bookings, uses 15-minute increments and date replacements, allows partial search overlap, and is unchanged when location links end. Rejected reintroducing per-location schedules, subtracting booked hours, and making service duration restrict room bookings.
- Added: none; revised: Q022; removed: none.
- Remaining questions: 38. Input SHA-256: 51607a3b40c09b32740d734a30d9cf725b916f6cfe5c8b98ac396b315dd4c9d2; output SHA-256: 99ef8aa95f56f24d73628854327c543e7a2cf533595b45919d22131b06fb6f83.

## Round 12 — Location-association state transitions

- Re-read/check: Re-read apply/approve/reject/withdraw/revoke/leave/reapply rules and compare them with blocking and closure questions Q011/Q012.
- Findings: Immediate reapplication after revocation and no duplicate pending application are accepted. Remaining gaps are applications made while already approved or while either party's page/location is unavailable.
- Added: Q039, Q040, Q041; revised: none; removed: none.
- Remaining questions: 41. Input SHA-256: 99ef8aa95f56f24d73628854327c543e7a2cf533595b45919d22131b06fb6f83; output SHA-256: a2e72701ff298deaeef4510da56e5ec2024dca8e4271b91b693cdd65d680efc0.

## Round 13 — Calendar presentation and publication content

- Re-read/check: Re-read FullCalendar choice, single-location owner view, combined practitioner calendar, public self-publication and photo/certificate fields; compared Q013/Q027.
- Findings: Kept presentation decisions separate from settled booking semantics. Mobile app remains excluded; responsive web behavior is a distinct unanswered acceptance target. No library/plugin is installed or selected by this review.
- Added: Q042, Q043, Q044, Q045; revised: none; removed: none.
- Remaining questions: 45. Input SHA-256: a2e72701ff298deaeef4510da56e5ec2024dca8e4271b91b693cdd65d680efc0; output SHA-256: cbf2a9dad1b1b71ab915d439cd569cf47c80c24ff84f12a577b9dd8cd925378d.

## Round 14 — Geography, map data and external-service boundaries

- Re-read/check: Re-read selected city, location address/map point, automatic time-zone default, owner override and 2GIS selection; cross-checked Q019/Q021/Q033/Q035.
- Findings: 2GIS and address-derived defaults remain fixed. The unanswered part is who supplies launch geography and integration access, not a proposal to change map providers. External product capabilities and pricing are not assumed.
- Added: Q046, Q047, Q048; revised: none; removed: none.
- Remaining questions: 48. Input SHA-256: cbf2a9dad1b1b71ab915d439cd569cf47c80c24ff84f12a577b9dd8cd925378d; output SHA-256: 580ae632b77371b2773ee7bf576ad0888d229433eff85a0a4f9dc3720c5c7d3c.

## Round 15 — Deferred backlog and first-demo boundaries

- Re-read/check: Re-read B001–B004 and all 48 accumulated questions against non-goals, public demo access and unknown version boundaries.
- Findings: Future domains, bulk blocking, payment holds and advanced sorting remain deferred. No question in this group expands the present scope; preserved the original future-payment question Q004 rather than duplicating it.
- Added: Q049, Q050, Q051, Q052; revised: Q009; removed: none.
- Remaining questions: 52. Input SHA-256: 580ae632b77371b2773ee7bf576ad0888d229433eff85a0a4f9dc3720c5c7d3c; output SHA-256: 0c44ffe507da253f611eb275d45ce3b74a9f2ea2410eb93603c11114bfc0b414.

## Round 16 — Deduplication and answered-question audit

- Re-read/check: Re-read all 52 questions against latest accepted answers and earlier rounds, with special attention to Q011/Q012/Q013/Q014/Q040 and already answered publication behavior.
- Findings: Separated approved associations from pending-application treatment to remove overlap between Q012 and Q040. Narrowed Q013 so it does not ask again whether a room without hours is an unbookable draft. Kept Q014 because clearing hours after publication is a different state transition. No newly invented requirement or default was promoted to an answer.
- Added: none; revised: Q012, Q013, Q040; removed: none.
- Remaining questions: 52. Input SHA-256: 0c44ffe507da253f611eb275d45ce3b74a9f2ea2410eb93603c11114bfc0b414; output SHA-256: 40f093e18156c7b303527beb49e60a4211fcf5559461d243545924e09ac81421.

## Round 17 — Derive consequences before asking more questions

- Re-read/check: Re-read the 52-item list from round 16 against preserved settings, previous-visibility restoration, no-past bookings, servicing protection, exact retry behavior and date-exception rules.
- Findings: Removed six questions whose core answer follows from agreed rules or is an implementation consequence: restored approvals (Q012), deleting exceptions (Q017), servicing collision rejection (Q023), stale retry presentation mechanics (Q026), elapsed-time release (Q025), and preserving separately closed rooms on reopening (Q032). Retained only unresolved history presentation from Q025 within Q028. These are recorded as review conclusions, not changes to the agreed brief.
- Added: none; revised: Q015, Q028, Q040; removed: Q012, Q017, Q023, Q025, Q026, Q032.
- Remaining questions: 46. Input SHA-256: 40f093e18156c7b303527beb49e60a4211fcf5559461d243545924e09ac81421; output SHA-256: 930ccb62ea34ec6d3c120ee263efab7ba4799860bcc4ae4193be4175a49563c2.

## Round 18 — Cross-scenario replay and priority review

- Re-read/check: Replayed owner setup→publication→search→booking→cancellation→block/unblock and practitioner profile→association→search journeys; compared remaining questions with all B001–B004 exclusions.
- Findings: No additional feature gap warranted a new question. Reclassified integration budget as a version/specification issue, kept advanced sorting/payment/domain decisions deferred, and separated numeric room constraints from pricing validity. Reconfirmed that core permissions and booking invariants are unchanged.
- Added: none; revised: Q018, Q029, Q048; removed: none.
- Remaining questions: 46. Input SHA-256: 930ccb62ea34ec6d3c120ee263efab7ba4799860bcc4ae4193be4175a49563c2; output SHA-256: 7ea460c2f90fc842a9c87b40eac014860aad7b5f656ec65931172ca887bf9fc9.

## Round 19 — Final scope cleanup and question traceability

- Re-read/check: Re-read all retained groups from round 18, compared every question with original open questions and latest explicit owner answers, and checked overlaps across publication/application/demo topics.
- Findings: Merged duplicate association-history content Q039 into Q041; no need to ask a separate implementation question about duplicate approved links. Reduced Q002 to the genuinely unknown deadline and kept demo data/acceptance in Q052. Narrowed Q040 so it does not ask whether a blocked account can bypass disabled login. All original unknowns and B001–B004 remain traceable.
- Added: none; revised: Q002, Q040, Q041, Q052; removed: Q039.
- Remaining questions: 45. Input SHA-256: 7ea460c2f90fc842a9c87b40eac014860aad7b5f656ec65931172ca887bf9fc9; output SHA-256: 3a466f44d19aa18e0148f57465f55d7b8c898e60eafd1e250e5b36e58fc869ff.

## Round 20 — Final reread, consolidation and integrity verification

- Re-read/check: Re-read final 45-question register and the agreed brief; checked stable IDs, cross-references, original unknowns, deferral boundaries and consistency with all preceding round results.
- Findings: Final set contains only unresolved questions, grouped and prioritized. Seven candidates were removed/merged during reanalysis. Agreed brief content remains byte-for-byte unchanged before Open questions; DRAFT is preserved. Discussion must wait for the owner's explicit request. Verified 20 sequential rounds and continuous input/output hashes; no code or dependencies changed.
- Added: none; revised: none; removed: none.
- Remaining questions: 45. Input SHA-256: 3a466f44d19aa18e0148f57465f55d7b8c898e60eafd1e250e5b36e58fc869ff; output SHA-256: 1e5f4d291a2d477b20414a59305a3666f9ae4705b629f0d59cd1c968ca87ed7f.

## Original open questions (preserved)

- What measurable signal validates the idea, over what time frame, and when is the first demo due?
- What prepayment amount, payment hold and refund rules should apply when payments are introduced?
- How should the agreed scope be divided into versions and tasks after product questions are discussed?
