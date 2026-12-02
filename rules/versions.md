# Target versions (reference stack)

Verified against official sources on **2026-10-29**. These are TARGET versions for new projects, independent of
whatever is installed on any machine. Source of truth in code:
`pnpm-workspace.yaml#catalog` (npm packages), `docker/tools.Dockerfile` + `compose.yaml` + `apps/*/Dockerfile` (images).

## 1. Runtime and tooling

| Component            | Target            | Why / notes                                                                 |
|----------------------|-------------------|------------------------------------------------------------------------------|
| Node.js              | 26.x LTS          | LTS since 2026-10-28, EOL 2029-04. Image `node:26-trixie-slim`. No corepack in Node ≥25. |
| pnpm                 | 12.x              | Installed via `npm i -g pnpm@12` in tools image. `.npmrc` = registry/auth only; settings in `pnpm-workspace.yaml`. Env vars are `pnpm_config_*`, not `npm_config_*`. |
| TypeScript           | 6.0.x             | NOT 7.x yet: typescript-eslint requires `typescript <6.1`. TS 6 defaults: `strict`, `types: []` (list types explicitly), `rootDir` must be set. Write code that compiles without `ignoreDeprecations` → ready for TS 7. |
| ESLint               | 10.x (flat config)| With `typescript-eslint` 8.x, `eslint-plugin-react-hooks` 7.1+.              |
| Prettier             | 3.x               |                                                                              |
| Vitest               | 5.x               | Only when tests are requested.                                               |

## 2. Backend

| Component        | Target   | Notes                                                                         |
|------------------|----------|-------------------------------------------------------------------------------|
| NestJS           | 12.x     | ESM packages. Built-in Standard Schema `schema` option exists; template uses its own `ZodValidationPipe` (ADR 0005). |
| Zod              | 4.x      | Use v4 APIs (`z.uuid()`, `z.iso.datetime()`, `z.email()`), not v3 (`z.string().uuid()`). |
| Drizzle ORM      | 0.45.x stable (+ drizzle-kit 0.31.x) | 1.0 is RC (Oct 2026). Upgrade via ADR when 1.0 is GA.        |
| node-postgres    | `pg` 8.x |                                                                               |
| PostgreSQL       | 18.x     | Image `postgres:18-trixie`. Volume at `/var/lib/postgresql`.                  |

## 3. Frontend

| Component              | Target  | Notes                                                       |
|------------------------|---------|-------------------------------------------------------------|
| React / React DOM      | 19.3.x  |                                                             |
| Vite                   | 8.x     | Rolldown bundler; `@vitejs/plugin-react` 6.x (Oxc, no Babel). |
| TanStack Query         | 5.x     |                                                             |
| React Router           | 8.x     | Verify API in installed types before use (major changed in 2026). |

## 4. Infrastructure images

| Image                     | Target tag     | Notes                                                    |
|---------------------------|----------------|----------------------------------------------------------|
| `node`                    | `26-trixie-slim` | Tools image and api/web build stages.                  |
| `postgres`                | `18-trixie`    | 19 is RC only.                                           |
| `verdaccio/verdaccio`     | `6.11`         | 7.0 released 2026-10-25; move after it stabilizes (ADR). |
| `registry`                | `3.1`          | Config at `/etc/distribution/config.yml`. Mirrors Docker Hub only. |
| `cloudflare/cloudflared`  | `2026.10.6`    | ≥2026.9.3 needed for `--allowed-mail`. Pin exact; bump deliberately. |
| `nginx`                   | `1.30-alpine`  | Stable branch. Serves built web in demo mode.            |

## 5. Upgrade procedure (agents: only when asked)

1. `make sh` → `pnpm outdated -r` (inside container). Note majors separately.
2. Majors → read the official migration guide first; write ADR; one major per change.
3. Update `pnpm-workspace.yaml#catalog` (never per-package versions), `make install`, `make check`.
4. Update this file (table + verification date).

## 6. Before using any API you are not 100% sure about

Your training data predates these versions. Verify in this order:
1. Installed types: `node_modules/<pkg>/dist/**/*.d.ts` (inside the repo, created by `make install`).
2. Official docs: nestjs.com/docs · react.dev · vite.dev · orm.drizzle.team · zod.dev · tanstack.com/query ·
   reactrouter.com · typescript-eslint.io · eslint.org/docs · pnpm.io · vitest.dev.
3. If still unsure → ask. Never invent APIs or options.
