# 0065 — Приёмка frontend F1–F6 и frontend-части T20

- Дата: 2026-11-09, проверка сохранности исходников 12:02:50 UTC.
- Исполнитель: acceptance_frontend; запрошены gpt-6-astra / ultra. Независимая аттестация фактической модели недоступна.
- Проверенные host/cwd: `vladimir-CompName`, `/home/vladimir/Documents/TakeRoom`; приложение и Git: `prog`.
- Все проектные операции выполнены прямым `ssh taskstree-local` с переходом в указанный корень; shell=/bin/sh, login=false. Runtime: Docker через Make.
- До приёмки прочитаны актуальные /home/vladimir/AGENTS.md, root AGENTS.md, prog/AGENTS.md, текущие status/project, относящиеся правила, план0065 и tasks.md. Вложенных AGENTS.md в apps/packages/scripts не найдено. Playbook/Superpowers не применялись.
- Это независимая приёмка уже выполненных исправлений0064. Исходники, тесты, зависимости, lockfile, build/dist, работающий dev и БД не изменялись; коммитов и рестартов нет.
- Итог: F1–F6 PASS в описанных ниже границах; T20 frontend PASS. Подтверждённых пробелов исправлений нет, corrective task не требуется. Общий новый make check выполнен координатором и PASS; прочитан .cache/task-acceptance-0065/check-final.log (types + lint). Итоговую приёмку задач оформляет координатор.

## F1 — PASS: ошибка первого контекста бронирования

Текущий `apps/web/src/features/booking/ui/InlineBooking.tsx:11` при отсутствии context различает loading и error; для error показывает BookingFeedback. В `:60` есть сообщение ошибки и Button с `onClick={state.retry}`. Прочитан фактический обработчик `features/booking/model/use-public-booking.ts:44`: retry вызывает query.refetch; useBookingContext использует реальный bookingContext и retry=false.

Существующая регрессия `InlineBooking.spec.tsx:5` рендерит настоящий компонент с context=undefined/error=true, проверяет сообщение и повтор, исключает текст загрузки. Доказательства в `.cache/technical-audit-20261109/`:
- `frontend-inline-red.log`: исходный RED на ожидаемом сообщении;
- `frontend-inline-green.log`: 1/1 PASS;
- `frontend-final-targeted.log`: после итоговых правок и установки зависимостей эта регрессия PASS в составе 6/6.

Граница: это SSR-рендер; нажатие с реальной повторной сетевой попыткой отдельно браузером не проверялось. Подключение refetch подтверждено чтением текущего кода. Новый браузерный запуск не требовался.

## F2 — PASS: сохранение неопределённой попытки

`apps/web/src/features/booking/ui/BookingForm.tsx:17` подключает существующий useUnsavedChanges для pending || uncertain. Успешный результат приходит через setBookedId; effect сначала вызывает markClean(), затем onBooked(bookedId). Проверен useUnsavedChanges: markClean синхронно удаляет свою запись registry. `Booking.stories.js:44` предоставляет существующий UnsavedChangesRegistryProvider.

Прочитанная цепочка `features/booking/model/use-booking.ts:138` → `booking-actions.ts:63` сохраняет request в draft.attempt при потере ответа, повторно использует draft.attempt, не генерирует новый attemptId при таком повторе. confirmed снимает uncertain и вызывает onBooked; известный отказ также снимает uncertain.

`BookingForm.spec.ts:76` — одна браузерная регрессия реальной private booking page: abort первого ответа, попытка перехода, диалог защиты, «Остаться», повтор с полным равенством двух payload, терминальный отказ, затем свободный переход /account. Evidence: `frontend-guard-red-2.log` (описанный в frontend.md действительный RED), `frontend-guard-green.log` (1/1), главное итоговое `frontend-final-targeted.log` (1/1 после финального исправления effect). `frontend-booking-format-lint-2.log` и `check-final-2.log` — последующие успешные gates.

Граница: существующая браузерная регрессия завершает повтор outcome=rejected, а не confirmed. Освобождение защиты перед onBooked при confirmed принято по текущей цепочке исходников; отдельный браузерный PASS этой ветки не заявляется. Первоначальный frontend-guard-red.log содержит ошибку локатора harness и не считается продуктовым RED.

