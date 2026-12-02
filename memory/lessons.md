# Lessons

One line per lesson: `YYYY-MM-DD — <rule in imperative form> (why: <short reason>)`.
Add only after the same mistake happened twice. Promote general lessons into `rules/`.

- 2026-10-29 — Import DI-injected classes as values, never `import type` (why: Nest DI metadata becomes `Object`).
- 2026-10-29 — Mount Postgres 18 volume at `/var/lib/postgresql` (why: PGDATA moved in 18; data lost otherwise).
- 2026-10-29 — Target compose services by name (`http://api:3000`), never `localhost`, inside containers.
- 2026-11-12 — Принимай задачу по её Goal/Scope/Done-when и переходи к следующей с новым исполнителем; не добавляй общую интеграцию и обратные условия от задач-потребителей (why: повторное указание владельца о подходе prog).
- 2026-11-12 — Не превращать небольшую задачу в цепочку согласований кэша/формата/проверок: после определения scope исполнитель автономно делает правки и целевые проверки, координатор принимает конечный результат; успешные проверки повторять только при конкретной причине.

- 2026-11-13: Fixture source can contain real credential-shaped synthetic literals. Treat seed/auth fixtures and Makefile credential recipes like private credential files: inspect path/hash or explicitly safe declarations/signatures; never print whole bodies, raw stdin, IPC or logs. Two MB4-044 output deviations recorded without values.
- 2026-11-14 — В credential-bearing Makefile не выводи совпавшие строки команд: используй уже известную цель; при необходимости извлекай только имя цели из строки без начального whitespace и никогда её recipe (why: root и исполнитель повторно вывели фиксированные synthetic credentials при диагностическом grep/нестрогом разборе; значения не сохраняются в отчётах).

- 2026-11-14 MB4-040 повтор sensitive-source output: worker bounded access.ts read included one fixed synthetic credential literal (value not retained here). Never print full/bounded sensitive auth fixtures or credential-bearing Make recipes; inspect only filtered metadata/function names or hash-preserving safe excerpts. Parent and workers must enforce this before every read. No real credentials reported exposed.

- 2026-11-16: После повторных ошибок SSH quoting экранировать весь remote command одной POSIX quote-функцией; не вставлять неэкранированные апострофы в текст внутри SSH-аргумента. Скрипты и все записи остаются на local внутри проекта.

- Orca terminal prompts: long pasted text may remain in composer despite --enter. Keep bootstrap below500 ASCII characters and point to full SSH-local dispatch; check actual subsequent commands. If paste remains after final turn, send a separate empty --enter to submit it.
