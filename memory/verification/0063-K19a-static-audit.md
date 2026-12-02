# K19a — static audit

Status: COMPLETE — static mapping/audit only, with open acceptance register. This audit is independently scoped and is not K19 Done.

Host independently verified: vladimir-CompName. SSH cwd /home/vladimir/Documents/TakeRoom. Git/Make root prog. Every project command used direct ssh taskstree-local, one quoted remote command beginning cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Node executed only via existing make -C prog sh / Docker stdin. No project material copied to the CLI host.

## Revision and provenance

- HEAD: c9c47e5a2ea2ec091bc8c3db1bef7ef286f9f53f. Dirty source is substantial; HEAD alone is not the audited revision.
- Initial accepted B11 manifest: .cache/plan0063/B11-source-sha256.json,583 files,digest493b087d054212cb31b9636487872806a1f83f30fdd5dd2c02d21fadf6cd70cb. Independently compared all583 file hashes at entry: drift0.
- During audit, coordinator explicitly released a separate K19e correction window following K19b's missing-main finding. Final conclusions on B11 were held. Exactly four TSX changed: pages/holding-edit/ui/HoldingEditPage.tsx, pages/location-editor/ui/LocationEditorPage.tsx, pages/login/LoginPage.tsx, pages/practitioner-edit/ui/PractitionerEditPage.tsx. These are coordinator-authorized source changes by another worker, not K19a writes.
- Final candidate B12: .cache/plan0063/B12-source-sha256.json,583 files,digest816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea. All583 actual hashes compared: drift0. Four-path delta matches K19e source; routes/exports/guards/story definitions unchanged. Both route and kit matrices regenerated against B12.
- [B12](0063-B12.md) supplies make -C prog check, full make -C prog build (all packages), and pnpm --filter @app/web run storybook:build through make sh: PASS. K19a did not execute any check/build/test/browser/API/DB probe or service restart.
- Existing Storybook index was read only after B12 rebuild was confirmed. Its exact SHA256 is in kit-stories and source/evidence snapshot below. Old dist was never treated as current source proof.
- [K19d](0063-K19d-additional-acceptance.md) remains B11 targeted evidence; B12 changed four semantic wrappers only. This does not make its runs B12 rechecks or turn historical failures into PASS.

## Result

- 40/40 original R01–R40 traced to actual router/page/guard and concrete rendered imports, states, design intent, A01–A34 and scoped reports. Includes / and wildcard. No missing/extra route/page/guard mapping; shell excluded as extra URL.
- 25/25 original components traced. Source accounting discrepancy resolved explicitly:46 core+36 pattern=82 component exports, plus Foundation Palette/Typography/Geometry/Accessibility and Overview=87 total. Five documentation entries are not fictitious component variants. All87 have identifiable records.
- Five original TimeSlots/AvailabilityCalendar exports mapped to real AvailabilityGrid/Controls/SelectionPanel/navigation and booking flow. No duplicate demo implementation; no server concurrency claim.
- LocationGroup.Disabled is an approved K12h adaptation to actual route/GET permissions, not a required invented per-item permission/API. No one-to-one disabled story or new management feature is falsely claimed.
- Runtime provider/globalCSS/Account font compatibility disclosed. Seven legacy public/city TSX files classified via actual incoming render/export chains; historical stories/test references/residual selectors separately listed.
- Open checks retain native focus/unload, modifier click, admin SPA target switch, real lifecycle/concurrency, K14b STOP3, mobile Day focus boundary, K12e attempt4 partial and delivery. K12a5/K12d4 targeted closures retain their earlier failures. Static completion does not certify all A01–A34 or product-wide visual/DB acceptance.

## Five written files

