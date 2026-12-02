# 0053. Shared protection for unsaved editor input

Status: Accepted by coordinator under the owner's explicit full UI/API authorization, 2026-11-03.
Related: original Plan0046 A25/UI-09 and full-execution supplement. Business save and validation rules stay unchanged.

## Context

Several editor pages mount multiple independent forms. Existing drafts survive failed saves, but most editors do not guard router navigation or browser unload.
Adding one useBlocker per form risks competing blockers and inconsistent discard behavior.
TakeRoom already uses createBrowserRouter. The installed react-router exports useBlocker and useBeforeUnload; no dependency/router replacement is required.

## Decision

Add a small shared/navigation slice with UnsavedChangesProvider, a registration context/hook and public index.
Mount one provider inside the data-router shell around its Outlet, so it owns one useBlocker and one beforeunload handler.
Each mounted form registers a stable identity and dirty value; registrations are removed when the form unmounts.
Aggregate dirty is true if any registered form differs from its last successful-save baseline.
For each attempted internal navigation, show an accessible stay/discard confirmation naming possible data loss.
Stay resets only the router blocker and preserves every draft. Discard proceeds to the attempted destination and lets normal unmount discard local drafts; it never sends a mutation.
Native reload/tab-close uses standard beforeunload behavior; custom browser text is not promised.

The provider must not silently disappear in production. A missing provider is a clear integration error.
Standalone Storybook/probe forms use an explicit minimal data-router/provider decorator; production code does not branch on a hidden test flag.
Actual coverage includes all routes hosting targeted editors, including pages with multiple forms.

Forms derive or maintain dirty from actual editable fields and last successfully saved snapshots.
Failed validation, server errors, network errors and background refetch do not clear dirty or overwrite input.
Successful save updates the baseline to the returned accepted values and clears dirty only for that form.
Existing successful navigation after save must not be accidentally blocked by stale registration; verify the save→navigate ordering.
No autosave, new persistence, localStorage drafts, data model changes, extra mutation, or modification of payload/permission rules.

## Consequences and verification

The shared layer knows no feature/domain-specific fields and never calls APIs. Forms keep their existing save/validation code.
Each form integration is a small independent package; stories receive an explicit decorator rather than silently bypassing the guard.
Verify: edit→internal navigation→stay; edit→discard; reload native prompt; failed save retains draft/guard; successful save clears it; two forms remain guarded until both are clean; browser Back/Forward and keyboard focus.
Beforeunload prompts require actual user activation and are browser-controlled; report any platform limitation honestly.
Migrations, new dependencies and configuration changes are unnecessary.
