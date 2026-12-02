# K01 verification

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Git root: prog. Date: 2026-11-05.

Scope: only memory/plans/0063-tasks/K01-route-matrix.md and this report. Both absent before creation. Existing dirty baseline includes Makefile, API files, CityPicker and previous memory/artifacts; left untouched. No app/API/DB/dependencies/config/commit/push changes.

Read: applicable AGENTS, current status, project/backlog, workflow/frontend/architecture, plan0063, ADR0057, router/AuthRoute/AppLayout/404, route-matched page and imported feature model/API source paths, Anthropic dispatch and round4/controls/design-plan/feedback/skill-effect, kit exports and relevant components. Source inspection is not runtime or visual acceptance. No browser/new tests/full suite/build run.

Manual JSX review: 40 route objects; 9 without AuthRoute,31 guarded. /rooms/:id/calendar and /account/calendar share PractitionerCalendarPage; own/admin holding and schedule variants remain separate patterns. Pattern wildcard is a route, AppLayout is a pathless wrapper. Demo role ignored for access. Parent data model/business rules retained. Exact consistency script/output and make check output follow below.

## Consistency verification

Command: `ssh taskstree-local` with remote `cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh`, Node stdin below (no saved script):

```js
(function verify(){
const fs=require('fs'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const matrixPath='memory/plans/0063-tasks/K01-route-matrix.md',report='memory/verification/0063-K01-route-matrix.md';
const text=fs.readFileSync(matrixPath,'utf8'),data=JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]),router=fs.readFileSync('apps/web/src/app/router.tsx','utf8');
const routes=[...router.matchAll(/path: '([^']+)'/g)].map(m=>m[1]),design=JSON.parse(fs.readFileSync('artifacts/design-round4-2026-11-04/anthropic/routes.json','utf8')).map(r=>r.pattern);
const sandbox={};vm.runInNewContext(fs.readFileSync('artifacts/design-round4-2026-11-04/anthropic/routes.js','utf8'),sandbox);const jsDesign=Array.from(sandbox.ROUTES,x=>x.pattern);
const sort=a=>[...a].sort();for(const a of [routes,design,jsDesign,data.rows.map(r=>r.route)])assert.equal(new Set(a).size,a.length);
assert.deepStrictEqual(sort(routes),sort(design));assert.deepStrictEqual(sort(routes),sort(jsDesign));assert.deepStrictEqual(sort(routes),sort(data.rows.map(r=>r.route)));
assert.equal(routes.length,40);assert.equal(data.rows.filter(r=>r.guard).length,31);assert.equal(data.kit.length,25);
const names=new Set(data.kit.map(k=>k.name));for(const r of data.rows){for(const n of r.components)assert(names.has(n));assert(r.acceptance.length);assert(r.package);assert(fs.existsSync(r.source))}
for(const k of data.kit){const s=fs.readFileSync(k.story,'utf8');assert(s.includes(k.name),'Story missing component '+k.name);assert(fs.existsSync(k.src))}
for(const p of data.sourceRefs)assert(fs.existsSync(p),'Missing '+p);
const brief=fs.readFileSync('memory/project.md','utf8');for(const m of text.matchAll(/\]\(\.\.\/\.\.\/project\.md#([^)]+)\)/g))assert(brief.includes('id="'+m[1]+'"'),'Missing anchor '+m[1]);
for(let n=1;n<=34;n++)assert(text.includes('| A'+String(n).padStart(2,'0')+' |'));
for(const p of [matrixPath,report]){const s=fs.readFileSync(p,'utf8');assert(s.endsWith('\n'));assert(!/[ \t]+\r?$/m.test(s),'Trailing whitespace '+p)}
const output='PASS: router=40 unique; routes.json=40 unique; routes.js=40 unique; matrix=40 unique; sets equal; guarded=31/public=9; kit=25; all component/story/source paths exist; story component references present; brief anchors and A01–A34 present; whitespace/newlines PASS.';
fs.appendFileSync(report,'\n## Consistency verification\n\nCommand: `ssh taskstree-local` with remote `cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh`, Node stdin below (no saved script):\n\n```js\n('+verify.toString()+')();\n```\n\nOutput:\n\n```text\n'+output+'\n```\n\nMatrix SHA256: `b1e97a797b209574721ca58d576c6e85a9ebe613b36f88677ee06e226384af94`.\n');
console.log(output);
})();
```

Output:

```text
PASS: router=40 unique; routes.json=40 unique; routes.js=40 unique; matrix=40 unique; sets equal; guarded=31/public=9; kit=25; all component/story/source paths exist; story component references present; brief anchors and A01–A34 present; whitespace/newlines PASS.
```

Matrix SHA256: `c6953a99d38d6400aa29d333ca2686647c1948caea9f8d27a526226cbae11da0`.

## make check

Command: make -C prog check (through SSH, project cwd).

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm run check
$ pnpm run typecheck && pnpm run lint
$ pnpm -r --if-present run typecheck
Scope: 3 of 4 workspace projects
packages/contracts typecheck$ tsc -b
packages/contracts typecheck: Done
apps/api typecheck$ tsc --noEmit -p tsconfig.json
apps/web typecheck$ tsc --noEmit -p tsconfig.json
apps/api typecheck: Done
apps/web typecheck: Done
$ eslint . --cache --cache-location .cache/eslint/
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 0
```

## Final result

- Scoped git diff check through SSH: `git -C prog diff --check -- memory/plans/0063-tasks/K01-route-matrix.md memory/verification/0063-K01-route-matrix.md` → exit0. Both documents untracked; this alone does not validate their whitespace.
- Final Node stdin via `make -C prog sh` checked final newline and trailing whitespace in both documents → PASS.
- Matrix A34 explicitly spans R01–R40 and K19 persistence; no UI-specific server invariant claimed executed.
- `make -C prog check` → PASS once, typecheck contracts/api/web and ESLint. No repeat after documentation-only final note.
- K01 created only the two scoped documents. Common plan/status/dashboard left to coordinator. Source/API/DB/config/dependencies untouched; no commit/push.
- Limitations: source traceability, not functional, visual, real-data or A01–A34 runtime acceptance. Future implementation must retain guards and API semantics; lint/typecheck does not prove server invariants.
- Open nonblocking question: final slogan remains owner decision. Demo-only registration/new filters/media are out of scope, not blockers for preserving current behavior.
