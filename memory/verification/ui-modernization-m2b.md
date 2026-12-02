# M2b — practitioner search UI presentation

- Date: 2026-11-03.
- Status: UI-only package complete; original city restore/API/provider work remains blocked.
- Verified host/cwd: `vladimir-CompName`, `/home/vladimir/Documents/TakeRoom`.
- Worktree: `prog/.cache/ui-modernization/worktrees/m2b`, branch `feat/ui0046-m2b`.
- Baseline: `abc7dd9`; M1a prerequisite `672fdcc` applied as `e833be7`.
- Authorization: coordinator assigned UI-only autonomous implementation and scoped commit. All operations used SSH; Node/Playwright/build ran only through existing Docker/make on local.

## Manifest

1. `apps/web/src/features/practitioner-search/ui/SearchFilters.tsx` — native disclosure for activities/services; mounted fields and existing handlers preserved.
2. `apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css` — compact wrapping filter layout, responsive time fields, visible disclosure focus.
3. `apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx` — presentation class and concise unchanged time guidance.
4. `apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx` — smaller presentation spacing only.
5. `apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js` — real filters/results story with existing query provider.
6. `scripts/practitioner-search-ui-cases.mjs` — four disclosure clicks before existing hidden-filter operations; expectations unchanged.
7. This report.

No changes to API/model/hooks, URL state, city selection, query keys, filtering semantics, validation or permissions. Activities and services retain independent AND filtering. The component remains mounted when its details section closes.

## Verification

Every command used the verified SSH root. Worktree tool override:

```sh
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m2b tools" check
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m2b tools" practitioner-search-ui-probe
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m2b tools" storybook-build
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m2b tools" sh
# Inside that Docker shell:
node .cache/ui-modernization/m2b/browser-probe.mjs
git -C prog/.cache/ui-modernization/worktrees/m2b diff --check
```

- Check: types and lint PASS.
- Existing G2 browser/API probe: all 13 scenarios PASS, including services AND/activity independence, city reload behavior, timezone/partial hours, error/retry/reset, stale replies, hidden records, pagination, privacy and owned DB/map/runtime cleanup.
- G2 uses its existing injected geography fixture, so this does not establish the health of live Geoapify or resolve the existing 503.
- Isolated Storybook build PASS. Five visual states PASS: filters/results, empty, loading, error, separate informational intervals.
- Desktop 1280×900 and 1440×900: no page overflow; first practitioner name visible above fold in the filters/results composition.
- CSS zoom 200%: no page overflow with M1a global prerequisite; all filters/actions accessible.
- Disclosure works by keyboard; checked service retained across close/reopen. JavaScript errors 0.
- Final desktop and zoom screenshots visually inspected. The first new story run lacked QueryClientProvider; fixed with the existing provider pattern. A subsequent visual review improved only wrapping CSS.
- Historical application baseline is in the original UI audit; fresh source hashes captured before edits. Current screenshots and G2 evidence are fresh; no claim that historical images were recaptured.

Evidence relative to this worktree:
- `.cache/ui-modernization/m2b/{baseline-sha256.txt,check.log,probe.log,storybook-build.log,browser-probe.mjs,browser-results.json,*png}`.
- `.cache/m41b/c057c016-61d7-493d-896f-607abbb27b62/results.json` and owned probe screenshots/cleanup evidence.

## Environment and limits

Current main lock/workspace copies were used only as uncommitted environment overlays; existing dependencies linked inside the local project. Auto dependency verification disabled for pnpm run. Neither overlay nor dependencies belong to this commit.

The probe found existing main DB running/healthy, created its own test database and verified its own cleanup; demo data were not reset. Application runtime/tunnel were not redeployed.

City selection restoration after reload and real provider503 repair remain outside UI-only authorization. Original A02/A03 enhancements are not claimed complete. No public availability or booking behavior was introduced. Shared status/plan updates remain the coordinator's responsibility.
