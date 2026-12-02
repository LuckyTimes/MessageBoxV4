# K06-typography — наследование типографики перенесённых страниц

Status: Ready for implementation. Автор описания не реализует задачу.
Depends: K06b/c/d/e SOURCE_READY и общий gate из memory/verification/0063-K06-batch.md. Координатор разрешает отдельное окно изменения замороженных исходников. Финальная проверка совместно с K06-css после готовности обоих пакетов; файлы не пересекаются.

## Goal

Устранить наследование старого Onest на уже перенесённых Login/Account/Password: выбранные family, size, weight и line-height должны работать внутри настоящих ThemeProvider/AppLayout, сохраняя роли, состояния, контакты и ссылки. Не переносить остальные страницы и не менять глобальную типографику приложения.

## Подтверждение и источники

Проверено на vladimir-CompName, /home/vladimir/Documents/TakeRoom, через SSH; анализ исходников, без запуска browser/check/build и без изменения dist.

- ADR0057: основной источник prog/artifacts/anthropic-ui-kit-2026-11-05/src; base.css задаёт body 16px/1.5 выбранного семейства, h1 600/1.15, h2 650/1.25, h3 600/1.35. app/styles/tokens.css содержит то же семейство: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; body16/small14/heading27/page37/display54.
- artifacts/design-round4-2026-11-04/anthropic/styles.css и round4.css: body16/1.5, login .r4-auth h1 31px и 27px при max-width600; login hint1.6; Home54/1.13 и36 на узкой ширине. Production адаптации сохранены, без копирования общего stylesheet.
- app/App.tsx оставляет ThemeProvider warm-light-v2/cobalt; установленный @taskstree/voice-ui-kit/styles.css задаёт .tt-react font через --tt-font (Onest). AppLayout.module.css .shell и LoginPage.module.css .card, AccountPage.module.css .page, PasswordPage.module.css .page своего font не задают. Это подтверждённая по source цепочка наследования; runtime значений h1 автор не измерял.
- memory/verification/0063-K06c-login.md уже фиксирует в реальном browser Onest14/22 для login submit и поздний .tt-react reset. Этот отдельный дефект core font/color/focus исправляет K06-css; не выдавать исправление page inheritance за исправление core reset.
- HomePage.module.css .intro/.path уже задают --tr-font-family и явные метрики; AuthRoute.module.css .state уже задаёт полный selected font; NotFoundPage.module.css .empty задаёт selected family, собственные заголовки/описание/ссылки. Эти файлы не требуют исправления семейства и остаются нетронутыми.
- Account h1 уже37/600 (27 на узкой ширине), card h2 20/600; Password h1 уже27/600. Их размер и вес сохранить; недостающие line-height ограничить локальными selectors ниже.

## Scope

Ровно 6 разрешённых файлов относительно prog:

1. apps/web/src/pages/login/LoginPage.module.css — локальная база .card и responsive размер заголовка.
2. apps/web/src/pages/account/AccountPage.module.css — локальная база .page и недостающие метрики собственного текста страницы.
3. apps/web/src/pages/password/PasswordPage.module.css — локальная база .page и метрики собственного header.
4. apps/web/src/pages/login/LoginPage.typography.spec.ts — ровно одна meaningful browser regression через существующие Vitest + Vite + Playwright.
5. memory/verification/0063-K06-typography.md — baseline, RED/GREEN, команды, computed styles и границы проверки.
6. .cache/plan0063/K06-typography.png — один итоговый screenshot настоящего /login desktop.

Generated Vite cache только внутри prog/.cache; дополнительные отчёты/скрипты/screenshots не создавать. Описание, общие status/plan/graph исполнитель не редактирует.

## Constraints

- Только direct ssh taskstree-local с quoted remote command, начинающимся cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Сначала самостоятельно hostname/pwd и актуальные /home/vladimir/AGENTS.md, AGENTS.md, prog/AGENTS.md, status/project, plan0063, ADR0057 и relevant frontend/testing/docker/workflow rules.
- Node/pnpm/browser исключительно Make/Docker; Playbook исключён, Superpowers/Orca не применять. Никаких копий проекта/временных материалов на VM или CLI машине.
- Минимальные локальные CSS declarations, без !important, .tt-react overrides, универсальных descendants/reset, runtime imports из artifacts. Не менять ThemeProvider, AppLayout, global.css, tokens.css, shared/ui, Home/AuthRoute/NotFound, auth forms, JS/TSX приложения, hooks, контракты/API/DB.
- База трёх корней: font-family var(--tr-font-family), font-size var(--tr-font-body), font-weight400, line-height var(--tr-line-height). Допустим эквивалентный локальный font shorthand. Не распространять базу через shell.
- Login h1 сохранить31/600/1.2 desktop, добавить27px при существующем max-width600; description14/1.6 и home-link14 сохранить.
- Account h137/600 и27 mobile: line-height1.15; card h2 сохранить20/600, line-height1.35 для адаптированного card-title уровня. Собственные .header p/.card p явно line-height var(--tr-line-height), чтобы глобальный p1.6 не отменял selected body1.5. Не задавать стили всем h2/p внутри legacy PractitionerCityPanel.
- Password h127/600: line-height1.15; описание header явно body line-height1.5. Не расширять правила на внутренние legacy формы; shared core и hint остаются прежними.
- Сохранить email/контакты, role links и их href, login returnTo/expired/changed, form state/error/pending, keyboard/focus и city panel. Не добавлять регистрации, recovery, demo data в продукт.
- Старые страницы и независимые legacy controls остаются в своём контексте; не исправлять их через текущую задачу. Унаследованная база внутри перенесённой страницы меняется намеренно; сравнить legacy city controls и явно зафиксировать отсутствие нежелательных изменений.
- История/dirty baseline сохраняются. Без dependencies/config, API/DB, commit/push/reset/restore/clean; без перезаписи чужого dist. При трёх неудачах одной проверки остановиться с фактическим счётчиком.

