# K13b — Room schedule migration

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
Status: K13b implementation and scoped browser acceptance PASS; shared B06 check2/web/Storybook PASS. K13 overall remains open.

Read-only baseline before K13b edits; K06f owns concurrent navigation provider migration. Shared provider changes are coordinator-owned, not K13b.

## Protected baseline SHA256

```text
6b545cead06f1127190b0ecb305602f9b9011a2728408365a23597bacd503f8d  apps/web/src/features/room-schedule/model/use-room-schedule.ts
0ff5a1a57cb5ba2f9f3822e20be5616e857c21200fcc07f18bb8aabb0db68c53  apps/web/src/features/room-schedule/model/use-schedule-editor.ts
d72cf54b29e6f1b746529a69728244ce4a2f1c3699d230e025433e16672f55c5  apps/web/src/features/room-schedule/model/schedule-draft.ts
9476a091c81e8cc4027b3eacc23bc3cf4be201d122af50697808089c5cad20e4  apps/web/src/features/room-schedule/model/use-location-address.ts
e74d0324316834f03a98c51c9053d064b523c56c91b1d6ea04e7960681058818  apps/web/src/features/room-schedule/api/room-schedule.ts
1866248d8ac39b43a38880ac913e5ae3c5fbea81a576321db4ce14d5187f5fea  packages/contracts/src/publication.ts
ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f  packages/contracts/src/equipment.ts
3669e5c23cea9b7fe5429aa5e04dcb62ff45e197fe568f1039c66d627f63dd15  packages/contracts/src/location-editor.ts
957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239  packages/contracts/src/practitioner-search.ts
2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef  packages/contracts/src/booking-details.ts
b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f  packages/contracts/src/rental-terms.ts
bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e  packages/contracts/src/manual-blocks.ts
381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8  packages/contracts/src/errors.ts
7cf7b18c697a0c74af0da4b07afd93d84cca1f1c5505c1699f37ff5ba25304ef  packages/contracts/src/health.ts
e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f  packages/contracts/src/booking-cancellation.ts
8b60334b4164c9a6d640322f64dc3ba867bfb88d5e6bb6a58a67a20ed2290cee  packages/contracts/src/locations.ts
ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202  packages/contracts/src/owner-calendar.ts
fd9d80202f271d26704f721a6f9332734f8cb224c40f9c322e3951588b9df8c3  packages/contracts/src/index.ts
bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5  packages/contracts/src/practitioner-schedules.ts
f98adf23bd35c070cb80000af689ca38a65e7abc87ca4a34005ae1f8a12e2e6f  packages/contracts/src/practitioners.ts
ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653  packages/contracts/src/rooms.ts
092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa  packages/contracts/src/geography.ts
28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83  packages/contracts/src/auth.ts
d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05  packages/contracts/src/location-search.ts
20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f  packages/contracts/src/room-schedules.ts
7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6  packages/contracts/src/practitioner-calendar.ts
41c145dd8e6d1f85e363c424dfab7770eeef3c65c47c12f6426f2949824fd907  packages/contracts/src/holdings.ts
3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b  packages/contracts/src/activities.ts
a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b  packages/contracts/src/location-geography.ts
bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e  packages/contracts/src/services.ts
cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8  packages/contracts/src/accounts.ts
937b58c1a0ec5e537c1cd710100627143f3e4760acaae73f4ff3fc80f810f3cc  packages/contracts/src/page-lifecycle.ts
517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847  packages/contracts/src/booking-confirmation.ts
a7b407d2bb03258ff85cf7cbb339d5136ff4cb3457ead6ff92a24ec3ce993759  packages/contracts/src/booking-servicing.ts
98ccd4a7ce971f3c120ab4a734e45a41cb0fc5a75d6627cad7b99aa1db5385cf  packages/contracts/src/public-availability.ts
20e46844dd71958e4c40c4c56a279f0eddcc86c9efa7bfc7dec100246ed67b1b  packages/contracts/src/account-lifecycle.ts
7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914  packages/contracts/src/associations.ts
eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f  packages/contracts/src/public-pages.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b  apps/web/src/app/AuthRoute.tsx
6b00b779b9be353305723e4b6bbdf50f20b12e5ba5385a75c448c631184b015e  apps/web/src/shared/ui/field-errors.ts
34da897900a945cbe87964f64b851726c08bce1aba3bce61193ea527d9efe37e  apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx
33b97bd9ae6dbd72d5da23900247a6ffc117f68ad1f3bb4d1392b2ede70dbba9  apps/web/src/features/room-schedule/ui/LocationAddressSearch.tsx
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d  apps/web/src/shared/navigation/unsaved-changes-context.ts
627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f  apps/web/src/shared/navigation/index.ts
bc2eba8aa18461d120a7089f9ca8b27aa01ba43f0c5bc65be695a47e3c8150c7  apps/web/src/shared/navigation/UnsavedChanges.stories.js
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb  apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx
0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b  apps/web/src/shared/navigation/unsaved-changes.spec.ts
c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6  apps/web/src/shared/navigation/use-unsaved-changes.ts
18c8f705a33d13ae24f761b68de6c0e857137f637e03c2d5d131d6e6532276b8  apps/web/src/shared/navigation/UnsavedChangesProvider.tsx
1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7  apps/web/src/shared/navigation/use-route-anchor.ts
```

## Source baseline

```text
```

## Source ready

Eight allowed UI paths updated (including new page CSS); no model/API/contracts edits. Scoped Prettier through make -C prog sh PASS; git diff --check PASS. Protected baseline compared: 51 files; differing paths: ['apps/web/src/shared/navigation/UnsavedChangesProvider.tsx']. Concurrent K06f navigation changes, if any, are root-owned. Shared check/build and browser acceptance pending coordinator gate.

Residual scope: K13c location schedules and K13d shared geography are separate tasks; K13 overall and server runtime A11–A19/A26 not claimed.

## Shared gate

Root B06 check1: TypeScript PASS; ESLint FAIL ScheduleWorkspace55>50. Loading/error helper extraction corrected this without behavior changes. Check2/web/Storybook PASS by root. Manifest .cache/plan0063/B06-source-sha256.json:524 files; digest 1f08ac46d4da740c4ef01fe5dd5f30eb3299fbe5ce66c47cd7b97a819b2652b1. Source/dist frozen.

