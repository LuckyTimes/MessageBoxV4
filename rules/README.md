# rules/

Normative rules for agents and humans. "MUST/NEVER" = hard rule, "PREFER" = default unless an ADR says otherwise.

Read only the files relevant to the current task (index in `AGENTS.md` §4).

| File               | Scope                                                        |
|--------------------|--------------------------------------------------------------|
| `workflow.md`      | How a task/plan/session runs, token economy, handoff         |
| `architecture.md`  | Monorepo layout, modular monolith, boundaries, extraction    |
| `code-quality.md`  | TypeScript style, OOP/SOLID, naming, errors, comments        |
| `backend.md`       | NestJS: modules, layers, DI, validation, config, logging     |
| `frontend.md`      | React: layers, state, data fetching, components              |
| `contracts.md`     | Shared API contracts (Zod), HTTP conventions, versioning     |
| `database.md`      | PostgreSQL + Drizzle: schemas per module, migrations         |
| `testing.md`       | Minimal, on-demand testing policy                            |
| `docker.md`        | Docker-only workflow, images, caches, tunnel                 |
| `git.md`           | Commits and branches                                         |
| `security.md`      | Secrets, input, CORS, auth basics                            |
| `versions.md`      | Target versions, upgrade procedure, docs links               |

Changing a rule = new ADR in `memory/decisions/` + edit here in the same change.
