# 0010. TypeScript 6 + ESLint flat config strictness

- Status: Accepted
- Date: 2026-10-29

## Context
- TypeScript 7 (native) is stable since 2026-07, but has no JS API until 7.1; typescript-eslint 8.x supports `typescript <6.1`.
- Type-aware lint rules are the main automated quality gate (ADR 0007).

## Decision
- TypeScript 6.0.x with settings compatible with TS 7 (no deprecated flags, no `ignoreDeprecations`).
- ESLint 10 flat config: `@eslint/js` recommended + `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`,
  React Hooks recommended, `eslint-config-prettier` last. Architecture boundaries via `no-restricted-imports`.
- Prettier 3 for formatting.

## Alternatives considered
- Biome / oxlint — much faster, but no full type-aware rule set and no equivalent boundary config yet.
- TS 7 for `tsc` + TS 6 for lint (side-by-side aliases) — faster typecheck, more moving parts; revisit when
  typescript-eslint supports TS 7.1.

## Consequences
- Follow-up: when typescript-eslint supports TS 7 → new ADR, bump catalog, remove this constraint.
