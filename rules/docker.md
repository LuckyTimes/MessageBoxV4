# Docker-only workflow

ADR: `memory/decisions/0006-docker-only.md`, `0008-dependency-cache.md`.
The host needs only: Docker Engine (with Compose v2 + BuildKit), `make`, `git`. Nothing else.

## 1. Rules

- MUST run every Node/pnpm/tsc/eslint/vitest/drizzle command through `make` (which uses `docker compose run --rm tools`).
- MUST NOT install anything on the host or rely on host Node/pnpm versions.
- MUST NOT add services to `compose.yaml` without an ADR. MUST NOT publish DB ports beyond `127.0.0.1`.
- Image tags MUST be pinned to at least major.minor (never `latest`). Versions live in `rules/versions.md`.
- Use only Docker Hub images where possible — the local pull-through cache mirrors Docker Hub only.

## 2. Containers

| Service  | Image / build                      | Purpose                                          |
|----------|------------------------------------|--------------------------------------------------|
| `tools`  | `docker/tools.Dockerfile`          | Runs pnpm/lint/typecheck/test/drizzle. Profile `tools`. |
| `db`     | `postgres:18-trixie`               | Local database                                   |
| `api`    | tools image, `pnpm dev` (watch)    | NestJS dev server on :3000                       |
| `web`    | tools image, `vite` dev            | Vite dev server on :5173, proxies `/api` → api   |
| `tunnel` | `cloudflare/cloudflared`           | Quick tunnel → web. Profile `tunnel`.            |

Production-like images: `apps/api/Dockerfile`, `apps/web/Dockerfile` (multi-stage) used by `make demo`.

## 3. Caches (why builds are fast)

1. **npm cache — Verdaccio** (`infra/cache`, port 4873): every `pnpm install` (tools container and Docker builds)
   uses `http://host.docker.internal:4873/` as registry. First download goes to npmjs, then served locally.
2. **Docker Hub cache — registry:3 pull-through mirror** (`infra/cache`, port 5000): Docker daemon is configured
   with `registry-mirrors` (one-time host setup, see `infra/cache/README.md`).
3. **pnpm store**: `./.pnpm-store` inside the repo (same filesystem as `node_modules` → hardlinks, fast; git-ignored).
4. **BuildKit cache mounts** in Dockerfiles: `RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store ...`.
5. **Layer order** in Dockerfiles: copy lockfile + manifests → `pnpm fetch`/`install` → copy sources → build.

If the cache stack is down, set `NPM_REGISTRY=https://registry.npmjs.org/` in `.env` (slower, still reproducible).

## 4. Permissions

The tools container runs as the host user (`HOST_UID`/`HOST_GID`, exported by the Makefile) so generated files
(`node_modules`, `dist`, migrations, lockfile) are owned by you, not root.

## 5. Dockerfile rules

- Multi-stage: `deps` → `build` → `runtime`. Runtime image has no dev dependencies, no sources, no pnpm store.
- Runtime runs as non-root (`USER node`), `NODE_ENV=production`, exposes one port, has `HEALTHCHECK` or compose healthcheck.
- Use `pnpm deploy --prod` (or `--filter ... --prod install`) to produce a minimal `node_modules` for the api.
- `.dockerignore` must exclude `node_modules`, `.pnpm-store`, `dist`, `.git`, `memory`, `.env`.
- Never bake secrets into images (no `ARG`/`ENV` with secrets).

## 6. Demo tunnel (Cloudflare Quick Tunnel)

- `make tunnel` starts `cloudflared tunnel --url http://web:5173` and prints the `https://*.trycloudflare.com` URL.
- No Cloudflare account needed. URL changes on every start. Limits: no SLA, ~200 in-flight requests, no SSE.
- Restrict viewers: set `TUNNEL_ALLOWED_MAIL=alice@example.com,bob@example.com` in `.env` (one-time PIN by email).
- For a stable hostname use a named tunnel with `TUNNEL_TOKEN` (ADR required).
- Inside compose, target services by name (`http://web:5173`), never `localhost`.

## 7. Troubleshooting checklist

- `ECONNREFUSED host.docker.internal:4873` → `make cache-up`; on Linux the compose files add `host-gateway`.
- Permission denied on files → check `HOST_UID/HOST_GID` (`id -u`, `id -g`).
- File watching not working (Docker Desktop on macOS/Windows) → set `CHOKIDAR_USEPOLLING=true` in `.env`.
- Postgres starts empty after upgrade → volume path changed in 18 (`/var/lib/postgresql`).
