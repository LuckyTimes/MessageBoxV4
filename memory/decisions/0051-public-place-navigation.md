# 0051. Публичная навигация площадок

Status: Accepted, 2026-11-02; владелец: «да».

Контекст: public holding DTO не содержит локаций, поиск пагинирован.
Решение: optional UUID holdingId/locationId в LocationSearchQuery, оба AND до total/offset. Существующая visibility/цены не меняются; неизвестный/скрытый родитель даёт пустой поиск, public page — прежний404.
Последствия: полные списки без скачивания всего каталога, совместимость старых запросов. Нет новых endpoints/таблиц/dependencies.
