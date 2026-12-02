# 0067. UI foundation MessageBox: локальные primitives и CSS Modules

- Status: Accepted — delegated technical acceptance supervisor /root; completed_with_limitations.
- Date: 2026-11-09.
- Revision: D06-r3.
- Gate / task: D06 / MB4-008.
- Audit IDs: TARGET-005, UI-044, UI-045.
- Supersedes: —. ADR 0013/0016 сохраняются как история TakeRoom.
- Decision maker: supervisor /root; техническая подготовка — исполнитель MB4-008; принятый выбор в пределах [автономного поручения](../plans/0067-messagebox-v4/execution-run/brief.md). Отдельное персональное утверждение владельцем этого варианта не получено и не заявляется.
- Final acceptance: D11-r3 и D12-r4 accepted/consumed; supervisor принял технический contract D06. Downstream получает этот contract с явно ограниченной visual evidence.
- Evidence: [реестр D06](../plans/0067-messagebox-v4/decision-records/ui-foundation.md), та же D06-r3; контрольные суммы — [результат задачи](../plans/0067-messagebox-v4/execution-run/results/MB4-008.json).

## Context

- FR-025 требует FSD, CSS Modules и явных MessageBox ADR. FR-028 отделяет статический анализ, решение и продуктовую приёмку. TARGET-005 не обязывает применять UI-kit/Storybook TakeRoom.
- В V3 Button/Badge/State/Field/Dialog оборачивают kit, а AppearanceRoot валидирует theme/accent и переживает отказ storage. UI-044/045 требуют сохранения поведения, а не переноса всего чужого package.
- Подтверждён default `warm-light-v2/pine`; dialog iframe сохраняет этот фиксированный вид без переключателя. Полные kit enum/palettes внутри разрешённого source не найдены. `base.css` содержит legacy `light/dark`, что не доказывает их присутствия в selector kit.
- Static CSS скрывает некоторые controls на mobile. Их достижимость, keyboard/focus и контраст ещё не проверены. Исторические browser PASS другого продукта не являются evidence MessageBox.
- Новый source только читается; target owner dirty, отсутствующие приложения/vendor и исторические ADR не восстанавливаются этим решением.

## Decision

Принят следующий технический вариант, соответствующий D11-r3 и D12-r4:

