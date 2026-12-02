# 0039. М36 — lifecycle заявки и действующая связь

- Status: Accepted
- Date: 2026-11-02
- Authority: владелец ответил «да» на вопрос о новой записи при повторной подаче,
  действующей связи как approved-заявке и сохранении решений/общих причин.
- Related: ADR0011/0012/0036, plan0031-m36, ASC-01–03/VIS-03.

## Decision
Одна запись на цикл подачи: pending → approved/rejected/withdrawn;
approved → revoked/left. Удаление стороны переводит pending/approved в closed.
Approved-заявка представляет связь без второй бизнес-сущности.
История хранит действие, actor account ID, ISO instant и общую причину.
Reject/withdraw/revoke/leave требуют trimmed non-empty reason.
Удаление использует точные причины «Аккаунт мастера удалён» / «Аккаунт хозяина удалён».
История и snapshots возвращаются копиями; последующие переходы не меняют прошлые события.

Identity — account UUID и location UUID, никогда email. Повторная подача требует
новый UUID и отсутствие pending/approved по паре. Domain получает полную историю пары;
М37 обязан читать её под общим write lock ADR0012 и защитить уникальность в БД.
Контекст содержит точную пару, актуальные account states, effective location visibility,
проверенного actor с role/state. Контекст не принимается из HTTP body.
Submit/approve/reject/withdraw требуют видимую локацию и активные accounts обеих сторон.
Revoke/leave не требуют видимости; действующий участник должен быть активен,
удалённых сторон быть не должно. Admin может действовать вместо участника согласно ACC-02.
Скрытый practitioner profile сам по себе не запрещает обработку: его publication flag не является входом политики.
Deleted-account closure — отдельная admin-операция на уже deleted facts в transaction М37;
она не подчиняется временной приостановке и не переписывает завершённую историю.

DTO содержат UUID, timestamps UTC с миллисекундами, состояния и историю;
submit принимает только locationId, approval — пустое тело, остальные пользовательские
действия — reason. Actor/state/история задаются сервером.
HTTP routes, persistence, list pagination, real concurrency и account-delete coordination — М37.
М36 не открывает endpoint, provider или fake adapter и не меняет брони/расписания.

## Consequences
Переходы и контракты проверяются в М36 без базы. Реальная A07 и сквозные A28/A29
подтверждаются в М37/М38, а не unit-тестами. Публичная видимость approved links
вычисляется будущим читающим слоем по VIS-02; скрытие/блокировка сохраняют approved.
