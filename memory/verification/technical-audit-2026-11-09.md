# Технический аудит TakeRoom — 2026-11-09

## Результат
19 подтверждённых технических замечаний исправлены в рабочем дереве (I4 объединяет три dev-dependency advisory). Итоговые typecheck/lint, сборки и целевые проверки прошли. Подтверждённых неисправленных дефектов в рамках аудита нет.
Проект: taskstree-local, hostname vladimir-CompName, /home/vladimir/Documents/TakeRoom; исходники/Git в prog.
База: 5d2f32e, ветка feat/ui-functional-reaudit-2026-11-03 плюс ранее существовавшие незакоммиченные изменения. Снимок: .cache/technical-audit-20261109/baseline-status.txt и baseline.diff. Все действия через SSH; runtime через Make/Docker. Субагенты запрошены с gpt-6-astra / ultra; независимой аттестации фактической модели инструмент не предоставляет.

## Исправления
| ID | Приоритет | Подтверждённая проблема и результат |
|---|---|---|
| D1 | P2 | Доли миллисекунды молча отбрасывались до проверки сетки времени. Избыточная точность теперь отклоняется до преобразования Date. |
| D2 | P2 | UUID комнаты в верхнем регистре приводил к404 доступности. Подключена канонизация параметров именно в HTTP-контроллере; регрессия проверяет реальный маршрут. |
| D3 | P2 | NUL и непарные суррогаты в причинах отмены/жизненного цикла/связей вызывали PostgreSQL ошибку и HTTP500. Запросы валидируются до записи. |
| C1 | P2 | UUID фильтров поиска площадок сравнивались с учётом регистра. Нормализация входа сохраняет валидные результаты. |
| C2 | P2 | Публичный поиск мастеров мог синхронно обходить тысячи лет. Добавлен положительный диапазон до366 суток; это новое техническое ограничение, явно описанное ADR0062. |
| C3 | P2 | Изменения оборудования комнаты с UUID в верхнем регистре отклонялись/не применялись; смешанный регистр обходил проверки дубликатов. Нормализация выполняется до проверок. |
| C4 | P2 | Аналогичная ошибка UUID затрагивала деятельности/услуги мастера, включая удаление и конфликтующие изменения. Исправлены входные схемы. |
| F1 | P2 | Первая ошибка загрузки контекста бронирования оставляла бесконечную загрузку. Видны ошибка и существующее действие повтора. |
| F2 | P2 | Уход со страницы после потерянного ответа подтверждения терял attemptId/payload. Подключена существующая защита перехода и сохранён повтор той же попытки. |
| F3 | P2 | Восстановленная деятельность дублировалась при обновлении справочника. Текущий вариант справочника имеет приоритет над устаревшей скрытой записью. |
| F4 | P2 | Настройки типографики Tweaks проигрывали специфичности базовых h2. Явное пользовательское оформление теперь применяется. |
| F5 | P2 | Ручной экспорт JSON перехватывал фокус при каждом изменении настроек. Фокус меняется только при явном экспорте, включая повтор идентичного Copy. |
| F6 | P2 | Заголовок диалога галереи попадал в ленту страницы. Заголовки dialog исключены. |
| S1 | P3 | Два маршрута PNG-карт не выставляли обязательный по ADR0018 nosniff. Заголовок добавлен; эксплуатация XSS не заявляется. |
| I1 | P2 | demo-audit отвергал обязательный том карт API. Проверяется точный штатный том; запрет остальных монтирований сохранён. |
| I2 | P3 | config-check не проверял demo overlay. Теперь проверяются оба Compose-набора без вывода секретов. |
| I3 | P2 | Запрет test.only не наследовался web/contracts. Проверена фактическая конфигурация всех трёх тестовых проектов. |
| I4 | Moderate | Три advisory dev-зависимостей esbuild/glob/minimatch. Точечные transitive overrides и сгенерированный lockfile; audit после обновления —0. |
| I5 | P2 | ESLint проверял генерируемые локальные отчёты artifacts/. Область исключений согласована с назначением каталога и .gitignore; правила исходников не ослаблены. |

