# K12a — holding migration: source ready, browser acceptance incomplete

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Every project operation used direct ssh taskstree-local, shell=/bin/sh login=false. Node/pnpm/browser used make -C prog sh/test in Docker. No live API/DB writes, deployments, dependencies, configuration, tests, commits or pushes.

Status: SOURCE_READY; shared check2/web/Storybook PASS. Browser checks partially completed; four harness failures preserved below. Stop followed attempt3; coordinator explicitly authorised one Storybook-only attempt4, then stop after its failure. Do not mark full K12a/K12 browser acceptance PASS.

## Changed scope
- apps/web/src/pages/holding/ui/HoldingPage.tsx and .module.css: semantic main, selected primitives, loading/error/retry, navigation, publication slot and pager.
- apps/web/src/features/view-holding/ui/HoldingDetails.tsx and .module.css: real contact dl, native anchors, neutral location cards, local typography.
- HoldingDetails.stories.js: existing IDs retained; explicit NoContacts/LongContent fixtures.
- This report; .cache/plan0063/K12a-holding.png.
Foreign dirty baseline preserved. No source writes after shared gate.

## Source checks
- Scoped pnpm exec prettier --write (five named source files) through make -C prog sh: PASS.
- make -C prog test F=apps/web/src/features/view-holding/ui/HoldingDetails.spec.ts: PASS, 1 test / 1 file, 4.27s; original test unchanged. Safe links, rel, copy, Tab/Enter, unsafe-link fallback, empty contacts and login-email absence covered.
- git -C prog diff --check -- apps/web/src/pages/holding apps/web/src/features/view-holding/ui: PASS after initial implementation.
- Coordinator shared gate attempt1: types PASS, lint FAIL for two pager arrow functions returning void. Both changed to block bodies, scoped Prettier PASS; no arithmetic or behavior changes. Retry handler block body was already corrected before gate.
- Coordinator make -C prog check attempt2 PASS; web build and storybook:build PASS. See [shared gate](0063-K0781215-batch.md), .cache/plan0063/K0781215-batch-{check-2,web,storybook}.log.
- Gate manifest: .cache/plan0063/K0781215-batch-source-sha256.json, 485 files, digest 6e5981ad12f343f5d21f3a62a32f0c2f0f425e35d7a35e46b682a361b8343d31.

Protected SHA256 baseline (recorded before writes; final audit below):
```json
{
  "apps/web/src/features/view-holding/model/use-holding.ts": "ff98c664fea13a9ccd658428b3fffff36927fe07ed8dfd81dd070dd8939fa2b1",
  "apps/web/src/features/view-holding/api/holding.ts": "20002660f5bd04697d85297912be5cae5300ab9f11c02a4d6a8203dfe88f9993",
  "apps/web/src/app/router.tsx": "efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409",
  "apps/web/src/app/AuthRoute.tsx": "645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b",
  "apps/web/src/app/WorkspaceNavigation.tsx": "a3c0608ee34bdd014f5423107b53e40fb870d44f0cfb32bd4506069bac27cae5",
  "apps/web/src/shared/ui/ContactValue.tsx": "6b873fa58b154875d06074331acb6bff0fc056c1da04cde5d038cdae1ad1510e",
  "apps/web/src/features/publication/ui/PublicationControls.tsx": "9f948b18db1bd37c3fad173dcef9ad711994eb14994b8381f2465c8199404938",
  "apps/web/src/features/publication/api/publication.ts": "f5c9412a595a622969c9ae41dd696988f272db3b2ac4b56be304bd7e3011d375",
  "apps/web/src/features/view-holding/ui/HoldingDetails.spec.ts": "e7487693beb2c7325a2ac3bebf03bfd82e8e890cf6f4d062d75606572d2201a9"
}
```

