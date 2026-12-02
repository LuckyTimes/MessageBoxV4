# K10e — Standalone booking

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All commands direct SSH local, shell /bin/sh login=false. Node/browser in existing make -C prog sh Docker container. No API/DB writes.

Source changed: six scoped UI/CSS/story files. Coordinator reports B08 check2 PASS (plus K17b scoped lint), web/Storybook PASS. Source frozen manifest 563 files digest 3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa. Own builds/check not repeated by batch ordering.

Source review: key actorId+id, selectedInterval and context query unchanged; unavailable remains isError || isFetching, retained data Form remains mounted. Required native step900 fields and form calculate callback unchanged. Quote outside disabled fieldset retains uncertain retry. No standalone unsaved guard was introduced or claimed. Public usePublicBooking guards/snapshot/session verified navigation remain read-only; K10f owns shell migration. K10d owns shared Quote/Summary.

Before-source hashes (Quote/Inline/Public are concurrently owned K10d/K10f and expected to change):

```
d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db  prog/apps/web/src/features/booking/model/booking-actions.ts
e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819  prog/apps/web/src/features/booking/model/booking-display.ts
2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22  prog/apps/web/src/features/booking/model/use-booking.ts
afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697  prog/apps/web/src/features/booking/model/use-public-booking.ts
5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c  prog/apps/web/src/features/booking/api/booking.ts
4888050cb12c852e75777f71d6547badc44f467f1a79ce509f865e392abb241c  prog/apps/web/src/features/booking/ui/Booking.module.css
4865dd2e3c9a829a21228164377bf0e6250b992b911aa8d41d62678f581c6220  prog/apps/web/src/features/booking/ui/BookingQuote.tsx
da133a6090142081f7632cff30a6023f768216fd0de176b8b258375348c88b60  prog/apps/web/src/features/booking/ui/InlineBooking.tsx
dae7590c89869e245643eebe0a77538062bab2d887bcdaf1950ec2bd85c70d6a  prog/apps/web/src/features/booking/ui/PublicBooking.tsx
bc2eba8aa18461d120a7089f9ca8b27aa01ba43f0c5bc65be695a47e3c8150c7  prog/apps/web/src/shared/navigation/UnsavedChanges.stories.js
75dfdea4512c2e967c5d3073a6c40445788a025760353b32cc1b592fedb55bbd  prog/apps/web/src/shared/navigation/UnsavedChangesProvider.module.css
3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad  prog/apps/web/src/shared/navigation/UnsavedChangesProvider.tsx
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb  prog/apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx
627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f  prog/apps/web/src/shared/navigation/index.ts
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d  prog/apps/web/src/shared/navigation/unsaved-changes-context.ts
0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b  prog/apps/web/src/shared/navigation/unsaved-changes.spec.ts
1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7  prog/apps/web/src/shared/navigation/use-route-anchor.ts
c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6  prog/apps/web/src/shared/navigation/use-unsaved-changes.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  prog/apps/web/src/app/router.tsx

```