## Exact browser command and full inline script

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''SH'\''
node --input-type=module <<'\''NODE'\''
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const previous = await readFile('memory/verification/0063-K13b-room-schedule.md','utf8');
const passedEarlier=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const results = [], unexpected = [], jsErrors = [], contexts = [];
let browser;
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
async function serve(directory, fallback) {
  const root = resolve(directory);
  const server = createServer(async (req,res) => {
    const pathname = new URL(req.url,'http://localhost').pathname;
    let path = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!path.startsWith(root + '/')) { res.writeHead(403).end(); return; }
    try { const body=await readFile(path); res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(body); }
    catch { if(fallback && !extname(pathname)) res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html')); else res.writeHead(404).end(); }
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  return {server, origin:'http://127.0.0.1:'+server.address().port};
}
const app=await serve('apps/web/dist',true), sb=await serve('apps/web/dist/storybook',false);
const room='00000000-0000-4000-8000-000000000001', location='00000000-0000-4000-8000-000000000002';
const endpoint='/api/v1/rooms/'+room+'/schedule';
const geography=C.LocationGeographyResponse.parse({
 city:{providerPlaceId:'city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},
 address:{providerPlaceId:'address',formatted:'Москва, Тверская, 1',originalPoint:{latitude:55.7,longitude:37.6}},point:{latitude:55.7,longitude:37.6}
});
const newGeo=C.LocationGeographyResponse.parse({...geography,city:{...geography.city,name:'Пермь',region:'Пермский край',timezone:'Asia/Yekaterinburg'}});
const initial=C.RoomScheduleResponse.parse({roomId:room,roomName:'Массажный кабинет',locationId:location,locationName:'Локация',geography,
 schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],
 exceptions:[{date:'2026-11-20',intervals:[]},{date:'2026-11-21',intervals:[{startMinute:720,endMinute:960}]}]}});
function apiError(message){return C.ApiError.parse({error:{code:'TEST_ERROR',message}});}
async function response(route,data,status=200){await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});}
async function makePage(mode={}, origin=app.origin) {
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'}); contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>jsErrors.push(e.message));
 const state={data:structuredClone(initial),writes:[],geographyWrites:[],getCount:0,...mode};
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),path=url.pathname;
  if(url.origin!==origin){unexpected.push(method+' '+req.url());await route.abort();return;}
  if(!path.startsWith('/api/')){await route.continue();return;}
  if(path==='/api/v1/auth/sessions/current'&&method==='GET'){await response(route,C.AccountResponse.parse({id:'00000000-0000-4000-8000-000000000003',email:'probe@example.test',type:state.role??'owner',status:'active'}));return;}
  if(path===endpoint&&method==='GET'){
    state.getCount++;
    if(state.holdGet) await new Promise(done=>state.releaseGet=done);
    if(state.errorGet){await response(route,apiError('Расписание временно недоступно'),503);return;}
    await response(route,C.RoomScheduleResponse.parse(state.data));return;
  }
  if(path===endpoint&&method==='PUT'){
    const body=C.RoomScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['exceptions','weekly']);
    state.writes.push({method,url:req.url(),body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);
    if(state.failSave){await response(route,apiError(state.failSave===409?'Mock 409: расписание не сохранено':'Проверьте расписание на сервере'),state.failSave);return;}
    state.data=C.RoomScheduleResponse.parse({...state.data,schedule:body});
    if(state.normalize)state.data.schedule.weekly[0].intervals[0].startMinute=600;
    await response(route,state.data);return;
  }
  if(path==='/api/v1/geography/cities/search'&&method==='POST'){
    assert.deepEqual(C.SearchCitiesRequest.parse(req.postDataJSON()),{query:'Пермь'});
    await response(route,C.CityListResponse.parse({items:[{city:newGeo.city,selectionToken:'city-token'}]}));return;
  }
  if(path==='/api/v1/geography/addresses/search'&&method==='POST'){
    assert.deepEqual(C.SearchAddressesRequest.parse(req.postDataJSON()),{query:'Ленина',cityToken:'city-token'});
    await response(route,C.AddressListResponse.parse({items:[{city:newGeo.city,address:newGeo.address,selectionToken:'address-token'}]}));return;
  }
  if(path==='/api/v1/locations/'+location+'/geography'&&method==='PUT'){
    assert.deepEqual(C.UpdateLocationGeographyRequest.parse(req.postDataJSON()),{selectionToken:'address-token'});
    state.geographyWrites.push(req.postDataJSON());state.data={...state.data,geography:newGeo};
    if(state.holdGeo)await new Promise(done=>state.releaseGeo=done);
    await response(route,newGeo);return;
  }
  unexpected.push(method+' '+req.url());await route.abort();
 });
 return {page,state,context};
}
const form=p=>p.getByRole('form',{name:'Расписание комнаты'});
const save=p=>form(p).getByRole('button',{name:'Сохранить расписание',exact:true});
const time=(p,label)=>form(p).getByLabel(label,{exact:true});
async function open(mode={}) {const x=await makePage(mode);await x.page.goto(app.origin+'/rooms/'+room+'/schedule');return x;}
async function ready(p){await time(p,'Понедельник начало 1').waitFor();}
async function waitForValue(fn){for(let i=0;i<150;i++){if(fn())return;await new Promise(done=>setTimeout(done,20));}assert.fail('condition not reached');}
async function check(name,fn){if(passedEarlier.has(name)){console.log('SKIP previously PASS '+name);return;}await fn();results.push(name);console.log('PASS '+name);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 browser=await chromium.launch({headless:true});
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const stories=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/RoomSchedule');assert.equal(stories.length,6);
 for(const story of stories)for(const width of [1440,390])await check('story '+story.name+' '+width,async()=>{
  const {page,context}=await makePage({},sb.origin);await page.setViewportSize({width,height:1000});
  await page.goto(sb.origin+'/iframe.html?id='+story.id+'&viewMode=story');
  const root=page.locator('#storybook-root');await form(page).waitFor();assert.equal(await form(page).getByRole('group',{name:'Понедельник',exact:true}).count(),1);
  await noOverflow(page);
  if(['Pending','Missing Geography'].includes(story.name)){
   assert.equal(await save(page).isDisabled(),true);
   assert.equal(await form(page).locator('input:enabled,button:enabled').count(),0);
  }
  if(story.name==='Filled'){assert.equal(await time(page,'Понедельник начало 2').inputValue(),'14:00');await time(page,'Понедельник начало 1').focus();await page.keyboard.press('Tab');assert.equal(await time(page,'Понедельник конец 1').evaluate(e=>e===document.activeElement),true);}
  if(story.name==='Empty')assert.equal(await form(page).getByText('Закрыто',{exact:true}).count(),7);
  if(story.name==='Midnight')assert.equal(await time(page,'Понедельник конец 1').inputValue(),'00:00');
  if(story.name==='Save Failure'){await save(page).click();await root.getByRole('alert').waitFor();}
  await context.close();
 });
 await check('roles owner/admin and narrow layout',async()=>{
  for(const role of ['owner','admin']){
   const {page,context}=await open({role});await ready(page);
   assert.equal(await page.locator('main').count(),1);
   for(const width of [1440,390]){await page.setViewportSize({width,height:1000});await noOverflow(page);}
   assert.equal(await page.getByRole('link',{name:'Комнаты локации',exact:true}).getAttribute('href'),'/locations/'+location+'/schedules');
   assert.equal(await page.getByRole('link',{name:'Условия аренды',exact:true}).getAttribute('href'),'/rooms/'+room+'/rental-terms');
   await context.close();
  }
  const {page,state,context}=await open({role:'practitioner'});await page.getByRole('heading',{name:'Доступ запрещён'}).waitFor();assert.equal(state.getCount,0);assert.equal(state.writes.length,0);await context.close();
 });
 await check('loading and GET error retry',async()=>{
  const x=await open({holdGet:true});await x.page.getByText('Загрузка расписания…',{exact:true}).waitFor();x.state.holdGet=false;x.state.releaseGet();await ready(x.page);await x.context.close();
  const y=await open({errorGet:true});await y.page.getByRole('heading',{name:'Расписание недоступно'}).waitFor();y.state.errorGet=false;await y.page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(y.page);await y.context.close();
 });
 await check('missing geography disables schedule',async()=>{
  const x=await open({data:{...initial,geography:null}});await ready(x.page);assert.equal(await form(x.page).locator('input:enabled,button:enabled').count(),0);assert.equal(x.state.writes.length,0);await x.context.close();
 });
 await check('multiintervals exceptions midnight exact PUT and success guard',async()=>{
  const {page,state,context}=await open({holdSave:true});await ready(page);
  await time(page,'Понедельник конец 2').fill('00:00');
  const monday=form(page).getByRole('group',{name:'Понедельник',exact:true});
  await monday.getByRole('button',{name:'Добавить интервал',exact:true}).click();assert.equal(await time(page,'Понедельник начало 3').inputValue(),'09:00');
  await monday.getByRole('button',{name:'Удалить интервал 3',exact:true}).click();
  const tuesday=form(page).getByRole('group',{name:'Вторник',exact:true});await tuesday.getByRole('button',{name:'Удалить интервал 1',exact:true}).click();await tuesday.getByText('Закрыто',{exact:true}).waitFor();
  await form(page).getByRole('button',{name:'Добавить исключение',exact:true}).click();
  const exception=form(page).getByRole('group',{name:'Исключение даты',exact:true}).last();
  await exception.getByLabel('Дата',{exact:true}).fill('2026-12-01');
  await exception.getByRole('button',{name:'Добавить интервал',exact:true}).click();
  await time(page,'Исключение 2026-12-01 начало 1').fill('11:00');
  await exception.getByRole('button',{name:'Удалить интервал 1',exact:true}).click();
  await exception.getByRole('button',{name:'Вернуть часы недели',exact:true}).click();
  await save(page).click();await waitForValue(()=>state.writes.length===1);
  assert.equal(await form(page).locator('input:enabled,button:enabled').count(),0);
  assert.equal(await page.getByRole('button',{name:'Найти город',exact:true}).isDisabled(),true);
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1440}]:[]})),exceptions:initial.schedule.exceptions};
  assert.deepEqual(state.writes,[{method:'PUT',url:app.origin+endpoint,body:expected}]);
  state.holdSave=false;state.releaseSave();await form(page).getByText('Расписание сохранено',{exact:true}).waitFor();
  await page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await page.waitForURL(app.origin+'/account');assert.equal(await page.getByRole('dialog').count(),0);await context.close();
 });
 await check('native validation linked errors no writes',async()=>{
  const {page,state,context}=await open();await ready(page);await time(page,'Понедельник начало 1').fill('09:10');await save(page).click();
  const start=time(page,'Понедельник начало 1');assert.equal(await start.getAttribute('aria-invalid'),'true');
  const id=await start.getAttribute('aria-describedby');assert.ok(id);assert.ok(await page.locator('[id="'+id+'"]').textContent());
  await start.fill('');await save(page).click();assert.equal(await start.getAttribute('aria-invalid'),'true');await start.fill('09:00');
  await form(page).getByRole('button',{name:'Добавить исключение',exact:true}).click();await save(page).click();
  assert.equal(await form(page).getByLabel('Дата',{exact:true}).last().getAttribute('aria-invalid'),'true');assert.equal(state.writes.length,0);await context.close();
 });
 await check('server validation 409 draft retry normalization and SPA guard',async()=>{
  const {page,state,context}=await open({failSave:400});await ready(page);await time(page,'Понедельник начало 1').fill('10:15');
  await save(page).click();await form(page).getByRole('alert').filter({hasText:'Проверьте расписание на сервере'}).waitFor();assert.equal(await time(page,'Понедельник начало 1').inputValue(),'10:15');
  state.failSave=409;await save(page).click();await form(page).getByRole('alert').filter({hasText:'Mock 409'}).waitFor();assert.equal(await time(page,'Понедельник начало 1').inputValue(),'10:15');
  await page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await time(page,'Понедельник начало 1').inputValue(),'10:15');
  state.failSave=0;state.normalize=true;await save(page).click();await form(page).getByText('Расписание сохранено',{exact:true}).waitFor();assert.equal(await time(page,'Понедельник начало 1').inputValue(),'10:00');assert.equal(state.writes.length,3);assert.deepEqual(state.writes[0].body,state.writes[2].body);
  await page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await page.waitForURL(app.origin+'/account');assert.equal(await page.getByRole('dialog').count(),0);await context.close();
  const z=await open();await ready(z.page);await time(z.page,'Понедельник начало 1').fill('10:15');await z.page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await z.page.getByRole('button',{name:'Уйти без сохранения'}).click();await z.page.waitForURL(app.origin+'/account');assert.equal(z.state.writes.length,0);await z.context.close();
 });
 await check('geography wiring pending refetch preserves dirty local hours',async()=>{
  const {page,state,context}=await open({holdGeo:true});await ready(page);await time(page,'Понедельник начало 1').fill('10:15');
  await page.getByLabel('Поиск города',{exact:true}).fill('Пермь');await page.getByRole('button',{name:'Найти город',exact:true}).click();await page.getByRole('button',{name:'Пермь — Пермский край',exact:true}).click();
  await page.getByLabel('Поиск адреса',{exact:true}).fill('Ленина');await page.getByRole('button',{name:'Найти адрес',exact:true}).click();await page.getByRole('button',{name:'Сохранить адрес: Москва, Тверская, 1',exact:true}).click();
  await waitForValue(()=>state.geographyWrites.length===1);assert.equal(await save(page).isDisabled(),true);state.holdGeo=false;state.releaseGeo();
  await form(page).getByText('Все часы — по времени локации: Asia/Yekaterinburg',{exact:true}).waitFor();
  assert.ok(state.getCount>=2);assert.equal(await time(page,'Понедельник начало 1').inputValue(),'10:15');assert.equal(await time(page,'Понедельник начало 2').inputValue(),'14:00');
  await page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await page.getByRole('dialog').waitFor();await page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(state.writes.length,0);await context.close();
 });
 await check('screenshot and final counters',async()=>{
  const {page,context}=await open();await ready(page);await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K13b-room-schedule.png',fullPage:true});await context.close();
  assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);
 });
 console.log(JSON.stringify({passed:results.length,unexpected,jsErrors,realWrites:0}));
 await appendFile('memory/verification/0063-K13b-room-schedule.md','\n## Browser results\n\nPASS '+results.length+' checks:\n'+results.map(x=>'- '+x).join('\n')+'\n\nreal writes 0; unexpected requests 0; JS errors 0. Mocked API only. Screenshot: .cache/plan0063/K13b-room-schedule.png. This is UI evidence, not server timezone/CAS/concurrency/booking proof.\n');
} catch(error){
 await appendFile('memory/verification/0063-K13b-room-schedule.md','\nBrowser attempt failed after '+results.length+' checks: '+String(error)+'\n');
 throw error;
} finally {
 await appendFile('memory/verification/0063-K13b-room-schedule.md','\nAttempt results (including failures):\n'+results.map(x=>'- PASS: '+x).join('\n')+'\nUnexpected: '+JSON.stringify(unexpected)+'; JS errors: '+JSON.stringify(jsErrors)+'; real writes: 0.\n');
 for(const context of contexts)await context.close();
 if(browser)await browser.close();
 await Promise.all([app,sb].map(x=>new Promise(done=>x.server.close(done))));
}

