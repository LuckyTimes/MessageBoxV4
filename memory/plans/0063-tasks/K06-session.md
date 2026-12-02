# K06-session — Остановить повторную загрузку ошибочной сессии

Status: In progress — separate executor.
Parent: plan0063 / K06a acceptance blocker. Date: 2026-11-05.
Автор описания: отдельный агент k06_session_description; код и проверки исправления не выполнялись.

## Goal

Устранить бесконечное чередование pending/remount и запросов GET sessions/current после начального 403/503, чтобы AuthRoute устойчиво показывал отказ доступа или ошибку с явным повтором. Сохранить права, 401 redirect, безопасный returnTo, обычное обновление сессии при фокусе/заданном интервале и восстановление после явного retry.

Это существующий дефект, подтверждённый K06a на прежней и новой оболочке. Координатор признал исправление необходимым для приёмки уже заявленных error/retry сценариев, без расширения продукта. Принятие этой задачи не означает завершение дизайна K06 или всего plan0063.

## Scope

Все пути относительно /home/vladimir/Documents/TakeRoom/prog на taskstree-local. Ровно три разрешённых файла:

1. apps/web/src/features/auth/model/use-session.ts — минимальная настройка поведения errored query при повторном mount.
2. apps/web/src/features/auth/model/use-session.spec.ts — ровно один meaningful regression через существующие Vitest/Vite/Playwright.
3. memory/verification/0063-K06-session.md — исходное состояние, red/green evidence, точные команды/inline browser script, результаты, ограничения и host/cwd.

Не менять AppLayout, AuthRoute, query-client, currentAccount/http-client, маршруты, CSS, публичные exports, существующие тесты, dependencies/config/Makefile. Не создавать новые fixture/server/helper files. Для временного browser script использовать stdin make -C prog sh и сохранить его текст в verification. Кэш тестового Vite допускается только в существующем prog/.cache, отдельно по задаче; generated web dist при обоснованной сборке — штатный ignored output.

Общие plan/status/dashboard и это описание ведёт координатор. Перед созданием нового spec/report убедиться, что пути не заняты чужой работой. Перед изменением hook дождаться завершения K06a исходных сравнений/проверок либо получить от координатора явное разрешение на изменение общей ревизии.

## Verified evidence

- Проверены host=vladimir-CompName, cwd=/home/vladimir/Documents/TakeRoom.
- K06a evidence: memory/verification/0063-K06a-shell.md, секции Initial session error diagnostic и Baseline comparison results. Current при 403/503: 242/226 GET за 1.5 s; baseline старых AppLayout.tsx/CSS: 194/221 GET за 1.5 s. В обоих случаях body остаётся «Проверяем сессию…». Все API перехвачены, реальных backend-запросов не было. Baseline получен in-memory Vite load override записанных исходников, current bundle восстановлен; исходники не откатывались.
- AppLayout/Shell и AuthRoute наблюдают один sessionKey. Shell снимает Outlet при session.isPending. useSession задаёт retry:false, staleTime:0, refetchOnWindowFocus:true, refetchInterval, но не retryOnMount.
- Установлены @tanstack/react-query и query-core 5.105.0. Проверенный путь: node_modules/.pnpm/@tanstack+query-core@5.105.0/node_modules/@tanstack/query-core/src.
- types.ts:599–606: retryOnMount существует, default true; false запрещает retry на mount, если query содержит error.
- queryObserver.ts:878–889, shouldLoadOnMount: enabled + data===undefined загружаются, кроме status===error && retryOnMount===false. onSubscribe (около117) вызывает shouldFetchOnMount. Это отдельный механизм от retry:false.
- shouldFetchOnMount (около899) сохраняет отдельную ветку refetchOnMount для имеющихся данных. Настройки window focus и interval здесь не изменяются; explicit result.refetch остаётся отдельным вызовом.
- currentAccount превращает только HttpError401 в null; 403/503 пробрасываются. AuthRoute различает403 denied, прочие errors/retry и null redirect. Эти ветки сохраняются.
- Существующий проектный образец браузерной регрессии без новых пакетов: features/practitioner-city/model/use-practitioner-profile.spec.ts и features/view-holding/ui/HoldingDetails.spec.ts. Они используют Vitest it/expect, Vite createServer, Playwright chromium, API interception и finally cleanup. Root Makefile поддерживает make test F=<path>; полный auth-browser-probe здесь не нужен, он работает с настоящими данными.

## Constraints

- Одна задача — один новый исполнитель. Не делегировать и завершить работу после результата; не начинать K06b+.
- Каждая проектная команда — прямой ssh taskstree-local, один quoted remote command начинается cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false, без Bash. Самостоятельно hostname/pwd и актуальные /home/vladimir/AGENTS.md, AGENTS.md, prog/AGENTS.md перед чтением.
- Все чтения, анализ, правки, тесты, browser и артефакты только SSH local внутри проекта. Node/pnpm/browser только существующий Make/Docker, включая make -C prog sh stdin. VM только agent/model/auth; никаких копий проекта/credentials и дополнительных sandbox.
- Прочитать status/project, plan0063, relevant workflow/frontend/code-quality/security/testing rules и K06a evidence. Playbook исключён, Superpowers/Orca не применять.
- Сохранять постоянные блоки и чужой dirty baseline. Без API/DB/deps/config, commit/push/reset/restore/clean. Не запускать auth-probe, auth-browser-probe или DB fixtures; все browser API перехватить до navigation.
- Не менять security semantics: 403 не превращать в null/guest, 401 не превращать в generic error, не расширять safeReturnTo allowlist, не показывать protected children при ошибке.
- Не подавлять lint/types, не менять глобальные QueryClient defaults и не добавлять бесконечные/скрытые retries, новые timers, local state, cache clearing или ErrorBoundary ради маскировки loop.
- Минимальное подтверждённое решение: retryOnMount:false только в возвращаемых useSession query options. Остальные options/key/queryFn/return type и useLoginRedirect/clearSession оставить прежними. Не вводить отдельный options factory или публичный API ради одной строки.
- Изменение намеренно сохраняет errored session при remount до явного retry/focus/существующего interval, вместо непредусмотренного mount storm. При focus или настроенном interval обычный существующий запрос разрешён; запрещается только самоподдерживающийся remount loop.
- Ровно один regression test пользовательского поведения, не проверка текста исходника или наличия boolean. Не писать тесты внутренностей TanStack. Отдельные дополнительные acceptance cases выполняются inline browser script, не новой suite.
- Не ослаблять assertions ради PASS. Различать ожидаемый red до фикса, ошибки тестового сценария и дефекты продукта. После трёх неудачных попыток исправить одну проверку остановиться и передать координатору факты; историю не сбрасывать новым именем.

