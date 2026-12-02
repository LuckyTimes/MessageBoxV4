# 0001. Bootstrap project skeleton

- Status: Approved
- Owner: <human>
- Created: 2026-10-29
- Related ADRs: 0001–0010

## Goal
Turn this template into a running empty skeleton: `make up` starts db + api + web, `GET /api/health` returns ok,
the web page shows the API health status, `make check` passes, `make tunnel` gives a public URL.

## Acceptance (observable)
- `make check` exits 0.
- `curl -s http://localhost:3000/api/health` → `{"status":"ok"}`.
- `http://localhost:5173` shows "API: ok".
- `make tunnel` prints a `https://*.trycloudflare.com` URL that shows the same page.

## Out of scope
Any business module (the `notes` pattern is NOT copied in this plan), auth, tests, CI.

## Context for a new agent
- Rules: `rules/docker.md`, `rules/architecture.md`, `rules/versions.md`.
- Scaffolds: `templates/scaffold/` (copy as-is, then adjust only what the steps say).

## Milestones

### M1. Cache + tools
- Steps:
  1. Human, once per machine: `make cache-up`; configure Docker daemon mirror (`infra/cache/README.md`).
  2. `cp .env.example .env`.
  3. `make tools-build`.
- Done when: `make sh` opens a shell; inside, `node -v` shows v26 and `pnpm -v` shows 12.

### M2. Workspace skeleton
- Steps:
  1. Copy `templates/scaffold/packages/contracts` → `packages/contracts`,
     `templates/scaffold/apps/api` → `apps/api`, `templates/scaffold/apps/web` → `apps/web`.
  2. `make install` (creates `pnpm-lock.yaml`). If pnpm reports ignored build scripts, list them in
     `pnpm-workspace.yaml#allowBuilds` only for packages that need them (e.g. `esbuild`, `@swc/core`) — ask if unsure.
  3. `make check`; fix only config-level issues. Verify any API you are unsure of in installed `.d.ts`.
- Done when: `make check` exits 0.

### M3. Run stack
- Steps: `make up`, then `make logs s=api` until "listening"; `make db-migrate` (no-op is fine).
- Done when: acceptance items 2 and 3 pass.

### M4. Demo tunnel
- Steps: `make tunnel`.
- Done when: acceptance item 4 passes. Then `make tunnel-down`.

## Progress
- [ ] M1
- [ ] M2
- [ ] M3
- [ ] M4

## Surprises & discoveries

## Decision log

## Outcome & retrospective
