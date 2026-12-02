# 0063. Patched transitive development dependencies

- Status: Accepted within owner-authorized technical audit0064.
- Date: 2026-11-09.
- Scope: exact vulnerable transitive versions; direct application packages unchanged.

## Decision
Use pnpm overrides for @esbuild-kit/core-utils@3.3.2 > esbuild0.25.0, glob13.0.6 >14.0.2, minimatch10.2.6 >11.0.1. Regenerate pnpm-lock.yaml through Docker/make only. Keep minimumReleaseAge1440 and allowBuilds policy.

Registry audit identified three moderate development-only advisories; no production/high/critical findings:
- esbuild0.18.20 via drizzle-kit: GHSA-67mh-4wv8-2f99, fixed>=0.25.0. Current wrapper uses transform/transformSync, not the affected development server.
- glob13.0.6 via Storybook React docgen: GHSA-3g3m-2fjr-6pw4, fixed>=14.0.2. Existing13.0.7 remains within the affected advisory range.
- minimatch10.2.6 via ESLint, TypeScript ESLint, Nest CLI and glob: GHSA-g3hv-75wg-m249, fixed>=11.0.1. No later10.x release is available.

Glob/minimatch major crossings are limited to these transitive tools because upstream reports no fixed same-major release. Both fixed releases were published2026-10-27 and support Node26. Published declarations preserve the actual caller APIs: globSync with absolute/cwd/ignore/nodir, named minimatch with dot, Minimatch.match and options. Glob14 natively requires minimatch11. Esbuild0.25 retains the transformation APIs used by the legacy wrapper.

## Verification
Record install/audit, migration-config parsing, focused tests and shared check/build results in technical-audit evidence. Registry/type compatibility alone is not a complete runtime acceptance. No runtime service restart or migration is part of this decision.

## Sources
- https://github.com/evanw/esbuild/security/advisories/GHSA-67mh-4wv8-2f99
- https://github.com/isaacs/node-glob/security/advisories/GHSA-3g3m-2fjr-6pw4
- https://github.com/isaacs/minimatch/security/advisories/GHSA-g3hv-75wg-m249
- Published package metadata/declarations: registry.npmjs.org (via existing project registry and Docker tools).

Postinstall evidence: pnpm audit reports zero advisories; real drizzle-kit check,
legacy-wrapper transformed module execution, focused API/web tests, config/history
regressions and Storybook/docgen build pass. Logs live under
.cache/technical-audit-20261109; coordinator records final shared check/build.
