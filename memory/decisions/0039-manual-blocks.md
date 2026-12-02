# 0039. М33 — ручные блокировки
- Status: Accepted by owner, 2026-11-02 («1 ок / 2. ок»).
- Related: plan0030; ADR0011/0012/0024/0038; BLK01/02, A24/A25.
## Decision
Rentals владеет manual_blocks: UUID id/roomId, start/end timestamptz, обязательный trim comment
1–2000 Unicode символов, removedAt nullable, createdAt/updatedAt. Снятие логическое; интервал immutable.
Private owner/admin GET/POST rooms/:roomId/manual-blocks и PATCH/DELETE .../:blockId.
GET paginated history; PATCH только comment; DELETE возвращает сохранённую снятую запись.
Активный owner управляет своей комнатой; admin по текущим account policies (deleted owner write запрещён).
Мастер/гость не получают endpoints или комментарии. Ошибки следуют текущему HTTP mapping.
Создание start>=now/end>start и location-local 15-minute grid; без hours/horizon/min/max.
До end можно менять comment/снимать, включая in-progress; при now>=end или после снятия запись read-only.
BusinessUnitOfWork/WriteContext ADR0012 используется всеми mutations; auth/geography/time проверяются после lock.
Отдельный ManualBlocksFacade экспортирует команды/history и активные интервалы без comments для occupancy.
Intervals читаются в переданном TransactionContext, не отдельной транзакцией.
## Consequences
Снятие не удаляет историю. Перекрытия не сливаются и не отменяют существующие брони.
М33 backend/contracts реализуется сейчас; реальная A24 booking preservation/confirmation race
остаётся зависимой приёмкой М29. Не объявлять полный Done до неё. Calendar UI — М42.
