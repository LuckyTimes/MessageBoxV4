# K03b-type — Явный тип результата useSelectModel

Status: Done — owner authorized gate5, PASS.
Parent: plan0063 / K03b / K03b-fix. Date: 2026-11-05.
Автор описания выполняет только этот документ; исполнитель — другой новый агент.

## Goal

Устранить единственный оставшийся отказ gate №4: @typescript-eslint/explicit-module-boundary-types в use-select-model.ts:38. Добавить явный тип возвращаемого объекта useSelectModel, состоящий только из состояния и обработчиков, без изменения runtime-поведения и без возврата refs наружу.

## Scope

Пути относительно /home/vladimir/Documents/TakeRoom/prog на taskstree-local. Исполнитель вправе изменить только два файла:

1. apps/web/src/shared/ui/use-select-model.ts — локальный тип результата, type-only импорт KeyboardEvent при необходимости и аннотация возвращаемого значения.
2. memory/verification/0063-K03b-type.md — фактическая история, разрешение владельца, diff, команды и результаты.

Не менять SelectField.tsx, select-keyboard.ts, select-types.ts, CSS, index, stories, предыдущие отчёты, parent plan/status/graph или этот документ. Общие документы ведёт координатор.

## Constraints

- До реализации требуется ЯВНЫЙ ответ владельца на pending вопрос координатора о минимальном исправлении и одной дополнительной проверке. Подготовка описания и dispatch автора не являются разрешением правки или gate №5. Исполнитель получает точное основание от координатора; при его отсутствии сообщает блокер и ничего не меняет.
- Счётчик сохраняется: четыре неуспешных общих gate. Следующий единственный gate — №5; новый агент/имя задачи не сбрасывают историю. При FAIL остановиться, не запускать новую серию исправлений.
- Одна задача — один новый исполнитель; не делегировать и завершить работу после результата.
- Все проектные команды только прямой ssh taskstree-local с одним quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false, без Bash. Самостоятельно hostname/pwd перед чтением.
- Прочитать актуальные /home/vladimir/AGENTS.md, AGENTS.md, prog/AGENTS.md, status/project, relevant workflow/code-quality/frontend/testing rules, plan0063, ADR0057, K03b.md, K03b-fix.md и отчёты обоих прошлых исполнителей.
- Все проектные чтения, анализ, файлы, проверки, отчёты и временные материалы только SSH local внутри проекта. Node/pnpm только существующие Make/Docker, включая make -C prog sh stdin. VM только агент/model/auth; не копировать проект/credentials, не создавать дополнительные sandbox.
- Постоянные блоки и чужой dirty baseline сохранить. Без API/DB/deps/config, commit/push/reset/restore/clean. Playbook исключён, Superpowers и Orca не применять.
- Никаких изменений алгоритмов, effects, callbacks, DOM bindings, return object, controlled value, keyboard/focus/typeahead/ARIA. Не добавлять RefObject в возвращаемый тип; refs остаются приватными.
- Не подавлять lint, не менять его конфигурацию, не добавлять any/casts/ignore. Тип не должен скрывать реальные несовпадения.
- Не добавлять unit test, проверяющий написание type annotation или поведение ESLint: имеющийся статический gate уже воспроизводит отказ. Browser-проверка остаётся K05; никаких runtime PASS по результату lint.

## Verified evidence

- Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom.
- memory/verification/0063-K03b-fix.md: gate №4 TypeScript PASS, ESLint FAIL только Missing return type on function в use-select-model.ts:38. Прежние react-hooks/refs/immutability диагностики устранены.
- Текущий return object: open, setOpen, expand, choose, bindRoot, bindTrigger, bindOption, onOptionKey.
- DOM refs принадлежат приватному useSelectFocus; typeahead ref принадлежит useSelectKeyboard. Нельзя восстанавливать старый SelectModel с refs.

## Work

1. Получить от координатора зафиксированный явный ответ владельца. Записать его основание и историю четырёх gate в новый report, не переписывая старые.
2. Зафиксировать исходный SHA256 scoped source и сохраняемых SelectField.tsx, select-keyboard.ts, select-types.ts, SelectField.module.css, index.ts.
3. Объявить локальный именованный тип результата, например SelectModelResult = Readonly<{ ... }>, и аннотировать useSelectModel. Тип не экспортировать через index; он описывает только фактически возвращаемые поля:
   - open: boolean;
   - setOpen: Dispatch<SetStateAction<boolean>>;
   - expand: (last?: boolean) => void;
   - choose: (index: number) => void;
   - bindRoot: (element: HTMLDivElement | null) => void;
   - bindTrigger: (element: HTMLButtonElement | null) => void;
   - bindOption: (index: number, element: HTMLButtonElement | null) => void;
   - onOptionKey: (event: KeyboardEvent<HTMLButtonElement>) => void.
4. При необходимости расширить существующий React type-only импорт KeyboardEvent. Не использовать DOM KeyboardEvent вместо React KeyboardEvent. Return object и тела функций оставить прежними.
5. Форматировать только use-select-model.ts установленным Prettier через make -C prog sh: pnpm exec prettier --write apps/web/src/shared/ui/use-select-model.ts.
6. Выполнить один разрешённый gate №5 и scoped diff/whitespace checks. Зафиксировать полный вывод, exit code, сохранность остальных файлов и отсутствие изменения runtime-логики.
7. Передать результат координатору и завершить сессию; K04 не начинать.

## Done when

- Явное разрешение владельца подтверждено в handoff и report.
- useSelectModel имеет точный явный тип состояния/callbacks; refs не возвращаются, публичный SelectField API/CSS/алгоритмы не менялись.
- Через SSH из корня TakeRoom выполнен make -C prog check один раз, как общий gate №5: PASS. При FAIL задача не принята и дальнейшие проверки прекращены.
- git -C prog diff --check -- apps/web/src/shared/ui/use-select-model.ts memory/verification/0063-K03b-type.md — PASS; новый untracked report дополнительно проверить на trailing whitespace/final newline inline Node через make -C prog sh.
- Source review показывает только локальный type/type-only import/return annotation и форматирование этого участка; сохранённые файлы имеют прежние SHA256.
- Report содержит host/cwd, два scoped пути, точные команды/результаты/счётчик, ограничения. Build/full suite/browser не запускались; K05 browser acceptance остаётся обязательной.
- Финальный ответ по prog: Done / Changed / Verified / Memory / Noticed, not fixed / Questions.