Подробные причины, воспроизведения RED и результаты GREEN: .cache/technical-audit-20261109/{data,catalogs,frontend,frontend-forms,frontend-ui,security,infra,review}.md. Одно регрессионное поведение на подтверждённый баг; часть проверок расширяет существующую регрессию, а не создаёт дополнительную.

## Изменённые файлы (относительно prog)
### Контракты и API
- packages/contracts/src/booking-confirmation.ts — точность входного времени.
- packages/contracts/src/public-availability.ts — точность и канонизация UUID.
- packages/contracts/src/booking-cancellation.ts — допустимые символы причины.
- packages/contracts/src/page-lifecycle.ts — допустимые символы причины.
- packages/contracts/src/associations.ts — допустимые символы причин запросов.
- packages/contracts/src/location-search.ts — UUID фильтров поиска.
- packages/contracts/src/practitioner-search.ts — ограниченный интервал поиска.
- packages/contracts/src/rooms.ts — UUID изменений оборудования.
- packages/contracts/src/practitioners.ts — UUID изменений предложений.
- apps/api/src/modules/operations/presentation/public-availability.controller.ts — подключение входной схемы UUID.
- apps/api/src/modules/operations/presentation/location-geography.controller.ts — nosniff приватной карты.
- apps/api/src/modules/operations/presentation/public-pages.controller.ts — nosniff публичной карты.
- apps/api/src/modules/rentals/application/booking-instant-contracts.spec.ts — регрессия точности.
- apps/api/src/modules/rentals/application/public-availability-contracts.spec.ts — реальная HTTP-регрессия UUID.
- apps/api/src/modules/rentals/application/lifecycle-reason-contracts.spec.ts — регрессия строк причин.
- apps/api/src/modules/operations/presentation/public-search-validation.spec.ts — две регрессии поиска.
- apps/api/src/modules/places/application/room-equipment-identifiers.spec.ts — регрессия оборудования.
- apps/api/src/modules/practitioners/application/offering-identifiers.spec.ts — регрессия предложений.
- scripts/public-availability-uuid-regression.mjs — HTTP-фикстура UUID доступности.
- scripts/map-response-regression.mjs — регрессия заголовков карт.
### Frontend
- apps/web/src/features/booking/ui/InlineBooking.tsx — ошибка первого контекста.
- apps/web/src/features/booking/ui/InlineBooking.spec.tsx — регрессия сообщения/повтора.
- apps/web/src/features/booking/ui/BookingForm.tsx — защита неопределённой попытки.
- apps/web/src/features/booking/ui/BookingForm.spec.ts — браузерная регрессия перехода/повтора.
- apps/web/src/features/booking/ui/Booking.stories.js — существующий provider защиты.
- apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx — устранение дубликата деятельности.
- apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.spec.tsx — регрессия обновления списка.
- apps/web/src/app/PublicTweaks.module.css — приоритет явной типографики.
- apps/web/src/app/CopyTweaks.tsx — устойчивый фокус экспорта.
- apps/web/src/app/PageRail.tsx — исключение заголовков диалогов.
- apps/web/src/app/PublicTweaks.spec.ts — три браузерные регрессии.
### Инструменты и память
- Makefile — проверка demo конфигурации/тома.
- vitest.config.ts — наследование запрета focused tests.
- scripts/vitest-config.spec.mjs — регрессия фактической конфигурации.
- eslint.config.js — исключение генерируемых отчётов.
- pnpm-workspace.yaml — точечные security overrides.
- pnpm-lock.yaml — результат package manager.
- rules/versions.md — зафиксированные patched версии.
- memory/decisions/0062-public-search-input-limits.md — технический предел поиска.
- memory/decisions/0063-tooling-security-overrides.md — обоснование transitive обновлений.
- memory/plans/0064-technical-audit.md — план и прогресс.
- memory/verification/technical-audit-2026-11-09.md — данный отчёт.
- memory/status.md — итоговая запись.

