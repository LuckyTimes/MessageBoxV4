# MB4-103 · Доказательства и передача MB4-098

**DONE в пределах подготовки A по [решению владельца](../../memory/plans/0067-messagebox-v4/execution-run/admissions/owner-front-code-20261212.json).** [Матрица A1](provider-live-matrix.md) · [закрытый допуск](provider-live-authorization.md) · [сценарии G01–G06](../../apps/api/test/live/provider-live.spec.ts). Статус всей текущей разработки не подтверждает работоспособность продукта. Новых тестов, запусков приложения, стендов, обращений к каналам и внешней передачи данных нет. Внешний допуск `blocked_external`, фактическое исполнение A и B `NOT_RUN`. Для выпуска и переключения действует **NO_GO**.

## Исходные версии

12 декабря 2026 года, local `vladimir-CompName`, корень `/home/vladimir/Documents/MessageBoxV4+`. Основа prog `650b7b3c1634d75040f141d16178dd0c9e25e6ac`. Исходное поведение V3 по аудиту `c5148946340d06c9549ea3a539daab723c88fad5`. Общий HEAD недостаточен для совпадения сборок. Исторические результаты относятся к манифестам своих профилей. Для нового запуска нужны точные исходники, образы и все доказательства одной версии.

[Полный индекс входов и SHA-256](../../.cache/messagebox-v4/MB4-103/inputs.json) содержит действующую выдачу, 56 файлов, включая девять поставок MB4-089/096/097 и три файла MB4-057. Сверены SHA выдачи и пяти входов [допуска](../../memory/plans/0067-messagebox-v4/execution-run/admissions/MB4-103-accepted-inputs-20261212.json). Ранние хеши карточки в записях владельца и priorTask относятся к предыдущим редакциям. Приоритет у выданной версии с ограничением запусков.

| ID | Источник в проекте | SHA-256 |
| --- | --- | --- |
| MB4-103 | [MB4-103-accepted-inputs-20261212.json](../../memory/plans/0067-messagebox-v4/execution-run/admissions/MB4-103-accepted-inputs-20261212.json) | `684a00a9ef7adf8909a298f4fd6abe50128ac4e779660e8e6b91ff9d317f26c9` |
| MB4-089 | [MB4-089-orca-20261212-fb266f5c7876.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-089-orca-20261212-fb266f5c7876.json) | `fb266f5c7876828981d6d69891bf0b2ce0fac8e1393a9696fc1d0f363086f5cb` |
| MB4-096 | [MB4-096-orca-20261212-a2309ccff1e3.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-096-orca-20261212-a2309ccff1e3.json) | `a2309ccff1e3f0e45f5f5d94a3d4dc3e90c5b78f183fd7837d6c5d8eda9e5b94` |
| MB4-097 | [MB4-097-orca-20261212-2266771118e7.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-097-orca-20261212-2266771118e7.json) | `2266771118e73b3333618404aa93fb66aef61f4b680ba0790598c098d9d752ff` |
| MB4-057 | [MB4-057-orca-20261212-85dc75067e47.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-057-orca-20261212-85dc75067e47.json) | `85dc75067e47848656c6dbaaa4ceeff402929e2949f94b65cccda3344cc0b4a2` |
| MB4-046 | [MB4-046-orca-20261212-12d6c084937a.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-046-orca-20261212-12d6c084937a.json) | `12d6c084937ae4f0e55ba93ded529567861af290d7fda708d2f40eea9f882212` |
| MB4-064 | [MB4-064-orca-20261212-50ba2f39073a.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-064-orca-20261212-50ba2f39073a.json) | `50ba2f39073a3e8bf5c507559dd686229d6eb62869643e6bda530b622cc05e64` |
| MB4-115 | [MB4-115-orca-20261205-6a6c771d4068.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-115-orca-20261205-6a6c771d4068.json) | `6a6c771d4068a9ef793a2cff9fc1e5744c6adcf9b45a85d3218362a2deaaf22b` |
| MB4-077 | [MB4-077-orca-20261212-dc17441c8768.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-077-orca-20261212-dc17441c8768.json) | `dc17441c8768c6c161821602bbc0b8c644b2600f92987bf08dee7352c4d9eb4b` |
| MB4-066 | [MB4-066-orca-20261212-0ed335e77bc4.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-066-orca-20261212-0ed335e77bc4.json) | `0ed335e77bc419d0c471cba918af4853aeb726561bedca90e1d7db6895f7c509` |
| MB4-009 | [MB4-009-d09-local-development-done-20261203.json](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-009-d09-local-development-done-20261203.json) | `fbbc09d3b751dade24531be7e2e271131b8b2c3e6c40cae3a1abfde311fa64c3` |
| Снимок | [capability-matrix-evidence.json](../../docs/acceptance/capability-matrix-evidence.json) | `6bfce1b6db407e28e77ee9737acb4c15da5ecb2a8968a93e7e4b3f67c81794d4` |
| Снимок | [MB4-057-handoff.json](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/MB4-057-handoff.json) | `944d7ac28a90481ad82ca9841b66fb8e46bd8bb58a12ca4c0e2b485f0439e099` |
| Снимок | [candidate-source.sha256](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/candidate-source.sha256) | `cf271a34ed2ba545470147b245134fb2d304a8510311f9ebe8674db9e04f379e` |
| Снимок | [verification-harness.md](../../memory/plans/0067-messagebox-v4/verification-harness.md) | `0fa632745e49d4eef6228ea14556342761fbf61ec0d9a8618b79e2822c00c710` |
| Снимок | [Makefile](../../Makefile) | `0c52b27f0c26045586bcdb26090db4f0de035531944c7944986dac8ab19a7bf1` |
| Снимок | [messagebox-result.mjs](../../docker/verification/messagebox-result.mjs) | `9bb399957efd12a8437b1f4643bfe2c8c51558b098d1488325a20f970f396fdd` |
| Снимок | [vitest.config.ts](../../apps/api/vitest.config.ts) | `0119bb55a0b7252a53b5f0da907b8c8e78c7949e3ede7b5fbecd26074845e665` |
| Снимок | [pnpm-lock.yaml](../../pnpm-lock.yaml) | `0528227ef696008bbe40a466ec9d1adce0ce625c0de88833ccd6a7b660a5ea0c` |