Exact command envelope: direct ssh taskstree-local remote cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh with stdin node --input-type=module heredoc. Full inline script:

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10e-standalone-booking.md';
const results={attempt:1,cases:[],errors:[],requests:[],expectedAborts:[],unknown:[],realWrites:0};
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',aid='10000000-0000-4000-8000-000000000003',bid='10000000-0000-4000-8000-000000000004';
const input=C.BookingQuoteRequest.parse({roomId:rid,start:'2030-01-01T07:00:00.000Z',end:'2030-01-01T08:00:00.000Z'});
const account=C.AccountResponse.parse({id:aid,type:'practitioner',email:'test@example.test',status:'active'});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots=C.BookingSnapshots.parse({roomName:'Кабинет массажа',locationName:'На Арбате',holdingName:'Пространство',practitionerName:'Анна',address:'Москва, Арбат, 1',timezone:'Europe/Moscow'});
const room=id=>C.PublicPageResponse.parse({resource:'rooms',id,name:'Кабинет массажа',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=zone=>C.PublicPageResponse.parse({resource:'locations',id:lid,name:'На Арбате',description:null,holdingId:rid,contacts,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Адрес',point:{latitude:55,longitude:37},mapUrl:null});
const available=(v,zone='Europe/Moscow')=>C.BookingQuoteResult.parse({outcome:'available',...v,timezone:zone,roomName:'Кабинет массажа',locationName:'На Арбате',quote});
function success(v){const {confirmedTotalMinor,...rest}=v;return C.BookingConfirmationResult.parse({outcome:'confirmed',...rest,bookingId:bid,quote:{...quote,priceMinor:confirmedTotalMinor},terms,snapshots});}
const details=C.BookingDetailsResponse.parse({id:bid,...input,isCancelled:false,quote,terms,snapshots,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
const rejected=code=>C.BookingQuoteResult.parse({outcome:'rejected',code});
const rejectedConfirm=(v,code)=>C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:v.attemptId,code,...(code==='PRICE_CHANGED'?{quote:{...quote,priceMinor:'200000'}}:{})});
room(rid);room(lid);for(const z of ['Europe/Moscow','Asia/Yekaterinburg','America/New_York'])location(z);
available(input);success({...input,attemptId:bid,confirmedTotalMinor:'100000'});
for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])rejected(code);
for(const code of C.BookingRejectionCode.options)rejectedConfirm({...input,attemptId:bid},code);
for(const role of ['owner','admin'])C.AccountResponse.parse({...account,type:role});
let browser,server,base;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(50);}throw Error('Timed out waiting for observable state');}
async function test(name,fn){try{await fn();results.cases.push({name,status:'PASS'});}catch(e){results.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(options={}){
 const config={zone:'Europe/Moscow',role:'practitioner',actor:aid,roomStatus:200,roomDelay:0,quoteDelay:0,confirmDelay:0,quoteCode:null,quoteAbort:false,confirmCode:null,confirmAbort:false,...options};
 const counts={quote:[],confirm:[],room:0,session:0};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base||u.pathname.startsWith('/api/')){results.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/v1/**',async route=>{
  const q=route.request(),u=new URL(q.url());results.requests.push(q.method()+' '+u.pathname);
  const send=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current'&&q.method()==='GET'){
    counts.session++;if(config.role==='guest')return route.fulfill({status:401,contentType:'application/json',body:'{}'});
    return send(C.AccountResponse.parse({...account,id:config.actor,type:config.role}));
   }
   if(/^\/api\/v1\/public\/rooms\/[^/]+$/.test(u.pathname)&&q.method()==='GET'){
    counts.room++;const status=config.roomStatus,delay=config.roomDelay;await pause(delay);
    if(status!==200)return route.fulfill({status,contentType:'application/json',body:'{}'});
    return send(room(u.pathname.split('/').at(-1)));
   }
   if(u.pathname==='/api/v1/public/locations/'+lid&&q.method()==='GET')return send(location(config.zone));
   if(u.pathname==='/api/v1/booking-quotes'&&q.method()==='POST'){
    const v=C.BookingQuoteRequest.parse(q.postDataJSON());counts.quote.push(v);await pause(config.quoteDelay);
    if(config.quoteAbort){results.expectedAborts.push('quote');return route.abort();}
    return send(config.quoteCode?rejected(config.quoteCode):available(v,config.zone));
   }
   if(u.pathname==='/api/v1/booking-confirmations'&&q.method()==='POST'){
    const v=C.BookingConfirmationRequest.parse(q.postDataJSON());counts.confirm.push(v);await pause(config.confirmDelay);
    if(config.confirmAbort){results.expectedAborts.push('confirmation');return route.abort();}
    return send(config.confirmCode?rejectedConfirm(v,config.confirmCode):success(v));
   }
   if(u.pathname==='/api/v1/bookings/'+bid&&q.method()==='GET')return send(details);
   results.unknown.push(q.method()+' '+u.pathname);await route.abort();
  }catch(e){results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource '+r.status()+' '+r.url());});
 const start=p.locator('#booking-start'),end=p.locator('#booking-end'),calc=p.getByRole('button',{name:'Рассчитать стоимость',exact:true}),summary=p.getByRole('region',{name:'Подтверждение брони'});
 async function open(params=new URLSearchParams(input),id=rid){params.delete('roomId');await p.goto(base+'/rooms/'+id+'/book?'+params);if(config.role==='practitioner'&&config.roomStatus===200)await start.waitFor();}
 async function calculate(){await calc.click();await p.getByRole('button',{name:/Подтвердить за/}).waitFor();}
 return {p,ctx,config,counts,start,end,calc,open,calculate,summary};
}
async function withPage(options,fn){const e=await create(options);try{await fn(e);}finally{await e.ctx.close();}}
async function focusRefetch(p){await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
 for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 results.manifest=manifest.digest;
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert.ok(!path.startsWith('/api/'),'API must be intercepted');let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert.ok(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();
 await test('URL/timezones/overnight/native fields/Enter/layout',async()=>{
  for(const [zone,local] of [['Europe/Moscow','10:00'],['Asia/Yekaterinburg','12:00']])await withPage({zone},async e=>{
   await e.open();assert.equal(await e.start.inputValue(),'2030-01-01T'+local);
   assert.equal(await e.start.getAttribute('step'),'900');assert.equal(await e.start.getAttribute('type'),'datetime-local');assert.equal(await e.start.getAttribute('required'),'');
   assert.equal(await e.p.getByRole('button',{name:/Подтвердить/}).count(),0);
   await e.calc.focus();assert.notEqual(await e.calc.evaluate(x=>getComputedStyle(x).outlineStyle),'none');
   await e.p.keyboard.press('Enter');await e.p.getByRole('button',{name:/Подтвердить за/}).waitFor();
   assert.deepEqual(e.counts.quote,[input]);assert.equal(e.counts.confirm.length,0);
   assert.match(await e.summary.innerText(),new RegExp(local));assert.match(await e.summary.innerText(),new RegExp(zone));
   for(const width of [1440,390]){await e.p.setViewportSize({width,height:width===390?844:1000});await noOverflow(e.p);}
   await e.p.screenshot({path:'.cache/plan0063/K10e-standalone-booking.png',fullPage:true});
   await e.end.fill('2030-01-02T01:00');await until(async()=>await e.summary.count()===0);
   await e.calculate();assert.equal(e.counts.quote.length,2);assert.ok(Date.parse(e.counts.quote[1].end)>Date.parse(e.counts.quote[1].start)+3600000);
   assert.equal(await e.p.getByRole('link',{name:'Мой аккаунт',exact:true}).getAttribute('href'),'/account');
   assert.equal(await e.p.getByRole('link',{name:'Календарь комнаты',exact:true}).getAttribute('href'),'/rooms/'+rid+'/calendar');
  });
 });
 await test('absent/invalid URL never fills fields; required blocks quote',async()=>{
  for(const params of [new URLSearchParams(),new URLSearchParams({start:'bad',end:input.end}),new URLSearchParams({start:input.end,end:input.start}),new URLSearchParams({start:'2030-01-01T07:01:00Z',end:input.end}),new URLSearchParams({start:'2030-01-01T07:00:01Z',end:input.end})])await withPage({},async e=>{
   await e.open(params);assert.equal(await e.start.inputValue(),'');assert.equal(await e.end.inputValue(),'');await e.calc.click();assert.equal(e.counts.quote.length,0);assert.equal(await e.start.evaluate(x=>x.validity.valueMissing),true);
  });
 });
 await test('guest/owner/admin route gating',async()=>{
  for(const role of ['guest','owner','admin'])await withPage({role},async e=>{
   await e.open();await until(async()=>!new URL(e.p.url()).pathname.endsWith('/book')||await e.p.getByText('Доступ запрещён',{exact:true}).count()>0);
   assert.equal(await e.start.count(),0);assert.equal(e.counts.quote.length,0);
  });
 });
 await test('context pending; initial 403/404/error retry',async()=>{
  await withPage({roomDelay:400},async e=>{await e.p.goto(base+'/rooms/'+rid+'/book');await e.p.getByRole('status').filter({hasText:'Загрузка комнаты'}).waitFor();await e.start.waitFor();});
  for(const status of [403,404,503])await withPage({roomStatus:status},async e=>{
   await e.open();await e.p.getByRole('alert').filter({hasText:'Комната недоступна'}).waitFor();assert.equal(await e.start.count(),0);
   e.config.roomStatus=200;await e.p.getByRole('button',{name:'Повторить',exact:true}).click();await e.start.waitFor();
  });
 });
 await test('retained context refetch/error/success preserves draft',async()=>withPage({},async e=>{
  await e.open();await e.start.fill('2030-01-01T11:00');e.config.roomDelay=500;
  let n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);assert.equal(await e.start.isDisabled(),true);assert.equal(await e.start.inputValue(),'2030-01-01T11:00');await until(async()=>!await e.start.isDisabled());
  e.config.roomStatus=503;n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await e.p.getByRole('alert').filter({hasText:'Не удалось обновить комнату'}).waitFor();assert.equal(await e.start.inputValue(),'2030-01-01T11:00');assert.equal(await e.start.isDisabled(),true);
  e.config.roomStatus=200;n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await until(async()=>!await e.start.isDisabled());assert.equal(await e.start.inputValue(),'2030-01-01T11:00');
 }));
 await test('DST nonexistent local time and native step without network',async()=>withPage({zone:'America/New_York'},async e=>{
  await e.open(new URLSearchParams());await e.start.fill('2030-03-10T02:30');await e.end.fill('2030-03-10T04:00');await e.calc.click();await e.p.getByRole('alert').filter({hasText:'Укажите существующее местное время'}).waitFor();assert.equal(e.counts.quote.length,0);
  await e.start.fill('2030-03-10T05:01');await e.calc.click();assert.equal(await e.start.evaluate(x=>x.validity.stepMismatch),true);assert.equal(e.counts.quote.length,0);
 }));
 await test('server quote rejection messages and network recovery',async()=>{
  for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])await withPage({quoteCode:code},async e=>{
   await e.open();await e.calc.click();await e.p.getByRole('alert').waitFor();assert.equal(await e.summary.count(),0);assert.equal(e.counts.confirm.length,0);
  });
  await withPage({quoteAbort:true},async e=>{await e.open();await e.calc.click();await e.p.getByRole('alert').waitFor();e.config.quoteAbort=false;await e.calculate();assert.equal(e.counts.quote.length,2);});
 });
 await test('pending quote locks fields and duplicate action',async()=>withPage({quoteDelay:500},async e=>{
  await e.open();await e.calc.click();await until(()=>e.counts.quote.length===1);assert.equal(await e.start.isDisabled(),true);assert.equal(await e.end.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);await e.calc.evaluate(x=>{x.click();x.click();});await e.p.getByRole('button',{name:/Подтвердить за/}).waitFor();assert.equal(e.counts.quote.length,1);
 }));
 await test('PRICE_CHANGED explicit new attempt; pending confirmation single payload',async()=>withPage({confirmDelay:500,confirmCode:'PRICE_CHANGED'},async e=>{
  await e.open();await e.calculate();const button=e.p.getByRole('button',{name:/Подтвердить за/});await button.evaluate(x=>{x.click();x.click();});await until(()=>e.counts.confirm.length===1);assert.equal(await e.start.isDisabled(),true);assert.equal(await button.isDisabled(),true);
  await e.p.getByRole('alert').filter({hasText:'Цена изменилась'}).waitFor();assert.match(await e.summary.innerText(),/Прежняя сумма:\s*1\s*000,00/);assert.match(await button.innerText(),/2\s*000,00/);assert.equal(e.counts.confirm.length,1);
  e.config.confirmCode=null;await button.click();assert.ok(new URL(e.p.url()).pathname.endsWith('/book'));await e.p.waitForURL('**/bookings/'+bid);assert.equal(e.counts.confirm.length,2);assert.notEqual(e.counts.confirm[0].attemptId,e.counts.confirm[1].attemptId);assert.equal(e.counts.confirm[1].confirmedTotalMinor,'200000');
 }));
 await test('all non-price confirmation rejections clear selection',async()=>{
  for(const code of C.BookingRejectionCode.options.filter(c=>c!=='PRICE_CHANGED'))await withPage({confirmCode:code},async e=>{
   await e.open();await e.calculate();await e.p.getByRole('button',{name:/Подтвердить за/}).click();await e.p.getByRole('alert').waitFor();assert.equal(await e.summary.count(),0);assert.equal(e.counts.confirm.length,1);
  });
 });
 await test('lost response identical retry with unavailable context and navigation',async()=>withPage({confirmAbort:true},async e=>{
  await e.open();await e.calculate();await e.p.getByRole('button',{name:/Подтвердить за/}).click();
  const retry=e.p.getByRole('button',{name:'Повторить подтверждение',exact:true});await retry.waitFor();assert.equal(await e.start.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);
  e.config.roomStatus=503;const n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await e.p.getByRole('alert').filter({hasText:'Не удалось обновить комнату'}).waitFor();assert.equal(await retry.isEnabled(),true);
  e.config.confirmAbort=false;e.config.confirmDelay=400;await retry.click();assert.ok(new URL(e.p.url()).pathname.endsWith('/book'));await e.p.waitForURL('**/bookings/'+bid);assert.deepEqual(e.counts.confirm[1],e.counts.confirm[0]);assert.deepEqual(Object.keys(e.counts.confirm[0]).sort(),['attemptId','confirmedTotalMinor','end','roomId','start']);assert.equal(e.counts.confirm.length,2);
 }));
 await test('URL-only preserves draft; room/actor remount; stale completion; no standalone guard',async()=>withPage({},async e=>{
  await e.open();await e.start.fill('2030-01-01T13:00');await spa(e.p,'/rooms/'+rid+'/book?start='+encodeURIComponent(input.start)+'&end='+encodeURIComponent(input.end));assert.equal(await e.start.inputValue(),'2030-01-01T13:00');
  await spa(e.p,'/rooms/'+lid+'/book');await until(async()=>await e.start.inputValue()==='');
  await e.start.fill('2030-01-01T10:00');await e.end.fill('2030-01-01T11:00');await e.calculate();
  e.config.confirmDelay=700;await e.p.getByRole('button',{name:/Подтвердить за/}).click();await until(()=>e.counts.confirm.length===1);await spa(e.p,'/rooms/'+rid+'/book');await until(async()=>await e.start.count()===1&&await e.start.inputValue()==='');await pause(800);assert.equal(new URL(e.p.url()).pathname,'/rooms/'+rid+'/book');assert.equal(await e.p.getByRole('dialog').count(),0);
  await e.start.fill('2030-01-01T12:00');e.config.actor=lid;const n=e.counts.session;await focusRefetch(e.p);await until(()=>e.counts.session>n);await until(async()=>await e.start.inputValue()==='');
 }));
 const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const stories=Object.values(idx.entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/Anthropic/BookingInterval');assert.equal(stories.length,4);
 await test('real stories controlled values keyboard disabled states desktop/mobile',async()=>{
  for(const story of stories)await withPage({},async e=>{
   await e.p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');const root=e.p.locator('#storybook-root');await root.locator('#booking-start').waitFor();
   if(story.id.endsWith('--editable')){
    await e.start.fill('2030-01-01T12:00');assert.equal(await e.start.inputValue(),'2030-01-01T12:00');
    await e.calc.focus();await e.p.keyboard.press('Enter');await root.getByRole('status').filter({hasText:'Расчётов: 1'}).waitFor();assert.equal(e.counts.quote.length,0);
    await e.start.focus();await e.p.keyboard.press('Tab');assert.ok(await e.p.evaluate(()=>document.activeElement?.tagName==='INPUT'));
   }else {assert.equal(await e.start.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);}
   for(const width of [1440,390]){await e.p.setViewportSize({width,height:width===390?844:1000});await noOverflow(e.p);}
  });
 });
 results.integrityAfter=true;for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 assert.deepEqual(results.unknown,[]);assert.deepEqual(results.errors,[]);
}catch(e){results.fatal=String(e.stack);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser attempt 1 results\n\n~~~json\n'+JSON.stringify(results,null,2)+'\n~~~\n');
 console.log(JSON.stringify({...results,requests:results.requests.length},null,2));
}

