# 0030. М33 — ручные блокировки комнаты

- Status: Done — полный М33, включая зависимую приёмку М29, завершён 2026-11-02.
- Owner: владелец проекта.
- Created: 2026-11-02.
- Authority: проверить описание по prog и выполнить весь М33, если нет вопросов.
- Execution: taskstree-local / vladimir-CompName, /home/vladimir/Documents/TakeRoom; Git/app root: prog.
- Dependencies: М20/М28 Done; ADR0011/0012/0024/0038 приняты.
- После решения вопросов полный согласованный S01–S04 выполняется автономно по текущему поручению.

## Проверка описания
Roadmap0002 содержит Goal, зависимости и A24/A25, но отдельные Scope и Constraints отсутствуют.
Отдельной постановки М33 до этой проверки не было. workflow §1 требует уточнения недостающих разделов;
§8 запрещает угадывать модель данных/public API. Этот документ — предложение, не утверждение реализации.
Общий write-lock уже определён ADR0012; AvailabilityFacts из М28 пока не имеет production adapter.
М29 booking persistence/confirmation ещё не завершён: реальную гонку confirmation/manual block нельзя
выдать за проверенную на фиктивной брони. Это отдельный вопрос границы приёмки.

## Goal
Владелец управляет независимыми ручными блокировками одной своей комнаты через private API:
создаёт будущий интервал с внутренним комментарием, читает историю, меняет комментарий и снимает
не завершившуюся блокировку. Блокировки препятствуют новым броням, не меняя существующие.

## Scope
Пути относительно prog; точные новые имена уточняются в S01 в этих границах:
- apps/api/src/modules/rentals/domain/manual-block.ts и manual-block.spec.ts — правила и targeted tests.
- apps/api/src/modules/rentals/application/ — port/repository, facade methods для manual blocks.
- apps/api/src/modules/rentals/infrastructure/persistence/ — таблица, mapper, repository.
- apps/api/src/modules/rentals/rentals.module.ts и index.ts — регистрация и exports.
- apps/api/src/modules/operations/application/ и presentation/ — private CRUD orchestration, auth.
- apps/api/src/modules/operations/operations.module.ts — DI.
- packages/contracts/src/manual-blocks.ts и index.ts — request/response/error contracts.
- apps/api/drizzle/ — только сгенерированная новая миграция и metadata; существующую цепочку не переписывать.
- scripts/manual-blocks-*.mjs, Makefile — Docker acceptance API/storage/concurrency targets.
- memory/decisions/ — ADR после принятия предложений, без перезаписи занятых номеров.
- этот план, memory/status.md, plans/0025-task-descriptions-index.md,
  plans/0002-development-plan.md и plans/0002-development-map.html — статус и evidence.
- .cache/m33/ — все артефакты проверок только на local внутри проекта.

## Constraints
- Только прямой SSH, shell=/bin/sh, login=false; приложение и проверки через Docker/Make.
- Существующие чужие изменения, media и pending migrations сохраняются. Без demo reset/deploy, commit/push.
- Никаких новых dependencies, config flags, публичного доступа к комментариям.
- Rentals владеет данными; Operations координирует через фасады без cross-schema joins/FK.
- Все mutations используют существующий BusinessUnitOfWork/WriteContext и lock ADR0012.
  Время и актуальные разрешения проверяются после lock.
- BLK01/02: location-local 15-minute grid; start >= server now; end > start; interval immutable.
  Нет ограничений working hours, horizon, rental min/max; midnight допустим.
- Изменение комментария/снятие допустимо до end, включая начавшийся блок; при now >= end запрещено.
- Блоки могут пересекаться друг с другом и бронями; удаление одного не меняет другие.
- Calendar UI относится к М42; не начинать М29/М42 без решения владельца.
- Не объявлять полную booking integration/race приёмку без реального confirmation path.

## Предложение модели/API для согласования
- rentals.manual_blocks: UUID id, roomId, start/end timestamptz, comment, removedAt nullable,
  createdAt/updatedAt. Снятие логическое, история сохраняется; occupancy исключает removedAt.
