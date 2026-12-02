# 0022. М16 — холдинг, локации и private drafts

- Status: Accepted by owner «окей делаем», 2026-11-01.
- Related: ADR0011/0012/0014/0019; plan0014, S01 и проверка постановки.

## Decision
Расширяем реальный holding М11, unique owner сохраняется. Nullable name/description и пять
независимых contacts; location хранит только overrides, effective contacts вычисляются при чтении.
Точные длины, нормализация, PATCH и HTTP endpoints приняты по 0014/проверка, вопросы1–3.
М16 создаёт непубличный location draft без географии; geometry/address/map нельзя прислать в DTO.
Первый согласованный location geography+PNG commit остаётся М19 по ADR0014.
Операции private/admin координирует operations через PlacesFacade/AccountsFacade в общем WriteContext.
Повторная auth/target/ownership проверка после write-lock обязательна; identity читается через
узкий AccountsFacade.findIdentity(context,id), не через чужую таблицу и не nested UoW.
Admin читает active/blocked/deleted owner данные; запись deleted owner запрещена.
Actor только active admin/owner; foreign owner/practitioner 403; guest/invalid session401.
Нет public endpoints, publication flags, owner reassignment, новых библиотек или config.
Media/photo и будущие consumers не входят. Новая generated migration применяется в owned probe DB.

## Consequences
Полный М16 принимается по hierarchy/contact/permissions/draft persistence и интеграции М11.
Наличие draft не означает готовую location page; A02 целиком, М19 и М34 остаются открытыми.
Режим полного пакета принят; автоматический запуск М17 и других пакетов не разрешён.