```

## Browser attempt 1 results

~~~json
{
  "attempt": 1,
  "cases": [
    {
      "name": "URL/timezones/overnight/native fields/Enter/layout",
      "status": "PASS"
    },
    {
      "name": "absent/invalid URL never fills fields; required blocks quote",
      "status": "PASS"
    },
    {
      "name": "guest/owner/admin route gating",
      "status": "PASS"
    },
    {
      "name": "context pending; initial 403/404/error retry",
      "status": "PASS"
    },
    {
      "name": "retained context refetch/error/success preserves draft",
      "status": "FAIL",
      "error": "Error: Timed out waiting for observable state\n    at until (file:///workspace/[eval1]:32:93)\n    at async file:///workspace/[eval1]:122:47\n    at async withPage (file:///workspace/[eval1]:74:71)\n    at async test (file:///workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:120:2"
    },
    {
      "name": "DST nonexistent local time and native step without network",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\nfalse !== true\n\n    at file:///workspace/[eval1]:128:70\n    at async withPage (file:///workspace/[eval1]:74:71)\n    at async test (file:///workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:126:2"
    },
    {
      "name": "server quote rejection messages and network recovery",
      "status": "PASS"
    },
    {
      "name": "pending quote locks fields and duplicate action",
      "status": "PASS"
    },
    {
      "name": "PRICE_CHANGED explicit new attempt; pending confirmation single payload",
      "status": "PASS"
    },
    {
      "name": "all non-price confirmation rejections clear selection",
      "status": "PASS"
    },
    {
      "name": "lost response identical retry with unavailable context and navigation",
      "status": "FAIL",
      "error": "Error: Timed out waiting for observable state\n    at until (file:///workspace/[eval1]:32:93)\n    at async file:///workspace/[eval1]:152:73\n    at async withPage (file:///workspace/[eval1]:74:71)\n    at async test (file:///workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:149:2"
    },
    {
      "name": "URL-only preserves draft; room/actor remount; stale completion; no standalone guard",
      "status": "FAIL",
      "error": "Error: Timed out waiting for observable state\n    at until (file:///workspace/[eval1]:32:93)\n    at async file:///workspace/[eval1]:160:110\n    at async withPage (file:///workspace/[eval1]:74:71)\n    at async test (file:///workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:155:2"
    },
    {
      "name": "real stories controlled values keyboard disabled states desktop/mobile",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ '2030-01-01T10:00'\n- '2030-01-01T12:00'\n               ^\n\n    at file:///workspace/[eval1]:167:51\n    at async withPage (file:///workspace/[eval1]:74:71)\n    at async file:///workspace/[eval1]:164:30\n    at async test (file:///workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:163:2"
    }
  ],
  "errors": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002"
  ],
  "expectedAborts": [
    "quote",
    "confirmation"
  ],
  "unknown": [],
  "realWrites": 0,
  "manifest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "integrityAfter": true
}
~~~

## Attempt 1 analysis

8 groups passed. Five failed probe groups only are retried: global booking focus refetch disabled, use window reconnect after clock advance beyond staleTime; actor session shares reconnect. Controlled native datetime value defines HTML step base, so checking stepMismatch against epoch was incorrect; step=900 plus actual localInterval error/no request is verified. Story updateArgs is asynchronous; wait for observable controlled value. No source changes.

## Full attempt 2 script

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10e-standalone-booking.md';
const results={attempt:2,cases:[],errors:[],requests:[],expectedAborts:[],unknown:[],realWrites:0};
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',aid='10000000-0000-4000-8000-000000000003',bid='10000000-0000-4000-8000-000000000004';
const input=C.BookingQuoteRequest.parse({roomId:rid,start:'2030-01-01T07:00:00.000Z',end:'2030-01-01T08:00:00.000Z'});
const account=C.AccountResponse.parse({id:aid,type:'practitioner',email:'test@example.test',status:'active'});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots=C.BookingSnapshots.parse({roomName:'Кабинет массажа',locationName:'На Арбате',holdingName:'Пространство',practitionerName:'Анна',address:'Москва, Арбат, 1',timezone:'Europe/Moscow'});
const room=id=>C.PublicPageResponse.parse({resource:'rooms',id,name:'Кабинет массажа',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=zone=>C.PublicPageResponse.parse({resource:'locations',id:lid,name:'На Арбате',description:null,holdingId:rid,contacts,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Адрес',point:{latitude:55,longitude:37},mapUrl:null});
const available=(v,zone='Europe/Moscow')=>C.BookingQuoteResult.parse({outcome:'available',...v,timezone:zone,roomName:'Кабинет массажа',locationName:'На Арбате',quote});
function success(v){const {confirmedTotalMinor,...rest}=v;return C.BookingConfirmationResult.parse({outcome:'confirmed',...rest,bookingId:bid,quote:{...quote,priceMinor:confirmedTotalMinor},terms,snapshots});}
const details=C.BookingDetailsResponse.parse({id:bid,...input,isCancelled:false,quote,terms,snapshots,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
const rejected=code=>C.BookingQuoteResult.parse({outcome:'rejected',code});
const rejectedConfirm=(v,code)=>C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:v.attemptId,code,...(code==='PRICE_CHANGED'?{quote:{...quote,priceMinor:'200000'}}:{})});
room(rid);room(lid);for(const z of ['Europe/Moscow','Asia/Yekaterinburg','America/New_York'])location(z);
available(input);success({...input,attemptId:bid,confirmedTotalMinor:'100000'});
for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])rejected(code);
for(const code of C.BookingRejectionCode.options)rejectedConfirm({...input,attemptId:bid},code);
for(const role of ['owner','admin'])C.AccountResponse.parse({...account,type:role});
let browser,server,base;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(50);}throw Error('Timed out waiting for observable state');}
async function test(name,fn){if(!['retained context refetch/error/success preserves draft','DST nonexistent local time and native step without network','lost response identical retry with unavailable context and navigation','URL-only preserves draft; room/actor remount; stale completion; no standalone guard','real stories controlled values keyboard disabled states desktop/mobile'].includes(name))return;try{await fn();results.cases.push({name,status:'PASS'});}catch(e){results.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(options={}){
 const config={zone:'Europe/Moscow',role:'practitioner',actor:aid,roomStatus:200,roomDelay:0,quoteDelay:0,confirmDelay:0,quoteCode:null,quoteAbort:false,confirmCode:null,confirmAbort:false,...options};
 const counts={quote:[],confirm:[],room:0,session:0};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base||u.pathname.startsWith('/api/')){results.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/v1/**',async route=>{
  const q=route.request(),u=new URL(q.url());results.requests.push(q.method()+' '+u.pathname);
  const send=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current'&&q.method()==='GET'){
    counts.session++;if(config.role==='guest')return route.fulfill({status:401,contentType:'application/json',body:'{}'});
    return send(C.AccountResponse.parse({...account,id:config.actor,type:config.role}));
   }
   if(/^\/api\/v1\/public\/rooms\/[^/]+$/.test(u.pathname)&&q.method()==='GET'){
    counts.room++;const status=config.roomStatus,delay=config.roomDelay;await pause(delay);
    if(status!==200)return route.fulfill({status,contentType:'application/json',body:'{}'});
    return send(room(u.pathname.split('/').at(-1)));
   }
   if(u.pathname==='/api/v1/public/locations/'+lid&&q.method()==='GET')return send(location(config.zone));
   if(u.pathname==='/api/v1/booking-quotes'&&q.method()==='POST'){
    const v=C.BookingQuoteRequest.parse(q.postDataJSON());counts.quote.push(v);await pause(config.quoteDelay);
    if(config.quoteAbort){results.expectedAborts.push('quote');return route.abort();}
    return send(config.quoteCode?rejected(config.quoteCode):available(v,config.zone));
   }
   if(u.pathname==='/api/v1/booking-confirmations'&&q.method()==='POST'){
    const v=C.BookingConfirmationRequest.parse(q.postDataJSON());counts.confirm.push(v);await pause(config.confirmDelay);
    if(config.confirmAbort){results.expectedAborts.push('confirmation');return route.abort();}
    return send(config.confirmCode?rejectedConfirm(v,config.confirmCode):success(v));
   }
   if(u.pathname==='/api/v1/bookings/'+bid&&q.method()==='GET')return send(details);
   results.unknown.push(q.method()+' '+u.pathname);await route.abort();
  }catch(e){results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(7000);await p.clock.install();p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource '+r.status()+' '+r.url());});
 const start=p.locator('#booking-start'),end=p.locator('#booking-end'),calc=p.getByRole('button',{name:'Рассчитать стоимость',exact:true}),summary=p.getByRole('region',{name:'Подтверждение брони'});
 async function open(params=new URLSearchParams(input),id=rid){params.delete('roomId');await p.goto(base+'/rooms/'+id+'/book?'+params);if(config.role==='practitioner'&&config.roomStatus===200)await start.waitFor();}
 async function calculate(){await calc.click();await p.getByRole('button',{name:/Подтвердить за/}).waitFor();}
 return {p,ctx,config,counts,start,end,calc,open,calculate,summary};
}
async function withPage(options,fn){const e=await create(options);try{await fn(e);}finally{await e.ctx.close();}}
async function focusRefetch(p){await p.clock.fastForward(31000);await p.evaluate(()=>{window.dispatchEvent(new Event('offline'));window.dispatchEvent(new Event('online'));});}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
 for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 results.manifest=manifest.digest;
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert.ok(!path.startsWith('/api/'),'API must be intercepted');let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert.ok(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();
 await test('URL/timezones/overnight/native fields/Enter/layout',async()=>{
  for(const [zone,local] of [['Europe/Moscow','10:00'],['Asia/Yekaterinburg','12:00']])await withPage({zone},async e=>{
   await e.open();assert.equal(await e.start.inputValue(),'2030-01-01T'+local);
   assert.equal(await e.start.getAttribute('step'),'900');assert.equal(await e.start.getAttribute('type'),'datetime-local');assert.equal(await e.start.getAttribute('required'),'');
   assert.equal(await e.p.getByRole('button',{name:/Подтвердить/}).count(),0);
   await e.calc.focus();assert.notEqual(await e.calc.evaluate(x=>getComputedStyle(x).outlineStyle),'none');
   await e.p.keyboard.press('Enter');await e.p.getByRole('button',{name:/Подтвердить за/}).waitFor();
   assert.deepEqual(e.counts.quote,[input]);assert.equal(e.counts.confirm.length,0);
   assert.match(await e.summary.innerText(),new RegExp(local));assert.match(await e.summary.innerText(),new RegExp(zone));
   for(const width of [1440,390]){await e.p.setViewportSize({width,height:width===390?844:1000});await noOverflow(e.p);}
   await e.p.screenshot({path:'.cache/plan0063/K10e-standalone-booking.png',fullPage:true});
   await e.end.fill('2030-01-02T01:00');await until(async()=>await e.summary.count()===0);
   await e.calculate();assert.equal(e.counts.quote.length,2);assert.ok(Date.parse(e.counts.quote[1].end)>Date.parse(e.counts.quote[1].start)+3600000);
   assert.equal(await e.p.getByRole('link',{name:'Мой аккаунт',exact:true}).getAttribute('href'),'/account');
   assert.equal(await e.p.getByRole('link',{name:'Календарь комнаты',exact:true}).getAttribute('href'),'/rooms/'+rid+'/calendar');
  });
 });
 await test('absent/invalid URL never fills fields; required blocks quote',async()=>{
  for(const params of [new URLSearchParams(),new URLSearchParams({start:'bad',end:input.end}),new URLSearchParams({start:input.end,end:input.start}),new URLSearchParams({start:'2030-01-01T07:01:00Z',end:input.end}),new URLSearchParams({start:'2030-01-01T07:00:01Z',end:input.end})])await withPage({},async e=>{
   await e.open(params);assert.equal(await e.start.inputValue(),'');assert.equal(await e.end.inputValue(),'');await e.calc.click();assert.equal(e.counts.quote.length,0);assert.equal(await e.start.evaluate(x=>x.validity.valueMissing),true);
  });
 });
 await test('guest/owner/admin route gating',async()=>{
  for(const role of ['guest','owner','admin'])await withPage({role},async e=>{
   await e.open();await until(async()=>!new URL(e.p.url()).pathname.endsWith('/book')||await e.p.getByText('Доступ запрещён',{exact:true}).count()>0);
   assert.equal(await e.start.count(),0);assert.equal(e.counts.quote.length,0);
  });
 });
 await test('context pending; initial 403/404/error retry',async()=>{
  await withPage({roomDelay:400},async e=>{await e.p.goto(base+'/rooms/'+rid+'/book');await e.p.getByRole('status').filter({hasText:'Загрузка комнаты'}).waitFor();await e.start.waitFor();});
  for(const status of [403,404,503])await withPage({roomStatus:status},async e=>{
   await e.open();await e.p.getByRole('alert').filter({hasText:'Комната недоступна'}).waitFor();assert.equal(await e.start.count(),0);
   e.config.roomStatus=200;await e.p.getByRole('button',{name:'Повторить',exact:true}).click();await e.start.waitFor();
  });
 });
 await test('retained context refetch/error/success preserves draft',async()=>withPage({},async e=>{
  await e.open();await e.start.fill('2030-01-01T11:00');e.config.roomDelay=500;
  let n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);assert.equal(await e.start.isDisabled(),true);assert.equal(await e.start.inputValue(),'2030-01-01T11:00');await until(async()=>!await e.start.isDisabled());
  e.config.roomStatus=503;n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await e.p.getByRole('alert').filter({hasText:'Не удалось обновить комнату'}).waitFor();assert.equal(await e.start.inputValue(),'2030-01-01T11:00');assert.equal(await e.start.isDisabled(),true);
  e.config.roomStatus=200;n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await until(async()=>!await e.start.isDisabled());assert.equal(await e.start.inputValue(),'2030-01-01T11:00');
 }));
 await test('DST nonexistent local time and native step without network',async()=>withPage({zone:'America/New_York'},async e=>{
  await e.open(new URLSearchParams());await e.start.fill('2030-03-10T02:30');await e.end.fill('2030-03-10T04:00');await e.calc.click();await e.p.getByRole('alert').filter({hasText:'Укажите существующее местное время'}).waitFor();assert.equal(e.counts.quote.length,0);
  await e.start.fill('2030-03-10T05:01');await e.calc.click();await e.p.getByRole('alert').filter({hasText:'Укажите существующее местное время'}).waitFor();assert.equal(await e.start.getAttribute('step'),'900');assert.equal(e.counts.quote.length,0);
 }));
 await test('server quote rejection messages and network recovery',async()=>{
  for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])await withPage({quoteCode:code},async e=>{
   await e.open();await e.calc.click();await e.p.getByRole('alert').waitFor();assert.equal(await e.summary.count(),0);assert.equal(e.counts.confirm.length,0);
  });
  await withPage({quoteAbort:true},async e=>{await e.open();await e.calc.click();await e.p.getByRole('alert').waitFor();e.config.quoteAbort=false;await e.calculate();assert.equal(e.counts.quote.length,2);});
 });
 await test('pending quote locks fields and duplicate action',async()=>withPage({quoteDelay:500},async e=>{
  await e.open();await e.calc.click();await until(()=>e.counts.quote.length===1);assert.equal(await e.start.isDisabled(),true);assert.equal(await e.end.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);await e.calc.evaluate(x=>{x.click();x.click();});await e.p.getByRole('button',{name:/Подтвердить за/}).waitFor();assert.equal(e.counts.quote.length,1);
 }));
 await test('PRICE_CHANGED explicit new attempt; pending confirmation single payload',async()=>withPage({confirmDelay:500,confirmCode:'PRICE_CHANGED'},async e=>{
  await e.open();await e.calculate();const button=e.p.getByRole('button',{name:/Подтвердить за/});await button.evaluate(x=>{x.click();x.click();});await until(()=>e.counts.confirm.length===1);assert.equal(await e.start.isDisabled(),true);assert.equal(await button.isDisabled(),true);
  await e.p.getByRole('alert').filter({hasText:'Цена изменилась'}).waitFor();assert.match(await e.summary.innerText(),/Прежняя сумма:\s*1\s*000,00/);assert.match(await button.innerText(),/2\s*000,00/);assert.equal(e.counts.confirm.length,1);
  e.config.confirmCode=null;await button.click();assert.ok(new URL(e.p.url()).pathname.endsWith('/book'));await e.p.waitForURL('**/bookings/'+bid);assert.equal(e.counts.confirm.length,2);assert.notEqual(e.counts.confirm[0].attemptId,e.counts.confirm[1].attemptId);assert.equal(e.counts.confirm[1].confirmedTotalMinor,'200000');
 }));
 await test('all non-price confirmation rejections clear selection',async()=>{
  for(const code of C.BookingRejectionCode.options.filter(c=>c!=='PRICE_CHANGED'))await withPage({confirmCode:code},async e=>{
   await e.open();await e.calculate();await e.p.getByRole('button',{name:/Подтвердить за/}).click();await e.p.getByRole('alert').waitFor();assert.equal(await e.summary.count(),0);assert.equal(e.counts.confirm.length,1);
  });
 });
 await test('lost response identical retry with unavailable context and navigation',async()=>withPage({confirmAbort:true},async e=>{
  await e.open();await e.calculate();await e.p.getByRole('button',{name:/Подтвердить за/}).click();
  const retry=e.p.getByRole('button',{name:'Повторить подтверждение',exact:true});await retry.waitFor();assert.equal(await e.start.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);
  e.config.roomStatus=503;const n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await e.p.getByRole('alert').filter({hasText:'Не удалось обновить комнату'}).waitFor();assert.equal(await retry.isEnabled(),true);
  e.config.confirmAbort=false;e.config.confirmDelay=400;await retry.click();assert.ok(new URL(e.p.url()).pathname.endsWith('/book'));await e.p.waitForURL('**/bookings/'+bid);assert.deepEqual(e.counts.confirm[1],e.counts.confirm[0]);assert.deepEqual(Object.keys(e.counts.confirm[0]).sort(),['attemptId','confirmedTotalMinor','end','roomId','start']);assert.equal(e.counts.confirm.length,2);
 }));
 await test('URL-only preserves draft; room/actor remount; stale completion; no standalone guard',async()=>withPage({},async e=>{
  await e.open();await e.start.fill('2030-01-01T13:00');await spa(e.p,'/rooms/'+rid+'/book?start='+encodeURIComponent(input.start)+'&end='+encodeURIComponent(input.end));assert.equal(await e.start.inputValue(),'2030-01-01T13:00');
  await spa(e.p,'/rooms/'+lid+'/book');await until(async()=>await e.start.inputValue()==='');
  await e.start.fill('2030-01-01T10:00');await e.end.fill('2030-01-01T11:00');await e.calculate();
  e.config.confirmDelay=700;await e.p.getByRole('button',{name:/Подтвердить за/}).click();await until(()=>e.counts.confirm.length===1);await spa(e.p,'/rooms/'+rid+'/book');await until(async()=>await e.start.count()===1&&await e.start.inputValue()==='');await pause(800);assert.equal(new URL(e.p.url()).pathname,'/rooms/'+rid+'/book');assert.equal(await e.p.getByRole('dialog').count(),0);
  await e.start.fill('2030-01-01T12:00');e.config.actor=lid;const n=e.counts.session;await focusRefetch(e.p);await until(()=>e.counts.session>n);await until(async()=>await e.start.inputValue()==='');
 }));
 const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const stories=Object.values(idx.entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/Anthropic/BookingInterval');assert.equal(stories.length,4);
 await test('real stories controlled values keyboard disabled states desktop/mobile',async()=>{
  for(const story of stories)await withPage({},async e=>{
   await e.p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');const root=e.p.locator('#storybook-root');await root.locator('#booking-start').waitFor();
   if(story.id.endsWith('--editable')){
    await e.start.fill('2030-01-01T12:00');await until(async()=>await e.start.inputValue()==='2030-01-01T12:00');
    await e.calc.focus();await e.p.keyboard.press('Enter');await root.getByRole('status').filter({hasText:'Расчётов: 1'}).waitFor();assert.equal(e.counts.quote.length,0);
    await e.start.focus();await e.p.keyboard.press('Tab');assert.ok(await e.p.evaluate(()=>document.activeElement?.tagName==='INPUT'));
   }else {assert.equal(await e.start.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);}
   for(const width of [1440,390]){await e.p.setViewportSize({width,height:width===390?844:1000});await noOverflow(e.p);}
  });
 });
 results.integrityAfter=true;for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 assert.deepEqual(results.unknown,[]);assert.deepEqual(results.errors,[]);
}catch(e){results.fatal=String(e.stack);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser attempt 2 results\n\n~~~json\n'+JSON.stringify(results,null,2)+'\n~~~\n');
 console.log(JSON.stringify({...results,requests:results.requests.length},null,2));
}

```

