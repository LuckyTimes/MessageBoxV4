# K06a — TopNav and application shell

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All work via direct SSH, shell /bin/sh login=false, tools inside Make/Docker.

## Baseline preserved SHA256

```json
{
  "apps/web/src/app/router.tsx": "efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409",
  "apps/web/src/app/AuthRoute.tsx": "eb790f6a0f933cd4727aa98a4b1988d81ab6234cfb56ce356a328b0cf1500260",
  "apps/web/src/app/WorkspaceNavigation.tsx": "a3c0608ee34bdd014f5423107b53e40fb870d44f0cfb32bd4506069bac27cae5",
  "apps/web/src/app/App.tsx": "fe7b3ef674abd410c63eefac4d5b8947d3f9b2c8c06a6e8cd4c5b91f358e3900",
  "apps/web/src/app/styles/global.css": "faf283837ee2e83a8b387795636ed4e4f031146fa9e6a8eec364f563ebf1e13c",
  "apps/web/src/app/styles/tokens.css": "23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8",
  "apps/web/.storybook/preview.js": "f7d7db589ed612dc3adec2dcbb16575c2679ece5dd2b8b403d1c42bd5e9fd157",
  "apps/web/.storybook/main.js": "39cf47b845955cf05599d9db9a032e8e60a028ffc4390d1e76aa964330db2280",
  "apps/web/package.json": "9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41",
  "apps/web/src/shared/navigation/UnsavedChanges.stories.js": "bc2eba8aa18461d120a7089f9ca8b27aa01ba43f0c5bc65be695a47e3c8150c7",
  "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "18c8f705a33d13ae24f761b68de6c0e857137f637e03c2d5d131d6e6532276b8",
  "apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx": "00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb",
  "apps/web/src/shared/navigation/index.ts": "627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f",
  "apps/web/src/shared/navigation/unsaved-changes-context.ts": "5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d",
  "apps/web/src/shared/navigation/unsaved-changes.spec.ts": "0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b",
  "apps/web/src/shared/navigation/use-route-anchor.ts": "1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7",
  "apps/web/src/shared/navigation/use-unsaved-changes.ts": "c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6",
  "apps/web/src/features/auth/model/use-session.ts": "9a4615e32789fb690ecb214ea2e69bb25c0f13fa0a5105a7cbd26a730247d654",
  "apps/web/src/features/auth/api/auth.ts": "fe2eae6a6604acf8ee435d1e824399350e985b84f826bfe62a469f7f71701393"
}
```

## Initial scoped source

```json
{
  "apps/web/src/app/AppLayout.tsx": "import type { ReactElement } from 'react';\nimport { Link, NavLink, Outlet, useLocation } from 'react-router';\nimport { Text, Spinner } from '@taskstree/voice-ui-kit';\nimport { UnsavedChangesProvider, useRouteAnchor } from '#shared/navigation';\nimport { useSession } from '#features/auth';\nimport { WorkspaceNavigation } from './WorkspaceNavigation';\nimport styles from './AppLayout.module.css';\n\nexport function AppLayout(): ReactElement {\n  return (\n    <UnsavedChangesProvider>\n      <Shell />\n    </UnsavedChangesProvider>\n  );\n}\n\nfunction Shell(): ReactElement {\n  useRouteAnchor();\n  const session = useSession();\n  const { pathname } = useLocation();\n  const isWorkspace = pathname !== '/' && pathname !== '/login' && !pathname.startsWith('/public/');\n  return (\n    <div className={styles.shell}>\n      <a className={styles.skip} href=\"#page-content\">\n        Перейти к содержимому\n      </a>\n      <header className={styles.header}>\n        <div className={styles.topbar}>\n          <Link className={styles.brand} to=\"/\" aria-label=\"TakeRoom — на главную\">\n            <span className={styles.mark} aria-hidden=\"true\">\n              tr.\n            </span>\n            TakeRoom\n          </Link>\n          <nav className={styles.catalogs} aria-label=\"Каталоги\">\n            <NavLink to=\"/public/locations\">Каталог площадок</NavLink>\n            <NavLink to=\"/public/practitioners\">Каталог мастеров</NavLink>\n          </nav>\n          <NavLink className={styles.account} to={session.data ? '/account' : '/login'}>\n            {session.data ? 'Личный кабинет' : 'Войти'}\n            <span aria-hidden=\"true\">↗</span>\n          </NavLink>\n        </div>\n        {isWorkspace && session.data && <WorkspaceNavigation role={session.data.type} />}\n      </header>\n      <div id=\"page-content\" className={styles.content} tabIndex={-1}>\n        {session.isPending ? (\n          <main>\n            <Spinner label=\"Проверяем сессию…\" />\n          </main>\n        ) : (\n          <Outlet />\n        )}\n      </div>\n      <ShellFooter />\n    </div>\n  );\n}\n\nfunction ShellFooter(): ReactElement {\n  return (\n    <footer className={styles.footer}>\n      <div>\n        <Link className={styles.footerBrand} to=\"/\">\n          TakeRoom\n        </Link>\n        <Text tone=\"muted\" size=\"small\">\n          Пространство для вашей практики\n        </Text>\n      </div>\n      <nav aria-label=\"Навигация внизу страницы\">\n        <Link to=\"/public/locations\">Площадки</Link>\n        <Link to=\"/public/practitioners\">Мастера</Link>\n        <Link to=\"/account\">Личный кабинет</Link>\n      </nav>\n    </footer>\n  );\n}\n",
  "apps/web/src/app/AppLayout.module.css": ".shell {\n  min-height: 100vh;\n  display: flex;\n  flex-direction: column;\n  background: var(--tt-canvas);\n  color: var(--tt-ink);\n}\n.header {\n  background: var(--tt-paper);\n  border-bottom: 1px solid var(--tt-line);\n}\n.topbar {\n  max-width: var(--takeroom-page-width);\n  margin: 0 auto;\n  padding: 18px var(--takeroom-gutter);\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 24px;\n}\n.brand,\n.footerBrand {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  font-size: 22px;\n  font-weight: 750;\n  text-decoration: none;\n  color: var(--tt-ink);\n  letter-spacing: -0.8px;\n}\n.mark {\n  background: var(--tt-accent);\n  color: var(--tt-paper);\n  border-radius: var(--tt-radius-control);\n  padding: 3px 10px 6px;\n  letter-spacing: -1px;\n}\n.catalogs,\n.workspaceNav {\n  display: flex;\n  gap: 8px;\n  align-items: center;\n}\n.catalogs a,\n.account,\n.workspaceNav a {\n  text-decoration: none;\n  color: var(--tt-ink-2);\n  padding: 12px 18px;\n  border-radius: var(--tt-radius-control);\n  font-weight: 600;\n}\n.catalogs a:hover,\n.workspaceNav a:hover {\n  background: var(--tt-paper-quiet);\n  color: var(--tt-ink);\n}\n.catalogs a[aria-current],\n.workspaceNav a[aria-current] {\n  background: var(--tt-accent-soft);\n  color: var(--tt-accent-ink);\n}\n.account {\n  display: inline-flex;\n  gap: 16px;\n  border: 1px solid var(--tt-line);\n  color: var(--tt-ink);\n  white-space: nowrap;\n}\n.workspaceNav {\n  max-width: var(--takeroom-page-width);\n  margin: 0 auto;\n  padding: 0 var(--takeroom-gutter) 16px;\n  flex-wrap: wrap;\n  font-size: 14px;\n}\n.content {\n  flex: 1;\n  width: 100%;\n  max-width: var(--takeroom-page-width);\n  margin: 0 auto;\n  padding: 28px var(--takeroom-gutter) 48px;\n}\n.footer {\n  border-top: 1px solid var(--tt-line);\n  background: var(--tt-paper);\n  padding: 28px\n    max(\n      var(--takeroom-gutter),\n      calc((100vw - var(--takeroom-page-width)) / 2 + var(--takeroom-gutter))\n    );\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 24px;\n}\n.footer > div {\n  display: grid;\n  gap: 8px;\n}\n.footer nav {\n  display: flex;\n  gap: 28px;\n  flex-wrap: wrap;\n}\n.footer nav a {\n  color: var(--tt-ink-2);\n  font-size: 14px;\n}\n.skip {\n  position: absolute;\n  top: -80px;\n  left: 24px;\n  z-index: 10;\n  padding: 12px 20px;\n  background: var(--tt-paper);\n}\n.skip:focus {\n  top: 8px;\n}\n@media (max-width: 1100px) {\n  .topbar {\n    gap: 16px;\n  }\n  .catalogs a {\n    padding: 12px;\n  }\n}\n\n.header a:focus-visible,\n.footer a:focus-visible,\n.skip:focus-visible {\n  outline: 3px solid var(--tt-accent);\n  outline-offset: 3px;\n}\n.account:hover,\n.account[aria-current] {\n  background: var(--tt-accent-soft);\n  border-color: var(--tt-accent-line);\n}\n.content {\n  min-width: 0;\n}\n@media (max-width: 760px) {\n  .topbar {\n    flex-wrap: wrap;\n    gap: 16px;\n    padding: 16px;\n  }\n  .catalogs {\n    order: 3;\n    width: 100%;\n    flex-wrap: wrap;\n  }\n  .catalogs a {\n    padding: 10px 12px;\n  }\n  .workspaceNav {\n    padding: 0 16px 16px;\n  }\n  .workspaceNav a {\n    padding: 10px 12px;\n  }\n  .content {\n    padding: 24px 16px 40px;\n  }\n  .footer {\n    padding: 24px 16px;\n    align-items: flex-start;\n    flex-direction: column;\n  }\n  .footer nav {\n    gap: 16px;\n  }\n}\n",
  "apps/web/src/shared/ui/index.ts": "export { WorkspacePage } from './WorkspacePage';\nexport { ContactValue } from './ContactValue';\nexport { FieldError } from './FieldError';\nexport {\n  FieldValidationError,\n  fieldErrorsFrom,\n  fieldBindings,\n  useFieldValidation,\n  type FieldErrors,\n} from './field-errors';\nexport { Button, type ButtonProps } from './Button';\nexport { IconButton, type IconButtonProps } from './IconButton';\nexport { Badge, type BadgeProps } from './Badge';\nexport { TextField, type TextFieldProps } from './TextField';\nexport { Checkbox, type CheckboxProps } from './Checkbox';\nexport { Switch, type SwitchProps } from './Switch';\nexport { SelectField, type SelectFieldProps, type SelectOption } from './SelectField';\nexport { Modal, type ModalProps } from './Modal';\nexport { Alert, type AlertProps } from './Alert';\nexport { Skeleton, type SkeletonProps } from './Skeleton';\nexport { EmptyState, type EmptyStateProps } from './EmptyState';\nexport {\n  SegmentedControl,\n  type SegmentOption,\n  type SegmentedControlProps,\n} from './SegmentedControl';\nexport { Pagination, type PaginationProps } from './Pagination';\n"
}
```

