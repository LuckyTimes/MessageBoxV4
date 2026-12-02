# 0044. Account/page lifecycle M35a/M35b
- Status: Accepted
- Authority: владелец принял предложенные private команды и полный Scope ответом «делай».
- Related: ADR0012/0036/0040/0042, plan0034.

## Decision
POST admin/accounts/:id/lifecycle {action:block|unblock|delete}, только admin над owner/practitioner.
POST {rooms|locations|practitioners}/:id/cancel-future-bookings {reason,confirmed:true},
свой субъект или admin; два явных UI шага. Обычные publication/closure используют ADR0036.
Общий WriteContext и единый decisionAt после auth/target reads под lock; mutation и cancellation атомарны.
Block owner сохраняет bookings; block practitioner отменяет noncancelled end>decisionAt
с точной причиной «Аккаунт мастера заблокирован администратором» и cause practitioner_block.
Close/hide отменяет start>decisionAt с owner_close/practitioner_hide и единым shared comment.
Delete только при отсутствии noncancelled end>decisionAt, logical status deleted, revoke sessions.
Unblock не восстанавливает sessions/bookings/own page flags. Admin lifecycle target запрещён.
Возврат accountId/status/cancelledBookings либо publication/cancelledBookings; no-store/guards.
Без новой схемы: status, partial email index и cancellation JSON уже существуют.
М37 позже подключает deletion effects associations; полную A07 в M35 не объявлять.
После неясного сетевого исхода UI перечитывает состояние и историю; автоматического retry нет.
Новый массовый запрос требует нового двойного подтверждения и использует текущие записи.

## Consequences
Исторические single cancellation cause ordinary/admin сохраняются; новые enum values additive.
Сохранённые snapshots/terms/price/interval/confirmation receipts не меняются.
UI-kit и Storybook уже установлены по ADR0016; новые зависимости не нужны.
