# 0043. TasksTree UI kit и компоновка каталогов по Airbnb

- Status: Done — полный интерфейс принят на localhost.
- Owner: владелец проекта.
- Created: 2026-11-02.
- Request: «Нужно применить ui kit из проекта tasks tree, а расположение элементов взять у сайта airbnb».
- Sources: ADR0013/0016; rules/frontend.md, code-quality.md, workflow.md; https://www.airbnb.com/.
- Root: taskstree-local:/home/vladimir/Documents/TakeRoom; paths below relative to prog/.
- Execution: autonomous S01–S06 по текущему поручению; без commit/push/Cloudflare.

## Goal
Применить визуальный язык и реальные компоненты TasksTree к TakeRoom, а структуру навигации, поиска, выдачи и страницы объекта организовать по ориентиру Airbnb. Сохранить предметную логику аренды кабинетов и поиска мастеров.

UI kit уже установлен: @taskstree/voice-ui-kit3.0.0, vendor archive по ADR0016, ThemeProvider warm-light-v2/cobalt. Требуется осмысленная компоновка поверх него; повторная установка или замена темы Airbnb не требуется.

## Scope — полный интерфейс
Уточнение владельца: «у меня есть ui kit в проекте, сейчас я вижу что он не применен. Нужно приметь ui kit согласно правилам prog, все страницы публичные и внутренние сделать по струнктуре как сайт airbnb но с моим ui kit».
Это подтверждает полный охват, включая кабинеты и admin, и разрешает необходимый многофайловый UI diff. Сохраняются бизнес-правила. S01–S06 выполняются автономно.
Общий AppLayout распространяется на каждый существующий маршрут, включая login, password, error/access states. Airbnb reference повторно открыт 2026-11-02: верхняя навигация, категории, поиск, выдача, footer. Приватная часть адаптирует эту иерархию к ролям TakeRoom, без вымышленных функций Airbnb.

### S01 — общая навигация и главная (до8 файлов)
- apps/web/src/app/AuthRoute.tsx — оформление loading/denied/error без изменения guards.
- apps/web/src/app/router.tsx — layout для всех маршрутов с ролевой навигацией.
- apps/web/src/app/AppLayout.tsx и AppLayout.module.css — бренд слева, переключение площадки/мастера, аккаунт справа; контент и footer.
- apps/web/src/pages/home/ui/HomePage.tsx и HomePage.module.css — вход в каталоги, ясный основной сценарий вместо технической health-страницы.
- apps/web/src/app/styles/tokens.css — размеры контейнера/отступы публичного layout.
- apps/web/src/app/styles/global.css — только необходимые общие правила, без изменения частных форм.
- memory/plans/0043-taskstree-airbnb-layout.md — текущий source of truth.

### S02 — каталоги и поиск (до10 файлов)
- apps/web/src/features/location-search/ui/{LocationSearch.tsx,LocationFilters.tsx,LocationResults.tsx,LocationSearch.module.css}.
- apps/web/src/features/practitioner-search/ui/{PractitionerSearch.tsx,SearchFilters.tsx,PractitionerSearchResults.tsx,PractitionerSearch.module.css}.
- apps/web/src/pages/practitioner-search/PractitionerSearchPage.tsx — убрать дублирование общей навигации.
- При необходимости отдельный public city-picker в соответствующем milestone, с предварительным уточнением scope.

Поиск над выдачей: город, дата/время, длительность (для площадок), действие поиска; дополнительные фильтры визуально отделены. Сетка карточек с чёткой иерархией имени, адреса/специализации и разрешённых цен. Сохраняются URL state, reset, pagination, AND-фильтры, validation/loading/error/empty states. Не скрывать обязательные ограничения времени и цен.

### S03 — публичные страницы объектов (до10 файлов)
- apps/web/src/features/public-places/ui/{PublicPlace.tsx,PublicPlaceDetails.tsx,PublicRoomTerms.tsx,PublicPlace.module.css}.
- apps/web/src/features/public-associations/ui/{PublicAssociationPage.tsx,PublicPageContent.tsx,PublicPractitionerContent.tsx} и PublicPageContent.module.css — стили публичного профиля.
Заголовок и адрес сверху; основной контент и условия/действия рядом, на подходящей ширине закреплённая боковая область. Реальная сохранённая карта с attribution; контакты, расписания и связанные сущности доступны.

### S04 — внутренние страницы: оболочка и аккаунт
- apps/web/src/pages/account/AccountPage.tsx и AccountPage.module.css — карточки действий по роли.
- apps/web/src/app/WorkspaceNavigation.tsx и AppLayout.module.css — вкладки кабинета и admin, активное состояние.
- apps/web/src/app/styles/global.css — базовая типографика/ссылки/поля через kit tokens.
- apps/web/src/pages/login/ui/LoginPage.tsx, pages/password/ui/PasswordPage.tsx — если нужно выравнивание форм входа.
- apps/web/src/shared/ui/{WorkspacePage.tsx,WorkspacePage.module.css,index.ts} — реальная повторяемая компоновка внутренних экранов, без новой библиотеки.

### S05 — покрытие внутренних маршрутов
Scope: apps/web/src/pages/{admin-accounts,admin-activities,admin-equipment,admin-services,admin-practitioner,associations,bookings,booking,booking-details,holding,holding-edit,location-editor,location-schedules,room,room-editor,room-rental-terms,room-schedule,practitioner,practitioner-edit,practitioner-calendar,practitioner-schedule,owner-calendar}/**/*.tsx.
В каждой странице заменить прежнюю самостоятельную оболочку на общую структуру рабочей области там, где необходимо; сохранить feature props/ссылки/формы/role guards. Пакеты по ≤10 файлов, одна общая ответственность на пакет. Таблицы/календари не превращать в декоративные карточки.
При необходимости править CSS Modules соседних features только для устранения fixed-width/перекрытий.