Initial Prettier invocation caught a command-string escaped-regex syntax issue before gate; replaced with explicit path list. No check was run on that intermediate source.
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

## build

```text
vite v8.3.5 building client environment for production...
transforming...
✓ 1034 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                  0.39 kB │ gzip:   0.26 kB
dist/assets/maplibre-gl-worker-CMkqA50c.mjs    519.37 kB
dist/assets/PointMap-qvkd0SPb.css               71.33 kB │ gzip:  10.25 kB
dist/assets/index-B837J1Iw.css                 370.43 kB │ gzip: 178.55 kB
dist/assets/PointMap-TaBwEFWB.js             1,070.42 kB │ gzip: 291.26 kB │ map: 2,261.13 kB
dist/assets/index-DP6FAeqP.js                1,182.97 kB │ gzip: 343.86 kB │ map: 5,474.32 kB

✓ built in 2.63s
$ vite build
[plugin builtin:vite-reporter]
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.

Exit code: 0
```

## storybook:build

```text

┌  Building storybook v10.6.2
│
◇  Cleaning outputDir: dist/storybook
│
◇  Loading presets
│
◇  Building manager..
│
●  Building open services..
│
●  Building preview..
│  Vite vite v8.3.5 building client environment for production...
transforming...
✓ 942 modules transformed.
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
│  dist/storybook/assets/ui-CFtWNsJz.css
│  17.52 kB │ gzip:   3.69 kB
│  dist/storybook/assets/PointMap-qvkd0SPb.css
│  71.33 kB │ gzip:  10.25 kB
│  dist/storybook/assets/iframe-J3RGdQ8a.css
│  316.21 kB │ gzip: 168.18 kB
│  dist/storybook/assets/iframe-BJyzqkoH.js
│  0.04 kB │ gzip:   0.06 kB
│  dist/storybook/assets/LocationEditor.module-Bz254ZGT.js
│  0.20 kB │ gzip:   0.18 kB
│  dist/storybook/assets/invalidate-availability-CRlDWbKv.js
│  0.38 kB │ gzip:   0.27 kB
│  dist/storybook/assets/PublicPageContent.module-Bt0Xp4zH.js
│  0.40 kB │ gzip:   0.27 kB
│  dist/storybook/assets/jsx-runtime-MKhVqBIO.js
│  0.43 kB │ gzip:   0.30 kB
│  dist/storybook/assets/AddressPicker.stories-Drz5r3dl.js
│  0.50 kB │ gzip:   0.34 kB
│  dist/storybook/assets/IconButton.stories-uu4PUFRl.js
│  0.70 kB │ gzip:   0.48 kB
│  dist/storybook/assets/Badge.stories-4l8fMh1o.js
│  0.77 kB │ gzip:   0.47 kB
│  dist/storybook/assets/Skeleton.stories-D-WtyBAI.js
│  0.79 kB │ gzip:   0.51 kB
│  dist/storybook/assets/Switch.stories-DCA1AhB-.js
│  0.90 kB │ gzip:   0.55 kB
│  dist/storybook/assets/TopNav.stories-CxmWVsF4.js
│  0.97 kB │ gzip:   0.60 kB
│  dist/storybook/assets/SpecializedTypes.stories-DpCE4kdh.js
│  0.98 kB │ gzip:   0.54 kB
│  dist/storybook/assets/UiKit.stories-2LnWXV-S.js
│  1.01 kB │ gzip:   0.59 kB
│  dist/storybook/assets/EmptyState.stories-CbnUUIIB.js
│  1.20 kB │ gzip:   0.74 kB
│  dist/storybook/assets/rolldown-runtime-sJBDdmOt.js
│  1.20 kB │ gzip:   0.67 kB
│  dist/storybook/assets/Pagination.stories-DB53qjn4.js
│  1.28 kB │ gzip:   0.71 kB
│  dist/storybook/assets/Checkbox.stories-C-eiSI9R.js
│  1.33 kB │ gzip:   0.78 kB
│  dist/storybook/assets/SegmentedControl.stories-CbFAf8xo.js
│  1.43 kB │ gzip:   0.80 kB
│  dist/storybook/assets/ActionTypes.stories-KYQaIuoG.js
│  1.58 kB │ gzip:   0.78 kB
│  dist/storybook/assets/PublicAssociations.stories-WHVlU4is.js
│  1.62 kB │ gzip:   0.92 kB
│  dist/storybook/assets/preload-helper-2GovK0wV.js
│  1.64 kB │ gzip:   0.87 kB
│  dist/storybook/assets/RoomCard.stories-Cyre5BY_.js
│  1.66 kB │ gzip:   0.90 kB
│  dist/storybook/assets/api-BUfUpVxl.js
│  1.66 kB │ gzip:   0.84 kB
│  dist/storybook/assets/SavedMap.stories-Cr0RkfWm.js
│  1.69 kB │ gzip:   0.89 kB
│  dist/storybook/assets/Alert.stories-BUcy49EO.js
│  1.70 kB │ gzip:   0.94 kB
│  dist/storybook/assets/UnsavedChanges.stories-C6YPbXmn.js
│  1.75 kB │ gzip:   0.83 kB
│  dist/storybook/assets/booking-context-CkyfiQRX.js
│  1.77 kB │ gzip:   0.91 kB
│  dist/storybook/assets/TextField.stories-B-zi5PzC.js
│  2.07 kB │ gzip:   0.99 kB
│  dist/storybook/assets/FeedbackTypes.stories-O9lP8Gzz.js
│  2.08 kB │ gzip:   0.95 kB
│  dist/storybook/assets/Button.stories-7qOlLIip.js
│  2.12 kB │ gzip:   1.01 kB
│  dist/storybook/assets/AvailabilityGrid.stories-B6du5LQE.js
│  2.41 kB │ gzip:   1.21 kB
│  dist/storybook/assets/SelectField.stories-BcxBmy--.js
│  2.45 kB │ gzip:   1.13 kB
│  dist/storybook/assets/useMutation-w4kqm3xa.js
│  2.53 kB │ gzip:   1.06 kB
│  dist/storybook/assets/navigation-CeqU6UJC.js
│  2.79 kB │ gzip:   1.38 kB
│  dist/storybook/assets/HoldingDetails.stories-DXPyI1U3.js
│  2.85 kB │ gzip:   1.28 kB
│  dist/storybook/assets/FieldTypes.stories-BAljGXxh.js
│  2.89 kB │ gzip:   1.23 kB
│  dist/storybook/assets/Modal.stories-BVeflovz.js
│  3.17 kB │ gzip:   1.35 kB
│  dist/storybook/assets/calendar-Bs3uvPkb.js
│  3.30 kB │ gzip:   1.58 kB
│  dist/storybook/assets/PractitionerDetails.stories-DJNSAOtd.js
│  3.70 kB │ gzip:   1.53 kB
│  dist/storybook/assets/AuthForms.stories-7b-YrEbZ.js
│  3.77 kB │ gzip:   1.46 kB
│  dist/storybook/assets/AccountLifecycle.stories-D6QjQBTS.js
│  4.14 kB │ gzip:   1.90 kB
│  dist/storybook/assets/Servicing.stories-BD5nzkH9.js
│  4.37 kB │ gzip:   2.04 kB
│  dist/storybook/assets/Bookings.stories-DIvoov2l.js
│  4.48 kB │ gzip:   2.07 kB
│  dist/storybook/assets/PractitionerCalendar.stories-XBpYTZtu.js
│  5.07 kB │ gzip:   2.22 kB
│  dist/storybook/assets/RoomForm.stories-BEyxsyOb.js
│  5.13 kB │ gzip:   2.20 kB
│  dist/storybook/assets/AddressPicker-BVyqxKpU.js
│  5.15 kB │ gzip:   1.92 kB
│  dist/storybook/assets/HoldingForm.stories-CULg2yfY.js
│  5.50 kB │ gzip:   2.38 kB
│  dist/storybook/assets/AdminAccountForms.stories-rhjglQup.js
│  5.53 kB │ gzip:   2.22 kB
│  dist/storybook/assets/PublicPractitionerContent.stories-BaCTCEoY.js
│  6.00 kB │ gzip:   2.45 kB
│  dist/storybook/assets/EquipmentForm.stories-Dwb7_SEx.js
│  6.30 kB │ gzip:   2.66 kB
│  dist/storybook/assets/ActivityForm.stories-hDoJ5ZF9.js
│  6.34 kB │ gzip:   2.68 kB
│  dist/storybook/assets/RentalTermsForm.stories-CaBHrk7N.js
│  7.15 kB │ gzip:   3.05 kB
│  dist/storybook/assets/LocationForm.stories-BVZgv0tR.js
│  7.25 kB │ gzip:   2.96 kB
│  dist/storybook/assets/useQuery-DMT3_BlF.js
│  8.52 kB │ gzip:   3.18 kB
│  dist/storybook/assets/CityPicker.stories-59sYz2-_.js
│  8.93 kB │ gzip:   3.49 kB
│  dist/storybook/assets/ServiceForm.stories-DC_uDmt4.js
│  9.53 kB │ gzip:   3.46 kB
│  dist/storybook/assets/PractitionerSchedule.stories-Cbkhatqb.js
│  9.65 kB │ gzip:   3.72 kB
│  dist/storybook/assets/RoomSchedule.stories-CJ2Akr6f.js
│  10.12 kB │ gzip:   3.89 kB
│  dist/storybook/assets/PractitionerSearch.stories-Daw3BAYN.js
│  11.31 kB │ gzip:   4.22 kB
│  dist/storybook/assets/react-dom-CwkDzVs4.js
│  11.67 kB │ gzip:   4.08 kB
│  dist/storybook/assets/LocationSearch.stories-BbRlGIne.js
│  11.93 kB │ gzip:   4.55 kB
│  dist/storybook/assets/Publication.stories-BTqE3Lf7.js
│  12.69 kB │ gzip:   4.51 kB
│  dist/storybook/assets/Associations.stories-v8uO10iR.js
│  12.73 kB │ gzip:   4.57 kB
│  dist/storybook/assets/Booking.stories-B0juNToh.js
│  13.80 kB │ gzip:   5.11 kB
│  dist/storybook/assets/errors-DN4dCSpQ.js
│  13.81 kB │ gzip:   4.76 kB
│  dist/storybook/assets/ProfileEditors.stories-N5yudYhF.js
│  13.95 kB │ gzip:   4.94 kB
│  dist/storybook/assets/OwnerCalendar.stories-BTHojvcN.js
│  14.43 kB │ gzip:   5.15 kB
│  dist/storybook/assets/PublicPlace.stories-BdmOx1QK.js
│  16.64 kB │ gzip:   5.98 kB
│  dist/storybook/assets/ui-Cap4eAW-.js
│  19.89 kB │ gzip:   7.03 kB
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
│  dist/storybook/assets/PointMap-BmqRSSKO.js
│  1,072.15 kB │ gzip: 293.71 kB
│  dist/storybook/assets/iframe-CDdh2415.js
│  1,334.31 kB │ gzip: 385.67 kB

│
▲  Vite [plugin builtin:vite-reporter]
│  (!) Some chunks are larger than 500 kB after minification. Consider:
│  - Using dynamic import() to code-split the application
│  - Use build.rolldownOptions.output.codeSplitting to improve chunking:
│  ]8;;https://rolldown.rs/reference/OutputOptions.codeSplittinghttps://rolldown.rs/reference/OutputOptions.codeSplitting]8;;
│  - Adjust chunk size limit for this warning via
│  build.chunkSizeWarningLimit.
│  Vite ✓ built in 7.20s
│
◇  Output directory: /workspace/apps/web/dist/storybook
│
└  Storybook build completed successfully

$ storybook build -o dist/storybook --disable-telemetry
(node:128) [DEP0205] DeprecationWarning: `module.register()` is deprecated. Use `module.registerHooks()` instead.
(Use `node --trace-deprecation ...` to show where the warning was created)

Exit code: 0
```

