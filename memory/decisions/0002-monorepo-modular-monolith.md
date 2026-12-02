# 0002. pnpm monorepo + modular monolith backend

- Status: Accepted
- Date: 2026-10-29

## Context
- MVP needs one deployable backend; the future may need independent services and separate frontend hosting.
- Premature microservices kill MVP speed; a "big ball of mud" kills extraction later.

## Decision
- Monorepo: `apps/api`, `apps/web`, `packages/contracts`. Apps never import each other.
- Backend = modular monolith. Module = bounded context with layers `domain/application/infrastructure/presentation`
  and a public `index.ts` (Nest module + facade).
- Cross-module calls only via facades (abstract classes) or in-process domain events.
- Each module owns its Postgres schema; no cross-module joins or FKs.
- Boundaries enforced by ESLint `no-restricted-imports` + Node subpath imports (`#modules/*`, `#platform/*`, `#shared/*`).

## Alternatives considered
- Nx/Turborepo — useful at scale; extra tooling cost for MVP. Revisit when build times hurt.
- eslint-plugin-boundaries — more expressive, but config API changed recently (v7); core rule is enough now.
- Microservices from day one — too much ops overhead for hypothesis testing.

## Consequences
- Positive: extraction path is mechanical (see `rules/architecture.md` §3).
- Negative: some duplication across modules is expected and accepted.