## F3 — PASS: дубликат восстановленной деятельности

`apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx:18` сначала добавляет актуальные options; скрытая сохранённая activity добавляется только при отсутствии её id в options. Следовательно, при восстановлении текущая запись каталога имеет приоритет, а состояние выбранности остаётся за profile.

`ActivitiesEditor.spec.tsx:6` проверяет один checkbox, сохранённый checked и отсутствие пометки скрытой записи. Evidence: `frontend-forms-activities-red.log` (два checkbox вместо одного), `frontend-forms-activities-green.log` (1/1 по frontend-forms.md), непосредственно прочитанный итоговый `frontend-final-targeted.log` (1/1). Исходник и тест соответствуют описанному исправлению.

Граница: SSR-рендер переходного состояния данных; отдельная реальная операция восстановления через backend в этой регрессии не выполняется.

## F4 — PASS: явная типографика Tweaks

`apps/web/src/app/PublicTweaks.module.css:7` ограничивает правило `.preview[data-tweak-type='custom'] #page-content :is(h1,h2,h3)` и задаёт weight/leading/tracking. ID повышает приоритет над базовым h2. `PublicTweaks.tsx:84` устанавливает custom только при settings.typography; `use-public-tweaks.ts:11` задаёт typography=false по умолчанию. Изменения селектора не применяются к нативной базе без эксперимента.

`PublicTweaks.spec.ts:94` проверяет actual computed styles настоящего h2 после явных изменений: weight=900, tracking=6px. Evidence: `tweaks-regression-red.log` (400/-0.6px), `frontend-final-targeted.log`, затем финальный `tweaks-repeat-copy-green.log` (эта регрессия PASS; весь файл 3/3). Нативная база здесь принята по области CSS-правила и текущему default; новый визуальный аудит не выполнялся.

## F5 — PASS: фокус ручного Copy

`apps/web/src/app/CopyTweaks.tsx:7` использует постоянный textarea ref и effect с зависимостью manual. Каждый явный неуспешный Copy создаёт свежий объект {config}, в том числе при идентичной строке. Обычный rerender settings не меняет manual и не перехватывает фокус.

`PublicTweaks.spec.ts:112` в одной регрессии проверяет первый Copy, повторный Copy того же JSON с полным выделением, затем ArrowLeft на brightness: значение=99 и фокус остаётся на slider. Evidence: `tweaks-repeat-copy-red.log` — повторный Copy был RED при двух других PASS; `tweaks-repeat-copy-green.log` — окончательные 3/3 PASS; `tweaks-repeat-copy-lint.log` и `check-final-2.log` — успешные gates. Ранний PASS до дополнения repeated Copy не используется как доказательство этого уточнённого случая.

## F6 — PASS: заголовки dialog в PageRail

`apps/web/src/app/PageRail.tsx:13` фильтрует `!element.closest('dialog')` до преобразования heading в кнопку. Фильтр одинаков для открытого и закрытого dialog и применяется при каждом MutationObserver read.

`PublicTweaks.spec.ts:153` использует настоящий Modal: два исходных пункта, открытие, изменение названия внутри modal, Escape, исходный список пунктов без добавления «Фото 2». Evidence: `tweaks-readonly-repro-2.log` фиксирует старое загрязнение и во время, и после modal; `tweaks-regression-red.log` — RED по лишнему пункту после закрытия; `frontend-final-targeted.log` и итоговый `tweaks-repeat-copy-green.log` — PASS.

Граница: автоматическое итоговое сравнение списка в регрессии производится после закрытия. Отсутствие заголовка во время открытого dialog дополнительно подтверждено безусловным фильтром текущего исходника; отдельный новый browser assertion не заявляется.

## T20 frontend — PASS: актуальный lint

