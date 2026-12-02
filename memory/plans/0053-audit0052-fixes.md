# 0053. Audit0052 corrections

- Status: Done
- Owner: project owner
- Execution: autonomous, explicitly authorized 2026-11-03; coordinator accepts each diff and make check.
- Source: http://192.168.56.102:21452/_audit/technical-handoff.md

## Goal
Correct RT-01, RT-02, SRC-01, SRC-02 and SRC-03 while preserving approved business rules.

## Scope
Five separate specifications and implementations, each assigned to its own executor. Each specification must contain Goal, exact Scope, Constraints and Done when before a different executor implements it. Coordinator owns this plan and memory/status.md. Evidence: .cache/handoff0053/. Existing dirty diff saved in baseline.patch.

## Constraints
All project work through direct SSH taskstree-local, cd /home/vladimir/Documents/TakeRoom; shell /bin/sh, no Bash. Tooling only Docker through make -C prog. Follow project/prog instructions; no Playbook. Preserve unrelated dirty work. No new dependencies, public API changes, DB reset, migration, commit or push. No unrelated photos/backlog work. One regression per bug; no full suite. Shared files implemented sequentially where needed. No silent production deployment claim.

## Milestones and acceptance
- RT-01: shown duration on first selection; preserve two-click/drag semantics; targeted regression and make check.
- RT-02: deliver MapLibre worker in built assets, recover map error state; targeted regression/build and make check.
- SRC-01: return to selected time without replacing selection; targeted regression and make check.
- SRC-02: accessible field errors for audited editors, preserve drafts/domain rules; targeted regression and make check.
- SRC-03: safe contact actions using existing component; targeted regression and make check.

## Progress
- [x] RT-01 specification / separate implementation / coordinator acceptance — diff, check, regression and fresh browser PASS
- [x] RT-02 specification / separate implementation / coordinator acceptance — diff, check, regression and production worker PASS
- [x] SRC-01 specification / separate implementation / coordinator acceptance — diff, check, regression and browser PASS
- [x] SRC-02 specification / separate implementation / coordinator acceptance — diff, check, regression and component browser PASS
- [x] SRC-03 specification / separate implementation / coordinator acceptance — diff, check and component regression PASS

## Decisions
- User explicitly requested autonomous execution across all tasks, superseding ordinary one-milestone stop.
- Implementation begins only after coordinator checks the task specification.
