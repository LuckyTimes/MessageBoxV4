# Backend (apps/api, NestJS 12, ESM)

Read `rules/architecture.md` §3 first. Templates: `templates/patterns/backend-module/`.

## 1. Module checklist (new bounded context)

1. Copy `templates/patterns/backend-module/` to `apps/api/src/modules/<name>/`, rename `note`/`notes`.
2. Register `<Name>Module` in `app.module.ts` (import from `#modules/<name>`).
3. Add its tables to the module's own Postgres schema (`rules/database.md`), run `make db-generate`.
4. Add request/response schemas to `@app/contracts` (`rules/contracts.md`).
5. `make check`.

## 2. Layers in Nest terms

| Layer           | Contains                                              | Nest decorators allowed |
|-----------------|-------------------------------------------------------|-------------------------|
| domain          | entities, value objects, errors, repository ports      | none                    |
| application     | `*.use-case.ts`, `*.facade.ts`, application ports      | `@Injectable()`         |
| infrastructure  | `Drizzle*Repository`, `*.table.ts`, external clients   | `@Injectable()`, `@Inject()` |
| presentation    | `*.controller.ts`                                      | HTTP decorators          |

- Controllers are thin: parse (via schema) → call ONE use case → map result to response contract.
  No business logic, no DB, no try/catch.
- Use cases orchestrate: load aggregate via port → call domain methods → save via port → return a plain result.
- Ports are `abstract class` (not `interface`) so they work as DI tokens without `@Inject('STRING')`.
- Module `index.ts` exports only: the Nest module class and the facade abstract class (+ its DTO types).

## 3. Dependency injection gotchas (critical)

- `emitDecoratorMetadata` is ON. A class used as a constructor-injected type MUST be imported as a value:
  `import { NoteRepository } from '../domain/note.repository.js'` — NEVER `import type { NoteRepository }`.
  A type-only import silently breaks DI ("Nest can't resolve dependencies").
- Therefore `@typescript-eslint/consistent-type-imports` is OFF for `apps/api`. Use `import type` only for
  pure types/interfaces (required by `verbatimModuleSyntax`). If TS reports TS1272 for a type alias in a
  decorated signature (e.g. `Database`), make that one import type-only: `import { DATABASE, type Database }`.
- Imports: inside a module — relative with `.js` extension; outside — `#platform/<path>`, `#shared/<path>`,
  `#modules/<name>` without extension (mapped in `apps/api/package.json#imports`).
- Do not use `forwardRef` — a circular module dependency means the boundaries are wrong. Stop and ask.
- Provider scope stays default (singleton). Request scope requires an ADR.

## 4. Validation and serialization

- Request validation: `ZodValidationPipe` (`#platform/http/zod-validation.pipe`) with schemas from `@app/contracts`:
  `@Body(new ZodValidationPipe(CreateNoteRequest)) body: CreateNoteRequest`,
  `@Param('id', new ZodValidationPipe(NoteId)) id: NoteId`. Invalid input → 400 with `ApiError` body.
- Do not use `class-validator`/`class-transformer` (ADR 0005). Switching to NestJS 12 built-in Standard Schema
  `schema` option requires an ADR (verify API in installed types first).
- Responses: build plain objects matching the response schema type. Never return entities or DB rows.

## 5. Errors → HTTP

- Throw `DomainError` subclasses (`NoteNotFoundError extends DomainError`, `code = 'NOTE_NOT_FOUND'`,
  `kind = 'not_found'`). Kinds: `validation` 422, `not_found` 404, `conflict` 409, `forbidden` 403.
- The global `DomainExceptionFilter` (`platform/http/`) maps `kind` → status. Never map errors in controllers.
- Error response body: `{ "error": { "code": string, "message": string, "details"?: unknown } }` (contract `ApiError`).

## 6. Configuration

- All env access goes through `AppConfig` (`#platform/config/app-config`): validated with Zod (`env.schema.ts`)
  at startup, app fails fast. `@nestjs/config` is not used — a 30-line typed class is clearer.
- NEVER read `process.env` outside `platform/config` (and `*.config.ts` tool configs). Inject `AppConfig` instead.
- New variable → add to `env.schema.ts`, `.env.example`, and `compose.yaml` in the same change.

## 7. Logging

- Use Nest `Logger` (`private readonly logger = new Logger(CreateNoteUseCase.name)`). No `console.*`.
- JSON logs in non-dev (`ConsoleLogger` with `json: true`, configured in `main.ts`).
- Log at boundaries (start/fail of external calls), not every function. Never log secrets or full payloads with PII.

## 8. HTTP conventions

- Global prefix `api`, URI versioning `v1` → `/api/v1/<resource>`.
- Resources are plural nouns: `GET /api/v1/notes`, `POST /api/v1/notes`, `GET /api/v1/notes/:id`.
- `GET /api/health` (unversioned) for compose/infra healthchecks.
- Enable shutdown hooks (`app.enableShutdownHooks()`) so DB pools close on SIGTERM.

## 9. Forbidden in apps/api

`process.env` outside config, `console.*`, `forwardRef`, `any`, `class-validator`, global mutable state,
importing `drizzle-orm` outside `infrastructure/` and `platform/database/`, cross-module deep imports.
