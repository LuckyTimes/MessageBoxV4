# Product backlog

## B001 — Practitioner and owner pages on dedicated domains

- Added: 2026-10-30
- Status: backlog; version and priority not assigned.
- Users: practitioners (мастера) and owners (хозяева).
- Allow either user type to publish their own page on a third-level subdomain of the service's domain.
- Alternatively, allow connecting their own domain as a mirror of their page on the service.
- Outside the currently discussed initial scope; implementation and domain setup have not started.
- Details to clarify when scheduled: whether the owner mirrors the holding catalog page or a selected location page, subdomain naming, domain ownership verification and domain lifecycle.

## B002 — Bulk manual blocking of multiple rooms

- Added: 2026-10-30
- Status: backlog; version and priority not assigned. Supersedes the earlier inclusion in the initial scope.
- User: owner (хозяин).
- Allow selecting a time interval and multiple rooms of the same location to create manual blocks in one action, with an internal comment visible to the room's owner and administrators under the current access rules.
- All rooms use the fixed 15-minute grid anchored at location-local midnight (simplification approved by the project owner, 2026-10-31); different slot intervals are no longer supported. Partial-failure behavior remains to be specified when scheduled.
- Preserve the existing rule that manual blocks may overlap bookings without changing or cancelling those bookings.
- Current scope remains one room per manual-block action.

## B003 — Temporary slot holds during payment

- Added: 2026-10-30
- Status: backlog; defer until payment integration.
- Temporarily hold selected room time while the practitioner completes payment.
- Current scope: selecting time does not reserve it; only a confirmed booking occupies the slot.
- Define hold duration, expiry, payment failure and retry behavior when this feature is scheduled.

## B004 — Search result sorting

- Added: 2026-10-30
- Status: backlog; version and priority not assigned.
- Current scope: results ordered by creation date rather than price or name.
- Revisit sorting for room/location and practitioner search when scheduled.
- Decide available sorting options, default direction and tie-breaking rules; no advanced sorting options are agreed yet.
## B005 — Rental pricing by weekday and time of day

- Added: 2026-10-31
- Status: backlog; version and priority not assigned.
- User: owner (хозяин).
- Allow different rental prices for time intervals within a day, including recurring weekday rules.
- Example: every Thursday before 12:00 costs less than the remaining hours.
- Outside current initial scope; the current proportional base-duration tariff remains in effect.
- Define pricing for bookings spanning tariff intervals and rule precedence when scheduled.

## B006 — AI hairstyle previews for practitioners

- Added: 2026-10-31
- Status: backlog; version and priority not assigned.
- User: practitioner (мастер).
- Use AI agents to generate previews of different hairstyles from a catalog on a supplied photograph.
- The practitioner selects catalog hairstyles and generates corresponding variants of the photograph.
- Outside the currently discussed initial scope; implementation has not started.

## B007 — Automatic user-city detection

- Added: 2026-10-31
- Status: backlog; version and priority not assigned.
- Automatically determine the user's city.
- Outside the current initial scope; implement later at the project owner's direction.
- Current scope: city selection is manual; time zones are determined by the relevant city.
- Detection method and behavior when the city cannot be determined remain to be decided when scheduled.


## B008 — Поведение при переводе часов

- Added: 2026-11-01.
- Status: backlog; версия и приоритет не назначены.
- По решению владельца текущий рынок РФ рассматривается без перевода часов; специальная
  обработка сезонных и административных переходов времени не входит в М23.
- Вопрос на будущее: как выбирать фактический момент и показывать расписание, если местное
  время при переводе часов пропущено или встречается дважды? Нужны ли явный выбор смещения,
  предупреждение или запрет такого времени — пока не решено.
- Часовые пояса городов и сохранение actual instants действуют по SCH-04/05; этот backlog
  не отменяет их и не запускает реализацию обработки переходов.

## B009 — Пользовательские медиа: фотографии и сертификаты

- Added: 2026-11-02, прямое решение владельца: медиа сейчас не нужны; М17/М22b закрыть по проверенному объёму.
- Status: backlog; версия, приоритет и запуск не назначены.
- Перенесены М14 (upload/storage/validation/access/lifecycle), фотографии холдинга, локаций и комнат, фото профиля мастера и сертификаты image/PDF, галереи/обложки/порядок и интеграция UI.
- Сохранить для будущего согласования ограничения PLC-05 и ADR0018/0028: 5 MB на файл, до5 фото на holding/location/room, до20 файлов мастера; подготовленный код не считать принятой реализацией.
- При возврате к задаче решить APNG validation и зависимости, проверить storage/HTTP/права/сохранность и браузерную интеграцию. Pending media/holding DDL регенерировать вперёд от опубликованной0009; не вставлять старую миграцию в историю.
- М17 Done: проверенные данные/private UI холдинга, опубликовано0654e84; М22b Done: проверенные content/contacts/offerings/private UI, опубликовано06fe6e1. Медиа не блокируют их закрытие и следующие немедийные пакеты.
- Публичная видимость и реальные location links остаются в М34/М18/М40; их приёмка не объявлена выполненной.
- Генерируемая статичная карта адреса/атрибуция остаётся в М19/PLC-02; она не является пользовательской фотографией и не переносится в этот backlog.
- Существующие подготовительные файлы сохраняются. Этот перенос не запускает реализацию, удаление кода, миграции или deployment.
