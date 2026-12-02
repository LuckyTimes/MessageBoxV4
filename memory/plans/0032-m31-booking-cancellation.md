# 0032. М31 — отмена бронирования

- Status: Done — полный согласованный М31 принят по проверкам.
- Owner: владелец проекта.
- Created: 2026-11-02.
- Authority: Scope/API/UI приняты ответом «ок»; после завершения М30 поручено «делай дальше свою задачу».
- Execution: autonomous=true, полный М31; taskstree-local → vladimir-CompName, /home/vladimir/Documents/TakeRoom; Git/app root prog/.
- Dependencies: М29b и М30 Done.
- ADR: 0012 (V11/V12, общий lock), 0042 (cancellation/list).

## Goal
Хозяин и мастер отменяют свою будущую бронь с общей причиной; администратор также отменяет идущую.
Участники видят сохранённую историю, а занятость аренды/обслуживания снимается.

## Scope
Все пути относительно prog. Полный список фактически изменённых исходников и hashes будет в .cache/m31/source-hashes.json.
- apps/api/src/modules/rentals/domain/booking-cancellation.ts, booking.ts, booking.repository.ts:
  правила времени, участников, причины и неизменяемого результата повтора.
- rentals/application/rentals.facade.ts, default-rentals.facade.ts, rentals/index.ts:
  facade list/cancel, без импорта чужих таблиц.
- rentals/infrastructure/persistence/booking.table.ts, booking.mapper.ts, drizzle-booking.repository.ts:
  nullable cancellation metadata, filtered/paginated list, atomic cancellation.
- packages/contracts/src/booking-cancellation.ts, booking-details.ts, index.ts:
  private list/cancel DTO, additive optional cancellation в details М30.
- apps/api/src/modules/operations/application/cancel-booking.use-case.ts, list-bookings.use-case.ts,
  get-booking.use-case.ts; presentation/bookings.controller.ts; operations.module.ts:
  session/CSRF, повторная auth и decisionAt после write lock.
- apps/web/src/features/manage-bookings/{api/bookings.ts,model/use-bookings.ts,
  ui/BookingList.tsx,ui/CancelBooking.tsx,ui/Bookings.stories.js,index.ts}.
- apps/web/src/pages/bookings/{BookingsPage.tsx,index.ts}, pages/account/AccountPage.tsx,
  pages/booking-details/ui/BookingDetailsPage.tsx, app/router.tsx.
- apps/api/drizzle/0017_m31_booking_cancellation.sql, 0018_m31_booking_list_order.sql,
  meta/0017_snapshot.json, meta/0018_snapshot.json, meta/_journal.json (generated only).
- scripts/booking-cancellation-{probe,cases,browser,browser-cases,upgrade,storybook,dashboard}.mjs,
  Makefile: Docker-only адресная приёмка/format, owned DB/browser.
- memory/decisions/0042-booking-cancellation.md, этот план, memory/status.md,
  plans/0025-task-descriptions-index.md, 0002-development-plan.md, 0002-development-map.html.
- .cache/m31/: результаты/логи/скриншоты/hashes только на local.

## Constraints
- SSH taskstree-local, /bin/sh, login=false; tooling через Docker/Make.
- Без новых dependencies, commit/push, demo reset/deploy; сохранить чужие pending и migration overlay.
- Общий write lock ADR0012 до предметных чтений; auth после lock, единый decisionAt.
- Обычная отмена только start>decisionAt; admin non-cancelled end>decisionAt.
- Причина trim/nonblank/≤2000; исходный interval, price, snapshots, receipt не меняются.
- Повтор возвращает первую cancellation; новое reason/actor/time её не переписывает.
- Чужая/отсутствующая бронь — одинаковый404; список фильтруется по actor в SQL, admin видит все.
- Отмена не блокирует аккаунт, не затрагивает другие брони. Остальные manual blocks/booking сохраняют occupancy.
- Перенос только отменой+новой бронью; М32, М35, календари вне scope.
- UI М30 используется; новая самостоятельная private list page входит по решению владельца.
- Generated migrations применяются к owned fixture/upgrade DB; main/demo DB не мигрируется.

## Done when
Обозначение M(target): ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog SHELL=/bin/sh <target>'.
- M(check) PASS.
- M(booking-cancellation-probe) PASS: A23 real API/UI для трёх ролей, guest/foreign/CSRF,
  blank/too long reason, pagination, exact start/end boundaries, repeat/concurrent cancellation,
  post-lock time recheck, immutable fields/receipt/other bookings, room servicing/manual block occupancy,
  rebooking с новым attempt; upgrade существующей booking и repeat migration, owned cleanup.
- M(booking-cancellation-storybook) PASS: Ordinary/Administrator/History + JS0.
- Desktop screenshots reviewed; error/pending/empty/history/direct reload работают.
- M(booking-cancellation-dashboard url=http://192.168.56.102:21380) PASS: exact HTML/SVG/aria/details/counters/hash/JS0.
- План/roadmap/index/status отражают фактический результат.

## Milestones / Progress
- [x] S01 — Scope/API/UI/ADR0042 согласованы, М30 переиспользована.
- [x] S02 — domain/contracts/facade реализованы.
- [x] S03 — persistence/generated0017/0018, upgrade/repeat migration PASS.
- [x] S04 — private API, реальные actor/ownership/time/occupancy проверки PASS.
- [x] S05 — list/details cancellation UI; три роли/история/reload PASS.
- [x] S06 — финальные API/browser/upgrade20/20, Storybook3+JS0 PASS; screenshot review PASS.
- [x] S07 — final check/diff review/hash PASS; live dashboard21380 4/4, roadmap/index/status обновлены.

## Surprises & discoveries
- Git/app root prog/, host rg отсутствует.
- М30 завершена между постановкой и исполнением М31; детали/маршрут переиспользованы.
- Local pending migration chain отличается от published chain; как и соседние пакеты,
  текущие generated0017/0018 продолжают local0016. Для будущей публикации нужен отдельный reviewed scope.
- Два check failures: сначала4 lint style, затем max function length/unused destructuring после format.
  Исправлены без ослабления правил; третий общий check PASS. История попыток сохранена.
- Первый real API/browser17 PASS; расширенная приёмка exact boundaries/rebooking/upgrade20 PASS.

## Decision log
- Владелец согласовал минимальный приватный список и форму отмены для трёх ролей.
- ADR0042 использует accepted V11/V12, history JSON и additive API.
- UI функции разделены по карточке/истории/форме для соблюдения max50, без изменения правил отмены.

## Outcome
М31 Done: все критерии закрыты, вопросов нет. Evidence .cache/m31/acceptance-summary.json и source-hashes.json. Финальная приёмка .cache/m31/cb2310aa-27cf-40d7-858e-1fae3aecb62d/results.json. Demo/main DB/commit/push не менялись; чужие pending сохранены.

## Publication verification — 2026-11-02
Exact-tree check, API/browser/upgrade20/20, Storybook3/JS0, cleanup PASS. Canonical generated0016_m31_booking_cancellation продолжает published0015, объединяет field/index. Local0017/0018 и media overlay сохранены. Scoped42-file diff: .cache/m32/publication/m31.diff.

## GitHub publication confirmed — 2026-11-02
М30 729f3e8; М31 fa5a184; М32 9b2315c в origin/main, remote SHA подтверждён. Working/exact-tree check и адресная приёмка PASS. Схема/память синхронизированы; исходное поручение полностью выполнено. Evidence .cache/m32/publication/publication-summary.json.
