# 0045. М42 — приватный календарь локации
- Status: Accepted
- Date: 2026-11-02
- Authority: согласованный владельцем полный М42 backend/contracts/UI/checks.

GET /api/v1/locations/:id/calendar?start=<ISO>&end=<ISO> возвращает название,
текущую зону города (null до заполнения), все комнаты локации и события пересекающие
полуоткрытый диапазон до43 суток. Авторизация через PlacesAccessPolicy под read UoW,
затем rentals читает только свои таблицы. Никаких cross-schema joins.
booking и servicing раздельные события с bookingId; manual-block с blockId/comment.
Отменённые/удалённые записи исключаются; прошедшая занятость остаётся.
Точные start/end не обрезаются диапазоном. Серверный query ограничивает диапазон,
ничего не скрывается только CSS. Ответ no-store.
Ручные блоки используют принятые М33 endpoints и правила, детали/сокращение
обслуживания — существующую страницу брони. Свободная ячейка не гарантия availability.
UI использует принятый ADR0015 localizer и реальные instants; runtime перенос
существующих RBC/Luxon одобрен. М07 probe сохранён, М43 shared adapter не меняется.
