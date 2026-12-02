# Исправление аудита 2026-11-02 и публикация

## Goal
Исправить R1/R2/R3 и устранить риск K1 в согласованном объёме без публикации отложенных media; проверить и отправить scoped commits в GitHub.

## Scope
- apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts: обновление зависимых profile/schedule caches; один regression spec.
- apps/web/src/features/location-editor/model/use-address.ts: настоящий retry города/адреса; один regression spec.
- accounts session/create либо admin-account-creation controller: учёт активности создания; один regression spec.
- Migration history/preparation: отдельная проверка K1, неизменяемая опубликованная цепочка; точное решение записать после анализа.
- Этот план, memory/project-audit-2026-11-02.md, memory/status.md.
- Только необходимые дополнительные test fixtures в рамках указанных регрессий.

## Constraints
Все команды SSH taskstree-local, cwd /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false, без Bash.
Docker toolchain только Make. Отдельные local worktrees .cache/audit-fixes-2026-11-02/{ui,auth,migration,publication}; Orca relay ECONNREFUSED, Orca state не меняется.
Без новых зависимостей/API/config, без reset/restart/migration существующей demo-БД, без force-push. Чужие pending сохраняются.
Одна регрессия на дефект; published tree проверяется отдельно от dirty working tree.
Разрешение commit/push — прямое поручение пользователя «Все исправь и залей на гит».

## Done when
R1–R3 RED→GREEN, общий make check и точечные связанные HTTP проверки PASS.
K1 имеет проверенное безопасное решение с явно указанными границами.
Review scoped diff, commit(s), обычный push и проверка remote SHA. Отчёт и status обновлены.

## Progress
- [x] Проверены host/cwd/AGENTS, создано разделение worktrees.
- [x] R1/R2 UI и R3 session fix, regression checks.
- [x] K1 migration compatibility guard (legacy chains are not rewritten).
- [x] Exact publication-tree checks, review, commits/push/remote SHA.

## K1 decision
Параллельные М33/М29 уже добавляют0014/0015 в pending overlay. Их чужую цепочку не заменяем и не публикуем; media/B009 не расширяем.
Исправление риска: Makefile + scripts/migration-history.mjs + один node:test. Сравнение Git HEAD prefix и applied prefix по tag/timestamp/hash, monotonic additions; mismatch блокирует migrate.
Actual DB0000–6 проверена READ ONLY и совместима с canonical history. Миграции не применялись.

## Verification
Working/exact-tree check PASS. Regression R1/R2/R3:3/3; K1:1/1; contracts/API build PASS.
AuthHTTP23/23, admin create6/6, location-editor browser11/11, owned cleanup/JS0 PASS.
Independent review9 files PASS. Evidence .cache/audit-fixes-2026-11-02/.

## Publication
Code published to GitHub LuckyTimes/TakeRoom main:0d29bd381978ecb45bd43bae5d029d6d1c6123d6; remote SHA confirmed.
Commits: c9fec40 R1, b901eb9 R2, 8ee4a11 R3, 0d29bd3 K1 guard.
All nine committed source/test/Make files byte-match the independently checked publication tree.
No SQL/meta/dependencies/foreign pending were published. Demo unchanged.
