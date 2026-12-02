# 0008. Local npm + Docker Hub caches

- Status: Accepted
- Date: 2026-10-29

## Context
- Repeated `pnpm install` and image pulls dominate build/check time and hit Docker Hub rate limits.
- Caches must be shared by all projects on the machine.

## Decision
- Separate compose project `infra/cache` (started once per machine, `restart: unless-stopped`):
  - Verdaccio 6 on `:4873` as npm proxy (`uplinks.npmjs`, cache on).
  - `registry:3` on `:5000` as Docker Hub pull-through cache (`proxy.remoteurl`), set in daemon `registry-mirrors`.
- Projects use `NPM_REGISTRY=http://host.docker.internal:4873/` (containers reach the host via `host-gateway`).
- Registry URL is passed via env (`pnpm_config_registry`), not committed into `.npmrc`/lockfile → repo works without the cache.

## Alternatives considered
- Nexus/Artifactory — one tool for all, but heavy for a laptop.
- Only BuildKit cache mounts — do not help the tools container or other projects.

## Consequences
- Positive: near-offline installs after warm-up; fewer Docker Hub pulls.
- Negative: Docker Hub mirror only covers `docker.io` images (prefer Docker Hub images); http mirror needs daemon config.