NODE
SH'
```

Shell preparation attempt 1 failed before SSH: shell quoting Syntax error; no browser or project command executed. Corrected by quoting the entire remote command uniformly. No product change.

## Executed corrected full command

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''SH'\''
node --input-type=module <<'\''NODE'\''
import assert from '\''node:assert/strict'\'';
import { createServer } from '\''node:http'\'';
import { readFile, appendFile, mkdir } from '\''node:fs/promises'\'';
import { resolve, extname } from '\''node:path'\'';
import { chromium } from '\''playwright'\'';
import * as C from '\''./packages/contracts/dist/index.js'\'';

const previous = await readFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''utf8'\'');
const passedEarlier=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const results = [], unexpected = [], jsErrors = [], contexts = [];
let browser;
const mime = {'\''.html'\'':'\''text/html'\'','\''.js'\'':'\''text/javascript'\'','\''.css'\'':'\''text/css'\'','\''.json'\'':'\''application/json'\'','\''.svg'\'':'\''image/svg+xml'\'','\''.png'\'':'\''image/png'\'','\''.woff2'\'':'\''font/woff2'\'','\''.ico'\'':'\''image/x-icon'\''};
async function serve(directory, fallback) {
  const root = resolve(directory);
  const server = createServer(async (req,res) => {
    const pathname = new URL(req.url,'\''http://localhost'\'').pathname;
    let path = resolve(root, '\''.'\'' + (pathname === '\''/'\'' ? '\''/index.html'\'' : pathname));
    if (!path.startsWith(root + '\''/'\'')) { res.writeHead(403).end(); return; }
    try { const body=await readFile(path); res.writeHead(200,{'\''content-type'\'':mime[extname(path)]??'\''application/octet-stream'\''}).end(body); }
    catch { if(fallback && !extname(pathname)) res.writeHead(200,{'\''content-type'\'':'\''text/html'\''}).end(await readFile(root+'\''/index.html'\'')); else res.writeHead(404).end(); }
  });
  await new Promise(done=>server.listen(0,'\''127.0.0.1'\'',done));
  return {server, origin:'\''http://127.0.0.1:'\''+server.address().port};
}
const app=await serve('\''apps/web/dist'\'',true), sb=await serve('\''apps/web/dist/storybook'\'',false);
const room='\''00000000-0000-4000-8000-000000000001'\'', location='\''00000000-0000-4000-8000-000000000002'\'';
const endpoint='\''/api/v1/rooms/'\''+room+'\''/schedule'\'';
const geography=C.LocationGeographyResponse.parse({
 city:{providerPlaceId:'\''city'\'',name:'\''Москва'\'',region:'\''Москва'\'',countryCode:'\''ru'\'',timezone:'\''Europe/Moscow'\''},
 address:{providerPlaceId:'\''address'\'',formatted:'\''Москва, Тверская, 1'\'',originalPoint:{latitude:55.7,longitude:37.6}},point:{latitude:55.7,longitude:37.6}
});
const newGeo=C.LocationGeographyResponse.parse({...geography,city:{...geography.city,name:'\''Пермь'\'',region:'\''Пермский край'\'',timezone:'\''Asia/Yekaterinburg'\''}});
const initial=C.RoomScheduleResponse.parse({roomId:room,roomName:'\''Массажный кабинет'\'',locationId:location,locationName:'\''Локация'\'',geography,
 schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],
 exceptions:[{date:'\''2026-11-20'\'',intervals:[]},{date:'\''2026-11-21'\'',intervals:[{startMinute:720,endMinute:960}]}]}});
function apiError(message){return C.ApiError.parse({error:{code:'\''TEST_ERROR'\'',message}});}
async function response(route,data,status=200){await route.fulfill({status,contentType:'\''application/json'\'',body:JSON.stringify(data)});}
async function makePage(mode={}, origin=app.origin) {
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'\''block'\''}); contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(10000);page.on('\''pageerror'\'',e=>jsErrors.push(e.message));
 const state={data:structuredClone(initial),writes:[],geographyWrites:[],getCount:0,...mode};
 await context.route('\''**/*'\'',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),path=url.pathname;
  if(url.origin!==origin){unexpected.push(method+'\'' '\''+req.url());await route.abort();return;}
  if(!path.startsWith('\''/api/'\'')){await route.continue();return;}
  if(path==='\''/api/v1/auth/sessions/current'\''&&method==='\''GET'\''){await response(route,C.AccountResponse.parse({id:'\''00000000-0000-4000-8000-000000000003'\'',email:'\''probe@example.test'\'',type:state.role??'\''owner'\'',status:'\''active'\''}));return;}
  if(path===endpoint&&method==='\''GET'\''){
    state.getCount++;
    if(state.holdGet) await new Promise(done=>state.releaseGet=done);
    if(state.errorGet){await response(route,apiError('\''Расписание временно недоступно'\''),503);return;}
    await response(route,C.RoomScheduleResponse.parse(state.data));return;
  }
  if(path===endpoint&&method==='\''PUT'\''){
    const body=C.RoomScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['\''exceptions'\'','\''weekly'\'']);
    state.writes.push({method,url:req.url(),body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);
    if(state.failSave){await response(route,apiError(state.failSave===409?'\''Mock 409: расписание не сохранено'\'':'\''Проверьте расписание на сервере'\''),state.failSave);return;}
    state.data=C.RoomScheduleResponse.parse({...state.data,schedule:body});
    if(state.normalize)state.data.schedule.weekly[0].intervals[0].startMinute=600;
    await response(route,state.data);return;
  }
  if(path==='\''/api/v1/geography/cities/search'\''&&method==='\''POST'\''){
    assert.deepEqual(C.SearchCitiesRequest.parse(req.postDataJSON()),{query:'\''Пермь'\''});
    await response(route,C.CityListResponse.parse({items:[{city:newGeo.city,selectionToken:'\''city-token'\''}]}));return;
  }
  if(path==='\''/api/v1/geography/addresses/search'\''&&method==='\''POST'\''){
    assert.deepEqual(C.SearchAddressesRequest.parse(req.postDataJSON()),{query:'\''Ленина'\'',cityToken:'\''city-token'\''});
    await response(route,C.AddressListResponse.parse({items:[{city:newGeo.city,address:newGeo.address,selectionToken:'\''address-token'\''}]}));return;
  }
  if(path==='\''/api/v1/locations/'\''+location+'\''/geography'\''&&method==='\''PUT'\''){
    assert.deepEqual(C.UpdateLocationGeographyRequest.parse(req.postDataJSON()),{selectionToken:'\''address-token'\''});
    state.geographyWrites.push(req.postDataJSON());state.data={...state.data,geography:newGeo};
    if(state.holdGeo)await new Promise(done=>state.releaseGeo=done);
    await response(route,newGeo);return;
  }
  unexpected.push(method+'\'' '\''+req.url());await route.abort();
 });
 return {page,state,context};
}
const form=p=>p.getByRole('\''form'\'',{name:'\''Расписание комнаты'\''});
const save=p=>form(p).getByRole('\''button'\'',{name:'\''Сохранить расписание'\'',exact:true});
const time=(p,label)=>form(p).getByLabel(label,{exact:true});
async function open(mode={}) {const x=await makePage(mode);await x.page.goto(app.origin+'\''/rooms/'\''+room+'\''/schedule'\'');return x;}
async function ready(p){await time(p,'\''Понедельник начало 1'\'').waitFor();}
async function waitForValue(fn){for(let i=0;i<150;i++){if(fn())return;await new Promise(done=>setTimeout(done,20));}assert.fail('\''condition not reached'\'');}
async function check(name,fn){if(passedEarlier.has(name)){console.log('\''SKIP previously PASS '\''+name);return;}await fn();results.push(name);console.log('\''PASS '\''+name);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 browser=await chromium.launch({headless:true});
 const index=JSON.parse(await readFile('\''apps/web/dist/storybook/index.json'\'','\''utf8'\''));
 const stories=Object.values(index.entries).filter(e=>e.type==='\''story'\''&&e.title==='\''TakeRoom/RoomSchedule'\'');assert.equal(stories.length,6);
 for(const story of stories)for(const width of [1440,390])await check('\''story '\''+story.name+'\'' '\''+width,async()=>{
  const {page,context}=await makePage({},sb.origin);await page.setViewportSize({width,height:1000});
  await page.goto(sb.origin+'\''/iframe.html?id='\''+story.id+'\''&viewMode=story'\'');
  const root=page.locator('\''#storybook-root'\'');await form(page).waitFor();assert.equal(await form(page).getByRole('\''group'\'',{name:'\''Понедельник'\'',exact:true}).count(),1);
  await noOverflow(page);
  if(['\''Pending'\'','\''Missing Geography'\''].includes(story.name)){
   assert.equal(await save(page).isDisabled(),true);
   assert.equal(await form(page).locator('\''input:enabled,button:enabled'\'').count(),0);
  }
  if(story.name==='\''Filled'\''){assert.equal(await time(page,'\''Понедельник начало 2'\'').inputValue(),'\''14:00'\'');await time(page,'\''Понедельник начало 1'\'').focus();await page.keyboard.press('\''Tab'\'');assert.equal(await time(page,'\''Понедельник конец 1'\'').evaluate(e=>e===document.activeElement),true);}
  if(story.name==='\''Empty'\'')assert.equal(await form(page).getByText('\''Закрыто'\'',{exact:true}).count(),7);
  if(story.name==='\''Midnight'\'')assert.equal(await time(page,'\''Понедельник конец 1'\'').inputValue(),'\''00:00'\'');
  if(story.name==='\''Save Failure'\''){await save(page).click();await root.getByRole('\''alert'\'').waitFor();}
  await context.close();
 });
 await check('\''roles owner/admin and narrow layout'\'',async()=>{
  for(const role of ['\''owner'\'','\''admin'\'']){
   const {page,context}=await open({role});await ready(page);
   assert.equal(await page.locator('\''main'\'').count(),1);
   for(const width of [1440,390]){await page.setViewportSize({width,height:1000});await noOverflow(page);}
   assert.equal(await page.getByRole('\''link'\'',{name:'\''Комнаты локации'\'',exact:true}).getAttribute('\''href'\''),'\''/locations/'\''+location+'\''/schedules'\'');
   assert.equal(await page.getByRole('\''link'\'',{name:'\''Условия аренды'\'',exact:true}).getAttribute('\''href'\''),'\''/rooms/'\''+room+'\''/rental-terms'\'');
   await context.close();
  }
  const {page,state,context}=await open({role:'\''practitioner'\''});await page.getByRole('\''heading'\'',{name:'\''Доступ запрещён'\''}).waitFor();assert.equal(state.getCount,0);assert.equal(state.writes.length,0);await context.close();
 });
 await check('\''loading and GET error retry'\'',async()=>{
  const x=await open({holdGet:true});await x.page.getByText('\''Загрузка расписания…'\'',{exact:true}).waitFor();x.state.holdGet=false;x.state.releaseGet();await ready(x.page);await x.context.close();
  const y=await open({errorGet:true});await y.page.getByRole('\''heading'\'',{name:'\''Расписание недоступно'\''}).waitFor();y.state.errorGet=false;await y.page.getByRole('\''button'\'',{name:'\''Повторить'\'',exact:true}).click();await ready(y.page);await y.context.close();
 });
 await check('\''missing geography disables schedule'\'',async()=>{
  const x=await open({data:{...initial,geography:null}});await ready(x.page);assert.equal(await form(x.page).locator('\''input:enabled,button:enabled'\'').count(),0);assert.equal(x.state.writes.length,0);await x.context.close();
 });
 await check('\''multiintervals exceptions midnight exact PUT and success guard'\'',async()=>{
  const {page,state,context}=await open({holdSave:true});await ready(page);
  await time(page,'\''Понедельник конец 2'\'').fill('\''00:00'\'');
  const monday=form(page).getByRole('\''group'\'',{name:'\''Понедельник'\'',exact:true});
  await monday.getByRole('\''button'\'',{name:'\''Добавить интервал'\'',exact:true}).click();assert.equal(await time(page,'\''Понедельник начало 3'\'').inputValue(),'\''09:00'\'');
  await monday.getByRole('\''button'\'',{name:'\''Удалить интервал 3'\'',exact:true}).click();
  const tuesday=form(page).getByRole('\''group'\'',{name:'\''Вторник'\'',exact:true});await tuesday.getByRole('\''button'\'',{name:'\''Удалить интервал 1'\'',exact:true}).click();await tuesday.getByText('\''Закрыто'\'',{exact:true}).waitFor();
  await form(page).getByRole('\''button'\'',{name:'\''Добавить исключение'\'',exact:true}).click();
  const exception=form(page).getByRole('\''group'\'',{name:'\''Исключение даты'\'',exact:true}).last();
  await exception.getByLabel('\''Дата'\'',{exact:true}).fill('\''2026-12-01'\'');
  await exception.getByRole('\''button'\'',{name:'\''Добавить интервал'\'',exact:true}).click();
  await time(page,'\''Исключение 2026-12-01 начало 1'\'').fill('\''11:00'\'');
  await exception.getByRole('\''button'\'',{name:'\''Удалить интервал 1'\'',exact:true}).click();
  await exception.getByRole('\''button'\'',{name:'\''Вернуть часы недели'\'',exact:true}).click();
  await save(page).click();await waitForValue(()=>state.writes.length===1);
  assert.equal(await form(page).locator('\''input:enabled,button:enabled'\'').count(),0);
  assert.equal(await page.getByRole('\''button'\'',{name:'\''Найти город'\'',exact:true}).isDisabled(),true);
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1440}]:[]})),exceptions:initial.schedule.exceptions};
  assert.deepEqual(state.writes,[{method:'\''PUT'\'',url:app.origin+endpoint,body:expected}]);
  state.holdSave=false;state.releaseSave();await form(page).getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.waitForURL(app.origin+'\''/account'\'');assert.equal(await page.getByRole('\''dialog'\'').count(),0);await context.close();
 });
 await check('\''native validation linked errors no writes'\'',async()=>{
  const {page,state,context}=await open();await ready(page);await time(page,'\''Понедельник начало 1'\'').fill('\''09:10'\'');await save(page).click();
  const start=time(page,'\''Понедельник начало 1'\'');assert.equal(await start.getAttribute('\''aria-invalid'\''),'\''true'\'');
  const id=await start.getAttribute('\''aria-describedby'\'');assert.ok(id);assert.ok(await page.locator('\''[id="'\''+id+'\''"]'\'').textContent());
  await start.fill('\'''\'');await save(page).click();assert.equal(await start.getAttribute('\''aria-invalid'\''),'\''true'\'');await start.fill('\''09:00'\'');
  await form(page).getByRole('\''button'\'',{name:'\''Добавить исключение'\'',exact:true}).click();await save(page).click();
  assert.equal(await form(page).getByLabel('\''Дата'\'',{exact:true}).last().getAttribute('\''aria-invalid'\''),'\''true'\'');assert.equal(state.writes.length,0);await context.close();
 });
 await check('\''server validation 409 draft retry normalization and SPA guard'\'',async()=>{
  const {page,state,context}=await open({failSave:400});await ready(page);await time(page,'\''Понедельник начало 1'\'').fill('\''10:15'\'');
  await save(page).click();await form(page).getByRole('\''alert'\'').filter({hasText:'\''Проверьте расписание на сервере'\''}).waitFor();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');
  state.failSave=409;await save(page).click();await form(page).getByRole('\''alert'\'').filter({hasText:'\''Mock 409'\''}).waitFor();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.getByRole('\''dialog'\'').waitFor();await page.getByRole('\''button'\'',{name:'\''Остаться и продолжить'\''}).click();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');
  state.failSave=0;state.normalize=true;await save(page).click();await form(page).getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:00'\'');assert.equal(state.writes.length,3);assert.deepEqual(state.writes[0].body,state.writes[2].body);
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.waitForURL(app.origin+'\''/account'\'');assert.equal(await page.getByRole('\''dialog'\'').count(),0);await context.close();
  const z=await open();await ready(z.page);await time(z.page,'\''Понедельник начало 1'\'').fill('\''10:15'\'');await z.page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await z.page.getByRole('\''button'\'',{name:'\''Уйти без сохранения'\''}).click();await z.page.waitForURL(app.origin+'\''/account'\'');assert.equal(z.state.writes.length,0);await z.context.close();
 });
 await check('\''geography wiring pending refetch preserves dirty local hours'\'',async()=>{
  const {page,state,context}=await open({holdGeo:true});await ready(page);await time(page,'\''Понедельник начало 1'\'').fill('\''10:15'\'');
  await page.getByLabel('\''Поиск города'\'',{exact:true}).fill('\''Пермь'\'');await page.getByRole('\''button'\'',{name:'\''Найти город'\'',exact:true}).click();await page.getByRole('\''button'\'',{name:'\''Пермь — Пермский край'\'',exact:true}).click();
  await page.getByLabel('\''Поиск адреса'\'',{exact:true}).fill('\''Ленина'\'');await page.getByRole('\''button'\'',{name:'\''Найти адрес'\'',exact:true}).click();await page.getByRole('\''button'\'',{name:'\''Сохранить адрес: Москва, Тверская, 1'\'',exact:true}).click();
  await waitForValue(()=>state.geographyWrites.length===1);assert.equal(await save(page).isDisabled(),true);state.holdGeo=false;state.releaseGeo();
  await form(page).getByText('\''Все часы — по времени локации: Asia/Yekaterinburg'\'',{exact:true}).waitFor();
  assert.ok(state.getCount>=2);assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');assert.equal(await time(page,'\''Понедельник начало 2'\'').inputValue(),'\''14:00'\'');
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.getByRole('\''dialog'\'').waitFor();await page.getByRole('\''button'\'',{name:'\''Остаться и продолжить'\''}).click();assert.equal(state.writes.length,0);await context.close();
 });
 await check('\''screenshot and final counters'\'',async()=>{
  const {page,context}=await open();await ready(page);await mkdir('\''.cache/plan0063'\'',{recursive:true});await page.screenshot({path:'\''.cache/plan0063/K13b-room-schedule.png'\'',fullPage:true});await context.close();
  assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);
 });
 console.log(JSON.stringify({passed:results.length,unexpected,jsErrors,realWrites:0}));
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\n## Browser results\n\nPASS '\''+results.length+'\'' checks:\n'\''+results.map(x=>'\''- '\''+x).join('\''\n'\'')+'\''\n\nreal writes 0; unexpected requests 0; JS errors 0. Mocked API only. Screenshot: .cache/plan0063/K13b-room-schedule.png. This is UI evidence, not server timezone/CAS/concurrency/booking proof.\n'\'');
} catch(error){
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\nBrowser attempt failed after '\''+results.length+'\'' checks: '\''+String(error)+'\''\n'\'');
 throw error;
} finally {
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\nAttempt results (including failures):\n'\''+results.map(x=>'\''- PASS: '\''+x).join('\''\n'\'')+'\''\nUnexpected: '\''+JSON.stringify(unexpected)+'\''; JS errors: '\''+JSON.stringify(jsErrors)+'\''; real writes: 0.\n'\'');
 for(const context of contexts)await context.close();
 if(browser)await browser.close();
 await Promise.all([app,sb].map(x=>new Promise(done=>x.server.close(done))));
}

NODE
SH'
```

