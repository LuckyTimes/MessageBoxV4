# Аудит реализованного TakeRoom — 2026-11-02

## Goal
Независимо проверить реализованную часть TakeRoom по актуальным требованиям prog и сообщить владельцу подтверждённые дефекты и ограничения.

## Scope
Read-only review apps/api, apps/web, packages/contracts, migration/config/runtime tooling и относящихся к ним правил/планов/ADR.
База: HEAD 5008bab3211fef23af01ae27b76976a81fcdd10e плюс текущее рабочее дерево, включая уже существующие исправления прошлого ревью. Различать опубликованное и pending.
Записываемые материалы: этот план, memory/project-audit-2026-11-02.md, одна итоговая запись memory/status.md, логи .cache/audit-2026-11-02/.

## Constraints
Вся работа через SSH taskstree-local, cwd /home/vladimir/Documents/TakeRoom; shell /bin/sh, без Bash; tooling только Docker через Make.
Без исправлений продукта, dependencies, миграций существующей БД, reset/restart demo, commit/push. Чужие изменения сохраняются.
Playbook не применяется. Не создавать временные тестовые файлы; использовать существующие целевые проверки и inline-пробы.
B008/DST, B009/media и ещё не реализованные milestone не считаются дефектами.
Не выводить секреты.

## Done when
- Проверены требования и текущая реализация по правам/публикации, UI, расписаниям/деньгам/доступности, инфраструктуре и цепочке миграций.
- Запущен make check и необходимые существующие targeted checks; результаты и ограничения явно записаны.
- Каждое итоговое замечание содержит приоритет, точный код, сценарий и доказательство.
- Выводы сообщены владельцу, память обновлена.

## Progress
- [x] Host/cwd, инструкции, scope и HEAD проверены.
- [x] Независимый review и целевые проверки.
- [x] Перепроверка findings, итоговый отчёт и память.

## Result
R1/P2 stale city/timezone cache; R2/P2 location search retry; R3/P3 admin creation session activity.
check/config/build PASS; targeted280/280, authHTTP23/23, publication17/17 PASS.
Known K1 migration overlay differs from published chain; no existing DB migration performed.
Report: memory/project-audit-2026-11-02.md. Source unchanged, no commit/push/demo restart.