1. [routes](0063-K19a-routes.md):40 exact route entries and source/evidence mappings.
2. [kit/stories](0063-K19a-kit-stories.md):25 component rows,82 component-export rows+5 explicit documentation-export rows.
3. [legacy](0063-K19a-legacy-inventory.md):entry side effects, runtime/historical/export-only and residual CSS consumers.
4. [open checks](0063-K19a-open-checks.md):original gaps, later evidence, attempt counts and authority.
5. This report:provenance, commands, source/evidence revision and limitations.

No parent/status/graph/task description, production, CSS, story, artifact, manifest or existing report written by K19a. No extra script/log/temp/screenshot/build output created. Dirty baseline preserved; no commit/push/reset/restore/clean.

## Exact command forms and source discovery

All following command bodies were inside the single quoted remote argument, after the mandatory cd. No Bash wrapper was invoked.

Initial host/instructions:
~~~sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && hostname && pwd && cat /home/vladimir/AGENTS.md AGENTS.md prog/AGENTS.md && cat prog/memory/plans/0063-tasks/K19a.md'
~~~

Read relevant workflow/frontend/testing, status/project beginning, lessons2026-11-05, ADR0057, parent and K01 registry. K10b/K09e/K06f specifications and accepted reports bounded by headings/specific ranges; subsequent per-task report conclusions read without replay. TakeRoom project exception excludes Playbook; Superpowers/Orca not used.

Actual router/entry/guard:
~~~sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && cat prog/apps/web/src/app/router.tsx prog/apps/web/src/app/App.tsx prog/apps/web/src/app/AuthRoute.tsx && cat prog/apps/web/src/app/AppLayout.tsx && head -n 85 prog/memory/verification/0063-K14d-owner-legend-contrast.md'
~~~

Legacy direct references (grep matches manually traced, not interpreted as runtime):
~~~sh
grep -R -n "@taskstree/voice-ui-kit" prog/apps/web/src --include="*.tsx" --include="*.ts" --include="*.css" --include="*.js"
grep -R -n "artifacts/" prog/apps/web/src --include="*.tsx" --include="*.ts" --include="*.js"
~~~
These bodies ran in direct SSH under the verified root; second search had no matches. Bounded inline Node enumerated only apps/web/src sources for actual imports/rendered symbols, dynamic import and CSS consumers. It resolved named reexports before identifying concrete files; export-only references were not counted as rendered UI. Story IDs used actual index exportName/importPath rather than guessed slugs.

