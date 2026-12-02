# 0019. М21 — интерфейс комнат
- Status: Done.
- Owner: владелец проекта.
- Created: 2026-11-01; accepted: 2026-11-02.
- autonomous: true — владелец поручил полный объём.
- Dependencies: М20, М18 готовы; существующие М24/М27 подключены ссылками.
- ADRs:0011,0016,0026,0037.

## Goal
Дать хозяину и администратору создание/редактирование комнаты с одной кнопкой сохранения названия, описания и оборудования, отдельную страницу комнаты и карточки на странице локации.

## Scope
Пути относительно prog/:
- packages/contracts/src/rooms.ts — optional equipmentChanges в существующем PATCH.
- apps/api/src/modules/operations/application/update-room.use-case.ts — атомарный content+equipment save.
- apps/web/src/features/{room-editor,view-room,location-rooms}/** — editor/read/cards, hooks/API, CSS и stories.
- apps/web/src/pages/{room-editor,room}/**, pages/location-editor/ui/LocationEditorPage.tsx, app/router.tsx — route composition.
- Makefile, scripts/room-ui-*.mjs — targeted Docker/API/browser/Storybook/dashboard acceptance.
- Этот план, status, ADR0037, roadmap/index/dashboard — память.

## Constraints
- Все проектные действия только через ssh taskstree-local с cd /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Проверены vladimir-CompName и cwd. Артефакты только внутри проекта на local; tooling Docker/Make. Playbook не применяется.
- Русский desktop UI, установленный UI-kit, FSD; HTTP только shared/api, ответы проверяются contracts.
- Один экран редактирования — одна кнопка «Сохранить», один PATCH и одна транзакция. Нельзя скрывать частичный успех двух независимых запросов.
- Existing actor/ownership/CSRF/JSON guards и BusinessUnitOfWork М20 сохраняются. Hidden links не удаляются неявно; admin hidden definitions также не показываются пользовательским компонентом.
- Без новых зависимостей/таблиц/миграций, room number, slug, fake availability или booking controls.
- Фото/обложки/галереи отложены владельцем в B009. Public pages — М40 с visibility М34; booking — М30. Частная приёмка не закрывает полные A02/A03/A09.
- Не менять чужие pending изменения; без commit/push/reset/restart demo.

## Accepted decisions
- 2026-11-02: проверены четыре раздела; старые Draft prerequisites и media scope устарели.
- Владелец ответил «если страница одна то кнопку одну». ADR0037: additive PATCH /rooms/:id с optional equipmentChanges, validation и обе записи в общей транзакции.
- Роуты owner/admin: /locations/:locationId/rooms/new, /rooms/:id, /rooms/:id/edit. Карточки композируются существующей location-editor page, не holding.
- Room page содержит ссылки на действующие /rooms/:id/schedule и /rooms/:id/rental-terms. Новые public/API visibility правила не реализуются в М21.

## Progress
- [x] S01 — актуализированы prerequisites, scope, маршруты, единая кнопка и API/atomic решение.
- [x] S02/S03/S05 — media этапы исключены из текущего пакета решением владельца, перенесены в B009.
- [x] S04 — create/edit, видимое оборудование, atomic save, pending/error/retry без потери ввода.
- [x] S06 — отдельная private room page с именем/описанием/оборудованием и ссылками М24/М27.
- [x] S07 — карточки, empty/loading/error/retry и pagination20 на location page.
- [x] S08 — реальные API/browser, Storybook, визуальная проверка, lint/types и память.

## Done when
- Owner/admin создают/читают/редактируют комнату; имя, описание и оборудование переживают reload, отсутствие equipment допустимо.
- Нажатие «Сохранить» отправляет один запрос; invalid/hidden new equipment и сбой после фактической записи equipment откатывают обе части.
- Hidden equipment отсутствует в выборе/details/cards; сохранение не теряет links, rename/restore отражаются после обновления.
- Owner чужой комнаты/practitioner/guest не получают private данные и не могут сохранить; CSRF/JSON/invalid session отвергаются.
- Pending блокирует поля/единственную кнопку; ошибка сохраняет ввод, не показывает success; исправление очищает устаревший success и позволяет явный retry.
- Card ведёт на стабильный URL; карточки имеют краткое описание, 20 записей на страницу, корректные empty/error/retry.
- Реальный API10, browser13 + JS/owned cleanup checks: суммарно26/26 PASS. Storybook7 stories + JS0:8/8 PASS. Общий make check PASS.
- Полные public/booking/media критерии принадлежат названным поздним пакетам.

## Verification
Все команды предваряются ssh taskstree-local и cd /home/vladimir/Documents/TakeRoom:
- make -C prog SHELL=/bin/sh room-ui-format
- make -C prog SHELL=/bin/sh room-ui-lint
- make -C prog SHELL=/bin/sh check
- make -C prog SHELL=/bin/sh room-ui-probe
- make -C prog SHELL=/bin/sh room-ui-storybook
- make -C prog SHELL=/bin/sh room-ui-dashboard
- git -C prog diff --check (scoped paths)
Артефакты: .cache/m21/acceptance-summary.json, .cache/m21/*/results.json и PNG; .cache/m21-{final-check,probe,storybook,lint,format}.log.
Owned databases создаются с ownership marker и удаляются. После ошибки route в дополнительном probe собственная прерванная DB отдельно проверена по marker и точным fixture данным и удалена; ошибка probe исправлена, повтор26/26 PASS.
Общие параллельные lint ошибки availability исчезли при финальном make check; чужой код не исправлялся.

## Outcome
М21 выполнен по текущему немедийному private объёму. Открытых вопросов нет. Публикация Git и обновление demo не поручались.

## GitHub publication — 2026-11-02
По поручению владельца М21 публикуется с необходимыми зависимостями. Серверная основа М24/М26/М27 уже опубликована параллельными коммитами64a653c/66e5368; canonical0012_m34_publication содержит room_schedules и поля rental settings. Повторные миграции не добавляются. Оставшиеся UI/acceptance и М21 публикуются отдельными коммитами после exact-tree проверок.
