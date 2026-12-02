# Приёмка0065 — каталоги и инструментарий

Дата: 2026-11-09. Исполнитель: acceptance_platform; запрошены gpt-6-astra / ultra, независимая runtime-аттестация модели недоступна.

## Выполнение

- Лично проверены SSH host `taskstree-local`, hostname `vladimir-CompName`, cwd `/home/vladimir/Documents/TakeRoom`; приложение/Git — `prog`.
- Прочитаны актуальные home/root/prog AGENTS (включая раздел8), current status/project, план0065, задачи и релевантные правила. TakeRoom не использует Playbook; Superpowers не вызывались.
- Все проектные действия выполнены через прямой SSH, `shell=/bin/sh`, `login=false`. Runtime T21 — только Docker через Make.
- C1–C4/I1–I5: независимая приёмка уже выполненных исправлений0064, без повторного аудита, source edits, установок, повторных сборок, сетевого audit, рестартов, DB-операций или коммита.
- Новые source-правки — отдельно записанные и назначенные координатором T21 и T22. Прежние dirty/foreign edits сохранены; планы/tasks/status/AGENTS исполнитель не изменял.
- Старый reconnect diagnostic STOP3 не запускался и не сбрасывался.

Все пути далее относительно `prog`, если явно не указан префикс `prog/`. Старые свидетельства — `.cache/technical-audit-20261109/`; свежие — `.cache/task-acceptance-0065/`.

## Итог C1–C4

| Задача | Решение | Текущий исходник и реальный consumer | Проверенное свидетельство |
|---|---|---|---|
| C1 | PASS | `packages/contracts/src/location-search.ts`: holdingId/locationId/equipmentIds канонизируются до фильтрации. `apps/api/src/modules/operations/presentation/location-search.controller.ts` подключает именно LocationSearchQuery через ZodValidationPipe и передаёт результат в `application/search-locations.use-case.ts`; `application/location-search.service.ts` сравнивает уже нормализованные IDs. Контроллер зарегистрирован в operations.module.ts. | `apps/api/src/modules/operations/presentation/public-search-validation.spec.ts`: равенство uppercase/lowercase результата настоящего pipe. Старый `catalogs-red.log`: ожидаемое несовпадение; `catalogs-green.log`: PASS. HTTP socket заново не запускался; подключение к HTTP установлено текущим source trace. |
| C2 | PASS | `packages/contracts/src/practitioner-search.ts`: положительный local duration <=527040 минут, без округления; ISO даты, start/end-minute включая endMinute1440. `presentation/public-practitioner-search.controller.ts` валидирует Body до `application/search-public-practitioners.use-case.ts`, context.resolve и profiles.search; дорогое перечисление дней находится в `modules/practitioners/application/search.ts`. ZodValidationPipe возвращает HTTP400 VALIDATION_ERROR при неуспехе. | Второе поведение `public-search-validation.spec.ts`: >366 суток, zero и reverse отвергаются; ровно366 и эквивалентный endMinute1440 принимаются. Старые RED/GREEN выше. `memory/decisions/0062-public-search-input-limits.md` явно фиксирует новый технический предел и совместимость. Нагрузочный benchmark и огромный запрос не выполнялись. |
| C3 | PASS | `packages/contracts/src/rooms.ts`: lower-case transform выполняется до unique/conflict refinements. `presentation/location-rooms.controller.ts` использует CreateRoomRequest; `presentation/rooms.controller.ts` использует UpdateRoomRequest и SetRoomEquipmentRequest. `application/create-room-draft.service.ts`, `update-room.use-case.ts`, `set-room-equipment.use-case.ts`, `room-equipment.policy.ts` получают нормализованные IDs до catalog lookups; `modules/places/domain/room.entity.ts` удаляет/добавляет канонические строки. | `apps/api/src/modules/places/application/room-equipment-identifiers.spec.ts`: настоящий Room, удаление uppercase существующего ID, create uppercase и отказы mixed-case duplicates/conflict. Старый RED показывает оставшееся оборудование; общий `catalogs-green.log` PASS. |
| C4 | PASS | `packages/contracts/src/practitioners.ts`: activities add/remove и services upsert/remove нормализуются до unique/conflict проверок, response offering schema не преобразуется. Оба `presentation/practitioner-offerings.controller.ts` и `admin-practitioner-offerings.controller.ts` используют изменённые Body schemas. `practitioner-details.presenter.ts/serviceDelta` сохраняет serviceId; `application/update-practitioner-offerings.use-case.ts` передаёт канонический input на validate и facade; `modules/practitioners/domain/practitioner-profile.entity.ts` использует Set/Map. | `apps/api/src/modules/practitioners/application/offering-identifiers.spec.ts`: удаление activities/services из реального profile, uppercase add/upsert и mixed-case duplicates/conflicts. `practitioner-offering-identifiers-red.log`: оставшаяся activity; `catalogs-green.log`: PASS. |