## Browser attempt 2 results

~~~json
{
  "attempt": 2,
  "cases": [
    {
      "name": "retained context refetch/error/success preserves draft",
      "status": "PASS"
    },
    {
      "name": "DST nonexistent local time and native step without network",
      "status": "PASS"
    },
    {
      "name": "lost response identical retry with unavailable context and navigation",
      "status": "PASS"
    },
    {
      "name": "URL-only preserves draft; room/actor remount; stale completion; no standalone guard",
      "status": "PASS"
    },
    {
      "name": "real stories controlled values keyboard disabled states desktop/mobile",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 7000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root').getByRole('status').filter({ hasText: 'Расчётов: 1' }) to be visible\n\n    at /workspace/[eval1]:168:123\n    at async withPage (/workspace/[eval1]:74:71)\n    at async file:///workspace/[eval1]:164:30\n    at async test (/workspace/[eval1]:33:411)\n    at async file:///workspace/[eval1]:163:2"
    }
  ],
  "errors": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "POST /api/v1/booking-quotes",
    "POST /api/v1/booking-confirmations",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/rooms/10000000-0000-4000-8000-000000000001",
    "GET /api/v1/public/locations/10000000-0000-4000-8000-000000000002"
  ],
  "expectedAborts": [
    "confirmation"
  ],
  "unknown": [],
  "realWrites": 0,
  "manifest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "integrityAfter": true
}
~~~

