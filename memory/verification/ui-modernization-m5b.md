# Plan0046 M5b — practitioner editor presentation

- Date: 2026-11-03. Host: vladimir-CompName; SSH cwd: /home/vladimir/Documents/TakeRoom.
- Worktree: prog/.cache/ui-modernization/worktrees/m5b; branch feat/ui0046-m5b.
- Coordinator authorized three sequential scoped subpackages with individual commits.
- UI only: hooks, payloads, validation, save lifecycle, permissions and service durations unchanged.
- Public publication controls are owned by M5a; no publication changes here.

## Profile subpackage

Manifest: ProfileForm.tsx, ContactsFields.tsx, new ProfileEditor.module.css (all under apps/web/src/features/practitioner-editor/ui/), this report.
Content and public contacts now have distinct adjacent sections on wide screens and stack on narrow screens. Existing ProfileEditor loading/error/success/read-only states were already explicit and remain unchanged.

Verification:
- make check with worktree RUN override: contracts/API/web typecheck and ESLint PASS.
- Isolated Storybook build PASS.
- Docker browser runner .cache/ui-modernization/m5b/browser.mjs profile: four actual component stories (content/pending/read-only/empty),1440/1280/640px and CSS200%, overflow0 and pageErrors0. Existing disabled controls, name validation and retained input, keyboard focus checked.
- Screenshot profile-content-1280.png visually inspected; error and action remain reachable.
- git diff --check PASS.

All tools ran through SSH and Docker make. Exact common commands:
```sh
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m5b tools" check
make -C prog RUN="docker compose run --rm -e PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN=false -w /workspace/.cache/ui-modernization/worktrees/m5b tools" sh
# Docker shell:
pnpm --filter @app/web run storybook:build
node .cache/ui-modernization/m5b/browser.mjs profile
```

Evidence within worktree: .cache/ui-modernization/m5b/ (check/build logs, browser runner/results and screenshots).
Dependency links/current main lock+workspace overlays are environment-only and excluded from commits. No installation, DB mutation, runtime restart or push.
CSS zoom and narrow viewport checks are not a native browser-zoom claim. Stories verify presentation, not live authentication or persistence. No new unsaved-navigation guard/readiness API implemented; original full-plan behavior is not claimed.

## Services subpackage

Manifest: ActivitiesEditor.tsx, ServicesEditor.tsx, ProfileEditor.module.css and this report.
Selected services now have a clear card boundary; activity choices wrap with consistent spacing. Existing ServiceForm labels, optional price/duration, errors and destructive action names were adequate and unchanged.

Verification: make check PASS; isolated Storybook build PASS; browser.mjs services PASS for services, optional terms, hidden service, activities at1440/1280/640 and CSS200%, overflow0/pageErrors0. The actual duration input retained25 and accepted50 unchanged; activities remain independently selected. Screenshot services-services-1280.png visually inspected. git diff --check PASS.
Evidence: services-check.log, services-build.log, services-browser.json and services-*.png in the same evidence directory. No API/data mutations.

## Informational schedule subpackage

Manifest: WeeklyHoursForm.tsx, DateExceptionsForm.tsx, TimeIntervalsFields.tsx, new PractitionerSchedule.module.css (under practitioner-schedule/ui/), this report.
Weekday fieldsets use a responsive grid; interval rows and dated exceptions have readable boundaries. PractitionerScheduleEditor and InformationalSchedule already explain city time, overnight handling and the difference from bookable availability; their existing state/error/submit logic and informational text remain unchanged.

Verification: make check PASS; isolated Storybook build PASS; browser.mjs schedule PASS for filled, empty, pending, save-failure, midnight at1440/1280/640 and CSS200%, overflow0/pageErrors0. Checked original09:00 values, midnight00:00 on adjacent days, pending disabled save and rejected save retaining10:00 input. Screenshot schedule-filled-1280.png visually inspected. git diff --check PASS.
Evidence: schedule-check.log, schedule-build.log, schedule-browser.json and schedule-*.png. No API/data mutations.

## Outcome
All three authorized UI subpackages complete. Existing ProfileEditor/ServiceForm/InformationalSchedule/PractitionerScheduleView state and data logic were preserved. New dirty navigation protection and expanded readiness remain outside the owner's UI-only scope. Publication ownership stayed with M5a.
