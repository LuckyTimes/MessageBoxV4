# 0012. Согласованность бронирования и межмодульных изменений

- Status: Accepted
- Accepted: 2026-11-01
- Date: 2026-10-31
- Supersedes: —; реализует требование application transaction port из ADR 0004.
- Related: [0011](0011-domain-boundaries.md), [brief](../project.md), [0003/P01](../plans/0003-foundation.md).
- Scope: архитектурный алгоритм, не выполненная реализация и не новый HTTP-контракт.

## Acceptance

2026-11-01: после объяснения границ модулей и ограничения «одна изменяющая бизнес-операция за раз на приложение» владелец ответил «отлично давай так и сделаем». ADR принят целиком в описанном объёме. Чтения выполняются параллельно; внешние запросы, рендер карты и файловая подготовка остаются вне write-lock. M00/P01 закрыт как проектирование, не как реализация или доказательство производительности. Исторические ожидания рассмотрения ниже заменены этой записью.

## Context

Проверки availability/price до отдельного INSERT недостаточно: между ними может измениться бронь, состояние аккаунта, расписание или manual block. VIS-03 требует согласованного изменения account/page state, бронирований и связей. Модули сохраняют владение таблицами по ADR 0004.

Для текущего демо требования к пропускной способности не заданы. Нужен механизм с небольшим числом путей записи, который можно проверить реальными конкурентными запросами. Не требуется платёжный hold, очередь или отдельный lock service.

## Decision

### 1. Одна короткая транзакция на бизнес-команду

Каждый mutating use case operations открывает через BusinessUnitOfWork одну PostgreSQL-транзакцию READ COMMITTED и **первым SQL-действием до чтения предметных данных** получает transaction-level advisory lock с постоянным ключом (1413565253, 1) в отдельной БД TakeRoom. Все бизнес-записи, которые могут влиять на доступ, публикацию, поиск, snapshots или occupancy, используют этот же protocol; административные команды не являются исключением.

Это один общий механизм сериализации business mutations текущего приложения. Он не блокирует обычные MVCC-чтения каталогов и не резервирует выбранный пользователем слот. Lock существует только внутри короткой серверной операции после подачи команды, автоматически освобождается при commit/rollback. Ключ — фиксированная внутренняя константа, не настраиваемое бизнес-поле и не значение из запроса.

