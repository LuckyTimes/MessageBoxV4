# Plan0046 M4a — owner calendar panel presentation

- Date: 2026-11-03. UI-only scope approved by coordinator under the owner's autonomous instruction.
- Verified host: vladimir-CompName; SSH cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m4a; branch feat/ui0046-m4a.
- Baseline: c50f3cb, including M3b shared calendar presentation.
- Status: scoped UI complete. Original cross-query refresh work remains outside UI-only scope.

## Manifest

- apps/web/src/features/owner-calendar/ui/OwnerCalendarBody.tsx — adjacent grid/panel composition.
- apps/web/src/features/owner-calendar/ui/OwnerCalendarPanel.tsx — room label, focus/return and Escape presentation behavior.
- apps/web/src/features/owner-calendar/ui/OwnerCalendarControls.tsx — compact room/action row.
- apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css — responsive layout, bounded sticky panel and visible focus.
- apps/web/src/features/owner-calendar/ui/OwnerCalendar.stories.js — real workspace and pending panel stories; prior navigation story preserved.
- memory/verification/ui-modernization-m4a.md — this report.

No API, model hooks, query invalidation, timezone, validation, mutation callbacks, event transformation or permission changes. The coordinator explicitly approved UI-only focus effects and Escape invoking the existing close callback when not pending. The existing close operation retains its existing draft semantics.

## Verification

Every command executed through SSH from the verified root with /bin/sh and login=false. Node, pnpm and Chromium ran only inside the existing tools container.

Base invocation:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m4a tools" check'
```

- make check: PASS, contracts/API/web typecheck plus ESLint. Initial lint found nullable CSS-module operands in string addition; array join fixed the typing without weakening rules.
- Same make invocation with owner-calendar-probe: PASS, 17 existing API/browser scenarios including owner/admin guards, exact instants, day/week/month, URL/reload, manual block create/edit/remove, errors, foreign-owner denial and owned resource cleanup.
- make sh, pnpm --filter @app/web run storybook:build: PASS, isolated output inside this worktree.
- make sh, node .cache/ui-modernization/m4a/browser-probe.mjs: PASS, four scoped scenario groups: visible adjacent event panel and focus return; new block Escape and trigger focus; 1440/1280/640 plus CSS200% with no document overflow; Escape/close disabled during pending. Page errors0.
- Desktop selected-panel screenshot visually reviewed: event details/actions visible beside the calendar; grid remains internally scrollable.
- git diff --check: PASS.

Evidence relative to this worktree: .cache/ui-modernization/m4a/ (check-final.log, owner-probe.log, storybook.log, final-build-browser.log, browser-probe.mjs, browser-results.json, PNGs).
Existing probe evidence: .cache/m42/66c141a0-6b95-421c-837f-e253648c197a/.

## Limits and environment

- UI fixtures are clearly separate from the existing real API/browser probe. CSS zoom200% and equivalent width are not native browser zoom attestation.
- No fresh screenshot of the unmodified owner panel was captured; baseline source commit is recorded. The before-selection screenshot shows the new layout before opening its panel, not before implementation.
- Original cross-query refresh enhancement and new availability behavior were not implemented; existing refresh/action rules passed the existing probe.
- Existing main dependency entries were linked into a real worktree node_modules. Main lock/workspace copies are uncommitted environment overlays and excluded from the UI commit.
- No new dependencies, demo reset, migrations, main runtime restart, shared source edits, or push. Owned probe data was cleaned.
