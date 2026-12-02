# Workflow

## 1. Unit of work

- One task = one goal = one session (thread). Do not mix unrelated tasks in one session.
- A task MUST have: Goal, Scope (files/dirs), Constraints, Done-when. If any is missing, ask.
- Anything bigger than ~1 hour of human work or touching more than one module → ExecPlan
  (`memory/plans/`, template `memory/plans/0000-template.md`).

## 2. Scope discipline

- MUST touch only files inside the stated scope. Need another file → say why, then proceed only if it is
  required for the goal (not "nice to have").
- MUST NOT: reformat untouched code, reorder imports in untouched files, rename for taste,
  "modernize" syntax, add comments/docs to code you did not change, upgrade dependencies.
- MUST NOT add: config options, feature flags, generic base classes, wrappers, helpers "for later".
  Rule of three: abstract only on the third real duplication.
- Optional improvements go to the report under "Noticed, not fixed".

## 3. Token economy (cost is a feature)

- Read `memory/status.md` first; it should tell you where to look. Do not explore blindly.
- Open files by path; use `rg <symbol> <dir>` before opening big files; read ranges, not whole files.
- Do not re-read files you already read in this session unless they changed.
- Do not print large outputs: pipe through `tail -n 50` / `head`, use `--quiet` flags.
- Run targeted checks (`make lint`/`make typecheck` already scope by workspace; tests by file).
- Do not run `make check` after every tiny edit; run it once after the change set, then fix.
- Do not run the full test suite, builds, or `docker compose up` unless the task needs it.
- Max 3 attempts to fix the same failing check. Then stop and report what you tried.
- Final report: the format from `AGENTS.md` §7. No restating of code.

## 4. Plans (ExecPlan)

- Plan file is the source of truth; chat is not. Keep it updated while working.
- Each milestone: independently verifiable, ≤ ~10 files changed, has exact Done-when commands.
- Execute ONE milestone per session. At the end: tick Progress, write Surprises/Decisions,
  update `memory/status.md`, stop.
- Never start the next milestone without the user's go-ahead unless the plan says "autonomous".

## 5. Decisions

- Any choice of library, pattern, folder convention, protocol, or data model that other code will depend on
  → ADR in `memory/decisions/` (template `0000-template.md`). Short: context, decision, consequences.
- If an ADR already covers it — follow it. To change it — propose a new ADR, do not silently deviate.

## 6. Handoff (end of session)

Update `memory/status.md`:
- what is done (1-3 lines), what is in progress, exact next step, open questions, known broken things.
The next agent must be able to continue by reading only `status.md` + the active plan.

## 7. Lessons

If the user corrects the same mistake twice → add a one-line rule to `memory/lessons.md`
(and propose moving it into `rules/` if general).

## 8. When unsure

Ask one precise question with options and your recommendation. Do not guess on: data model, public API shape,
dependency choice, deleting code, security-related behavior.
