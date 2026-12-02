# 0019. Минимальные предметные объекты при создании аккаунта

- Status: Accepted; concrete HTTP/probes accepted with «отлично меняй и делай» 2026-11-01.
- Date: 2026-11-01.
- Approval: ответ владельца «хорошо делай» на вопросы проверки М11.
- Related: ADR0011, ADR0012, ADR0017; планы 0009, 0014, 0020.

## Context
Account owner обязан иметь один holding, practitioner — profile с именем в том же commit.
М16 расположен после М11; ожидание полного М16 создаёт цикл.

## Decision
В М11 вводится только минимальная основа places/practitioners, без полного М16/М22a.
Holding: UUID id, unique owner_account_id, nullable name, created_at/updated_at.
Profile: UUID id, unique account_id, обязательное name, created_at/updated_at.
Город пока отсутствует; schema/выбор города добавит М22a. Login email не становится названием/контактом.
Объекты непубличны: public endpoints отсутствуют, ни create, ни наличие строки не означает publication.
Нет cross-module FK/joins. Operations вызывает facade каждого владельца данных в общем WriteContext.
Hash готовится до lock; actor/target revision проверяются повторно после ожидания. Отказ участника откатывает всё.
Admin меняет credentials active/blocked owner/practitioner/admin (включая себя), deleted исключён.
Обновление email/password — один commit/revision increment с отзывом всех sessions.
Смена credentials не меняет status и не оживляет blocked/deleted.
М11 принимается отдельно от гостевой части A01; вся A01 остаётся открытой до публичного каталога.

## Consequences
М16 расширяет уже созданный holding; М22a расширяет уже созданный named profile, не создавая дублей.
Foundation не означает завершение М16/М22a. Их остальные вопросы и этапы остаются открыты.
Точные API/probes и stages находятся в 0009/S01; приняты владельцем до начала кодирования. М11 завершён, отчёты приёмки находятся в плане.
