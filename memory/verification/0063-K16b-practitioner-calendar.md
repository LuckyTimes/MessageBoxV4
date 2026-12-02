# K16b — Practitioner calendar

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. Direct SSH local only; runtime through existing Make/Docker. Scope clean at start; coordinator owns parent/status/graph. Shared grid K14c remains separate.

## Immutable baseline SHA256

```json
{
  "apps/web/src/features/practitioner-calendar/model/use-practitioner-calendar.ts": "f98c322718e0b43f074e315c79bda2a552a0ff94bd110119787ceee2dbed7d50",
  "apps/web/src/features/practitioner-calendar/api/calendar.ts": "9cf4470363b113889908dd35ebbc4ceec128b8f980f7cb1789af4134f8eade90",
  "apps/web/src/shared/calendar/CalendarGrid.tsx": "e4faaf78c663d19fa53c9b03681c2c79768a041ea49f201f7c7f6b497a8f7d8c",
  "apps/web/src/shared/calendar/CalendarNavigation.tsx": "4144eec5bd83e7cc052c7744b84c9b2bc52aba13e06ea3c186ddd3650864abd1",
  "apps/web/src/shared/calendar/Calendar.module.css": "0e406cce2f855c9d6fa2ea2567d70c249da82a6c7e35474790bb250145c5789c",
  "apps/web/src/shared/calendar/calendar-time.ts": "ce221af44fcf46c163c0af9402ca78530a36bb18228bb659a34e1fd667771316",
  "apps/web/src/shared/calendar/use-calendar-selection.ts": "2731f4f91d8355077397cfaa5f4b0e2adb9b678ae430d2330343aa4d96c7e8cd",
  "packages/contracts/src/practitioner-calendar.ts": "7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6",
  "packages/contracts/src/owner-calendar.ts": "ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202",
  "packages/contracts/src/booking-details.ts": "2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef",
  "packages/contracts/src/booking-confirmation.ts": "517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847",
  "apps/web/src/app/router.tsx": "efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409",
  "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
  "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c"
}
```

No browser/check/build executed yet. B09 source stage. K11 presentation may change concurrently; its hooks/contracts remain immutable.

## Source stage

Seven production/story files changed; original eight story exports retained plus LongSnapshotNames. Source diff reviewed: actor/room key, mapping, ordering, cancelled text, range/timezone setup, event and slot callbacks unchanged. All fourteen immutable SHA256 paths match. Scoped git diff --check PASS; text newline/trailing whitespace PASS through Make/Docker inline Node. Prettier ran only on seven scoped source files. No own check/build/browser before coordinator gate.

Preparation history: one shell quoting error occurred before SSH execution and before any file mutation; corrected quoting once. No product or browser test failure.

