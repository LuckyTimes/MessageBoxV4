# D06 — evidence и передача UI foundation

- Task: MB4-008; FR-025, FR-028; audit TARGET-005, UI-044, UI-045.
- Revision: D06-r3; Date: 2026-11-09.
- Status: Accepted — delegated technical acceptance supervisor /root; completed_with_limitations.
- Автор: исполнитель MB4-008; технический decision maker: supervisor /root; requested gpt-6-astra / ultra; фактическая аттестация модели/effort недоступна.
- Основание полномочий: [execution brief](../execution-run/brief.md) и поручение координатора этой же задачи. Routine reversible technical decisions делегированы; индивидуальное owner approval D06 не заявляется.
- [ADR D06-r3](../../../decisions/0067-messagebox-ui-foundation.md); [машиночитаемый результат/хэши](../execution-run/results/MB4-008.json).
- Host: `taskstree-local → vladimir-CompName`; cwd всех проектных команд: `/home/vladimir/Documents/MessageBoxV4+`; shell=/bin/sh, login=false.
- Scope: только этот документ, ADR и собственный execution result. Нет code/dependencies/lock/rules/dashboard/status/registry writes.

## 1. Входы, ревизии и граница evidence

| Вход | Проверенный факт | Статус |
|---|---|---|
| Current instructions | /home/vladimir/AGENTS.md, prog/AGENTS.md, owner-rules прочитаны; root Playbook v3 и v3.1 отсутствуют | READ |
| Target Git | HEAD 5d2f32ef0ca42d7582840528a91cba08a749be0f; owner dirty не очищается | STATIC |
| Source Git | V3 c5148946340d06c9549ea3a539daab723c88fad5, чтение через target cwd | STATIC; не deployed assets |
| MB4-001 / D11 | [D11-r3 ADR](../../../decisions/0067-messagebox-baseline.md) и [baseline record](baseline.md) прочитаны целиком; preserve in-place, no restore/archive; hashes сверены с supervisor | ACCEPTED delegated technical supervisor; CONSUMED |
| MB4-002 / D12 | [D12-r4 ADR](../../../decisions/0067-messagebox-parity-decisions.md) и [parity record](parity-decisions.md) прочитаны; PAR-001–012/ACL-001–015 без исключений; exact hashes сверены | ACCEPTED delegated technical supervisor; CONSUMED |
| Requirements/spec | [confirmed requirements](../requirements-confirmed.md), [spec FR-025/028 и §4/6](../specification.md), [architecture §8](../architecture.md) | Требования + исторические proposals; execution brief уточняет authorization |
| UI audit | [01-ui](../audit/01-ui.md), UI-044/045 и UI-G04/G08 | Код с пробелами; не browser PASS |
| Target audit | [06-target-prog TARGET-005](../audit/06-target-prog.md) | Local shared/ui допустим; archive/Storybook TakeRoom не обязательны |
| Historical ADR | [0013](../../../decisions/0013-taskstree-ui-kit-storybook.md), [0016](../../../decisions/0016-ui-kit-delivery.md) | Сохраняются, неприменимы как обязательная MessageBox поставка |
| Source rules | Source AGENTS/canonical rules прочитаны для read-only доступа | Не заменяют нормативный target prog и не разрешают source mutations |

D11-r3 прочитан целиком: ADR SHA256 9d54cec7259d3a5fe8a9ffe2ff0ebdc03095b80f8c746f00f568c7c91ef1e1a4; record SHA256 6c84c13098bd2af98606dd2b8a4257a5b3f6eb79f0531dcc05c1b44f10cc8fb9. D12-r4 прочитан целиком по последовательным разделам r1–r4: ADR SHA256 9b67c342b46007ae5f0bc0a2eb5b1c709bea3fba87192dd2bf0fbc1afbbe5b08; record SHA256 504c8548134572f5359bfa251125f19ddd29296c48b8d01f12b1f8596909a91a. Accepted predecessor state зафиксирован в result. При смене их ревизии вывод перепроверяется. Таблица отражает фактически потреблённые final predecessor documents; их runtime evidence остаётся NOT RUN.

### Прямое source evidence

Все source paths ниже относительно `/home/vladimir/Documents/MessageBox/worktrees/v3`; ни одного source WRITE.