Browser attempt failed after 0 checks: AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

false !== true


Attempt results (including failures):

Unexpected: []; JS errors: []; real writes: 0.

Browser attempt1 harness failed: native type=time Tab traverses clock segments; corrected to bounded 6 Tabs until next field focus. Zero product changes. Previous PASS checks skipped on retry.

## Browser attempt2 exact command

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''SH'\''
node --input-type=module <<'\''NODE'\''
import assert from '\''node:assert/strict'\'';
import { createServer } from '\''node:http'\'';
import { readFile, appendFile, mkdir } from '\''node:fs/promises'\'';
import { resolve, extname } from '\''node:path'\'';
import { chromium } from '\''playwright'\'';
import * as C from '\''./packages/contracts/dist/index.js'\'';

const previous = await readFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''utf8'\'');
const passedEarlier=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const results = [], unexpected = [], jsErrors = [], contexts = [];
let browser;
const mime = {'\''.html'\'':'\''text/html'\'','\''.js'\'':'\''text/javascript'\'','\''.css'\'':'\''text/css'\'','\''.json'\'':'\''application/json'\'','\''.svg'\'':'\''image/svg+xml'\'','\''.png'\'':'\''image/png'\'','\''.woff2'\'':'\''font/woff2'\'','\''.ico'\'':'\''image/x-icon'\''};
async function serve(directory, fallback) {
  const root = resolve(directory);
  const server = createServer(async (req,res) => {
    const pathname = new URL(req.url,'\''http://localhost'\'').pathname;
    let path = resolve(root, '\''.'\'' + (pathname === '\''/'\'' ? '\''/index.html'\'' : pathname));
    if (!path.startsWith(root + '\''/'\'')) { res.writeHead(403).end(); return; }
    try { const body=await readFile(path); res.writeHead(200,{'\''content-type'\'':mime[extname(path)]??'\''application/octet-stream'\''}).end(body); }
    catch { if(fallback && !extname(pathname)) res.writeHead(200,{'\''content-type'\'':'\''text/html'\''}).end(await readFile(root+'\''/index.html'\'')); else res.writeHead(404).end(); }
  });
  await new Promise(done=>server.listen(0,'\''127.0.0.1'\'',done));
  return {server, origin:'\''http://127.0.0.1:'\''+server.address().port};
}
const app=await serve('\''apps/web/dist'\'',true), sb=await serve('\''apps/web/dist/storybook'\'',false);
const room='\''00000000-0000-4000-8000-000000000001'\'', location='\''00000000-0000-4000-8000-000000000002'\'';
const endpoint='\''/api/v1/rooms/'\''+room+'\''/schedule'\'';
const geography=C.LocationGeographyResponse.parse({
 city:{providerPlaceId:'\''city'\'',name:'\''Москва'\'',region:'\''Москва'\'',countryCode:'\''ru'\'',timezone:'\''Europe/Moscow'\''},
 address:{providerPlaceId:'\''address'\'',formatted:'\''Москва, Тверская, 1'\'',originalPoint:{latitude:55.7,longitude:37.6}},point:{latitude:55.7,longitude:37.6}
});
const newGeo=C.LocationGeographyResponse.parse({...geography,city:{...geography.city,name:'\''Пермь'\'',region:'\''Пермский край'\'',timezone:'\''Asia/Yekaterinburg'\''}});
const initial=C.RoomScheduleResponse.parse({roomId:room,roomName:'\''Массажный кабинет'\'',locationId:location,locationName:'\''Локация'\'',geography,
 schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],
 exceptions:[{date:'\''2026-11-20'\'',intervals:[]},{date:'\''2026-11-21'\'',intervals:[{startMinute:720,endMinute:960}]}]}});
