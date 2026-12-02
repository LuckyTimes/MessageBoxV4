# 0005. Zod contracts + Standard Schema validation

- Status: Accepted
- Date: 2026-10-29

## Context
- Frontend and backend must agree on payloads without coupling code.
- NestJS 12 supports Standard Schema (Zod/Valibot/ArkType) in route decorators and `@nestjs/config`.

## Decision
- `packages/contracts` holds Zod 4 schemas + inferred types for every endpoint. Only dependency: `zod`.
- API validates input with these schemas via a 20-line `ZodValidationPipe` (version-independent, explicit).
  NestJS 12 built-in Standard Schema support may replace it later (new ADR).
- Web parses every response with the same schemas.
- Env config validated with Zod in `AppConfig` (`platform/config`); `@nestjs/config` is not used.
- `class-validator` / `class-transformer` are not used.

## Alternatives considered
- class-validator DTOs — decorator classes cannot be shared with the browser cleanly.
- OpenAPI codegen — adds a generation step; can be added later from the same Zod schemas.

## Consequences
- Positive: one source of truth for API shape, compile-time breakage on mismatch.
- Negative: contracts package must be built before api runs/typechecks (handled by `make`).
