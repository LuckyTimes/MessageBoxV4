# memory/

Persistent project knowledge for agents and humans. Chat history is lost between sessions; this folder is not.

```
memory/
├── status.md        # ALWAYS read first. Current state + exact next step. Overwritten, not appended.
├── project.md       # What we build and why. Goal, hypothesis, success metric, scope, non-goals.
├── lessons.md       # Repeated mistakes turned into one-line rules.
├── glossary.md      # Domain terms ↔ code names.
├── decisions/       # ADRs (append-only). NNNN-kebab-title.md
└── plans/           # ExecPlans. NNNN-kebab-title.md. One active at a time (linked from status.md).
```

## Writing rules

- Facts, not prose. Bullet points. Dates as `YYYY-MM-DD`.
- `status.md` ≤ 40 lines. If it grows, the details belong in a plan or ADR.
- ADRs are immutable after "Accepted"; to change → new ADR with `Supersedes: NNNN`, mark the old one `Superseded by`.
- Plans keep a living Progress section; finished plans get `Status: Done` and stay for history.
- Never store secrets, tokens, personal data, or large logs.
- Numbering: next free 4-digit number in the folder.

## Who updates what

| Event                                 | Update                                  |
|---------------------------------------|-----------------------------------------|
| Session/milestone ends                | `status.md`, plan Progress              |
| A choice others will depend on        | new ADR                                 |
| User changes goal/scope               | `project.md` (+ ADR if architecture changes) |
| Same correction needed twice          | `lessons.md`                            |
| New domain concept                    | `glossary.md`                           |
