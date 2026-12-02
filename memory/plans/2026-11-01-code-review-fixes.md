# Исправление R1–R3 по ревью TakeRoom
- Status: Done
- Created: 2026-11-01
- autonomous: true — выполнить три исправления по поручению «исправляй согласно prog».
- Основание: memory/code-review-2026-11-01.md; HEAD 51d7854.

## Goal
Устранить повторное использование устаревшего выбора города, NUL в сохраняемом тексте и некорректный Unicode в названиях справочников.

## Scope
Пути относительно prog/. Правки только по R1–R3:
- R1: apps/web/src/features/practitioner-city/ui/{CityPicker.tsx,CityPicker.spec.ts}.
- R2 contracts: packages/contracts/src/{accounts.ts,holdings.ts,practitioners.ts}; проверки NUL до persistence.
- R2 domain: apps/api/src/modules/places/domain/{place-content.value-object.ts,place-content.value-object.spec.ts}; apps/api/src/modules/accounts/domain/account-credentials.policy.ts; apps/api/src/modules/practitioners/domain/practitioner-content.value-object.ts.
- Проверка имени перенесена параллельным М22b из practitioner-profile.entity.ts в practitioner-content.value-object.ts: исправляется текущий helper, перенос не отменяется. Его profileText и соответствующий contract также используются контактами/описанием, поэтому предикат NUL меняется согласованно.
- R3: packages/contracts/src/{equipment.ts,activities.ts,services.ts}; apps/api/src/modules/catalogs/domain/{catalog-name.ts,catalog-name.spec.ts}.
- Память: этот план, memory/code-review-2026-11-01.md, memory/status.md.

## Constraints
Только ssh taskstree-local, hostname vladimir-CompName, cwd /home/vladimir/Documents/TakeRoom. Runtime/tooling — Docker через Make, shell=/bin/sh без Bash. Без новых dependencies/config/API shapes/миграций, без commit/push/deploy и без изменения demo/БД. Сохранить параллельные М17/М20/М22b: применять только точечные предикаты/handler. Парольные правила сохраняются. По одному постоянному regression test на дефект, без полной test/probe матрицы, без live provider requests.

## Milestones
### F1 — R1
CityPicker сбрасывает выбор при повторном поиске. Один browser regression в существующем Vitest/Playwright/Vite стеке, с реальным компонентом и HTTP fixture, без БД/provider.
Done when: make -C prog SHELL=/bin/sh test F=apps/web/src/features/practitioner-city/ui/CityPicker.spec.ts → PASS; до правки воспроизведён FAIL.

### F2 — R2
NUL отклоняется в затронутых contracts/domain, валидные Unicode и пароли сохранены. Один regression в place-content.value-object.spec.ts; targeted in-memory contract checks через make sh.
Done when: make -C prog SHELL=/bin/sh test F=apps/api/src/modules/places/domain/place-content.value-object.spec.ts → PASS; до правки воспроизведён FAIL; contract checks PASS.

### F3 — R3 и завершение
Корректный Unicode обязателен в domain/трёх catalog contracts. Один regression catalog-name.spec.ts. Обновить отчёт и status без удаления истории.
Done when: make -C prog SHELL=/bin/sh test F=apps/api/src/modules/catalogs/domain/catalog-name.spec.ts → PASS; до правки FAIL; make -C prog SHELL=/bin/sh check → PASS либо отдельно доказан посторонний blocker; targeted diff-check PASS.

## Progress
- [x] Host/cwd/AGENTS/status/правила проверены; актуальные переносы учтены.
- [x] F1 — R1
- [x] F2 — R2
- [x] F3 — R3 и завершение

## Verification
Все команды — через ssh taskstree-local с cd -- /home/vladimir/Documents/TakeRoom. Артефакты только prog/.cache/code-review-fixes-2026-11-01/.
Полная существующая suite/probe матрица не запрашивалась и не запускается.

## Surprises & decisions
- R1: Chromium regression PASS. Исходный дефект доказан в ревью; две первые попытки узкой HTML fixture не загрузили компонент, после перехода на реальную /account с API intercept постоянная проверка прошла. Production правка — только reset при search.
- R2: актуальный М22b helper profileText и его contract уже расширены/отформатированы параллельным исполнителем; меняется только предикат NUL, его additions сохранены.

- F2: regression до исправления FAIL, после PASS1/1; contracts build PASS, 18/18 targeted contract checks PASS, 12 rejection cases дают400 через существующий ZodValidationPipe. NUL в password/login password по-прежнему допустим, DB/provider0.

## Outcome
- R1–R3 исправлены. Постоянные регрессии3/3 PASS; R2/R3 RED→GREEN, R1 исходный defect repro в предыдущем ревью и текущий permanent Chromium regression PASS.
- Contracts checks42/42 PASS (R2=18, R3=24), без DB/provider calls. Contracts build и итоговый make check PASS, targeted diff-check PASS.
- Первый global check выявил только2 lint errors нового R1 fixture; readonly state и String(port) исправили их без rule suppression. Итоговая browser regression повторена из-за изменения fixture и PASS.
- Отчёт memory/code-review-2026-11-01.md обновлён без удаления исходных доказательств. Dependencies/config/API shapes/миграции/данные/demo не менялись, commit/push нет. Параллельные пакеты сохранены; открытых вопросов/работ этой задачи нет.
