# K10b — AvailabilityGrid adaptation
Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
All project commands use direct ssh taskstree-local, remote cd to that root, shell=/bin/sh login=false.
Scope: existing AvailabilityGrid.module.css/stories.js, this report, .cache/plan0063/K10b-availability-grid.png.

## Source
GO_SOURCE B08 after K09e acceptance. No source overlap with K10a/c/d/e/f.
Only two source files changed. Both initially clean in git status. Other dirty baseline preserved.
Formatting: make -C prog sh stdin: pnpm exec prettier --write apps/web/src/shared/calendar/AvailabilityGrid.module.css apps/web/src/shared/calendar/AvailabilityGrid.stories.js → PASS.
No own check/build: shared coordinator gate pending.
Existing six exports and story IDs retained with explicit id takeroom-availabilitygrid; title now TakeRoom/Anthropic/AvailabilityGrid chooses existing K05 Anthropic decorator.
Fourteen stories total, production AvailabilityGrid import. Controls key remount deliberately reinitializes example selection/date/view from updated args; fixture ends follow duration and explicit zone.
Available neutral white; busy/occupied muted; unknown dashed and explicit text; outside_hours/past/outside_horizon/unavailable muted with distinct production labels; duration_invalid/personal_conflict dashed with distinct labels. Selected blue; subsequent servicing blue-soft dashed; invalid last in cascade with danger outline and visible error text. Focus uses --tr-color-focus.

## Protected SHA256 before source
```text
bc6821f37aebc3033e1777c9771e99d15a218285a96c8c812e7855ccc0067ee5 availability-selection.ts
ce221af44fcf46c163c0af9402ca78530a36bb18228bb659a34e1fd667771316 calendar-time.ts
d4462aa1574b8c4c667492a299b4161b1570d02dbd51a45c1a081961ff2b290b use-availability-selection.ts
4c2d430b7f4f8d044ccec03e5806a7387495cbcddc2bae7a87681e85b8d6260a AvailabilityGrid.tsx
f9ce1fbd44b2f8176267cd74e2e72757a3e61a43ee0360d7a21ce2e89d56270b AvailabilityMonth.tsx
63f407d8e248179e2208e904a551933eb3172379afb7a8adbb842b8a5974c5d3 AvailabilityTimeline.tsx
e4faaf78c663d19fa53c9b03681c2c79768a041ea49f201f7c7f6b497a8f7d8c CalendarGrid.tsx
bfbfba6d68a697a80804006a19090d5852b5572e8c8ba24e47128a2ac187877b index.ts
```
Paths relative to apps/web/src/shared/calendar. K10c owns navigation changes concurrently; K10a owns availability controls/panel. Their acceptance belongs to coordinator B08 and their individual evidence, not a claim of unchanged source from K10b.

## Source-pattern mapping and remaining
- TimeSlots SelectTime → LocationDay/TwoRooms/Duration15/45/90/1440/SelectedAndServicing: actual 96-row, 15-minute instant grid, room columns, pointer/keyboard selection. The 39px demo is adapted to preserved minimum42px cells and internal scroll.
- TimeSlots Empty → Empty; TimeSlots Disabled → explicit server states, Unknown/InvalidDraft and K10a validation. Unavailable cells can still create a draft under the original contract; CSS does not disable them.
- AvailabilityCalendar Interactive → RoomMonth/RoomWeek/CrossMidnightZone plus K10a controls.42 real date buttons retain dd.MM and Открыть день, unlike demo circles. Duration15–1440 retains real model.
- AvailabilityCalendar Unavailable → ServerStates/Unknown/InvalidDraft plus K10a loading/error/unavailable feedback.
- No TimeSlots/AvailabilityCalendar runtime exports or proposal imports created. This is adaptation, not pixel-perfect structural replacement.
K10c navigation and K10d/e/f summary/quote/confirmation/recovery remain separately accepted. This report does not close all A01–A34 or server concurrency A12–A22. K19 must link source pattern stories to this evidence and those related tasks.

## Browser
Pending GO_BROWSER after shared check/web/Storybook build. No existing probes importing bookingFixture were executed; later browser script will fully intercept API and use schema-preflight fixtures.

