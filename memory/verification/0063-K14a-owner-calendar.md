# K14a — Owner calendar shell

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. Direct SSH; Make/Docker. Source stage only; shared gate and browser pending. Scope baseline clean.

Coordinator clarification: shared Calendar.module.css palette/events/focus migration belongs to K14c after B09; no local token overrides. K14b owns panel/forms/details/stories after K14a SOURCE_READY. Overall K14 acceptance remains dependent on these packages.

## Protected source baseline SHA256

```text
eabdacd494513d25beddcb956faf6b5a7dce115d9082145ef903059277202379  apps/web/src/features/owner-calendar/model/use-block-form.ts
edbc991e5be116292581b40af0a4e26d0ac41ce3fb1fcae54d25523814f83eab  apps/web/src/features/owner-calendar/model/use-owner-calendar.ts
846d0620e76dfcb15fd18e81e0bb1fb06169c4f31c4167295d9dc8d06c533848  apps/web/src/features/owner-calendar/model/use-calendar-actions.ts
64f468fcabb5bce0a316683e1d682ac61203b64a7d1cd516fde3e9e3b59cd3e9  apps/web/src/features/owner-calendar/api/owner-calendar.ts
7e477b0c0a67ca50005df6afd2da036fbfc3fb52178dc7e94b0d2cfe685d49f8  apps/web/src/features/owner-calendar/ui/OwnerCalendarPanel.tsx
5b6c30e8d1d47740f8270854e1afe18abc066bfca560136ad93b5bafcec28427  apps/web/src/features/owner-calendar/ui/CalendarEventDetails.tsx
c16148a6148d7a3ece2699f21684ea9bb3aa0dd40abe92d2d72982050f12a2a4  apps/web/src/features/owner-calendar/ui/ManualBlockActions.tsx
add8259290fd7ff6177249e4efcdf0194242e41cfd7dec5415a0d5a721292c36  apps/web/src/features/owner-calendar/ui/ManualBlockFields.module.css
6b8f8fd417df484dc9908ba909b5bcc9d13d92aeb144e6832a87e650feafc858  apps/web/src/features/owner-calendar/ui/ManualBlockFields.tsx
89e4df922cb681c4e908cfeb2706584a98912b6fd69978b5727a05a8e76c1ecb  apps/web/src/features/owner-calendar/ui/ManualBlockForm.tsx
60305cf851865d186fffd8126dde2fe604c3a06b8b92b64dc58cdc2e874e4679  apps/web/src/features/owner-calendar/ui/OwnerCalendar.stories.js
ce221af44fcf46c163c0af9402ca78530a36bb18228bb659a34e1fd667771316  apps/web/src/shared/calendar/calendar-time.ts
f3b914acf947ba9ac013cea3cc122ecb7945c33e24195eb74cdb59f8ebcb2f29  apps/web/src/shared/calendar/AvailabilityGrid.stories.js
bec728b8a668c7672a96ee0c0c4da2ee76fd4ef7b053db4c0b20e5f7d38fa9ed  apps/web/src/shared/calendar/AvailabilityGrid.module.css
75bb4dac92d366f96dab671cc9667ecdd52bc0ba5fb2d29cc00ae587b80d2d13  apps/web/src/shared/calendar/CalendarNavigation.stories.js
4943927e92fc573848751e49fe3e1265559e1a6b21ea8a3b2c07224a3863d123  apps/web/src/shared/calendar/availability-selection.spec.ts
0e406cce2f855c9d6fa2ea2567d70c249da82a6c7e35474790bb250145c5789c  apps/web/src/shared/calendar/Calendar.module.css
2731f4f91d8355077397cfaa5f4b0e2adb9b678ae430d2330343aa4d96c7e8cd  apps/web/src/shared/calendar/use-calendar-selection.ts
bfbfba6d68a697a80804006a19090d5852b5572e8c8ba24e47128a2ac187877b  apps/web/src/shared/calendar/index.ts
bc6821f37aebc3033e1777c9771e99d15a218285a96c8c812e7855ccc0067ee5  apps/web/src/shared/calendar/availability-selection.ts
d4462aa1574b8c4c667492a299b4161b1570d02dbd51a45c1a081961ff2b290b  apps/web/src/shared/calendar/use-availability-selection.ts
4c2d430b7f4f8d044ccec03e5806a7387495cbcddc2bae7a87681e85b8d6260a  apps/web/src/shared/calendar/AvailabilityGrid.tsx
f9ce1fbd44b2f8176267cd74e2e72757a3e61a43ee0360d7a21ce2e89d56270b  apps/web/src/shared/calendar/AvailabilityMonth.tsx
63f407d8e248179e2208e904a551933eb3172379afb7a8adbb842b8a5974c5d3  apps/web/src/shared/calendar/AvailabilityTimeline.tsx
2ac98045a24a1a14787f10e78a5545f7e3c275fa4adb710e41fcb2e4f1549490  apps/web/src/shared/calendar/CalendarNavigation.module.css
e4faaf78c663d19fa53c9b03681c2c79768a041ea49f201f7c7f6b497a8f7d8c  apps/web/src/shared/calendar/CalendarGrid.tsx
4144eec5bd83e7cc052c7744b84c9b2bc52aba13e06ea3c186ddd3650864abd1  apps/web/src/shared/calendar/CalendarNavigation.tsx
ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202  packages/contracts/src/owner-calendar.ts
bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e  packages/contracts/src/manual-blocks.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
```