- Комментарий обязательный после trim, 1–2000 символов. Это предлагаемый лимит, не требование брифа.
- Private owner/admin GET/POST /api/v1/rooms/:roomId/manual-blocks;
  PATCH/DELETE /api/v1/rooms/:roomId/manual-blocks/:blockId.
  PATCH принимает только comment; GET — paginated history, POST — start/end/comment.
  Ответ включает id/roomId/start/end/comment/removedAt/createdAt/updatedAt.
- Owner только своя иерархия; admin по существующим account policies.
  Мастеру/гостю эти endpoints и комментарии недоступны. Проверки ownership/account повторяются под lock.
- Существующий availability evaluator получает активные интервалы через rentals facade в общем context.
  Не создавать allow-all facts adapter и фиктивный booking endpoint.

## Done when
- make check PASS.
- make test F=apps/api/src/modules/rentals/domain/manual-block.spec.ts PASS.
- Предлагаемый make manual-blocks-acceptance PASS (target создаётся в S03 после принятия scope).
- API/storage: owner/admin/foreign owner/practitioner/guest permissions; validation/grid/zone;
  midnight/outside hours/beyond horizon; overlaps; immutable interval;
  start/end server boundaries; comment edit/removal including in-progress; ended read-only/history.
- Persistent active intervals передаются evaluator М28; снятие одного из перекрывающихся блоков
  не открывает время другого. Comments не выходят за private owner/admin boundary.
- Generated migration, restart/recreation, rollback и конкурентные mutations проходят;
  owned data очищены, существующие данные/демо сохранены.
- A24 preservation existing booking и настоящая confirmation/block race проверяются на реальной
  реализации М29; до неё явно отмечены как зависимая приёмка, а не PASS.
- План/roadmap/index/dashboard отражают фактический статус; Done только после всех принятых критериев.

## Milestones
### S01. Contract/model readiness
Принять или скорректировать модель/API и границу М29; записать ADR и точный список файлов/DTO.
Done when: ответы владельца отражены здесь, нет открытых архитектурных вопросов.
### S02. Domain и persistence
Domain rules, contracts, repository/facade, generated migration. Делить реализацию на группы ≤10 файлов.
Done when: targeted manual-block.spec.ts PASS, generated SQL reviewed.
### S03. Private operations и интеграционная приёмка
Private API, lock/auth, history/occupancy, owned API/storage probes через Docker/Make.
Done when: make manual-blocks-acceptance PASS; доказательства в .cache/m33/.
### S04. Полная приёмка и память
make check, согласованные реальные concurrency scenarios; обновить документы и dashboard.
Done when: все Done when выше выполнены; незавершённую М29 зависимость не скрывать.

## Progress
- [x] S01 — модель/API и зависимая приёмка М29 приняты владельцем.
- [x] S02 — domain/contracts/persistence, targeted31/31 PASS, generated0014 reviewed.
- [x] S03 — private API и24/24 owned acceptance PASS.
- [x] S04 — общий make check, standalone24 и real booking9 PASS; зависимость М29 закрыта.

## Questions / readiness gate — closed by owner
1. Принять предложенные model/private API/soft removal/comment limit?
2. Рекомендуется реализовать полный самостоятельный backend/contracts М33 сейчас, а реальную
   confirmation race/A24 preservation оставить явно зависимой приёмкой после М29, без статуса
   полного Done до её прохождения. Альтернатива — сначала отдельно поручить М29.
   Не заменять реальную проверку тестовой имитацией.

## Surprises & discoveries
- 2026-11-02: rg на local отсутствует; использован grep. Git root — prog, не контейнерный каталог TakeRoom.
- 2026-11-02: имеются чужие незакоммиченные изменения, включая migration metadata; они не изменялись.

## Outcome
Полный М33 завершён. Private API/history/occupancy и критерии A24/A25 проверены;
реальная гонка confirmation/block, post-lock reread и неизменность всех полей существующей брони
при создании/редактировании/снятии блоков PASS. Открытых вопросов и зависимых gates нет.

