# K05b — Production core Storybook acceptance

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All project commands direct SSH, shell=/bin/sh login=false, Make/Docker. Predecessors accepted by coordinator. Eight scoped files; no production component edits.

## Baseline SHA256 and story IDs

```json
{
  "hashes": {
    "apps/web/src/shared/ui/ActionTypes.stories.js": "5f7488999bfb5b100579eb10f1b3a4d4c79298ade1f83b3c8eee41ab41f86b23",
    "apps/web/src/shared/ui/Alert.module.css": "be2905a375c74df68a16e4f6b2479c3adc2e305baaff0fc07c562b3359388a71",
    "apps/web/src/shared/ui/Alert.tsx": "bf39d0c373d1514e38fa3378fe99c4846f2435720e60766a7b80458dbbc97761",
    "apps/web/src/shared/ui/Badge.module.css": "7813cbb377607d8af86eef4f5461e3f2173e1b07ee435725f8e3e51812b8b76e",
    "apps/web/src/shared/ui/Badge.stories.js": "fcc315f7533c3724597e7f38327d0d833855e15c5d676aee6ed7e879c3942035",
    "apps/web/src/shared/ui/Badge.tsx": "0148f40c29ecc8be30705e798c5b18a3fa0d87c9a9f713d12f13a491d13ef5e9",
    "apps/web/src/shared/ui/Button.module.css": "7eedf5c06e5611fa25a3a2599d8910a4d3ddf3044f318877fb6fa88a713b31d9",
    "apps/web/src/shared/ui/Button.stories.js": "afab6832b27c4da625cc991376abb3f670edd0ea42e224c553616695c60b16f2",
    "apps/web/src/shared/ui/Button.tsx": "f9dda873df3fdc8f8fe682d3bcb0fd02327350b08222538e4bb3a10f291a5165",
    "apps/web/src/shared/ui/Checkbox.module.css": "5d97d7b86caa6ad94b5367d455682a0ccc00d9a197aa33125f07a910ddfb0f1b",
    "apps/web/src/shared/ui/Checkbox.stories.js": "546d9bcdac42df91ea5668677b684b4fc4ce51da300de1576042dbbed34b48a1",
    "apps/web/src/shared/ui/Checkbox.tsx": "4824270fb0d142c433a8f08b5ca2bb8e1e2908ad7e7af5cb9d711bb75b09de6e",
    "apps/web/src/shared/ui/ContactValue.module.css": "fdf7f3b434c650746c92f1ae539a96abac86d82685ad1cba33a639163f9daba1",
    "apps/web/src/shared/ui/ContactValue.tsx": "6b873fa58b154875d06074331acb6bff0fc056c1da04cde5d038cdae1ad1510e",
    "apps/web/src/shared/ui/EmptyState.module.css": "d2c85e2194df981d83e3a3e21191f7db34e19c6c9fb56645801b4fe3723f3f54",
    "apps/web/src/shared/ui/EmptyState.tsx": "35894839c06710b4ae84d693e41c376a3bd92a3b197e67167b4069254a47817f",
    "apps/web/src/shared/ui/FeedbackTypes.stories.js": "6b464e3c328a9277475c9d6a9cd7b2e8be13b610aca33b5a5c6ed3d579fe0ec0",
    "apps/web/src/shared/ui/FieldError.tsx": "5c82fe240b4f1a7c470b491187cff71c21619709905b8b0ff28792d98507ab06",
    "apps/web/src/shared/ui/FieldTypes.stories.js": "e4365a25796905cb6a223c07e2a33e44f576a01173667177439e1acad894e4f5",
    "apps/web/src/shared/ui/IconButton.module.css": "0772db1ecd7cf3632a964e847ad3eb4d5e0cd669a65ba58b9e222ef1d1550330",
    "apps/web/src/shared/ui/IconButton.stories.js": "45a489884666d6a0831b33647734daa7b1923deddc48b7d71ff91543e15be69e",
    "apps/web/src/shared/ui/IconButton.tsx": "c55d42a50ddaaad290969af2b104b7c8b55e9f704b85b82279aca09c778df169",
    "apps/web/src/shared/ui/Modal.module.css": "6f7f92014ace264da15063771d3af7bb67b7e45a98cfc8b3fd1b9213c594e037",
    "apps/web/src/shared/ui/Modal.tsx": "7835f87ee44d0d5834fb4aba1057ec9ade6cf97e7cea5087d89f661cb2d3735b",
    "apps/web/src/shared/ui/Pagination.module.css": "592784b079c1818dc74fd3fb96eca3e723b30e8a37650229d1a1d17d71d3b4a7",
    "apps/web/src/shared/ui/Pagination.tsx": "038ae719b6e9100d558b7f162165cbf71ea40495dc8e1c665688b832cbd1bcb9",
    "apps/web/src/shared/ui/SegmentedControl.module.css": "7649d9d9f31e20305492c42086710e3a640c7fe462cb8816c22d433393fa17b6",
    "apps/web/src/shared/ui/SegmentedControl.tsx": "db1a10e0309f149ac2822bd327a930ef83a06a9683f43ac52bdcdbe23ec1a46f",
    "apps/web/src/shared/ui/SelectField.module.css": "874bf692de5137125ce78ba60d3b1ea323892d2a9e39cc0c42b54724cd447d93",
    "apps/web/src/shared/ui/SelectField.stories.js": "58649d5f5d13e4efee4a075f89a031b247a8140274d2eda74ad3eb9f8885c74e",
    "apps/web/src/shared/ui/SelectField.tsx": "d9dd61c5960c6e37189eb747084ebe48d262b3f6da83ea956f5b0c0f0bd22213",
    "apps/web/src/shared/ui/Skeleton.module.css": "3777847180b6e3c55e1f7debf38d05f06032cb81301c4c5864522320c5caa6e8",
    "apps/web/src/shared/ui/Skeleton.tsx": "ccdb358228f693fdb2f2372c73784916d08affed25c93c335b73d5e9448443a5",
    "apps/web/src/shared/ui/SpecializedTypes.stories.js": "28a031f2809ddaa44e0cf536e72066b104f7aa69ca9e0eb52ff3b08a4c02cbe2",
    "apps/web/src/shared/ui/Switch.module.css": "184206dd9c655bf653d2e655b6bd3cd0e21151a58241a3390734e649970575ac",
    "apps/web/src/shared/ui/Switch.stories.js": "7e08c9fabc0cc0b81f39d25d819cd445af6818333b3e96e9241788513d2b45a1",
    "apps/web/src/shared/ui/Switch.tsx": "caf08ac0bf5a191455f8570b72713468a1598861656deb54bf2a0cad66e3cc13",
    "apps/web/src/shared/ui/TextField.module.css": "039a2c0bd95f996620b577f75c30683d43e3f09711f4b6b9663d55a062c3c27c",
    "apps/web/src/shared/ui/TextField.stories.js": "61a60ec09489b54ba47c5b630d0fb285c3b666a5587ec879460c77090175a369",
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
    "apps/web/.storybook/preview.js": "f7d7db589ed612dc3adec2dcbb16575c2679ece5dd2b8b403d1c42bd5e9fd157",
    "apps/web/.storybook/main.js": "39cf47b845955cf05599d9db9a032e8e60a028ffc4390d1e76aa964330db2280",
    "apps/web/src/app/styles/tokens.css": "23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8",
    "apps/web/package.json": "9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41",
    "pnpm-lock.yaml": "01ebe6ff127ece909e4712db929d2b7b58c782defde9a02619dd94621c19690b"
  },
  "ids": [
    "takeroom-accountlifecycle--active",
    "takeroom-accountlifecycle--blocked",
    "takeroom-accountlifecycle--deleted",
    "takeroom-accountlifecycle--owner",
    "takeroom-admin-accounts--create",
    "takeroom-admin-accounts--create-pending",
    "takeroom-admin-accounts--credentials",
    "takeroom-admin-accounts--credentials-pending",
    "takeroom-catalogs-activity--create",
    "takeroom-catalogs-activity--pending",
    "takeroom-catalogs-activity--rename-hidden",
    "takeroom-catalogs-activity--failed-save",
    "takeroom-catalogs-activity--list",
    "takeroom-catalogs-equipment--create",
    "takeroom-catalogs-equipment--pending",
    "takeroom-catalogs-equipment--rename-hidden",
    "takeroom-catalogs-equipment--failed-save",
    "takeroom-catalogs-equipment--list",
    "takeroom-catalogs-service--create",
    "takeroom-catalogs-service--pending",
    "takeroom-catalogs-service--rename-hidden",
    "takeroom-catalogs-service--failed-save",
    "takeroom-catalogs-service--activity-links",
    "takeroom-catalogs-service--list",
    "takeroom-associations--owner",
    "takeroom-associations--practitioner",
    "takeroom-associations--suspended",
    "takeroom-associations--administrator",
    "takeroom-associations--history",
    "takeroom-associations--empty",
    "takeroom-associations--loading",
    "takeroom-associations--submit",
    "takeroom-auth--login",
    "takeroom-auth--login-pending",
    "takeroom-auth--login-error",
    "takeroom-auth--password",
    "takeroom-booking--interval",
    "takeroom-booking--confirmed",
    "takeroom-booking--large-total",
    "takeroom-booking--cancelled",
    "takeroom-booking--contact-safety",
    "takeroom-holding-data--filled",
    "takeroom-holding-data--empty",
    "takeroom-holding-data--pending",
    "takeroom-holding-data--saved",
    "takeroom-holding-data--server-error",
    "takeroom-locationaddress--empty",
    "takeroom-locationeditor--filled",
    "takeroom-locationeditor--new",
    "takeroom-locationeditor--pending",
    "takeroom-locationeditor--inherited",
    "takeroom-locationeditor--validation",
    "takeroom-locationeditor--save-failure",
    "takeroom-locationeditor--save-success-navigation",
    "takeroom-locationsavedmap--saved",
    "takeroom-locationsavedmap--missing",
    "takeroom-locationsavedmap--unavailable",
    "takeroom-roomcard--empty",
    "takeroom-roomcard--equipment",
    "takeroom-locationsearch--empty",
    "takeroom-locationsearch--loading",
    "takeroom-locationsearch--error",
    "takeroom-locationsearch--guest",
    "takeroom-locationsearch--practitioner",
    "takeroom-locationsearch--empty-location",
    "takeroom-locationsearch--compact-filters",
    "takeroom-bookingcancellation--ordinary",
    "takeroom-bookingcancellation--administrator",
    "takeroom-bookingcancellation--history",
    "takeroom-bookingservicing--future",
    "takeroom-bookingservicing--in-progress",
    "takeroom-bookingservicing--finished",
    "takeroom-bookingservicing--removed",
    "takeroom-bookingservicing--cancelled",
    "takeroom-bookingservicing--practitioner",
    "takeroom-ownercalendar--day",
    "takeroom-ownercalendar--week",
    "takeroom-ownercalendar--month",
    "takeroom-ownercalendar--empty",
    "takeroom-ownercalendar--create",
    "takeroom-ownercalendar--pending",
    "takeroom-ownercalendar--error",
    "takeroom-ownercalendar--finished",
    "takeroom-ownercalendar--navigation",
    "takeroom-ownercalendar--workspace",
    "takeroom-ownercalendar--pending-panel",
    "takeroom-practitionercalendar--day",
    "takeroom-practitionercalendar--week",
    "takeroom-practitionercalendar--month",
    "takeroom-practitionercalendar--empty",
    "takeroom-practitionercalendar--cancelled",
    "takeroom-practitionercalendar--room",
    "takeroom-practitionercalendar--midnight",
    "takeroom-practitionercalendar--multiple-locations",
    "takeroom-practitioner-city--results",
    "takeroom-practitioner-city--loading",
    "takeroom-practitioner-city--empty",
    "takeroom-practitioner-city--error",
    "takeroom-practitioner-city--pending-save",
    "takeroom-practitioner-city--editor",
    "practitioners-editors--content",
    "practitioners-editors--pending",
    "practitioners-editors--read-only",
    "practitioners-editors--empty",
    "practitioners-editors--activities",
    "practitioners-editors--services",
    "practitioners-editors--optional-terms",
    "practitioners-editors--hidden-admin-service",
    "practitioners-editors--save-failure",
    "practitioners-editors--services-failure",
    "practitioners-editors--add-service",
    "practitioners-editors--multiple-drafts",
    "takeroom-practitionerschedule--filled",
    "takeroom-practitionerschedule--empty",
    "takeroom-practitionerschedule--missing-city",
    "takeroom-practitionerschedule--pending",
    "takeroom-practitionerschedule--save-failure",
    "takeroom-practitionerschedule--midnight",
    "takeroom-practitionersearch--empty",
    "takeroom-practitionersearch--loading",
    "takeroom-practitionersearch--error",
    "takeroom-practitionersearch--results",
    "takeroom-practitionersearch--separate-intervals",
    "takeroom-practitionersearch--filters-and-results",
    "takeroom-publicassociations--practitioners",
    "takeroom-publicassociations--locations",
    "takeroom-publicassociations--empty",
    "takeroom-publicpractitioner--complete",
    "takeroom-publicpractitioner--no-services-or-schedule",
    "takeroom-publicpractitioner--optional-terms",
    "takeroom-publicpractitioner--exact-large-price",
    "takeroom-publicplace--holding",
    "takeroom-publicplace--location",
    "takeroom-publicplace--room",
    "takeroom-publicplace--schedule",
    "takeroom-publicplace--terms",
    "takeroom-publicplace--location-with-rooms",
    "takeroom-publicplace--empty-location",
    "takeroom-publicplace--empty-schedule",
    "takeroom-publicplace--split-and-overnight-schedule",
    "takeroom-publicplace--contact-safety",
    "takeroom-publicationlifecycle--published",
    "takeroom-publicationlifecycle--hidden",
    "takeroom-publicationlifecycle--closed",
    "takeroom-publicationlifecycle--not-ready",
    "takeroom-publicationlifecycle--confirmation",
    "takeroom-publicationlifecycle--pending",
    "takeroom-publicationlifecycle--readiness-owner",
    "takeroom-publicationlifecycle--readiness-admin",
    "takeroom-publicationlifecycle--inactive-account",
    "takeroom-publicationlifecycle--async-anchor-navigation",
    "takeroom-roomeditor--create",
    "takeroom-roomeditor--filled",
    "takeroom-roomeditor--empty-equipment",
    "takeroom-roomeditor--save-failure",
    "takeroom-roomeditor--pending",
    "takeroom-roomeditor--create-success-navigation",
    "takeroom-roomrentalterms--filled",
    "takeroom-roomrentalterms--draft",
    "takeroom-roomrentalterms--pending",
    "takeroom-roomrentalterms--save-failure",
    "takeroom-roomrentalterms--precision",
    "takeroom-roomschedule--filled",
    "takeroom-roomschedule--empty",
    "takeroom-roomschedule--missing-geography",
    "takeroom-roomschedule--pending",
    "takeroom-roomschedule--save-failure",
    "takeroom-roomschedule--midnight",
    "takeroom-holding-details--one-location",
    "takeroom-holding-details--no-locations",
    "practitioners-details--default",
    "practitioners-details--no-city-or-services",
    "practitioners-details--no-price-or-duration",
    "practitioners-details--large-exact-price",
    "takeroom-availabilitygrid--location-day",
    "takeroom-availabilitygrid--room-week",
    "takeroom-availabilitygrid--room-month",
    "takeroom-availabilitygrid--unknown",
    "takeroom-availabilitygrid--empty",
    "takeroom-availabilitygrid--invalid-draft",
    "takeroom-unsavedchanges--multiple-forms",
    "takeroom-ui-kit-actions--types-and-states",
    "takeroom-ui-kit-actions--toggle",
    "takeroom-anthropic-badge--neutral",
    "takeroom-anthropic-badge--success",
    "takeroom-anthropic-badge--warning",
    "takeroom-anthropic-badge--danger",
    "takeroom-anthropic-button--primary",
    "takeroom-anthropic-button--secondary",
    "takeroom-anthropic-button--ghost",
    "takeroom-anthropic-button--danger",
    "takeroom-anthropic-button--loading",
    "takeroom-anthropic-button--disabled",
    "takeroom-anthropic-button--sizes",
    "takeroom-anthropic-button--native-form",
    "takeroom-anthropic-checkbox--unchecked",
    "takeroom-anthropic-checkbox--checked",
    "takeroom-anthropic-checkbox--hint",
    "takeroom-anthropic-checkbox--disabled",
    "takeroom-anthropic-checkbox--controlled",
    "takeroom-ui-kit-feedback-and-states--statuses",
    "takeroom-ui-kit-feedback-and-states--alerts",
    "takeroom-ui-kit-feedback-and-states--loading",
    "takeroom-ui-kit-feedback-and-states--empty",
    "takeroom-ui-kit-feedback-and-states--load-failure",
    "takeroom-ui-kit-feedback-and-states--access",
    "takeroom-ui-kit-fields-and-choices--interactive-fields",
    "takeroom-ui-kit-fields-and-choices--field-states",
    "takeroom-ui-kit-fields-and-choices--form-data-semantics",
    "takeroom-anthropic-iconbutton--close",
    "takeroom-anthropic-iconbutton--calendar",
    "takeroom-anthropic-iconbutton--disabled",
    "takeroom-anthropic-selectfield--interactive",
    "takeroom-anthropic-selectfield--empty",
    "takeroom-anthropic-selectfield--error",
    "takeroom-anthropic-selectfield--disabled",
    "takeroom-anthropic-selectfield--empty-options",
    "takeroom-anthropic-selectfield--all-disabled",
    "takeroom-anthropic-selectfield--keyboard-boundary",
    "takeroom-anthropic-selectfield--two-instances",
    "takeroom-ui-kit-specialized--date-time-and-money",
    "takeroom-anthropic-switch--on",
    "takeroom-anthropic-switch--off",
    "takeroom-anthropic-switch--disabled",
    "takeroom-anthropic-textfield--empty",
    "takeroom-anthropic-textfield--filled",
    "takeroom-anthropic-textfield--error",
    "takeroom-anthropic-textfield--required",
    "takeroom-anthropic-textfield--disabled",
    "takeroom-anthropic-textfield--types",
    "takeroom-anthropic-textfield--descriptions",
    "takeroom-ui-kit-content--foundation"
  ]
}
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

exit=0
```

