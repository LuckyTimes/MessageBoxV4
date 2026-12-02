# 0053. SRC-01 — показать выбранное время

- Status: Done
- Owner: project owner; coordinator /root
- Created: 2026-11-03
- Execution: autonomous, explicitly authorized by owner.
- Specification author: /root/spec_src01; implementation is assigned to another executor.
- Sources: audit0052 SRC-01; plan0046 UI-04.

## Goal

После просмотра другой даты/недели пользователь возвращает календарь к ранее выбранному времени одной доступной командой «Показать выбранное время». Комната и реальные instants начала/конца сохраняются; доступность определяется свежими данными текущего диапазона, а не прежним положительным результатом.

## Scope

Пути относительно prog/; изменять только необходимые из перечисленных:

1. apps/web/src/features/public-availability/ui/AvailabilitySelectionPanel.tsx — видимая native button команда рядом с summary; доступна при наличии выбранного интервала.
2. apps/web/src/features/public-availability/model/use-availability-context.ts — navigation action, использующий selection.start и зону локации; сохранение draft/URL context.
3. apps/web/src/features/public-availability/model/reveal-selection.ts — небольшой используемый pure helper преобразования параметров при необходимости для изоляции и регрессионного теста; без generic abstractions.
4. apps/web/src/features/public-availability/model/reveal-selection.spec.ts — ровно один regression test timezone/navigation preservation через фактически используемую функцию.
5. apps/web/src/features/public-availability/ui/PublicAvailability.tsx — только если необходим фокус/прокрутка к уже выбранной ячейке после возврата, без изменения query semantics.
6. memory/plans/0053-src01-reveal-selection.md — прогресс и итог исполнителя.

Evidence: .cache/src01-reveal-selection/ внутри проекта на local. Общий status обновляет координатор. Shared/calendar не менять: там отдельная задача RT-01. use-public-availability.ts, AvailabilityControls.tsx и shared/calendar читать для интеграции, не менять. Не добавлять зависимости/config/API.

## Constraints

- Все команды: прямой ssh taskstree-local с одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom; shell /bin/sh, login=false, без Bash. Перед работой проверить hostname/pwd, прочитать актуальные /home/vladimir/AGENTS.md, корневой AGENTS.md, prog/AGENTS.md, status/project, релевантные rules и plan0046. Playbook не применяется.
- Файлы и временные материалы только внутри проекта на local. Node/pnpm/tests/browser только Docker через make -C prog. Авторизация остаётся VM; при SSH failure остановиться.
- Не менять чужие dirty changes, не выполнять commit/push/reset/restore/deploy/DB writes.
- Возврат меняет отображаемую дату, а не выбранную аренду. Не пересоздавать интервал, не округлять и не пересчитывать его по длительности. Сохранять roomId/start/end/durationMinutes/returnTo и остальные нерелевантные URL-параметры.
- Дату получить из selection.start в zone локации, не UTC и не browser timezone. Для комнаты сохранить day/week; если текущий month, открыть day, чтобы показать точное время. Для локации сохраняется day. Не переносить новые требования поиска выбранной комнаты на другую страницу пагинации в эту карточку.
- Сохранить ошибочный draft при возврате, если selection.start валиден. Без selection кнопка отсутствует; некорректный URL не превращается в фиктивную аренду.
- Не присваивать старые availability data и не менять existing query key/staleTime/placeholder logic. Pending/error/unknown не должны разрешать продолжение бронирования.
- Никаких bookings, quote confirmations или записей в business data при проверке.

## Done when

1. Выбрать допустимый интервал комнаты, перейти на другую неделю: summary сохраняет явные даты и содержит кнопку «Показать выбранное время». Mouse и keyboard Enter/Space возвращают календарь к локальной дате начала, room/start/end/duration остаются прежними в summary и URL.
2. Проверить day и week; month возвращает к day выбранной даты. Для переходящего полночь диапазона целевая дата — дата начала в зоне локации; дата окончания/длительность не меняются.
3. Действие не только меняет URL: выбранное время оказывается в видимом календарном периоде. При необходимости прокрутить/сфокусировать существующую выбранную ячейку через feature-level ref; не создавать новые shared/calendar props. Не выполнять автоматическую прокрутку при обычном выборе/навигации без явной команды пользователя.
4. Новый диапазон вызывает штатную availability проверку; до её завершения старое available не разрешает продолжение. Ошибка сети сохраняет выбор и штатный retry. После возврата поздний ответ прежней недели не подменяет текущие данные.
5. Ровно один regression it использует реальный helper возврата: для UTC instant, попадающего на следующие локальные сутки, меняется date с сохранением room/start/end/duration/returnTo и режима week. Не тестировать копию формулы, не добавлять snapshot или новый framework.
6. Через SSH выполнить make -C prog test F=apps/web/src/features/public-availability/model/reveal-selection.spec.ts, make -C prog check, git -C prog diff --check — PASS. Если helper не нужен, согласовать с координатором эквивалентный один regression на существующем browser harness, не создавать бесполезный helper ради теста.
7. Передать координатору scoped diff, команды/результаты, host/cwd, evidence и честные ограничения runtime. Старый deployed bundle не считать проверкой нового кода. Приёмку diff отмечает координатор.

## Progress

- [x] Отдельное ТЗ подготовлено.
- [x] Реализация другим исполнителем: implement_src01.
- [x] Regression и make check PASS.
- [x] Приёмка diff координатором.

## Discoveries

- update(date/view) уже сохраняет выбранный URL interval; duration update отдельно удаляет его — не использовать duration update для возврата.
- usePublicAvailability имеет staleTime0/gcTime0 и query key с диапазоном; currentData исключает stale/placeholder из разрешающего результата. Эти гарантии сохранить.
- Неподтверждённый draft хранится вместе с URL key, поэтому изменение даты требует проверить его сохранение отдельно от валидного URL interval.

## Outcome

Pending implementation.

## Implementation result — 2026-11-03

- Implementer: /root/implement_src01; host vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom, verified through direct SSH.
- Five scoped source/test files changed. Added native reveal action, timezone-aware URL helper, draft-preserving navigation, explicit-request scroll/focus, one regression. No shared/calendar/query/API/business-rule edits.
- Focus waits for actual target date/view through Router transition, then cancels when selection/date/view changes; no timing delay or automatic scrolling on ordinary navigation.
- make -C prog test F=apps/web/src/features/public-availability/model/reveal-selection.spec.ts: 1/1 PASS.
- make -C prog sh with pnpm exec eslint apps/web/src/features/public-availability: PASS; git -C prog diff --check: PASS.
- Initial make check was blocked by concurrent SRC03 missing ContactValue import, not SRC01. Own scoped lint limits corrected by extracting selection actions and selected-cell lookup; no lint suppression. Final combined make check is coordinated by /root after all executors stabilize.
- Fresh source Vite21553 browser: week/day/month (month→day), mouse/Enter/Space, visible focused selected cell, preserved URL; overnight; invalid draft retained; pending503 no CTA, preserved selection and retry; delayed response plus navigation does not steal focus. PASS, JS0/businessWrites0.
- Evidence: .cache/src01-reveal-selection/{test.log,check.log,browser.json,race.json,scoped.patch}; source runtime only, shared demo not deployed.
- Coordinator diff acceptance remains pending.

## Coordinator final acceptance
2026-11-03: scoped diff and new files reviewed; final combined make -C prog check PASS, git diff --check PASS. Task accepted for source correction. Earlier pending coordinator/check notes are superseded by this entry. Runtime limitations remain as recorded. Full report: memory/verification/0053-audit0052-fixes.md. Shared demo not deployed.
