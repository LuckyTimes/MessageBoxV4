# Task prompt (copy, fill, send)

```
Goal: <one behavior change, one sentence>.
Context: <memory/plans/NNNN-*.md milestone Mx | or: relevant files: path1, path2>
Scope: only touch <dirs/files>. Do not refactor, rename, reformat or "improve" anything else.
Constraints: no new dependencies; no public API changes; no tests (verify with `make check`).
Done when: `make check` passes and <observable result, e.g. curl ... returns 201>.
If you find unrelated problems, list them under "Noticed, not fixed". Do not fix them.
Report in the AGENTS.md §7 format.
```