Нужная семантика transaction advisory lock и освобождения описана в [PostgreSQL 18, Explicit Locking](https://www.postgresql.org/docs/18/explicit-locking.html). READ COMMITTED получает актуальный snapshot для следующей команды: после ожидания lock предметные SELECT выполняются заново, без ранее собранных разрешающих фактов. См. [Transaction Isolation](https://www.postgresql.org/docs/18/transaction-iso.html). Это наше проектное применение этих механизмов, а не готовая гарантия ORM.

В write path не использовать REPEATABLE READ с snapshot, полученным до ожидания lock. Не читать business facts до lock и затем повторно использовать их для разрешения записи. Предварительная проверка input/auth допустима только как ранний отказ; актуальные разрешения повторяются внутри транзакции.

### 2. Где живёт транзакция и как модули участвуют

BusinessUnitOfWork — технический application port; PostgreSQL/Drizzle adapter находится в platform/database. Operations use case владеет жизненным циклом run(callback). В callback фасады и их repositories получают один явный opaque TransactionContext. Domain entities и Zod contracts этого context не знают.

Drizzle tx/connection доступен только adapters в infrastructure/platform/database. TransactionContext содержит техническую identity транзакции, не методы SQL, не объект всех repositories и не mutable singleton. Platform adapter проверяет принадлежность и открытость context; повторное использование завершённого context отклоняется. Вызов repository вне требуемого context не падает обратно на обычный pool.

Каждый модуль читает/пишет **только свою** схему, но на том же DB connection/transaction. Operations не получает чужой repository или table definition, а вызывает фасад. Один DB transaction может включать statements разных владельцев без cross-schema join/FK. Это сохраняет информационные границы, но не физическую независимость развёртывания.

WriteContext выдаётся adapter только после получения общего lock. Facade/repository mutations требуют именно write-capability; обычный read context или завершённый context не разрешает запись. Context не конструируется из HTTP-входа. Это проверяется в M29 вместе с отсутствием обходных writers.

Успех возвращается только после commit. Исключение adapter/use case откатывает всю транзакцию. Фасады не открывают собственные nested transactions и не перехватывают ошибку так, чтобы внешняя операция продолжилась частично.

Документация [Drizzle transactions](https://orm.drizzle.team/docs/transactions) подтверждает transaction callback/rollback/configuration. Точную сигнатуру установленной 0.45.x и способ передачи context проверить в M29 по локальным типам; текущая онлайн-документация не утверждает совместимость любой будущей версии.

### 3. Обязательный охват lock protocol

Под одним lock выполняются:
- создание аккаунта с holding/profile, изменение имени/email/credentials/доступа, block/unblock/delete и отзыв sessions;
- запись own publication/closure states и room descriptors, city/zone/contacts/snapshot-source names;
- room hours/exceptions, тариф/min/max/horizon/default servicing;
- booking confirmation, cancellation, shortening servicing, manual blocks/comments/removal;
- создание/обработка/завершение associations, global catalog hide/rename/reactivation, profile services/informational hours;
- финальная привязка media/map metadata к субъекту.

Внутренние scripts, seed/import и администрирование используют тот же application path. Миграции — отдельный управляемый процесс без конкурентной работы приложения, не обход этого протокола в работающем сервисе. Прямые ручные записи в таблицы не входят в гарантии алгоритма.

Login/session persistence также проверяет account state под этим lock, чтобы blocking не оставил новую разрешённую session после своей фиксации. Проверка password hash и другая тяжёлая подготовка выполняются до транзакции; внутри сравнить актуальную credential revision и отказать/повторно проверить при изменении, не доверять устаревшему результату.

### 4. Подтверждение брони: точная последовательность

1. На границе проверить форму входа: actor identity, attempt ID, room ID, start/end, подтверждённый total. Не считать время зарезервированным.
2. Открыть transaction, получить общий lock; все дальнейшие owner/account/page/rental facts читаются в ней.
3. Повторно проверить session/account: активный practitioner, профиль существует, city выбран. Гость/owner/blocked/deleted не создаёт бронь. Проверить существующую попытку по actor ID + attempt ID.
4. Если terminal result уже есть и нормализованный запрос тот же — вернуть его после завершения read-only части этой write-транзакции, без повторного бронирования. Проверки текущего допуска к ответу обязательны; replay не даёт blocked/deleted пользователю обойти запрет доступа.
5. Иначе пакетно получить places ownership/иерархию, фактические own flags/account states, profile name, location city/zone и rental settings. Проверить согласованность ссылок и publication readiness. Не сохранять копию разрешающих flags.
6. Снять единый decisionAt через серверный clock после ожидания lock, перед окончательными проверками и изменениями. Не брать request arrival time или PostgreSQL transaction-start time до ожидания. По нему определить today/horizon, earliest start, future/in-progress/completed. Все строки массовой операции используют один decisionAt.
7. Вызвать общий rentals availability для полной аренды: 15-минутная сетка в location zone, часы/полные date exceptions, min/max, horizon, room occupancy, обслуживание, manual blocks и пересечения **аренды** самого мастера. Интервалы полуоткрытые [start,end); равенство end/start само по себе не конфликт.
8. Новый room occupied interval включает предлагаемое обслуживание [rentalEnd, rentalEnd+servicing). Оно тоже не должно пересечь чужую room occupancy/manual block, даже если rental interval не пересекается. Рабочие часы и booking horizon ограничивают rental interval; servicing может выйти за closing time. Это обеспечивает симметричность проверки брони до и после уже существующей записи.
9. Вычислить текущий total в rentals. Base price — целые копейки; numerator=priceMinor×durationMinutes, denominator=baseMinutes; integer quotient плюс единица при удвоенном remainder ≥ denominator. Никакого float/промежуточного округления/minimum-charge floor. Не совпал подтверждённый total — сохранить отказ PRICE_CHANGED с новым quote, **не создавать booking**, потребовать новую явную попытку.
10. При всех пройденных проверках создать booking с rental interval, price/terms, отдельным servicingDuration, снимками room/location/holding/practitioner names и address. Контакты не замораживать. Записать успешный confirmation attempt в operations в той же транзакции.
11. Commit обеих записей; вернуть подтверждение. Ошибка commit не превращается в успешный ответ. Потеря ответа после commit разрешается повтором того же attempt ID.

Search/room calendar вызывают тот же availability evaluator с одинаковыми facts/context, но без lock/booking и без удержания слота. Их результаты могут устареть к нажатию Confirm; только повторная серверная проверка даёт принятие.

### 5. Попытки, отказы и повторы

operations.confirmation_attempts: уникальность (actorAccountId, attemptId); исходная нормализованная команда (room/start/end/confirmedTotal), terminal outcome, decisionAt и bookingId или безопасная причина/quote. Не хранить tokens, passwords, полный HTTP body.

- Один key с другим payload → конфликт попытки; исходную запись не менять. Новый account с тем же email имеет другой actor ID и не получает прежние результаты.
- Expected business rejection (occupied, invalidated selection, changed price) фиксируется как terminal outcome **без business mutations**. Возврат ошибки выполняется после commit receipt, а не исключением, которое случайно откатит receipt.
- Technical failure/deadlock/connection failure до commit → rollback всей попытки; terminal success не сохраняется. Клиент повторяет тот же key. При неизвестном результате commit повтор проверяет receipt прежде создания.
- После исправления времени или нового согласия с ценой клиент использует новый attempt ID. Повтор старого отказа не превращается незаметно в успешную бронь.
- Сохранённый success означает исходное принятие и booking ID, а не обещание, что бронь до сих пор не отменена. Текущее состояние/история читаются отдельно с текущими правами.
- Attempts не истекают по придуманному короткому TTL; сохраняются с историей. Политика будущего retention потребует отдельного решения.
- Автоматический бесконечный retry запрещён. Для текущего протокола безопасный повтор после технического сбоя — тот же attempt ID, без нового пользовательского согласия, если команда не меняется. Database errors не маскируются под occupied.

Уникальность keys и pair state — ограничения внутри схем владельцев плюс lock protocol. Самостоятельные SQL range/exclusion constraints на все occupancy сейчас не выбраны: manual blocks по брифу могут пересекаться между собой и с существующей бронью. Их нельзя подменить одним общим запретом пересечений.

### 6. Матрица lifecycle (вся VIS-03)

Все строки ниже — конкретные operations use cases. Они получают общий lock до чтений, проверяют actor/ownership, вызывают только фасады участников и коммитят связанные изменения вместе. При ошибке любой строки — полный rollback её записи состояния, отмен и истории; нет фонового «доделаем позже».

Обозначения: A=accounts, P=places, U=practitioners, R=rentals, S=associations. История принадлежит тому же модулю, что изменяемая сущность. Новая бронь после состояния запрещается/разрешается по актуальным facts, не отдельной сохранённой boolean-копии.

| ID / операция | Инициатор и участники | Атомарные проверки/изменения и результат |
|---|---|---|
| V01 close room/location | Owner, A/P/R | Проверить владение; P own closure=true. R bookings не менять. Visibility потомков/связей вычисляется; new bookings запрещены. |
| V02 reopen room/location | Owner, A/P/R | P own closure=false; readiness из R и остальные own/parent flags учитываются. Старые отмены/принятые брони не переписывать. |
| V03 close-and-cancel | Owner, A/P/R | Явно выбранное действие после двойного подтверждения и один обязательный shared comment; P закрывает цель, R выбирает и отменяет только start>decisionAt, со своим actor/cause/time. In-progress остаются. |
| V04 hide practitioner page | Practitioner, A/U | U own publication=false. R bookings и возможность мастера арендовать при обычных условиях не менять. |
| V05 hide practitioner + cancel future | Practitioner, A/U/R | Двойное подтверждение/shared comment; U скрывает, R отменяет все его start>decisionAt во всех локациях. In-progress/history сохраняются. |
| V06 block owner | Admin, A/P/R | A blocked=true + revoke sessions. Не менять P descendant flags и R bookings; public visibility вычисляется false. Мастер сохраняет private booking access/актуальные контакты. |
| V07 block practitioner | Admin, A/U/R | A blocked=true + revoke sessions; R отменяет future и in-progress (end>decisionAt), причина «Аккаунт мастера заблокирован администратором», cause=blocking action. Оригинальные интервалы и cancellation time сохраняются. |
| V08 unblock account | Admin, A/P/U/R | A снимает блокировку, не оживляет отозванные sessions; новый login разрешён. Own page flags учитываются, отменённые брони не восстанавливаются. |
| V09 delete account | Admin, A/P/U/R/S | R проверяет отсутствие non-cancelled end>decisionAt (для owner — его комнаты). A логически удаляет identity/revokes sessions; S закрывает pending точной причиной удалённой стороны, прекращает approved links, сохраняет history. Public pages недоступны, private/history оставшейся стороне/admin сохраняется. |
| V10 clear published room hours | Owner/admin editing, A/P/R | R очищает часы. Readiness=false скрывает room без стирания own flag; существующие bookings сохраняются. |
| V11 ordinary cancel booking | Owner/practitioner, A/R | Проверить право участника и start>decisionAt; shared comment обязателен. R cancelled + actor/reason/time, исходный интервал/цена остаются. Servicing occupancy исчезает вычислением. |
| V12 admin cancel one booking | Admin, A/R | Non-cancelled end>decisionAt; обязательная общая причина. Только эта booking отменяется; аккаунт не блокируется, другие bookings не меняются. |
| V13 revoke approval / leave location | Owner/practitioner, A/P/U/S | Проверить доступность/роль; shared reason. S завершает связь с history. R bookings и U informational hours не менять. |

Для V09 точные причины: «Аккаунт мастера удалён» / «Аккаунт хозяина удалён». Cancelled booking не препятствует удалению независимо от первоначального времени. Все 13 строк VIS-03 имеют соответствие; первоначальная публикация и настройки раскрыты ниже.

### 7. Настройки и остальные операции

| Операция | Участники / ответственность | Проверка и эффект под тем же lock |
|---|---|---|
| Publish/edit page | A/P/U/R | Owner/practitioner или admin editing; обязательные поля VIS-01 и readiness. Empty location без rooms и profile без services допустимы; own states/данные сохраняются. |
| Hours/date exception, min/max, tariff, horizon | A/P/R | Owner/admin; valid grid/positive settings; изменить R настройки для новых подтверждений. Существующие terms/price/interval остаются; clear hours — V10. |
| Change default servicing | A/P/R | Только настройки для новых booking. Stored servicingDuration существующих записей не менять. |
| Shorten servicing | A/P/R | Owner; до текущего servicingEnd; уменьшение с шагом15/до0. Price/rental interval не меняются. После конца read-only. |
| Create manual block | A/P/R | Owner; одна его room, future start/grid, без rental min/max/horizon/working-hour ограничений. Overlaps существующих blocks/bookings допустимы; не отменять bookings. |
| Remove/comment block | A/P/R | Owner; decisionAt<blockEnd. Interval immutable. Снять только указанную запись или изменить только её comment; completed history не редактируется. |
| Location city/zone change | A/P/R | Проверенный address/city result + P expected revision; P меняет city/zone/address/map reference. R stored timestamps не сдвигать, local hours/date exceptions не переписывать, servicing duration не менять. Следующий расчёт использует новую zone. |
| Practitioner city/zone change | A/U | U заменяет selected city/zone, weekly/date local clock values прежние. R actual booking timestamps прежние; меняется отображение. |
| Rename/place/profile/contact | A/P/U | Изменить текущий объект; R snapshots не менять. Следующая бронь берёт новые имена/адрес, детали старой показывают новые контакты. |
| Shared catalogs hide/restore/rename | A/Catalogs | Admin; сохранённые IDs в P/U не удалять. Hide activity не скрывает services; display/filter/readiness собираются из текущих facts. |
| Application submit/approve/reject/withdraw | A/P/U/S | Проверить обе стороны/видимость локации и pair state после lock. Не более одного pending или approved, не обоих. Reasons обязательны по ASC-02. Hidden/blocked приостанавливает processing; records сохраняются. |
| Profile activities/services/hours | A/U/Catalogs | Service selection не зависит от выбранных activities. Info-hours не вычитают bookings. Hidden service скрывается глобально, references/price/duration сохраняются. |
| Complete media/map attachment | A/P/U/Media | Повторно проверить access, target revision и лимит. Ссылки и metadata фиксируются вместе; bytes уже private/staged вне транзакции. Другие поля не регенерируют map. |
| Create owner/practitioner | A/P/U | Admin; immutable role, unique usable email; owner+holding либо practitioner+обязательное имя вместе. Не создать identity без обязательного предметного объекта. |

Geoapify, static map rendering, file IO, password hashing и внешние запросы не выполняются под DB lock. Результат подготовки не даёт права обойти повторную проверку после lock. Если подготовка файла/карты не завершилась, новый согласованный набор DB metadata не фиксируется; конкретный пользовательский UX ошибок остаётся M06/M14.

### 8. Разбор конкурентности в обоих порядках (не тестовый отчёт)

Порядок — порядок получения lock и успешной обработки на сервере; не обещается FIFO по времени сетевого прихода и нет приоритета owner/admin.

| Сценарий | Сначала первая команда | Обратный порядок |
|---|---|---|
| Две подтверждённые брони одной room/time | Первая booking+receipt commit; вторая читает её и отклоняется | Побеждает другая, также ровно одна |
| Один мастер, две пересекающиеся комнаты | Первая commit; вторая находит practitioner overlap | Аналогично, независимо от owner/location |
| Confirm / ordinary close | Booking сохраняется; затем close запрещает новые | Close commit; confirm отклоняется |
| Confirm / close-and-cancel | Принятая future booking отменяется вместе с closure; если уже in-progress на decisionAt closure — сохраняется | Closed state сначала → booking не создаётся |
| Confirm / owner block | Booking сохраняется; master access к ней остаётся | Account owner blocked → confirm отклоняется |
| Confirm / practitioner block | Booking отменяется, включая in-progress; receipt остаётся доказательством исходного принятия | Actor blocked → confirm отклоняется |
| Confirm / manual block | Block может перекрыть уже принятую бронь без отмены | Block первым → новая пересекающая occupancy отклоняется |
| Confirm / tariff, hours, horizon change | Existing terms фиксированы; новые settings её не изменяют | Повторная availability/total check видит новые settings; отказ/новое согласие по BKG-04/05 |
| Confirm / location city change | Booking actual instants прежние, отображение меняется | Новый расчёт grid/horizon/hours в новой зоне; старый выбор повторно проверяется |
| Delete / confirm | После delete новая booking не допускается | Если новая non-cancelled future/in-progress booking commit первой, delete запрещён |
| Delete / new application or approval | Delete закрывает доступ/связи; новая операция запрещена | Новая запись попадает в удаление: pending закрывается или approved прекращается с history |
| Две заявки одной пары | Первая pending; вторая получает отказ | Аналогично, одна текущая pending/approved запись |
| Cancel/shorten/block removal / confirm | Confirm пересчитывает объединение оставшихся ограничений; освобождение одного не убирает другие | Сначала confirm может отклониться; прежний отказ replay не превращается в booking, нужна новая попытка |
| Double confirm same attempt | Второй получает тот же receipt после lock | Порядок не влияет на число booking; другой payload с key отвергается |
| Failure до/после commit | До: полный rollback; после: receipt уже есть | Повтор в обоих случаях либо создаёт один результат, либо возвращает сохранённый, но не дублирует |

Граница времени проверяется заново после ожидания: обычная отмена у самого старта может стать недопустимой; администратор ещё может отменить идущую. Shortening после servicingEnd не применяется. Такие отказы — нормальный результат, не обход правил retry.

### 9. Чтение каталогов, календарей и истории

Один составной query использует короткий READ ONLY REPEATABLE READ context через тот же технический порт, **без advisory lock**. Все DB facade reads используют один snapshot; auth/visibility/prices/associations и результаты rentals не собираются из разных моментов. Query не превращается в reservation.

Данные читаются пакетно через owner facades. Operations формирует:
- гостю/другому мастеру — busy без identity/comments и без rental prices, если роль не practitioner;
- участникам — permitted booking details/history и current contacts;
- администратору — разрешённые полные данные, включая hidden/internal;
- public search — эффективную видимость, equipment/services AND, city/location rules и единый rental evaluator; informational overlap отдельно.

Чтения не обещают сохранить показанное свободное время до подтверждения. Не выполнять external geocoding внутри snapshot; external results — отдельная операция подготовки.

### 10. Проверки при реализации

В M29/T02 — targeted integration против реального PostgreSQL проекта: независимые соединения, управляемая конкурентность, один candidate ID per run, cleanup только своих записей, fixture assertion >0 выполненных tests. Воспроизвести оба порядка каждой доступной пары из раздела 8, commit-then-response-loss и rollback после частичной записи. Closure/block scenarios добавляются после реализации соответствующих use cases.

Отдельно доказать: все mutating routes используют один gate; репозиторий не уходит на pool вне context; domain module не импортирует чужие schemas; public DTO не содержит скрытых данных. Сборка Storybook/HTTP200 не доказательство этих гарантий.

M00 не запускает эти проверки и не объявляет A21–A22 пройденными. Не вводить нагрузочный SLA или глобальные performance targets, отсутствующие в брифе.

## Alternatives considered

1. READ COMMITTED + отдельные SELECT/INSERT без общего gate: read-check-write race; не подходит.
2. Только SERIALIZABLE: возможная корректная альтернатива с обязательным retry всей транзакции и полным охватом writers; для первой реализации сложнее анализировать доменные отказы/неизвестный commit. Не выбран.
3. Мелкие row/advisory locks по account/location/room: выше параллельность, но массовые close/delete и ещё отсутствующие booking rows требуют полного протокола охвата/порядка. Отложено до доказанной необходимости, без смены публичного поведения.
4. Асинхронные события/saga для block/delete: допускают окно частично выполненных последствий. Не выбраны для текущего монолита.
5. Exclusion constraint как единственная защита: не покрывает доступ/цену/профиль/удаление и несовместима с одним blanket-запретом для пересекающихся manual blocks.

## Consequences

- Предложенный механизм прост для доказательства: после lock все данные актуально перечитываются, конкурирующие writers выполняются последовательно, каждый читает уже committed outcome предшественника.
- **Цена — одна бизнес-запись за раз во всей БД TakeRoom.** Длинная транзакция задержит остальных. Никаких network/file operations под lock; чтения каталогов не сериализуются этим gate.
- При росте write load перейти к fine-grained protocol отдельным ADR и повторить всю матрицу; автоматического переключателя и второго пути записи нет.
- Shared transaction требует одной PostgreSQL БД на текущем этапе; будущие отдельные сервисы требуют нового решения.
- Предложение требует рассмотрения владельцем, затем реализации и реальных проверок. Документы не являются доказательством производительности/работоспособности будущего кода.