## Browser run1 exact inline script
Command: make -C prog sh stdin, node --input-type=module. Direct SSH.
```js
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const report='memory/verification/0063-K10b-availability-grid.md',results=[],errors=[],servers=[];let browser;
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}
const cell=(p,row,column=0)=>p.locator('#storybook-root button[data-row="'+row+'"][data-column="'+column+'"]');
async function selection(p){return JSON.parse(await p.locator('#storybook-root output[aria-label="Выбранный интервал"]').textContent())}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{
 const sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const ids=Object.keys(index.entries).filter(k=>k.startsWith('takeroom-availabilitygrid--'));
 assert.equal(ids.length,14);for(const n of ['location-day','room-week','room-month','unknown','empty','invalid-draft'])assert.ok(ids.includes('takeroom-availabilitygrid--'+n));
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push('resource '+r.status()+' '+r.url())});
 async function open(name){await p.goto(sb+'/iframe.html?id=takeroom-availabilitygrid--'+name+'&viewMode=story');await p.locator('#storybook-root section[aria-label="Выбор времени аренды"]').waitFor()}
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});for(const id of ids)await run(id+' '+width,async()=>{await open(id.split('--')[1]);await noOverflow(p);if(id.endsWith('--room-month'))assert.equal(await p.locator('#storybook-root [aria-label="Выберите день месяца"] button').count(),42);else if(!id.endsWith('--empty')){assert.equal(await p.locator('#storybook-root tbody tr').count(),96);assert.equal(await cell(p,32).evaluate(e=>getComputedStyle(e).touchAction),'pan-y');assert.ok(await cell(p,32).evaluate(e=>e.getBoundingClientRect().height>=42));if(id.endsWith('--room-week'))assert.equal(await p.locator('#storybook-root [data-row="32"]').count(),7);assert.equal(await cell(p,32).evaluate(e=>getComputedStyle(e).fontFamily.includes('Segoe UI')),true)}})}
 await p.setViewportSize({width:1440,height:1000});
 for(const duration of [15,45,90,1440])await run('first click Enter duration '+duration,async()=>{await open('duration'+duration);await cell(p,48).click();let s=await selection(p);assert.equal((Date.parse(s.end)-Date.parse(s.start))/60000,duration);await p.getByRole('button',{name:'Внешний сброс',exact:true}).click();assert.equal(await selection(p),null);await cell(p,48).focus();await p.keyboard.press('Enter');s=await selection(p);assert.equal((Date.parse(s.end)-Date.parse(s.start))/60000,duration);await p.keyboard.press('Escape');assert.equal(await selection(p),null)});
 await run('click range arrows focus and pointer drag',async()=>{await open('duration45');await cell(p,48).click();await cell(p,51).click();assert.equal((Date.parse((await selection(p)).end)-Date.parse((await selection(p)).start))/60000,60);await cell(p,48).focus();await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.dataset.row),'49');assert.equal(await cell(p,49).evaluate(e=>getComputedStyle(e).outlineColor),'rgb(154, 172, 235)');await p.keyboard.press('Escape');await cell(p,48).scrollIntoViewIfNeeded();const a=await cell(p,48).boundingBox(),b=await cell(p,51).boundingBox();await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:12});await p.mouse.up();assert.equal((Date.parse((await selection(p)).end)-Date.parse((await selection(p)).start))/60000,60)});
 await run('two rooms invalid cascade',async()=>{await open('two-rooms');await cell(p,48,0).click();await cell(p,49,1).click();assert.equal((await selection(p)).error,'Выбирайте интервал в одной комнате.');const invalid=p.locator('#storybook-root [data-invalid="true"]').first();assert.equal(await invalid.evaluate(e=>getComputedStyle(e).color),'rgb(179, 67, 64)');assert.equal(await invalid.evaluate(e=>getComputedStyle(e).borderTopWidth),'2px');await p.getByRole('status').getByText('Выбирайте интервал в одной комнате.').waitFor()});
 await run('selected servicing invalid and state labels',async()=>{await open('selected-and-servicing');assert.equal(await p.locator('#storybook-root [data-selected="true"][data-row]').count(),3);assert.equal(await p.locator('#storybook-root [data-service="true"][data-row]').count(),2);assert.equal(await cell(p,36).evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(49, 85, 207)');assert.equal(await cell(p,39).evaluate(e=>getComputedStyle(e).borderTopStyle),'dashed');await open('invalid-draft');assert.equal(await p.locator('#storybook-root [data-service="true"][data-row]').count(),0);assert.equal(await cell(p,36).evaluate(e=>getComputedStyle(e).color),'rgb(179, 67, 64)');await open('server-states');for(const state of ['available','busy','outside_hours','past','outside_horizon','duration_invalid','personal_conflict','unavailable']){const item=p.locator('#storybook-root button[data-state="'+state+'"]').first();assert.ok((await item.getAttribute('aria-label')).length>15)}await open('unknown');assert.equal(await cell(p,32).getAttribute('data-state'),'unknown');assert.equal(await cell(p,32).evaluate(e=>getComputedStyle(e).borderTopStyle),'dashed')});
 await run('month exact date return day',async()=>{await open('room-month');await p.locator('#storybook-root [aria-label="Выберите день месяца"] button').filter({has:p.getByText('04.11',{exact:true})}).click();assert.equal(await p.getByLabel('Текущая дата').textContent(),'2026-11-04');assert.equal(await p.locator('#storybook-root tbody tr').count(),96);assert.equal(await cell(p,0).getAttribute('data-instant'),'2026-11-03T21:00:00.000Z')});
 await run('explicit zone cross midnight and week inclusive range',async()=>{await open('cross-midnight-zone');assert.equal(await cell(p,95,0).getAttribute('data-instant'),'2026-11-02T13:45:00.000Z');await cell(p,95,0).click();let s=await selection(p);assert.equal(s.end,'2026-11-02T15:15:00.000Z');await cell(p,1,1).click();s=await selection(p);assert.equal(s.start,'2026-11-02T13:45:00.000Z');assert.equal(s.end,'2026-11-02T14:30:00.000Z')});
 await run('Storybook live Controls duration view zone',async()=>{await p.goto(sb+'/?path=/story/takeroom-availabilitygrid--location-day');await p.locator('#control-durationMinutes').fill('90');await p.locator('#control-durationMinutes').press('Tab');const f=p.frameLocator('#storybook-preview-iframe');await f.getByText(/Первый выбор выделит 90 мин/).waitFor();await p.locator('#control-view').selectOption('month');await f.locator('[aria-label="Выберите день месяца"]').waitFor();assert.equal(await f.locator('[aria-label="Выберите день месяца"] button').count(),42);await p.locator('#control-zone').selectOption('Asia/Vladivostok');await f.getByText('Asia/Vladivostok',{exact:true}).waitFor();await p.locator('#control-view').selectOption('day');await f.locator('button[data-row="0"]').first().waitFor();assert.equal(await f.locator('button[data-row="0"]').first().getAttribute('data-instant'),'2026-11-02T14:00:00.000Z')});
 await ctx.close();
 await run('touch tap and real touch scrolling',async()=>{const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});try{const t=await c.newPage();t.setDefaultTimeout(8000);await t.goto(sb+'/iframe.html?id=takeroom-availabilitygrid--duration45&viewMode=story');await cell(t,32).tap();assert.equal((Date.parse((await selection(t)).end)-Date.parse((await selection(t)).start))/60000,45);const target=await cell(t,32).evaluate(e=>{const v=e.closest('table').parentElement;const r=v.getBoundingClientRect();return {y:r.top+Math.min(300,r.height/2),x:r.left+Math.min(200,r.width/2),scroll:v.scrollTop}});const session=await c.newCDPSession(t);await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x,y:target.y}]});for(let i=1;i<=6;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:target.x,y:target.y-i*20}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await t.waitForFunction(before=>document.querySelector('[role="grid"]').parentElement.scrollTop>before,target.scroll);await noOverflow(t)}finally{await c.close()}});
 await run('JS and resource errors',async()=>assert.equal(errors.length,0,errors.join('\n')));
}finally{await browser?.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));await appendFile(report,'\n## Browser run1 results\n\n'+JSON.stringify({results,errors},null,2)+'\n')}

```

## Browser run1 results