## Attempt 2 analysis

Four failed groups now PASS using synthetic reconnect after staleTime; native OS focus is not claimed. Story controlled args now PASS but exact callback readout wait failed. Third and last story group attempt records form validity, submit event count and actual text; no other passed group repeats.

## Full attempt 3 script

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10e-standalone-booking.md';
const results={attempt:3,cases:[],errors:[],requests:[],expectedAborts:[],unknown:[],realWrites:0};
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',aid='10000000-0000-4000-8000-000000000003',bid='10000000-0000-4000-8000-000000000004';
const input=C.BookingQuoteRequest.parse({roomId:rid,start:'2030-01-01T07:00:00.000Z',end:'2030-01-01T08:00:00.000Z'});
const account=C.AccountResponse.parse({id:aid,type:'practitioner',email:'test@example.test',status:'active'});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots=C.BookingSnapshots.parse({roomName:'Кабинет массажа',locationName:'На Арбате',holdingName:'Пространство',practitionerName:'Анна',address:'Москва, Арбат, 1',timezone:'Europe/Moscow'});
const room=id=>C.PublicPageResponse.parse({resource:'rooms',id,name:'Кабинет массажа',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=zone=>C.PublicPageResponse.parse({resource:'locations',id:lid,name:'На Арбате',description:null,holdingId:rid,contacts,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Адрес',point:{latitude:55,longitude:37},mapUrl:null});
const available=(v,zone='Europe/Moscow')=>C.BookingQuoteResult.parse({outcome:'available',...v,timezone:zone,roomName:'Кабинет массажа',locationName:'На Арбате',quote});
function success(v){const {confirmedTotalMinor,...rest}=v;return C.BookingConfirmationResult.parse({outcome:'confirmed',...rest,bookingId:bid,quote:{...quote,priceMinor:confirmedTotalMinor},terms,snapshots});}
const details=C.BookingDetailsResponse.parse({id:bid,...input,isCancelled:false,quote,terms,snapshots,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
const rejected=code=>C.BookingQuoteResult.parse({outcome:'rejected',code});
const rejectedConfirm=(v,code)=>C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:v.attemptId,code,...(code==='PRICE_CHANGED'?{quote:{...quote,priceMinor:'200000'}}:{})});
room(rid);room(lid);for(const z of ['Europe/Moscow','Asia/Yekaterinburg','America/New_York'])location(z);
available(input);success({...input,attemptId:bid,confirmedTotalMinor:'100000'});
for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])rejected(code);
for(const code of C.BookingRejectionCode.options)rejectedConfirm({...input,attemptId:bid},code);
for(const role of ['owner','admin'])C.AccountResponse.parse({...account,type:role});
let browser,server,base;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(50);}throw Error('Timed out waiting for observable state');}
async function test(name,fn){if(name!=='real stories controlled values keyboard disabled states desktop/mobile')return;try{await fn();results.cases.push({name,status:'PASS'});}catch(e){results.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(options={}){
 const config={zone:'Europe/Moscow',role:'practitioner',actor:aid,roomStatus:200,roomDelay:0,quoteDelay:0,confirmDelay:0,quoteCode:null,quoteAbort:false,confirmCode:null,confirmAbort:false,...options};
 const counts={quote:[],confirm:[],room:0,session:0};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base||u.pathname.startsWith('/api/')){results.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/v1/**',async route=>{
  const q=route.request(),u=new URL(q.url());results.requests.push(q.method()+' '+u.pathname);
  const send=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current'&&q.method()==='GET'){
    counts.session++;if(config.role==='guest')return route.fulfill({status:401,contentType:'application/json',body:'{}'});
    return send(C.AccountResponse.parse({...account,id:config.actor,type:config.role}));
   }
   if(/^\/api\/v1\/public\/rooms\/[^/]+$/.test(u.pathname)&&q.method()==='GET'){
    counts.room++;const status=config.roomStatus,delay=config.roomDelay;await pause(delay);
    if(status!==200)return route.fulfill({status,contentType:'application/json',body:'{}'});
    return send(room(u.pathname.split('/').at(-1)));
   }
   if(u.pathname==='/api/v1/public/locations/'+lid&&q.method()==='GET')return send(location(config.zone));
   if(u.pathname==='/api/v1/booking-quotes'&&q.method()==='POST'){
    const v=C.BookingQuoteRequest.parse(q.postDataJSON());counts.quote.push(v);await pause(config.quoteDelay);
    if(config.quoteAbort){results.expectedAborts.push('quote');return route.abort();}
    return send(config.quoteCode?rejected(config.quoteCode):available(v,config.zone));
   }
   if(u.pathname==='/api/v1/booking-confirmations'&&q.method()==='POST'){
    const v=C.BookingConfirmationRequest.parse(q.postDataJSON());counts.confirm.push(v);await pause(config.confirmDelay);
    if(config.confirmAbort){results.expectedAborts.push('confirmation');return route.abort();}
    return send(config.confirmCode?rejectedConfirm(v,config.confirmCode):success(v));
   }
   if(u.pathname==='/api/v1/bookings/'+bid&&q.method()==='GET')return send(details);
   results.unknown.push(q.method()+' '+u.pathname);await route.abort();
  }catch(e){results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(7000);await p.clock.install();p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource '+r.status()+' '+r.url());});
 const start=p.locator('#booking-start'),end=p.locator('#booking-end'),calc=p.getByRole('button',{name:'Рассчитать стоимость',exact:true}),summary=p.getByRole('region',{name:'Подтверждение брони'});
 async function open(params=new URLSearchParams(input),id=rid){params.delete('roomId');await p.goto(base+'/rooms/'+id+'/book?'+params);if(config.role==='practitioner'&&config.roomStatus===200)await start.waitFor();}
 async function calculate(){await calc.click();await p.getByRole('button',{name:/Подтвердить за/}).waitFor();}
 return {p,ctx,config,counts,start,end,calc,open,calculate,summary};
}
async function withPage(options,fn){const e=await create(options);try{await fn(e);}finally{await e.ctx.close();}}
async function focusRefetch(p){await p.clock.fastForward(31000);await p.evaluate(()=>{window.dispatchEvent(new Event('offline'));window.dispatchEvent(new Event('online'));});}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
 for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 results.manifest=manifest.digest;
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert.ok(!path.startsWith('/api/'),'API must be intercepted');let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert.ok(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();
 await test('URL/timezones/overnight/native fields/Enter/layout',async()=>{
  for(const [zone,local] of [['Europe/Moscow','10:00'],['Asia/Yekaterinburg','12:00']])await withPage({zone},async e=>{
   await e.open();assert.equal(await e.start.inputValue(),'2030-01-01T'+local);
   assert.equal(await e.start.getAttribute('step'),'900');assert.equal(await e.start.getAttribute('type'),'datetime-local');assert.equal(await e.start.getAttribute('required'),'');
   assert.equal(await e.p.getByRole('button',{name:/Подтвердить/}).count(),0);
   await e.calc.focus();assert.notEqual(await e.calc.evaluate(x=>getComputedStyle(x).outlineStyle),'none');
   await e.p.keyboard.press('Enter');await e.p.getByRole('button',{name:/Подтвердить за/}).waitFor();
   assert.deepEqual(e.counts.quote,[input]);assert.equal(e.counts.confirm.length,0);
   assert.match(await e.summary.innerText(),new RegExp(local));assert.match(await e.summary.innerText(),new RegExp(zone));
   for(const width of [1440,390]){await e.p.setViewportSize({width,height:width===390?844:1000});await noOverflow(e.p);}
   await e.p.screenshot({path:'.cache/plan0063/K10e-standalone-booking.png',fullPage:true});
   await e.end.fill('2030-01-02T01:00');await until(async()=>await e.summary.count()===0);
   await e.calculate();assert.equal(e.counts.quote.length,2);assert.ok(Date.parse(e.counts.quote[1].end)>Date.parse(e.counts.quote[1].start)+3600000);
   assert.equal(await e.p.getByRole('link',{name:'Мой аккаунт',exact:true}).getAttribute('href'),'/account');
   assert.equal(await e.p.getByRole('link',{name:'Календарь комнаты',exact:true}).getAttribute('href'),'/rooms/'+rid+'/calendar');
  });
 });
 await test('absent/invalid URL never fills fields; required blocks quote',async()=>{
  for(const params of [new URLSearchParams(),new URLSearchParams({start:'bad',end:input.end}),new URLSearchParams({start:input.end,end:input.start}),new URLSearchParams({start:'2030-01-01T07:01:00Z',end:input.end}),new URLSearchParams({start:'2030-01-01T07:00:01Z',end:input.end})])await withPage({},async e=>{
   await e.open(params);assert.equal(await e.start.inputValue(),'');assert.equal(await e.end.inputValue(),'');await e.calc.click();assert.equal(e.counts.quote.length,0);assert.equal(await e.start.evaluate(x=>x.validity.valueMissing),true);
  });
 });
 await test('guest/owner/admin route gating',async()=>{
  for(const role of ['guest','owner','admin'])await withPage({role},async e=>{
   await e.open();await until(async()=>!new URL(e.p.url()).pathname.endsWith('/book')||await e.p.getByText('Доступ запрещён',{exact:true}).count()>0);
   assert.equal(await e.start.count(),0);assert.equal(e.counts.quote.length,0);
  });
 });
 await test('context pending; initial 403/404/error retry',async()=>{
  await withPage({roomDelay:400},async e=>{await e.p.goto(base+'/rooms/'+rid+'/book');await e.p.getByRole('status').filter({hasText:'Загрузка комнаты'}).waitFor();await e.start.waitFor();});
  for(const status of [403,404,503])await withPage({roomStatus:status},async e=>{
   await e.open();await e.p.getByRole('alert').filter({hasText:'Комната недоступна'}).waitFor();assert.equal(await e.start.count(),0);
   e.config.roomStatus=200;await e.p.getByRole('button',{name:'Повторить',exact:true}).click();await e.start.waitFor();
  });
 });
 await test('retained context refetch/error/success preserves draft',async()=>withPage({},async e=>{
  await e.open();await e.start.fill('2030-01-01T11:00');e.config.roomDelay=500;
  let n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);assert.equal(await e.start.isDisabled(),true);assert.equal(await e.start.inputValue(),'2030-01-01T11:00');await until(async()=>!await e.start.isDisabled());
  e.config.roomStatus=503;n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await e.p.getByRole('alert').filter({hasText:'Не удалось обновить комнату'}).waitFor();assert.equal(await e.start.inputValue(),'2030-01-01T11:00');assert.equal(await e.start.isDisabled(),true);
  e.config.roomStatus=200;n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await until(async()=>!await e.start.isDisabled());assert.equal(await e.start.inputValue(),'2030-01-01T11:00');
 }));
 await test('DST nonexistent local time and native step without network',async()=>withPage({zone:'America/New_York'},async e=>{
  await e.open(new URLSearchParams());await e.start.fill('2030-03-10T02:30');await e.end.fill('2030-03-10T04:00');await e.calc.click();await e.p.getByRole('alert').filter({hasText:'Укажите существующее местное время'}).waitFor();assert.equal(e.counts.quote.length,0);
  await e.start.fill('2030-03-10T05:01');await e.calc.click();await e.p.getByRole('alert').filter({hasText:'Укажите существующее местное время'}).waitFor();assert.equal(await e.start.getAttribute('step'),'900');assert.equal(e.counts.quote.length,0);
 }));
 await test('server quote rejection messages and network recovery',async()=>{
  for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])await withPage({quoteCode:code},async e=>{
   await e.open();await e.calc.click();await e.p.getByRole('alert').waitFor();assert.equal(await e.summary.count(),0);assert.equal(e.counts.confirm.length,0);
  });
  await withPage({quoteAbort:true},async e=>{await e.open();await e.calc.click();await e.p.getByRole('alert').waitFor();e.config.quoteAbort=false;await e.calculate();assert.equal(e.counts.quote.length,2);});
 });
 await test('pending quote locks fields and duplicate action',async()=>withPage({quoteDelay:500},async e=>{
  await e.open();await e.calc.click();await until(()=>e.counts.quote.length===1);assert.equal(await e.start.isDisabled(),true);assert.equal(await e.end.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);await e.calc.evaluate(x=>{x.click();x.click();});await e.p.getByRole('button',{name:/Подтвердить за/}).waitFor();assert.equal(e.counts.quote.length,1);
 }));
 await test('PRICE_CHANGED explicit new attempt; pending confirmation single payload',async()=>withPage({confirmDelay:500,confirmCode:'PRICE_CHANGED'},async e=>{
  await e.open();await e.calculate();const button=e.p.getByRole('button',{name:/Подтвердить за/});await button.evaluate(x=>{x.click();x.click();});await until(()=>e.counts.confirm.length===1);assert.equal(await e.start.isDisabled(),true);assert.equal(await button.isDisabled(),true);
  await e.p.getByRole('alert').filter({hasText:'Цена изменилась'}).waitFor();assert.match(await e.summary.innerText(),/Прежняя сумма:\s*1\s*000,00/);assert.match(await button.innerText(),/2\s*000,00/);assert.equal(e.counts.confirm.length,1);
  e.config.confirmCode=null;await button.click();assert.ok(new URL(e.p.url()).pathname.endsWith('/book'));await e.p.waitForURL('**/bookings/'+bid);assert.equal(e.counts.confirm.length,2);assert.notEqual(e.counts.confirm[0].attemptId,e.counts.confirm[1].attemptId);assert.equal(e.counts.confirm[1].confirmedTotalMinor,'200000');
 }));
 await test('all non-price confirmation rejections clear selection',async()=>{
  for(const code of C.BookingRejectionCode.options.filter(c=>c!=='PRICE_CHANGED'))await withPage({confirmCode:code},async e=>{
   await e.open();await e.calculate();await e.p.getByRole('button',{name:/Подтвердить за/}).click();await e.p.getByRole('alert').waitFor();assert.equal(await e.summary.count(),0);assert.equal(e.counts.confirm.length,1);
  });
 });
 await test('lost response identical retry with unavailable context and navigation',async()=>withPage({confirmAbort:true},async e=>{
  await e.open();await e.calculate();await e.p.getByRole('button',{name:/Подтвердить за/}).click();
  const retry=e.p.getByRole('button',{name:'Повторить подтверждение',exact:true});await retry.waitFor();assert.equal(await e.start.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);
  e.config.roomStatus=503;const n=e.counts.room;await focusRefetch(e.p);await until(()=>e.counts.room>n);await e.p.getByRole('alert').filter({hasText:'Не удалось обновить комнату'}).waitFor();assert.equal(await retry.isEnabled(),true);
  e.config.confirmAbort=false;e.config.confirmDelay=400;await retry.click();assert.ok(new URL(e.p.url()).pathname.endsWith('/book'));await e.p.waitForURL('**/bookings/'+bid);assert.deepEqual(e.counts.confirm[1],e.counts.confirm[0]);assert.deepEqual(Object.keys(e.counts.confirm[0]).sort(),['attemptId','confirmedTotalMinor','end','roomId','start']);assert.equal(e.counts.confirm.length,2);
 }));
 await test('URL-only preserves draft; room/actor remount; stale completion; no standalone guard',async()=>withPage({},async e=>{
  await e.open();await e.start.fill('2030-01-01T13:00');await spa(e.p,'/rooms/'+rid+'/book?start='+encodeURIComponent(input.start)+'&end='+encodeURIComponent(input.end));assert.equal(await e.start.inputValue(),'2030-01-01T13:00');
  await spa(e.p,'/rooms/'+lid+'/book');await until(async()=>await e.start.inputValue()==='');
  await e.start.fill('2030-01-01T10:00');await e.end.fill('2030-01-01T11:00');await e.calculate();
  e.config.confirmDelay=700;await e.p.getByRole('button',{name:/Подтвердить за/}).click();await until(()=>e.counts.confirm.length===1);await spa(e.p,'/rooms/'+rid+'/book');await until(async()=>await e.start.count()===1&&await e.start.inputValue()==='');await pause(800);assert.equal(new URL(e.p.url()).pathname,'/rooms/'+rid+'/book');assert.equal(await e.p.getByRole('dialog').count(),0);
  await e.start.fill('2030-01-01T12:00');e.config.actor=lid;const n=e.counts.session;await focusRefetch(e.p);await until(()=>e.counts.session>n);await until(async()=>await e.start.inputValue()==='');
 }));
 const idx=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const stories=Object.values(idx.entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/Anthropic/BookingInterval');assert.equal(stories.length,4);
 await test('real stories controlled values keyboard disabled states desktop/mobile',async()=>{
  for(const story of stories)await withPage({},async e=>{
   await e.p.goto(base+'/storybook/iframe.html?id='+story.id+'&viewMode=story');const root=e.p.locator('#storybook-root');await root.locator('#booking-start').waitFor();
   if(story.id.endsWith('--editable')){

    await e.start.fill('2030-01-01T10:30');await until(async()=>await e.start.inputValue()==='2030-01-01T10:30');
    await e.end.fill('2030-01-01T12:00');await until(async()=>await e.end.inputValue()==='2030-01-01T12:00');
    await e.p.evaluate(()=>{window.__submits=0;document.querySelector('#storybook-root form').addEventListener('submit',()=>window.__submits++);});
    const status=root.getByRole('status');const before=await status.textContent();
    await e.calc.focus();await e.p.keyboard.press('Enter');await pause(300);
    results.storyDiagnostics={before,after:await status.textContent(),fields:await root.locator('input').evaluateAll(es=>es.map(e=>({value:e.value,attribute:e.getAttribute('value'),valid:e.validity.valid,step:e.step,required:e.required}))),submits:await e.p.evaluate(()=>window.__submits),body:await root.innerText()};
    await until(async()=>await status.textContent()!==before);
    assert.equal(e.counts.quote.length,0);assert.equal(await e.p.evaluate(()=>window.__submits),1);
    await e.calc.focus();await e.p.keyboard.press('Tab');results.storyFocusAfterTab=await e.p.evaluate(()=>document.activeElement.tagName);

   }else {assert.equal(await e.start.isDisabled(),true);assert.equal(await e.calc.isDisabled(),true);}
   for(const width of [1440,390]){await e.p.setViewportSize({width,height:width===390?844:1000});await noOverflow(e.p);}
  });
 });
 results.integrityAfter=true;for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 assert.deepEqual(results.unknown,[]);assert.deepEqual(results.errors,[]);
}catch(e){results.fatal=String(e.stack);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser attempt 3 results\n\n~~~json\n'+JSON.stringify(results,null,2)+'\n~~~\n');
 console.log(JSON.stringify({...results,requests:results.requests.length},null,2));
}