## Browser A exact inline source

```js

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFileSync,appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const report='memory/verification/0063-K06a-shell.md',results=[],unexpected=[],errors=[],assets=[];
const record=name=>{results.push({name,status:'PASS'});console.log(name+' PASS');};
const requireWeb=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(requireWeb.resolve('vite'));
const web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const server=createServer((req,res)=>{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{const b=readFileSync(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(file)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyBase='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const accountId='11111111-1111-4111-8111-111111111111';
const holding={id:'22222222-2222-4222-8222-222222222222',ownerAccountId:accountId,name:'Тестовый холдинг',description:'Проверка оболочки',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}};
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assets.push(r.url()+':'+r.status());});}
async function app(role='guest',width=1440,initialStatus){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();watch(page);const state={status:initialStatus??(role==='guest'?401:200),hold:null,documents:0};
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())state.documents++;});
 await page.route('**/api/**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;let json,status=200;
 if(path==='/api/v1/auth/sessions/current'){if(state.hold)await state.hold;status=state.status;json=status===200?{id:accountId,type:role,email:role+'@example.test',status:'active'}:{error:{code:'AUTH_TEST',message:'Проверка ответа сессии'}};}
 else if(request.method()==='GET'&&path==='/api/v1/practitioners/mine')json={id:'33333333-3333-4333-8333-333333333333',name:'Тестовый мастер',city:null};
 else if(request.method()==='GET'&&path==='/api/v1/holdings/mine')json=holding;
 else if(request.method()==='GET'&&['/api/v1/catalogs/equipment','/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(path))json={items:[]};
 else if(request.method()==='GET'&&path==='/api/v1/public/locations')json={items:[],total:0};
 else if(request.method()==='POST'&&path==='/api/v1/public/practitioners/search')json={items:[],total:0};
 else{unexpected.push(request.method()+' '+path);status=418;json={error:{code:'UNEXPECTED_TEST_REQUEST',message:path}};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
 });
 return {context,page,state};
}
async function fit(page,selector,width){const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{left:b.left,right:b.right,width:b.width,scroll:n.scrollWidth,client:n.clientWidth};}));for(const b of boxes){assert.ok(b.left>=-1&&b.right<=width+1,JSON.stringify(b));assert.ok(b.scroll<=b.client+1,JSON.stringify(b));}}
try{
 const roleLinks={owner:['Обзор','Мой холдинг','Бронирования','Заявки и связи','Безопасность'],practitioner:['Обзор','Мой профиль','Календарь','Бронирования','Заявки и связи','Безопасность'],admin:['Обзор','Аккаунты','Оборудование','Деятельности','Услуги','Бронирования','Заявки и связи','Безопасность']};
 for(const width of [1440,390])for(const role of ['guest','owner','practitioner','admin']){
  const {context,page}=await app(role,width);await page.goto(base+(role==='guest'?'/login':'/account'));
  await page.getByRole('link',{name:'TakeRoom — на главную',exact:true}).waitFor();
  if(role==='guest'){await page.locator('#login-email').waitFor();assert.equal(await page.getByRole('navigation',{name:'Рабочая область'}).count(),0);}
  else{await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();assert.deepEqual(await page.getByRole('navigation',{name:'Рабочая область'}).getByRole('link').allTextContents(),roleLinks[role]);}
  const header=page.getByRole('banner');assert.equal(await header.getByRole('link',{name:role==='guest'?'Войти':'Личный кабинет',exact:true}).getAttribute('href'),role==='guest'?'/login':'/account');
  await fit(page,'header[class*="topNav"], footer[class*="footer"],nav[aria-label="Рабочая область"]',width);
  const metrics=await header.evaluate(n=>{const brand=n.querySelector('a');return{height:n.getBoundingClientRect().height,size:getComputedStyle(brand).fontSize,weight:getComputedStyle(brand).fontWeight,mark:getComputedStyle(brand.querySelector('span')).backgroundColor};});
  assert.equal(metrics.size,width===390?'23px':'25px');assert.equal(metrics.weight,'750');assert.equal(metrics.mark,'rgb(49, 85, 207)');if(width===1440)assert.equal(metrics.height,88);
  if(width===1440&&role==='owner')await page.screenshot({path:'.cache/plan0063/K06a-shell.png',fullPage:false});
  record('shell-'+role+'-'+width);await context.close();
 }
 {const {context,page,state}=await app('owner');let release;state.hold=new Promise(r=>release=r);await page.goto(base+'/account');await page.getByRole('status').filter({hasText:'Проверяем сессию…'}).waitFor();assert.equal(await page.getByRole('heading',{name:'Мой аккаунт'}).count(),0);release();state.hold=null;await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();record('pending-status-then-outlet');await context.close();}
 {const {context,page}=await app();await page.goto(base+'/account/password?from=header');await page.waitForURL(u=>u.pathname==='/login');assert.equal(new URL(page.url()).searchParams.get('returnTo'),'/account/password?from=header');record('401-returnTo-query');await context.close();}
 for(const scenario of ['403','role-mismatch','retry']){
 const {context,page,state}=await app(scenario==='role-mismatch'?'owner':'owner',1440,scenario==='403'?403:scenario==='retry'?503:200);
 await page.goto(base+(scenario==='role-mismatch'?'/admin/accounts':'/account'));
 if(scenario==='retry'){await page.getByText('Не удалось проверить сессию',{exact:true}).waitFor();state.status=200;await page.getByRole('button',{name:'Повторить',exact:true}).click();await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();}
 else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 record('guard-'+scenario);await context.close();
 }
 {const {context,page,state}=await app();await page.goto(base+'/login');await page.locator('#login-email').waitFor();const count=state.documents;const nav=page.getByRole('navigation',{name:'Основная навигация'});
 await nav.getByRole('link',{name:'Пространства',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/locations');assert.equal(await nav.getByRole('link',{name:'Пространства',exact:true}).getAttribute('aria-current'),'page');
 await nav.getByRole('link',{name:'Специалисты',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/practitioners');assert.equal(await nav.getByRole('link',{name:'Специалисты',exact:true}).getAttribute('aria-current'),'page');
 await page.getByRole('link',{name:'TakeRoom — на главную',exact:true}).click();await page.waitForURL(u=>u.pathname==='/');assert.equal(await nav.locator('[aria-current]').count(),0);
 await page.getByRole('banner').getByRole('link',{name:'Войти',exact:true}).focus();await page.keyboard.press('Enter');await page.waitForURL(u=>u.pathname==='/login');assert.equal(state.documents,count);
 const link=page.getByRole('link',{name:'TakeRoom — на главную',exact:true});assert.equal(await link.evaluate(n=>n.tagName),'A');assert.equal(await link.getAttribute('href'),'/');
 await page.getByRole('link',{name:'Перейти к содержимому'}).focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='page-content');
 record('SPA-catalog-brand-account-current-query-skip-keyboard');await context.close();}
 {const {context,page}=await app('owner');await page.goto(base+'/account/holding/edit');const input=page.getByRole('textbox',{name:'Название холдинга',exact:true});await input.fill('Несохранённое имя');await page.getByRole('navigation',{name:'Основная навигация'}).getByRole('link',{name:'Пространства',exact:true}).click();
 await page.getByRole('dialog',{name:'Есть несохранённые изменения'}).waitFor();await page.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/account/holding/edit');assert.equal(await input.inputValue(),'Несохранённое имя');record('header-router-link-preserves-dirty-guard-cancel');await context.close();}
 const index=JSON.parse(readFileSync(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/TopNav');assert.equal(stories.length,4);
 for(const width of [1440,390])for(const story of stories){const context=await browser.newContext({viewport:{width,height:1000}});const page=await context.newPage();watch(page);await page.goto(storyBase+'/iframe.html?id='+story.id+'&viewMode=story');await page.getByRole('navigation',{name:'Основная навигация'}).waitFor();await fit(page,'header[class*="topNav"]',width);record(story.id+'-'+width);await context.close();}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 record('all-api-intercepted-no-unexpected-requests-no-js-resource-errors');
}catch(error){results.push({name:'failure',status:'FAIL',message:error.stack});console.error(error.stack);process.exitCode=1;}
finally{appendFileSync(report,'\n## Browser A results\n\n```json\n'+JSON.stringify({results,unexpected,errors,assets},null,2)+'\n```\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>web.httpServer.close(r));}

```

