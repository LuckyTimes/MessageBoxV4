# 0065. Task-based acceptance of technical-audit fixes

- Status: Done
- Owner: project owner
- Created: 2026-11-09
- Execution: autonomous within this acceptance; owner appoints root coordinator and requests tasks before subagent implementation.
- Prior implementation: 0064-technical-audit.md, already complete. These new cards do not rewrite that history.

## Goal
Formalize all 19 audit fixes as explicit tasks, delegate verification of current implementation, correct only demonstrated gaps under written tasks, and accept with evidence.

## Scope and constraints
Task registry: 0065-tasks/tasks.md (19 prior fixes + T20 lint reconciliation + newly confirmed T21/T22); independent results: acceptance-api.md, acceptance-frontend.md, acceptance-platform.md. Persistent owner workflow in prog/AGENTS.md; status and this plan.
All work SSH taskstree-local, cd /home/vladimir/Documents/TakeRoom, shell /bin/sh/login=false; Node/tools only Docker make -C prog. Preserve dirty work and other simultaneous tasks. No commit/deploy/dependency mutation, no broad new audit, no speculative rewrites.
Historical STOP3 reconnect diagnostic remains stopped; new tasks do not reset counters or authorize retry.
Root writes tasks/coordinating docs; subagents perform source corrections only after concrete finding, written scope and assignment. All subagents gpt-6-astra/ultra.
No redundant full tests/builds if source and evidence already suffice; run focused checks for gaps. Shared final make check once.

## Milestones
### M1. Tasks and delegated acceptance
- Write all task descriptions before assignment.
- Three independent owners review API/data, frontend, and catalogs/tooling.
- Each result records exact source paths, existing/fresh evidence, status and limitations.
### M2. Fix demonstrated gaps and close
- Owner must report gap before source edit; coordinator updates task and assignee.
- Small batches <=10 source files; preserve one regression per bug, max3 correction attempts.
- Done when all confirmed audit issues accepted, make -C prog check PASS and git -C prog diff --check PASS; remaining verification limitations explicit.

## Progress
- [x] M1 task registry and owner workflow written.
- [x] Delegated acceptance complete.
- [x] Any demonstrated gaps corrected.
- [x] M2 final gate/status complete.

## Discoveries
- Current status has a concurrent mockup-audit entry reporting two test lint failures, whereas completed technical audit has later passing evidence. T20 reconciles actual current files; do not erase either historical result.
- Two historical plans share0064 number; all references here include exact filenames.

## Outcome
22 task cards Accepted. Three requested Astra/ultra subagents independently accepted prior19 fixes and reconciled T20. Subagent performed new T21/T22 after written assignment (only explicit browser globals and unused pure helper removal in research generator). Final make -C prog check PASS (check-final-2.log); targeted lints, inline Chromium, node --check and hash-stability PASS. All38 prior audit source files unchanged; no deployment/commit/dependency changes. Owner coordinator workflow persists in prog/AGENTS.md§8. Historic reconnect STOP3 retained, no retry. Evidence in0065-tasks/acceptance-{api,frontend,platform}.md and .cache/task-acceptance-0065/.

- Fresh gate: TypeScript PASS; exactly2 lint no-undef errors in concurrent research Playwright callback. T21 written and assigned before edit; one-line explicit globalThis access only, no research regeneration/lint exclusions. API/frontend T20 targeted lints PASS.

- After common gate PASS, concurrent research revision introduced unused sourceLink. T22 written before assignment; only removal of pure unused declaration authorized; no rollback of parallel work.
