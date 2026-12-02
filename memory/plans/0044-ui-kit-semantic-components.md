# 0044. Полное семантическое применение UI kit
- Status: Done
- Owner: владелец TakeRoom
- Created: 2026-11-03
- Authorization: «нужно сделать описание (Goal/Scope/Constraints/Done when) согласно prog, и начинай ее делать в полном обьеме если нет вопросов».
- Execution: autonomous, весь S01–S06 без промежуточных разрешений.
- Related: ADR0013/0016; plan0043 (компоновка готова, семантические типы не были закрыты).
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; пути относительно prog/.

## Goal
Завершить исходное применение TasksTree UI kit на всех39 маршрутах TakeRoom: по внешнему виду и доступной семантике различать основные/второстепенные/опасные действия, единообразно вводить/выбирать данные, видеть загрузку, ошибки, пустые результаты и состояния сущностей. Одинаковые типы элементов используют реальные компоненты установленного kit, а не только похожий CSS. Сохранить принятую компоновку Airbnb и бизнес-сценарии.

## Scope
- Весь UI: apps/web/src/features/*/ui, pages/**, app/{AppLayout,AuthRoute} и shared/{ui,calendar}. Конкретный инвентарь ниже; API/model/domain/backend/contracts не меняются.
- Существующие stories и shared/ui/UiKit.stories.js — каталог типов и состояний, использующий те же реальные компоненты, что приложение.
- При необходимости небольшие локальные компоненты полей/состояний для реально повторяющихся мест; не строить новую библиотеку поверх kit.
- memory/plans/0044-ui-kit-semantic-components.md, memory/status.md, memory/verification/ui-types-acceptance.md; .cache/ui-types/ — локальные артефакты.
- Исходная работа завершается полностью; это не только демонстрационный каталог.

## Constraints
- Только SSH taskstree-local, /bin/sh login=false; вся проектная работа и артефакты внутри подтверждённого корня. Node/pnpm/browser только Docker через make.
- Использовать неизменённый vendor kit3.0.0 / warm-light-v2/cobalt. Без новых зависимостей, конфигов, публичного API, смены темы, lockfile и миграций.
- Не менять handlers, permissions, URL state, FormData name/value, validation/step/min/max, timezone, exact money, pending/disabled и двойные подтверждения.
- Native specialized control допустим только при документированном отсутствии эквивалента kit с сохранением семантики (datetime-local с step900); оформлять экспортируемые Label/Input primitives kit и tokens, фиксировать точное место/причину в матрице. Никаких общих отговорок «native удобнее».
- Не добавлять новые продуктовые функции, медиа B009, вымышленные данные/рейтинги.
- Чужие правки (включая CityPicker) сохранять; при изменении его UI применять только добавочный diff поверх текущего содержимого. Commit/push изначально отложены; текущее отдельное разрешение на публикацию зафиксировано ниже.
- Параллельные исполнители — отдельные detached Git worktrees внутри .cache/ui-types/worktrees на local, не sandbox; без смены основной ветки/коммитов. При интеграции проверять baseline hashes.
- Новые тестовые исходники не добавлять. Использовать существующие targeted probes и браузерную проверку через make sh, артефакты сохранять.
- Сохранить работающий HTTPS tunnel/APP_ORIGIN; локальный runtime обновить после gates без перезапуска туннеля/seed.
- Лимиты lint/типов не ослаблять; максимум3 исправления одной проваленной проверки.

## Type mapping
| Назначение | Kit |
|---|---|
| Основной submit / сохранить / подтвердить | Button primary |
| Отмена ввода / назад / повтор / вспомогательное | Button secondary или ghost (с явным назначением) |
| Удалить / блокировать / отменить бронь / массовое разрушительное действие | Button danger; существующие подтверждения сохранены |
| Текст / email / password / число | Input или TextField с labels/help/error |
| Многострочный текст | TextareaField |
| Одиночный выбор | Select / RadioGroup |
| Независимый / множественный выбор | Checkbox / CheckboxGroup |
| Состояние сущности | Status с семантической severity |
| Ошибка операции / валидации | Alert; загрузка данных с retry — LoadError |
| Загрузка | Spinner с доступной подписью |
| Пустой набор | EmptyState с конкретной причиной/существующим действием |
| Нет доступа / read-only | AccessState |
| Карточка / заголовок / основной текст | Card / Heading / Text с корректной иерархией |

## Done when
1. Для всех UI-файлов есть проверенная классификация элементов; каждое Button имеет осмысленный variant. Нет обычных native textarea/select/checkbox там, где доступен эквивалент kit. Все исключения перечислены по файлам.
2. Состояния loading/error/empty/status используют соответствующий kit; обычный текст не ошибочно превращён в status. Сохранены accessible names/labels, фокус, FormData/reset и обработчики.
3. Storybook содержит категории Actions, Fields/Choices, Feedback/States, Content, Specialized с disabled/busy/error/empty примерами. Визуальная и клавиатурная проверка использует реальную реализацию kit.
4. make check и make build PASS; существующие public catalog/practitioner probes и релевантные booking/lifecycle/association/calendar/room probes PASS без ослабления assertions. Storybook build и browser smoke PASS.
5. Браузер1440×1000/1280×900:39 маршрутов по ролям, отсутствие JS-ошибок/переполнения, корректные primary/secondary/danger, поля/состояния; отдельно интерактивная проверка фильтров/выборов/валидации/сброса.
6. make demo-build/demo-up PASS; HTTPS остаётся доступным, вход всех3 ролей работает; существующие данные и карты сохранены. Final status/report содержат факты, ограничения и путь evidence.

## Milestones
S01: инвентарь/API kit/матрица (этот план), baseline.
S02: public и редакторы площадок — классификация actions/fields/feedback.
S03: администрирование/auth/профили/связи — все типы.
S04: booking/publication/schedules/calendars — все типы, опасные действия.
S05: app/pages/shared и полный Storybook по типам.
S06: независимое ревью типов, targeted functional/browser/visual gates, runtime и память.
Каждый S02–S05 разбит на пакеты по ≤10 существующих файлов ниже. При необходимости локального подкомпонента добавить в тот же пакет с записью причины. Для каждого пакета scoped ESLint через make sh; общий gate после интеграции. Не запускать общий check на промежуточном дереве.

## File batches

### public-1
- apps/web/src/features/edit-holding/ui/HoldingForm.module.css
- apps/web/src/features/edit-holding/ui/HoldingForm.stories.js
- apps/web/src/features/edit-holding/ui/HoldingForm.tsx
- apps/web/src/features/location-editor/ui/AddressPicker.stories.js
- apps/web/src/features/location-editor/ui/AddressPicker.tsx
- apps/web/src/features/location-editor/ui/LocationEditor.module.css
- apps/web/src/features/location-editor/ui/LocationEditor.tsx
- apps/web/src/features/location-editor/ui/LocationForm.stories.js
- apps/web/src/features/location-editor/ui/LocationForm.tsx
- apps/web/src/features/location-editor/ui/PointMap.tsx

### public-2
- apps/web/src/features/location-editor/ui/SavedMap.stories.js
- apps/web/src/features/location-editor/ui/SavedMap.tsx
- apps/web/src/features/location-rooms/ui/LocationRooms.tsx
- apps/web/src/features/location-rooms/ui/RoomCard.module.css
- apps/web/src/features/location-rooms/ui/RoomCard.stories.js
- apps/web/src/features/location-rooms/ui/RoomCard.tsx
- apps/web/src/features/location-search/ui/LocationFilters.tsx
- apps/web/src/features/location-search/ui/LocationResults.tsx
- apps/web/src/features/location-search/ui/LocationSearch.module.css
- apps/web/src/features/location-search/ui/LocationSearch.stories.js

### public-3
- apps/web/src/features/location-search/ui/LocationSearch.tsx
- apps/web/src/features/location-search/ui/PublicCityPicker.tsx
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js
- apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx
- apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx
- apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx
- apps/web/src/features/practitioner-search/ui/SearchFilters.tsx
- apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx
- apps/web/src/features/public-associations/ui/PublicAssociationLinks.tsx

### public-4
- apps/web/src/features/public-associations/ui/PublicAssociationPage.tsx
- apps/web/src/features/public-associations/ui/PublicAssociations.stories.js
- apps/web/src/features/public-associations/ui/PublicPageContent.module.css
- apps/web/src/features/public-associations/ui/PublicPageContent.tsx
- apps/web/src/features/public-associations/ui/PublicPractitionerContent.stories.js
- apps/web/src/features/public-associations/ui/PublicPractitionerContent.tsx
- apps/web/src/features/public-associations/ui/PublicPractitionerSchedule.tsx
- apps/web/src/features/public-places/ui/PublicPlace.module.css
- apps/web/src/features/public-places/ui/PublicPlace.stories.js
- apps/web/src/features/public-places/ui/PublicPlace.tsx

### public-5
- apps/web/src/features/public-places/ui/PublicPlaceDetails.tsx
- apps/web/src/features/public-places/ui/PublicRoomSchedule.tsx
- apps/web/src/features/public-places/ui/PublicRoomTerms.tsx
- apps/web/src/features/room-editor/ui/RoomFields.tsx
- apps/web/src/features/room-editor/ui/RoomForm.module.css
- apps/web/src/features/room-editor/ui/RoomForm.stories.js
- apps/web/src/features/room-editor/ui/RoomForm.tsx
- apps/web/src/features/room-rental-terms/ui/RentalTermsForm.module.css
- apps/web/src/features/room-rental-terms/ui/RentalTermsForm.stories.js
- apps/web/src/features/room-rental-terms/ui/RentalTermsForm.tsx

### public-6
- apps/web/src/features/view-holding/ui/HoldingDetails.stories.js
- apps/web/src/features/view-holding/ui/HoldingDetails.tsx
- apps/web/src/features/view-practitioner/ui/PractitionerDetails.module.css
- apps/web/src/features/view-practitioner/ui/PractitionerDetails.stories.js
- apps/web/src/features/view-practitioner/ui/PractitionerDetails.tsx
- apps/web/src/features/view-room/ui/RoomDetails.tsx

### private-1
- apps/web/src/features/account-lifecycle/ui/AccountLifecycle.stories.js
- apps/web/src/features/account-lifecycle/ui/AccountLifecycle.tsx
- apps/web/src/features/admin-accounts/ui/AdminAccountForms.stories.js
- apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx
- apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx
- apps/web/src/features/admin-activities/ui/ActivitiesList.tsx
- apps/web/src/features/admin-activities/ui/ActivityForm.stories.js
- apps/web/src/features/admin-activities/ui/ActivityForm.tsx
- apps/web/src/features/admin-equipment/ui/EquipmentForm.stories.js
- apps/web/src/features/admin-equipment/ui/EquipmentForm.tsx

### private-2
- apps/web/src/features/admin-equipment/ui/EquipmentList.tsx
- apps/web/src/features/admin-services/ui/ServiceActivitiesEditor.tsx
- apps/web/src/features/admin-services/ui/ServiceForm.stories.js
- apps/web/src/features/admin-services/ui/ServiceForm.tsx
- apps/web/src/features/admin-services/ui/ServicesList.tsx
- apps/web/src/features/associations/ui/AssociationActionForm.tsx
- apps/web/src/features/associations/ui/AssociationActions.tsx
- apps/web/src/features/associations/ui/AssociationDetail.tsx
- apps/web/src/features/associations/ui/AssociationDetailView.tsx
- apps/web/src/features/associations/ui/AssociationHistory.tsx

### private-3
- apps/web/src/features/associations/ui/AssociationList.tsx
- apps/web/src/features/associations/ui/AssociationLocationChoices.tsx
- apps/web/src/features/associations/ui/AssociationPagination.tsx
- apps/web/src/features/associations/ui/Associations.stories.js
- apps/web/src/features/associations/ui/SubmitAssociation.tsx
- apps/web/src/features/auth/ui/AuthForms.stories.js
- apps/web/src/features/auth/ui/ChangePasswordForm.tsx
- apps/web/src/features/auth/ui/LoginForm.tsx
- apps/web/src/features/auth/ui/LogoutButton.tsx
- apps/web/src/features/practitioner-city/ui/CityOptions.tsx

### private-4
- apps/web/src/features/practitioner-city/ui/CityPicker.stories.js
- apps/web/src/features/practitioner-city/ui/CityPicker.tsx
- apps/web/src/features/practitioner-city/ui/CitySearchFields.tsx
- apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx
- apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx
- apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx
- apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx
- apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.js
- apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx
- apps/web/src/features/practitioner-editor/ui/ServiceForm.tsx

### private-5
- apps/web/src/features/practitioner-editor/ui/ServicesEditor.tsx
- apps/web/src/features/practitioner-schedule/ui/DateExceptionsForm.tsx
- apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.tsx
- apps/web/src/features/practitioner-schedule/ui/PractitionerSchedule.stories.js
- apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx
- apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx
- apps/web/src/features/practitioner-schedule/ui/TimeIntervalsFields.tsx
- apps/web/src/features/practitioner-schedule/ui/WeeklyHoursForm.tsx

### booking-1
- apps/web/src/features/booking/ui/Booking.module.css
- apps/web/src/features/booking/ui/Booking.stories.js
- apps/web/src/features/booking/ui/BookingDetails.tsx
- apps/web/src/features/booking/ui/BookingForm.tsx
- apps/web/src/features/booking/ui/BookingInterval.tsx
- apps/web/src/features/manage-bookings/ui/BookingList.tsx
- apps/web/src/features/manage-bookings/ui/Bookings.stories.js
- apps/web/src/features/manage-bookings/ui/CancelBooking.tsx
- apps/web/src/features/manage-bookings/ui/Servicing.stories.js
- apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx

### booking-2
- apps/web/src/features/owner-calendar/ui/CalendarEventDetails.tsx
- apps/web/src/features/owner-calendar/ui/ManualBlockActions.tsx
- apps/web/src/features/owner-calendar/ui/ManualBlockFields.tsx
- apps/web/src/features/owner-calendar/ui/ManualBlockForm.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendar.stories.js
- apps/web/src/features/owner-calendar/ui/OwnerCalendar.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendarBody.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendarControls.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendarEvents.tsx
- apps/web/src/features/owner-calendar/ui/OwnerCalendarGrid.tsx

### booking-3
- apps/web/src/features/owner-calendar/ui/OwnerCalendarPanel.tsx
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.stories.js
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendar.tsx
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendarBody.tsx
- apps/web/src/features/practitioner-calendar/ui/PractitionerCalendarList.tsx
- apps/web/src/features/publication/ui/CancelFutureBookings.tsx
- apps/web/src/features/publication/ui/Publication.stories.js
- apps/web/src/features/publication/ui/PublicationControls.tsx
- apps/web/src/features/room-schedule/ui/DateExceptionsForm.tsx
- apps/web/src/features/room-schedule/ui/LocationAddressSearch.tsx

### booking-4
- apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx
- apps/web/src/features/room-schedule/ui/RoomSchedule.stories.js
- apps/web/src/features/room-schedule/ui/RoomScheduleEditor.tsx
- apps/web/src/features/room-schedule/ui/TimeIntervalsFields.tsx
- apps/web/src/features/room-schedule/ui/WeeklyHoursForm.tsx

### root-1
- apps/web/src/app/App.tsx
- apps/web/src/app/AppLayout.module.css
- apps/web/src/app/AppLayout.tsx
- apps/web/src/app/AuthRoute.tsx
- apps/web/src/app/WorkspaceNavigation.tsx
- apps/web/src/app/query-client.ts
- apps/web/src/app/router.tsx
- apps/web/src/app/styles/global.css
- apps/web/src/app/styles/tokens.css
- apps/web/src/pages/account/AccountPage.module.css

### root-2
- apps/web/src/pages/account/AccountPage.tsx
- apps/web/src/pages/account/index.ts
- apps/web/src/pages/admin-accounts/index.ts
- apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.module.css
- apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx
- apps/web/src/pages/admin-activities/index.ts
- apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx
- apps/web/src/pages/admin-equipment/index.ts
- apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx
- apps/web/src/pages/admin-practitioner/index.ts

### root-3
- apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx
- apps/web/src/pages/admin-services/index.ts
- apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx
- apps/web/src/pages/associations/AssociationsPage.tsx
- apps/web/src/pages/associations/index.ts
- apps/web/src/pages/booking-details/index.ts
- apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx
- apps/web/src/pages/booking/index.ts
- apps/web/src/pages/booking/ui/BookingPage.tsx
- apps/web/src/pages/bookings/BookingsPage.tsx

### root-4
- apps/web/src/pages/bookings/index.ts
- apps/web/src/pages/holding-edit/index.ts
- apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx
- apps/web/src/pages/holding/index.ts
- apps/web/src/pages/holding/ui/HoldingPage.tsx
- apps/web/src/pages/home/index.ts
- apps/web/src/pages/home/model/use-api-health.ts
- apps/web/src/pages/home/ui/HomePage.module.css
- apps/web/src/pages/home/ui/HomePage.tsx
- apps/web/src/pages/location-editor/index.ts

### root-5
- apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx
- apps/web/src/pages/location-schedules/index.ts
- apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx
- apps/web/src/pages/location-search/LocationSearchPage.tsx
- apps/web/src/pages/location-search/index.ts
- apps/web/src/pages/login/LoginPage.tsx
- apps/web/src/pages/login/index.ts
- apps/web/src/pages/owner-calendar/index.ts
- apps/web/src/pages/owner-calendar/ui/OwnerCalendarPage.tsx
- apps/web/src/pages/password/PasswordPage.tsx

### root-6
- apps/web/src/pages/password/index.ts
- apps/web/src/pages/practitioner-calendar/index.ts
- apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx
- apps/web/src/pages/practitioner-edit/index.ts
- apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx
- apps/web/src/pages/practitioner-schedule/index.ts
- apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx
- apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx
- apps/web/src/pages/practitioner-search/index.ts
- apps/web/src/pages/practitioner/index.ts

### root-7
- apps/web/src/pages/practitioner/ui/PractitionerPage.tsx
- apps/web/src/pages/public-holding/PublicHoldingPage.tsx
- apps/web/src/pages/public-holding/index.ts
- apps/web/src/pages/public-location/PublicLocationPage.tsx
- apps/web/src/pages/public-location/index.ts
- apps/web/src/pages/public-practitioner/PublicPractitionerPage.tsx
- apps/web/src/pages/public-practitioner/index.ts
- apps/web/src/pages/public-room/PublicRoomPage.tsx
- apps/web/src/pages/public-room/index.ts
- apps/web/src/pages/room-editor/index.ts

### root-8
- apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx
- apps/web/src/pages/room-rental-terms/index.ts
- apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx
- apps/web/src/pages/room-schedule/index.ts
- apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx
- apps/web/src/pages/room/index.ts
- apps/web/src/pages/room/ui/RoomPage.tsx
- apps/web/src/shared/api/http-client.ts
- apps/web/src/shared/api/index.ts
- apps/web/src/shared/api/location-map-url.ts

### root-9
- apps/web/src/shared/api/query-keys.ts
- apps/web/src/shared/calendar/Calendar.module.css
- apps/web/src/shared/calendar/CalendarGrid.tsx
- apps/web/src/shared/calendar/CalendarNavigation.tsx
- apps/web/src/shared/calendar/calendar-time.ts
- apps/web/src/shared/calendar/index.ts
- apps/web/src/shared/calendar/use-calendar-selection.ts
- apps/web/src/shared/ui/UiKit.stories.js
- apps/web/src/shared/ui/WorkspacePage.module.css
- apps/web/src/shared/ui/WorkspacePage.tsx

### root-10
- apps/web/src/shared/ui/index.ts

## Progress
- [x] S01
- [x] S02
- [x] S03
- [x] S04
- [x] S05
- [x] S06

## Open questions
Нет. Scope и автономное исполнение подтверждены текущим поручением.

## Acceptance scope clarification
- scripts/{association-ui,booking-cancellation,booking-servicing}-browser-cases.mjs: existing exact link locator becomes scoped to main after side navigation introduced in plan0043. Both links are correct; semantic assertions/actions remain unchanged. This is required to run the existing scenario against the accepted layout, not a weaker assertion.
- Added shared/ui/{ActionTypes,FieldTypes,FeedbackTypes,SpecializedTypes}.stories.js and owner-calendar/ui/ManualBlockFields.module.css within declared UI scope.

## API discoveries
- FieldShell есть во внутренних типах, но не экспортируется package root; deep imports запрещены. Для исключений использовать экспортируемый Label. Input kit поддерживает date/time/min/max/step/inputMode, поэтому эти типы мигрируют на реальный Input без исключения. Только datetime-local не поддерживается типами Input и сохраняется как точечное native исключение.

## Verification progress
- Integration: baseline hashes checked before copying public30/private34/booking23 files; foreign CityPicker change preserved.
- Root pages/app/calendar and 5 Storybook categories implemented. Removed obsolete WorkspacePage role-based color imitation so kit severity owns feedback styles.
- Initial make check exposed missing Status import and Label htmlFor; corrected, make check2 + build PASS.
- Frozen dependency restore after worktree pnpm auto-install: current root lockfile preserved, no dependency additions.
- Data baseline23 tables/3 maps captured before runtime update. Old M46 public-practitioner smoke timed out on a heading expectation on the pre-update runtime; persistence capture used only DB/maps/guest401, separate current route/catalog acceptance covers UI.
- CalendarGrid retains the existing react-big-calendar scheduling grid (ADR-selected specialized widget); kit has no equivalent multi-resource calendar with slots/events/timezone selection. Buttons generated inside .rbc-calendar belong to that widget; app calendar navigation/date fields use real kit. Document this separately from authored native datetime-local controls.
- Servicing acceptance: assertions that no success was emitted after stale/network failure now scope role=status to the unchanged 'Обслуживание комнаты' region. Entity statuses elsewhere legitimately use kit Status; both assert0, pending/server checks and no-retry checks remain.
- Visual inspection found adjacent inline Text nodes in practitioner cards joining activity/service text; grouped existing content with kit Stack spacing without changing data or actions.

## Handoff before retry approval (historical, superseded below)
- S01–S05 complete.115 UI paths,3 scoped existing probe locators; source manifest .cache/ui-types/final-source-paths.json.
- Final check/build/Storybook/demo gates PASS.147 accepted functional checks; Storybook24semantic +20public/2JS;39routes88checks; calendar18views; live3 test-role logins/Secure/logout and publiccard4/4 PASS.23table/3map hashes unchanged.
- S06 remains incomplete only for booking-servicing.3 runs failed for two corrected harness scopes and then concurrent API-build infrastructure; cleanup verified. No fourth run without response to the pending owner exception request (AGENTS§2).
- Source/dist/runtime stable now. If approved: run node scripts/booking-servicing-probe.mjs through make sh, with no concurrent build; record result and finish S06/report/status. Do not change accepted assertions.
- Existing HTTPS preserved. No commit/push. Full report memory/verification/ui-types-acceptance.md.
- Security incident disclosed: one tool output accidentally contained5 demo credentials; values not added to reports/source/memory, passwords unchanged. No rotation authorized by this UI task.

## Completion — 2026-11-03
- Owner approved one further booking-servicing run («да»). Existing probe executed through SSH/Docker make sh, without concurrent builds or code/assertion changes.
- Attempt4 PASS20/20, including stale/no-response behavior, permissions/concurrency, JS0 and both owned cleanups. Evidence: .cache/m32/ed1d6259-d4f5-4aec-a2b0-829cc04f956b/results.json; .cache/ui-types/functional-booking-servicing-4.log.
- S06 complete. All10 targeted probes accepted:167checks PASS; previous check/build/Storybook/routes/runtime/data results remain valid. Only memory/evidence changed during completion.
- Updated memory/status.md, memory/verification/ui-types-acceptance.md and both .cache/ui-types summaries. No remaining UI acceptance blockers/questions. No commit/push.

## Publication — 2026-11-03
- Owner authorization: «коммит github согласно prog; memory/status.md обновлён согласно prog, верно?».
- Goal: publish accepted plan0044 to GitHub main and record publication.
- Scope:115 UI paths in .cache/ui-types/final-source-paths.json,3 existing browser locator files, this plan, acceptance report, UI lessons and only related status entries.
- Constraints: preserve unrelated working changes and file modes; no credentials/runtime/generated artifacts; no force push; existing HTTPS/runtime unchanged.
- Done when: scoped diff/review and make check PASS, commit pushed to origin/main, remote SHA verified, status/report record publication.
- Publication PASS: code commit 19d8bebbcb30daa991f8ee8e1535d91abb384764 pushed to origin/main; remote SHA verified. Prior no-commit notes describe the implementation stage before this explicit request.
- Scoped122-file diff/review and repeated make check PASS;1172 foreign file hashes preserved. Publication evidence .cache/ui-types/release/.

## Dev refresh — 2026-11-03
- Authorization: «дев обнови».
- Goal: refresh the existing local dev/demo runtime using the current workspace with published UI.
- Scope: existing make demo-build/demo-up; memory/status.md, this plan, .cache/ui-types/dev-refresh-20261103T102112Z/ artifacts.
- Constraints: preserve DB/maps, .env APP_ORIGIN and running HTTPS tunnel, all unrelated working changes; no seed/migrations/source edits or commit/push.
- Done when: build/up healthy, public/3-role smoke PASS,23table/3map hashes unchanged, environment/tunnel unchanged, status recorded.
- Progress: baseline capture then build/up; source115 UI files match published HEAD.