## Browser A results

```json
{
  "results": [
    {
      "name": "shell-guest-1440",
      "status": "PASS"
    },
    {
      "name": "shell-owner-1440",
      "status": "PASS"
    },
    {
      "name": "shell-practitioner-1440",
      "status": "PASS"
    },
    {
      "name": "shell-admin-1440",
      "status": "PASS"
    },
    {
      "name": "shell-guest-390",
      "status": "PASS"
    },
    {
      "name": "shell-owner-390",
      "status": "PASS"
    },
    {
      "name": "shell-practitioner-390",
      "status": "PASS"
    },
    {
      "name": "shell-admin-390",
      "status": "PASS"
    },
    {
      "name": "pending-status-then-outlet",
      "status": "PASS"
    },
    {
      "name": "failure",
      "status": "FAIL",
      "message": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ null\n- '/account/password?from=header'\n\n    at file:///workspace/[eval1]:54:145"
    }
  ],
  "unexpected": [],
  "errors": [],
  "assets": []
}
```

## Probe correction: existing login allowlist
Initial A expected arbitrary account/password returnTo, but existing safeReturnTo allows only public and room-booking routes plus specific keys. No source behavior changed. Eight role/width views and pending already passed; B resumes remaining cases on allowed booking route.

```js

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFileSync,appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const report='memory/verification/0063-K06a-shell.md',results=[],unexpected=[],errors=[],assets=[];
const record=name=>{results.push({name,status:'PASS'});console.log(name+' PASS');};
const requireWeb=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(requireWeb.resolve('vite'));
const web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const server=createServer((req,res)=>{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{const b=readFileSync(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(file)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyBase='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const accountId='11111111-1111-4111-8111-111111111111';
const holding={id:'22222222-2222-4222-8222-222222222222',ownerAccountId:accountId,name:'Тестовый холдинг',description:'Проверка оболочки',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}};
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assets.push(r.url()+':'+r.status());});}
async function app(role='guest',width=1440,initialStatus){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();watch(page);const state={status:initialStatus??(role==='guest'?401:200),hold:null,documents:0};
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())state.documents++;});
 await page.route('**/api/**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;let json,status=200;
 if(path==='/api/v1/auth/sessions/current'){if(state.hold)await state.hold;status=state.status;json=status===200?{id:accountId,type:role,email:role+'@example.test',status:'active'}:{error:{code:'AUTH_TEST',message:'Проверка ответа сессии'}};}
 else if(request.method()==='GET'&&path==='/api/v1/practitioners/mine')json={id:'33333333-3333-4333-8333-333333333333',name:'Тестовый мастер',city:null};
 else if(request.method()==='GET'&&path==='/api/v1/holdings/mine')json=holding;
 else if(request.method()==='GET'&&['/api/v1/catalogs/equipment','/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(path))json={items:[]};
 else if(request.method()==='GET'&&path==='/api/v1/public/locations')json={items:[],total:0};
 else if(request.method()==='POST'&&path==='/api/v1/public/practitioners/search')json={items:[],total:0};
 else{unexpected.push(request.method()+' '+path);status=418;json={error:{code:'UNEXPECTED_TEST_REQUEST',message:path}};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
 });
 return {context,page,state};
}
async function fit(page,selector,width){const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{left:b.left,right:b.right,width:b.width,scroll:n.scrollWidth,client:n.clientWidth};}));for(const b of boxes){assert.ok(b.left>=-1&&b.right<=width+1,JSON.stringify(b));assert.ok(b.scroll<=b.client+1,JSON.stringify(b));}}
try{
 {const {context,page}=await app();await page.goto(base+'/rooms/44444444-4444-4444-8444-444444444444/book?durationMinutes=60&date=2026-11-06');await page.waitForURL(u=>u.pathname==='/login');assert.equal(new URL(page.url()).searchParams.get('returnTo'),'/rooms/44444444-4444-4444-8444-444444444444/book?durationMinutes=60&date=2026-11-06');record('401-returnTo-query');await context.close();}
 for(const scenario of ['403','role-mismatch','retry']){
 const {context,page,state}=await app(scenario==='role-mismatch'?'owner':'owner',1440,scenario==='403'?403:scenario==='retry'?503:200);
 await page.goto(base+(scenario==='role-mismatch'?'/admin/accounts':'/account'));
 if(scenario==='retry'){await page.getByText('Не удалось проверить сессию',{exact:true}).waitFor();state.status=200;await page.getByRole('button',{name:'Повторить',exact:true}).click();await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();}
 else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 record('guard-'+scenario);await context.close();
 }
 {const {context,page,state}=await app();await page.goto(base+'/login');await page.locator('#login-email').waitFor();const count=state.documents;const nav=page.getByRole('navigation',{name:'Основная навигация'});
 await nav.getByRole('link',{name:'Пространства',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/locations');assert.equal(await nav.getByRole('link',{name:'Пространства',exact:true}).getAttribute('aria-current'),'page');
 await nav.getByRole('link',{name:'Специалисты',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/practitioners');assert.equal(await nav.getByRole('link',{name:'Специалисты',exact:true}).getAttribute('aria-current'),'page');
 await page.getByRole('link',{name:'TakeRoom — на главную',exact:true}).click();await page.waitForURL(u=>u.pathname==='/');assert.equal(await nav.locator('[aria-current]').count(),0);
 await page.getByRole('banner').getByRole('link',{name:'Войти',exact:true}).focus();await page.keyboard.press('Enter');await page.waitForURL(u=>u.pathname==='/login');assert.equal(state.documents,count);
 const link=page.getByRole('link',{name:'TakeRoom — на главную',exact:true});assert.equal(await link.evaluate(n=>n.tagName),'A');assert.equal(await link.getAttribute('href'),'/');
 await page.getByRole('link',{name:'Перейти к содержимому'}).focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='page-content');
 record('SPA-catalog-brand-account-current-query-skip-keyboard');await context.close();}
 {const {context,page}=await app('owner');await page.goto(base+'/account/holding/edit');const input=page.getByRole('textbox',{name:'Название холдинга',exact:true});await input.fill('Несохранённое имя');await page.getByRole('navigation',{name:'Основная навигация'}).getByRole('link',{name:'Пространства',exact:true}).click();
 await page.getByRole('dialog',{name:'Есть несохранённые изменения'}).waitFor();await page.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/account/holding/edit');assert.equal(await input.inputValue(),'Несохранённое имя');record('header-router-link-preserves-dirty-guard-cancel');await context.close();}
 const index=JSON.parse(readFileSync(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/TopNav');assert.equal(stories.length,4);
 for(const width of [1440,390])for(const story of stories){const context=await browser.newContext({viewport:{width,height:1000}});const page=await context.newPage();watch(page);await page.goto(storyBase+'/iframe.html?id='+story.id+'&viewMode=story');await page.getByRole('navigation',{name:'Основная навигация'}).waitFor();await fit(page,'header[class*="topNav"]',width);record(story.id+'-'+width);await context.close();}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 record('all-api-intercepted-no-unexpected-requests-no-js-resource-errors');
}catch(error){results.push({name:'failure',status:'FAIL',message:error.stack});console.error(error.stack);process.exitCode=1;}
finally{appendFileSync(report,'\n## Browser B results\n\n```json\n'+JSON.stringify({results,unexpected,errors,assets},null,2)+'\n```\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>web.httpServer.close(r));}

```