| Путь | Evidence |
|---|---|
| apps/console/src/AppearanceRoot.tsx:4–22 | key messagebox.appearance.v1; default warm-light-v2/pine; object/non-array guard; отдельная whitelist каждого поля; catch read/write; живая тема при denied writes |
| apps/console/src/AppearanceControls.tsx:1–12 | native selects с labels «Тема»/«Акцент»; options/labels импортируются из kit, literal enum здесь отсутствует |
| apps/console/src/components.tsx:2–7 | Button primary/secondary/quiet/danger и disabled||busy; Badge 4 tones; loading/empty/error; useId label/error association; Dialog closeLabel «Закрыть» |
| apps/console/src/styles.css | Breakpoints 1250/950/700; contact-panel/account-nav/logout скрываются; reduced-motion spinner rule; detail audit UI-G04 |
| apps/console/src/embedded.css:1–4 | Embedded layout, details summary, мобильная вертикальная композиция; это CSS, не доказательство reachability |
| apps/console/src/appearance.css | Kit variable aliases --tt-* → --mb-*; palette переопределяет legacy hardcodes, selected/error/status/focus tokens; actual kit values не заданы |
| apps/console/src/base.css | Legacy :root/[data-theme=light] и [data-theme=dark] values; это fallback CSS, не перечень selectable kit themes |
| apps/console/package.json | private @messagebox/console0.1.0, lottie-web5.13.0; UI-kit package здесь не pin |
| apps/console/vite.config.ts | UI-kit alias отсутствует; source dependency resolution через этот файл не установлен |

Пути package/config/CSS дополнительно разрешены координатором для этой же задачи. Проверены отсутствие source root и console `node_modules/@taskstree/voice-ui-kit`, узкий поиск theme/token/ui-kit assets и tracked tree. Никакого чтения внешнего TasksTree, скачивания, распаковки, копирования или исполнения kit.

**Evidence gap UI-P01:** полный themeNames/accentNames, labels, resolved UI-kit version/palette/fonts/icons в разрешённом source не найдены. Нельзя объявлять light/dark offered options либо фиксировать TakeRoom3.0.0 как V3 version. Координатор разрешил принять техническую поставку независимо; визуальная приёмка MB4-067/080 остаётся неполной до разрешённого source artifact/evidence. Нужен адресный provenance/asset review, не восстановление истории.

## 2. Сравнение поставок

| Вариант | CSS/FSD и coverage | Supply/license/pin | Peer/update и цена | Вердикт |
|---|---|---|---|---|
| A. Local shared/ui | CSS Modules + app tokens; конечный список ниже. V3 workflow сохраняет feature consumer | Внешний UI package отсутствует; private application source, owner-authorized implementation. Для своих source files pins = target revision + SHA256 delivery manifest. SPDX не выдумывается | React/react-dom и app tooling из D09; новых UI peers нет. Изменения в обычном scoped task, повтор затронутой матрицы | Принятый технический выбор |
| B. Готовый внешний kit + adapters | Возможен только через #shared/ui; vendor global CSS нужен отдельный адресный exception. Весь каталог не доказывает parity | Кандидат класса @taskstree/voice-ui-kit; **не выбран**. MessageBox version/artifact/hash/license UNVERIFIED. TakeRoom tgz hash не считается source manifest | Проверить React peer/dedupe, tokens/ARIA и transitive dependencies. Upgrade новым exact artifact+hash и regression evidence; скрытые overrides запрещены | Отклонён: нет verified supply, дополнительная адаптация и CSS исключение |
| C. Новый workspace UI package | Потребовал бы exception app→packages и нового публичного API | Новый package/distribution/license boundary без подтверждённого второго consumer | Самостоятельное versioning и release burden | Отклонён: нет необходимого consumer |

Локальная реализация — перенос требований/визуальных свойств в разрешённых пределах. Ни owner authorization, ни source-reading не подтверждают лицензию стороннего kit. Kit source, шрифты, icons и illustrations нельзя копировать по предположению. Если сохранение конкретного ресурса требует внешнего asset, D09 проверяет право/источник/hash и согласует точечный scope; неизвестное остаётся UNVERIFIED.

### Supply manifest выбранного варианта

