# 0030. М24 — расписание комнаты и адресная основа локации

- Status: Accepted direction by owner, 2026-11-02.
- Authority: «1. ок; 2. просто перзапишим, не будем решать конфликт, делай задачу».
- Related: ADR0012/0022/0024/0026, plan0023.

## Decision
- Владелец включил необходимую географическую основу локации в полный М24.
  Places хранит отдельную location_geographies запись (location UUID PK, city/address/point).
  Принимается только address selection token М15, связанный с текущим actor;
  city/timezone из проверенного адреса. Клиент не передаёт доверенную зону.
  Сохранение статичной карты/интерактивное уточнение точки остаются М19:
  этот foundation не делает локацию публично готовой.
- Rentals хранит один JSONB snapshot weekly/exceptions на room UUID в room_schedules.
  Domain Schedule М23 валидирует и нормализует все записи; отсутствие snapshot = пустые часы.
  Новый settings record не создаётся. Дата/часы не являются UTC timestamps.
- GET/PUT /api/v1/rooms/:id/schedule: private owner/admin; PUT заменяет весь snapshot
  атомарно и возвращает нормализованные часы с актуальными location/zone facts.
  Last-write-wins; нет revision/409. [] exceptions = отсутствие исключений,
  отдельное exception с intervals=[] закрывает дату.
- PUT /api/v1/locations/:id/geography {selectionToken}: проверенная address selection.
  GET schedule возвращает geography nullable для старых drafts; запись расписания
  без географии отклоняется422. UI предлагает выбрать адрес, без фиктивной timezone.
- Auth/ownership и selection token повторно проверяются внутри существующей
  общей write transaction/lock ADR0012. Смена города и часов сериализуется;
  расписание хранит только local minutes и остаётся неизменным при смене города.
- Отдельный private маршрут /rooms/:id/schedule и список /locations/:id/schedules
  доступны owner/admin из холдинга. Ни public page, ни booking readiness не вводятся.
- Полный пакет разрешён владельцем: этапы выполняются последовательно в одном
  запуске; API/browser/migration/restart acceptance в owned DB, без demo reset/deploy.
  Новые зависимости не нужны. Никаких commit/push без отдельного поручения.

## Consequences
М24 закрывает редактор/хранение/защищённый API и географическую основу.
Реальная сохранность будущих bookings/terms и publication gates проверяется М30/М34;
новые таблицы не меняют бронирования, которых пока нет.

## Integration note — 2026-11-02
Параллельный М19 подключил PNG prepare к общей geography операции и optional map
reference внутри JSONB. Это дополнение сохраняется; М24 выдаёт только geography DTO
без internal map reference. Контрольная замена map rendering в М24 probes не является
приёмкой М19. Расписание по-прежнему LWW без revision/conflict.
М24 API/browser/upgrade/Storybook/check пройдены; evidence в plan0023.
