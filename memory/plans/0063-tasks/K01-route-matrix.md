# K01 — Матрица маршрутов и миграции Anthropic

Дата: 2026-11-05. Status: prepared; не внедрение и не браузерная приёмка. Host: vladimir-CompName, cwd: /home/vladimir/Documents/TakeRoom. Пути исходников относительно prog.

## Полнота и источник полномочий

40 актуальных route patterns, 40 уникальных записей routes.json, 40 совпадений. Missing production→design: нет; extra design→production: нет. routes.js сверяется отдельно по patterns (видимые title могут отличаться). UUID в mock — только примеры, не проверенные записи API. Роли ниже получены из AuthRoute, а не demo-role. JSX router прочитан целиком: 6 публичных каталогов/страниц, 3 общих /, /login, *, 31 защищённый маршрут; wrapper AppLayout не добавляет URL.

Источники: [router.tsx](../../../apps/web/src/app/router.tsx), [AuthRoute.tsx](../../../apps/web/src/app/AuthRoute.tsx), [AppLayout.tsx](../../../apps/web/src/app/AppLayout.tsx), [NotFoundPage.tsx](../../../apps/web/src/app/NotFoundPage.tsx), [routes.json](../../../artifacts/design-round4-2026-11-04/anthropic/routes.json), [routes.js](../../../artifacts/design-round4-2026-11-04/anthropic/routes.js), [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js), [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js), [controls.js](../../../artifacts/design-round4-2026-11-04/anthropic/controls.js), [design-plan.md](../../../artifacts/design-round4-2026-11-04/anthropic/design-plan.md), [feedback-coverage.md](../../../artifacts/design-round4-2026-11-04/anthropic/feedback-coverage.md), [skill-effect.md](../../../artifacts/design-round4-2026-11-04/anthropic/skill-effect.md), [index.ts](../../../artifacts/anthropic-ui-kit-2026-11-05/src/index.ts).

## Общий guard и состояния

Public routes доступны guest и вошедшим ролям, но действия и данные ограничивает API. Для каждого AuthRoute: pending session → ожидание, session 403 или неверная роль → «Доступ запрещён», transient error → Повторить/refetch, отсутствие session → /login с returnTo, включая query. UI не заменяет серверное владение объектом. Список ролей без roles prop означает любой авторизованный account, а не любой пользователь.

N normal; L loading; E empty/no results; X error; R retry; V field/summary validation; S saving; D disabled; P permission/unavailable; F keyboard, labels, focus/return, route anchor; U unsaved-navigation guard; B booking conflict/price changed/reconfirmation. Это обязательный каталог состояний для переноса, не утверждение, что каждое состояние уже показано mock. Где source не имеет полного состояния, это gap для соответствующего пакета.

## Матрица route → design → kit → scenario

### R01 — `/public/locations`