## Accepted readiness gate — 2026-11-02
Владелец принял оба предложения. Реализовать S02–S04 автономно, не ждать отдельного запуска.
М33 не объявлять полностью Done до реальных booking/race проверок М29.
Фасад ManualBlocksFacade экспортируется через rentals index отдельно от settings/schedules facade.

## Acceptance evidence — 2026-11-02
- make test F=apps/api/src/modules/rentals/domain/manual-block.spec.ts:31/31 PASS.
- make manual-blocks-acceptance:24/24 PASS; .cache/m33/9cefa90b-a84e-4443-a378-d1d39a5bd874/results.json.
- API/permissions/grid/submillisecond rejection/history/immutable interval/overlaps/admin policies PASS.
- M28 evaluator с persistent active intervals, rollback, shared write-lock, concurrent edit/remove,
  read/closed context rejection, zone change, upgrade/reconnect/application recreation и owned cleanup PASS.
- Первый общий check: незавершённый М29 contract/type; повторный: typecheck PASS, 5 чужих lint errors
  booking-participants.service.ts/default-rentals.facade.ts. Эти файлы не исправлялись в М33.
- Первоначальный probe выявил ошибку фикстуры: defaultServicingMinutes=0 запрещён существующим RentalTerms.
  Исправлен на согласованный null (без обслуживания); ожидаемый MANUALLY_BLOCKED сохранён,24/24 PASS.
- Первоначальная генерация захватила параллельные booking/attempt tables. Не применялась;
  только собственные generated0014/meta/journal entry регенерированы с scoped schema.
  SQL вручную не редактировался, чужая цепочка сохранена; М29 затем создала отдельную0015.
- Вход с дробными долями точнее миллисекунд отклоняется до Date.parse: молчаливого округления нет.
- М29 параллельно подключила ManualBlocksFacade.activeIntervals в BookingAvailabilityFacts.
  Это не заменяет real confirmation/block race и A24 preservation acceptance.
- Demo/main DB не мигрировались и не перезапускались. Commit/push не выполнялись.

## Exact implementation files
- apps/api/src/modules/rentals/domain/manual-block.ts
- apps/api/src/modules/rentals/domain/manual-block.repository.ts
- apps/api/src/modules/rentals/application/manual-blocks.facade.ts
- apps/api/src/modules/rentals/application/default-manual-blocks.facade.ts
- apps/api/src/modules/rentals/infrastructure/persistence/manual-block.table.ts
- apps/api/src/modules/rentals/infrastructure/persistence/manual-block.mapper.ts
- apps/api/src/modules/rentals/infrastructure/persistence/drizzle-manual-block.repository.ts
- packages/contracts/src/manual-blocks.ts
- apps/api/src/modules/operations/application/create-manual-block.use-case.ts
- apps/api/src/modules/operations/application/list-manual-blocks.use-case.ts
- apps/api/src/modules/operations/application/change-manual-block-comment.use-case.ts
- apps/api/src/modules/operations/application/remove-manual-block.use-case.ts
- apps/api/src/modules/operations/presentation/manual-blocks.controller.ts
- apps/api/src/modules/rentals/domain/manual-block.spec.ts
- apps/api/src/modules/rentals/index.ts
- apps/api/src/modules/rentals/rentals.module.ts
- apps/api/src/modules/operations/operations.module.ts
- packages/contracts/src/index.ts
- scripts/manual-blocks-api-cases.mjs
- scripts/manual-blocks-storage-cases.mjs
- scripts/manual-blocks-probe.mjs
- scripts/manual-blocks-upgrade.mjs
- scripts/manual-blocks-dashboard.mjs
- apps/api/drizzle/0014_m33_manual_blocks.sql
- apps/api/drizzle/meta/0014_snapshot.json
- Makefile — manual-blocks-acceptance/dashboard targets.
- apps/api/drizzle/meta/_journal.json — generated append0014 only; параллельная0015 принадлежит М29.

## Final standalone acceptance — 2026-11-02
- Общий make check PASS (exit0): .cache/m33/check.log. Параллельные ошибки М29 устранены её реализацией.
- make manual-blocks-dashboard url=http://192.168.56.102:21380/:4/4 PASS, exact HTTP/HTML,
  SVG partial/aria/details, counters/hash, JS0. Evidence .cache/m33/dashboard.log.