## Source review

Eight scoped source files migrated. Protected hashes 30/30 unchanged before K14b. Shared navigation/grid/models/API/contracts/router untouched. Panel marker, sticky/narrow layout, callbacks and data adapter preserved. Prettier via make -C prog sh PASS; scoped git diff --check PASS; untracked report/CSS whitespace and final newline via Make/Docker PASS. No own check/build/browser yet.

## Browser script run 1

```js
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K14a-owner-calendar.md';
const result={run:1,cases:[],errors:[],unexpected:[],requests:[],aborted:[],realWrites:0};
let server,browser;
const id='10000000-0000-4000-8000-000000000001',r2='20000000-0000-4000-8000-000000000002';
const bid='30000000-0000-4000-8000-000000000003';
const now='2026-11-03T05:00:00.000Z',zone='Europe/Moscow';
const owner=C.AccountResponse.parse({id,type:'owner',email:'owner@example.test',status:'active'});
const roles={owner,admin:C.AccountResponse.parse({...owner,type:'admin'}),practitioner:C.AccountResponse.parse({...owner,type:'practitioner'})};
const event={id:'booking',roomId:id,kind:'booking',title:'Бронь',start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',bookingId:bid,blockId:null,comment:null};
const fixture={locationId:id,locationName:'Календарь двух комнат',timezone:zone,rooms:[{id,title:'Комната 1'},{id:r2,title:'Комната 2'}],events:[event,{...event,id:'service',kind:'servicing',title:'Обслуживание',start:event.end,end:'2026-11-03T07:30:00.000Z'},{...event,id:'block',roomId:r2,kind:'block',title:'Ручная блокировка',bookingId:null,blockId:bid,comment:'Подготовка',start:'2026-11-03T08:00:00.000Z',end:'2026-11-03T09:00:00.000Z'}]};
const variants={normal:fixture,empty:{...fixture,events:[]},rooms:{...fixture,rooms:[],events:[]},zone:{...fixture,timezone:null},long:{...fixture,locationName:'Длинное название локации '.repeat(5),rooms:fixture.rooms.map(r=>({...r,title:r.title+' · '+ 'Длинное название комнаты '.repeat(12)}))}};
for(const [k,v] of Object.entries(variants))variants[k]=C.OwnerCalendarResponse.parse(v);
const apiError=C.ApiError.parse({error:{code:'INTERNAL_ERROR',message:'Проверочная ошибка'}});
const routePath='/locations/'+id+'/calendar?date=2026-11-03&view=day&room=';
const panel=p=>p.getByRole('region',{name:'Действия календаря'});
async function test(name,fn){try{await fn();result.cases.push({name,status:'PASS',attempt:1});}catch(e){result.cases.push({name,status:'FAIL',attempt:1,error:String(e.stack)});}}
try{
const manifest=JSON.parse(await readFile('.cache/plan0063/B09-source-sha256.json','utf8'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
result.manifest=manifest.digest;
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://local');assert.ok(!u.pathname.startsWith('/api/'));let f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
async function pageFor({role='owner',variant='normal',mode='ok'}={}){
const state={role,variant,mode,requests:[]};
const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());try{
if(u.origin!==base)throw new Error('External '+u.href);
if(!u.pathname.startsWith('/api/'))return await route.continue();
result.requests.push(q.method()+' '+u.pathname+u.search);state.requests.push(u.href);
assert.equal(q.method(),'GET');let body,status=200;
if(u.pathname==='/api/v1/auth/sessions/current'){if(role==='guest'){status=401;body=apiError;}else body=roles[role];}
else if(u.pathname==='/api/v1/locations/'+id+'/calendar'){C.OwnerCalendarQuery.parse(Object.fromEntries(u.searchParams));if(state.mode==='delay')await new Promise(r=>setTimeout(r,1200));if(state.mode==='error'){status=503;body=apiError;}else body=variants[state.variant];}
else throw new Error('Unknown API '+u.href);
await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
}catch(e){result.unexpected.push(String(e));await route.abort();}});
const p=await ctx.newPage();p.setDefaultTimeout(7000);await p.clock.setFixedTime(new Date(now));
p.on('pageerror',e=>result.errors.push(String(e)));p.on('requestfailed',q=>result.aborted.push(q.url()+' '+q.failure()?.errorText));
p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))result.errors.push('Resource '+r.status()+' '+r.url());});
return {p,state};
}
async function ready(p){await p.getByRole('heading',{name:/Календарь локации:/}).waitFor();await p.locator('.rbc-time-view').waitFor();}
async function bounds(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);const grid=p.getByRole('region',{name:'Календарь занятости'});if(await grid.count()){assert.equal(await grid.evaluate(e=>getComputedStyle(e).overflowX),'auto');if(p.viewportSize().width===390)assert.ok(await grid.evaluate(e=>e.scrollWidth>e.clientWidth));}}
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
for(const name of ['Day','Week','Month','Empty','Navigation','Workspace'])await test('story '+name+' 1440/390',async()=>{
const story=Object.values(index.entries).find(e=>e.type==='story'&&e.title==='TakeRoom/OwnerCalendar'&&e.name===name);assert.ok(story);
const {p}=await pageFor();try{await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');await p.locator('#storybook-root > *').first().waitFor();for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}if(name==='Workspace')await p.getByRole('button',{name:'Создать блокировку',exact:true}).waitFor();}finally{await p.context().close();}
});
for(const role of ['owner','admin'])await test(role+' day/zone/events/layout',async()=>{
const {p}=await pageFor({role});try{await p.goto(base+routePath);await ready(p);
assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 1'}).count(),1);assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 2'}).count(),1);
assert.ok((await p.locator('.rbc-event').filter({hasText:'Бронь'}).innerText()).includes('09:00'));
assert.ok((await p.locator('.rbc-event').filter({hasText:'Обслуживание'}).innerText()).includes('10:00'));
assert.equal(await p.getByRole('link',{name:'К локации',exact:true}).getAttribute('href'),'/locations/'+id);
for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
if(role==='owner'){await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'.cache/plan0063/K14a-owner-calendar.png',fullPage:true});}
}finally{await p.context().close();}
});
await test('room filter navigation ranges and room preservation',async()=>{
const {p,state}=await pageFor();try{await p.goto(base+routePath);await ready(p);
await p.getByRole('combobox',{name:/Комната/}).click();await p.getByRole('option',{name:'Комната 2',exact:true}).click();
await p.waitForURL(u=>u.searchParams.get('room')===r2);assert.equal(await p.locator('.rbc-event').filter({hasText:'Бронь'}).count(),0);assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 1'}).count(),0);
async function selection(date,view,start,end){await p.waitForURL(u=>u.searchParams.get('date')===date&&u.searchParams.get('view')===view&&u.searchParams.get('room')===r2);await p.waitForFunction(()=>document.querySelector('input[type="date"]')?.value!==undefined);await p.waitForResponse(r=>{const u=new URL(r.url());return u.pathname.endsWith('/calendar')&&u.searchParams.get('start')===start&&u.searchParams.get('end')===end;},{timeout:1500}).catch(()=>{assert.ok(state.requests.some(x=>{const u=new URL(x);return u.searchParams.get('start')===start&&u.searchParams.get('end')===end;}));});}
await p.getByRole('button',{name:'Вперёд',exact:true}).click();await selection('2026-11-04','day','2026-11-03T21:00:00.000Z','2026-11-04T21:00:00.000Z');
await p.getByRole('button',{name:'Назад',exact:true}).click();await selection('2026-11-03','day','2026-11-02T21:00:00.000Z','2026-11-03T21:00:00.000Z');
await p.getByRole('button',{name:'Неделя',exact:true}).click();await selection('2026-11-03','week','2026-11-01T21:00:00.000Z','2026-11-08T21:00:00.000Z');assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 2'}).count(),0);
await p.getByRole('button',{name:'Месяц',exact:true}).click();await selection('2026-11-03','month','2026-10-25T21:00:00.000Z','2026-12-06T21:00:00.000Z');await p.locator('.rbc-month-view').waitFor();
await p.getByLabel('Дата',{exact:true}).fill('2026-11-09');await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-09');
await p.getByRole('button',{name:'Сегодня',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-03');assert.equal(new URL(p.url()).searchParams.get('room'),r2);
}finally{await p.context().close();}
});
await test('event/create/slot panel opening focus and 15 minute draft',async()=>{
const {p}=await pageFor();try{await p.goto(base+routePath);await ready(p);
const booking=p.locator('.rbc-event').filter({hasText:'Бронь'});await booking.click();await panel(p).waitFor();
assert.equal(await panel(p).getByRole('link',{name:'Открыть бронь и обслуживание'}).getAttribute('href'),'/bookings/'+bid);
await p.keyboard.press('Escape');await panel(p).waitFor({state:'hidden'});
const create=p.getByRole('button',{name:'Создать блокировку',exact:true});await create.click();await panel(p).waitFor();assert.equal(await panel(p).evaluate(e=>e===document.activeElement),true);
assert.equal(await p.getByLabel('Начало блокировки').inputValue(),'2026-11-03T08:15');assert.equal(await p.getByLabel('Конец блокировки').inputValue(),'2026-11-03T09:15');
await p.keyboard.press('Escape');await panel(p).waitFor({state:'hidden'});assert.equal(await create.evaluate(e=>e===document.activeElement),true);
const slot=p.locator('.rbc-day-slot').nth(1).locator('.rbc-time-slot').nth(48);await slot.scrollIntoViewIfNeeded();await slot.click();await panel(p).waitFor();
assert.equal(await p.getByLabel('Комната блокировки',{exact:true}).inputValue(),r2);
const start=await p.getByLabel('Начало блокировки').inputValue(),end=await p.getByLabel('Конец блокировки').inputValue();assert.equal((Date.parse(end)-Date.parse(start))/60000,15);
assert.equal(start,'2026-11-03T12:00');
await p.getByRole('button',{name:'Вперёд',exact:true}).click();await panel(p).waitFor({state:'hidden'});
}finally{await p.context().close();}
});
for(const variant of ['empty','rooms','zone','long'])await test(variant+' state 1440/390',async()=>{
const {p}=await pageFor({variant});try{await p.goto(base+routePath);
if(variant==='zone')await p.getByRole('heading',{name:'Для календаря сначала укажите город и адрес локации.'}).waitFor();
else if(variant==='rooms'){await p.getByRole('heading',{name:'В локации пока нет комнат'}).waitFor();assert.equal(await p.getByRole('button',{name:'Создать блокировку',exact:true}).isDisabled(),true);}
else {await ready(p);if(variant==='empty')await p.getByRole('heading',{name:'В этом диапазоне нет событий'}).waitFor();}
for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
}finally{await p.context().close();}
});
await test('loading/error/retry',async()=>{const {p,state}=await pageFor({mode:'delay'});try{await p.goto(base+routePath);await p.getByText('Загрузка календаря…',{exact:true}).waitFor();await ready(p);state.mode='error';await p.getByRole('button',{name:'Вперёд',exact:true}).click();await p.getByRole('alert').filter({hasText:'Календарь недоступен'}).waitFor();state.mode='ok';await p.getByRole('button',{name:'Повторить',exact:true}).click();await ready(p);}finally{await p.context().close();}});
for(const role of ['practitioner','guest'])await test(role+' guard',async()=>{const {p}=await pageFor({role});try{await p.goto(base+routePath);if(role==='practitioner')await p.getByRole('heading',{name:'Доступ запрещён'}).waitFor();else await p.waitForURL(u=>u.pathname==='/login');assert.equal(await p.locator('.rbc-calendar').count(),0);}finally{await p.context().close();}});
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
assert.deepEqual(result.errors,[]);assert.deepEqual(result.unexpected,[]);assert.ok(result.cases.every(c=>c.status==='PASS'));result.status='PASS';
}catch(e){result.status='FAIL';result.failure=String(e.stack);process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Browser run 1 results\n\n'+JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({...result,requests:result.requests.length},null,2));}

```

