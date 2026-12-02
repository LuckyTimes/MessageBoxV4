# 0035. М27 — private rental settings
- Status: Accepted by owner, 2026-11-02.
- Authority: «да без конфликтов последнее побеждает» в ответ на предложение plan0027.
- Related: ADR0026/0031, plan0027.

## Decision
Расширяется существующая rentals.room_settings: nullable bigint base_price_minor/base_duration_minutes/default_servicing_minutes, nullable integer minimum/maximum_duration_minutes; horizon сохраняет default30. RUB фиксирован контрактом. Цена ограничена PostgreSQL bigint9223372036854775807 до записи; domain М26 не ограничивается. Bigint minutes отображаются в safe integer, как разрешено ADR0031.
GET/PUT /api/v1/rooms/:id/rental-terms используют существующие DTO М26. Префикс v1 соответствует всем business endpoints проекта (в draft плане он был сокращён).
PUT полностью и атомарно заменяет условия под существующим business write-lock; последнее выполненное сохранение побеждает, нет revision и409. Authorize/ownership проверяются внутри transaction после lock. Owner своей комнаты/admin; существующие blocked/deleted политики не меняются.
Форма RUB принимает до двух десятичных знаков без округления, сохраняет null draft и не привязывает tariff base к шагу старта15.
## Consequences
Нет новых dependencies или бронирования/availability. Миграция продолжает локальную pending цепочку, проверяется на owned DB; публикация потребует согласованной цепочки всего pending дерева. Demo DB не мигрируется этим этапом.
