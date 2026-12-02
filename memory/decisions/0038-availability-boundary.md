# 0038. М28 — граница общего механизма availability

- Status: Accepted by owner, 2026-11-02.
- Authority: ответы «lf», «da» на контрактный вопрос плана0029.
- Related: ADR0011/0012/0024/0031; BKG-03; plan0029.

## Decision
- rentals владеет чистой evaluateAvailability и одним application entry point CheckAvailability.
- AvailabilityFacts читает readonly snapshot в переданном TransactionContext:
  schedule, terms, zone, ownerCanRent, roomIsVisible, roomBookings, manualBlocks,
  practitioner (null для неперсонального чтения, иначе canBook + rental-only bookings).
- AvailabilityQuery содержит roomId, явный practitionerId|string|null, start/end/now в epoch milliseconds.
  Снимок facts возвращает roomId/practitionerId для проверки принадлежности ответа.
- Бронь occupancy: start/end/isCancelled; room booking дополнительно содержит сохранённые servicingMinutes.
  Интервалы полузакрытые. Отменённые брони не занимают время; blocks независимы и не имеют rental min/max/horizon.
- Условия/часы берутся из существующих RentalTerms/Schedule; today/grid относятся к zone локации.
- Результат: {available:true,quote} либо {available:false,reason}; без чужих IDs/комментариев.
  Ошибки источника/некорректные snapshots не превращаются в available. Typed RentalTermsError становится reason;
  ошибки clock/schedule/source выходят наружу. Отсутствующие account/page flags не разрешают аренду.
- Candidate servicing проверяется против existing room booking+servicing/manual blocks.
  Hours/horizon и practitioner conflicts ограничивают только rental interval.
- Application копирует query до await, передаёт тот же context и проверяет соответствие response identity.
  operations предоставляет account/page facts, а не клиент; источник возвращает полный согласованный snapshot.
  Для корректности запрещена выборка occupancy только по пересечению rental interval:
  нужны также предыдущий servicing, будущая occupancy до candidate servicing end и все relevant practitioner rentals.
- Публичный index экспортирует abstract AvailabilityFacade, AvailabilityFacts port и DTO.
  CheckAvailability остаётся внутренней реализацией; будущий composition М29/М34 регистрирует её с реальным adapter.
  Сейчас нет HTTP routes, allow-all adapter или DI provider с отсутствующим источником.
- М28 не гарантирует конкурентную запись: М29 повторяет чтение/проверку внутри lock ADR0012.
  Поиск/календарь получают один read snapshot; М33/М34 реализуют свои источники, не дублируют evaluator.

## Consequences
Весь domain/application объём М28 проверяется без выдуманной persistence.
Сценарии без practitioner context показывают room availability, но не дают права подтвердить бронь.
М29 обязан передать practitioner identity, проверить auth и использовать тот же evaluator под write lock.
М34 передаёт effective visibility, включая parents/readiness; скрытый профиль мастера не запрещает ему аренду.
