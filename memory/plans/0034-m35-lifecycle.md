# 0034. M35a + M35b — lifecycle backend и UI

- Status: Done — полный M35a/M35b выполнен; private HTTP/Scope приняты владельцем «делай».
- Created: 2026-11-02.
- Authority: владелец поручил обе связанные задачи в полном объёме; UI kit уже перенесён из TasksTree.
- Execution: taskstree-local, hostname vladimir-CompName, /home/vladimir/Documents/TakeRoom; Git/app root prog/.
- Dependencies: M31, M34, M09 Done; M29 provides shared transaction and booking persistence.
- autonomous=true на все этапы обоих пакетов; контракт принят владельцем.
- Related accepted ADRs: 0012, 0016, 0017, 0036, 0040, 0042.

## Проверка Goal / Scope / Constraints / Done when
Roadmap0002 содержит функциональную цель и приёмку M35a/M35b, но не отдельные Scope/Constraints.
M36b отсутствует; после уточнения владельца связка трактуется как M35a + M35b.
Этот план конкретизирует полный объём. UI-kit @taskstree/voice-ui-kit3.0.0 уже поставлен
в vendor и установлен; Storybook использует ту же реализацию (ADR0016).
Бизнес-права block/unblock/delete уже заданы ADR0012 V06–V09: администратор.
Новые private API и полный Scope приняты владельцем «делай» (ADR0044).
Существующие pub/closure endpoints сохраняются; backend и UI реализованы.

## Goal
Хозяин и мастер управляют публикацией своих страниц, выполняют явное закрытие/скрытие
с отменой будущих броней; администратор блокирует/разблокирует и удаляет бизнес-аккаунты
с соблюдением запрета при незавершённых бронях. UI показывает последствия и причины,
а конкурирующая запись брони сериализуется с lifecycle атомарно.

## Scope
Пути относительно prog/:
- apps/api/src/modules/accounts/: domain transitions active/blocked/deleted, facade,
  application lifecycle command, сохранение через существующий store и отзыв sessions.
- apps/api/src/modules/rentals/: lifecycle selection/cancellation и проверка незавершённых
  броней через свой repository/facade; сохранение причины/actor/cause/time.
- apps/api/src/modules/operations/: orchestration account/page lifecycle, private controllers,
  повторная авторизация под общим write lock, регистрация providers.
- packages/contracts/src/{account-lifecycle,page-lifecycle,booking-cancellation,index}.ts:
  новые request/response DTO и дополнительные причины отмены.
- apps/web/src/features/publication/, features/account-lifecycle/: API/hooks/UI/stories;
  features/booking/ и features/manage-bookings/ только для отображения lifecycle causes.
- apps/web/src/pages/{holding,location-editor,room,practitioner,admin-accounts,admin-practitioner}/:
  встроить действия в существующие страницы и пути admin navigation; без ручного ввода UUID.
- scripts/lifecycle-*.mjs, scripts/booking-confirmation-*.mjs,
  apps/api/src/modules/rentals/application/confirmation.integration.spec.ts, Makefile:
  адресная real DB/API/concurrency/browser/Storybook приёмка.
- memory/decisions/0044-account-page-lifecycle.md, этот план, memory/status.md,
  plans/0025-task-descriptions-index.md, plans/0002-development-plan.md и development-map.html.
- .cache/m35/: собственные логи/fixtures/reports/screenshots/hashes только на local.
Каждый implementation milestone уточняет до десяти конкретных файлов до правок.
Новую схему заранее не вводить: account status/partial email uniqueness/revoke sessions
и booking cancellation JSON уже существуют. Если нужна миграция, отдельно описать основание
и сгенерировать штатной командой; чужую pending-chain не переписывать.

## Принятый HTTP-контракт
1. POST /api/v1/admin/accounts/:id/lifecycle
   body {action: "block" | "unblock" | "delete"}.
   Только active admin, target — owner/practitioner; управление admin-аккаунтами исключено.
   Ответ {accountId, status, cancelledBookings}; нет credential fields.
   Deleted не восстанавливается. Повтор block/unblock/delete не переписывает историю.
   Delete при non-cancelled end>decisionAt:409 ACCOUNT_HAS_UNFINISHED_BOOKINGS.
