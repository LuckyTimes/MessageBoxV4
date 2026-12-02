# K11a booking list verification

Status: Done. Business/story unionPASS; targeted visual RED→GREEN PASS; final screenshot inspected. Historical stage notes and failed attempts retained below.

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Git root: prog. All commands through direct SSH; tooling through existing make -C prog sh/Docker.

## Source mapping

BookingTable.tsx/module.css/stories.js adapt the Anthropic BookingTable and owner.css; shared/ui/index.ts retains all prior exports. BookingList.tsx/module.css adapt unchanged useBookingList and bookingState/useBookingClock. BookingsPage.tsx/module.css retain session key/actorId/account link in a semantic main under existing div#page-content.

Five columns omit amount absent from API. Filters are not server capabilities and omitted. Native Link replaces mock modal. All four statuses including Идёт retained; cancellation reason and original interval remain. Historical timezone and names use snapshots. Existing pagination arithmetic preserves arbitrary offset and other search params. Default/Empty/Loading stories use production component.

## Baseline and immutable sources

Only existing scoped dirty path before work was shared/ui/index.ts; all prior exports preserved. New table/CSS/story paths absent. List/Page had no baseline changes. B09 authorizes parallel K11b details/cancellation changes; these are coordinated source differences, not K11a edits. No hooks/API/contracts/router edits.

```text
c1a1d6fd4fc6c703ddad4ea8939ed8f3eaeba5e09a116410ae25e43b59810c2b  apps/web/src/features/manage-bookings/model/use-servicing.ts
e2d9b5611f1b47af2acd978946029f518902f7e1690801e5b26637f8424b7dce  apps/web/src/features/manage-bookings/model/use-bookings.ts
d21e936ea4944e6b129e227c74a11b33bb16543e7caa341c8a83ffed6f6788ca  apps/web/src/features/manage-bookings/model/use-booking-clock.ts
c4f7760d187bd87a6efcc8afaa087f08f9b2f7dd2a796cbe523f551cc3e8c7f9  apps/web/src/features/manage-bookings/model/booking-state.ts
6db7fe84bf0ba0a306a59fd3d904cf86a4818d93121c595cb629f8137c1e06d7  apps/web/src/features/manage-bookings/api/servicing.ts
0931b8fe457d0c7ed188475514dacd4a4f5156a408db70853dea3bbbf18a7d1e  apps/web/src/features/manage-bookings/api/bookings.ts
e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f  packages/contracts/src/booking-cancellation.ts
517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847  packages/contracts/src/booking-confirmation.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
```

## Commands and results

- Prettier on eight scoped source/story files via make -C prog sh: PASS.
- Scoped git diff --check: PASS.
- Shared make check/web/Storybook: pending coordinator.
- Browser cases, screenshot and untracked whitespace verification: pending GO_BROWSER.

## Limits

No runtime or visual PASS claimed at source stage. K11a does not implement cancellation, servicing or details; these remain K11b/K11c. No DB writes, dependencies, config, commit/push or full suite.

## Browser run 1 exact inline script

