# K04b — SegmentedControl / Pagination verification

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All operations through ssh taskstree-local, shell=/bin/sh, login=false; Node tooling via Make/Docker.

## Baseline
Four component/CSS paths and report absent. Existing index preserved as prefix; K04a accepted by coordinator. No app consumers changed.

Preserved SHA256:
```json
{
  "apps/web/src/shared/ui/ActionTypes.stories.js": "5f7488999bfb5b100579eb10f1b3a4d4c79298ade1f83b3c8eee41ab41f86b23",
  "apps/web/src/shared/ui/Alert.module.css": "be2905a375c74df68a16e4f6b2479c3adc2e305baaff0fc07c562b3359388a71",
  "apps/web/src/shared/ui/Alert.tsx": "bf39d0c373d1514e38fa3378fe99c4846f2435720e60766a7b80458dbbc97761",
  "apps/web/src/shared/ui/Badge.module.css": "7813cbb377607d8af86eef4f5461e3f2173e1b07ee435725f8e3e51812b8b76e",
  "apps/web/src/shared/ui/Badge.tsx": "0148f40c29ecc8be30705e798c5b18a3fa0d87c9a9f713d12f13a491d13ef5e9",
  "apps/web/src/shared/ui/Button.module.css": "7eedf5c06e5611fa25a3a2599d8910a4d3ddf3044f318877fb6fa88a713b31d9",
  "apps/web/src/shared/ui/Button.tsx": "f9dda873df3fdc8f8fe682d3bcb0fd02327350b08222538e4bb3a10f291a5165",
  "apps/web/src/shared/ui/Checkbox.module.css": "5d97d7b86caa6ad94b5367d455682a0ccc00d9a197aa33125f07a910ddfb0f1b",
  "apps/web/src/shared/ui/Checkbox.tsx": "4824270fb0d142c433a8f08b5ca2bb8e1e2908ad7e7af5cb9d711bb75b09de6e",
  "apps/web/src/shared/ui/ContactValue.module.css": "fdf7f3b434c650746c92f1ae539a96abac86d82685ad1cba33a639163f9daba1",
  "apps/web/src/shared/ui/ContactValue.tsx": "6b873fa58b154875d06074331acb6bff0fc056c1da04cde5d038cdae1ad1510e",
  "apps/web/src/shared/ui/EmptyState.module.css": "d2c85e2194df981d83e3a3e21191f7db34e19c6c9fb56645801b4fe3723f3f54",
  "apps/web/src/shared/ui/EmptyState.tsx": "35894839c06710b4ae84d693e41c376a3bd92a3b197e67167b4069254a47817f",
  "apps/web/src/shared/ui/FeedbackTypes.stories.js": "6b464e3c328a9277475c9d6a9cd7b2e8be13b610aca33b5a5c6ed3d579fe0ec0",
  "apps/web/src/shared/ui/FieldError.tsx": "5c82fe240b4f1a7c470b491187cff71c21619709905b8b0ff28792d98507ab06",
  "apps/web/src/shared/ui/FieldTypes.stories.js": "e4365a25796905cb6a223c07e2a33e44f576a01173667177439e1acad894e4f5",
  "apps/web/src/shared/ui/IconButton.module.css": "0772db1ecd7cf3632a964e847ad3eb4d5e0cd669a65ba58b9e222ef1d1550330",
  "apps/web/src/shared/ui/IconButton.tsx": "c55d42a50ddaaad290969af2b104b7c8b55e9f704b85b82279aca09c778df169",
  "apps/web/src/shared/ui/Modal.module.css": "6f7f92014ace264da15063771d3af7bb67b7e45a98cfc8b3fd1b9213c594e037",
  "apps/web/src/shared/ui/Modal.tsx": "7835f87ee44d0d5834fb4aba1057ec9ade6cf97e7cea5087d89f661cb2d3735b",
  "apps/web/src/shared/ui/SelectField.module.css": "874bf692de5137125ce78ba60d3b1ea323892d2a9e39cc0c42b54724cd447d93",
  "apps/web/src/shared/ui/SelectField.tsx": "d9dd61c5960c6e37189eb747084ebe48d262b3f6da83ea956f5b0c0f0bd22213",
  "apps/web/src/shared/ui/Skeleton.module.css": "3777847180b6e3c55e1f7debf38d05f06032cb81301c4c5864522320c5caa6e8",
  "apps/web/src/shared/ui/Skeleton.tsx": "ccdb358228f693fdb2f2372c73784916d08affed25c93c335b73d5e9448443a5",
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
export { Button, type ButtonProps } from './Button';
export { IconButton, type IconButtonProps } from './IconButton';
export { Badge, type BadgeProps } from './Badge';
export { TextField, type TextFieldProps } from './TextField';
export { Checkbox, type CheckboxProps } from './Checkbox';
export { Switch, type SwitchProps } from './Switch';
export { SelectField, type SelectFieldProps, type SelectOption } from './SelectField';
export { Modal, type ModalProps } from './Modal';
export { Alert, type AlertProps } from './Alert';
export { Skeleton, type SkeletonProps } from './Skeleton';
export { EmptyState, type EmptyStateProps } from './EmptyState';
```