## Browser B results

```json
{
  "results": [
    {
      "name": "401-returnTo-query",
      "status": "PASS"
    },
    {
      "name": "failure",
      "status": "FAIL",
      "message": "locator.waitFor: Timeout 30000ms exceeded.\nCall log:\n  - waiting for getByRole('heading', { name: 'Доступ запрещён', exact: true }) to be visible\n\n    at /workspace/[eval1]:45:75"
    }
  ],
  "unexpected": [],
  "errors": [],
  "assets": []
}
```

## Diagnostic inline source

```js

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFileSync,appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const report='memory/verification/0063-K06a-shell.md',results=[],unexpected=[],errors=[],assets=[];
const record=name=>{results.push({name,status:'PASS'});console.log(name+' PASS');};
const requireWeb=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(requireWeb.resolve('vite'));
const web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const server=createServer((req,res)=>{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{const b=readFileSync(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(file)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyBase='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const accountId='11111111-1111-4111-8111-111111111111';
const holding={id:'22222222-2222-4222-8222-222222222222',ownerAccountId:accountId,name:'Тестовый холдинг',description:'Проверка оболочки',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}};
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assets.push(r.url()+':'+r.status());});}
async function app(role='guest',width=1440,initialStatus){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();watch(page);const state={status:initialStatus??(role==='guest'?401:200),hold:null,documents:0};
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())state.documents++;});
 await page.route('**/api/**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;let json,status=200;
 if(path==='/api/v1/auth/sessions/current'){state.requests=(state.requests||0)+1;if(state.hold)await state.hold;status=state.status;json=status===200?{id:accountId,type:role,email:role+'@example.test',status:'active'}:{error:{code:'AUTH_TEST',message:'Проверка ответа сессии'}};}
 else if(request.method()==='GET'&&path==='/api/v1/practitioners/mine')json={id:'33333333-3333-4333-8333-333333333333',name:'Тестовый мастер',city:null};
 else if(request.method()==='GET'&&path==='/api/v1/holdings/mine')json=holding;
 else if(request.method()==='GET'&&['/api/v1/catalogs/equipment','/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(path))json={items:[]};
 else if(request.method()==='GET'&&path==='/api/v1/public/locations')json={items:[],total:0};
 else if(request.method()==='POST'&&path==='/api/v1/public/practitioners/search')json={items:[],total:0};
 else{unexpected.push(request.method()+' '+path);status=418;json={error:{code:'UNEXPECTED_TEST_REQUEST',message:path}};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
 });
 return {context,page,state};
}
async function fit(page,selector,width){const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{left:b.left,right:b.right,width:b.width,scroll:n.scrollWidth,client:n.clientWidth};}));for(const b of boxes){assert.ok(b.left>=-1&&b.right<=width+1,JSON.stringify(b));assert.ok(b.scroll<=b.client+1,JSON.stringify(b));}}
try{for(const status of [403,503]){const {context,page,state}=await app('owner',1440,status);await page.goto(base+'/account');await page.waitForTimeout(1500);results.push({status,requests:state.requests,url:page.url(),body:(await page.locator('body').innerText()).slice(0,1800)});await context.close();}console.log(JSON.stringify(results));}finally{appendFileSync(report,'\n## Initial session error diagnostic\n\n```json\n'+JSON.stringify({results,unexpected,errors,assets},null,2)+'\n```\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>web.httpServer.close(r));}
```