## Work

1. Зафиксировать Git status, исходный hook и SHA256 сохраняемых AuthRoute/AppLayout/query-client/currentAccount/http-client/router в verification. Подтвердить отсутствие параллельной записи этих источников.
2. Добавить один it в use-session.spec.ts по существующему browser regression паттерну. Запускать настоящее приложение с текущими Shell/AuthRoute/useSession через Vite, а не переписанный toy observer. Все /api/v1/** перехватывать, неизвестные запросы считать ошибкой. Fixtures соответствуют существующим AccountResponse/ApiError.
3. Регрессионный сценарий: открыть защищённый /account с начальным503, дождаться устойчивого сообщения ошибки и доступной кнопки «Повторить»; убедиться, что protected account content отсутствует, число GET не растёт в коротком окне наблюдения после error. Перевести mock current session в валидный owner200, нажать существующий retry и дождаться private account UI. Проверить завершение pending и отсутствие нового request storm. Один сценарий одновременно воспроизводит дефект и проверяет recovery.
4. Учитывать StrictMode: initial mount может давать отменённый запрос. Не привязывать regression к хрупкому «ровно один GET с navigation»; зафиксировать реально установившийся счётчик после error и подтвердить его неизменность, исключив focus/interval в этом окне. Не использовать завышенный произвольный предел, допускающий заметный storm. Не заменять assertion простым wait, screenshot или проверкой исходного boolean.
5. До изменения hook один раз запустить адресный regression и сохранить ожидаемый FAIL текущей реализации. Никаких откатов чужого кода. Затем добавить только retryOnMount:false и повторить тот же regression до PASS. Форматировать только затронутый hook/spec; не повторять успешный test после чистого formatter-only изменения по rules/testing.
6. В inline browser acceptance подтвердить:
   - cold403 на защищённом route → устойчивый «Доступ запрещён», отсутствие protected data, bounded/stable request count;
   - cold503 → ошибка/retry, стабильный счётчик; первый явный retry при продолжающемся503 даёт конечную ошибку, без storm; следующий retry при200 восстанавливает доступ;
   - cold401 → существующий /login redirect и сохранение только разрешённого safeReturnTo (использовать разрешённый booking route/query, не произвольный /account?...);
   - authenticated role mismatch200 → существующий denied, без изменения ролей и без storm;
   - реальное blur/focus browser lifecycle после смены mock503→200 вызывает сохранённый focus refetch и recovery. Не заменять фокусный сценарий ручным refetch из test;
   - существующий refetchInterval у useSession callers сохраняется: проверить вызовы и значение options source review; если в текущем router есть доступный interval consumer, проверить его адресно. Не менять интервал ради теста и не добавлять новый production consumer.
7. Для interval/focus проверок не утверждать больше, чем выполнено: source сохранность interval — не browser time-based evidence. Записать ограничения явно.
8. Выполнить default make check и scoped diff/whitespace. Общую web build проводить только если browser acceptance использует built bundle; Vite-backed regression сам по себе не требует повторной полной сборки. Согласовать использование dist с координатором, чтобы не менять ревизию чужой текущей проверки.
9. В finally закрыть browser/context/server, без открытых dev services или внешних запросов. Передать отчёт координатору; принять K06a error/retry после нового evidence должен координатор.

## Done when

- В hook добавлен только подтверждённый retryOnMount:false; права, 401 handling, keys/queryFn/focus/interval и explicit retry не изменены.
- Один регрессионный test падает до исправления по воспроизводимой причине и проходит после; нет новых зависимостей, config или test framework.
- Ошибки403/503 показываются устойчиво, pending завершается, GET не растут из-за remount; retry/focus recovery,401 redirect и role mismatch проверены без API/DB записей.
- Команды только через SSH из корня TakeRoom:
  - make -C prog test F=apps/web/src/features/auth/model/use-session.spec.ts → ожидаемый RED до hook change, затем GREEN.
  - make -C prog check → PASS.
  - make -C prog sh с inline Node/Playwright по Work → PASS для заявленных cases; точный script/output в verification.
  - git -C prog diff --check -- apps/web/src/features/auth/model/use-session.ts apps/web/src/features/auth/model/use-session.spec.ts memory/verification/0063-K06-session.md → PASS. Новые untracked spec/report дополнительно проверить whitespace/newline inline Node через Make/Docker.
- Сохраняемые source hashes совпадают; только три scoped файла изменены. Report содержит counts/timing, реальные статусы, red/green, точные команды, host/cwd и ограничения.
- Это исправление session error behavior, не завершение UI migration. Parent/status/dashboard не изменяются исполнителем. Финальный отчёт: Done / Changed / Verified / Memory / Noticed, not fixed / Questions.