## Browser run 1 results

{
  "run": 1,
  "cases": [
    {
      "name": "story Day 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "story Week 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "story Month 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "story Empty 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "story Navigation 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "story Workspace 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "owner day/zone/events/layout",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "admin day/zone/events/layout",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "room filter navigation ranges and room preservation",
      "status": "FAIL",
      "attempt": 1,
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n1 !== 0\n\n    at file:///workspace/[eval1]:70:63\n    at async test (file:///workspace/[eval1]:23:34)\n    at async file:///workspace/[eval1]:67:1"
    },
    {
      "name": "event/create/slot panel opening focus and 15 minute draft",
      "status": "FAIL",
      "attempt": 1,
      "error": "locator.click: Timeout 7000ms exceeded.\nCall log:\n  - waiting for locator('.rbc-day-slot').nth(1).locator('.rbc-time-slot').nth(48)\n    - locator resolved to <div class=\"rbc-time-slot\"></div>\n  - attempting click action\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-events-container\">…</div> intercepts pointer events\n    - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-events-container\">…</div> intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    13 × waiting for element to be visible, enabled and stable\n       - element is visible, enabled and stable\n       - scrolling into view if needed\n       - done scrolling\n       - <div class=\"rbc-events-container\">…</div> intercepts pointer events\n     - retrying click action\n       - waiting 500ms\n\n    at /workspace/[eval1]:88:127\n    at async test (/workspace/[eval1]:23:34)\n    at async file:///workspace/[eval1]:80:1"
    },
    {
      "name": "empty state 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "rooms state 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "zone state 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "long state 1440/390",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "loading/error/retry",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "practitioner guard",
      "status": "PASS",
      "attempt": 1
    },
    {
      "name": "guest guard",
      "status": "PASS",
      "attempt": 1
    }
  ],
  "errors": [],
  "unexpected": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T21%3A00%3A00.000Z&end=2026-11-04T21%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T21%3A00%3A00.000Z&end=2026-11-04T21%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T21%3A00%3A00.000Z&end=2026-11-04T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current"
  ],
  "aborted": [],
  "realWrites": 0,
  "manifest": "1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19",
  "status": "FAIL",
  "failure": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert.ok(result.cases.every(c=>c.status==='PASS'))\n\n    at file:///workspace/[eval1]:106:82"
}

