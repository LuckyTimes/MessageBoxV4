# Git

- Agents MUST NOT commit, push, rebase, reset, or switch branches unless the user asks.
- Before a task the user should have a clean tree (`git status`); agents only report if it is dirty.
- Commit messages: Conventional Commits — `feat(notes): add publish use case`, `fix(web): ...`, `chore(deps): ...`,
  `docs(memory): ...`, `refactor(api): ...`. Scope = module or app. Imperative, ≤ 72 chars subject.
- One logical change per commit. Memory updates may go in the same commit as the code they describe.
- Branches: `main` (always green), `feat/<short>`, `fix/<short>`. Parallel agents → separate git worktrees.
- Never commit: `.env`, `.pnpm-store`, `node_modules`, `dist`, `coverage`, secrets, large binaries.
- Always commit: `pnpm-lock.yaml`, migrations, `memory/**`.
