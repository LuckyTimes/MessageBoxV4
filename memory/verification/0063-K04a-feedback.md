# K04a — Modal and feedback primitives

Host: vladimir-CompName. cwd: /home/vladimir/Documents/TakeRoom. Commands via SSH, shell=/bin/sh, login=false, Node only make -C prog sh / Docker.

## Initial state
Eight new component files and this report absent. index.ts exists with accepted K02/K03 exports. Other dirty state preserved.

Preserved files SHA256:

```json
{
  "apps/web/src/shared/ui/ActionTypes.stories.js": "5f7488999bfb5b100579eb10f1b3a4d4c79298ade1f83b3c8eee41ab41f86b23",
  "apps/web/src/shared/ui/Badge.module.css": "7813cbb377607d8af86eef4f5461e3f2173e1b07ee435725f8e3e51812b8b76e",
  "apps/web/src/shared/ui/Badge.tsx": "0148f40c29ecc8be30705e798c5b18a3fa0d87c9a9f713d12f13a491d13ef5e9",
  "apps/web/src/shared/ui/Button.module.css": "7eedf5c06e5611fa25a3a2599d8910a4d3ddf3044f318877fb6fa88a713b31d9",
  "apps/web/src/shared/ui/Button.tsx": "f9dda873df3fdc8f8fe682d3bcb0fd02327350b08222538e4bb3a10f291a5165",
  "apps/web/src/shared/ui/Checkbox.module.css": "5d97d7b86caa6ad94b5367d455682a0ccc00d9a197aa33125f07a910ddfb0f1b",
  "apps/web/src/shared/ui/Checkbox.tsx": "4824270fb0d142c433a8f08b5ca2bb8e1e2908ad7e7af5cb9d711bb75b09de6e",
  "apps/web/src/shared/ui/ContactValue.module.css": "fdf7f3b434c650746c92f1ae539a96abac86d82685ad1cba33a639163f9daba1",
  "apps/web/src/shared/ui/ContactValue.tsx": "6b873fa58b154875d06074331acb6bff0fc056c1da04cde5d038cdae1ad1510e",
  "apps/web/src/shared/ui/FeedbackTypes.stories.js": "6b464e3c328a9277475c9d6a9cd7b2e8be13b610aca33b5a5c6ed3d579fe0ec0",
  "apps/web/src/shared/ui/FieldError.tsx": "5c82fe240b4f1a7c470b491187cff71c21619709905b8b0ff28792d98507ab06",
  "apps/web/src/shared/ui/FieldTypes.stories.js": "e4365a25796905cb6a223c07e2a33e44f576a01173667177439e1acad894e4f5",
  "apps/web/src/shared/ui/IconButton.module.css": "0772db1ecd7cf3632a964e847ad3eb4d5e0cd669a65ba58b9e222ef1d1550330",
  "apps/web/src/shared/ui/IconButton.tsx": "c55d42a50ddaaad290969af2b104b7c8b55e9f704b85b82279aca09c778df169",
  "apps/web/src/shared/ui/SelectField.module.css": "874bf692de5137125ce78ba60d3b1ea323892d2a9e39cc0c42b54724cd447d93",
  "apps/web/src/shared/ui/SelectField.tsx": "d9dd61c5960c6e37189eb747084ebe48d262b3f6da83ea956f5b0c0f0bd22213",
  "apps/web/src/shared/ui/SpecializedTypes.stories.js": "28a031f2809ddaa44e0cf536e72066b104f7aa69ca9e0eb52ff3b08a4c02cbe2",
  "apps/web/src/shared/ui/Switch.module.css": "184206dd9c655bf653d2e655b6bd3cd0e21151a58241a3390734e649970575ac",
  "apps/web/src/shared/ui/Switch.tsx": "caf08ac0bf5a191455f8570b72713468a1598861656deb54bf2a0cad66e3cc13",
  "apps/web/src/shared/ui/TextField.module.css": "039a2c0bd95f996620b577f75c30683d43e3f09711f4b6b9663d55a062c3c27c",
  "apps/web/src/shared/ui/TextField.tsx": "7fff5372014695b460afc376a977616970c7eba1f3ab4d32f6767b0ae1e6f9e6",
  "apps/web/src/shared/ui/UiKit.stories.js": "54b59a3dbd86cbdbe679b11375ce401f55f0f731a56d9724f1821b2a761a679f",
  "apps/web/src/shared/ui/WorkspacePage.module.css": "be4977978e29f41441c87bdf20d439d2b47ff8d50f69d06dc4e679b12d963fcb",
  "apps/web/src/shared/ui/WorkspacePage.tsx": "d73909e4afd05343e7d2271ce1d96ac4a986b2c7e022c29a486412bf8ed0add0",
  "apps/web/src/shared/ui/field-errors.spec.ts": "224f7ba7d90e89055443598595ae11756eee5f84550ad4a763990c3da08642b8",
  "apps/web/src/shared/ui/field-errors.ts": "6b00b779b9be353305723e4b6bbdf50f20b12e5ba5385a75c448c631184b015e",
  "apps/web/src/shared/ui/select-keyboard.ts": "b2293156bb51ca0546863dc16b030c0da1f9407a5ae3890f3d371d89456ce715",
  "apps/web/src/shared/ui/select-types.ts": "aad15cf1df225b3cae2f04c21dc116458fb7c29e3323103575453f965802d062",
  "apps/web/src/shared/ui/use-select-model.ts": "3e3a09de11d89773bb25e5173855b4992a530d957bd8c6c80902989e945f8b17",
  "apps/web/src/app/styles/tokens.css": "23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8",
  "apps/web/src/app/styles/global.css": "faf283837ee2e83a8b387795636ed4e4f031146fa9e6a8eec364f563ebf1e13c",
  "apps/web/src/app/App.tsx": "fe7b3ef674abd410c63eefac4d5b8947d3f9b2c8c06a6e8cd4c5b91f358e3900",
  "apps/web/.storybook/preview.js": "1e6ecc9f29479ee121124d527a26b4481a32744daadea7ef5e49cabcf43220d1",
  "apps/web/package.json": "9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41"
}
```