## Harness history and command

Bootstrap attempt failed before browser launch: data URL cannot resolve bare playwright import. Corrected runner uses direct make -C prog sh stdin, node --input-type=module heredoc containing the recorded script. No source changes. Run 1: 15 PASS, two harness failures. Run 2 repeats only the two failed cases; wait for filtered event DOM removal, use actual mouse coordinates through the calendar event overlay.

## Browser script run 2

```js
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K14a-owner-calendar.md';
const result={run:2,cases:[],errors:[],unexpected:[],requests:[],aborted:[],realWrites:0};
let server,browser;
const id='10000000-0000-4000-8000-000000000001',r2='20000000-0000-4000-8000-000000000002';
const bid='30000000-0000-4000-8000-000000000003';
const now='2026-11-03T05:00:00.000Z',zone='Europe/Moscow';
const owner=C.AccountResponse.parse({id,type:'owner',email:'owner@example.test',status:'active'});
const roles={owner,admin:C.AccountResponse.parse({...owner,type:'admin'}),practitioner:C.AccountResponse.parse({...owner,type:'practitioner'})};
const event={id:'booking',roomId:id,kind:'booking',title:'Бронь',start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',bookingId:bid,blockId:null,comment:null};
const fixture={locationId:id,locationName:'Календарь двух комнат',timezone:zone,rooms:[{id,title:'Комната 1'},{id:r2,title:'Комната 2'}],events:[event,{...event,id:'service',kind:'servicing',title:'Обслуживание',start:event.end,end:'2026-11-03T07:30:00.000Z'},{...event,id:'block',roomId:r2,kind:'block',title:'Ручная блокировка',bookingId:null,blockId:bid,comment:'Подготовка',start:'2026-11-03T08:00:00.000Z',end:'2026-11-03T09:00:00.000Z'}]};
const variants={normal:fixture,empty:{...fixture,events:[]},rooms:{...fixture,rooms:[],events:[]},zone:{...fixture,timezone:null},long:{...fixture,locationName:'Длинное название локации '.repeat(5),rooms:fixture.rooms.map(r=>({...r,title:r.title+' · '+ 'Длинное название комнаты '.repeat(12)}))}};
for(const [k,v] of Object.entries(variants))variants[k]=C.OwnerCalendarResponse.parse(v);
const apiError=C.ApiError.parse({error:{code:'INTERNAL_ERROR',message:'Проверочная ошибка'}});
const routePath='/locations/'+id+'/calendar?date=2026-11-03&view=day&room=';
const panel=p=>p.getByRole('region',{name:'Действия календаря'});
async function test(name,fn){if(!['room filter navigation ranges and room preservation','event/create/slot panel opening focus and 15 minute draft'].includes(name))return;try{await fn();result.cases.push({name,status:'PASS',attempt:2});}catch(e){result.cases.push({name,status:'FAIL',attempt:2,error:String(e.stack)});}}
try{
const manifest=JSON.parse(await readFile('.cache/plan0063/B09-source-sha256.json','utf8'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
result.manifest=manifest.digest;
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://local');assert.ok(!u.pathname.startsWith('/api/'));let f=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
async function pageFor({role='owner',variant='normal',mode='ok'}={}){
const state={role,variant,mode,requests:[]};
const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());try{
if(u.origin!==base)throw new Error('External '+u.href);
if(!u.pathname.startsWith('/api/'))return await route.continue();
result.requests.push(q.method()+' '+u.pathname+u.search);state.requests.push(u.href);
assert.equal(q.method(),'GET');let body,status=200;
if(u.pathname==='/api/v1/auth/sessions/current'){if(role==='guest'){status=401;body=apiError;}else body=roles[role];}
else if(u.pathname==='/api/v1/locations/'+id+'/calendar'){C.OwnerCalendarQuery.parse(Object.fromEntries(u.searchParams));if(state.mode==='delay')await new Promise(r=>setTimeout(r,1200));if(state.mode==='error'){status=503;body=apiError;}else body=variants[state.variant];}
else throw new Error('Unknown API '+u.href);
await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
}catch(e){result.unexpected.push(String(e));await route.abort();}});
const p=await ctx.newPage();p.setDefaultTimeout(7000);await p.clock.setFixedTime(new Date(now));
p.on('pageerror',e=>result.errors.push(String(e)));p.on('requestfailed',q=>result.aborted.push(q.url()+' '+q.failure()?.errorText));
p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))result.errors.push('Resource '+r.status()+' '+r.url());});
return {p,state};
}
async function ready(p){await p.getByRole('heading',{name:/Календарь локации:/}).waitFor();await p.locator('.rbc-time-view').waitFor();}
async function bounds(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);const grid=p.getByRole('region',{name:'Календарь занятости'});if(await grid.count()){assert.equal(await grid.evaluate(e=>getComputedStyle(e).overflowX),'auto');if(p.viewportSize().width===390)assert.ok(await grid.evaluate(e=>e.scrollWidth>e.clientWidth));}}
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
for(const name of ['Day','Week','Month','Empty','Navigation','Workspace'])await test('story '+name+' 1440/390',async()=>{
const story=Object.values(index.entries).find(e=>e.type==='story'&&e.title==='TakeRoom/OwnerCalendar'&&e.name===name);assert.ok(story);
const {p}=await pageFor();try{await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');await p.locator('#storybook-root > *').first().waitFor();for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}if(name==='Workspace')await p.getByRole('button',{name:'Создать блокировку',exact:true}).waitFor();}finally{await p.context().close();}
});
for(const role of ['owner','admin'])await test(role+' day/zone/events/layout',async()=>{
const {p}=await pageFor({role});try{await p.goto(base+routePath);await ready(p);
assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 1'}).count(),1);assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 2'}).count(),1);
assert.ok((await p.locator('.rbc-event').filter({hasText:'Бронь'}).innerText()).includes('09:00'));
assert.ok((await p.locator('.rbc-event').filter({hasText:'Обслуживание'}).innerText()).includes('10:00'));
assert.equal(await p.getByRole('link',{name:'К локации',exact:true}).getAttribute('href'),'/locations/'+id);
for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
if(role==='owner'){await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'.cache/plan0063/K14a-owner-calendar.png',fullPage:true});}
}finally{await p.context().close();}
});
await test('room filter navigation ranges and room preservation',async()=>{
const {p,state}=await pageFor();try{await p.goto(base+routePath);await ready(p);
await p.getByRole('combobox',{name:/Комната/}).click();await p.getByRole('option',{name:'Комната 2',exact:true}).click();
await p.waitForURL(u=>u.searchParams.get('room')===r2);await p.locator('.rbc-event').filter({hasText:'Бронь'}).waitFor({state:'hidden'});assert.equal(await p.locator('.rbc-event').filter({hasText:'Бронь'}).count(),0);assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 1'}).count(),0);
async function selection(date,view,start,end){await p.waitForURL(u=>u.searchParams.get('date')===date&&u.searchParams.get('view')===view&&u.searchParams.get('room')===r2);await p.waitForFunction(()=>document.querySelector('input[type="date"]')?.value!==undefined);await p.waitForResponse(r=>{const u=new URL(r.url());return u.pathname.endsWith('/calendar')&&u.searchParams.get('start')===start&&u.searchParams.get('end')===end;},{timeout:1500}).catch(()=>{assert.ok(state.requests.some(x=>{const u=new URL(x);return u.searchParams.get('start')===start&&u.searchParams.get('end')===end;}));});}
await p.getByRole('button',{name:'Вперёд',exact:true}).click();await selection('2026-11-04','day','2026-11-03T21:00:00.000Z','2026-11-04T21:00:00.000Z');
await p.getByRole('button',{name:'Назад',exact:true}).click();await selection('2026-11-03','day','2026-11-02T21:00:00.000Z','2026-11-03T21:00:00.000Z');
await p.getByRole('button',{name:'Неделя',exact:true}).click();await selection('2026-11-03','week','2026-11-01T21:00:00.000Z','2026-11-08T21:00:00.000Z');assert.equal(await p.locator('.rbc-header').filter({hasText:'Комната 2'}).count(),0);
await p.getByRole('button',{name:'Месяц',exact:true}).click();await selection('2026-11-03','month','2026-10-25T21:00:00.000Z','2026-12-06T21:00:00.000Z');await p.locator('.rbc-month-view').waitFor();
await p.getByLabel('Дата',{exact:true}).fill('2026-11-09');await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-09');
await p.getByRole('button',{name:'Сегодня',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-03');assert.equal(new URL(p.url()).searchParams.get('room'),r2);
}finally{await p.context().close();}
});
await test('event/create/slot panel opening focus and 15 minute draft',async()=>{
const {p}=await pageFor();try{await p.goto(base+routePath);await ready(p);
const booking=p.locator('.rbc-event').filter({hasText:'Бронь'});await booking.click();await panel(p).waitFor();
assert.equal(await panel(p).getByRole('link',{name:'Открыть бронь и обслуживание'}).getAttribute('href'),'/bookings/'+bid);
await p.keyboard.press('Escape');await panel(p).waitFor({state:'hidden'});
const create=p.getByRole('button',{name:'Создать блокировку',exact:true});await create.click();await panel(p).waitFor();assert.equal(await panel(p).evaluate(e=>e===document.activeElement),true);
assert.equal(await p.getByLabel('Начало блокировки').inputValue(),'2026-11-03T08:15');assert.equal(await p.getByLabel('Конец блокировки').inputValue(),'2026-11-03T09:15');
await p.keyboard.press('Escape');await panel(p).waitFor({state:'hidden'});assert.equal(await create.evaluate(e=>e===document.activeElement),true);
const slot=p.locator('.rbc-day-slot').nth(1).locator('.rbc-time-slot').nth(48);await slot.scrollIntoViewIfNeeded();const box=await slot.boundingBox();assert.ok(box);await p.mouse.click(box.x+box.width/2,box.y+box.height/2);await panel(p).waitFor();
assert.equal(await p.getByLabel('Комната блокировки',{exact:true}).inputValue(),r2);
const start=await p.getByLabel('Начало блокировки').inputValue(),end=await p.getByLabel('Конец блокировки').inputValue();assert.equal((Date.parse(end)-Date.parse(start))/60000,15);
assert.equal(start,'2026-11-03T12:00');
await p.getByRole('button',{name:'Вперёд',exact:true}).click();await panel(p).waitFor({state:'hidden'});
}finally{await p.context().close();}
});
for(const variant of ['empty','rooms','zone','long'])await test(variant+' state 1440/390',async()=>{
const {p}=await pageFor({variant});try{await p.goto(base+routePath);
if(variant==='zone')await p.getByRole('heading',{name:'Для календаря сначала укажите город и адрес локации.'}).waitFor();
else if(variant==='rooms'){await p.getByRole('heading',{name:'В локации пока нет комнат'}).waitFor();assert.equal(await p.getByRole('button',{name:'Создать блокировку',exact:true}).isDisabled(),true);}
else {await ready(p);if(variant==='empty')await p.getByRole('heading',{name:'В этом диапазоне нет событий'}).waitFor();}
for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
}finally{await p.context().close();}
});
await test('loading/error/retry',async()=>{const {p,state}=await pageFor({mode:'delay'});try{await p.goto(base+routePath);await p.getByText('Загрузка календаря…',{exact:true}).waitFor();await ready(p);state.mode='error';await p.getByRole('button',{name:'Вперёд',exact:true}).click();await p.getByRole('alert').filter({hasText:'Календарь недоступен'}).waitFor();state.mode='ok';await p.getByRole('button',{name:'Повторить',exact:true}).click();await ready(p);}finally{await p.context().close();}});
for(const role of ['practitioner','guest'])await test(role+' guard',async()=>{const {p}=await pageFor({role});try{await p.goto(base+routePath);if(role==='practitioner')await p.getByRole('heading',{name:'Доступ запрещён'}).waitFor();else await p.waitForURL(u=>u.pathname==='/login');assert.equal(await p.locator('.rbc-calendar').count(),0);}finally{await p.context().close();}});
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
assert.deepEqual(result.errors,[]);assert.deepEqual(result.unexpected,[]);assert.ok(result.cases.every(c=>c.status==='PASS'));result.status='PASS';
}catch(e){result.status='FAIL';result.failure=String(e.stack);process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Browser run 2 results\n\n'+JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({...result,requests:result.requests.length},null,2));}

```

