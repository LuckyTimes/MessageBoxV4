# 0040. Confirmation persistence и private HTTP
- Status: Accepted
- Date: 2026-11-02
- Authority: владелец принял Scope/контракт плана0031 ответом «да ок, давай».
- Related: ADR0011/0012/0038; plan0031-m29-booking-confirmation.

## Decision
Private POST /api/v1/booking-confirmations: attemptId/roomId/start/end/confirmedTotalMinor.
Actor из session; active practitioner; current auth повторяется под общим lock.
HTTP200 confirmed/bookingId/accepted interval/price/terms/snapshots; terminal business rejection HTTP409,
PRICE_CHANGED содержит quote; payload mismatch HTTP409. Ошибки формы/auth — существующий протокол.
Нормализовать UUID lower-case, instants UTC ISO, копейки canonical decimal до сравнения payload.
rentals.bookings: UUID id/room/location/holding/owner/practitionerAccount/profile IDs,
timestamptz start/end, bigint total, integer servicing duration, JSON snapshots terms/names/address/zone.
isCancelled boolean начинает false; lifecycle mutations относятся к последующим пакетам.
operations.confirmation_attempts: actor+attempt UUID unique, normalized request JSON и typed terminal result JSON.
Модуль rentals владеет booking/occupancy; operations — orchestration/attempts.
Текущий lock/context используется без замены; попытка и booking коммитятся вместе.
Цена хранится bigint в bookings; JSON/HTTP money — decimal strings без float.
Результат replay сохраняет исходные данные, текущая авторизация обязательна.
Нет TTL, nested transactions, независимого servicing record, payment/hold.
T02 — существующий Docker/PostgreSQL/Vitest; owned DB и журнал восстановления на local.
Во время реализации М33 добавлен параллельно: adapter читает ManualBlocksFacade.activeIntervals в том же context; реальные block races входят в приёмку.
## Consequences
М30 сможет использовать контракт; М31/М32/М35 используют ту же booking identity и transaction boundary.
М29 не предоставляет UI/details endpoints и не объявляет будущие lifecycle tests выполненными.

## Accepted amendment — total beyond int64
2026-11-02: владелец явно разрешил numeric(30,0) для итоговой цены (исключение rules/database.md).
Максимальный допустимый тариф int64 за15 минут ×1440/15 даёт 885443715538058477472 копеек.
PostgreSQL numeric(30,0), Drizzle numeric mode bigint (проверены installed0.45.4 types).
Domain использует bigint, HTTP/receipt strings; float не вводится. Base tariff остаётся bigint.
Generated0015 не переписывается после тестового применения: отдельная additive widening migration.

## GitHub publication — 2026-11-02
Canonical generated0014_m29_booking_confirmation +0015_m29_exact_total продолжают published0013 М33. Исторические0015/0016 выше относятся к первоначальной локальной приёмке; их pending overlay сохранён вне коммита. Exact publication-tree проверки и evidence: .cache/m29/publication/.
