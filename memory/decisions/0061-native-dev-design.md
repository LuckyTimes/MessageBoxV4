# ADR0061 — Native dev design

- Date: 2026-11-09. Owner explicitly requests the accepted design as native dev baseline, not a Tweaks configuration.
- Supersedes ADR0060 owner-approved default-config implementation; historical Anthropic reference remains in audit artifacts.
- Forest colors live in app/styles/tokens.css, including legacy token aliases. No palette effect or localStorage required for baseline.
- VariantGallery defaults to squeeze; shared and catalog/admin pagination default to numbered pages. Component defaults work without DesignVariants provider.
- PageRail belongs to AppLayout/Shell and uses current page headings independently of PublicTweaks. TopNav and OwnerNavigation have native rail presentation.
- Editorial headings/sections and minimal forms live in AppLayout.module.css. Shared pagination contains its own number-layout styles.
- Tweaks defaults are neutral/original again; original now means native site baseline. Compare/untouched/Reset preserve native design; optional experiments still override it. v3 storage isolates previous v1/v2 experimental state without deleting it.
- No API, business-data, dependency or authentication changes. Copy config continues to export experimental controls relative to the native base.
- Verification evidence: .cache/native-design-20261109. Main acceptance runs 8 public route types at1440/390 in untouched mode (no preview wrapper/provider), checks stylesheet palette (no inline token), headings, native gallery/modal, pagination, forms and optional experiments.