## Browser run 2 results

{
  "run": 2,
  "cases": [
    {
      "name": "room filter navigation ranges and room preservation",
      "status": "PASS",
      "attempt": 2
    },
    {
      "name": "event/create/slot panel opening focus and 15 minute draft",
      "status": "PASS",
      "attempt": 2
    }
  ],
  "errors": [],
  "unexpected": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T21%3A00%3A00.000Z&end=2026-11-04T21%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-01T21%3A00%3A00.000Z&end=2026-11-08T21%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-10-25T21%3A00%3A00.000Z&end=2026-12-06T21%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000001/calendar?start=2026-11-03T21%3A00%3A00.000Z&end=2026-11-04T21%3A00%3A00.000Z"
  ],
  "aborted": [],
  "realWrites": 0,
  "manifest": "1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19",
  "status": "PASS"
}

## Own browser acceptance

Own scope aggregate: 17/17 PASS (15 cases run 1; only two failed harness cases retried and passed run 2). No passed cases repeated. Run 2 slot uses real mouse coordinates at a visible empty quarter-hour cell, without force, synthetic handler calls or CSS changes. UTC clock 2026-11-03T05:00Z; browser America/Los_Angeles; response Europe/Moscow. Browser/server closed in finally. JS/resource errors 0; unexpected requests 0; aborted requests 0; real API/DB writes 0. B09 manifest 578 files unchanged before/after both runs, digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19. Coordinator common check2/web/Storybook PASS; K11b accepted prerequisite.