## Проверки
Все команды ниже выполняются с префиксом ssh taskstree-local и cd -- /home/vladimir/Documents/TakeRoom; внутри make используются Docker-контейнеры.
- make -C prog check: исходный PASS; первый итоговый запуск нашёл I5, исправлен; итоговый повтор PASS (check-final-2.log).
- make -C prog sh: pnpm --filter @app/contracts run build; pnpm --filter @app/api run build — PASS; D2 final rebuild отдельно проверен.
- make -C prog sh: pnpm --filter @app/web run build — PASS, build-web-final.log.
- make -C prog config-check; make -C prog demo-audit — PASS.
- make -C prog install — PASS; pnpm audit --json через make sh —0 advisories.
- node --test scripts/vitest-config.spec.mjs scripts/migration-history.spec.mjs через make sh —2/2 PASS.
- pnpm --filter @app/api exec drizzle-kit check через make sh — PASS; существующие миграции проверены read-only, не применялись.
- make -C prog test F="apps/api/src/modules/operations/presentation/public-search-validation.spec.ts apps/api/src/modules/places/application/room-equipment-identifiers.spec.ts apps/api/src/modules/practitioners/application/offering-identifiers.spec.ts" —4/4 PASS после обновления зависимостей.
- make -C prog test F="apps/web/src/features/booking/ui/BookingForm.spec.ts apps/web/src/features/booking/ui/InlineBooking.spec.tsx apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.spec.tsx apps/web/src/app/PublicTweaks.spec.ts" —6/6 PASS; позднее уточнение Copy повторно3/3 PASS.
- 281 целевой rental unit test +66 association tests PASS на этапе аудита; финальный повтор: confirmation8 + настоящий UUID HTTP1 =9/9 PASS (data-integration-final.log), associations33/33 PASS (associations-http-final.log).
- make -C prog test F="apps/api/src/modules/rentals/application/confirmation.integration.spec.ts apps/api/src/modules/rentals/application/public-availability-contracts.spec.ts" — финальные9/9 PASS.
- make -C prog sh: node scripts/association-probe.mjs — финальные33/33 PASS.
- make -C prog storybook-build — PASS (infra-storybook-build.log).
- Финальная HTTP-проверка D3: четыре прежних500 становятся400, записи брони неизменны, корректный Unicode даёт200; cleanup PASS (data-reasons-http-green.log).
- Финальная сборка API после подключения D2: PASS (data-uuid-http-build.log).
- git -C prog diff --check — PASS.
- Независимое source review — блокирующих замечаний нет (review.md); результаты поздней проверки подключения D2 учтены.

## Границы и сохранённое состояние
- Работающий demo не развёртывался заново; исходники исправлены, deploy не заявляется. Бизнес-данные, существующие миграции и tunnel сохранены. Временные PostgreSQL-фикстуры имеют ownership/cleanup.
- Commit/push не выполнялись. Существовавшие чужие изменения не откатывались. Новые параллельные отчёты artifacts/ не редактировались.
- B008/DST и B009/media остаются отложенными, не объявляются дефектами.
- Нет заявления полного pentest, нагрузочной приёмки, проверки живого Geoapify или всех экранов/устройств.
- Диагностика сохранения draft location editor при reconnect остановлена по STOP3: три ошибки подготовительного harness, не воспроизведённый дефект продукта. Четвёртый запуск и правки редактора не выполнялись; вывод об этом сценарии отсутствует.
- InlineBooking регрессия проверяет реальный рендер сообщения/кнопки; сама повторная сетевая попытка подтверждена чтением существующего обработчика, не отдельным браузерным тестом.
- Сборка web предупреждает о размере chunks и upstream PostCSS from; сборка успешна, пользовательский сбой из этих предупреждений не подтверждён. Порог предупреждений не повышался.
- Во время согласования security overrides pnpm автоматически обновил зависимости в уже запущенной команде другого агента. Затем все процессы остановлены, выполнен согласованный install; итоговые gates и ключевые сценарии повторены на стабильном дереве. Ранние логи не выдаются за финальную проверку этого дерева.


- В integration-логах сохранено существующее предупреждение pg о параллельных запросах; сами проверки/cleanup успешны. Отдельный подтверждённый сбой из предупреждения не получен.
