# Plan0046 M5b — full practitioner editor protection

Verified host: vladimir-CompName; SSH cwd: /home/vladimir/Documents/TakeRoom.
Worktree: prog/.cache/ui-modernization/worktrees/m5b-full, baseline92d15ea.
All project commands use direct SSH and /bin/sh login=false; runtime checks use existing Docker through make.
No business policy, dependencies, production runtime or database changed.

## Profile content

Manifest3: practitioner-editor/model/use-profile-form.ts, ui/ProfileEditors.stories.js, this report.
Existing draft registers with central guard. Only successful existing save clears the patch and synchronously marks clean; failed/invalid submissions preserve input and registration.
Stories explicitly provide data router and UnsavedChangesProvider.

Verification: make check PASS; own Storybook build PASS; actual ProfileForm Chromium success/failure scenarios PASS.
Checked dirty navigation, stay retaining input, discard navigation, beforeunload prevention while dirty, no prevention after successful save. pageErrors0.
Artifacts relative to worktree: .cache/ui-modernization/m5b-full/profile-{check.log,storybook.log,probe.mjs,browser-results.json}.

Exact Docker prefix: make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m5b-full tools".
Run check; sh with pnpm --filter @app/web run storybook:build; sh with node .cache/ui-modernization/m5b-full/profile-probe.mjs.
Environment-only pnpm lock/workspace overlays are excluded from commits.

## Service offerings

Manifest3: practitioner-editor/model/use-profile-offerings.ts, ProfileEditors.stories.js, report.
A baseline of the actual service form draft controls its registration. Success updates the baseline (and clears add-form values); false save result or invalid input retains draft and guard.
Activities remain immediate persisted toggles and unchanged. Service25/50-minute terms are independent of rental duration and activities.

Verification: make check and own Storybook build PASS; services-probe.mjs Chromium4 scenarios PASS: existing25→50 success/failure, two simultaneous profile+service drafts (saving one does not clear the other), successful new25-minute offering clears add form. beforeunload, stay/discard and pageErrors0 verified.
Evidence: services-{check.log,storybook.log,probe.mjs,browser-results.json} in the same artifact directory.
First lint caught53-line hook; shared change-handler closure extracted inside the same file, final gate PASS without lint suppression.

## Informational practitioner schedule

Manifest3: practitioner-schedule/model/use-schedule-editor.ts, ui/PractitionerSchedule.stories.js, report.
The existing draft is compared with its saved baseline. Weekly hours and date exceptions register together; actual successful save updates both from the server result and marks clean. Failed validation/save keeps draft and warning.
Schedule semantics remain informational and separate from room rental; timezone and quarter-hour validation unchanged.
Verification: make check, Storybook build, schedule-probe.mjs Chromium3 cases PASS (weekly successful/failed save and date exception save), native unload/stay/discard/retained values, pageErrors0.
Evidence: schedule-{check.log,storybook.log,probe.mjs,browser-results.json}.

## City selection and raw search draft

Coordinator approved an additional4-file package because the city editor has a separate save:
practitioner-city/ui/CityPicker.tsx, PractitionerCityPanel.tsx, CityPicker.stories.js, report.
CityPicker reports raw query edits through an optional callback; existing consumers remain unchanged.
Panel registers raw text or selected city. Successful existing city mutation clears selection/raw text,
resets the picker and synchronously marks clean. Failed save keeps selection/token/text for retry.
Clearing unselected raw text restores clean state. No tokens are persisted or logged.

Main's pre-existing CityPicker onSearch wrapper (clear selected city before search) was inspected
and deliberately excluded from this commit; coordinator preserves it during integration.
Story uses the actual PractitionerCityPanel/query hooks/http client with a browser-controlled HTTP
boundary for deterministic503 and success responses. This verifies UI guard/save behavior, not
a new Geoapify/provider acceptance claim.

Verification: make check and own Storybook build PASS; city-probe.mjs Chromium3 cases PASS:
unselected text/stay/clear; selected city successful save;503 preserves text/selection followed by
retry without re-entry. Exact same token payload,3 total saves, beforeunload state, pageErrors0.
Evidence: city-{check.log,storybook.log,probe.mjs,browser-results.json}.

## Completion

M5b full scope complete: profile content, service offerings, informational weekly/date schedule,
and city draft guard, with existing shared readiness UI/routes preserved. Four independent
packages have separate make check/Storybook/browser gates and commits.12 browser cases PASS
(2 profile,4 service/aggregate,3 schedule,3 city). Activities are immediate persisted operations;
media remains B009 outside the approved scope. No business policy, API contract or DB change.
Native beforeunload cancellation was verified through dispatched browser events here; the shared
foundation's prior real native dialog/Back acceptance remains documented in M5a.
