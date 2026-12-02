# Задачи приёмки исправлений0065

Созданы2026-11-09 после выполнения аудита0064. Статус реализации прежних19 замечаний: ранее исправлено; текущий статус ниже относится только к независимой приёмке. T20 — новая сверка. T21/T22 — новые точечные исправления блокеров общего gate; обе задачи записаны до исполнения.

Общие Constraints: только taskstree-local /home/vladimir/Documents/TakeRoom через прямой SSH; shell=/bin/sh login=false; инструменты только Docker/Make; без Playbook/Superpowers, откатов, коммитов, deployment, dependency edits. Корректировать только доказанный пробел назначенной задачи после сообщения координатору. Старый STOP3 не сбрасывается. Модель всех исполнителей Astra ultra.

## D1 — Точность времени до проверки сетки
- Status: Accepted
- Assignee: acceptance_api; model gpt-6-astra / ultra
- Goal: Точность времени до проверки сетки.
- Scope: packages/contracts/src/booking-confirmation.ts; packages/contracts/src/public-availability.ts; apps/api/src/modules/rentals/application/booking-instant-contracts.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Избыточная точность отклоняется; валидные значения не меняют смысл.
- Evidence: acceptance-api.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## D2 — UUID HTTP-доступности
- Status: Accepted
- Assignee: acceptance_api; model gpt-6-astra / ultra
- Goal: UUID HTTP-доступности.
- Scope: packages/contracts/src/public-availability.ts; apps/api/src/modules/operations/presentation/public-availability.controller.ts; apps/api/src/modules/rentals/application/public-availability-contracts.spec.ts; scripts/public-availability-uuid-regression.mjs
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Реальные HTTP-пути подключают нормализацию; lowercase/uppercase дают равные результаты кроме serverNow.
- Evidence: acceptance-api.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## D3 — Валидация причин до PostgreSQL
- Status: Accepted
- Assignee: acceptance_api; model gpt-6-astra / ultra
- Goal: Валидация причин до PostgreSQL.
- Scope: packages/contracts/src/booking-cancellation.ts; packages/contracts/src/page-lifecycle.ts; packages/contracts/src/associations.ts; apps/api/src/modules/rentals/application/lifecycle-reason-contracts.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Невалидный Unicode/NUL даёт400, корректный Unicode принимается, записи не повреждаются.
- Evidence: acceptance-api.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## S1 — Заголовки карт
- Status: Accepted
- Assignee: acceptance_api; model gpt-6-astra / ultra
- Goal: Заголовки карт.
- Scope: apps/api/src/modules/operations/presentation/location-geography.controller.ts; apps/api/src/modules/operations/presentation/public-pages.controller.ts; scripts/map-response-regression.mjs
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Оба маршрута PNG имеют no-store/nosniff, существующий доступ сохранён.
- Evidence: acceptance-api.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## C1 — UUID фильтров поиска
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: UUID фильтров поиска.
- Scope: packages/contracts/src/location-search.ts; apps/api/src/modules/operations/presentation/public-search-validation.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Нормализация подключена к реальному HTTP-потребителю.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## C2 — Ресурсный предел поиска мастеров
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Ресурсный предел поиска мастеров.
- Scope: packages/contracts/src/practitioner-search.ts; apps/api/src/modules/operations/presentation/public-search-validation.spec.ts; memory/decisions/0062-public-search-input-limits.md
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Диапазон положительный <=366 суток, отказ до дорогой работы; совместимость явно описана.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## C3 — UUID оборудования
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: UUID оборудования.
- Scope: packages/contracts/src/rooms.ts; apps/api/src/modules/places/application/room-equipment-identifiers.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Изменение/удаление и проверки конфликтов используют канонический UUID.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## C4 — UUID предложений мастера
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: UUID предложений мастера.
- Scope: packages/contracts/src/practitioners.ts; apps/api/src/modules/practitioners/application/offering-identifiers.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Изменения деятельности/услуг и удаление корректны при разном регистре.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## F1 — Ошибка первого контекста бронирования
- Status: Accepted
- Assignee: acceptance_frontend; model gpt-6-astra / ultra
- Goal: Ошибка первого контекста бронирования.
- Scope: apps/web/src/features/booking/ui/InlineBooking.tsx; apps/web/src/features/booking/ui/InlineBooking.spec.tsx
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Видны ошибка/повтор вместо бесконечной загрузки; SSR-граница доказательства отмечена.
- Evidence: acceptance-frontend.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## F2 — Сохранение неопределённой попытки
- Status: Accepted
- Assignee: acceptance_frontend; model gpt-6-astra / ultra
- Goal: Сохранение неопределённой попытки.
- Scope: apps/web/src/features/booking/ui/BookingForm.tsx; apps/web/src/features/booking/ui/BookingForm.spec.ts; apps/web/src/features/booking/ui/Booking.stories.js
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Переход защищён; повтор сохраняет payload/attemptId; успешный исход снимает защиту.
- Evidence: acceptance-frontend.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## F3 — Дубликат восстановленной деятельности
- Status: Accepted
- Assignee: acceptance_frontend; model gpt-6-astra / ultra
- Goal: Дубликат восстановленной деятельности.
- Scope: apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx; apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.spec.tsx
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: После обновления каталога один checkbox/id; текущая активная запись приоритетна.
- Evidence: acceptance-frontend.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## F4 — Типографика Tweaks
- Status: Accepted
- Assignee: acceptance_frontend; model gpt-6-astra / ultra
- Goal: Типографика Tweaks.
- Scope: apps/web/src/app/PublicTweaks.module.css; apps/web/src/app/PublicTweaks.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Явные настройки работают на h2, нативная база без эксперимента сохранена.
- Evidence: acceptance-frontend.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## F5 — Фокус ручного Copy
- Status: Accepted
- Assignee: acceptance_frontend; model gpt-6-astra / ultra
- Goal: Фокус ручного Copy.
- Scope: apps/web/src/app/CopyTweaks.tsx; apps/web/src/app/PublicTweaks.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Оба явных Copy выделяют JSON, обычное изменение настроек не перехватывает фокус.
- Evidence: acceptance-frontend.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## F6 — Заголовки диалогов в PageRail
- Status: Accepted
- Assignee: acceptance_frontend; model gpt-6-astra / ultra
- Goal: Заголовки диалогов в PageRail.
- Scope: apps/web/src/app/PageRail.tsx; apps/web/src/app/PublicTweaks.spec.ts
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Открытый/закрытый dialog не добавляет пункт навигации страницы.
- Evidence: acceptance-frontend.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## I1 — Штатный том API в demo-audit
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Штатный том API в demo-audit.
- Scope: Makefile
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Разрешён только штатный том карт; остальные runtime проверки сохранены.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## I2 — Обе Compose-конфигурации
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Обе Compose-конфигурации.
- Scope: Makefile
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: config-check проверяет dev и demo, без секретов.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## I3 — Запрет test.only в проектах
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Запрет test.only в проектах.
- Scope: vitest.config.ts; scripts/vitest-config.spec.mjs
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Фактический allowOnly=false в API/web/contracts, discovery/aliases сохранены.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## I4 — Три dev-dependency advisory
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Три dev-dependency advisory.
- Scope: pnpm-workspace.yaml; pnpm-lock.yaml; rules/versions.md; memory/decisions/0063-tooling-security-overrides.md
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Патчи точечные, lock generated, audit0 и подтверждённая совместимость; новых установок в этой задаче нет.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## I5 — Область ESLint для artifacts
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Область ESLint для artifacts.
- Scope: eslint.config.js
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Генерируемые отчёты исключены; исходники/скрипты продолжают проверяться.
- Evidence: acceptance-platform.md; общий gate .cache/task-acceptance-0065/check-final-2.log PASS.

