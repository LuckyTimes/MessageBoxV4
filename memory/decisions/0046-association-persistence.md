# 0046. М37 — persistence/API associations
- Status: Accepted; owner «да делай», 2026-11-02.
- Related: plan0036-m37, ADR0039 association lifecycle, ADR0012.
Одна applications row на цикл; append-only application_events с sequence.
Partial unique index пары для pending/approved. Все mutations, account deletion
и повторные auth/status/visibility reads внутри BusinessUnitOfWork общего lock.
Operations оркестрирует через AssociationsFacade и текущий PublicationStateService;
associations владеет только своим schema, без cross-module joins/FK.
Private /api/v1/associations POST/GET, GET /:id, POST /:id/approve|reject|withdraw|revoke|leave.
Списки offset/limit, stable submittedAt DESC/id DESC. Admin read всех записей;
новые admin mutations не входят в согласованный М37. DTO М36 сохранены.
Удаление аккаунта закрывает pending/approved в той же транзакции и с exact reasons;
hidden/block не меняют записи, email не является identity.
UI/public approved links остаются М38.
