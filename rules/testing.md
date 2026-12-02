# Testing policy: minimal and on demand

ADR: `memory/decisions/0007-testing-policy.md`. MVP priority: speed of hypothesis validation.
Quality gate = **types + lint + review**, not test count.

## 1. When to write tests

| Situation                                        | Tests                                    |
|--------------------------------------------------|------------------------------------------|
| Task explicitly asks for tests                   | As asked                                 |
| Bug fix                                          | Exactly ONE regression test reproducing it |
| New domain logic with non-trivial rules (money, state machines, permissions) | Unit tests for the rules, only if the task or plan says so |
| Everything else (CRUD, controllers, UI, config, mappers, glue) | NONE                       |

## 2. Never

- Never add tests "for coverage", for getters/constants/static values, for framework behavior, for removed logic.
- Never create throwaway test files to inspect behavior. Use `make sh` + `node -e` or a REPL, then delete nothing because you created nothing.
- Never change a test expectation to make it pass without saying so and why.
- Never add snapshot tests, E2E frameworks, test containers, or coverage thresholds without an ADR.
- Never mock what you own deeply; prefer in-memory fakes of ports (`InMemoryNoteRepository`).

## 3. How to run

- Targeted only: `make test F=apps/api/src/modules/notes/domain/note.entity.spec.ts`.
- Full suite (`make test`) only if the user asks or shared code (`shared/`, `platform/`, `packages/contracts`) changed —
  and ask first.
- Do not re-run tests after `make lint-fix`/`make format`.
- Max 3 fix attempts per failing test, then stop and report.

## 4. Style (when tests are written)

- Vitest. File next to the code: `note.entity.spec.ts`.
- Test behavior via public API, not private details. One behavior per `it`, name = sentence:
  `it('rejects an empty title')`.
- Unit tests instantiate classes with `new` and fakes; no Nest `TestingModule` for domain/application tests.
- Arrange / Act / Assert separated by blank lines. No logic (loops/ifs) in tests.
