# 0011. Предметные модули TakeRoom и владельцы данных

- Status: Accepted
- Accepted: 2026-11-01
- Date: 2026-10-31
- Supersedes: —; уточняет ADR 0002/0004, не отменяя их.
- Task: roadmap M00 = [0003/P01](../plans/0003-foundation.md).
- Authority: владелец принял конкретный состав модулей и механизм ADR 0012; см. Acceptance.

## Acceptance

2026-11-01: после объяснения границ модулей и ограничения «одна изменяющая бизнес-операция за раз на приложение» владелец ответил «отлично давай так и сделаем». ADR принят целиком в описанном объёме. Чтения выполняются параллельно; внешние запросы, рендер карты и файловая подготовка остаются вне write-lock. M00/P01 закрыт как проектирование, не как реализация или доказательство производительности. Исторические ожидания рассмотрения ниже заменены этой записью.

## Context

Бриф APPROVED: каталоги, аренда комнат, профили мастеров, связи, администрирование и история. Поиск, календарь и подтверждение должны использовать одни правила доступности. VIS-03 связывает изменения нескольких областей; при этом правила prog запрещают читать чужие таблицы и создавать циклы импортов.

Стек сохраняется по ADR 0001–0010: TypeScript, NestJS, PostgreSQL/Drizzle, React/Vite, Zod contracts, Docker/Make. Точные версии не перепроверялись установкой в M00. UI-kit и Storybook из TasksTree уже выбраны [ADR 0013](0013-taskstree-ui-kit-storybook.md).

## Decision

### 1. Владение данными

Каждая строка — backend-модуль в apps/api/src/modules/<name> со своей PostgreSQL-схемой. Названия являются предложением этого ADR. Межмодульные IDs — UUID без SQL foreign key. Бизнес-сущность не хранится одновременно в двух модулях.

| Модуль / схема | Данные и правила, которыми владеет | Чем не владеет |
|---|---|---|
| accounts | Account ID, login email, password hash, неизменяемая бизнес-роль/тип admin, sessions, blocked/deleted state, история административных изменений доступа. Сохранение identity при логическом удалении, возможность повторного email без переноса связей. | Публичные контакты, имя/контент профиля, брони, UI. |
| catalogs | Оборудование, профессиональные деятельности, услуги, категории услуги many-to-many, global hide/reactivation/rename. | Выборы услуг мастера, цены/длительности его услуг, room equipment links. |
| places | Один holding на owner, локации, комнаты как описываемые объекты; названия/адрес/описание, room equipment IDs, публичные контакты и наследование, собственные publication/closure flags, выбранные media IDs и порядок/обложка. Город/регион/зона/координаты локации и ссылка на сохранённую карту. | Рабочие часы комнаты, тариф/горизонт, bookings/blocks; фактический account status; самостоятельная копия справочников. |
| practitioners | Публичное имя мастера, профиль, city/zone, contacts, education, selected activities/services и их price/duration, выбранные media IDs, собственный publication flag, информационные weekly hours/date exceptions. | Login email, доступ аккаунта, фактическая занятость мастера арендой, service catalog definitions. |
| rentals | Room weekly hours/date exceptions, tariff/min/max/horizon/default servicing, единые availability rules, bookings, зафиксированные условия/цены/имена/адрес, cancellation actor/reason/cause/time, booking-owned servicing duration, manual blocks/comment/history. | Страницы локации/комнаты, account state, информационные часы мастера, public association. |
| associations | Заявки и решения, текущая связь practitioner–location, shared reasons, submission/approval/rejection/withdrawal/termination history; уникальность pending/approved состояния пары. | Право арендовать, расписание, фактические брони, копии publication/account flags. |
| media | File ID, storage key, проверенные MIME/size, owner/scope association, состояние загрузки, метаданные и ограничения загрузки (5 MB, 20 файлов мастера, 5 фото на объект хозяина). | Публичная видимость страницы, тарифы, публичный контент профиля; приложение не обходит media через прямые storage URLs. |
| operations | Конкретные межмодульные use cases, подтверждения попыток бронирования (actor + attempt ID + нормализованный запрос + результат), координация чтений каталога/календаря/истории и вычисление effective visibility. | Чужие таблицы или repositories; дублирование брони/профиля; generic workflow engine, брокер, очередь или CQRS. |

