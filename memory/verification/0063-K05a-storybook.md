# K05a — Production Storybook actions and fields

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All work via direct SSH, Make/Docker; no VM project files.

## Preserved baseline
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
  "apps/web/src/shared/ui/Pagination.module.css": "592784b079c1818dc74fd3fb96eca3e723b30e8a37650229d1a1d17d71d3b4a7",
  "apps/web/src/shared/ui/Pagination.tsx": "038ae719b6e9100d558b7f162165cbf71ea40495dc8e1c665688b832cbd1bcb9",
  "apps/web/src/shared/ui/SegmentedControl.module.css": "7649d9d9f31e20305492c42086710e3a640c7fe462cb8816c22d433393fa17b6",
  "apps/web/src/shared/ui/SegmentedControl.tsx": "db1a10e0309f149ac2822bd327a930ef83a06a9683f43ac52bdcdbe23ec1a46f",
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
  "apps/web/src/shared/ui/index.ts": "144ba4252655a4c66c45683c95e343f5e32f538794e970ea766effe45e04a345",
  "apps/web/src/shared/ui/select-keyboard.ts": "b2293156bb51ca0546863dc16b030c0da1f9407a5ae3890f3d371d89456ce715",
  "apps/web/src/shared/ui/select-types.ts": "aad15cf1df225b3cae2f04c21dc116458fb7c29e3323103575453f965802d062",
  "apps/web/src/shared/ui/use-select-model.ts": "3e3a09de11d89773bb25e5173855b4992a530d957bd8c6c80902989e945f8b17",
  "apps/web/.storybook/main.js": "39cf47b845955cf05599d9db9a032e8e60a028ffc4390d1e76aa964330db2280",
  "apps/web/package.json": "9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41",
  "apps/web/src/app/styles/tokens.css": "23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8"
}
```

Old story IDs:
```json
[]
```

Original preview:
```js
import { createElement } from 'react';
import { ThemeProvider } from '@taskstree/voice-ui-kit';
import '@taskstree/voice-ui-kit/styles.css';

export default {
  parameters: { layout: 'padded' },
  decorators: [
    (Story) =>
      createElement(
        ThemeProvider,
        { theme: 'warm-light-v2', accent: 'cobalt' },
        createElement(Story),
      ),
  ],
};

```

Installed context API (StoryContext extends StoryIdentifier), chunk-CdMoRv3z.d.ts:
```ts
interface StoryIdentifier {
  componentId: ComponentId;
  title: ComponentTitle$1;
  /** @deprecated */
  kind: ComponentTitle$1;
  id: StoryId$2;
  name: StoryName$1;
  /** @deprecated */
  story: StoryName$1;
  tags: Tag$2[];
}
interface Parameters$1 {
  [name: string]: any;
}
interface StrictParameters {
  [name: string]: unknown;
}
type ControlType = 'object' | 'boolean' | 'check' | 'inline-check' | 'radio' | 'inline-radio' | 'select' | 'multi-select' | 'number' | 'range' | 'file' | 'color'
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

Exit: 0
```

## Storybook build — attempt 1
```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools /bin/sh
$ storybook build -o dist/storybook --disable-telemetry

