# 0032. М30 — выбор интервала, подтверждение и детали брони

- Status: Done
- Owner: project owner
- Created: 2026-11-02
- Execution: autonomous after readiness approval; full М30, S01–S04.
- Dependencies: М29b, М21, М10 Done.
- Related: ADR0012, ADR0024, ADR0038, ADR0040; roadmap0002; project BKG-01–08.

## Goal
Мастер выбирает интервал комнаты, получает серверную стоимость, явно подтверждает
актуальную цену и открывает свою сохранённую бронь со снимками и текущими контактами.

## Scope
- packages/contracts/src/booking-confirmation.ts, новый booking-details.ts и index.ts:
  preview/read DTO, reuse existing confirmation protocol.
- apps/api/src/modules/operations/{application,presentation}/ и operations.module.ts:
  authenticated preview/details orchestration, guards и contacts composition.
- apps/api/src/modules/rentals/{application,infrastructure/persistence}/, rentals.module.ts,
  index.ts: чтение брони/availability через существующие facade boundaries.
- apps/api/src/modules/{places,practitioners,accounts}/: только необходимые facade reads
  контактов, доступа и текущей зоны; никаких cross-module table imports.
- apps/web/src/features/booking/, pages/booking/, pages/booking-details/,
  app/: маршруты, interval/quote/confirmation/retry/details.
- apps/web/src/pages/room/ и features/view-room/: точка перехода, если совместима
  с существующим private room access; публичный каталог не входит в М30.
- scripts/booking-ui-*.mjs, Makefile: targeted API/browser/Storybook acceptance
  существующими инструментами без новых dependencies.
- memory/decisions/: ADR после согласования API; этот план, memory/status.md,
  plans/0025-task-descriptions-index.md, roadmap0002 и development-map.
- .cache/m30/: evidence только внутри проекта на local.
Точные файлы каждого этапа перечислить до его реализации; этап не более ~10 файлов.

## Constraints
- Direct SSH taskstree-local, verified /home/vladimir/Documents/TakeRoom;
  shell=/bin/sh, login=false, application tooling только Docker/Make.
- Сохранить чужие pending changes, migration overlay и данные; без commit/push/demo reset/deploy.
- Без новых dependencies, оплаты, slot holds, отмены М31, servicing edit М32,
  lifecycle М35, public catalog М40 и календаря М42.
- Единый механизм availability М28 и confirmation М29; preview ничего не резервирует.
- Точные integer minor strings без потери точности; серверная цена, одно half-up округление.
- 15-минутная сетка, location zone явно возле ввода, переход полуночи, horizon/min/max.
- Изменение интервала инвалидирует quote; устаревший response не заменяет новый.
- PRICE_CHANGED требует отдельного явного подтверждения и нового attemptId.
- Technical failure/retry неизменённой попытки сохраняет attemptId/payload; успех открывает ту же бронь.
- Авторизация из session, никаких доверенных actor IDs из body; CSRF по существующим правилам.
- Скрытие страниц не закрывает участникам существующую бронь; чужие персональные данные не выдавать.
- Исторические names/address/terms/price брать из snapshot; контакты текущие.
- Расписания мастера не меняются после бронирования; persisted instants не меняются при смене города.

## Proposed API / readiness question
1. POST /api/v1/booking-quotes: active practitioner session + CSRF;
   request {roomId,start,end}; response validated interval, location timezone,
   safe room/location context и BookingQuote; business refusal с существующим кодом.
   Никакой booking/attempt записи. Confirmation остаётся существующим
   POST /api/v1/booking-confirmations.
2. GET /api/v1/bookings/:bookingId: свой practitioner, owning owner либо administrator;
   booking ID, original interval, snapshots, fixed quote/terms, servicing duration,
   current participant contacts и current location timezone. Guest/stranger не получают данные;
   missing и чужой ID имеют одинаковый нейтральный 404 после проверки session.
3. Dedicated authenticated /rooms/:roomId/book и /bookings/:bookingId.
   Первый URL — рабочий вход до М40; не расширять owner/admin private room page
   до общего каталога. После success ссылка на details, direct reload работает.
Точные Zod поля/guards следуют существующим контрактам, фиксируются ADR перед кодом.
Нужно согласовать этот Scope и новые HTTP endpoints согласно workflow §1/§8.

## Done when
- make -C prog SHELL=/bin/sh check PASS.
- Targeted API/browser acceptance через Docker/Make (точные команды записать в S01):
  A12 cross-midnight; A16 exact rounding/large totals; A20 rental conflict vs servicing;
  A22 changed price/new explicit confirmation; A33 snapshots/current contacts.
- Реальная DB: preview не создаёт бронь/hold; retry после lost response не дублирует запись;
  changed price не создаёт бронь до нового клика; direct details reload сохраняет результат.
- Auth matrix guest/other practitioner/other owner/participants/admin,
  closed room/hidden location existing booking access, no private-data leaks.
- UI loading/empty/error/retry, stale response, double-click, invalid interval,
  date/zone labels и desktop visual verification; JS errors0.
