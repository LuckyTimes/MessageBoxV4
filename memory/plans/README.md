# Plans (ExecPlans)

A plan turns a feature into milestones an agent can execute one per session.
Template: `0000-template.md`. One active plan at a time — linked from `memory/status.md`.

Lifecycle: `Draft` (agent proposes) → `Approved` (human) → `In progress` → `Done` | `Abandoned`.

Rules:
- Self-contained: a new agent with no chat history can execute it.
- Milestone = ≤ ~10 files, one verifiable outcome, exact Done-when commands.
- The agent ticks Progress and fills Surprises/Decisions while working, not at the end.
- Scope changes → edit the plan first (human approves), then code.
