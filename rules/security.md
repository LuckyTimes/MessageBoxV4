# Security baseline (MVP level)

- Secrets only in `.env` (git-ignored) → compose env → validated config. `.env.example` has placeholders only.
- Never log tokens, passwords, cookies, full request bodies, or connection strings.
- All external input is `unknown` until parsed with a Zod schema (body, query, params, headers, env, webhooks, files).
- SQL only through Drizzle query builder or parameterized `sql` templates.
- CORS: closed by default. Same-origin via `/api` proxy in dev/demo. Cross-origin → explicit allow-list in config.
- Security headers on api: `helmet` (ADR when added). Body size limit stays at framework default unless needed.
- Auth is out of MVP scope unless the plan includes it. When added: httpOnly secure cookies, no tokens in `localStorage`.
- Demo tunnel exposes your machine: share URLs only with intended people, prefer `TUNNEL_ALLOWED_MAIL`,
  stop the tunnel after the demo (`make tunnel-down`).
- Dependencies: no package younger than 1 day (pnpm `minimumReleaseAge` default), lifecycle scripts only for
  allow-listed packages (`allowBuilds` in `pnpm-workspace.yaml`).