Screenshot .cache/plan0063/K14a-owner-calendar.png actually viewed via direct SSH base64 response, no filesystem copy outside project. Clear page shell/controls/legend, two room columns, booking adjacent servicing and independent block visible. Shared grid still uses legacy palette; K14c explicitly owns this remaining migration.

Own versus reused: own checks cover shell, states, guards, ranges/navigation/filter, geometry, six existing stories and event/create/slot panel opening without submit. K14b mutation/validation/pending/error evidence on this manifest is still pending; no claim of those states passing here. Coordinated K14b panel/forms/story edits after the recorded 30/30 baseline are intentional and not immutable violations. Models/API/contracts/router/shared calendar remain unchanged. Overall K14 not Done until K14b and K14c accepted. Mocked UI evidence does not prove backend conflict/concurrency/servicing rules A19/A24–A27. Narrow viewport checks do not expand deferred mobile product scope.

## Coordinator acceptance and reused panel evidence

K14a own 17/17 cases accepted by coordinator. Reused on the identical B09 manifest: [K14b owner calendar panel evidence](0063-K14b-owner-calendar-panel.md), 30 story viewport cases plus 13 route cases PASS, including create/pending/errors/focus/refetch. These were performed by K14b, not repeated by K14a. Its combined selected-room → slot → POST case remains NOT VERIFIED after three harness runs; no fourth retry. K14a actual geometry slot-opening PASS separately proves room/start/end draft and 15-minute duration, not POST after slot selection. Do not combine independent evidence into a claimed end-to-end pass. Overall K14 remains pending K14c shared palette migration and K19 classification of this combined gap. This supersedes the earlier pending K14b reuse note without removing historical status.