Original index prefix:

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
export { TextField, type TextFieldProps } from './TextField';
export { Checkbox, type CheckboxProps } from './Checkbox';
export { Switch, type SwitchProps } from './Switch';
export { SelectField, type SelectFieldProps, type SelectOption } from './SelectField';
```

## Gate 1

Command: make -C prog check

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

```
Exit code: 0

## Source review adjustment
The focus selector includes [tabindex], which can also match a disabled button carrying explicit tabindex. K04a explicitly requires disabled controls excluded, so the local filter additionally checks !element.matches(":disabled"). This implements the requested focus contract; no external or existing consumer code changed. A second gate is required after this source adjustment.

## Gate 2 after disabled-tabindex exclusion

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

```
Exit code: 0

## Source/CSS acceptance
- 34 preserved file SHA256 values unchanged; original index prefix preserved. Four components and Props appended as public exports.
- All referenced CSS Module classes exist; no runtime artifacts imports. Exactly eight component files plus index and this report changed.
- Ten source story exports verified: {"Modal":["Interactive"],"Alert":["Info","Success","Warning","Danger","Dismissible"],"Skeleton":["Line","Card"],"EmptyState":["NoBookings","NoResults"]}.
- Modal keeps native showModal/close in an open-only effect, captures previous activeElement before opening, closes on cleanup and returns focus only to connected HTMLElement. onClose identity is not an effect dependency. StrictMode cleanup/reopen follows the same lifecycle. Header is labelled by useId; IconButton has accessible close label. Escape prevents default then calls onClose; backdrop requires target==currentTarget and coordinates outside bounds. Tab loop wraps only boundaries, skips invisible/inert/disabled controls, including disabled explicit tabindex. All refs are read only in effect/event callback.
- Modal CSS preserves 630px width, max viewport bounds, blur backdrop, padding, narrow-width layout and 160ms animation/reduced-motion. Local font/box-sizing/headings replace the required base.css inheritance without global reset.
- Alert danger uses role=alert; other tones status. Mark is decorative, dismiss only exists with callback and receives local class; 28px transparent base override uses .alert > .dismiss without private IconButton classes. Info/success/warning remain neutral.
- Skeleton is aria-hidden span with native width/height defaults and max-width100%; local shimmer/reduced-motion, no fabricated live status.
- EmptyState preserves section/h2, optional description/action; local margins, font, weight650, spacing and narrow-width padding. No demo handlers or business state.

## Reproducible address checks
Through make -C prog sh inline Node: parse first JSON block in this report, recompute crypto SHA256 for each file and compare; parse Original index prefix TS block and assert index.startsWith(prefix); enumerate canonical story exports with /export const (\w+)/g, require total10; scan styles.<name> references and require corresponding local CSS selector; require exports and no artifact imports; check final newline and trailing whitespace for the ten scoped files. All PASS.

## Browser handoff — pending K05
Open/reopen/close/footer/Escape; backdrop vs content/padding click; Tab and Shift+Tab boundaries, including disabled controls with explicit tabindex; return focus and detached opener; title announcement; Alert dismiss/status; Skeleton dimensions/loading composition; EmptyState actions; narrow viewport and reduced-motion. Source review is not browser/runtime evidence.

## Final result
- make -C prog check: PASS on both runs. Second run followed the new disabled-tabindex source adjustment, not an unchanged repeat; no failed gates.
- git -C prog diff --check -- apps/web/src/shared/ui memory/verification/0063-K04a-feedback.md: PASS. Untracked files additionally checked for newline/whitespace via inline Node.
- Prettier ran only on the nine scoped source/CSS/index files, then only Modal.tsx after the focus filter change.
- Preserved SHA256:34/34; story exports:10; source files/report:10.
- No new tests/harness, full suite, build, browser run, API/DB/config/dependency changes, deployment or commit/push. Parent plan/status/dashboard unchanged. Browser acceptance remains K05.
