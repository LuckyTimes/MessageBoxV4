# D11-r3 — воспроизводимая baseline и ограниченная будущая дельта

Дата: 2026-11-09. Автор: исполнитель MB4-001. Состояние: **A принят supervisor /root как delegated technical decision** 2026-11-09; measured baseline подготовлен и проверен. Отдельная подпись владельца не заявляется и не является дополнительным gate уже порученного routine scoped foundation. Ревизии r1/r2 полностью сохранены в revisionHistory отчёта. [ADR](../../../decisions/0067-messagebox-baseline.md). [Полный machine-readable inventory/проверки](../execution-run/results/MB4-001.json).

## 1. Граница и авторизация

SSH host `taskstree-local` → `vladimir-CompName`; cwd `/home/vladimir/Documents/MessageBoxV4+`; Git root `/home/vladimir/Documents/MessageBoxV4+/prog`. Все команды и материалы — local через прямой SSH, `shell=/bin/sh`, `login=false`; каждый remote command начинается с `cd -- /home/vladimir/Documents/MessageBoxV4+`. Source identity читается по абсолютному пути из target cwd; source не изменён. VM-копий и дополнительных sandbox нет.

Новое поручение исполнения передано координатором 2026-11-09. Старое «только описание / реализация не поручена» сохранено как история этапа планирования и не блокировало эту работу. Запись отдельной подписи владельца под D11-r3 отсутствует; технический выбор исполнителя не выдаётся за неё. Координатор /root явно принял безопасную аддитивную стратегию после чтения D11-r1 и checks: «Принимаю как supervisor безопасный вариант A». Приняты preserve in-place, archive=[], named future minimal deltas; 1083 deleted apps не восстанавливать, foundation создаёт только новое описанное содержимое. Это delegated technical acceptance по текущему мандату владельца. Отдельный transport message ID недоступен; канонический отправитель/получатель — /root → /root/implement_mb4_001, дата 2026-11-09. Точные SHA рассмотренной r1 и принятие записаны в ADR/JSON; финальная r3 только фиксирует это полученное решение, не расширяя стратегию. Общие реестры/память/план ведёт координатор; текущий WRITE ограничен двумя документами и отчётом.

Чтение source ограничено identity Git и применимыми инструкциями/их обязательными индексами; продуктовые исходники, .env, credentials, bindings, SQL и runtime/user data не использовались. Проверка source инструкции разрешила native links к canonical entry; source rules не перенесены в target и не разрешают commit/restore/публикацию здесь.

## 2. Исторический audit и текущий измеренный снимок

| Наблюдение | Audit 2026-11-09 (исторический) | Новый снимок 2026-11-09T16:08:24.300936+00:00 |
|---|---|---|
| Source V3 | `c5148946340d06c9549ea3a539daab723c88fad5` | `c5148946340d06c9549ea3a539daab723c88fad5`; Git root `/home/vladimir/Documents/MessageBox/worktrees/v3` |
| Target HEAD | `5d2f32ef0ca42d7582840528a91cba08a749be0f` | `5d2f32ef0ca42d7582840528a91cba08a749be0f` |
| Branch | `feat/ui-functional-reaudit-2026-11-03` | `feat/ui-functional-reaudit-2026-11-03` |
| Git normal porcelain | 1319 D / 46 M / 35 ?? | 1319 D / 46 M / 36 ?? |
| Git porcelain --untracked-files=all | Не записан аудитом | 1319 D / 46 M / 392 ?? |
| Tracked apps / отсутствуют физически | 1083 / 1083; apps отсутствует | 1083 / 1083; все имеют ` D` |
| Brief/status | EMPTY / bootstrap в старом снимке | DRAFT / активный план 0067; прежний template status сохранён отдельным историческим блоком |