## Browser evidence and failure history
All app calls intercepted before navigation by **/api/v1/** plus **/api/** catch-all; unexpected requests fulfilled418 and recorded, never forwarded. Publication PUT is mocked only. Vite preview built web uses host127.0.0.1 port0 proxy:{} and package-local createRequire. Storybook served only built dist by static Node server. Browser and servers closed in finally after each attempt.

1. Attempt1: owner/admin target endpoint and navigation href, single h1, safe contact links/copy/Tab/Enter, no login email, mocked publication hide/status/payload, desktop1440x1000/mobile390x844 overflow, h1 size37/30 and color#242424, location border-radius14/padding23 PASS. Holding/locations pending and error/retry PASS. Pagination initial50 rows→offset50 final1 row/new pending hides pager PASS. Failed assertion at cached back: expected disabled next but fresh cache is valid for30s. This was an invalid fixture assumption; no product change.
2. Attempt2: browser clock installed for pagination and advanced31000ms before back. All preceding scenarios completed; cached refetch both buttons disabled PASS, empty/null contacts/holding/location state PASS, practitioner guard PASS. Failed URL fixture assertion expected /login?…; actual /login. No product failure. Corrections were test driver only.
3. Attempt3: remaining scenarios only. Practitioner/owner→admin denied guards, session401→/login, session403 denied, no holding requests/private name leak PASS. Native add-location/location/schedules links activated via focus/Enter with intercepted destination. Failed first Storybook generic h1 locator because it matched hidden built-in No Preview/error-message headings before story render. Stopped after three failures.
4. Coordinator authorised one additional bounded Storybook-only attempt, after read-only index and iframe DOM verification. OneLocation/NoLocations/NoContacts at1440 and390 PASS, including computed selected h1 typography and no horizontal overflow. LongContent1440 rendered and no-overflow assertion passed. Then strict text comparison failed: innerText omits fixture's trailing space. Stop; no fifth attempt or source edits.

Expected API error fixtures:503 holding/locations,401/403 session. Final aggregate errors/unexpected/resource assertions were not reached because runs failed before their end; do not claim aggregate zero. Passed scenario assertions are established by sequential execution reaching later failure lines, not by an overall PASS output.

## Screenshot
.cache/plan0063/K12a-holding.png: owner success1440x1000 viewport, full-page PNG. Viewed via SSH base64 output (no copied file on CLI). Selected page typography/card geometry visible; no clipping. Existing ContactValue browser buttons and legacy PublicationControls/WorkspaceNavigation remain explicit unmigrated composition slots.

## Remaining acceptance and scope limitations
- LongContent390 and final aggregate API/JS/resource results remain unverified. LongContent full text strict equality was not completed due innerText whitespace expectation.
- Same-session actor switch/isolation, page-level edit/back link activation (hrefs checked), readiness errors and full publication lifecycle are not newly verified; protected source unchanged. Existing contact regression covers unsafe fallback.
- No claim of all server invariants or native OS window focus. Hook/API/permissions remain original.
- Pager new uncached offset pending has no data and no pager; cached stale refetch retains data and disables both buttons. Coordinator accepted this existing behavior.
- K12 remains open: OwnerNavigation integration without duplicate WorkspaceNavigation; true room/location LocationGroup; holding/location/room forms and unsaved validation; management routes; common PublicationControls skin across all consumers.
- No new harness/test files. Inline drivers below are retained only in this allowed report.

## Exact inline execution wrapper
Each driver below ran through:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'"'"'SH'"'"'
node --input-type=module <<'"'"'JS'"'"'
<driver verbatim below>
JS
SH'
```
shell=/bin/sh, login=false.

## Attempt2 driver (attempt1 identical except no clock.install/fastForward)
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[], unexpected=[], errors=[], resources=[], expectedHttp=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const empty={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const contacts={...empty,phone:'+71234567890',contactEmail:'contact@example.test',telegram:'https://t.me/example',whatsapp:'https://wa.me/71234567890',website:'https://example.test/'};
const holding={id:id(1),ownerAccountId:id(2),name:'Пространство «Точка»',description:'Реальные поля холдинга в проверочном fixture.',contacts};
const location=n=>({id:id(n+10),holdingId:id(1),name:'Кабинет '+n,description:'Описание локации '+n,contactOverrides:empty,effectiveContacts:contacts});
const publication=published=>({ownerAccountId:id(2),published,closed:false,visible:published,missingRequirements:[]});
const response=(route,data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const storyRoot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const stories=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const path=resolve(storyRoot,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));if(!path.startsWith(storyRoot+'/')){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>stories.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+stories.address().port;
const browser=await chromium.launch();
function observe(page,label){
 page.on('pageerror',e=>errors.push(label+': '+e.message));
 page.on('response',r=>{if(r.status()>=400){(r.url().includes('/api/')?expectedHttp:resources).push({label,url:r.url(),status:r.status()});}});
 page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push({label,url:r.url(),failure:r.failure()});});
}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();page.setDefaultTimeout(10000);observe(page,options.label??'app');
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{document.body.dataset.copied=text;}}}));
 if(options.paginate)await page.clock.install();
 const calls=[],held={};let published=true;
 const actor=options.actor??id(2),type=options.role??'owner';
 const data=options.holding??holding;
 const endpoint=options.role==='admin'?'/api/v1/admin/accounts/'+id(2)+'/holding':'/api/v1/holdings/mine';
 await page.route('**/api/**',route=>{unexpected.push(route.request().url());return response(route,{},418);});
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();calls.push({path,search:url.search,method,body:req.postData()});
  if(path==='/api/v1/auth/sessions/current')return response(route,options.sessionStatus?{}:{id:actor,type,email:'private-login@example.test',status:'active'},options.sessionStatus??200);
  if(path===endpoint&&method==='GET'){
   if(options.holdingPending){held.holding=route;return;}
   if(options.holdingError){options.holdingError=false;return response(route,{},503);}
   return response(route,data);
  }
  if(path==='/api/v1/holdings/'+data.id+'/locations'&&method==='GET'){
   const offset=Number(url.searchParams.get('offset'));
   assert.equal(url.searchParams.get('limit'),'50');
   const payload={items:options.empty?[]:options.paginate?(offset===0?Array.from({length:50},(_,n)=>location(n)): [location(50)]):[location(1)],total:options.empty?0:options.paginate?51:1};
   if(options.locationsPending){held.locations={route,payload};return;}
   if(options.locationsError){options.locationsError=false;return response(route,{},503);}
   if(options.paginate&&offset===50&&options.hold50){held.page50={route,payload};return;}
   if(options.paginate&&offset===0&&options.holdBack&&calls.filter(c=>c.path===path&&c.search.includes('offset=0')).length>1){held.back={route,payload};return;}
   return response(route,payload);
  }
  if(path==='/api/v1/holdings/'+data.id+'/publication'){
   if(method==='PUT'){assert.deepEqual(req.postDataJSON(),{published:!published});published=!published;}
   return response(route,publication(published));
  }
  unexpected.push(method+' '+url);return response(route,{},418);
 });
 const path=options.path??(type==='admin'?'/admin/accounts/'+id(2)+'/holding':'/account/holding');
 await page.goto(origin+path);
 return {page,context,calls,held,options,data,close:()=>context.close()};
}
async function success(x){await x.page.getByRole('heading',{name:x.data.name??'Холдинг',exact:true,level:1}).waitFor();}
async function overflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function activate(page,locator,href){
 assert.equal(await locator.getAttribute('href'),href);
 await page.route(origin+href,route=>route.fulfill({contentType:'text/html',body:'<h1>Navigation fixture</h1>'}));
 // Native link activation is guarded by app navigation; capture the requested href before routing.
 await locator.focus();await page.keyboard.press('Enter');await page.waitForURL('**'+href);
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role,actor:role==='admin'?id(3):id(2),label:role});await success(x);
  assert.equal(await x.page.locator('main h1').count(),1);
  assert.equal(await x.page.getByText('private-login@example.test').count(),0);
  const edit=role==='admin'?'/admin/accounts/'+id(2)+'/holding/edit':'/account/holding/edit';
  assert.equal(await x.page.getByRole('link',{name:'Редактировать холдинг'}).getAttribute('href'),edit);
  assert.equal(await x.page.getByRole('link',{name:role==='admin'?'Управление аккаунтами':'Мой аккаунт',exact:true}).getAttribute('href'),role==='admin'?'/admin/accounts':'/account');
  const dl=x.page.locator('dl');
  assert.equal(await dl.getByRole('link',{name:contacts.phone}).getAttribute('href'),'tel:'+contacts.phone);
  assert.equal(await dl.getByRole('link',{name:contacts.contactEmail}).getAttribute('href'),'mailto:'+contacts.contactEmail);
  assert.equal(await dl.getByRole('link',{name:contacts.telegram}).getAttribute('rel'),'noopener noreferrer');
  await dl.getByRole('link',{name:contacts.phone}).focus();await x.page.keyboard.press('Tab');
  assert.equal(await dl.getByRole('button',{name:'Скопировать: Телефон'}).evaluate(el=>el===document.activeElement),true);
  await x.page.keyboard.press('Enter');await x.page.getByRole('status').filter({hasText:'Скопировано'}).waitFor();
  assert.equal(await x.page.locator('body').getAttribute('data-copied'),contacts.phone);
  const styles=await x.page.locator('main h1').evaluate(el=>({font:getComputedStyle(el).fontSize,family:getComputedStyle(el).fontFamily,color:getComputedStyle(el).color}));
  assert.equal(styles.font,'37px');assert.equal(styles.color,'rgb(36, 36, 36)');
  const card=await x.page.locator('main li').first().evaluate(el=>({radius:getComputedStyle(el).borderRadius,padding:getComputedStyle(el).padding}));
  assert.equal(card.radius,'14px');assert.equal(card.padding,'23px');
  await overflow(x.page);
  if(role==='owner'){await mkdir('.cache/plan0063',{recursive:true});await x.page.screenshot({path:'.cache/plan0063/K12a-holding.png',fullPage:true});}
  await x.page.getByRole('button',{name:'Скрыть страницу',exact:true}).click();await x.page.getByText('Страница скрыта публично',{exact:true}).waitFor();
  assert.equal(x.calls.filter(c=>c.method==='PUT').length,1);
  await x.page.setViewportSize({width:390,height:844});await overflow(x.page);
  assert.equal(await x.page.locator('main h1').evaluate(el=>getComputedStyle(el).fontSize),'30px');
  results.push({scenario:role+' targets/contacts/keyboard/publication/1440+390',styles,card,calls:x.calls});
  await x.close();
 }
 for(const scenario of ['holdingPending','locationsPending','holdingError','locationsError']){
  const x=await open({[scenario]:true,label:scenario});
  if(scenario==='holdingPending'){await x.page.getByRole('status').filter({hasText:'Загрузка холдинга'}).waitFor();assert.equal(await x.page.locator('main h1').count(),1);await response(x.held.holding,holding);}
  if(scenario==='locationsPending'){await x.page.getByRole('status').filter({hasText:'Загрузка локаций'}).waitFor();await x.page.getByRole('button',{name:'Скрыть страницу',exact:true}).waitFor();await response(x.held.locations.route,x.held.locations.payload);}
  if(scenario.endsWith('Error')){await x.page.getByRole('alert').waitFor();assert.equal(await x.page.getByRole('heading',{name:holding.name,exact:true}).count(),0);await x.page.getByRole('button',{name:'Повторить',exact:true}).click();}
  await success(x);results.push({scenario,calls:x.calls});await x.close();
 }
 const p=await open({paginate:true,hold50:true,holdBack:true,label:'pagination'});await success(p);
 assert.equal(await p.page.locator('main li').count(),50);
 await p.page.getByRole('button',{name:'Следующая страница',exact:true}).click();
 await p.page.getByRole('status').filter({hasText:'Загрузка локаций'}).waitFor();
 assert.equal(await p.page.getByRole('navigation',{name:'Страницы локаций'}).count(),0);
 await response(p.held.page50.route,p.held.page50.payload);await success(p);
 assert.equal(await p.page.locator('main li').count(),1);assert.equal(await p.page.getByRole('button',{name:'Следующая страница',exact:true}).isDisabled(),true);
 await p.page.clock.fastForward(31000);
 await p.page.getByRole('button',{name:'Предыдущая страница',exact:true}).click();
 await p.page.getByRole('heading',{name:'Кабинет 0',exact:true}).waitFor();
 assert.equal(await p.page.getByRole('button',{name:'Предыдущая страница',exact:true}).isDisabled(),true);
 assert.equal(await p.page.getByRole('button',{name:'Следующая страница',exact:true}).isDisabled(),true);
 await response(p.held.back.route,p.held.back.payload);
 await p.page.getByRole('button',{name:'Следующая страница',exact:true}).waitFor();
 results.push({scenario:'pagination 0→50→0; new pending hides pager; cached refetch disables both',calls:p.calls});await p.close();
 const e=await open({empty:true,holding:{...holding,name:null,description:null,contacts:empty},label:'empty-null'});await success(e);await e.page.getByText('Контакты не заполнены',{exact:true}).waitFor();await e.page.getByText('Локаций пока нет',{exact:true}).waitFor();await e.close();results.push({scenario:'null fields and empty lists'});
 for(const cfg of [{role:'practitioner'},{sessionStatus:401},{sessionStatus:403},{role:'owner',path:'/admin/accounts/'+id(2)+'/holding'}]){
  const x=await open({...cfg,label:'guard'});
  if(cfg.sessionStatus===401)await x.page.waitForURL('**/login?**');else await x.page.getByRole('heading',{name:'Доступ запрещён'}).waitFor();
  assert.equal(x.calls.some(c=>c.path.includes('/holdings/')||c.path.endsWith('/holding')),false);
  assert.equal(await x.page.getByText(holding.name,{exact:true}).count(),0);results.push({scenario:'guard',cfg,calls:x.calls});await x.close();
 }
 for(const [name,href] of [['Добавить локацию','/holdings/'+id(1)+'/locations/new'],['Кабинет 1','/locations/'+id(11)],['Расписания комнат','/locations/'+id(11)+'/schedules']]){
  const x=await open({label:'native-link'});await success(x);await activate(x.page,x.page.getByRole('link',{name,exact:true}),href);results.push({scenario:'native activation',href});await x.close();
 }
 const index=JSON.parse(await readFile(resolve(storyRoot,'index.json'),'utf8'));
 const entries=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Holding/Details'&&e.type==='story');assert.equal(entries.length,4);
 for(const entry of entries)for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();observe(page,entry.id);
  await page.route('**/api/**',route=>{unexpected.push(route.request().url());return response(route,{},418);});
  await page.goto(storyOrigin+'/iframe.html?id='+entry.id+'&viewMode=story');await page.locator('h1').waitFor();await overflow(page);
  assert.equal(await page.locator('h1').count(),1);
  if(entry.id.endsWith('--no-locations'))await page.getByText('Локаций пока нет',{exact:true}).waitFor();
  if(entry.id.endsWith('--no-contacts'))await page.getByText('Контакты не заполнены',{exact:true}).waitFor();
  results.push({scenario:'storybook',id:entry.id,width,h1:await page.locator('h1').innerText()});await context.close();
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
 console.log(JSON.stringify({status:'PASS',results,unexpected,errors,resources,expectedHttp},null,2));
} finally {await browser.close();await new Promise(r=>stories.close(r));await new Promise(r=>app.httpServer.close(r));}

