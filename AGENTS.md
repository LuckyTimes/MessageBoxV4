# AGENTS.md

Entry point for every AI agent (Codex, Claude Code, Cursor, others). Read fully. Keep this file under 150 lines.

## 1. Session start (mandatory, in this order)

0. **First run:** if `memory/project.md` says `Brief status: EMPTY` or `DRAFT`, run
   `templates/prompts/project-onboarding.md` and do nothing else until the brief is `APPROVED`.
1. Read `memory/status.md` — current state, active plan, next step.
2. Read `memory/project.md` — goal, hypothesis, scope, non-goals.
3. Read ONLY the rule files relevant to the task (see section 4). Do not read all of `rules/`.
4. If the task belongs to an active plan, read that plan in `memory/plans/`.
5. If you are about to make an architectural choice, check `memory/decisions/` first.

Do not scan the whole repository. Open files by explicit path. Use `grep`/`rg` to locate symbols.

## 2. Hard rules (never violate)

- **Do exactly what was asked.** Every changed line must trace to the request.
  No drive-by refactors, renames, reformatting, comment edits, or "improvements".
- **Unrelated problems:** list them under "Noticed, not fixed" in your report. Do not fix them.
- **No new dependencies, new packages, new config files, or public API changes** without explicit approval.
- **No speculative code:** no unused abstractions, options, flags, fallbacks, or "future-proofing".
- **Tests:** do not write tests unless the task asks for them or it is a bug fix (one regression test).
  See `rules/testing.md`.
- **Everything runs in Docker.** Never run `node`, `pnpm`, `npm`, `npx`, `tsc` on the host.
  Use `make <target>` (see section 5). If a target is missing, ask.
- **Never** run `git reset --hard`, `git checkout -- .`, `git restore .`, `git clean`, `git push --force`,
  or revert files you did not modify. Never commit unless asked.
- **Never** edit `pnpm-lock.yaml` by hand. Never edit generated SQL migrations by hand.
- **Never** weaken lint/type rules (`eslint-disable`, `@ts-ignore`, `any`, `as unknown as`) to make checks pass.
  If unavoidable, stop and ask.
- **Unknown library API → verify first.** Your training data is older than the installed versions.
  Read types in `node_modules/<pkg>/**/*.d.ts` or the docs URL from `rules/versions.md`. Never guess.
- **Stop and ask** when: requirements are ambiguous, the change touches more than ~5 files that were not
  named in the task, a check fails 3 times in a row, or a rule here conflicts with the request.

## 3. Task protocol

1. **Understand** — restate the goal in one sentence. If ambiguous, ask before editing.
2. **Plan** — for anything larger than one file: list the files you will change and why. Wait for approval
   if the task says "plan first" or is marked as a plan milestone.
3. **Implement** — smallest diff that satisfies the goal. Follow existing patterns in neighbouring files.
4. **Verify** — run only the targeted checks:
   `make check` (lint + typecheck) is the default "done" gate. Run tests only per `rules/testing.md`.
5. **Record** — update memory (section 6) if a decision, status, or lesson changed.
6. **Report** — use the format in section 7. Nothing else.

## 4. Rule index (read on demand)

| Task touches                         | Read                        |
|--------------------------------------|-----------------------------|
| Any code                             | `rules/code-quality.md`     |
| Folder layout, modules, boundaries   | `rules/architecture.md`     |
| `apps/api/**` (NestJS)               | `rules/backend.md`          |
| `apps/web/**` (React)                | `rules/frontend.md`         |
| `packages/contracts/**`, HTTP API    | `rules/contracts.md`        |
| DB schema, queries, migrations       | `rules/database.md`         |
| Tests                                | `rules/testing.md`          |
| Dockerfile, compose, cache, tunnel   | `rules/docker.md`           |
| Commits, branches                    | `rules/git.md`              |
| Auth, secrets, input, CORS           | `rules/security.md`         |
| Adding/upgrading a dependency        | `rules/versions.md`         |
| How to work, plan, hand off          | `rules/workflow.md`         |

Code templates for new modules/features live in `templates/` (see `templates/README.md`).

## 5. Commands (Docker only)

```
make help             # list all targets
make install          # pnpm install inside the tools container
make check            # lint + typecheck (default done-gate)
make lint | lint-fix | format
make typecheck
make test F=<path>    # targeted test file/pattern; full suite only when asked
make up | down | logs | ps
make tunnel           # public demo URL via Cloudflare quick tunnel
make db-generate      # generate migration from schema changes
make db-migrate       # apply migrations
make sh               # shell inside tools container
```

Shared dependency cache (`infra/cache`) must be running: `make cache-up` (once per machine).

## 6. Memory (project brain)

| File                         | Purpose                                   | Update when                         |
|------------------------------|-------------------------------------------|-------------------------------------|
| `memory/status.md`           | Current state + next step (handoff)       | End of every session/milestone      |
| `memory/project.md`          | Goal, hypothesis, scope, non-goals        | Only when the user changes scope    |
| `memory/decisions/NNNN-*.md` | ADRs: why we chose X                      | Any architectural/stack decision    |
| `memory/plans/NNNN-*.md`     | ExecPlans with milestones and progress    | During plan execution               |
| `memory/lessons.md`          | Mistakes that happened twice → rules      | After a repeated mistake            |
| `memory/glossary.md`         | Domain terms ↔ code names                 | New domain concept appears          |

Memory rules: append facts, not prose. Max 1 screen per status entry. Never store secrets.
Never delete history in `decisions/` — supersede with a new ADR.

## 7. Report format (final message)

```
Done: <one sentence>
Changed: <file list, one line each with a 3-7 word reason>
Verified: <exact commands run> → <result>
Memory: <files updated or "none">
Noticed, not fixed: <list or "none">
Questions: <list or "none">
```

No summaries of the code you wrote. No suggestions of next features unless asked.