Источник исторических чисел — [TARGET-001 audit](../audit/06-target-prog.md), а не повторный замер. Числа 1319/46/35 фиксируют статус в момент того аудита; они не устанавливают автора или причину изменений. Полного поимённого audit snapshot нет, поэтому нельзя доказать, какой именно из 35 compact-untracked путей появился позже. Новый снимок хранит все текущие `statusAll` строки и отдельный normal count; 392 раскрытых файлов нельзя напрямую вычитать из исторических 35 сгруппированных записей. Разница normal +1 наблюдается в условиях продолжающейся работы координатора/агентов; её нельзя автоматически приписать владельцу или этому исполнителю.

Аудит был статическим. Новый снимок также не является подтверждением работоспособности продукта, актуальности зависимостей, parity или чистоты дерева.

## 3. TARGET-001: inventory и сохранность

### Поимённая учётная запись tracked apps

В [отчёте](../execution-run/results/MB4-001.json), `snapshots.before.appsTrackedPaths`, содержатся **все 1083 конкретных имени**, для каждого: `path`, Git `xy`, наличие, вид, `mode`, index blob и stage. Это поимённое evidence отсутствия, а не ссылка на отсутствующий файл с вымышленным номером строки. Все 1083 имеют index entry, рабочий файл отсутствует и `xy = " D"`: Git tracking и наличие рабочего файла — разные факты. История/index сохранили записи, рабочее дерево — удаления. Автора/намерение удаления Git status не доказывает; классификация **unclassified/preserve**.

Полная исходная последовательность Git status находится в `snapshots.before.statusAll`; поимённый overlap будущего foundation выделен ниже. Таким образом, общий счётчик не заменяет проверку затрагиваемых путей.

### Каталоги — только наличие

| Путь относительно prog | Измеренный вид | Применимость |
|---|---|---|
| `apps` | absent | отсутствие подтверждено; не восстанавливать |
| `vendor` | absent | отсутствие подтверждено; не восстанавливать |
| `.storybook` | absent | отсутствие подтверждено; не восстанавливать |
| `node_modules` | absent | отсутствие подтверждено; не восстанавливать |
| `packages/contracts/src` | directory | только presence; содержимое/исполнение не проверены |
| `packages/contracts/dist` | directory | только presence; содержимое/исполнение не проверены |
| `packages/contracts/node_modules` | directory | только presence; содержимое/исполнение не проверены |
| `templates/scaffold` | directory | только presence; содержимое/исполнение не проверены |
| `templates/scaffold/apps/api` | directory | только presence; содержимое/исполнение не проверены |
| `templates/scaffold/apps/web` | directory | только presence; содержимое/исполнение не проверены |
| `templates/scaffold/packages/contracts` | directory | только presence; содержимое/исполнение не проверены |

`templates/scaffold` — кандидат структуры, не разрешение копировать целиком. `packages/contracts/dist` и package-local `node_modules` — остаточные артефакты; их наличие не доказывает совместимость с будущим MessageBox. Их содержимое не сканировалось, они не запускались и не удалялись.

### Файлы и текущая классификация

| Путь относительно prog | Измеренное состояние | Классификация | Действие MB4-001 |
|---|---|---|---|
| `AGENTS.md` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |
| `Makefile` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |
| `README.md` | tracked clean, present | historical/template | preserve in-place |
| `compose.demo.yaml` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |
| `compose.yaml` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |
| `memory/decisions/0000-template.md` | dirty ( M), present | historical/template | preserve in-place |
| `memory/decisions/README.md` | tracked clean, present | historical/template | preserve in-place |
| `memory/plans/0001-bootstrap.md` | tracked clean, present | historical/template | preserve in-place |
| `memory/project.md` | dirty ( M), present | current MessageBox memory plus preserved history | preserve in-place |
| `memory/status.md` | dirty ( M), present | current MessageBox memory plus preserved history | preserve in-place |
| `package.json` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |
| `packages/contracts/src/index.ts` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |
| `pnpm-lock.yaml` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |
| `pnpm-workspace.yaml` | dirty ( M), present | owner-dirty; author unclassified/preserve | preserve in-place |

