# Project template: TypeScript · NestJS · React · Docker Compose

Starter kit for MVPs built with AI agents. Contains rules, memory, configs and code patterns — no application code.

## What is inside

| Path                 | For whom | What                                                             |
|----------------------|----------|------------------------------------------------------------------|
| `AGENTS.md`          | agents   | Entry point: hard rules, task protocol, rule index, commands     |
| `CLAUDE.md`          | Claude   | Imports AGENTS.md + Claude Code specifics                        |
| `rules/`             | both     | Architecture, code quality, backend, frontend, DB, tests, Docker |
| `memory/`            | both     | Project brief, status/handoff, ADRs, plans, lessons, glossary    |
| `templates/`         | agents   | Skeleton, reference module/feature, prompt templates             |
| `infra/cache/`       | machine  | Verdaccio (npm) + Docker Hub pull-through cache                  |
| `Makefile`           | both     | The only way to run commands (all inside Docker)                 |
| root configs         | tooling  | ESLint, Prettier, TypeScript, pnpm workspace + version catalog   |
| `.codex/config.toml` | Codex    | Project defaults (reasoning effort, sandbox network for Docker)  |

## Start a new project

Host needs only Docker (Compose v2, BuildKit), `make`, `git`.

1. Copy this folder, `git init`.
2. Once per machine: `make cache-up` and the daemon mirror setup in `infra/cache/README.md`.
3. Start the agent in the project folder and say: "Run project onboarding". It interviews you (≤ 2 rounds of questions)
   and fills `memory/project.md`; you confirm the draft. (Or fill the file yourself and set `Brief status: APPROVED`.)
4. Ask the agent: "Execute milestone M1 of memory/plans/0001-bootstrap.md" (then M2, M3, M4 — one per session).
5. For each feature: `templates/prompts/plan-request.md` → approve plan → `templates/prompts/milestone.md` per milestone.

## Daily commands

`make up` · `make check` · `make logs s=api` · `make db-generate name=x` · `make db-migrate` · `make tunnel` · `make help`