- Informational practitioner schedule remains unchanged; names/address rename and contacts
  update distinguish immutable snapshots from current fields; zone change preserves instants.
- Storybook для нового UI по frontend rules; owned fixtures cleanup подтверждён.
- Memory/roadmap/dashboard factual update; Done только после всех gates.

## Milestones
### S01 — readiness
Read relevant backend/frontend/contracts/security/testing/architecture rules and ADRs,
agree API/Scope, enumerate files and exact Docker acceptance commands; record ADR.
Done when: no unresolved API/security decisions; executable acceptance commands documented.
### S02 — server preview/details
Implement typed contracts and facade-backed private reads; preserve confirmation protocol.
Done when: check plus targeted real API auth/quote/snapshot/contact cases PASS.
### S03 — full booking UI
Interval editor, quote, explicit confirmation, price-change/retry handling and details;
Storybook and routes.
Done when: targeted browser and component scenarios above PASS.
### S04 — final acceptance
Full listed М30 scenarios, check, owned cleanup, scoped diff and memory/dashboard update.
Done when: all Done when evidence recorded; no unresolved blocking question.

## Progress
- [x] S01 — API/Scope approved by owner; ADR0041. Commands: make -C prog SHELL=/bin/sh booking-ui-probe, booking-ui-storybook, check.
- [x] S02 — quote/details implemented; full API8/8 and owned cleanup PASS.
- [x] S03 — UI/routes, API/browser19, Storybook4/4 + JS0 PASS; dynamic port resolves blocker.
- [x] S04 — final check, visual review, scoped diff/whitespace and live dashboard4/4 PASS.

## Surprises & discoveries
- 2026-11-02: roadmap has Goal/acceptance outline, but no standalone М30 Scope/Constraints.
- 2026-11-02: existing М29 explicitly leaves GET/details to М30.
- 2026-11-02: root is not Git; Git/application root is prog; host rg unavailable.
- 2026-11-02: unrelated pending changes present; implementation not started.

## Decision log
- 2026-11-02: owner approved API/Scope and full implementation; ADR0041 accepted.

## Outcome
М30 Done. Full accepted S01–S04 delivered; no open questions. Evidence .cache/m30/acceptance-summary.json.


## Acceptance checkpoint — 2026-11-02
- General make check PASS: .cache/m30/check.log.
- Storybook4/4 + no JS errors PASS: .cache/m30/storybook/results.json.
- API8/8 + owned DB cleanup PASS: .cache/m30/d094518c-22d2-40f7-ae8f-2ab8ee4810f2/results.json.
- Acceptance runner attempts: (1) fixture incorrectly required controller no-store on guard errors,
  corrected error-response checker; (2) fixture sent contacts instead of existing contactOverrides,
  corrected request; (3) API passed, browser setup failed because fixed8080 is occupied.
- Stop under prog/AGENTS.md §2 / testing limit: three consecutive unsuccessful runner executions.
  No fourth run attempted. Need owner go-ahead to continue.
- Concrete next fix: add optional origin parameter to scripts/booking-confirmation-fixture.mjs
  and scripts/publication-fixture.mjs, forward to existing termsFixture(origin);
  scripts/booking-ui-browser.mjs uses dynamic preview port and passes resolved origin.
  Do not stop the process occupying8080.
- Visual inspection found adjacent snapshot Text spans concatenate; add grid/Stack spacing to
  BookingDetails snapshot section and reverify image. Interval screenshot is readable.
- Remaining: live browser cases, visual fix, scoped review, final check after changes,
  roadmap/index/dashboard final update and source-hash evidence. М30 is NOT Done.
- No demo deployment, commit/push, dependency or migration changes performed.

- 2026-11-02: owner authorized continuation after three runner failures. Dynamic port/origin forwarding and snapshot spacing corrected; acceptance resumed.

## Closure — 2026-11-02
- Dynamic origin forwarded through existing fixtures; occupied8080 process untouched.
- Final make check PASS. API/browser19/19 and Storybook4 stories+JS0 PASS.
- Live dashboard21380: HTTP/exact HTML, М30 SVG/aria/details, counters/hash, JS0 —4/4 PASS.
- Desktop screenshots inspected; snapshot text is separated, no clipping.
- Owned API/browser DBs closed; no demo deployment/reset, commits/push or migrations/dependency edits.
- Scoped source review/whitespace PASS; final hashes and command evidence:
  .cache/m30/acceptance-summary.json, .cache/m30/source-hashes.json.
- Prior blocked checkpoint above is historical and resolved by owner-approved continuation.

## Publication verification — 2026-11-02
Scoped43 файла; exact-tree check, API/browser19/19, Storybook4/JS0, owned cleanup PASS. Media/М31/М32 исключены. Source/diff: .cache/m32/publication/m30.diff; принята публикация М30→М31→М32.

## GitHub publication confirmed — 2026-11-02
М30 729f3e8; М31 fa5a184; М32 9b2315c в origin/main, remote SHA подтверждён. Working/exact-tree check и адресная приёмка PASS. Схема/память синхронизированы; исходное поручение полностью выполнено. Evidence .cache/m32/publication/publication-summary.json.