## Storybook build
Command: make -C prog sh / pnpm --filter @app/web run storybook:build. Exit 0. Captured output excerpt follows (tool output truncated chunk listing).
```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools /bin/sh
$ storybook build -o dist/storybook --disable-telemetry
Warning: truncated output (original token count: 2549)
Total output lines: 237


┌  Building storybook v10.6.2
│
◇  Cleaning outputDir: dist/storybook
│
◇  Loading presets
│
◇  Building manager..
(node:48) [DEP0205] DeprecationWarning: `module.register()` is deprecated. Use `module.registerHooks()` instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
│
●  Building open services..
│
●  Building preview..
│  Vite vite v8.3.5 building client environment for production...
transforming...
✓ 939 modules transformed.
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
│  dist/storybook/assets/iframe-9xIRhRap.js
│  0.04 kB │ gzip:   0.06 kB
│  dist/storybook/assets/LocationEditor.module-Bz254ZGT.js
│  0.20 kB │ gzip:   0.18 kB
│  dist/storybook/assets/invalidate-availability-CRlDWbKv.js
│  0.38 kB │ gzip:   0.27 kB
│  dist/storybook/assets/PublicPageContent.module-Bt0Xp4zH.js
│  0.40 kB │ gzip:   0.27 kB
│  dist/storybook/assets/jsx-runtime-MKhVqBIO.js
│  0.43 kB │ gzip:   0.30 kB
│  dist/storybook/assets/AddressPicker.stories-BthZ0WA4.js
│  0.50 kB │ gzip:   0.34 kB
│  dist/storybook/assets/IconButton.stories-DRpqA-du.js
│  0.70 kB │ gzip:   0.48 kB
│  dist/storybook/assets/Badge.stories-BtKNqg6i.js
│  0.78 kB │ gzip:   0.48 kB
│  dist/storybook/assets/Skeleton.stories-EP3d6k96.js
│  0.79 kB │ gzip:   0.51 kB
│  dist/storybook/assets/Switch.stories-DB8kRP70.js
│  0.90 kB │ gzip:   0.55 kB
│  dist/storybook/assets/SpecializedTypes.stories-ClBwg7Gm.js
│  0.98 kB │ gzip:   0.54 kB
│  dist/storybook/assets/UiKit.stories-D5s7uqiU.js
│  1.01 kB │ gzip:   0.59 kB
│  dist/storybook/assets/EmptyState.stories-DjTDHPhl.js
│  1.20 kB │ gzip:   0.74 kB
│  dist/storybook/assets/rolldown-runtime-sJBDdmOt.js
│  1.20 kB │ gzip:   0.67 kB
│  dist/storybook/assets/Pagination.stories-CwSYYVhf.js
│  1.27 kB │ gzip:   0.70 kB
│  dist/storybook/assets/Checkbox.stories-pM3nDYFb.js
│  1…549 tokens truncated…  dist/storybook/assets/Servicing.stories-Cvf-3gM2.js
│  4.37 kB │ gzip:   2.04 kB
│  dist/storybook/assets/Bookings.stories-BqzLc8jv.js
│  4.48 kB │ gzip:   2.07 kB
│  dist/storybook/assets/PractitionerCalendar.stories-B4tHlxow.js
│  5.07 kB │ gzip:   2.22 kB
│  dist/storybook/assets/RoomForm.stories-1bjHoexI.js
│  5.13 kB │ gzip:   2.20 kB
│  dist/storybook/assets/AddressPicker-DDRFArIa.js
│  5.15 kB │ gzip:   1.92 kB
│  dist/storybook/assets/HoldingForm.stories-Da5FIcJX.js
│  5.50 kB │ gzip:   2.38 kB
│  dist/storybook/assets/AdminAccountForms.stories-CG_rPvMc.js
│  5.53 kB │ gzip:   2.22 kB
│  dist/storybook/assets/PublicPractitionerContent.stories-D0kASt9G.js
│  6.00 kB │ gzip:   2.46 kB
│  dist/storybook/assets/EquipmentForm.stories-B8hVCG1n.js
│  6.30 kB │ gzip:   2.65 kB
│  dist/storybook/assets/ActivityForm.stories-DljSf9vs.js
│  6.34 kB │ gzip:   2.68 kB
│  dist/storybook/assets/RentalTermsForm.stories-BT6J6JXi.js
│  7.15 kB │ gzip:   3.05 kB
│  dist/storybook/assets/LocationForm.stories-qHE-lFh-.js
│  7.25 kB │ gzip:   2.96 kB
│  dist/storybook/assets/useQuery-DMT3_BlF.js
│  8.52 kB │ gzip:   3.18 kB
│  dist/storybook/assets/CityPicker.stories-DihR1rea.js
│  8.93 kB │ gzip:   3.49 kB
│  dist/storybook/assets/ServiceForm.stories-DZIEnefs.js
│  9.53 kB │ gzip:   3.46 kB
│  dist/storybook/assets/PractitionerSchedule.stories-Bgg8ILd7.js
│  9.65 kB │ gzip:   3.72 kB
│  dist/storybook/assets/RoomSchedule.stories-ZlfyMSo4.js
│  10.12 kB │ gzip:   3.88 kB
│  dist/storybook/assets/PractitionerSearch.stories-BfccI-e3.js
│  11.31 kB │ gzip:   4.22 kB
│  dist/storybook/assets/react-dom-CwkDzVs4.js
│  11.67 kB │ gzip:   4.08 kB
│  dist/storybook/assets/LocationSearch.stories-CIbdNlnB.js
│  11.93 kB │ gzip:   4.55 kB
│  dist/storybook/assets/Publication.stories-BNybIb81.js
│  12.69 kB │ gzip:   4.51 kB
│  dist/storybook/assets/Associations.stories-BvMOLAdu.js
│  12.73 kB │ gzip:   4.57 kB
│  dist/storybook/assets/Booking.stories-C6oFhyv1.js
│  13.80 kB │ gzip:   5.11 kB
│  dist/storybook/assets/errors-DN4dCSpQ.js
│  13.81 kB │ gzip:   4.76 kB
│  dist/storybook/assets/ProfileEditors.stories-COK5tQ2s.js
│  13.95 kB │ gzip:   4.94 kB
│  dist/storybook/assets/OwnerCalendar.stories-CwU7IEz3.js
│  14.43 kB │ gzip:   5.15 kB
│  dist/storybook/assets/PublicPlace.stories-BZlePUUL.js
│  16.64 kB │ gzip:   5.98 kB
│  dist/storybook/assets/ui-BuGshGdT.js
│  18.42 kB │ gzip:   6.57 kB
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
│  dist/storybook/assets/PointMap-Bh5Rdp-j.js
│  1,072.15 kB │ gzip: 293.71 kB
│  dist/storybook/assets/iframe-BijREK0V.js
│  1,334.09 kB │ gzip: 385.65 kB

│
▲  Vite [plugin builtin:vite-reporter]
│  (!) Some chunks are larger than 500 kB after minification. Consider:
│  - Using dynamic import() to code-split the application
│  - Use build.rolldownOptions.output.codeSplitting to improve chunking:
│  ]8;;https://rolldown.rs/reference/OutputOptions.codeSplittinghttps://rolldown.rs/reference/OutputOptions.codeSplitting]8;;
│  - Adjust chunk size limit for this warning via
│  build.chunkSizeWarningLimit.
│  Vite ✓ built in 6.67s
│
◇  Output directory: /workspace/apps/web/dist/storybook
│
└  Storybook build completed successfully

make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```