## Initial session error diagnostic

```json
{
  "results": [
    {
      "status": 403,
      "requests": 242,
      "url": "http://127.0.0.1:39219/account",
      "body": "Перейти к содержимому\ntr\nTakeRoom\nПространства\nСпециалисты\nВойти\nПроверяем сессию…\nTakeRoom\n\nПространство для вашей практики\n\nПлощадки\nМастера\nЛичный кабинет"
    },
    {
      "status": 503,
      "requests": 226,
      "url": "http://127.0.0.1:39219/account",
      "body": "Перейти к содержимому\ntr\nTakeRoom\nПространства\nСпециалисты\nВойти\nПроверяем сессию…\nTakeRoom\n\nПространство для вашей практики\n\nПлощадки\nМастера\nЛичный кабинет"
    }
  ],
  "unexpected": [],
  "errors": [],
  "assets": []
}
```

## Browser C independent scenarios

```js

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFileSync,appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const report='memory/verification/0063-K06a-shell.md',results=[],unexpected=[],errors=[],assets=[];
const record=name=>{results.push({name,status:'PASS'});console.log(name+' PASS');};
const requireWeb=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(requireWeb.resolve('vite'));
const web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const server=createServer((req,res)=>{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{const b=readFileSync(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(file)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyBase='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const accountId='11111111-1111-4111-8111-111111111111';
const holding={id:'22222222-2222-4222-8222-222222222222',ownerAccountId:accountId,name:'Тестовый холдинг',description:'Проверка оболочки',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}};
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assets.push(r.url()+':'+r.status());});}
async function app(role='guest',width=1440,initialStatus){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();watch(page);const state={status:initialStatus??(role==='guest'?401:200),hold:null,documents:0};
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())state.documents++;});
 await page.route('**/api/**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;let json,status=200;
 if(path==='/api/v1/auth/sessions/current'){if(state.hold)await state.hold;status=state.status;json=status===200?{id:accountId,type:role,email:role+'@example.test',status:'active'}:{error:{code:'AUTH_TEST',message:'Проверка ответа сессии'}};}
 else if(request.method()==='GET'&&path==='/api/v1/practitioners/mine')json={id:'33333333-3333-4333-8333-333333333333',name:'Тестовый мастер',city:null};
 else if(request.method()==='GET'&&path==='/api/v1/holdings/mine')json=holding;
 else if(request.method()==='GET'&&['/api/v1/catalogs/equipment','/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(path))json={items:[]};
 else if(request.method()==='GET'&&path==='/api/v1/public/locations')json={items:[],total:0};
 else if(request.method()==='POST'&&path==='/api/v1/public/practitioners/search')json={items:[],total:0};
 else{unexpected.push(request.method()+' '+path);status=418;json={error:{code:'UNEXPECTED_TEST_REQUEST',message:path}};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
 });
 return {context,page,state};
}
async function fit(page,selector,width){const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{left:b.left,right:b.right,width:b.width,scroll:n.scrollWidth,client:n.clientWidth};}));for(const b of boxes){assert.ok(b.left>=-1&&b.right<=width+1,JSON.stringify(b));assert.ok(b.scroll<=b.client+1,JSON.stringify(b));}}
try{
 for(const scenario of ['role-mismatch']){
 const {context,page,state}=await app(scenario==='role-mismatch'?'owner':'owner',1440,scenario==='403'?403:scenario==='retry'?503:200);
 await page.goto(base+(scenario==='role-mismatch'?'/admin/accounts':'/account'));
 if(scenario==='retry'){await page.getByText('Не удалось проверить сессию',{exact:true}).waitFor();state.status=200;await page.getByRole('button',{name:'Повторить',exact:true}).click();await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();}
 else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 record('guard-'+scenario);await context.close();
 }
 {const {context,page,state}=await app();await page.goto(base+'/login');await page.locator('#login-email').waitFor();const count=state.documents;const nav=page.getByRole('navigation',{name:'Основная навигация'});
 await nav.getByRole('link',{name:'Пространства',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/locations');assert.equal(await nav.getByRole('link',{name:'Пространства',exact:true}).getAttribute('aria-current'),'page');
 await nav.getByRole('link',{name:'Специалисты',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/practitioners');assert.equal(await nav.getByRole('link',{name:'Специалисты',exact:true}).getAttribute('aria-current'),'page');
 await page.getByRole('link',{name:'TakeRoom — на главную',exact:true}).click();await page.waitForURL(u=>u.pathname==='/');assert.equal(await nav.locator('[aria-current]').count(),0);
 await page.getByRole('banner').getByRole('link',{name:'Войти',exact:true}).focus();await page.keyboard.press('Enter');await page.waitForURL(u=>u.pathname==='/login');assert.equal(state.documents,count);
 const link=page.getByRole('link',{name:'TakeRoom — на главную',exact:true});assert.equal(await link.evaluate(n=>n.tagName),'A');assert.equal(await link.getAttribute('href'),'/');
 await page.getByRole('link',{name:'Перейти к содержимому'}).focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='page-content');
 record('SPA-catalog-brand-account-current-query-skip-keyboard');await context.close();}
 {const {context,page}=await app('owner');await page.goto(base+'/account/holding/edit');const input=page.getByRole('textbox',{name:'Название холдинга',exact:true});await input.fill('Несохранённое имя');await page.getByRole('navigation',{name:'Основная навигация'}).getByRole('link',{name:'Пространства',exact:true}).click();
 await page.getByRole('dialog',{name:'Есть несохранённые изменения'}).waitFor();await page.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/account/holding/edit');assert.equal(await input.inputValue(),'Несохранённое имя');record('header-router-link-preserves-dirty-guard-cancel');await context.close();}
 const index=JSON.parse(readFileSync(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/TopNav');assert.equal(stories.length,4);
 for(const width of [1440,390])for(const story of stories){const context=await browser.newContext({viewport:{width,height:1000}});const page=await context.newPage();watch(page);await page.goto(storyBase+'/iframe.html?id='+story.id+'&viewMode=story');await page.getByRole('navigation',{name:'Основная навигация'}).waitFor();await fit(page,'header[class*="topNav"]',width);record(story.id+'-'+width);await context.close();}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 record('all-api-intercepted-no-unexpected-requests-no-js-resource-errors');
}catch(error){results.push({name:'failure',status:'FAIL',message:error.stack});console.error(error.stack);process.exitCode=1;}
finally{appendFileSync(report,'\n## Browser C results\n\n```json\n'+JSON.stringify({results,unexpected,errors,assets},null,2)+'\n```\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>web.httpServer.close(r));}

```

## Browser C results

```json
{
  "results": [
    {
      "name": "guard-role-mismatch",
      "status": "PASS"
    },
    {
      "name": "failure",
      "status": "FAIL",
      "message": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\nnull !== 'page'\n\n    at file:///workspace/[eval1]:48:137"
    }
  ],
  "unexpected": [],
  "errors": [],
  "assets": []
}
```

## Browser D: await React DOM commit after URL
C role mismatch passed; immediate aria-current read ran before React committed new location. D awaits actual DOM current state, no source/expectation changes.