function apiError(message){return C.ApiError.parse({error:{code:'\''TEST_ERROR'\'',message}});}
async function response(route,data,status=200){await route.fulfill({status,contentType:'\''application/json'\'',body:JSON.stringify(data)});}
async function makePage(mode={}, origin=app.origin) {
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'\''block'\''}); contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(10000);page.on('\''pageerror'\'',e=>jsErrors.push(e.message));
 const state={data:structuredClone(initial),writes:[],geographyWrites:[],getCount:0,...mode};
 await context.route('\''**/*'\'',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),path=url.pathname;
  if(url.origin!==origin){unexpected.push(method+'\'' '\''+req.url());await route.abort();return;}
  if(!path.startsWith('\''/api/'\'')){await route.continue();return;}
  if(path==='\''/api/v1/auth/sessions/current'\''&&method==='\''GET'\''){await response(route,C.AccountResponse.parse({id:'\''00000000-0000-4000-8000-000000000003'\'',email:'\''probe@example.test'\'',type:state.role??'\''owner'\'',status:'\''active'\''}));return;}
  if(path===endpoint&&method==='\''GET'\''){
    state.getCount++;
    if(state.holdGet) await new Promise(done=>state.releaseGet=done);
    if(state.errorGet){await response(route,apiError('\''Расписание временно недоступно'\''),503);return;}
    await response(route,C.RoomScheduleResponse.parse(state.data));return;
  }
  if(path===endpoint&&method==='\''PUT'\''){
    const body=C.RoomScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['\''exceptions'\'','\''weekly'\'']);
    state.writes.push({method,url:req.url(),body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);
    if(state.failSave){await response(route,apiError(state.failSave===409?'\''Mock 409: расписание не сохранено'\'':'\''Проверьте расписание на сервере'\''),state.failSave);return;}
    state.data=C.RoomScheduleResponse.parse({...state.data,schedule:body});
    if(state.normalize)state.data.schedule.weekly[0].intervals[0].startMinute=600;
    await response(route,state.data);return;
  }
  if(path==='\''/api/v1/geography/cities/search'\''&&method==='\''POST'\''){
    assert.deepEqual(C.SearchCitiesRequest.parse(req.postDataJSON()),{query:'\''Пермь'\''});
    await response(route,C.CityListResponse.parse({items:[{city:newGeo.city,selectionToken:'\''city-token'\''}]}));return;
  }
  if(path==='\''/api/v1/geography/addresses/search'\''&&method==='\''POST'\''){
    assert.deepEqual(C.SearchAddressesRequest.parse(req.postDataJSON()),{query:'\''Ленина'\'',cityToken:'\''city-token'\''});
    await response(route,C.AddressListResponse.parse({items:[{city:newGeo.city,address:newGeo.address,selectionToken:'\''address-token'\''}]}));return;
  }
  if(path==='\''/api/v1/locations/'\''+location+'\''/geography'\''&&method==='\''PUT'\''){
    assert.deepEqual(C.UpdateLocationGeographyRequest.parse(req.postDataJSON()),{selectionToken:'\''address-token'\''});
    state.geographyWrites.push(req.postDataJSON());state.data={...state.data,geography:newGeo};
    if(state.holdGeo)await new Promise(done=>state.releaseGeo=done);
    await response(route,newGeo);return;
  }
  unexpected.push(method+'\'' '\''+req.url());await route.abort();
 });
 return {page,state,context};
}
const form=p=>p.getByRole('\''form'\'',{name:'\''Расписание комнаты'\''});
const save=p=>form(p).getByRole('\''button'\'',{name:'\''Сохранить расписание'\'',exact:true});
const time=(p,label)=>form(p).getByLabel(label,{exact:true});
async function open(mode={}) {const x=await makePage(mode);await x.page.goto(app.origin+'\''/rooms/'\''+room+'\''/schedule'\'');return x;}
async function ready(p){await time(p,'\''Понедельник начало 1'\'').waitFor();}
async function waitForValue(fn){for(let i=0;i<150;i++){if(fn())return;await new Promise(done=>setTimeout(done,20));}assert.fail('\''condition not reached'\'');}
async function check(name,fn){if(passedEarlier.has(name)){console.log('\''SKIP previously PASS '\''+name);return;}await fn();results.push(name);console.log('\''PASS '\''+name);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 browser=await chromium.launch({headless:true});
 const index=JSON.parse(await readFile('\''apps/web/dist/storybook/index.json'\'','\''utf8'\''));
 const stories=Object.values(index.entries).filter(e=>e.type==='\''story'\''&&e.title==='\''TakeRoom/RoomSchedule'\'');assert.equal(stories.length,6);
 for(const story of stories)for(const width of [1440,390])await check('\''story '\''+story.name+'\'' '\''+width,async()=>{
  const {page,context}=await makePage({},sb.origin);await page.setViewportSize({width,height:1000});
  await page.goto(sb.origin+'\''/iframe.html?id='\''+story.id+'\''&viewMode=story'\'');
  const root=page.locator('\''#storybook-root'\'');await form(page).waitFor();assert.equal(await form(page).getByRole('\''group'\'',{name:'\''Понедельник'\'',exact:true}).count(),1);
  await noOverflow(page);
  if(['\''Pending'\'','\''Missing Geography'\''].includes(story.name)){
   assert.equal(await save(page).isDisabled(),true);
   assert.equal(await form(page).locator('\''input:enabled,button:enabled'\'').count(),0);
  }
  if(story.name==='\''Filled'\''){assert.equal(await time(page,'\''Понедельник начало 2'\'').inputValue(),'\''14:00'\'');await time(page,'\''Понедельник начало 1'\'').focus();for(let tab=0;tab<6 && !await time(page,'\''Понедельник конец 1'\'').evaluate(e=>e===document.activeElement);tab++)await page.keyboard.press('\''Tab'\'');assert.equal(await time(page,'\''Понедельник конец 1'\'').evaluate(e=>e===document.activeElement),true);}
  if(story.name==='\''Empty'\'')assert.equal(await form(page).getByText('\''Закрыто'\'',{exact:true}).count(),7);
  if(story.name==='\''Midnight'\'')assert.equal(await time(page,'\''Понедельник конец 1'\'').inputValue(),'\''00:00'\'');
  if(story.name==='\''Save Failure'\''){await save(page).click();await root.getByRole('\''alert'\'').waitFor();}
  await context.close();
 });
 await check('\''roles owner/admin and narrow layout'\'',async()=>{
  for(const role of ['\''owner'\'','\''admin'\'']){
   const {page,context}=await open({role});await ready(page);
   assert.equal(await page.locator('\''main'\'').count(),1);
   for(const width of [1440,390]){await page.setViewportSize({width,height:1000});await noOverflow(page);}
   assert.equal(await page.getByRole('\''link'\'',{name:'\''Комнаты локации'\'',exact:true}).getAttribute('\''href'\''),'\''/locations/'\''+location+'\''/schedules'\'');
   assert.equal(await page.getByRole('\''link'\'',{name:'\''Условия аренды'\'',exact:true}).getAttribute('\''href'\''),'\''/rooms/'\''+room+'\''/rental-terms'\'');
   await context.close();
  }
  const {page,state,context}=await open({role:'\''practitioner'\''});await page.getByRole('\''heading'\'',{name:'\''Доступ запрещён'\''}).waitFor();assert.equal(state.getCount,0);assert.equal(state.writes.length,0);await context.close();
 });
 await check('\''loading and GET error retry'\'',async()=>{
  const x=await open({holdGet:true});await x.page.getByText('\''Загрузка расписания…'\'',{exact:true}).waitFor();x.state.holdGet=false;x.state.releaseGet();await ready(x.page);await x.context.close();
  const y=await open({errorGet:true});await y.page.getByRole('\''heading'\'',{name:'\''Расписание недоступно'\''}).waitFor();y.state.errorGet=false;await y.page.getByRole('\''button'\'',{name:'\''Повторить'\'',exact:true}).click();await ready(y.page);await y.context.close();
 });
 await check('\''missing geography disables schedule'\'',async()=>{
  const x=await open({data:{...initial,geography:null}});await ready(x.page);assert.equal(await form(x.page).locator('\''input:enabled,button:enabled'\'').count(),0);assert.equal(x.state.writes.length,0);await x.context.close();
 });
 await check('\''multiintervals exceptions midnight exact PUT and success guard'\'',async()=>{
  const {page,state,context}=await open({holdSave:true});await ready(page);
  await time(page,'\''Понедельник конец 2'\'').fill('\''00:00'\'');
  const monday=form(page).getByRole('\''group'\'',{name:'\''Понедельник'\'',exact:true});
  await monday.getByRole('\''button'\'',{name:'\''Добавить интервал'\'',exact:true}).click();assert.equal(await time(page,'\''Понедельник начало 3'\'').inputValue(),'\''09:00'\'');
  await monday.getByRole('\''button'\'',{name:'\''Удалить интервал 3'\'',exact:true}).click();
  const tuesday=form(page).getByRole('\''group'\'',{name:'\''Вторник'\'',exact:true});await tuesday.getByRole('\''button'\'',{name:'\''Удалить интервал 1'\'',exact:true}).click();await tuesday.getByText('\''Закрыто'\'',{exact:true}).waitFor();
  await form(page).getByRole('\''button'\'',{name:'\''Добавить исключение'\'',exact:true}).click();
  const exception=form(page).getByRole('\''group'\'',{name:'\''Исключение даты'\'',exact:true}).last();
  await exception.getByLabel('\''Дата'\'',{exact:true}).fill('\''2026-12-01'\'');
  await exception.getByRole('\''button'\'',{name:'\''Добавить интервал'\'',exact:true}).click();
  await time(page,'\''Исключение 2026-12-01 начало 1'\'').fill('\''11:00'\'');
  await exception.getByRole('\''button'\'',{name:'\''Удалить интервал 1'\'',exact:true}).click();
  await exception.getByRole('\''button'\'',{name:'\''Вернуть часы недели'\'',exact:true}).click();
  await save(page).click();await waitForValue(()=>state.writes.length===1);
  assert.equal(await form(page).locator('\''input:enabled,button:enabled'\'').count(),0);
  assert.equal(await page.getByRole('\''button'\'',{name:'\''Найти город'\'',exact:true}).isDisabled(),true);
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1440}]:[]})),exceptions:initial.schedule.exceptions};
  assert.deepEqual(state.writes,[{method:'\''PUT'\'',url:app.origin+endpoint,body:expected}]);
  state.holdSave=false;state.releaseSave();await form(page).getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.waitForURL(app.origin+'\''/account'\'');assert.equal(await page.getByRole('\''dialog'\'').count(),0);await context.close();
 });
 await check('\''native validation linked errors no writes'\'',async()=>{
  const {page,state,context}=await open();await ready(page);await time(page,'\''Понедельник начало 1'\'').fill('\''09:10'\'');await save(page).click();
  const start=time(page,'\''Понедельник начало 1'\'');assert.equal(await start.getAttribute('\''aria-invalid'\''),'\''true'\'');
  const id=await start.getAttribute('\''aria-describedby'\'');assert.ok(id);assert.ok(await page.locator('\''[id="'\''+id+'\''"]'\'').textContent());
  await start.fill('\'''\'');await save(page).click();assert.equal(await start.getAttribute('\''aria-invalid'\''),'\''true'\'');await start.fill('\''09:00'\'');
  await form(page).getByRole('\''button'\'',{name:'\''Добавить исключение'\'',exact:true}).click();await save(page).click();
  assert.equal(await form(page).getByLabel('\''Дата'\'',{exact:true}).last().getAttribute('\''aria-invalid'\''),'\''true'\'');assert.equal(state.writes.length,0);await context.close();
 });
 await check('\''server validation 409 draft retry normalization and SPA guard'\'',async()=>{
  const {page,state,context}=await open({failSave:400});await ready(page);await time(page,'\''Понедельник начало 1'\'').fill('\''10:15'\'');
  await save(page).click();await form(page).getByRole('\''alert'\'').filter({hasText:'\''Проверьте расписание на сервере'\''}).waitFor();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');
  state.failSave=409;await save(page).click();await form(page).getByRole('\''alert'\'').filter({hasText:'\''Mock 409'\''}).waitFor();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.getByRole('\''dialog'\'').waitFor();await page.getByRole('\''button'\'',{name:'\''Остаться и продолжить'\''}).click();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');
  state.failSave=0;state.normalize=true;await save(page).click();await form(page).getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:00'\'');assert.equal(state.writes.length,3);assert.deepEqual(state.writes[0].body,state.writes[2].body);
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.waitForURL(app.origin+'\''/account'\'');assert.equal(await page.getByRole('\''dialog'\'').count(),0);await context.close();
  const z=await open();await ready(z.page);await time(z.page,'\''Понедельник начало 1'\'').fill('\''10:15'\'');await z.page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await z.page.getByRole('\''button'\'',{name:'\''Уйти без сохранения'\''}).click();await z.page.waitForURL(app.origin+'\''/account'\'');assert.equal(z.state.writes.length,0);await z.context.close();
 });
 await check('\''geography wiring pending refetch preserves dirty local hours'\'',async()=>{
  const {page,state,context}=await open({holdGeo:true});await ready(page);await time(page,'\''Понедельник начало 1'\'').fill('\''10:15'\'');
  await page.getByLabel('\''Поиск города'\'',{exact:true}).fill('\''Пермь'\'');await page.getByRole('\''button'\'',{name:'\''Найти город'\'',exact:true}).click();await page.getByRole('\''button'\'',{name:'\''Пермь — Пермский край'\'',exact:true}).click();
  await page.getByLabel('\''Поиск адреса'\'',{exact:true}).fill('\''Ленина'\'');await page.getByRole('\''button'\'',{name:'\''Найти адрес'\'',exact:true}).click();await page.getByRole('\''button'\'',{name:'\''Сохранить адрес: Москва, Тверская, 1'\'',exact:true}).click();
  await waitForValue(()=>state.geographyWrites.length===1);assert.equal(await save(page).isDisabled(),true);state.holdGeo=false;state.releaseGeo();
  await form(page).getByText('\''Все часы — по времени локации: Asia/Yekaterinburg'\'',{exact:true}).waitFor();
  assert.ok(state.getCount>=2);assert.equal(await time(page,'\''Понедельник начало 1'\'').inputValue(),'\''10:15'\'');assert.equal(await time(page,'\''Понедельник начало 2'\'').inputValue(),'\''14:00'\'');
  await page.getByRole('\''link'\'',{name:'\''Мой аккаунт'\'',exact:true}).click();await page.getByRole('\''dialog'\'').waitFor();await page.getByRole('\''button'\'',{name:'\''Остаться и продолжить'\''}).click();assert.equal(state.writes.length,0);await context.close();
 });
 await check('\''screenshot and final counters'\'',async()=>{
  const {page,context}=await open();await ready(page);await mkdir('\''.cache/plan0063'\'',{recursive:true});await page.screenshot({path:'\''.cache/plan0063/K13b-room-schedule.png'\'',fullPage:true});await context.close();
  assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);
 });
 console.log(JSON.stringify({passed:results.length,unexpected,jsErrors,realWrites:0}));
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\n## Browser results\n\nPASS '\''+results.length+'\'' checks:\n'\''+results.map(x=>'\''- '\''+x).join('\''\n'\'')+'\''\n\nreal writes 0; unexpected requests 0; JS errors 0. Mocked API only. Screenshot: .cache/plan0063/K13b-room-schedule.png. This is UI evidence, not server timezone/CAS/concurrency/booking proof.\n'\'');
} catch(error){
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\nBrowser attempt failed after '\''+results.length+'\'' checks: '\''+String(error)+'\''\n'\'');
 throw error;
} finally {
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\nAttempt results (including failures):\n'\''+results.map(x=>'\''- PASS: '\''+x).join('\''\n'\'')+'\''\nUnexpected: '\''+JSON.stringify(unexpected)+'\''; JS errors: '\''+JSON.stringify(jsErrors)+'\''; real writes: 0.\n'\'');
 for(const context of contexts)await context.close();
 if(browser)await browser.close();
 await Promise.all([app,sb].map(x=>new Promise(done=>x.server.close(done))));
}

NODE
SH'
```

## Browser results

PASS 20 checks:
- story Filled 1440
- story Filled 390
- story Empty 1440
- story Empty 390
- story Missing Geography 1440
- story Missing Geography 390
- story Pending 1440
- story Pending 390
- story Save Failure 1440
- story Save Failure 390
- story Midnight 1440
- story Midnight 390
- roles owner/admin and narrow layout
- loading and GET error retry
- missing geography disables schedule
- multiintervals exceptions midnight exact PUT and success guard
- native validation linked errors no writes
- server validation 409 draft retry normalization and SPA guard
- geography wiring pending refetch preserves dirty local hours
- screenshot and final counters

real writes 0; unexpected requests 0; JS errors 0. Mocked API only. Screenshot: .cache/plan0063/K13b-room-schedule.png. This is UI evidence, not server timezone/CAS/concurrency/booking proof.

Attempt results (including failures):
- PASS: story Filled 1440
- PASS: story Filled 390
- PASS: story Empty 1440
- PASS: story Empty 390
- PASS: story Missing Geography 1440
- PASS: story Missing Geography 390
- PASS: story Pending 1440
- PASS: story Pending 390
- PASS: story Save Failure 1440
- PASS: story Save Failure 390
- PASS: story Midnight 1440
- PASS: story Midnight 390
- PASS: roles owner/admin and narrow layout
- PASS: loading and GET error retry
- PASS: missing geography disables schedule
- PASS: multiintervals exceptions midnight exact PUT and success guard
- PASS: native validation linked errors no writes
- PASS: server validation 409 draft retry normalization and SPA guard
- PASS: geography wiring pending refetch preserves dirty local hours
- PASS: screenshot and final counters
Unexpected: []; JS errors: []; real writes: 0.

## Additional targeted acceptance: untouched weekdays and persisted exception lifecycle

Main20 checks already PASS; run only previously uncovered exact-save cycle and visible focus assertion. Session-only orchestration typo index corrected to indexOf before any remote execution.

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''SH'\''
node --input-type=module <<'\''NODE'\''
import assert from '\''node:assert/strict'\'';
import { createServer } from '\''node:http'\'';
import { readFile, appendFile, mkdir } from '\''node:fs/promises'\'';
import { resolve, extname } from '\''node:path'\'';
import { chromium } from '\''playwright'\'';
import * as C from '\''./packages/contracts/dist/index.js'\'';

const previous = await readFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''utf8'\'');
const passedEarlier=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const results = [], unexpected = [], jsErrors = [], contexts = [];
let browser;
const mime = {'\''.html'\'':'\''text/html'\'','\''.js'\'':'\''text/javascript'\'','\''.css'\'':'\''text/css'\'','\''.json'\'':'\''application/json'\'','\''.svg'\'':'\''image/svg+xml'\'','\''.png'\'':'\''image/png'\'','\''.woff2'\'':'\''font/woff2'\'','\''.ico'\'':'\''image/x-icon'\''};
async function serve(directory, fallback) {
  const root = resolve(directory);
  const server = createServer(async (req,res) => {
    const pathname = new URL(req.url,'\''http://localhost'\'').pathname;
    let path = resolve(root, '\''.'\'' + (pathname === '\''/'\'' ? '\''/index.html'\'' : pathname));
    if (!path.startsWith(root + '\''/'\'')) { res.writeHead(403).end(); return; }
    try { const body=await readFile(path); res.writeHead(200,{'\''content-type'\'':mime[extname(path)]??'\''application/octet-stream'\''}).end(body); }
    catch { if(fallback && !extname(pathname)) res.writeHead(200,{'\''content-type'\'':'\''text/html'\''}).end(await readFile(root+'\''/index.html'\'')); else res.writeHead(404).end(); }
  });
  await new Promise(done=>server.listen(0,'\''127.0.0.1'\'',done));
  return {server, origin:'\''http://127.0.0.1:'\''+server.address().port};
}
const app=await serve('\''apps/web/dist'\'',true), sb=await serve('\''apps/web/dist/storybook'\'',false);
const room='\''00000000-0000-4000-8000-000000000001'\'', location='\''00000000-0000-4000-8000-000000000002'\'';
const endpoint='\''/api/v1/rooms/'\''+room+'\''/schedule'\'';
const geography=C.LocationGeographyResponse.parse({
 city:{providerPlaceId:'\''city'\'',name:'\''Москва'\'',region:'\''Москва'\'',countryCode:'\''ru'\'',timezone:'\''Europe/Moscow'\''},
 address:{providerPlaceId:'\''address'\'',formatted:'\''Москва, Тверская, 1'\'',originalPoint:{latitude:55.7,longitude:37.6}},point:{latitude:55.7,longitude:37.6}
});
const newGeo=C.LocationGeographyResponse.parse({...geography,city:{...geography.city,name:'\''Пермь'\'',region:'\''Пермский край'\'',timezone:'\''Asia/Yekaterinburg'\''}});
const initial=C.RoomScheduleResponse.parse({roomId:room,roomName:'\''Массажный кабинет'\'',locationId:location,locationName:'\''Локация'\'',geography,
 schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],
 exceptions:[{date:'\''2026-11-20'\'',intervals:[]},{date:'\''2026-11-21'\'',intervals:[{startMinute:720,endMinute:960}]}]}});
function apiError(message){return C.ApiError.parse({error:{code:'\''TEST_ERROR'\'',message}});}
async function response(route,data,status=200){await route.fulfill({status,contentType:'\''application/json'\'',body:JSON.stringify(data)});}
async function makePage(mode={}, origin=app.origin) {
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'\''block'\''}); contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(10000);page.on('\''pageerror'\'',e=>jsErrors.push(e.message));
 const state={data:structuredClone(initial),writes:[],geographyWrites:[],getCount:0,...mode};
 await context.route('\''**/*'\'',async route=>{
  const req=route.request(),url=new URL(req.url()),method=req.method(),path=url.pathname;
  if(url.origin!==origin){unexpected.push(method+'\'' '\''+req.url());await route.abort();return;}
  if(!path.startsWith('\''/api/'\'')){await route.continue();return;}
  if(path==='\''/api/v1/auth/sessions/current'\''&&method==='\''GET'\''){await response(route,C.AccountResponse.parse({id:'\''00000000-0000-4000-8000-000000000003'\'',email:'\''probe@example.test'\'',type:state.role??'\''owner'\'',status:'\''active'\''}));return;}
  if(path===endpoint&&method==='\''GET'\''){
    state.getCount++;
    if(state.holdGet) await new Promise(done=>state.releaseGet=done);
    if(state.errorGet){await response(route,apiError('\''Расписание временно недоступно'\''),503);return;}
    await response(route,C.RoomScheduleResponse.parse(state.data));return;
  }
  if(path===endpoint&&method==='\''PUT'\''){
    const body=C.RoomScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['\''exceptions'\'','\''weekly'\'']);
    state.writes.push({method,url:req.url(),body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);
    if(state.failSave){await response(route,apiError(state.failSave===409?'\''Mock 409: расписание не сохранено'\'':'\''Проверьте расписание на сервере'\''),state.failSave);return;}
    state.data=C.RoomScheduleResponse.parse({...state.data,schedule:body});
    if(state.normalize)state.data.schedule.weekly[0].intervals[0].startMinute=600;
    await response(route,state.data);return;
  }
  if(path==='\''/api/v1/geography/cities/search'\''&&method==='\''POST'\''){
    assert.deepEqual(C.SearchCitiesRequest.parse(req.postDataJSON()),{query:'\''Пермь'\''});
    await response(route,C.CityListResponse.parse({items:[{city:newGeo.city,selectionToken:'\''city-token'\''}]}));return;
  }
  if(path==='\''/api/v1/geography/addresses/search'\''&&method==='\''POST'\''){
    assert.deepEqual(C.SearchAddressesRequest.parse(req.postDataJSON()),{query:'\''Ленина'\'',cityToken:'\''city-token'\''});
    await response(route,C.AddressListResponse.parse({items:[{city:newGeo.city,address:newGeo.address,selectionToken:'\''address-token'\''}]}));return;
  }
  if(path==='\''/api/v1/locations/'\''+location+'\''/geography'\''&&method==='\''PUT'\''){
    assert.deepEqual(C.UpdateLocationGeographyRequest.parse(req.postDataJSON()),{selectionToken:'\''address-token'\''});
    state.geographyWrites.push(req.postDataJSON());state.data={...state.data,geography:newGeo};
    if(state.holdGeo)await new Promise(done=>state.releaseGeo=done);
    await response(route,newGeo);return;
  }
  unexpected.push(method+'\'' '\''+req.url());await route.abort();
 });
 return {page,state,context};
}
const form=p=>p.getByRole('\''form'\'',{name:'\''Расписание комнаты'\''});
const save=p=>form(p).getByRole('\''button'\'',{name:'\''Сохранить расписание'\'',exact:true});
const time=(p,label)=>form(p).getByLabel(label,{exact:true});
async function open(mode={}) {const x=await makePage(mode);await x.page.goto(app.origin+'\''/rooms/'\''+room+'\''/schedule'\'');return x;}
async function ready(p){await time(p,'\''Понедельник начало 1'\'').waitFor();}
async function waitForValue(fn){for(let i=0;i<150;i++){if(fn())return;await new Promise(done=>setTimeout(done,20));}assert.fail('\''condition not reached'\'');}
async function check(name,fn){if(passedEarlier.has(name)){console.log('\''SKIP previously PASS '\''+name);return;}await fn();results.push(name);console.log('\''PASS '\''+name);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 browser=await chromium.launch({headless:true});

 await check('\''targeted unchanged weekdays and persisted closed exception deletion'\'',async()=>{
  const {page,state,context}=await open();await ready(page);
  await time(page,'\''Понедельник начало 1'\'').fill('\''10:15'\'');
  await form(page).getByRole('\''button'\'',{name:'\''Добавить исключение'\'',exact:true}).click();
  await form(page).getByLabel('\''Дата'\'',{exact:true}).last().fill('\''2026-12-05'\'');
  await save(page).click();await form(page).getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:615,endMinute:720},{startMinute:840,endMinute:1080}]:i===1?initial.schedule.weekly[1].intervals:[]})),exceptions:[...initial.schedule.exceptions,{date:'\''2026-12-05'\'',intervals:[]}]};
  assert.deepEqual(state.writes[0],{method:'\''PUT'\'',url:app.origin+endpoint,body:expected});
  assert.equal(await time(page,'\''Вторник начало 1'\'').inputValue(),'\''10:00'\'');
  assert.equal(await time(page,'\''Исключение 2026-11-21 конец 1'\'').inputValue(),'\''16:00'\'');
  await form(page).getByRole('\''group'\'',{name:'\''Исключение даты'\'',exact:true}).last().getByRole('\''button'\'',{name:'\''Вернуть часы недели'\'',exact:true}).click();
  await save(page).click();await waitForValue(()=>state.writes.length===2);await form(page).getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();
  assert.deepEqual(state.writes[1],{method:'\''PUT'\'',url:app.origin+endpoint,body:{...expected,exceptions:initial.schedule.exceptions}});
  await time(page,'\''Понедельник начало 1'\'').focus();
  assert.notEqual(await time(page,'\''Понедельник начало 1'\'').evaluate(e=>getComputedStyle(e).outlineStyle),'\''none'\'');
  assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);await context.close();
 });
 console.log(JSON.stringify({passed:results.length,unexpected,jsErrors,realWrites:0}));
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\n## Browser results\n\nPASS '\''+results.length+'\'' checks:\n'\''+results.map(x=>'\''- '\''+x).join('\''\n'\'')+'\''\n\nreal writes 0; unexpected requests 0; JS errors 0. Mocked API only. Screenshot: .cache/plan0063/K13b-room-schedule.png. This is UI evidence, not server timezone/CAS/concurrency/booking proof.\n'\'');
} catch(error){
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\nBrowser attempt failed after '\''+results.length+'\'' checks: '\''+String(error)+'\''\n'\'');
 throw error;
} finally {
 await appendFile('\''memory/verification/0063-K13b-room-schedule.md'\'','\''\nAttempt results (including failures):\n'\''+results.map(x=>'\''- PASS: '\''+x).join('\''\n'\'')+'\''\nUnexpected: '\''+JSON.stringify(unexpected)+'\''; JS errors: '\''+JSON.stringify(jsErrors)+'\''; real writes: 0.\n'\'');
 for(const context of contexts)await context.close();
 if(browser)await browser.close();
 await Promise.all([app,sb].map(x=>new Promise(done=>x.server.close(done))));
}

