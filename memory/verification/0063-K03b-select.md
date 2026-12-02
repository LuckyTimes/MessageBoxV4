# K03b — SelectField implementation

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All operations via SSH local and Make/Docker.

## Baseline
Five component targets and this report were absent. index.ts already included accepted K02/K03a exports and is preserved as prefix.

{
  "hashes": {
    "apps/web/src/app/styles/global.css": "faf283837ee2e83a8b387795636ed4e4f031146fa9e6a8eec364f563ebf1e13c",
    "apps/web/src/app/styles/tokens.css": "23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8",
    "apps/web/src/app/App.tsx": "fe7b3ef674abd410c63eefac4d5b8947d3f9b2c8c06a6e8cd4c5b91f358e3900",
    "apps/web/.storybook/preview.js": "1e6ecc9f29479ee121124d527a26b4481a32744daadea7ef5e49cabcf43220d1",
    "apps/web/package.json": "9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41",
    "apps/web/src/shared/ui/Button.tsx": "f9dda873df3fdc8f8fe682d3bcb0fd02327350b08222538e4bb3a10f291a5165",
    "apps/web/src/shared/ui/Button.module.css": "7eedf5c06e5611fa25a3a2599d8910a4d3ddf3044f318877fb6fa88a713b31d9",
    "apps/web/src/shared/ui/IconButton.tsx": "c55d42a50ddaaad290969af2b104b7c8b55e9f704b85b82279aca09c778df169",
    "apps/web/src/shared/ui/IconButton.module.css": "0772db1ecd7cf3632a964e847ad3eb4d5e0cd669a65ba58b9e222ef1d1550330",
    "apps/web/src/shared/ui/Badge.tsx": "0148f40c29ecc8be30705e798c5b18a3fa0d87c9a9f713d12f13a491d13ef5e9",
    "apps/web/src/shared/ui/Badge.module.css": "7813cbb377607d8af86eef4f5461e3f2173e1b07ee435725f8e3e51812b8b76e",
    "apps/web/src/shared/ui/TextField.tsx": "7fff5372014695b460afc376a977616970c7eba1f3ab4d32f6767b0ae1e6f9e6",
    "apps/web/src/shared/ui/TextField.module.css": "039a2c0bd95f996620b577f75c30683d43e3f09711f4b6b9663d55a062c3c27c",
    "apps/web/src/shared/ui/Checkbox.tsx": "4824270fb0d142c433a8f08b5ca2bb8e1e2908ad7e7af5cb9d711bb75b09de6e",
    "apps/web/src/shared/ui/Checkbox.module.css": "5d97d7b86caa6ad94b5367d455682a0ccc00d9a197aa33125f07a910ddfb0f1b",
    "apps/web/src/shared/ui/Switch.tsx": "caf08ac0bf5a191455f8570b72713468a1598861656deb54bf2a0cad66e3cc13",
    "apps/web/src/shared/ui/Switch.module.css": "184206dd9c655bf653d2e655b6bd3cd0e21151a58241a3390734e649970575ac",
    "apps/web/src/shared/ui/FieldError.tsx": "5c82fe240b4f1a7c470b491187cff71c21619709905b8b0ff28792d98507ab06",
    "apps/web/src/shared/ui/field-errors.ts": "6b00b779b9be353305723e4b6bbdf50f20b12e5ba5385a75c448c631184b015e"
  },
  "index": "export { WorkspacePage } from './WorkspacePage';\nexport { ContactValue } from './ContactValue';\nexport { FieldError } from './FieldError';\nexport {\n  FieldValidationError,\n  fieldErrorsFrom,\n  fieldBindings,\n  useFieldValidation,\n  type FieldErrors,\n} from './field-errors';\nexport { Button, type ButtonProps } from './Button';\nexport { IconButton, type IconButtonProps } from './IconButton';\nexport { Badge, type BadgeProps } from './Badge';\nexport { TextField, type TextFieldProps } from './TextField';\nexport { Checkbox, type CheckboxProps } from './Checkbox';\nexport { Switch, type SwitchProps } from './Switch';\n"
}

## Source review
- Four source story exports: Interactive, Empty, Error, Disabled. No story/demo data imported into production.
- Props retained: controlled value/onChange, readonly options, label/hint/error/disabled/name/className. Types adapted to Readonly object types, no interface/loose casts.
- Model/keyboard algorithms unchanged: enabled index filtering, selected/first/last expansion, focus effect, outside pointer cleanup, option selection callback and trigger focus.
- Arrow cycle/Home/End/typeahead700ms/Russian prefix/Escape prevent+stop/Tab native progression preserved. Enter/Space use native button clicks.
- Label/combobox/listbox/option ids, selected and describedby relations preserved with useId. Hidden named input preserves value/disabled. Blur closes outside root.
- CSS Modules replace only scoped field/select classes; local font/color/box-sizing/focus/touch rules replace previously inherited base rules. Selected/hover/disabled/error/expanded cascade matches proposal; long value ellipsis and hint/error :has offsets preserved.
- Existing fieldBindings invalid/describedBy must not be spread onto SelectField. Future consumers use built-in error and avoid duplicate external FieldError.