1. Реализовывать ограниченный набор app-local primitives в `apps/web/src/shared/ui`, публичный импорт `#shared/ui`. Внешний UI package, workspace UI package, CSS-in-JS и UI framework **не выбираются**. Новых production peers D06 не добавляет; React/react-dom/TypeScript определяет D09.
2. Стили компонентов — соседние `*.module.css`. CSS custom properties — `apps/web/src/app/styles/tokens.css`. Только app подключает reset, tokens и ThemeProvider в shell; shared не импортирует app/features и не владеет auth/domain state. Публичная композиция и barrel wiring сериализуются координатором.
3. Сохранить V3 primary/secondary/quiet/danger actions, neutral/success/warning/danger badges, labeled fields, loading/empty/error, modal close, appearance controls и требуемые semantic layout patterns. Реестр содержит конкретные потребители/состояния; экспортировать только реально используемое, не строить новый design-system product.
4. Сохранить cabinet preference key `messagebox.appearance.v1`, whitelist обоих полей и независимый fallback поля на `warm-light-v2/pine`. При повреждённом/недоступном storage использовать default; при отказе записи сохранять текущий выбор в памяти. Никаких credentials, tenant IDs, ролей или draft в appearance storage.
5. Dialog iframe фиксирован `warm-light-v2/pine`, без selector и без чтения/записи cabinet appearance storage. Для **нового** full-platform iframe выбрать тот же preference UI, что в кабинете, с безопасным in-memory fallback при partitioned/denied storage. Это техническое решение для новой поверхности, не V3 parity; parent не управляет theme через непроверенный query/postMessage.
6. Сохранить все подтверждённые исходные варианты темы/акцента при реализации. Не заменять неизвестный полный набор двумя legacy selectors и не выдавать приблизительную palette за исходную. Отсутствующий kit manifest/palette не блокирует skeleton; MB4-067/080 обязаны получить разрешённое evidence или явно оставить visual acceptance непроверенной. Разрешение новых тем/редизайна этим ADR не даётся.
7. Storybook сейчас не подключать: задача требует конечный набор UI и browser fixtures, но не отдельный каталог продукта. Ноль Storybook dependencies, архивов, addons, source toolchain и peer exceptions. Если в будущем появится подтверждённая потребность в каталоге, отдельный scoped ADR; только dev-каталог используемых компонентов с теми же imports/tokens, без чужих fixtures.
8. Доступность проверять по поведению: label/error relationships, native buttons/forms, single activation, modal focus/return, видимый focus, доступные действия при 320/375/768/1024/1440px. Для контраста принять выбранные WCAG 2.2 AA критерии: обычный текст ≥4.5:1, крупный ≥3:1; необходимые active UI indicators ≥3:1 к соседнему цвету. Это целевые пороги, не заявление общего WCAG conformance. [W3C text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [W3C controls](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
9. Права вычисляет сервер/feature consumer: tenant membership ∩ role ∩ session/dialog permissions ∩ embed scope. Primitives получают разрешённое состояние; disabled не является security boundary. Revoke/stale очищает защищённый контекст в потребителе, late response не восстанавливает действия. UI блокирует повторный жест, API обеспечивает идемпотентность.
10. SDK/runtime/distribution остаются D04. Contracts — схемы, UI не становится transport/auth runtime и не получает server credentials.
11. Для D12 PAR-001/002 сохранить оба search режима: default «В загруженных диалогах» (case-insensitive loaded display_name), явно выбранный «По имени и превью» (существующий server API). Result sets/cursors не смешивать, full history не обещать; scoped dialog iframe глобального поиска не получает. Детальная матрица и ACL уточнения — в evidence record.

## Alternatives considered

- Внешний готовый kit с ограниченными adapters — потребовал бы проверенный version/artifact hash/license, новый dependency и CSS exception. Исторический TasksTree 3.0.0 относится к TakeRoom; доступного MessageBox archive и полного UI compatibility evidence нет. Не выбран.
- Отдельный workspace UI package — второй доказанный consumer отсутствует; противоречит app-local default и добавляет публичную distribution boundary. Не выбран; требует нового MessageBox ADR при фактической необходимости.
- Восстановить TakeRoom vendor/Storybook/peer overrides — не соответствует baseline и не доказывает сохранение V3. Отклонено.
- Скопировать весь V3 kit или набор глобальных CSS — переносит неизвестное происхождение/зависимости и нарушает target CSS policy. Сохранение визуальных свойств требует адресного port и проверки, не копирования framework.

## Consequences

- Positive: ограниченная поставка без нового UI dependency, один CSS/FSD contract, независимость от отсутствующего TakeRoom archive; права и SDK остаются вне UI.
- Negative / cost: modal/focus/responsive поведение и visual port требуют собственных browser checks. Наличие native elements и CSS Modules не доказывает accessibility или pixel parity.
- Exceptions: новых исключений из `rules/architecture.md` и `rules/frontend.md` нет. Scoped app globals (reset/tokens) уже разрешены. Source-specific правило отдельного package/Storybook не переносится на target: владелец поручил следовать prog; ADR 0013/0016 применимы только к TakeRoom.
- License/provenance: новая внутренняя реализация MessageBox; внешнего UI артефакта/его лицензии нет. Права owner на работу с V3 не выдаются за SPDX/open-source license. Заимствование kit code/fonts/icons не разрешается; отдельный license/provenance review D09 для любого такого ресурса.
- Follow-ups: D09 фиксирует совместимые app dependencies и происхождение assets; MB4-018 подключает app shell/providers; MB4-067 реализует shared/ui, preference contract и матрицу; MB4-080 выполняет сквозную визуальную/поведенческую приёмку в своём разрешённом scope.
- Scope coordination: MB4-067 исторически имеет feature/page write paths; normative primitives должны быть shared/ui. Координатор адресно сверяет WRITE до исполнения; D06 не редактирует taskfile/DAG/rules/shared registries.
- D06-r3 не устанавливает зависимости, не запускает продукт и не даёт live/cutover/публикационных разрешений.

- Verification status: document checks выполнены отдельно; make check, browser keyboard/focus/contrast/mobile, visual/product parity — **NOT RUN**, никаких runtime PASS по ADR.

## Принятие D06-r3 и ревизии

- Технический decision maker: **supervisor /root**, 2026-11-09, делегированные полномочия из автономного поручения владельца.
- Фактическое сообщение /root → /root/implement_mb4_008: «Supervisor принимает выбранный UI contract: app-local shared/ui + CSS Modules/tokens, no externalkit/Storybook, both search surfaces explicit, appearance storage/fallback and fixed dialog scope, accessibility targets; missing exact kit palette остаётся явным067/080 evidence gap. Это неvisualPASS/редизайн.»
- Рассмотренная ревизия: **D06-r2**. Supervisor явно подтвердил чтение ADR SHA256 `45a27be8930278bf12f482860c7fa0d61c16b624b1f7e3fa2cc6acb62df975db`. Переданный вместе с ним evidence record имел SHA256 `54013666f09cbe4209c83a5cc151f19ef8d81e556cdbb2fa8f2e4edd0f37e3fb`; отдельная аттестация чтения каждого его байта не заявляется.
- Условие приёмки — потребить финальный D12 — выполнено: D11-r3 и D12-r4 документы прочитаны, exact hashes сверены с coordinator handoff. D12 приняли PAR-001–012 и ACL-001–015 без исключений; search/permission presentation D06 соответствует этим ограничениям.
- **D06-r3 — Accepted, completed_with_limitations**: фиксирует принятие/готовые predecessor hashes, не изменяет выбранное поведение r2. D06 technical gate закрыт в документном scope; runtime visual/accessibility/product PASS не заявляется.
- Отдельная owner signature отсутствует; транспортный message ID не предоставлен. Они не выдумываются. Routine техническая приёмка не является production/live/cutover/publication разрешением.
- Документы D06-r2 и hashes сохранены в revisionHistory execution result. Финальные D06-r3 hashes вычислены после записи; невозможно утверждать, что supervisor читал эти bytes до их создания.
