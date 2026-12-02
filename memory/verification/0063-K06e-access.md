# K06e access verification

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Date: 2026-11-05.

Implemented; shared quality gate and final browser probe PASS.

## Dependency baseline SHA256

efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
d4e69945df157f1258f2d4016deb2d4d0ed5e126e1fba7542ccfb471ee421bbc  apps/web/src/app/AppLayout.tsx
c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333  apps/web/src/features/auth/model/use-session.ts
fe2eae6a6604acf8ee435d1e824399350e985b84f826bfe62a469f7f71701393  apps/web/src/features/auth/api/auth.ts
433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037  apps/web/src/shared/booking-context/login-return.ts
efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895  apps/web/src/shared/booking-context/booking-context.ts
ce7cdae5926388d314f8496f97bff2bbf0561ffd10152e2ed94083525bd8c159  apps/web/src/shared/api/http-client.ts

## Browser output

```text
1440x1000 and 390x844: denied/error/retry/guest+owner404/layout/focus/SPA PASS
Role mismatch owner-only/admin-only, no protected feature requests PASS
All three roles on unrestricted password route PASS
Unsafe account returnTo rejected, redirect replace/back PASS (spec expectation corrected by coordinator)
Allowlisted booking returnTo+query preservation, unknown query dropped PASS
Delayed shell pending/no Outlet then authorized children PASS; AuthRoute pending source-only
Dependency SHA256 unchanged; whitespace/newline PASS; JS/unexpected API/requestfailed 0; real writes 0
```

## Shared quality gate

Coordinator gate: [0063-K06-batch.md](0063-K06-batch.md). Shared check attempt2 PASS; web build PASS; Storybook build PASS; session regression 1/1 PASS. This agent did not repeat those commands or mutate dist. Shared source manifest: .cache/plan0063/K06-batch-source-sha256.json, 472 files, digest 5d37e968f209a6a840ae1294b38733ff77a45daf0169057e003d259d27a7cf70.

## Scope and source review

Only AuthRoute.tsx, AuthRoute.module.css, NotFoundPage.tsx, NotFoundPage.module.css, this report and the scoped PNG were edited. No hooks, API, contracts, router, navigation, configs, dependencies or DB changes. Original guard order/conditions, refetch, children and Navigate replace preserved. AuthRoute pending inspected in source: main role=status, accessible text and aria-hidden Skeleton; initial runtime pending belongs to AppLayout (no Outlet). changed/expired reasons remain in hash-unchanged hook; no claim of runtime coverage here.

Spec correction agreed by coordinator: account/password is outside safeReturnTo allowlist, and arbitrary probe/return query keys are deliberately rejected. Browser asserts /login without returnTo for that path and preservation of allowed start/end on rooms/:id/book. This is existing behavior, not a changed requirement in code.

## Commands and attempts

All commands via ssh taskstree-local, quoted remote command starting cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh login=false. Initial hostname/pwd: vladimir-CompName and /home/vladimir/Documents/TakeRoom.

Formatting: make -C prog sh stdin: pnpm exec prettier --write apps/web/src/app/AuthRoute.tsx apps/web/src/app/AuthRoute.module.css apps/web/src/app/NotFoundPage.tsx apps/web/src/app/NotFoundPage.module.css → PASS.

Browser attempt1 failed final unexpected-API assertion because Enter→Home legitimately requested public locations/equipment. Those requests were aborted, real backend calls zero. All earlier assertions passed. Attempt2 below added contract-parsed empty fixtures only on Home and passed. No product source fix.

Final browser command: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh', stdin node --input-type=module with this exact inline script:

```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
const requireWeb = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(requireWeb.resolve('vite'));
const { AccountResponse, ApiError, LocationSearchResponse, EquipmentListResponse } = await import(requireWeb.resolve('@app/contracts'));
const report = 'memory/verification/0063-K06e-access.md';
let web, browser;
const results = [], errors = [], unexpected = [], failed = [];
const account = type => AccountResponse.parse({ id:'11111111-1111-4111-8111-111111111111',type,email:'fixture@example.test',status:'active' });
async function scenario(role, path, run, viewport={width:1440,height:1000}, delay=0) {
 const context = await browser.newContext({viewport});
 const page = await context.newPage(); page.setDefaultTimeout(10000);
 let status=typeof role==='number'?role:200, requests=0;
 page.on('pageerror', e=>errors.push(e.message));
 page.on('requestfailed', r=>failed.push(r.url()));
 await page.route('**/api/**', async route=>{
  const r=route.request(), u=new URL(r.url());
  if(u.pathname==='/api/v1/auth/sessions/current' && r.method()==='GET'){
   requests++;
   if(delay) await new Promise(r=>setTimeout(r,delay));
   const body=status===200?account(typeof role==='string'?role:'owner'):ApiError.parse({error:{code:'MOCK',message:'Fixture status'}});
   await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
   } else if(r.method()==='GET' && new URL(page.url()).pathname==='/' && ['/api/v1/public/locations','/api/v1/catalogs/equipment'].includes(u.pathname)) {
   const body=u.pathname.endsWith('equipment')?EquipmentListResponse.parse({items:[]}):LocationSearchResponse.parse({items:[],total:0});
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  } else {unexpected.push(r.method()+' '+u.pathname);await route.abort();}
 });
 try {
  await page.goto(base+path);
  await run(page, {allow:()=>{status=200;}, requests:()=>requests});
 } finally {await context.close();}
}
async function layout(page,title) {
 await page.getByRole('heading',{name:title,exact:true}).waitFor();
 assert.equal(await page.locator('main').count(),1);
 assert.equal(await page.locator('h1').count(),1);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}
try {
 web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',build:{outDir:resolve('apps/web/dist')},preview:{host:'127.0.0.1',port:0,proxy:{}}});
 const address=web.httpServer.address(); assert(address && typeof address!=='string');
 globalThis.base='http://127.0.0.1:'+address.port;
 browser=await chromium.launch({headless:true});
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]) {
  await scenario(403,'/account/password',async p=>{
   await layout(p,'Доступ запрещён');assert.equal(await p.locator('input[type=password]').count(),0);
   assert.equal(await p.locator('main a').nth(0).getAttribute('href'),'/account');
   assert.equal(await p.locator('main a').nth(1).getAttribute('href'),'/public/locations');
  },viewport);
  await scenario(503,'/account/password',async(p,s)=>{
   await layout(p,'Не удалось проверить сессию');assert.equal(await p.locator('input[type=password]').count(),0);
   const n=s.requests();s.allow();await p.getByRole('button',{name:'Повторить',exact:true}).click();
   await p.locator('input[type=password]').first().waitFor();assert(s.requests()>n);
  },viewport);
  for(const role of [401,'owner']) await scenario(role,'/audit-k06e-not-found?x=1',async p=>{
   await layout(p,'Страница не найдена');
   const links=p.locator('main a');
   assert.deepEqual(await links.evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['/public/locations','/public/practitioners','/']);
   assert(!(await p.locator('main').innerText()).includes('x=1'));
   await links.first().focus();await p.keyboard.press('Tab');assert(await links.nth(1).evaluate(e=>e===document.activeElement));
   assert(await links.nth(1).evaluate(e=>getComputedStyle(e).outlineStyle==='solid'));
   if(role===401 && viewport.width===390) {await mkdir('artifacts/anthropic-migration-2026-11-05',{recursive:true});await p.screenshot({path:'artifacts/anthropic-migration-2026-11-05/K06e-access.png',fullPage:true});}
   await p.keyboard.press('Tab');assert(await links.nth(2).evaluate(e=>e===document.activeElement));
   await p.evaluate(()=>{window.__k06e=true;});await p.keyboard.press('Enter');await p.waitForURL(base+'/');
   assert(await p.evaluate(()=>window.__k06e===true));
  },viewport);
 }
 results.push('1440x1000 and 390x844: denied/error/retry/guest+owner404/layout/focus/SPA PASS');
 for(const [role,path] of [['practitioner','/account/holding'],['owner','/admin/accounts']]) await scenario(role,path,async p=>{
  await layout(p,'Доступ запрещён'); assert.equal(await p.locator('input[type=password]').count(),0);
 });
 results.push('Role mismatch owner-only/admin-only, no protected feature requests PASS');
 for(const role of ['owner','practitioner','admin']) await scenario(role,'/account/password',async p=>{
  await p.locator('input[type=password]').first().waitFor();
  assert.equal(await p.getByRole('heading',{name:'Доступ запрещён'}).count(),0);
 });
 results.push('All three roles on unrestricted password route PASS');
 await scenario(401,'/audit-k06e-not-found',async p=>{
  await layout(p,'Страница не найдена');
  await p.evaluate(()=>{history.pushState({},'', '/account/password?probe=k06e&return=1');window.dispatchEvent(new PopStateEvent('popstate'));});
  await p.waitForURL(base+'/login');assert.equal(new URL(p.url()).search,'');
  await p.goBack();await p.waitForURL(base+'/audit-k06e-not-found');
  await layout(p,'Страница не найдена');
 });
 results.push('Unsafe account returnTo rejected, redirect replace/back PASS (spec expectation corrected by coordinator)');
 const path='/rooms/11111111-1111-4111-8111-111111111111/book?start=2026-11-06T10%3A00%3A00Z&end=2026-11-06T11%3A00%3A00Z&probe=k06e';
 await scenario(401,path,async p=>{
  await p.waitForURL(u=>u.pathname==='/login');const ret=new URL(new URL(p.url()).searchParams.get('returnTo'),'https://example.test');
  assert.equal(ret.pathname,path.split('?')[0]);assert.equal(ret.searchParams.get('start'),'2026-11-06T10:00:00Z');assert.equal(ret.searchParams.get('end'),'2026-11-06T11:00:00Z');assert(!ret.searchParams.has('probe'));
 });
 results.push('Allowlisted booking returnTo+query preservation, unknown query dropped PASS');
 await scenario('owner','/account/password',async p=>{
  await p.getByRole('status').filter({hasText:'Проверяем сессию…'}).waitFor();assert.equal(await p.locator('input[type=password]').count(),0);
  await p.locator('input[type=password]').first().waitFor();
 },undefined,900);
 results.push('Delayed shell pending/no Outlet then authorized children PASS; AuthRoute pending source-only');
 const baseline=await readFile(report,'utf8');
 for(const m of baseline.matchAll(/^([0-9a-f]{64})  (apps\/[^\n]+)$/gm)) assert.equal(createHash('sha256').update(await readFile(m[2])).digest('hex'),m[1],m[2]);
 for(const path of ['apps/web/src/app/AuthRoute.tsx','apps/web/src/app/AuthRoute.module.css','apps/web/src/app/NotFoundPage.tsx','apps/web/src/app/NotFoundPage.module.css',report]) {
  const s=await readFile(path,'utf8'); assert(s.endsWith('\n'));assert(!/[ \t]+$/m.test(s));
 }
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);assert.deepEqual(failed,[]);
 results.push('Dependency SHA256 unchanged; whitespace/newline PASS; JS/unexpected API/requestfailed 0; real writes 0');
 console.log(results.join('\n'));
 await appendFile(report,'\n## Browser output\n\n```text\n'+results.join('\n')+'\n```\n');
} finally {if(browser)await browser.close();if(web)await new Promise((done,fail)=>web.httpServer.close(e=>e?fail(e):done()));}
```

## Screenshot and limitations

[Mobile guest 404](../../artifacts/anthropic-migration-2026-11-05/K06e-access.png): viewport390x844, full page, focus on Найти мастера; viewed through SSH image bytes. Centered muted404, heading/body spacing, blue primary action, mobile stacked links, visible focus, no clipping/overflow. Desktop1440x1000 and mobile denied/error/404 checked by layout assertions. Design references: Anthropic round4 notFound/empty and production --tr tokens. No second route anchor or nested main.

This is browser fixture presentation/guard acceptance, not server authorization or A01–A34 completion. Expected mocked403/503 HTTP failures are deliberate; JS errors, unexpected API and request failures zero in final run. No login/logout/password mutation or DB writes. Native focus/session refresh limitation remains the shared session report’s concern and is not claimed covered here.

Final scoped command: git -C prog diff --check -- apps/web/src/app/AuthRoute.tsx apps/web/src/app/AuthRoute.module.css apps/web/src/app/NotFoundPage.tsx apps/web/src/app/NotFoundPage.module.css memory/verification/0063-K06e-access.md → PASS. Additional make -C prog sh inline Node readFile/assert on new CSS and report: endsWith newline and no trailing spaces → PASS.