Старый общий прогон C1–C4: `make -C prog test F="apps/api/src/modules/operations/presentation/public-search-validation.spec.ts apps/api/src/modules/places/application/room-equipment-identifiers.spec.ts apps/api/src/modules/practitioners/application/offering-identifiers.spec.ts"` — 4/4 PASS в3файлах. В этой приёмке его не повторяли: актуальные схемы, реальные consumers и assertions согласованы; подтверждённого пробела нет.

## Итог I1–I5

| Задача | Решение | Текущая реализация | Проверенное свидетельство и границы |
|---|---|---|---|
| I1 | PASS | `Makefile:178` demo-audit разрешает только точный `volume:<compose-project>_location-map-data:/app/data:true`; дополнительный mount изменил бы сравниваемую строку и вызвал отказ. Project берётся с API container label. Сохраняются non-root, отсутствие source/.env/dev deps/store и zero web mounts. `compose.demo.yaml` действительно объявляет location-map-data:/app/data. | Старые `infra-demo-audit-red.log` и `infra-demo-audit-green.log`: штатный runtime сначала отвергнут прежним zero-mount assertion, затем принят исправленным. Это доказательство тогдашних running images, не deployment актуального source; live runtime заново не проверялся. |
| I2 | PASS | `Makefile:72` выполняет COMPOSE config --quiet и COMPOSE_DEMO config --quiet; COMPOSE_DEMO включает compose.yaml+compose.demo.yaml. Обе команды не печатают вычисленную конфигурацию/секреты. | `infra-config-check.log` содержит обе успешные команды. Повторного config-check в0065 не потребовалось. |
| I3 | PASS | `vitest.config.ts`: API берёт собственную config с allowOnly:false; web явно наследует vite.config.ts+React и задаёт allowOnly:false; contracts extends:true наследует root false. `scripts/vitest-config.spec.mjs` проверяет реальные resolvedProjects по именам, а не порядок массива. API aliases/discovery сохранены в `apps/api/vitest.config.ts`. | `infra-vitest-config-2.log`: PASS regression, прежние web/contracts true подтверждены; root/include/exclude/API aliases/React plugin до/после равны. `infra-postinstall-2.log`: повторный config regression после согласованной установки PASS. Контрактных spec-файлов нет — проверялась конфигурация проекта, не несуществующие тесты. |
| I4 | PASS | `pnpm-workspace.yaml`, generated `pnpm-lock.yaml`: точечные overrides @esbuild-kit/core-utils3.3.2>esbuild0.25.0, glob13.0.6>14.0.2, minimatch10.2.6>11.0.1; glob14 native dependency minimatch11.0.5. В текущем lock соответствующие resolutions/snapshots содержат исправленные версии. minimumReleaseAge1440 и allowBuilds сохранены. `rules/versions.md` и ADR0063 описывают major crossings только у transitive tools. | `infra-install.log`: synchronized pnpm install up-to-date; `infra-dependency-audit-fixed.json`: все severity0. `infra-postinstall-2.log`: реальное выполнение TypeScript через legacy esbuild wrapper, drizzle-kit config check и regressions PASS. `infra-storybook-build.log`: реальный Storybook/docgen/Vite PASS; существующий chunk warning сохранён. Прочитан `infra.md` с описанием pnpm-generated lock и прежней координационной ошибки автоустановки. Генерация lock — историческое evidence, не повторена/независимо воспроизведена сейчас. Audit0 относится к сохранённому прогону2026-11-09, не к новой сетевой проверке. |
| I5 | PASS | `eslint.config.js`: единственное изменение против Git HEAD — добавленный `artifacts/` в globalIgnores, согласованный с `.gitignore`. Остальные правила и область обычных source/scripts не ослаблены. | `infra-eslint-scope.log`: artifacts ignored, router.tsx и scripts/vitest-config.spec.mjs не ignored. Свежий общий check координатора действительно обнаружил ошибки в research script — research не исключён. T21 исправляет обращения, не lint config. |

