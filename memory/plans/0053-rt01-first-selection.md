# 0053. RT-01 — первый выбор использует показанную длительность

- Status: Implemented; awaiting coordinator diff acceptance
- Owner: project owner; coordinator /root
- Created: 2026-11-03
- Execution: autonomous, explicitly authorized by owner; one separate executor for this task.
- Source: technical-handoff0052, RT-01; plan0046 UI-05.
- Specification author: /root/spec_rt01. Implementation: /root/implement_rt01.

## Goal

Первый выбор начала в публичном календаре комнаты или локации создаёт черновик ровно показанной перед выбором длительности. Пользователь не получает молча 15 минут вместо 60/75. Сохраняются два клика, drag, клавиатура, URL и существующая серверная проверка доступности.

## Scope

Все пути относительно prog/:

1. apps/web/src/shared/calendar/availability-selection.ts — отдельное вычисление начального диапазона с переданной длительностью, если оно необходимо реализации; не менять семантику selectionRange для конечной ячейки.
2. apps/web/src/shared/calendar/use-availability-selection.ts — передача длительности в первый pointer/keyboard выбор, согласование pointerDown и click.
3. apps/web/src/shared/calendar/AvailabilityTimeline.tsx — передача уже имеющегося props.durationMinutes в хук.
4. apps/web/src/shared/calendar/AvailabilityGrid.tsx — явный текст о длительности первого выбора рядом с сеткой.
5. apps/web/src/shared/calendar/availability-selection.spec.ts — ровно один новый regression test начального диапазона.
6. memory/plans/0053-rt01-first-selection.md — прогресс/итог исполнителя.

Evidence при необходимости: .cache/rt01-first-selection/; только внутри проекта на local. Общий memory/status.md обновляет координатор. use-availability-context.ts и PublicAvailability.tsx читать для проверки интеграции; изменение не планируется. Если оно окажется необходимо, сначала сообщить координатору причину и точный scope.

## Constraints

- Перед работой самостоятельно проверить hostname/pwd и актуальные /home/vladimir/AGENTS.md, корневой AGENTS.md, prog/AGENTS.md, status/project, rules/code-quality.md, frontend.md, testing.md и workflow.md.
- Все проектные команды только через ssh taskstree-local с одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom. Shell /bin/sh, login=false; без Bash. На VM не создавать/читать копии проекта и артефакты. Авторизация остаётся VM.
- Node, pnpm, тесты и браузерная автоматизация только в существующем Docker tooling через make -C prog. При недоступном SSH остановить зависимую работу.
- Не применять Playbook. Не менять зависимости, конфигурацию, HTTP API, бизнес-правила, DB, deploy, чужие dirty changes; не выполнять commit/push/reset/restore.
- Использовать текущую показанную durationMinutes; не подменять её minimum комнаты, не clamp/round при недостаточном окне.
- Первый выбор создаёт только черновик. Невалидность всего диапазона объясняет существующий availability слой; старое валидное намерение/quote не должно подтверждаться вместо нового.
- Для второго клика/drag сохранить включённую последнюю четверть, обратную нормализацию, одну комнату, лимит24ч, переход полуночи и явные ошибки.
- Не исправлять SRC-01, SRC-02, SRC-03, RT-02 в этой задаче.
- Учесть, что pointerDown происходит раньше click: промежуточный 15-минутный onChange не должен перезаписать duration в URL до окончательного click.

## Done when

1. До выбора отображается явная подсказка длительности первого выбора. При показанных60мин первый click/Enter на12:00 даёт [12:00,13:00), summary60 и URL durationMinutes=60; при75мин — [12:00,13:15), summary75 и URL75.
2. Mouse и keyboard дают одинаковый результат; pointerDown/click не сокращают начальный черновик и не оставляют неправильный URL. Проверить как public room week/day, так и location day grid.
3. Второй выбор12:00→13:15 остаётся [12:00,13:30),90мин; обратный выбор и drag нормализуются как раньше. Escape/clear отменяет выбор; новый первый выбор использует показанную в этот момент длительность.
4. Недостаточное свободное окно не сокращает намерение: выбранный диапазон сохранён, причина недоступности показана, продолжение бронирования недоступно. Переход полуночи сохраняет намерение и общие проверки. Никакую бронь не создавать.
5. Ровно один новый Vitest it в availability-selection.spec.ts проверяет используемое первым выбором вычисление: start12:00 + duration75 => end13:15 той же комнаты. Тест должен обращаться к реальной используемой реализации, не дублировать её арифметику. Существующие тесты включения последней ячейки/обратного/cross-room/overnight остаются неизменными.
6. Команды через SSH:
   - make -C prog test F=apps/web/src/shared/calendar/availability-selection.spec.ts — PASS.
   - make -C prog check — PASS.
   - git -C prog diff --check — PASS.
7. Координатор принимает scoped diff: только перечисленные изменения, без ослабления типов/линта и вмешательства в чужие изменения. Исполнитель сообщает точные команды, результаты, host/cwd, evidence и ограничения runtime проверки. Старый deployed bundle не считать проверкой нового кода; при отсутствии свежего runtime явно указать это.

## Milestone

### M1. Начальный диапазон и интеграция жестов

Передать duration из grid в selection, разделить первый выбор и завершение диапазона, добавить подсказку и один regression test; выполнить Done when и передать diff координатору.

## Progress

- [x] ТЗ подготовлено отдельным исполнителем.
- [x] Реализация другим исполнителем — /root/implement_rt01.
- [x] Targeted regression и make check — PASS.
- [x] Приёмка diff координатором: scoped diff и evidence проверены, PASS.

## Surprises & discoveries

- 2026-11-03: durationMinutes уже присутствует в AvailabilityGridProps, но AvailabilityTimeline не передаёт её в useAvailabilitySelection.
- 2026-11-03: оба первых пути вызывают selectionRange(cell,cell); helper правильно добавляет15мин для включения последней ячейки, но это неверная операция для начального preview.

## Outcome

Implemented in the five scoped calendar files; coordinator acceptance pending.

- Host/cwd verified: vladimir-CompName /home/vladimir/Documents/TakeRoom.
- First click uses initialSelection(cell, durationMinutes); pointerDown records gesture only, avoiding URL mutation before click. Drag and second click retain selectionRange.
- make -C prog test F=apps/web/src/shared/calendar/availability-selection.spec.ts: 8/8 PASS, exactly one new regression.
- make -C prog check: PASS; git -C prog diff --check: PASS.
- Fresh source Vite runtime on 127.0.0.1:21553 via existing make sh/Docker; API read proxy targets deployed8080. No deployed bundle used for source acceptance, no business writes.
- Browser: mouse/keyboard × day/week ×60/75 initial selection and second-click90 PASS; location initial75 PASS; Escape/reverse PASS; unavailable75 intent preserved and no booking CTA PASS; drag90 PASS; overnight75 through local midnight PASS; JS errors0 in main run.
- Evidence: .cache/rt01-first-selection/{browser.json,drag-overnight.json,test.log,check.log,scoped.patch}.
- Initial browser run exposed pointerDown preview replacing range between events; removed that mutation and repeated successfully. No domain/API/dependency/deployment changes.


## Coordinator final acceptance
2026-11-03: scoped diff and new files reviewed; final combined make -C prog check PASS, git diff --check PASS. Task accepted for source correction. Earlier pending coordinator/check notes are superseded by this entry. Runtime limitations remain as recorded. Full report: memory/verification/0053-audit0052-fixes.md. Shared demo not deployed.