## make check — attempt 1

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

## Source review and preservation
- Preserved files SHA256: 42/42 PASS. Original index exports remain exact prefix.
- New files and report final newline/trailing whitespace PASS; relative TSX imports resolve.
- Source story exports: {"SegmentedControl":["Search","Calendar"],"Pagination":["Interactive","Single","Last"]} (5 total).
- SegmentedControl preserves readonly options/value/onChange/optional label, default label, stable value keys, controlled aria-checked and current-or-first roving tabIndex. The source key mapping is extracted into private segmentDestination only to respect function length; six mappings and modulo behavior unchanged. Callback and focus occur only in key/click handlers. Empty options creates no buttons/handler calls; missing value tabs first. Arrow wrapping and Home/End use the original targets. Enter/Space remain native clicks. No disabled API introduced.
- Search story: two specialist/space options; Calendar story: day/week/month; both compatible with controlled contract.
- Pagination preserves count max(1,floor(pageCount)) and current clamp/floor. First disables previous, last disables next, single disables both. Interactive/Single/Last source props preserved; callbacks only on click, not during normalization/render. Native Button supplies type=button and actual disabled.
- CSS preserves segmented 5px gap/padding,14px outer radius,46px minimum controls,11px inner radius,selected white/#ddd/#252525 shadow; narrow width <=600px uses10px12px padding/font13. Pagination preserves22px gap/font13 and disabled white/border/text/opacity. Local typography, box-sizing, focus3px/offset3 and button touch styles replace needed global base rules without importing reset. Scoped .pagination button:disabled outranks Button module disabled selector.

## K05 browser handoff
ArrowRight/Down/Left/Up wrapping, Home/End, Tab roving, Enter/Space, selected announcement/focus; missing value and empty options; pagination first/middle/last/single, controlled updates/disabled/focus, desktop/mobile. This is source review, not browser evidence.

## Commands and final result
- Creation/source review ran as inline Node through make -C prog sh, with direct SSH project cwd.
- pnpm exec prettier --write apps/web/src/shared/ui/SegmentedControl.tsx apps/web/src/shared/ui/SegmentedControl.module.css apps/web/src/shared/ui/Pagination.tsx apps/web/src/shared/ui/Pagination.module.css apps/web/src/shared/ui/index.ts via make -C prog sh.
- make -C prog check: PASS first run, exit0; log above. No source changes after check.
- git -C prog diff --check -- apps/web/src/shared/ui/SegmentedControl.tsx apps/web/src/shared/ui/SegmentedControl.module.css apps/web/src/shared/ui/Pagination.tsx apps/web/src/shared/ui/Pagination.module.css apps/web/src/shared/ui/index.ts memory/verification/0063-K04b-navigation.md: PASS. New untracked files additionally checked inline Node.
- Reproduce preservation: parse first JSON fenced block, compare each crypto.createHash("sha256").update(fs.readFileSync(path)).digest("hex"); compare original TS fenced block with index.ts startsWith; enumerate story exports with /export const (\w+)/g; check final newline and /[^\S\n]+\n/. All PASS.
- Exactly six scoped files changed/created. No page/consumer/global CSS/ThemeProvider/dependency/config/API/DB changes; no full build/suite, browser/harness/new tests, deployment or commit/push. Parent plan/status/dashboard unchanged.
