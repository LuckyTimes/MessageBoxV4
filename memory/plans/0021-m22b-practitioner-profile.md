# 0021. М22b — содержание страницы мастера, услуги и медиа

- Status: Done — проверенный объём без медиа принят владельцем 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-01.
- autonomous: true — владелец принял рекомендуемый вариант и весь пакет 2026-11-01.
- Roadmap: [М22b](0002-development-plan.md); М11/М22a/М12 Done. [М14](0012-m14-media.md): S01/S01b готовы, необходимый practitioner media foundation отсутствует.
- Решения: [ADR0028 Accepted](../decisions/0028-practitioner-profile-content.md), [ADR0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0016 UI-kit](../decisions/0016-ui-kit-delivery.md), [0017](../decisions/0017-accounts-auth.md).
- **Текущий результат:** Done в принятом объёме; медиа в B009.

## Актуальное решение владельца — 2026-11-02

Done по принятому владельцем объёму без медиа (02.11.2026). Content/contacts/independent offerings/private API/UI/preview опубликованы06fe6e1; check/exact-tree PASS, API20/browser17/Storybook12/security+upgrade3/М22a19 PASS. Фото/сертификаты перенесены в B009; публичная приёмка остаётся в последующих пакетах.

[B009 — пользовательские медиа](../backlog.md#b009--пользовательские-медиа-фотографии-и-сертификаты) заменяет прежние media prerequisites, scope и media acceptance этого плана. Записи ниже о media block/full not Done — история до изменения объёма; незавершённые медиа не отмечаются проверенными. Публичные gates не отменяются. Повторных продуктовых проверок, изменений кода или deployment при этом закрытии не выполнялось.

## Goal
Дать мастеру и уполномоченному администратору редактирование описания, образования, публичных контактов, изображений/сертификатов и независимых наборов деятельностей/услуг с необязательными ценой и длительностью; сохранённые данные корректно отображаются с учётом текущей видимости справочников.

## Scope
Implemented: existing practitioners domain/persistence and strict additive contracts; private self/admin content, independent activities/services and catalog composition; UI-kit content/contact/offering forms, role-protected routes/navigation, private preview and Storybook.
Media prerequisite preparation: pinned sharp/qpdf, shared domain/contracts/metadata repository and generated schema. Runtime validation/storage/HTTP/attach/UI remain blocked by the owner's explicit decision; preparation is not accepted foundation.
All paths are relative to prog/. Exact implementation stages below; complete touched-path inventory: .cache/m22b/changed-files.json. Source/runtime/demo/commit separation is preserved.

## Constraints
- Все действия только `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS. Без Bash, проектных файлов/копий/временных материалов на VM, дополнительных sandbox и переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать AGENTS, rules/workflow, architecture, backend, frontend, contracts, database, security; перед кодом — code-quality. Playbook запрещён; Superpowers не вызывались.
- Practitioners владеет контентом, выбранными activity/service/media IDs и условиями услуги; catalogs владеет definitions/visibility. Нет cross-module SQL/FK/deep imports или копий справочников; orchestration через фасады operations по ADR0011/0012.
- Услуги выбираются независимо от деятельностей, одна услуга представлена один раз. Добавление/удаление деятельности не меняет услуги, price/duration; hide activity не скрывает услугу, restore activity не восстанавливает hidden service.
- Price и duration необязательны, в том числе оба сразу; заданная цена строго положительна, duration — положительное целое число минут. 25/50 минут допустимы; нет привязки к 15-минутной room grid, месту, association или длительности аренды.
- Фото и сертификаты-изображения/PDF вместе ≤20 файлов, каждый ≤5 MB по принятому ADR М14. Не переносить owner-limit 5 на мастера и не добавлять отдельные квоты/cover/order по аналогии без решения.
- Публичный contact email независим от login email; имя хранится practitioners. Принятый М22a не вводит city gate/onboarding; server access действует независимо от UI; admin редактирует по ACC-02.
- Записи повторно проверяют actor/target в общей транзакции; media дополнительно проверяет согласованную revision/квоты. City не получает новый revision protocol; bytes готовятся вне lock. Новые API/модель/зависимости требуют согласования; SQL миграций не править вручную.
- По принятому поручению внутренние milestones выполняются автономно, ≤10 source/memory файлов на этап. Без commit/push, reset демо, новых тестов или несвязанных изменений по этому описанию; UI использует принятый UI-kit и те же компоненты в Storybook.

## Out of scope
Первый город/минимальное создание профиля — М22a/М11; информационное расписание — М25; публикация/видимость — М34; associations, поиск и бронирование — отдельные пакеты. Нет клиентской записи, услуги на конкретную локацию, оплаты услуги, отзывов, rich-text редактора или автоматического вывода деятельности из выбранной услуги.

## Context for a new agent
Источники: [PRF-01–03](../project.md#prf-01), [CAT-01/02](../project.md#cat-01), [PLC-04/05](../project.md#plc-04), [VIS-01/02](../project.md#visibility), A08/A10/A32.
Проверено2026-11-01: М11/М22a создали practitioners profile/persistence/facade и private self/admin city API; М12 — catalogs runtime/batch facade. Router содержит login/account/password/admin accounts/catalogs, /account использует city panel. М14 runtime/media contracts отсутствуют.
Именованный profile должен существовать после атомарного create М11/М22a; М22b не создаёт второй профиль. Пустой список услуг и отсутствие необязательных медиа допустимы; readiness имени/города не подменяет effective visibility М34.

## Acceptance (observable)
- Мастер редактирует только свой профиль, admin — разрешённый целевой; другой мастер/owner/guest не читает private контент и не меняет его через прямой URL/API.
- Описание, образование и пять контактов сохраняются после reload/restart; login email не появляется автоматически. Ошибки validation/save не показываются как успешное сохранение.
- Услуга двух деятельностей присутствует один раз; removal одной/всех selected activities сохраняет услугу, цену и длительность. Добавление услуги не выбирает activity автоматически.
- Hide activity скрывает только её; hide service убирает услугу из пользовательских списков/выбора, сохраняя link/price/duration. Restore service возвращает сохранённые значения; несвязанное редактирование не теряет hidden links.
- Услуга допускает отсутствующие price/duration и 25/50 минут; нулевая/отрицательная цена, нулевая/дробная duration отклоняются. Удаление услуги мастером отличается от глобального hide и не меняет справочник.
- 20 суммарных файлов разных разрешённых видов сохраняются; 21-й, oversized, подменённый/чужой media ID отклоняются сервером, включая concurrent attach. Неуспешная загрузка не уничтожает прежние файлы.
- A08/A10/A32 принимаются в части хранения/выбора/отображения данных профиля; поисковые фильтры A32 и сравнение с реальной арендой A10 проверяются позже. Public view/hidden media — после М34, private preview не закрывает публичную приёмку.

## Questions / readiness gate
Closed: owner accepted ADR0028, one optional main photo plus certificates (total≤20), and prerequisite-first order («да принимай и делай»).
Subsequent explicit steering «Оставить медиа заблокированными» leaves media blocked after the APNG compatibility failure; no file-type dependency or custom parser was added. No unanswered questions remain for the completed non-media scope. Do not restart media or another roadmap package automatically.

### S01 readiness review — 2026-11-01

- Host vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom; Git repo — prog/. Все операции только SSH на taskstree-local. Root/prog AGENTS/relevant rules прочитаны, TakeRoom не использует Playbook.
- М11/М22a/М12 готовы: существующие profile/facade/private city routes и CatalogsFacade batch resolve. modules/media и media contracts отсутствуют, у М14 завершены S01/S01b.
- Исправлены устаревшие сведения об отсутствии practitioners/catalogs и обязательном city gate; nullable legacy city не блокирует private account.
- Scope этого review: план0021, status, ADR0028 —3 документа. S01 acceptance остаётся открытым; S02+ не запускались.
- Исходные S02–S09 ниже остаются Draft. До кода подтвердить exact file lists по принятому ADR/реальному М14, разделяя изменения на этапы≤10 файлов вместе с memory.
- S02/S03 должны включить существующие repository port, default-practitioners.facade.ts, practitioners.module.ts и index.ts. Schema/generated и repository/facade wiring разнести, если бюджет превышен.
- S04 разнести content/read и offerings orchestration. Реальные controllers: practitioner-profile.controller.ts и admin-practitioner-profile.controller.ts; старого practitioners.controller.ts нет. Старый strict response М22a сохраняется, details DTO/endpoints новые.
- S06/S09 явно включить admin editor, router/navigation и поддерживаемый Storybook format; при превышении бюджета отдельный wiring milestone. Реальный media facade проверяется после foundation, его методы сейчас не выдумывать.
- После закрытия вопросов текущая команда владельца охватывает весь М22b: внутренние milestones выполнять автономно. Другие roadmap пакеты, полный М14 и поздние A32/public gates этим не запускаются и не закрываются.

### Поздние gates

| Проверка | Владелец |
|---|---|
| Private content/offerings/media, роли и сохранность | М22b после настоящего practitioner media foundation |
| Upload validation/storage и полная target matrix | М14 S02–S06c; недоступные target kinds остаются открыты |
| Media integration с effective visibility | М14 S08/consumers/М34 |
| Informational schedule и profile-zone semantics | М25 |
| Publication/public DTO/hidden page-media access | М34/М41b |
| Search A32 и сравнение с арендой A10 | Search/booking пакеты; М22b закрывает только profile subset |

## Milestones
Каждый этап включает этот план и `memory/status.md` (2 файла, уже в итогах). Будущие пути подтверждаются S01; дополнительные CSS/конфиги/миграции сначала включить в бюджет.

### S01. Модель контента, selections и API
Changes: этот план, status; при архитектурном решении один ADR со свободным номером — 2–3 файла.
Steps: закрыть три Questions, принять/уточнить ADR0028, подтвердить practitioner foundation М14 и исполнимые scopes/команды S02–S09. Review выполнен; acceptance ожидается.
Done when: D; scopes/решения согласованы, каждой поздней проверке назначен пакет; открытые вопросы не скрыты под готовностью.

### S02. Domain и contracts
Changes: `packages/contracts/src/practitioners.ts`, `packages/contracts/src/index.ts`; `apps/api/src/modules/practitioners/domain/practitioner-profile.entity.ts`, `practitioner-service.value-object.ts`, `practitioner.error.ts` в domain; плюс память = 7.
Steps: контент/контакты, независимые selections и optional условия услуги по S01; plain domain без framework/ORM/contracts.
Done when: C/R/D; правила PRF-02/03 выражены без service-category каскада или room-grid validation.

### S03. Persistence контента и selections
Changes: `apps/api/src/modules/practitioners/infrastructure/persistence/practitioner-profile.table.ts`, `practitioner-activity.table.ts`, `practitioner-service.table.ts`, `practitioner-profile.mapper.ts`, `drizzle-practitioner-profile.repository.ts`; generated `apps/api/drizzle/` (резерв 3 файла); плюс память = до 10.
Steps: собственная schema, сохранение IDs/optional условий/media references по S01 без копий names; G, review точных generated paths, M. Если отдельная media table нужна, вынести в собственный milestone.
Done when: C/D/G/M; данные/links переживают restart, unique selected service не зависит от числа categories; превышение резерва требует разбиения.

### S04. Контент и каталожные операции
Changes: `apps/api/src/modules/practitioners/application/practitioners.facade.ts`; `apps/api/src/modules/operations/application/update-practitioner-profile.use-case.ts`, `set-practitioner-activities.use-case.ts`, `set-practitioner-services.use-case.ts`, `get-practitioner-details.use-case.ts`; `presentation/practitioners.controller.ts`, `operations.module.ts`, `index.ts` внутри operations; плюс память = 10.
Steps: готовые фасады accounts/practitioners/catalogs, проверка прав без city gate, сохранение независимых selections; безопасные read DTO с текущими names/visibility. Не вызывать lower modules друг из друга.
Done when: C/D; direct-API smoke подтверждает права, hide/restore retention и optional price/duration, включая 25/50 минут и отказ невалидным значениям.

### S05. Привязка медиа
Changes: `apps/api/src/modules/operations/application/update-practitioner-media.use-case.ts`, `presentation/practitioner-media.controller.ts`, `operations.module.ts`; `apps/api/src/modules/practitioners/application/practitioners.facade.ts`; плюс память = 6.
Steps: готовые MediaFacade/PractitionersFacade, итоговая проверка общей квоты/actor/revision и совместный commit; storage/validation не дублировать.
Done when: C/D; 20/21 смешанных файлов, concurrent attach, чужие IDs и rollback проверены; прежние файлы доступны с правильными правами.

### S06. Форма контента профиля
Changes: `apps/web/src/features/practitioner-editor/api/profile.ts`, `model/use-profile.ts`, `ui/ProfileForm.tsx`, `index.ts`; `apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx`, `index.ts`; `apps/web/src/app/router.tsx`; плюс память = 9.
Steps: UI-kit поля описания/образования/контактов, реальный API и city/auth guards, loading/pending/error; не публиковать автоматически.
Done when: C/D; browser smoke подтверждает reload, отказ чужому actor и независимый contact email.

### S07. Независимые деятельности и услуги
Changes: `apps/web/src/features/practitioner-editor/api/profile.ts`, `model/use-profile-offerings.ts`, `ui/ActivitiesEditor.tsx`, `ui/ServicesEditor.tsx`, `ui/ProfileForm.tsx`; плюс память = 7.
Steps: отдельные selections, optional price/duration, актуальные visible options и серверная семантика сохранения hidden links; не выводить selected activities из services.
Done when: C/D; A08 и A10/profile subset воспроизводимы, повторная услуга не дублируется, hide activity не удаляет услуги/условия.

### S08. Фото и сертификаты
Changes: `apps/web/src/features/practitioner-editor/api/profile.ts`, `model/use-profile-media.ts`, `ui/ProfileMediaEditor.tsx`, `ui/ProfileForm.tsx`; плюс память = 6.
Steps: принятый media workflow, общий счётчик ≤20, image/PDF отображение согласно ADR, серверные ошибки; UI не обходит content/access validation.
Done when: C/D; mixed uploads/reload и server rejection не теряют успешные данные; выдача private файлов защищена.

### S09. Read view, Storybook и приёмка
Changes: `apps/web/src/features/view-practitioner/api/profile.ts`, `model/use-profile.ts`, `ui/PractitionerDetails.tsx`, `index.ts`; `apps/web/src/pages/practitioner/ui/PractitionerPage.tsx`, `index.ts`; `apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.tsx`; этот план, status, roadmap — 10 файлов.
Steps: разрешённый view без login email/hidden definitions, stories тех же компонентов и согласованный smoke; router wiring при необходимости выделить отдельным этапом. Public route/read только после М34; schedule/search интеграция остаётся назначенным пакетам.
Done when: C/D и Acceptance в границах профиля подтверждены; public/поисковые остатки явно переданы, без ложного полного A32 или готового расписания.

## Done when
Вопросы/S01 закрыты, реальные prerequisites готовы; API/UI сохраняют контент, независимые услуги/деятельности и медиа с проверенными правами/лимитами. Зафиксированы результаты A08/A10/A32 в доступной части и поздние public/search gates. Draft и lint/typecheck не доказывают функциональную готовность.

## Verification
Будущие команды, сейчас не выполнялись:
- C: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`.
- D: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`; новый untracked документ отдельно проверить по структуре/ссылкам/whitespace.
- G: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=m22b_practitioner_content'`. Migration — только owned probe DB через согласованный acceptance probe; текущую demo не мигрировать, SQL не править вручную.
- R: после contracts для работающего dev API `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'`; runtime требует предварительной пересборки фактического image согласованной Make-целью.
- Proposed smoke: `printf "node .cache/m22b/api-probe.mjs\n" | make -C prog SHELL=/bin/sh sh`, аналогично browser-probe.mjs/storybook-probe.mjs; вся pipeline внутри quoted SSH remote command с project cd. Скрипты/owned DB lifecycle готовятся только после принятия S01/реального prerequisite; их отсутствие не PASS. Storybook: `make -C prog SHELL=/bin/sh storybook-build`. Сценарии — ADR0028; отчёты только prog/.cache/m22b, без секретов.
- Текущий documentation-only review: targeted `git -C prog diff --check -- memory/status.md` и отдельные heading/relative links/whitespace checks untracked plan/ADR. make check и продуктовые smoke не требуются и не запускались.

## Progress
- [x] S01 review/owner acceptance, scope/model/API fixed.
- [x] Content/contacts/domain/contracts/persistence/private self-admin API.
- [x] Independent activities/services, optional exact RUB price and duration; hidden-link retention.
- [x] Self/admin editors, role guards/navigation, private preview,12 Storybook states.
- [x] Verification: make check; API20, browser17, Storybook12, security/upgrade3, M22a regression19.
- [x] Documentation/diff review and private preview visual inspection.
- [ ] Media foundation/storage/HTTP/attach/UI — BLOCKED_BY_OWNER after sharp APNG capability failure.
- [ ] Full М22b Done — cannot close while media is blocked; public/search/schedule gates remain their packages.

## Surprises & discoveries
- 2026-11-01: во время review параллельный М20 менял номера ADR0025/0026; собственное предложение перенумеровано в ADR0028, документ М20 не менялся.
- 2026-11-01, исходный Draft: сведения об отсутствии practitioners/catalogs устарели; актуальные факты — S01 review. Разделение definitions/offerings сохраняется.
- 2026-11-01: М14 S01/S01b готов, foundation отсутствует. Для М22b нужен practitioner foundation, не полный М14/S08.

## Decision log
- 2026-11-01: создан только Draft; вопросы сохранены перед реализацией, новые архитектурные решения не приняты.
- 2026-11-01: по поручению проверить постановку и выполнить полный пакет подготовлен S01 review/ADR0028 Proposed; до решений код и соседний М14 не запускаются.

## Outcome & retrospective
Current result: all authorized non-media content/offerings/private UI work is complete and accepted by targeted evidence. Media remains explicitly blocked by the owner; full М22b is not Done. No unblocked work, questions or product defects remain in this scope. Historical execution records follow.

Documentation review: targeted git diff --check,4 обязательных раздела,18 локальных ссылок/anchors, whitespace и Proposed/handoff checks PASS. После перенумерации ADR выполняется повторная проверка; make check/product smoke не запускались, код не менялся.

2026-11-01: проверка постановки выполнена; четыре раздела есть, full implementation пока blocked по непринятым решениям и отсутствующему М14 foundation. API/DDL/runtime/tests не запускались. Следующий шаг — ответы на Questions1–3; М22b не Done.

## Исполнение после принятия — 2026-11-01
Все предыдущие вопросы закрыты ответом «да принимай и делай». Одна основная фотография плюс сертификаты image/PDF, общий предел20; API/model ADR0028 Accepted. Принят весь М22b и необходимый prerequisite М14, без повторных разрешений внутренних этапов.
Текущие изменения S01: plan0021/plan0012/ADR0028/project/status —5 документов.

Исполнимые этапы (каждый включает plan/status, до10 файлов; generated файлы отдельно):
- F01: проверка sharp/qpdf; apps/api/package.json, pnpm-workspace.yaml, generated pnpm-lock.yaml, docker/tools.Dockerfile, apps/api/Dockerfile, ADR0018.
- F02: media domain/ports/contracts: packages/contracts/src/media.ts,index.ts; modules/media/domain/{media-policy.ts,media-file.entity.ts,media.error.ts,media.repository.ts,media-storage.port.ts}.
- F03: media persistence: infrastructure/persistence/{media-file.table.ts,media.mapper.ts,drizzle-media.repository.ts}, generated drizzle migration/snapshot/journal.
- F04: storage/content: infrastructure/{file-content-validator.ts,pdf-content-validator.ts,filesystem-media.storage.ts}, application/{media.facade.ts,default-media.facade.ts}, media.module.ts,index.ts.
- F05: private resource: compose.yaml,compose.demo.yaml,Makefile,.env.example,platform/config/{env.schema.ts,app-config.ts},scripts/media-probe.mjs.
- P02: domain/contracts: contracts/src/practitioners.ts,index.ts; practitioners/domain/{practitioner-profile.entity.ts,practitioner-content.value-object.ts,practitioner-service.value-object.ts,practitioner.error.ts}.
- P03: practitioners persistence: profile.table.ts,profile.mapper.ts,drizzle-profile.repository.ts, generated migration/snapshot/journal. Существующие точные filenames practitioner-profile.* сохраняются.
- P04: domain facade: practitioners/application/{practitioners.facade.ts,default-practitioners.facade.ts}, domain/practitioner-profile.repository.ts,index.ts; service/activity refs принадлежат profile aggregate, names не хранятся.
- F06: operations media: application/{media-access.policy.ts,upload-media.use-case.ts,read-media.use-case.ts,discard-media-upload.use-case.ts},presentation/media.controller.ts,operations.module.ts,app.module.ts.
- P05: operations content/read: application/{get-practitioner-details.use-case.ts,update-practitioner-content.use-case.ts},presentation/{practitioner-content.controller.ts,admin-practitioner-content.controller.ts},operations.module.ts,index.ts.
- P06: offerings/media operations: application/{update-practitioner-offerings.use-case.ts,update-practitioner-media.use-case.ts},presentation/{practitioner-offerings.controller.ts,admin-practitioner-offerings.controller.ts},operations.module.ts.
- P07: web api/model: features/practitioner-editor/{api/profile.ts,model/use-profile.ts,index.ts},shared/api/{http-client.ts,index.ts} только если нужен binary transfer; через тот же client.
- P08: content UI: features/practitioner-editor/ui/{ProfileForm.tsx,ContactsFields.tsx},pages/practitioner-edit/{ui/PractitionerEditPage.tsx,index.ts},pages/admin-practitioner/{ui/AdminPractitionerPage.tsx,index.ts}.
- P09: offerings UI: features/practitioner-editor/{model/use-profile-offerings.ts,ui/ActivitiesEditor.tsx,ui/ServicesEditor.tsx,ui/ProfileForm.tsx}.
- P10: media UI: features/practitioner-editor/{model/use-profile-media.ts,ui/ProfileMediaEditor.tsx,ui/ProfileForm.tsx}, shared client binary read/upload если не вошли в P07.
- P11: preview UI: features/view-practitioner/{api/profile.ts,model/use-profile.ts,ui/PractitionerDetails.tsx,index.ts},pages/practitioner/{ui/PractitionerPage.tsx,index.ts}.
- P12: wiring/stories: app/router.tsx,features/auth/ui/AuthNavigation.tsx (реальный nav path подтвердить),admin accounts list link,features/practitioner-editor/ui/ProfileEditors.stories.js,view-practitioner/ui/PractitionerDetails.stories.js.
- V01: targeted scripts/media-probe.mjs и .cache/m22b API/browser/Storybook/owned DB проверки, make check; никаких full suites.
- H01: планы0012/0021/roadmap/map/index/status и ADR implementation evidence; М14 integration/public gates остаются открытыми.

Миграции только generated и owned acceptance DB. Существующее demo/data/credentials сохраняются, runtime deployment не входит. Параллельный М20 и его migrations не перезаписывать. Технический gate sharp/qpdf выполнить первым, чтобы не строить зависимый код без доказанного validator.

F01 install/tools build PASS; sharp0.35.5 и qpdf12.2.0. F02 shared domain/contracts М17 расширены для practitioner/PDF/revision, holding last-write-wins/retired-reattach ADR0029 сохранён; contracts index export уже был. Scope8 файлов вместе с plan/status. Далее общие F03–F06 ведёт М22b, М17 переиспользует public facade.

F03 media table/repository/mapper implemented (3 source+2 memory). Generated migration deferred to complete owned schema set and avoid racing М17/М20 generated journal. No database applied yet.

## Steering: media blocked — 2026-11-01
Owner declined additional APNG detector and chose «Оставить медиа заблокированными». F04–F06/P10 media implementation/acceptance blocked; F01 install/tools and shared F02/F03 preparatory files remain unaccepted foundation. Do not add file-type or an in-house image parser, do not allow APNG via sharp. Continue P02–P09/P11/P12 non-media scope with same content/offerings/API decisions, no further permission needed. Media references/storage preparation stay outside product readiness; full М22b cannot be marked Done.

P02 implemented: content/contacts and independent selections/service value object, additive details/patch contracts. Existing city response/routes unchanged. Media fields/UI not added while owner-blocked. Scope4 source+2 new source? entity/contracts/2 VOs=4 source +2 memory=6. Next P03 persistence.

P03 tables/mapper/repository implemented: own-schema activities/services unique refs, PostgreSQL bigint price, nullable content+contacts default for legacy profiles. Updates separate content/city from selections. Seven source files+plan/status=9. Generated migration next after existing parallel schema changes settle; no demo DB changes.

P04 facade methods updateContent/updateActivities/updateServices implemented on same WriteContext; domain owns independent delta and optional service terms. Public types exported, no cross-module DB queries. Scope3 source+2 memory=5. Next P05/P06 protected operations/composition.

P05 protected self/admin details/content operations+presenter+composer/access/wiring implemented,8 source+2 memory=10. Names/visibility resolved through CatalogsFacade under same transaction, hidden details admin-only; no login email. Next P06 offerings.

P06 offerings routes/use case implemented: visible add/upsert revalidated under lock, remove own refs independently, hidden retained, bigint mapped at HTTP edge. Scope5 source+2 memory=7. Next targeted backend check/format/generate.

P05b scope: apps/api/src/bootstrap-app.ts + plan/status; add practitioners to the existing no-store/origin middleware matcher so direct new API failures are protected. F03 generated0009 review found media pgSchema was not exported, so namespace CREATE was omitted; own unapplied0009 is regenerated via official drizzle-kit drop/generate, no SQL hand edits. Media runtime remains blocked.

P07 API/query/action/form hooks implemented: actor+target keys, strict response parsing, pending guard, errors, targeted city-profile invalidation; content form tracks only touched fields. Scope3 source+2 memory=5. Next P08 presentational forms/pages.

P05c read projection exposes editable from current target account in same transaction; admin deleted profile read-only in UI. Contracts/composer/presenter + form hook explicit return + memory=6 files. 0009 regenerated through official drizzle-kit drop/generate; CREATE SCHEMA media now present, SQL untouched by hand.

P07b admin target lookup uses existing M22a account→profile API with actor/account query key; no account credentials copied. Scope2 source+2 memory=4.

P08 content/contact forms and self/admin editor pages implemented using same UI-kit Input/Textarea/Stack. Touched-field PATCH, independent contact email, readonly deleted targets. Scope6 source+2 memory=8. Feature connected component/index comes in P09; no UI readiness yet.

P09 independent activity/service editors and connected feature implemented (7 source+2 memory=9). Optional exact RUB conversion,25/50 minutes, explicit remove, hidden admin rows read-only conditions, catalog reload/errors and pending. Media UI not exposed. API acceptance running in own DB. Next P11 preview/P12 wiring/storybook.

API acceptance run1:18/20 PASS, owned DB cleanup PASS. Fixed actual invalid-money bug: Zod refinements run after failed regex, so BigInt('1.5') threw500; guarded conversion now yields400. Existing broad validation case is its regression. Content-Type probe expectation corrected403→415 to match existing ADR0017 policy; production policy unchanged. Rebuild/recheck targeted API next.

P11 private preview implemented with real self details query, current visible services/activities, optional terms, five contacts without login email, multiline content. Scope7 source+2 memory=9. Public visibility/schedule/media not claimed. Next routes/nav/stories and UI gate.

P12 wired self preview/editor and admin account-profile route with role guards, account/admin navigation and12 Storybook states using same actual forms/details. Scope6 source+2 memory=8. Next full check/targeted browser/storybook and legacy upgrade/revoke. Media blocked by direct instruction.

Backend API run2:20/20 PASS, owned cleanup PASS. Full make check PASS and Storybook build PASS. Before final browser checks, readonly service form separates disabled from busy so deleted-account display does not show a permanent saving state; 2 source+plan/status=4. Next browser/Storybook12, populated upgrade/revoke and existing M22a regression.

V01 extra probes: real UoW revoked session/target deletion while waiting; populated pre0009→current/repeat upgrade. Existing M22a API copied into own cache, preserving old-column migration assertions and adding new content/default assertions; old M22a reports/scripts untouched. Browser/Storybook probes use owned resources.

V01 persistence/security3/3 PASS and existing M22a API19/19 PASS. Browser run1 failed in probe route lifecycle: unroute raced paused route.continue (harness, not app); fixed by awaiting handler completion before unroute. Crash-owned DB identified only by manifest/DB marker plus exact own test profile fingerprint, zero active connections, then safely dropped. New run ID is persisted immediately. Product acceptance pending browser rerun.

Browser run2:15/17 PASS (including cleanup/no JS errors). Found actual checkbox UX bug: controlled checked used only server props, so it reverted immediately while saving; fixed with local pending choice and rollback to canonical props after outcome. One dependent hide/activity case cascaded from failed toggle. Added model/use-profile-activities.ts, ActivitiesEditor.tsx + plan/status=4 files; existing browser toggle case is regression. Storybook12/12 and persistence/security3/3 and M22a API19/19 PASS. Browser rerun next.

Browser run3:16/17 PASS; both activity checks now PASS after real UI fix. New single failure in pending probe read isDisabled immediately on network arrival before React mutation observer render; replace instantaneous read with waiting for actual disabled DOM state while request remains gated, then assert disabled/count=1. No product policy/expectation weakened. Named pending case has one failed run; next targeted full probe validates same current source.

Browser setup retry hit concurrent Nest build clearing shared apps/api/dist (missing postgres-business-unit-of-work.js), not a product-case failure. Browser now runs the current tsc compiler output in apps/api/.cache/m22b-build with generated artifact manifest/node_modules link; own fixture load targets that output. All remains in same project/local Docker, no source clone, separate sandbox/service or VM artifact. This prevents parallel M17 builds deleting active test imports. Pending DOM wait remains unverified until next run.

V01 final browser17/17 PASS (actual current compiler output, no JS errors, owned cleanup), API20/20, extra security/upgrade3/3, M22a19/19. Preview screenshot visually inspected through SSH image stream, no VM files. Temporary own compiler runtime artifact removed after success (reports/source/reproduction script retained); next browser run first recompiles it. Final scoped Storybook output .cache/m22b/storybook-site avoids parallel build output collisions.

## Final acceptance — 2026-11-01
- API20/20: access/Origin/content validation/nullable semantics, independent selections/25–50 minutes/exact bigint, hide/restore/rename/explicit remove, rollback/concurrency and API restart; owned DB cleanup PASS.
- Extra3/3: revoke after guard while waiting for lock; deleted target while waiting; populated pre0009→current/repeat migration preserving legacy fields/defaults. Existing М22a API19/19 PASS from own copied regression.
- Browser17/17: real self/admin flows, validation/error/retry/pending, immediate checkbox feedback, independent terms, hide/restore, private contacts/no login email, readonly deleted target, role rejection/cache isolation, no JS errors and owned cleanup.
- Storybook12/12 from final current source in .cache/m22b/storybook-site; actual forms/details, optional/readonly/pending/hidden/large exact money. Final make check PASS, git diff --check PASS.
- Private preview visually inspected via SSH image stream; screenshots .cache/m22b/{editor,preview,admin-editor,storybook-content,storybook-invalid-price}.png.
- One crashed browser-run orphan was removed only after manifest/database marker, exact own fixture fingerprint and zero active connections matched; later run cleanup PASS. Reports .cache/m22b/*results.json and acceptance-summary.json.
- Temporary compiler output was used to avoid concurrent Nest dist deletion and removed after acceptance; generated files/reports remain local inside this project, never on VM.
- No deployment, demo migration/reset, commit/push or subsequent package start. Media runtime/public validation is not claimed. Next step: new owner instruction; media remains blocked.

Reproduction uses existing Make sh (inside the usual SSH/project command):
  pnpm --filter @app/contracts run build
  pnpm --filter @app/api exec tsc -p tsconfig.build.json --outDir ../../.cache/m22b/api-build
  node .cache/m22b/prepare-browser-runtime.mjs
  node .cache/m22b/browser-probe.mjs
Other probes: node .cache/m22b/{api-probe,persistence-security-probe,m22a-api-regression,storybook-probe}.mjs; main API probes first require normal API build. Storybook: pnpm --filter @app/web exec storybook build --output-dir ../../.cache/m22b/storybook-site. All via existing Make sh in Docker, never host Node.

Final review follow-up: previous mutation success persisted when new local validation failed without sending a request. Feedback resets on content/contact/service edits; existing browser cases now require zero success notices on invalid input. Scope8 source+plan/status=10; API/data unchanged. Current browser17/Storybook12/check rerun follows.

Final verification after feedback fix: browser17/17 and Storybook12/12 PASS (new assertions: no stale success on invalid content/service input). Concurrent check saw emitted JS under apps/api/.cache because root ESLint ignores only root .cache. No rules weakened: compiler output moved by tsc --outDir into existing root .cache/m22b/api-build; generated artifact manifest/fixture loader updated. Bootstrap smoke and final check follow. Source logic unchanged.

V02 final metadata verification scope: .cache/m22b/changed-files.json, dashboard-probe.mjs, own report/link/whitespace/database cleanup audit; plan/status updated with final results. SVG M22b stays partial, status note explicitly media blocked, no false full Done.

Final source check PASS after compiler artifacts moved to root cache; browser17/17 (including stale-success regression), Storybook12/12, runtime bootstrap/path smoke PASS. Dashboard probe targets unique #detail-status-note because partial state intentionally repeats the note in a notice; first broad getByText was ambiguous, no map/product change required. Final dashboard/audit/links follow.

Final closed verification: source make check PASS; API20/browser17/Storybook12/security+upgrade3/М22a19 PASS (71 core checks), dashboard3/3 PASS, compiler-path bootstrap PASS, owned DB0 and declined file-type absent. Stale-success regressions pass in current browser cases. Complete scope inventory .cache/m22b/changed-files.json; summary/final-audit JSON authoritative. No unblocked work/questions remain; full media/М22b stay owner-blocked.

Final documentation audit:80 scoped paths/33 local links/required4 sections/whitespace PASS; git diff --check PASS. Temporary official migration-drop tools container identified by exact command and start time matching own transcript file was stopped; owned DB0, runtime/demo containers untouched. All unblocked work complete; media remains blocked by owner.


## Publication scope — 2026-11-02
Owner explicitly requested diff, make check, commit and GitHub publication. Publish completed non-media content/contacts/independent offerings/private API/UI/preview only. Blocked media dependencies/tools/shared contracts/domain/persistence and unrelated tasks remain local, excluded from this feature commit.
Migration0009 is generated with the installed official drizzle-kit API against the last published snapshot0007, using only the three practitioner tables. The pending holding-media0008 and media.files preparation are excluded. Journal/snapshot chain directly follows0007; numeric gap8 is intentional. Before publishing pending media/holding DDL, regenerate it forward from published0009 with a later journal timestamp; never insert an older migration into published history.
Evidence: .cache/m22b/publish/{check.log,tree-check.log,diff-stat.txt,review.json,selection.json}. Exact publication tree must pass the normal Make check and targeted API/security/populated-upgrade probes before commit. Existing 71 core acceptance checks remain recorded above; full M22b/media stay owner-blocked. No deployment or demo migration/reset is authorized by this publication.

Publication completed: feature 06fe6e1bef914f92b03760723778a59bbcdcbc30 pushed to GitHub main and remote SHA verified. Source make check, exact publication tree check (lint/types), official Drizzle check, API20/20 and security/populated-upgrade3/3 PASS. 65 scoped files; unrelated work and blocked media preparation remain local. Reports .cache/m22b/publish/review.json and publication.json. Offline dependency preparation lacked metadata; frozen-lockfile installation succeeded and no dependency changes entered the commit.
