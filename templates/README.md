# templates/

Not built, not linted (ignored in `eslint.config.js`). Copy, then rename.

| Path                                   | Use                                                            |
|----------------------------------------|----------------------------------------------------------------|
| `scaffold/`                            | Empty skeleton (health endpoint only). Copied once by plan `0001-bootstrap`. |
| `patterns/backend-module/notes/`       | Reference bounded context: entity, value object, port, use cases, facade, Drizzle adapter, controller. |
| `patterns/backend-module/contracts/`   | Matching contract schemas for `packages/contracts/src/`.        |
| `patterns/frontend-feature/create-note/` | Reference feature: api → model (TanStack Query) → ui.         |
| `patterns/frontend-feature/notes-page/`| Reference page composing a feature.                            |
| `prompts/`                             | Prompt templates for the human to give agents. `project-onboarding.md` = first run. |

## New backend module (agent procedure)

1. `cp -r templates/patterns/backend-module/notes apps/api/src/modules/<name>`.
2. Rename files and identifiers `note/Note/notes/Notes` → your entity/module (keep suffixes).
3. Replace the domain fields with the real ones from `memory/glossary.md`. Delete what the task does not need
   (e.g. `rename()`, the facade if no other module calls it, the spec file).
4. Contracts → `packages/contracts/src/<name>.ts`, export from `index.ts`.
5. Register `<Name>Module` in `app.module.ts` via `#modules/<name>`.
6. `make db-generate name=add_<name>` → review SQL → `make db-migrate` → `make check`.

## New frontend feature

1. `cp -r templates/patterns/frontend-feature/create-note apps/web/src/features/<feature-name>`.
2. Rename; keep `index.ts` as the only export surface; add query keys to `shared/api/query-keys.ts`.
3. Use it from a page in `apps/web/src/pages/<page>/`.
