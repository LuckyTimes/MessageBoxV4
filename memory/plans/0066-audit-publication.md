# 0066. Publish technical-audit fixes to GitHub

- Status: In progress
- Owner: project owner
- Created: 2026-11-09
- Authority: explicit owner request to commit/GitHub according to prog and verify memory/status.
- Execution: autonomous, requested subagents gpt-6-astra/ultra.

## Goal
Publish reviewed fixes0064 and acceptance/coordinator workflow0065 with related memory to origin on the existing branch, preserving unrelated dirty work.

## Constraints
All work direct SSH taskstree-local, cd /home/vladimir/Documents/TakeRoom; shell /bin/sh login=false; runtime Docker/make. No Playbook/Superpowers, no force push/reset/revert or branch switching, no secrets/generated binaries. One index writer at a time, read-only reviewers do not mutate Git. Do not publish unrelated baseline changes merely because a file is dirty. Any required source dependency closure must be named and justified before staging. Existing staged set was empty. No deployment. Preserve old STOP3 limits.

## P1 — prepare publication (publication_prepare)
- Scope: exact files/hunks from technical-audit report, task-based acceptance, prog/AGENTS and publication/status records; dependencies only with written reason.
- Read baseline .cache/technical-audit-20261109/baseline-status.txt/baseline.diff.
- Inspect current diff and HEAD/reference dependencies; produce .cache/publication-0066/selection.md and candidate list/patch.
- Prefer staging exact audit hunks in mixed files; lock generated only through pnpm if different candidate dependency graph requires it.
- Identify pre-existing native frontend dependencies and untracked research parent separately; do not blindly stage all.
- Done when candidate coherent, no secret/artifact leakage, exact selection reviewed; source tree untouched except necessary task memory.

## P2 — independent review (publication_review)
- Read-only review of candidate selection/diff and trace dependency closure, preserve unrelated changes.
- Scope only .cache/publication-0066/review.md for written result.
- Done when no blocking publication issues; honest validation boundary recorded.

## P3 — check, commit and push (coordinator)
- Run fresh make check and diff --cached --check for selected final state; validate candidate itself where needed (dirty-tree pass is not clean-tree proof).
- Conventional commits, one logical unit per commit. Include relevant memory/status without deleting unrelated history.
- Fetch/read remote state; ordinary push current branch; verify remote SHA equals published commit.
- Update status with factual selection/check/publication record; do not claim deployment.

## Progress
- [x] Verified host/cwd/instructions; owner publication authorization.
- [x] P1 selection prepared.
- [ ] P2 reviewed.
- [ ] P3 checked, committed, pushed, remote verified.

## Outcome
Pending.

## Publication boundary
Full accepted native-design closure is a separate prerequisite commit; audit follows. Research T21/T22 corrections remain local with the independent untracked research parent, not published as a broken standalone generator. Unrelated API/sharp/CityPicker/Docker/old-plan overlays are excluded. Current status history on disk remains intact; published status selects only related entries. Exact candidate gets its own generated lock and dependencies, with no main-tree dependency mutation.