Свежая адресная команда, выполненная в этой приёмке без cache flag:

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog publication-lint F=apps/web/src/features/booking/ui/InlineBooking.spec.tsx'
```

Результат: exit_code=0, `.cache/task-acceptance-0065/frontend-inline-lint.log`.

Противоречие разрешено по содержимому логов и хронологии:
- `.cache/airbnb-audit-v2-20261109/project-check.log`, mtime 10:34:39 UTC: require-await на calculate/confirm в строках18/19.
- Текущий `InlineBooking.spec.tsx`, mtime 10:40:30 UTC: обе заглушки имеют вид `() => Promise.resolve()`, async отсутствует.
- `.cache/technical-audit-20261109/frontend-booking-format-lint.log` сохраняет старые две ошибки; последующий `frontend-booking-format-lint-2.log` успешен.
- `.cache/technical-audit-20261109/check-final-2.log`, mtime 10:46:00 UTC: types + lint PASS.
- Свежий целевой lint: 12:01:59 UTC, PASS.

Времена выше — файловые mtime в UTC, а не обещание идентичности исторического снимка по хешу. Старый FAIL остаётся историческим фактом промежуточной версии; он не описывает текущий frontend-файл. API-часть T20 проверяет назначенный API-исполнитель. memory/status.md не изменялся.

## Свежая проверка сохранности и ограничения

- `sha256sum -c prog/.cache/task-acceptance-0065/frontend-owned-before.sha256`: все11 исходников/тестов/stories OK.
- `sha256sum -c prog/.cache/task-acceptance-0065/frontend-dependencies-before.sha256`: package.json, pnpm-lock.yaml, pnpm-workspace.yaml OK.
- `git -C prog diff --check -- <11 путей из манифеста ниже>`: exit0.
- Точные результаты, hostname/pwd, UTC-времена: `.cache/task-acceptance-0065/frontend-verification.log`.
- Ни один ранее успешный браузерный набор не запускался повторно; новые регрессии не создавались. Приняты текущие исходники и существующие RED/GREEN evidence0064, с указанными границами.
- Location editor reconnect остаётся limited / UNVERIFIED / STOP3: три прежние ошибки harness, продуктовый дефект не подтверждён. Источники: `.cache/technical-audit-20261109/frontend-forms.md` и frontend-forms-location-probe{,-2,-3}.log. Четвёртый запуск не выполнялся, счётчик не сбрасывался.
- Нет заявления приёмки deployed bundle, live API/DB сценариев, всех устройств либо полного accessibility-аудита.

## SHA256 принятых owned sources

Пути относительно prog; хеши текущего снимка приёмки0065. Во время этой приёмки они не менялись. Исторические логи0064 сами по себе не являются хеш-манифестом.

| Файл | SHA256 |
|---|---|
| apps/web/src/features/booking/ui/InlineBooking.tsx | a68ec9b4f0d4ef93caa269e08ecdaafae2d533d460787aaed934638e69e7eb11 |
| apps/web/src/features/booking/ui/InlineBooking.spec.tsx | 19946c69fdfcb6d7906dadab9478f5bf672003933aad4c71cdd3245672c7f62e |
| apps/web/src/features/booking/ui/BookingForm.tsx | dc702c0cb953678f35f00d9da881fb0335d042609c1542d2aece657c3d6334f4 |
| apps/web/src/features/booking/ui/BookingForm.spec.ts | d6f231345cc9a6d265ae0d58eb795a2504a91a02d37971829f50a18a54461f18 |
| apps/web/src/features/booking/ui/Booking.stories.js | 03605000e4a712a3525b084619227e0830e7f62608a28733378d247fecb7a8fa |
| apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx | 9144c232b4143033797fe8a9cf666d8ceaed89e5e354687a7fa104311110c478 |
| apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.spec.tsx | 81f16015813ca36e47d86776fc983579efe5d7312ef550f531baa59a424cdb29 |
| apps/web/src/app/PublicTweaks.module.css | 5cc096def69645384fc715d0ca024e83fefc6fc2ded07cea61586c32eb9a4b43 |
| apps/web/src/app/CopyTweaks.tsx | 70557816f9018f63b9b180c7dd8f2b9ef3ea5bb70702ed1112ca41e5413a75b4 |
| apps/web/src/app/PageRail.tsx | 7eceedc8c7b3a53c3ce48ae606e4656ef4a6a23cf20ccbd01710d170f3cf959b |
| apps/web/src/app/PublicTweaks.spec.ts | 602c75c8162fa64b205a6b7033542116d8c6ea959a281ecc0803fb7b7a0076bf |
