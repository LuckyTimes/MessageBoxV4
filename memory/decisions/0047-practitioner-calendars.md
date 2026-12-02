# 0047. Календари мастера на общей основе М42
- Status: Accepted
- Date: 2026-11-02
- Authority: владелец принял полный backend/UI/checks М43 и поручил переиспользовать М42.

## Decision
Общий shared/calendar предоставляет grid, навигацию, explicit-zone localizer и оформление для М42/М43. Owner-only ресурсы/действия остаются адаптером. Runtime зависимости уже установлены М42, новых нет.

GET /api/v1/practitioners/me/calendar?start=&end= — practitioner only, текущая profile-city timezone и свои booking events (id, roomId, locationId, snapshot roomName/locationName, start/end, durationMinutes, isCancelled).
GET /api/v1/rooms/:id/booking-calendar?start=&end= — practitioner only, видимая комната активного хозяина; roomId/name/locationName/timezone и события только start/end/title=Занято.
Оба: no-store, строгий query с диапазоном >0 и <=43 дней, half-open overlap, повторная авторизация внутри read UoW. Личный календарь сохраняет отменённые события с пометкой, не трактует их как занятость; закрытие комнаты/блокировка хозяина не отнимает свою историю. Нет cross-schema joins.

## Consequences
OwnerCalendarFacade переиспользуется только внутри сервера; наружу отдаётся новый allow-list DTO без исходных id/kind/comment. Пустая ячейка не обещает доступность: выбранный интервал передаётся М30, общий quote/confirm проверяет расписание, servicing, horizon, конфликты и цену. Отдельных правил availability нет. Ссылки выбора содержат только instants; клиент не подтверждает бронь автоматически. М42 приёмка повторяется после извлечения общего UI.