Прочитаны также `catalogs.md`, `infra.md`, `review.md` прежнего аудита. Их ограничения сохранены. Девять PASS означают приёмку перечисленных исправлений по текущему source и явно указанным историческим проверкам; они не означают полный новый HTTP/security/load/deployment аудит или побайтовую аттестацию каждой старой runtime-ревизии.

## T21 — отдельная корректирующая задача

- Реализация назначена после записи T21 в tasks.md; root воспроизвёл два no-undef в `research/takeroom-ideas-2026-11-09/build.mjs:82`, `.cache/task-acceptance-0065/check.log`.
- Исполнитель заменил только `document.documentElement.scrollWidth>innerWidth+1` на `globalThis.document.documentElement.scrollWidth>globalThis.innerWidth+1` в callback page.evaluate. Остальные строки не форматировались; генератор исследования/PDF не запускался.
- Собственная проверенная source-ревизия: SHA256 до `e1e9f827b6549b6552ad2bf36e2dcd008e58376aafe49b639a86ba52ee3b8932`, после `12534a2b21ac31dadab25650e0baafcb06fe456ee9b69e03f89ce3920194feb0`. SHA256 содержимого без строки82 до/после совпал: `d1e855704b77af6b6b4915ad45541ffa9a0aa76c18034ef84159ff1136d4aa18`.
- Свежий `make -C prog publication-lint F=research/takeroom-ideas-2026-11-09/build.mjs` — PASS/exit0; `t21-lint.log`.
- Свежий `make -C prog sh` с inline Node/Playwright — PASS/exit0; `t21-browser.log`. Точно то же выражение через page.evaluate на about:blank, viewport390×844: mobileOverflow=false, pageErrors0. Browser закрыт; исследовательские файлы не создавались/не перегенерировались.
- Координатор сообщил общий `make -C prog check` PASS; лог `check-final.log` прочитан, contracts/API/web typecheck и ESLint завершены успешно.
- После этих прогонов обнаружена сторонняя правка того же research script: mtime12:04:03UTC позже check-final12:03:23 и targeted lint12:03:26. Новая SHA256 `6d7adaeaaed84ffb1e091ad6990129ea199837f3cf0e289669281657f95610c0`; появились новые строки исследования, callback с globalThis сохранился и сдвинулся на строку88. Координатор немедленно уведомлён; чужие изменения сохранены. Решение по собственной правке/targeted callback: PASS. Привязка общего gate ко всей последующей research-ревизии: limited до сверки координатором; прежние PASS не переименованы в проверку новых байтов.

## SHA256 принятого scope

Снимок прочитан на local в2026-11-09 12:04UTC; пути от корня TakeRoom. Последний research hash фиксирует обнаруженный сторонний drift; hash собственной проверенной правки указан выше.

```text
777edc848d7e8d98e837f0a1e17e54d0dce0b3d626cec4018bfade1e243afc10  prog/packages/contracts/src/location-search.ts
0ca61d6eaf65e60b37abfa17e22b05b3b447ff04e1fb9d6f58f863a073122cd4  prog/packages/contracts/src/practitioner-search.ts
2583447ede574b3a58692e62e013c13fe66c873df64161b30a4e17487f1e030e  prog/packages/contracts/src/rooms.ts
10ab7cefea1d3f4f420e3702c7f7d783abd42be43206f2e076041f8d17863036  prog/packages/contracts/src/practitioners.ts
b06f33ea0b887f63451eaf610379a1e9453e1cc959a3cd262863feb03e523694  prog/apps/api/src/modules/operations/presentation/public-search-validation.spec.ts
5a300a48f1b3b291148db0694a4d655599f2ab3edc6ddfdd67a2b23b912dce39  prog/apps/api/src/modules/places/application/room-equipment-identifiers.spec.ts
52be72c4f8801f770ad4fc90d9aabad7d869ed9bdd6be46cfc8f2e65ea5e2b17  prog/apps/api/src/modules/practitioners/application/offering-identifiers.spec.ts
f4af2bde80e4c369b106fe252bacdafc923bc9408ceab995ba68b653fae8348b  prog/memory/decisions/0062-public-search-input-limits.md
4c07aa100978d08febe44ee2790e9522940fc2289fd2479919c8758552a5d632  prog/Makefile
493e4a48fcd4190559cd2c2d1293f800d8e218bc14be7bc4ecb45077bbc46b17  prog/vitest.config.ts
6863083bf2dd106bada160fce548c4b88d105b42da6a4a5ad140639c3afa6edb  prog/scripts/vitest-config.spec.mjs
e51f479230389068c86406182e6988fe75ba10af5a4af80719457c49f93acd6a  prog/pnpm-workspace.yaml
5f692786b321cdb43494e9f87e484ff5351b16b5d8f52ba17609257d8eb39b4c  prog/pnpm-lock.yaml
a0b3209a33a7eb2209d989a6909e4a807648342f346aed805429c05d3fe9cb86  prog/rules/versions.md
1901c84064706ec2c9fc4164f0e63180c175c153d663fb2959ee77402ba3c8c1  prog/memory/decisions/0063-tooling-security-overrides.md
b5e3d5f291fb85ef18cdefd2f175e41ffe80f2458889a97532fbabbf6a31bd89  prog/eslint.config.js
6d7adaeaaed84ffb1e091ad6990129ea199837f3cf0e289669281657f95610c0  prog/research/takeroom-ideas-2026-11-09/build.mjs
```