Envelope: ssh taskstree-local, project cwd, make -C prog sh, node --input-type=module stdin.

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11a-booking-list.md';
const ledger={run:1,cases:[],errors:[],unknown:[],writes:[],requests:[]};
const uuid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const now='2030-11-05T10:00:00.000Z';
const accounts=['owner','practitioner','admin'].map((type,i)=>C.AccountResponse.parse({id:uuid(i+30),type,email:type+'@example.test',status:'active'}));
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots={roomName:'Историческая комната для продолжительных восстановительных процедур',locationName:'Историческая локация на набережной',holdingName:'Исторический холдинг',practitionerName:'Александра Константиновна Морозова',address:'Исторический адрес',timezone:'Asia/Yekaterinburg'};
const times=[
 ['2030-11-05T18:30:00.000Z','2030-11-05T20:00:00.000Z',false],
 ['2030-11-05T09:45:00.000Z','2030-11-05T10:15:00.000Z',false],
 ['2030-11-04T09:00:00.000Z','2030-11-04T10:00:00.000Z',false],
 ['2030-11-06T09:00:00.000Z','2030-11-06T10:00:00.000Z',true],
 ['2030-11-03T09:00:00.000Z','2030-11-03T10:00:00.000Z',true],
];
const items=times.map(([start,end,isCancelled],i)=>({id:uuid(i+1),start,end,isCancelled,snapshots:{...snapshots,roomName:snapshots.roomName+' '+(i+1)},cancellation:isCancelled?{actorId:uuid(30),actorRole:'owner',cause:'ordinary',reason:'Сохранённая причина отмены — согласовано с участником длительной консультации.',cancelledAt:'2030-11-01T08:00:00.000Z'}:null}));
const variants={mixed:{items,total:45},empty:{items:[],total:0},far:{items:[],total:45},switched:{items:[{...items[0],id:uuid(8),snapshots:{...snapshots,roomName:'Новый актор — собственная бронь'}}],total:1}};
for(const v of Object.values(variants))C.BookingListResponse.parse(v);
const details=C.BookingDetailsResponse.parse({...items[0],roomId:uuid(90),quote,terms,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
let browser,server,base;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await sleep(40);}throw new globalThis.Error('observable condition timeout');}
async function test(name,fn){try{await fn();ledger.cases.push({name,status:'PASS'});}catch(e){ledger.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(config={}){
 const state={account:accounts[0],mode:'mixed',delay:0,fail:false,authStatus:200,...config};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){ledger.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());ledger.requests.push(req.method()+' '+u.pathname+u.search);
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(req.method()!=='GET'){ledger.writes.push(req.method()+' '+u.pathname);await route.abort();return;}
   if(u.pathname==='/api/v1/auth/sessions/current')return state.authStatus===200?send(state.account):send({},state.authStatus);
   if(u.pathname==='/api/v1/bookings'){
    await sleep(state.delay);if(state.fail)return send({},503);
    assert.equal(u.searchParams.get('limit'),'20');
    return send(C.BookingListResponse.parse(variants[state.mode]));
   }
   if(u.pathname==='/api/v1/bookings/'+items[0].id)return send(details);
   ledger.unknown.push(req.method()+' '+u.pathname);await route.abort();
  }catch(e){ledger.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(6000);
 await p.clock.install({time:new Date(now)});
 p.on('pageerror',e=>ledger.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))ledger.errors.push('Resource '+r.status()+' '+r.url());});
 const region=p.getByRole('region',{name:'Таблица бронирований'});
 async function open(search=''){await p.goto(base+'/bookings'+search);if(state.authStatus===200&&!state.fail){await region.waitFor();await until(async()=>await region.getAttribute('aria-busy')==='false');}}
 return {p,ctx,state,region,open};
}
async function withPage(config,fn){const e=await create(config);try{await fn(e);}finally{await e.ctx.close();}}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function focus(p){await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});}
try {
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert(!path.startsWith('/api/'));let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();
 for(const account of accounts)await test('role-'+account.type,()=>withPage({account},async({p,open,region})=>{await open();assert.equal(await region.locator('tbody tr').count(),5);assert.equal(await p.locator('main').count(),1);}));
 await test('guest-and-denied',async()=>{for(const status of [401,403])await withPage({authStatus:status},async({p,open,region})=>{await open();if(status===401){await p.waitForURL('**/login');}else await p.getByRole('heading',{name:'Доступ запрещён'}).waitFor();assert.equal(await region.count(),0);});});
 await test('actor-switch-no-stale-rows',()=>withPage({},async({p,open,state,region})=>{
  await open();state.account=accounts[1];state.mode='switched';await focus(p);
  await region.getByText('Новый актор — собственная бронь',{exact:true}).waitFor();
  assert.equal(await region.locator('tbody tr').count(),1);assert.equal(await region.getByText(items[0].snapshots.roomName,{exact:true}).count(),0);
 }));
 await test('pending',()=>withPage({delay:1200},async({p,region})=>{await p.goto(base+'/bookings');await region.getByRole('status').waitFor();assert.equal(await region.getAttribute('aria-busy'),'true');await until(async()=>await region.getAttribute('aria-busy')==='false');}));
 await test('error-retry',()=>withPage({fail:true},async({p,open,state,region})=>{await open();await p.getByRole('alert').waitFor();state.fail=false;await p.getByRole('button',{name:'Повторить',exact:true}).click();await region.getByText(items[0].snapshots.roomName,{exact:true}).waitFor();}));
 await test('empty-and-far-reset',async()=>{
  await withPage({mode:'empty'},async({p,open})=>{await open();await p.getByText('Броней пока нет',{exact:true}).waitFor();assert(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled());assert(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled());});
  await withPage({mode:'far'},async({p,open,state})=>{await open('?offset=100&keep=yes');state.mode='mixed';await p.getByRole('button',{name:'В начало списка'}).click();await p.waitForURL('**/bookings?offset=0&keep=yes');await p.getByText(items[0].snapshots.roomName,{exact:true}).waitFor();});
 });
 await test('exact-offset-pagination',()=>withPage({},async({p,open})=>{
  await open('?offset=7&keep=yes');await p.getByRole('button',{name:'Далее',exact:true}).click();await p.waitForURL('**/bookings?offset=27&keep=yes');
  await until(()=>ledger.requests.includes('GET /api/v1/bookings?limit=20&offset=27'));
  assert(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled());
  await p.getByRole('button',{name:'Назад',exact:true}).click();await p.waitForURL('**/bookings?offset=7&keep=yes');
  await p.getByRole('button',{name:'Назад',exact:true}).click();await p.waitForURL('**/bookings?offset=0&keep=yes');
  await p.getByRole('button',{name:'Далее',exact:true}).click();await p.waitForURL('**/bookings?offset=20&keep=yes');
  await until(()=>ledger.requests.includes('GET /api/v1/bookings?limit=20&offset=20'));
  await open('?offset=invalid&keep=yes');assert(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled());
 }));
 await test('history-statuses-timezone-clock',()=>withPage({},async({p,open,region})=>{
  await open();for(const label of ['Предстоит','Идёт','Завершена','Отменена'])assert(await region.getByText(label,{exact:true}).count()>0);
  assert.equal(await region.getByText('Отменена',{exact:true}).count(),2);
  const text=await region.textContent();assert(text.includes('05.11.30, 23:30'));assert(text.includes('06.11.30, 01:00'));
  assert(text.includes('Asia/Yekaterinburg (зона на момент бронирования)'));assert(!text.includes('01.11.30'));
  assert(text.includes(items[3].cancellation.reason));assert(text.includes(snapshots.practitionerName));
  await p.clock.fastForward(16*60*1000);await until(async()=>await region.getByText('Идёт',{exact:true}).count()===0);
  assert.equal(await region.getByText('Завершена',{exact:true}).count(),2);
 }));
 await test('details-link-keyboard-back',()=>withPage({},async({p,open,region})=>{
  await open('?offset=7');const link=region.getByRole('link').first();assert.equal(await link.getAttribute('href'),'/bookings/'+items[0].id+'?offset=7');
  await link.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert(await link.evaluate(el=>el===document.activeElement));
  await p.keyboard.press('Enter');await p.waitForURL('**/bookings/'+items[0].id+'?offset=7');await p.getByRole('link',{name:'Все бронирования',exact:true}).click();await p.waitForURL('**/bookings?offset=7');
  await region.waitFor();const popupPromise=p.waitForEvent('popup');await region.getByRole('link').first().click({modifiers:['ControlOrMeta']});const popup=await popupPromise;await popup.waitForURL('**/bookings/'+items[0].id+'?offset=7');await popup.close();
 }));
 await test('semantics-desktop-narrow-screenshot',()=>withPage({},async({p,open,region})=>{
  await open();assert.deepEqual(await region.locator('th').allTextContents(),['Когда','Комната и локация','Мастер','Статус','Действия']);
  assert.equal(await region.locator('caption').textContent(),'Бронирования');assert.equal(await region.locator('th[scope=col]').count(),5);
  assert.equal(await p.getByRole('textbox').count(),0);assert.equal(await p.getByText('Сумма',{exact:true}).count(),0);
  await region.focus();assert(await region.evaluate(el=>el===document.activeElement));assert.notEqual(await region.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:'.cache/plan0063/K11a-booking-list.png',fullPage:true});
  await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await region.evaluate(el=>el.scrollWidth>el.clientWidth));await region.evaluate(el=>{el.scrollLeft=500;});assert(await region.evaluate(el=>el.scrollLeft>0));
 }));
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 for(const name of ['default','empty','loading'])await test('storybook-'+name,async()=>{
  const entry=Object.values(index.entries).find(e=>e.importPath?.endsWith('/BookingTable.stories.js')&&e.id.endsWith('--'+name));assert(entry);
  const ctx=await browser.newContext({viewport:{width:1440,height:1000}});try{
   await ctx.route('**/api/**',r=>{ledger.unknown.push(r.request().url());return r.abort();});
   const p=await ctx.newPage();p.on('pageerror',e=>ledger.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)ledger.errors.push('Story resource '+r.status()+' '+r.url());});
   await p.goto(base+'/storybook/iframe.html?id='+entry.id+'&viewMode=story');
   const region=p.locator('#storybook-root').getByRole('region',{name:'Таблица бронирований'});await region.waitFor();
   if(name==='default')assert.equal(await region.locator('tbody tr').count(),4);
   if(name==='empty')await region.getByText('Броней пока нет',{exact:true}).waitFor();
   if(name==='loading')assert.equal(await region.getAttribute('aria-busy'),'true');
  }finally{await ctx.close();}
 });
 await test('legacy-stories-and-no-unexpected-requests',async()=>{
  assert(Object.values(index.entries).some(e=>e.importPath?.endsWith('/Bookings.stories.js')));
  assert.deepEqual(ledger.unknown,[]);assert.deepEqual(ledger.writes,[]);assert.deepEqual(ledger.errors,[]);
 });
}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 await appendFile(report,'\n## Browser run 1 ledger\n\n```json\n'+JSON.stringify(ledger,null,2)+'\n```\n');
 console.log(JSON.stringify(ledger,null,2));
}

