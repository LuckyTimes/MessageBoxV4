# 0036. М42 — календарь хозяина локации
- Status: Done
- Owner: project owner
- Created: 2026-11-02
- autonomous: true
- Approval: владелец ответил «да» на полный backend/UI/checks и runtime RBC/Luxon.

## Goal
Хозяин видит занятость выбранной локации день/неделя/месяц, комнаты колонками в day, отдельную комнату, брони, обслуживание и ручные блокировки; открывает детали брони, создаёт блок и меняет его комментарий/удаляет по М33.

## Scope
Пути относительно prog/.
- packages/contracts/src/owner-calendar.ts, index.ts — приватный контракт календаря.
- apps/api/src/modules/rentals/{application/owner-calendar.facade.ts,infrastructure/persistence/drizzle-owner-calendar.facade.ts,rentals.module.ts,index.ts} — диапазонное чтение собственных таблиц.
- apps/api/src/modules/operations/{application/get-owner-calendar.use-case.ts,presentation/owner-calendar.controller.ts,operations.module.ts} — авторизация локации и проекция.
- apps/web/src/features/owner-calendar/**, pages/owner-calendar/**, app/router.tsx, pages/location-editor/ui/LocationEditorPage.tsx — календарь и вход из локации.
- apps/web/public/calendar-licenses.txt — MIT notices выбранных runtime библиотек.
- apps/web/package.json, pnpm-lock.yaml — перенос существующих RBC/Luxon в runtime без обновления версий.
- scripts/owner-calendar*.mjs, Makefile — адресная API/browser/Storybook приёмка.
- memory/plans/0036*, memory/decisions/0045*, status.md, индекс/roadmap/map — фиксация результата.

## Constraints
Только SSH taskstree-local, /home/vladimir/Documents/TakeRoom; tooling Docker/Make.
Без М43/М44, миграций, новых библиотек, demo update/reset, commit/push.
RBC1.20.0/Luxon3.7.2, TasksTree kit. Реальные UTC instants и зона города локации,
step15/timeslots4, showMultiDayTimes, без глобальной смены зоны и drag-reschedule.
Серверная проверка owner/admin до чтения; чужой хозяин/мастер/гость не получают данные.
Отменённые брони/удалённые блоки не занимают календарь; завершённые видны read-only.
Незаполненная зона явно блокирует ввод времени, не подменяется зоной браузера.
Вид календаря не обещает доступность свободной ячейки: часы/horizon проверяются общим booking flow.
Существующие block mutations сохраняют lock/time guards; никаких новых бизнес-правил.
Чужие изменения сохраняются. Прототип М07 оставлен для воспроизведения решения.

## Done when
make -C prog check PASS; make -C prog owner-calendar-probe PASS:
права/диапазон/servicing-only overlap, отмена/удаление, история, несколько комнат,
день/неделя/месяц/одна комната, зона отличается от browser, midnight,
create/comment/remove block, ended read-only, пересечение блоков/брони,
A18/A19/A24/A25/owner A27, loading/error/retry/empty.
make -C prog owner-calendar-storybook PASS и JS0, screenshots.
Owned fixtures cleanup, scoped review и документы отражают фактическую приёмку.

## Milestones / Progress
- [x] S01 — постановка принята; зависимости и интеграция проверены.
- [x] S02 — контракт/сервер. Gate: check + API cases.
- [x] S03 — UI/навигация/блокировки. Gate: browser + Storybook.
- [x] S04 — финальная приёмка, cleanup, документы. Gate: все Done when.

## Decision log
2026-11-02: приватный GET /api/v1/locations/:id/calendar?start=&end=,
полуоткрытый диапазон до43 суток; события с bookingId/blockId, отдельным servicing,
roomId и названиями, блоки с внутренним комментарием только owner/admin.
Мутации существующего /rooms/:roomId/manual-blocks. ADR0045.
## Surprises
- Первые lint замечания исправлены без ослабления правил; чужой associations check временно блокировал общий gate.
- Browser фильтр комнаты проверял старый React render: исправлено ожидание исчезновения события, затем полный browser PASS.
- Общий API dist пересобирался параллельно М37. Приёмка публикации выполнена в точном дереве М42 внутри .cache/m42/release/tree на local, без чужого overlay.
- Существующий pg предупреждает о параллельных client.query в общей fixture; проверки и cleanup успешны. Чужая fixture не менялась.

## Outcome
М42 Done. Working/exact-tree make check PASS; API/browser17 PASS, включая cleanup и JS0.
Storybook8+JS0 PASS на рабочем и точном дереве. Визуально проверены day, overlapping booking/block/service и панель комментария.
Сохраняются реальные instants, текущая зона локации и общие М33 mutation guards; без миграций и нового booking flow.
Evidence .cache/m42/release/{working-check.log,exact-check.log,exact-probe.log,exact-storybook.log}.
Точный API/browser run: release/tree/.cache/m42/271ed559-216a-4d42-a562-1568612ad6ba/.
Публикация владельцем разрешена. Чужие изменения, main DB и demo сохранены.

## Publication
2026-11-02: опубликован commit 1d1fa09b11ef683f5f83f7d22d4249b04d5a1b13 (GitHub main подтверждён). Scoped48 файлов, exact committed tree совпадает с проверенным; final working/exact make check PASS. Live dashboard21380 4/4 PASS, схема М42 Готово. Публикация завершена, открытых вопросов нет.
