# 0003. Frontend layering (simplified Feature-Sliced Design)

- Status: Accepted
- Date: 2026-10-29

## Context
- React gives no structure; agents scatter logic across components.
- Frontend may be deployed separately later (CDN/static hosting).

## Decision
- Layers `app → pages → features → shared`, public `index.ts` per slice, no same-layer cross-slice imports.
- Server state via TanStack Query; responses parsed with `@app/contracts` schemas in `features/*/api` or `shared/api`.
- Single HTTP client in `shared/api`, base URL from `VITE_API_URL` (default `/api`).
- Styling with CSS Modules.

## Alternatives considered
- Full FSD (entities, widgets, processes) — too many layers for MVP; add `entities/` via ADR when needed.
- Redux/Zustand — not needed while server state lives in TanStack Query.

## Consequences
- Positive: predictable file locations; frontend is a standalone static app.
- Negative: some components may be duplicated between features until moved to `shared/ui`.
