# ADR0060 — All-page 21st design variants

- Date: 2026-11-08
- Status: accepted by direct owner request.
- Supersedes ADR0058 public-only applicability; preserves original Anthropic choice ADR0057.
- Source: project-root 21st-bookmarks/descriptions.json and catalog.json, local component references. User comments determine applicable references; rejected/noisy alternatives are excluded.
- Decision: 12 independently selectable groups, 51 adaptations plus original for each; gallery, cards, tables, navigation, forms, search, sections, calendar, controls, feedback, pagination, footer. Metadata preserves source IDs/links, including one local-only reference without URL.
- Runtime: app owns validated preferences and CSS Modules. Shared DesignVariants context supplies primitive selections to actual galleries and pagination without feature-to-feature imports. Stable data attributes scope styles to the preview; settings controls are separate.
- Persistence: existing browser-only v1 key, schema defaults migrate old settings. Compare uses original values temporarily; Reset removes saved values; untouched window bypasses preview/provider for its lifetime.
- Interaction: galleries retain real photo modals, thumbnails/next/previous are functional; numbered pagination uses real offsets. Navigation rail reads current visible headings. Shared calendar presentation keeps existing date/event/slot behavior.
- Scope: applies to compatible blocks wherever rendered, including private pages. This is adaptation to existing TakeRoom UI/data, not import of every source implementation or a pixel-identical reproduction of 21st demos.
- No dependencies, API/business rules, DB fixtures or uploads added. PDF viewers, file trees/uploads, social/chat and other absent product capabilities remain outside this presentation task.
- Verification: memory/verification/tweaks-21st-2026-11-08.md.

## Owner-approved standard — 2026-11-08

Owner supplied a full schemaVersion1 export and explicitly requested applying it as dev standard. Default settings now use forest/squeeze/rail/minimal/editorial/numbers; all other values match the supplied export. Original defaults remain separate for Compare/untouched. Reset restores the approved standard. Browser preferences use v2 so old experimental v1 values cannot override this rollout; v1 data is retained, not deleted. Newly saved v2 preferences still override the standard per browser.
