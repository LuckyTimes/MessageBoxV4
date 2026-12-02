# 0053 SRC-02 — field validation implementation

Status: implementation and targeted verification complete; coordinator diff and final make check acceptance pending.

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. All project commands used direct ssh taskstree-local with /bin/sh, login=false. Tooling ran through make -C prog in existing Docker.

## Result
Audited holding/location/room/profile/service/rental/schedule editors retain schema issue paths and render accessible field errors plus general status. Validation is derived again from the current draft after the first attempted submit; correcting one field keeps unrelated errors and dynamic row deletion recomputes indices. Existing schemas, money conversion, dirty/save semantics, date/time grid and arbitrary integer service minutes remain. Pre-Zod conversion errors carry explicit field paths. Root schema issues remain visible in the general status; no arbitrary mapping of network errors to fields.

## Verification
- make -C prog test F=apps/web/src/shared/ui/field-errors.spec.ts: PASS, exactly one new test, real RoomScheduleRequest empty exception date maps to exceptions.0.date. Log .cache/0053-src02/test.log.
- make -C prog sh, stdin pnpm exec eslint $(cat .cache/0053-src02/manifest.txt): PASS after scoped corrections.
- git -C prog diff --check: PASS.
- make -C prog check: two incomplete acceptance attempts. First typecheck PASS then lint found this task and concurrent SRC01 issues. Second typecheck PASS then remaining function limits and temporary harness TSX parsing plus concurrent SRC01 issue. Our findings corrected; final combined make check is assigned to coordinator after all source freezes, not falsely recorded PASS here.
- make -C prog sh, stdin node .cache/0053-src02/ui.mjs: PASS. Evidence .cache/0053-src02/ui.json.

## Browser evidence and boundary
Actual current source components loaded through existing Vite21553; in-memory props and save sentinel, no DB fixtures or authenticated route/API success claim. Cases: holding/location/profile invalid email, room/location/profile excessive name, rental minimum14, negative service price, fractional duration then valid25, both schedules empty exception date and09:01 invalid time. Removing earlier exception correctly keeps error on remaining date. Existing description remains unchanged after invalid submit. Independent rental errors survive changing another field; maximum<minimum recalculates and clears after correction. Each invalid field has aria-invalid and an existing described-by error text. General alerts remain. JS errors0, mutation network requests0, save calls0.
No successful business save, deployment or full authenticated route acceptance is claimed. Old preview remains old code. Harness entry was moved to .cache/0053-src02/fixture after browser work, so temporary TSX/JSX does not affect project lint. To repeat, copy fixture into apps/web/.cache/src02, run ui.mjs using existing Vite, then remove only those own copies.

## Changed source files
- apps/web/src/features/edit-holding/ui/HoldingForm.tsx
- apps/web/src/features/location-editor/model/use-location-form.ts
- apps/web/src/features/location-editor/ui/LocationForm.tsx
- apps/web/src/features/practitioner-editor/model/service-input.ts
- apps/web/src/features/practitioner-editor/model/use-profile-form.ts
- apps/web/src/features/practitioner-editor/model/use-profile-offerings.ts
- apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx
- apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx
- apps/web/src/features/practitioner-editor/ui/ServiceForm.tsx
- apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts
- apps/web/src/features/practitioner-schedule/ui/DateExceptionsForm.tsx
- apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx
- apps/web/src/features/practitioner-schedule/ui/TimeIntervalsFields.tsx
- apps/web/src/features/practitioner-schedule/ui/WeeklyHoursForm.tsx
- apps/web/src/features/room-editor/model/use-room-form.ts
- apps/web/src/features/room-editor/ui/RoomFields.tsx
- apps/web/src/features/room-rental-terms/model/rental-terms-draft.ts
- apps/web/src/features/room-rental-terms/model/use-rental-terms-editor.ts
- apps/web/src/features/room-rental-terms/ui/RentalTermsForm.tsx
- apps/web/src/features/room-schedule/model/use-schedule-editor.ts
- apps/web/src/features/room-schedule/ui/DateExceptionsForm.tsx
- apps/web/src/features/room-schedule/ui/RoomScheduleEditor.tsx
- apps/web/src/features/room-schedule/ui/TimeIntervalsFields.tsx
- apps/web/src/features/room-schedule/ui/WeeklyHoursForm.tsx
- apps/web/src/shared/ui/index.ts
- apps/web/src/shared/ui/field-errors.ts
- apps/web/src/shared/ui/FieldError.tsx
- apps/web/src/shared/ui/field-errors.spec.ts

## Scope preservation
No dependencies/contracts/API/DB/build/deploy/commit changes. RT01/RT02/SRC01/SRC03 implementation files untouched. Three approved manifest files needed no change: RoomForm.tsx and both schedule-draft.ts. Evidence scoped.patch contains tracked source diff; newly created helper/component/test are listed above.

## Coordinator final acceptance
2026-11-03: scoped diff and new files reviewed; final combined make -C prog check PASS, git diff --check PASS. Task accepted for source correction. Earlier pending coordinator/check notes are superseded by this entry. Runtime limitations remain as recorded. Full report: memory/verification/0053-audit0052-fixes.md. Shared demo not deployed.
