# Code quality

Goal: code a new developer can read top-to-bottom without jumping around. Lint + typecheck enforce most of this;
the rest is on you.

## 1. TypeScript

- `strict` everywhere (see `tsconfig.base.json`). NEVER use `any`, `@ts-ignore`, `@ts-expect-error`,
  non-null `!`, or `as` casts to silence errors. Allowed: `as const`, `satisfies`, narrowing.
- `unknown` at boundaries (HTTP input, JSON, env, external APIs) → parse with Zod → typed value.
- PREFER `type` for unions/data shapes, `interface` only for object contracts implemented by classes.
- NO `enum` (lint-enforced). Use `as const` objects + union types:
  `export const NoteStatus = { Draft: 'draft', Published: 'published' } as const;`
  `export type NoteStatus = (typeof NoteStatus)[keyof typeof NoteStatus];`
- NO default exports (lint-enforced) except framework config files.
- ESM only: relative imports end with `.js` in `apps/api` and `packages/*` (NodeNext). `apps/web` uses bundler
  resolution, no extension. Subpath aliases (`#platform/...`, `#shared/...`, `#modules/x`, `#features/x`) never have an extension.
- Exhaustive `switch` on unions (lint-enforced `switch-exhaustiveness-check`).
- `readonly` by default for class fields and array params (`readonly T[]`).

## 2. OOP and design

- **SOLID**, pragmatically:
  - SRP: one class = one reason to change. Use case classes have one public method `execute()`.
  - DIP: application depends on abstract classes (ports) declared in `domain/` or `application/`.
    In NestJS, the abstract class IS the DI token: `{ provide: NoteRepository, useClass: DrizzleNoteRepository }`.
  - ISP: small ports. A repository exposes only what use cases need — no generic `BaseRepository<T>`.
- **Composition over inheritance.** Inheritance only for: framework requirements, `Entity`/`ValueObject`/`DomainError`
  bases from `shared/`. Max inheritance depth: 2.
- **Rich domain where there are rules.** Entities protect invariants: private constructor + static `create()`
  (validates) + `restore()` (from persistence, no validation). State changes via intention-revealing methods
  (`note.publish()`), never public setters.
- **Value objects** for concepts with rules (Email, Money, Slug). Immutable, compared by value.
- **Encapsulation:** fields `private readonly` by default; expose getters only when needed.
- **No static mutable state, no singletons outside DI, no service locators.**
- **Constructor injection only.** More than 4 constructor dependencies = the class does too much (lint `max-params`).
- **Pure functions** for stateless transformations; classes for things with identity, state, or dependencies.

## 3. Naming

| Thing               | Convention                    | Example                              |
|---------------------|-------------------------------|--------------------------------------|
| Files               | kebab-case + role suffix      | `create-note.use-case.ts`, `note.entity.ts` |
| Classes, types      | PascalCase                    | `CreateNoteUseCase`, `NoteId`        |
| Functions, vars     | camelCase, verbs for functions| `parseNoteTitle`, `isPublished`      |
| Constants           | camelCase; UPPER_CASE only for env-like true constants | `maxTitleLength` |
| Booleans            | `is/has/can/should` prefix    | `isArchived`                         |
| React components    | PascalCase file + export      | `NoteCard.tsx` → `NoteCard`          |
| Hooks               | `use` prefix                  | `useNotes`                           |
| No prefixes         | no `I`/`T`/`E` prefixes, no Hungarian notation | `NoteRepository`, not `INoteRepository` |

File role suffixes (backend): `.entity.ts`, `.value-object.ts`, `.repository.ts` (port), `.use-case.ts`,
`.facade.ts`, `.controller.ts`, `.module.ts`, `.table.ts`, `.mapper.ts`, `.error.ts`, `.spec.ts`.
Use domain language from `memory/glossary.md`. Names must not lie: `getX` does not mutate, `findX` may return `null`.

## 4. Size limits (lint-enforced where possible)

- File ≤ 300 lines, function ≤ 50 lines, cyclomatic complexity ≤ 10, nesting depth ≤ 3, params ≤ 4
  (use an object parameter beyond that).
- If a limit is hit: split by responsibility, not by line count.

## 5. Errors

- Domain/application errors are classes extending `DomainError` (`shared/domain/domain-error.ts`) with a stable `code`.
- Throw early (guard clauses), handle at the edge: one global exception filter maps errors → HTTP.
- NEVER swallow errors (`catch {}`), never `catch` only to re-log and re-throw.
- No `null` returns for errors; `null` only means "not found" in `find*` methods.
- Frontend: errors surface via error boundaries and query error states; no silent failures.

## 6. Comments and docs

- Code explains *what*; comments explain *why* (non-obvious constraints, workarounds with links).
- No commented-out code, no TODO without a plan/issue reference, no JSDoc that repeats the signature.
- Public module APIs (`index.ts` exports) MAY have a one-line TSDoc.

## 7. Formatting

Prettier owns formatting (`prettier.config.js`). Never hand-format; never argue with Prettier. ESLint owns correctness.
