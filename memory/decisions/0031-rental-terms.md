# 0031. М26 — тариф, длительности, горизонт и снимок обслуживания

- Status: Accepted by owner, 2026-11-02.
- Authority: «1. ок» по draft/null; «это минимальный срок, а сама аренда не может быть дольше 1 дня».
- Related: ADR0012/0024/0026, RENT-01–03, SRV-01, plan0026.

## Decision
- Минимальная длительность: 15..240 минут включительно, шаг15.
- Одна аренда не длиннее24 часов (1440 минут); переход полуночи остаётся разрешён.
  Optional maximum: от minimum до1440, шаг15. Null убирает только настройку maximum,
  общий предел1440 остаётся. Не путать это с тарифной базой или обслуживанием.
- Тарифная база: положительные safe integer минуты, шаг15, без продуктового потолка.
  Деньги: bigint копейки domain, canonical positive decimal string + RUB JSON,
  одно round-half-up; стоимость может законно округлиться до0.
- Полная замена RentalTermsResponse/UpdateRentalTermsRequest:
  tariff {basePriceMinor,currency,baseDurationMinutes}|null,
  minimumDurationMinutes|null, maximumDurationMinutes|null,
  bookingHorizonDays, defaultServicingMinutes|null. Все поля обязательны.
  Null tariff/minimum оставляет draft, не позволяющий расчёт аренды.
  Null servicing даёт снимок0; включённый servicing — positive safe integer minutes,
  шаг15. При unset minimum настроенный maximum допустим, но готовность не наступает.
- Horizon: integer1..2147483647 (ёмкость существующего PostgreSQL integer), default30.
  Today день1 в location zone; end ровно midnight после последнего дня допустим.
  Невычислимая дата за диапазоном ADR0024 явно отклоняется, без clamp.
- Start>=now; start===now допустим только на точной local grid15 (seconds/millis0).
  Domain получает now, zone и существующий ZonedTime port явно.
- Immutable terms и copied snapshot; цена учитывает только rental interval.
  Servicing может выходить за часы/горизонт и не входит в цену/время мастера.
- М26 не меняет persistence/facades/HTTP/UI; М27 расширяет room_settings ADR0026.
  PostgreSQL bigint capacity проверяется будущим persistence, без price cap в domain.
- Контракты содержат только схемы/типы; ошибки domain наследуют DomainError.
  Точные согласованные error codes перечислены в plan0026.

## Consequences
Прежнее отсутствие верхнего лимита длительности аренды заменено решением владельца.
Нет дополнительного потолка tariff base и minimum charge. Booking snapshots, occupancy,
public visibility, DB/HTTP/API UI остаются последующим пакетам. Проверки М26 адресные.
