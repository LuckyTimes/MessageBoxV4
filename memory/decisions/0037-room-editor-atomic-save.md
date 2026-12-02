# 0037. Единое сохранение комнаты
Status: Accepted, 2026-11-02.
## Context
Владелец требует одну кнопку сохранения на одной странице М21. Два PATCH допускают частичный успех.
## Decision
Аддитивно расширить PATCH /rooms/:id optional equipmentChanges с существующим delta contract addIds/removeIds.
UpdateRoomUseCase проверяет actor/room/equipment и сохраняет content+equipment в одной BusinessUnitOfWork.
Обычные content PATCH и отдельный equipment PATCH совместимы. Новых dependencies/таблиц нет.
Клиент сравнивает видимый выбор с исходным, не посылает удаления скрытых links. Ответ принимается только после commit.
Приватные routes: /locations/:id/rooms/new, /rooms/:id, /rooms/:id/edit, owner/admin.
Карточки композируются существующей location-editor page. М24/М27 доступны по ссылкам; public М34/М40, booking М30, media B009.
## Consequences
Сбой любой записи откатывает всё; UI сохраняет ввод и не показывает ложный успех. Content сохраняется last-write-wins, equipment delta сохраняет независимые изменения, как в М20.