```js

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFileSync,appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const report='memory/verification/0063-K06a-shell.md',results=[],unexpected=[],errors=[],assets=[];
const record=name=>{results.push({name,status:'PASS'});console.log(name+' PASS');};
const requireWeb=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(requireWeb.resolve('vite'));
const web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const server=createServer((req,res)=>{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{const b=readFileSync(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(file)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyBase='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const accountId='11111111-1111-4111-8111-111111111111';
const holding={id:'22222222-2222-4222-8222-222222222222',ownerAccountId:accountId,name:'Тестовый холдинг',description:'Проверка оболочки',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}};
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assets.push(r.url()+':'+r.status());});}
async function app(role='guest',width=1440,initialStatus){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();watch(page);const state={status:initialStatus??(role==='guest'?401:200),hold:null,documents:0};
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())state.documents++;});
 await page.route('**/api/**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;let json,status=200;
 if(path==='/api/v1/auth/sessions/current'){if(state.hold)await state.hold;status=state.status;json=status===200?{id:accountId,type:role,email:role+'@example.test',status:'active'}:{error:{code:'AUTH_TEST',message:'Проверка ответа сессии'}};}
 else if(request.method()==='GET'&&path==='/api/v1/practitioners/mine')json={id:'33333333-3333-4333-8333-333333333333',name:'Тестовый мастер',city:null};
 else if(request.method()==='GET'&&path==='/api/v1/holdings/mine')json=holding;
 else if(request.method()==='GET'&&['/api/v1/catalogs/equipment','/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(path))json={items:[]};
 else if(request.method()==='GET'&&path==='/api/v1/public/locations')json={items:[],total:0};
 else if(request.method()==='POST'&&path==='/api/v1/public/practitioners/search')json={items:[],total:0};
 else{unexpected.push(request.method()+' '+path);status=418;json={error:{code:'UNEXPECTED_TEST_REQUEST',message:path}};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
 });
 return {context,page,state};
}
async function fit(page,selector,width){const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{left:b.left,right:b.right,width:b.width,scroll:n.scrollWidth,client:n.clientWidth};}));for(const b of boxes){assert.ok(b.left>=-1&&b.right<=width+1,JSON.stringify(b));assert.ok(b.scroll<=b.client+1,JSON.stringify(b));}}
try{
 {const {context,page,state}=await app();await page.goto(base+'/login');await page.locator('#login-email').waitFor();const count=state.documents;const nav=page.getByRole('navigation',{name:'Основная навигация'});
 await nav.getByRole('link',{name:'Пространства',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/locations');await page.waitForFunction(()=>document.querySelector('nav[aria-label="Основная навигация"] a[href="/public/locations"]')?.getAttribute('aria-current')==='page');
 await nav.getByRole('link',{name:'Специалисты',exact:true}).click();await page.waitForURL(u=>u.pathname==='/public/practitioners');await page.waitForFunction(()=>document.querySelector('nav[aria-label="Основная навигация"] a[href="/public/practitioners"]')?.getAttribute('aria-current')==='page');
 await page.getByRole('link',{name:'TakeRoom — на главную',exact:true}).click();await page.waitForURL(u=>u.pathname==='/');await page.waitForFunction(()=>!document.querySelector('nav[aria-label="Основная навигация"] [aria-current]'));
 await page.getByRole('banner').getByRole('link',{name:'Войти',exact:true}).focus();await page.keyboard.press('Enter');await page.waitForURL(u=>u.pathname==='/login');assert.equal(state.documents,count);
 const link=page.getByRole('link',{name:'TakeRoom — на главную',exact:true});assert.equal(await link.evaluate(n=>n.tagName),'A');assert.equal(await link.getAttribute('href'),'/');
 await page.getByRole('link',{name:'Перейти к содержимому'}).focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='page-content');
 record('SPA-catalog-brand-account-current-query-skip-keyboard');await context.close();}
 {const {context,page}=await app('owner');await page.goto(base+'/account/holding/edit');const input=page.getByRole('textbox',{name:'Название холдинга',exact:true});await input.fill('Несохранённое имя');await page.getByRole('navigation',{name:'Основная навигация'}).getByRole('link',{name:'Пространства',exact:true}).click();
 await page.getByRole('dialog',{name:'Есть несохранённые изменения'}).waitFor();await page.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/account/holding/edit');assert.equal(await input.inputValue(),'Несохранённое имя');record('header-router-link-preserves-dirty-guard-cancel');await context.close();}
 const index=JSON.parse(readFileSync(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/TopNav');assert.equal(stories.length,4);
 for(const width of [1440,390])for(const story of stories){const context=await browser.newContext({viewport:{width,height:1000}});const page=await context.newPage();watch(page);await page.goto(storyBase+'/iframe.html?id='+story.id+'&viewMode=story');await page.getByRole('navigation',{name:'Основная навигация'}).waitFor();await fit(page,'header[class*="topNav"]',width);record(story.id+'-'+width);await context.close();}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);
 record('all-api-intercepted-no-unexpected-requests-no-js-resource-errors');
}catch(error){results.push({name:'failure',status:'FAIL',message:error.stack});console.error(error.stack);process.exitCode=1;}
finally{appendFileSync(report,'\n## Browser D results\n\n```json\n'+JSON.stringify({results,unexpected,errors,assets},null,2)+'\n```\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>web.httpServer.close(r));}

```

## Browser D results

```json
{
  "results": [
    {
      "name": "SPA-catalog-brand-account-current-query-skip-keyboard",
      "status": "PASS"
    },
    {
      "name": "header-router-link-preserves-dirty-guard-cancel",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--spaces-1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--specialists-1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--home-1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--authenticated-1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--spaces-390",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--specialists-390",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--home-390",
      "status": "PASS"
    },
    {
      "name": "takeroom-anthropic-topnav--authenticated-390",
      "status": "PASS"
    },
    {
      "name": "all-api-intercepted-no-unexpected-requests-no-js-resource-errors",
      "status": "PASS"
    }
  ],
  "unexpected": [],
  "errors": [],
  "assets": []
}
```

## Baseline comparison exact source (in-memory Vite load override, no source mutation)

```js

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFileSync,appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const report='memory/verification/0063-K06a-shell.md',results=[],unexpected=[],errors=[],assets=[];
const record=name=>{results.push({name,status:'PASS'});console.log(name+' PASS');};
const requireWeb=createRequire(resolve('apps/web/package.json'));
const {preview,build}=await import(requireWeb.resolve('vite'));
const baseline=JSON.parse(readFileSync(report,'utf8').split('## Initial scoped source')[1].split('```json\n')[1].split('\n```')[0]);
const config={root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',build:{emptyOutDir:false}};
await build({...config,plugins:[{name:'k06a-baseline-shell-from-report',enforce:'pre',load(id){for(const path of ['apps/web/src/app/AppLayout.tsx','apps/web/src/app/AppLayout.module.css'])if(id.split('?')[0]===resolve(path))return baseline[path];}}]});
const web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const server=createServer((req,res)=>{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{const b=readFileSync(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(file)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyBase='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const accountId='11111111-1111-4111-8111-111111111111';
const holding={id:'22222222-2222-4222-8222-222222222222',ownerAccountId:accountId,name:'Тестовый холдинг',description:'Проверка оболочки',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}};
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assets.push(r.url()+':'+r.status());});}
async function app(role='guest',width=1440,initialStatus){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();watch(page);const state={status:initialStatus??(role==='guest'?401:200),hold:null,documents:0};
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())state.documents++;});
 await page.route('**/api/**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;let json,status=200;
 if(path==='/api/v1/auth/sessions/current'){state.requests=(state.requests||0)+1;if(state.hold)await state.hold;status=state.status;json=status===200?{id:accountId,type:role,email:role+'@example.test',status:'active'}:{error:{code:'AUTH_TEST',message:'Проверка ответа сессии'}};}
 else if(request.method()==='GET'&&path==='/api/v1/practitioners/mine')json={id:'33333333-3333-4333-8333-333333333333',name:'Тестовый мастер',city:null};
 else if(request.method()==='GET'&&path==='/api/v1/holdings/mine')json=holding;
 else if(request.method()==='GET'&&['/api/v1/catalogs/equipment','/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(path))json={items:[]};
 else if(request.method()==='GET'&&path==='/api/v1/public/locations')json={items:[],total:0};
 else if(request.method()==='POST'&&path==='/api/v1/public/practitioners/search')json={items:[],total:0};
 else{unexpected.push(request.method()+' '+path);status=418;json={error:{code:'UNEXPECTED_TEST_REQUEST',message:path}};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
 });
 return {context,page,state};
}
async function fit(page,selector,width){const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{left:b.left,right:b.right,width:b.width,scroll:n.scrollWidth,client:n.clientWidth};}));for(const b of boxes){assert.ok(b.left>=-1&&b.right<=width+1,JSON.stringify(b));assert.ok(b.scroll<=b.client+1,JSON.stringify(b));}}
try{for(const status of [403,503]){const {context,page,state}=await app('owner',1440,status);await page.goto(base+'/account');await page.waitForTimeout(1500);results.push({bundle:'baseline AppLayout and CSS from recorded pre-edit source',status,requests:state.requests,body:(await page.locator('body').innerText()).slice(0,1800)});await context.close();}console.log(JSON.stringify(results));}finally{appendFileSync(report,'\n## Baseline comparison results\n\n```json\n'+JSON.stringify({results,unexpected,errors,assets},null,2)+'\n```\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>web.httpServer.close(r));await build(config);appendFileSync(report,'\nCurrent source web bundle restored with the same Vite configuration, emptyOutDir:false to retain built Storybook; no source file was reverted or edited for baseline.\n');console.log('Current bundle restored');}
```