## Deferred K05 browser acceptance
Keyboard open/choose, disabled skip/all-disabled/empty, Home/End/typeahead/Escape/Tab/Shift+Tab, outside pointer/blur, two instances/unique IDs, named hidden input, controlled updates, error/hint accessible descriptions, narrow width. Source review is not browser acceptance.

## Checks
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

/workspace/apps/web/src/shared/ui/SelectField.tsx
   55:8   error  Function 'SelectField' has too many lines (60). Maximum allowed is 50                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     max-lines-per-function
   62:12  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:62:12
  60 |   return (
  61 |     <div
> 62 |       ref={model.root}
     |            ^^^^^^^^^^ Cannot access ref value during render
  63 |       className={[styles.field, className].join(' ')}
  64 |       onBlur={(event) => {
  65 |         if (!event.currentTarget.contains(event.relatedTarget)) model.setOpen(false);                                                               react-hooks/refs
   73:14  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:73:14
  71 |       {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
  72 |       <button
> 73 |         ref={model.trigger}
     |              ^^^^^^^^^^^^^ Cannot access ref value during render
  74 |         id={id}
  75 |         type="button"
  76 |         className={styles.trigger}                                                                   react-hooks/refs
   81:24  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:81:24
  79 |         aria-describedby={descriptions(id, props)}
  80 |         aria-invalid={error ? true : undefined}
> 81 |         aria-expanded={model.open}
     |                        ^^^^^^^^^^ Cannot access ref value during render
  82 |         aria-haspopup="listbox"
  83 |         aria-controls={model.open ? `${id}-list` : undefined}
  84 |         disabled={disabled}     react-hooks/refs
   83:24  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:83:24
  81 |         aria-expanded={model.open}
  82 |         aria-haspopup="listbox"
> 83 |         aria-controls={model.open ? `${id}-list` : undefined}
     |                        ^^^^^^^^^^ Cannot access ref value during render
  84 |         disabled={disabled}
  85 |         onKeyDown={(event) => {
  86 |           if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {  react-hooks/refs
  101:37  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:101:37
   99 |         </svg>
  100 |       </button>
> 101 |       <SelectOptions id={id} model={model} props={props} />
      |                                     ^^^^^ Cannot access ref value during render
  102 |       {hint && (
  103 |         <p className={styles.hint} id={`${id}-hint`}>
  104 |           {hint}                                                                  react-hooks/refs

✖ 6 problems (6 errors, 0 warnings)

[ELIFECYCLE] Command failed with exit code 1.
[ELIFECYCLE] Command failed with exit code 1.

make: *** [Makefile:45: check] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

First check: typecheck PASS; lint found max-lines SelectField and react-hooks/refs on direct model.root/trigger JSX ref members. Adaptation: private SelectTrigger separates trigger responsibility; callback refs assign current during React commit callbacks, never during render. No suppression, behavior changes or extra files. Initial formatting command also caught a nested type transformation syntax error before check; corrected from canonical source.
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

/workspace/apps/web/src/shared/ui/SelectField.tsx
  61:9  error  Error: This value cannot be modified

Modifying component props or hook arguments is not allowed. Consider using a local variable instead.

/workspace/apps/web/src/shared/ui/SelectField.tsx:61:9
  59 |     <button
  60 |       ref={(element) => {
> 61 |         model.trigger.current = element;
     |         ^^^^^^^^^^^^^ `model` cannot be modified
  62 |       }}
  63 |       id={id}
  64 |       type="button"                                                                                react-hooks/immutability
  99:9  error  Error: This value cannot be modified

Modifying a value returned from a hook is not allowed. Consider moving the modification into the hook where the value is constructed.

/workspace/apps/web/src/shared/ui/SelectField.tsx:99:9
   97 |     <div
   98 |       ref={(element) => {
>  99 |         model.root.current = element;
      |         ^^^^^^^^^^ `model` cannot be modified
  100 |       }}
  101 |       className={[styles.field, className].join(' ')}
  102 |       onBlur={(event) => {  react-hooks/immutability

✖ 2 problems (2 errors, 0 warnings)

[ELIFECYCLE] Command failed with exit code 1.
[ELIFECYCLE] Command failed with exit code 1.

make: *** [Makefile:45: check] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Second check: types PASS, lint rejected mutation through a hook-returned object. Ref assignments moved to private useSelectRefs in use-select-model.ts, which owns the refs and exposes binding callbacks. Binding occurs during React commit, as object refs did; keyboard and external props unchanged. This is an internal lint-compatible adaptation, not a new product abstraction.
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

/workspace/apps/web/src/shared/ui/SelectField.tsx
   60:12  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:60:12
  58 |   return (
  59 |     <button
> 60 |       ref={model.bindTrigger}
     |            ^^^^^^^^^^^^^^^^^ Cannot access ref value during render
  61 |       id={id}
  62 |       type="button"
  63 |       className={styles.trigger}                                                                                                                                                                                                     react-hooks/refs
   68:22  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:68:22
  66 |       aria-describedby={descriptions(id, props)}
  67 |       aria-invalid={error ? true : undefined}
> 68 |       aria-expanded={model.open}
     |                      ^^^^^^^^^^ Cannot access ref value during render
  69 |       aria-haspopup="listbox"
  70 |       aria-controls={model.open ? `${id}-list` : undefined}
  71 |       disabled={disabled}                                                                      react-hooks/refs
   70:22  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:70:22
  68 |       aria-expanded={model.open}
  69 |       aria-haspopup="listbox"
> 70 |       aria-controls={model.open ? `${id}-list` : undefined}
     |                      ^^^^^^^^^^ Cannot access ref value during render
  71 |       disabled={disabled}
  72 |       onKeyDown={(event) => {
  73 |         if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {                                                                   react-hooks/refs
   96:12  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:96:12
  94 |   return (
  95 |     <div
> 96 |       ref={model.bindRoot}
     |            ^^^^^^^^^^^^^^ Cannot access ref value during render
  97 |       className={[styles.field, className].join(' ')}
  98 |       onBlur={(event) => {
  99 |         if (!event.currentTarget.contains(event.relatedTarget)) model.setOpen(false);                                                                                                          react-hooks/refs
  106:37  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:106:37
  104 |       </label>
  105 |       {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
> 106 |       <SelectTrigger id={id} model={model} props={props} />
      |                                     ^^^^^ Cannot access ref value during render
  107 |       <SelectOptions id={id} model={model} props={props} />
  108 |       {hint && (
  109 |         <p className={styles.hint} id={`${id}-hint`}>    react-hooks/refs
  107:37  error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

/workspace/apps/web/src/shared/ui/SelectField.tsx:107:37
  105 |       {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
  106 |       <SelectTrigger id={id} model={model} props={props} />
> 107 |       <SelectOptions id={id} model={model} props={props} />
      |                                     ^^^^^ Cannot access ref value during render
  108 |       {hint && (
  109 |         <p className={styles.hint} id={`${id}-hint`}>
  110 |           {hint}  react-hooks/refs

✖ 6 problems (6 errors, 0 warnings)

[ELIFECYCLE] Command failed with exit code 1.
[ELIFECYCLE] Command failed with exit code 1.

make: *** [Makefile:45: check] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

## Final result — BLOCKED

Three make -C prog check attempts: all TypeScript checks PASS; ESLint FAIL. Attempt1: max-lines and react-hooks/refs. Attempt2: react-hooks/immutability. Attempt3: six react-hooks/refs errors remain for model.bindRoot/bindTrigger and downstream model rendering. No fourth attempt performed, per task limit; coordinator notified.

Implementation is NOT accepted and not ready for K05. Seven scoped files retained for review; previous component/consumer files unchanged. No suppression, dependencies, API/DB/config changes, test/harness/story/build/browser execution, commit or push.

Potential unverified continuation: separate JSX ref callbacks/state from the model object and avoid passing a ref-bearing object through child props. This is a hypothesis, not a tested fix; attempt counter remains three.

Commands executed through ssh taskstree-local with cd -- /home/vladimir/Documents/TakeRoom:
- make -C prog sh with inline Node: creation/adaptation of scoped files, SHA256 baseline, source review and whitespace checks.
- make -C prog sh with pnpm exec prettier --write on the six code files: final PASS; initial nested-type transform parse failure fixed before first check.
- make -C prog check: three attempts, outputs above, final exit2.
- git -C prog diff --check -- apps/web/src/shared/ui memory/verification/0063-K03b-select.md: PASS.

Baseline verification uses JSON in this report: SHA256 each baseline.hashes path via crypto.createHash; current index must startWith baseline.index; all7scoped files must end in newline and have no /[^\S\n]+\n/. Four original story exports are Interactive/Empty/Error/Disabled. Browser acceptance remains deferred to K05, not executed.
