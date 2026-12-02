# 0020. Общие справочники: модель, API и доступ

- Status: Accepted 2026-11-01; владелец принял предложение М12.
- Related: ADR 0011, 0012, 0017; план 0010.

## Context
Оборудование, деятельности и услуги должны сохранять идентичность при переименовании
и скрытии. Услуга может быть связана с несколькими деятельностями, но её видимость
и выбор мастера независимы от видимости или выбора деятельности.

## Decision
Catalogs владеет тремя definitions и связями service–activity. UUID стабилен.
Имя trim, 1–120 Unicode code points, без управляющих символов; одинаковые имена допустимы.
Создание видимо; hide/restore идемпотентны. Связи заменяются атомарно; повторные
или неизвестные ID отклоняются, скрытые существующие допустимы. Пустой набор допустим.
Удаление definitions отсутствует. Межмодульных FK и joins нет.

Публичные GET /api/v1/catalogs/{equipment,activities,services} возвращают только
видимые entries; activityIds услуги содержат только видимые деятельности.
Административный GET /api/v1/admin/catalogs/{resource} возвращает и скрытые записи
и все связи. Ответы содержат items, id/name и для admin visible. Порядок createdAt,
id; пагинации нет. POST создаёт, PATCH /:id/name переименовывает,
PUT /:id/visibility меняет видимость; PUT /services/:id/activities заменяет связи.
POST services принимает activityIds с default []; созданная запись возвращается с 201,
остальные изменяющие операции — с 200. UUID/DTO errors 400, отсутствующая запись 404
CATALOG_ENTRY_NOT_FOUND, неизвестная деятельность 422 CATALOG_ACTIVITY_NOT_FOUND.

Внутренний batch facade принимает transaction context и IDs, возвращает текущие
name/visible, полные activityIds услуг и missingIds, без дублирования результата.
Он не является публичным DTO. Запись использует BusinessUnitOfWork.run и повторную
AccountsFacade.authorize с проверкой admin внутри lock; HTTP guard дополнителен.

## Verification and consequences
Изолированный Docker probe проверяет права, Origin, отсутствие частичных записей,
связи, видимость, повторный запуск и revoke до получения lock. БД принадлежит probe,
отчёты не содержат секреты; demo не сбрасывается. Сохранение потребительских ссылок
полностью проверяется после реализации rooms/profiles. Новых зависимостей нет.
