# K03b-fix — Разделение render state и refs SelectField

Status: Completed with gate4 failure; resolved by K03b-type.
Parent: plan0063 / K03b; ADR0057. Date: 2026-11-05.
Author: separate description agent; this document does not implement or verify the fix.

## Goal

Устранить шесть текущих ESLint react-hooks/refs ошибок в production SelectField, сохранив исходный controlled контракт, клавиатуру, фокус, ARIA и визуальные стили. Отделить данные и обработчики, которые читаются при render, от внутренних refs, используемых только в эффектах/обработчиках/callback refs.

## Scope

Пути относительно /home/vladimir/Documents/TakeRoom/prog на taskstree-local. Разрешены ровно четыре файла:

1. apps/web/src/shared/ui/SelectField.tsx — явные render props и callbacks вместо передачи ref-bearing model в дочерние компоненты.
2. apps/web/src/shared/ui/use-select-model.ts — приватное хранение DOM/typeahead refs, наружу только state и обработчики.
3. apps/web/src/shared/ui/select-keyboard.ts — минимальная адаптация приватного контракта keyboard handler при необходимости.
4. memory/verification/0063-K03b-fix.md — история, точный diff/commands/results, ограничения и host/cwd.

Не менять select-types.ts, SelectField.module.css, shared/ui/index.ts, предыдущие primitives, tokens, consumers, конфиги ESLint/TypeScript, зависимости, proposal, stories. Старый failure report memory/verification/0063-K03b-select.md сохраняется без правки. Общие plan/status/graph и этот документ ведёт координатор. Если достаточно двух source files, третий не менять ради симметрии.

## Constraints

- Один новый исполнитель выполняет только эту корректировку и завершает работу; не делегировать и не начинать K04/K05.
- Счётчик предыдущих неуспешных make check равен ТРЁМ и не сбрасывается при новом агенте/имени задачи. Описание не разрешает автоматически четвёртую попытку. Перед исполнением координатор фиксирует основание продолжения после stop; исполнитель читает его handoff. Следующий gate имеет общий номер 4. При отказе этой дополнительной проверки остановиться и отчитаться, не начинать новый цикл из трёх.
- Каждый project command — прямой ssh taskstree-local с одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false, без Bash. Самостоятельно hostname/pwd и актуальные /home/vladimir/AGENTS.md, AGENTS.md, prog/AGENTS.md перед чтением.
- Все чтения, анализ, правки, временные материалы и проверки только на local внутри проекта. Node/pnpm/check только существующий Make/Docker, включая make -C prog sh с inline stdin. VM только для агента/model/auth; без копий проекта/credentials и дополнительных sandbox.
- Прочитать текущие status/project, plan0063, ADR0057, rules/workflow.md, frontend.md, code-quality.md, testing.md, K03b.md и полный failure report.
- Без API/DB/deps/config/public props изменений, commit/push/reset/restore/clean. Постоянные правила и чужой dirty baseline сохранять. Playbook исключён; Superpowers и Orca Relay не применять.
- Нельзя подавлять ESLint, менять правила/версии, использовать any, casts или новый wrapper только для сокрытия диагностики. Не добавлять глобальные mutable variables и не читать/изменять ref.current при render.
- Не менять модель SelectField на native select, не снимать typeahead/keyboard/focus поведение ради check. Не добавлять feature или speculative abstractions.
- Не добавлять тест, проверяющий форму текста реализации или поведение самого ESLint. Это исправление статического gate незавершённого переноса, не обнаруженный пользовательский дефект: установленный react-hooks/refs уже воспроизводит отказ и служит адресной регрессионной проверкой. Если обнаружен реальный behavioral bug, не исправлять его скрыто — передать координатору для отдельного scope с одним meaningful regression по testing.md.

## Evidence and hypothesis