SHA-256 каждого из этих существующих файлов записан в `snapshots.before.namedPaths`; handoff повторяет измерение. Для неизвестной dirty дельты сохраняется `unclassified/preserve`, а не гипотеза об авторе. Текущие MessageBox planning документы классифицированы по своему содержимому; это не аттестация автора каждого байта.

`README.md:1–3` всё ещё описывает starter без application code. `packages/contracts/src/index.ts:1–50` экспортирует booking/location/practitioner/room и другие TakeRoom схемы. Эти материалы сосуществуют и не составляют готовую MessageBox реализацию. Contracts остаются на месте; будущий MessageBox namespace и barrel принадлежат MB4-019, а не этой задаче.

`package.json`/catalog декларируют инструменты; `pnpm-lock.yaml` содержит два YAML document marker и старые importers apps/api/apps/web, vendor archive и Storybook. Это наблюдение текста, не заявление синтаксической ошибки или install PASS. MB4-009 выбирает версии; MB4-016 выполняет разрешённую reconciliation через package manager в Docker/Make, без ручного lock editing.

Makefile сейчас задаёт Bash и `sh` recipe с Bash; никакая recipe не запускалась. Compose ссылается на отсутствующие приложения. MB4-015 владеет переносимостью и изоляцией ресурсов; отсутствие apps не исправляется старым bootstrap.

## 4. Ограниченная стратегия A и будущие владельцы дельты

**Сохраняем:** существующие пути, все прежние ADR/планы/шаблоны, owner-dirty изменения/удаления, index/history, остаточные contracts и generated/local dependencies. **Кандидаты на архивирование: []**. Отдельного перемещения, удаления или архива не предлагается. B рассмотрен в ADR и не выбран; стоимость A — явная маркировка применимости и адресная проверка коллизий.

**Разрешённая фактическая дельта MB4-001:** `memory/decisions/0067-messagebox-baseline.md`, `memory/plans/0067-messagebox-v4/decision-records/baseline.md` и порученный отчёт `execution-run/results/MB4-001.json`; все отсутствовали до записи. Scope других задач эта дельта не расширяет.

Следующая таблица — **поимённое ограничение будущей дельты, условной собственными gates задач**, а не blanket approval записи. `tracked-deleted` — конфликт с защищённым удалением: не открывать его по одному этому ADR. MB4-014 должен описать именно новое содержание ограниченного foundation; старые blobs/apps не восстанавливаются. Для existing dirty paths требуется свежая сверка и сохранение всей сторонней дельты. Нет разрешения заменить файл шаблоном целиком.

| Владелец | Конкретный путь prog | Baseline state | Условие будущего изменения |
|---|---|---|---|
| MB4-014 | `memory/project.md` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-014 | `memory/status.md` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-014 | `memory/plans/0067-messagebox-v4/implementation-foundation.md` | new absent | add only within approved named task and its dependencies |
| MB4-015 | `Makefile` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-015 | `compose.yaml` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-015 | `docker/tools.Dockerfile` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-015 | `compose.demo.yaml` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-016 | `package.json` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-016 | `pnpm-workspace.yaml` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-016 | `pnpm-lock.yaml` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-016 | `apps/api/package.json` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-016 | `apps/web/package.json` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-016 | `Makefile` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-017 | `apps/api/src/main.ts` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-017 | `apps/api/src/app.module.ts` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-017 | `apps/api/src/platform/config/config.ts` | new absent | add only within approved named task and its dependencies |
| MB4-017 | `apps/api/src/platform/http/errors.ts` | new absent | add only within approved named task and its dependencies |
| MB4-017 | `apps/api/src/platform/health/health.controller.ts` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-017 | `apps/api/tsconfig.json` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-017 | `apps/api/tsconfig.build.json` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-017 | `apps/api/nest-cli.json` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-017 | `apps/api/Dockerfile` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/src/main.tsx` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/src/app/router.tsx` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/src/app/providers.tsx` | new absent | add only within approved named task and its dependencies |
| MB4-018 | `apps/web/src/shared/api/http-client.ts` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/src/shared/api/index.ts` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/tsconfig.json` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/vite.config.ts` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/Dockerfile` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/nginx.conf` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-018 | `apps/web/index.html` | tracked-deleted ( D), absent | hold collision; no restoration; explicit scoped foundation first |
| MB4-019 | `packages/contracts/src/index.ts` | dirty ( M), present | minimal patch preserving existing dirty bytes/context |
| MB4-019 | `packages/contracts/src/messagebox/ids.ts` | new absent | add only within approved named task and its dependencies |
| MB4-019 | `packages/contracts/src/messagebox/errors.ts` | new absent | add only within approved named task and its dependencies |
| MB4-019 | `packages/contracts/src/messagebox/capabilities.ts` | new absent | add only within approved named task and its dependencies |
| MB4-019 | `packages/contracts/src/messagebox/events.ts` | new absent | add only within approved named task and its dependencies |
| MB4-019 | `packages/contracts/src/messagebox/contracts.spec.ts` | new absent | add only within approved named task and its dependencies |

