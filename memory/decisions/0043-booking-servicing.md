# 0043. М32 — сокращение обслуживания брони
- Status: Accepted
- Authority: владелец согласовал Scope/API ответом «ok» 2026-11-02.
- Related: ADR0012, ADR0040–0042, SRV-01, ACC-02.

## Decision
POST /api/v1/bookings/:id/servicing {servicingMinutes}; integer >=0 кратно15.
200 {bookingId, servicingMinutes, servicingEnd ISO}. Private session/origin guards, no-store.
Хозяин своей брони и admin; мастер только читает. Для чужой/отсутствующей записи одинаковый404.
Общий write lock ADR0012 → повторная auth → чтение брони → Date.now().
Только non-cancelled, строгое уменьшение, now < end + current servicingMinutes.
Равное значение/увеличение/завершение дают409; malformed body400.
Меняется только servicingMinutes и updatedAt. Terms/price/rental interval/snapshots/receipt неизменны.
Миграция не нужна. Существующая occupancy читает servicingMinutes.
UI в details М30, вход из списка М31. Owner/admin form; остальные read-only.
Mutation без retry; по завершении/ошибке перечитать booking queries, показать ошибку без ложного успеха.
Новые dependencies, standalone servicing lifecycle, календарь, demo/commit/push не входят.

## Consequences
Сокращение до нового конца в прошлом разрешено, пока прежний конец не наступил.
Сетевой повтор не идемпотентен: равное значение отклоняется; UI перечитывает результат
и требует нового явного действия. Конкурентные уменьшения не могут увеличить актуальное значение.