```

## Browser run 1 ledger

```json
{
  "run": 1,
  "cases": [
    {
      "name": "role-owner",
      "status": "PASS"
    },
    {
      "name": "role-practitioner",
      "status": "PASS"
    },
    {
      "name": "role-admin",
      "status": "PASS"
    },
    {
      "name": "guest-and-denied",
      "status": "PASS"
    },
    {
      "name": "actor-switch-no-stale-rows",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 6000ms exceeded.\nCall log:\n  - waiting for getByRole('region', { name: 'Таблица бронирований' }).getByText('Новый актор — собственная бронь', { exact: true }) to be visible\n\n    at /workspace/[eval1]:70:74\n    at async withPage (/workspace/[eval1]:59:69)\n    at async test (/workspace/[eval1]:31:34)\n    at async file:///workspace/[eval1]:68:2"
    },
    {
      "name": "pending",
      "status": "PASS"
    },
    {
      "name": "error-retry",
      "status": "PASS"
    },
    {
      "name": "empty-and-far-reset",
      "status": "PASS"
    },
    {
      "name": "exact-offset-pagination",
      "status": "PASS"
    },
    {
      "name": "history-statuses-timezone-clock",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert(text.includes('05.11.30, 23:30'))\n\n    at file:///workspace/[eval1]:92:41\n    at async withPage (file:///workspace/[eval1]:59:69)\n    at async test (file:///workspace/[eval1]:31:34)\n    at async file:///workspace/[eval1]:89:2"
    },
    {
      "name": "details-link-keyboard-back",
      "status": "FAIL",
      "error": "page.waitForEvent: Timeout 6000ms exceeded while waiting for event \"popup\"\n=========================== logs ===========================\nwaiting for event \"popup\"\n============================================================\n    at /workspace/[eval1]:102:47\n    at async withPage (/workspace/[eval1]:59:69)\n    at async test (/workspace/[eval1]:31:34)\n    at async file:///workspace/[eval1]:98:2"
    },
    {
      "name": "semantics-desktop-narrow-screenshot",
      "status": "PASS"
    },
    {
      "name": "storybook-default",
      "status": "PASS"
    },
    {
      "name": "storybook-empty",
      "status": "PASS"
    },
    {
      "name": "storybook-loading",
      "status": "PASS"
    },
    {
      "name": "legacy-stories-and-no-unexpected-requests",
      "status": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "writes": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=100",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=7",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=27",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/bookings?limit=20&offset=20",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=7",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current"
  ]
}
```

## Browser run 2 exact script: only unresolved assertions

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11a-booking-list.md';
const ledger={run:2,cases:[],errors:[],unknown:[],writes:[],requests:[]};
const uuid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const now='2030-11-05T10:00:00.000Z';
const accounts=['owner','practitioner','admin'].map((type,i)=>C.AccountResponse.parse({id:uuid(i+30),type,email:type+'@example.test',status:'active'}));
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots={roomName:'Историческая комната для продолжительных восстановительных процедур',locationName:'Историческая локация на набережной',holdingName:'Исторический холдинг',practitionerName:'Александра Константиновна Морозова',address:'Исторический адрес',timezone:'Asia/Yekaterinburg'};
const times=[
 ['2030-11-05T18:30:00.000Z','2030-11-05T20:00:00.000Z',false],
 ['2030-11-05T09:45:00.000Z','2030-11-05T10:15:00.000Z',false],
 ['2030-11-04T09:00:00.000Z','2030-11-04T10:00:00.000Z',false],
 ['2030-11-06T09:00:00.000Z','2030-11-06T10:00:00.000Z',true],
 ['2030-11-03T09:00:00.000Z','2030-11-03T10:00:00.000Z',true],
];
const items=times.map(([start,end,isCancelled],i)=>({id:uuid(i+1),start,end,isCancelled,snapshots:{...snapshots,roomName:snapshots.roomName+' '+(i+1)},cancellation:isCancelled?{actorId:uuid(30),actorRole:'owner',cause:'ordinary',reason:'Сохранённая причина отмены — согласовано с участником длительной консультации.',cancelledAt:'2030-11-01T08:00:00.000Z'}:null}));
const variants={mixed:{items,total:45},empty:{items:[],total:0},far:{items:[],total:45},switched:{items:[{...items[0],id:uuid(8),snapshots:{...snapshots,roomName:'Новый актор — собственная бронь'}}],total:1}};
for(const v of Object.values(variants))C.BookingListResponse.parse(v);
const details=C.BookingDetailsResponse.parse({...items[0],roomId:uuid(90),quote,terms,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
let browser,server,base;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await sleep(40);}throw new globalThis.Error('observable condition timeout');}
async function test(name,fn){try{await fn();ledger.cases.push({name,status:'PASS'});}catch(e){ledger.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(config={}){
 const state={account:accounts[0],mode:'mixed',delay:0,fail:false,authStatus:200,...config};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){ledger.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());ledger.requests.push(req.method()+' '+u.pathname+u.search);
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(req.method()!=='GET'){ledger.writes.push(req.method()+' '+u.pathname);await route.abort();return;}
   if(u.pathname==='/api/v1/auth/sessions/current')return state.authStatus===200?send(state.account):send({},state.authStatus);
   if(u.pathname==='/api/v1/bookings'){
    await sleep(state.delay);if(state.fail)return send({},503);
    assert.equal(u.searchParams.get('limit'),'20');
    return send(C.BookingListResponse.parse(variants[state.mode]));
   }
   if(u.pathname==='/api/v1/bookings/'+items[0].id)return send(details);
   ledger.unknown.push(req.method()+' '+u.pathname);await route.abort();
  }catch(e){ledger.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(6000);
 await p.clock.install({time:new Date(now)});
 p.on('pageerror',e=>ledger.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))ledger.errors.push('Resource '+r.status()+' '+r.url());});
 const region=p.getByRole('region',{name:'Таблица бронирований'});
 async function open(search=''){await p.goto(base+'/bookings'+search);if(state.authStatus===200&&!state.fail){await region.waitFor();await until(async()=>await region.getAttribute('aria-busy')==='false');}}
 return {p,ctx,state,region,open};
}
async function withPage(config,fn){const e=await create(config);try{await fn(e);}finally{await e.ctx.close();}}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function focus(p){await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});}
try {
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert(!path.startsWith('/api/'));let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 await test('actor-switch-no-stale-rows remaining attempt2',()=>withPage({},async({p,open,state,region})=>{
  await open();await p.clock.runFor(100);state.account=accounts[1];state.mode='switched';
  const response=p.waitForResponse(r=>r.url().includes('/auth/sessions/current'));
  await focus(p);await p.clock.runFor(500);await response;
  await p.clock.runFor(500);
  await region.getByText('Новый актор — собственная бронь',{exact:true}).waitFor();
  assert.equal(await region.locator('tbody tr').count(),1);assert.equal(await region.getByText(items[0].snapshots.roomName,{exact:true}).count(),0);
 }));
 await test('history-timezone-clock remaining attempt2',()=>withPage({},async({p,open,region})=>{
  await open();const text=await region.textContent();
  const expected=await p.evaluate(({start,end,timezone})=>{const f=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short',timeZone:timezone});return [f.format(new Date(start)),f.format(new Date(end))];},{start:items[0].start,end:items[0].end,timezone:snapshots.timezone});
  ledger.expectedInterval=expected;for(const value of expected)assert(text.includes(value));
  assert(text.includes('Asia/Yekaterinburg (зона на момент бронирования)'));assert(!text.includes('01.11.2030'));
  assert(text.includes(items[3].cancellation.reason));assert(text.includes(snapshots.practitionerName));
  await p.clock.fastForward(16*60*1000);await p.clock.runFor(100);await until(async()=>await region.getByText('Идёт',{exact:true}).count()===0);
  assert.equal(await region.getByText('Завершена',{exact:true}).count(),2);
 }));
 await test('native-new-tab remaining attempt2',()=>withPage({},async({p,ctx,open,region})=>{
  await open('?offset=7');const pagePromise=ctx.waitForEvent('page',{timeout:6000});
  await region.getByRole('link').first().click({button:'middle'});
  const tab=await pagePromise;await tab.waitForURL('**/bookings/'+items[0].id+'?offset=7');assert(p.url().endsWith('/bookings?offset=7'));await tab.close();
 }));
 await withPage({},async({p,open,region})=>{
  await open();ledger.visualRed=await region.getByRole('link').first().evaluate(el=>{
   const cell=el.closest('td'),r=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
   return {text:el.textContent.trim(),linkWidth:r.width,linkHeight:r.height,cellWidth:cell.getBoundingClientRect().width,whiteSpace:getComputedStyle(el).whiteSpace,wrap:getComputedStyle(cell).overflowWrap,textLineRects:range.getClientRects().length};
  });
 });
 assert.deepEqual(ledger.errors,[]);assert.deepEqual(ledger.unknown,[]);assert.deepEqual(ledger.writes,[]);
}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 await appendFile(report,'\n## Browser run 2 ledger\n\n```json\n'+JSON.stringify(ledger,null,2)+'\n```\n');
 console.log(JSON.stringify(ledger,null,2));
}

```

## Browser run 2 ledger

```json
{
  "run": 2,
  "cases": [
    {
      "name": "actor-switch-no-stale-rows remaining attempt2",
      "status": "FAIL",
      "error": "page.waitForResponse: Timeout 6000ms exceeded while waiting for event \"response\"\n    at /workspace/[eval1]:69:20\n    at async withPage (/workspace/[eval1]:59:69)\n    at async test (/workspace/[eval1]:31:34)\n    at async file:///workspace/[eval1]:67:2"
    },
    {
      "name": "history-timezone-clock remaining attempt2",
      "status": "PASS"
    },
    {
      "name": "native-new-tab remaining attempt2",
      "status": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "writes": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=7",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current"
  ],
  "expectedInterval": [
    "05.11.2030, 23:30",
    "06.11.2030, 01:00"
  ],
  "visualRed": {
    "text": "Детали",
    "linkWidth": 67,
    "linkHeight": 57,
    "cellWidth": 95,
    "whiteSpace": "normal",
    "wrap": "anywhere",
    "textLineRects": 2
  }
}
```

## Browser run 3 exact script: actor cache only

Synthetic visibility did not trigger observed session refresh in runs 1/2. This run uses existing route remount while preserving the SPA QueryClient; it claims cache isolation, not native OS focus.

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11a-booking-list.md';
const ledger={run:3,cases:[],errors:[],unknown:[],writes:[],requests:[]};
const uuid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const now='2030-11-05T10:00:00.000Z';
const accounts=['owner','practitioner','admin'].map((type,i)=>C.AccountResponse.parse({id:uuid(i+30),type,email:type+'@example.test',status:'active'}));
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots={roomName:'Историческая комната для продолжительных восстановительных процедур',locationName:'Историческая локация на набережной',holdingName:'Исторический холдинг',practitionerName:'Александра Константиновна Морозова',address:'Исторический адрес',timezone:'Asia/Yekaterinburg'};
const times=[
 ['2030-11-05T18:30:00.000Z','2030-11-05T20:00:00.000Z',false],
 ['2030-11-05T09:45:00.000Z','2030-11-05T10:15:00.000Z',false],
 ['2030-11-04T09:00:00.000Z','2030-11-04T10:00:00.000Z',false],
 ['2030-11-06T09:00:00.000Z','2030-11-06T10:00:00.000Z',true],
 ['2030-11-03T09:00:00.000Z','2030-11-03T10:00:00.000Z',true],
];
const items=times.map(([start,end,isCancelled],i)=>({id:uuid(i+1),start,end,isCancelled,snapshots:{...snapshots,roomName:snapshots.roomName+' '+(i+1)},cancellation:isCancelled?{actorId:uuid(30),actorRole:'owner',cause:'ordinary',reason:'Сохранённая причина отмены — согласовано с участником длительной консультации.',cancelledAt:'2030-11-01T08:00:00.000Z'}:null}));
const variants={mixed:{items,total:45},empty:{items:[],total:0},far:{items:[],total:45},switched:{items:[{...items[0],id:uuid(8),snapshots:{...snapshots,roomName:'Новый актор — собственная бронь'}}],total:1}};
for(const v of Object.values(variants))C.BookingListResponse.parse(v);
const details=C.BookingDetailsResponse.parse({...items[0],roomId:uuid(90),quote,terms,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
let browser,server,base;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await sleep(40);}throw new globalThis.Error('observable condition timeout');}
async function test(name,fn){try{await fn();ledger.cases.push({name,status:'PASS'});}catch(e){ledger.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(config={}){
 const state={account:accounts[0],mode:'mixed',delay:0,fail:false,authStatus:200,...config};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){ledger.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());ledger.requests.push(req.method()+' '+u.pathname+u.search);
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(req.method()!=='GET'){ledger.writes.push(req.method()+' '+u.pathname);await route.abort();return;}
   if(u.pathname==='/api/v1/auth/sessions/current')return state.authStatus===200?send(state.account):send({},state.authStatus);
   if(u.pathname==='/api/v1/bookings'){
    await sleep(state.delay);if(state.fail)return send({},503);
    assert.equal(u.searchParams.get('limit'),'20');
    return send(C.BookingListResponse.parse(variants[state.mode]));
   }
   if(u.pathname==='/api/v1/bookings/'+items[0].id)return send(details);
   ledger.unknown.push(req.method()+' '+u.pathname);await route.abort();
  }catch(e){ledger.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(6000);
 await p.clock.install({time:new Date(now)});
 p.on('pageerror',e=>ledger.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))ledger.errors.push('Resource '+r.status()+' '+r.url());});
 const region=p.getByRole('region',{name:'Таблица бронирований'});
 async function open(search=''){await p.goto(base+'/bookings'+search);if(state.authStatus===200&&!state.fail){await region.waitFor();await until(async()=>await region.getAttribute('aria-busy')==='false');}}
 return {p,ctx,state,region,open};
}
async function withPage(config,fn){const e=await create(config);try{await fn(e);}finally{await e.ctx.close();}}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function focus(p){await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});}
try {
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert(!path.startsWith('/api/'));let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();


 await test('actor-switch cache isolation attempt3 via existing route remount',()=>withPage({},async({p,open,state,region})=>{
  await open();state.account=accounts[1];state.mode='switched';
  const response=p.waitForResponse(r=>r.url().includes('/auth/sessions/current'));
  await spa(p,'/bookings/'+items[0].id+'?offset=0');await p.clock.runFor(100);
  const sessionResponse=await response;assert.equal((await sessionResponse.json()).id,accounts[1].id);
  await p.getByRole('link',{name:'Все бронирования',exact:true}).waitFor();
  await p.getByRole('link',{name:'Все бронирования',exact:true}).click();await p.clock.runFor(100);
  await region.getByText('Новый актор — собственная бронь',{exact:true}).waitFor();
  assert.equal(await region.locator('tbody tr').count(),1);
  assert.equal(await region.getByText(items[0].snapshots.roomName,{exact:true}).count(),0);
 }));
 assert.deepEqual(ledger.errors,[]);assert.deepEqual(ledger.unknown,[]);assert.deepEqual(ledger.writes,[]);
}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 await appendFile(report,'\n## Browser run 3 ledger\n\n```json\n'+JSON.stringify(ledger,null,2)+'\n```\n');
 console.log(JSON.stringify(ledger,null,2));
}

