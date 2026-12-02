# K03a — Fields verification

Host: vladimir-CompName. SSH cwd: /home/vladimir/Documents/TakeRoom. Git root: prog.

## Baseline
K01/K02 accepted by coordinator. Six component files and this report absent; index.ts contains accepted K02 exports. Other dirty changes retained.

Preserved-file SHA256 baseline:

```json
{
  "apps/web/src/app/styles/tokens.css": "23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8",
  "apps/web/src/app/styles/global.css": "faf283837ee2e83a8b387795636ed4e4f031146fa9e6a8eec364f563ebf1e13c",
  "apps/web/src/app/App.tsx": "fe7b3ef674abd410c63eefac4d5b8947d3f9b2c8c06a6e8cd4c5b91f358e3900",
  "apps/web/.storybook/preview.js": "1e6ecc9f29479ee121124d527a26b4481a32744daadea7ef5e49cabcf43220d1",
  "apps/web/package.json": "9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41",
  "apps/web/src/shared/ui/FieldError.tsx": "5c82fe240b4f1a7c470b491187cff71c21619709905b8b0ff28792d98507ab06",
  "apps/web/src/shared/ui/field-errors.ts": "6b00b779b9be353305723e4b6bbdf50f20b12e5ba5385a75c448c631184b015e",
  "apps/web/src/shared/ui/Button.tsx": "f9dda873df3fdc8f8fe682d3bcb0fd02327350b08222538e4bb3a10f291a5165",
  "apps/web/src/shared/ui/Button.module.css": "7eedf5c06e5611fa25a3a2599d8910a4d3ddf3044f318877fb6fa88a713b31d9",
  "apps/web/src/shared/ui/IconButton.tsx": "c55d42a50ddaaad290969af2b104b7c8b55e9f704b85b82279aca09c778df169",
  "apps/web/src/shared/ui/IconButton.module.css": "0772db1ecd7cf3632a964e847ad3eb4d5e0cd669a65ba58b9e222ef1d1550330",
  "apps/web/src/shared/ui/Badge.tsx": "0148f40c29ecc8be30705e798c5b18a3fa0d87c9a9f713d12f13a491d13ef5e9",
  "apps/web/src/shared/ui/Badge.module.css": "7813cbb377607d8af86eef4f5461e3f2173e1b07ee435725f8e3e51812b8b76e"
}
```

Original index exports:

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
export { Button, type ButtonProps } from './Button';
export { IconButton, type IconButtonProps } from './IconButton';
export { Badge, type BadgeProps } from './Badge';
```

## make -C prog check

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

## Source review and preservation

- Compared proposal core TextField/Checkbox/Switch TSX, core.css lines24–37/65–77/112/120–123, base.css, tokens and all13story exports. Production values preserve 48px input,19px checkbox,44×26 switch, typography, selected/disabled/error colors, mobile input and reduced-motion transitions. Only CSS Modules/local inheritance and readonly Props adaptation differ.
- CSS Module class specificity overrides existing zero-specificity :where input/font styles. TextField hover excludes disabled; invalid border follows hover and wins. Each component declares local font/color/box-sizing, and native input/button focus-visible uses the kit outline. No global resets or old token changes.
- TextField spreads native props including ref/name/value/defaultValue/onChange/date/number attributes. Explicit id or useId binds label; aria-describedby combines external/hint/error; error forces aria-invalid otherwise native aria-invalid remains. Required star is decorative. Checkbox preserves native checked/defaultChecked/onChange/ref/aria-invalid; label binds id; hint adds description. Switch controlled checked/onChange(boolean), native disabled, type=button, role=switch, aria-labelledby, decorative thumb; no new state.
- Existing fieldBindings returns invalid/describedBy for old kit. Future TextField/Checkbox consumers map to aria-invalid/aria-describedby, or use TextField error with no external FieldError. External FieldError uses the same explicit id plus -error; do not also pass built-in error. No helper/consumer edits were made.
- SHA256 comparison of all13 baseline files PASS. Prior index exports remain a verbatim prefix. Whitespace/newline of all8 scoped files PASS. Source review is not browser acceptance.

Stories inspected:

```json
{
  "TextField": [
    "Empty",
    "Filled",
    "Error",
    "Required",
    "Disabled",
    "Types"
  ],
  "Checkbox": [
    "Unchecked",
    "Checked",
    "Hint",
    "Disabled"
  ],
  "Switch": [
    "On",
    "Off",
    "Disabled"
  ]
}
```

## Browser handoff to K05
Verify controlled and uncontrolled typing/checking, date/number, label click, keyboard Space, disabled controls, Switch no submit, native ref/id, hint/error/external description links without duplicate ids, focus and reduced motion. No browser PASS claimed; K03b SelectField is not implemented here.

## Commands and final result

All commands executed with shell=/bin/sh, login=false, through ssh taskstree-local and cd -- /home/vladimir/Documents/TakeRoom.

- make -C prog sh: inline Node read proposal sources and wrote only six scoped component files, appended index exports and this report.
- make -C prog sh: pnpm exec prettier --write apps/web/src/shared/ui/TextField.tsx apps/web/src/shared/ui/TextField.module.css apps/web/src/shared/ui/Checkbox.tsx apps/web/src/shared/ui/Checkbox.module.css apps/web/src/shared/ui/Switch.tsx apps/web/src/shared/ui/Switch.module.css apps/web/src/shared/ui/index.ts → PASS.
- make -C prog check → PASS on first run; full output above.
- git -C prog diff --check -- apps/web/src/shared/ui memory/verification/0063-K03a-fields.md → PASS; untracked files additionally checked by inline Node for final newline and /[^\S\n]+\n/.
- Inline Node in make -C prog sh: parse first JSON code block in this report, recompute crypto.createHash("sha256").update(fs.readFileSync(path)).digest("hex") for each baseline path; compare original index TS block as prefix; enumerate story exports with /export const (\w+)/g → all PASS.

Changed exactly eight scoped files. No tests, full suite, new harness, build, browser audit, deployment, API/DB/dependencies/config changes or commit/push. K02 components and older consumers unchanged. Parent plan/status/dashboard maintained by coordinator.