2. POST /api/v1/{rooms|locations|practitioners}/:id/cancel-future-bookings
   body {reason: trimmed string1..2000, confirmed:true}.
   Room/location: close-and-cancel; practitioner: hide-and-cancel.
   Доступ своему owner/practitioner и admin по ACC-02.
   Ответ {publication: PublicationResponse, cancelledBookings: nonnegative integer}.
   Двойное подтверждение в UI: сначала описание последствий и общий комментарий,
   затем отдельный окончательный шаг с повтором комментария/цели. Только второй шаг шлёт POST.
   confirmed:true выражает явное действие, не является заменой серверной авторизации.
3. Обычная публикация/скрытие/закрытие/открытие использует GET/PUT publication и PUT closure ADR0036.
4. Guards session/origin, Cache-Control:no-store, Zod strict input.
   Чужой/недоступный target не выдаёт данные. После lock actor/target перечитываются.
5. BookingCancellation сохраняет прежние ordinary/admin и добавляет
   owner_close, practitioner_hide, practitioner_block.
   actorId/actorRole — реальный инициатор; reason один для всех строк массового действия.
   Для block practitioner точная причина: «Аккаунт мастера заблокирован администратором».
   Старые receipts/interval/price/terms/snapshots неизменны.
6. Нет фонового или автоматического повторного POST при неясном сетевом исходе.
   UI сообщает неопределённый исход, перечитывает state/history; повтор массового действия
   требует нового двойного подтверждения и применяется к актуальным будущим броням.

## Constraints
- Все проектные действия direct SSH/local, shell=/bin/sh login=false; tooling только Docker/Make.
- Не переносить проект/артефакты на VM. Не использовать Playbook.
- Сохранить чужие dirty/untracked, особенно текущую M32 и media overlay; перед каждой общей
  правкой перечитать файл, менять только свой фрагмент, не откатывать параллельные правки.
- Общий BusinessUnitOfWork, один decisionAt после ожидания lock; никаких nested transactions,
  прямых cross-schema reads, внешних вызовов или password hashing внутри lifecycle transaction.
- Close/hide-and-cancel отменяет только start>decisionAt; равенство start — уже начавшаяся.
  Block practitioner отменяет end>decisionAt, в том числе идущие; равенство end — завершённая.
  Delete проверяет end>decisionAt и isCancelled=false; обслуживание после rental end не блокирует delete.
- Block owner сохраняет брони/контакты для мастера. Unblock не оживляет отозванные sessions
  и отменённые брони; own states потомков сохраняются.
- Только logical delete; history и email reuse без переноса identity/data.
- M37 подключает persistence последствий удаления associations; полную A07 в M35 не объявлять.
- Без новых dependencies/packages/config, оплаты/holds, календарей, медиа, общего admin redesign.
- UI использует существующий TasksTree kit; никаких повторных копирований/обновлений.
- Deploy/demo-reset и изменения основной/demo DB исключены. Commit/push реализации разрешены отдельным поручением владельца после приёмки.
- Проверки только адресные; после трёх неудач одного check остановить его и сообщить причину.

## Done when
- make -C prog check PASS.
- make -C prog booking-confirmation-test PASS с добавленными lifecycle concurrency groups:
  оба порядка confirm/room-close, location-close, close-and-cancel, hide-and-cancel,
  owner/practitioner block и delete; post-lock authorization/time reread.
- Собственная real PostgreSQL DB: permissions, session revoke, unblock/login, email reuse,
  future/in-progress/completed/cancelled границы, shared comment, immutable receipts/history,
  rollback при ошибке в массовой операции, occupancy с remaining manual blocks/servicing.
- A04/A05/A06/A21 и часть A07 M35 PASS; A23 ordinary/admin cancellation не регрессирует.
- Browser: существующие экраны owner/practitioner/admin, обычные publish/hide/close/reopen,
  readiness errors, двойное подтверждение с возможностью отказаться, обязательный комментарий,
  ошибки/неясный сетевой исход, обновление списка/деталей, запрет удаления, retained own states.