```

## Browser run 3 ledger

```json
{
  "run": 3,
  "cases": [
    {
      "name": "actor-switch cache isolation attempt3 via existing route remount",
      "status": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "writes": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/bookings/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current"
  ]
}
```

## Acceptance summary before visual correction

Coordinator B09 shared check2/web/Storybook PASS; frozen manifest .cache/plan0063/B09-source-sha256.json, 578 files, digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19. No private build/check rerun.

Run1: 13/16 groups PASS. Run2 completed historical date/clock and native middle-click new-tab assertions. Run3 completed actor cache isolation using existing details/back route remount in the same SPA QueryClient. Passed groups were not repeated. All runs retain exact scripts and full ledgers above, including failures. All API fixtures prevalidated against actual schemas; unknown requests, non-GET writes and JS/resource errors: zero. Browser/server closed in finally for every run.

Harness limits: initial hardcoded two-digit year was incorrect; actual browser Intl renders 2030. CtrlOrMeta did not emit popup; native middle-click did and preserved opener list URL. Synthetic visibility changes did not trigger session request in runs1/2; actor-switch PASS is route-remount cache isolation and does not claim native OS focus.

Visual screenshot reviewed: owner shell, page typography, neutral table rows, thin separators and snapshot content match reference structure. Differences required by API: no amount, no mock filters/modal, four real statuses, cancellation reason and explicit historical timezone. Desktop/narrow overflow0 and local horizontal region scrolling PASS. RED defect: action cell95px/link67x57px, textLineRects2, word Details splits. Coordinator authorized upcoming local CSS nowrap + action width110px after all browser slots close; source currently unchanged. Screenshot: .cache/plan0063/K11a-booking-list.png.

## Browser run 4 exact script: failed visual only

B09 check3/web/Storybook PASS (coordinator). Frozen .cache/plan0063/B09-fixed-source-sha256.json, 578 files, digest b67376ae97cf6d5d6cc489679252a5bc8dd2c7e588795187a32b9cd9c53ff918. Only source change since prior acceptance: BookingTable.module.css nowrap and action width110px.

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11a-booking-list.md';
const ledger={run:4,cases:[],errors:[],unknown:[],writes:[],requests:[]};
const uuid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const now='2030-11-05T10:00:00.000Z';
const accounts=['owner','practitioner','admin'].map((type,i)=>C.AccountResponse.parse({id:uuid(i+30),type,email:type+'@example.test',status:'active'}));
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots={roomName:'Историческая комната для продолжительных восстановительных процедур',locationName:'Историческая локация на набережной',holdingName:'Исторический холдинг',practitionerName:'Александра Константиновна Морозова',address:'Исторический адрес',timezone:'Asia/Yekaterinburg'};
const times=[
 ['2030-11-05T18:30:00.000Z','2030-11-05T20:00:00.000Z',false],
 ['2030-11-05T09:45:00.000Z','2030-11-05T10:15:00.000Z',false],
 ['2030-11-04T09:00:00.000Z','2030-11-04T10:00:00.000Z',false],
 ['2030-11-06T09:00:00.000Z','2030-11-06T10:00:00.000Z',true],
 ['2030-11-03T09:00:00.000Z','2030-11-03T10:00:00.000Z',true],
];
const items=times.map(([start,end,isCancelled],i)=>({id:uuid(i+1),start,end,isCancelled,snapshots:{...snapshots,roomName:snapshots.roomName+' '+(i+1)},cancellation:isCancelled?{actorId:uuid(30),actorRole:'owner',cause:'ordinary',reason:'Сохранённая причина отмены — согласовано с участником длительной консультации.',cancelledAt:'2030-11-01T08:00:00.000Z'}:null}));
const variants={mixed:{items,total:45},empty:{items:[],total:0},far:{items:[],total:45},switched:{items:[{...items[0],id:uuid(8),snapshots:{...snapshots,roomName:'Новый актор — собственная бронь'}}],total:1}};
for(const v of Object.values(variants))C.BookingListResponse.parse(v);
const details=C.BookingDetailsResponse.parse({...items[0],roomId:uuid(90),quote,terms,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
let browser,server,base;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await sleep(40);}throw new globalThis.Error('observable condition timeout');}
async function test(name,fn){try{await fn();ledger.cases.push({name,status:'PASS'});}catch(e){ledger.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(config={}){
 const state={account:accounts[0],mode:'mixed',delay:0,fail:false,authStatus:200,...config};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){ledger.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());ledger.requests.push(req.method()+' '+u.pathname+u.search);
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(req.method()!=='GET'){ledger.writes.push(req.method()+' '+u.pathname);await route.abort();return;}
   if(u.pathname==='/api/v1/auth/sessions/current')return state.authStatus===200?send(state.account):send({},state.authStatus);
   if(u.pathname==='/api/v1/bookings'){
    await sleep(state.delay);if(state.fail)return send({},503);
    assert.equal(u.searchParams.get('limit'),'20');
    return send(C.BookingListResponse.parse(variants[state.mode]));
   }
   if(u.pathname==='/api/v1/bookings/'+items[0].id)return send(details);
   ledger.unknown.push(req.method()+' '+u.pathname);await route.abort();
  }catch(e){ledger.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(6000);
 await p.clock.install({time:new Date(now)});
 p.on('pageerror',e=>ledger.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))ledger.errors.push('Resource '+r.status()+' '+r.url());});
 const region=p.getByRole('region',{name:'Таблица бронирований'});
 async function open(search=''){await p.goto(base+'/bookings'+search);if(state.authStatus===200&&!state.fail){await region.waitFor();await until(async()=>await region.getAttribute('aria-busy')==='false');}}
 return {p,ctx,state,region,open};
}
async function withPage(config,fn){const e=await create(config);try{await fn(e);}finally{await e.ctx.close();}}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function focus(p){await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});}
try {
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert(!path.startsWith('/api/'));let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();


 await test('visual regression GREEN desktop1440 narrow390',()=>withPage({},async({p,open,region})=>{
  await open();
  ledger.visualGreen=[];
  for(const width of [1440,390]){
   await p.setViewportSize({width,height:width===1440?1000:844});
   const link=region.getByRole('link').first();await link.focus();
   const metrics=await link.evaluate(el=>{
    const cell=el.closest('td'),r=el.getBoundingClientRect(),c=cell.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
    return {text:el.textContent.trim(),linkWidth:r.width,linkHeight:r.height,cellWidth:c.width,whiteSpace:getComputedStyle(el).whiteSpace,textLineRects:range.getClientRects().length,contained:r.left>=c.left&&r.right<=c.right,focus:document.activeElement===el,outline:getComputedStyle(el).outlineStyle,pageOverflow:document.documentElement.scrollWidth-innerWidth};
   });
   ledger.visualGreen.push({width,...metrics});assert.equal(metrics.textLineRects,1);assert.equal(metrics.whiteSpace,'nowrap');assert.equal(metrics.cellWidth,110);assert(metrics.contained);assert(metrics.focus);assert.notEqual(metrics.outline,'none');assert.equal(metrics.pageOverflow,0);
   if(width===390)assert(await region.evaluate(el=>el.scrollWidth>el.clientWidth));
  }
  await p.setViewportSize({width:1440,height:1000});
  await p.getByRole('heading',{name:'Бронирования',exact:true}).click();
  await p.screenshot({path:'.cache/plan0063/K11a-booking-list.png',fullPage:true});
 }));
 assert.deepEqual(ledger.errors,[]);assert.deepEqual(ledger.unknown,[]);assert.deepEqual(ledger.writes,[]);
}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 await appendFile(report,'\n## Browser run 4 targeted visual ledger\n\n```json\n'+JSON.stringify(ledger,null,2)+'\n```\n');
 console.log(JSON.stringify(ledger,null,2));
}

```

## Browser run 4 targeted visual ledger

```json
{
  "run": 4,
  "cases": [
    {
      "name": "visual regression GREEN desktop1440 narrow390",
      "status": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "writes": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/bookings?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current"
  ],
  "visualGreen": [
    {
      "width": 1440,
      "text": "Детали",
      "linkWidth": 68.328125,
      "linkHeight": 37.5,
      "cellWidth": 110,
      "whiteSpace": "nowrap",
      "textLineRects": 1,
      "contained": true,
      "focus": true,
      "outline": "solid",
      "pageOverflow": 0
    },
    {
      "width": 390,
      "text": "Детали",
      "linkWidth": 68.328125,
      "linkHeight": 37.5,
      "cellWidth": 110,
      "whiteSpace": "nowrap",
      "textLineRects": 1,
      "contained": true,
      "focus": true,
      "outline": "solid",
      "pageOverflow": 0
    }
  ]
}
```

## Final verification

PASS: 9 immutable hooks/API/contracts/router SHA256 unchanged; eight source/story files plus report final newline/trailing whitespace checked. Ten scoped files total including report/PNG.

Visual correction GREEN at1440 and390: link68.33x37.5px, action cell110px, one text rectangle, contained, focus solid, page overflow0. Final PNG visually inspected after replacement. Original RED and all unsuccessful harness attempts remain above. Business/story unionPASS retained; successful groups not replayed after CSS-only fix.

Done: K11a only. Source8 + report + PNG =10 scoped paths. Coordinated K11b details/cancellation changes excluded from immutable invariants; K11a did not edit those files. Parent/status/graph owned by coordinator. No remaining K11a visual defect. Native OS focus and CtrlOrMeta popup remain unclaimed; native middle-click tab and route-remount actor cache isolation are verified. No cancellation/servicing acceptance claimed by this task.
