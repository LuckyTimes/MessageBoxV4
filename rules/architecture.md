# Architecture

Target: **modular monolith** in a **pnpm monorepo**, where every backend module and the frontend can later be
extracted into an independent service/repository with minimal changes.

## 1. Repository layout

```
.
├── AGENTS.md, CLAUDE.md        # agent entry points
├── memory/                     # project brain: status, plans, ADRs, lessons
├── rules/                      # normative rules (this folder)
├── templates/                  # scaffolds and code patterns (not built, not linted)
├── apps/
│   ├── api/                    # NestJS HTTP API (deployable unit)
│   └── web/                    # React SPA (deployable unit)
├── packages/
│   └── contracts/              # shared API contracts: Zod schemas + inferred types. ONLY shared code.
├── infra/
│   └── cache/                  # machine-wide npm + Docker Hub pull-through caches (separate compose project)
├── docker/                     # shared Dockerfiles (tools image)
├── compose.yaml                # local stack: db, api, web, tools, tunnel
├── Makefile                    # the ONLY entry point for commands
└── package.json, pnpm-workspace.yaml, tsconfig.base.json, eslint.config.js, prettier.config.js
```

Rules:
- `apps/*` MUST NOT import from each other. Ever.
- `apps/*` MAY import only `packages/contracts` (as `@app/contracts`) from the workspace.
- New workspace packages require an ADR. Default answer: put code inside the app that uses it.
- No "utils"/"common"/"helpers" packages. Shared code that is not a contract is duplicated until proven otherwise.

## 2. Coupling contract between web and api

- They communicate ONLY over HTTP JSON at `/api/v1/...`, described by schemas in `@app/contracts`.
- `web` reads the API base URL from `VITE_API_URL` (default `/api`). Splitting to another domain = env change + CORS.
- No shared runtime state, no shared DB access, no shared session store assumptions in code.
- Splitting repositories later: publish `@app/contracts` to the local registry (Verdaccio) or a private registry;
  both apps keep importing the same package name.

## 3. Backend: modular monolith

```
apps/api/src/
├── main.ts                     # bootstrap only
├── app.module.ts               # composition root: imports platform + feature modules
├── platform/                   # technical infrastructure shared by modules (config, db, http, logging)
├── shared/                     # tiny shared kernel: base Entity, DomainError, ValueObject. No business logic.
└── modules/
    └── <module>/               # one bounded context (e.g. notes, billing, users)
        ├── index.ts            # PUBLIC API of the module (Nest module class + facade/port). Nothing else.
        ├── <module>.module.ts  # Nest module: wires ports to adapters
        ├── domain/             # entities, value objects, domain errors, repository ports (abstract classes)
        ├── application/        # use cases (one class per use case), facade for other modules
        ├── infrastructure/     # adapters: Drizzle repositories, tables, external API clients
        └── presentation/       # HTTP controllers, request/response mapping
```

Dependency direction (enforced by ESLint `no-restricted-imports`, see `eslint.config.js`):

```
presentation → application → domain ← infrastructure
```

- `domain` imports nothing from frameworks (`@nestjs/*`, `drizzle-orm`, `pg`, `zod`, `@app/contracts`).
- `application` depends on domain ports, never on infrastructure classes.
- `infrastructure` implements domain ports.
- `presentation` maps contracts ↔ application inputs/outputs. Never touches infrastructure.
- Max one sub-folder level inside a layer (e.g. `infrastructure/persistence/`).

### Cross-module communication

- Import another module ONLY via its public API: `import { NotesFacade } from '#modules/notes'`.
- Deep imports (`#modules/notes/domain/...`, `../../notes/...`) are forbidden by lint.
- Synchronous need → inject the other module's **facade** (abstract class exported from its `index.ts`).
- "Something happened" → publish a domain event via the in-process event bus (ADR required when first used).
- NEVER read or join another module's tables. Each module owns its DB schema (`rules/database.md`).

### Extraction to a microservice (why the rules above exist)

1. Copy `modules/<x>` into a new NestJS app with the same `platform/` skeleton.
2. In the monolith, replace the facade implementation with an HTTP/RPC client adapter (same abstract class).
3. Move the module's Postgres schema to its own database (no cross-schema joins exist, so it is a dump/restore).
4. Replace in-process events with a broker adapter.
No business code changes are required if the rules were followed.

## 4. Frontend layers (Feature-Sliced Design, simplified)

```
apps/web/src/
├── main.tsx
├── app/        # providers, router, global styles, error boundary
├── pages/      # route-level screens, compose features
├── features/   # user-facing capabilities (index.ts = public API)
└── shared/     # api client, ui kit, lib, config. Knows nothing about features.
```

Import direction: `app → pages → features → shared`. Same-layer imports between slices are forbidden
(feature A must not import feature B). Details in `rules/frontend.md`.

## 5. What NOT to build in an MVP (unless asked)

Auth framework, RBAC, multi-tenancy, i18n, caching layers, message brokers, CQRS buses, event sourcing,
GraphQL, microservices, Kubernetes, CI pipelines, feature flags, admin panels, design systems.
Each of these needs an explicit request and an ADR.
