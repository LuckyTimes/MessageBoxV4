# CLAUDE.md

All project rules live in AGENTS.md (shared by every agent). They are imported here:

@AGENTS.md

## Claude Code specifics

- Session start: read `memory/status.md` and `memory/project.md` (they are not auto-imported, to save context).
- Use Plan Mode for any task touching more than one file; wait for approval before editing.
- Prefer `Grep`/`Glob` with explicit paths over broad exploration. Do not spawn subagents unless asked.
- Use `/compact` at natural milestone boundaries; before compacting, update `memory/status.md`.
- Do not create `CLAUDE.local.md`, custom commands, hooks, or settings files unless asked.