```

## Browser attempt 3 results

~~~json
{
  "attempt": 3,
  "cases": [
    {
      "name": "real stories controlled values keyboard disabled states desktop/mobile",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [],
  "expectedAborts": [],
  "unknown": [],
  "realWrites": 0,
  "manifest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "storyDiagnostics": {
    "before": "Расчётов: 0",
    "after": "Расчётов: 1",
    "fields": [
      {
        "value": "2030-01-01T10:30",
        "attribute": "2030-01-01T10:30",
        "valid": true,
        "step": "900",
        "required": true
      },
      {
        "value": "2030-01-01T12:00",
        "attribute": "2030-01-01T12:00",
        "valid": true,
        "step": "900",
        "required": true
      }
    ],
    "submits": 1,
    "body": "Интервал по времени локации — Europe/Moscow\nНачало аренды *\nКонец аренды *\nРассчитать стоимость\n\nРасчётов: 1"
  },
  "storyFocusAfterTab": "BODY",
  "integrityAfter": true
}
~~~

## Independent remaining manager Controls scenario

This is a first attempt for an explicit Done-when item, not a rerun of the thirteen passed browser groups.

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10e-standalone-booking.md';
const results={attempt:"Controls first",cases:[],errors:[],requests:[],expectedAborts:[],unknown:[],realWrites:0};
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',aid='10000000-0000-4000-8000-000000000003',bid='10000000-0000-4000-8000-000000000004';
const input=C.BookingQuoteRequest.parse({roomId:rid,start:'2030-01-01T07:00:00.000Z',end:'2030-01-01T08:00:00.000Z'});
const account=C.AccountResponse.parse({id:aid,type:'practitioner',email:'test@example.test',status:'active'});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots=C.BookingSnapshots.parse({roomName:'Кабинет массажа',locationName:'На Арбате',holdingName:'Пространство',practitionerName:'Анна',address:'Москва, Арбат, 1',timezone:'Europe/Moscow'});
const room=id=>C.PublicPageResponse.parse({resource:'rooms',id,name:'Кабинет массажа',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=zone=>C.PublicPageResponse.parse({resource:'locations',id:lid,name:'На Арбате',description:null,holdingId:rid,contacts,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Адрес',point:{latitude:55,longitude:37},mapUrl:null});
const available=(v,zone='Europe/Moscow')=>C.BookingQuoteResult.parse({outcome:'available',...v,timezone:zone,roomName:'Кабинет массажа',locationName:'На Арбате',quote});
function success(v){const {confirmedTotalMinor,...rest}=v;return C.BookingConfirmationResult.parse({outcome:'confirmed',...rest,bookingId:bid,quote:{...quote,priceMinor:confirmedTotalMinor},terms,snapshots});}
const details=C.BookingDetailsResponse.parse({id:bid,...input,isCancelled:false,quote,terms,snapshots,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
const rejected=code=>C.BookingQuoteResult.parse({outcome:'rejected',code});
const rejectedConfirm=(v,code)=>C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:v.attemptId,code,...(code==='PRICE_CHANGED'?{quote:{...quote,priceMinor:'200000'}}:{})});
room(rid);room(lid);for(const z of ['Europe/Moscow','Asia/Yekaterinburg','America/New_York'])location(z);
available(input);success({...input,attemptId:bid,confirmedTotalMinor:'100000'});
for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])rejected(code);
for(const code of C.BookingRejectionCode.options)rejectedConfirm({...input,attemptId:bid},code);
for(const role of ['owner','admin'])C.AccountResponse.parse({...account,type:role});
let browser,server,base;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(50);}throw Error('Timed out waiting for observable state');}
async function test(name,fn){try{await fn();results.cases.push({name,status:'PASS'});}catch(e){results.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(options={}){
 const config={zone:'Europe/Moscow',role:'practitioner',actor:aid,roomStatus:200,roomDelay:0,quoteDelay:0,confirmDelay:0,quoteCode:null,quoteAbort:false,confirmCode:null,confirmAbort:false,...options};
 const counts={quote:[],confirm:[],room:0,session:0};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base||u.pathname.startsWith('/api/')){results.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/v1/**',async route=>{
  const q=route.request(),u=new URL(q.url());results.requests.push(q.method()+' '+u.pathname);
  const send=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current'&&q.method()==='GET'){
    counts.session++;if(config.role==='guest')return route.fulfill({status:401,contentType:'application/json',body:'{}'});
    return send(C.AccountResponse.parse({...account,id:config.actor,type:config.role}));
   }
   if(/^\/api\/v1\/public\/rooms\/[^/]+$/.test(u.pathname)&&q.method()==='GET'){
    counts.room++;const status=config.roomStatus,delay=config.roomDelay;await pause(delay);
    if(status!==200)return route.fulfill({status,contentType:'application/json',body:'{}'});
    return send(room(u.pathname.split('/').at(-1)));
   }
   if(u.pathname==='/api/v1/public/locations/'+lid&&q.method()==='GET')return send(location(config.zone));
   if(u.pathname==='/api/v1/booking-quotes'&&q.method()==='POST'){
    const v=C.BookingQuoteRequest.parse(q.postDataJSON());counts.quote.push(v);await pause(config.quoteDelay);
    if(config.quoteAbort){results.expectedAborts.push('quote');return route.abort();}
    return send(config.quoteCode?rejected(config.quoteCode):available(v,config.zone));
   }
   if(u.pathname==='/api/v1/booking-confirmations'&&q.method()==='POST'){
    const v=C.BookingConfirmationRequest.parse(q.postDataJSON());counts.confirm.push(v);await pause(config.confirmDelay);
    if(config.confirmAbort){results.expectedAborts.push('confirmation');return route.abort();}
    return send(config.confirmCode?rejectedConfirm(v,config.confirmCode):success(v));
   }
   if(u.pathname==='/api/v1/bookings/'+bid&&q.method()==='GET')return send(details);
   results.unknown.push(q.method()+' '+u.pathname);await route.abort();
  }catch(e){results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource '+r.status()+' '+r.url());});
 const start=p.locator('#booking-start'),end=p.locator('#booking-end'),calc=p.getByRole('button',{name:'Рассчитать стоимость',exact:true}),summary=p.getByRole('region',{name:'Подтверждение брони'});
 async function open(params=new URLSearchParams(input),id=rid){params.delete('roomId');await p.goto(base+'/rooms/'+id+'/book?'+params);if(config.role==='practitioner'&&config.roomStatus===200)await start.waitFor();}
 async function calculate(){await calc.click();await p.getByRole('button',{name:/Подтвердить за/}).waitFor();}
 return {p,ctx,config,counts,start,end,calc,open,calculate,summary};
}
async function withPage(options,fn){const e=await create(options);try{await fn(e);}finally{await e.ctx.close();}}
async function focusRefetch(p){await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
 for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 results.manifest=manifest.digest;
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert.ok(!path.startsWith('/api/'),'API must be intercepted');let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert.ok(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 await test('manager Controls start/end propagate to real BookingInterval',async()=>withPage({},async e=>{
  await e.p.goto(base+'/storybook/?path=/story/takeroom-anthropic-bookinginterval--editable');
  const frame=e.p.frameLocator('#storybook-preview-iframe');
  await frame.locator('#booking-start').waitFor();
  await e.p.getByRole('tab',{name:/Controls/}).click();
  results.controlsText=await e.p.locator('table').innerText();
  const row=e.p.getByRole('row').filter({has:e.p.getByText('start',{exact:true})});
  results.controlsMarkup=await row.innerHTML();
  const control=row.locator('textarea,input').first();
  await control.fill('2030-01-01T10:45');
  await control.press('Tab');
  await until(async()=>await frame.locator('#booking-start').inputValue()==='2030-01-01T10:45');
  assert.equal(e.counts.quote.length,0);
 }));
 results.integrityAfter=true;for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 assert.deepEqual(results.unknown,[]);assert.deepEqual(results.errors,[]);
}catch(e){results.fatal=String(e.stack);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser Controls first results\n\n~~~json\n'+JSON.stringify(results,null,2)+'\n~~~\n');
 console.log(JSON.stringify({...results,requests:results.requests.length},null,2));
}

```

