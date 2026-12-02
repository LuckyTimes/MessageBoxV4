# 0006. Docker-only development

- Status: Accepted
- Date: 2026-10-29

## Context
- Host machines differ (Node versions, OS, global packages). Results must be reproducible.
- AI agents tend to run host commands with whatever is installed.

## Decision
- Host requirements: Docker Engine + Compose v2 + BuildKit, `make`, `git`.
- All commands go through `Makefile` → `docker compose run --rm tools ...`.
- Tools container runs as host UID/GID; pnpm store in `./.pnpm-store` (same filesystem → hardlinks).
- Dev servers (api, web) run in containers with bind mounts and watch mode.

## Alternatives considered
- Dev Containers — good for VS Code users, but ties workflow to an editor; can be added on top later.
- Host Node via version managers — not reproducible across machines/agents.

## Consequences
- Positive: identical results for every developer and agent; one-command setup.
- Negative: slower file watching on Docker Desktop (macOS/Windows) → polling option documented.