## Проверка

1. До правок записать в report scoped diff/исходные hash read-only файлов: App.tsx, AppLayout.module.css, global.css, tokens.css, HomePage.module.css, AuthRoute.module.css, NotFoundPage.module.css, auth hooks/contracts. Свериться с batch/source freeze и K06c report; не повторять общий build.
2. Единственный it в LoginPage.typography.spec.ts воспроизводит поведение через реальный app router и ThemeProvider, не через синтетический div/копию CSS/Storybook. Образец инфраструктуры: features/auth/model/use-session.spec.ts. Vite createServer c существующим vite.config.ts, loopback port0, cacheDir в prog/.cache; serviceWorkers:block; Playwright Chromium. В finally закрыть browser/server.
3. Все /api/** перехватывать до goto; валидные account fixtures из contracts, unmatched abort + assertion. Не ходить к реальным API/DB. Дождаться document.fonts.ready.
4. Одно поведенческое утверждение regression: перенесённые login/account/password используют selected typography под старым provider, а отдельный legacy контекст сохраняет прежнюю базу. Последовательно проверить guest /login, fixture owner /account, /account/password. Проверять computed family (с нормализацией browser quoting), size/weight/line-height для h1 и description/body; сравнивать с явно ожидаемыми значениями, а не только с наличием custom property. Семейство selected не должно содержать Onest; browser реальный fallback конкретного OS-шрифта не хардкодить. Provider .tt-react должен сохранить исходную legacy family. RED до production CSS должен падать именно на Onest/метриках, GREEN после — пройти. Нельзя чинить regression за счёт K06-css или переписывания ожиданий.
5. Отдельный inline smoke, записанный полностью в report, через make sh: реальные /, /login (normal/expired/changed + chooser открытие/закрытие), /account owner/practitioner/admin, /account/password, guard session error/retry/blocked и неизвестный URL. Использовать fixture подход существующих K06 reports; повторную полную auth suite не создавать. Проверить email/роль/ссылки, field values при chooser close, заметные error/pending состояния; не выводить credentials.
6. На 1440x1000 и390x844 проверить computed typography и отсутствие clipping/overflow. Home/AuthRoute/NotFound сравнить с baseline; это проверка сохранности, не повод расширить scope. Сравнить неперенесённый маршрут /public/locations и legacy PractitionerCityPanel controls с baseline по family/size/line-height/focus; при неожиданном изменении вне page body остановиться и сообщить координатору. Narrow viewport — component responsive check, не приёмка отложенного mobile продукта.
7. После обоих пакетов K06-css/typography в реальном app проверить login h1/body и submit: страница имеет selected family, core button сохраняет выбранные собственные font/color/focus. Совместное подтверждение не означает, что typography исполнитель исправлял core.
8. PNG сохранить после GREEN на /login, визуально просмотреть и описать отсутствие clipping. В report привести before/after computed table, выбранный источник каждой метрики, RED/GREEN output, read-only hashes, ограничения fixtures и real writes0.

## Done when

- Только 3 page CSS исправлены; остальные уже правильные страницы и legacy/global/core файлы сохранены.
- Selected typography подтверждена computed styles реального приложения; одна regression имеет честный RED/GREEN; legacy контексты сохранены.
- Выполнены через прямой SSH из корня TakeRoom:
  - make -C prog test F=apps/web/src/pages/login/LoginPage.typography.spec.ts → RED до CSS, GREEN после.
  - make -C prog check → PASS (один согласованный gate после source-ready).
  - make -C prog sh со stdin inline Node/Playwright smoke → PASS; точный скрипт и фактическая команда в report. Использовать Vite dev server по модели regression, не rebuild shared dist.
  - git -C prog diff --check -- apps/web/src/pages/login/LoginPage.module.css apps/web/src/pages/account/AccountPage.module.css apps/web/src/pages/password/PasswordPage.module.css apps/web/src/pages/login/LoginPage.typography.spec.ts memory/verification/0063-K06-typography.md → PASS; новые untracked text files проверить на terminal newline/trailing whitespace через Make/Docker.
- Report и один PNG существуют на local внутри scope. Итог: Done/Changed/Verified/Memory/Noticed, not fixed/Questions; host/cwd, пути, source/compute границы и ограничения. После одной реализации завершиться, не запускать следующую задачу и не делегировать.

## Уточнение координатора после runtime smoke

2026-11-05: smoke1 доказал, что legacy CityPanel input наследует selected16/24 вместо baseline Onest14/22 от новой .page. Это нежелательное изменение unmigrated control, не изменение expected. Разрешена локальная декларация font в существующем AccountPage.module.css только на .page > section.card: это единственный прямой section со старым CityPanel, action cards вложены в .cards. Сохранить реальные legacy token family и baseline metrics до отдельного city migration. Не менять TSX/global/feature CSS/controls. После correction — адресная city preservation и связанные typography checks, финальный build координатора. Core coexistence142 и legacy16 уже PASS на неизменных core; не повторять их без нового основания.
