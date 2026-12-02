# 0033. М32 — сокращение обслуживания брони

- Status: Done — полный М32 принят по проверкам; Scope/API согласованы владельцем «ok».
- Created: 2026-11-02.
- Authority: проверить Goal/Scope/Constraints/Done when и выполнить полный М32 при отсутствии вопросов.
- Dependencies: М29a, М27 Done; детали М30 доступны; список/отмена М31 Done (подтверждено текущим plan0032-m31 и status).
- Execution: taskstree-local → vladimir-CompName; /home/vladimir/Documents/TakeRoom; Git/app root prog/.
- Mode: autonomous=true для S01–S04 полного М32; все этапы выполнены.

## Проверка описания
Roadmap0002 задаёт цель backend/UI и A18–A20, но не отдельные Scope/Constraints.
До этой проверки исполняемого плана М32 не было. workflow §1 требует уточнить недостающие части;
§8 запрещает угадывать API/security behavior. ADR0012 уже задаёт общий lock,
owner shortening и decisionAt; SRV-01 задаёт бизнес-границы.

## Goal
Хозяин сокращает обслуживание конкретной брони на шаг15 минут либо до нуля,
пока текущее обслуживание ещё не завершилось; UI показывает актуальную длительность,
общая доступность сразу учитывает изменение, цена и интервал аренды сохраняются.

## Scope (согласован)
Пути относительно prog/:
- apps/api/src/modules/rentals/: правило shortening, facade и запись servicingMinutes.
- apps/api/src/modules/operations/: private endpoint, авторизация и координация lock.
- packages/contracts/src/: типизированный запрос/ответ сокращения.
- apps/web/src/features/booking/, features/manage-bookings/, pages/booking-details/:
  форма в существующих деталях, доступ через список броней М31.
- scripts/, Makefile: адресная API/DB/browser/Storybook приёмка.
- memory/decisions/, этот план, memory/status.md, plans/0025-task-descriptions-index.md,
  plans/0002-development-plan.md, plans/0002-development-map.html: решения и фактический статус.
- .cache/m32/: артефакты только на local.
Новые schema/migrations предварительно не нужны: servicingMinutes уже хранится отдельно.
Если обнаружится необходимость изменения модели, сначала уточнить.

## API и доступ (согласованы)
POST /api/v1/bookings/:id/servicing с {servicingMinutes: integer >=0, кратно15}.
Ответ — актуальные bookingId/servicingMinutes/servicingEnd.
Доступ хозяину своей комнаты и admin по ACC-02; мастер только читает.
Session/origin guards, no-store; чужая/отсутствующая бронь одинаковый404.
Под общим lock повторно проверить доступ, перечитать бронь, определить decisionAt.
Только строгое уменьшение текущей длительности; увеличение и равное значение отклоняются.
Только неотменённая бронь и decisionAt < booking.end + current servicingMinutes.
После сетевой ошибки перечитать details; не выполнять автоматическую повторную мутацию.
Исторические terms/snapshots/price/interval и confirmation receipt не менять.
Форма в details доступна owner/admin, для остальных и завершённого обслуживания read-only.
HTTP/security контракт принят владельцем; ADR0043.

## Constraints
- Только direct SSH/local, shell=/bin/sh login=false; приложение и проверки Docker/Make.
- Сохранить чужие pending changes, включая текущую работу М31; согласовать места пересечения.
- Без новых dependencies/config, самостоятельного lifecycle обслуживания, оплаты, календаря М42.
- Без commit/push, demo reset/deploy, изменения default servicing и чужих броней.
- Общая availability учитывает остальные брони/blocks/часовые ограничения после освобождения.
- Мастер свободен сразу после rental end; servicing не входит в цену.
- Завершённое обслуживание неизменно; при shortening текущего обслуживания до уже прошедшего
  нового конца не сдвигать rental end и не округлять новое значение.

## Done when
- make check PASS (из prog/, через SSH/Docker).
- Адресная real DB/API проверка: future/in-progress shortening, zero, boundary before/equal/after
  current end, некратные/отрицательные/равные/увеличенные значения, cancelled, доступ ролей,
  чужие ID, origin/session, concurrent shorten/confirm и отсутствие stale overwrite.
- A18–A20: default change сохраняет старые значения, цена/interval/terms неизменны,
  availability освобождается лишь с учётом остальных блокировок, мастер не занят servicing.
- Browser: owner/admin открывают существующую бронь без ввода UUID, сокращают/обнуляют,
  видят новое состояние; practitioner не получает mutation; ошибки не показывают ложный успех.
- Storybook состояний формы; owned test fixtures cleanup; доказательства в .cache/m32/.
- Обновлены roadmap/index/dashboard и memory; Done только после всех проверок.

## Milestones
### S01 — согласование и точная подготовка
Согласовать Scope/API, зафиксировать ADR и точные файлы/Make-команды приёмки.
М31 Done; перед реализацией проверить пересечения редактируемых файлов.
Done when: нет открытых решений по API/доступу и перечислены исполняемые проверки.
### S02 — backend
Contracts, domain/persistence, lock и endpoint; целевая real DB/API приёмка.
Done when: серверные сценарии выше PASS.
### S03 — UI
Форма в booking details, обновление queries, сетевые ошибки, Storybook/browser.
Done when: пользовательские сценарии выше PASS.
### S04 — полная приёмка
make check, A18–A20, cleanup, scoped review, фактический dashboard и memory.
Done when: все gates PASS, результаты сохранены.