{
  "results": [
    {
      "name": "takeroom-availabilitygrid--location-day 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--room-week 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--room-month 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--unknown 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--empty 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--invalid-draft 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--server-states 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--selected-and-servicing 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-15 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-45 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-90 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-1440 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--cross-midnight-zone 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--two-rooms 1440",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--location-day 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--room-week 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--room-month 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--unknown 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--empty 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--invalid-draft 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--server-states 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--selected-and-servicing 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-15 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-45 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-90 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--duration-1440 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--cross-midnight-zone 390",
      "status": "PASS"
    },
    {
      "name": "takeroom-availabilitygrid--two-rooms 390",
      "status": "PASS"
    },
    {
      "name": "first click Enter duration 15",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root section[aria-label=\"Выбор времени аренды\"]') to be visible\n\n    at open (/workspace/[eval1]:19:192)\n    at async file:///workspace/[eval1]:22:99\n    at async run (/workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:22:40"
    },
    {
      "name": "first click Enter duration 45",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root section[aria-label=\"Выбор времени аренды\"]') to be visible\n\n    at open (/workspace/[eval1]:19:192)\n    at async file:///workspace/[eval1]:22:99\n    at async run (/workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:22:40"
    },
    {
      "name": "first click Enter duration 90",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root section[aria-label=\"Выбор времени аренды\"]') to be visible\n\n    at open (/workspace/[eval1]:19:192)\n    at async file:///workspace/[eval1]:22:99\n    at async run (/workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:22:40"
    },
    {
      "name": "first click Enter duration 1440",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root section[aria-label=\"Выбор времени аренды\"]') to be visible\n\n    at open (/workspace/[eval1]:19:192)\n    at async file:///workspace/[eval1]:22:99\n    at async run (/workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:22:40"
    },
    {
      "name": "click range arrows focus and pointer drag",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root section[aria-label=\"Выбор времени аренды\"]') to be visible\n\n    at open (/workspace/[eval1]:19:192)\n    at async file:///workspace/[eval1]:23:66\n    at async run (/workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:23:2"
    },
    {
      "name": "two rooms invalid cascade",
      "status": "FAIL",
      "error": "locator.waitFor: Error: strict mode violation: getByRole('status').getByText('Выбирайте интервал в одной комнате.') resolved to 2 elements:\n    1) <strong> Выбирайте интервал в одной комнате.</strong> aka getByText('Выбирайте интервал в одной комнате.', { exact: true })\n    2) <output aria-label=\"Выбранный интервал\">{\"roomId\":\"10000000-0000-4000-8000-000000000001\",…</output> aka getByRole('status', { name: 'Выбранный интервал' })\n\nCall log:\n  - waiting for getByRole('status').getByText('Выбирайте интервал в одной комнате.') to be visible\n\n    at /workspace/[eval1]:24:525\n    at async run (/workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:24:2"
    },
    {
      "name": "selected servicing invalid and state labels",
      "status": "PASS"
    },
    {
      "name": "month exact date return day",
      "status": "PASS"
    },
    {
      "name": "explicit zone cross midnight and week inclusive range",
      "status": "PASS"
    },
    {
      "name": "Storybook live Controls duration view zone",
      "status": "PASS"
    },
    {
      "name": "touch tap and real touch scrolling",
      "status": "FAIL",
      "error": "locator.tap: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root button[data-row=\"32\"][data-column=\"0\"]')\n\n    at /workspace/[eval1]:30:316\n    at async run (/workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:30:2"
    },
    {
      "name": "JS and resource errors",
      "status": "PASS"
    }
  ],
  "errors": []
}

## Public browser run1 exact inline script
```js
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const report='memory/verification/0063-K10b-availability-grid.md',results=[],errors=[],servers=[];let browser;
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}

import * as C from './packages/contracts/dist/index.js';
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',otherId='33333333-3333-4333-8333-333333333333',holdId='44444444-4444-4444-8444-444444444444',requests=[];
const city={providerPlaceId:'vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const location=C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:holdId,name:'Баланс',description:null,city,address:'Садовая,12',point:{longitude:131.9,latitude:43.1},mapUrl:null,contacts});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Комната 1',description:'Светлое пространство',equipment:[],schedule:{weekly:[],exceptions:[]}});
const holding=C.PublicPageResponse.parse({resource:'holdings',id:holdId,name:'Холдинг',description:null,contacts});
const list=C.LocationSearchResponse.parse({items:[{id:locId,holdingId:holdId,name:location.name,description:null,city,address:location.address,contacts,mapUrl:null,interval:null,rooms:[roomId,otherId].map((id,i)=>({id,name:'Комната '+(i+1),description:null,equipment:[],availability:'not_checked'}))}],total:1});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Недоступно'}});
function available(u){const isRoom=u.pathname.includes('/rooms/'),start=new Date(u.searchParams.get('start')).toISOString(),end=new Date(u.searchParams.get('end')).toISOString(),durationMinutes=Number(u.searchParams.get('durationMinutes'));return C.PublicAvailabilityResponse.parse({resource:isRoom?'rooms':'locations',id:isRoom?roomId:locId,locationId:locId,locationName:location.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start,end,durationMinutes,context:'public',rooms:(isRoom?[roomId]:[roomId,otherId]).map((id,i)=>({id,name:'Комната '+(i+1),minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:365,servicingMinutes:30,busy:[],starts:Array.from({length:(Date.parse(end)-Date.parse(start))/900000},(_,index)=>({start:new Date(Date.parse(start)+index*900000).toISOString(),end:new Date(Date.parse(start)+index*900000+durationMinutes*60000).toISOString(),state:'available'}))})),total:isRoom?1:2,offset:0,limit:10})}
available(new URL('http://fixture/api/v1/public/rooms/'+roomId+'/availability?start=2026-11-09T14:00:00.000Z&end=2026-11-10T14:00:00.000Z&durationMinutes=45'));
async function setup(base){const c=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'}),p=await c.newPage();p.setDefaultTimeout(10000);const state={unavailable:false};
p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status())});
await c.route('**/*',async route=>{const u=new URL(route.request().url());try{if(u.origin!==base)throw Error('External '+u.href);if(!u.pathname.startsWith('/api/'))return await route.continue();const method=route.request().method();requests.push({method,path:u.pathname,query:u.search});if(method!=='GET')throw Error('Unexpected write '+u.href);const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
if(u.pathname==='/api/v1/auth/sessions/current')return await json(failure,401);
if(u.pathname.endsWith('/availability'))return await json(state.unavailable?failure:available(u),state.unavailable?404:200);
if(u.pathname==='/api/v1/public/rooms/'+roomId)return await json(state.unavailable?failure:room,state.unavailable?404:200);
if(u.pathname==='/api/v1/public/locations/'+locId)return await json(location);
if(u.pathname==='/api/v1/public/holdings/'+holdId)return await json(holding);
if(u.pathname==='/api/v1/public/locations')return await json(list);
if(u.pathname==='/api/v1/public/locations/'+locId+'/practitioners')return await json(links);
throw Error('Unexpected API '+u.href)}catch(e){errors.push(String(e));await route.abort()}});
return {c,p,state}}
async function ready(p){await p.getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor();await p.getByRole('grid').waitFor()}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{const base=await serve('apps/web/dist');browser=await chromium.launch();
for(const resource of ['rooms','locations'])await run('public '+resource+' grid query duration date views guest privacy',async()=>{const {c,p}=await setup(base);try{const path='/public/'+resource+'/'+(resource==='rooms'?roomId:locId);await p.goto(base+path+'?date=2026-11-10&view=day&durationMinutes=45');await ready(p);assert.equal(await p.locator('tbody tr').count(),96);assert.equal(await p.locator('button[data-row="32"]').count(),resource==='rooms'?1:2);assert.equal(await p.locator('main').getByText(/₽/).count(),0);assert.equal(await p.locator('button[data-row="0"]').first().getAttribute('data-instant'),'2026-11-09T14:00:00.000Z');await noOverflow(p);
await p.locator('button[data-row="48"]').first().click();await p.waitForURL(u=>u.searchParams.has('start'));let u=new URL(p.url());assert.equal((Date.parse(u.searchParams.get('end'))-Date.parse(u.searchParams.get('start')))/60000,45);await p.getByLabel('Длительность, минут',{exact:true}).fill('90');await p.getByLabel('Длительность, минут',{exact:true}).press('Enter');await p.waitForURL(u=>u.searchParams.get('durationMinutes')==='90');await ready(p);assert.equal(new URL(p.url()).searchParams.has('start'),false);assert.ok(requests.some(r=>r.path.endsWith('/availability')&&new URLSearchParams(r.query).get('durationMinutes')==='90'));
if(resource==='rooms'){await p.getByRole('button',{name:'Неделя',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('view')==='week');await ready(p);assert.equal(await p.locator('button[data-row="32"]').count(),7);await p.getByRole('button',{name:'Месяц',exact:true}).click();await p.getByLabel('Выберите день месяца').waitFor();assert.equal(await p.getByLabel('Выберите день месяца').getByRole('button').count(),42);await p.getByLabel('Выберите день месяца').getByRole('button').filter({has:p.getByText('11.11',{exact:true})}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-11'&&u.searchParams.get('view')==='day');await ready(p);assert.equal(await p.locator('button[data-row="0"]').getAttribute('data-instant'),'2026-11-10T14:00:00.000Z');await p.locator('button[data-row="48"]').click();await p.waitForURL(u=>u.searchParams.has('start'));await p.locator('button[data-row="48"]').scrollIntoViewIfNeeded();await p.screenshot({path:'.cache/plan0063/K10b-availability-grid.png',fullPage:true})}
else{await p.getByRole('button',{name:'Следующий день',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-11');await ready(p);assert.equal(await p.locator('button[data-row="0"]').first().getAttribute('data-instant'),'2026-11-10T14:00:00.000Z')}
await p.setViewportSize({width:390,height:844});await noOverflow(p);assert.equal(await p.locator('main').getByText(/₽/).count(),0)}finally{await c.close()}});
await run('unavailable public room no hidden grid or details',async()=>{const {c,p,state}=await setup(base);try{state.unavailable=true;await p.goto(base+'/public/rooms/'+roomId);await p.getByRole('heading',{name:/недоступ/i}).waitFor();assert.equal(await p.getByRole('grid').count(),0);assert.equal(await p.getByText(room.description,{exact:true}).count(),0)}finally{await c.close()}});
await run('API interception no writes JS resources',async()=>{assert.ok(requests.length>0);assert.ok(requests.every(r=>r.method==='GET'));assert.equal(errors.length,0,errors.join('\n'))});
}finally{await browser?.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));await appendFile(report,'\n## Public browser run1 results\n\n'+JSON.stringify({results,errors,requests},null,2)+'\n')}

```

## Public browser run1 results

{
  "results": [
    {
      "name": "public rooms grid query duration date views guest privacy",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n1 !== 7\n\n    at file:///workspace/[eval1]:39:168\n    at async run (file:///workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:37:45"
    },
    {
      "name": "public locations grid query duration date views guest privacy",
      "status": "PASS"
    },
    {
      "name": "unavailable public room no hidden grid or details",
      "status": "PASS"
    },
    {
      "name": "API interception no writes JS resources",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-11-09T14%3A00%3A00.000Z&end=2026-11-10T14%3A00%3A00.000Z&durationMinutes=45"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-11-09T14%3A00%3A00.000Z&end=2026-11-10T14%3A00%3A00.000Z&durationMinutes=90"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?locationId=22222222-2222-4222-8222-222222222222&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners",
      "query": "?limit=20&offset=0"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "query": "?start=2026-11-09T14%3A00%3A00.000Z&end=2026-11-10T14%3A00%3A00.000Z&durationMinutes=45&offset=0&limit=10"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "query": "?start=2026-11-09T14%3A00%3A00.000Z&end=2026-11-10T14%3A00%3A00.000Z&durationMinutes=90&offset=0&limit=10"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "query": "?start=2026-11-10T14%3A00%3A00.000Z&end=2026-11-11T14%3A00%3A00.000Z&durationMinutes=90&offset=0&limit=10"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    }
  ]
}

## Targeted run2 only previous affected cases
Run1 ID mismatch corrected using actual index duration-15/45/90/1440. Invalid summary locator narrowed from implicit output status to production p[role=status]. Matrix and passed cases not repeated. Source unchanged. Per affected case attempts:1 failure then this run.
```js
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const report='memory/verification/0063-K10b-availability-grid.md',results=[],errors=[],servers=[];let browser;
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}
const cell=(p,row,column=0)=>p.locator('#storybook-root button[data-row="'+row+'"][data-column="'+column+'"]');
async function selection(p){return JSON.parse(await p.locator('#storybook-root output[aria-label="Выбранный интервал"]').textContent())}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{
 const sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const ids=Object.keys(index.entries).filter(k=>k.startsWith('takeroom-availabilitygrid--'));
 assert.equal(ids.length,14);for(const n of ['location-day','room-week','room-month','unknown','empty','invalid-draft'])assert.ok(ids.includes('takeroom-availabilitygrid--'+n));
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push('resource '+r.status()+' '+r.url())});
 async function open(name){await p.goto(sb+'/iframe.html?id=takeroom-availabilitygrid--'+name+'&viewMode=story');await p.locator('#storybook-root section[aria-label="Выбор времени аренды"]').waitFor()}
 for(const duration of [15,45,90,1440])await run('first click Enter duration '+duration,async()=>{await open('duration-'+duration);await cell(p,48).click();let s=await selection(p);assert.equal((Date.parse(s.end)-Date.parse(s.start))/60000,duration);await p.getByRole('button',{name:'Внешний сброс',exact:true}).click();assert.equal(await selection(p),null);await cell(p,48).focus();await p.keyboard.press('Enter');s=await selection(p);assert.equal((Date.parse(s.end)-Date.parse(s.start))/60000,duration);await p.keyboard.press('Escape');assert.equal(await selection(p),null)});
 await run('click range arrows focus and pointer drag',async()=>{await open('duration-45');await cell(p,48).click();await cell(p,51).click();assert.equal((Date.parse((await selection(p)).end)-Date.parse((await selection(p)).start))/60000,60);await cell(p,48).focus();await p.keyboard.press('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.dataset.row),'49');assert.equal(await cell(p,49).evaluate(e=>getComputedStyle(e).outlineColor),'rgb(154, 172, 235)');await p.keyboard.press('Escape');await cell(p,48).scrollIntoViewIfNeeded();const a=await cell(p,48).boundingBox(),b=await cell(p,51).boundingBox();await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:12});await p.mouse.up();assert.equal((Date.parse((await selection(p)).end)-Date.parse((await selection(p)).start))/60000,60)});
 await run('two rooms invalid cascade',async()=>{await open('two-rooms');await cell(p,48,0).click();await cell(p,49,1).click();assert.equal((await selection(p)).error,'Выбирайте интервал в одной комнате.');const invalid=p.locator('#storybook-root [data-invalid="true"]').first();assert.equal(await invalid.evaluate(e=>getComputedStyle(e).color),'rgb(179, 67, 64)');assert.equal(await invalid.evaluate(e=>getComputedStyle(e).borderTopWidth),'2px');await p.locator('#storybook-root p[role="status"]').getByText('Выбирайте интервал в одной комнате.',{exact:true}).waitFor()});
 await ctx.close();
 await run('touch tap and real touch scrolling',async()=>{const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});try{const t=await c.newPage();t.setDefaultTimeout(8000);await t.goto(sb+'/iframe.html?id=takeroom-availabilitygrid--duration-45&viewMode=story');await cell(t,32).tap();assert.equal((Date.parse((await selection(t)).end)-Date.parse((await selection(t)).start))/60000,45);const target=await cell(t,32).evaluate(e=>{const v=e.closest('table').parentElement;const r=v.getBoundingClientRect();return {y:r.top+Math.min(300,r.height/2),x:r.left+Math.min(200,r.width/2),scroll:v.scrollTop}});const session=await c.newCDPSession(t);await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x,y:target.y}]});for(let i=1;i<=6;i++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:target.x,y:target.y-i*20}]});await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await t.waitForFunction(before=>document.querySelector('[role="grid"]').parentElement.scrollTop>before,target.scroll);await noOverflow(t)}finally{await c.close()}});
 await run('JS and resource errors',async()=>assert.equal(errors.length,0,errors.join('\n')));
}finally{await browser?.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));await appendFile(report,'\n## Browser targeted run2 results\n\n'+JSON.stringify({results,errors},null,2)+'\n')}

```

## Browser targeted run2 results

{
  "results": [
    {
      "name": "first click Enter duration 15",
      "status": "PASS"
    },
    {
      "name": "first click Enter duration 45",
      "status": "PASS"
    },
    {
      "name": "first click Enter duration 90",
      "status": "PASS"
    },
    {
      "name": "first click Enter duration 1440",
      "status": "PASS"
    },
    {
      "name": "click range arrows focus and pointer drag",
      "status": "PASS"
    },
    {
      "name": "two rooms invalid cascade",
      "status": "PASS"
    },
    {
      "name": "touch tap and real touch scrolling",
      "status": "PASS"
    },
    {
      "name": "JS and resource errors",
      "status": "PASS"
    }
  ],
  "errors": []
}

## Public room targeted run2
Run1 public-room probe observed old day grid after URL changed to week. Await actual seven-column DOM before asserting; no source change. Public locations/unavailable passed and not repeated.
```js
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const report='memory/verification/0063-K10b-availability-grid.md',results=[],errors=[],servers=[];let browser;
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}

import * as C from './packages/contracts/dist/index.js';
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',otherId='33333333-3333-4333-8333-333333333333',holdId='44444444-4444-4444-8444-444444444444',requests=[];
const city={providerPlaceId:'vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const location=C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:holdId,name:'Баланс',description:null,city,address:'Садовая,12',point:{longitude:131.9,latitude:43.1},mapUrl:null,contacts});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Комната 1',description:'Светлое пространство',equipment:[],schedule:{weekly:[],exceptions:[]}});
const holding=C.PublicPageResponse.parse({resource:'holdings',id:holdId,name:'Холдинг',description:null,contacts});
const list=C.LocationSearchResponse.parse({items:[{id:locId,holdingId:holdId,name:location.name,description:null,city,address:location.address,contacts,mapUrl:null,interval:null,rooms:[roomId,otherId].map((id,i)=>({id,name:'Комната '+(i+1),description:null,equipment:[],availability:'not_checked'}))}],total:1});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Недоступно'}});
function available(u){const isRoom=u.pathname.includes('/rooms/'),start=new Date(u.searchParams.get('start')).toISOString(),end=new Date(u.searchParams.get('end')).toISOString(),durationMinutes=Number(u.searchParams.get('durationMinutes'));return C.PublicAvailabilityResponse.parse({resource:isRoom?'rooms':'locations',id:isRoom?roomId:locId,locationId:locId,locationName:location.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start,end,durationMinutes,context:'public',rooms:(isRoom?[roomId]:[roomId,otherId]).map((id,i)=>({id,name:'Комната '+(i+1),minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:365,servicingMinutes:30,busy:[],starts:Array.from({length:(Date.parse(end)-Date.parse(start))/900000},(_,index)=>({start:new Date(Date.parse(start)+index*900000).toISOString(),end:new Date(Date.parse(start)+index*900000+durationMinutes*60000).toISOString(),state:'available'}))})),total:isRoom?1:2,offset:0,limit:10})}
available(new URL('http://fixture/api/v1/public/rooms/'+roomId+'/availability?start=2026-11-09T14:00:00.000Z&end=2026-11-10T14:00:00.000Z&durationMinutes=45'));
async function setup(base){const c=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'}),p=await c.newPage();p.setDefaultTimeout(10000);const state={unavailable:false};
p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status())});
await c.route('**/*',async route=>{const u=new URL(route.request().url());try{if(u.origin!==base)throw Error('External '+u.href);if(!u.pathname.startsWith('/api/'))return await route.continue();const method=route.request().method();requests.push({method,path:u.pathname,query:u.search});if(method!=='GET')throw Error('Unexpected write '+u.href);const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
if(u.pathname==='/api/v1/auth/sessions/current')return await json(failure,401);
if(u.pathname.endsWith('/availability'))return await json(state.unavailable?failure:available(u),state.unavailable?404:200);
if(u.pathname==='/api/v1/public/rooms/'+roomId)return await json(state.unavailable?failure:room,state.unavailable?404:200);
if(u.pathname==='/api/v1/public/locations/'+locId)return await json(location);
if(u.pathname==='/api/v1/public/holdings/'+holdId)return await json(holding);
if(u.pathname==='/api/v1/public/locations')return await json(list);
if(u.pathname==='/api/v1/public/locations/'+locId+'/practitioners')return await json(links);
throw Error('Unexpected API '+u.href)}catch(e){errors.push(String(e));await route.abort()}});
return {c,p,state}}
async function ready(p){await p.getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor();await p.getByRole('grid').waitFor()}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{const base=await serve('apps/web/dist');browser=await chromium.launch();
for(const resource of ['rooms'])await run('public '+resource+' grid query duration date views guest privacy',async()=>{const {c,p}=await setup(base);try{const path='/public/'+resource+'/'+(resource==='rooms'?roomId:locId);await p.goto(base+path+'?date=2026-11-10&view=day&durationMinutes=45');await ready(p);assert.equal(await p.locator('tbody tr').count(),96);assert.equal(await p.locator('button[data-row="32"]').count(),resource==='rooms'?1:2);assert.equal(await p.locator('main').getByText(/₽/).count(),0);assert.equal(await p.locator('button[data-row="0"]').first().getAttribute('data-instant'),'2026-11-09T14:00:00.000Z');await noOverflow(p);
await p.locator('button[data-row="48"]').first().click();await p.waitForURL(u=>u.searchParams.has('start'));let u=new URL(p.url());assert.equal((Date.parse(u.searchParams.get('end'))-Date.parse(u.searchParams.get('start')))/60000,45);await p.getByLabel('Длительность, минут',{exact:true}).fill('90');await p.getByLabel('Длительность, минут',{exact:true}).press('Enter');await p.waitForURL(u=>u.searchParams.get('durationMinutes')==='90');await ready(p);assert.equal(new URL(p.url()).searchParams.has('start'),false);assert.ok(requests.some(r=>r.path.endsWith('/availability')&&new URLSearchParams(r.query).get('durationMinutes')==='90'));
if(resource==='rooms'){await p.getByRole('button',{name:'Неделя',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('view')==='week');await ready(p);await p.waitForFunction(()=>document.querySelectorAll('button[data-row="32"]').length===7);assert.equal(await p.locator('button[data-row="32"]').count(),7);await p.getByRole('button',{name:'Месяц',exact:true}).click();await p.getByLabel('Выберите день месяца').waitFor();assert.equal(await p.getByLabel('Выберите день месяца').getByRole('button').count(),42);await p.getByLabel('Выберите день месяца').getByRole('button').filter({has:p.getByText('11.11',{exact:true})}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-11'&&u.searchParams.get('view')==='day');await ready(p);assert.equal(await p.locator('button[data-row="0"]').getAttribute('data-instant'),'2026-11-10T14:00:00.000Z');await p.locator('button[data-row="48"]').click();await p.waitForURL(u=>u.searchParams.has('start'));await p.locator('button[data-row="48"]').scrollIntoViewIfNeeded();await p.screenshot({path:'.cache/plan0063/K10b-availability-grid.png',fullPage:true})}
else{await p.getByRole('button',{name:'Следующий день',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-11');await ready(p);assert.equal(await p.locator('button[data-row="0"]').first().getAttribute('data-instant'),'2026-11-10T14:00:00.000Z')}
await p.setViewportSize({width:390,height:844});await noOverflow(p);assert.equal(await p.locator('main').getByText(/₽/).count(),0)}finally{await c.close()}});
await run('API interception no writes JS resources',async()=>{assert.ok(requests.length>0);assert.ok(requests.every(r=>r.method==='GET'));assert.equal(errors.length,0,errors.join('\n'))});
}finally{await browser?.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));await appendFile(report,'\n## Public room targeted run2 results\n\n'+JSON.stringify({results,errors,requests},null,2)+'\n')}

```

## Public room targeted run2 results

{
  "results": [
    {
      "name": "public rooms grid query duration date views guest privacy",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert.ok(requests.some(r=>r.path.endsWith('/availability')&&new URLSearchParams(r.query).get('durationMinutes')==='90'))\n\n    at file:///workspace/[eval1]:38:524\n    at runNextTicks (node:internal/process/task_queues:65:5)\n    at process.processImmediate (node:internal/timers:541:9)\n    at async run (file:///workspace/[eval1]:8:33)\n    at async file:///workspace/[eval1]:37:33"
    },
    {
      "name": "API interception no writes JS resources",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-11-09T14%3A00%3A00.000Z&end=2026-11-10T14%3A00%3A00.000Z&durationMinutes=45"
    }
  ]
}

## Public room targeted run3
Run2 race: URL duration changed before new request; old completion status was still visible. Explicit waitForResponse90 and new help text, exact day instant readiness. Third and final allowed attempt for this group, counters preserved.
```js
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const report='memory/verification/0063-K10b-availability-grid.md',results=[],errors=[],servers=[];let browser;
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}

import * as C from './packages/contracts/dist/index.js';
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',otherId='33333333-3333-4333-8333-333333333333',holdId='44444444-4444-4444-8444-444444444444',requests=[];
const city={providerPlaceId:'vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const location=C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:holdId,name:'Баланс',description:null,city,address:'Садовая,12',point:{longitude:131.9,latitude:43.1},mapUrl:null,contacts});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Комната 1',description:'Светлое пространство',equipment:[],schedule:{weekly:[],exceptions:[]}});
const holding=C.PublicPageResponse.parse({resource:'holdings',id:holdId,name:'Холдинг',description:null,contacts});
const list=C.LocationSearchResponse.parse({items:[{id:locId,holdingId:holdId,name:location.name,description:null,city,address:location.address,contacts,mapUrl:null,interval:null,rooms:[roomId,otherId].map((id,i)=>({id,name:'Комната '+(i+1),description:null,equipment:[],availability:'not_checked'}))}],total:1});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Недоступно'}});
function available(u){const isRoom=u.pathname.includes('/rooms/'),start=new Date(u.searchParams.get('start')).toISOString(),end=new Date(u.searchParams.get('end')).toISOString(),durationMinutes=Number(u.searchParams.get('durationMinutes'));return C.PublicAvailabilityResponse.parse({resource:isRoom?'rooms':'locations',id:isRoom?roomId:locId,locationId:locId,locationName:location.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start,end,durationMinutes,context:'public',rooms:(isRoom?[roomId]:[roomId,otherId]).map((id,i)=>({id,name:'Комната '+(i+1),minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:365,servicingMinutes:30,busy:[],starts:Array.from({length:(Date.parse(end)-Date.parse(start))/900000},(_,index)=>({start:new Date(Date.parse(start)+index*900000).toISOString(),end:new Date(Date.parse(start)+index*900000+durationMinutes*60000).toISOString(),state:'available'}))})),total:isRoom?1:2,offset:0,limit:10})}
available(new URL('http://fixture/api/v1/public/rooms/'+roomId+'/availability?start=2026-11-09T14:00:00.000Z&end=2026-11-10T14:00:00.000Z&durationMinutes=45'));
async function setup(base){const c=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'}),p=await c.newPage();p.setDefaultTimeout(10000);const state={unavailable:false};
p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status())});
await c.route('**/*',async route=>{const u=new URL(route.request().url());try{if(u.origin!==base)throw Error('External '+u.href);if(!u.pathname.startsWith('/api/'))return await route.continue();const method=route.request().method();requests.push({method,path:u.pathname,query:u.search});if(method!=='GET')throw Error('Unexpected write '+u.href);const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
if(u.pathname==='/api/v1/auth/sessions/current')return await json(failure,401);
if(u.pathname.endsWith('/availability'))return await json(state.unavailable?failure:available(u),state.unavailable?404:200);
if(u.pathname==='/api/v1/public/rooms/'+roomId)return await json(state.unavailable?failure:room,state.unavailable?404:200);
if(u.pathname==='/api/v1/public/locations/'+locId)return await json(location);
if(u.pathname==='/api/v1/public/holdings/'+holdId)return await json(holding);
if(u.pathname==='/api/v1/public/locations')return await json(list);
if(u.pathname==='/api/v1/public/locations/'+locId+'/practitioners')return await json(links);
throw Error('Unexpected API '+u.href)}catch(e){errors.push(String(e));await route.abort()}});
return {c,p,state}}
async function ready(p){await p.getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor();await p.getByRole('grid').waitFor()}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{const base=await serve('apps/web/dist');browser=await chromium.launch();
for(const resource of ['rooms'])await run('public '+resource+' grid query duration date views guest privacy',async()=>{const {c,p}=await setup(base);try{const path='/public/'+resource+'/'+(resource==='rooms'?roomId:locId);await p.goto(base+path+'?date=2026-11-10&view=day&durationMinutes=45');await ready(p);assert.equal(await p.locator('tbody tr').count(),96);assert.equal(await p.locator('button[data-row="32"]').count(),resource==='rooms'?1:2);assert.equal(await p.locator('main').getByText(/₽/).count(),0);assert.equal(await p.locator('button[data-row="0"]').first().getAttribute('data-instant'),'2026-11-09T14:00:00.000Z');await noOverflow(p);
await p.locator('button[data-row="48"]').first().click();await p.waitForURL(u=>u.searchParams.has('start'));let u=new URL(p.url());assert.equal((Date.parse(u.searchParams.get('end'))-Date.parse(u.searchParams.get('start')))/60000,45);await p.getByLabel('Длительность, минут',{exact:true}).fill('90');await Promise.all([p.waitForResponse(r=>r.url().includes('/availability?')&&new URL(r.url()).searchParams.get('durationMinutes')==='90'),p.getByLabel('Длительность, минут',{exact:true}).press('Enter')]);await p.getByText(/Первый выбор выделит 90 мин/).waitFor();await p.waitForURL(u=>u.searchParams.get('durationMinutes')==='90');await ready(p);assert.equal(new URL(p.url()).searchParams.has('start'),false);assert.ok(requests.some(r=>r.path.endsWith('/availability')&&new URLSearchParams(r.query).get('durationMinutes')==='90'));
if(resource==='rooms'){await p.getByRole('button',{name:'Неделя',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('view')==='week');await ready(p);await p.waitForFunction(()=>document.querySelectorAll('button[data-row="32"]').length===7);assert.equal(await p.locator('button[data-row="32"]').count(),7);await p.getByRole('button',{name:'Месяц',exact:true}).click();await p.getByLabel('Выберите день месяца').waitFor();assert.equal(await p.getByLabel('Выберите день месяца').getByRole('button').count(),42);await p.getByLabel('Выберите день месяца').getByRole('button').filter({has:p.getByText('11.11',{exact:true})}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-11'&&u.searchParams.get('view')==='day');await ready(p);await p.waitForFunction(()=>document.querySelector('button[data-row="0"]')?.dataset.instant==='2026-11-10T14:00:00.000Z');assert.equal(await p.locator('button[data-row="0"]').getAttribute('data-instant'),'2026-11-10T14:00:00.000Z');await p.locator('button[data-row="48"]').click();await p.waitForURL(u=>u.searchParams.has('start'));await p.locator('button[data-row="48"]').scrollIntoViewIfNeeded();await p.screenshot({path:'.cache/plan0063/K10b-availability-grid.png',fullPage:true})}
else{await p.getByRole('button',{name:'Следующий день',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-11');await ready(p);assert.equal(await p.locator('button[data-row="0"]').first().getAttribute('data-instant'),'2026-11-10T14:00:00.000Z')}
await p.setViewportSize({width:390,height:844});await noOverflow(p);assert.equal(await p.locator('main').getByText(/₽/).count(),0)}finally{await c.close()}});
await run('API interception no writes JS resources',async()=>{assert.ok(requests.length>0);assert.ok(requests.every(r=>r.method==='GET'));assert.equal(errors.length,0,errors.join('\n'))});
}finally{await browser?.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));await appendFile(report,'\n## Public room targeted run3 results\n\n'+JSON.stringify({results,errors,requests},null,2)+'\n')}

```

## Public room targeted run3 results

{
  "results": [
    {
      "name": "public rooms grid query duration date views guest privacy",
      "status": "PASS"
    },
    {
      "name": "API interception no writes JS resources",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-11-09T14%3A00%3A00.000Z&end=2026-11-10T14%3A00%3A00.000Z&durationMinutes=45"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-11-09T14%3A00%3A00.000Z&end=2026-11-10T14%3A00%3A00.000Z&durationMinutes=90"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-11-08T14%3A00%3A00.000Z&end=2026-11-15T14%3A00%3A00.000Z&durationMinutes=90"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-10-25T14%3A00%3A00.000Z&end=2026-12-06T14%3A00%3A00.000Z&durationMinutes=90"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "query": "?start=2026-11-10T14%3A00%3A00.000Z&end=2026-11-11T14%3A00%3A00.000Z&durationMinutes=90"
    }
  ]
}

## Preservation gate
B08 manifest563/563 unchanged, digest3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa. All8 original grid/model hashes match pre-source values. Scoped git diff --check PASS; report newline/trailing whitespace PASS. Coordinator shared check2/web/Storybook PASS; no additional builds run by K10b.

## Additional untested Tab/geometry case exact script
```js
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const report='memory/verification/0063-K10b-availability-grid.md',results=[],errors=[],servers=[];let browser;
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}
const cell=(p,row,column=0)=>p.locator('#storybook-root button[data-row="'+row+'"][data-column="'+column+'"]');
async function selection(p){return JSON.parse(await p.locator('#storybook-root output[aria-label="Выбранный интервал"]').textContent())}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{const sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();await run('Tab entry horizontal arrows sticky internal scroll',async()=>{const c=await browser.newContext({viewport:{width:390,height:844}});try{const p=await c.newPage();p.setDefaultTimeout(8000);await p.goto(sb+'/iframe.html?id=takeroom-availabilitygrid--room-week&viewMode=story');await cell(p,32).waitFor();await p.locator('#storybook-root').click({position:{x:2,y:2}});await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.dataset.row),'32');assert.equal(await p.evaluate(()=>document.activeElement.dataset.column),'0');await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>document.activeElement.dataset.column),'1');const metrics=await p.getByRole('grid').evaluate(e=>({width:e.parentElement.clientWidth,scrollWidth:e.parentElement.scrollWidth,height:e.parentElement.clientHeight,scrollHeight:e.parentElement.scrollHeight,top:getComputedStyle(e.querySelector('thead th')).position,left:getComputedStyle(e.querySelector('tbody th')).position}));assert.ok(metrics.scrollWidth>metrics.width);assert.ok(metrics.scrollHeight>metrics.height);assert.equal(metrics.top,'sticky');assert.equal(metrics.left,'sticky');await noOverflow(p)}finally{await c.close()}})}finally{await browser?.close();await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));await appendFile(report,'\n## Tab geometry results\n'+JSON.stringify({results,errors},null,2)+'\n')}

```

## Tab geometry results
{
  "results": [
    {
      "name": "Tab entry horizontal arrows sticky internal scroll",
      "status": "PASS"
    }
  ],
  "errors": []
}

## Final result
PASS on frozen B08 source:14 actual indexed stories ×1440x1000/390x844 =28 views; old6 IDs preserved. All scoped functional groups passed: first click/Enter durations15/45/90/1440, click inclusive range, pointer drag, external reset/Escape, Tab row32column0, vertical/horizontal arrows, focus token, actual touch tap/CDP touch scroll,42-day month callback, explicit-zone cross-midnight selection, all8 server states+unknown, invalid error priority, selected interval and separate projected service, live Storybook duration/view/zone Controls, sticky headers and internal horizontal/vertical scroll.
Public room/day-week-month and location/day smoke PASS with fully intercepted requests, actual requested ranges/durations, URL changes/reset, new grid instants, guest prices absent, unavailable room no hidden content. Fixtures parsed with actual contracts before navigation and each availability response. Browser contexts America/Los_Angeles verify Asia/Vladivostok production time is explicit. API writes0, unexpected API/external calls0, JS/resource errors0.
Screenshot .cache/plan0063/K10b-availability-grid.png from actual public room route: reviewed via direct SSH base64 without file copies; neutral grid, blue90-minute interval and separate dashed servicing visible.

Counters preserved: matrix1PASS; duration4 cases and range/touch each ID harnessFAIL1→PASS2; invalid-summary strict locatorFAIL1→PASS2; remaining story groups1PASS; public room old-DOM/request racesFAIL1/2→PASS3; public location/unavailable1PASS; Tab geometry1PASS. Passed groups were not rerun. No failed assertion weakened; incorrect IDs/ambiguous locator and missing asynchronous readiness corrected only in inline scripts.

Source-model invariants unchanged, no backend/DB writes, no new tests/dependencies/config/API/unused exports. Shared coordinator gate check2/web/Storybook PASS; source manifest563/563 unchanged. Current task Done; broader navigation/booking/full concurrency acceptance remains with owning K10c/d/e/f and K19 tasks. Parent/status/graph managed by coordinator.
