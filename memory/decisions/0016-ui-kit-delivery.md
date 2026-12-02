# 0016. Поставка UI-kit TasksTree в TakeRoom

- Status: Accepted (способ поставки в рамках поручения M05); React compatibility для используемых компонентов проверена браузером dev/Storybook.
- Date: 2026-11-01
- Related: ADR 0013
- Authority: поручение подготовить M05 и запустить работу; явный ответ владельца сохранить React 19.3.1 и проверить UI-kit.

## Context
UI-kit обязателен по ADR 0013. Его готовый dist 3.0.0 требует React/react-dom 19.2.8, TakeRoom использует 19.3.1. Source tooling TasksTree требует Node 22; переносить этот toolchain или менять исходный проект нельзя.

## Decision
- Поставлять неизменённый готовый dist из /home/vladimir/Documents/TasksTree/design-system/voice-ui-kit/ как vendor/voice-ui-kit-3.0.0.tgz. SHA256: 8d71604c41ec2a8f18682552a79abcf235f7a8718cd279234fd9016581e23498.
- Архив создаётся tar с сортировкой, mtime=1970-01-01, owner/group=0 и корнем package. Его manifest и код не исправляются.
- React/react-dom 19.3.1 остаются. Для browser-проверки Vite dedupe обеспечивает одну копию React. Только после успешного smoke допускаются scoped peerDependencyRules.allowedVersions для @taskstree/voice-ui-kit@3.0.0>react и >react-dom, только 19.3.1.
- Storybook и @storybook/react-vite 10.6.2 как в TasksTree, адаптированные main/preview используют framework react-vite и ThemeProvider warm-light-v2/cobalt; тот же установленный UI-kit используется приложением и stories. Только каталог используемых компонентов, без чужих fixtures, addon-vitest и тестовой инфраструктуры.
- Chromium из установленного Playwright M06; ручные browser probes через make sh, результаты .cache/m05. Новые тестовые исходники не создаются.

## Alternatives considered
- Снижение React до 19.2.8 — владелец выбрал сохранение 19.3.1.
- Копирование source workspace — затягивает Node 22, отдельные tooling/config и большое число файлов.
- Независимый UI-kit — противоречит ADR 0013.

## Consequences
Runtime образ web не зависит от TasksTree. Обновление UI-kit требует нового архива/checksum и повторной проверки. Browser smoke подтверждает только используемые компоненты, не совместимость всего каталога.
Storybook manifest из TasksTree подтверждает peer React ^19 и Vite ^8.
Формат scoped peer exception: https://github.com/pnpm/pnpm/blob/main/pnpm/docs/settings/peer-dependencies.md.
