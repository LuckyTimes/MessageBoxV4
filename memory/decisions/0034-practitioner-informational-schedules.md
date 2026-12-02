# 0034. М25 — информационные часы мастера
- Status: Accepted by owner, 2026-11-02.
- Authority: «да» на atomic weekly/exceptions snapshot, last-write-wins и предложенный GET/PUT API.
- References: ADR0011/0012/0024, plan0024, SCH-03/05.

Practitioners владеет JSONB snapshot weekly/exceptions в informational_schedules (profile UUID).
Отсутствие snapshot = пустые часы. Даты YYYY-MM-DD, ISO weekdays1..7, local minutes0..1440,
end1440 означает конец дня. Normalize overlap/adjacency без потери перерывов.
Exception заменяет неделю; [] закрывает дату, удаление возвращает неделю.
Домен независим от rentals/rooms/bookings/associations. Один atomic PUT, LWW без revision/409.
GET/PUT practitioners/mine/schedule и admin/practitioners/:id/schedule под api/v1.
Request {weekly,exceptions}, response {practitionerId,name,city,schedule}.
Auth/profile access и актуальный город проверяются внутри общей транзакции ADR0012.
Legacy city=null допускает чтение пустого/сохранённого snapshot, запись требует city (422).
Нет city gate для кабинета. Zone не принимается от клиента. Смена города не меняет local clocks.
Private UI /account/profile/schedule и /admin/practitioners/:id/schedule; private profile
показывает информационные часы с зоной, не обещая свободную запись. Public — М34, search — М41a.
Owned API/browser/restart/upgrade/Storybook acceptance; никаких demo resets, новых dependencies.