## Что подтверждено раньше

- **FR-001 и FR-028**. MB4-057 от 12.12.2026 18:29 UTC содержит 365 синтетических ячеек для 187 CAP. Telegram 123 (43 true, 59 false, 21 unknown), WhatsApp 114 (55, 45, 14), MAX 128 (59, 45, 24). Сохранены 329 прежних и добавлены 36 результатов. В `capability-matrix-evidence.json` точный ключ находится в `cells[].id`, слой, роль, исход и указатели на версию в `finalD08`. Все 18 записей `external` остаются NOT_RUN. Объединять эти разные профили в один прогон нельзя.
- **[QA-024](../../memory/plans/0067-messagebox-v4/audit/07-acceptance.md) → FR-004 → A01–A04**. MB4-046 от 12.12 12:47 UTC сохранила 23 прежних сценария. В `audit` отдельно указаны два аккаунта каждого провайдера, истечение, отсутствие обратной выдачи Telegram credentials, запрет manager и dialog bearer. CAP-005 фиксирует два отказа 409 на WA без эффекта. Подтверждение QR владельцем, реальная 2FA и восстановление устройства остаются NOT_RUN.
- **FR-006 и FR-009 → D01, S01–S06, I01–I07, R01–R02, X01–X02**. MB4-057 разносит отправку, приём, ограничение, запасное отображение и чтение. В частности, MAX voice на входе остаётся unknown при сохранении AUDIO, WA read-self нормализован в delivered, TG direct read отделён от delivered. В MB4-066 от 12.12 19:08 UTC из 19 критериев подтверждены 11 на прежних версиях. BE-029, QA-011, QA-016–018, QA-032, UI-027 и UI-028 ожидают измерений. Физическая доставка и доступность файлов у собеседника NOT_RUN.
- **[CH-018](../../memory/plans/0067-messagebox-v4/audit/03-connectors.md) → FR-010 → C01–C06**. MB4-057 содержит шесть отдельных ячеек прямого аудио и отказы group/channel/video. У MB4-077 от 12.12 15:43 UTC наблюдались границы чтения, управления и выбора направления. В MB4-064 от 12.12 15:07 UTC `acceptance.BE-038` и `QA-030` охватывают подготовку без набора, владение и подтверждение направления. Все шесть физических сеансов NOT_RUN.
- **[QA-031](../../memory/plans/0067-messagebox-v4/audit/07-acceptance.md) → FR-010, FR-028 → M01–M03 и C01/C02**. MB4-115 от 05.12 11:40 UTC наблюдала одноразовый переход WSS, обмен 1920-байтовыми кадрами на трёх маршрутах кабинета и диалога, закрытие обоих сокетов при истечении или отзыве. MB4-064 `acceptance.CH-019/INT-013/QA-031/UI-030` фиксирует привязки и replay, предел в пять кадров, синтетические частоты, неверные кадры, отказ в доступе и очистку. Физический микрофон, динамики, действительный native active и слышимость в обе стороны NOT_RUN.

