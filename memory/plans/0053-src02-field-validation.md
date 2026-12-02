# 0053 SRC-02 — Ошибки у полей редакторов

- Status: Done.
- Owner: project owner; autonomous execution explicitly authorized 2026-11-03.
- Автор ТЗ: spec_src02. Исполнитель реализации должен быть другим агентом; одна задача на исполнителя.
- Основание: technical-handoff21452 SRC-02, plan0046 UI-09/UI-10, текущий approved project brief.
- Host/cwd verified: vladimir-CompName, /home/vladimir/Documents/TakeRoom.
- Все пути ниже относительно prog/.

## Goal

При невалидном вводе в перечисленных редакторах пользователь видит понятную ошибку у конкретного поля и общий статус, сохраняет введённые значения и может исправить поле без потери остальных данных. Это исправление отображения существующей валидации, не изменение допустимых бизнес-значений.

## Context and evidence

Runtime аудита подтвердил только пустую дату исключения расписания комнаты: общий Alert, dateFieldInvalid=null, apiWrites=[] (qa-states.json). Остальные ветки подтверждены исходниками и требуют проверки реализации; не объявлять их ранее проверенными в браузере.
Zod issue.path теряется при преобразовании в общую строку. rental-terms-draft и service-input также выбрасывают обычные Error до Zod: требуется сохранить принадлежность этих ошибок полям. Ошибки HTTP/сети без достоверной привязки остаются общими.

## Scope

Единственный исполнитель выполняет следующие внутренние шаги последовательно. Каждый шаг <=10 файлов; это одна задача SRC-02, а не поручение другим исполнителям. Перед правками зафиксировать исходный diff перечисленных файлов, сохранять чужие изменения.

### M1 — общее отображение и holding/location/room (10 файлов)

- apps/web/src/shared/ui/field-errors.ts — минимальная обработка путей ошибок при повторении в нескольких формах.
- apps/web/src/shared/ui/FieldError.tsx — доступный текст ошибки с устойчивым id; без нового дизайн-фреймворка.
- apps/web/src/shared/ui/index.ts — экспорт реально используемых средств.
- apps/web/src/features/edit-holding/ui/HoldingForm.tsx.
- apps/web/src/features/location-editor/model/use-location-form.ts.
- apps/web/src/features/location-editor/ui/LocationForm.tsx.
- apps/web/src/features/room-editor/model/use-room-form.ts.
- apps/web/src/features/room-editor/ui/RoomForm.tsx.
- apps/web/src/features/room-editor/ui/RoomFields.tsx.
- apps/web/src/shared/ui/field-errors.spec.ts — ровно один regression test, описан ниже.

Новые общие файлы допускаются только если существующие shared средства не покрывают задачу; не создавать неиспользуемую абстракцию. При использовании существующего средства записать замену manifest до правок.

### M2 — rental terms и practitioner content/services (9 файлов)

- apps/web/src/features/room-rental-terms/model/rental-terms-draft.ts.
- apps/web/src/features/room-rental-terms/model/use-rental-terms-editor.ts.
- apps/web/src/features/room-rental-terms/ui/RentalTermsForm.tsx.
- apps/web/src/features/practitioner-editor/model/use-profile-form.ts.
- apps/web/src/features/practitioner-editor/model/use-profile-offerings.ts.
- apps/web/src/features/practitioner-editor/model/service-input.ts.
- apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx.
- apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx.
- apps/web/src/features/practitioner-editor/ui/ServiceForm.tsx.

### M3 — расписание комнаты (6 файлов)

- apps/web/src/features/room-schedule/model/use-schedule-editor.ts.
- apps/web/src/features/room-schedule/model/schedule-draft.ts.
- apps/web/src/features/room-schedule/ui/RoomScheduleEditor.tsx.
- apps/web/src/features/room-schedule/ui/WeeklyHoursForm.tsx.
- apps/web/src/features/room-schedule/ui/DateExceptionsForm.tsx.
- apps/web/src/features/room-schedule/ui/TimeIntervalsFields.tsx.

### M4 — информационное расписание мастера (6 файлов)

- apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts.
- apps/web/src/features/practitioner-schedule/model/schedule-draft.ts.
- apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx.
- apps/web/src/features/practitioner-schedule/ui/WeeklyHoursForm.tsx.
- apps/web/src/features/practitioner-schedule/ui/DateExceptionsForm.tsx.
- apps/web/src/features/practitioner-schedule/ui/TimeIntervalsFields.tsx.

Документация: этот файл (progress/outcome), memory/verification/0053-src02-field-validation.md. Общий memory/status.md обновляет координатор. Evidence при необходимости только .cache/0053-src02/; не сохранять cookies/пароли.

## Requirements