## Browser A source (inline Node through make -C prog sh)
```js
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, appendFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

const report='memory/verification/0063-K05b-storybook.md';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const names=['Modal','Alert','Skeleton','EmptyState','SegmentedControl','Pagination'];
const all=Object.values(index.entries);
const entries=all.filter(e=>e.type==='story'&&names.some(n=>e.title==='TakeRoom/Anthropic/'+n));
const original={Modal:['interactive'],Alert:['info','success','warning','danger','dismissible'],Skeleton:['line','card'],EmptyState:['no-bookings','no-results'],SegmentedControl:['search','calendar'],Pagination:['interactive','single','last']};
const baseline=JSON.parse((await readFile(report,'utf8')).match(/\x60\x60\x60json\n([\s\S]*?)\n\x60\x60\x60/)[1]);
const results=[],errors=[],resources=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:e.message});}}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{
  let file;
  try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+sep))throw Error('path');const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch{res.writeHead(404).end('Not found');}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
function find(component,key){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+component&&x.id.endsWith('--'+key));assert.ok(e,component+'/'+key+' missing');return e;}
try{
 await check('index-and-preserved-baseline',async()=>{
  assert.equal(entries.length,24);
  assert.equal(new Set(all.map(e=>e.id)).size,all.length);
  for(const [n,keys]of Object.entries(original))for(const key of keys)find(n,key);
  for(const id of baseline.ids)assert.ok(index.entries[id],id);
  for(const [path,sha]of Object.entries(baseline.hashes))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);
  assert.equal(new Set(all.filter(e=>e.type==='story'&&e.title.startsWith('TakeRoom/Anthropic/')).map(e=>e.title)).size,13);
 });
 browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(8000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)resources.push({url:r.url(),status:r.status()});});
 async function goto(component,key){await page.goto(origin+'/iframe.html?id='+find(component,key).id+'&viewMode=story');await page.waitForFunction(()=>document.querySelector('#storybook-root')?.children.length>0);await page.evaluate(()=>document.fonts.ready);}
 async function open(){await page.getByRole('button',{name:'Открыть окно',exact:true}).click();await page.getByRole('dialog').waitFor();await page.waitForTimeout(200);}
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  for(const e of entries)await check('matrix-'+viewport.width+'-'+e.id,async()=>{
   await page.goto(origin+'/iframe.html?id='+e.id+'&viewMode=story');
   await page.waitForFunction(()=>document.querySelector('#storybook-root')?.children.length>0);
   await page.evaluate(()=>document.fonts.ready);
   if(e.title.endsWith('/Modal'))await open();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   if(e.title.endsWith('/Modal')){const b=await page.getByRole('dialog').boundingBox();assert.ok(b.x>=0&&b.x+b.width<=viewport.width+.5&&b.height<=viewport.height-39);if(e.id.endsWith('--interactive')&&viewport.width===390)await page.screenshot({path:'.cache/plan0063/K05b-modal.png'});}
   if(e.title.endsWith('/Alert'))assert.equal(await page.getByRole(e.id.endsWith('--danger')?'alert':'status').count(),1);
   if(e.title.endsWith('/EmptyState'))assert.equal(await page.getByRole('heading',{level:2}).count(),1);
   if(e.title.endsWith('/SegmentedControl'))assert.equal(await page.getByRole('radiogroup').count(),1);
   if(e.title.endsWith('/Pagination'))assert.equal(await page.getByRole('navigation',{name:'Страницы результатов'}).count(),1);
  });
 }
 await page.setViewportSize({width:1440,height:1000});
 await check('modal-keyboard-focus-close-save-backdrop',async()=>{
  await goto('Modal','interactive');
  const opener=page.getByRole('button',{name:'Открыть окно',exact:true});
  await opener.focus();await page.keyboard.press('Enter');await page.getByRole('dialog',{name:'Название пространства'}).waitFor();await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>document.querySelector('dialog').contains(document.activeElement)),true);
  await opener.evaluate(e=>e.focus());assert.equal(await page.evaluate(()=>document.querySelector('dialog').contains(document.activeElement)),true);
  const close=page.getByRole('button',{name:'Закрыть',exact:true}),save=page.getByRole('button',{name:'Сохранить',exact:true});
  await save.focus();await page.keyboard.press('Tab');assert.equal(await close.evaluate(e=>e===document.activeElement),true);
  await close.focus();await page.keyboard.press('Shift+Tab');assert.equal(await save.evaluate(e=>e===document.activeElement),true);
  await page.getByLabel('Название',{exact:true}).click();assert.equal(await page.getByRole('dialog').count(),1);
  const bounds=await page.getByRole('dialog').boundingBox();await page.mouse.click(bounds.x+10,bounds.y+10);assert.equal(await page.getByRole('dialog').count(),1);
  await page.keyboard.press('Escape');await page.locator('dialog').waitFor({state:'hidden'});assert.equal(await opener.evaluate(e=>e===document.activeElement),true);
  for(const name of ['Закрыть','Отмена','Сохранить']){await open();await page.getByRole('button',{name,exact:true}).click();await page.locator('dialog').waitFor({state:'hidden'});assert.equal(await opener.evaluate(e=>e===document.activeElement),true);}
  assert.ok((await page.locator('#storybook-root').innerText()).includes('Пример сохранён'));
  await open();await page.mouse.click(1,1);await page.locator('dialog').waitFor({state:'hidden'});assert.equal(await opener.evaluate(e=>e===document.activeElement),true);
 });
 await check('modal-focus-exclusions-rerender-unmount',async()=>{
  await goto('Modal','focus-edges');await open();
  const close=page.getByRole('button',{name:'Закрыть',exact:true}),save=page.getByRole('button',{name:'Сохранить',exact:true});
  await close.focus();const focused=[];
  for(let i=0;i<10;i++){focused.push(await page.evaluate(()=>document.activeElement.textContent));await page.keyboard.press('Tab');}
  assert.ok(!focused.some(s=>['Отключено','Скрыто','Инертно'].includes(s)));
  await save.focus();await page.keyboard.press('Tab');assert.equal(await close.evaluate(e=>e===document.activeElement),true);
  const update=page.getByRole('button',{name:'Обновить соседнее состояние'});await update.click();await page.getByText('Обновление: 1',{exact:true}).waitFor();assert.equal(await update.evaluate(e=>e===document.activeElement),true);assert.equal(await page.locator('dialog[open]').count(),1);
  await page.getByRole('button',{name:'Размонтировать окно'}).click();assert.equal(await page.locator('dialog').count(),0);assert.equal(await page.getByRole('button',{name:'Открыть окно'}).evaluate(e=>e===document.activeElement),true);
  await page.getByRole('button',{name:'Вернуть окно'}).click();await open();await page.getByRole('button',{name:'Удалить кнопку открытия'}).click();await page.getByRole('button',{name:'Размонтировать окно'}).click();assert.equal(await page.locator('dialog').count(),0);assert.equal(await page.evaluate(()=>document.activeElement.isConnected),true);
 });
 await check('modal-no-footer-long-content-reduced-motion',async()=>{
  await goto('Modal','no-footer');await open();assert.equal(await page.getByRole('button',{name:'Сохранить',exact:true}).count(),0);await page.getByRole('button',{name:'Закрыть',exact:true}).click();await page.locator('dialog').waitFor({state:'hidden'});
  await page.setViewportSize({width:390,height:844});await goto('Modal','long-content');await open();
  assert.equal(await page.locator('dialog').evaluate(e=>e.scrollHeight>e.clientHeight),true);await page.getByText('Конец длинного содержимого',{exact:true}).scrollIntoViewIfNeeded();assert.equal(await page.getByText('Конец длинного содержимого',{exact:true}).isVisible(),true);
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('dialog').evaluate(e=>getComputedStyle(e).animationName),'none');await page.keyboard.press('Escape');await page.emulateMedia({reducedMotion:'no-preference'});await page.setViewportSize({width:1440,height:1000});
 });
 await check('segmented-native-keyboard-roving-boundaries',async()=>{
  await goto('SegmentedControl','calendar');const radios=page.getByRole('radio');assert.equal(await radios.count(),3);assert.equal(await page.locator('[role=radio][aria-checked=true]').innerText(),'Неделя');
  const week=page.getByRole('radio',{name:'Неделя'});await week.focus();
  for(const [key,name]of [['ArrowRight','Месяц'],['ArrowDown','День'],['ArrowLeft','Месяц'],['ArrowUp','Неделя'],['Home','День'],['End','Месяц']]){
   await page.keyboard.press(key);const r=page.getByRole('radio',{name,exact:true});assert.equal(await r.getAttribute('aria-checked'),'true');assert.equal(await r.evaluate(e=>e===document.activeElement),true);assert.equal(await page.locator('[role=radio][tabindex="0"]').count(),1);
  }
  await page.getByRole('radio',{name:'День',exact:true}).focus();await page.keyboard.press('Space');assert.equal(await page.getByRole('radio',{name:'День',exact:true}).getAttribute('aria-checked'),'true');
  await week.focus();await page.keyboard.press('Enter');assert.equal(await week.getAttribute('aria-checked'),'true');
  await page.keyboard.press('Tab');assert.equal(await page.getByRole('button',{name:'После группы'}).evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('Shift+Tab');assert.equal(await week.evaluate(e=>e===document.activeElement),true);await page.keyboard.press('Shift+Tab');assert.equal(await page.getByRole('button',{name:'Перед группой'}).evaluate(e=>e===document.activeElement),true);
  await goto('SegmentedControl','missing-value');assert.equal(await page.locator('[role=radio][aria-checked=true]').count(),0);assert.equal(await page.getByRole('radio').first().getAttribute('tabindex'),'0');
  await goto('SegmentedControl','empty-options');assert.equal(await page.getByRole('radio').count(),0);assert.equal(await page.getByRole('radiogroup').count(),1);
 });
 await check('pagination-boundaries-controls-floor-and-no-render-callback',async()=>{
  await goto('Pagination','interactive');const back=page.getByRole('button',{name:'Назад',exact:true}),next=page.getByRole('button',{name:'Далее',exact:true});
  assert.equal(await back.isDisabled(),true);assert.ok((await page.locator('output').innerText()).includes('Вызовов: 0'));
  await next.click();assert.equal(await page.locator('[aria-live=polite]').innerText(),'2 из 4');assert.equal(await page.locator('[aria-live=polite]').getAttribute('aria-atomic'),'true');
  await next.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('[aria-live=polite]').innerText(),'3 из 4');await next.click();assert.equal(await next.isDisabled(),true);assert.equal(await page.locator('[aria-live=polite]').innerText(),'4 из 4');
  await back.focus();await page.keyboard.press('Space');assert.equal(await page.locator('[aria-live=polite]').innerText(),'3 из 4');
  for(const [key,text,backDisabled,nextDisabled]of [['single','1 из 1',true,true],['last','4 из 4',false,true],['below-range','1 из 3',true,false],['above-range','3 из 3',false,true],['fractional','2 из 4',false,false],['empty-count','1 из 1',true,true]]){
   await goto('Pagination',key);assert.equal(await page.locator('[aria-live=polite]').innerText(),text);assert.equal(await back.isDisabled(),backDisabled);assert.equal(await next.isDisabled(),nextDisabled);assert.ok((await page.locator('output').innerText()).includes('Вызовов: 0'));
  }
 });
 await check('alerts-skeleton-empty-states-computed-values',async()=>{
  for(const key of ['info','success','warning','danger']){await goto('Alert',key);const alert=page.getByRole(key==='danger'?'alert':'status');assert.equal(await alert.locator('[aria-hidden=true]').count(),1);}
  await goto('Alert','dismissible');await page.getByRole('button',{name:'Закрыть сообщение'}).click();assert.equal(await page.getByRole('status').count(),0);await page.getByRole('button',{name:'Показать сообщение'}).click();await page.getByRole('status').waitFor();
  await goto('Skeleton','line');const line=page.locator('#storybook-root span[aria-hidden=true]');const box=await line.boundingBox();assert.equal(box.width,260);assert.equal(box.height,24);
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await line.evaluate(e=>getComputedStyle(e).animationName),'none');await page.emulateMedia({reducedMotion:'no-preference'});
  await goto('Skeleton','card');assert.equal(await page.getByRole('status',{name:'Загружаем пространства'}).count(),1);assert.equal(await page.locator('#storybook-root span[aria-hidden=true]').count(),4);
  await goto('EmptyState','no-bookings');assert.equal(await page.getByRole('heading',{name:'Пока нет бронирований'}).evaluate(e=>getComputedStyle(e).fontSize),'24px');
  await goto('EmptyState','no-results');await page.getByRole('button',{name:'Сбросить фильтры'}).click();await page.getByText('Фильтры сброшены',{exact:true}).waitFor();
  await goto('SegmentedControl','search');const checked=page.locator('[role=radio][aria-checked=true]');assert.equal(await checked.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');assert.equal(await checked.evaluate(e=>getComputedStyle(e).minHeight),'46px');
  await goto('Modal','interactive');await open();assert.equal(Math.round((await page.getByRole('dialog').boundingBox()).width),630);assert.equal(await page.getByRole('dialog').evaluate(e=>getComputedStyle(e).fontFamily),await page.getByRole('dialog').evaluate(e=>getComputedStyle(e).getPropertyValue('--tr-font-family').trim()));
 });
 await check('no-js-or-resource-errors',()=>{assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);});
 const png=await stat('.cache/plan0063/K05b-modal.png');assert.ok(png.size>0);
}finally{
 if(browser)await browser.close();
 await new Promise(done=>server.close(done));
 await appendFile(report,'\n## Browser A results\n\x60\x60\x60json\n'+JSON.stringify({entries:entries.map(e=>({id:e.id,title:e.title,name:e.name})),results,errors,resources},null,2)+'\n\x60\x60\x60\n');
}
console.log(JSON.stringify({passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL'),errors:errors.length,resources:resources.length}));
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;

```