Проверенные исходники и report показывают:
- Attempt 1: types PASS; max-lines и react-hooks/refs FAIL.
- Attempt 2: types PASS; react-hooks/immutability FAIL после callback refs через model.
- Attempt 3: types PASS; шесть react-hooks/refs FAIL на model.bindTrigger, model.open, model.bindRoot и передаче model в SelectTrigger/SelectOptions.
- SelectModel сейчас смешивает root/trigger/optionRefs/typeahead RefObject с open/active/enabled и callbacks. SelectOptions пишет model.optionRefs.current в callback; keyboard handler получает тот же объект.
- Последний source и ошибки прочитаны автором описания; новые проверки не запускались.

Гипотеза: ref-bearing объект, передаваемый через JSX, приводит к taint render access у установленного анализатора. Разделение render props/callbacks и приватных refs должно устранить эту причину. Это гипотеза, не проверенный PASS; простого переименования или одного destructuring может быть недостаточно.

## Work

1. Зафиксировать исходный Git status и SHA256 четырёх scoped путей/сохраняемых select-types, CSS, index и accepted primitives в новом verification; не перезаписывать старый отчёт.
2. В useSelectModel оставить root/trigger/optionRefs/typeahead приватными для hook и его effects/event handlers. Наружу отдавать только open/нужные render values и typed callbacks: bindRoot, bindTrigger, bindOption(index, element), choose, expand, close/toggle и обработчик option key по фактической необходимости. Не экспортировать refs просто под другими именами.
3. SelectField деструктурирует return values. SelectTrigger и SelectOptions получают явно нужные значения/функции, а не общий объект с refs. Запись DOM refs выполняется callback после commit, чтение для focus — в effects/handlers. Выбор option продолжает вызывать один onChange.
4. Keyboard handler допускается оставить отдельной приватной функцией с минимальным typed context; если ей нужны typeahead/trigger refs, этот context формируется только внутри event handler hook и не уходит в JSX. Не создавать новый публичный API и не переносить .current чтения в render.
5. Сохранить расширение selected enabled/first/last, циклические ArrowUp/Down, Home/End, Enter/Space native click, Escape preventDefault+stopPropagation+return focus, Tab close+return focus без preventDefault, outside pointerdown и blur close, typeahead ru prefix/700ms, disabled/empty/all-disabled guards, controlled value, hidden input, aria ids и error/hint связи.
6. Проверить сохранение lifecycle: refs корректно устанавливаются/сбрасываются при mount/unmount и смене options; эффекты не читают устаревший DOM; cleanup outside listener и StrictMode не добавляют listeners. Не использовать useCallback без реальной необходимости/корректных dependencies.
7. Отформатировать только фактически изменённые source files через установленный Prettier в make -C prog sh. Выполнить один разрешённый продолженный gate и source review. Сохранить весь его вывод и общий номер попытки.
8. Отдельно перечислить исходные четыре stories Interactive/Empty/Error/Disabled и передачу browser acceptance K05. Не утверждать browser/runtime PASS по результатам types/lint.

## Done when

- SelectField публичные props/exports, CSS, существующие потребители и semantic transitions из K03b.md не изменились.
- При render/JSX отсутствуют ref-bearing model props; refs остаются внутри hook и используются только в допустимых lifecycle/event участках. Нет подавлений/ослаблений проверок.
- После отдельного dispatch координатора выполнено через SSH:
  - make -C prog check → PASS; это общий check attempt 4, не attempt 1 нового агента. При FAIL остановиться.
  - git -C prog diff --check -- apps/web/src/shared/ui/SelectField.tsx apps/web/src/shared/ui/use-select-model.ts apps/web/src/shared/ui/select-keyboard.ts memory/verification/0063-K03b-fix.md → PASS.
  - Новый untracked report проверен на trailing whitespace/final newline inline Node через make -C prog sh; git diff его самостоятельно не проверяет.
  - Адресный review всех сохранённых keyboard/focus/controlled/ARIA переходов и SHA256 неизменяемых файлов записан в report.
- Полный build, test suite, браузерный аудит и новые harness/tests не запускаются в этой корректировке. Browser cases остаются обязательной K05 приёмкой.
- Только перечисленные source/report файлы изменены; итог честно различает implemented, checked и browser-deferred. Финальный отчёт в формате prog с host/cwd, exact checks, общим счётчиком и ограничениями.