Exact denominator/read-only integrity logic used through Make/Docker:
~~~js
const fs=require('fs'),crypto=require('crypto');
const text=fs.readFileSync('memory/plans/0063-tasks/K01-route-matrix.md','utf8');
const registry=JSON.parse(text.split('\x60\x60\x60json\n')[1].split('\x60\x60\x60')[0]);
const count=registry.kit.reduce((n,c)=>n+[...fs.readFileSync(c.story,'utf8').matchAll(/export const (\w+)/g)].length,0);
const manifest=JSON.parse(fs.readFileSync('.cache/plan0063/B12-source-sha256.json'));
const drift=Object.keys(manifest.files).filter(p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')!==manifest.files[p]);
console.log({routes:registry.rows.length,components:registry.kit.length,componentExports:count,sourceFiles:Object.keys(manifest.files).length,drift});
~~~

Execution wrapper for all inline Node reads/writes (no script files):
~~~sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''K19READ'\''
node <<'\''NODE'\''
[inline Node body]
NODE
K19READ'
~~~

Read-only preparation corrections: one shell quoting error before project commands executed; one registry reader used routes instead of actual rows and stopped; one assumed Intro.stories.jsx path did not exist (actual Overview.stories.jsx); initial generator stopped on expected87 vs observed82 and led to documented denominator reconciliation. These were reading/document-generation errors, not product gates/browser failures and not reset attempts of any stopped acceptance check. No source modification resulted.

## Evidence revision snapshot

The following hashes identify read evidence and original proposal files at audit closeout preparation. Final source integrity remains the B12 manifest above. Moving parent/status are coordinator-owned history, not an immutable source revision. K19b/K19e final receipts are appended below with final hashes.

| Read source/evidence | SHA256 |
|---|---|
| .cache/plan0063/B12-source-sha256.json | a7f0a7aebe5f445225e15eef8b5519d5b3b39141cb6fc5891230d59ce4f1adea |
| apps/web/dist/storybook/index.json | a287900829584d05036398928d81457b2cb340c8a56645b20b31923d73ee3bf8 |
| artifacts/anthropic-ui-kit-2026-11-05/src/Overview.stories.jsx | a6e600f7a6c30bec841b8bc03904b4eeda6fbdbd6d3fc9674dcc152d69725b52 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.stories.jsx | 2a3e7808c401b891ba53688ecf836065cbeaa7f8613a005940de698e0697edf2 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.tsx | 3eef7a62d9ec6550c224e288e1e5d67e14ff3abd9826b0fc8cf7efa54a5b9e46 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.stories.jsx | f347dad08c46f88583573a9b7db33245efb456db4825027bc8db36fd68305e57 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.tsx | bef65ba1b19b33ccf2876d59b64ca82ac00a08da50211b117dfb8dd6ce503357 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.stories.jsx | 067fc24f6d20f71818faa25c4f5feac55c9981a9ea25870447064586545aa5a5 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.tsx | 193262b26c0d7320d2bc0e35b45a49dedfe0482cef075beeee72fddaaa7e4e39 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.stories.jsx | 31494b812b2925f72f5c6dc9d0fa33e4d31269c42894e5078a3eb8fc548085c5 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.tsx | a3bb13bab914c9d07f350770b8a2000d7cc432cf9372a824c710aad03d23c355 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.stories.jsx | 2eb0af40bda4893b08e53bcef6f0afe146124440e4251c8136ada7a4e4d67a20 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.tsx | 4e453172c936312872775d7ec560fffd9e35a446ca97511f914190cf41dbe23f |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Foundation.stories.jsx | 7e6db2970b1c0e07738ca0caa246bb3b817ffc81f632ebea6fd5c4664dbfc10d |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.stories.jsx | c4cd7fb535352864f6ba38e0288d982d3f7f3e4084f45633edfa4fdc600762ab |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.tsx | 166bf305b37fd21cb4451f59f6e73eb1a2b17c76243f84e95be991ab67cf6acc |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.stories.jsx | 42b7fb51a5ab8ec6115fc2d5f40b7a18e05b1cbea1c548f4d6ef8fc823a732b0 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.tsx | 5cdf4bd5ab749fc5f33637362ab9c2bebe0c3b9f875164f37a10ee2f930c4e85 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.stories.jsx | d8a7981e0e5ffc7f49ac781a7ee14c0d8ecf89f5721da86a72fc531ccfdcfefb |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.tsx | 8c9a170de9ddb2d9e7a81b2483180408fbc6efee36cde655af4f35339c97b48b |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.stories.jsx | 1a612e3fd1034168d4b0f138124c5c55a78378c71129b37c7ebdf935c0171f08 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.tsx | eae3316a7df867fd8fbf7c5fe2d111dfa8bd1d2f37e4f5ec5c93da691afa73a0 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.stories.jsx | c6ddb48dc45f9e812db14d7551c50e2737216bae794d2d87b0f56055e91f5448 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.tsx | dd83276536f435c830daca9a184cf2e1019e0a67c330bc0956ca126fcf08a85a |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.stories.jsx | fec02f51bea177a463f414c244893a6d050348e919118fbaaec25f451ed85508 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.tsx | 0eaa5649ec3890b6506c6a3913bdb36ca9840898819d2de11259db68308d31fa |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.stories.jsx | 2b4b24bec0a8defa5505cdb8d60fe7a2adadf69b523c5c8f22042be28101d65e |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.tsx | 32fded2e9a740cd9e3ee235c6036a096b2857744f8601f6fe4c0994eecd71cd3 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.stories.jsx | c15feb00ce6cb4020c8d45aa6dd1a263e7443cadc2f4bfdff32fc6aeaeeaef65 |
| artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.tsx | 2057ee68d00cf4e9ba45c495f5ecf0ee91d5ba1099bb2f796bcbc8c828203073 |
| artifacts/anthropic-ui-kit-2026-11-05/src/index.ts | f5131bdcf85eaad4f246e8efea07b0d39057fa192d640670655f314242cb9f68 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.stories.jsx | cab73fdfde2525af86f316c6e4ac3e0a5e9e2ab5b64cf1a50ae52a9e6975f6e3 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.tsx | f7b804a44b3eb327a86256b5dae22d2e387194da109026f84a2f9533e0b13e64 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.stories.jsx | 173d1699960f63566f1da4a7b924d7f937919613f9a9f0848333a6d811446403 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.tsx | 58a8e9062d176441db02097245b6ed4b9b7e41d215d3986740261b4d06fc800d |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.stories.jsx | 041947767f4e076c76bdca186fbda7330294f14850093fa407783efe900b0b57 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.tsx | 7d9837ae50ca3aa36b647998131de4b7d06583f75936356fdbd26759a70ee00a |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.stories.jsx | 08248c7dd6680ac4b3a020c0cb1a66934e05967648c66205e559ff3b7b57100b |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.tsx | b28267f4d663207092bff885469b946bbb1c0967e627d60a4954b20f2ce46a50 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.stories.jsx | a980e1d36d52125f8135773cdb25ec13701f4fca39f725424bd34cd4f01f251d |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.tsx | ae1788e65a162b4f082fec446b1675b2f1657bcab30516b98efa7e04f2379b6b |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.stories.jsx | 2bf9653d87c0748e9d7e3fb3b74fc74542ece20280b54c91c8fbd81a7884d8fc |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.tsx | 3b9b21a34d3dc70cf2653f1f2413b22189201881b6a34c6a05ceaba03c2f8db5 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.stories.jsx | 9c1d88018766161d40397eb9d912c4c40305d9223747ee4c708c6cb7401831c3 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.tsx | bd1b54e7d94963bd832913f42974f85d47d5e66fb15d4058f898d346400a2d6c |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.stories.jsx | 97fc35d845cd8b4069d73d7c91b3359f4231fbc9e0bcc4abca220b5bb72058c3 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.tsx | 3d3a1448ffd828b3f7825fa2435f82c1065c0c558f4c2aeecfc3e4fb7d653a41 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.stories.jsx | 1007bf554f31cafd6cf53caae561f4110104e48c0cedbd5b7ebb354638bef7f3 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.tsx | 4ef36e23cc57a7baef5f1e427804001b1da8bf3bfddaa903b6363ed5654a4ace |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.stories.jsx | a543caeca2489b5e06cf7c2e40d8355739ca1354d0a5f94e6352ed0f10e272d5 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.tsx | 97439ae989ed0210756fc9b008dd4d2d3fdd1c059f58c7c42e7d894bd44ed4ea |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.stories.jsx | 87372a6807f067e88569e6dc9f7216ec6f5f2c12fea52c563cc1febe2e9c0e6c |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.tsx | 61945f1d4134d4884ccd4007dda8da548b43c2149b98f7bceabf53679443446c |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.stories.jsx | 3d617859383d80623c10dac02fa9964babf81b145cf8cf480cddf175ad01f723 |
| artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.tsx | 8448a74edbc69013c08a832fc8fbdf15235756a2c0053b296988feb1a313922d |
| memory/decisions/0057-primary-anthropic-kit.md | 4a63f19ed3a8977ea848b96f34aa455930741efc1da72c2ee26e907000b3cdd6 |
| memory/plans/0063-tasks/K01-route-matrix.md | 8af921d16c0cc9a95c37729ec1747e2d18d31a62590282cdf2c22343b7eb54d9 |
| memory/verification/0063-B11.md | a2e300a1c870515a7714d2e0f1b5cd57afaedc23619e176da82787fe501f7914 |
| memory/verification/0063-B12.md | 4c0c550d981f121c5773bc80bb8619b838c933d3fba751af3c4f940098e64bcf |
| memory/verification/0063-K01-route-matrix.md | 384e8ec9b22a4cc959d4bf1ab10d4c7fb2d44ec4bbed79ada7920132c93d9e7a |
| memory/verification/0063-K02-foundation.md | ea91348a996cabdac76d1ccea14624a57152d53bd950975884ecc8430d104431 |
| memory/verification/0063-K03a-fields.md | d811fe8d95454d372ce463f74eaa3f8a7c7e074bb102d621013d91e112bd7221 |
| memory/verification/0063-K03b-select.md | 6ecf091c03bdee95252b70b226018a823a6bb32fd77b0b595aaa7b1e9ae40a7e |
| memory/verification/0063-K03b-type.md | 97184043ed79f173223d652039304ce1e177858771c49589c914097a34829ee6 |
| memory/verification/0063-K04a-feedback.md | 4f357db66e6ffb7ea4a746bc92b7cf3a9b9d1c9159c5c38f50c2f1e4f78426a0 |
| memory/verification/0063-K04b-navigation.md | f88254bbe61a9e7b99d9c874be606cbae4e1d97b79e82bc86dfcada22e66311c |
| memory/verification/0063-K05a-storybook.md | 47b310f603fbcaa440a424a0b5d76d1a0472763a622065955a6c6db74efe1868 |
| memory/verification/0063-K05b-storybook.md | d4035bbc502e1a1c34ae299810421e4573ff887b4230c7d01f3eadf1ed62c8ac |
| memory/verification/0063-K06-session.md | 17e32ddc74527883ad114a94186214087e0a979c9509111dee2ffc5749ed0572 |
| memory/verification/0063-K06a-shell.md | a1dc8499cceda7387907e3f46b6064ac90392e4edfa4cb58fd86c2474e0ef085 |
| memory/verification/0063-K06c-login.md | 836b8863a791821eceac4cf79a6db4687a260f0e6b30d8afe8ec9b2b0019d465 |
| memory/verification/0063-K06d-account-password.md | 55f92d62d2ac0451b4aa571ca2840b491139f24a66be881fa55675cde40118e3 |
| memory/verification/0063-K06e-access.md | 63873ab17eccbbdcca252f278234def396d856fc800c2dc359f8633dea30f8ac |
| memory/verification/0063-K06f-shared.md | a06f43fb21bb8cf6953653eceb05fb822c614b49a3c63fcd93a545bd5f1040a9 |
| memory/verification/0063-K078-home.md | f9c15ad7e7ecf71fc77e9ff8cbc7029ecb55f4464e4b5fa1a0862636b55fbd8f |
| memory/verification/0063-K07a-results.md | 84faefa367a4358ff4fae5208f5aa4814d75093184c7fc1ceb6327e2820c0649 |
| memory/verification/0063-K07b-searchbar.md | 169adb3ccd3457961d5ad6995e48d722080c518b147830c4bec9b317ebf151f7 |
| memory/verification/0063-K07c-filters.md | acf1edfd55503c305f4348778c33d6fe04267c369103ff2bf2e6857c0d4f2c2b |
| memory/verification/0063-K07d-shell.md | bc0809758d8c32c05d1dd162754b6be0ccb9227049c78e02ca621a68e56282ce |
| memory/verification/0063-K08a-practitioner-results.md | 60e0314f6f61f39a4b907564128b7dea16f06594e823f9f4fb938aa6757cf100 |
| memory/verification/0063-K08b-practitioner-search-fields.md | c5ee24b9d6888106322f13abe17affed4ffba4b15fb1dc165bad3b2c524d6c28 |
| memory/verification/0063-K08c-practitioner-filters.md | e8adea61256f41784f97019619525fc03f3e182399a2eb95a82e243ee26e1c44 |
| memory/verification/0063-K08d-practitioner-shell.md | 2dcda502f299d20670a2c4df62f60542fc110162a897a041d1de522a38404f3b |
| memory/verification/0063-K09a-public-holding.md | a4e483506e27be8255a48001025ab2046cbae7b13757a3315d7471e5366bddc6 |
| memory/verification/0063-K09b-public-location.md | b94496de68dd9fa616f19224f6c4e817b9834fd1416621f9bab712ca5178cd74 |
| memory/verification/0063-K09c-public-room.md | ac778c6bf14906f6bdc46917d183a398eeab500c234049796acb7562253c8e0f |
| memory/verification/0063-K09d-public-practitioner.md | 79e41734856d33e3176f9056036f2b918529157cdaeb374b146ff1b6374e645f |
| memory/verification/0063-K09e-public-associations-audit.md | 5e798c919ce78e85fcdf008e4ec518ab796d799b9c521b799c90f9c2aa289243 |
| memory/verification/0063-K10a-availability-shell.md | e1be02d4d97aca1bb7e99ec6818ed2d86f3b9d944a6ec7ca48b9536e6299542b |
| memory/verification/0063-K10b-availability-grid.md | e544d2032a976daffe09e70fb9347a3e975eb0bb2bf7e71a02267190e73f8ce7 |
| memory/verification/0063-K10c-calendar-navigation.md | 807948473d883de907bcd3dc0f813d42731b8dab66a172bf3b7f3269c77a397c |
| memory/verification/0063-K10d-booking-summary.md | 12d8bd66fdbf23d5dd3d98bdaf4a4af9142a0300937b58b951a16ac448fdc6e8 |
| memory/verification/0063-K10e-standalone-booking.md | bd5bebd024c97532c5540376b4da50257a7470bd52af6c5943f2e746db0faee3 |
| memory/verification/0063-K10f-public-booking.md | a1b0cd42663c0434383c95e3d25eeac5c057995c473257e376cb1010b9c5d215 |
| memory/verification/0063-K11a-booking-list.md | a05fad9d501536a662b01dcfcfe8ec1936cd26ce83e56e4d9927330061e8e665 |
| memory/verification/0063-K11b-booking-details.md | 6e129e7d51d418d0bbcfd7123f1807243e445d76296c67cbac818f77a0b30ef8 |
| memory/verification/0063-K11c-booking-stories.md | 0fbb07d6da6e770e93f8b72ecce2c8f6bfee526c00b1cc5dc0ef67aa44e216b9 |
| memory/verification/0063-K12a-holding.md | b0dd9c52e74fe91a3cd0c20d7a4f7d5fb76cc5dfd7d4970fcd5f6681bfce384f |
| memory/verification/0063-K12b-owner-navigation.md | 723aa319cbec78d29d317bbaec255ac67b7bdaab07fe470c8335acd5949bd79b |
| memory/verification/0063-K12c-holding-edit.md | f1f76f68af8c4b72f30ce7395c4be4f4167575f9700165b51397ca1b4cd6e38d |
| memory/verification/0063-K12d-location-form.md | c3f9ddfcb8fb7a1078b3ccaea4de430a8a80135d20ac63152bee7f28fe9593ac |
| memory/verification/0063-K12e-location-geography.md | c2a63e9a4a650b4dc5cee45961ec3e30e9678d2b342deb973dc28d9430feda84 |
| memory/verification/0063-K12f-contact-value.md | bd240f17de473d487b67f0db52cbb7f4983836c7259f0d031476ded9d0f50977 |
| memory/verification/0063-K12g-publication.md | 86c4af8ebaebde0c144f9512114582d590458ca426cacc3355691fd2d6b6d569 |
| memory/verification/0063-K12h-location-rooms.md | 9e6406126133d2c8f4c6b9c1080a614a51f1c32f7d42b33e5273d235f57c23e6 |
| memory/verification/0063-K12i-room-overview.md | 65082d047404a866017e2c96322405ab16824833373a58d09ed56c7323334c92 |
| memory/verification/0063-K12j-room-editor.md | 63e2b16731393c63ad1e049e1a09002b243e6bd52002a5ad337e8656ef561332 |
| memory/verification/0063-K13a-rental-terms.md | c0ea9b98e5be04688fbc6d669b41ac900d6f9357586b2c9ede2afd48867a01b0 |
| memory/verification/0063-K13b-room-schedule.md | 25dcbe7e4a72bc1020483729f055d453fd7ba28b8ab45eec40f47d848b4f0cde |
| memory/verification/0063-K13c-location-schedules.md | 6d92b4ac5a242ef979dc4a1c323c545f3caad8a1181b10e1d53b1ba014f0330f |
| memory/verification/0063-K13d-location-geography.md | 8e1754410b8f330163b9ff072a27478456595e0f8a103d59e8ac4af49c0384aa |
| memory/verification/0063-K14a-owner-calendar.md | 1b1cd3cf06e82741c6e386bcab814d91365d74f31bba64aad8a225995c47847c |
| memory/verification/0063-K14b-owner-calendar-panel.md | e160fe8feb56729611db5dea0c661a54d3abb439e6a8877e93ec58df060ecbb0 |
| memory/verification/0063-K14c-calendar-grid.md | 83c498058e80b1a40fbe5fb167a1a441f590169d145682145b4ca42cdb353620 |
| memory/verification/0063-K14d-owner-legend-contrast.md | c1b5b0192643178aa0db76c5998fb5e8193c916a98f1690b82b89ae9dfc7664b |
| memory/verification/0063-K15a-own-profile.md | a49c902cbe60e1dce51a84bb641b875b25fa3f89ed764c0d2a78cc6d20e90b68 |
| memory/verification/0063-K15b-profile-content.md | a76365c2dd7c99c4ce7defa41c4433b5a260b14efcdff144bde7a80213d65230 |
| memory/verification/0063-K15c-activities-services.md | ced5409b51a4ac0b3a2ad30d759f23ce2fcbc7d2ed53d3112facb8c954584575 |
| memory/verification/0063-K15d-practitioner-city.md | 629e4429a25906e7ce3e3c5306dcc4d84e0a3efdc588b59afc2a3a198e8d20f2 |
| memory/verification/0063-K16a-informational-view.md | cf588c4bed7a5f33bb5e5d5d12c9b0dace4d929c8c2bdc3b94b68da3d0d4b39c |
| memory/verification/0063-K16b-practitioner-calendar.md | 0ae4c7b7b39e530cfa57333ebc56ceb639bf67516ea4d04b41e956f329dab818 |
| memory/verification/0063-K16c-practitioner-schedule-editor.md | 698defec9e3bbcb045ad9517b1d11dca8a555f17fdfc9cfa888d5db112c34f3a |
| memory/verification/0063-K17a-association-views.md | 5b5889cfdc8eb24e405049f81ec795585343a2dd79b8f7e859cdee770e152e2a |
| memory/verification/0063-K17b-association-forms.md | 085b3163a7beb55259051cf3332f059d7cffed0e6a78920f9b11a4ce81e752f1 |
| memory/verification/0063-K18a-accounts-list.md | 45331a066eab17097dc58fd66b37dbba72e34c577a26d9312184f4afb454b1fe |
| memory/verification/0063-K18b-account-create.md | b9b5c9df5299694b84a0da8faac3aaded728cf1ba797a0aba7fb36e7c51325e5 |
| memory/verification/0063-K18c-account-edit.md | c043f968f80a1d01265f693c0f915ba83926e539eba31a3cee6394bac99b0004 |
| memory/verification/0063-K18d-catalogs.md | a82f09c34badd247c06177473fdb523ae91a3a91c82e9c4b73d22dc4a7abb691 |
| memory/verification/0063-K18e-account-lifecycle-shell.md | 472da2aa140f1def184c9b9540cc71e8c6325ab906596dc97a4d4a2404aff7b5 |
| memory/verification/0063-K18f-catalogs.md | 1213c79a7e85f91df711920337e75a8c64c10863132c43d79eaeea67f2f218f5 |
| memory/verification/0063-K18g-admin-practitioner-shell.md | a73419ce46292f2a9363b3a47175eab03321ac9af5f48179f6f9e3844f88cf2f |
| memory/verification/0063-K19d-additional-acceptance.md | 5354f9f67ecda98cccc983b70e8202591f523d3bff917cff7e1f76935548d0cf |

## Final accepted receipts and documentary consistency

- K19e B12:12/12 main GREEN attempt2, no JS/resource/unknown requests; coordinator accepted.
- K19b B12:12 affected composition views attempt2 and Home two-direction checks2 widths attempt3 PASS,793 source/build entries unchanged.68 B11 passing views retained at their original revision. No whole-product PASS inferred.
- Source B12 independently compared after all K19a writes:583/583 unchanged; original proposal files in snapshot unchanged. No source outside the four coordinator-owned B11→B12 wrapper delta was observed to move.
- Final evidence hashes: K19b 476c0a5a00c91f0e5b611e1196c03c18eeaf761706de6c18eaec25ec9f1acae5; K19e 93a4037967c87af75b95d0a11fca9602b195f7f47496c15aec8b407d87b62fee; K19d 5354f9f67ecda98cccc983b70e8202591f523d3bff917cff7e1f76935548d0cf. Earlier snapshot records remain a historical reading revision; final receipts supersede only their own entries.
- Documentary inspection:5 files,40 uniqueR01–R40,87 uniqueS01–S87,25 component rows; all relative file links resolve, all five files have final newline/no trailing whitespace. This is document/source integrity analysis, not a product test/gate.

Exact final inline read-only consistency command body, executed via the Make/Docker SSH wrapper above:
~~~js
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root='memory/verification/',names=['static-audit','routes','kit-stories','legacy-inventory','open-checks'];
const problems=[];
for(const name of names){const p=root+'0063-K19a-'+name+'.md',t=fs.readFileSync(p,'utf8');if(!t.endsWith('\n'))problems.push(p+':newline');if(t.split('\n').some(l=>/[ \t]+$/.test(l)))problems.push(p+':trailing whitespace');for(const m of t.matchAll(/\]\(([^)]+)\)/g)){if(/^https?:/.test(m[1])||m[1].startsWith('#'))continue;const q=path.resolve(path.dirname(p),m[1].split('#')[0]);if(!fs.existsSync(q))problems.push(p+':broken '+m[1]);}}
const routes=fs.readFileSync(root+'0063-K19a-routes.md','utf8'),kit=fs.readFileSync(root+'0063-K19a-kit-stories.md','utf8');
const r=[...routes.matchAll(/^## (R\d\d) —/gm)].map(x=>x[1]),s=[...kit.matchAll(/^\| S(\d\d) /gm)].map(x=>x[1]);
const m=JSON.parse(fs.readFileSync('.cache/plan0063/B12-source-sha256.json')),drift=Object.keys(m.files).filter(p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')!==m.files[p]);
console.log(JSON.stringify({files:5,routeEntries:r.length,uniqueRoutes:new Set(r).size,storyEntries:s.length,uniqueStories:new Set(s).size,sourceFiles:Object.keys(m.files).length,sourceDrift:drift,documentProblems:problems},null,2));
~~~

Output: files5;routeEntries40;uniqueRoutes40;storyEntries87;uniqueStories87;sourceFiles583;sourceDrift[];documentProblems[].

Remaining limitations are enumerated in open-checks. No further task, source correction, replay, delivery or parent/status update performed by this executor.