1. Ошибки локальной валидации отображаются рядом с соответствующим input/select/textarea: aria-invalid=true, aria-describedby содержит id ошибки, существующие описания не теряются. Общий статус остаётся. Одного цвета недостаточно.
2. Использовать существующие схемы как источник ограничений. Преобразование UI draft → schema path должно учитывать contacts.*, tariff.*, service price.minor/durationMinutes и числовые поля условий.
3. В расписаниях ошибка даты относится к правильному исключению, ошибки start/end — к правильному интервалу/дню. При удалении/добавлении строк ошибки не перескакивают на другую строку; использовать draft id либо пересчитывать пути по актуальному draft. Ошибки отношений/пересечений привязывать к соответствующим полям или группе с ясным текстом, без выдуманной причины.
4. Исправленное поле очищает свою актуальную ошибку; изменение другого поля не скрывает все оставшиеся ошибки. После повторной проверки отражать зависимые ошибки (например maximum<minimum). Не требовать серверной записи ради очистки.
5. Ошибки не сбрасывают draft, baseline dirty или несохранённые значения. Успешное сохранение оставляет прежнюю семантику очистки/сброса формы и dirty guard.
6. Невалидный draft отклоняется до вызова save/onSubmit/API. Не превращать любую серверную ошибку в ошибку первого поля. Недоступность API сохраняет ввод и общий понятный статус.
7. Сохранить 15-минутную сетку аренды/расписаний, минимум/максимум/24ч, optional значения услуг, произвольную целочисленную длительность услуги (25/50 допустимы), точные денежные преобразования без округления и все существующие схемы.

## Constraints

- Выполнять только через ssh taskstree-local с cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Перед работой проверить hostname/pwd и прочитать применимые AGENTS.md, current status/project, frontend/code-quality/testing/workflow и relevant contracts (read-only).
- Playbook не применяется. Никаких проектных файлов/временных материалов на VM.
- Node/pnpm/tests исключительно Docker через существующие make targets. Без новых dependencies/packages/config, изменений API/DB/contracts/миграций, weakening lint/types, commit/push, deploy или reset данных.
- Не править RT-01/RT-02/SRC-01/SRC-03 и чужие dirty изменения; не рефакторить несвязанные участки.
- Не добавлять тесты для покрытия: ровно один regression test. Не запускать full suite.
- Пользователь разрешил автономное выполнение внутренних шагов; приемка координатором по diff и make check.
- Если manifest объективно недостаточен, сообщить координатору точный дополнительный файл и причину до правки; не расширять функциональность.

## Done when

1. Координатор прочитал scoped diff: только указанная задача, сохранены доменные границы/роль/dirty semantics, нет потери ошибок на вложенных/динамических полях.
2. Один regression test в field-errors.spec.ts воспроизводит исходный случай пустой даты исключения: реальная RoomScheduleRequest/преобразованный draft даёт ошибку именно пути exceptions.0.date, которая сохраняется в состоянии field errors вместо одной общей строки. Проверять публичный используемый helper, не зеркалить реализацию и не mock схемы. Если выбран иной существующий helper, согласовать с координатором один альтернативный тест того же поведения.
3. Команда ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog test F=apps/web/src/shared/ui/field-errors.spec.ts' → PASS.
4. Команда ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog check' → PASS. Записать точный результат и число попыток; после трёх одинаковых неуспехов сообщить координатору.
5. ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check' → PASS с честным отделением предсуществующих замечаний.
6. Адресная UI-проверка доступным существующим инструментом через Docker/make на изменённом коде: holding contactEmail неверен; room name невалиден; location contact/content невалиден; rental minimum14; profile contact/name неверен; service отрицательная цена/нецелая длительность; пустая дата и неверная граница интервала в обоих расписаниях. Для каждого: ошибка у поля + общий статус, ввод сохранён, business writes0, исправление поля очищает его ошибку. Проверить отсутствие перескока ошибок после удаления строки расписания. Не создавать новые test fixtures в DB и не отправлять корректные формы. Если среда недоступна, явно указать непроверенные ветки, не подменять проверку старым preview.
7. Отчёт содержит host/cwd, список изменённых файлов, exact commands/results, ограничения UI evidence и исходный/финальный diff. Координатор принимает результат.

## Progress

- [x] ТЗ подготовлено отдельным автором по текущему коду.
- [x] M1.
- [x] M2.
- [x] M3.
- [x] M4.
- [x] Приёмка diff + make check и адресные проверки.

## Risks and decisions

- Форм много: общая ошибка сейчас скрывает разные пути; особенно осторожно с преобразованием чисел до Zod и индексами массивов.
- Только room exception был runtime-confirmed аудитором; статус остальных нельзя повышать без свежего evidence.
- Существующий UI kit следует проверить по локальным типам прежде чем передавать accessibility props.
- Архитектура/API/бизнес-правила не меняются; новый ADR не предполагается.

## Implementation outcome
Separate executor implement_src02 completed scoped code and one regression. Browser component harness covers all editor categories and both schedules, JS0/writes0; report memory/verification/0053-src02-field-validation.md. Scoped lint and diff check PASS. Final combined make check and diff acceptance remain coordinator-owned. No deployment or successful API writes claimed.

## Coordinator final acceptance
2026-11-03: scoped diff and new files reviewed; final combined make -C prog check PASS, git diff --check PASS. Task accepted for source correction. Earlier pending coordinator/check notes are superseded by this entry. Runtime limitations remain as recorded. Full report: memory/verification/0053-audit0052-fixes.md. Shared demo not deployed.