## Browser A results
```json
{
  "entries": [
    {
      "id": "takeroom-anthropic-alert--info",
      "title": "TakeRoom/Anthropic/Alert",
      "name": "Информация"
    },
    {
      "id": "takeroom-anthropic-alert--success",
      "title": "TakeRoom/Anthropic/Alert",
      "name": "Успех"
    },
    {
      "id": "takeroom-anthropic-alert--warning",
      "title": "TakeRoom/Anthropic/Alert",
      "name": "Предупреждение"
    },
    {
      "id": "takeroom-anthropic-alert--danger",
      "title": "TakeRoom/Anthropic/Alert",
      "name": "Ошибка"
    },
    {
      "id": "takeroom-anthropic-alert--dismissible",
      "title": "TakeRoom/Anthropic/Alert",
      "name": "Закрытие"
    },
    {
      "id": "takeroom-anthropic-emptystate--no-bookings",
      "title": "TakeRoom/Anthropic/EmptyState",
      "name": "Нет записей"
    },
    {
      "id": "takeroom-anthropic-emptystate--no-results",
      "title": "TakeRoom/Anthropic/EmptyState",
      "name": "Нет результатов"
    },
    {
      "id": "takeroom-anthropic-modal--interactive",
      "title": "TakeRoom/Anthropic/Modal",
      "name": "Открытие и возврат фокуса"
    },
    {
      "id": "takeroom-anthropic-modal--no-footer",
      "title": "TakeRoom/Anthropic/Modal",
      "name": "No Footer"
    },
    {
      "id": "takeroom-anthropic-modal--focus-edges",
      "title": "TakeRoom/Anthropic/Modal",
      "name": "Focus Edges"
    },
    {
      "id": "takeroom-anthropic-modal--long-content",
      "title": "TakeRoom/Anthropic/Modal",
      "name": "Long Content"
    },
    {
      "id": "takeroom-anthropic-pagination--interactive",
      "title": "TakeRoom/Anthropic/Pagination",
      "name": "Навигация"
    },
    {
      "id": "takeroom-anthropic-pagination--single",
      "title": "TakeRoom/Anthropic/Pagination",
      "name": "Одна страница"
    },
    {
      "id": "takeroom-anthropic-pagination--last",
      "title": "TakeRoom/Anthropic/Pagination",
      "name": "Последняя страница"
    },
    {
      "id": "takeroom-anthropic-pagination--below-range",
      "title": "TakeRoom/Anthropic/Pagination",
      "name": "Below Range"
    },
    {
      "id": "takeroom-anthropic-pagination--above-range",
      "title": "TakeRoom/Anthropic/Pagination",
      "name": "Above Range"
    },
    {
      "id": "takeroom-anthropic-pagination--fractional",
      "title": "TakeRoom/Anthropic/Pagination",
      "name": "Fractional"
    },
    {
      "id": "takeroom-anthropic-pagination--empty-count",
      "title": "TakeRoom/Anthropic/Pagination",
      "name": "Empty Count"
    },
    {
      "id": "takeroom-anthropic-segmentedcontrol--search",
      "title": "TakeRoom/Anthropic/SegmentedControl",
      "name": "Направление поиска"
    },
    {
      "id": "takeroom-anthropic-segmentedcontrol--calendar",
      "title": "TakeRoom/Anthropic/SegmentedControl",
      "name": "Вид календаря"
    },
    {
      "id": "takeroom-anthropic-segmentedcontrol--missing-value",
      "title": "TakeRoom/Anthropic/SegmentedControl",
      "name": "Missing Value"
    },
    {
      "id": "takeroom-anthropic-segmentedcontrol--empty-options",
      "title": "TakeRoom/Anthropic/SegmentedControl",
      "name": "Empty Options"
    },
    {
      "id": "takeroom-anthropic-skeleton--line",
      "title": "TakeRoom/Anthropic/Skeleton",
      "name": "Строка"
    },
    {
      "id": "takeroom-anthropic-skeleton--card",
      "title": "TakeRoom/Anthropic/Skeleton",
      "name": "Карточка"
    }
  ],
  "results": [
    {
      "name": "index-and-preserved-baseline",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-alert--info",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-alert--success",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-alert--warning",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-alert--danger",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-alert--dismissible",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-emptystate--no-bookings",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-emptystate--no-results",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-modal--interactive",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-modal--no-footer",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-modal--focus-edges",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-modal--long-content",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-pagination--interactive",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-pagination--single",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-pagination--last",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-pagination--below-range",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-pagination--above-range",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-pagination--fractional",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-pagination--empty-count",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-segmentedcontrol--search",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-segmentedcontrol--calendar",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-segmentedcontrol--missing-value",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-segmentedcontrol--empty-options",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-skeleton--line",
      "status": "PASS"
    },
    {
      "name": "matrix-1440-takeroom-anthropic-skeleton--card",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-alert--info",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-alert--success",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-alert--warning",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-alert--danger",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-alert--dismissible",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-emptystate--no-bookings",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-emptystate--no-results",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-modal--interactive",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-modal--no-footer",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-modal--focus-edges",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-modal--long-content",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-pagination--interactive",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-pagination--single",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-pagination--last",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-pagination--below-range",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-pagination--above-range",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-pagination--fractional",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-pagination--empty-count",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-segmentedcontrol--search",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-segmentedcontrol--calendar",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-segmentedcontrol--missing-value",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-segmentedcontrol--empty-options",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-skeleton--line",
      "status": "PASS"
    },
    {
      "name": "matrix-390-takeroom-anthropic-skeleton--card",
      "status": "PASS"
    },
    {
      "name": "modal-keyboard-focus-close-save-backdrop",
      "status": "PASS"
    },
    {
      "name": "modal-focus-exclusions-rerender-unmount",
      "status": "PASS"
    },
    {
      "name": "modal-no-footer-long-content-reduced-motion",
      "status": "PASS"
    },
    {
      "name": "segmented-native-keyboard-roving-boundaries",
      "status": "PASS"
    },
    {
      "name": "pagination-boundaries-controls-floor-and-no-render-callback",
      "status": "PASS"
    },
    {
      "name": "alerts-skeleton-empty-states-computed-values",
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

## Browser B source (inline Node through make -C prog sh)
```js
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, appendFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

