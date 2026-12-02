# 0042. М31 — отмена и приватный список
- Status: Accepted
- Authority: владелец принял минимальный список/API/UI ответом «ок» и поручил продолжить М31 после М30.
- Date: 2026-11-02

## Decision
Следовать V11/V12 ADR0012. POST /api/v1/bookings/:id/cancellation {reason},
session/origin guards; повторная авторизация под общим write lock, затем decisionAt.
Owner/practitioner только собственная start>decisionAt; admin non-cancelled end>decisionAt.
Чужая/отсутствующая запись — одинаковый404. Повтор отмены возвращает прежнюю историю,
не переписывая причину/автора/время. Blank reason запрещён, максимум2000 символов.
В bookings добавить nullable cancellation JSON с actorId, actorRole, cause (ordinary/admin),
reason, cancelledAt ISO; isCancelled и metadata меняются атомарно. Интервал/terms/price/receipt не меняются.
GET /api/v1/bookings?offset=0&limit=20: private participant filter в SQL, admin видит все;
order createdAt DESC,id DESC, limit1..100. Нет контактов в списке.
Details М30 расширяется optional cancellation для совместимости сохранённых story fixtures.
UI /bookings с входом из account и details; форма отмены встроена в details,
после успеха обновляет details/list. Решение о разрешении отмены всегда принимает сервер.
Новые зависимости/демо миграции/commit/push не входят. Generated additive migration,
проверка на принадлежащей тесту DB и upgrade; существующая migration overlay сохраняется.

## Consequences
Остальные occupancy queries уже исключают isCancelled. Booking history доступна сторонам
после скрытия страницы. Полные lifecycle М35 и shortening М32 остаются отдельно.
