# 0015. М17 — интерфейс холдинга и фотографии

- Status: Done — проверенный объём без медиа принят владельцем 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-01.
- Reviewed: 2026-11-01 by Codex.
- autonomous: false.
- Roadmap: [М17](0002-development-plan.md); М16, М10/М11 и UI-kit М05b завершены. В М14 приняты S01/S01b, но media foundation S02–S07 ещё не реализован; публичная приёмка зависит от М34 и настоящих location pages.
- Related ADRs: [0011](../decisions/0011-domain-boundaries.md), [0012](../decisions/0012-booking-transactions.md), [0016](../decisions/0016-ui-kit-delivery.md), [0017](../decisions/0017-accounts-auth.md).
- **Текущий результат:** Done в принятом объёме; см. актуальное решение ниже.

## Актуальное решение владельца — 2026-11-02

Done по принятому владельцем объёму без медиа (02.11.2026). Данные/private UI холдинга опубликованы0654e84; make check и exact-tree check, API7/browser13/Storybook9 PASS. Фото перенесены в B009. Public/location приёмка остаётся в М34/М18/М40.

[B009 — пользовательские медиа](../backlog.md#b009--пользовательские-медиа-фотографии-и-сертификаты) заменяет прежние media prerequisites, scope и media acceptance этого плана. Записи ниже о media block/full not Done — история до изменения объёма; незавершённые медиа не отмечаются проверенными. Публичные gates не отменяются. Повторных продуктовых проверок, изменений кода или deployment при этом закрытии не выполнялось.

## Goal
Дать хозяину интерфейс заполнения своего холдинга: название, описание, общие публичные контакты и до пяти фотографий с обложкой/порядком; предоставить страницу холдинга с переходами к локациям даже при единственной локации.

## Scope
Текущее поручение: проверить постановку и затем выполнить весь М17 при отсутствии вопросов. На проверке изменяются этот план и `memory/status.md`; открытые вопросы перечислены в актуальном разделе ниже.
Будущий пакет: feature редактирования холдинга, страницы private/read view, интеграция media и необходимая серверная привязка/порядок/обложка в places через operations. Все пути ниже относительны `prog/`; новые имена — кандидатный scope до S01, не утверждённый API.
Публичная страница остаётся обязательной частью результата, но её открытие и публичная приёмка зависят от готовой эффективной видимости М34; private preview не заменяет её.

## Constraints
- Всё только через `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`; shell=/bin/sh, login=false. Сначала hostname/pwd и актуальные AGENTS. Проектные данные/временные материалы только на local внутри проекта, без Bash, VM-копий, дополнительных sandbox или переноса авторизации.
- Tooling только Docker/Make с SHELL=/bin/sh. Читать workflow, frontend, architecture, contracts, backend, security; для schema — database. Playbook не применяется, Superpowers не запрошены.
- Русский desktop UI использует установленный UI-kit ADR0016 и те же компоненты в Storybook; app → pages → features → shared, без feature→feature imports. Fetch только shared/api, server state — TanStack Query, ответы проверяются contracts.
- Хозяин редактирует только свой единственный holding; admin сохраняет ACC-02 доступ. Проверки владения/актуального actor выполняются сервером, в записи повторно после lock; route guard недостаточен.
- Пять контактов независимы: phone, contact email, Telegram, WhatsApp, website. Login email не подставляется и не публикуется автоматически; location overrides не переписываются при изменении общих контактов.
- Фото необязательны; максимум 5 для holding отдельно, каждый файл ≤5 MB по media ADR. Нет общего owner-limit 20. Без явной обложки используется первая фотография.
- Media владеет bytes/metadata/ограничениями, places — выбранными media IDs, порядком и обложкой. Привязка/квота/доступ проверяются атомарно через согласованные фасады; UI не является единственным ограничителем.
- Не открывать draft/hidden страницу или прямые storage URLs в обход М14/М34. Сохранение формы само по себе не публикует страницу; не реализовывать lifecycle преждевременно.
- Новые API/модель/зависимости требуют решения до реализации. Текущий запрос полного М17 разрешает последовательный проход его milestones после закрытия вопросов; каждый ≤10 файлов с памятью. Другие пакеты автоматически не запускаются. Без commit/push, reset демо, новых тестов по одному описанию и несвязанных правок.

## Out of scope
Создание owner+holding и базовые данные — М11/М16; storage/upload validation — М14; редактор location — М18, карта/фото location — М19, room UI — М21. М34/М35 отвечают за эффективную видимость/жизненный цикл. Нет второй личной страницы хозяина, room cards прямо на holding, бронирования или полного A02.

## Context for a new agent
Источники: [PLC-01/04/05](../project.md#places), [ACC-02](../project.md#acc-02), [VIS-01/02](../project.md#visibility), A02, DEL-01.
Проверено на local: router уже содержит auth/account/admin/catalog pages; М11 создаёт настоящий единственный holding, М16 предоставляет private/admin holding/location API. Цикл М11↔М16 снят ADR0019 и завершённой реализацией. Holding UI, location pages и media runtime отсутствуют; текстовая форма использует М16 без повторного создания holding. UI-kit поставлен по ADR0016; историческая неопределённость способа поставки в frontend rules неактуальна.

## Acceptance (observable)
- Хозяин открывает свой holding, сохраняет имя/описание/пять контактов; reload показывает серверные значения. Ошибки не выдаются за успех, формы имеют labels/loading/pending/error.
- Изменение holding phone/email отражается только в наследующих полях реальной location; явно заполненный override остаётся прежним. Пустое поле location наследует соответствующий holding contact независимо от других полей.
- Отсутствие фото/описания не делает holding недопустимым; readiness публикации требует имени, но окончательное решение видимости остаётся М34.
- До пяти корректных фото сохраняются; шестое/oversized/недопустимое и чужое media ID отклоняются сервером. Конкурентная попытка не превышает лимит.
- Порядок и явная обложка сохраняются после reload/restart; без явной обложки первая фотография становится обложкой. Ошибка upload/attach не уничтожает ранее сохранённые фотографии.
- Holding read page существует и при одной location, содержит информацию/контакты/фото и ссылки на локации, без прямого списка комнат. Неавторизованный запрос не раскрывает private/draft данные.
- После готовности М34 публичная доступная страница открывается гостю, скрытая показывает «Страница недоступна» без контента/доступа к скрытым media. До этого публичный подпункт A02 остаётся открытым, private preview его не закрывает.

## Questions / readiness gate
1. Какие окончательные holding DTO/routes и media upload/attach/remove/order/cover APIs приняты в М14/М16? Где координируются атомарные изменения media/places и какие persistence поля нужны?
2. Как редактирование обрабатывает concurrent revision, незавершённый upload и удаление выбранной обложки? Уточнить договорённую семантику без удаления bytes, нужных другим объектам, и без выдуманного cleanup.
3. Какие owner/admin маршруты и UI navigation уже предоставляет М10/М11? Уточнить editing/read view и вывод контактов, сохранив серверную validation М16, без нового rich-text редактора или URL protocol policy по предположению.
4. Как отделить готовую private часть от публичного шага после М34 и какие location summary DTO/ссылки доступны к тому моменту? Не выдавать неполную видимость за публичный каталог и не вычёркивать holding page.
5. Какие реальные location данные доступны для проверки наследования и однолокационного holding? Зафиксировать точный Docker/Make browser/API smoke, безопасные fixtures и проверки media 5/6/concurrency без reset демо.
S01 документирует ответы и конкретные scopes/команды. При открытом вопросе зависимый этап не запускается; описание остаётся частично не готовым, принятые PLC/ADR правила не пересогласуются.

## Milestones
Каждый этап дополнительно меняет этот план и `memory/status.md` (2 файла, включены в итог). Пути будущего кода подтверждаются S01; новые файлы/миграции сначала включить в бюджет. Не дублировать уже реализованный код М14/М16.

### S01. Уточнить интеграцию и порядок приёмки
Changes: этот план, status — 2 файла; новый ADR при архитектурном решении со свободным номером, до 3.
Steps: закрыть Questions, сверить реальные М14/М16/auth API, разделить private и dependent public приёмку, уточнить scope/команды S02–S07.
Done when: D; API/модель и scopes согласованы, каждый поздний gate имеет явную зависимость. Публичный gate М34 не считается закрытым по описанию.

### S02. Сохранение ссылок, обложки и порядка
Changes: `packages/contracts/src/holdings.ts`; `apps/api/src/modules/places/domain/holding.entity.ts`, `infrastructure/persistence/holding.table.ts`, `infrastructure/persistence/holding.mapper.ts` внутри places; generated `apps/api/drizzle/` (резерв 3 файла); плюс память = до 9.
Steps: только необходимые отсутствующие поля/DTO по S01, согласованная representation порядка/обложки; generated migration с review точных имён до применения. Если М16 уже реализовал поля, не создавать повторную миграцию.
Done when: C/R/D и G/M при schema change; IDs/порядок/cover сохраняются, generated SQL не правился вручную; больше 3 generated файлов требует переразбиения.

### S03. Серверная привязка и изменение фотографий
Changes: `apps/api/src/modules/operations/application/update-holding-media.use-case.ts`, `presentation/holding-media.controller.ts`, `operations.module.ts`, `index.ts` внутри operations; `apps/api/src/modules/places/application/places.facade.ts`; плюс память = 7.
Steps: связать готовые media/places фасады, актуальный actor/target, проверку квоты и атомарную запись; не писать чужие таблицы и не открывать bare storage URL. Если необходимы иные adapters/ports, S01 пересчитывает отдельный этап.
Done when: C/D; согласованный API smoke доказывает отказ чужому actor/ID, 5/6 лимит, rollback при отказе и сохранность предыдущих фото.

### S04. Форма данных холдинга
Changes: `apps/web/src/features/edit-holding/api/holding.ts`, `model/use-holding.ts`, `ui/HoldingForm.tsx`, `index.ts` внутри edit-holding; `apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx`, `index.ts` внутри page; `apps/web/src/app/router.tsx`; плюс память = 9.
Steps: загрузка/сохранение реальных данных, имя/описание/пять контактов через UI-kit, владелец/admin доступ и серверные ошибки; cache invalidation без изменения location overrides.
Done when: C/D; browser/API smoke подтверждает reload, независимые контакты и отказ чужому владельцу; login email не появляется автоматически.

### S05. Фотографии, порядок и обложка
Changes: `apps/web/src/features/edit-holding/api/holding.ts`, `model/use-holding-media.ts`, `ui/HoldingPhotosEditor.tsx`, `ui/HoldingForm.tsx`, `index.ts` внутри edit-holding; плюс память = 7.
Steps: upload/attach/remove, выбранная обложка и доступное управление порядком; errors/pending и очистка только временного UI preview. Не добавлять drag-and-drop dependency; способ взаимодействия утвердить S01.
Done when: C/D; 0/1/5/6 фото, server rejection и cover/order после reload проверены; ошибочная загрузка не стирает успешные данные.

### S06. Страница холдинга и ссылки на локации
Changes: `apps/web/src/features/view-holding/api/holding.ts`, `model/use-holding.ts`, `ui/HoldingDetails.tsx`, `index.ts` внутри view-holding; `apps/web/src/pages/holding/ui/HoldingPage.tsx`, `index.ts` внутри page; `apps/web/src/app/router.tsx`; плюс память = 9.
Steps: view с информацией/контактами/фото и location links, включая единственную локацию; только готовые разрешённые read API. Public endpoint/route включать после М34, без локального вычисления разрешений вместо backend.
Done when: C/D; private view проверен при доступных prerequisites; публичная часть и A02 holding-page проходят после М34. До неё S06/полная приёмка явно остаются незавершёнными.

### S07. Storybook и итоговая приёмка
Changes: `apps/web/src/features/edit-holding/ui/HoldingForm.stories.tsx`, `HoldingPhotosEditor.stories.tsx` в том же ui; `apps/web/src/features/view-holding/ui/HoldingDetails.stories.tsx`; этот план, status, `memory/plans/0002-development-plan.md` — 6 файлов.
Steps: stories используют те же компоненты без real credentials; выполнить согласованные browser/API проверки, отдельно записать фактический статус public gate/наследования.
Done when: C/D и Acceptance доказаны в полном scope М17; отсутствие М34/данных не маскируется Done. Полный A02 и будущие пакеты автоматически не закрываются.

## Done when
Вопросы/S01 закрыты, М14/М16/auth готовы; сохранение данных и фотографий работает с серверными правами/лимитами, holding page и links проверены, включая public gate М34. Частично выполненный private UI не означает завершённый М17.

## Verification
Будущие команды, сейчас не запускались: C — `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh check'`; D — `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check'`.
R при contracts change — `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh restart s=api'` для работающего dev API; runtime сначала требует rebuild соответствующего image.
G/M при schema change — `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-generate name=holding_media'`, после review — `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh db-migrate'`.
Точный Docker/Make browser/API smoke и данные фиксирует S01; C не заменяет функциональную приёмку. Артефакты только внутри проекта; приложение/тесты ради описания не запускать.

## Progress
- [x] S01 — принят владельцем с last-write-wins, без version/409.
- [ ] S02 — holding photo fields/persistence/generated0008 подготовлены; photo persistence acceptance gated М14.
- [ ] S03a — narrow places facade подготовлен; consumer integration/acceptance gated М14.
- [ ] S03b — shared media reconciliation/HTTP; owner-blocked prerequisite.
- [x] S04 — данные/пять контактов/owner-admin routes/navigation.
- [ ] S05 — фото: components/hooks/stories подготовлены, product wiring/acceptance blocked.
- [x] S06-data — private holding page и реальный location list.
- [x] S07-components — Storybook и data/API/browser acceptance.
- [ ] S06-public/S07-full — настоящие location links, фотографии и public/hidden media gates.

## Surprises & discoveries
- 2026-11-01: holding/media features ещё отсутствуют; public view требует отдельного позднего gate, не временного обхода visibility.

## Decision log
- 2026-11-01: подготовлен только Draft; вопросы записаны перед реализацией, новые решения не приняты.

## Outcome & retrospective
Реализация не запускалась; результаты приёмки отсутствуют.

## Проверка постановки — 2026-11-01

Запрошен весь М17, а не только описание. Код не запускается до ответа на вопросы ниже.
Этот раздел уточняет исторические candidate scopes/Questions; решения здесь **предложены, не приняты**.
Основание: prog/AGENTS.md §2 (новые API и неоднозначные требования), workflow §5/§8
(модель/протокол требуют ADR, нельзя угадывать публичный API).

### Goal / Scope / Constraints / Done when
- Goal: определён — один настоящий holding, данные/контакты/до пяти фото, отдельная страница и links.
- Scope: указан по слоям, но оригинальные пути частично устарели: concrete facade —
  `places/application/default-places.facade.ts`; HTTP orchestration находится в operations.
  Нужны также реальный multipart transport в shared/api, навигация из account и приёмочные probes.
- Constraints: SSH/local/Docker, UI-kit, ownership, пять независимых контактов и server quota ясны.
  Полный запрос разрешает все собственные этапы, но не незапрошенное выполнение М14/М34/М40.
- Done when: наблюдаем, однако **недостижим сейчас в полном объёме**: нет media foundation,
  effective public visibility и destination location pages. Private preview не закрывает публичную часть.
  Lint/types или один текстовый редактор не означают Done М17.

### Что проверено и какие исходные вопросы уже закрыты
- Host/cwd: `vladimir-CompName`, `/home/vladimir/Documents/TakeRoom`; Git root — `prog/`.
  Прочитаны актуальные parent/root/prog AGENTS и relevant rules; Playbook не применяется.
- Q1, базовая часть: ADR0022 Accepted, М16 Done. Существуют
  `GET /api/v1/holdings/mine`, `GET/PATCH /api/v1/holdings/:id`,
  `GET /api/v1/admin/accounts/:id/holding`,
  `GET /api/v1/holdings/:id/locations`; DTO — contracts/holdings.ts и locations.ts.
  PATCH нормализует пустые строки в null, omitted сохраняет поле; пять контактов независимы.
  Фото/cover/revision в HoldingResponse, entity/table/repository пока нет.
- Q1, media: ADR0018 принят, но готов **только harness S01b**.
  `apps/api/src/modules/media/`, media contracts, upload/read/discard endpoints отсутствуют.
  Accepted HTTP proposal в ADR0018 не является действующим API. М17 ждёт foundation М14/S06c,
  а не полного М14/S08; завершение одного harness это условие не выполняет.
- Q3: реальные auth/account/admin navigation и RequestOriginGuard существуют.
  Holding routes ещё не добавлены. Plain text и server validation М16 переиспользуются;
  login email нельзя копировать в контакты.
- Q4: М34 не начат; private LocationListResponse уже есть, но содержит только id/holdingId/name/
  description/contactOverrides/effectiveContacts, без публичного URL/visibility.
  Router не содержит location page. Private destinations остаются М18, public destinations — М40.
  Не создавать временные страницы или обещать работающие ссылки на отсутствующие routes.
- Q5: М16 оставил постоянный `make places-probe stage=all` и `scripts/places-fixture.mjs`:
  owned DB/accounts/holding/location, общий server и cleanup можно переиспользовать.
  Историческая приёмка М16 —19/19, не результат нового прогона М17.
  Shared HttpClient пока сериализует только JSON; FormData нельзя передавать его нынешнему post().

### Предложение A: DTO, фото и конкурирующие изменения
1. Сохранить М16 GET/PATCH и его normalisation/permissions для текстовых данных.
   Дополнить HoldingResponse полями `photoIds: UUID[]`, `coverPhotoId: UUID|null`,
   без revision-поля. Новый holding: [], null. Последующее решение владельца ниже заменяет исходное version proposal.
   Places хранит ordered IDs/explicit cover/mediaRevision, media — bytes/metadata/state/quota.
2. Новый `PUT /api/v1/holdings/:id/photos` принимает полный результирующий набор
   `{ photoIds, coverPhotoId }`, возвращает HoldingResponse.
   photoIds уникальны, максимум5; cover null либо один из photoIds. Только photo, не PDF/map.
   Operations в одном WriteContext после lock повторяет actor/target/ownership/revision,
   вызывает media attach/retire/quota и places update; отказ откатывает обе части.
3. `targetRevision` принятого upload API М14 для holding равен mediaRevision.
   Только успешное изменение фото/порядка/cover увеличивает mediaRevision; текстовый PATCH
   сохраняет прежнюю семантику и не создаёт конфликт фото. Stale revision →409 без перезаписи:
   UI перечитывает серверные данные и требует повторить действие, без автоматического merge/retry.
   Точные signatures готовых MediaFacade/target adapters сверить после М14, не выдумывать их в М17.
4. Без explicit cover показывать первую фотографию. Удаление выбранной обложки посылает null:
   первой оставшейся становится видимая обложка, при пустом наборе обложки нет.
   Управление порядком — кнопки «Выше»/«Ниже», cover — radio/button, без DnD dependency.
5. Загрузка и привязка раздельны по ADR0018; ошибка не очищает сохранённые IDs.
   Явный отказ пользователя от staged upload вызывает существующий discard API после его реализации.
   Unlink переводит attached metadata в retired; bytes не удаляются. Не добавлять GC/cleanup.
   В shared HttpClient добавить multipart метод с теми же credentials/header/session/error checks,
   без ручного multipart Content-Type; fetch остаётся только в shared/api.

### Предложение B: порядок работ и полнота
Рекомендуется сначала **отдельно поручить media prerequisite М14 для holding**.
Полный foundation М14/S06c также ждёт room target из М20; поэтому запрос М14 не означает
автоматический запуск М20 или разрешение объявить всю матрицу S06c/S07 готовой по одному holding.
Если остальные targets ещё не готовы, потребуются явно принятый holding-specific handoff
и сохранение остальных gates М14 открытыми; исходный gate М17/S06c самовольно не ослабляется.
Затем выполнить весь доступный private М17 (модель/атомарные media operations, форма, фото, read view,
Storybook и owned browser/API приёмка), сохранив поздний публичный gate открытым.
М17 целиком остаётся In progress до М34 и готовых location destinations; public gate затем включает
доступ гостя/hidden denial/media denial и настоящие ссылки, включая единственную location.
М18 может зависеть от готового private интерфейса М17, а не ждать его поздней публичной приёмки:
иначе полный М17 с location links и будущие location pages образуют цикл поставки.
Изменение dependency wording в roadmap согласовать этим же решением; задачи М34/М40 автоматически
не запускать. Альтернатива сейчас — только текстовая форма на М16; это явно частичная работа М17,
без фиктивных фото/ссылок/public permissions и без отметки Done.

### Уточнённые candidate scopes после принятия S01
Все пути относительно prog; каждый этап включает этот план и status (ещё2 файла).
Сначала выбранный ADR в memory/decisions/ со свободным номером; до принятия код/DDL не создаётся.
- S02a, contracts/domain: packages/contracts/src/holdings.ts;
  places/domain/holding.entity.ts, places.error.ts. До5 файлов с памятью.
- S02b, persistence: places/infrastructure/persistence/{holding.table.ts,holding.mapper.ts,
  drizzle-holding.repository.ts}; generated apps/api/drizzle/<next>_holding_media.sql,
  meta/<next>_snapshot.json, meta/_journal.json. До8 файлов; точные имена после generation/review.
- S03, server: places/application/{places.facade.ts,default-places.facade.ts};
  operations/application/update-holding-media.use-case.ts;
  operations/presentation/holding-media.controller.ts; operations/operations.module.ts. До7 файлов.
  Если М14 не предоставил необходимый facade/target adapter, этап заблокирован, не замещать foundation.
- S04a, data editor: features/edit-holding/{api/holding.ts,model/use-holding.ts,ui/HoldingForm.tsx,index.ts};
  pages/holding-edit/{ui/HoldingEditPage.tsx,index.ts}; app/router.tsx. До9 файлов.
  Предлагаемые owner routes /account/holding и /account/holding/edit читают mine;
  admin routes /admin/accounts/:accountId/holding и /edit используют accepted account holding GET.
  Один и тот же editor работает с найденным holding ID, права повторно проверяет server.
- S04b, navigation: pages/account/AccountPage.tsx; pages/admin-accounts/ui/AdminAccountsPage.tsx.
  До4 файлов: owner вход в свой holding, admin ссылка для owner account.
  Read routes используют S06; public /holdings/:id не открывать до М34.
- S05, photos: features/edit-holding/{api/holding.ts,model/use-holding-media.ts,
  ui/HoldingPhotosEditor.tsx,ui/HoldingForm.tsx}; shared/api/http-client.ts. До7 файлов.
- S06, private view: features/view-holding/{api/holding.ts,model/use-holding.ts,ui/HoldingDetails.tsx,index.ts};
  pages/holding/{ui/HoldingPage.tsx,index.ts}; app/router.tsx. До9 файлов.
  Переходы на location включать только вместе с реально доступными destinations; public шаг отдельный
  после М34, тогда же уточнить exact public contracts/paths. S06 целиком до этого не завершён.
- S07a, acceptance harness: Makefile и scripts/{holding-ui-probe.mjs,holding-ui-fixture.mjs,
  holding-media-cases.mjs,holding-browser-cases.mjs,holding-storybook-cases.mjs}. До8 файлов.
  Предложенные новые Make targets: holding-probe stage=api/browser/storybook/public.
- S07b, stories/audit: features/edit-holding/ui/{HoldingForm.stories.tsx,HoldingPhotosEditor.stories.tsx};
  features/view-holding/ui/HoldingDetails.stories.tsx; roadmap/map/task index + память. До8 файлов.
  Финальное закрытие и public audit выполняются только при готовых зависимостях.
places/operations означают apps/api/src/modules/<name>/; frontend пути — apps/web/src/.

### Verification proposal
Будущие Docker/Make команды, **не запускались** и новые targets пока отсутствуют:
`make -C prog SHELL=/bin/sh check`, `storybook-build`, `places-probe stage=all`,
`holding-probe stage=api`, `holding-probe stage=browser`, `holding-probe stage=storybook`;
`holding-probe stage=public` — только после public prerequisites.
Все команды через ssh taskstree-local с cd в /home/vladimir/Documents/TakeRoom.
Миграция generated по `db-generate name=holding_media`; применение только в owned probe DB,
не в demo. API после contracts rebuild/restart в принадлежащем probe процессе.
Обязательные cases: данные/reload,5 контактов/overrides,guest/foreign/practitioner/admin permissions,
0/1/5/6 фото,валидность/5MB,чужие ID,две конкурентные операции на последнем месте,stale409,
rollback,cover/remove/reorder,restart,upload failure сохранность; public/hidden/media/real links — поздний gate.
Artifacts: prog/.cache/m17/ на local, без cookies/passwords/env; собственные DB/accounts/files cleanup.
Checks не подменяют product gate; full suite/demo reset/build/deploy/commit/push не запрашивались.

### Вопросы для владельца
1. Принять предложение A о новых photo DTO/PUT, mediaRevision+409, fallback cover и кнопках порядка?
2. Какой порядок выбрать: рекомендуемый B (сначала отдельный holding prerequisite М14, затем private М17,
   поздняя полная публичная приёмка после М34/location pages), либо сейчас только текстовая часть М17?
   Full Done сохраняет исходные критерии в обоих случаях; публичная часть не исключается.
S01 и dependent код остаются открытыми до ответа. Документальная проверка выполнена,
новых architectural decisions пока не принято; других пакетов исполнитель не запускал.

## Принятие и execution scope — 2026-11-01
Владелец принял A с изменением: последнее сохранение галереи побеждает, без revision/409.
Порядок B принят; разрешены holding-specific М14 и затем private М17 целиком в этой сессии.
Все исторические ожидания ответа выше закрыты этим решением; S01 завершён.
ADR: [0029-holding-media-last-write-wins.md](../decisions/0029-holding-media-last-write-wins.md).
Не реализовывать/не сохранять mediaRevision, expectedRevision или holding targetRevision.
Stale gallery может восстановить retired фото своего holding; discarded/foreign IDs запрещены.
Существующий write lock/квота/permissions/rollback обязательны, без optimistic concurrency.
Полная публичная приёмка и location links сохраняют поздние gates.

Дополнительные scopes М14 к принятым S02–S06b:
- F01 contracts/domain: packages/contracts/src/{media.ts,index.ts};
  media/domain/{media-file.entity.ts,media-policy.ts,media.error.ts,media.repository.ts,media-storage.port.ts};
  память plan0015/status. До9 файлов.
- F02 persistence: media/infrastructure/persistence/{media-file.table.ts,media.mapper.ts,drizzle-media.repository.ts};
  generated SQL/snapshot/journal + plan0015/status. До8.
- F03 storage/config: compose.yaml/compose.demo.yaml, platform/config/{app-config.ts,env.schema.ts},
  .env.example, Makefile, scripts/media-volume-init.mjs + plan0015/status. До9.
- F04 sharp: apps/api/package.json,pnpm-workspace.yaml,generated pnpm-lock.yaml,
  media/infrastructure/{image-validator.ts,filesystem-media.storage.ts} + plan0015/status. До7.
  Установленные типы sharp до вызова API; npm registry metadata/лицензия, реальный decode в tools/runtime.
- F05 facade: media/application/{media.facade.ts,default-media.facade.ts},media/{media.module.ts,index.ts};
  platform/http/{media-http.error.ts,domain-exception.filter.ts} + plan0015/status. До8.
- F06 access/HTTP: operations/application/{media-access.policy.ts,upload-media.use-case.ts,
  read-media.use-case.ts,discard-media-upload.use-case.ts}; operations/presentation/media.controller.ts;
  platform/http/request-origin.guard.ts, bootstrap-app.ts + plan0015/status. До9.
- F07 wiring/acceptance: operations/operations.module.ts; Makefile;
  scripts/{holding-ui-probe.mjs,holding-ui-fixture.mjs,holding-media-cases.mjs,holding-storage-cases.mjs};
  plan0015/status. До8.
media/operations означают apps/api/src/modules/<name>/; config/http — apps/api/src/platform/.
Holding schema S02a/S02b и сервер S03 затем выполняются по ранее перечисленным scopes.
F07 cases расширяют утверждённую приёмку, не создают новый test framework/сервис/копию проекта.
Результаты каждого этапа ниже; check не запускать после каждого мелкого изменения.

### F01 implemented
Media contracts/domain/ports созданы; holding upload без revision. Проверки после связанного набора F01–F07.

### Shared media coordination
Параллельный М22b также получил поручение media prerequisite и добавил sharp0.35.5. Его общий media implementation переиспользуется, F02–F07 здесь не дублируются до сверки реального facade. Файлы F01 созданы М17, не объявлены проверенным foundation; конечные общие types/controller принадлежат общей интеграции. Orca relay ECONNREFUSED; проектная работа через SSH продолжается. Далее holding-specific S02a/S02b/S04/S06, затем facade integration/checks. Прямых изменений в М22b/rooms не делать.

### S02a implemented
Holding domain/contracts включают photoIds/coverPhotoId и серверные invariants, без revision. Дальше S02b persistent fields/generated migration; существующие М20 facade additions сохранены.

### S02b persistence implementation
Holding table хранит uuid[] photo_ids default[] и nullable cover_photo_id; mapper/repository сохраняют набор атомарно с остальными данными. Далее generated migration и точный review; demo migration не выполняется.

### S02b / S04a implemented
Generated0008_holding_media.sql/meta0008/_journal reviewed: только photo_ids uuid[] default[] и cover_photo_id uuid на places.holdings, без DROP/перезаписи/foreign DDL. Demo не мигрировалась. Реальные owner/admin editor routes, данные/контакты на М16, API parsing/query/errors и UI-kit form созданы. Media integration/functional checks pending.

### F08 shared URL helper scope
Для native img нужен централизованный URL с VITE_API_URL: shared/api/media-url.ts и shared/api/index.ts (+plan/status,4 файла). Это необходимая выдача фото через существующий protected media endpoint; shared HttpClient не перезаписывается параллельно с М22b.

### S06 private view implemented
Отдельные owner/admin holding read routes: данные/контакты/cover/gallery/постраничный реальный location list. Даже одна локация остаётся на отдельной holding page. Location names пока plain text: routes М18/М40 отсутствуют, реальные links/public gate не заявлены Done. CSS module добавлен в S06 (10 файлов с памятью).

### S04b navigation implemented
Owner account → holding read/edit; admin accounts → own target holding read (включая сохранённые данные deleted owner). Прочие practitioner/rooms правки сохранены. Callback формы использует локальный data snapshot для strict narrowing.

### S05a multipart transport implemented
Shared HttpClient.postForm добавлен без изменения JSON contract: FormData не JSON.stringify, browser формирует Content-Type boundary; credentials/X-header/session-generation/error/schema checks сохраняются. Общий метод доступен М22b; binary read не изменён. Scope http-client +plan/status (3 файла).

### S05b photos editor implemented
Реальный multipart upload→atomic gallery PUT, buttons order/cover/remove и cover fallback. Upload/attach error сохраняет gallery; непривязанный успешный upload можно явно повторить/отменить, без автоматического discard при неизвестном commit outcome. CSS module включён (итого7 файлов с памятью). Last-write-wins без revision в request/UI.

### S05c page wiring implemented
Editor объединяет форму и фотографии с общей pending индикацией, отдельным state per actor/target. Retry upload idempotent по уже сохранённому ID, без duplicate photo IDs. Scope page/model +plan/status (4 файла).

### S07 stories implemented
3 .stories.js (установленный формат Storybook), те же HoldingForm/PhotosEditor/Details, 12 состояний empty/filled/pending/saved/error/0/5/staged/one-location. Presentational photoUrl используется в stories с локальными PNG canvas fixtures, без auth/provider. Scope3 stories+2 components+plan/status (7 файлов). Targeted web typecheck до stories PASS; далее own eslint/Storybook.

### S03a holding facade implemented
PlacesFacade.updateHoldingPhotos(ctx,id,photos) сохраняет через rich Holding в переданном WriteContext; facade/index экспортируют narrow type. Room additions сохранены. Media reconciliation/HTTP будут подключены к настоящему общему MediaFacade, без нового порта/adapter-заглушки.

### Targeted frontend verification
Own eslint и web typecheck PASS после исправления return types/readonly/JS globals/декомпозиции view и multipart encode helper. Лимиты/rules не ослаблены. Далее Storybook build/browser и backend API integration.

### V01 owned acceptance harness
Make holding-probe stage=api/browser/storybook/public и scripts holding-ui-probe/fixture/data-cases созданы; data-cases — необходимый отдельный файл для field/contact/permission cases (всего6 файлов с памятью). Своя DB/media root, никакого demo reset; private stages не закрывают public, public stage возвращает BLOCKED/nonzero до М34/location pages. Остальные case modules следующим V02/V03; сейчас probe ещё не запускать.

### V02 Storybook acceptance scope
scripts/holding-storybook-cases.mjs + Makefile (storybook/public без ненужного API build) + plan/status. 12 actual stories, labels/pending/error/5-limit/cover controls/images/one-location, Chromium/errors и local screenshots. Storybook build PASS; runtime DB не затрагивается.

### V03 API cases implemented
holding-media-cases.mjs: images/stream5MB/CSRF/private reads/binding/5–6/concurrency/last-write-wins/cover/rollback/current target state. Rollback uses owned app fault after real Places write, не deep storage mock. Далее storage/fresh API/migration и browser cases; не запускать api stage до готового общего foundation/consumer.

### Media blocker discovered in shared project state
В0021/Steering owner оставил media blocked из-за APNG и запретил additional detector/parser. Общий F04–F06 отсутствует; это распространяется на holding prerequisite. Запрошено уточнение области запрета (async), dependent media код не запускается. До ответа выполняются data/browser-data и собственный private read: фото controls сняты с connected edit page, подготовленные components/stories/model не объявляются готовой media функцией. S05–server acceptance остаются открытыми. Новые stage=data/browser-data явно отделяют partial acceptance, full API/browser и public не Done. Storybook выявил неверное aria-label для UI-kit Button; исправлено по installed ButtonProps.label, regression case прежний.

### V04 data persistence acceptance
holding-storage-cases.mjs проверяет2 fresh API instances и upgrade populated DB до0008/all-current/repeat migration, сохраняя старые поля/IDs и новые defaults. Только owned DB, source generated SQL не меняется. Full api/browser stage теперь явно BLOCKED до существования реального consumer; data/browser-data не выдаются за full acceptance. Scope storage cases/harness+plan/status (4 файла).

### V05 browser-data acceptance scope
holding-browser-cases.mjs (owned build/preview/API proxy) + holding-browser-data-cases.mjs (реальные поля/reload/contacts/one-location/roles/admin/503/pending/revoke) + plan/status,4 файла. Login/session реальные; единственный HTTP failure seam — controlled503/network response gate. Media stage не запускается; снимки/логи только own .cache/m17/<run>.

### Browser-data initial run / correction
12/13 PASS, единственный FAIL в harness: revoke ожидал bare /login, существующий useLoginRedirect() при mutation401 возвращает /login?expired=1 (проверено source и прежним auth browser contract). Ожидание исправлено на точный established URL+message; product auth не менялся. Дополнительно статус «сохранено» скрывается после новой несохранённой правки (тот же save/reload browser case). После правок own scripts/web lint и web types PASS; новый browser build/run проверяет текущий source.

### Visual QA / final data scope
Browser-data13/13 и Storybook14/14 PASS после точного revoke expectation и Button.label исправления. Visual screenshot проверен через SSH: Input.label даёт accessible label, но не видимую подпись. В own HoldingForm добавлены native htmlFor labels всем7 полям и CSS module ширины760; это обязательная понятность формы, scope form+CSS+browser case+plan/status (5). Тот же save/reload case проверяет7 видимых labels. После этого новые frontend build/browser/Storybook и final make check; иных стилевых правок нет.

## Фактическая приёмка и handoff — 2026-11-01

Сделано: русский private data editor для хозяина/admin, название/описание/5 контактов,
server validation/error/pending, reload, отдельная holding page с одним/несколькими location records,
navigation/guards, общие компоненты UI-kit/Storybook. Login email не копируется.
Visible native labels проверены screenshot; CSS только own form/gallery. Сохранённые данные
не выдаются за публичную страницу; location names пока plain text, без несуществующих destinations.

Подготовлено, не принято как media: photoIds/coverPhotoId, additive generated0008, narrow places
photo facade, photo editor/hooks/multipart helper и stories. Фотографии не подключены к connected
page до готового М14; никакого fake upload/always-visible/public URL.
Last-write-wins ADR0029 остаётся принятым; никаких revision-полей или 409-protection для holding.
Общий М14 runtime/F04–F06/PDF/all-target не завершён; preparatory domain/persistence общие с М22b.

Результаты через SSH/Docker/Make:
- make check PASS, финальный лог .cache/m17/final-check.log. UI-kit gap6 заменён поддержанным8;
  это только spacing/type fix после последних функциональных прогонов.
- holding-probe stage=data PASS8/8:
  .cache/m17/fa02a045-a8ed-412a-9a96-5460256cc26f/data-results.json.
- holding-probe stage=browser-data PASS13/13, после visible-labels correction:
  .cache/m17/d4a5aefe-00a9-445c-b731-0afaa956492f/browser-data-results.json.
- storybook-build PASS, holding-probe stage=storybook PASS14/14:
  .cache/m17/5fe007e8-0d73-4578-8fa1-686516152bf3/storybook-results.json.
- places-probe stage=all regression PASS19/19:
  .cache/m16-probe/603a2793c5ef43c0b77d48f6d547067f/results.json.
- Попulated migration0008/repeat сохраняют исходные IDs/contacts/timestamps; source SQL не правился.
  Проверочные DB/accounts и own media dirs удалены (cleanup PASS); артефакты/скриншоты на local.
- Browser guards/roles, server503/no false success, pending/double submit, revoked-session
  /login?expired=1 и independent contacts/overrides проверены. Runtime JS errors0.

Открыто: async вопрос владельцу — распространяется ли новое «media blocked/APNG detector declined»
из0021 на М17, либо для holding разрешён проверенный APNG detector и продолжение М14.
До ответа dependent media work не запускается. Исходный запрет не обходить своим parser/первым кадром.
Следующий шаг после ответа: сохранить block и handoff доступной части либо завершить
настоящий holding media prerequisite/consumer/S05/API/browser; затем поздние М34/location public gates.
Полный М17 не Done. Коммит/push/deploy/demo migration/reset не выполнялись; другие пакеты не запускались.

### Final audit evidence
Docs structure/local links/whitespace и git diff --check PASS. Dashboard SVG node+JSON+details М17 «В работе», JS errors0:3/3 PASS (.cache/m17/dashboard-results.json); corrected helper uses textContent for SVG. Screenshots .cache/m17/dashboard{,-m17}.png. Public gate действительно BLOCKED, Make exit2 как ожидается: .cache/m17/7740a9f3-53a5-408d-a7d7-c4efee900740/public-results.json. Никакая частичная media подготовка не отмечена принятой фазой; S02/S03a остаются pending до настоящего consumer acceptance.

Final verified summary: .cache/m17/summary.json (reports parsed, all private data/component/regression results PASS; public BLOCKED expected). Open media question has no answer yet; no dependent work resumed.

## Публикация проверенной части — 2026-11-02
Владелец поручил diff, make check, commit и GitHub push.
Публикуется самостоятельная private data часть М17 на существующем API М16: editor/5 contacts,
private holding view/location list, owner/admin routes/navigation, UI-kit/Storybook и owned probes.
В индекс входят26 source/Make/probe файлов и6 связанных memory файлов.
Media preparation (photo contracts/model/schema0008/facade/components/hooks/shared transport),
общая М14/М22b подготовка, чужие М20/М22b/review fixes/Draft остаются в рабочем дереве.
Новых API/миграций/dependencies в этом коммите нет; фото/public gates сохраняются.
База включает отдельно опубликованный М20 e21f28d и его publication record, source М20 сохранён.

Обычный make -C prog SHELL=/bin/sh check PASS (.cache/m17-publish/check.log).
Точный selected source tree экспортирован Git index в .cache/m17-publish/staged на local;
рабочие source файлы не подменялись; проверки в существующем tools контейнере через Make.
Frozen/offline527 reused/downloaded0; snapshot pnpm run check/API+contracts build PASS.
Его реальная приёмка: data7/7 (без непубликуемой migration0008), browser-data13/13,
Storybook build+9/9 (7 data/details stories, без photo stories).
Лог .cache/m17-publish/staged-check.log; inventory/results в .cache/m17-publish/state.json.
Исторические8/14 относятся к полному рабочему дереву с media preparation, не к этому коммиту.
Далее scoped diff/credential checks, commit/push и remote SHA. Полный М17 не Done.

## GitHub publication — 2026-11-02
- 0654e84b4f86908f946ee3a94f2734ddf3187fa5 — feat(places): add private holding data pages.
- GitHub main SHA подтверждён после push; scoped diff/check/credential review PASS.
- Только32 файла готовой data/private UI части; source exact-tree API7/browser13/Storybook9 PASS.
- Media preparation/новые API/schema0008/общий М14 и посторонние changes не публиковались этим коммитом.
- Полный М17 In progress; media/public/location gates открыты. Demo/deploy/reset не выполнялись.
- Публикация выполнена; следующее действие только по новому поручению владельца.