const report='memory/verification/0063-K05b-storybook.md';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const names=['Modal','Alert','Skeleton','EmptyState','SegmentedControl','Pagination'];
const all=Object.values(index.entries);
const entries=all.filter(e=>e.type==='story'&&names.some(n=>e.title==='TakeRoom/Anthropic/'+n));
const original={Modal:['interactive'],Alert:['info','success','warning','danger','dismissible'],Skeleton:['line','card'],EmptyState:['no-bookings','no-results'],SegmentedControl:['search','calendar'],Pagination:['interactive','single','last']};
const baseline=JSON.parse((await readFile(report,'utf8')).match(/\x60\x60\x60json\n([\s\S]*?)\n\x60\x60\x60/)[1]);
const results=[],errors=[],resources=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:e.message});}}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{
  let file;
  try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+sep))throw Error('path');const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch{res.writeHead(404).end('Not found');}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
function find(component,key){const e=entries.find(x=>x.title==='TakeRoom/Anthropic/'+component&&x.id.endsWith('--'+key));assert.ok(e,component+'/'+key+' missing');return e;}
try{
 browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.setDefaultTimeout(8000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)resources.push({url:r.url(),status:r.status()});});
 async function manager(component,key){await page.goto(origin+'/?path=/story/'+find(component,key).id);const frame=page.frameLocator('#storybook-preview-iframe');await frame.locator('#storybook-root > *').first().waitFor();await page.getByRole('tab',{name:/Controls/}).click();return frame;}
 await check('manager-modal-open-title-controls',async()=>{
  const frame=await manager('Modal','interactive');
  const openRow=page.getByRole('row').filter({has:page.getByText('open',{exact:true})});
  await openRow.getByText('True',{exact:true}).click();
  await frame.getByRole('dialog',{name:'Название пространства'}).waitFor();
  const titleRow=page.getByRole('row').filter({has:page.getByText('title',{exact:true})});
  const title=titleRow.getByRole('textbox');await title.fill('Проверка заголовка');await title.press('Tab');
  await frame.getByRole('dialog',{name:'Проверка заголовка'}).waitFor();
  assert.equal(await frame.locator('[data-theme]').count(),0);
  await openRow.getByText('False',{exact:true}).click();await frame.locator('dialog').waitFor({state:'hidden'});
 });
 await check('manager-segmented-value-controls',async()=>{
  const frame=await manager('SegmentedControl','search');
  const row=page.getByRole('row').filter({has:page.getByText('value',{exact:true})});const input=row.getByRole('textbox');await input.fill('space');await input.press('Tab');
  await frame.locator('[role=radio][aria-checked=true]').filter({hasText:'Пространство'}).waitFor();
  assert.equal(await frame.locator('output').innerText(),'Выбрано: space');
  assert.equal(await frame.locator('[data-theme]').count(),0);
 });
 await check('manager-pagination-page-controls',async()=>{
  const frame=await manager('Pagination','interactive');const row=page.getByRole('row').filter({has:page.getByText('page',{exact:true})});
  const input=row.getByRole('spinbutton');await input.fill('3');await input.press('Tab');
  await frame.getByText('3 из 4',{exact:true}).waitFor();assert.ok((await frame.locator('output').innerText()).includes('Вызовов: 0'));
 });
 await check('existing-k05a-and-legacy-smoke',async()=>{
  const current=all.find(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/Button'&&e.id.endsWith('--primary'));assert.ok(current);
  await page.goto(origin+'/iframe.html?id='+current.id+'&viewMode=story');await page.getByRole('button',{name:'Найти',exact:true}).waitFor();assert.equal(await page.locator('[data-theme]').count(),0);
  const legacy=all.find(e=>e.type==='story'&&e.title.includes('UI Kit')&&e.title.includes('Actions'));assert.ok(legacy);
  await page.goto(origin+'/iframe.html?id='+legacy.id+'&viewMode=story');await page.locator('#storybook-root button').first().waitFor();assert.ok(await page.locator('[data-theme]').count());
 });
 await check('no-js-or-resource-errors',()=>{assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);});
}finally{
 if(browser)await browser.close();
 await new Promise(done=>server.close(done));
 await appendFile(report,'\n## Browser B results\n\x60\x60\x60json\n'+JSON.stringify({results,errors,resources},null,2)+'\n\x60\x60\x60\n');
}
console.log(JSON.stringify({passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL'),errors:errors.length,resources:resources.length}));
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;
```

## Browser B results
```json
{
  "results": [
    {
      "name": "manager-modal-open-title-controls",
      "status": "PASS"
    },
    {
      "name": "manager-segmented-value-controls",
      "status": "PASS"
    },
    {
      "name": "manager-pagination-page-controls",
      "status": "PASS"
    },
    {
      "name": "existing-k05a-and-legacy-smoke",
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

## Final acceptance — PASS
- Scope: six new production story files, this verification, one screenshot; eight files. No component/CSS/index/preview/main/package/API/DB changes, no new test harness/framework or server publication.
- make -C prog check PASS on first run; Storybook build PASS on first run. Captured build chunk listing was truncated by tool output; exit0 and completion are recorded, not presented as a complete build log. Existing large-chunk/deprecation warnings retained.
- Source exports: {"Modal":["Interactive","NoFooter","FocusEdges","LongContent"],"Alert":["Info","Success","Warning","Danger","Dismissible"],"Skeleton":["Line","Card"],"EmptyState":["NoBookings","NoResults"],"SegmentedControl":["Search","Calendar","MissingValue","EmptyOptions"],"Pagination":["Interactive","Single","Last","BelowRange","AboveRange","Fractional","EmptyCount"]}. Fifteen original exports preserved plus nine edge examples. All 13 core components now have 46 original core exports and16 extra examples (62 stories total); this is not full87-story/pattern acceptance.
- Browser A:24stories ×1440x1000/390x844 =48views;56 checks PASS including index/baseline, interactive Modal, segmented keyboard, Pagination, feedback, computed values and no JS/resources errors. No failed assertions or source changes during browser acceptance.
- Browser B:5 checks PASS: manager Modal open/title, SegmentedControl value, Pagination page, K05a/legacy smoke and no JS/resources errors. New titles have no legacy data-theme wrapper; legacy ThemeProvider remains.
- Modal focus loop excludes disabled tabindex/hidden/inert; keyboard/pointer/Escape/close/cancel/save/backdrop, rerender identity, unmount and detached opener, no-footer, scroll and reduced-motion verified. Pagination clamp/floor and no render callbacks, SegmentedControl missing/empty states, Skeleton decorative/status semantics and reduced motion verified.
- Preserved baseline SHA256 54/54 and 232 prior index IDs PASS. Screenshot .cache/plan0063/K05b-modal.png (36975 bytes) is valid PNG and visually reviewed: narrow dialog fits viewport, readable content/actions, correct backdrop.
- Exact commands: direct ssh taskstree-local with cd -- /home/vladimir/Documents/TakeRoom; make -C prog sh for scoped Prettier and inline Node creation/review; make -C prog check; make -C prog sh with pnpm --filter @app/web run storybook:build; inline Node/Playwright scripts A/B above; scoped git diff --check and explicit untracked whitespace/final-newline checks.
- Parent plan/status/dashboard left to coordinator. Remaining:12 product patterns with production/story source in K06+, full87 original story reconciliation in K19, and real route/business-scenario migration/acceptance. No claim that application pages are migrated.