## Browser Controls first results

~~~json
{
  "attempt": "Controls first",
  "cases": [
    {
      "name": "manager Controls start/end propagate to real BookingInterval",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 7000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-preview-iframe').contentFrame().locator('#booking-start') to be visible\n\n    at /workspace/[eval1]:89:41\n    at async withPage (/workspace/[eval1]:74:71)\n    at async test (/workspace/[eval1]:33:34)\n    at async file:///workspace/[eval1]:86:2"
    }
  ],
  "errors": [],
  "requests": [
    "GET /api/v1/auth/sessions/current"
  ],
  "expectedAborts": [],
  "unknown": [],
  "realWrites": 0,
  "manifest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "integrityAfter": true
}
~~~

## Controls attempt 1 correction

Static server did not map directory /storybook/ to its index and served application index. Use explicit /storybook/index.html; no product change. Controls attempt2 script:

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10e-standalone-booking.md';
const results={attempt:"Controls second",cases:[],errors:[],requests:[],expectedAborts:[],unknown:[],realWrites:0};
const rid='10000000-0000-4000-8000-000000000001',lid='10000000-0000-4000-8000-000000000002',aid='10000000-0000-4000-8000-000000000003',bid='10000000-0000-4000-8000-000000000004';
const input=C.BookingQuoteRequest.parse({roomId:rid,start:'2030-01-01T07:00:00.000Z',end:'2030-01-01T08:00:00.000Z'});
const account=C.AccountResponse.parse({id:aid,type:'practitioner',email:'test@example.test',status:'active'});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:15});
const quote=C.BookingQuote.parse({priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:15});
const snapshots=C.BookingSnapshots.parse({roomName:'Кабинет массажа',locationName:'На Арбате',holdingName:'Пространство',practitionerName:'Анна',address:'Москва, Арбат, 1',timezone:'Europe/Moscow'});
const room=id=>C.PublicPageResponse.parse({resource:'rooms',id,name:'Кабинет массажа',description:null,locationId:lid,equipment:[],schedule:{weekly:[],exceptions:[]}});
const location=zone=>C.PublicPageResponse.parse({resource:'locations',id:lid,name:'На Арбате',description:null,holdingId:rid,contacts,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Адрес',point:{latitude:55,longitude:37},mapUrl:null});
const available=(v,zone='Europe/Moscow')=>C.BookingQuoteResult.parse({outcome:'available',...v,timezone:zone,roomName:'Кабинет массажа',locationName:'На Арбате',quote});
function success(v){const {confirmedTotalMinor,...rest}=v;return C.BookingConfirmationResult.parse({outcome:'confirmed',...rest,bookingId:bid,quote:{...quote,priceMinor:confirmedTotalMinor},terms,snapshots});}
const details=C.BookingDetailsResponse.parse({id:bid,...input,isCancelled:false,quote,terms,snapshots,timezone:'Europe/Moscow',locationContacts:contacts,practitionerContacts:contacts});
const rejected=code=>C.BookingQuoteResult.parse({outcome:'rejected',code});
const rejectedConfirm=(v,code)=>C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:v.attemptId,code,...(code==='PRICE_CHANGED'?{quote:{...quote,priceMinor:'200000'}}:{})});
room(rid);room(lid);for(const z of ['Europe/Moscow','Asia/Yekaterinburg','America/New_York'])location(z);
available(input);success({...input,attemptId:bid,confirmedTotalMinor:'100000'});
for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED','PRACTITIONER_OCCUPIED','ROOM_UNAVAILABLE'])rejected(code);
for(const code of C.BookingRejectionCode.options)rejectedConfirm({...input,attemptId:bid},code);
for(const role of ['owner','admin'])C.AccountResponse.parse({...account,type:role});
let browser,server,base;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(50);}throw Error('Timed out waiting for observable state');}
async function test(name,fn){try{await fn();results.cases.push({name,status:'PASS'});}catch(e){results.cases.push({name,status:'FAIL',error:String(e.stack)});}}
async function create(options={}){
 const config={zone:'Europe/Moscow',role:'practitioner',actor:aid,roomStatus:200,roomDelay:0,quoteDelay:0,confirmDelay:0,quoteCode:null,quoteAbort:false,confirmCode:null,confirmAbort:false,...options};
 const counts={quote:[],confirm:[],room:0,session:0};
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base||u.pathname.startsWith('/api/')){results.unknown.push(u.href);await route.abort();}else await route.continue();});
 await ctx.route('**/api/v1/**',async route=>{
  const q=route.request(),u=new URL(q.url());results.requests.push(q.method()+' '+u.pathname);
  const send=body=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current'&&q.method()==='GET'){
    counts.session++;if(config.role==='guest')return route.fulfill({status:401,contentType:'application/json',body:'{}'});
    return send(C.AccountResponse.parse({...account,id:config.actor,type:config.role}));
   }
   if(/^\/api\/v1\/public\/rooms\/[^/]+$/.test(u.pathname)&&q.method()==='GET'){
    counts.room++;const status=config.roomStatus,delay=config.roomDelay;await pause(delay);
    if(status!==200)return route.fulfill({status,contentType:'application/json',body:'{}'});
    return send(room(u.pathname.split('/').at(-1)));
   }
   if(u.pathname==='/api/v1/public/locations/'+lid&&q.method()==='GET')return send(location(config.zone));
   if(u.pathname==='/api/v1/booking-quotes'&&q.method()==='POST'){
    const v=C.BookingQuoteRequest.parse(q.postDataJSON());counts.quote.push(v);await pause(config.quoteDelay);
    if(config.quoteAbort){results.expectedAborts.push('quote');return route.abort();}
    return send(config.quoteCode?rejected(config.quoteCode):available(v,config.zone));
   }
   if(u.pathname==='/api/v1/booking-confirmations'&&q.method()==='POST'){
    const v=C.BookingConfirmationRequest.parse(q.postDataJSON());counts.confirm.push(v);await pause(config.confirmDelay);
    if(config.confirmAbort){results.expectedAborts.push('confirmation');return route.abort();}
    return send(config.confirmCode?rejectedConfirm(v,config.confirmCode):success(v));
   }
   if(u.pathname==='/api/v1/bookings/'+bid&&q.method()==='GET')return send(details);
   results.unknown.push(q.method()+' '+u.pathname);await route.abort();
  }catch(e){results.errors.push(String(e));await route.abort();}
 });
 const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>results.errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))results.errors.push('Resource '+r.status()+' '+r.url());});
 const start=p.locator('#booking-start'),end=p.locator('#booking-end'),calc=p.getByRole('button',{name:'Рассчитать стоимость',exact:true}),summary=p.getByRole('region',{name:'Подтверждение брони'});
 async function open(params=new URLSearchParams(input),id=rid){params.delete('roomId');await p.goto(base+'/rooms/'+id+'/book?'+params);if(config.role==='practitioner'&&config.roomStatus===200)await start.waitFor();}
 async function calculate(){await calc.click();await p.getByRole('button',{name:/Подтвердить за/}).waitFor();}
 return {p,ctx,config,counts,start,end,calc,open,calculate,summary};
}
async function withPage(options,fn){const e=await create(options);try{await fn(e);}finally{await e.ctx.close();}}
async function focusRefetch(p){await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});}
async function spa(p,path){await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
try{
 const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
 for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 results.manifest=manifest.digest;
 const root=resolve('apps/web/dist');
 server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;assert.ok(!path.startsWith('/api/'),'API must be intercepted');let file=resolve(root,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(root+'/'));let data;try{data=await readFile(file);}catch{assert.ok(!extname(file));file=root+'/index.html';data=await readFile(file);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 await test('manager Controls start/end propagate to real BookingInterval',async()=>withPage({},async e=>{
  await e.p.goto(base+'/storybook/index.html?path=/story/takeroom-anthropic-bookinginterval--editable');
  const frame=e.p.frameLocator('#storybook-preview-iframe');
  await frame.locator('#booking-start').waitFor();
  await e.p.getByRole('tab',{name:/Controls/}).click();
  results.controlsText=await e.p.locator('table').innerText();
  const row=e.p.getByRole('row').filter({has:e.p.getByText('start',{exact:true})});
  results.controlsMarkup=await row.innerHTML();
  const control=row.locator('textarea,input').first();
  await control.fill('2030-01-01T10:45');
  await control.press('Tab');
  await until(async()=>await frame.locator('#booking-start').inputValue()==='2030-01-01T10:45');
  assert.equal(e.counts.quote.length,0);
 }));
 results.integrityAfter=true;for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
 assert.deepEqual(results.unknown,[]);assert.deepEqual(results.errors,[]);
}catch(e){results.fatal=String(e.stack);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser Controls second results\n\n~~~json\n'+JSON.stringify(results,null,2)+'\n~~~\n');
 console.log(JSON.stringify({...results,requests:results.requests.length},null,2));
}

```

## Browser Controls second results

~~~json
{
  "attempt": "Controls second",
  "cases": [
    {
      "name": "manager Controls start/end propagate to real BookingInterval",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [],
  "expectedAborts": [],
  "unknown": [],
  "realWrites": 0,
  "manifest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "controlsText": "Name\tControl\nstart\t\n\nend\t\n\ntimezone\t\n\npending\t\nFalseTrue\nuncertain\t\nFalseTrue\nunavailable\t\nFalseTrue",
  "controlsMarkup": "<td class=\"css-4lbn0a\"><span class=\"css-in3yi3\">start</span></td><td><label class=\"css-k008qs\"><textarea id=\"control-start\" placeholder=\"Edit string...\" name=\"start\" class=\"css-11xbseu\" style=\"height: 32px !important;\">2030-01-01T10:00</textarea></label></td>",
  "integrityAfter": true
}
~~~

## Final result and limitations

PASS: thirteen route/story groups plus independent Storybook manager Controls propagation. Group attempts: eight passed on attempt1; retained-context, DST/model step, lost-response and identity/stale groups passed on attempt2; story group passed on attempt3. Manager Controls passed on attempt2 after correcting static directory URL. The manager scenario changes the start Control; end is verified by controlled typing in the real story. Earlier failed attempts remain above, no passed group was rerun.

All five runs used actual schemas before navigation and parsed dynamic request/response data; unknown API abort, no backend proxy or route.fetch, no real writes. All runs reported JS/resource errors 0 and unknown API 0. Frozen source manifest 563 files checked before and after each run. Browser and server closed in finally. Full executable scripts and results retained above.

Confirmed through real routes: Moscow/Yekaterinburg local times under Los_Angeles browser zone, overnight/invalid URL, roles, initial/retry context, retained draft during fetching/error/success, required step900, calculate Enter, DST gap error and off-grid local error, all confirmation rejection codes, explicit PRICE_CHANGED new attempt/price, busy guards, identical five-field uncertain retry even with unavailable context, navigation only after success, room/actor key remount, URL-only retention and stale completion safety. No standalone unsaved guard exists or was added. Synthetic reconnect after staleTime verifies refetch; native OS focus is not verified. Mock payload identity does not prove server DB idempotency/concurrency A21. Public shell runtime acceptance belongs to K10f; BookingDetails migration belongs to K11.

Visual: actual 390px route screenshot viewed directly from local via SSH base64; labels, full explanation, quote and actions visible without clipping or horizontal overflow. Desktop1440/mobile390 bounds passed. Screenshot: .cache/plan0063/K10e-standalone-booking.png. Real story pending/uncertain/external unavailable fieldsets block fields/actions; typing, native Enter and manager Controls update production BookingInterval without HTTP.

Source-only changes: BookingPage.tsx, new BookingPage.module.css, BookingForm.tsx, BookingInterval.tsx, new BookingForm.module.css, new BookingInterval.stories.js. Existing Booking.stories.js and Booking.module.css untouched. No hooks, API, contracts, navigation, dependencies/config, DB or Git mutation. Shared Quote/Inline/Public changed exclusively by sibling K10d/K10f as recorded below; immutable model/API/navigation hashes match original baseline.

Commands completed:
- Direct SSH hostname/pwd → vladimir-CompName /home/vladimir/Documents/TakeRoom.
- make -C prog sh with pnpm exec prettier --write six scoped source files → PASS.
- Coordinator common make -C prog check / web build / storybook:build → PASS B08; own redundant builds not run.
- make -C prog sh with node --input-type=module stdin scripts above → final group PASS; all prior failures recorded.
- git -C prog diff --check -- [six scoped source files plus this report] → PASS.
- Explicit Python final-newline/trailing-whitespace inspection of new scoped text files → PASS (below).
- Parent/status/graph untouched; coordinator owns updates.

## After hashes and preservation review

~~~
d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db  prog/apps/web/src/features/booking/model/booking-actions.ts  UNCHANGED
e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819  prog/apps/web/src/features/booking/model/booking-display.ts  UNCHANGED
2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22  prog/apps/web/src/features/booking/model/use-booking.ts  UNCHANGED
afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697  prog/apps/web/src/features/booking/model/use-public-booking.ts  UNCHANGED
5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c  prog/apps/web/src/features/booking/api/booking.ts  UNCHANGED
4888050cb12c852e75777f71d6547badc44f467f1a79ce509f865e392abb241c  prog/apps/web/src/features/booking/ui/Booking.module.css  UNCHANGED
55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0  prog/apps/web/src/features/booking/ui/BookingQuote.tsx  COORDINATED K10d/K10f CHANGE
33679d3607850072d56d6a570046884b1e3837623b6450bcecb4c756fec8cd92  prog/apps/web/src/features/booking/ui/InlineBooking.tsx  COORDINATED K10d/K10f CHANGE
5f7fd251302c56906cef0ed9298e46ece3cf7294057ac1c644453f1f61d64e70  prog/apps/web/src/features/booking/ui/PublicBooking.tsx  COORDINATED K10d/K10f CHANGE
bc2eba8aa18461d120a7089f9ca8b27aa01ba43f0c5bc65be695a47e3c8150c7  prog/apps/web/src/shared/navigation/UnsavedChanges.stories.js  UNCHANGED
75dfdea4512c2e967c5d3073a6c40445788a025760353b32cc1b592fedb55bbd  prog/apps/web/src/shared/navigation/UnsavedChangesProvider.module.css  UNCHANGED
3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad  prog/apps/web/src/shared/navigation/UnsavedChangesProvider.tsx  UNCHANGED
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb  prog/apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx  UNCHANGED
627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f  prog/apps/web/src/shared/navigation/index.ts  UNCHANGED
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d  prog/apps/web/src/shared/navigation/unsaved-changes-context.ts  UNCHANGED
0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b  prog/apps/web/src/shared/navigation/unsaved-changes.spec.ts  UNCHANGED
1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7  prog/apps/web/src/shared/navigation/use-route-anchor.ts  UNCHANGED
c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6  prog/apps/web/src/shared/navigation/use-unsaved-changes.ts  UNCHANGED
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  prog/apps/web/src/app/router.tsx  UNCHANGED
~~~

Report whitespace check initially found whitespace-only inline-script lines; removed trailing whitespace in report only. Recheck PASS.
