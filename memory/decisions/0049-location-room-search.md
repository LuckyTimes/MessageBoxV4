# 0049. М39a — публичный поиск локаций/комнат
- Status: Accepted, 2026-11-02.
- Authority: поручение М39a и ответ владельца: показывать только то, что мастер сможет забронировать.
- Plan: ../plans/0038-m39a-location-room-search.md

## Decision
GET /api/v1/public/locations: город, оборудование AND, локальный start в зоне выбранного города, durationMinutes (default60), пагинация. DTO — публичные локации с matching rooms без цен. Персональная доступность только из действительной server-side practitioner session; гости получают общую доступность. Query не принимает identity/zone/visibility flags.
Составной read snapshot через BusinessUnitOfWork; отдельные пакетные фасады places/rentals/accounts читают свои схемы. operations использует действующие evaluateVisibility/evaluateAvailability. Нет новых таблиц, библиотек или конкурентной записи.
Порядок createdAt ASC/id ASC; фильтрация до pagination. Без start availability=not_checked. Пустая локация видима в общем каталоге, но не соответствует room-фильтрам.

## Consequences
Временной поиск — текущая возможность аренды, не резерв и не обещание успешного подтверждения позже. Проверки М39a включают A03/A17/A18/A20, privacy и реальную БД. М39b добавляет цены; М40 — UI. Не изменять существующие booking/public-page contracts.