Все не перечисленные paths защищены от изменений по D11; новый scope разрешается соответствующей задачей/решением, а не расширением этой таблицы по аналогии. Новые packages, SDK, transport, роли и provider code здесь не разрешаются. Не запускать автоматом MB4-014 или следующую задачу.

## 5. TARGET-002: правила, история и применимость

| Источник | Применяется | Не означает |
|---|---|---|
| Новое прямое поручение владельца через координатора | Исполнить MB4-001 и выбрать ограниченную безопасную стратегию | Полученную задним числом подпись точной ревизии |
| `/home/vladimir/AGENTS.md`, owner permanent rules | local SSH, /bin/sh, no Bash, сохранность дельты и истории, автономность внутри scope | Обход ограничений платформы / разрешение публикации |
| `prog/AGENTS.md`, workflow/architecture/git | Named scope, Docker/Make для Node, append-only ADR, без commit | Автоматический bootstrap из DRAFT/EMPTY |
| Root/предки/вложенные task AGENTS | Root AGENTS отсутствует; дополнительных task-level AGENTS не найдено | Применение найденных в историческом .cache правил |
| `the-playbook-v3.md` и `the-playbook-v3.1.md` в ROOT и prog | **Все четыре пути отсутствуют** | Перенос Playbook другого проекта |
| Исторические TakeRoom Accepted ADR | Сохранённый контекст/история | MessageBox роли, cookie, UI-kit, upload limits, SDK/lock decision |
| `memory/plans/0001-bootstrap.md` Approved | Сохранённый шаблон | Разрешение install/up/tunnel, копирования apps или clean |
| Текущие DRAFT brief/status/план 0067 | Исторический и текущий контекст планирования | Отмена нового прямого поручения исполнения |

Порядок чтения выполнен: hostname/pwd → актуальные parent/prog AGENTS → status → project → workflow/architecture/git → активный план → существующий ADR index и нужные аудит/ТЗ/task records. Для source native AGENTS ссылки разрешены; прочитанные source правила не заменяют target rules. Состояние памяти с сохранением истории передаётся MB4-014; сам MB4-001 `memory/project.md`, `memory/status.md`, план и registry не изменяет.

## 6. Команды и воспроизводимость

Каждая приведённая ниже команда выполнена на local из проверенного target cwd через `ssh taskstree-local`; argv и exit codes сохранены также в JSON. Git читал metadata с `GIT_OPTIONAL_LOCKS=0`. Воспроизводящий внешний шаблон: `ssh taskstree-local 'cd -- /home/vladimir/Documents/MessageBoxV4+ && <command>'`; shell tool `/bin/sh`, `login=false`.

| Команда внутри remote cwd | Exit |
|---|---|
| `git -C prog status --porcelain=v1 --untracked-files=all -z` | 0 |
| `git -C prog status --porcelain=v1 --untracked-files=normal -z` | 0 |
| `git -C prog ls-files --stage -z` | 0 |
| `git -C prog rev-parse --show-toplevel` | 0 |
| `git -C prog rev-parse HEAD` | 0 |
| `git -C prog branch --show-current` | 0 |
| `git -C /home/vladimir/Documents/MessageBox/worktrees/v3 rev-parse --show-toplevel` | 0 |
| `git -C /home/vladimir/Documents/MessageBox/worktrees/v3 rev-parse HEAD` | 0 |