| Поле | Значение |
|---|---|
| UI package/version | **Нет внешнего UI package**; app-local source без отдельной package version |
| Delivery artifact | Будущие source files apps/web/src/shared/ui/*.tsx + *.module.css; CSS tokens app/styles/tokens.css; сейчас созданы только документы |
| Integrity | SHA256 обоих D06 документов в execution result; будущие app source/lock hashes создаются implementation tasks, не подменяются D06 hashes |
| License/provenance | Новая внутренняя реализация в проекте владельца; внешняя UI license N/A. Public distribution/license не назначается. No unreviewed kit/fonts/icons copy |
| Runtime dependencies/peers | Существующий выбранный React/react-dom app stack; exact versions, compatibility и их licenses — D09. Никаких специальных kit peer exceptions |
| Dev dependencies | D06: 0. Browser tooling/harness в MB4-021 и version review D09; Storybook: 0 |
| Update | Scoped code change, exact revision/file hashes, affected UI regression; смена supply или workspace boundary — новый ADR |
| CSS exceptions | Нет. Reset/tokens only in app global styles; component/shell layout — CSS Modules |
| SDK boundary | D04, не UI; contracts — schemas, не transport/auth runtime; server credentials в UI запрещены |

## 3. Размещение и интеграция

- `app → pages → features → shared`; shared/ui public segment `index.ts`, только `#shared/ui` снаружи. Не создавать feature→feature import или shared→app dependency.
- В app/providers живёт ThemeProvider/appearance state и boot logic. Primitives получают стили через CSS custom properties; не импортируют app provider. Appearance controls получают validated value/callback от композиции. Cross-page React context допустим только для этой настройки внешнего вида, не для бизнес-кэша.
- `app/styles/tokens.css`: canvas/paper/surface/text/muted/border, accent/hover/pressed/soft/ink/contrast, success/warning/error/info, focus ring, type scale/line height, radii/spacing/control size. Имена --mb-* принадлежат MessageBox; импорт --tt-* из kit не требуется. Значения visual port и полный allowed manifest обязаны иметь evidence.
- App импортирует reset и tokens один раз. Component CSS Modules наследуют tokens от theme root; portal modal находится в том же document и получает тот же token scope. Полный и dialog iframe — отдельные документы, не DOM/style reach-through родителя.
- Layout shell/nav/route orchestration принадлежат app/pages. Domain rows, account selection, media players, composer, emoji/stories/calls — features со своими API/hooks. Их не переносить в универсальные primitives.
- MB4-018 владеет providers/router wiring. MB4-067 — переиспользуемыми primitives/theme; coordinator предварительно согласует его точный shared/ui/app/styles scope. Исторический feature/page registry scope не разрешает разместить business-free primitives наверху FSD.
- Global CSS допускает только reset/tokens/document defaults. Не переносить V3 глобальные .tt-kit/.mb-* override rules целиком и не вводить inline style framework. Визуальные свойства сохраняются адресно; расхождения измеряются.

## 4. Конечный реестр primitives и semantic patterns

Каждая строка нужна существующему сценарию. «Pattern» означает native markup/feature composition; самостоятельный reusable export появляется только при доказанном повторении.

| Primitive/pattern | Evidence V3 / потребитель | Состояния и semantics | Styling/theme |
|---|---|---|---|
| Button | components:3; login/logout, claim/send, account controls; MB4-067 foundation | native button, explicit type; primary/secondary/quiet/danger; idle/hover/focus/pressed/disabled/busy; aria-busy; accessible name включая icon-only; busy блокирует pointer/Enter/Space/repeat | Tokens состояния; loading icon decorative, label не исчезает |
| Badge | components:4; receipt/provider/status rows | neutral/success/warning/danger, текст состояния, не цвет в одиночку; informational не fake button | Text/status pairs; contrast проверяется |
| State + LoadingIndicator | components:5; boot/list/thread/empty/error | loading role=status+aria-busy; empty next step; error meaningful message; announce once, retry consumer-controlled; uncertain не success | Reduced motion, stable dimensions, no content leak |
| Field | components:6; login/forms/settings/search | native label/id; help/error association; aria-invalid only invalid, required/read-only/disabled states; input, select, textarea, password; не использовать placeholder вместо label | Visible focus/error/disabled; no hardcoded theme text |
| Dialog | components:7; bind/transfer/delete/auth/contact | labeled modal, inert background, initial focus, Tab containment, Escape/close button, return focus; busy action не закрывает доступ к объяснению/close | Token scope, viewport constrained, inner scroll; destructive confirmation видна |
| Fieldset / choices pattern | UI-008/038/039; group/send policy | fieldset+legend, native checkbox/radio/select; checked/mixed where evidenced, disabled+reason; selection не является permission | Focus, touch area; длинные labels wrap |
| Queue/filter navigation pattern | UI-002/004/013; cabinet and permitted full iframe | native links for routes, buttons for filters; aria-current/pressed per actual role; selected/empty/pagination/loading; keyboard order логичен | Selected marker + text; нельзя прятать filter на mobile |
| Disclosure pattern | UI-028/042; community tree/details | button aria-expanded/controls либо details/summary; loading/empty/error/expanded; no accidental selection/send on expand | Visible focus, long labels wrap; dialog iframe details reachable |
| Table/list/card pattern | UI-006/033/035/038; contacts/accounts/employees | list headings, table caption/headers where tabular; loading/empty/error; row action отдельно от navigation | Narrow viewport keeps accessible actions; local table overflow only |
| Avatar/media placeholder pattern | UI-003/012/024/027; permitted contact/media feature | alt meaningful or decorative empty; loading/unavailable/error; image loading never grants authorization | Bounded dimensions, fallback initials/icon; no external asset without provenance |
| Link/help/status explanation pattern | UI-016/029/035; receipt/capability help | native link or disclosure; explanation доступно focus/touch, не hover-only; true/false/unknown distinct | Text plus status, no misleading success tone |
| Responsive shell/action region pattern | UI-003/042, UI-G04; MB4-018/067 and page consumers | landmarks/heading, logical focus order; narrow panel toggles preserve bind/logout/channel controls | 320/375/768/1024/1440; no inaccessible display:none-only fallback |

Media decoding, QR generation, emoji data/editor, calls controls and domain confirmations reuse these primitives; underlying runtime/dependencies belong to profile tasks. D06 does not add a media or icon library.


### Совмещение search surfaces из D12 PAR-001/002

Выбор UX: один labeled query control и явный native mode select, **по умолчанию «В загруженных диалогах»**. Этот режим выполняет case-insensitive substring только по display_name текущего разрешённого загруженного набора. Второй режим **«По имени и превью»** вызывает существующую серверную поверхность и объясняет ограничение доступным превью; это не поиск полной истории.

Переключение режима — явное действие; query можно сохранить, но текущие results/cursor сбрасываются. Server results имеют отдельный authorized query key и не дописываются молча в локальный набор. Account/group filters остаются применимыми; tenant/access/scope revision change инвалидирует оба результата и pending responses. Empty local state не означает отсутствие серверного диалога. Loading/error/busy используют общие primitives без автоматического расширения query.

Обычный кабинет и новый full-platform iframe показывают этот control только при разрешении соответствующей subjects-list поверхности. Scoped dialog iframe не получает глобальный поиск и список; его существующий messenger filter timeline сохраняется отдельно. Параметры API/cursor, debounce и request cancellation принадлежат профильной feature/MB4-019, не D06.

Synthetic expected outcomes из D12: S1 loaded aLpHa находится local ALPHA; S2 unloaded Alpha remote находится только server; S3 с needle только в видимом preview — server needle, не local; S4 needle лишь в старом сообщении не даёт обещания hit; S5 revoked и S6 tenant B отсутствуют в hits/counts/preview. Переключить query/mode/tenant до завершения response: старый результат не показывается. Consumer: соответствующая search feature + MB4-080/098; exact browser target MB4-021; **NOT RUN**.

### Уточнение permission presentation по D12

Primitives не кодируют собственную role matrix. В частности, нельзя превращать takeover/transfer/same-group initial bind/resume или contacts create/list в admin-only либо owner-only из названия кнопки. Selected-empty сохраняет запрет send и для admin; claim и send — разные права. Calls listing не требует own active responsibility для каждой строки, а mutations требуют актуального bound authorization; один can_claim hint недостаточен. Эти UI запреты/разрешения поступают от текущих D12 ACL-001–015 и D02, с авторизацией сервера после await. Dialog iframe сохраняет весь разрешённый action набор PAR-011 и дополнительные scope revision fences; не урезается до read-only. D06 не создаёт расширений PAR-012 rich editors без отдельного evidence.

## 5. Theme/storage/embed contract — UI-044

**Known baseline:** `warm-light-v2` + `pine`; V3 source validates against imported kit enum, no default system theme auto-switch. Legacy CSS `light/dark` remains evidence of fallback styles only. Registered enum must preserve every verified V3 option/label before final visual acceptance. Unsupported arbitrary strings are never interpolated into DOM class/CSS/URL.

| Case | Expected outcome | Consumer / evidence | Runtime |
|---|---|---|---|
| Fresh cabinet/no stored item | Default warm-light-v2/pine; labeled selectors remain available | MB4-067: browser fixture + screenshot | NOT RUN |
| Each verified theme × accent | Change live, preserve selection/reload where storage allowed; all text/actions remain readable | MB4-067/080: manifest hash, matrix screenshots+contrast values | NOT RUN; full manifest UI-P01 |
| Valid theme, invalid accent / converse | Preserve valid field, default invalid field independently | MB4-067: component assertions | NOT RUN |
| Broken JSON/null/array/non-object/missing field | Safe default; no boot crash/action loss | MB4-067: storage fault fixtures | NOT RUN |
| localStorage.getItem throws | Default in memory; selectors still work | MB4-067 browser denied-storage trace | NOT RUN |
| localStorage.setItem throws/full quota | Live selection retained in memory; next reload may default, no false saved claim | MB4-067 fault trace | NOT RUN |
| Dialog iframe | Fixed warm-light-v2/pine; no selector, cabinet key not read/written | MB4-067 + embedded acceptance fixtures | NOT RUN |
| Full-platform iframe (new) | Cabinet appearance controls, local permitted preference or in-memory fallback; no ambient identity inference from preference | MB4-067/080 in real iframe with blocked/partitioned storage | NOT RUN; not V3 baseline |
| Parent forged theme message/query | Ignore unsupported theme transport; no extra postMessage API in D06 | Integration consumer + MB4-080 negative fixture | NOT RUN |
| Logout/tenant switch/revoke | Only non-sensitive appearance may remain; protected data/draft cleared by consumers; no cross-tenant cache in primitive | Identity/integration consumers + MB4-080 | NOT RUN |

Фиксированные default names без точной palette не дают visual PASS. Пока полного kit artifact нет, foundation может использовать доказанные legacy values как явно временную реализацию, но не принимать их за warm-light-v2/pine parity. Любое такое отклонение записывается в MB4-067/080 evidence.

## 6. UI state, races и security presentation — UI-045

State precedence: revoked/denied/expired masks protected surface; stale blocks mutations and requests fresh authorized context; pending disables action; ready permits only server-authorized capability. Empty and transport error must not impersonate denied/success or expose another tenant existence.

| Case | Required observable behavior | Owner / evidence |
|---|---|---|
| Pointer double-click + Enter/Space/repeat during busy | At most one consumer activation until pending clears; semantic disabled and busy visible | MB4-067 primitive browser events; feature command test separately |
| Idempotent send/bind/delete retry | UI does not auto-replay uncertain result; consumer reuses approved key/revision flow and reconciles | Domain/feature tasks; D06 does not promise server idempotency |
| Error while pending | No success banner; preserve safe user input/context, explain retry eligibility | Feature component/API fixture |
| Revoke/logout during request/upload | Consumer cancels or fences response; clears private content/draft/media; primitive receives safe state | MB4-080 cross-tenant/revocation browser trace |
| Late success after revoke or changed subject | Must not repopulate old dialog, unlock action or show success for new context | Feature race fixture and MB4-080 |
| Close/reopen modal during async | Close has defined UI effect; async command authority stays with consumer; reopen cannot duplicate pending mutation or revive old data | MB4-067 modal fixture + feature race check |
| Origin/scope or capability false/unknown | Safe explanation/denied state; no role-only or client-provided tenant authorization; unknown not permanent false | Integration/ACL consumer + browser fixture |

Все строки NOT RUN. Ни наличие disabled prop, ни одноразовый click handler не заменяет authority/revision checks после await на сервере.

## 7. Accessibility/responsive verification

Это measurable acceptance выбранных характеристик, не сертификация всего приложения. Browser runner должен быть approved Docker/Make target MB4-021 после MB4-015; сейчас его имя/готовность не выдумывается. Нужны product-specific fixtures с безопасными данными, а не Storybook как замена приёмки.

| Матрица | Метод и порог | Ответственный / артефакт | Сейчас |
|---|---|---|---|
| Keyboard all controls | Tab/Shift+Tab, Enter/Space; active control имеет name, visible focus, логичный порядок; нет keyboard trap кроме активной modal | MB4-067 trace и assertions; MB4-080 реальные feature routes | NOT RUN |
| Modal | При open focus внутри, background inert, Tab cycle, Escape/«Закрыть»; return инициатору, если исчез — безопасному логичному control; повторить open/close | MB4-067 browser focus log; [W3C APG modal](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | NOT RUN |
| Labels/errors | Query accessible roles/names; name != placeholder; error связан с control, input invalid state отражён; объявление ошибки не дублируется | MB4-067 DOM/a11y snapshot + keyboard/manual assistive review | NOT RUN |
| Text contrast | ≥4.5:1 ordinary text; ≥3:1 large text (18pt normal /14pt bold); numeric values не округлять вверх | MB4-067 measured token/surface pairs + computed styles; [W3C 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) | NOT RUN |
| Non-text/focus contrast | ≥3:1 visual info needed to identify active controls/states against adjacent colors; inactive exemptions don't waive readable reason | MB4-067 contrast report; [W3C 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) | NOT RUN |
| Responsive | Viewports **320/375/768/1024/1440px**, fixed representative height + short-height/zoom check; no offscreen-only bind/logout/channel filter; modal content/action reachable | MB4-067 screenshots+bounding boxes; MB4-080 route/action trace | NOT RUN |
| Touch | Real click/touch event reaches control; target ≥44×44 CSSpx as project ergonomic target for main actions, or equivalent labeled control; not a fabricated WCAG threshold | MB4-067 geometry+touch trace | NOT RUN |
| Content stress | Long Russian names/errors/URLs, multiline text, empty/loading/error, long modal; wrapping without overlap; tabular own scroll remains operable | MB4-067 fixtures/screenshots | NOT RUN |
| Motion | prefers-reduced-motion disables decorative loading/sticker animation where appropriate; visible state label remains | MB4-067 + media feature trace | NOT RUN |
| Scope/roles | Cabinet/full iframe/dialog iframe; all applicable manager/supervisor/admin/owner/platform contexts per D12/D02; buttons only as authorized, platform admin no implicit message access | MB4-080 role/tenant negative matrix | NOT RUN |

Контраст измерять по фактическим rendered CSS colors, composited на реальный фон с учётом opacity. Рассчитать relative luminance и (Llighter+0.05)/(Ldarker+0.05); сохранить raw ratios, foreground/background, state, theme/accent и viewport. Пары проверять для primary/secondary/muted/error/selected text, button labels, field borders where needed, focus indicators. Автоматический scanner помогает искать пропуски; keyboard/manual review остаётся обязательным. Визуальная сверка не может исходить только из screenshots без проверенного source palette.

## 8. Storybook и исторические решения

ADR0013 прямо говорит о TakeRoom, ADR0016 закрепляет его TasksTree archive3.0.0, React19.3.1 peer exception и Storybook10.6.2. Эти сведения не устанавливают MessageBox license/version/runtime compatibility. Оба ADR остаются неизменны; ни archive, ни .storybook не восстанавливаются.

Для MessageBox выбрать **без Storybook на этом этапе**. Будущие MB4-067 fixtures ограничены реестром primitives и поведением; приложение не получает production gallery route ради каталога. При отдельном запросе dev-каталога допустима новая задача/ADR с exact verified deps, только used states, теми же tokens/imports и независимой dev сборкой. Сегодня Storybook tests/build/install NOT RUN.

## 9. Traceability и downstream handoff

| Audit/FR | Документное evidence D06 | Что решение не доказывает |
|---|---|---|
| TARGET-005 / FR-025 | §2 supply/alternatives/license, §3 FSD, §8 TakeRoom verdict; SDK separate D04 | Supply/compatibility внешнего kit, SDK/runtime implementation |
| UI-044 / FR-028 | §1 source anchors, §5 whitelist/fallback/embed, UI-P01 | Полный historical enum/palette или visual acceptance |
| UI-045 / FR-028 | §4 states/semantics, §6 race/revoke, §7 measurable a11y/mobile | Browser/contrast/keyboard/touch PASS |
| FR-025 | Zero CSS/framework/workspace exception, named consumers, isolated scopes | Не разрешает менять rules или чужой dirty baseline |

| Consumer | Обязательный выход D06 | Следующий собственный gate |
|---|---|---|
| MB4-009 / D09 | No external UI package; no new peers/Storybook; provenance restrictions; UI-P01 | Exact React/tooling pins/licenses/API compatibility; адресный reviewed source visual artifact при доступности; без исторического lockfile как proof |
| MB4-018 | App ThemeProvider/tokens/global reset, shared/ui public boundary, full/dialog shell difference | Собственные predecessors, serialized providers/router/styles wiring |
| MB4-067 | Finite primitives/states, known default/storage, all matrices, shared/ui placement | Scope reconciliation coordinator; tooling harness; implementation/browser evidence; full palette gap |
| MB4-080 | UI-P01 + screenshots/contrast/reachability/roles/embed regressions | Сквозная приёмка в собственном согласованном scope; новая dependency здесь не добавляется |

## 10. Открытые вопросы и проверка этой ревизии

1. D11-r3 и D12-r4 приняты supervisor и потреблены по exact hashes; dependency wait завершён. Runtime evidence не повышается от принятия документов.
2. UI-P01: полный enum/palette/license source artifact. Это ограничение визуальной приёмки, не причина восстанавливать TakeRoom или запрещать bootstrap.
3. Coordinator scope reconciliation MB4-067: shared/ui и app/styles вместо общей feature-placeholder схемы; source code paths в этом ADR — будущие, не текущий WRITE.
4. D09 exact pins и MB4-021 browser target неизвестны до их результата. В D06 новые package versions не назначаются.
5. Full-platform iframe appearance — новый делегированный technical choice; внешняя система подключается позже. Не выдавать storage partition persistence за гарантированную.
6. Сквозные роли и ACL берутся только из актуальных D12/D02, не из UI kit.

Документная проверка: consistency revision/status/links, обязательные audit IDs, конечный supply/primitives manifest, явные NOT RUN cases, SHA256 и whitespace check по двум WRITE файлам. Никаких source/code tests, make check, browser/services/install в MB4-008 не выполнено. Результат фиксирует точные команды и проверки. Даже после Accepted D06 продуктовые проверки останутся NOT RUN до реальных implementation evidence.

## Принятие D06-r3 и ревизии

- Технический decision maker: **supervisor /root**, 2026-11-09, делегированные полномочия из автономного поручения владельца.
- Фактическое сообщение /root → /root/implement_mb4_008: «Supervisor принимает выбранный UI contract: app-local shared/ui + CSS Modules/tokens, no externalkit/Storybook, both search surfaces explicit, appearance storage/fallback and fixed dialog scope, accessibility targets; missing exact kit palette остаётся явным067/080 evidence gap. Это неvisualPASS/редизайн.»
- Рассмотренная ревизия: **D06-r2**. Supervisor явно подтвердил чтение ADR SHA256 `45a27be8930278bf12f482860c7fa0d61c16b624b1f7e3fa2cc6acb62df975db`. Переданный вместе с ним evidence record имел SHA256 `54013666f09cbe4209c83a5cc151f19ef8d81e556cdbb2fa8f2e4edd0f37e3fb`; отдельная аттестация чтения каждого его байта не заявляется.
- Условие приёмки — потребить финальный D12 — выполнено: D11-r3 и D12-r4 документы прочитаны, exact hashes сверены с coordinator handoff. D12 приняли PAR-001–012 и ACL-001–015 без исключений; search/permission presentation D06 соответствует этим ограничениям.
- **D06-r3 — Accepted, completed_with_limitations**: фиксирует принятие/готовые predecessor hashes, не изменяет выбранное поведение r2. D06 technical gate закрыт в документном scope; runtime visual/accessibility/product PASS не заявляется.
- Отдельная owner signature отсутствует; транспортный message ID не предоставлен. Они не выдумываются. Routine техническая приёмка не является production/live/cutover/publication разрешением.
- Документы D06-r2 и hashes сохранены в revisionHistory execution result. Финальные D06-r3 hashes вычислены после записи; невозможно утверждать, что supervisor читал эти bytes до их создания.