Для профиля MB4-064 использовались Node 26.13.0, pnpm 12.16.1, ws 8.23.0, PostgreSQL 18.6. Образы ниже взяты из его поля `pinned`. Это исторические идентификаторы без разрешения на их запуск.

- whatsapp — `mb4-102-whatsapp@sha256:e599fbb46826998d978425729cefa9c405326c1d12c655cf8a6501c39f659281`
- telegram — `mb4-102-telegram@sha256:9796814e8b34b4e9633b8bb7184d5182f61180e6d1a6f7f6799d34de91a62ba0`
- max — `mb4-120-max@sha256:20133e93c014e604e59a683af0c470400a94c8378032484f70933e7ca0216d4f`

## Незакрытые условия

| Вход | Значение для нового запуска |
| --- | --- |
| [MB4-089](integration-acceptance-evidence.json) | 11 групп и 26 сценариев. Ранее A05 наблюдал 112 путей, 128 сочетаний и 1344 запроса. T1/T2/T3, выдача, отзыв, origin, replay и очистка на текущих файлах NOT_RUN. Сохранены восемь недоступных архивных материалов |
| [MB4-096](security-review-evidence.json) | SEC-01–10 NOT_RUN, NO_GO. В выдаче открыты F01, F02, F04, FIXTURE-0107, D09-RELEASE, RECOVERY-0107. Три прежних ответа 503 при входе требуют отдельной сверки. Три исходных отчёта недоступны. Уточнить состояние оснастки 052_003 у MB4-021 и получить заключение на выбранных SHA |
| [MB4-097](nfr-acceptance-evidence.json) | Все десять критериев текущей версии NOT_RUN. Сохранены четыре прошлых FAIL и 31 недоступный материал. DEV-D10, восстановление и отзыв требуют отдельной приёмки. Производственные бюджеты не приняты. В MB4-103 восстановление и нагрузка не выполняются |
| Прерывания | В MB4-103 отсутствуют. У предшественников control07 и media08 прерваны с кодом шага 143 и Make 2. У rich01 код 143 до старта набора. Повторы NOT_RUN |

Нормативная основа — [D02 r4](../../memory/plans/0067-messagebox-v4/decision-records/role-scope.md), [D05-r3](../../memory/plans/0067-messagebox-v4/decision-records/transport.md), [D08-r2](../../memory/plans/0067-messagebox-v4/decision-records/provider-support.md), [D09](../../memory/plans/0067-messagebox-v4/decision-records/dependency-versions.md) с локальным решением MB4-009 от 03.12, [D10-r3](../../memory/plans/0067-messagebox-v4/decision-records/nfr.md) и [D12-r4](../../memory/plans/0067-messagebox-v4/decision-records/parity-decisions.md). Их техническое принятие оставляет открытыми эксплуатационные ограничения.

## Как подготовить будущий запуск