- Storybook: обычное состояние, not-ready, blocked/deleted, оба шага подтверждения,
  pending/error/success; одна реализация UI-kit, без JS ошибок.
- Scoped review, owned cleanup, evidence+hashes в .cache/m35/, актуальные roadmap/index/dashboard.
- M35a/M35b Done только после всех своих gates; M37/M38 не выдавать за выполненные.

## Milestones
### S01 — точный контракт и подготовка
Принять предложение выше, ADR0044; сверить актуальный overlay M32,
записать точные файлы каждого этапа и Make targets до реализации.
Done when: нет открытых API/security решений, полный объём обоих пакетов согласован.

### S02 — account transitions
accounts domain/application/facade, сохранение status и session revocation.
Лимит до10 файлов; варианты roles/status и запрет восстановления deleted.
Done when: адресная проверка transitions и типов; записи доступны только в WriteContext.

### S03 — rental lifecycle
contracts cancellation causes, rental selection/guard/bulk cancellation через свой repository;
существующие single cancellation и servicing сохраняются.
Лимит до10 файлов. Done when: boundary и immutable-history cases на real DB PASS.

### S04 — private orchestration/HTTP
account/page contracts, use cases/controllers, module wiring.
Лимит до10 файлов. Done when: guards/roles/atomicity и обычные состояния PASS.

### S05 — M35a concurrency acceptance
Добавить lifecycle cases в существующую confirmation integration и scripts,
включая rollback и управляемую очередь общего lock.
Лимит до10 файлов. Done when: make booking-confirmation-test и lifecycle API probe PASS.

### S06 — publication UI
Новая feature publication: api, model, status/actions, двойное подтверждение, stories.
Лимит до10 файлов. Done when: feature browser/Storybook states PASS.

### S07 — account UI
Новая feature account-lifecycle: api/model/panel/stories и admin page composition.
Лимит до10 файлов. Done when: admin block/unblock/delete и ошибки/история PASS.

### S08 — page composition и M35b acceptance
Подключить publication в существующие owner/practitioner/admin screens;
lifecycle causes в booking history, API cache invalidation. До10 файлов за подэтап,
до правок разделить на S08a/S08b при превышении.
Done when: owner/practitioner/admin browser scenarios и Storybook PASS.

### S09 — закрытие обоих пакетов
Final make check, targeted gates, scoped diff review, cleanup, evidence hashes,
live dashboard, roadmap/index/status.
Done when: все критерии выше выполнены, никакой необоснованной отметки Done.

## Progress
- [x] S01 — private HTTP/Scope приняты; ADR0044, оба пакета выполняются автономно.
- [x] S02
- [x] S03
- [x] S04
- [x] S05
- [x] S06
- [x] S07
- [x] S08
- [x] S09

## Discoveries
- 2026-11-02: hostname/pwd подтверждены; Git находится в prog/, не в корне TakeRoom.
- 2026-11-02: UI-kit поставлен по Accepted ADR0016; M34 уже предоставляет private publication API.
- 2026-11-02: account status и partial unique email уже есть; lifecycle методов у entity ещё нет.
- 2026-11-02: SessionStore.revokeForAccount существует; Cancellation.cause пока только ordinary/admin.
- 2026-11-02: M32 In progress меняет rentals/operations/contracts и booking UI; чужой overlay сохраняется.

## Questions
- Нет: владелец принял предложенный API ответом «делай».

## Implementation batches
S02: accounts/domain/account.entity.ts; application/change-account-status.use-case.ts, accounts.facade.ts, default-accounts.facade.ts.
S03: rentals/domain/booking-lifecycle.ts, booking.repository.ts, booking-cancellation.ts; application/rentals.facade.ts, default-rentals.facade.ts; infrastructure/persistence/drizzle-booking.repository.ts; rentals/index.ts; contracts/booking-cancellation.ts.
S04: contracts/account-lifecycle.ts, page-lifecycle.ts, index.ts; operations/application/account-lifecycle.use-case.ts, page-lifecycle.use-case.ts, page-lifecycle.service.ts; presentation/lifecycle.controller.ts; operations.module.ts.

