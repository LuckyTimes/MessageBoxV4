# 0036. М34 — публикация и вычисляемая видимость
- Status: Accepted
- Date: 2026-11-02
- Authority: владелец подтвердил предложения plan0028 ответом «da».
## Decision
Каждая страница хранит published=false; location/room дополнительно closed=false.
Миграция не публикует существующие private drafts. Effective visibility вычисляется из own flags,
readiness, parent и active account; own flags не сбрасываются при потере готовности/видимости родителя.
Публикация неготовой страницы отклоняется; hidden parent не запрещает сохранить её own publication.
Обычное открытие не публикует и не отменяет брони; восстановление учитывает сохранённые child states.
PUT /api/v1/{holdings|locations|rooms|practitioners}/:id/publication {published:boolean};
PUT /api/v1/{locations|rooms}/:id/closure {closed:boolean}; LWW в общем write-lock ADR0012.
GET /api/v1/public/{holdings|locations|rooms|practitioners}/:id — только safe public DTO.
Hidden/missing дают один404 «Страница недоступна», Cache-Control:no-store; UUID стабилен.
Private GET publication возвращает own/effective state и причины неготовности по существующим правам.
Public static map также проверяет location visibility. Никакого public media bypass.
## Consequences
Бриф VIS-01–03 сохраняется. М34 — backend; public web UI, associations и cancellation orchestration
остаются отдельными пакетами. Связанные bookings не модифицируются; реальные booking integration gates
нельзя отмечать проверенными до реализации соответствующих пакетов.
