# K02 — Foundation verification

Host: vladimir-CompName. SSH cwd: /home/vladimir/Documents/TakeRoom. Worktree: prog.

## Baseline
K01 accepted by coordinator. Only tokens.css and shared/ui/index.ts existed; both scoped Git status clean. Six component files and this report did not exist. No production consumers changed.

Original tokens:

```css
:root {
  --takeroom-content-width: 960px;
  --takeroom-page-width: 1440px;
  --takeroom-gutter: 32px;
}
```

Original exports:

```ts
export { WorkspacePage } from './WorkspacePage';
export { ContactValue } from './ContactValue';
export { FieldError } from './FieldError';
export {
  FieldValidationError,
  fieldErrorsFrom,
  fieldBindings,
  useFieldValidation,
  type FieldErrors,
} from './field-errors';
```

Preserved files SHA256:

- apps/web/src/app/styles/global.css: faf283837ee2e83a8b387795636ed4e4f031146fa9e6a8eec364f563ebf1e13c
- apps/web/src/app/App.tsx: fe7b3ef674abd410c63eefac4d5b8947d3f9b2c8c06a6e8cd4c5b91f358e3900
- apps/web/.storybook/preview.js: 1e6ecc9f29479ee121124d527a26b4481a32744daadea7ef5e49cabcf43220d1
- apps/web/package.json: 9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41

## Implementation
Button/IconButton use native React19 ComponentProps, retain ref/type/className and defaults. Button loading disables and sets aria-busy; spinner and icon contents are decorative. Badge interface converted to type; tone styling uses local data-tone selectors. Source core.css values preserved, relevant base.css properties localized; hover explicitly excludes disabled. No proposal base.css import. All --tr-* tokens added; original --takeroom-* values unchanged.

## Checks
Types/lint final PASS; web build PASS. Exact commands and output follow.

### make -C prog check

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm run check
$ pnpm run typecheck && pnpm run lint
$ pnpm -r --if-present run typecheck
Scope: 3 of 4 workspace projects
packages/contracts typecheck$ tsc -b
packages/contracts typecheck: Done
apps/api typecheck$ tsc --noEmit -p tsconfig.json
apps/web typecheck$ tsc --noEmit -p tsconfig.json
apps/api typecheck: Done
apps/web typecheck: Done
$ eslint . --cache --cache-location .cache/eslint/

/workspace/apps/web/src/shared/ui/Badge.tsx
  4:13  error  Use an `interface` instead of a `type`  @typescript-eslint/consistent-type-definitions

✖ 1 problem (1 error, 0 warnings)
  1 error and 0 warnings potentially fixable with the `--fix` option.

[ELIFECYCLE] Command failed with exit code 1.
[ELIFECYCLE] Command failed with exit code 1.

make: *** [Makefile:45: check] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 2
```

### Source review

- Token names and normalized values: 43 source --tr-* match; 3 prior --takeroom-* match; no extra names.
- Old shared/ui exports preserved verbatim; global.css, App.tsx, Storybook preview and package.json SHA256 unchanged.
- 14 story exports match source inventory (7 Button,3 IconButton,4 Badge); Sizes covers sm/md/lg.
- Button variants primary/secondary/ghost/danger retain core.css colors, sizes 36/46/54px and padding; local selectors exclude disabled hover. loading/disabled/type/className/ref preserve source semantics.
- IconButton 44px round control,25px text/20px SVG, label and hidden icon preserved.
- Badge 32px min-height,12px type, neutral/warning dot currentColor, success #595959 and danger token preserved; tone data attribute replaces global class.
- Local box-sizing,font and focus override low-specificity legacy :where rules; no global resets imported.
- Eight code files whitespace/newline PASS; no test harness or tests created.

### Check correction
Initial check passed types but ESLint consistent-type-definitions requires interface for a plain type literal; frontend spec requires Props type. BadgeProps now uses Readonly<{...}> to express its immutable data shape, without suppressions or lint changes.

### make -C prog check (after BadgeProps correction)

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm run check
$ pnpm run typecheck && pnpm run lint
$ pnpm -r --if-present run typecheck
Scope: 3 of 4 workspace projects
packages/contracts typecheck$ tsc -b
packages/contracts typecheck: Done
apps/api typecheck$ tsc --noEmit -p tsconfig.json
apps/web typecheck$ tsc --noEmit -p tsconfig.json
apps/api typecheck: Done
apps/web typecheck: Done
$ eslint . --cache --cache-location .cache/eslint/
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 0
```

### Web build via make -C prog sh
Command inside tools: pnpm --filter @app/web run build

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools /bin/sh
$ vite build
vite v8.3.5 building client environment for production...
transforming...
✓ 1010 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                  0.39 kB │ gzip:   0.26 kB
dist/assets/maplibre-gl-worker-CMkqA50c.mjs    519.37 kB
dist/assets/PointMap-qvkd0SPb.css               71.33 kB │ gzip:  10.25 kB
dist/assets/index-DZT2QG7B.css                 368.76 kB │ gzip: 177.90 kB
dist/assets/PointMap-G_Is_B4J.js             1,070.42 kB │ gzip: 291.26 kB │ map: 2,261.13 kB
dist/assets/index-Bek1zrv3.js                1,182.37 kB │ gzip: 343.60 kB │ map: 5,472.16 kB

[plugin builtin:vite-reporter]
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 2.73s
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 0
```

## Final acceptance and limits
- make -C prog check: final PASS (one correction after initial lint failure); no lint/type weakening.
- make -C prog sh, pnpm --filter @app/web run build: PASS. Existing large-chunk warning reported; no bundle tuning in scope.
- git -C prog diff --check -- apps/web/src/app/styles/tokens.css apps/web/src/shared/ui memory/verification/0063-K02-foundation.md: PASS.
- Final whitespace/newline check of all nine scoped files and baseline preserved-file SHA256: PASS using inline Node in make -C prog sh.
- Changed exactly nine source/report files from the task. Build output generated in existing ignored apps/web/dist by authorized build. Parent plan/status/dashboard unchanged by this agent.
- No browser/visual acceptance performed. K05 must cover rendered variants/sizes/loading/disabled/focus/ref/native type behavior through the common production Storybook. Source review does not claim browser runtime PASS.
- No application page migration, API/DB/dependency/config changes, tests, commit/push or deployment.