### S06 — приёмка и локальная поставка
- .cache/ui-layout/ — browser scripts, screenshots, logs.
- memory/status.md — результат и следующее действие.
- Этот план — итоговая матрица.
Использовать существующие acceptance targets и Storybook; новых зависимостей/config/API нет. Пересобрать demo и обновить localhost:8080 после успешных gates. Cloudflare не запускать.

## Constraints
- SSH-only/local; Node/JS/browser через Docker/Make. Не менять исходный TasksTree: использовать уже согласованный vendor3.0.0.
- Airbnb — ориентир расположения, не источник бренда/текстов/фотографий или бизнес-функций. Цвета, типографика, компоненты — TasksTree.
- B009 media остаётся отложенным. Не создавать фиктивные фотографии объектов, отзывы, рейтинги, избранное или работающие только визуально кнопки. Карточки должны работать с имеющимися данными.
- API/backend/DB/business logic/session guards не менять. Rental prices только для мастера, закрытые страницы и чужие данные не раскрывать.
- Исходные чужие правки, в частности CityPicker.tsx, сохранять. Без commit/push, reset, повторного seed и удаления данных.
- Для редизайна не добавлять автоматически mobile-продукт в исключённый ранее scope; проверить согласованные desktop viewport.
- Каждый milestone ≤10 файлов; полный охват подтверждён текущим поручением владельца.
- Сохранять семантические labels, keyboard focus, accessible errors, одинаковые UI kit компоненты в app/Storybook.

## Done when
1. Охват подтверждён, все согласованные экраны используют компоненты/токены TasksTree и согласованную компоновку.
2. make check и build PASS; существующие адресные public catalog/detail probes и Storybook PASS без ослабления проверок.
3. Browser приёмка на1440×1000 и1280×900: нет перекрытий/обрезанных controls/JS ошибок; фильтры/reset/pagination, переходы, anonymous vs practitioner цены работают.
4. Локальный runtime пересобран: demo-build/demo-up PASS; сохранность существующих данных и карт проверена. Доступ и вход трёх ролей сохранены.
5. План/status содержат фактические результаты; screenshots в .cache/ui-layout/. Cloudflare остаётся отложенным.

## Open question
Нет. Владелец выбрал все публичные и внутренние страницы.

## Progress
- [x] Источник и способ поставки UI kit подтверждены по ADR0013/0016 и manifest.
- [x] Главная Airbnb открыта как reference; текущие public компоненты изучены.
- [x] Scope approved: все публичные и внутренние страницы.
- [x] S01
- [x] S02
- [x] S03
- [x] S04

- [x] S05
- [x] S06

## Implementation decisions / findings
- Все39 маршрутов вложены в общий AppLayout; guard semantics и контракты сохранены.
- WorkspacePage применяется ко всем внутренним страницам; карточки роли на account, отдельная ширина календарей/форм.
- Дополнительно к исходному public списку нужны оба PublicCityPicker.tsx для компактной строки поиска, PublicAssociationLinks.tsx для сетки связей; все в согласованном UI scope.
- Booking.module.css, Calendar.module.css / CalendarNavigation.tsx: фактические kit tokens и интервалы контролов. Без изменения событий/расписаний.
- Native datetime-local сохранён: kit Input не поддерживает этот тип, перенос изменил бы шаг/семантику. Оформление через kit tokens.
- Первичная browser матрица84/86 PASS: два viewport публичного профиля зависали из-за initial auth401/cancel запросов после добавления session-aware header. AppLayout теперь ждёт первичного результата сессии до монтирования Outlet; HttpClient/auth/security не изменены.
- Один initial public probe FAIL: внешний article + kit Card давали два article на результат. Убрана внешняя article-семантика; ожидания проверок не менялись.
- Финальная приёмка завершена: check/build, public26/26, Storybook20 stories+2 JS, browser88/88 PASS.23 tables/3 maps unchanged;3 roles security smoke PASS. Отчёт memory/verification/ui-layout-acceptance.md, evidence .cache/ui-layout/.

## Result
Все39 маршрутов покрыты общей оболочкой и UI kit. S01–S06 завершены автономно.
Локальный runtime http://localhost:8080 пересобран и обновлён на taskstree-local.
Ошибки первого прогона исправлены и повторно проверены. Без новых зависимостей/API/миграций/test files.
Чужие правки сохранены; commit/push/Cloudflare не выполнялись. Следующий шаг: пользовательская визуальная оценка готового интерфейса.

## Publication request — 2026-11-02
Владелец поручил diff, make check, commit/push GitHub и обновить dev. Scoped review63 UI+4 memory и повторный make check PASS; локальная пересборка выполнена. Публикация готовится отдельно от чужих изменений.

## GitHub publication complete — 2026-11-02
Code commit: 7423cc5b7e8c1d49854f6fa95eef2d01fa0b1f1d; origin/main SHA confirmed. Repeat make check and scoped diff review PASS. Dev localhost:8080 rebuilt, guest/API/three-role smoke PASS;23 tables/3 maps unchanged. Evidence .cache/ui-layout/release/. No Cloudflare, no unrelated files included.
