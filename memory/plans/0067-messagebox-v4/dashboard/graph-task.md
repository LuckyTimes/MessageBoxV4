# Задача: читаемый граф зависимостей MessageBox как в TakeRoom
- Дата: 2026-11-09. Статус: выполняется.
- Поручение владельца: граф неудобен, сделать по примеру TakeRoom. Изменяется только дашборд плана, не продукт V3/V4.
- Исполнитель: graph_redesign; координатор проверяет браузером и обновляет memory/status.
## Goal
Граф103задач/472связей — основное представление, большая вертикальная карта сверху вниз, понятные связи, цвета эпиков, детали справа. Эталон: TakeRoom/prog/memory/plans/0002-development-map.html, дополнительно0046-ui-modernization.html.
## Scope
READ target dashboard/index.html, dashboard/tasks-data.js, ../tasks.json, ../specification.md; source TakeRoom reference HTML/readme/rules only.
WRITE exact target paths under prog/memory/plans/0067-messagebox-v4/dashboard/: index.html, graph.js, graph-layout.js, graph.css, README.md. New JS/CSS only if needed to keep responsibilities/file≤300lines. No new deps/configs. Root owns graph-task.md, status and review artifacts.
Baseline reviewed source data tasks.json SHA95f65fea9b8c47c44611cc5f4d17d28ec50dddabd6fe9d4de0a9d518c93e1068. Don't edit tasks.json, tasks-data.js, taskfiles, spec, audits or TakeRoom. Do not copy TakeRoom statuses/content.
## Constraints
All operations ONLY direct ssh taskstree-local with single quoted remote command starting cd -- verified root /home/vladimir/Documents/MessageBoxV4+ or /home/vladimir/Documents/TakeRoom (read-only). shell=/bin/sh login=false; no Bash, VM project files/temp/artifacts, extra sandbox, source secrets, auth copy, commits. Each agent independently hostname/pwd and current AGENTS including parent; preserve all permanent SSH rules. TakeRoom excludes Playbook: obey root AGENTS. Requested executor gpt-6-astra ultra per TakeRoom reference project instructions; actual attestation unknown. Maxdepth1, atomic no delegates, N3.
## Requirements and Done-when
- Reference-like compact header/toolbar, large scrollable SVG canvas, dotted subtle background, details right (below on narrow screens), no dashboard metrics/menus pushing graph offscreen.
- Default graph view. Graph nodes topological top-to-bottom, color by epic, wrapped readable titles not single truncated29characters. No overlaps. All103nodes/all472edges preserved and correct arrow direction.
- Selection highlights direct prerequisites/dependents; control to include full transitive chain; unrelated nodes/edges muted. Clicking dependencies navigates and centers selected node; keyboard Enter/Space works.
- Search by task ID/title highlights and jumps between results, explicit empty state; epic selection supports orientation without silently deleting dependencies.
- Zoom±, readable zoom range, fit width, reset, start/end navigation; preserve visual center on zoom. Pan/scroll works. Explain stages are dependencies not dates.
- Task panel: ID/title/status/epic, summary, full acceptance, dependency buttons and external taskfile links. Mark all tasks planned/awaiting decision accurately; no fake progress.
- file:// compatible, no CDN/network fetch/assets. DOM insertion safe textContent/createElement.
- Root validates through local Orca browser: data unchanged, counts/edges/geometry, search+jump, selection/chain, zoom controls, screenshot usability. No product tests or server starts needed.