NODE
SH'
```

## Browser results

PASS 1 checks:
- targeted unchanged weekdays and persisted closed exception deletion

real writes 0; unexpected requests 0; JS errors 0. Mocked API only. Screenshot: .cache/plan0063/K13b-room-schedule.png. This is UI evidence, not server timezone/CAS/concurrency/booking proof.

Attempt results (including failures):
- PASS: targeted unchanged weekdays and persisted closed exception deletion
Unexpected: []; JS errors: []; real writes: 0.

## Final verification

B06 manifest 524/524 unchanged after browser; new pageCSS/report final-newline and trailing-whitespace checks PASS. Scoped git diff --check PASS. PNG visually viewed through direct SSH base64: desktop columns, seven day groups, exception panel, geography legacy panel, save action readable; no overlap seen. PNG SHA256 4d3b6b5916d000b874f51417c7f748323da146af5215eaff25e7195e7fda71a0.

Total browser acceptance21 PASS (12 story viewport scenarios +9 app/targeted checks), real writes0, unexpected0, JS errors0. Initial native-time Tab assumption fixed in harness; no product change for browser acceptance. Shell-quoting preparation failure and session-only index/indexOf typo retained; only one actual browser assertion failure. No server booking/concurrency/CAS/timezone migration claims. K13c/K13d residual remains separate. Source freeze preserved.