```

Attempt1 output: AssertionError false !== true at cached-back next.isDisabled assertion; exit2.
Attempt2 output:
```text
node:internal/modules/run_main:111
    triggerUncaughtException(
    ^

page.waitForURL: Timeout 10000ms exceeded.
=========================== logs ===========================
waiting for navigation to "**/login?**" until "load"
  navigated to "http://127.0.0.1:43485/login"
============================================================
    at /workspace/[eval1]:131:43 {
  log: [],
  name: 'TimeoutError'
}

Node.js v26.13.0

make: *** [Makefile:69: sh] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```

## Attempt3 remaining driver
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[], unexpected=[], errors=[], resources=[], expectedHttp=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const empty={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const contacts={...empty,phone:'+71234567890',contactEmail:'contact@example.test',telegram:'https://t.me/example',whatsapp:'https://wa.me/71234567890',website:'https://example.test/'};
const holding={id:id(1),ownerAccountId:id(2),name:'Пространство «Точка»',description:'Реальные поля холдинга в проверочном fixture.',contacts};
const location=n=>({id:id(n+10),holdingId:id(1),name:'Кабинет '+n,description:'Описание локации '+n,contactOverrides:empty,effectiveContacts:contacts});
const publication=published=>({ownerAccountId:id(2),published,closed:false,visible:published,missingRequirements:[]});
const response=(route,data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const storyRoot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const stories=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const path=resolve(storyRoot,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));if(!path.startsWith(storyRoot+'/')){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>stories.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+stories.address().port;
const browser=await chromium.launch();
function observe(page,label){
 page.on('pageerror',e=>errors.push(label+': '+e.message));
 page.on('response',r=>{if(r.status()>=400){(r.url().includes('/api/')?expectedHttp:resources).push({label,url:r.url(),status:r.status()});}});
 page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push({label,url:r.url(),failure:r.failure()});});
}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();page.setDefaultTimeout(10000);observe(page,options.label??'app');
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{document.body.dataset.copied=text;}}}));
 if(options.paginate)await page.clock.install();
 const calls=[],held={};let published=true;
 const actor=options.actor??id(2),type=options.role??'owner';
 const data=options.holding??holding;
 const endpoint=options.role==='admin'?'/api/v1/admin/accounts/'+id(2)+'/holding':'/api/v1/holdings/mine';
 await page.route('**/api/**',route=>{unexpected.push(route.request().url());return response(route,{},418);});
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();calls.push({path,search:url.search,method,body:req.postData()});
  if(path==='/api/v1/auth/sessions/current')return response(route,options.sessionStatus?{}:{id:actor,type,email:'private-login@example.test',status:'active'},options.sessionStatus??200);
  if(path===endpoint&&method==='GET'){
   if(options.holdingPending){held.holding=route;return;}
   if(options.holdingError){options.holdingError=false;return response(route,{},503);}
   return response(route,data);
  }
  if(path==='/api/v1/holdings/'+data.id+'/locations'&&method==='GET'){
   const offset=Number(url.searchParams.get('offset'));
   assert.equal(url.searchParams.get('limit'),'50');
   const payload={items:options.empty?[]:options.paginate?(offset===0?Array.from({length:50},(_,n)=>location(n)): [location(50)]):[location(1)],total:options.empty?0:options.paginate?51:1};
   if(options.locationsPending){held.locations={route,payload};return;}
   if(options.locationsError){options.locationsError=false;return response(route,{},503);}
   if(options.paginate&&offset===50&&options.hold50){held.page50={route,payload};return;}
   if(options.paginate&&offset===0&&options.holdBack&&calls.filter(c=>c.path===path&&c.search.includes('offset=0')).length>1){held.back={route,payload};return;}
   return response(route,payload);
  }
  if(path==='/api/v1/holdings/'+data.id+'/publication'){
   if(method==='PUT'){assert.deepEqual(req.postDataJSON(),{published:!published});published=!published;}
   return response(route,publication(published));
  }
  unexpected.push(method+' '+url);return response(route,{},418);
 });
 const path=options.path??(type==='admin'?'/admin/accounts/'+id(2)+'/holding':'/account/holding');
 await page.goto(origin+path);
 return {page,context,calls,held,options,data,close:()=>context.close()};
}
async function success(x){await x.page.getByRole('heading',{name:x.data.name??'Холдинг',exact:true,level:1}).waitFor();}
async function overflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function activate(page,locator,href){
 assert.equal(await locator.getAttribute('href'),href);
 await page.route(origin+href,route=>route.fulfill({contentType:'text/html',body:'<h1>Navigation fixture</h1>'}));
 // Native link activation is guarded by app navigation; capture the requested href before routing.
 await locator.focus();await page.keyboard.press('Enter');await page.waitForURL('**'+href);
}
try{
 for(const cfg of [{role:'practitioner'},{sessionStatus:401},{sessionStatus:403},{role:'owner',path:'/admin/accounts/'+id(2)+'/holding'}]){
  const x=await open({...cfg,label:'guard'});
  if(cfg.sessionStatus===401)await x.page.waitForURL(url=>url.pathname==='/login');else await x.page.getByRole('heading',{name:'Доступ запрещён'}).waitFor();
  assert.equal(x.calls.some(c=>c.path.includes('/holdings/')||c.path.endsWith('/holding')),false);
  assert.equal(await x.page.getByText(holding.name,{exact:true}).count(),0);results.push({scenario:'guard',cfg,calls:x.calls});await x.close();
 }
 for(const [name,href] of [['Добавить локацию','/holdings/'+id(1)+'/locations/new'],['Кабинет 1','/locations/'+id(11)],['Расписания комнат','/locations/'+id(11)+'/schedules']]){
  const x=await open({label:'native-link'});await success(x);await activate(x.page,x.page.getByRole('link',{name,exact:true}),href);results.push({scenario:'native activation',href});await x.close();
 }
 const index=JSON.parse(await readFile(resolve(storyRoot,'index.json'),'utf8'));
 const entries=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Holding/Details'&&e.type==='story');assert.equal(entries.length,4);
 for(const entry of entries)for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});const page=await context.newPage();observe(page,entry.id);
  await page.route('**/api/**',route=>{unexpected.push(route.request().url());return response(route,{},418);});
  await page.goto(storyOrigin+'/iframe.html?id='+entry.id+'&viewMode=story');await page.locator('h1').waitFor();await overflow(page);
  assert.equal(await page.locator('h1').count(),1);
  if(entry.id.endsWith('--no-locations'))await page.getByText('Локаций пока нет',{exact:true}).waitFor();
  if(entry.id.endsWith('--no-contacts'))await page.getByText('Контакты не заполнены',{exact:true}).waitFor();
  results.push({scenario:'storybook',id:entry.id,width,h1:await page.locator('h1').innerText()});await context.close();
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
 console.log(JSON.stringify({status:'PASS',results,unexpected,errors,resources,expectedHttp},null,2));
} finally {await browser.close();await new Promise(r=>stories.close(r));await new Promise(r=>app.httpServer.close(r));}

```
Output:
```text
node:internal/modules/run_main:111
    triggerUncaughtException(
    ^

locator.waitFor: Error: strict mode violation: locator('h1') resolved to 2 elements:
    1) <h1 class="sb-nopreview_heading sb-heading">No Preview</h1> aka getByText('No Preview')
    2) <h1 id="error-message"></h1> aka locator('#error-message')

Call log:
  - waiting for locator('h1') to be visible

    at /workspace/[eval1]:92:103 {
  log: [ "  - waiting for locator('h1') to be visible" ]
}

Node.js v26.13.0

make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'
make: *** [Makefile:69: sh] Error 1

```

## Attempt4 final bounded Storybook driver
```js
import assert from 'node:assert/strict';
import {resolve,extname} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const root=resolve('apps/web/dist/storybook'),results=[],errors=[],resources=[],unexpected=[];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const path=resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));if(!path.startsWith(root+'/')){res.writeHead(404).end();return;}const bytes=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(bytes);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
try{
 const index=JSON.parse(await readFile(resolve(root,'index.json'),'utf8'));
 const entries=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Holding/Details'&&e.type==='story');
 assert.deepEqual(entries.map(e=>e.exportName).sort(),['LongContent','NoContacts','NoLocations','OneLocation']);
 for(const entry of entries)for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});
  const page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(entry.id+': '+e.message));
  page.on('response',r=>{if(r.status()>=400)resources.push({url:r.url(),status:r.status()});});
  page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push({url:r.url(),failure:r.failure()});});
  await page.route('**/api/**',route=>{unexpected.push(route.request().url());return route.fulfill({status:418,body:'{}'});});
  await page.goto(origin+'/iframe.html?id='+encodeURIComponent(entry.id)+'&viewMode=story');
  const story=page.locator('#storybook-root'),heading=story.locator('h1');
  await heading.waitFor({state:'visible'});assert.equal(await heading.count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(entry.exportName==='NoLocations')await story.getByText('Локаций пока нет',{exact:true}).waitFor();
  if(entry.exportName==='NoContacts'){await story.getByText('Контакты не заполнены',{exact:true}).waitFor();assert.equal(await heading.innerText(),'Холдинг');await story.getByText('Локация без названия',{exact:true}).waitFor();}
  if(entry.exportName==='LongContent'){assert.equal(await heading.innerText(),'Пространство для практики — 東京 🌿 '.repeat(5));assert.equal(await story.locator('li h3').innerText(),'Локация'.repeat(28));}
  const computed=await heading.evaluate(el=>({font:getComputedStyle(el).fontSize,color:getComputedStyle(el).color,fontFamily:getComputedStyle(el).fontFamily}));
  assert.equal(computed.font,width===390?'30px':'37px');assert.equal(computed.color,'rgb(36, 36, 36)');
  results.push({id:entry.id,width,computed});await context.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify({status:'PASS',views:results.length,results,errors,resources,unexpected},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));}

```
Output:
```text
node:internal/modules/run_main:111
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected

+ 'Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿'
- 'Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 '

    at file:///workspace/[eval1]:29:47 {
  generatedMessage: true,
  code: 'ERR_ASSERTION',
  actual: 'Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿',
  expected: 'Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 Пространство для практики — 東京 🌿 ',
  operator: 'strictEqual',
  diff: 'simple'
}

Node.js v26.13.0

make: *** [Makefile:69: sh] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```

## Final source audit
Protected SHA256 9/9 unchanged; scoped source/report newline and trailing whitespace 6/6 PASS via inline Node in make sh. Screenshot SHA256 edfe0335eac6da13b9e7b676771c6b677d6232735520b32a0b33fb26d27b15b7. Coordinator accepts source/functional portion; LongContent390 and final aggregate NOT VERIFIED, mandatory K19 follow-up. Four harness failures remain recorded.