## T20 — Сверка противоречивого статуса lint
- Status: Accepted
- Assignee: acceptance_api (API), acceptance_frontend (web), coordinator (status); model gpt-6-astra / ultra
- Goal: Сверка противоречивого статуса lint.
- Scope: apps/api/src/modules/rentals/application/booking-instant-contracts.spec.ts; apps/web/src/features/booking/ui/InlineBooking.spec.tsx; memory/status.md
- Constraints: общие правила выше; исходное замечание/доказательство в memory/verification/technical-audit-2026-11-09.md.
- Done-when: Проверить текущие два файла; исправить только воспроизведённую ошибку без ослабления lint, либо отметить устаревшую запись. Итоговый make check координатора.
- Evidence: acceptance-api.md и acceptance-frontend.md; свежие targeted lints и общий check-final-2.log PASS; исторический FAIL сохранён.

## T21 — Явные browser globals в исследовательском Playwright callback
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Устранить воспроизведённый блокер общего make check без исключения research/ из ESLint.
- Scope: research/takeroom-ideas-2026-11-09/build.mjs — только page.evaluate для mobileOverflow (строка82).
- Constraints: сохранить чужой исследовательский материал и остальные строки; не запускать генерацию PDF/презентации; не менять lint rules/ignore; не устанавливать зависимости. Контекст callback исполняется в браузере, использовать явный globalThis.document/globalThis.innerWidth. Все общие SSH/Docker/prog правила действуют.
- Done-when: targeted ESLint PASS; дополнительно безопасный inline Playwright callback с тем же выражением на пустой странице через make sh (без записи/перегенерации research). Общий make check координатора PASS.
- Evidence: .cache/task-acceptance-0065/check.log — TypeScript PASS, ровно2 no-undef в строке82. Реализация этой задачи ещё не начата при записи.

## T22 — Неиспользуемый helper после параллельного изменения research
- Status: Accepted
- Assignee: acceptance_platform; model gpt-6-astra / ultra
- Goal: Устранить новый воспроизведённый блокер приёмки, появившийся после успешного общего check.
- Scope: research/takeroom-ideas-2026-11-09/build.mjs — единственное неиспользуемое объявление const sourceLink (текущая строка27).
- Constraints: повторно подтвердить отсутствие использований; удалить только это чистое неиспользуемое объявление без побочных эффектов. Сохранить новые материалы/навигацию другого автора, globalThis из T21 и все остальные строки. Перед записью сравнить hash с прочитанным, при новом drift не перезаписывать чужую версию. Без генерации PDF, изменений зависимостей или lint rules.
- Done-when: targeted ESLint и node --check через Docker/make PASS, hash файла стабилен на протяжении проверок; общий gate координатора PASS.
- Evidence: .cache/task-acceptance-0065/t21-post-drift-lint.log — одна no-unused-vars sourceLink, проверенная SHA6d7adaeaaed84ffb1e091ad6990129ea199837f3cf0e289669281657f95610c0.

## Coordinator closeout
22/22 Accepted:19 ранее реализованных замечаний подтверждены, T20 разрешает противоречие устаревшего статуса, T21/T22 выполнены назначенным субагентом после записи задач. Все38 audited source files unchanged. Final make check PASS; research SHA стабильна на протяжении финального gate. Source/build/DB/dependencies/commit/deploy не менялись, кроме двух точечных исправлений research generator. Reconnect STOP3 не возобновлялся; прежние границы проверок сохранены.