1. **Закрытая выборка.** По исходникам Makefile использует /bin/sh. Цель test передаёт F, TASK_ID, RUN_ID и SEED в tools и `messagebox-runners.sh unit`. [Селектор](../../docker/verification/messagebox-result.mjs) отклоняет путь `apps/api/test/live/provider-live.spec.ts` до загрузки файла. [Конфигурация API](../../apps/api/vitest.config.ts) исключает этот каталог из обычной выборки. В Makefile нет mb4-provider-live. Исходник A импортирует только Vitest, не читает окружение и записывает только метки фикстуры в память. Ветка live всегда закрыта. Это вывод по тексту. Доказательство нулевого трафика во время исполнения NOT_RUN.
2. **Передача MB4-021.** В отдельной области после допуска добавить ровно этот путь в условный выбор изолированных спецификаций в обоих файлах. Обычная выборка должна по-прежнему его пропускать. Обеспечить изоляцию до импорта, поскольку даже сбор списка загружает файл. Только петлевой интерфейс, без учётных данных, внешних маршрутов и опубликованных портов. Сопоставить каталог Vitest с фактическим результатом, каждое имя ровно один раз. Пустая выборка, пропуск, тайм-аут, авария, расхождение чисел и любой внешний запрос исключают PASS.
3. **После снятия запрета и решения пункта 2** ожидается адресный вариант `make -C prog SHELL=/bin/sh test F=apps/api/test/live/provider-live.spec.ts TASK_ID=MB4-103 RUN_ID=<новый-id> SEED=MB4-D10-1` через разрешённый SSH. Сейчас blocked_tooling и NOT_RUN. Для G01–G06 ожидаются 20, 7, 18, 11, 3 и 2 случая соответственно. Для отказов журнал остаётся пустым либо прежним после первого модельного действия. Положительные контроли WA-A03, TG-S01 и MX-C02 сохраняют только локальный ID. Отдельно требуется независимый счётчик нулевого внешнего обмена за сбор списка и исполнение.
4. **Границы [MB4-021](../../memory/plans/0067-messagebox-v4/verification-harness.md).** В каталоге версий проекта Vitest 5.0.5, TypeScript 6.0.3, Playwright 1.64.1, pnpm 12.16.1. Для последующей синтетики браузера у MB4-021 есть mb4-browser-prepare и mb4-browser-test с отдельным манифестом, для Telegram и MAX — mb4-native-telegram-test и mb4-native-max-test, для WA — mb4-native-whatsapp-test через дополнительный docker/verification/messagebox-whatsapp.mk. Старый MAX исходно имел один FAIL из 22, mb4-native-max-evidence принимал только метаданные. Эти цели не дают права на живой трафик. Нынешние запуски всех профилей NOT_RUN.
5. **Этап B.** До него требуются приёмка A, отдельное решение о подготовке общего Makefile, точные версии browser/native исполнителей с картой выбранных случаев, действующее [разрешение](provider-live-authorization.md) и закрытие условий зависимостей. Только тогда возможен отдельный вход без автоматического вызова из check или test. Ни вход, ни конфигурация B сейчас не созданы. Реальные действия остаются за владельцем.

## Запись результата для MB4-098

Для каждого подслучая сохранить ID матрицы и полный ключ D08, FR и audit ID, версию допуска, SHA исходников, сборки, исполнителя и образа, UTC начала и конца, псевдонимы организации, аккаунта, собеседника и двух операторов, роль, поверхность, устройство и направление. Отдельно указать ожидаемое и наблюдаемое поведение, нативное состояние, безопасную корреляцию, контрольную сумму синтетического содержимого, число эффектов, состояние соседнего аккаунта и очистку. Для C01/C02 нужны два независимых подтверждения слышимости в противоположных направлениях. Хранить только разрешённые обезличенные доказательства с путём и SHA-256.

Для каждого слоя разделять PASS, FAIL, SKIP, blocked_external, blocked_tooling и NOT_RUN. Unknown остаётся неподтверждённым. Отсутствие оператора или разрешения не превращается в успешный пропуск. Для исключения нужны решение владельца, причина и последствия для MB4-098. Исключений нет. В итоговый паритет переданы исходные ограничения, новых PASS нет.
