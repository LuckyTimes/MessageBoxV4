# MB4-064 — BLOCKED

## Done

Опубликована защитная проверка срока private media lease. Подтверждение на границе прежнего срока отклоняется, локальная media leg закрывается.

## Changed

- `apps/api/src/modules/calls/infrastructure/private-call-media-leg.ts` — проверка срока до запроса и после его завершения. SHA-256 `41bfab041b007507d8c1df523b41103f691afb029b15eb03776e1e6431610ac7`.
- `apps/api/src/modules/calls/infrastructure/private-call-media-leg.spec.ts` — один unit-тест с управляемыми часами и подставными зависимостями. SHA-256 `27b6e4e35de48da984d4345a905c0d966275e55b3f4150cea1cec35831a3eaf9`.
- Preimage `.cache/messagebox-v4/MB4-064/private-lease-expiry-20261202/private-call-media-leg.before.ts` с SHA-256 `d338352325796fd3852a27122eee25b8a196151eb98b6a4786133b9b510c4956`. Ревью точного diff `.cache/messagebox-v4/MB4-064/private-lease-expiry-20261202/changes.diff` с SHA-256 `cf06fc6ddb3867a6cdc22db8015c66ddca7044f07c9775f6e9a448b7cbef3c01`.

## Verified

- SSH `taskstree-local`, hostname `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+/prog`.
- Хеш предыдущей квитанции совпал с указателем MB4-064 в очереди. Все пять непосредственных зависимостей DONE.
- `git apply --check` и побайтовая сверка двух опубликованных файлов прошли. Хеши совпадают с манифестом unit runner.
- `make SHELL=/bin/sh test TASK_ID=MB4-064 RUN_ID=private-lease-expiry-unit-20261202 SEED=MB4-D10-1 F=apps/api/src/modules/calls/infrastructure/private-call-media-leg.spec.ts` → PASS 1/1, exit 0. Журнал `.cache/messagebox-v4/MB4-064/private-lease-expiry-20261202/unit.log`.
- `make SHELL=/bin/sh check` → PASS, exit 0. Журнал `.cache/messagebox-v4/MB4-064/private-lease-expiry-20261202/check.log`.
- `make SHELL=/bin/sh mb4-api-check` → PASS, exit 0. Журнал `.cache/messagebox-v4/MB4-064/private-lease-expiry-20261202/mb4-api-check.log`.
- Vitest использовал подставной драйвер, управляемые часы и локальный Docker tools. Реальные подключения, аккаунты, клиентские данные, production и cutover отложены владельцем.

## Memory

- Общую память и статусы ведёт координатор.

## Noticed, not fixed

- Playbook v3.1 отсутствует в корнях prog и MessageBoxV4+.

## Остаток карточки и владельцы

- BE-038, CH-019. Штатные приватные WA/TG/MAX media drivers и исходящая pre-Start reservation. Владельцы — Calls MB4-063, Connections MB4-049/050/051.
- INT-013. Операции call_media с актуальными правами полного и диалогового iframe, приёмка D05 ingress и очистки credentials. Владельцы — Embed authority MB4-082/083/086/087, Gateway MB4-084.
- QA-031, UI-030. Браузерная очистка и resampling, нативная конвертация PCM. Владельцы — Web MB4-077, Connections MB4-049/050/051.

## Questions

Нет.
