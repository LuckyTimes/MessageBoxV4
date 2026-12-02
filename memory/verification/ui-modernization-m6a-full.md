# Plan0046 M6a — full admin account search

## Backend package
- Verified host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m6a-full, base81c4c18.
- Manifest8: contracts/accounts.ts; accounts/application/{accounts.facade.ts,default-accounts.facade.ts,get-admin-accounts.use-case.ts,account-store.port.ts}; accounts/infrastructure/persistence/drizzle-account.repository.ts; scripts/admin-account-search-probe.mjs; this report.
- Optional q trimmed/max200, type/status filters. Literal case-insensitive email substring, parameterized ilike with escaped percent/underscore/backslash. The same predicates apply before list pagination and count; createdAt/id order unchanged.
- No domain, authorization, credentials, lifecycle, migration or dependency changes. Existing foreign name-validation diff excluded.
- make check PASS; own API build PASS;8 real HTTP groups PASS: beyondfirstpage/case/trim, stable paginated count, combined role/status, wildcard escaping/injection literals, deleted history, strict bounds, guest/owner/practitioner denial, owned database cleanup.
- Evidence: .cache/ui-modernization/m6a-search-c89030f6-b341-4f56-ab84-f1719978615f/results.json; .cache/ui-modernization/m6a-full/backend-check.log.
- Node commands executed only through existing Docker/make:
  `make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m6a-full tools" check`;
  same RUN sh: `pnpm --filter @app/api build && node scripts/admin-account-search-probe.mjs 81c4c18`.
- Existing dependency symlinks and uncommitted main lock/workspace overlays only; own contracts dist. No production restart/deployment or shared DB changes.
- Frontend URL-filter package follows separately; full M6a not yet complete.

## Bounded input followup
- Coordinator approved q NUL rejection before PostgreSQL text parameter; contract-only filter validation, no account policy changes.
- Manifest3: contracts/accounts.ts, existing admin-account-search-probe.mjs, this report.
- make check PASS;8 HTTP groups PASS including q=%00→400. Evidence .cache/ui-modernization/m6a-search-9e6ec6ff-0aab-46a3-8a93-e3bdd2a97d66/results.json.

## Frontend package — complete
- Manifest8: features/admin-accounts/api/admin-accounts.ts and model/use-admin-accounts.ts; pages/admin-accounts/ui/{AdminAccountsPage.tsx,AdminAccountsPage.module.css,AdminAccountFilters.tsx}; scripts/admin-account-search-browser-{probe,cases}.mjs; this report.
- Email/role/status form applies validated URL filters, resets offset on changed filter, retains filters during pagination, supports reset/reload/Back/Forward/new tab. Typed complete query belongs in actor-partitioned query key and HTTP request; server count displayed. Selected editor remains adjacent/visible.
- Accessible explicit label/for pairs for all filters; native max200 and bounded server schema. Existing account creation, credentials and lifecycle actions unchanged.
- Final make check PASS; git diff --check PASS. Exact RUN as backend, Docker shell `node scripts/admin-account-search-browser-probe.mjs cb7890f` →8/8 PASS; `node scripts/admin-accounts-browser-probe.mjs cb7890f` →13/13 PASS.
- Evidence .cache/ui-modernization/m6a-browser-36bebcb6-ace9-4385-bf37-c6296aa7b741/browser-results.json and desktop-1440.png,desktop-1280.png,zoom200.png; .cache/m11-probe/f153e2be65204e4db69f719dcc00e541/browser-results.json; .cache/ui-modernization/m6a-full/frontend-final-check.log.
- New actualAPI/browser fixture has56 business accounts plusadmin. Verified last-page match, combined type/status global count, pagination reset, history/reload/newtab, selected editor visible, dangerous action names account and cancel causes no mutation,503 retry preserving filters, query text rendered safely, focus/no overflow/JS0 and owned fixture cleanup.
- Screenshots viewed through SSH and inspected: readable filters/results/editor at1440/1280 and CSS zoom200, controls reachable. CSS zoom is not a claim of native browser zoom.
- Initial mechanical import typo and function-size/FormData lint findings were corrected. First two browser attempts exposed ambiguous nested select accessible names; explicit labels corrected the product. Full browser pass followed. Final helper extraction preserved identical role/status markup solely to satisfy function50-line limit; final G1 PASS.
- All source changes stay inside authorized scope. Current uncommitted lock/workspace files are environment overlays only and excluded. No production restart/deployment, main DB change, external messages or migration.
- Full M6a requested behavior complete; combined final milestone verification remains coordinator-owned.