## Progress
- [x] S01 — Scope/API приняты; ADR0043, точные исходники и команды ниже.
- [x] S02 — real API/DB/lock cases PASS.
- [x] S03 — browser6/JS0, Storybook6/JS0, screenshots reviewed PASS.
- [x] S04 — check, scoped review/hash24, live dashboard4/4, memory PASS.

## Discoveries
- 2026-11-02: hostname/pwd проверены; Git находится в prog/, не в корне TakeRoom.
- 2026-11-02: servicingMinutes существует; М30 details и текущие М31 list/cancellation уже в рабочем дереве.
- 2026-11-02: рабочее дерево содержит многочисленные чужие изменения; продуктовый код в этой сессии не менялся.

- 2026-11-02: владелец сообщил о готовности М31; plan0032-m31 и status подтверждают Done, все S01–S07 закрыты. Зависимость снята; согласование предложенного Scope/API М32 ещё не получено.

- 2026-11-02: Scope/API приняты ответом владельца «ok». Реализация S01–S04 разрешена целиком. Модель данных сохраняется, миграции не нужны.

## Implementation files and commands
Source list: .cache/m32/source-files.json (точные файлы М32; общие файлы содержат сохранённые чужие изменения).
ADR0043. Новые scripts/booking-servicing-{probe,cases,concurrency,browser,browser-cases,storybook,dashboard}.mjs.
Все команды: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog <target>'.
- check
- booking-servicing-probe (build/API/real DB/browser/cleanup)
- booking-servicing-storybook (build/6 states/JS errors)
- booking-servicing-dashboard url=http://192.168.56.102:21380
- booking-servicing-format F=<только файлы М32>

- Check attempt1: typecheck PASS, lint2 ошибок только новых scripts (document global/unused destructure); исправлены.
- Probe attempt1: первые8 API cases PASS; case9 остановлен некорректной owned fixture start>end. Исправлен перенос обоих концов, не требования продукта. Добавлены post-lock cancellation/auth checks.

- Final check attempt2 PASS. Probe attempt2 API/browser/cleanup20/20 PASS: .cache/m32/27c6711e-4c9d-4d9e-9895-724289b111a5/results.json.
- Storybook6 + JS0 PASS: .cache/m32/storybook/results.json. Reviewed Future story and owner-future/stale-refusal desktop screenshots: spacing/readability/forms/errors PASS.
- Scoped review: only servicingMinutes/updatedAt mutate; auth and read under lock; four controller dependencies; private contracts; no migrations/deps/demo changes. Existing M30/M31 implementation retained.
- Existing tool warnings: pg client.query deprecation in shared fixture; Storybook bundle >500kB. Not changed in М32.

## Outcome
М32 Done. Goal/Scope/Constraints/Done when соблюдены, S01–S04 закрыты.
Final make check PASS; API/browser/cleanup20/20, Storybook6/JS0, live dashboard21380 4/4 PASS.
Scoped git diff --check PASS; hashes всех24 source/Makefile совпали после приёмки.
Evidence .cache/m32/acceptance-summary.json и source-hashes.json.
Без новых migrations/dependencies, demo/main DB/commit/push; чужие pending сохранены.
Открытых вопросов/блокеров нет.

## Publication request — 2026-11-02
Владелец поручил diff/check/commit/GitHub. Повторный working make check PASS,
live dashboard21380 4/4 PASS, scoped diff --check PASS.
HEAD/origin main3bc0101 не содержит М30/М31 (booking-details/cancellation contracts,
Get/List/Cancel usecases, booking feature/details и другие зависимости).
Общие файлы М32 содержат ещё неопубликованные М30/М31; Makefile/contracts index
также содержат чужие media/перестановки, которые нельзя добавлять целиком.
Commit/push пока не выполнены, index не менялся. Предложение: согласовать
последовательную публикацию готовых М30, М31, М32 отдельными проверенными коммитами;
альтернатива — дождаться отдельных публикаций М30/М31 и опубликовать только М32.
Artifacts: .cache/m32/publication/dependency-review.json и candidate-with-dependencies.diff.

- Publication probe attempt1: серверные кейсы PASS; browser pending assertion гонялся с React render. Исправлен только runner: ожидать :disabled перед assert/разблокировкой route. API/UI исходники не менялись.

## Publication acceptance — 2026-11-02
Владелец принял последовательную публикацию М30→М31→М32.
М30 commit729f3e8: exact-tree check/API-browser19/Storybook4+JS0 PASS.
М31 commitfa5a184: exact-tree check/API-browser-upgrade20/Storybook3+JS0 PASS.
М32 publication probe attempt2: exact-tree check/API-browser20/Storybook6+JS0 PASS;
scoped diff30, три publication dashboards и live21380 PASS. Cleanup PASS.
Решение о зависимостях закрыто. Canonical М31 generated0016 от published0015,
рабочий migration/media overlay сохранён. М32 API/UI не изменялись при публикации;
pending browser assertion теперь ожидает :disabled вместо race с React.
Evidence .cache/m32/publication/. Готово к commit/push.

## GitHub publication confirmed — 2026-11-02
М30 729f3e8; М31 fa5a184; М32 9b2315c в origin/main, remote SHA подтверждён. Working/exact-tree check и адресная приёмка PASS. Схема/память синхронизированы; исходное поручение полностью выполнено. Evidence .cache/m32/publication/publication-summary.json.