┌  Building storybook v10.6.2
│
◇  Cleaning outputDir: dist/storybook
│
◇  Loading presets
│
◇  Building manager..
(node:41) [DEP0205] DeprecationWarning: `module.register()` is deprecated. Use `module.registerHooks()` instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
│
●  Building open services..
│
●  Building preview..
│  Vite vite v8.3.5 building client environment for production...
transforming...
✓ 933 modules transformed.
rendering chunks...
computing gzip size...
│  Vite dist/storybook/iframe.html
│  18.82 kB │ gzip:   5.31 kB
│  dist/storybook/assets/maplibre-gl-worker-CMkqA50c.mjs
│  519.37 kB
│  dist/storybook/assets/PractitionerDetails-CK1HT1td.css
│  0.06 kB │ gzip:   0.08 kB
│  dist/storybook/assets/RoomCard-CEgy35MV.css
│  0.16 kB │ gzip:   0.14 kB
│  dist/storybook/assets/RentalTermsForm-9u-tXjwS.css
│  0.36 kB │ gzip:   0.25 kB
│  dist/storybook/assets/HoldingForm-BLNHgCCx.css
│  0.38 kB │ gzip:   0.24 kB
│  dist/storybook/assets/RoomForm-CGpwRRVp.css
│  0.61 kB │ gzip:   0.35 kB
│  dist/storybook/assets/PractitionerSchedule-DeswnYc2.css
│  0.67 kB │ gzip:   0.33 kB
│  dist/storybook/assets/RoomSchedule-B_Imrms_.css
│  0.68 kB │ gzip:   0.34 kB
│  dist/storybook/assets/LocationEditor-BwHR7457.css
│  0.75 kB │ gzip:   0.37 kB
│  dist/storybook/assets/ActivityForm-Dnx0yIHG.css
│  0.76 kB │ gzip:   0.35 kB
│  dist/storybook/assets/ProfileEditors-BIfIADrQ.css
│  0.87 kB │ gzip:   0.37 kB
│  dist/storybook/assets/PractitionerCalendar-0Z2zl-NP.css
│  1.11 kB │ gzip:   0.45 kB
│  dist/storybook/assets/OwnerCalendar-DSuqui6L.css
│  1.58 kB │ gzip:   0.59 kB
│  dist/storybook/assets/PublicPageContent-CEFLo3YV.css
│  1.68 kB │ gzip:   0.60 kB
│  dist/storybook/assets/Booking-DvfXFFXr.css
│  1.70 kB │ gzip:   0.51 kB
│  dist/storybook/assets/AvailabilityGrid-Dus8zwGr.css
│  2.89 kB │ gzip:   0.91 kB
│  dist/storybook/assets/PublicPlace-J_NP5-dU.css
│  4.03 kB │ gzip:   1.15 kB
│  dist/storybook/assets/LocationSearch-jcu_TYvd.css
│  4.64 kB │ gzip:   1.21 kB
│  dist/storybook/assets/PractitionerSearch-dybvsYT8.css
│  4.75 kB │ gzip:   1.24 kB
│  dist/storybook/assets/calendar-IBv_hq_p.css
│  13.49 kB │ gzip:   3.02 kB
│  dist/storybook/assets/ui-BgGOk8hb.css
│  15.50 kB │ gzip:   3.34 kB
│  dist/storybook/assets/PointMap-qvkd0SPb.css
│  71.33 kB │ gzip:  10.25 kB
│  dist/storybook/assets/iframe-J3RGdQ8a.css
│  316.21 kB │ gzip: 168.18 kB
│  dist/storybook/assets/iframe-Bj1rzb9B.js
│  0.04 kB │ gzip:   0.06 kB
│  dist/storybook/assets/LocationEditor.module-Bz254ZGT.js
│  0.20 kB │ gzip:   0.18 kB
│  dist/storybook/assets/invalidate-availability-CRlDWbKv.js
│  0.38 kB │ gzip:   0.27 kB
│  dist/storybook/assets/PublicPageContent.module-Bt0Xp4zH.js
│  0.40 kB │ gzip:   0.27 kB
│  dist/storybook/assets/jsx-runtime-MKhVqBIO.js
│  0.43 kB │ gzip:   0.30 kB
│  dist/storybook/assets/AddressPicker.stories-D9NkimEg.js
│  0.50 kB │ gzip:   0.34 kB
│  dist/storybook/assets/IconButton.stories-Dkwt9OQM.js
│  0.70 kB │ gzip:   0.48 kB
│  dist/storybook/assets/Badge.stories-D3NzLYb5.js
│  0.77 kB │ gzip:   0.47 kB
│  dist/storybook/assets/Switch.stories-pOZdX6X5.js
│  0.90 kB │ gzip:   0.55 kB
│  dist/storybook/assets/SpecializedTypes.stories-CORTvFiZ.js
│  0.98 kB │ gzip:   0.54 kB
│  dist/storybook/assets/UiKit.stories-Dn04y1LX.js
│  1.01 kB │ gzip:   0.59 kB
│  dist/storybook/assets/rolldown-runtime-sJBDdmOt.js
│  1.20 kB │ gzip:   0.67 kB
│  dist/storybook/assets/Checkbox.stories-B3spNs2C.js
│  1.33 kB │ gzip:   0.78 kB
│  dist/storybook/assets/ActionTypes.stories-BOvCV6-e.js
│  1.58 kB │ gzip:   0.78 kB
│  dist/storybook/assets/PublicAssociations.stories-CCwnMd3h.js
│  1.62 kB │ gzip:   0.92 kB
│  dist/storybook/assets/preload-helper-2GovK0wV.js
│  1.64 kB │ gzip:   0.87 kB
│  dist/storybook/assets/RoomCard.stories-DnEbYSnT.js
│  1.66 kB │ gzip:   0.90 kB
│  dist/storybook/assets/api-BUfUpVxl.js
│  1.66 kB │ gzip:   0.84 kB
│  dist/storybook/assets/SavedMap.stories-sz45kQXg.js
│  1.69 kB │ gzip:   0.89 kB
│  dist/storybook/assets/UnsavedChanges.stories-BFhOLz7a.js
│  1.75 kB │ gzip:   0.82 kB
│  dist/storybook/assets/booking-context-CkyfiQRX.js
│  1.77 kB │ gzip:   0.91 kB
│  dist/storybook/assets/TextField.stories-ByZPfYPr.js
│  2.07 kB │ gzip:   0.99 kB
│  dist/storybook/assets/FeedbackTypes.stories-BJ1VPBjP.js
│  2.08 kB │ gzip:   0.95 kB
│  dist/storybook/assets/Button.stories-FOS4fVlj.js
│  2.10 kB │ gzip:   0.99 kB
│  dist/storybook/assets/AvailabilityGrid.stories-B6du5LQE.js
│  2.41 kB │ gzip:   1.21 kB
│  dist/storybook/assets/SelectField.stories-ddwq4im_.js
│  2.45 kB │ gzip:   1.12 kB
│  dist/storybook/assets/useMutation-w4kqm3xa.js
│  2.53 kB │ gzip:   1.06 kB
│  dist/storybook/assets/navigation-BJdpoc0r.js
│  2.79 kB │ gzip:   1.38 kB
│  dist/storybook/assets/HoldingDetails.stories-8nLg2FV8.js
│  2.85 kB │ gzip:   1.28 kB
│  dist/storybook/assets/FieldTypes.stories-CMASwRta.js
│  2.89 kB │ gzip:   1.23 kB
│  dist/storybook/assets/calendar-CSjJjS6E.js
│  3.30 kB │ gzip:   1.58 kB
│  dist/storybook/assets/PractitionerDetails.stories-tpzef79T.js
│  3.70 kB │ gzip:   1.53 kB
│  dist/storybook/assets/AuthForms.stories-CGyDCc9e.js
│  3.77 kB │ gzip:   1.46 kB
│  dist/storybook/assets/AccountLifecycle.stories-DfoV1Uy2.js
│  4.14 kB │ gzip:   1.90 kB
│  dist/storybook/assets/Servicing.stories-DdPFddEr.js
│  4.37 kB │ gzip:   2.04 kB
│  dist/storybook/assets/Bookings.stories-LlkLNVrW.js
│  4.48 kB │ gzip:   2.06 kB
│  dist/storybook/assets/PractitionerCalendar.stories-Bh888sFK.js
│  5.07 kB │ gzip:   2.22 kB
│  dist/storybook/assets/RoomForm.stories-BQc2m5bq.js
│  5.13 kB │ gzip:   2.20 kB
│  dist/storybook/assets/AddressPicker-BIqb1XZh.js
│  5.15 kB │ gzip:   1.91 kB
│  dist/storybook/assets/HoldingForm.stories-_a1T_Xvx.js
│  5.50 kB │ gzip:   2.38 kB
│  dist/storybook/assets/AdminAccountForms.stories-DDsQorGe.js
│  5.53 kB │ gzip:   2.22 kB
│  dist/storybook/assets/PublicPractitionerContent.stories-kOzUpwpx.js
│  6.00 kB │ gzip:   2.45 kB
│  dist/storybook/assets/EquipmentForm.stories-CFmS4fpP.js
│  6.30 kB │ gzip:   2.65 kB
│  dist/storybook/assets/ActivityForm.stories-D0FnDfXB.js
│  6.34 kB │ gzip:   2.68 kB
│  dist/storybook/assets/RentalTermsForm.stories-Y0YGp6y1.js
│  7.15 kB │ gzip:   3.04 kB
│  dist/storybook/assets/LocationForm.stories-BF8JBNj7.js
│  7.25 kB │ gzip:   2.96 kB
│  dist/storybook/assets/useQuery-DMT3_BlF.js
│  8.52 kB │ gzip:   3.18 kB
│  dist/storybook/assets/CityPicker.stories-DAgagQUF.js
│  8.93 kB │ gzip:   3.49 kB
│  dist/storybook/assets/ServiceForm.stories-BAsLEEkn.js
│  9.53 kB │ gzip:   3.46 kB
│  dist/storybook/assets/PractitionerSchedule.stories-DHvD--o8.js
│  9.65 kB │ gzip:   3.72 kB
│  dist/storybook/assets/RoomSchedule.stories-DvuN6z9H.js
│  10.12 kB │ gzip:   3.88 kB
│  dist/storybook/assets/PractitionerSearch.stories-acsx2oBQ.js
│  11.31 kB │ gzip:   4.22 kB
│  dist/storybook/assets/react-dom-CwkDzVs4.js
│  11.67 kB │ gzip:   4.08 kB
│  dist/storybook/assets/LocationSearch.stories-OGvaN-q0.js
│  11.93 kB │ gzip:   4.55 kB
│  dist/storybook/assets/Publication.stories-B5U6xDd5.js
│  12.69 kB │ gzip:   4.51 kB
│  dist/storybook/assets/Associations.stories-CMPAR_VA.js
│  12.73 kB │ gzip:   4.57 kB
│  dist/storybook/assets/ui-CtTLzwrF.js
│  13.57 kB │ gzip:   4.88 kB
│  dist/storybook/assets/Booking.stories-DlRteZ7a.js
│  13.80 kB │ gzip:   5.11 kB
│  dist/storybook/assets/errors-DN4dCSpQ.js
│  13.81 kB │ gzip:   4.76 kB
│  dist/storybook/assets/ProfileEditors.stories-Da-txneV.js
│  13.95 kB │ gzip:   4.94 kB
│  dist/storybook/assets/OwnerCalendar.stories-C8pU8AqA.js
│  14.43 kB │ gzip:   5.15 kB
│  dist/storybook/assets/PublicPlace.stories-DJxTI5-d.js
│  16.64 kB │ gzip:   5.98 kB
│  dist/storybook/assets/queryClient-lRtsVxrC.js
│  26.00 kB │ gzip:   7.79 kB
│  dist/storybook/vite-inject-mocker-entry.js
│  27.75 kB │ gzip:   9.66 kB
│  dist/storybook/assets/luxon-e0WbCAg5.js
│  70.70 kB │ gzip:  22.34 kB
│  dist/storybook/assets/lib-BmyNcaSA.js
│  97.50 kB │ gzip:  32.07 kB
│  dist/storybook/assets/src-CtneHQaA.js
│  98.10 kB │ gzip:  28.28 kB
│  dist/storybook/assets/AvailabilityGrid-DEFxzD16.js
│  192.21 kB │ gzip:  57.29 kB
│  dist/storybook/assets/react-18-DF1oqrrC.js
│  207.50 kB │ gzip:  65.12 kB
│  dist/storybook/assets/PointMap-kv7Oc5-W.js
│  1,072.15 kB │ gzip: 293.71 kB
│  dist/storybook/assets/iframe-C0rHAuGF.js
│  1,333.02 kB │ gzip: 385.45 kB

│
▲  Vite [plugin builtin:vite-reporter]
│  (!) Some chunks are larger than 500 kB after minification. Consider:
│  - Using dynamic import() to code-split the application
│  - Use build.rolldownOptions.output.codeSplitting to improve chunking:
│  ]8;;https://rolldown.rs/reference/OutputOptions.codeSplittinghttps://rolldown.rs/reference/OutputOptions.codeSplitting]8;;
│  - Adjust chunk size limit for this warning via
│  build.chunkSizeWarningLimit.
│  Vite ✓ built in 5.96s
│
◇  Output directory: /workspace/apps/web/dist/storybook
│
└  Storybook build completed successfully