## Exact browser run 1 script

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {DateTime} from 'luxon';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K16b-practitioner-calendar.md';
const results={run:1,cases:[],errors:[],requests:[],aborts:[],writes:0};
let server,browser;
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',bid='10000000-0000-4000-8000-000000000003',bid2='10000000-0000-4000-8000-000000000004';
const zone='Asia/Vladivostok',roomZone='Europe/Moscow',now='2026-10-31T14:05:00.000Z';
const account=C.AccountResponse.parse({id:rid,type:'practitioner',email:'calendar@example.test',status:'active'});
const owner=C.AccountResponse.parse({...account,type:'owner'});
const contacts={phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null};
const longRoom='СохранённаяБольшаяКомнатаДляПрактикиСДлиннымНазваниеБезПробелов';
const longLocation='Сохранённое пространство для индивидуальных консультаций на набережной — снимок названия';
const events=[
{id:bid,roomId:rid,locationId:lid,roomName:longRoom,locationName:longLocation,start:'2026-11-03T13:00:00.000Z',end:'2026-11-03T15:00:00.000Z',durationMinutes:120,isCancelled:false},
{id:bid2,roomId:rid,locationId:rid,roomName:'Комната другой локации',locationName:'Вторая локация',start:'2026-11-03T02:00:00.000Z',end:'2026-11-03T03:00:00.000Z',durationMinutes:60,isCancelled:true}
];
const personal=C.PractitionerCalendarResponse.parse({timezone:zone,events});
const personalEmpty=C.PractitionerCalendarResponse.parse({timezone:zone,events:[]});
const roomCalendar=C.RoomCalendarResponse.parse({roomId:rid,roomName:'Текущее имя комнаты',locationName:'Текущее имя локации',timezone:roomZone,events:[{start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',title:'Занято'}]});
const roomEmpty=C.RoomCalendarResponse.parse({...roomCalendar,events:[]});
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'120000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:240,bookingHorizonDays:30,defaultServicingMinutes:30});
const details=Object.fromEntries(events.map(e=>[e.id,C.BookingDetailsResponse.parse({id:e.id,roomId:rid,start:e.start,end:e.end,isCancelled:e.isCancelled,quote:{priceMinor:'240000',currency:'RUB',durationMinutes:e.durationMinutes,servicingMinutes:30},terms,snapshots:{roomName:e.roomName,locationName:e.locationName,holdingName:'Сохранённый холдинг',practitionerName:'Мастер',address:'Сохранённый адрес',timezone:zone},timezone:zone,locationContacts:contacts,practitionerContacts:contacts})]));
const room=C.PublicPageResponse.parse({resource:'rooms',id:rid,name:'Текущее имя комнаты',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=C.PublicPageResponse.parse({resource:'locations',id:lid,name:'Текущее имя локации',description:null,holdingId:rid,contacts,city:{providerPlaceId:'moscow-test',name:'Москва',region:'Москва',countryCode:'ru',timezone:roomZone},address:'Текущий адрес',point:{longitude:37,latitude:55},mapUrl:null});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Тестовая недоступность'}});
async function test(name,fn){try{await fn();results.cases.push({name,attempt:1,status:'PASS'});}catch(e){results.cases.push({name,attempt:1,status:'FAIL',error:String(e.stack)});}console.log(name+': '+results.cases.at(-1).status);}
function expectedRange(date,view,z){const d=DateTime.fromISO(date,{zone:z}),s=view==='month'?d.startOf('month').startOf('week'):d.startOf(view),e=view==='month'?d.endOf('month').endOf('week').plus({milliseconds:1}):s.plus(view==='day'?{days:1}:{weeks:1});return {start:s.toUTC().toISO(),end:e.toUTC().toISO()};}
try{
const manifest=JSON.parse(await readFile('.cache/plan0063/B09-source-sha256.json','utf8'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifest=manifest.digest;
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;let f=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
async function pageFor(state={}){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'UTC'});
 const ownRequests=[];
 await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url());
 if(u.origin!==base){results.errors.push('External '+u.href);await route.abort();return;}
 if(!u.pathname.startsWith('/api/')){await route.continue();return;}
 const record={method:req.method(),path:u.pathname,query:Object.fromEntries(u.searchParams)};
 results.requests.push(record);ownRequests.push(record);
 try{
 assert.equal(req.method(),'GET');let data,status=200;
 if(u.pathname==='/api/v1/auth/sessions/current'){data=state.role==='owner'?owner:account;if(state.role==='guest'){status=401;data=failure;}}
 else if(u.pathname==='/api/v1/practitioners/me/calendar'||u.pathname==='/api/v1/rooms/'+rid+'/booking-calendar'){
 C.PractitionerCalendarQuery.parse(Object.fromEntries(u.searchParams));
 if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
 data=u.pathname.includes('/rooms/')?(state.empty?roomEmpty:roomCalendar):(state.empty?personalEmpty:personal);
 if(state.error){status=503;data=failure;}
 }else if(u.pathname==='/api/v1/bookings/'+bid||u.pathname==='/api/v1/bookings/'+bid2)data=details[u.pathname.split('/').at(-1)];
 else if(u.pathname==='/api/v1/public/rooms/'+rid)data=room;
 else if(u.pathname==='/api/v1/public/locations/'+lid)data=location;
 else throw new Error('Unexpected API '+u.href);
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 }catch(e){if(req.method()!=='GET')results.writes++;results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 await p.clock.setFixedTime(new Date(now));
 p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('requestfailed',q=>{const x={url:q.url(),error:q.failure()?.errorText};results.aborts.push(x);if(!q.url().includes('/api/'))results.errors.push('Resource failed '+q.url());});
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource HTTP '+r.status()+' '+r.url());});
 return {p,state,ownRequests};
}
async function loaded(p){await p.getByRole('heading',{level:1,name:/Мой календарь бронирований|Календарь комнаты:/}).waitFor();}
async function bounds(p){
 for(const name of ['Список событий','События календаря']){const e=p.getByRole(name==='Список событий'?'region':'list',{name,exact:true});const b=await e.boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=p.viewportSize().width+1,name+JSON.stringify(b));}
 assert.ok(await p.locator('body').evaluate(e=>e.scrollWidth<=innerWidth+1),'page overflow');
 assert.equal(await p.getByRole('region',{name:'Календарь занятости',exact:true}).getAttribute('tabindex'),'0');
}
async function readyRange(p,requests,date,view,z){
 await p.waitForFunction(({date,view})=>document.querySelector('input[type=date]')?.value===date&&[...document.querySelectorAll('button[aria-pressed=true]')].some(x=>x.textContent===({day:'День',week:'Неделя',month:'Месяц'})[view]),{date,view});
 const e=expectedRange(date,view,z);
 await p.waitForFunction(()=>!document.querySelector('[aria-label="Загрузка календаря…"]'));
 assert.ok(requests.some(r=>r.query.start===e.start&&r.query.end===e.end),'expected range '+JSON.stringify(e));
}
const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
const stories=Object.values(idx.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/PractitionerCalendar');
assert.deepEqual(stories.map(s=>s.name).sort(),['Day','Week','Month','Empty','Cancelled','Room','Midnight','Multiple Locations','Long Snapshot Names'].sort());
for(const story of stories)await test('story '+story.name,async()=>{
 const {p}=await pageFor();await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');
 await loaded(p);for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 await p.context().close();
});
for(const isRoom of [false,true]){
 const path=isRoom?'/rooms/'+rid+'/calendar':'/account/calendar';
 await test((isRoom?'room':'personal')+' loading then empty',async()=>{
 const {p}=await pageFor({delay:300,empty:true});await p.goto(base+path+'?date=2026-11-03');
 await p.getByRole('status',{name:'Загрузка календаря…',exact:true}).waitFor();await loaded(p);
 await p.getByRole('heading',{name:'В этом диапазоне нет событий',exact:true}).waitFor();await p.context().close();
 });
 await test((isRoom?'room':'personal')+' error keyboard retry',async()=>{
 const {p,state}=await pageFor({error:true});await p.goto(base+path+'?date=2026-11-03');
 await p.getByRole('alert').filter({hasText:'Календарь недоступен'}).waitFor();
 const retry=p.getByRole('button',{name:'Повторить',exact:true});await retry.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.ok(await retry.evaluate(e=>e===document.activeElement));
 state.error=false;await p.keyboard.press('Enter');await loaded(p);await p.context().close();
 });
 for(const role of ['guest','owner'])await test((isRoom?'room':'personal')+' denial '+role,async()=>{
 const {p,ownRequests}=await pageFor({role});await p.goto(base+path);
 if(role==='guest')await p.waitForURL(/\/login/);else await p.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 assert.equal(ownRequests.filter(r=>r.path.endsWith('/calendar')||r.path.endsWith('/booking-calendar')).length,0);await p.context().close();
 });
}
await test('personal snapshots midnight cancelled desktop mobile screenshot keyboard',async()=>{
 const {p,ownRequests}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03&view=day');await loaded(p);
 const list=p.getByRole('list',{name:'События календаря',exact:true});
 assert.deepEqual(await list.locator('li strong').allTextContents(),[longLocation+' · '+longRoom,'Отменена · Вторая локация · Комната другой локации']);
 assert.ok((await list.innerText()).includes('03.11.2026 23:00 — 04.11.2026 01:00 · 120 мин'));
 await readyRange(p,ownRequests,'2026-11-03','day',zone);
 assert.ok(ownRequests.some(r=>r.query.start==='2026-11-03T00:00:00.000Z'));
 assert.equal(await p.getByRole('heading',{level:1}).evaluate(e=>getComputedStyle(e).color),'rgb(36, 36, 36)');
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 const link=list.getByRole('link',{name:'Детали брони',exact:true}).first();await link.focus();assert.equal(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
 await p.keyboard.press('Tab');assert.ok(await list.getByRole('link',{name:'Календарь комнаты',exact:true}).first().evaluate(e=>e===document.activeElement));
 await p.setViewportSize({width:1440,height:1000});await p.evaluate(()=>scrollTo(0,0));const desktop=await p.screenshot({fullPage:true});
 await p.setViewportSize({width:390,height:844});await p.evaluate(()=>scrollTo(0,0));const mobile=await p.screenshot({fullPage:true});
 const board=await browser.newPage({viewport:{width:1850,height:1100}});await board.setContent('<body style="margin:0;background:#eee;display:flex;align-items:flex-start;gap:20px"><img width="1440" src="data:image/png;base64,'+desktop.toString('base64')+'"><img width="390" src="data:image/png;base64,'+mobile.toString('base64')+'"></body>');await board.locator('img').evaluateAll(es=>Promise.all(es.map(e=>e.decode())));await board.screenshot({path:'artifacts/anthropic-migration-0063/K16b-practitioner-calendar.png',fullPage:true});await board.close();
 await p.context().close();
});
await test('date navigation day week month URL history query cleanup',async()=>{
 const {p,ownRequests}=await pageFor({empty:true});await p.goto(base+'/account/calendar?date=2026-11-03&view=day&room='+rid+'&offset=9&junk=1');await loaded(p);
 const change=async(name,date,view)=>{await p.getByRole('button',{name,exact:true}).click();await readyRange(p,ownRequests,date,view,zone);const u=new URL(p.url());assert.equal(u.searchParams.get('room'),rid);assert.equal(u.searchParams.get('offset'),null);assert.equal(u.searchParams.get('junk'),null);};
 await change('Вперёд','2026-11-04','day');await change('Назад','2026-11-03','day');await change('Неделя','2026-11-03','week');await change('Вперёд','2026-11-10','week');await change('Назад','2026-11-03','week');await change('Месяц','2026-11-03','month');await change('Вперёд','2026-12-03','month');await change('Назад','2026-11-03','month');await change('Сегодня','2026-11-01','month');
 await p.getByLabel('Дата',{exact:true}).fill('2026-10-31');await readyRange(p,ownRequests,'2026-10-31','month',zone);
 await p.goBack();await readyRange(p,ownRequests,'2026-11-01','month',zone);await p.goForward();await readyRange(p,ownRequests,'2026-10-31','month',zone);await p.context().close();
});
await test('invalid date view fallback and UTC local midnight',async()=>{
 const {p,ownRequests}=await pageFor({empty:true});await p.goto(base+'/account/calendar?date=invalid&view=invalid&room='+rid);await loaded(p);
 await readyRange(p,ownRequests,'2026-11-01','day',zone);
 assert.ok(ownRequests.some(r=>r.query.start==='2026-10-31T00:00:00.000Z'));
 assert.ok(ownRequests.some(r=>r.query.start==='2026-10-31T14:00:00.000Z'&&r.query.end==='2026-11-01T14:00:00.000Z'));await p.context().close();
});
await test('details link and cancelled snapshot detail',async()=>{
 const {p}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03');await loaded(p);
 const links=p.getByRole('list',{name:'События календаря',exact:true}).getByRole('link',{name:'Детали брони',exact:true});
 await links.nth(1).focus();await p.keyboard.press('Enter');await p.waitForURL('**/bookings/'+bid2);
 await p.getByRole('heading',{name:'Ваша бронь',exact:true}).waitFor();
 const text=await p.locator('main').innerText();for(const expected of ['Комната другой локации','Вторая локация','Бронь отменена','60 мин.','Asia/Vladivostok','Сохранённый адрес'])assert.ok(text.includes(expected),expected);
 await p.context().close();
});
await test('event details link snapshot interval quote terms',async()=>{
 const {p}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03&view=week');await loaded(p);
 await p.locator('.rbc-event').filter({hasText:longRoom}).first().click();await p.waitForURL('**/bookings/'+bid);await p.getByRole('heading',{name:'Ваша бронь',exact:true}).waitFor();
 const text=await p.locator('main').innerText();for(const expected of [longRoom,longLocation,'03.11.2026 23:00','04.11.2026 01:00','120 мин.','30 мин, не оплачивается.','Сохранённый тариф:','Минимальная аренда: 15'])assert.ok(text.includes(expected),expected);
 await p.context().close();
});
await test('room link anonymized calendar and manual booking',async()=>{
 const {p,ownRequests}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03');await loaded(p);
 await p.getByRole('list',{name:'События календаря',exact:true}).getByRole('link',{name:'Календарь комнаты',exact:true}).first().focus();await p.keyboard.press('Enter');await p.waitForURL('**/rooms/'+rid+'/calendar');await loaded(p);
 await p.getByLabel('Дата',{exact:true}).fill('2026-11-03');await readyRange(p,ownRequests,'2026-11-03','day',roomZone);
 const list=p.getByRole('list',{name:'События календаря',exact:true});assert.deepEqual(await list.locator('strong').allTextContents(),['Занято']);assert.equal(await list.getByRole('link').count(),0);
 assert.ok((await p.locator('main').innerText()).includes('Пустая ячейка не гарантирует доступность'));assert.ok(!(await p.locator('main').innerText()).includes(longRoom));
 await p.getByRole('link',{name:'Выбрать время вручную',exact:true}).focus();await p.keyboard.press('Enter');await p.waitForURL('**/rooms/'+rid+'/book');await p.locator('#booking-start').waitFor();assert.equal(await p.locator('#booking-start').inputValue(),'');await p.context().close();
});
await test('room slot exact UTC transfer and personal nonselectable',async()=>{
 const {p}=await pageFor({empty:true});await p.goto(base+'/rooms/'+rid+'/calendar?date=2026-11-03&view=day');await loaded(p);
 const slot=p.locator('.rbc-day-slot .rbc-time-slot').nth(32);await slot.scrollIntoViewIfNeeded();await slot.click();await p.waitForURL('**/rooms/'+rid+'/book?*');
 const q=new URL(p.url()).searchParams;assert.equal(q.get('start'),'2026-11-03T05:00:00.000Z');assert.equal(q.get('end'),'2026-11-03T05:15:00.000Z');
 await p.locator('#booking-start').waitFor();assert.equal(await p.locator('#booking-start').inputValue(),'2026-11-03T08:00');assert.equal(await p.locator('#booking-end').inputValue(),'2026-11-03T08:15');
 await p.goto(base+'/account/calendar?date=2026-11-03&view=day');await loaded(p);const personalSlot=p.locator('.rbc-day-slot .rbc-time-slot').nth(32);await personalSlot.scrollIntoViewIfNeeded();await personalSlot.click();assert.equal(new URL(p.url()).pathname,'/account/calendar');assert.equal(await p.getByRole('link',{name:'Выбрать время вручную',exact:true}).count(),0);await p.context().close();
});
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifestAfter='578 unchanged';
}catch(e){results.errors.push(String(e.stack));}
finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));const fence=String.fromCharCode(96).repeat(3);await appendFile(report,'\n## Browser run 1 results\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');console.log(JSON.stringify({cases:results.cases,errors:results.errors,writes:results.writes}));}

```

Run 1: HARNESS FAIL before browser or any case: ERR_MODULE_NOT_FOUND luxon from workspace root. Corrected to installed apps/web/node_modules/luxon/build/es6/luxon.mjs, verified package exports. Two tool-JavaScript quoting parse errors also occurred before shell execution. No product failure and no passed cases repeated.

## Exact browser run 2 script

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {DateTime} from './apps/web/node_modules/luxon/build/es6/luxon.mjs';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K16b-practitioner-calendar.md';
const results={run:2,cases:[],errors:[],requests:[],aborts:[],writes:0};
let server,browser;
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',bid='10000000-0000-4000-8000-000000000003',bid2='10000000-0000-4000-8000-000000000004';
const zone='Asia/Vladivostok',roomZone='Europe/Moscow',now='2026-10-31T14:05:00.000Z';
const account=C.AccountResponse.parse({id:rid,type:'practitioner',email:'calendar@example.test',status:'active'});
const owner=C.AccountResponse.parse({...account,type:'owner'});
const contacts={phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null};
const longRoom='СохранённаяБольшаяКомнатаДляПрактикиСДлиннымНазваниеБезПробелов';
const longLocation='Сохранённое пространство для индивидуальных консультаций на набережной — снимок названия';
const events=[
{id:bid,roomId:rid,locationId:lid,roomName:longRoom,locationName:longLocation,start:'2026-11-03T13:00:00.000Z',end:'2026-11-03T15:00:00.000Z',durationMinutes:120,isCancelled:false},
{id:bid2,roomId:rid,locationId:rid,roomName:'Комната другой локации',locationName:'Вторая локация',start:'2026-11-03T02:00:00.000Z',end:'2026-11-03T03:00:00.000Z',durationMinutes:60,isCancelled:true}
];
const personal=C.PractitionerCalendarResponse.parse({timezone:zone,events});
const personalEmpty=C.PractitionerCalendarResponse.parse({timezone:zone,events:[]});
const roomCalendar=C.RoomCalendarResponse.parse({roomId:rid,roomName:'Текущее имя комнаты',locationName:'Текущее имя локации',timezone:roomZone,events:[{start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',title:'Занято'}]});
const roomEmpty=C.RoomCalendarResponse.parse({...roomCalendar,events:[]});
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'120000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:240,bookingHorizonDays:30,defaultServicingMinutes:30});
const details=Object.fromEntries(events.map(e=>[e.id,C.BookingDetailsResponse.parse({id:e.id,roomId:rid,start:e.start,end:e.end,isCancelled:e.isCancelled,quote:{priceMinor:'240000',currency:'RUB',durationMinutes:e.durationMinutes,servicingMinutes:30},terms,snapshots:{roomName:e.roomName,locationName:e.locationName,holdingName:'Сохранённый холдинг',practitionerName:'Мастер',address:'Сохранённый адрес',timezone:zone},timezone:zone,locationContacts:contacts,practitionerContacts:contacts})]));
const room=C.PublicPageResponse.parse({resource:'rooms',id:rid,name:'Текущее имя комнаты',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=C.PublicPageResponse.parse({resource:'locations',id:lid,name:'Текущее имя локации',description:null,holdingId:rid,contacts,city:{providerPlaceId:'moscow-test',name:'Москва',region:'Москва',countryCode:'ru',timezone:roomZone},address:'Текущий адрес',point:{longitude:37,latitude:55},mapUrl:null});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Тестовая недоступность'}});
async function test(name,fn){try{await fn();results.cases.push({name,attempt:1,status:'PASS'});}catch(e){results.cases.push({name,attempt:1,status:'FAIL',error:String(e.stack)});}console.log(name+': '+results.cases.at(-1).status);}
function expectedRange(date,view,z){const d=DateTime.fromISO(date,{zone:z}),s=view==='month'?d.startOf('month').startOf('week'):d.startOf(view),e=view==='month'?d.endOf('month').endOf('week').plus({milliseconds:1}):s.plus(view==='day'?{days:1}:{weeks:1});return {start:s.toUTC().toISO(),end:e.toUTC().toISO()};}
try{
const manifest=JSON.parse(await readFile('.cache/plan0063/B09-source-sha256.json','utf8'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifest=manifest.digest;
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;let f=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
async function pageFor(state={}){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'UTC'});
 const ownRequests=[];
 await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url());
 if(u.origin!==base){results.errors.push('External '+u.href);await route.abort();return;}
 if(!u.pathname.startsWith('/api/')){await route.continue();return;}
 const record={method:req.method(),path:u.pathname,query:Object.fromEntries(u.searchParams)};
 results.requests.push(record);ownRequests.push(record);
 try{
 assert.equal(req.method(),'GET');let data,status=200;
 if(u.pathname==='/api/v1/auth/sessions/current'){data=state.role==='owner'?owner:account;if(state.role==='guest'){status=401;data=failure;}}
 else if(u.pathname==='/api/v1/practitioners/me/calendar'||u.pathname==='/api/v1/rooms/'+rid+'/booking-calendar'){
 C.PractitionerCalendarQuery.parse(Object.fromEntries(u.searchParams));
 if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
 data=u.pathname.includes('/rooms/')?(state.empty?roomEmpty:roomCalendar):(state.empty?personalEmpty:personal);
 if(state.error){status=503;data=failure;}
 }else if(u.pathname==='/api/v1/bookings/'+bid||u.pathname==='/api/v1/bookings/'+bid2)data=details[u.pathname.split('/').at(-1)];
 else if(u.pathname==='/api/v1/public/rooms/'+rid)data=room;
 else if(u.pathname==='/api/v1/public/locations/'+lid)data=location;
 else throw new Error('Unexpected API '+u.href);
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 }catch(e){if(req.method()!=='GET')results.writes++;results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 await p.clock.setFixedTime(new Date(now));
 p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('requestfailed',q=>{const x={url:q.url(),error:q.failure()?.errorText};results.aborts.push(x);if(!q.url().includes('/api/'))results.errors.push('Resource failed '+q.url());});
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource HTTP '+r.status()+' '+r.url());});
 return {p,state,ownRequests};
}
async function loaded(p){await p.getByRole('heading',{level:1,name:/Мой календарь бронирований|Календарь комнаты:/}).waitFor();}
async function bounds(p){
 for(const name of ['Список событий','События календаря']){const e=p.getByRole(name==='Список событий'?'region':'list',{name,exact:true});const b=await e.boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=p.viewportSize().width+1,name+JSON.stringify(b));}
 assert.ok(await p.locator('body').evaluate(e=>e.scrollWidth<=innerWidth+1),'page overflow');
 assert.equal(await p.getByRole('region',{name:'Календарь занятости',exact:true}).getAttribute('tabindex'),'0');
}
async function readyRange(p,requests,date,view,z){
 await p.waitForFunction(({date,view})=>document.querySelector('input[type=date]')?.value===date&&[...document.querySelectorAll('button[aria-pressed=true]')].some(x=>x.textContent===({day:'День',week:'Неделя',month:'Месяц'})[view]),{date,view});
 const e=expectedRange(date,view,z);
 await p.waitForFunction(()=>!document.querySelector('[aria-label="Загрузка календаря…"]'));
 assert.ok(requests.some(r=>r.query.start===e.start&&r.query.end===e.end),'expected range '+JSON.stringify(e));
}
const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
const stories=Object.values(idx.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/PractitionerCalendar');
assert.deepEqual(stories.map(s=>s.name).sort(),['Day','Week','Month','Empty','Cancelled','Room','Midnight','Multiple Locations','Long Snapshot Names'].sort());
for(const story of stories)await test('story '+story.name,async()=>{
 const {p}=await pageFor();await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');
 await loaded(p);for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 await p.context().close();
});
for(const isRoom of [false,true]){
 const path=isRoom?'/rooms/'+rid+'/calendar':'/account/calendar';
 await test((isRoom?'room':'personal')+' loading then empty',async()=>{
 const {p}=await pageFor({delay:300,empty:true});await p.goto(base+path+'?date=2026-11-03');
 await p.getByRole('status',{name:'Загрузка календаря…',exact:true}).waitFor();await loaded(p);
 await p.getByRole('heading',{name:'В этом диапазоне нет событий',exact:true}).waitFor();await p.context().close();
 });
 await test((isRoom?'room':'personal')+' error keyboard retry',async()=>{
 const {p,state}=await pageFor({error:true});await p.goto(base+path+'?date=2026-11-03');
 await p.getByRole('alert').filter({hasText:'Календарь недоступен'}).waitFor();
 const retry=p.getByRole('button',{name:'Повторить',exact:true});await retry.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.ok(await retry.evaluate(e=>e===document.activeElement));
 state.error=false;await p.keyboard.press('Enter');await loaded(p);await p.context().close();
 });
 for(const role of ['guest','owner'])await test((isRoom?'room':'personal')+' denial '+role,async()=>{
 const {p,ownRequests}=await pageFor({role});await p.goto(base+path);
 if(role==='guest')await p.waitForURL(/\/login/);else await p.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 assert.equal(ownRequests.filter(r=>r.path.endsWith('/calendar')||r.path.endsWith('/booking-calendar')).length,0);await p.context().close();
 });
}
await test('personal snapshots midnight cancelled desktop mobile screenshot keyboard',async()=>{
 const {p,ownRequests}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03&view=day');await loaded(p);
 const list=p.getByRole('list',{name:'События календаря',exact:true});
 assert.deepEqual(await list.locator('li strong').allTextContents(),[longLocation+' · '+longRoom,'Отменена · Вторая локация · Комната другой локации']);
 assert.ok((await list.innerText()).includes('03.11.2026 23:00 — 04.11.2026 01:00 · 120 мин'));
 await readyRange(p,ownRequests,'2026-11-03','day',zone);
 assert.ok(ownRequests.some(r=>r.query.start==='2026-11-03T00:00:00.000Z'));
 assert.equal(await p.getByRole('heading',{level:1}).evaluate(e=>getComputedStyle(e).color),'rgb(36, 36, 36)');
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 const link=list.getByRole('link',{name:'Детали брони',exact:true}).first();await link.focus();assert.equal(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
 await p.keyboard.press('Tab');assert.ok(await list.getByRole('link',{name:'Календарь комнаты',exact:true}).first().evaluate(e=>e===document.activeElement));
 await p.setViewportSize({width:1440,height:1000});await p.evaluate(()=>scrollTo(0,0));const desktop=await p.screenshot({fullPage:true});
 await p.setViewportSize({width:390,height:844});await p.evaluate(()=>scrollTo(0,0));const mobile=await p.screenshot({fullPage:true});
 const board=await browser.newPage({viewport:{width:1850,height:1100}});await board.setContent('<body style="margin:0;background:#eee;display:flex;align-items:flex-start;gap:20px"><img width="1440" src="data:image/png;base64,'+desktop.toString('base64')+'"><img width="390" src="data:image/png;base64,'+mobile.toString('base64')+'"></body>');await board.locator('img').evaluateAll(es=>Promise.all(es.map(e=>e.decode())));await board.screenshot({path:'artifacts/anthropic-migration-0063/K16b-practitioner-calendar.png',fullPage:true});await board.close();
 await p.context().close();
});
await test('date navigation day week month URL history query cleanup',async()=>{
 const {p,ownRequests}=await pageFor({empty:true});await p.goto(base+'/account/calendar?date=2026-11-03&view=day&room='+rid+'&offset=9&junk=1');await loaded(p);
 const change=async(name,date,view)=>{await p.getByRole('button',{name,exact:true}).click();await readyRange(p,ownRequests,date,view,zone);const u=new URL(p.url());assert.equal(u.searchParams.get('room'),rid);assert.equal(u.searchParams.get('offset'),null);assert.equal(u.searchParams.get('junk'),null);};
 await change('Вперёд','2026-11-04','day');await change('Назад','2026-11-03','day');await change('Неделя','2026-11-03','week');await change('Вперёд','2026-11-10','week');await change('Назад','2026-11-03','week');await change('Месяц','2026-11-03','month');await change('Вперёд','2026-12-03','month');await change('Назад','2026-11-03','month');await change('Сегодня','2026-11-01','month');
 await p.getByLabel('Дата',{exact:true}).fill('2026-10-31');await readyRange(p,ownRequests,'2026-10-31','month',zone);
 await p.goBack();await readyRange(p,ownRequests,'2026-11-01','month',zone);await p.goForward();await readyRange(p,ownRequests,'2026-10-31','month',zone);await p.context().close();
});
await test('invalid date view fallback and UTC local midnight',async()=>{
 const {p,ownRequests}=await pageFor({empty:true});await p.goto(base+'/account/calendar?date=invalid&view=invalid&room='+rid);await loaded(p);
 await readyRange(p,ownRequests,'2026-11-01','day',zone);
 assert.ok(ownRequests.some(r=>r.query.start==='2026-10-31T00:00:00.000Z'));
 assert.ok(ownRequests.some(r=>r.query.start==='2026-10-31T14:00:00.000Z'&&r.query.end==='2026-11-01T14:00:00.000Z'));await p.context().close();
});
await test('details link and cancelled snapshot detail',async()=>{
 const {p}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03');await loaded(p);
 const links=p.getByRole('list',{name:'События календаря',exact:true}).getByRole('link',{name:'Детали брони',exact:true});
 await links.nth(1).focus();await p.keyboard.press('Enter');await p.waitForURL('**/bookings/'+bid2);
 await p.getByRole('heading',{name:'Ваша бронь',exact:true}).waitFor();
 const text=await p.locator('main').innerText();for(const expected of ['Комната другой локации','Вторая локация','Бронь отменена','60 мин.','Asia/Vladivostok','Сохранённый адрес'])assert.ok(text.includes(expected),expected);
 await p.context().close();
});
await test('event details link snapshot interval quote terms',async()=>{
 const {p}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03&view=week');await loaded(p);
 await p.locator('.rbc-event').filter({hasText:longRoom}).first().click();await p.waitForURL('**/bookings/'+bid);await p.getByRole('heading',{name:'Ваша бронь',exact:true}).waitFor();
 const text=await p.locator('main').innerText();for(const expected of [longRoom,longLocation,'03.11.2026 23:00','04.11.2026 01:00','120 мин.','30 мин, не оплачивается.','Сохранённый тариф:','Минимальная аренда: 15'])assert.ok(text.includes(expected),expected);
 await p.context().close();
});
await test('room link anonymized calendar and manual booking',async()=>{
 const {p,ownRequests}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03');await loaded(p);
 await p.getByRole('list',{name:'События календаря',exact:true}).getByRole('link',{name:'Календарь комнаты',exact:true}).first().focus();await p.keyboard.press('Enter');await p.waitForURL('**/rooms/'+rid+'/calendar');await loaded(p);
 await p.getByLabel('Дата',{exact:true}).fill('2026-11-03');await readyRange(p,ownRequests,'2026-11-03','day',roomZone);
 const list=p.getByRole('list',{name:'События календаря',exact:true});assert.deepEqual(await list.locator('strong').allTextContents(),['Занято']);assert.equal(await list.getByRole('link').count(),0);
 assert.ok((await p.locator('main').innerText()).includes('Пустая ячейка не гарантирует доступность'));assert.ok(!(await p.locator('main').innerText()).includes(longRoom));
 await p.getByRole('link',{name:'Выбрать время вручную',exact:true}).focus();await p.keyboard.press('Enter');await p.waitForURL('**/rooms/'+rid+'/book');await p.locator('#booking-start').waitFor();assert.equal(await p.locator('#booking-start').inputValue(),'');await p.context().close();
});
await test('room slot exact UTC transfer and personal nonselectable',async()=>{
 const {p}=await pageFor({empty:true});await p.goto(base+'/rooms/'+rid+'/calendar?date=2026-11-03&view=day');await loaded(p);
 const slot=p.locator('.rbc-day-slot .rbc-time-slot').nth(32);await slot.scrollIntoViewIfNeeded();await slot.click();await p.waitForURL('**/rooms/'+rid+'/book?*');
 const q=new URL(p.url()).searchParams;assert.equal(q.get('start'),'2026-11-03T05:00:00.000Z');assert.equal(q.get('end'),'2026-11-03T05:15:00.000Z');
 await p.locator('#booking-start').waitFor();assert.equal(await p.locator('#booking-start').inputValue(),'2026-11-03T08:00');assert.equal(await p.locator('#booking-end').inputValue(),'2026-11-03T08:15');
 await p.goto(base+'/account/calendar?date=2026-11-03&view=day');await loaded(p);const personalSlot=p.locator('.rbc-day-slot .rbc-time-slot').nth(32);await personalSlot.scrollIntoViewIfNeeded();await personalSlot.click();assert.equal(new URL(p.url()).pathname,'/account/calendar');assert.equal(await p.getByRole('link',{name:'Выбрать время вручную',exact:true}).count(),0);await p.context().close();
});
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifestAfter='578 unchanged';
}catch(e){results.errors.push(String(e.stack));}
finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));const fence=String.fromCharCode(96).repeat(3);await appendFile(report,'\n## Browser run 2 results\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');console.log(JSON.stringify({cases:results.cases,errors:results.errors,writes:results.writes}));}

```

## Browser run 2 results

```json
{
  "run": 2,
  "cases": [
    {
      "name": "story Day",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Week",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Month",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Empty",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Cancelled",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Room",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Midnight",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Multiple Locations",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story Long Snapshot Names",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "personal loading then empty",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "personal error keyboard retry",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "personal denial guest",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "personal denial owner",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "room loading then empty",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "room error keyboard retry",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "room denial guest",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "room denial owner",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "personal snapshots midnight cancelled desktop mobile screenshot keyboard",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "date navigation day week month URL history query cleanup",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "invalid date view fallback and UTC local midnight",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "details link and cancelled snapshot detail",
      "attempt": 1,
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Комната другой локации\n    at file:///workspace/[eval1]:148:188\n    at async test (file:///workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:143:1"
    },
    {
      "name": "event details link snapshot interval quote terms",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "room link anonymized calendar and manual booking",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "room slot exact UTC transfer and personal nonselectable",
      "attempt": 1,
      "status": "FAIL",
      "error": "locator.click: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('.rbc-day-slot .rbc-time-slot').nth(32)\n    - locator resolved to <div class=\"rbc-time-slot\"></div>\n  - attempting click action\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-events-container\"></div> intercepts pointer events\n    - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-events-container\"></div> intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    15 × waiting for element to be visible, enabled and stable\n       - element is visible, enabled and stable\n       - scrolling into view if needed\n       - done scrolling\n       - <div class=\"rbc-events-container\"></div> intercepts pointer events\n     - retrying click action\n       - waiting 500ms\n\n    at /workspace/[eval1]:167:110\n    at async test (/workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:165:1"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-02T21:00:00.000Z",
        "end": "2026-11-03T21:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-02T21:00:00.000Z",
        "end": "2026-11-03T21:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T14:00:00.000Z",
        "end": "2026-11-04T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-01T14:00:00.000Z",
        "end": "2026-11-08T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-08T14:00:00.000Z",
        "end": "2026-11-15T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-10-25T14:00:00.000Z",
        "end": "2026-12-06T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-29T14:00:00.000Z",
        "end": "2027-01-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-09-27T14:00:00.000Z",
        "end": "2026-11-01T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-10-31T00:00:00.000Z",
        "end": "2026-11-01T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-10-31T14:00:00.000Z",
        "end": "2026-11-01T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000004",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T00:00:00.000Z",
        "end": "2026-11-09T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-01T14:00:00.000Z",
        "end": "2026-11-08T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000003",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-10-31T00:00:00.000Z",
        "end": "2026-11-01T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-10-30T21:00:00.000Z",
        "end": "2026-10-31T21:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-02T21:00:00.000Z",
        "end": "2026-11-03T21:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/10000000-0000-4000-8000-000000000002",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-02T21:00:00.000Z",
        "end": "2026-11-03T21:00:00.000Z"
      }
    }
  ],
  "aborts": [],
  "writes": 0,
  "manifest": "1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19",
  "manifestAfter": "578 unchanged"
}
```

Run 2 failures: cancelled details read h1 from loading state before snapshot settled; slot locator click intercepted by normal RBC event overlay. Run 3 retries only those two cases, each attempt2; waits snapshot heading and uses actual pointer coordinates without force/DOM changes. All 22 passed cases skipped.

## Exact browser run 3 script

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {DateTime} from './apps/web/node_modules/luxon/build/es6/luxon.mjs';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K16b-practitioner-calendar.md';
const results={run:3,cases:[],errors:[],requests:[],aborts:[],writes:0};
let server,browser;
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',bid='10000000-0000-4000-8000-000000000003',bid2='10000000-0000-4000-8000-000000000004';
const zone='Asia/Vladivostok',roomZone='Europe/Moscow',now='2026-10-31T14:05:00.000Z';
const account=C.AccountResponse.parse({id:rid,type:'practitioner',email:'calendar@example.test',status:'active'});
const owner=C.AccountResponse.parse({...account,type:'owner'});
const contacts={phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null};
const longRoom='СохранённаяБольшаяКомнатаДляПрактикиСДлиннымНазваниеБезПробелов';
const longLocation='Сохранённое пространство для индивидуальных консультаций на набережной — снимок названия';
const events=[
{id:bid,roomId:rid,locationId:lid,roomName:longRoom,locationName:longLocation,start:'2026-11-03T13:00:00.000Z',end:'2026-11-03T15:00:00.000Z',durationMinutes:120,isCancelled:false},
{id:bid2,roomId:rid,locationId:rid,roomName:'Комната другой локации',locationName:'Вторая локация',start:'2026-11-03T02:00:00.000Z',end:'2026-11-03T03:00:00.000Z',durationMinutes:60,isCancelled:true}
];
const personal=C.PractitionerCalendarResponse.parse({timezone:zone,events});
const personalEmpty=C.PractitionerCalendarResponse.parse({timezone:zone,events:[]});
const roomCalendar=C.RoomCalendarResponse.parse({roomId:rid,roomName:'Текущее имя комнаты',locationName:'Текущее имя локации',timezone:roomZone,events:[{start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',title:'Занято'}]});
const roomEmpty=C.RoomCalendarResponse.parse({...roomCalendar,events:[]});
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'120000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:240,bookingHorizonDays:30,defaultServicingMinutes:30});
const details=Object.fromEntries(events.map(e=>[e.id,C.BookingDetailsResponse.parse({id:e.id,roomId:rid,start:e.start,end:e.end,isCancelled:e.isCancelled,quote:{priceMinor:'240000',currency:'RUB',durationMinutes:e.durationMinutes,servicingMinutes:30},terms,snapshots:{roomName:e.roomName,locationName:e.locationName,holdingName:'Сохранённый холдинг',practitionerName:'Мастер',address:'Сохранённый адрес',timezone:zone},timezone:zone,locationContacts:contacts,practitionerContacts:contacts})]));
const room=C.PublicPageResponse.parse({resource:'rooms',id:rid,name:'Текущее имя комнаты',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=C.PublicPageResponse.parse({resource:'locations',id:lid,name:'Текущее имя локации',description:null,holdingId:rid,contacts,city:{providerPlaceId:'moscow-test',name:'Москва',region:'Москва',countryCode:'ru',timezone:roomZone},address:'Текущий адрес',point:{longitude:37,latitude:55},mapUrl:null});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Тестовая недоступность'}});
async function test(name,fn){if(!["details link and cancelled snapshot detail","room slot exact UTC transfer and personal nonselectable"].includes(name))return;try{await fn();results.cases.push({name,attempt:2,status:'PASS'});}catch(e){results.cases.push({name,attempt:2,status:'FAIL',error:String(e.stack)});}console.log(name+': '+results.cases.at(-1).status);}
function expectedRange(date,view,z){const d=DateTime.fromISO(date,{zone:z}),s=view==='month'?d.startOf('month').startOf('week'):d.startOf(view),e=view==='month'?d.endOf('month').endOf('week').plus({milliseconds:1}):s.plus(view==='day'?{days:1}:{weeks:1});return {start:s.toUTC().toISO(),end:e.toUTC().toISO()};}
try{
const manifest=JSON.parse(await readFile('.cache/plan0063/B09-source-sha256.json','utf8'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifest=manifest.digest;
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;let f=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
async function pageFor(state={}){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'UTC'});
 const ownRequests=[];
 await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url());
 if(u.origin!==base){results.errors.push('External '+u.href);await route.abort();return;}
 if(!u.pathname.startsWith('/api/')){await route.continue();return;}
 const record={method:req.method(),path:u.pathname,query:Object.fromEntries(u.searchParams)};
 results.requests.push(record);ownRequests.push(record);
 try{
 assert.equal(req.method(),'GET');let data,status=200;
 if(u.pathname==='/api/v1/auth/sessions/current'){data=state.role==='owner'?owner:account;if(state.role==='guest'){status=401;data=failure;}}
 else if(u.pathname==='/api/v1/practitioners/me/calendar'||u.pathname==='/api/v1/rooms/'+rid+'/booking-calendar'){
 C.PractitionerCalendarQuery.parse(Object.fromEntries(u.searchParams));
 if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
 data=u.pathname.includes('/rooms/')?(state.empty?roomEmpty:roomCalendar):(state.empty?personalEmpty:personal);
 if(state.error){status=503;data=failure;}
 }else if(u.pathname==='/api/v1/bookings/'+bid||u.pathname==='/api/v1/bookings/'+bid2)data=details[u.pathname.split('/').at(-1)];
 else if(u.pathname==='/api/v1/public/rooms/'+rid)data=room;
 else if(u.pathname==='/api/v1/public/locations/'+lid)data=location;
 else throw new Error('Unexpected API '+u.href);
 await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
 }catch(e){if(req.method()!=='GET')results.writes++;results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 await p.clock.setFixedTime(new Date(now));
 p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('requestfailed',q=>{const x={url:q.url(),error:q.failure()?.errorText};results.aborts.push(x);if(!q.url().includes('/api/'))results.errors.push('Resource failed '+q.url());});
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource HTTP '+r.status()+' '+r.url());});
 return {p,state,ownRequests};
}
async function loaded(p){await p.getByRole('heading',{level:1,name:/Мой календарь бронирований|Календарь комнаты:/}).waitFor();}
async function bounds(p){
 for(const name of ['Список событий','События календаря']){const e=p.getByRole(name==='Список событий'?'region':'list',{name,exact:true});const b=await e.boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=p.viewportSize().width+1,name+JSON.stringify(b));}
 assert.ok(await p.locator('body').evaluate(e=>e.scrollWidth<=innerWidth+1),'page overflow');
 assert.equal(await p.getByRole('region',{name:'Календарь занятости',exact:true}).getAttribute('tabindex'),'0');
}
async function readyRange(p,requests,date,view,z){
 await p.waitForFunction(({date,view})=>document.querySelector('input[type=date]')?.value===date&&[...document.querySelectorAll('button[aria-pressed=true]')].some(x=>x.textContent===({day:'День',week:'Неделя',month:'Месяц'})[view]),{date,view});
 const e=expectedRange(date,view,z);
 await p.waitForFunction(()=>!document.querySelector('[aria-label="Загрузка календаря…"]'));
 assert.ok(requests.some(r=>r.query.start===e.start&&r.query.end===e.end),'expected range '+JSON.stringify(e));
}
const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
const stories=Object.values(idx.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/PractitionerCalendar');
assert.deepEqual(stories.map(s=>s.name).sort(),['Day','Week','Month','Empty','Cancelled','Room','Midnight','Multiple Locations','Long Snapshot Names'].sort());
for(const story of stories)await test('story '+story.name,async()=>{
 const {p}=await pageFor();await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');
 await loaded(p);for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 await p.context().close();
});
for(const isRoom of [false,true]){
 const path=isRoom?'/rooms/'+rid+'/calendar':'/account/calendar';
 await test((isRoom?'room':'personal')+' loading then empty',async()=>{
 const {p}=await pageFor({delay:300,empty:true});await p.goto(base+path+'?date=2026-11-03');
 await p.getByRole('status',{name:'Загрузка календаря…',exact:true}).waitFor();await loaded(p);
 await p.getByRole('heading',{name:'В этом диапазоне нет событий',exact:true}).waitFor();await p.context().close();
 });
 await test((isRoom?'room':'personal')+' error keyboard retry',async()=>{
 const {p,state}=await pageFor({error:true});await p.goto(base+path+'?date=2026-11-03');
 await p.getByRole('alert').filter({hasText:'Календарь недоступен'}).waitFor();
 const retry=p.getByRole('button',{name:'Повторить',exact:true});await retry.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.ok(await retry.evaluate(e=>e===document.activeElement));
 state.error=false;await p.keyboard.press('Enter');await loaded(p);await p.context().close();
 });
 for(const role of ['guest','owner'])await test((isRoom?'room':'personal')+' denial '+role,async()=>{
 const {p,ownRequests}=await pageFor({role});await p.goto(base+path);
 if(role==='guest')await p.waitForURL(/\/login/);else await p.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 assert.equal(ownRequests.filter(r=>r.path.endsWith('/calendar')||r.path.endsWith('/booking-calendar')).length,0);await p.context().close();
 });
}
await test('personal snapshots midnight cancelled desktop mobile screenshot keyboard',async()=>{
 const {p,ownRequests}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03&view=day');await loaded(p);
 const list=p.getByRole('list',{name:'События календаря',exact:true});
 assert.deepEqual(await list.locator('li strong').allTextContents(),[longLocation+' · '+longRoom,'Отменена · Вторая локация · Комната другой локации']);
 assert.ok((await list.innerText()).includes('03.11.2026 23:00 — 04.11.2026 01:00 · 120 мин'));
 await readyRange(p,ownRequests,'2026-11-03','day',zone);
 assert.ok(ownRequests.some(r=>r.query.start==='2026-11-03T00:00:00.000Z'));
 assert.equal(await p.getByRole('heading',{level:1}).evaluate(e=>getComputedStyle(e).color),'rgb(36, 36, 36)');
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 const link=list.getByRole('link',{name:'Детали брони',exact:true}).first();await link.focus();assert.equal(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
 await p.keyboard.press('Tab');assert.ok(await list.getByRole('link',{name:'Календарь комнаты',exact:true}).first().evaluate(e=>e===document.activeElement));
 await p.setViewportSize({width:1440,height:1000});await p.evaluate(()=>scrollTo(0,0));const desktop=await p.screenshot({fullPage:true});
 await p.setViewportSize({width:390,height:844});await p.evaluate(()=>scrollTo(0,0));const mobile=await p.screenshot({fullPage:true});
 const board=await browser.newPage({viewport:{width:1850,height:1100}});await board.setContent('<body style="margin:0;background:#eee;display:flex;align-items:flex-start;gap:20px"><img width="1440" src="data:image/png;base64,'+desktop.toString('base64')+'"><img width="390" src="data:image/png;base64,'+mobile.toString('base64')+'"></body>');await board.locator('img').evaluateAll(es=>Promise.all(es.map(e=>e.decode())));await board.screenshot({path:'artifacts/anthropic-migration-0063/K16b-practitioner-calendar.png',fullPage:true});await board.close();
 await p.context().close();
});
await test('date navigation day week month URL history query cleanup',async()=>{
 const {p,ownRequests}=await pageFor({empty:true});await p.goto(base+'/account/calendar?date=2026-11-03&view=day&room='+rid+'&offset=9&junk=1');await loaded(p);
 const change=async(name,date,view)=>{await p.getByRole('button',{name,exact:true}).click();await readyRange(p,ownRequests,date,view,zone);const u=new URL(p.url());assert.equal(u.searchParams.get('room'),rid);assert.equal(u.searchParams.get('offset'),null);assert.equal(u.searchParams.get('junk'),null);};
 await change('Вперёд','2026-11-04','day');await change('Назад','2026-11-03','day');await change('Неделя','2026-11-03','week');await change('Вперёд','2026-11-10','week');await change('Назад','2026-11-03','week');await change('Месяц','2026-11-03','month');await change('Вперёд','2026-12-03','month');await change('Назад','2026-11-03','month');await change('Сегодня','2026-11-01','month');
 await p.getByLabel('Дата',{exact:true}).fill('2026-10-31');await readyRange(p,ownRequests,'2026-10-31','month',zone);
 await p.goBack();await readyRange(p,ownRequests,'2026-11-01','month',zone);await p.goForward();await readyRange(p,ownRequests,'2026-10-31','month',zone);await p.context().close();
});
await test('invalid date view fallback and UTC local midnight',async()=>{
 const {p,ownRequests}=await pageFor({empty:true});await p.goto(base+'/account/calendar?date=invalid&view=invalid&room='+rid);await loaded(p);
 await readyRange(p,ownRequests,'2026-11-01','day',zone);
 assert.ok(ownRequests.some(r=>r.query.start==='2026-10-31T00:00:00.000Z'));
 assert.ok(ownRequests.some(r=>r.query.start==='2026-10-31T14:00:00.000Z'&&r.query.end==='2026-11-01T14:00:00.000Z'));await p.context().close();
});
await test('details link and cancelled snapshot detail',async()=>{
 const {p}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03');await loaded(p);
 const links=p.getByRole('list',{name:'События календаря',exact:true}).getByRole('link',{name:'Детали брони',exact:true});
 await links.nth(1).focus();await p.keyboard.press('Enter');await p.waitForURL('**/bookings/'+bid2);await p.getByRole('heading',{name:'Комната другой локации',exact:true}).waitFor();
 await p.getByRole('heading',{name:'Ваша бронь',exact:true}).waitFor();
 const text=await p.locator('main').innerText();for(const expected of ['Комната другой локации','Вторая локация','Бронь отменена','60 мин.','Asia/Vladivostok','Сохранённый адрес'])assert.ok(text.includes(expected),expected);
 await p.context().close();
});
await test('event details link snapshot interval quote terms',async()=>{
 const {p}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03&view=week');await loaded(p);
 await p.locator('.rbc-event').filter({hasText:longRoom}).first().click();await p.waitForURL('**/bookings/'+bid);await p.getByRole('heading',{name:'Ваша бронь',exact:true}).waitFor();
 const text=await p.locator('main').innerText();for(const expected of [longRoom,longLocation,'03.11.2026 23:00','04.11.2026 01:00','120 мин.','30 мин, не оплачивается.','Сохранённый тариф:','Минимальная аренда: 15'])assert.ok(text.includes(expected),expected);
 await p.context().close();
});
await test('room link anonymized calendar and manual booking',async()=>{
 const {p,ownRequests}=await pageFor();await p.goto(base+'/account/calendar?date=2026-11-03');await loaded(p);
 await p.getByRole('list',{name:'События календаря',exact:true}).getByRole('link',{name:'Календарь комнаты',exact:true}).first().focus();await p.keyboard.press('Enter');await p.waitForURL('**/rooms/'+rid+'/calendar');await loaded(p);
 await p.getByLabel('Дата',{exact:true}).fill('2026-11-03');await readyRange(p,ownRequests,'2026-11-03','day',roomZone);
 const list=p.getByRole('list',{name:'События календаря',exact:true});assert.deepEqual(await list.locator('strong').allTextContents(),['Занято']);assert.equal(await list.getByRole('link').count(),0);
 assert.ok((await p.locator('main').innerText()).includes('Пустая ячейка не гарантирует доступность'));assert.ok(!(await p.locator('main').innerText()).includes(longRoom));
 await p.getByRole('link',{name:'Выбрать время вручную',exact:true}).focus();await p.keyboard.press('Enter');await p.waitForURL('**/rooms/'+rid+'/book');await p.locator('#booking-start').waitFor();assert.equal(await p.locator('#booking-start').inputValue(),'');await p.context().close();
});
await test('room slot exact UTC transfer and personal nonselectable',async()=>{
 const {p}=await pageFor({empty:true});await p.goto(base+'/rooms/'+rid+'/calendar?date=2026-11-03&view=day');await loaded(p);
 const slot=p.locator('.rbc-day-slot .rbc-time-slot').nth(32);await slot.scrollIntoViewIfNeeded();const box=await slot.boundingBox();assert.ok(box);await p.mouse.click(box.x+box.width/2,box.y+box.height/2);await p.waitForURL('**/rooms/'+rid+'/book?*');
 const q=new URL(p.url()).searchParams;assert.equal(q.get('start'),'2026-11-03T05:00:00.000Z');assert.equal(q.get('end'),'2026-11-03T05:15:00.000Z');
 await p.locator('#booking-start').waitFor();assert.equal(await p.locator('#booking-start').inputValue(),'2026-11-03T08:00');assert.equal(await p.locator('#booking-end').inputValue(),'2026-11-03T08:15');
 await p.goto(base+'/account/calendar?date=2026-11-03&view=day');await loaded(p);const personalSlot=p.locator('.rbc-day-slot .rbc-time-slot').nth(32);await personalSlot.scrollIntoViewIfNeeded();const box2=await personalSlot.boundingBox();assert.ok(box2);await p.mouse.click(box2.x+box2.width/2,box2.y+box2.height/2);assert.equal(new URL(p.url()).pathname,'/account/calendar');assert.equal(await p.getByRole('link',{name:'Выбрать время вручную',exact:true}).count(),0);await p.context().close();
});
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifestAfter='578 unchanged';
}catch(e){results.errors.push(String(e.stack));}
finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));const fence=String.fromCharCode(96).repeat(3);await appendFile(report,'\n## Browser run 3 results\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');console.log(JSON.stringify({cases:results.cases,errors:results.errors,writes:results.writes}));}

```

## Browser run 3 results

```json
{
  "run": 3,
  "cases": [
    {
      "name": "details link and cancelled snapshot detail",
      "attempt": 2,
      "status": "PASS"
    },
    {
      "name": "room slot exact UTC transfer and personal nonselectable",
      "attempt": 2,
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000004",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar",
      "query": {
        "start": "2026-11-02T21:00:00.000Z",
        "end": "2026-11-03T21:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/10000000-0000-4000-8000-000000000002",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-03T00:00:00.000Z",
        "end": "2026-11-04T00:00:00.000Z"
      }
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": {}
    },
    {
      "method": "GET",
      "path": "/api/v1/practitioners/me/calendar",
      "query": {
        "start": "2026-11-02T14:00:00.000Z",
        "end": "2026-11-03T14:00:00.000Z"
      }
    }
  ],
  "aborts": [],
  "writes": 0,
  "manifest": "1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19",
  "manifestAfter": "578 unchanged"
}
```

## Final acceptance

Aggregate: 24/24 distinct browser cases PASS (9 stories and 15 route cases). Run 1 failed module resolution before browser/cases; run 2 passed 22 and had two harness failures; run 3 reran only those two, both PASS on their second case attempt. No product fix or frozen-source change during browser stage. Two JavaScript tool parse failures before shell and one initial shell-quoting preparation failure are recorded above; none launched a browser.

The coordinator reported `make -C prog check` attempt2, web build and Storybook build PASS. Existing Docker stdin build commands: `pnpm --filter @app/web run build`, `pnpm --filter @app/web run storybook:build`. I did not duplicate these gates. Frozen manifest `.cache/plan0063/B09-source-sha256.json`: 578 files, digest `1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19`, unchanged before and after both browser runs.

Exact execution envelope for the saved scripts: direct `ssh taskstree-local '<remote>'`, remote starts `cd -- /home/vladimir/Documents/TakeRoom`; Python reads/saves the inline script in this report and emits `node --input-type=module <<'JS' ... JS` into `make -C prog sh` via stdin. All scripts above are the exact emitted Node bodies. Shell tool: /bin/sh, login=false. Only report and designated PNG are verification files; no separate harness/log created.

API allowlist, GET only: /api/v1/auth/sessions/current; /api/v1/practitioners/me/calendar; /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar; /api/v1/bookings/10000000-0000-4000-8000-000000000003 and ...0004; /api/v1/public/rooms/10000000-0000-4000-8000-000000000001; /api/v1/public/locations/10000000-0000-4000-8000-000000000002. Every /api/ request intercepted before navigation, every unknown/external request aborted and logged; no backend forwarding. All fixture variants parsed with installed response schemas before browser launch; dynamic range parsed against PractitionerCalendarQuery. Mocked 401/503 are intentional denial/retry cases. All mutations prohibited; real writes=0, unexpected requests=0, JS/resource errors=0. Browser/server closed in finally and ledgers appended.

Runtime evidence: both routes delayed loading/empty/error-keyboard-retry and guest/owner denial; personal snapshot names in server order, cancelled history and 120-minute midnight interval; UTC browser with Asia/Vladivostok personal and Europe/Moscow room. Day/week/month ranges, previous/next/today/date input, invalid fallback, URL room preservation, extra query cleanup and browser back/forward passed. Existing slot selection transfers 2026-11-03T05:00:00.000Z–05:15:00.000Z into booking 08:00–08:15 Moscow; personal empty slot has no action. Room events remain only anonymous “Занято”, no details links. Event/details links show original snapshot/timezone/interval/quote/terms; manual and room links use existing routes. No mutation controls clicked.

Visual evidence: `artifacts/anthropic-migration-0063/K16b-practitioner-calendar.png` contains actual 1440x1000 and 390x844 full-page captures side by side. Viewed by executor through SSH image output; compared with `artifacts/design-round4-2026-11-04/library-previews/anthropic/route-94fd46d5eee9.jpg`. White/neutral surfaces, restrained borders, typography and production action states follow Anthropic. Existing shell/navigation and shared-grid layout adapt the reference to production rules; demo filters not added. Long snapshot words, dates and links wrap within agenda; screenshot includes keyboard focus ring. Page has no document horizontal overflow, while shared grid intentionally retains horizontal scrolling and tabindex=0.

Source-only preservation: actor/session + room component key, query actor/room/range identity, retry:false, 30-second interval, signal, date/time helper algorithms, room/personal mapping and source order unchanged. No runtime account-switch, native OS focus or real backend permission guarantees claimed; those remain unchanged source or broader acceptance. Informational editor is separate K16c, booking details/cancellation K11, public information K09 and geography K15 are not migrated here. Shared CalendarGrid/Calendar.module.css still use previous presentation and are assigned separate K14c; K16 overall is NOT Done.

Changed scope: seven named production/story paths, this report and the designated PNG only. Parent/status/graph and shared index belong to coordinator/other owners. K11 presentation changed concurrently by its owner; immutable model/contracts baseline remains equal. No API/hooks/model/router/DB/deps/config/shared-calendar changes, no commit/push.

Final git diff --check PASS; inline Node through Make/Docker: immutable14 SHA256 PASS, eight text files newline/trailing whitespace PASS.