- Page: LocationSearchPage — [LocationSearchPage.tsx](../../../apps/web/src/pages/location-search/LocationSearchPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role practitioner не расширяет права.
- Anthropic: `catalog() / round4.catalog(false)` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/locations`.
- Kit: [SearchBar](#kit-searchbar), [FilterDialog](#kit-filterdialog), [SpaceCard](#kit-spacecard), [Pagination](#kit-pagination) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/location-search, #features/auth. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [search-params.ts](../../../apps/web/src/features/location-search/model/search-params.ts), [use-location-search.ts](../../../apps/web/src/features/location-search/model/use-location-search.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [search.ts](../../../apps/web/src/features/location-search/api/search.ts), [use-city-search.ts](../../../apps/web/src/features/location-search/model/use-city-search.ts).
- Правила: [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [CAT-02](../../project.md#cat-02), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [BKG-03](../../project.md#bkg-03), [SRV-01](../../project.md#srv-01), [SRCH-04](../../project.md#srch-04). Acceptance: A03, A09, A17, A18, A32.
- Состояния: N/L/E/X/R/V/D/P/F; submit поиска сохраняет URL, S только pending запроса, U не нужен для фильтров.
- Перенос: K07; Сохранить URL/город/возврат; цена аренды только practitioner. Основа K02–K05; зависимости пакета — parent plan0063.

### R02 — `/public/holdings/:id`

- Page: PublicHoldingPage — [PublicHoldingPage.tsx](../../../apps/web/src/pages/public-holding/PublicHoldingPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `publicPlace('holding')` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/holdings/6b775312-fab1-465e-8798-b773a440cd60`.
- Kit: [LocationGroup](#kit-locationgroup), [SpaceCard](#kit-spacecard) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/public-places. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-public-place.ts](../../../apps/web/src/features/public-places/model/use-public-place.ts), [public-places.ts](../../../apps/web/src/features/public-places/api/public-places.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07). Acceptance: A02, A04, A05.
- Состояния: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Перенос: K09; Холдинг ведёт на локации; комнаты не подменяют уровень локаций. Основа K02–K05; зависимости пакета — parent plan0063.

### R03 — `/public/rooms/:id`

- Page: PublicRoomPage — [PublicRoomPage.tsx](../../../apps/web/src/pages/public-room/PublicRoomPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `publicPlace('room')` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/rooms/7abaa6dd-a026-4c87-8a72-71b0c489dc7d`.
- Kit: [TimeSlots](#kit-timeslots), [AvailabilityCalendar](#kit-availabilitycalendar), [BookingSummary](#kit-bookingsummary) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/public-availability, #features/public-places, #features/booking. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-public-availability.ts](../../../apps/web/src/features/public-availability/model/use-public-availability.ts), [public-availability.ts](../../../apps/web/src/features/public-availability/api/public-availability.ts), [use-booking.ts](../../../apps/web/src/features/booking/model/use-booking.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-availability-context.ts](../../../apps/web/src/features/public-availability/model/use-availability-context.ts), [use-public-place.ts](../../../apps/web/src/features/public-places/model/use-public-place.ts), [public-places.ts](../../../apps/web/src/features/public-places/api/public-places.ts), [booking-display.ts](../../../apps/web/src/features/booking/model/booking-display.ts), [booking.ts](../../../apps/web/src/features/booking/api/booking.ts), [booking-actions.ts](../../../apps/web/src/features/booking/model/booking-actions.ts), [use-public-booking.ts](../../../apps/web/src/features/booking/model/use-public-booking.ts), [reveal-selection.ts](../../../apps/web/src/features/public-availability/model/reveal-selection.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [SCH-02](../../project.md#sch-02), [BKG-01](../../project.md#bkg-01), [RENT-03](../../project.md#rent-03), [SCH-01](../../project.md#sch-01), [RENT-01](../../project.md#rent-01), [BKG-03](../../project.md#bkg-03), [RENT-02](../../project.md#rent-02), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [SRV-01](../../project.md#srv-01), [BKG-05](../../project.md#bkg-05), [SRCH-04](../../project.md#srch-04). Acceptance: A02, A04, A05, A12, A13, A14, A15, A16, A17, A18, A22, A32.
- Состояния: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Перенос: K09,K10; Слоты прежде контента, переход на подтверждение; не резервировать выбором. Основа K02–K05; зависимости пакета — parent plan0063.

### R04 — `/public/practitioners`

- Page: PractitionerSearchPage — [PractitionerSearchPage.tsx](../../../apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `catalog(true) / round4.catalog(true)` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/practitioners`.
- Kit: [SearchBar](#kit-searchbar), [FilterDialog](#kit-filterdialog), [SpecialistCard](#kit-specialistcard), [Pagination](#kit-pagination) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/practitioner-search. Прослеженные model/API исходники: [search-params.ts](../../../apps/web/src/features/practitioner-search/model/search-params.ts), [use-practitioner-search.ts](../../../apps/web/src/features/practitioner-search/model/use-practitioner-search.ts), [search.ts](../../../apps/web/src/features/practitioner-search/api/search.ts), [use-public-city-search.ts](../../../apps/web/src/features/practitioner-search/model/use-public-city-search.ts).
- Правила: [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [CAT-02](../../project.md#cat-02), [PRF-02](../../project.md#prf-02), [PRF-03](../../project.md#prf-03), [SRCH-04](../../project.md#srch-04), [SRCH-05](../../project.md#srch-05), [SCH-03](../../project.md#sch-03), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03). Acceptance: A03, A08, A30, A31, A32.
- Состояния: N/L/E/X/R/V/D/P/F; submit поиска сохраняет URL, S только pending запроса, U не нужен для фильтров.
- Перенос: K08; Услуги и деятельности независимы; partial overlap не свободные записи к мастеру. Основа K02–K05; зависимости пакета — parent plan0063.

### R05 — `/public/locations/:id`

- Page: PublicLocationPage — [PublicLocationPage.tsx](../../../apps/web/src/pages/public-location/PublicLocationPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `publicPlace('location')` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/locations/d329e161-ef27-46f0-b06e-df023969218e`.
- Kit: [SpaceCard](#kit-spacecard), [SpecialistCard](#kit-specialistcard), [AvailabilityCalendar](#kit-availabilitycalendar), [BookingSummary](#kit-bookingsummary) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/public-availability, #features/public-places, #features/public-associations, #features/booking. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-public-availability.ts](../../../apps/web/src/features/public-availability/model/use-public-availability.ts), [public-availability.ts](../../../apps/web/src/features/public-availability/api/public-availability.ts), [use-booking.ts](../../../apps/web/src/features/booking/model/use-booking.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-availability-context.ts](../../../apps/web/src/features/public-availability/model/use-availability-context.ts), [use-public-place.ts](../../../apps/web/src/features/public-places/model/use-public-place.ts), [public-places.ts](../../../apps/web/src/features/public-places/api/public-places.ts), [use-public-associations.ts](../../../apps/web/src/features/public-associations/model/use-public-associations.ts), [booking-display.ts](../../../apps/web/src/features/booking/model/booking-display.ts), [booking.ts](../../../apps/web/src/features/booking/api/booking.ts), [booking-actions.ts](../../../apps/web/src/features/booking/model/booking-actions.ts), [use-public-booking.ts](../../../apps/web/src/features/booking/model/use-public-booking.ts), [reveal-selection.ts](../../../apps/web/src/features/public-availability/model/reveal-selection.ts), [public-associations.ts](../../../apps/web/src/features/public-associations/api/public-associations.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [BKG-03](../../project.md#bkg-03), [SRV-01](../../project.md#srv-01), [ASC-01](../../project.md#asc-01), [ASC-02](../../project.md#asc-02), [ASC-03](../../project.md#asc-03), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [SRCH-04](../../project.md#srch-04). Acceptance: A02, A03, A04, A05, A18, A28, A29, A32.
- Состояния: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Перенос: K09; Статическая карта; контакты наследуются; связи и наличие времени приходят из API. Основа K02–K05; зависимости пакета — parent plan0063.

### R06 — `/public/practitioners/:id`

- Page: PublicPractitionerPage — [PublicPractitionerPage.tsx](../../../apps/web/src/pages/public-practitioner/PublicPractitionerPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `publicMaster()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/public/practitioners/5a431fc5-5937-4d38-a634-1835a53c7c77`.
- Kit: [SpecialistCard](#kit-specialistcard), [LocationGroup](#kit-locationgroup) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/public-associations. Прослеженные model/API исходники: [use-public-associations.ts](../../../apps/web/src/features/public-associations/model/use-public-associations.ts), [public-associations.ts](../../../apps/web/src/features/public-associations/api/public-associations.ts).
- Правила: [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-03](../../project.md#vis-03), [CAT-02](../../project.md#cat-02), [PRF-02](../../project.md#prf-02), [PRF-03](../../project.md#prf-03), [BKG-01](../../project.md#bkg-01), [ASC-01](../../project.md#asc-01), [ASC-02](../../project.md#asc-02), [ASC-03](../../project.md#asc-03), [SRCH-05](../../project.md#srch-05), [SCH-03](../../project.md#sch-03), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [SRCH-04](../../project.md#srch-04). Acceptance: A03, A05, A08, A10, A28, A29, A31, A32.
- Состояния: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Перенос: K09; Информационные часы, услуги и публичные контакты; не клиентский booking. Основа K02–K05; зависимости пакета — parent plan0063.

### R07 — `/associations`

- Page: AssociationsPage — [AssociationsPage.tsx](../../../apps/web/src/pages/associations/AssociationsPage.tsx).
- Доступ: owner, practitioner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `associations() / associationDetail()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/associations`.
- Kit: [Badge](#kit-badge), [Modal](#kit-modal), [TextField](#kit-textfield), [Pagination](#kit-pagination) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/associations. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-associations.ts](../../../apps/web/src/features/associations/model/use-associations.ts), [labels.ts](../../../apps/web/src/features/associations/model/labels.ts), [associations.ts](../../../apps/web/src/features/associations/api/associations.ts).
- Правила: [ACC-03](../../project.md#acc-03), [VIS-03](../../project.md#vis-03), [ASC-01](../../project.md#asc-01), [ASC-02](../../project.md#asc-02), [ASC-03](../../project.md#asc-03). Acceptance: A07, A28, A29.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K17; История, обязательные причины и доступность переходов; детали :id сохраняются. Основа K02–K05; зависимости пакета — parent plan0063.

### R08 — `/associations/:id`

- Page: AssociationsPage — [AssociationsPage.tsx](../../../apps/web/src/pages/associations/AssociationsPage.tsx).
- Доступ: owner, practitioner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `associations() / associationDetail()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/associations/0c74592c-50fb-4a8e-b36e-2e8c00bc99d3`.
- Kit: [Badge](#kit-badge), [Modal](#kit-modal), [TextField](#kit-textfield), [Pagination](#kit-pagination) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/associations. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-associations.ts](../../../apps/web/src/features/associations/model/use-associations.ts), [labels.ts](../../../apps/web/src/features/associations/model/labels.ts), [associations.ts](../../../apps/web/src/features/associations/api/associations.ts).
- Правила: [ACC-03](../../project.md#acc-03), [VIS-03](../../project.md#vis-03), [ASC-01](../../project.md#asc-01), [ASC-02](../../project.md#asc-02), [ASC-03](../../project.md#asc-03). Acceptance: A07, A28, A29.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K17; История, обязательные причины и доступность переходов; детали :id сохраняются. Основа K02–K05; зависимости пакета — parent plan0063.

### R09 — `/account/calendar`

- Page: PractitionerCalendarPage — [PractitionerCalendarPage.tsx](../../../apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx).
- Доступ: practitioner; AuthRoute, общий guard выше. Demo-role practitioner не расширяет права.
- Anthropic: `calendarPage()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/calendar`.
- Kit: [SegmentedControl](#kit-segmentedcontrol), [IconButton](#kit-iconbutton), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/practitioner-calendar. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-practitioner-calendar.ts](../../../apps/web/src/features/practitioner-calendar/model/use-practitioner-calendar.ts), [calendar.ts](../../../apps/web/src/features/practitioner-calendar/api/calendar.ts).
- Правила: [SCH-02](../../project.md#sch-02), [BKG-01](../../project.md#bkg-01), [RENT-03](../../project.md#rent-03), [BKG-03](../../project.md#bkg-03), [SRV-01](../../project.md#srv-01), [BKG-02](../../project.md#bkg-02), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05), [SCH-06](../../project.md#sch-06), [BKG-07](../../project.md#bkg-07). Acceptance: A12, A18, A20, A26, A27.
- Состояния: N/L/E/X/R/V/S/D/P/F/U; selected interval, view/range, timezone, busy anonymization, expired action.
- Перенос: K16; Сохранить React Big Calendar и Luxon explicit zone, combined/room режимы. Основа K02–K05; зависимости пакета — parent plan0063.

### R10 — `/rooms/:id/calendar`

- Page: PractitionerCalendarPage — [PractitionerCalendarPage.tsx](../../../apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx).
- Доступ: practitioner; AuthRoute, общий guard выше. Demo-role practitioner не расширяет права.
- Anthropic: `calendarPage()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/calendar`.
- Kit: [SegmentedControl](#kit-segmentedcontrol), [IconButton](#kit-iconbutton), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/practitioner-calendar. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-practitioner-calendar.ts](../../../apps/web/src/features/practitioner-calendar/model/use-practitioner-calendar.ts), [calendar.ts](../../../apps/web/src/features/practitioner-calendar/api/calendar.ts).
- Правила: [SCH-02](../../project.md#sch-02), [BKG-01](../../project.md#bkg-01), [RENT-03](../../project.md#rent-03), [BKG-03](../../project.md#bkg-03), [SRV-01](../../project.md#srv-01), [BKG-02](../../project.md#bkg-02), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05), [SCH-06](../../project.md#sch-06), [BKG-07](../../project.md#bkg-07). Acceptance: A12, A18, A20, A26, A27.
- Состояния: N/L/E/X/R/V/S/D/P/F/U; selected interval, view/range, timezone, busy anonymization, expired action.
- Перенос: K16; Сохранить React Big Calendar и Luxon explicit zone, combined/room режимы. Основа K02–K05; зависимости пакета — parent plan0063.

### R11 — `/locations/:id/calendar`

- Page: OwnerCalendarPage — [OwnerCalendarPage.tsx](../../../apps/web/src/pages/owner-calendar/ui/OwnerCalendarPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `calendarPage()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/859d88b2-ad29-4b4c-943b-66151317e12f/calendar`.
- Kit: [SegmentedControl](#kit-segmentedcontrol), [IconButton](#kit-iconbutton), [Modal](#kit-modal), [TextField](#kit-textfield), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/owner-calendar. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-owner-calendar.ts](../../../apps/web/src/features/owner-calendar/model/use-owner-calendar.ts), [owner-calendar.ts](../../../apps/web/src/features/owner-calendar/api/owner-calendar.ts), [use-calendar-actions.ts](../../../apps/web/src/features/owner-calendar/model/use-calendar-actions.ts), [use-block-form.ts](../../../apps/web/src/features/owner-calendar/model/use-block-form.ts).
- Правила: [SRV-01](../../project.md#srv-01), [BKG-06](../../project.md#bkg-06), [BLK-01](../../project.md#blk-01), [BLK-02](../../project.md#blk-02), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05), [SCH-06](../../project.md#sch-06), [BKG-07](../../project.md#bkg-07). Acceptance: A19, A24, A25, A26, A27.
- Состояния: N/L/E/X/R/V/S/D/P/F/U; selected interval, view/range, timezone, busy anonymization, expired action.
- Перенос: K14; Комнаты колонками; блокировки одной комнаты; servicing и private comments. Основа K02–K05; зависимости пакета — parent plan0063.

### R12 — `/bookings`

- Page: BookingsPage — [BookingsPage.tsx](../../../apps/web/src/pages/bookings/BookingsPage.tsx).
- Доступ: owner, practitioner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `bookingList()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/bookings`.
- Kit: [BookingTable](#kit-bookingtable), [Pagination](#kit-pagination), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/manage-bookings. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-servicing.ts](../../../apps/web/src/features/manage-bookings/model/use-servicing.ts), [booking-state.ts](../../../apps/web/src/features/manage-bookings/model/booking-state.ts), [use-booking-clock.ts](../../../apps/web/src/features/manage-bookings/model/use-booking-clock.ts), [use-bookings.ts](../../../apps/web/src/features/manage-bookings/model/use-bookings.ts), [servicing.ts](../../../apps/web/src/features/manage-bookings/api/servicing.ts), [bookings.ts](../../../apps/web/src/features/manage-bookings/api/bookings.ts).
- Правила: [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [BKG-08](../../project.md#bkg-08), [ACC-03](../../project.md#acc-03), [BKG-06](../../project.md#bkg-06). Acceptance: A04, A06, A07, A23, A33.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K11; Ролевой список, статусы и переходы на детали; не фиктивные строки. Основа K02–K05; зависимости пакета — parent plan0063.

### R13 — `/rooms/:id/book`

- Page: BookingPage — [BookingPage.tsx](../../../apps/web/src/pages/booking/ui/BookingPage.tsx).
- Доступ: practitioner; AuthRoute, общий guard выше. Demo-role practitioner не расширяет права.
- Anthropic: `booking()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/book`.
- Kit: [AvailabilityCalendar](#kit-availabilitycalendar), [TimeSlots](#kit-timeslots), [BookingSummary](#kit-bookingsummary) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/booking. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-booking.ts](../../../apps/web/src/features/booking/model/use-booking.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [booking-display.ts](../../../apps/web/src/features/booking/model/booking-display.ts), [booking.ts](../../../apps/web/src/features/booking/api/booking.ts), [booking-actions.ts](../../../apps/web/src/features/booking/model/booking-actions.ts), [use-public-booking.ts](../../../apps/web/src/features/booking/model/use-public-booking.ts).
- Правила: [SCH-02](../../project.md#sch-02), [BKG-01](../../project.md#bkg-01), [RENT-03](../../project.md#rent-03), [SCH-01](../../project.md#sch-01), [RENT-01](../../project.md#rent-01), [BKG-03](../../project.md#bkg-03), [RENT-02](../../project.md#rent-02), [SRV-01](../../project.md#srv-01), [BKG-02](../../project.md#bkg-02), [BKG-04](../../project.md#bkg-04), [VIS-03](../../project.md#vis-03), [BKG-05](../../project.md#bkg-05). Acceptance: A12, A13, A14, A15, A16, A18, A20, A21, A22.
- Состояния: N/L/E/X/R/V/S/D/P/F/B; quote/confirm pending, stale quote и explicit reconfirm, duplicate prevention, selection recovery.
- Перенос: K10; Сохранять quote/confirm, idempotency, price changed и конфликт; не fixed durations. Основа K02–K05; зависимости пакета — parent plan0063.

### R14 — `/bookings/:id`

- Page: BookingDetailsPage — [BookingDetailsPage.tsx](../../../apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx).
- Доступ: owner, practitioner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `bookingDetail()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/bookings/831acd01-994f-4279-a1c6-8d1c4ef85aff`.
- Kit: [BookingSummary](#kit-bookingsummary), [Badge](#kit-badge), [Modal](#kit-modal), [TextField](#kit-textfield) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/manage-bookings, #features/auth, #features/booking. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-booking.ts](../../../apps/web/src/features/booking/model/use-booking.ts), [use-servicing.ts](../../../apps/web/src/features/manage-bookings/model/use-servicing.ts), [booking-state.ts](../../../apps/web/src/features/manage-bookings/model/booking-state.ts), [use-booking-clock.ts](../../../apps/web/src/features/manage-bookings/model/use-booking-clock.ts), [use-bookings.ts](../../../apps/web/src/features/manage-bookings/model/use-bookings.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [booking-display.ts](../../../apps/web/src/features/booking/model/booking-display.ts), [booking.ts](../../../apps/web/src/features/booking/api/booking.ts), [booking-actions.ts](../../../apps/web/src/features/booking/model/booking-actions.ts), [use-public-booking.ts](../../../apps/web/src/features/booking/model/use-public-booking.ts), [servicing.ts](../../../apps/web/src/features/manage-bookings/api/servicing.ts), [bookings.ts](../../../apps/web/src/features/manage-bookings/api/bookings.ts).
- Правила: [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [BKG-08](../../project.md#bkg-08), [SRV-01](../../project.md#srv-01), [BKG-06](../../project.md#bkg-06). Acceptance: A04, A05, A06, A19, A23, A33.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K11; Исторические имена/адрес, текущие контакты, отмена и обслуживание по времени/роли. Основа K02–K05; зависимости пакета — parent plan0063.

### R15 — `/rooms/:id`

- Page: RoomPage — [RoomPage.tsx](../../../apps/web/src/pages/room/ui/RoomPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role owner не расширяет права.
- Anthropic: `roomPrivate()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/19a90a47-804e-48d5-bf43-7da7759516d9`.
- Kit: [Badge](#kit-badge), [Modal](#kit-modal), [SpaceCard](#kit-spacecard) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/publication, #features/auth, #features/view-room. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-room.ts](../../../apps/web/src/features/view-room/model/use-room.ts), [use-publication.ts](../../../apps/web/src/features/publication/model/use-publication.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [room.ts](../../../apps/web/src/features/view-room/api/room.ts), [publication.ts](../../../apps/web/src/features/publication/api/publication.ts), [readiness-links.ts](../../../apps/web/src/features/publication/model/readiness-links.ts).
- Правила: [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [CAT-02](../../project.md#cat-02). Acceptance: A03, A04, A05, A09.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K12; Publication readiness и close-and-cancel double confirmation. Основа K02–K05; зависимости пакета — parent plan0063.

### R16 — `/rooms/:id/edit`

- Page: RoomEditorPage — [RoomEditorPage.tsx](../../../apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `roomForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/edit`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/room-editor. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-room-editor.ts](../../../apps/web/src/features/room-editor/model/use-room-editor.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-room-form.ts](../../../apps/web/src/features/room-editor/model/use-room-form.ts), [rooms.ts](../../../apps/web/src/features/room-editor/api/rooms.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [CAT-02](../../project.md#cat-02). Acceptance: A02, A09.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K12; Создание/редактирование не потерять; оборудование только актуального каталога. Основа K02–K05; зависимости пакета — parent plan0063.

### R17 — `/locations/:locationId/rooms/new`

- Page: RoomEditorPage — [RoomEditorPage.tsx](../../../apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `roomForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/859d88b2-ad29-4b4c-943b-66151317e12f/rooms/new`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/room-editor. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-room-editor.ts](../../../apps/web/src/features/room-editor/model/use-room-editor.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-room-form.ts](../../../apps/web/src/features/room-editor/model/use-room-form.ts), [rooms.ts](../../../apps/web/src/features/room-editor/api/rooms.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [CAT-02](../../project.md#cat-02). Acceptance: A02, A09.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K12; Создание/редактирование не потерять; оборудование только актуального каталога. Основа K02–K05; зависимости пакета — parent plan0063.

### R18 — `/rooms/:id/rental-terms`

- Page: RoomRentalTermsPage — [RoomRentalTermsPage.tsx](../../../apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `terms()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/rental-terms`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Switch](#kit-switch) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/room-rental-terms. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-room-rental-terms.ts](../../../apps/web/src/features/room-rental-terms/model/use-room-rental-terms.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-rental-terms-editor.ts](../../../apps/web/src/features/room-rental-terms/model/use-rental-terms-editor.ts), [room-rental-terms.ts](../../../apps/web/src/features/room-rental-terms/api/room-rental-terms.ts), [rental-terms-draft.ts](../../../apps/web/src/features/room-rental-terms/model/rental-terms-draft.ts).
- Правила: [SCH-01](../../project.md#sch-01), [RENT-01](../../project.md#rent-01), [RENT-03](../../project.md#rent-03), [RENT-02](../../project.md#rent-02), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [SRV-01](../../project.md#srv-01), [BKG-06](../../project.md#bkg-06). Acceptance: A13, A15, A16, A17, A19.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K13; min15..240,max<=1440, kopecks и base duration по серверу; не округлять вход. Основа K02–K05; зависимости пакета — parent plan0063.

### R19 — `/account/profile/schedule`

- Page: PractitionerSchedulePage — [PractitionerSchedulePage.tsx](../../../apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx).
- Доступ: practitioner; AuthRoute, общий guard выше. Demo-role practitioner не расширяет права.
- Anthropic: `schedule()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/profile/schedule`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/practitioner-schedule. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-practitioner-schedule.ts](../../../apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts), [schedule.ts](../../../apps/web/src/features/practitioner-schedule/api/schedule.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-schedule-editor.ts](../../../apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts), [schedule-draft.ts](../../../apps/web/src/features/practitioner-schedule/model/schedule-draft.ts).
- Правила: [SCH-02](../../project.md#sch-02), [SCH-03](../../project.md#sch-03), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05), [SRCH-05](../../project.md#srch-05). Acceptance: A11, A26, A31.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K16; Недельные часы и date exceptions замещают день; admin/self target различать. Основа K02–K05; зависимости пакета — parent plan0063.

### R20 — `/admin/practitioners/:id/schedule`

- Page: PractitionerSchedulePage — [PractitionerSchedulePage.tsx](../../../apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `schedule()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/practitioners/8531db53-e592-4a17-acc0-a51dd628cb72/schedule`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/practitioner-schedule. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-practitioner-schedule.ts](../../../apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts), [schedule.ts](../../../apps/web/src/features/practitioner-schedule/api/schedule.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-schedule-editor.ts](../../../apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts), [schedule-draft.ts](../../../apps/web/src/features/practitioner-schedule/model/schedule-draft.ts).
- Правила: [SCH-02](../../project.md#sch-02), [SCH-03](../../project.md#sch-03), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05), [SRCH-05](../../project.md#srch-05). Acceptance: A11, A26, A31.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K16; Недельные часы и date exceptions замещают день; admin/self target различать. Основа K02–K05; зависимости пакета — parent plan0063.

### R21 — `/locations/:id`

- Page: LocationEditorPage — [LocationEditorPage.tsx](../../../apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role owner не расширяет права.
- Anthropic: `locationForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/c100507a-44d9-42f6-a895-ea3600f11899`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [LocationGroup](#kit-locationgroup), [Modal](#kit-modal) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/publication, #features/location-editor, #features/auth, #features/location-rooms. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-publication.ts](../../../apps/web/src/features/publication/model/use-publication.ts), [use-editor.ts](../../../apps/web/src/features/location-editor/model/use-editor.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-location-rooms.ts](../../../apps/web/src/features/location-rooms/model/use-location-rooms.ts), [publication.ts](../../../apps/web/src/features/publication/api/publication.ts), [readiness-links.ts](../../../apps/web/src/features/publication/model/readiness-links.ts), [editor.ts](../../../apps/web/src/features/location-editor/api/editor.ts), [use-location-form.ts](../../../apps/web/src/features/location-editor/model/use-location-form.ts), [rooms.ts](../../../apps/web/src/features/location-rooms/api/rooms.ts), [use-address.ts](../../../apps/web/src/features/location-editor/model/use-address.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05). Acceptance: A02, A03, A04, A05, A26.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K12; Адресный поиск/точка, readonly derived city/zone, statics lifecycle и контакты. Основа K02–K05; зависимости пакета — parent plan0063.

### R22 — `/holdings/:holdingId/locations/new`

- Page: LocationEditorPage — [LocationEditorPage.tsx](../../../apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `locationForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/holdings/170efc41-c328-463b-8b48-102f04b87632/locations/new`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [LocationGroup](#kit-locationgroup), [Modal](#kit-modal) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/publication, #features/location-editor, #features/auth, #features/location-rooms. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-publication.ts](../../../apps/web/src/features/publication/model/use-publication.ts), [use-editor.ts](../../../apps/web/src/features/location-editor/model/use-editor.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-location-rooms.ts](../../../apps/web/src/features/location-rooms/model/use-location-rooms.ts), [publication.ts](../../../apps/web/src/features/publication/api/publication.ts), [readiness-links.ts](../../../apps/web/src/features/publication/model/readiness-links.ts), [editor.ts](../../../apps/web/src/features/location-editor/api/editor.ts), [use-location-form.ts](../../../apps/web/src/features/location-editor/model/use-location-form.ts), [rooms.ts](../../../apps/web/src/features/location-rooms/api/rooms.ts), [use-address.ts](../../../apps/web/src/features/location-editor/model/use-address.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05). Acceptance: A02, A03, A04, A05, A26.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K12; Адресный поиск/точка, readonly derived city/zone, statics lifecycle и контакты. Основа K02–K05; зависимости пакета — parent plan0063.

### R23 — `/rooms/:id/schedule`

- Page: RoomSchedulePage — [RoomSchedulePage.tsx](../../../apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `schedule()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/schedule`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/room-schedule. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-room-schedule.ts](../../../apps/web/src/features/room-schedule/model/use-room-schedule.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [room-schedule.ts](../../../apps/web/src/features/room-schedule/api/room-schedule.ts), [use-schedule-editor.ts](../../../apps/web/src/features/room-schedule/model/use-schedule-editor.ts), [use-location-address.ts](../../../apps/web/src/features/room-schedule/model/use-location-address.ts), [schedule-draft.ts](../../../apps/web/src/features/room-schedule/model/schedule-draft.ts).
- Правила: [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [SCH-02](../../project.md#sch-02), [SCH-03](../../project.md#sch-03), [BKG-01](../../project.md#bkg-01), [RENT-03](../../project.md#rent-03), [SCH-01](../../project.md#sch-01), [RENT-01](../../project.md#rent-01), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05). Acceptance: A03, A11, A12, A13, A26.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K13; Часы и исключения, 15-minute validation; очистка расписания не отменяет брони. Основа K02–K05; зависимости пакета — parent plan0063.

### R24 — `/locations/:id/schedules`

- Page: LocationSchedulesPage — [LocationSchedulesPage.tsx](../../../apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx).
- Доступ: owner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `schedules()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/locations/859d88b2-ad29-4b4c-943b-66151317e12f/schedules`.
- Kit: [LocationGroup](#kit-locationgroup), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/room-schedule. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-room-schedule.ts](../../../apps/web/src/features/room-schedule/model/use-room-schedule.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [room-schedule.ts](../../../apps/web/src/features/room-schedule/api/room-schedule.ts), [use-schedule-editor.ts](../../../apps/web/src/features/room-schedule/model/use-schedule-editor.ts), [use-location-address.ts](../../../apps/web/src/features/room-schedule/model/use-location-address.ts), [schedule-draft.ts](../../../apps/web/src/features/room-schedule/model/schedule-draft.ts).
- Правила: [SCH-02](../../project.md#sch-02), [SCH-03](../../project.md#sch-03), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05). Acceptance: A11, A26.
- Состояния: N/L/E/X/R/P; V/S/D нерелевантны, если нет действия; для слотов применять B; навигация F.
- Перенос: K13; Список расписаний выбранной локации; не добавить массовые блокировки. Основа K02–K05; зависимости пакета — parent plan0063.

### R25 — `/account/profile/edit`

- Page: PractitionerEditPage — [PractitionerEditPage.tsx](../../../apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx).
- Доступ: practitioner; AuthRoute, общий guard выше. Demo-role practitioner не расширяет права.
- Anthropic: `profileForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/profile/edit`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox), [Modal](#kit-modal) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/practitioner-editor. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-profile.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [profile.ts](../../../apps/web/src/features/practitioner-editor/api/profile.ts), [use-profile-form.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile-form.ts), [use-profile-activities.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile-activities.ts), [use-profile-offerings.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile-offerings.ts), [service-input.ts](../../../apps/web/src/features/practitioner-editor/model/service-input.ts).
- Правила: [CAT-02](../../project.md#cat-02), [PRF-02](../../project.md#prf-02), [PRF-03](../../project.md#prf-03), [BKG-01](../../project.md#bkg-01), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [SRCH-04](../../project.md#srch-04). Acceptance: A08, A10, A26, A32.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K15; Реальные услуги, занятия, цена/длительность; не стаж/пол/возраст из mock. Основа K02–K05; зависимости пакета — parent plan0063.

### R26 — `/account/profile`

- Page: PractitionerPage — [PractitionerPage.tsx](../../../apps/web/src/pages/practitioner/ui/PractitionerPage.tsx).
- Доступ: practitioner; AuthRoute, общий guard выше. Demo-role practitioner не расширяет права.
- Anthropic: `publicMaster(true)` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/profile`.
- Kit: [SpecialistCard](#kit-specialistcard), [Badge](#kit-badge), [Modal](#kit-modal) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/publication, #features/practitioner-schedule, #features/auth, #features/view-practitioner. Прослеженные model/API исходники: [use-practitioner-schedule.ts](../../../apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts), [schedule.ts](../../../apps/web/src/features/practitioner-schedule/api/schedule.ts), [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-profile.ts](../../../apps/web/src/features/view-practitioner/model/use-profile.ts), [use-publication.ts](../../../apps/web/src/features/publication/model/use-publication.ts), [use-schedule-editor.ts](../../../apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [profile.ts](../../../apps/web/src/features/view-practitioner/api/profile.ts), [publication.ts](../../../apps/web/src/features/publication/api/publication.ts), [readiness-links.ts](../../../apps/web/src/features/publication/model/readiness-links.ts), [schedule-draft.ts](../../../apps/web/src/features/practitioner-schedule/model/schedule-draft.ts).
- Правила: [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-03](../../project.md#vis-03), [CAT-02](../../project.md#cat-02), [PRF-02](../../project.md#prf-02), [PRF-03](../../project.md#prf-03), [BKG-01](../../project.md#bkg-01), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05). Acceptance: A03, A05, A08, A10, A26.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K15; Свой профиль, readiness и безопасная публикация. Основа K02–K05; зависимости пакета — parent plan0063.

### R27 — `/admin/accounts/:id/practitioner`

- Page: AdminPractitionerPage — [AdminPractitionerPage.tsx](../../../apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `profileForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts/066cfd8b-506e-4c1c-977b-73db68eac2ae/practitioner`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox), [Modal](#kit-modal) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/practitioner-city, #features/publication, #features/practitioner-schedule, #features/auth, #features/practitioner-editor. Прослеженные model/API исходники: [use-practitioner-schedule.ts](../../../apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts), [schedule.ts](../../../apps/web/src/features/practitioner-schedule/api/schedule.ts), [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-profile.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile.ts), [use-city-search.ts](../../../apps/web/src/features/practitioner-city/model/use-city-search.ts), [use-practitioner-profile.ts](../../../apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts), [use-publication.ts](../../../apps/web/src/features/publication/model/use-publication.ts), [use-schedule-editor.ts](../../../apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [profile.ts](../../../apps/web/src/features/practitioner-editor/api/profile.ts), [use-profile-form.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile-form.ts), [use-profile-activities.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile-activities.ts), [practitioner-city.ts](../../../apps/web/src/features/practitioner-city/api/practitioner-city.ts), [publication.ts](../../../apps/web/src/features/publication/api/publication.ts), [readiness-links.ts](../../../apps/web/src/features/publication/model/readiness-links.ts), [schedule-draft.ts](../../../apps/web/src/features/practitioner-schedule/model/schedule-draft.ts), [use-profile-offerings.ts](../../../apps/web/src/features/practitioner-editor/model/use-profile-offerings.ts), [service-input.ts](../../../apps/web/src/features/practitioner-editor/model/service-input.ts).
- Правила: [ACC-01](../../project.md#acc-01), [ACC-02](../../project.md#acc-02), [SRCH-01](../../project.md#srch-01), [VIS-01](../../project.md#vis-01), [VIS-03](../../project.md#vis-03), [CAT-02](../../project.md#cat-02), [PRF-02](../../project.md#prf-02), [PRF-03](../../project.md#prf-03), [BKG-01](../../project.md#bkg-01), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [SRCH-04](../../project.md#srch-04). Acceptance: A01, A03, A05, A08, A10, A26, A32.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K18,K15,K16; Admin target по account id; город, публикация и schedule сохранены. Основа K02–K05; зависимости пакета — parent plan0063.

### R28 — `/account/holding`

- Page: HoldingPage — [HoldingPage.tsx](../../../apps/web/src/pages/holding/ui/HoldingPage.tsx).
- Доступ: owner; AuthRoute, общий guard выше. Demo-role owner не расширяет права.
- Anthropic: `holdingPrivate() / round4.holdingPrivate()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/holding`.
- Kit: [OwnerNavigation](#kit-ownernavigation), [LocationGroup](#kit-locationgroup), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/publication, #features/auth, #features/view-holding. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-holding.ts](../../../apps/web/src/features/view-holding/model/use-holding.ts), [use-publication.ts](../../../apps/web/src/features/publication/model/use-publication.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [holding.ts](../../../apps/web/src/features/view-holding/api/holding.ts), [publication.ts](../../../apps/web/src/features/publication/api/publication.ts), [readiness-links.ts](../../../apps/web/src/features/publication/model/readiness-links.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07). Acceptance: A02, A03, A04, A05.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K12; Self и admin-owner target не смешивать; группировка реальных локаций. Основа K02–K05; зависимости пакета — parent plan0063.

### R29 — `/admin/accounts/:accountId/holding`

- Page: HoldingPage — [HoldingPage.tsx](../../../apps/web/src/pages/holding/ui/HoldingPage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `holdingPrivate() / round4.holdingPrivate()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts/90e29fd8-e1a2-4573-a136-b8365c101ec8/holding`.
- Kit: [OwnerNavigation](#kit-ownernavigation), [LocationGroup](#kit-locationgroup), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/publication, #features/auth, #features/view-holding. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-holding.ts](../../../apps/web/src/features/view-holding/model/use-holding.ts), [use-publication.ts](../../../apps/web/src/features/publication/model/use-publication.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [holding.ts](../../../apps/web/src/features/view-holding/api/holding.ts), [publication.ts](../../../apps/web/src/features/publication/api/publication.ts), [readiness-links.ts](../../../apps/web/src/features/publication/model/readiness-links.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04), [VIS-01](../../project.md#vis-01), [SRCH-01](../../project.md#srch-01), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07). Acceptance: A02, A03, A04, A05.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K12; Self и admin-owner target не смешивать; группировка реальных локаций. Основа K02–K05; зависимости пакета — parent plan0063.

### R30 — `/account/holding/edit`

- Page: HoldingEditPage — [HoldingEditPage.tsx](../../../apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx).
- Доступ: owner; AuthRoute, общий guard выше. Demo-role owner не расширяет права.
- Anthropic: `holdingForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/holding/edit`.
- Kit: [TextField](#kit-textfield) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/edit-holding. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-holding.ts](../../../apps/web/src/features/edit-holding/model/use-holding.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [holding.ts](../../../apps/web/src/features/edit-holding/api/holding.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04). Acceptance: A02.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K12; Независимые публичные контакты, не login email. Основа K02–K05; зависимости пакета — parent plan0063.

### R31 — `/admin/accounts/:accountId/holding/edit`

- Page: HoldingEditPage — [HoldingEditPage.tsx](../../../apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `holdingForm()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts/90e29fd8-e1a2-4573-a136-b8365c101ec8/holding/edit`.
- Kit: [TextField](#kit-textfield) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/edit-holding. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-holding.ts](../../../apps/web/src/features/edit-holding/model/use-holding.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [holding.ts](../../../apps/web/src/features/edit-holding/api/holding.ts).
- Правила: [PLC-01](../../project.md#plc-01), [PLC-02](../../project.md#plc-02), [PLC-03](../../project.md#plc-03), [PLC-04](../../project.md#plc-04). Acceptance: A02.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K12; Независимые публичные контакты, не login email. Основа K02–K05; зависимости пакета — parent plan0063.

### R32 — `/admin/catalogs/services`

- Page: AdminServicesPage — [AdminServicesPage.tsx](../../../apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `catalogAdmin()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/catalogs/services`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Checkbox](#kit-checkbox), [Modal](#kit-modal), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/admin-services. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-services.ts](../../../apps/web/src/features/admin-services/model/use-services.ts), [services.ts](../../../apps/web/src/features/admin-services/api/services.ts).
- Правила: [CAT-02](../../project.md#cat-02), [PRF-02](../../project.md#prf-02), [PRF-03](../../project.md#prf-03). Acceptance: A08, A09.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K18; Связь с деятельностями и независимое скрытие/возврат услуг. Основа K02–K05; зависимости пакета — parent plan0063.

### R33 — `/admin/catalogs/activities`

- Page: AdminActivitiesPage — [AdminActivitiesPage.tsx](../../../apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `catalogAdmin()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/catalogs/activities`.
- Kit: [TextField](#kit-textfield), [Modal](#kit-modal), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/admin-activities. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-activities.ts](../../../apps/web/src/features/admin-activities/model/use-activities.ts), [activities.ts](../../../apps/web/src/features/admin-activities/api/activities.ts).
- Правила: [CAT-02](../../project.md#cat-02), [PRF-02](../../project.md#prf-02), [PRF-03](../../project.md#prf-03). Acceptance: A08.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K18; Скрытие деятельности не скрывает её услуги. Основа K02–K05; зависимости пакета — parent plan0063.

### R34 — `/admin/catalogs/equipment`

- Page: AdminEquipmentPage — [AdminEquipmentPage.tsx](../../../apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `catalogAdmin()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/catalogs/equipment`.
- Kit: [TextField](#kit-textfield), [Modal](#kit-modal), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/admin-equipment. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [use-equipment.ts](../../../apps/web/src/features/admin-equipment/model/use-equipment.ts), [equipment.ts](../../../apps/web/src/features/admin-equipment/api/equipment.ts).
- Правила: [CAT-02](../../project.md#cat-02). Acceptance: A09.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K18; Скрытие/переименование сохраняет ссылки. Основа K02–K05; зависимости пакета — parent plan0063.

### R35 — `/admin/accounts`

- Page: AdminAccountsPage — [AdminAccountsPage.tsx](../../../apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx).
- Доступ: admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `adminTable()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/admin/accounts`.
- Kit: [TextField](#kit-textfield), [SelectField](#kit-selectfield), [Modal](#kit-modal), [Badge](#kit-badge), [Pagination](#kit-pagination) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/account-lifecycle, #features/practitioner-city, #features/auth, #features/admin-accounts. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-admin-accounts.ts](../../../apps/web/src/features/admin-accounts/model/use-admin-accounts.ts), [use-account-lifecycle.ts](../../../apps/web/src/features/account-lifecycle/model/use-account-lifecycle.ts), [use-city-search.ts](../../../apps/web/src/features/practitioner-city/model/use-city-search.ts), [use-practitioner-profile.ts](../../../apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [admin-accounts.ts](../../../apps/web/src/features/admin-accounts/api/admin-accounts.ts), [lifecycle.ts](../../../apps/web/src/features/account-lifecycle/api/lifecycle.ts), [practitioner-city.ts](../../../apps/web/src/features/practitioner-city/api/practitioner-city.ts).
- Правила: [ACC-01](../../project.md#acc-01), [ACC-02](../../project.md#acc-02), [SRCH-01](../../project.md#srch-01), [VIS-02](../../project.md#vis-02), [VIS-03](../../project.md#vis-03), [BKG-07](../../project.md#bkg-07), [BKG-08](../../project.md#bkg-08), [ACC-03](../../project.md#acc-03). Acceptance: A01, A04, A06, A07.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K18; Роль immutable; обязательный город мастера; block/delete consequences. Основа K02–K05; зависимости пакета — parent plan0063.

### R36 — `*`

- Page: NotFoundPage — [NotFoundPage.tsx](../../../apps/web/src/app/NotFoundPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `notFound()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/audit-all-pages-not-found`.
- Kit: [EmptyState](#kit-emptystate), [Button](#kit-button) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: статический UI / локальная композиция. Прослеженные model/API исходники: нет feature API; статические ссылки.
- Правила: [DEL-03](../../project.md#del-03). Acceptance: A34.
- Состояния: N/F; L/E/X/R/V/S/D/U не нужны для статического 404; общая session оболочка сохраняется.
- Перенос: K06; 404 без раскрытия скрытых страниц; ссылки к каталогам. Основа K02–K05; зависимости пакета — parent plan0063.

### R37 — `/`

- Page: HomePage — [HomePage.tsx](../../../apps/web/src/pages/home/ui/HomePage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `home() / round4.home()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/`.
- Kit: [TopNav](#kit-topnav), [SearchBar](#kit-searchbar), [RoleChooser](#kit-rolechooser) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth, #features/location-search. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [search-params.ts](../../../apps/web/src/features/location-search/model/search-params.ts), [use-location-search.ts](../../../apps/web/src/features/location-search/model/use-location-search.ts), [search.ts](../../../apps/web/src/features/location-search/api/search.ts), [use-city-search.ts](../../../apps/web/src/features/location-search/model/use-city-search.ts).
- Правила: [ACC-01](../../project.md#acc-01), [ACC-02](../../project.md#acc-02), [SRCH-01](../../project.md#srch-01), [SRCH-02](../../project.md#srch-02), [SRCH-03](../../project.md#srch-03), [SRCH-04](../../project.md#srch-04), [SRCH-05](../../project.md#srch-05), [SCH-03](../../project.md#sch-03). Acceptance: A01, A17, A30, A31, A32.
- Состояния: N/L/E/X/R/V/D/P/F; submit поиска сохраняет URL, S только pending запроса, U не нужен для фильтров.
- Перенос: K06; Равный вход в оба каталога; параметры поддерживаемого поиска; текст предварительный. Основа K02–K05; зависимости пакета — parent plan0063.

### R38 — `/login`

- Page: LoginPage — [LoginPage.tsx](../../../apps/web/src/pages/login/LoginPage.tsx).
- Доступ: guest, owner, practitioner, admin; без AuthRoute; общая session-loading оболочка. Demo-role guest не расширяет права.
- Anthropic: `login() / round4.login()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/login`.
- Kit: [RoleChooser](#kit-rolechooser), [TextField](#kit-textfield), [Button](#kit-button), [Alert](#kit-alert) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts).
- Правила: [ACC-01](../../project.md#acc-01), [ACC-02](../../project.md#acc-02), [SRCH-01](../../project.md#srch-01). Acceptance: A01.
- Состояния: N/X/V/S/D/F; session L/P — общая оболочка; E/R/U не отдельные состояния формы, retry через новый submit.
- Перенос: K06; Роль не полномочие; client → guest catalog; login email/password, без регистрации. Основа K02–K05; зависимости пакета — parent plan0063.

### R39 — `/account`

- Page: AccountPage — [AccountPage.tsx](../../../apps/web/src/pages/account/AccountPage.tsx).
- Доступ: owner, practitioner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `dashboard()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account`.
- Kit: [OwnerNavigation](#kit-ownernavigation), [LocationGroup](#kit-locationgroup), [Badge](#kit-badge) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/practitioner-city, #features/auth. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [use-city-search.ts](../../../apps/web/src/features/practitioner-city/model/use-city-search.ts), [use-practitioner-profile.ts](../../../apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts), [practitioner-city.ts](../../../apps/web/src/features/practitioner-city/api/practitioner-city.ts).
- Правила: [ACC-01](../../project.md#acc-01), [ACC-02](../../project.md#acc-02), [SRCH-01](../../project.md#srch-01), [SCH-04](../../project.md#sch-04), [SCH-05](../../project.md#sch-05). Acceptance: A01, A26.
- Состояния: N/L/E/X/R/V/S/D/P/F; U только редактируемый draft; confirm/cancel возвращает focus; история не исчезает.
- Перенос: K06; Ролевые ссылки; город мастера без onboarding gate; logout. Основа K02–K05; зависимости пакета — parent plan0063.

### R40 — `/account/password`

- Page: PasswordPage — [PasswordPage.tsx](../../../apps/web/src/pages/password/PasswordPage.tsx).
- Доступ: owner, practitioner, admin; AuthRoute, общий guard выше. Demo-role admin не расширяет права.
- Anthropic: `password()` в [app.js](../../../artifacts/design-round4-2026-11-04/anthropic/app.js); переопределения `round4.*` — [round4.js](../../../artifacts/design-round4-2026-11-04/anthropic/round4.js). Pattern совпадает; demo URL `/account/password`.
- Kit: [TextField](#kit-textfield), [Button](#kit-button), [Alert](#kit-alert) + общие Button/Alert/Skeleton/EmptyState; точные исходники/истории в реестре ниже.
- Данные/действия: #features/auth. Прослеженные model/API исходники: [use-session.ts](../../../apps/web/src/features/auth/model/use-session.ts), [use-auth-actions.ts](../../../apps/web/src/features/auth/model/use-auth-actions.ts), [auth.ts](../../../apps/web/src/features/auth/api/auth.ts).
- Правила: [ACC-01](../../project.md#acc-01), [ACC-02](../../project.md#acc-02), [SRCH-01](../../project.md#srch-01). Acceptance: A01.
- Состояния: N/L/X/R/V/S/D/P/F/U; E = новый объект/пустые поля, а не успешное сохранение; ошибка не теряет draft.
- Перенос: K06; Сохранить текущие password validation и auth errors. Основа K02–K05; зависимости пакета — parent plan0063.

## Все 25 компонентов kit и реальные истории

Каждая история использует одноимённый компонент proposal. Runtime нового приложения должен использовать перенесённую общую реализацию, не import из artifacts. `defaultFilters` — вспомогательная константа, не 26-й компонент. Storybook overview/Foundation — документация foundations.

<a id="kit-button"></a>
- **Button**: [Button.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.tsx); [Button.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.stories.jsx); применение: R36, R38, R40.
<a id="kit-iconbutton"></a>
- **IconButton**: [IconButton.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.tsx); [IconButton.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.stories.jsx); применение: R09, R10, R11.
<a id="kit-textfield"></a>
- **TextField**: [TextField.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.tsx); [TextField.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.stories.jsx); применение: R07, R08, R11, R14, R16, R17, R18, R19, R20, R21, R22, R23, R25, R27, R30, R31, R32, R33, R34, R35, R38, R40.
<a id="kit-selectfield"></a>
- **SelectField**: [SelectField.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.tsx); [SelectField.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.stories.jsx); применение: R16, R17, R18, R19, R20, R21, R22, R23, R25, R27, R32, R35.
<a id="kit-checkbox"></a>
- **Checkbox**: [Checkbox.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.tsx); [Checkbox.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.stories.jsx); применение: R16, R17, R19, R20, R23, R25, R27, R32.
<a id="kit-switch"></a>
- **Switch**: [Switch.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.tsx); [Switch.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.stories.jsx); применение: R18.
<a id="kit-badge"></a>
- **Badge**: [Badge.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.tsx); [Badge.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.stories.jsx); применение: R07, R08, R09, R10, R11, R12, R14, R15, R24, R26, R28, R29, R32, R33, R34, R35, R39.
<a id="kit-segmentedcontrol"></a>
- **SegmentedControl**: [SegmentedControl.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.tsx); [SegmentedControl.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.stories.jsx); применение: R09, R10, R11.
<a id="kit-pagination"></a>
- **Pagination**: [Pagination.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.tsx); [Pagination.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.stories.jsx); применение: R01, R04, R07, R08, R12, R35.
<a id="kit-modal"></a>
- **Modal**: [Modal.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.tsx); [Modal.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.stories.jsx); применение: R07, R08, R11, R14, R15, R21, R22, R25, R26, R27, R32, R33, R34, R35.
<a id="kit-alert"></a>
- **Alert**: [Alert.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.tsx); [Alert.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.stories.jsx); применение: R38, R40.
<a id="kit-skeleton"></a>
- **Skeleton**: [Skeleton.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.tsx); [Skeleton.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.stories.jsx); применение: общие интерактивные/feedback состояния всех страниц K02–K19; не новый сценарий.
<a id="kit-emptystate"></a>
- **EmptyState**: [EmptyState.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.tsx); [EmptyState.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.stories.jsx); применение: R36.
<a id="kit-topnav"></a>
- **TopNav**: [TopNav.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.tsx); [TopNav.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.stories.jsx); применение: R37.
<a id="kit-rolechooser"></a>
- **RoleChooser**: [RoleChooser.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.tsx); [RoleChooser.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.stories.jsx); применение: R37, R38.
<a id="kit-searchbar"></a>
- **SearchBar**: [SearchBar.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.tsx); [SearchBar.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.stories.jsx); применение: R01, R04, R37.
<a id="kit-filterdialog"></a>
- **FilterDialog**: [FilterDialog.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.tsx); [FilterDialog.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.stories.jsx); применение: R01, R04.
<a id="kit-timeslots"></a>
- **TimeSlots**: [TimeSlots.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.tsx); [TimeSlots.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.stories.jsx); применение: R03, R13.
<a id="kit-availabilitycalendar"></a>
- **AvailabilityCalendar**: [AvailabilityCalendar.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.tsx); [AvailabilityCalendar.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.stories.jsx); применение: R03, R05, R13.
<a id="kit-bookingsummary"></a>
- **BookingSummary**: [BookingSummary.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.tsx); [BookingSummary.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.stories.jsx); применение: R03, R05, R13, R14.
<a id="kit-spacecard"></a>
- **SpaceCard**: [SpaceCard.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.tsx); [SpaceCard.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.stories.jsx); применение: R01, R02, R05, R15.
<a id="kit-specialistcard"></a>
- **SpecialistCard**: [SpecialistCard.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.tsx); [SpecialistCard.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.stories.jsx); применение: R04, R05, R06, R26.
<a id="kit-ownernavigation"></a>
- **OwnerNavigation**: [OwnerNavigation.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.tsx); [OwnerNavigation.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.stories.jsx); применение: R28, R29, R39.
<a id="kit-locationgroup"></a>
- **LocationGroup**: [LocationGroup.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.tsx); [LocationGroup.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.stories.jsx); применение: R02, R06, R21, R22, R24, R28, R29, R39.
<a id="kit-bookingtable"></a>
- **BookingTable**: [BookingTable.tsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.tsx); [BookingTable.stories.jsx](../../../artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.stories.jsx); применение: R12.

## Общая оболочка и непокрытые отдельным route состояния

- K06: AppLayout + WorkspaceNavigation, skip-link/page-content, useRouteAnchor, header/footer, session loading, public/private navigation и logout. TopNav не должен скрыть доступ к admin; OwnerNavigation не является admin menu.
- K04/K06: общий ErrorBoundary/router error, AuthRoute denied/retry, 404, EmptyState для скрытых public pages с нейтральным сообщением без утечки данных.
- K03/K04: FieldError/fieldBindings, server field errors, summary, loading buttons; Modal focus trap/Escape/return, custom SelectField keyboard/labels. Не заменять validation браузерным alert.
- K06 и все формы: существующий UnsavedChangesProvider и unsaved-navigation guard сохраняются; draft не сбрасывается при ошибке сервера/закрытии confirmation.
- K09/K10: shared/booking-context и reveal-selection, выбранные дата/интервал/комната/returnTo, login round-trip и восстановление query; выбор не создаёт hold.
- K14/K16: shared/calendar и React Big Calendar/Luxon сохраняются; kit AvailabilityCalendar — визуальная композиция выбора, не замена бизнес-календаря.
- K19: route matrix, guards, application errors/JS/resources, real-data сохранность и адресная визуальная проверка всех перечисленных состояний; K01 этого не подтверждает.

## Реестр расхождений

| ID | Класс | Источник и отличие | Решение в границах / следующий пакет |
|---|---|---|---|
| G01 | adapt existing behavior | RoleChooser.tsx содержит client; round4.login/clientAccount содержит регистрацию/демовход. ACC-01 запрещает client account. | K06: client ведёт в публичный каталог; owner/practitioner — действующий login; роль не даёт прав, admin login сохраняется. |
| G02 | deferred/out of scope | round4.filters, FilterDialog/FilterCriteria: interior/district/gender/experience/age. Реальный search contract этих критериев не обещает. | K07/K08: существующие equipment/activity/service/location/time/price поля; unsupported фильтры не внедрять. |
| G03 | adapt existing behavior | SearchControl: три фиксированных города, фиксированные услуги, duration1–3ч; round4 availability только demo. | K06/K07/K08: каталоги и города API, существующий timezone/URL search, реальные интервалы; не ограничивать по mock. |
| G04 | adapt existing behavior | AvailabilityCalendar.tsx предлагает только60/90/120/180, booking demo фиксированный тариф. | K10: подключить текущие duration/min/max/15-minute/quote/confirm; расчёты не переносить в презентацию. |
| G05 | deferred/out of scope | gallery/upload/сертификаты в app.js profileForm и фото карточек. B009 исключён. | K09/K12/K15: honest placeholder/инициалы, сохранённая static map остаётся; не внедрять upload/фальшивые фото. |
| G06 | design gap | Нет специализированных real schedule editor, map editor, rich calendar, catalog/admin компонентов среди25. | K13/K14/K16/K18: compose core + существующие feature controls; не терять date exceptions/map attribution/room columns. |
| G07 | adapt existing behavior | app.js sessionStorage demo-save и toast вместо mutations; demo UUID. | Все K06–K18: сохранять hooks/API/Zod/errors/permissions, никакого demo persistence в приложении. |
| G08 | design gap | Mock счастливых сценариев не доказывает loading/retry/409/403/validation/unsaved. | K03–K19: state catalog выше и существующие guards/actions; в точном ТЗ включать edge states. |
| G09 | adapt existing behavior | OwnerNavigation/round4.sidebar показывают роль, но production роли/владение определяет backend. | K06/K18: admin nav и admin variants сохранить отдельно; shared self/admin page сохраняет target. |
| G10 | deferred/out of scope | Оплата/holds, reviews/favorites/notifications, клиентская запись, recovery/email и новые профильные поля не приняты brief. | Не добавлять в K06–K18; отдельное решение владельца требуется для изменения scope. |
| G11 | requires owner decision | Слоган помечен предварительным в design-plan/feedback-coverage. | Финальный рекламный текст не утверждать; использовать нейтральные описания, вопрос не блокирует UI миграцию. |
| G12 | adapt existing behavior | kit использует глобальные ak CSS и interface props, приложение требует CSS Modules и границы FSD. | K02–K05: адаптировать реализацию без UI framework/dependencies/new workspace; общий Storybook source. |
| G13 | deferred/out of scope | Макет проверен390px, DEL-01 desktop-only и mobile adaptation deferred. | Сохранить доступность и отсутствие очевидных overflow; не объявлять запуск mobile-продукта. |

## Обратная трассировка A01–A34

Каждая строка — будущая адресная приёмка, не выполненный тест. Серверные инварианты и права остаются текущими; UI переносит представление и действия.

| Acceptance | Маршруты (ID выше) | Сохраняемый инвариант / поздняя проверка |
|---|---|---|
| A01 | R27, R35, R37, R38, R39, R40 | An administrator creates an owner and a practitioner and manually supplies passwords. Creating a practitioner account without a name or selected city is rejected; the created practitioner has both. Login opens the private area without a separate city-onboarding step. Both log in and change their password; a guest browses without an account. |
| A02 | R02, R03, R05, R16, R17, R21, R22, R28, R29, R30, R31 | A one-location holding still has a holding page linking to that location; rooms appear on the location page. With only the location phone filled, it overrides the holding phone while other contacts inherit individually. When creating or editing the location, the owner searches for its address on the interactive map and adjusts the point without changing the address-derived city or time zone. The first save produces a static image with the point and attribution at the fixed scale; repeated views use it without loading a map, repeating geocoding or making provider requests. Saving other fields does not regenerate it. Changing address or coordinates updates the image. |
| A03 | R01, R04, R05, R06, R15, R21, R22, R23, R26, R27, R28, R29 | Publish a location with no rooms and a practitioner without services, with required fields supplied and optional media absent. The effectively visible location appears in the general catalog, its published page is accessible by direct link with its description, contacts and visible approved practitioner associations, and it does not appear when room time or equipment filters are applied. The practitioner fails a service filter; an unscheduled room remains an unbookable draft. |
| A04 | R02, R03, R05, R12, R14, R15, R21, R22, R28, R29, R35 | A location has two published rooms and a third closed by the owner. Blocking then unblocking the owner restores visibility of the first two only, subject to publication readiness. Existing bookings stay accessible to their practitioners. |
| A05 | R02, R03, R05, R06, R14, R15, R21, R22, R26, R27, R28, R29 | Ordinary room closure hides its public page, prevents new bookings and preserves future bookings. Direct public access to a hidden page shows “Страница недоступна” without page content, while participants retain access to existing booking details. Close-and-cancel requires double confirmation and a shared comment, cancels future bookings and leaves an already-started booking unchanged. Ordinary practitioner page hiding (removing it from publication) preserves bookings and does not prevent the practitioner from booking under the usual rules. |
| A06 | R12, R14, R35 | Blocking a practitioner cancels a future and an in-progress booking with the standard reason/cause. Unblocking restores account access but not those bookings; original intervals and cancellation times remain visible in history. |
| A07 | R07, R08, R12, R35 | Attempt to delete an account with a future/in-progress booking is rejected, including an owner whose room has one. Once deletion is permitted, deleting a practitioner closes pending applications with “Аккаунт мастера удалён”; deleting an owner closes them with “Аккаунт хозяина удалён”. In both cases approved associations terminate and disappear publicly, while application and association history remains visible to the remaining party and administrators. A new account using the same email does not inherit the associations or receive automatic data transfer. Direct role editing remains unavailable. |
| A08 | R04, R06, R25, R26, R27, R32, R33 | Facial massage belongs to massage and cosmetology but appears once on a practitioner page. Removing either or both selected activities, or an administrator hiding an activity category, leaves the selected service and its price/duration unchanged. The practitioner can remove the service from their own page. Administrator hiding of the service itself removes it globally; reactivation restores retained selections and price/duration. |
| A09 | R01, R15, R16, R17, R32, R34 | Hide equipment already attached to a room: it disappears from pages, filters and selections without losing the stored link. Reactivation restores it. Renaming visible equipment/service updates linked display names. |
| A10 | R06, R25, R26, R27 | A service may have no price/duration, or a duration of 25 or 50 minutes. Its duration does not determine room rental length. |
| A11 | R19, R20, R23, R24 | Normal Monday hours are 09:00–18:00; a date exception of 12:00–16:00 replaces them on that Monday only. The next Monday uses normal hours. Check both rooms and practitioner informational schedules. |
| A12 | R03, R09, R10, R13, R23 | Enter 22:00–02:00 operation as 22:00–00:00 and 00:00–02:00 on consecutive days. A single 23:00–01:00 booking succeeds if continuously available and within the horizon. |
| A13 | R03, R13, R18, R23 | With minimum 45 minutes and no maximum, an otherwise available room accepts 10:00–10:45, 10:00–11:00, 10:15–11:00 and 10:45–12:15. Its grid starts remain 10:00, 10:15, 10:30, etc. Invalid non-15-minute boundaries/settings are rejected without rounding. |
| A14 | R03, R13 | At 12:14 the earliest possible new start is 12:15. A previous booking ending at 10:15 allows another at 10:15 when servicing and other rules permit. |
| A15 | R03, R13, R18 | On November 1, a 30-day horizon permits November 1–30. A booking ending December 1 at 00:00 fits; November 30 23:00–December 1 01:00 does not. |
| A16 | R03, R13, R18 | At RUB 1000 per 60 minutes, 30 minutes costs RUB 500 and 90 costs RUB 1500. A 60-minute minimum rejects the 30-minute rental. Separately, with a 15-minute minimum and RUB 1001 per 120 minutes, a 15-minute booking costs RUB 125.13: the exact total of RUB 125.125 is rounded once, half up. |
| A17 | R01, R03, R18, R37 | A room with a two-hour minimum is absent from the default one-hour availability search and can match a suitable duration. A 45-minute minimum can match an exact hour. Browsing without time shows only an informational hourly reference price to authenticated practitioners. |
| A18 | R01, R03, R05, R09, R10, R13 | A rental ends at 10:00 with servicing until 10:30. Search, calendar and confirmation do not offer 10:00–11:00 as available; 10:30–11:30 may match if other conditions hold. |
| A19 | R11, R14, R18 | A 10:00–11:00 booking stores 30 minutes of servicing and occupies the room until 11:30. A new default of 45 minutes leaves it at 30. Shortening it to 15 gives 11:15; zero gives 11:00. For servicing 11:00–11:30, the owner may shorten or remove it while it is future or in progress, before 11:30; at or after 11:30 it cannot be changed and the completed interval remains in history. Cancellation removes its servicing occupancy subject to other restrictions. A rental ending at closing time 22:00 can have servicing until 22:30. |
| A20 | R09, R10, R13 | The practitioner books another available room immediately after rental end while the first room is serviced. Overlap with their rental itself, even in another location, is rejected. |
| A21 | R13 | Two concurrent confirmations for one interval create one booking. If closure/blocking is processed first, confirmation fails; if booking wins first, the action table governs its fate. Retrying the same confirmation after connection failure creates no duplicate. |
| A22 | R03, R13 | The practitioner submits the displayed total, but the price changes before server acceptance: no booking is created, the updated total is shown and a new explicit confirmation is required. Once the server validates availability and the confirmed current total and accepts confirmation, the booking price is fixed; subsequent tariff changes do not alter it. Existing bookings preserve terms after room-setting changes. |
| A23 | R12, R14 | Cancel before start with a shared reason: the time becomes available only if other rules permit. Ordinary cancellation by the owner or practitioner at or after start fails. An administrator cancels one in-progress booking with a shared reason: history is retained, the account stays unblocked and other bookings remain unchanged. To change the interval, cancel and create another booking. |
| A24 | R11 | Create overlapping manual blocks with different internal comments, including one over an existing booking. Remove one: the other still blocks new bookings and the existing booking is unchanged. An ended block cannot be edited/deleted; retroactive creation fails. |
| A25 | R11 | Create a future manual block outside hours, beyond the room booking horizon and across midnight on the 15-minute grid. Rental min/max limits do not prevent it. |
| A26 | R09, R10, R11, R19, R20, R21, R22, R23, R24, R25, R26, R27, R39 | A location or practitioner profile uses its city's time zone without a separate zone setting. Change the location city to one in a different zone: bookings and manual blocks keep their actual instants, servicing keeps its duration, and 09:00 working hours remain 09:00 in the new city's zone. Change the practitioner profile city to one in a different zone: their schedule also keeps local hours while actual bookings only change display. |
| A27 | R09, R10, R11 | Switch day/week/month views. The owner day view has vertical time and horizontal room columns; the practitioner sees a combined calendar in profile time and location-local time in details. Another practitioner's booking appears only as busy. |
| A28 | R05, R06, R07, R08 | Submit, reject with a reason, then reapply: both applications remain in history. Approve, revoke with a reason, and reapply immediately. Pending withdrawal requires a reason and processing availability. Ending the association leaves bookings and general hours unchanged. |
| A29 | R05, R06, R07, R08 | Hide a location or block either party while an application is pending: processing/new applications stop, the record remains, and processing resumes after visibility/access return. |
| A30 | R04, R37 | A Moscow-profile practitioner approved at a Kazan location is excluded from general Kazan-city search but can appear when that specific location is selected. Without a location, time search requires a city and uses its zone. |
| A31 | R04, R06, R19, R20, R37 | A 14:00–16:00 practitioner search matches a 15:00–18:00 informational schedule and displays 15:00–16:00. A 09:00–18:00 search against 09:00–12:00 and 14:00–18:00 displays both intervals separately, preserving the break. A practitioner with no schedule remains in general results but fails a time filter; actual room bookings do not subtract from declared hours. |
| A32 | R01, R03, R04, R05, R06, R25, R27, R37 | A practitioner selects the service “массаж” but not the activity “массажист”: the service filter finds them, the activity filter does not, and the combined filters do not. After the practitioner explicitly selects “массажист”, both separate filters and the combined filters find them. Multiple equipment/service filters require all selected items. A practitioner's location card “from” price uses the cheapest matching room for the selected duration; values equal to a price bound remain included. Guests see public service information but no rental prices/filter. |
| A33 | R12, R14 | Rename a room/location/holding or practitioner after booking: history shows names/address captured at booking, while contact changes appear as current contacts. |
| A34 | R01–R40: публичный доступ/guards; K19 restart persistence — инфраструктура, не отдельный route | Restart the demo: changes remain. Public HTTPS catalogs are accessible without login; private accounts/admin require it. No reset is performed without instruction from the project owner. |

## Передача K02–K19

K02–K05 сначала закрывают primitives и одну production/Storybook реализацию. Затем переносить страницы по пакетам, сохраняя alias/admin варианты. Перед каждой реализацией новый автор описания перечисляет ≤10 точных файлов и конкретные существующие команды приёмки. Матрица не разрешает новые зависимости/API/DB и не является ТЗ сразу на все страницы.

Открытый неблокирующий вопрос: окончательный слоган (G11). Для сохранения текущих функций дополнительных решений владельца не требуется. Demo-only функции G01/G02/G05/G10 потребуют отдельного изменения brief; они не скрытые обязательства plan0063.

## Машиночитаемый индекс для сверки

```json
{
  "rows": [
    {
      "id": "R01",
      "route": "/public/locations",
      "page": "LocationSearchPage",
      "source": "apps/web/src/pages/location-search/LocationSearchPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K07",
      "components": [
        "SearchBar",
        "FilterDialog",
        "SpaceCard",
        "Pagination"
      ],
      "acceptance": [
        "A03",
        "A09",
        "A17",
        "A18",
        "A32"
      ]
    },
    {
      "id": "R02",
      "route": "/public/holdings/:id",
      "page": "PublicHoldingPage",
      "source": "apps/web/src/pages/public-holding/PublicHoldingPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K09",
      "components": [
        "LocationGroup",
        "SpaceCard"
      ],
      "acceptance": [
        "A02",
        "A04",
        "A05"
      ]
    },
    {
      "id": "R03",
      "route": "/public/rooms/:id",
      "page": "PublicRoomPage",
      "source": "apps/web/src/pages/public-room/PublicRoomPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K09,K10",
      "components": [
        "TimeSlots",
        "AvailabilityCalendar",
        "BookingSummary"
      ],
      "acceptance": [
        "A02",
        "A04",
        "A05",
        "A12",
        "A13",
        "A14",
        "A15",
        "A16",
        "A17",
        "A18",
        "A22",
        "A32"
      ]
    },
    {
      "id": "R04",
      "route": "/public/practitioners",
      "page": "PractitionerSearchPage",
      "source": "apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K08",
      "components": [
        "SearchBar",
        "FilterDialog",
        "SpecialistCard",
        "Pagination"
      ],
      "acceptance": [
        "A03",
        "A08",
        "A30",
        "A31",
        "A32"
      ]
    },
    {
      "id": "R05",
      "route": "/public/locations/:id",
      "page": "PublicLocationPage",
      "source": "apps/web/src/pages/public-location/PublicLocationPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K09",
      "components": [
        "SpaceCard",
        "SpecialistCard",
        "AvailabilityCalendar",
        "BookingSummary"
      ],
      "acceptance": [
        "A02",
        "A03",
        "A04",
        "A05",
        "A18",
        "A28",
        "A29",
        "A32"
      ]
    },
    {
      "id": "R06",
      "route": "/public/practitioners/:id",
      "page": "PublicPractitionerPage",
      "source": "apps/web/src/pages/public-practitioner/PublicPractitionerPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K09",
      "components": [
        "SpecialistCard",
        "LocationGroup"
      ],
      "acceptance": [
        "A03",
        "A05",
        "A08",
        "A10",
        "A28",
        "A29",
        "A31",
        "A32"
      ]
    },
    {
      "id": "R07",
      "route": "/associations",
      "page": "AssociationsPage",
      "source": "apps/web/src/pages/associations/AssociationsPage.tsx",
      "role": "owner, practitioner, admin",
      "guard": true,
      "package": "K17",
      "components": [
        "Badge",
        "Modal",
        "TextField",
        "Pagination"
      ],
      "acceptance": [
        "A07",
        "A28",
        "A29"
      ]
    },
    {
      "id": "R08",
      "route": "/associations/:id",
      "page": "AssociationsPage",
      "source": "apps/web/src/pages/associations/AssociationsPage.tsx",
      "role": "owner, practitioner, admin",
      "guard": true,
      "package": "K17",
      "components": [
        "Badge",
        "Modal",
        "TextField",
        "Pagination"
      ],
      "acceptance": [
        "A07",
        "A28",
        "A29"
      ]
    },
    {
      "id": "R09",
      "route": "/account/calendar",
      "page": "PractitionerCalendarPage",
      "source": "apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx",
      "role": "practitioner",
      "guard": true,
      "package": "K16",
      "components": [
        "SegmentedControl",
        "IconButton",
        "Badge"
      ],
      "acceptance": [
        "A12",
        "A18",
        "A20",
        "A26",
        "A27"
      ]
    },
    {
      "id": "R10",
      "route": "/rooms/:id/calendar",
      "page": "PractitionerCalendarPage",
      "source": "apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx",
      "role": "practitioner",
      "guard": true,
      "package": "K16",
      "components": [
        "SegmentedControl",
        "IconButton",
        "Badge"
      ],
      "acceptance": [
        "A12",
        "A18",
        "A20",
        "A26",
        "A27"
      ]
    },
    {
      "id": "R11",
      "route": "/locations/:id/calendar",
      "page": "OwnerCalendarPage",
      "source": "apps/web/src/pages/owner-calendar/ui/OwnerCalendarPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K14",
      "components": [
        "SegmentedControl",
        "IconButton",
        "Modal",
        "TextField",
        "Badge"
      ],
      "acceptance": [
        "A19",
        "A24",
        "A25",
        "A26",
        "A27"
      ]
    },
    {
      "id": "R12",
      "route": "/bookings",
      "page": "BookingsPage",
      "source": "apps/web/src/pages/bookings/BookingsPage.tsx",
      "role": "owner, practitioner, admin",
      "guard": true,
      "package": "K11",
      "components": [
        "BookingTable",
        "Pagination",
        "Badge"
      ],
      "acceptance": [
        "A04",
        "A06",
        "A07",
        "A23",
        "A33"
      ]
    },
    {
      "id": "R13",
      "route": "/rooms/:id/book",
      "page": "BookingPage",
      "source": "apps/web/src/pages/booking/ui/BookingPage.tsx",
      "role": "practitioner",
      "guard": true,
      "package": "K10",
      "components": [
        "AvailabilityCalendar",
        "TimeSlots",
        "BookingSummary"
      ],
      "acceptance": [
        "A12",
        "A13",
        "A14",
        "A15",
        "A16",
        "A18",
        "A20",
        "A21",
        "A22"
      ]
    },
    {
      "id": "R14",
      "route": "/bookings/:id",
      "page": "BookingDetailsPage",
      "source": "apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx",
      "role": "owner, practitioner, admin",
      "guard": true,
      "package": "K11",
      "components": [
        "BookingSummary",
        "Badge",
        "Modal",
        "TextField"
      ],
      "acceptance": [
        "A04",
        "A05",
        "A06",
        "A19",
        "A23",
        "A33"
      ]
    },
    {
      "id": "R15",
      "route": "/rooms/:id",
      "page": "RoomPage",
      "source": "apps/web/src/pages/room/ui/RoomPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K12",
      "components": [
        "Badge",
        "Modal",
        "SpaceCard"
      ],
      "acceptance": [
        "A03",
        "A04",
        "A05",
        "A09"
      ]
    },
    {
      "id": "R16",
      "route": "/rooms/:id/edit",
      "page": "RoomEditorPage",
      "source": "apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K12",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox"
      ],
      "acceptance": [
        "A02",
        "A09"
      ]
    },
    {
      "id": "R17",
      "route": "/locations/:locationId/rooms/new",
      "page": "RoomEditorPage",
      "source": "apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K12",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox"
      ],
      "acceptance": [
        "A02",
        "A09"
      ]
    },
    {
      "id": "R18",
      "route": "/rooms/:id/rental-terms",
      "page": "RoomRentalTermsPage",
      "source": "apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K13",
      "components": [
        "TextField",
        "SelectField",
        "Switch"
      ],
      "acceptance": [
        "A13",
        "A15",
        "A16",
        "A17",
        "A19"
      ]
    },
    {
      "id": "R19",
      "route": "/account/profile/schedule",
      "page": "PractitionerSchedulePage",
      "source": "apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx",
      "role": "practitioner",
      "guard": true,
      "package": "K16",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox"
      ],
      "acceptance": [
        "A11",
        "A26",
        "A31"
      ]
    },
    {
      "id": "R20",
      "route": "/admin/practitioners/:id/schedule",
      "page": "PractitionerSchedulePage",
      "source": "apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K16",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox"
      ],
      "acceptance": [
        "A11",
        "A26",
        "A31"
      ]
    },
    {
      "id": "R21",
      "route": "/locations/:id",
      "page": "LocationEditorPage",
      "source": "apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K12",
      "components": [
        "TextField",
        "SelectField",
        "LocationGroup",
        "Modal"
      ],
      "acceptance": [
        "A02",
        "A03",
        "A04",
        "A05",
        "A26"
      ]
    },
    {
      "id": "R22",
      "route": "/holdings/:holdingId/locations/new",
      "page": "LocationEditorPage",
      "source": "apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K12",
      "components": [
        "TextField",
        "SelectField",
        "LocationGroup",
        "Modal"
      ],
      "acceptance": [
        "A02",
        "A03",
        "A04",
        "A05",
        "A26"
      ]
    },
    {
      "id": "R23",
      "route": "/rooms/:id/schedule",
      "page": "RoomSchedulePage",
      "source": "apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K13",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox"
      ],
      "acceptance": [
        "A03",
        "A11",
        "A12",
        "A13",
        "A26"
      ]
    },
    {
      "id": "R24",
      "route": "/locations/:id/schedules",
      "page": "LocationSchedulesPage",
      "source": "apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx",
      "role": "owner, admin",
      "guard": true,
      "package": "K13",
      "components": [
        "LocationGroup",
        "Badge"
      ],
      "acceptance": [
        "A11",
        "A26"
      ]
    },
    {
      "id": "R25",
      "route": "/account/profile/edit",
      "page": "PractitionerEditPage",
      "source": "apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx",
      "role": "practitioner",
      "guard": true,
      "package": "K15",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox",
        "Modal"
      ],
      "acceptance": [
        "A08",
        "A10",
        "A26",
        "A32"
      ]
    },
    {
      "id": "R26",
      "route": "/account/profile",
      "page": "PractitionerPage",
      "source": "apps/web/src/pages/practitioner/ui/PractitionerPage.tsx",
      "role": "practitioner",
      "guard": true,
      "package": "K15",
      "components": [
        "SpecialistCard",
        "Badge",
        "Modal"
      ],
      "acceptance": [
        "A03",
        "A05",
        "A08",
        "A10",
        "A26"
      ]
    },
    {
      "id": "R27",
      "route": "/admin/accounts/:id/practitioner",
      "page": "AdminPractitionerPage",
      "source": "apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K18,K15,K16",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox",
        "Modal"
      ],
      "acceptance": [
        "A01",
        "A03",
        "A05",
        "A08",
        "A10",
        "A26",
        "A32"
      ]
    },
    {
      "id": "R28",
      "route": "/account/holding",
      "page": "HoldingPage",
      "source": "apps/web/src/pages/holding/ui/HoldingPage.tsx",
      "role": "owner",
      "guard": true,
      "package": "K12",
      "components": [
        "OwnerNavigation",
        "LocationGroup",
        "Badge"
      ],
      "acceptance": [
        "A02",
        "A03",
        "A04",
        "A05"
      ]
    },
    {
      "id": "R29",
      "route": "/admin/accounts/:accountId/holding",
      "page": "HoldingPage",
      "source": "apps/web/src/pages/holding/ui/HoldingPage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K12",
      "components": [
        "OwnerNavigation",
        "LocationGroup",
        "Badge"
      ],
      "acceptance": [
        "A02",
        "A03",
        "A04",
        "A05"
      ]
    },
    {
      "id": "R30",
      "route": "/account/holding/edit",
      "page": "HoldingEditPage",
      "source": "apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx",
      "role": "owner",
      "guard": true,
      "package": "K12",
      "components": [
        "TextField"
      ],
      "acceptance": [
        "A02"
      ]
    },
    {
      "id": "R31",
      "route": "/admin/accounts/:accountId/holding/edit",
      "page": "HoldingEditPage",
      "source": "apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K12",
      "components": [
        "TextField"
      ],
      "acceptance": [
        "A02"
      ]
    },
    {
      "id": "R32",
      "route": "/admin/catalogs/services",
      "page": "AdminServicesPage",
      "source": "apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K18",
      "components": [
        "TextField",
        "SelectField",
        "Checkbox",
        "Modal",
        "Badge"
      ],
      "acceptance": [
        "A08",
        "A09"
      ]
    },
    {
      "id": "R33",
      "route": "/admin/catalogs/activities",
      "page": "AdminActivitiesPage",
      "source": "apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K18",
      "components": [
        "TextField",
        "Modal",
        "Badge"
      ],
      "acceptance": [
        "A08"
      ]
    },
    {
      "id": "R34",
      "route": "/admin/catalogs/equipment",
      "page": "AdminEquipmentPage",
      "source": "apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K18",
      "components": [
        "TextField",
        "Modal",
        "Badge"
      ],
      "acceptance": [
        "A09"
      ]
    },
    {
      "id": "R35",
      "route": "/admin/accounts",
      "page": "AdminAccountsPage",
      "source": "apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx",
      "role": "admin",
      "guard": true,
      "package": "K18",
      "components": [
        "TextField",
        "SelectField",
        "Modal",
        "Badge",
        "Pagination"
      ],
      "acceptance": [
        "A01",
        "A04",
        "A06",
        "A07"
      ]
    },
    {
      "id": "R36",
      "route": "*",
      "page": "NotFoundPage",
      "source": "apps/web/src/app/NotFoundPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K06",
      "components": [
        "EmptyState",
        "Button"
      ],
      "acceptance": [
        "A34"
      ]
    },
    {
      "id": "R37",
      "route": "/",
      "page": "HomePage",
      "source": "apps/web/src/pages/home/ui/HomePage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K06",
      "components": [
        "TopNav",
        "SearchBar",
        "RoleChooser"
      ],
      "acceptance": [
        "A01",
        "A17",
        "A30",
        "A31",
        "A32"
      ]
    },
    {
      "id": "R38",
      "route": "/login",
      "page": "LoginPage",
      "source": "apps/web/src/pages/login/LoginPage.tsx",
      "role": "guest, owner, practitioner, admin",
      "guard": false,
      "package": "K06",
      "components": [
        "RoleChooser",
        "TextField",
        "Button",
        "Alert"
      ],
      "acceptance": [
        "A01"
      ]
    },
    {
      "id": "R39",
      "route": "/account",
      "page": "AccountPage",
      "source": "apps/web/src/pages/account/AccountPage.tsx",
      "role": "owner, practitioner, admin",
      "guard": true,
      "package": "K06",
      "components": [
        "OwnerNavigation",
        "LocationGroup",
        "Badge"
      ],
      "acceptance": [
        "A01",
        "A26"
      ]
    },
    {
      "id": "R40",
      "route": "/account/password",
      "page": "PasswordPage",
      "source": "apps/web/src/pages/password/PasswordPage.tsx",
      "role": "owner, practitioner, admin",
      "guard": true,
      "package": "K06",
      "components": [
        "TextField",
        "Button",
        "Alert"
      ],
      "acceptance": [
        "A01"
      ]
    }
  ],
  "kit": [
    {
      "name": "Button",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.stories.jsx",
      "uses": [
        "R36",
        "R38",
        "R40"
      ]
    },
    {
      "name": "IconButton",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.stories.jsx",
      "uses": [
        "R09",
        "R10",
        "R11"
      ]
    },
    {
      "name": "TextField",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.stories.jsx",
      "uses": [
        "R07",
        "R08",
        "R11",
        "R14",
        "R16",
        "R17",
        "R18",
        "R19",
        "R20",
        "R21",
        "R22",
        "R23",
        "R25",
        "R27",
        "R30",
        "R31",
        "R32",
        "R33",
        "R34",
        "R35",
        "R38",
        "R40"
      ]
    },
    {
      "name": "SelectField",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.stories.jsx",
      "uses": [
        "R16",
        "R17",
        "R18",
        "R19",
        "R20",
        "R21",
        "R22",
        "R23",
        "R25",
        "R27",
        "R32",
        "R35"
      ]
    },
    {
      "name": "Checkbox",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.stories.jsx",
      "uses": [
        "R16",
        "R17",
        "R19",
        "R20",
        "R23",
        "R25",
        "R27",
        "R32"
      ]
    },
    {
      "name": "Switch",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.stories.jsx",
      "uses": [
        "R18"
      ]
    },
    {
      "name": "Badge",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.stories.jsx",
      "uses": [
        "R07",
        "R08",
        "R09",
        "R10",
        "R11",
        "R12",
        "R14",
        "R15",
        "R24",
        "R26",
        "R28",
        "R29",
        "R32",
        "R33",
        "R34",
        "R35",
        "R39"
      ]
    },
    {
      "name": "SegmentedControl",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.stories.jsx",
      "uses": [
        "R09",
        "R10",
        "R11"
      ]
    },
    {
      "name": "Pagination",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.stories.jsx",
      "uses": [
        "R01",
        "R04",
        "R07",
        "R08",
        "R12",
        "R35"
      ]
    },
    {
      "name": "Modal",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.stories.jsx",
      "uses": [
        "R07",
        "R08",
        "R11",
        "R14",
        "R15",
        "R21",
        "R22",
        "R25",
        "R26",
        "R27",
        "R32",
        "R33",
        "R34",
        "R35"
      ]
    },
    {
      "name": "Alert",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.stories.jsx",
      "uses": [
        "R38",
        "R40"
      ]
    },
    {
      "name": "Skeleton",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.stories.jsx",
      "uses": []
    },
    {
      "name": "EmptyState",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.stories.jsx",
      "uses": [
        "R36"
      ]
    },
    {
      "name": "TopNav",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.stories.jsx",
      "uses": [
        "R37"
      ]
    },
    {
      "name": "RoleChooser",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.stories.jsx",
      "uses": [
        "R37",
        "R38"
      ]
    },
    {
      "name": "SearchBar",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.stories.jsx",
      "uses": [
        "R01",
        "R04",
        "R37"
      ]
    },
    {
      "name": "FilterDialog",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.stories.jsx",
      "uses": [
        "R01",
        "R04"
      ]
    },
    {
      "name": "TimeSlots",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.stories.jsx",
      "uses": [
        "R03",
        "R13"
      ]
    },
    {
      "name": "AvailabilityCalendar",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.stories.jsx",
      "uses": [
        "R03",
        "R05",
        "R13"
      ]
    },
    {
      "name": "BookingSummary",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.stories.jsx",
      "uses": [
        "R03",
        "R05",
        "R13",
        "R14"
      ]
    },
    {
      "name": "SpaceCard",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.stories.jsx",
      "uses": [
        "R01",
        "R02",
        "R05",
        "R15"
      ]
    },
    {
      "name": "SpecialistCard",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.stories.jsx",
      "uses": [
        "R04",
        "R05",
        "R06",
        "R26"
      ]
    },
    {
      "name": "OwnerNavigation",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.stories.jsx",
      "uses": [
        "R28",
        "R29",
        "R39"
      ]
    },
    {
      "name": "LocationGroup",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.stories.jsx",
      "uses": [
        "R02",
        "R06",
        "R21",
        "R22",
        "R24",
        "R28",
        "R29",
        "R39"
      ]
    },
    {
      "name": "BookingTable",
      "src": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.tsx",
      "story": "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.stories.jsx",
      "uses": [
        "R12"
      ]
    }
  ],
  "sourceRefs": [
    "apps/web/src/app/router.tsx",
    "apps/web/src/app/AuthRoute.tsx",
    "apps/web/src/app/AppLayout.tsx",
    "apps/web/src/app/NotFoundPage.tsx",
    "artifacts/design-round4-2026-11-04/anthropic/routes.json",
    "artifacts/design-round4-2026-11-04/anthropic/routes.js",
    "artifacts/design-round4-2026-11-04/anthropic/app.js",
    "artifacts/design-round4-2026-11-04/anthropic/round4.js",
    "artifacts/design-round4-2026-11-04/anthropic/controls.js",
    "artifacts/design-round4-2026-11-04/anthropic/design-plan.md",
    "artifacts/design-round4-2026-11-04/anthropic/feedback-coverage.md",
    "artifacts/design-round4-2026-11-04/anthropic/skill-effect.md",
    "artifacts/anthropic-ui-kit-2026-11-05/src/index.ts",
    "apps/web/src/pages/location-search/LocationSearchPage.tsx",
    "apps/web/src/features/auth/model/use-session.ts",
    "apps/web/src/features/auth/model/use-auth-actions.ts",
    "apps/web/src/features/location-search/model/search-params.ts",
    "apps/web/src/features/location-search/model/use-location-search.ts",
    "apps/web/src/features/auth/api/auth.ts",
    "apps/web/src/features/location-search/api/search.ts",
    "apps/web/src/features/location-search/model/use-city-search.ts",
    "apps/web/src/pages/public-holding/PublicHoldingPage.tsx",
    "apps/web/src/features/public-places/model/use-public-place.ts",
    "apps/web/src/features/public-places/api/public-places.ts",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx",
    "apps/web/src/features/public-availability/model/use-public-availability.ts",
    "apps/web/src/features/public-availability/api/public-availability.ts",
    "apps/web/src/features/booking/model/use-booking.ts",
    "apps/web/src/features/public-availability/model/use-availability-context.ts",
    "apps/web/src/features/booking/model/booking-display.ts",
    "apps/web/src/features/booking/api/booking.ts",
    "apps/web/src/features/booking/model/booking-actions.ts",
    "apps/web/src/features/booking/model/use-public-booking.ts",
    "apps/web/src/features/public-availability/model/reveal-selection.ts",
    "apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx",
    "apps/web/src/features/practitioner-search/model/search-params.ts",
    "apps/web/src/features/practitioner-search/model/use-practitioner-search.ts",
    "apps/web/src/features/practitioner-search/api/search.ts",
    "apps/web/src/features/practitioner-search/model/use-public-city-search.ts",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx",
    "apps/web/src/features/public-associations/model/use-public-associations.ts",
    "apps/web/src/features/public-associations/api/public-associations.ts",
    "apps/web/src/pages/public-practitioner/PublicPractitionerPage.tsx",
    "apps/web/src/pages/associations/AssociationsPage.tsx",
    "apps/web/src/features/associations/model/use-associations.ts",
    "apps/web/src/features/associations/model/labels.ts",
    "apps/web/src/features/associations/api/associations.ts",
    "apps/web/src/pages/practitioner-calendar/ui/PractitionerCalendarPage.tsx",
    "apps/web/src/features/practitioner-calendar/model/use-practitioner-calendar.ts",
    "apps/web/src/features/practitioner-calendar/api/calendar.ts",
    "apps/web/src/pages/owner-calendar/ui/OwnerCalendarPage.tsx",
    "apps/web/src/features/owner-calendar/model/use-owner-calendar.ts",
    "apps/web/src/features/owner-calendar/api/owner-calendar.ts",
    "apps/web/src/features/owner-calendar/model/use-calendar-actions.ts",
    "apps/web/src/features/owner-calendar/model/use-block-form.ts",
    "apps/web/src/pages/bookings/BookingsPage.tsx",
    "apps/web/src/features/manage-bookings/model/use-servicing.ts",
    "apps/web/src/features/manage-bookings/model/booking-state.ts",
    "apps/web/src/features/manage-bookings/model/use-booking-clock.ts",
    "apps/web/src/features/manage-bookings/model/use-bookings.ts",
    "apps/web/src/features/manage-bookings/api/servicing.ts",
    "apps/web/src/features/manage-bookings/api/bookings.ts",
    "apps/web/src/pages/booking/ui/BookingPage.tsx",
    "apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx",
    "apps/web/src/pages/room/ui/RoomPage.tsx",
    "apps/web/src/features/view-room/model/use-room.ts",
    "apps/web/src/features/publication/model/use-publication.ts",
    "apps/web/src/features/view-room/api/room.ts",
    "apps/web/src/features/publication/api/publication.ts",
    "apps/web/src/features/publication/model/readiness-links.ts",
    "apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx",
    "apps/web/src/features/room-editor/model/use-room-editor.ts",
    "apps/web/src/features/room-editor/model/use-room-form.ts",
    "apps/web/src/features/room-editor/api/rooms.ts",
    "apps/web/src/pages/room-rental-terms/ui/RoomRentalTermsPage.tsx",
    "apps/web/src/features/room-rental-terms/model/use-room-rental-terms.ts",
    "apps/web/src/features/room-rental-terms/model/use-rental-terms-editor.ts",
    "apps/web/src/features/room-rental-terms/api/room-rental-terms.ts",
    "apps/web/src/features/room-rental-terms/model/rental-terms-draft.ts",
    "apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx",
    "apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts",
    "apps/web/src/features/practitioner-schedule/api/schedule.ts",
    "apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts",
    "apps/web/src/features/practitioner-schedule/model/schedule-draft.ts",
    "apps/web/src/pages/location-editor/ui/LocationEditorPage.tsx",
    "apps/web/src/features/location-editor/model/use-editor.ts",
    "apps/web/src/features/location-rooms/model/use-location-rooms.ts",
    "apps/web/src/features/location-editor/api/editor.ts",
    "apps/web/src/features/location-editor/model/use-location-form.ts",
    "apps/web/src/features/location-rooms/api/rooms.ts",
    "apps/web/src/features/location-editor/model/use-address.ts",
    "apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx",
    "apps/web/src/features/room-schedule/model/use-room-schedule.ts",
    "apps/web/src/features/room-schedule/api/room-schedule.ts",
    "apps/web/src/features/room-schedule/model/use-schedule-editor.ts",
    "apps/web/src/features/room-schedule/model/use-location-address.ts",
    "apps/web/src/features/room-schedule/model/schedule-draft.ts",
    "apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx",
    "apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx",
    "apps/web/src/features/practitioner-editor/model/use-profile.ts",
    "apps/web/src/features/practitioner-editor/api/profile.ts",
    "apps/web/src/features/practitioner-editor/model/use-profile-form.ts",
    "apps/web/src/features/practitioner-editor/model/use-profile-activities.ts",
    "apps/web/src/features/practitioner-editor/model/use-profile-offerings.ts",
    "apps/web/src/features/practitioner-editor/model/service-input.ts",
    "apps/web/src/pages/practitioner/ui/PractitionerPage.tsx",
    "apps/web/src/features/view-practitioner/model/use-profile.ts",
    "apps/web/src/features/view-practitioner/api/profile.ts",
    "apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx",
    "apps/web/src/features/practitioner-city/model/use-city-search.ts",
    "apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts",
    "apps/web/src/features/practitioner-city/api/practitioner-city.ts",
    "apps/web/src/pages/holding/ui/HoldingPage.tsx",
    "apps/web/src/features/view-holding/model/use-holding.ts",
    "apps/web/src/features/view-holding/api/holding.ts",
    "apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx",
    "apps/web/src/features/edit-holding/model/use-holding.ts",
    "apps/web/src/features/edit-holding/api/holding.ts",
    "apps/web/src/pages/admin-services/ui/AdminServicesPage.tsx",
    "apps/web/src/features/admin-services/model/use-services.ts",
    "apps/web/src/features/admin-services/api/services.ts",
    "apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx",
    "apps/web/src/features/admin-activities/model/use-activities.ts",
    "apps/web/src/features/admin-activities/api/activities.ts",
    "apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx",
    "apps/web/src/features/admin-equipment/model/use-equipment.ts",
    "apps/web/src/features/admin-equipment/api/equipment.ts",
    "apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx",
    "apps/web/src/features/admin-accounts/model/use-admin-accounts.ts",
    "apps/web/src/features/account-lifecycle/model/use-account-lifecycle.ts",
    "apps/web/src/features/admin-accounts/api/admin-accounts.ts",
    "apps/web/src/features/account-lifecycle/api/lifecycle.ts",
    "apps/web/src/pages/home/ui/HomePage.tsx",
    "apps/web/src/pages/login/LoginPage.tsx",
    "apps/web/src/pages/account/AccountPage.tsx",
    "apps/web/src/pages/password/PasswordPage.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Button.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/IconButton.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/TextField.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/SelectField.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Checkbox.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Switch.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Badge.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/SegmentedControl.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Pagination.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Modal.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Alert.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/Skeleton.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/core/EmptyState.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TopNav.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/RoleChooser.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SearchBar.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/FilterDialog.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/TimeSlots.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/AvailabilityCalendar.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingSummary.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpaceCard.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/SpecialistCard.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/OwnerNavigation.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/LocationGroup.stories.jsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.tsx",
    "artifacts/anthropic-ui-kit-2026-11-05/src/patterns/BookingTable.stories.jsx"
  ]
}
```

## Уточнение K06d при чтении исходников
ChangePasswordForm очищает оба password поля до await, включая случай серверной ошибки. Это существующее безопасное поведение сохраняется; общая формулировка о сохранении draft при ошибке не применяется к password значениям. Обычные dirty forms сохраняют свои действующие правила.
