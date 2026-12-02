# 0027. М27 — сохранение и интерфейс условий аренды

- Status: Done — verified 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-02.
- Related ADRs: 0011, 0012, 0026, 0031.
- Authorization: пользователь поручил проверить постановку по prog и выполнить весь М27, если нет вопросов. После ответа на readiness question полный объём S01–S06 разрешён этим поручением; повторное разрешение на этапы не требуется.
- Dependencies: М24 и М26 Done; существующие локальные изменения этих пакетов сохраняются.

## Goal
Хозяин и администратор читают и сохраняют условия аренды конкретной комнаты через private API и русскоязычную desktop-форму; настройки переживают перезапуск и используют уже принятые правила М26 без округления ввода.

## Scope
Пути относительно prog; каждый этап ограничен примерно десятью файлами.
- S01: этот ExecPlan и новый ADR модели хранения/HTTP/save semantics.
- S02: apps/api/src/modules/rentals/domain/room-settings*, infrastructure/persistence/room-settings*, application/{rentals.facade,default-rentals.facade}*, rentals.module.ts, index.ts; generated apps/api/drizzle/**.
- S03: apps/api/src/modules/operations/application/{get,replace}-room-rental-terms.use-case.ts, presentation/room-rental-terms.controller.ts, operations.module.ts; packages/contracts/src/rental-terms.ts и index.ts только при необходимом дополнении существующих DTO.
- S04: apps/web/src/features/room-rental-terms/**, pages/room-rental-terms/**, app/router.tsx; существующий private room/location экран для ссылки в форму.
- S05: scripts/room-rental-terms-*.mjs, targeted rental settings specs, stories формы; Makefile только для необходимых адресных Docker checks.
- S06: memory/status.md, этот план, 0002-development-plan.md, 0025-task-descriptions-index.md, 0002-development-map.html; связанные данные/скрипт карты только если необходимы для синхронизации.

## Constraints
- Все команды через прямой ssh taskstree-local с cd /home/vladimir/Documents/TakeRoom, shell=/bin/sh, login=false. Проверены hostname=vladimir-CompName и cwd. Код, проверки и артефакты только local; Node/pnpm исключительно Docker.
- Следовать prog/AGENTS.md и релевантным rules: code-quality, architecture, backend, frontend, contracts, database, security, testing, docker. Прочитать перед соответствующей реализацией.
- ADR0031 сохраняется: RUB и точные копейки; minimum15..240, максимум аренды1440, отдельная tariff base, сетка15, horizon default30; nullable draft-поля без выдуманных defaults.
- Продолжить identity room_settings ADR0026; никакой второй settings entity, cross-module FK/joins, зависимости rentals от внутренностей places.
- Не изменять расписания, брони, snapshot прошлых броней, servicing occupancy, public visibility, поиск или availability М28. Нет пользовательских медиа B009.
- Без новых dependencies, demo reset/deploy, commit/push. Не откатывать чужие локальные изменения.
- Миграцию генерировать инструментом; перед генерацией проверить фактическую цепочку опубликованных и pending миграций М24/медиа, не редактировать SQL вручную и не применять конфликтующие номера.
- Проверки изолируют принадлежащие запуску данные; cleanup только своих данных; evidence в .cache/m27/.
- Не объявлять поздние booking/search/public сценарии проверенными на основании private settings.

## Readiness proposal — принято владельцем 2026-11-02
Принять следующий единый вариант:
1. Расширить существующую rentals.room_settings nullable колонками тарифа/длительностей/servicing; цена хранится PostgreSQL bigint в копейках, валидируется предел9223372036854775807 до SQL. Для минут, допускающих safe integer, использовать bigint с точным преобразованием; не вводить меньшие продуктовые лимиты. Старые комнаты сохраняют horizon и получают остальные поля null.
2. GET/PUT /api/rooms/:id/rental-terms с существующими RentalTermsResponse/UpdateRentalTermsRequest ADR0031. Только owner своей комнаты/admin; reuse current account/ownership policy, повторная проверка после write-lock, origin/session guards и no-store. Guest/practitioner/чужой owner не получают тарифы через эти endpoints.
3. PUT атомарно заменяет все условия, последнее успешно сохранённое значение побеждает (LWW), без revision/409, аналогично принятым расписаниям. Запись deleted owner запрещена по существующей policy.
4. Private desktop-форма показывает рубли, принимает максимум два десятичных знака без округления; пустые необязательные поля соответствуют null. GET после reload возвращает сохранённые данные.
Альтернатива пункту3: optimistic revision и явный конфликт409. Ответ получен: «да без конфликтов последнее побеждает». Gate снят, ADR0035.

## Done when
- Все согласованные поля проходят round-trip API/DB/UI, старые room defaults сохраняются после generated migration и повторного чтения после restart тестового runtime.
- Некратные15 минуты, недопустимые min/max, horizon0, цена0/отрицательная/выше DB capacity отклоняются без частичной записи; draft/null поддерживаются.
- Owner своей комнаты/admin сохраняют; чужой owner, practitioner, guest не читают/не пишут; проверки session/origin и blocked/deleted policy соответствуют существующим правилам.
- Два concurrent PUT не оставляют смешанных полей; финальный результат соответствует одному целому запросу при согласованном LWW.
- Браузер: open/load/edit/save/reload, errors/loading/empty draft, nullable reset и точные рубли; Storybook состояния визуально проверены.
- Изменение default terms не изменяет расписания или существующие snapshots; пока bookings не реализованы, не заявлять end-to-end проверку будущих броней.
- make check и адресные проверки ниже PASS; план/статус/roadmap/dashboard отражают фактически завершённый объём.

## Milestones
### S01 — постановка и решение
Согласовать readiness question, записать ADR, уточнить точные пути формы/entrypoint и acceptance commands до кода.
Done when: решение владельца зафиксировано, каждый контракт/модель разрешён.

### S02 — persistence
Расширить settings entity/repository/mapper и facade, не менять atomic room initialization; сгенерировать совместимую миграцию.
Done when: адресный upgrade/round-trip probe подтверждает defaults, bounds и сохранность данных.

### S03 — private API
GET/PUT через operations с transaction/write-lock и существующими DTO/политиками доступа.
Done when: API probe проверяет permissions, validation, atomicity и concurrent saves.

### S04 — desktop UI
Форма условий с точным переводом рублей/копеек, nullable controls, loading/errors и ссылкой из private комнаты.
Done when: browser save/reload и визуальная проверка состояний PASS.

### S05 — полная адресная приёмка
Добавить только проверки М27; использовать существующий Docker/Make инструментарий.
Точные команды проектных проверок:
- ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'
- ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh test F=apps/api/src/modules/rentals/domain/room-settings.spec.ts'
- API: make -C prog SHELL=/bin/sh room-rental-terms-probe stage=api; browser/upgrade/storybook: make -C prog SHELL=/bin/sh room-rental-terms-run stage=<stage>. Все команды выполняются через установленный SSH prefix. Storybook предварительно собирается make -C prog SHELL=/bin/sh storybook-build.
Done when: Done when выше подтверждён evidence, отсутствуют JS errors и остатки принадлежащих пробе данных.

### S06 — фиксация результата
Обновить plan/status/index/roadmap/dashboard, проверить dashboard counters/details/hash доступным проектным probe.
Done when: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check' PASS и документы соответствуют evidence.

## Progress
- [x] S01 — владелец принял предложение: «да без конфликтов последнее побеждает»; ADR0035.
- [x] S02 — generated0012, upgrade и exact bigint round-trip PASS.
- [x] S03 — API13/13 PASS, atomic LWW/access/validation/fresh runtime.
- [x] S04 — browser14/14 PASS; визуальная проверка filled.png.
- [x] S05 — unit4, API13, browser14, upgrade1, Storybook6, scoped lint и final make check PASS.
- [x] S06 — plan/status/index/roadmap/dashboard updated; dashboard4 PASS, JS0.

## Surprises & discoveries
- 2026-11-02: М27 имел только строку roadmap, отдельного Goal/Scope/Constraints/Done when не было.
- 2026-11-02: Git root — prog/, не родитель TakeRoom; rg на local отсутствует, использованы grep/find.
- 2026-11-02: рабочее дерево содержит чужие pending изменения, включая М24/М26/медиа и migration journal; они не изменялись этой проверкой.

## Decision log
- 2026-11-02: принятые ADR0026/0031 определяют основу и DTO, но не утверждают HTTP маршрут и LWW для М27.

## Outcome
Полный М27 реализован и проверен. Atomic LWW без конфликтов, private settings API/UI, generated migration. Demo/commit/push не выполнялись; вопросов нет.

## Accepted execution details
- HTTP prefix /api/v1 follows existing routes. UI route /rooms/:id/rental-terms; links from pages/location-schedules/ui/LocationSchedulesPage.tsx and pages/room-schedule/ui/RoomSchedulePage.tsx.
- Acceptance: make -C prog SHELL=/bin/sh room-rental-terms-probe stage=api|browser|upgrade|storybook (run each stage separately); existing room-schedules-format F=... for scoped formatting.
- Existing pending migration chain retained; generated next migration and owned database verification do not migrate demo DB.

## Acceptance evidence — 2026-11-02
- Host/cwd: vladimir-CompName, /home/vladimir/Documents/TakeRoom; runtime checks в Docker.
- .cache/m27/95900b25-8881-4d68-8212-684978a2e0a1/results.json: API13 PASS, owned DB cleanup.
- .cache/m27/b4d912e8-26f1-4052-a44a-0296681b69e7/results.json: browser14 PASS, JS0, owned cleanup; filled.png визуально проверен.
- .cache/m27/d9fd56c8-cde4-4eb5-8916-21b82b6ddecf/results.json: populated upgrade/repeat PASS.
- .cache/m27/6f088ea5-ef82-47e2-bbbb-70a51fa77e7f/results.json: Storybook6 PASS, JS0.
- .cache/m27/unit.log: four targeted settings rules PASS.
- .cache/m27/final-check.log: общий make check PASS; .cache/m27/scoped-lint.log PASS.
- Найден и исправлен own serialization defect: roomId не входит в strict terms DTO; regression включён в unit4.
- Временная ошибка lint в параллельном geoapify-static-map.ts исчезла в final check; М27 этот файл не изменял.
- Generated0012 продолжает локальную pending цепочку. Demo DB не мигрировалась; при публикации учитывать pending М24/медиа chain отдельно.
- Future booking snapshots/public/search/availability принимаются М29–М30/М34/М39/М28. Здесь проверены settings snapshot immutability и сохранность расписания.

- Dashboard4 PASS: .cache/m27/0f27b421-da89-4200-a1a7-e1c8b4c294c9/results.json; SVG/aria/details/counters/hash и exact HTTP HTML проверены на временном owned HTTP server. Прежний localhost:21380 недоступен, постоянный сервер не запускался.
- .cache/m27/acceptance-summary.json: evidence, source SHA256; 26 Done/2 in progress/1 backlog/24 todo.
- Storybook filled screenshot визуально проверен; final scoped scripts lint PASS.

## GitHub publication — 2026-11-02
По поручению владельца М21 публикуется с необходимыми зависимостями. Серверная основа М24/М26/М27 уже опубликована параллельными коммитами64a653c/66e5368; canonical0012_m34_publication содержит room_schedules и поля rental settings. Повторные миграции не добавляются. Оставшиеся UI/acceptance и М21 публикуются отдельными коммитами после exact-tree проверок.
