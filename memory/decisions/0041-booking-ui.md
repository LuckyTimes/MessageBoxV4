# 0041. М30 — preview и details брони
- Status: Accepted
- Date: 2026-11-02
- Authority: владелец ответил «отлично делай» на API/Scope плана0032.
## Decision
POST /api/v1/booking-quotes: practitioner + origin guard, roomId/start/end,
HTTP200 available with quote/timezone/names либо HTTP409 rejected/code.
Read-only repeatable-read UoW, единый evaluator М28; нет holds/attempt writes.
GET /api/v1/bookings/:id: authenticated participant по сохранённому account ID
либо admin. Чужая/несуществующая бронь — одинаковый404. Видимость страницы не gate.
Details содержит immutable snapshots/terms/price и текущие effective location contacts,
practitioner contacts и location timezone. isCancelled читает существующий persisted флаг.
Booking domain/persistence остаётся в rentals; composition — operations.
UI /rooms/:id/book загружает существующий public room/location context для location zone;
оно не открывает owner/admin private page. /bookings/:id работает при direct reload.
Подтверждение использует М29 HTTP200/409, same attemptId при technical retry;
PRICE_CHANGED — отдельный клик и новый attemptId. HTTP client принимает typed409
только при явном выборе caller, session invalidation и прочие ошибки сохраняются.
Ввод local datetime переводится через установленный Luxon с явной location zone,
без browser timezone и без округления. Деньги форматируются через BigInt.
## Consequences
Нет новых dependency/schema migrations. Public catalog, cancellation, calendars — отдельные пакеты.
Acceptance использует существующие Docker/Make, owned PostgreSQL fixtures, Chromium и Storybook.