## Остаток

Подтверждённых неисправленных пробелов C1–C4/I1–I5 нет. Новых source-задач для этих девяти пунктов не потребовалось. Общую приёмку0065 и последствия конкурентной research-правки завершает координатор. Исторические STOP3/ограничения вне этого scope сохранены.

## Дополнение: согласованная проверка после внешнего изменения

По назначению координатора выполнен ровно один новый targeted ESLint текущего research/build.mjs с SHA256 до/после; причина повтора — обнаруженный external drift. Лог: `.cache/task-acceptance-0065/t21-post-drift-lint.log`.

- SHA256 до/после совпал: `6d7adaeaaed84ffb1e091ad6990129ea199837f3cf0e289669281657f95610c0`.
- `make -C prog publication-lint F=research/takeroom-ideas-2026-11-09/build.mjs` — FAIL: единственная ошибка `27:7 sourceLink is assigned a value but never used (@typescript-eslint/no-unused-vars)`.
- Ошибки document/innerWidth не вернулись; собственная T21-правка принята со своими lint/Chromium PASS. Новый sourceLink defect относится к последующей чужой research-правке и не входит в T21. Исполнитель его не исправлял и сообщил координатору до любых изменений.
- Девять решений C1–C4/I1–I5 остаются PASS. Общий check-final PASS относится к ревизии до external drift; текущая research-ревизия имеет воспроизведённый lint blocker. Итог всего текущего рабочего дерева PASS не заявляется.
- Последующее исправление требует отдельного written corrective scope/назначения либо работы concurrent research автора. Счётчик этой новой проверки: один FAIL; старые STOP3 не затронуты.

## T22 — удаление чистого неиспользуемого helper: PASS

- Задача записана координатором до назначения/исполнения; при возобновлении лично перепроверены hostname/cwd и актуальные home/root/prog AGENTS, прочитана T22.
- Перед правкой повторный поиск sourceLink в текущем build.mjs нашёл только одно объявление строки27; инициализатор — стрелочная функция без вызова и побочных эффектов. Прямо перед записью SHA256 совпал с прочитанным `6d7adaeaaed84ffb1e091ad6990129ea199837f3cf0e289669281657f95610c0`.
- Удалена только эта строка. Итоговая SHA256 `cad011b5ac1982935b791caadf6eab1241bca389f43da7ba68eb1f5c99e2a1f4` точно совпала с заранее рассчитанной SHA исходного файла без строки27: остальные байты сохранены. Callback с globalThis из T21, новые материалы/навигация другого автора сохранены. `t22-source-change.log`.
- `make -C prog publication-lint F=research/takeroom-ideas-2026-11-09/build.mjs` — PASS.
- `make -C prog sh` с `node --check research/takeroom-ideas-2026-11-09/build.mjs` — PASS.
- Обе команды завершились exit0, hash до/после всего прогона одинаковый cad011b5…; `.cache/task-acceptance-0065/t22-checks.log`. Генератор/PDF не исполнялись, новых тест-файлов нет.
- Координатор сообщил свежий общий `make -C prog check` после T22 — PASS: `.cache/task-acceptance-0065/check-final-2.log`. Этот результат относится к исправленной после drift ревизии; предыдущие check и post-drift FAIL выше остаются историей.

Финальное решение исполнителя: C1–C4/I1–I5, собственная T21 и корректирующая T22 приняты. Подтверждённых незакрытых блокеров назначенного scope нет. Старые STOP3/ограничения прежних аудитов сохранены; общий реестр/план закрывает координатор.