make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit: 0
```

## Browser probe A source (inline Make/Docker)
```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const report='memory/verification/0063-K05a-storybook.md';
const root=resolve('apps/web/dist/storybook'),index=JSON.parse(await readFile(root+'/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title.startsWith('TakeRoom/Anthropic/'));
const expected={Button:7,IconButton:3,Badge:4,TextField:6,Checkbox:4,Switch:3,SelectField:4};
for(const [c,n] of Object.entries(expected))assert.ok(entries.filter(e=>e.title==='TakeRoom/Anthropic/'+c).length>=n,c);
assert.equal(new Set(Object.keys(index.entries)).size,Object.keys(index.entries).length);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
let browser;const results=[],errors=[],resources=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(error){results.push({name,status:'FAIL',error:error.message});}}
try{
 browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push(r.status()+' '+r.url());});
 async function go(c,name){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+c&&x.name===name);assert.ok(e,c+' '+name);await page.goto(base+'/iframe.html?id='+e.id+'&viewMode=story');await page.locator('#storybook-root > *').first().waitFor();return e;}
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  for(const e of entries)await check('render-'+viewport.width+'-'+e.id,async()=>{await page.goto(base+'/iframe.html?id='+e.id+'&viewMode=story');await page.locator('#storybook-root > *').first().waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);});
 }
 await page.setViewportSize({width:1440,height:1000});
 await check('button-variants-size-focus',async()=>{
  const variants=[['Основная','rgb(49, 85, 207)'],['Вторичная','rgb(255, 255, 255)'],['Без рамки','rgba(0, 0, 0, 0)'],['Опасное действие','rgb(255, 245, 243)']];
  for(const [name,color] of variants){await go('Button',name);const b=page.getByRole('button');assert.equal(await b.evaluate(e=>getComputedStyle(e).backgroundColor),color);assert.ok((await b.evaluate(e=>getComputedStyle(e).fontFamily)).includes('system-ui'));await page.keyboard.press('Tab');assert.equal(await b.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');}
  await go('Button','Размеры');const heights=await page.getByRole('button').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height));assert.equal(heights[0],36);assert.equal(heights[1],48);assert.equal(heights[2],54);
 });
 await check('button-native-submit-loading-disabled',async()=>{await go('Button','Native Form');await page.getByRole('button',{name:'Обычная',exact:true}).click();assert.equal(await page.locator('output').innerText(),'Отправок: 0');await page.getByRole('button',{name:'Отправить',exact:true}).click();assert.equal(await page.locator('output').innerText(),'Отправок: 1');assert.equal(await page.getByRole('button',{name:'Отключена'}).isDisabled(),true);const loading=page.getByRole('button',{name:'Загрузка'});assert.equal(await loading.isDisabled(),true);assert.equal(await loading.getAttribute('aria-busy'),'true');assert.equal(await loading.locator('[aria-hidden="true"]').count(),1);});
 await check('icon-name-decorative-disabled',async()=>{await go('IconButton','Следующий период');const b=page.getByRole('button',{name:'Следующий период'});assert.equal(await b.getAttribute('type'),'button');assert.equal(await b.locator('[aria-hidden="true"] svg').count(),1);await go('IconButton','Недоступна');assert.equal(await page.getByRole('button',{name:'Закрыть'}).isDisabled(),true);});
 await check('badge-tones-readable',async()=>{for(const name of ['Нейтральный','Опубликовано','Ожидает','Отменено']){await go('Badge',name);assert.ok((await page.locator('#storybook-root').innerText()).length>0);}});
 await check('textfield-native-and-descriptions',async()=>{await go('TextField','Пустое');await page.getByLabel('Email').fill('test@example.ru');assert.equal(await page.getByLabel('Email').inputValue(),'test@example.ru');await go('TextField','Обязательное');assert.equal(await page.getByLabel('Email').getAttribute('required'),'');await go('TextField','Недоступное');assert.equal(await page.getByLabel('Email').isDisabled(),true);await go('TextField','Дата и стоимость');assert.equal(await page.getByLabel('Когда').getAttribute('type'),'date');await page.getByLabel('Когда').fill('2026-11-06');assert.equal(await page.getByLabel('Стоимость до, ₽').getAttribute('min'),'0');await page.getByLabel('Стоимость до, ₽').fill('1250');await go('TextField','Descriptions');const local=page.getByLabel('Встроенная ошибка');assert.equal(await local.getAttribute('aria-invalid'),'true');assert.deepEqual((await local.getAttribute('aria-describedby')).split(' '),['external-description','local-error-hint','local-error-error']);assert.equal(await page.locator('#local-error-error').count(),1);assert.equal(await page.getByLabel('Внешняя ошибка').getAttribute('aria-describedby'),'external-error');});
 await check('checkbox-native-controlled-disabled',async()=>{await go('Checkbox','Не выбран');const box=page.getByRole('checkbox');assert.equal(await box.isChecked(),false);await page.getByText('Принимаю условия аренды').click();assert.equal(await box.isChecked(),true);await go('Checkbox','Недоступен');assert.equal(await page.getByRole('checkbox').isDisabled(),true);assert.equal(await page.getByRole('checkbox').isChecked(),true);await go('Checkbox','Controlled');await page.getByRole('checkbox').check();assert.equal(await page.locator('output').innerText(),'true');assert.equal(await page.getByRole('checkbox').getAttribute('aria-invalid'),'true');assert.ok((await page.getByRole('checkbox').getAttribute('aria-describedby')).includes('checkbox-description'));});
 await check('switch-pointer-space-enter-disabled',async()=>{await go('Switch','Включён');const sw=page.getByRole('switch');await sw.click();assert.equal(await sw.getAttribute('aria-checked'),'false');await sw.press('Space');assert.equal(await sw.getAttribute('aria-checked'),'true');await sw.press('Enter');assert.equal(await sw.getAttribute('aria-checked'),'false');await go('Switch','Недоступен');assert.equal(await page.getByRole('switch').isDisabled(),true);});
 await check('select-keyboard-choice-typeahead',async()=>{
  await go('SelectField','Выбор услуги');const trigger=page.getByRole('combobox');await trigger.press('ArrowDown');assert.equal(await page.getByRole('option',{name:'Все услуги',exact:true}).evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('End');assert.equal(await page.getByRole('option',{name:'Косметология',exact:true}).evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('ArrowDown');assert.equal(await page.getByRole('option',{name:'Все услуги',exact:true}).evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('ArrowUp');assert.equal(await page.getByRole('option',{name:'Косметология',exact:true}).evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('Home');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');assert.equal(await page.locator('input[name=service]').inputValue(),'hair');assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);
  await trigger.press('Space');await page.keyboard.press('м');await page.keyboard.press('а');assert.equal(await page.getByRole('option',{name:'Маникюр',exact:true}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Space');assert.equal(await page.locator('input[name=service]').inputValue(),'nails');
  await trigger.press('Enter');assert.equal(await page.getByRole('option',{name:'Скоро появится'}).isDisabled(),true);await page.keyboard.press('Escape');assert.equal(await trigger.getAttribute('aria-expanded'),'false');assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);
 });
 await check('select-tab-blur-outside-and-up',async()=>{await go('SelectField','Keyboard Boundary');const trigger=page.getByRole('combobox');await trigger.press('ArrowUp');assert.equal(await page.getByRole('option',{name:'Косметология'}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Tab');assert.equal(await page.getByRole('button',{name:'После списка'}).evaluate(e=>e===document.activeElement),true);await trigger.press('ArrowDown');await page.keyboard.press('Shift+Tab');assert.equal(await page.getByRole('button',{name:'До списка'}).evaluate(e=>e===document.activeElement),true);await trigger.click();await page.getByRole('button',{name:'После списка'}).click();assert.equal(await trigger.getAttribute('aria-expanded'),'false');await trigger.click();await page.getByRole('button',{name:'До списка'}).focus();assert.equal(await trigger.getAttribute('aria-expanded'),'false');});
 await check('select-empty-disabled-two-instances-error',async()=>{for(const name of ['Empty Options','All Disabled']){await go('SelectField',name);const trigger=page.getByRole('combobox');await trigger.click();assert.equal(await trigger.getAttribute('aria-expanded'),'false');await trigger.press('ArrowDown');assert.equal(await page.getByRole('listbox').count(),0);}
  await go('SelectField','Недоступен');assert.equal(await page.getByRole('combobox').isDisabled(),true);assert.equal(await page.locator('input[name=service]').isDisabled(),true);
  await go('SelectField','Two Instances');const triggers=page.getByRole('combobox');assert.equal(await triggers.count(),2);assert.notEqual(await triggers.nth(0).getAttribute('id'),await triggers.nth(1).getAttribute('id'));await triggers.nth(0).click();await page.getByRole('option',{name:'Массаж',exact:true}).click();assert.equal(await page.locator('input[name=first]').inputValue(),'massage');assert.equal(await page.locator('input[name=second]').inputValue(),'hair');
  await go('SelectField','Ошибка');const trigger=page.getByRole('combobox');assert.equal(await trigger.getAttribute('aria-invalid'),'true');const ids=(await trigger.getAttribute('aria-describedby')).split(' ');assert.equal(ids.length,2);for(const id of ids)assert.equal(await page.locator('[id='+JSON.stringify(id)+']').count(),1);
 });
 const legacy=Object.values(index.entries).find(e=>e.type==='story'&&e.title==='TakeRoom/UI Kit/Actions');
 await check('legacy-theme-smoke',async()=>{assert.ok(legacy);await page.goto(base+'/iframe.html?id='+legacy.id+'&viewMode=story');await page.locator('#storybook-root button').first().waitFor();assert.ok(await page.locator('[data-theme]').count());});
 const primary=entries.find(e=>e.title==='TakeRoom/Anthropic/Button'&&e.name==='Основная');
 await check('manager-controls-discovery',async()=>{await page.goto(base+'/?path=/story/'+primary.id);await page.frameLocator('#storybook-preview-iframe').getByRole('button',{name:'Найти',exact:true}).waitFor();await page.getByRole('tab',{name:/Controls/}).click();const details=await page.locator('table').innerText();results.push({name:'manager-controls-table',status:'INFO',details});await page.screenshot({path:'.cache/plan0063/K05a-storybook.png',fullPage:true});});
 await check('no-js-or-resource-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);});
}finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}
await appendFile(report,'\n## Browser probe A results\n```json\n'+JSON.stringify({entries:entries.map(e=>({id:e.id,title:e.title,name:e.name})),results,errors,resources},null,2)+'\n```\n');
console.log(JSON.stringify({stories:entries.length,passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL'),info:results.filter(x=>x.status==='INFO'),errors,resources},null,2));

```

## Browser probe A results
```json
{
  "entries": [
    {
      "id": "takeroom-anthropic-badge--neutral",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Нейтральный"
    },
    {
      "id": "takeroom-anthropic-badge--success",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Опубликовано"
    },
    {
      "id": "takeroom-anthropic-badge--warning",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Ожидает"
    },
    {
      "id": "takeroom-anthropic-badge--danger",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Отменено"
    },
    {
      "id": "takeroom-anthropic-button--primary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Основная"
    },
    {
      "id": "takeroom-anthropic-button--secondary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Вторичная"
    },
    {
      "id": "takeroom-anthropic-button--ghost",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Без рамки"
    },
    {
      "id": "takeroom-anthropic-button--danger",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Опасное действие"
    },
    {
      "id": "takeroom-anthropic-button--loading",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Загрузка"
    },
    {
      "id": "takeroom-anthropic-button--disabled",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-button--sizes",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Размеры"
    },
    {
      "id": "takeroom-anthropic-button--native-form",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Native Form"
    },
    {
      "id": "takeroom-anthropic-checkbox--unchecked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Не выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--checked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--hint",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "С пояснением"
    },
    {
      "id": "takeroom-anthropic-checkbox--disabled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-checkbox--controlled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Controlled"
    },
    {
      "id": "takeroom-anthropic-iconbutton--close",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Закрыть"
    },
    {
      "id": "takeroom-anthropic-iconbutton--calendar",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Следующий период"
    },
    {
      "id": "takeroom-anthropic-iconbutton--disabled",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-selectfield--interactive",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Выбор услуги"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Без выбора"
    },
    {
      "id": "takeroom-anthropic-selectfield--error",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-selectfield--disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty-options",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Empty Options"
    },
    {
      "id": "takeroom-anthropic-selectfield--all-disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "All Disabled"
    },
    {
      "id": "takeroom-anthropic-selectfield--keyboard-boundary",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Keyboard Boundary"
    },
    {
      "id": "takeroom-anthropic-selectfield--two-instances",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Two Instances"
    },
    {
      "id": "takeroom-anthropic-switch--on",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Включён"
    },
    {
      "id": "takeroom-anthropic-switch--off",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Выключен"
    },
    {
      "id": "takeroom-anthropic-switch--disabled",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-textfield--empty",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Пустое"
    },
    {
      "id": "takeroom-anthropic-textfield--filled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Заполненное"
    },
    {
      "id": "takeroom-anthropic-textfield--error",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-textfield--required",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Обязательное"
    },
    {
      "id": "takeroom-anthropic-textfield--disabled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Недоступное"
    },
    {
      "id": "takeroom-anthropic-textfield--types",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Дата и стоимость"
    },
    {
      "id": "takeroom-anthropic-textfield--descriptions",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Descriptions"
    }
  ],
  "results": [
    {
      "name": "render-1440-takeroom-anthropic-badge--neutral",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-badge--success",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-badge--warning",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-badge--danger",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--primary",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--secondary",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--ghost",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--danger",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--loading",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--disabled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--sizes",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-button--native-form",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-checkbox--unchecked",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-checkbox--checked",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-checkbox--hint",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-checkbox--disabled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-checkbox--controlled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-iconbutton--close",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-iconbutton--calendar",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-iconbutton--disabled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--interactive",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--empty",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--error",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--disabled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--empty-options",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--all-disabled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--keyboard-boundary",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-selectfield--two-instances",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-switch--on",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-switch--off",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-switch--disabled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-textfield--empty",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-textfield--filled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-textfield--error",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-textfield--required",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-textfield--disabled",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-textfield--types",
      "status": "PASS"
    },
    {
      "name": "render-1440-takeroom-anthropic-textfield--descriptions",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-badge--neutral",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-badge--success",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-badge--warning",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-badge--danger",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--primary",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--secondary",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--ghost",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--danger",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--loading",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--disabled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--sizes",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-button--native-form",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-checkbox--unchecked",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-checkbox--checked",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-checkbox--hint",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-checkbox--disabled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-checkbox--controlled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-iconbutton--close",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-iconbutton--calendar",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-iconbutton--disabled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--interactive",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--empty",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--error",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--disabled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--empty-options",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--all-disabled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--keyboard-boundary",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-selectfield--two-instances",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-switch--on",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-switch--off",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-switch--disabled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-textfield--empty",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-textfield--filled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-textfield--error",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-textfield--required",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-textfield--disabled",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-textfield--types",
      "status": "PASS"
    },
    {
      "name": "render-390-takeroom-anthropic-textfield--descriptions",
      "status": "PASS"
    },
    {
      "name": "button-variants-size-focus",
      "status": "FAIL",
      "error": "The expression evaluated to a falsy value:\n\n  assert.ok((await b.evaluate(e=>getComputedStyle(e).fontFamily)).includes('system-ui'))\n"
    },
    {
      "name": "button-native-submit-loading-disabled",
      "status": "PASS"
    },
    {
      "name": "icon-name-decorative-disabled",
      "status": "PASS"
    },
    {
      "name": "badge-tones-readable",
      "status": "PASS"
    },
    {
      "name": "textfield-native-and-descriptions",
      "status": "PASS"
    },
    {
      "name": "checkbox-native-controlled-disabled",
      "status": "PASS"
    },
    {
      "name": "switch-pointer-space-enter-disabled",
      "status": "PASS"
    },
    {
      "name": "select-keyboard-choice-typeahead",
      "status": "FAIL",
      "error": "keyboard.press: Unknown key: \"м\""
    },
    {
      "name": "select-tab-blur-outside-and-up",
      "status": "FAIL",
      "error": "locator.click: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'После списка' })\n    - locator resolved to <button type=\"button\">После списка</button>\n  - attempting click action\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <button type=\"button\" role=\"option\" tabindex=\"-1\" aria-selected=\"false\">…</button> from <div>…</div> subtree intercepts pointer events\n    - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <button type=\"button\" role=\"option\" tabindex=\"-1\" aria-selected=\"false\">…</button> from <div>…</div> subtree intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    10 × waiting for element to be visible, enabled and stable\n       - element is visible, enabled and stable\n       - scrolling into view if needed\n       - done scrolling\n       - <button type=\"button\" role=\"option\" tabindex=\"-1\" aria-selected=\"false\">…</button> from <div>…</div> subtree intercepts pointer events\n     - retrying click action\n       - waiting 500ms\n"
    },
    {
      "name": "select-empty-disabled-two-instances-error",
      "status": "PASS"
    },
    {
      "name": "legacy-theme-smoke",
      "status": "PASS"
    },
    {
      "name": "manager-controls-table",
      "status": "INFO",
      "details": "Name\tControl\nchildren\t\n\ndisabled\t\nFalseTrue\nvariant\t\nvariant\nChoose option...\nprimary\nsecondary\nghost\ndanger\n\nsize\t\nsize\nChoose option...\nsm\nmd\nlg\n\nloading\t\nFalseTrue\nclassName\tSet object\ntype\tSet object"
    },
    {
      "name": "manager-controls-discovery",
      "status": "PASS"
    },
    {
      "name": "no-js-or-resource-errors",
      "status": "PASS"
    }
  ],
  "errors": [],
  "resources": []
}
```

## Probe A interpretation
All 76 rendered views passed; zero JS/resource errors. Three interaction groups need corrected probes: font expectation incorrectly assumed system-ui instead of source -apple-system/BlinkMacSystemFont/Segoe UI/Arial; md min-height is source46, not48. Playwright keyboard.press rejects Cyrillic key names: use Chromium trusted CDP key events for Cyrillic typeahead. Outside click targeted a button covered by the open list; use visible coordinates outside the control. No component defect inferred.
Sizes story row additionally lacked source align-items:center; restored that story-only layout and source gap16. No component/runtime edit. New story source justifies targeted rebuild; retain prior unaffected matrix results.

## make check — after Sizes story layout correction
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

Exit: 0
```

## Storybook build — after Sizes story layout correction
```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools /bin/sh
$ storybook build -o dist/storybook --disable-telemetry

┌  Building storybook v10.6.2
│
◇  Cleaning outputDir: dist/storybook
│
◇  Loading presets
│
◇  Building manager..
(node:41) [DEP0205] DeprecationWarning: `module.register()` is deprecated. Use `module.registerHooks()` instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
│
●  Building open services..
│
●  Building preview..
│  Vite vite v8.3.5 building client environment for production...
transforming...
✓ 933 modules transformed.
rendering chunks...
computing gzip size...
│  Vite dist/storybook/iframe.html
│  18.82 kB │ gzip:   5.31 kB
│  dist/storybook/assets/maplibre-gl-worker-CMkqA50c.mjs
│  519.37 kB
│  dist/storybook/assets/PractitionerDetails-CK1HT1td.css
│  0.06 kB │ gzip:   0.08 kB
│  dist/storybook/assets/RoomCard-CEgy35MV.css
│  0.16 kB │ gzip:   0.14 kB
│  dist/storybook/assets/RentalTermsForm-9u-tXjwS.css
│  0.36 kB │ gzip:   0.25 kB
│  dist/storybook/assets/HoldingForm-BLNHgCCx.css
│  0.38 kB │ gzip:   0.24 kB
│  dist/storybook/assets/RoomForm-CGpwRRVp.css
│  0.61 kB │ gzip:   0.35 kB
│  dist/storybook/assets/PractitionerSchedule-DeswnYc2.css
│  0.67 kB │ gzip:   0.33 kB
│  dist/storybook/assets/RoomSchedule-B_Imrms_.css
│  0.68 kB │ gzip:   0.34 kB
│  dist/storybook/assets/LocationEditor-BwHR7457.css
│  0.75 kB │ gzip:   0.37 kB
│  dist/storybook/assets/ActivityForm-Dnx0yIHG.css
│  0.76 kB │ gzip:   0.35 kB
│  dist/storybook/assets/ProfileEditors-BIfIADrQ.css
│  0.87 kB │ gzip:   0.37 kB
│  dist/storybook/assets/PractitionerCalendar-0Z2zl-NP.css
│  1.11 kB │ gzip:   0.45 kB
│  dist/storybook/assets/OwnerCalendar-DSuqui6L.css
│  1.58 kB │ gzip:   0.59 kB
│  dist/storybook/assets/PublicPageContent-CEFLo3YV.css
│  1.68 kB │ gzip:   0.60 kB
│  dist/storybook/assets/Booking-DvfXFFXr.css
│  1.70 kB │ gzip:   0.51 kB
│  dist/storybook/assets/AvailabilityGrid-Dus8zwGr.css
│  2.89 kB │ gzip:   0.91 kB
│  dist/storybook/assets/PublicPlace-J_NP5-dU.css
│  4.03 kB │ gzip:   1.15 kB
│  dist/storybook/assets/LocationSearch-jcu_TYvd.css
│  4.64 kB │ gzip:   1.21 kB
│  dist/storybook/assets/PractitionerSearch-dybvsYT8.css
│  4.75 kB │ gzip:   1.24 kB
│  dist/storybook/assets/calendar-IBv_hq_p.css
│  13.49 kB │ gzip:   3.02 kB
│  dist/storybook/assets/ui-BgGOk8hb.css
│  15.50 kB │ gzip:   3.34 kB
│  dist/storybook/assets/PointMap-qvkd0SPb.css
│  71.33 kB │ gzip:  10.25 kB
│  dist/storybook/assets/iframe-J3RGdQ8a.css
│  316.21 kB │ gzip: 168.18 kB
│  dist/storybook/assets/iframe-DzBJuOwd.js
│  0.04 kB │ gzip:   0.06 kB
│  dist/storybook/assets/LocationEditor.module-Bz254ZGT.js
│  0.20 kB │ gzip:   0.18 kB
│  dist/storybook/assets/invalidate-availability-CRlDWbKv.js
│  0.38 kB │ gzip:   0.27 kB
│  dist/storybook/assets/PublicPageContent.module-Bt0Xp4zH.js
│  0.40 kB │ gzip:   0.27 kB
│  dist/storybook/assets/jsx-runtime-MKhVqBIO.js
│  0.43 kB │ gzip:   0.30 kB
│  dist/storybook/assets/AddressPicker.stories-BL8-DzLq.js
│  0.50 kB │ gzip:   0.34 kB
│  dist/storybook/assets/IconButton.stories-nrkvjqr0.js
│  0.70 kB │ gzip:   0.47 kB
│  dist/storybook/assets/Badge.stories-LkuRZP9y.js
│  0.77 kB │ gzip:   0.47 kB
│  dist/storybook/assets/Switch.stories-D6QNJ247.js
│  0.90 kB │ gzip:   0.55 kB
│  dist/storybook/assets/SpecializedTypes.stories-CKwztpo6.js
│  0.98 kB │ gzip:   0.55 kB
│  dist/storybook/assets/UiKit.stories-Ci3pWRK0.js
│  1.01 kB │ gzip:   0.59 kB
│  dist/storybook/assets/rolldown-runtime-sJBDdmOt.js
│  1.20 kB │ gzip:   0.67 kB
│  dist/storybook/assets/Checkbox.stories-BlJSOIrY.js
│  1.33 kB │ gzip:   0.78 kB
│  dist/storybook/assets/ActionTypes.stories-ZNEvSgt8.js
│  1.58 kB │ gzip:   0.78 kB
│  dist/storybook/assets/PublicAssociations.stories-yhJNhsfK.js
│  1.62 kB │ gzip:   0.91 kB
│  dist/storybook/assets/preload-helper-2GovK0wV.js
│  1.64 kB │ gzip:   0.87 kB
│  dist/storybook/assets/RoomCard.stories-R525G5m7.js
│  1.66 kB │ gzip:   0.90 kB
│  dist/storybook/assets/api-BUfUpVxl.js
│  1.66 kB │ gzip:   0.84 kB
│  dist/storybook/assets/SavedMap.stories-8Z2F5EAD.js
│  1.69 kB │ gzip:   0.89 kB
│  dist/storybook/assets/UnsavedChanges.stories-BmKYM1Mi.js
│  1.75 kB │ gzip:   0.83 kB
│  dist/storybook/assets/booking-context-CkyfiQRX.js
│  1.77 kB │ gzip:   0.91 kB
│  dist/storybook/assets/TextField.stories-CsQ0e8pq.js
│  2.07 kB │ gzip:   0.99 kB
│  dist/storybook/assets/FeedbackTypes.stories-BRV0snoC.js
│  2.08 kB │ gzip:   0.95 kB
│  dist/storybook/assets/Button.stories-Cav5N5P_.js
│  2.12 kB │ gzip:   1.01 kB
│  dist/storybook/assets/AvailabilityGrid.stories-B6du5LQE.js
│  2.41 kB │ gzip:   1.21 kB
│  dist/storybook/assets/SelectField.stories-L34E0pUk.js
│  2.45 kB │ gzip:   1.12 kB
│  dist/storybook/assets/useMutation-w4kqm3xa.js
│  2.53 kB │ gzip:   1.06 kB
│  dist/storybook/assets/navigation-DdbEb50g.js
│  2.79 kB │ gzip:   1.38 kB
│  dist/storybook/assets/HoldingDetails.stories-Cf7ob2hU.js
│  2.85 kB │ gzip:   1.27 kB
│  dist/storybook/assets/FieldTypes.stories-C3JTsyJf.js
│  2.89 kB │ gzip:   1.23 kB
│  dist/storybook/assets/calendar-amlUUQYe.js
│  3.30 kB │ gzip:   1.58 kB
│  dist/storybook/assets/PractitionerDetails.stories-COq_HDoq.js
│  3.70 kB │ gzip:   1.53 kB
│  dist/storybook/assets/AuthForms.stories-DdL0jlmg.js
│  3.77 kB │ gzip:   1.46 kB
│  dist/storybook/assets/AccountLifecycle.stories-DCvwwSI2.js
│  4.14 kB │ gzip:   1.90 kB
│  dist/storybook/assets/Servicing.stories-BWf1ei0j.js
│  4.37 kB │ gzip:   2.04 kB
│  dist/storybook/assets/Bookings.stories-BJOM-chx.js
│  4.48 kB │ gzip:   2.06 kB
│  dist/storybook/assets/PractitionerCalendar.stories-C445GH13.js
│  5.07 kB │ gzip:   2.22 kB
│  dist/storybook/assets/RoomForm.stories-CQu8O6nc.js
│  5.13 kB │ gzip:   2.20 kB
│  dist/storybook/assets/AddressPicker-D2uyuaEL.js
│  5.15 kB │ gzip:   1.91 kB
│  dist/storybook/assets/HoldingForm.stories-Bg8taJdy.js
│  5.50 kB │ gzip:   2.38 kB
│  dist/storybook/assets/AdminAccountForms.stories-CqqgICLW.js
│  5.53 kB │ gzip:   2.22 kB
│  dist/storybook/assets/PublicPractitionerContent.stories-CxhUv2XQ.js
│  6.00 kB │ gzip:   2.45 kB
│  dist/storybook/assets/EquipmentForm.stories-DIn96mOn.js
│  6.30 kB │ gzip:   2.66 kB
│  dist/storybook/assets/ActivityForm.stories-BB6NMc26.js
│  6.34 kB │ gzip:   2.68 kB
│  dist/storybook/assets/RentalTermsForm.stories-CQ0DR6DK.js
│  7.15 kB │ gzip:   3.04 kB
│  dist/storybook/assets/LocationForm.stories-CNOSJzvh.js
│  7.25 kB │ gzip:   2.95 kB
│  dist/storybook/assets/useQuery-DMT3_BlF.js
│  8.52 kB │ gzip:   3.18 kB
│  dist/storybook/assets/CityPicker.stories-B-fEFYUT.js
│  8.93 kB │ gzip:   3.49 kB
│  dist/storybook/assets/ServiceForm.stories-DL7ZUF6R.js
│  9.53 kB │ gzip:   3.46 kB
│  dist/storybook/assets/PractitionerSchedule.stories-A3TFgqrw.js
│  9.65 kB │ gzip:   3.72 kB
│  dist/storybook/assets/RoomSchedule.stories-Cfvr8d7e.js
│  10.12 kB │ gzip:   3.88 kB
│  dist/storybook/assets/PractitionerSearch.stories-DIfOHqki.js
│  11.31 kB │ gzip:   4.22 kB
│  dist/storybook/assets/react-dom-CwkDzVs4.js
│  11.67 kB │ gzip:   4.08 kB
│  dist/storybook/assets/LocationSearch.stories-BHA1LWyT.js
│  11.93 kB │ gzip:   4.55 kB
│  dist/storybook/assets/Publication.stories-2wVihldI.js
│  12.69 kB │ gzip:   4.51 kB
│  dist/storybook/assets/Associations.stories-DDovSsxE.js
│  12.73 kB │ gzip:   4.57 kB
│  dist/storybook/assets/ui-DllSa_dd.js
│  13.57 kB │ gzip:   4.88 kB
│  dist/storybook/assets/Booking.stories-CV6U7tnw.js
│  13.80 kB │ gzip:   5.11 kB
│  dist/storybook/assets/errors-DN4dCSpQ.js
│  13.81 kB │ gzip:   4.76 kB
│  dist/storybook/assets/ProfileEditors.stories-BHmhhJtO.js
│  13.95 kB │ gzip:   4.94 kB
│  dist/storybook/assets/OwnerCalendar.stories-DZGDwV6h.js
│  14.43 kB │ gzip:   5.15 kB
│  dist/storybook/assets/PublicPlace.stories-D8th0RKr.js
│  16.64 kB │ gzip:   5.98 kB
│  dist/storybook/assets/queryClient-lRtsVxrC.js
│  26.00 kB │ gzip:   7.79 kB
│  dist/storybook/vite-inject-mocker-entry.js
│  27.75 kB │ gzip:   9.66 kB
│  dist/storybook/assets/luxon-e0WbCAg5.js
│  70.70 kB │ gzip:  22.34 kB
│  dist/storybook/assets/lib-BmyNcaSA.js
│  97.50 kB │ gzip:  32.07 kB
│  dist/storybook/assets/src-CtneHQaA.js
│  98.10 kB │ gzip:  28.28 kB
│  dist/storybook/assets/AvailabilityGrid-DEFxzD16.js
│  192.21 kB │ gzip:  57.29 kB
│  dist/storybook/assets/react-18-DF1oqrrC.js
│  207.50 kB │ gzip:  65.12 kB
│  dist/storybook/assets/PointMap-DUx3pAE-.js
│  1,072.15 kB │ gzip: 293.71 kB
│  dist/storybook/assets/iframe-Bz0V0ObP.js
│  1,333.02 kB │ gzip: 385.45 kB

│
▲  Vite [plugin builtin:vite-reporter]
│  (!) Some chunks are larger than 500 kB after minification. Consider:
│  - Using dynamic import() to code-split the application
│  - Use build.rolldownOptions.output.codeSplitting to improve chunking:
│  ]8;;https://rolldown.rs/reference/OutputOptions.codeSplittinghttps://rolldown.rs/reference/OutputOptions.codeSplitting]8;;
│  - Adjust chunk size limit for this warning via
│  build.chunkSizeWarningLimit.
│  Vite ✓ built in 6.28s
│
◇  Output directory: /workspace/apps/web/dist/storybook
│
└  Storybook build completed successfully

make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit: 0
```

## Browser probe B source (targeted corrections and Controls)
```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const report='memory/verification/0063-K05a-storybook.md';
const root=resolve('apps/web/dist/storybook'),index=JSON.parse(await readFile(root+'/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title.startsWith('TakeRoom/Anthropic/'));
const expected={Button:7,IconButton:3,Badge:4,TextField:6,Checkbox:4,Switch:3,SelectField:4};
for(const [c,n] of Object.entries(expected))assert.ok(entries.filter(e=>e.title==='TakeRoom/Anthropic/'+c).length>=n,c);
assert.equal(new Set(Object.keys(index.entries)).size,Object.keys(index.entries).length);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
let browser;const results=[],errors=[],resources=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(error){results.push({name,status:'FAIL',error:error.message});}}
try{
 browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push(r.status()+' '+r.url());});
 async function go(c,name){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+c&&x.name===name);assert.ok(e,c+' '+name);await page.goto(base+'/iframe.html?id='+e.id+'&viewMode=story');await page.locator('#storybook-root > *').first().waitFor();return e;}

 await check('button-canonical-values-focus-and-sizes',async()=>{
 const tokenSource=await readFile('apps/web/src/app/styles/tokens.css','utf8');
 const font=tokenSource.match(/--tr-font-family:\s*([^;]+);/)[1],normalize=s=>s.replace(/['"\s]/g,'');
 for(const [name,color] of [['Основная','rgb(49, 85, 207)'],['Вторичная','rgb(255, 255, 255)'],['Без рамки','rgba(0, 0, 0, 0)'],['Опасное действие','rgb(255, 245, 243)']]){
 await go('Button',name);await page.mouse.move(1200,900);const b=page.getByRole('button');assert.equal(await b.evaluate(e=>getComputedStyle(e).backgroundColor),color);assert.equal(normalize(await b.evaluate(e=>getComputedStyle(e).fontFamily)),normalize(font));await page.keyboard.press('Tab');assert.equal(await b.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');assert.equal(await b.evaluate(e=>getComputedStyle(e).outlineWidth),'3px');}
 await go('Button','Размеры');const dimensions=await page.getByRole('button').evaluateAll(es=>es.map(e=>({height:e.getBoundingClientRect().height,min:getComputedStyle(e).minHeight})));assert.deepEqual(dimensions.map(x=>x.min),['36px','46px','54px']);dimensions.forEach((x,i)=>assert.ok(x.height>=parseFloat(x.min)&&x.height<parseFloat(x.min)+1,'size '+i));results.push({name:'button-computed-dimensions',status:'INFO',dimensions,font});
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.setViewportSize({width:1440,height:1000});
 });
 await check('select-cyrillic-trusted-typeahead-and-choice',async()=>{
 await go('SelectField','Выбор услуги');const trigger=page.getByRole('combobox');await trigger.press('ArrowDown');await page.keyboard.press('End');await page.keyboard.press('ArrowDown');assert.equal(await page.getByRole('option',{name:'Все услуги',exact:true}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press('ArrowUp');assert.equal(await page.getByRole('option',{name:'Косметология',exact:true}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Home');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');assert.equal(await page.locator('input[name=service]').inputValue(),'hair');assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);await trigger.press('Space');
 const cdp=await page.context().newCDPSession(page);
 for(const [key,code] of [['м','KeyV'],['а','KeyF']]){await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key,code,text:key});await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key,code});}
 assert.equal(await page.getByRole('option',{name:'Маникюр',exact:true}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Space');assert.equal(await page.locator('input[name=service]').inputValue(),'nails');await trigger.press('Enter');assert.equal(await page.getByRole('option',{name:'Скоро появится'}).isDisabled(),true);await page.keyboard.press('Escape');assert.equal(await trigger.getAttribute('aria-expanded'),'false');assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);await cdp.detach();
 });
 await check('select-tab-shift-tab-outside-pointer-blur',async()=>{await go('SelectField','Keyboard Boundary');const trigger=page.getByRole('combobox');await trigger.press('ArrowUp');assert.equal(await page.getByRole('option',{name:'Косметология'}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Tab');assert.equal(await page.getByRole('button',{name:'После списка'}).evaluate(e=>e===document.activeElement),true);await trigger.press('ArrowDown');await page.keyboard.press('Shift+Tab');assert.equal(await page.getByRole('button',{name:'До списка'}).evaluate(e=>e===document.activeElement),true);await trigger.click();await page.mouse.click(1000,700);assert.equal(await trigger.getAttribute('aria-expanded'),'false');await trigger.click();await page.getByRole('button',{name:'До списка'}).focus();await page.locator('[role=combobox][aria-expanded=false]').waitFor();});
 async function manager(c,name){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+c&&x.name===name);await page.goto(base+'/?path=/story/'+e.id);await page.frameLocator('#storybook-preview-iframe').locator('#storybook-root > *').first().waitFor();await page.getByRole('tab',{name:/Controls/}).click();return page.frameLocator('#storybook-preview-iframe');}
 await check('manager-button-variant-size-controls',async()=>{const frame=await manager('Button','Основная');const variant=page.getByRole('row').filter({has:page.getByText('variant',{exact:true})}).getByRole('combobox');await variant.selectOption('secondary');await frame.locator('button').evaluate(e=>e.blur());assert.equal(await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');const size=page.getByRole('row').filter({has:page.getByText('size',{exact:true})}).getByRole('combobox');await size.selectOption('lg');assert.equal(await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(e=>getComputedStyle(e).minHeight),'54px');await page.screenshot({path:'.cache/plan0063/K05a-storybook.png',fullPage:true});});
 await check('manager-select-value-control',async()=>{const frame=await manager('SelectField','Выбор услуги');const row=page.getByRole('row').filter({has:page.getByText('value',{exact:true})});await row.getByRole('combobox').selectOption('massage');await frame.getByRole('combobox',{name:'Услуги Массаж'}).waitFor();assert.equal(await frame.locator('input[name=service]').inputValue(),'massage');});
 await check('manager-switch-checked-control',async()=>{const frame=await manager('Switch','Включён');const row=page.getByRole('row').filter({has:page.getByText('checked',{exact:true})});results.push({name:'switch-control-markup',status:'INFO',html:await row.innerHTML()});await row.getByText('False',{exact:true}).click();await frame.locator('[role=switch][aria-checked=false]').waitFor();assert.equal(await frame.getByRole('switch').getAttribute('aria-checked'),'false');});
 await check('no-js-or-resource-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);});
}finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}
await appendFile(report,'\n## Browser probe B results\n```json\n'+JSON.stringify({entries:entries.map(e=>({id:e.id,title:e.title,name:e.name})),results,errors,resources},null,2)+'\n```\n');
console.log(JSON.stringify({stories:entries.length,passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL'),info:results.filter(x=>x.status==='INFO'),errors,resources},null,2));

```

## Browser probe B results
```json
{
  "entries": [
    {
      "id": "takeroom-anthropic-badge--neutral",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Нейтральный"
    },
    {
      "id": "takeroom-anthropic-badge--success",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Опубликовано"
    },
    {
      "id": "takeroom-anthropic-badge--warning",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Ожидает"
    },
    {
      "id": "takeroom-anthropic-badge--danger",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Отменено"
    },
    {
      "id": "takeroom-anthropic-button--primary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Основная"
    },
    {
      "id": "takeroom-anthropic-button--secondary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Вторичная"
    },
    {
      "id": "takeroom-anthropic-button--ghost",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Без рамки"
    },
    {
      "id": "takeroom-anthropic-button--danger",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Опасное действие"
    },
    {
      "id": "takeroom-anthropic-button--loading",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Загрузка"
    },
    {
      "id": "takeroom-anthropic-button--disabled",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-button--sizes",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Размеры"
    },
    {
      "id": "takeroom-anthropic-button--native-form",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Native Form"
    },
    {
      "id": "takeroom-anthropic-checkbox--unchecked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Не выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--checked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--hint",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "С пояснением"
    },
    {
      "id": "takeroom-anthropic-checkbox--disabled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-checkbox--controlled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Controlled"
    },
    {
      "id": "takeroom-anthropic-iconbutton--close",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Закрыть"
    },
    {
      "id": "takeroom-anthropic-iconbutton--calendar",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Следующий период"
    },
    {
      "id": "takeroom-anthropic-iconbutton--disabled",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-selectfield--interactive",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Выбор услуги"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Без выбора"
    },
    {
      "id": "takeroom-anthropic-selectfield--error",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-selectfield--disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty-options",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Empty Options"
    },
    {
      "id": "takeroom-anthropic-selectfield--all-disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "All Disabled"
    },
    {
      "id": "takeroom-anthropic-selectfield--keyboard-boundary",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Keyboard Boundary"
    },
    {
      "id": "takeroom-anthropic-selectfield--two-instances",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Two Instances"
    },
    {
      "id": "takeroom-anthropic-switch--on",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Включён"
    },
    {
      "id": "takeroom-anthropic-switch--off",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Выключен"
    },
    {
      "id": "takeroom-anthropic-switch--disabled",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-textfield--empty",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Пустое"
    },
    {
      "id": "takeroom-anthropic-textfield--filled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Заполненное"
    },
    {
      "id": "takeroom-anthropic-textfield--error",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-textfield--required",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Обязательное"
    },
    {
      "id": "takeroom-anthropic-textfield--disabled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Недоступное"
    },
    {
      "id": "takeroom-anthropic-textfield--types",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Дата и стоимость"
    },
    {
      "id": "takeroom-anthropic-textfield--descriptions",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Descriptions"
    }
  ],
  "results": [
    {
      "name": "button-computed-dimensions",
      "status": "INFO",
      "dimensions": [
        {
          "height": 36,
          "min": "36px"
        },
        {
          "height": 46,
          "min": "46px"
        },
        {
          "height": 54.5,
          "min": "54px"
        }
      ],
      "font": "-apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif"
    },
    {
      "name": "button-canonical-values-focus-and-sizes",
      "status": "PASS"
    },
    {
      "name": "select-cyrillic-trusted-typeahead-and-choice",
      "status": "PASS"
    },
    {
      "name": "select-tab-shift-tab-outside-pointer-blur",
      "status": "PASS"
    },
    {
      "name": "manager-button-variant-size-controls",
      "status": "FAIL",
      "error": "locator.evaluate: Error: strict mode violation: locator('button') resolved to 4 elements:\n    1) <button>Set string</button> aka getByText('Set string').first()\n    2) <button>Set string</button> aka getByText('Set string').nth(1)\n    3) <button>Set string</button> aka getByText('Set string').nth(2)\n    4) <button type=\"button\" class=\"_button_1nnaa_1 _secondary_1nnaa_36 _md_1nnaa_56 \">Найти</button> aka getByRole('button', { name: 'Найти' })\n\nCall log:\n  - waiting for locator('#storybook-preview-iframe').contentFrame().locator('button')\n"
    },
    {
      "name": "manager-select-value-control",
      "status": "PASS"
    },
    {
      "name": "switch-control-markup",
      "status": "INFO",
      "html": "<td class=\"css-4lbn0a\"><span class=\"css-in3yi3\">checked</span></td><td><label aria-disabled=\"false\" for=\"control-checked\" aria-label=\"checked\" class=\"css-1u2j7r0\"><input id=\"control-checked\" type=\"checkbox\" role=\"switch\" name=\"checked\" checked=\"\"><span aria-hidden=\"true\">False</span><span aria-hidden=\"true\">True</span></label></td>"
    },
    {
      "name": "manager-switch-checked-control",
      "status": "PASS"
    },
    {
      "name": "no-js-or-resource-errors",
      "status": "PASS"
    }
  ],
  "errors": [],
  "resources": []
}
```

## Probe B interpretation
Six interaction groups passed including trusted Cyrillic typing, Tab/outside/blur, Select and Switch manager Controls. Remaining Button manager group stopped on an ambiguous generic button locator including Storybook UI controls. Scope to the named production button; no source/component change.

## Browser probe C source (Button Controls locator only)
```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const report='memory/verification/0063-K05a-storybook.md';
const root=resolve('apps/web/dist/storybook'),index=JSON.parse(await readFile(root+'/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title.startsWith('TakeRoom/Anthropic/'));
const expected={Button:7,IconButton:3,Badge:4,TextField:6,Checkbox:4,Switch:3,SelectField:4};
for(const [c,n] of Object.entries(expected))assert.ok(entries.filter(e=>e.title==='TakeRoom/Anthropic/'+c).length>=n,c);
assert.equal(new Set(Object.keys(index.entries)).size,Object.keys(index.entries).length);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
let browser;const results=[],errors=[],resources=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(error){results.push({name,status:'FAIL',error:error.message});}}
try{
 browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push(r.status()+' '+r.url());});
 async function go(c,name){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+c&&x.name===name);assert.ok(e,c+' '+name);await page.goto(base+'/iframe.html?id='+e.id+'&viewMode=story');await page.locator('#storybook-root > *').first().waitFor();return e;}

 async function manager(c,name){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+c&&x.name===name);await page.goto(base+'/?path=/story/'+e.id);await page.frameLocator('#storybook-preview-iframe').locator('#storybook-root > *').first().waitFor();await page.getByRole('tab',{name:/Controls/}).click();return page.frameLocator('#storybook-preview-iframe');}
 await check('manager-button-variant-size-controls',async()=>{const frame=await manager('Button','Основная');const variant=page.getByRole('row').filter({has:page.getByText('variant',{exact:true})}).getByRole('combobox');await variant.selectOption('secondary');await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(e=>e.blur());assert.equal(await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');const size=page.getByRole('row').filter({has:page.getByText('size',{exact:true})}).getByRole('combobox');await size.selectOption('lg');assert.equal(await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(e=>getComputedStyle(e).minHeight),'54px');await page.screenshot({path:'.cache/plan0063/K05a-storybook.png',fullPage:true});});
 await check('no-js-or-resource-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);});
}finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}
await appendFile(report,'\n## Browser probe C results\n```json\n'+JSON.stringify({entries:entries.map(e=>({id:e.id,title:e.title,name:e.name})),results,errors,resources},null,2)+'\n```\n');
console.log(JSON.stringify({stories:entries.length,passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL'),info:results.filter(x=>x.status==='INFO'),errors,resources},null,2));

```

## Browser probe C results
```json
{
  "entries": [
    {
      "id": "takeroom-anthropic-badge--neutral",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Нейтральный"
    },
    {
      "id": "takeroom-anthropic-badge--success",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Опубликовано"
    },
    {
      "id": "takeroom-anthropic-badge--warning",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Ожидает"
    },
    {
      "id": "takeroom-anthropic-badge--danger",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Отменено"
    },
    {
      "id": "takeroom-anthropic-button--primary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Основная"
    },
    {
      "id": "takeroom-anthropic-button--secondary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Вторичная"
    },
    {
      "id": "takeroom-anthropic-button--ghost",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Без рамки"
    },
    {
      "id": "takeroom-anthropic-button--danger",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Опасное действие"
    },
    {
      "id": "takeroom-anthropic-button--loading",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Загрузка"
    },
    {
      "id": "takeroom-anthropic-button--disabled",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-button--sizes",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Размеры"
    },
    {
      "id": "takeroom-anthropic-button--native-form",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Native Form"
    },
    {
      "id": "takeroom-anthropic-checkbox--unchecked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Не выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--checked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--hint",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "С пояснением"
    },
    {
      "id": "takeroom-anthropic-checkbox--disabled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-checkbox--controlled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Controlled"
    },
    {
      "id": "takeroom-anthropic-iconbutton--close",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Закрыть"
    },
    {
      "id": "takeroom-anthropic-iconbutton--calendar",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Следующий период"
    },
    {
      "id": "takeroom-anthropic-iconbutton--disabled",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-selectfield--interactive",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Выбор услуги"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Без выбора"
    },
    {
      "id": "takeroom-anthropic-selectfield--error",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-selectfield--disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty-options",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Empty Options"
    },
    {
      "id": "takeroom-anthropic-selectfield--all-disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "All Disabled"
    },
    {
      "id": "takeroom-anthropic-selectfield--keyboard-boundary",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Keyboard Boundary"
    },
    {
      "id": "takeroom-anthropic-selectfield--two-instances",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Two Instances"
    },
    {
      "id": "takeroom-anthropic-switch--on",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Включён"
    },
    {
      "id": "takeroom-anthropic-switch--off",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Выключен"
    },
    {
      "id": "takeroom-anthropic-switch--disabled",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-textfield--empty",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Пустое"
    },
    {
      "id": "takeroom-anthropic-textfield--filled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Заполненное"
    },
    {
      "id": "takeroom-anthropic-textfield--error",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-textfield--required",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Обязательное"
    },
    {
      "id": "takeroom-anthropic-textfield--disabled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Недоступное"
    },
    {
      "id": "takeroom-anthropic-textfield--types",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Дата и стоимость"
    },
    {
      "id": "takeroom-anthropic-textfield--descriptions",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Descriptions"
    }
  ],
  "results": [
    {
      "name": "manager-button-variant-size-controls",
      "status": "FAIL",
      "error": "Expected values to be strictly equal:\n+ actual - expected\n\n+ 'rgb(245, 247, 253)'\n- 'rgb(255, 255, 255)'\n        ^\n"
    },
    {
      "name": "no-js-or-resource-errors",
      "status": "PASS"
    }
  ],
  "errors": [],
  "resources": []
}
```

## Probe C interpretation
Named locator reached the production button; color assertion observed rgb(245,247,253) during its source CSS transition to white. Probe D waits for CSS animations to finish before checking the unchanged exact expected color. No source edit and no broad rerun.

## Browser probe D source (Button transition timing only)
```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
const report='memory/verification/0063-K05a-storybook.md';
const root=resolve('apps/web/dist/storybook'),index=JSON.parse(await readFile(root+'/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title.startsWith('TakeRoom/Anthropic/'));
const expected={Button:7,IconButton:3,Badge:4,TextField:6,Checkbox:4,Switch:3,SelectField:4};
for(const [c,n] of Object.entries(expected))assert.ok(entries.filter(e=>e.title==='TakeRoom/Anthropic/'+c).length>=n,c);
assert.equal(new Set(Object.keys(index.entries)).size,Object.keys(index.entries).length);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
let browser;const results=[],errors=[],resources=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(error){results.push({name,status:'FAIL',error:error.message});}}
try{
 browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push(r.status()+' '+r.url());});
 async function go(c,name){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+c&&x.name===name);assert.ok(e,c+' '+name);await page.goto(base+'/iframe.html?id='+e.id+'&viewMode=story');await page.locator('#storybook-root > *').first().waitFor();return e;}

 async function manager(c,name){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+c&&x.name===name);await page.goto(base+'/?path=/story/'+e.id);await page.frameLocator('#storybook-preview-iframe').locator('#storybook-root > *').first().waitFor();await page.getByRole('tab',{name:/Controls/}).click();return page.frameLocator('#storybook-preview-iframe');}
 await check('manager-button-variant-size-controls',async()=>{const frame=await manager('Button','Основная');const variant=page.getByRole('row').filter({has:page.getByText('variant',{exact:true})}).getByRole('combobox');await variant.selectOption('secondary');await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(async e=>{e.blur();await Promise.all(e.getAnimations().map(animation=>animation.finished));});assert.equal(await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');const size=page.getByRole('row').filter({has:page.getByText('size',{exact:true})}).getByRole('combobox');await size.selectOption('lg');assert.equal(await frame.getByRole('button',{name:'Найти',exact:true}).evaluate(e=>getComputedStyle(e).minHeight),'54px');await page.screenshot({path:'.cache/plan0063/K05a-storybook.png',fullPage:true});});
 await check('no-js-or-resource-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);});
}finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}
await appendFile(report,'\n## Browser probe D results\n```json\n'+JSON.stringify({entries:entries.map(e=>({id:e.id,title:e.title,name:e.name})),results,errors,resources},null,2)+'\n```\n');
console.log(JSON.stringify({stories:entries.length,passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL'),info:results.filter(x=>x.status==='INFO'),errors,resources},null,2));

```

## Browser probe D results
```json
{
  "entries": [
    {
      "id": "takeroom-anthropic-badge--neutral",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Нейтральный"
    },
    {
      "id": "takeroom-anthropic-badge--success",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Опубликовано"
    },
    {
      "id": "takeroom-anthropic-badge--warning",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Ожидает"
    },
    {
      "id": "takeroom-anthropic-badge--danger",
      "title": "TakeRoom/Anthropic/Badge",
      "name": "Отменено"
    },
    {
      "id": "takeroom-anthropic-button--primary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Основная"
    },
    {
      "id": "takeroom-anthropic-button--secondary",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Вторичная"
    },
    {
      "id": "takeroom-anthropic-button--ghost",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Без рамки"
    },
    {
      "id": "takeroom-anthropic-button--danger",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Опасное действие"
    },
    {
      "id": "takeroom-anthropic-button--loading",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Загрузка"
    },
    {
      "id": "takeroom-anthropic-button--disabled",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-button--sizes",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Размеры"
    },
    {
      "id": "takeroom-anthropic-button--native-form",
      "title": "TakeRoom/Anthropic/Button",
      "name": "Native Form"
    },
    {
      "id": "takeroom-anthropic-checkbox--unchecked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Не выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--checked",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Выбран"
    },
    {
      "id": "takeroom-anthropic-checkbox--hint",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "С пояснением"
    },
    {
      "id": "takeroom-anthropic-checkbox--disabled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-checkbox--controlled",
      "title": "TakeRoom/Anthropic/Checkbox",
      "name": "Controlled"
    },
    {
      "id": "takeroom-anthropic-iconbutton--close",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Закрыть"
    },
    {
      "id": "takeroom-anthropic-iconbutton--calendar",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Следующий период"
    },
    {
      "id": "takeroom-anthropic-iconbutton--disabled",
      "title": "TakeRoom/Anthropic/IconButton",
      "name": "Недоступна"
    },
    {
      "id": "takeroom-anthropic-selectfield--interactive",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Выбор услуги"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Без выбора"
    },
    {
      "id": "takeroom-anthropic-selectfield--error",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-selectfield--disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-selectfield--empty-options",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Empty Options"
    },
    {
      "id": "takeroom-anthropic-selectfield--all-disabled",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "All Disabled"
    },
    {
      "id": "takeroom-anthropic-selectfield--keyboard-boundary",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Keyboard Boundary"
    },
    {
      "id": "takeroom-anthropic-selectfield--two-instances",
      "title": "TakeRoom/Anthropic/SelectField",
      "name": "Two Instances"
    },
    {
      "id": "takeroom-anthropic-switch--on",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Включён"
    },
    {
      "id": "takeroom-anthropic-switch--off",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Выключен"
    },
    {
      "id": "takeroom-anthropic-switch--disabled",
      "title": "TakeRoom/Anthropic/Switch",
      "name": "Недоступен"
    },
    {
      "id": "takeroom-anthropic-textfield--empty",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Пустое"
    },
    {
      "id": "takeroom-anthropic-textfield--filled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Заполненное"
    },
    {
      "id": "takeroom-anthropic-textfield--error",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-textfield--required",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Обязательное"
    },
    {
      "id": "takeroom-anthropic-textfield--disabled",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Недоступное"
    },
    {
      "id": "takeroom-anthropic-textfield--types",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Дата и стоимость"
    },
    {
      "id": "takeroom-anthropic-textfield--descriptions",
      "title": "TakeRoom/Anthropic/TextField",
      "name": "Descriptions"
    }
  ],
  "results": [
    {
      "name": "manager-button-variant-size-controls",
      "status": "PASS"
    },
    {
      "name": "no-js-or-resource-errors",
      "status": "PASS"
    }
  ],
  "errors": [],
  "resources": []
}
```

## Final result — PASS
- Seven production story files contain all31 original exports plus7 justified edge exports; built38stories. Runtime imports use ./index, not artifacts. Legacy UI-kit exports checked against actual built index: 13.
- make -C prog check PASS initially and after the one Sizes story layout correction. Storybook build PASS on both matching revisions; existing large-chunk warning retained. No component source, CSS, public API or dependency edits.
- Baseline matrix:38stories × desktop1440x1000/mobile390x844 =76 rendered views PASS, no overflow/JS/resource errors. After Sizes-only align-items/gap correction: changed Sizes rechecked at desktop (computed minima36/46/54, actual36/46/54.5) and mobile390 overflow; other37 unchanged stories retain initial matrix evidence. Full matrix was not needlessly repeated.
- Targeted native/controlled/ARIA/disabled/focus/keyboard interactions PASS. Cyrillic typeahead used trusted Chromium CDP key events because Playwright keyboard.press rejects Cyrillic names. Select Tab/ShiftTab/outside/blur, empty/all-disabled, two instances and hidden values checked.
- Manager Controls PASS: Button variant/size, Select value, Switch checked. Button probe needed a specific locator and waiting for source CSS transition before exact color assertion; earlier failures remain above, no expected value weakening or component change.
- Legacy ThemeProvider smoke PASS. All probes JS/resource errors0. Preserved baseline SHA256 45/45 PASS. Screenshot: .cache/plan0063/K05a-storybook.png (69255 bytes), actual final manager with secondary/lg Controls visually inspected.
- Exact inline browser sources and results A–D are above. Commands: direct ssh taskstree-local / cd project; make -C prog check; make -C prog sh with pnpm --filter @app/web run storybook:build; inline Node/Playwright; targeted Prettier for scoped sources; scoped git diff and explicit untracked whitespace validation.
- Limits:7core only. K05b still owns six remaining core components/15source exports. Twelve patterns and full87story reconciliation remain K06+ and K19. No page migration, real API/DB writes, full suite, server/tunnel publication, tests/framework/config addition, commit/push. Parent plan/status/dashboard unchanged.

Final report whitespace check initially found 1 trailing-space lines in captured tool output; stripped trailing whitespace only, preserving commands/results. Final explicit whitespace/newline validation and scoped git diff check PASS.