operations — верхний прикладной модуль с собственной схемой для confirmation attempts, а не новая deployable-служба. Он нужен для реальных операций confirm/block/delete/close, чтобы accounts и rentals не импортировали друг друга. Приобретение этой ответственности обосновано VIS-03/BKG-04, а не будущим расширением.

### 2. Публичные фасады

Фасады — abstract classes + plain DTO, экспортируемые index.ts. Ни entity, ни Drizzle row/tx не выходят через публичный API модуля. Ниже перечислены обязанности, не новые утверждённые HTTP endpoints или точные TypeScript signatures.

| Фасад | Нужные операции |
|---|---|
| AccountsFacade | Проверить текущую identity/роль/статус; создать/изменить credentials; block/unblock/delete/revoke sessions; вернуть доступные факты доступа. |
| CatalogsFacade | Получить visible definitions пакетно; проверить выбранные IDs; скрыть/восстановить/переименовать определения. |
| PlacesFacade | Получить ownership/иерархию/контент/own flags/city zone; изменить объекты и flags; разрешить контакты по полям; дать batch facts для снимков/страниц. |
| PractitionersFacade | Создать именованный профиль вместе с аккаунтом; проверить выбранный город; читать/изменять профиль, независимые услуги и расписание; вернуть интервалы informational search. |
| RentalsFacade | Настроить room rental model; вычислить availability/quote; подтвердить/отменить; выбрать affected bookings; сократить servicing; создать/снять/comment block; вернуть собственную историю и обезличенную занятость по указанному контексту. |
| AssociationsFacade | Проверить pair state; submit/decide/withdraw/terminate; закрыть заявки/связи удаляемой стороны с причинами; получить history/approved facts. |
| MediaFacade | Проверить подготовленную загрузку/лимит/owner; завершить привязку; получить разрешённые метаданные/поток по выданному контексту доступа. |
| OperationsFacade | Только конкретные составные действия/чтения для presentation; его внутренние сервисы не становятся публичным «доступом ко всему». |

Окончательная форма HTTP/Zod — в этапах contracts. Разрешения всегда проверяются на сервере. Скрытые идентичности и комментарии не передаются в public DTO для последующего скрытия CSS.

### 3. Граф зависимостей без циклов

Направление импортов/вызовов:

- AppModule → OperationsModule и feature modules для DI composition.
- operations/presentation → operations/application → публичные фасады accounts, catalogs, places, practitioners, rentals, associations, media.
- operations/application → собственные порты confirmation attempts и BusinessUnitOfWork; реализации портов — infrastructure.
- Каждый нижний модуль → свои domain/application/infrastructure слои и разрешённые platform/shared зависимости. Нижние предметные модули не вызывают друг друга и не импортируют operations.
- platform/database и platform/geography не знают предметных модулей; shared содержит только маленькие технические типы/базовые ошибки, без availability и публикации.
- Domain не импортирует NestJS, Drizzle, Zod/contracts или другие modules. Контроллер вызывает один use case, не несколько фасадов напрямую.

Все составные mutations проходят operations, включая административные. Узкие локальные публичные чтения возможны только с теми же правилами доступа; обходной mutating controller нижнего модуля запрещён. Presentation получает DTO от use case, не самостоятельно собирает бизнес-решение.

Не создавать один giant OperationsService. Один use case — одна операция. Ограничение конструктора ≤4 зависимости сохраняется: например, ConfirmBookingUseCase зависит от BusinessUnitOfWork, BookingParticipants, RentalsFacade и ConfirmationAttemptRepository. BookingParticipants — конкретный read-only application service для Accounts/Places/Practitioners, а не service locator или контейнер фасадов. Остальные операции разделяются аналогично по реальной ответственности; новые abstractions не создаются заранее.

### 4. Правила, которые нельзя разнести по разным источникам