- git -C prog diff --check PASS. Scope source hashes: .cache/m33/source-sha256.json.
- Summary: .cache/m33/acceptance-summary.json.
- Полностью выполнен согласованный самостоятельный объём М33; нет открытых вопросов.
  Остался именно принятый владельцем dependency gate: реальная confirmation/block race и preservation
  существующих броней после готовности М29. Полный Done не заявлен.

## GitHub publication preparation — 2026-11-02
По поручению владельца выполнен scoped diff review. Публикуется только М33 поверх текущего main;
чужие media/М29/М36 изменения не включаются. Миграция заново сгенерирована от опубликованной0012:
canonical0013_m33_manual_blocks добавляет только manual_blocks, прежние таблицы неизменны.
Локальная pending цепочка0014/0015 сохранена; перед отдельной публикацией М29 её нужно регенерировать
от canonical0013, не публиковать повторное создание manual_blocks.
Проверки выполняются и для рабочего дерева, и для точного состава будущего коммита на local/Docker.
Fresh-tree upgrade harness исправлен: создаёт родительский .cache/m09-probe до новой owned DB.
Evidence .cache/m33/publication/; статус dashboard остаётся partial до согласованной реальной М29 приёмки.

## Published — 2026-11-02
Standalone М33 опубликован: 24e9e088797971c268bdc15f40e05a615ab6b8cf, remote main SHA подтверждён.
Scoped33 files, working/exact-tree check, unit31/API-storage24/live dashboard4 PASS.
Canonical0013 продолжает published0012. Полный Done остаётся за принятым М29 integration gate.

## S04 closure resumed — 2026-11-02
М29 Done подтверждён plan0031/acceptance-summary и real adapter. Выполнить оставшийся gate через scripts/manual-blocks-booking-probe.mjs и make manual-blocks-booking-acceptance; переиспользовать bookingFixture/blockCases без изменения М29. Проверить все поля брони после lifecycle блока, overlap/removal и post-lock facts. После PASS обновить dashboard/status/plan/index, make check.

## Final closure after М29 — 2026-11-02
- М29 готова: plan0031-m29 и .cache/m29/acceptance-summary.json. Её implementation hashes совпадают;
  отличается только Makefile из-за добавления нашей приёмочной цели.
- make manual-blocks-booking-acceptance:9/9 PASS, включая 5 existing real М29 checks,
  полную неизменность booking row после block lifecycle, overlap removal и ожидающий lock confirmation.
  Evidence .cache/m33/closure/f8807dcc-bdea-4b92-8f3f-59930d666104/results.json.
- make manual-blocks-acceptance:24/24 PASS на актуальном общем дереве.
  Evidence .cache/m33/6643f3bf-6a83-47d9-990c-f18cff506a28/results.json.
- make check PASS; git diff --check PASS. Owned DB cleanup подтверждён обеими приёмками.
- Новые файлы/правки: scripts/manual-blocks-booking-probe.mjs, Makefile target,
  scripts/manual-blocks-dashboard.mjs и ранее согласованные plan/status/roadmap/index/dashboard.
- Продуктовый код, зависимости и миграции не менялись; main/demo DB не мигрировались.
- М33 Done относится к backend/contracts. Calendar UI по-прежнему М42, не незавершённая часть М33.
- В логах существующей М29 fixture есть неблокирующий pg deprecation warning;
  проверки завершены PASS, чужой код ради предупреждения не менялся.

- Live dashboard21380 final:4/4 PASS (exact HTML, М33 Done/SVG/aria/details, counters/hash, JS0).
- memory/status.md обновлён; .cache/m33/closure/acceptance-summary.json содержит финальные результаты.

## Closure publication verification — 2026-11-02
Публикация финального закрытия разрешена владельцем. Scoped8-file diff reviewed; working/exact-tree make check и real booking9 PASS; live dashboard4 PASS. М29 опубликована до этой проверки. Evidence .cache/m33/closure-publication/. Весь М33 Done, открытых gates нет.
