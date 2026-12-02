# 0001. Reference stack

- Status: Accepted
- Date: 2026-10-29

## Context
- Goal: build MVPs fast to validate hypotheses, keep code readable and extractable.
- Complex stacks make weak AI agents slow, expensive, and error-prone.
- Must be reproducible on any machine → versions defined by this template, not by the host.

## Decision
TypeScript everywhere · Node.js 26 LTS · pnpm 12 workspaces · NestJS 12 (api) · React 19 + Vite 8 (web) ·
PostgreSQL 18 + Drizzle · Zod 4 contracts · Docker Compose for everything · Cloudflare Quick Tunnel for demos.
Exact targets: `rules/versions.md`.

## Alternatives considered
- Fastify + hand-written DI — lighter, but less structure for agents; NestJS gives a standard module/DI model.
- Next.js full-stack — couples frontend and backend; harder to split later.
- Bun/Deno — smaller ecosystem compatibility for NestJS; not needed for MVP speed.

## Consequences
- Positive: one language, well-known patterns, clear boundaries.
- Negative: NestJS decorators require `experimentalDecorators` + `emitDecoratorMetadata` (no Node type-stripping for api).
- Follow-ups: keep `rules/versions.md` current.