## Baseline comparison results

```json
{
  "results": [
    {
      "bundle": "baseline AppLayout and CSS from recorded pre-edit source",
      "status": 403,
      "requests": 194,
      "body": "Перейти к содержимому\ntr.\nTakeRoom\nКаталог площадок\nКаталог мастеров\nВойти\n↗\nПроверяем сессию…\nTakeRoom\nПространство для вашей практики\nПлощадки\nМастера\nЛичный кабинет"
    },
    {
      "bundle": "baseline AppLayout and CSS from recorded pre-edit source",
      "status": 503,
      "requests": 221,
      "body": "Перейти к содержимому\ntr.\nTakeRoom\nКаталог площадок\nКаталог мастеров\nВойти\n↗\nПроверяем сессию…\nTakeRoom\nПространство для вашей практики\nПлощадки\nМастера\nЛичный кабинет"
    }
  ],
  "unexpected": [],
  "errors": [],
  "assets": []
}
```

Current source web bundle restored with the same Vite configuration, emptyOutDir:false to retain built Storybook; no source file was reverted or edited for baseline.

## Browser manager exact inline source

```js

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname,sep} from 'node:path';
import {readFileSync,appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const report='memory/verification/0063-K06a-shell.md',results=[],unexpected=[],errors=[],assets=[];
const record=name=>{results.push({name,status:'PASS'});console.log(name+' PASS');};
const requireWeb=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(requireWeb.resolve('vite'));
const web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const server=createServer((req,res)=>{const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{const b=readFileSync(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(file)]||'application/octet-stream'}).end(b);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyBase='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
const accountId='11111111-1111-4111-8111-111111111111';
const holding={id:'22222222-2222-4222-8222-222222222222',ownerAccountId:accountId,name:'Тестовый холдинг',description:'Проверка оболочки',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}};
function watch(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assets.push(r.url()+':'+r.status());});}
async function app(role='guest',width=1440,initialStatus){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();watch(page);const state={status:initialStatus??(role==='guest'?401:200),hold:null,documents:0};
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())state.documents++;});
 await page.route('**/api/**',async route=>{const request=route.request(),path=new URL(request.url()).pathname;let json,status=200;
 if(path==='/api/v1/auth/sessions/current'){if(state.hold)await state.hold;status=state.status;json=status===200?{id:accountId,type:role,email:role+'@example.test',status:'active'}:{error:{code:'AUTH_TEST',message:'Проверка ответа сессии'}};}
 else if(request.method()==='GET'&&path==='/api/v1/practitioners/mine')json={id:'33333333-3333-4333-8333-333333333333',name:'Тестовый мастер',city:null};
 else if(request.method()==='GET'&&path==='/api/v1/holdings/mine')json=holding;
 else if(request.method()==='GET'&&['/api/v1/catalogs/equipment','/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(path))json={items:[]};
 else if(request.method()==='GET'&&path==='/api/v1/public/locations')json={items:[],total:0};
 else if(request.method()==='POST'&&path==='/api/v1/public/practitioners/search')json={items:[],total:0};
 else{unexpected.push(request.method()+' '+path);status=418;json={error:{code:'UNEXPECTED_TEST_REQUEST',message:path}};}
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(json)});
 });
 return {context,page,state};
}
async function fit(page,selector,width){const boxes=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{left:b.left,right:b.right,width:b.width,scroll:n.scrollWidth,client:n.clientWidth};}));for(const b of boxes){assert.ok(b.left>=-1&&b.right<=width+1,JSON.stringify(b));assert.ok(b.scroll<=b.client+1,JSON.stringify(b));}}
try{
const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();watch(page);
await page.goto(storyBase+'/?path=/story/takeroom-anthropic-topnav--home');
const frame=page.frameLocator('#storybook-preview-iframe');
await frame.getByRole('navigation',{name:'Основная навигация'}).waitFor();
const activeRow=page.getByRole('row').filter({has:page.getByText('active',{exact:true})});
await activeRow.locator('select').selectOption({label:'specialists'});
await frame.locator('nav a[href="/public/practitioners"][aria-current="page"]').waitFor();
record('manager-Controls-active');
const labelRow=page.getByRole('row').filter({has:page.getByText('accountLabel',{exact:true})});
if(await labelRow.getByRole('textbox').count()===0)await labelRow.getByRole('button',{name:'Set string',exact:true}).click();
await labelRow.getByRole('textbox').fill('Открыть кабинет');await labelRow.getByRole('textbox').press('Tab');
await frame.getByRole('link',{name:'Открыть кабинет',exact:true}).waitFor();
record('manager-Controls-accountLabel');
await frame.getByRole('link',{name:'Специалисты',exact:true}).click();
assert.equal(await frame.locator('output').innerText(),'/public/practitioners');
record('story-MemoryRouter-real-link');
const index=JSON.parse(readFileSync(root+'/index.json','utf8'));const core=Object.values(index.entries).filter(e=>e.type==='story'&&e.title.startsWith('TakeRoom/Anthropic/')&&e.title!=='TakeRoom/Anthropic/TopNav');assert.equal(core.length,62);
record('preserved62coreStories');
assert.deepEqual(errors,[]);assert.deepEqual(assets,[]);record('manager-no-js-resource-errors');
await context.close();
}catch(error){results.push({name:'failure',status:'FAIL',message:error.stack});console.error(error.stack);process.exitCode=1;}
finally{appendFileSync(report,'\n## Browser manager results\n\n```json\n'+JSON.stringify({results,errors,assets},null,2)+'\n```\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>web.httpServer.close(r));}
```

## Browser manager results

```json
{
  "results": [
    {
      "name": "manager-Controls-active",
      "status": "PASS"
    },
    {
      "name": "manager-Controls-accountLabel",
      "status": "PASS"
    },
    {
      "name": "story-MemoryRouter-real-link",
      "status": "PASS"
    },
    {
      "name": "preserved62coreStories",
      "status": "PASS"
    },
    {
      "name": "manager-no-js-resource-errors",
      "status": "PASS"
    }
  ],
  "errors": [],
  "assets": []
}
```

## Final result
- Implemented only six scoped source files, this report and one screenshot (eight files); ignored web/Storybook builds permitted by task. No API/DB writes, no fixture provisioning, no deploy, configs/dependencies or commit/push.
- make -C prog check PASS on the only full gate; web and Storybook build PASS. Initial Prettier escaping issue fixed before gate, no lint/type weakening.
- 19 preserved source SHA256 PASS; original index prefix retained. All source whitespace/newline and PNG validity PASS. Screenshot visually inspected: selected Anthropic header and role menu fit; AccountPage body intentionally remains legacy for K06d.
- Browser A: guest/owner/practitioner/admin at1440/390 (8 views), metrics and no shell overflow PASS; pending status then Outlet PASS. Initial arbitrary account/password returnTo expectation corrected according to unchanged safeReturnTo allowlist. Browser B allowed booking URL/query redirect PASS.
- Browser C role-mismatch guard PASS; immediate aria-current probe ran before React DOM commit. Browser D awaited actual DOM: SPA catalogs/brand/account without document reload, current link, native anchor attributes, keyboard Enter/skip focus, dirty holding form blocker/cancel preserving input PASS. Four TopNav stories at1440/390 (8 views) PASS; unexpected API0/JS0/asset errors0.
- Manager Controls active/accountLabel PASS; story MemoryRouter link PASS; all62 previous core stories preserved. Exact scripts and prior probe failures retained above.
- Existing blocker proved in baseline and current: initial session403 or503 on /account causes Shell/Outlet/AuthRoute remount/refetch loop, remaining at pending. Current242/226 requests per1.5s; original pre-edit shell194/221. Baseline used only in-memory Vite source overrides, no source rollback; current bundle restored. Thus initial403 denied and503 manual-retry acceptance are NOT PASS. Coordinator notified and separate K06-session task being described. No unrelated guard/hook fix in this scope.
- Source inspection confirms unchanged guards, session hooks, WorkspaceNavigation, router, navigation provider and App. Full K06a acceptance is qualified by the independently reproducible baseline defect; it must not be reported as all guard scenarios passing.
- Verification command: git -C prog diff --check scoped to six source files and this report; untracked whitespace separately checked inline Node through make -C prog sh. No unchanged gate repeated.
