# Project onboarding: fill `memory/project.md` (first run)

Triggered when `memory/project.md` has `Brief status: EMPTY` or `DRAFT`.
The human can also start it explicitly:

```
Run project onboarding (templates/prompts/project-onboarding.md). Interview me, then fill memory/project.md.
```

## Procedure for the agent

Rules: do NOT write code, plans, or ADRs. Do NOT read `rules/` or scan the repo. Only this file and `memory/`.
Talk to the human in the language they use. Write `memory/project.md` in English (keep user's domain terms as-is).

1. **Ask round 1 (one message, max 5 questions):**
   1. What is the product, in one sentence? Working name?
   2. Who is the user, and what pain do they have today?
   3. What must a user be able to do in the MVP? (3–5 actions, verbs)
   4. How will you know the idea works? (a measurable signal and a time frame)
   5. Deadline for the first demo?
2. **Ask round 2 (max 5 questions), only about gaps or vague answers from round 1:**
   - Main flow: what does the user do step by step, from the first screen to the result?
   - What is explicitly NOT in the MVP? Offer defaults to confirm: auth/accounts, payments, admin panel,
     mobile app, i18n, email/notifications, integrations with external services.
   - Does data need to persist between sessions? Any real external APIs or data sources?
   - Who sees the demo (public link or specific e-mails → `make tunnel-protected`)?
3. **Do not invent answers.** If the human does not know, put the item under `## Open questions`.
   Never ask more than 2 rounds; leave the rest as open questions.
4. **Write `memory/project.md`:** fill every section, replace all `<...>` placeholders, keep each section short
   (bullets, ≤ 5 items). MVP scope = only what the human said; everything else goes to Non-goals.
   Set `Brief status: DRAFT` and today's date.
5. **Show the brief** (the file content) and ask: "Confirm or correct?". Apply corrections.
6. **On confirmation:** set `Brief status: APPROVED`. Then:
   - add new domain terms to `memory/glossary.md` (term, code name in English, one-line meaning; module = `?`
     if unknown) and delete the example `Note` row;
   - update `memory/status.md`: Done = "project brief approved", Next step = "execute plan 0001 M1".
7. Report in the `AGENTS.md` §7 format. Stop.

## Quality checklist before showing the draft

- Hypothesis has a measurable signal and a time frame (not "users like it").
- MVP scope items are user actions, not technical tasks ("create a note", not "set up DB").
- Non-goals list is longer than the scope list.
- Success criteria can be checked by clicking through the demo in < 5 minutes.
