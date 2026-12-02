# K10c — CalendarNavigation

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom; direct SSH local, Make/Docker. Source scope: CalendarNavigation.tsx, CalendarNavigation.module.css, CalendarNavigation.stories.js. Coordinator owns parent/status. Source frozen B08 digest 3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa (563 files). Coordinator reports check2, web and Storybook PASS. No own build/check rerun.

Source review: props selection/zone/onChange unchanged, spread selection preserves roomId. DateTime move and today expressions unchanged. Native TextField event value retains empty guard; generated TextField useId replaces local useId. Both role groups and aria-labels unchanged. Native aria-pressed buttons retain independent Tab stops, no radio logic. Shared helpers/index/Calendar.module.css and owner/practitioner consumer untouched. K10a concurrently owns AvailabilityControls; its adapter still updates date/view with offset=0.

Commands: direct ssh taskstree-local remote cd -- /home/vladimir/Documents/TakeRoom; make -C prog sh stdin pnpm exec prettier --write three scoped sources; git -C prog diff --check -- apps/web/src/shared/calendar/CalendarNavigation.tsx PASS. Browser execution through make -C prog sh, node --input-type=module heredoc below; no file harness, new deps, API/DB writes or external servers.

## Exact inline browser script

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10c-calendar-navigation.md';
const results={cases:[],errors:[],requests:[],aborts:[],writes:0};
let server,browser;
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002';
const zone='Asia/Tokyo', now='2026-02-01T02:00:00.000Z';
const owner=C.AccountResponse.parse({id:rid,type:'owner',email:'owner@example.test',status:'active'});
const practitioner=C.AccountResponse.parse({...owner,type:'practitioner'});
const ownerData=C.OwnerCalendarResponse.parse({locationId:lid,locationName:'Локация',timezone:zone,rooms:[{id:rid,title:'Комната'}],events:[]});
const practitionerData=C.PractitionerCalendarResponse.parse({timezone:zone,events:[]});
const roomData=C.RoomCalendarResponse.parse({roomId:rid,roomName:'Комната',locationName:'Локация',timezone:zone,events:[]});
const room=C.PublicPageResponse.parse({resource:'rooms',id:rid,name:'Комната',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=C.PublicPageResponse.parse({resource:'locations',id:lid,name:'Локация',description:null,holdingId:rid,contacts:{phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null},city:{providerPlaceId:'tokyo-test',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Адрес',point:{longitude:37,latitude:55},mapUrl:null});
const availability=(start,end,durationMinutes)=>C.PublicAvailabilityResponse.parse({resource:'rooms',id:rid,locationId:lid,locationName:'Локация',timezone:zone,serverNow:now,start:new Date(start).toISOString(),end:new Date(end).toISOString(),durationMinutes,context:'public',rooms:[{id:rid,name:'Комната',minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:0,busy:[],starts:[]}],total:1,offset:0,limit:10});
availability(now,'2026-02-02T02:00:00.000Z',90);
async function test(name,fn){try{await fn();results.cases.push({name,status:'PASS'});}catch(e){results.cases.push({name,status:'FAIL',error:String(e.stack)});}}
try{
const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifest=manifest.digest;
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;let f=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
async function pageFor(role='owner'){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){results.errors.push('External '+u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/v1/**',async route=>{
 const q=route.request(),u=new URL(q.url());results.requests.push(q.method()+' '+u.pathname+u.search);
 try{
 assert.equal(q.method(),'GET');let body;
 if(u.pathname==='/api/v1/auth/sessions/current')body=role==='owner'?owner:practitioner;
 else if(u.pathname==='/api/v1/locations/'+lid+'/calendar'){C.OwnerCalendarQuery.parse(Object.fromEntries(u.searchParams));body=ownerData;}
 else if(u.pathname==='/api/v1/practitioners/me/calendar'){C.PractitionerCalendarQuery.parse(Object.fromEntries(u.searchParams));body=practitionerData;}
 else if(u.pathname==='/api/v1/rooms/'+rid+'/booking-calendar'){C.PractitionerCalendarQuery.parse(Object.fromEntries(u.searchParams));body=roomData;}
 else if(u.pathname==='/api/v1/public/rooms/'+rid)body=room;
 else if(u.pathname==='/api/v1/public/locations/'+lid)body=location;
 else if(u.pathname==='/api/v1/public/rooms/'+rid+'/availability'){const v=C.PublicRoomAvailabilityQuery.parse(Object.fromEntries(u.searchParams));body=availability(v.start,v.end,v.durationMinutes);}
 else throw Error('Unexpected API '+u.href);
 await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 }catch(e){if(q.method()!=='GET')results.writes++;results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 await p.clock.setFixedTime(new Date(now));
 p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('requestfailed',q=>results.aborts.push({url:q.url(),error:q.failure()?.errorText}));
 p.on('response',r=>{if(r.status()>=400)results.errors.push('HTTP '+r.status()+' '+r.url());});
 return p;
}
async function bounds(p){for(const label of ['Дата календаря','Вид календаря']){const b=await p.getByRole('group',{name:label,exact:true}).first().boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=p.viewportSize().width+1,JSON.stringify(b));}}
const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
const stories=Object.values(idx.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/CalendarNavigation');
assert.equal(stories.length,4);
const old=Object.values(idx.entries).find(e=>e.title==='TakeRoom/OwnerCalendar'&&e.name==='Navigation');assert.ok(old);
for(const story of [...stories,old])await test('render '+story.id,async()=>{
 const p=await pageFor();await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');
 await p.getByRole('group',{name:'Дата календаря',exact:true}).first().waitFor();
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 if(story.name==='Two Instances'){const ids=await p.getByLabel('Дата',{exact:true}).evaluateAll(es=>es.map(e=>e.id));assert.equal(ids.length,2);assert.equal(new Set(ids).size,2);}
 await p.context().close();
});
await test('date math, empty guard, keyboard, focus, pressed, roomId',async()=>{
 const p=await pageFor();const story=stories.find(s=>s.name==='Day');assert.ok(story);
 await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');
 const output=p.locator('output'),date=p.getByLabel('Дата',{exact:true});
 const expected=async(d,v)=>{await p.waitForFunction(({d,v})=>{const s=JSON.parse(document.querySelector('output').textContent);return s.date===d&&s.view===v;},{d,v});const s=JSON.parse(await output.textContent());assert.equal(s.roomId,rid);assert.equal(await p.locator('[aria-pressed="true"]').count(),1);};
 await p.getByRole('button',{name:'Вперёд',exact:true}).click();await expected('2026-02-01','day');
 await p.getByRole('button',{name:'Назад',exact:true}).click();await expected('2026-01-31','day');
 await p.getByRole('button',{name:'Неделя',exact:true}).click();
 await p.getByRole('button',{name:'Вперёд',exact:true}).click();await expected('2026-02-07','week');
 await p.getByRole('button',{name:'Назад',exact:true}).click();await expected('2026-01-31','week');
 await p.getByRole('button',{name:'Месяц',exact:true}).click();
 await p.getByRole('button',{name:'Вперёд',exact:true}).click();await expected('2026-02-28','month');
 await p.getByRole('button',{name:'Назад',exact:true}).click();await expected('2026-01-28','month');
 await p.getByRole('button',{name:'Сегодня',exact:true}).click();await expected('2026-02-01','month');
 await date.fill('2026-03-14');await expected('2026-03-14','month');
 const before=await p.locator('[data-changes]').getAttribute('data-changes');await date.fill('');assert.equal(await p.locator('[data-changes]').getAttribute('data-changes'),before);assert.equal(JSON.parse(await output.textContent()).date,'2026-03-14');
 const day=p.getByRole('button',{name:'День',exact:true}),week=p.getByRole('button',{name:'Неделя',exact:true}),month=p.getByRole('button',{name:'Месяц',exact:true});
 await day.focus();await p.keyboard.press('Enter');await expected('2026-03-14','day');
 await p.keyboard.press('Tab');assert.equal(await week.evaluate(e=>e===document.activeElement),true);
 await p.keyboard.press('Space');await expected('2026-03-14','week');
 await p.keyboard.press('Tab');assert.equal(await month.evaluate(e=>e===document.activeElement),true);
 await p.keyboard.press('ArrowLeft');assert.equal(await month.evaluate(e=>e===document.activeElement),true);await expected('2026-03-14','week');
 const focus=await month.evaluate(e=>({style:getComputedStyle(e).outlineStyle,width:getComputedStyle(e).outlineWidth}));assert.equal(focus.style,'solid');assert.equal(focus.width,'3px');results.focus=focus;
 assert.equal(await date.evaluate(e=>e.labels.length),1);
 await p.getByRole('button',{name:'Назад',exact:true}).focus();await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Сегодня',exact:true}).evaluate(e=>e===document.activeElement),true);
 await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Вперёд',exact:true}).evaluate(e=>e===document.activeElement),true);
 await p.keyboard.press('Tab');assert.equal(await date.evaluate(e=>e===document.activeElement),true);
 await p.context().close();
});
for(const [name,path,role] of [
 ['owner','/locations/'+lid+'/calendar','owner'],
 ['practitioner','/account/calendar','practitioner'],
 ['room practitioner','/rooms/'+rid+'/calendar','practitioner'],
 ['public room','/public/rooms/'+rid,'owner']
])await test(name+' navigation/query/layout',async()=>{
 const p=await pageFor(role),pub=name==='public room';
 const params=new URLSearchParams({date:'2026-01-31',view:'day',room:rid,...(pub?{durationMinutes:'90',offset:'20',roomId:rid,start:'2026-02-01T03:00:00.000Z',end:'2026-02-01T04:30:00.000Z'}:{})});
 await p.goto(base+path+'?'+params);
 const date=p.getByLabel('Дата',{exact:true});await date.waitFor();
 async function expected(d,v){await p.waitForURL(u=>u.searchParams.get('date')===d&&u.searchParams.get('view')===v);await p.waitForFunction(d=>document.querySelector('input[type="date"]')?.value===d,d);const u=new URL(p.url());assert.equal(u.searchParams.get('room'),rid);if(pub){assert.equal(u.searchParams.get('durationMinutes'),'90');assert.equal(u.searchParams.get('offset'),'0');assert.equal(u.searchParams.get('roomId'),rid);assert.equal(u.searchParams.get('start'),'2026-02-01T03:00:00.000Z');assert.equal(u.searchParams.get('end'),'2026-02-01T04:30:00.000Z');}}
 await p.getByRole('group',{name:'Дата календаря',exact:true}).getByRole('button',{name:'Вперёд',exact:true}).click();await expected('2026-02-01','day');
 await p.getByRole('button',{name:'Назад',exact:true}).click();await expected('2026-01-31','day');
 await p.getByRole('group',{name:'Вид календаря',exact:true}).getByRole('button',{name:'Неделя',exact:true}).click();await expected('2026-01-31','week');
 await p.getByRole('button',{name:'Вперёд',exact:true}).click();await expected('2026-02-07','week');
 await p.getByRole('button',{name:'Месяц',exact:true}).click();await expected('2026-02-07','month');
 await p.getByRole('button',{name:'Сегодня',exact:true}).click();await expected('2026-02-01','month');
 await date.fill('2026-03-14');await expected('2026-03-14','month');
 await p.getByRole('button',{name:'День',exact:true}).click();await expected('2026-03-14','day');
 await p.waitForResponse(r=>r.url().includes(pub?'/availability?':name==='owner'?'/calendar?':name==='room practitioner'?'/booking-calendar?':'/me/calendar?')&&r.status()===200).catch(()=>{});
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 if(pub){await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'.cache/plan0063/K10c-calendar-navigation.png',fullPage:true});}
 await p.context().close();
});
assert.deepEqual(results.errors,[]);
assert.ok(results.cases.every(c=>c.status==='PASS'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.status='PASS';
}catch(e){results.status='FAIL';results.errors.push(String(e.stack));process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Browser run 1 results\n\n```json\n'+JSON.stringify(results,null,2)+'\n```\n');console.log(JSON.stringify(results,null,2));}

```

## Browser run 1 results

```json
{
  "cases": [
    {
      "name": "render takeroom-anthropic-calendarnavigation--day",
      "status": "PASS"
    },
    {
      "name": "render takeroom-anthropic-calendarnavigation--week",
      "status": "PASS"
    },
    {
      "name": "render takeroom-anthropic-calendarnavigation--month-boundary",
      "status": "PASS"
    },
    {
      "name": "render takeroom-anthropic-calendarnavigation--two-instances",
      "status": "PASS"
    },
    {
      "name": "render takeroom-ownercalendar--navigation",
      "status": "PASS"
    },
    {
      "name": "date math, empty guard, keyboard, focus, pressed, roomId",
      "status": "PASS"
    },
    {
      "name": "owner navigation/query/layout",
      "status": "PASS"
    },
    {
      "name": "practitioner navigation/query/layout",
      "status": "PASS"
    },
    {
      "name": "room practitioner navigation/query/layout",
      "status": "PASS"
    },
    {
      "name": "public room navigation/query/layout",
      "status": "FAIL",
      "error": "page.waitForURL: Timeout 8000ms exceeded.\n=========================== logs ===========================\nwaiting for navigation until \"load\"\n============================================================\n    at expected (/workspace/[eval1]:109:39)\n    at /workspace/[eval1]:113:71\n    at async test (/workspace/[eval1]:23:34)\n    at async file:///workspace/[eval1]:104:3"
    }
  ],
  "errors": [
    "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert.ok(results.cases.every(c=>c.status==='PASS'))\n\n    at file:///workspace/[eval1]:124:8"
  ],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-01-31T00%3A00%3A00.000Z&end=2026-02-01T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-01-30T15%3A00%3A00.000Z&end=2026-01-31T15%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-01-31T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-01-25T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-02-01T15%3A00%3A00.000Z&end=2026-02-08T15%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-01-25T15%3A00%3A00.000Z&end=2026-03-01T15%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-02-22T15%3A00%3A00.000Z&end=2026-04-05T15%3A00%3A00.000Z",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000002/calendar?start=2026-03-13T15%3A00%3A00.000Z&end=2026-03-14T15%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/me/calendar?start=2026-01-31T00%3A00%3A00.000Z&end=2026-02-01T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/me/calendar?start=2026-01-30T15%3A00%3A00.000Z&end=2026-01-31T15%3A00%3A00.000Z",
    "GET /api/v1/practitioners/me/calendar?start=2026-01-31T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z",
    "GET /api/v1/practitioners/me/calendar?start=2026-01-25T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z",
    "GET /api/v1/practitioners/me/calendar?start=2026-02-01T15%3A00%3A00.000Z&end=2026-02-08T15%3A00%3A00.000Z",
    "GET /api/v1/practitioners/me/calendar?start=2026-01-25T15%3A00%3A00.000Z&end=2026-03-01T15%3A00%3A00.000Z",
    "GET /api/v1/practitioners/me/calendar?start=2026-02-22T15%3A00%3A00.000Z&end=2026-04-05T15%3A00%3A00.000Z",
    "GET /api/v1/practitioners/me/calendar?start=2026-03-13T15%3A00%3A00.000Z&end=2026-03-14T15%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-01-31T00%3A00%3A00.000Z&end=2026-02-01T00%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-01-30T15%3A00%3A00.000Z&end=2026-01-31T15%3A00%3A00.000Z",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-01-31T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-01-25T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-02-01T15%3A00%3A00.000Z&end=2026-02-08T15%3A00%3A00.000Z",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-01-25T15%3A00%3A00.000Z&end=2026-03-01T15%3A00%3A00.000Z",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-02-22T15%3A00%3A00.000Z&end=2026-04-05T15%3A00%3A00.000Z",
    "GET /api/v1/rooms/10000000-0000-4000-8000-000000000001/booking-calendar?start=2026-03-13T15%3A00%3A00.000Z&end=2026-03-14T15%3A00%3A00.000Z",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-30T15%3A00%3A00.000Z&end=2026-01-31T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-31T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-30T15%3A00%3A00.000Z&end=2026-01-31T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-31T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z&durationMinutes=90"
  ],
  "aborts": [],
  "writes": 0,
  "manifest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "focus": {
    "style": "solid",
    "width": "3px"
  },
  "status": "FAIL"
}
```

## Public retry 2 rationale and exact script

Run1 public week forward raced React render: URL changed while navigation still had old view. Retry waits for selected aria-pressed label before proceeding; no source edits. Passed cases are not repeated. Run1 optional late response wait did not assert query completion; actual query requests are recorded. Retry explicitly asserts final completed status and zoned request range.

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10c-calendar-navigation.md';
const results={cases:[],errors:[],requests:[],aborts:[],writes:0};
let server,browser;
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002';
const zone='Asia/Tokyo', now='2026-02-01T02:00:00.000Z';
const owner=C.AccountResponse.parse({id:rid,type:'owner',email:'owner@example.test',status:'active'});
const practitioner=C.AccountResponse.parse({...owner,type:'practitioner'});
const ownerData=C.OwnerCalendarResponse.parse({locationId:lid,locationName:'Локация',timezone:zone,rooms:[{id:rid,title:'Комната'}],events:[]});
const practitionerData=C.PractitionerCalendarResponse.parse({timezone:zone,events:[]});
const roomData=C.RoomCalendarResponse.parse({roomId:rid,roomName:'Комната',locationName:'Локация',timezone:zone,events:[]});
const room=C.PublicPageResponse.parse({resource:'rooms',id:rid,name:'Комната',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=C.PublicPageResponse.parse({resource:'locations',id:lid,name:'Локация',description:null,holdingId:rid,contacts:{phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null},city:{providerPlaceId:'tokyo-test',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Адрес',point:{longitude:37,latitude:55},mapUrl:null});
const availability=(start,end,durationMinutes)=>C.PublicAvailabilityResponse.parse({resource:'rooms',id:rid,locationId:lid,locationName:'Локация',timezone:zone,serverNow:now,start:new Date(start).toISOString(),end:new Date(end).toISOString(),durationMinutes,context:'public',rooms:[{id:rid,name:'Комната',minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:0,busy:[],starts:[]}],total:1,offset:0,limit:10});
availability(now,'2026-02-02T02:00:00.000Z',90);
async function test(name,fn){try{await fn();results.cases.push({name,status:'PASS'});}catch(e){results.cases.push({name,status:'FAIL',error:String(e.stack)});}}
try{
const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.manifest=manifest.digest;
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;let f=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
async function pageFor(role='owner'){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){results.errors.push('External '+u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/v1/**',async route=>{
 const q=route.request(),u=new URL(q.url());results.requests.push(q.method()+' '+u.pathname+u.search);
 try{
 assert.equal(q.method(),'GET');let body;
 if(u.pathname==='/api/v1/auth/sessions/current')body=role==='owner'?owner:practitioner;
 else if(u.pathname==='/api/v1/locations/'+lid+'/calendar'){C.OwnerCalendarQuery.parse(Object.fromEntries(u.searchParams));body=ownerData;}
 else if(u.pathname==='/api/v1/practitioners/me/calendar'){C.PractitionerCalendarQuery.parse(Object.fromEntries(u.searchParams));body=practitionerData;}
 else if(u.pathname==='/api/v1/rooms/'+rid+'/booking-calendar'){C.PractitionerCalendarQuery.parse(Object.fromEntries(u.searchParams));body=roomData;}
 else if(u.pathname==='/api/v1/public/rooms/'+rid)body=room;
 else if(u.pathname==='/api/v1/public/locations/'+lid)body=location;
 else if(u.pathname==='/api/v1/public/rooms/'+rid+'/availability'){const v=C.PublicRoomAvailabilityQuery.parse(Object.fromEntries(u.searchParams));body=availability(v.start,v.end,v.durationMinutes);}
 else throw Error('Unexpected API '+u.href);
 await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 }catch(e){if(q.method()!=='GET')results.writes++;results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 await p.clock.setFixedTime(new Date(now));
 p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('requestfailed',q=>results.aborts.push({url:q.url(),error:q.failure()?.errorText}));
 p.on('response',r=>{if(r.status()>=400)results.errors.push('HTTP '+r.status()+' '+r.url());});
 return p;
}
async function bounds(p){for(const label of ['Дата календаря','Вид календаря']){const b=await p.getByRole('group',{name:label,exact:true}).first().boundingBox();assert.ok(b&&b.x>=0&&b.x+b.width<=p.viewportSize().width+1,JSON.stringify(b));}}
const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
const stories=Object.values(idx.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/CalendarNavigation');
assert.equal(stories.length,4);
const old=Object.values(idx.entries).find(e=>e.title==='TakeRoom/OwnerCalendar'&&e.name==='Navigation');assert.ok(old);
for(const story of [])await test('render '+story.id,async()=>{
 const p=await pageFor();await p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');
 await p.getByRole('group',{name:'Дата календаря',exact:true}).first().waitFor();
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 if(story.name==='Two Instances'){const ids=await p.getByLabel('Дата',{exact:true}).evaluateAll(es=>es.map(e=>e.id));assert.equal(ids.length,2);assert.equal(new Set(ids).size,2);}
 await p.context().close();
});
for(const [name,path,role] of [
 ['public room','/public/rooms/'+rid,'owner']
])await test(name+' navigation/query/layout',async()=>{
 const p=await pageFor(role),pub=name==='public room';
 const params=new URLSearchParams({date:'2026-01-31',view:'day',room:rid,...(pub?{durationMinutes:'90',offset:'20',roomId:rid,start:'2026-02-01T03:00:00.000Z',end:'2026-02-01T04:30:00.000Z'}:{})});
 await p.goto(base+path+'?'+params);
 const date=p.getByLabel('Дата',{exact:true});await date.waitFor();
 async function expected(d,v){await p.waitForURL(u=>u.searchParams.get('date')===d&&u.searchParams.get('view')===v);await p.waitForFunction(d=>document.querySelector('input[type="date"]')?.value===d,d);await p.waitForFunction(v=>document.querySelector('[aria-label="Вид календаря"] button[aria-pressed="true"]')?.textContent===({day:'День',week:'Неделя',month:'Месяц'})[v],v);const u=new URL(p.url());assert.equal(u.searchParams.get('room'),rid);if(pub){assert.equal(u.searchParams.get('durationMinutes'),'90');assert.equal(u.searchParams.get('offset'),'0');assert.equal(u.searchParams.get('roomId'),rid);assert.equal(u.searchParams.get('start'),'2026-02-01T03:00:00.000Z');assert.equal(u.searchParams.get('end'),'2026-02-01T04:30:00.000Z');}}
 await p.getByRole('group',{name:'Дата календаря',exact:true}).getByRole('button',{name:'Вперёд',exact:true}).click();await expected('2026-02-01','day');
 await p.getByRole('button',{name:'Назад',exact:true}).click();await expected('2026-01-31','day');
 await p.getByRole('group',{name:'Вид календаря',exact:true}).getByRole('button',{name:'Неделя',exact:true}).click();await expected('2026-01-31','week');
 await p.getByRole('button',{name:'Вперёд',exact:true}).click();await expected('2026-02-07','week');
 await p.getByRole('button',{name:'Месяц',exact:true}).click();await expected('2026-02-07','month');
 await p.getByRole('button',{name:'Сегодня',exact:true}).click();await expected('2026-02-01','month');
 await date.fill('2026-03-14');await expected('2026-03-14','month');
 await p.getByRole('button',{name:'День',exact:true}).click();await expected('2026-03-14','day');
 await p.getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor();
 assert.ok(results.requests.some(r=>r.includes('start=2026-03-13T15%3A00%3A00.000Z')&&r.includes('end=2026-03-14T15%3A00%3A00.000Z')&&r.includes('durationMinutes=90')));
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await bounds(p);}
 if(pub){await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'.cache/plan0063/K10c-calendar-navigation.png',fullPage:true});}
 await p.context().close();
});
assert.deepEqual(results.errors,[]);
assert.ok(results.cases.every(c=>c.status==='PASS'));
for(const [p,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),h,p);
results.status='PASS';
}catch(e){results.status='FAIL';results.errors.push(String(e.stack));process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Browser targeted public run 2 results\n\n```json\n'+JSON.stringify(results,null,2)+'\n```\n');console.log(JSON.stringify(results,null,2));}

```

## Browser targeted public run 2 results

```json
{
  "cases": [
    {
      "name": "public room navigation/query/layout",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-30T15%3A00%3A00.000Z&end=2026-01-31T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-31T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-30T15%3A00%3A00.000Z&end=2026-01-31T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-25T15%3A00%3A00.000Z&end=2026-02-01T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-02-01T15%3A00%3A00.000Z&end=2026-02-08T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-01-25T15%3A00%3A00.000Z&end=2026-03-01T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-02-22T15%3A00%3A00.000Z&end=2026-04-05T15%3A00%3A00.000Z&durationMinutes=90",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001/availability?start=2026-03-13T15%3A00%3A00.000Z&end=2026-03-14T15%3A00%3A00.000Z&durationMinutes=90"
  ],
  "aborts": [],
  "writes": 0,
  "manifest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "status": "PASS"
}
```

## Accepted result and boundaries

Union: run1 nine PASS cases + targeted public retry2 PASS = 10/10 named cases. Runtime source unchanged between runs. Run1 public failure was a probe timing issue, confirmed by PASS after waiting for actual aria-pressed view; history retained. Both runs had zero page/resource/API errors, zero request aborts and zero real writes (run1 aggregate assertion is retained separately).

Day +/-1, week +/-7, January31 month -> February28 -> January28 (original Luxon semantics), fixed-clock today Asia/Tokyo February1 vs browser America/Los_Angeles January31, manual date/empty guard, controlled roomId, independent Tab/Enter/Space/no arrow radio semantics, 3px solid focus, unique two-instance ids, associated label: PASS in production story. All four new stories plus old owner Navigation rendered at 1440x1000 and390x844; navigation group bounding boxes within viewport. Owner, practitioner account, practitioner room and public room date/views/today/date change, preserved room parameter, narrow navigation geometry PASS. Public also preserved duration90 and booking roomId/start/end with offset reset0 and explicit final zoned query completion. The recorded private request ledger shows expected zoned final day ranges; optional late response wait in run1 was observational only, not an asserted completion condition.

Screenshot .cache/plan0063/K10c-calendar-navigation.png captured public room desktop, visually inspected: active blue Day, visible date/secondary controls, neutral kit geometry. Unknown availability is intentional fixture data, not a booking permission. No broad page/grid overflow claim; navigation bounding boxes only. No real backend, DB lifecycle, booking mutations/concurrency, native OS focus, K14/K16 or whole K10 acceptance claimed. These remain separate tasks.

Preservation sha256sum before/after exact match:
- Calendar.module.css: 0e406cce2f855c9d6fa2ea2567d70c249da82a6c7e35474790bb250145c5789c
- shared/calendar/index.ts: bfbfba6d68a697a80804006a19090d5852b5572e8c8ba24e47128a2ac187877b
- use-calendar-selection.ts: 2731f4f91d8355077397cfaa5f4b0e2adb9b678ae430d2330343aa4d96c7e8cd
- calendar-time.ts: ce221af44fcf46c163c0af9402ca78530a36bb18228bb659a34e1fd667771316
- OwnerCalendarControls.tsx: 06880292863493af44f46051e242258b7d1ed2a612e06db725e7de30bdaa35e0
- PractitionerCalendarBody.tsx: 111901c4c23182058aba79d68327652538830504f68269bdbf8738f840aaea52

K10a-owned AvailabilityControls changed concurrently (expected), exact navigation adapter source-reviewed unchanged: selection date/view/roomId; onChange c.update date/view/offset0. No claim its full file hash is unchanged.

No own check/build after freeze; coordinator B08 shared gates cover this revision. Whole 563-file manifest compared before and after successful public retry. Scope only three source files + this report + screenshot; generated build outputs owned by coordinator.

Final Make/Docker inline Node whitespace/newline 4 files PASS; frozen manifest 563/563 unchanged PASS. Scoped git diff --check PASS.
