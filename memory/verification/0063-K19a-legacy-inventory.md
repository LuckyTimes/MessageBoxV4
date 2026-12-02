# K19a — legacy inventory

Final audited source B12, digest816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea; integrity in static-audit. Classification is based on import/export/render consumers, never on a zero-grep target. Prefixes and bundled modules alone do not establish a mounted legacy UI.

## Entry/provider/global side effects

| File / symbol | Incoming chain | Classification and evidence |
|---|---|---|
| apps/web/src/app/App.tsx / ThemeProvider | main.tsx → App → ThemeProvider(warm-light-v2,cobalt) → QueryClientProvider → RouterProvider | RUNTIME COMPATIBILITY. Provider deliberately retained. All routes are descendants; this is not an unmigrated page by itself. K06/K15d computed-style evidence and final K19b composition assess actual appearance. No removal authorized. |
| apps/web/src/app/styles/global.css / voice-ui-kit styles.css | main.tsx side-effect CSS import → global.css → legacy styles.css, then tokens.css | RUNTIME GLOBAL CSS. Includes low-specificity native link/focus/input/fieldset/table fallbacks and --tt tokens. Actual cascade can affect native elements; do not label it historical-only. Shared local Anthropic styles override where defined. Retained under K06f scope; no deletion in K19a. |
| apps/web/.storybook/preview.js | Storybook global decorator imports legacy styles and production tokens | RUNTIME STORYBOOK COMPATIBILITY. TakeRoom/Anthropic/* bypasses ThemeProvider decorator; other titles receive legacy provider. CSS remains globally imported for both. App comparisons must use actual app provider, not standalone story appearance alone. |
| shared/navigation/UnsavedChangesProvider.tsx | AppLayout → registry → NavigationGuard → production Modal/Button; useBlocker/useBeforeUnload | MIGRATED RUNTIME. No legacy UI import. Dirty pathname/search guard, stay/reset and discard/proceed preserved. Native unload is source-only; K06f SPA/focus evidence does not become native unload PASS. |
| shared/ui/WorkspacePage.tsx | router → workspace pages → WorkspacePage → semantic main | MIGRATED RUNTIME. Its CSS retains .tt-heading/.tt-stack compatibility selectors for historical or remaining children. Selectors alone do not instantiate old components. content/wide/form behavior in K06f; form variant has no real route consumer and was separately SSR checked. |
| pages/account/AccountPage.module.css / .page > section.card | R39 → AccountPage section.card → PractitionerCityPanel | RUNTIME TYPOGRAPHY COMPATIBILITY. Explicit --tt font wrapper remains by K15d coordinator decision after computed evidence. Other Account headings/cards use --tr. Do not claim wrapper removed or classify visual defect from token names. Final composition/long names remains K19b's evidence scope. |

## Legacy UI direct imports and actual incoming consumers

All TS/TSX/JS direct imports of @taskstree/voice-ui-kit inside apps/web/src were enumerated. These seven legacy UI files are not mounted by the current production route elements:

| Concrete file / symbol | Incoming symbol/render chain | Classification |
|---|---|---|
| features/public-places/ui/PublicPlace.tsx / PublicPlace | features/public-places/index.ts export; PublicPlace.stories.js imports and createElement(PublicPlace). Current PublicHoldingPage/PublicLocationPage/PublicRoomPage render PublicHolding/PublicLocation/PublicRoom instead. | HISTORICAL-STORY-ONLY + compatibility barrel export. |
| features/public-places/ui/PublicPlaceDetails.tsx / PublicPlaceDetails | PublicPlace → PublicPlaceDetails; PublicPlace.stories.js component/render | HISTORICAL-STORY-ONLY. Referenced by old wrapper, not reverse-included by new production page. |
| features/public-places/ui/PublicPlaceError.tsx / PublicPlaceError | PublicPlace error branch → PublicPlaceError | HISTORICAL-STORY-ONLY reachable through old story wrapper; no current route consumer. |
| features/public-associations/ui/PublicAssociationLinks.tsx / PublicAssociationLinks | PublicAssociations.stories.js createElement; exported barrel; old PublicAssociationPage render | HISTORICAL-STORY-ONLY + compatibility export. Current PublicLocation/PublicPractitioner use their new approved-link compositions. |
| features/public-associations/ui/PublicAssociationPage.tsx / PublicAssociationPage | features/public-associations/index.ts export only; no UI consumer found | EXPORT-ONLY UI compatibility. The same-named type in model/use-public-associations.ts is a data type, not a render/import of this component. |
| features/public-associations/ui/PublicPageContent.tsx / PublicPageContent | PublicPractitionerContent.stories.js; old PublicAssociationPage → PublicPageContent | HISTORICAL-STORY-ONLY. Shared migrated descendant PublicPractitionerContent can be used by both old and new wrappers; that reverse relationship does not mount the old ancestor. |
| shared/public-city/CityRestoreStatus.tsx / CityRestoreStatus | shared/public-city/index.ts export only, no mounted or story consumer found | EXPORT-ONLY compatibility; intentionally excluded from K06f migration. No rewrite/delete warranted. |

K09e independently records the public-association chains and B07 source revision. This audit repeats current static consumer tracing only, not the old browser capture. Historical NoServicesOrSchedule/OptionalTerms and PublicAssociations stories were source-reviewed in K09e; do not relabel them freshly tested.

## Historical stories and source-only test references

The following direct legacy imports belong to historical demonstrations, not production route UI: shared/ui/ActionTypes.stories.js; UiKit.stories.js; FieldTypes.stories.js; SpecializedTypes.stories.js; FeedbackTypes.stories.js; shared/navigation/UnsavedChanges.stories.js. They render old primitives intentionally and keep CSS/provider dependencies. Their presence in current Storybook does not count as migrated 82 component exports. shared/ui/Button.spec.ts references legacy CSS for regression context; it is test-only, not an entry dependency. No tests were executed here.

## Residual CSS selectors: runtime module is not necessarily an active old selector

| CSS file | Actual incoming source / selector observation | Classification / minimum remaining scope |
|---|---|---|
| features/booking/ui/Booking.module.css | Exact import lookup found no consumer. PublicBooking imports PublicBooking.module.css, CancelBooking imports its own module; substring matches are not imports. | UNREFERENCED HISTORICAL CSS. No deletion scope. |
| features/location-search/ui/LocationSearch.module.css | LocationSearch/LocationFilters; .timeFields actually rendered, gap uses --tt-space-12. | RUNTIME compatibility spacing token in migrated layout. No visual defect established; K07c acceptance retained. If replacing token is requested, separate one-declaration scope, unnecessary to this audit. |
| features/practitioner-search/ui/PractitionerSearch.module.css | PractitionerSearch imports module, renders embedded/container/stack/notice/intro/eyebrow/heading/loading/loadingLabel. Old .filters/.searchBar/.refinements/.card/.room/.pagination/.moreFilters selectors not referenced by current TSX. | Module RUNTIME; listed --tt selectors HISTORICAL/UNUSED in current source. Do not mistake module inclusion for selector matches. |
| features/practitioner-editor/ui/ProfileEditor.module.css | Six current editor files use new editorStack/loading/content*/service*/activities selectors. Old .profileGrid/.section/.contacts selectors not referenced. | Module RUNTIME; listed legacy selectors HISTORICAL/UNUSED. |
| pages/admin-accounts/ui/AdminAccountsPage.module.css | AdminAccountsPage uses content/workspace/editor/heading/navigation; old .account/.list/.filters selectors not referenced by current TSX. | Module RUNTIME; old selectors HISTORICAL/UNUSED; real lifecycle/composition accepted K18e. |
| shared/calendar/Calendar.module.css | CalendarGrid renders viewport/grid; CalendarGrid story uses legend. calendarStyles barrel export has no current external consumer. Old --tt .panel/.navigation selectors have no render consumer. | Runtime grid CSS + EXPORT-ONLY calendarStyles compatibility. Old panel/navigation selectors not evidence of legacy owner/calendar rendering; K14c and K10c local styles own those presentations. |
| features/public-places/ui/PublicPlace.module.css | old PublicPlace/PublicPlaceDetails only | HISTORICAL-STORY-ONLY. |
| features/public-associations/ui/PublicPageContent.module.css | old PublicAssociationLinks/PublicAssociationPage/PublicPageContent only | HISTORICAL-STORY-ONLY / export-only chain. |
| shared/ui/WorkspacePage.module.css | .tt-heading/.tt-stack selectors under migrated WorkspacePage | RUNTIME compatibility selector definitions; no --tt var requirement from this file. |
| pages/account/AccountPage.module.css | actual .page > section.card | RUNTIME compatibility, see explicit account row above. |
| app/styles/global.css | entry side-effect import | RUNTIME global fallback, see entry row above. |

Selectors were compared against actual CSS imports and styles.<name> references, not only grep counts. Dynamic class construction was not inferred from names. The only bounded dynamic import in production source was AddressPicker → lazy PointMap → MapLibre (including MapLibre CSS/worker side effects); it does not import legacy UI/proposal. No production source import of artifacts/ was found. Ordinary barrel import may cause module evaluation; that does not prove a compatibility React component is mounted. Legacy global CSS/provider side effects are already accounted separately.

## Remaining action

No additional legacy TSX migration is justified by these chains. Preserve historical/export-only files and provider/reset. Runtime compatibility is explicitly disclosed, not hidden by a blanket “legacy=0”. Visual/native/backend gaps and accepted K19e semantic-main correction with historical failures retained are tracked separately in [open checks](0063-K19a-open-checks.md). No source, imports, barrels or CSS changed by this audit.