S06: features/publication/api/publication.ts, model/use-publication.ts, ui/PublicationControls.tsx, ui/CancelFutureBookings.tsx, index.ts, ui/Publication.stories.js.
S07: features/account-lifecycle/api/lifecycle.ts, model/use-account-lifecycle.ts, ui/AccountLifecycle.tsx, index.ts, ui/AccountLifecycle.stories.js; pages/admin-accounts/ui/AdminAccountsPage.tsx.
S08: pages/holding/ui/HoldingPage.tsx, pages/practitioner/ui/PractitionerPage.tsx, pages/room/ui/RoomPage.tsx, pages/location-editor/ui/LocationEditorPage.tsx, pages/admin-practitioner/ui/AdminPractitionerPage.tsx; features/manage-bookings/ui/CancelBooking.tsx.

S05 files: scripts/lifecycle-cases.mjs, lifecycle-races.mjs, lifecycle-boundaries.mjs, booking-confirmation-probe.mjs; confirmation.integration.spec.ts; Makefile.
S08 acceptance: scripts/lifecycle-browser.mjs, lifecycle-browser-cases.mjs, lifecycle-storybook.mjs.
Exact source manifest: .cache/m35/source-files.json.
API/lifecycle11 checks and lifecycle-races19 checks PASS; browser7 checks PASS after fixing a probe syntax typo (attempt1 failed before execution, attempt2 PASS).
Storybook first run:9/10 stories PASS + JS0; deleted state renders Text as span, probe section/p selector was incorrect. Fixed probe, product unchanged.


## Verification log
- Backend initial make check PASS.
- make lifecycle-api: lifecycle11/races19 PASS, owned cleanup PASS.
- make booking-confirmation-test:8/8 groups PASS, включая lifecycle-boundaries5; полный существующий targeted integration.
- A23 regression:10 existing M31 API cases + owned cleanup PASS.
- UI lint: первая проверка выявила длину/сложность JSX callbacks; разделено по ответственности без ослабления правил.
  Вторая выявила длину CancelFutureBookings после форматирования; Comment/Review выделены.
  Третья make check PASS. Предшествующий SSH process143 не дал результата check, успех не заявлялся.
- Final browser7 PASS; Storybook10+JS0 PASS после окончательного JSX-разделения, дополнительно проверены error/success состояния.
- Visual review: owner-confirm.png и network-error.png просмотрены; элементы читаемы, нет наложений.
- Новые Make targets: lifecycle-api, lifecycle-browser, lifecycle-storybook, lifecycle-format, lifecycle-dashboard.
- Source manifest/hashes/scoped diff: .cache/m35/. M30/M31/M32 параллельно опубликованы другим агентом; их изменения не откатывались.


## Outcome
M35a/M35b выполнены: private lifecycle, logical delete guard/revoke, атомарные массовые отмены,
публикация/состояния и двойное подтверждение на готовом TasksTree UI-kit.
Final make check PASS;8 integration groups/64 checks PASS; M31 regression10+cleanup PASS;
browser7 и Storybook10+JS0 PASS. Все собственные DB/browser fixtures очищены.
Без schema/dependency/demo изменений. После приёмки владелец отдельно поручил diff/make check/commit/GitHub; публикация выполняется по prog.
Roadmap/index/dashboard синхронизированы; live dashboard21380: lifecycle-dashboard 4/4 PASS (HTTP exact HTML, SVG/aria/details, counters/hash, JS0).
Evidence .cache/m35/acceptance-summary.json, source-hashes.json, source-review.diff.
Полная A07 с associations остаётся M37; это согласованная граница roadmap, не дефект M35.

## GitHub publication
- 2026-11-02: владелец поручил diff, make check, commit и GitHub для готовых M35a/M35b. Подготовлен scoped54-file candidate от текущего published HEAD, чужой media/migration overlay исключён. Working/exact-tree make check, exact-tree real DB/Vitest8 (64 checks), live dashboard21380 4/4 PASS. Scoped diff54 файлов проверен; чужие изменения сохранены. Evidence .cache/m35/release/.

- Publication complete: 15b81f52ada2f228079625fd83a86c5c61f798c9 в origin/main; remote и exact committed tree проверены. Все gate PASS, status обновлён; чужой overlay сохранён.