- rentals владеет всем решением room availability. operations передаёт актуальные immutable факты из accounts/places/practitioners в рамках одной transaction/snapshot, не сохраняет отдельную «версию доступности».
- rentals возвращает readiness по своим часам/тарифу. operations вычисляет effective visibility из own flags, parent flags, account state и readiness; функция применяется к страницам, фильтрам, direct URLs и association projection одинаково.
- Скрытие/восстановление родителя не переписывает flags потомков. Отмена — явная операция по VIS-03, не триггер скрытия.
- Ассоциации не определяют booking eligibility. Информационные часы мастера не вычитают фактические брони и не ограничивают аренду.
- room descriptor в places и room rental settings в rentals — разные данные с общим room ID, не две копии комнаты. Создание room + default rental settings координируется в одной транзакции.
- Обслуживание — число минут в booking. Для календаря из него вычисляется интервал; отдельного обслуживающего occupancy-record с собственным lifecycle нет.
- Bookings хранят immutable snapshots room/location/holding/practitioner names, address, price и terms. Контакты получаются актуальными через Places/Practitioners facades, даже когда public page скрыта, если доступ к booking разрешён.
- Accounts delete — логическое прекращение доступа с сохранением прежнего ID/history; новый account получает новый ID. Повтор email не связывает старые записи с новым ID.
- Имя мастера обязательно при создании: operations атомарно создаёт accounts identity + practitioners profile. До выбора города частный кабинет/booking/calendar закрыт, кроме самой процедуры выбора города.

### 5. География, карты, файлы и read composition

Geoapify/MapLibre/OpenFreeMap остаются выбранными интеграциями. Stateless server geography adapter находится в platform/geography и вызывается через порт; он не становится ручным city directory. Внешний поиск возвращает проверяемый city/address result; places хранит выбранный city/region/timezone локации, practitioners — выбранный city/timezone профиля. Координатный сдвиг сам по себе city не меняет. Точные provider contracts/coverage проверяются M06/M15.

Поиск/геокодинг/рендер статичной карты и запись file bytes выполняются вне DB-транзакции. Привязка подготовленного immutable результата и обновление метаданных выполняются транзакционно; version comparison не позволяет старому результату перезаписать более новое изменение. При изменении адреса/точки новая ссылка на карту коммитится вместе с новым адресом; при изменении прочих полей старая карта остаётся. Детали storage остаются задачей M14, но отсутствие атомарности filesystem+DB не скрывается: незакреплённые файлы private, их точечная очистка не влияет на опубликованный контент.

Каталог/календарь/история — query use cases operations: batch DTO из фасадов, фильтрация и composition в памяти без SQL joins чужих схем. Не добавлять материализованный search index/брокер. Rentals внутри своей схемы выполняет occupancy-запросы; practitioners — informational overlap. Нижние facade reads получают одинаковый read context. Требование избегать N+1 относится и к batch IDs, а не только к SQL.

Доступ к файлам скрытой страницы проверяется по владельцу/администратору/разрешённому сценарию, не по секретности URL. Фото и certificates опциональны. UI-kit отвечает за представление, а не за права.

### 6. Связь с остальным планом

M08 — конкретная auth/session реализация; M06/M07 — provider/calendar исследование; M14 — storage; M23/M26 — время/деньги; M29 — реализация [ADR 0012](0012-booking-transactions.md). Эти этапы не пересматривают ответственность модулей молча, но уточняют DTO/таблицы/файлы в своих ExecPlan. Обязательный UI-kit/Storybook не переносится в backend/shared/contracts.

## Alternatives considered

1. Отдельные modules расписаний, тарифа, occupancy и booking: больше межмодульной координации одного решения, риск разных проверок в search/confirm. Единое ядро аренды соответствует согласованному направлению.
2. rentals вызывает accounts/places, а accounts вызывает rentals при block/delete: цикл зависимостей; не подходит правилам prog.
3. Все данные в одном module/schema: проще SQL, но теряются границы владения. Не соответствует ADR 0002/0004.
4. Общие модели/ORM entities в packages/shared: запрещённое совместное runtime-состояние. Общими остаются только contracts.
5. События для отложенной отмены после block/delete: видимое частичное состояние до обработки. Для инвариантов VIS-03 выбирается синхронная транзакция.

## Consequences

- Границы и один владелец каждого факта явны; сложная координация не создаёт обратных imports и чужих SQL reads.
- Дополнительные фасады/composition увеличивают объём application-кода; поиск сложнее межсхемного join и должен читать пакетно.
- Shared DB transaction связывает физическое развёртывание модулей. Будущее извлечение в отдельные сервисы потребует нового протокола согласованности; оно не обещается одной механической заменой facade.
- Предложены 8 modules, а не 8 сервисов. Папки создаются по мере реальных функций, не в M00.
- Статический разбор не подтверждает runtime, производительность, библиотеки или тесты. Реализация и проверка — последующие milestones.