Python inline сборщик использовал `Path.exists/is_file/is_dir/is_symlink` для названных путей и 1083 tracked apps; SHA-256 — только названных несекретных документов/manifests. Чтение secrets, env, runtime, данных и рекурсивный обход package dependencies не выполнялись. Вспомогательные файлы вне трёх WRITE не создавались. `rg` на local отсутствует (одна команда завершилась 127); адресный поиск продолжен через grep/Python. Это ограничение инструмента, не скрытый успех проверки.

Документные checks и повторный snapshot находятся в JSON. `git diff --check` дополняется проверкой untracked Markdown: существование, непустота, UTF-8, trailing whitespace, разрешение локальных Markdown ссылок. Runtime/build/browser/provider проверки и `make check`: **NOT RUN — неприменимы к этому документному scope**. Нет утверждения product PASS.

## 7. Проверка гонки и handoff

Снимок before фиксируется один раз и не перезаписывается. Перед handoff повторно сверяются target/source HEAD, branch, index metadata, все именованные protected file hashes, все 1083 отсутствующих apps и Git path states. Собственные новые пути отделены от конкурентных. Любое изменение HEAD/index либо named protected path — явный drift; старый snapshot не применяется как разрешение overwrite. Полный after и различия сохраняются в `snapshots.after` / `preservation` отчёта; неизвестное concurrent изменение не очищается.

| Потребитель | Передаётся D11-r3 | Оставшиеся gates |
|---|---|---|
| MB4-002 | Source SHA, точный baseline, TakeRoom не источник parity | Собственный D12; D11 technical A принят supervisor; собственный D12 сохраняется |
| MB4-003 | A / protected history / confirmed одна платформа | D01 technical DB/RLS/process; D11 не выбирает isolation/ACL |
| MB4-008 | vendor/.storybook отсутствуют, историческая UI поставка не обязательна | MB4-002/D12 и собственный D06; зависимости не перенесены |
| MB4-009 | Hashes manifests/lock, named conflicts, install не запускался | MB4-006, MB4-007, MB4-008 и D09; никаких вымышленных version/license PASS |
| MB4-014 | Поимённая conditional future delta, protected deletions, память/история | MB4-002 и MB4-013; baseline A принят supervisor, без повторного owner gate; не начинался автоматически |

D11-r3 фиксирует полученное техническое принятие supervisor; **D11 technical gate закрыт для стратегии A**. Рассмотрены bytes r1 и проверки; r2/r3 — уточнение delegated authority и запись принятия, без изменения перечня путей или стратегии. Финальные hashes передаются координатору для его реестра и зависимых задач. Отдельная owner подпись не ожидается и не становится дополнительным барьером для уже порученного routine scoped foundation. Разрешённая работа использует фактический baseline, защищённые пути и named task scopes; это не превращает downstream задачи в done и не закрывает D02–D10/D12/D13. Координатору передаются оба документа, hashes и отчёт; owner acceptance и product acceptance не заявляются.

## 8. Ограничения evidence

- Исторический audit даёт агрегаты и отдельные пути; полного исторического status нет. Происхождение старой owner-dirty дельты не реконструировано; неизученное защищено.
- Проверка snapshot не атомарна относительно параллельных агентов. Точные timestamps/after drift публикуются; атомарный backup не создавался.
- Hashes сняты только разрешённых именованных несекретных файлов. Полная побайтовая сохранность всех ignored/непрочитанных файлов не заявляется.
- Source подтверждён только Git identity/SHA; live deployment/provider data и работоспособность V3 не проверялись.
- SHA-256 документов фиксирует конкретную ревизию, но сам по себе не является подписью владельца.
