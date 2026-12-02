# K10d booking summary verification

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom.

Status: client/UI acceptance PASS; see Acceptance and mapping and full run history below.

## Immutable baseline

- apps/web/src/features/booking/model/use-booking.ts: 2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22
- apps/web/src/features/booking/model/booking-actions.ts: d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db
- apps/web/src/features/booking/model/booking-display.ts: e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819
- apps/web/src/features/booking/model/use-public-booking.ts: afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697
- apps/web/src/features/booking/api/booking.ts: 5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c
- apps/web/src/features/booking/ui/Booking.stories.js: f6baac049184970d44b0e066c7643b075a354b13bf9735174947a411cc57a0a4
- apps/web/src/features/booking/ui/Booking.module.css: 4888050cb12c852e75777f71d6547badc44f467f1a79ce509f865e392abb241c

Shared index prefix SHA256: be92a7760a42b2aca3cd32466891c191a097f232ffc512121ac82da53f12e4f4

## Exact inline probe 1

```javascript
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10d-booking-summary.md',results=[],errors=[],ledger=[],servers=[],contexts=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',actorId='33333333-3333-4333-8333-333333333333',bookingId='44444444-4444-4444-8444-444444444444';
const selection={roomId,start:'2030-11-05T18:30:00.000Z',end:'2030-11-05T20:00:00.000Z'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'12513',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:15,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:15});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Кабинет',description:null,equipment:[],schedule:{weekly:[],exceptions:[]},rentalTerms:terms});
const location=(zone)=>C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:actorId,name:'Пространство',description:null,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Садовая, 1',point:{longitude:60,latitude:55},mapUrl:null,contacts});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map(type=>[type,C.AccountResponse.parse({id:actorId,type,status:'active',email:'fixture@example.test'})]));
const failure=C.ApiError.parse({error:{code:'UNAVAILABLE',message:'Временная ошибка'}});
const list=C.LocationSearchResponse.parse({items:[],total:0}),links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=(s)=>C.BookingQuote.parse({priceMinor:s.price,currency:'RUB',durationMinutes:s.duration,servicingMinutes:s.service});
const quoteResult=(s,input=selection)=>C.BookingQuoteResult.parse(s.reject?{outcome:'rejected',code:s.reject}:{outcome:'available',...input,timezone:s.zone,roomName:room.name,locationName:location(s.zone).name,quote:quote(s)});
const snapshots=(zone)=>({roomName:room.name,locationName:'Пространство',holdingName:'Холдинг',practitionerName:'Мастер',address:'Садовая, 1',timezone:zone});
function confirmed(s,input){
 const {confirmedTotalMinor,...identity}=input;
 return C.BookingConfirmationResult.parse({outcome:'confirmed',...identity,bookingId,quote:quote({...s,price:confirmedTotalMinor}),terms,snapshots:snapshots(s.zone)});
}
function changed(s,input){return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'PRICE_CHANGED',quote:quote({...s,price:'15013'})});}
function details(s){return C.BookingDetailsResponse.parse({id:bookingId,...selection,isCancelled:false,quote:quote(s),terms,snapshots:snapshots(s.zone),timezone:s.zone,locationContacts:contacts,practitionerContacts:contacts});}
function availability(u,s){
 const resource=u.pathname.includes('/locations/')?'locations':'rooms';
 return C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?roomId:locId,locationId:locId,locationName:'Пространство',timezone:s.zone,serverNow:'2030-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:s.role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:s.service,busy:[],starts:[{start:selection.start,end:selection.end,state:s.available?'available':'unavailable'}]}],total:1,offset:0,limit:10});
}
async function serve(dir){
 const root=resolve(dir),server=createServer(async(req,res)=>{try{
  let path=resolve(root,'.'+new URL(req.url,'http://local').pathname);
  if(!path.startsWith(root+'/'))path=root+'/index.html';
  let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');res.end(body);
 }catch{res.writeHead(500).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
const until=async(fn)=>{for(let n=0;n<120;n++){if(await fn())return;await new Promise(r=>setTimeout(r,50))}assert.fail('Observed state timeout')};
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS',name)}catch(error){results.push({name,status:'FAIL',error:String(error.stack)});console.log('FAIL',name,error.message)}}
async function setup(base,{width=1440,zone='Asia/Yekaterinburg',role='practitioner'}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});contexts.push(ctx);
 const p=await ctx.newPage();p.setDefaultTimeout(7000);
 const s={zone,role,price:'12513',duration:90,service:15,reject:null,mode:'normal',quotes:[],confirms:[],available:true,contextError:false,sessionError:false,holdQuote:false,holdConfirm:false,releaseQuote:null,releaseConfirm:null};
 p.on('pageerror',e=>errors.push(String(e)));
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==base){errors.push('external '+u.href);return route.abort()}
  if(!u.pathname.startsWith('/api/v1/'))return route.continue();
  ledger.push({path:u.pathname,method:req.method()});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current')return json(role==='guest'||s.sessionError?failure:accounts[role],role==='guest'?401:s.sessionError?503:200);
   if(u.pathname==='/api/v1/booking-quotes'){
    const input=C.BookingQuoteRequest.parse(req.postDataJSON());s.quotes.push(input);
    if(s.holdQuote)await new Promise(r=>s.releaseQuote=r);
    return json(quoteResult(s,input));
   }
   if(u.pathname==='/api/v1/booking-confirmations'){
    const input=C.BookingConfirmationRequest.parse(req.postDataJSON());s.confirms.push(input);
    if(s.holdConfirm)await new Promise(r=>s.releaseConfirm=r);
    if(s.mode==='lost')return route.abort('failed');
    return json(s.mode==='changed'?changed(s,input):confirmed(s,input),s.mode==='changed'?409:200);
   }
   if(req.method()!=='GET')throw Error('Unexpected mutation');
   if(u.pathname.endsWith('/availability'))return json(availability(u,s));
   if(u.pathname==='/api/v1/public/rooms/'+roomId)return json(s.contextError?failure:room,s.contextError?503:200);
   if(u.pathname==='/api/v1/public/locations/'+locId)return json(location(s.zone));
   if(u.pathname==='/api/v1/public/locations')return json(list);
   if(u.pathname.endsWith('/practitioners'))return json(links);
   if(u.pathname==='/api/v1/bookings/'+bookingId)return json(details(s));
   throw Error('Unexpected API '+u.pathname);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,s,ctx};
}
const summary=p=>p.getByRole('region',{name:'Подтверждение брони',exact:true});
const calculate=p=>p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
const action=p=>summary(p).getByRole('button');
async function open(p,base){await p.goto(base+'/rooms/'+roomId+'/book');await p.getByLabel('Начало аренды',{exact:true}).fill('2030-11-05T23:30');await p.getByLabel('Конец аренды',{exact:true}).fill('2030-11-06T01:00');}
async function prepared(p,base){await open(p,base);await calculate(p);await summary(p).waitFor();}
try{
 for(const zone of ['Asia/Yekaterinburg','Europe/Moscow'])for(const price of ['12513','999999999999999999999999999999','0'])for(const duration of [45,90,1440])for(const service of [0,15,45]){
  const s={zone,price,duration,service,role:'practitioner',available:true};location(zone);quoteResult(s);details(s);
  const request=C.BookingConfirmationRequest.parse({...selection,attemptId:actorId,confirmedTotalMinor:price});confirmed(s,request);changed(s,request);
  for(const resource of ['rooms','locations'])availability(new URL('http://fixture/'+resource+'/?start=2030-11-04T19:00:00.000Z&end=2030-11-05T19:00:00.000Z&durationMinutes=90'),s);
 }
 for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED'])C.BookingQuoteResult.parse({outcome:'rejected',code});
 results.push({name:'schema-preflight-all-variants',status:'PASS'});
 browser=await chromium.launch();
 const base=await serve('apps/web/dist');
 for(const width of [1440,390])await run('standalone-exact-overnight-'+width,async()=>{
  const {p,s,ctx}=await setup(base,{width});await open(p,base);assert.equal(await summary(p).count(),0);await calculate(p);await summary(p).waitFor();
  const text=await summary(p).innerText();assert.match(text,/125,13 ₽/);assert.match(text,/05.11.2030 23:30 — 06.11.2030 01:00/);assert.match(text,/Asia\/Yekaterinburg/);assert.match(text,/90 мин/);assert.match(text,/15 мин — не оплачивается/);assert.doesNotMatch(text,/Москва|\/ час/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(width===390)await p.screenshot({path:'.cache/plan0063/K10d-booking-summary.png',fullPage:true});
  await ctx.close();
 });
 await run('huge-total-zero-servicing-duration-1440',async()=>{
  const {p,s,ctx}=await setup(base,{width:390});s.price='999999999999999999999999999999';s.service=0;s.duration=1440;
  await prepared(p,base);const text=(await summary(p).textContent()).replace(/\s/g,'');
  assert.ok(text.includes('9999999999999999999999999999,99₽'));assert.ok(text.includes('0мин—неоплачивается'));assert.ok(text.includes('1440мин'));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await ctx.close();
 });
 await run('moscow-duration45-service45',async()=>{
  const {p,s,ctx}=await setup(base,{zone:'Europe/Moscow'});s.duration=45;s.service=45;await prepared(p,base);
  assert.match(await summary(p).innerText(),/Europe\/Moscow/);assert.match(await summary(p).innerText(),/45 мин/);assert.equal(s.quotes[0].start,'2030-11-05T20:30:00.000Z');await ctx.close();
 });
 for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED'])await run('quote-rejection-'+code,async()=>{
  const {p,s,ctx}=await setup(base);s.reject=code;await open(p,base);await calculate(p);await p.getByRole('alert').waitFor();assert.equal(await summary(p).count(),0);assert.equal(s.confirms.length,0);await ctx.close();
 });
 await run('invalid-16-minute-grid-no-quote',async()=>{
  const {p,s,ctx}=await setup(base);await open(p,base);await p.getByLabel('Конец аренды',{exact:true}).fill('2030-11-05T23:46');await calculate(p);await p.getByRole('alert').waitFor();assert.equal(s.quotes.length,0);assert.equal(await summary(p).count(),0);await ctx.close();
 });
 await run('pending-quote-and-confirm-double-click',async()=>{
  const {p,s,ctx}=await setup(base);s.holdQuote=true;await open(p,base);
  await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).evaluate(b=>{b.click();b.click()});await until(()=>s.quotes.length===1);
  assert.equal(await p.getByLabel('Начало аренды',{exact:true}).isDisabled(),true);assert.equal(await summary(p).count(),0);
  s.releaseQuote();await summary(p).waitFor();s.holdConfirm=true;
  await action(p).focus();await action(p).evaluate(b=>{b.click();b.click()});await until(()=>s.confirms.length===1);
  assert.equal(await action(p).isDisabled(),true);assert.equal(await action(p).getAttribute('aria-busy'),'true');assert.ok(p.url().includes('/book'));
  s.releaseConfirm();await p.waitForURL('**/bookings/'+bookingId);assert.equal(s.confirms.length,1);await ctx.close();
 });
 await run('price-change-explicit-new-attempt-previous-zero',async()=>{
  const {p,s,ctx}=await setup(base);s.price='0';s.mode='changed';await prepared(p,base);await action(p).click();
  await p.getByRole('alert').filter({hasText:'Цена изменилась'}).waitFor();assert.match(await summary(p).innerText(),/Прежняя сумма: 0,00 ₽/);assert.match(await summary(p).innerText(),/150,13 ₽/);
  assert.equal(s.confirms.length,1);s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);
  assert.equal(s.confirms.length,2);assert.notEqual(s.confirms[0].attemptId,s.confirms[1].attemptId);assert.equal(s.confirms[1].confirmedTotalMinor,'15013');await ctx.close();
 });
 await run('lost-response-identical-request-retry-success',async()=>{
  const {p,s,ctx}=await setup(base);s.mode='lost';await prepared(p,base);await action(p).click();await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
  assert.equal(await p.getByLabel('Начало аренды',{exact:true}).isDisabled(),true);assert.equal(await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).isDisabled(),true);assert.equal(await action(p).isDisabled(),false);
  s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(s.confirms[0],s.confirms[1]);await ctx.close();
 });
 assert.deepEqual(errors,[]);
}catch(error){results.push({name:'setup-or-final',status:'FAIL',error:String(error.stack)});}
finally{
 for(const ctx of contexts)await ctx.close().catch(()=>{});
 if(browser)await browser.close();
 for(const server of servers)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 1\n\n'+JSON.stringify({results,errors,ledger},null,2)+'\n');
 console.log(JSON.stringify({results,errors},null,2));
 if(results.some(r=>r.status==='FAIL')||errors.length)process.exitCode=1;
}

```

## Browser run 1

{
  "results": [
    {
      "name": "schema-preflight-all-variants",
      "status": "PASS"
    },
    {
      "name": "standalone-exact-overnight-1440",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async file:///workspace/[eval1]:94:45\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:93:32"
    },
    {
      "name": "standalone-exact-overnight-390",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async file:///workspace/[eval1]:94:45\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:93:32"
    },
    {
      "name": "huge-total-zero-servicing-duration-1440",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async prepared (/workspace/[eval1]:82:33)\n    at async file:///workspace/[eval1]:102:3\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:100:2"
    },
    {
      "name": "moscow-duration45-service45",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async prepared (/workspace/[eval1]:82:33)\n    at async file:///workspace/[eval1]:107:87\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:106:2"
    },
    {
      "name": "quote-rejection-INVALID_INTERVAL",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async file:///workspace/[eval1]:111:51\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:110:81"
    },
    {
      "name": "quote-rejection-DURATION_OUT_OF_RANGE",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async file:///workspace/[eval1]:111:51\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:110:81"
    },
    {
      "name": "quote-rejection-ROOM_OCCUPIED",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async file:///workspace/[eval1]:111:51\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:110:81"
    },
    {
      "name": "invalid-16-minute-grid-no-quote",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async file:///workspace/[eval1]:114:37\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:113:2"
    },
    {
      "name": "pending-quote-and-confirm-double-click",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async file:///workspace/[eval1]:117:54\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:116:2"
    },
    {
      "name": "price-change-explicit-new-attempt-previous-zero",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async prepared (/workspace/[eval1]:82:33)\n    at async file:///workspace/[eval1]:126:66\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:125:2"
    },
    {
      "name": "lost-response-identical-request-retry-success",
      "status": "FAIL",
      "error": "locator.fill: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Начало аренды', { exact: true })\n\n    at open (/workspace/[eval1]:81:122)\n    at async prepared (/workspace/[eval1]:82:33)\n    at async file:///workspace/[eval1]:132:51\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:131:2"
    }
  ],
  "errors": [],
  "ledger": [
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    }
  ]
}

## Harness diagnosis

Run1: 1 execution / 0 fix attempts. Eleven UI cases timed out on old exact label locator; TextField adds required asterisk. Source has stable booking-start/end IDs. API context/schema/JS all passed; no quote/confirm POST occurred. Browser/server closed in finally. No screenshot before failure. Run2 uses stable IDs and fail-fast, native step validity rather than nonexistent application alert.

## Exact inline probe 2

```javascript
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10d-booking-summary.md',results=[],errors=[],ledger=[],servers=[],contexts=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',actorId='33333333-3333-4333-8333-333333333333',bookingId='44444444-4444-4444-8444-444444444444';
const selection={roomId,start:'2030-11-05T18:30:00.000Z',end:'2030-11-05T20:00:00.000Z'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'12513',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:15,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:15});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Кабинет',description:null,equipment:[],schedule:{weekly:[],exceptions:[]},rentalTerms:terms});
const location=(zone)=>C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:actorId,name:'Пространство',description:null,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Садовая, 1',point:{longitude:60,latitude:55},mapUrl:null,contacts});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map(type=>[type,C.AccountResponse.parse({id:actorId,type,status:'active',email:'fixture@example.test'})]));
const failure=C.ApiError.parse({error:{code:'UNAVAILABLE',message:'Временная ошибка'}});
const list=C.LocationSearchResponse.parse({items:[],total:0}),links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=(s)=>C.BookingQuote.parse({priceMinor:s.price,currency:'RUB',durationMinutes:s.duration,servicingMinutes:s.service});
const quoteResult=(s,input=selection)=>C.BookingQuoteResult.parse(s.reject?{outcome:'rejected',code:s.reject}:{outcome:'available',...input,timezone:s.zone,roomName:room.name,locationName:location(s.zone).name,quote:quote(s)});
const snapshots=(zone)=>({roomName:room.name,locationName:'Пространство',holdingName:'Холдинг',practitionerName:'Мастер',address:'Садовая, 1',timezone:zone});
function confirmed(s,input){
 const {confirmedTotalMinor,...identity}=input;
 return C.BookingConfirmationResult.parse({outcome:'confirmed',...identity,bookingId,quote:quote({...s,price:confirmedTotalMinor}),terms,snapshots:snapshots(s.zone)});
}
function changed(s,input){return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'PRICE_CHANGED',quote:quote({...s,price:'15013'})});}
function details(s){return C.BookingDetailsResponse.parse({id:bookingId,...selection,isCancelled:false,quote:quote(s),terms,snapshots:snapshots(s.zone),timezone:s.zone,locationContacts:contacts,practitionerContacts:contacts});}
function availability(u,s){
 const resource=u.pathname.includes('/locations/')?'locations':'rooms';
 return C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?roomId:locId,locationId:locId,locationName:'Пространство',timezone:s.zone,serverNow:'2030-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:s.role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:s.service,busy:[],starts:[{start:selection.start,end:selection.end,state:s.available?'available':'unavailable'}]}],total:1,offset:0,limit:10});
}
async function serve(dir){
 const root=resolve(dir),server=createServer(async(req,res)=>{try{
  let path=resolve(root,'.'+new URL(req.url,'http://local').pathname);
  if(!path.startsWith(root+'/'))path=root+'/index.html';
  let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');res.end(body);
 }catch{res.writeHead(500).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
const until=async(fn)=>{for(let n=0;n<120;n++){if(await fn())return;await new Promise(r=>setTimeout(r,50))}assert.fail('Observed state timeout')};
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS',name)}catch(error){results.push({name,status:'FAIL',error:String(error.stack)});console.log('FAIL',name,error.message);throw error}}
async function setup(base,{width=1440,zone='Asia/Yekaterinburg',role='practitioner'}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});contexts.push(ctx);
 const p=await ctx.newPage();p.setDefaultTimeout(7000);
 const s={zone,role,price:'12513',duration:90,service:15,reject:null,mode:'normal',quotes:[],confirms:[],available:true,contextError:false,sessionError:false,holdQuote:false,holdConfirm:false,releaseQuote:null,releaseConfirm:null};
 p.on('pageerror',e=>errors.push(String(e)));
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==base){errors.push('external '+u.href);return route.abort()}
  if(!u.pathname.startsWith('/api/v1/'))return route.continue();
  ledger.push({path:u.pathname,method:req.method()});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current')return json(role==='guest'||s.sessionError?failure:accounts[role],role==='guest'?401:s.sessionError?503:200);
   if(u.pathname==='/api/v1/booking-quotes'){
    const input=C.BookingQuoteRequest.parse(req.postDataJSON());s.quotes.push(input);
    if(s.holdQuote)await new Promise(r=>s.releaseQuote=r);
    return json(quoteResult(s,input));
   }
   if(u.pathname==='/api/v1/booking-confirmations'){
    const input=C.BookingConfirmationRequest.parse(req.postDataJSON());s.confirms.push(input);
    if(s.holdConfirm)await new Promise(r=>s.releaseConfirm=r);
    if(s.mode==='lost')return route.abort('failed');
    return json(s.mode==='changed'?changed(s,input):confirmed(s,input),s.mode==='changed'?409:200);
   }
   if(req.method()!=='GET')throw Error('Unexpected mutation');
   if(u.pathname.endsWith('/availability'))return json(availability(u,s));
   if(u.pathname==='/api/v1/public/rooms/'+roomId)return json(s.contextError?failure:room,s.contextError?503:200);
   if(u.pathname==='/api/v1/public/locations/'+locId)return json(location(s.zone));
   if(u.pathname==='/api/v1/public/locations')return json(list);
   if(u.pathname.endsWith('/practitioners'))return json(links);
   if(u.pathname==='/api/v1/bookings/'+bookingId)return json(details(s));
   throw Error('Unexpected API '+u.pathname);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,s,ctx};
}
const summary=p=>p.getByRole('region',{name:'Подтверждение брони',exact:true});
const calculate=p=>p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
const action=p=>summary(p).getByRole('button');
async function open(p,base){await p.goto(base+'/rooms/'+roomId+'/book');await p.locator('#booking-start').fill('2030-11-05T23:30');await p.locator('#booking-end').fill('2030-11-06T01:00');}
async function prepared(p,base){await open(p,base);await calculate(p);await summary(p).waitFor();}
try{
 for(const zone of ['Asia/Yekaterinburg','Europe/Moscow'])for(const price of ['12513','999999999999999999999999999999','0'])for(const duration of [45,90,1440])for(const service of [0,15,45]){
  const s={zone,price,duration,service,role:'practitioner',available:true};location(zone);quoteResult(s);details(s);
  const request=C.BookingConfirmationRequest.parse({...selection,attemptId:actorId,confirmedTotalMinor:price});confirmed(s,request);changed(s,request);
  for(const resource of ['rooms','locations'])availability(new URL('http://fixture/'+resource+'/?start=2030-11-04T19:00:00.000Z&end=2030-11-05T19:00:00.000Z&durationMinutes=90'),s);
 }
 for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED'])C.BookingQuoteResult.parse({outcome:'rejected',code});
 results.push({name:'schema-preflight-all-variants',status:'PASS'});
 browser=await chromium.launch();
 const base=await serve('apps/web/dist');
 for(const width of [1440,390])await run('standalone-exact-overnight-'+width,async()=>{
  const {p,s,ctx}=await setup(base,{width});await open(p,base);assert.equal(await summary(p).count(),0);await calculate(p);await summary(p).waitFor();
  const text=await summary(p).innerText();assert.match(text,/125,13 ₽/);assert.match(text,/05.11.2030 23:30 — 06.11.2030 01:00/);assert.match(text,/Asia\/Yekaterinburg/);assert.match(text,/90 мин/);assert.match(text,/15 мин — не оплачивается/);assert.doesNotMatch(text,/Москва|\/ час/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(width===390)await p.screenshot({path:'.cache/plan0063/K10d-booking-summary.png',fullPage:true});
  await ctx.close();
 });
 await run('huge-total-zero-servicing-duration-1440',async()=>{
  const {p,s,ctx}=await setup(base,{width:390});s.price='999999999999999999999999999999';s.service=0;s.duration=1440;
  await prepared(p,base);const text=(await summary(p).textContent()).replace(/\s/g,'');
  assert.ok(text.includes('9999999999999999999999999999,99₽'));assert.ok(text.includes('0мин—неоплачивается'));assert.ok(text.includes('1440мин'));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await ctx.close();
 });
 await run('moscow-duration45-service45',async()=>{
  const {p,s,ctx}=await setup(base,{zone:'Europe/Moscow'});s.duration=45;s.service=45;await prepared(p,base);
  assert.match(await summary(p).innerText(),/Europe\/Moscow/);assert.match(await summary(p).innerText(),/45 мин/);assert.equal(s.quotes[0].start,'2030-11-05T20:30:00.000Z');await ctx.close();
 });
 for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED'])await run('quote-rejection-'+code,async()=>{
  const {p,s,ctx}=await setup(base);s.reject=code;await open(p,base);await calculate(p);await p.getByRole('alert').waitFor();assert.equal(await summary(p).count(),0);assert.equal(s.confirms.length,0);await ctx.close();
 });
 await run('invalid-16-minute-grid-no-quote',async()=>{
  const {p,s,ctx}=await setup(base);await open(p,base);await p.locator('#booking-end').fill('2030-11-05T23:46');await calculate(p);assert.equal(await p.locator('#booking-end').evaluate(el=>el.validity.stepMismatch),true);assert.equal(s.quotes.length,0);assert.equal(await summary(p).count(),0);await ctx.close();
 });
 await run('pending-quote-and-confirm-double-click',async()=>{
  const {p,s,ctx}=await setup(base);s.holdQuote=true;await open(p,base);
  await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).evaluate(b=>{b.click();b.click()});await until(()=>s.quotes.length===1);
  assert.equal(await p.locator('#booking-start').isDisabled(),true);assert.equal(await summary(p).count(),0);
  s.releaseQuote();await summary(p).waitFor();s.holdConfirm=true;
  await action(p).focus();await action(p).evaluate(b=>{b.click();b.click()});await until(()=>s.confirms.length===1);
  assert.equal(await action(p).isDisabled(),true);assert.equal(await action(p).getAttribute('aria-busy'),'true');assert.ok(p.url().includes('/book'));
  s.releaseConfirm();await p.waitForURL('**/bookings/'+bookingId);assert.equal(s.confirms.length,1);await ctx.close();
 });
 await run('price-change-explicit-new-attempt-previous-zero',async()=>{
  const {p,s,ctx}=await setup(base);s.price='0';s.mode='changed';await prepared(p,base);await action(p).click();
  await p.getByRole('alert').filter({hasText:'Цена изменилась'}).waitFor();assert.match(await summary(p).innerText(),/Прежняя сумма: 0,00 ₽/);assert.match(await summary(p).innerText(),/150,13 ₽/);
  assert.equal(s.confirms.length,1);s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);
  assert.equal(s.confirms.length,2);assert.notEqual(s.confirms[0].attemptId,s.confirms[1].attemptId);assert.equal(s.confirms[1].confirmedTotalMinor,'15013');await ctx.close();
 });
 await run('lost-response-identical-request-retry-success',async()=>{
  const {p,s,ctx}=await setup(base);s.mode='lost';await prepared(p,base);await action(p).click();await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
  assert.equal(await p.locator('#booking-start').isDisabled(),true);assert.equal(await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).isDisabled(),true);assert.equal(await action(p).isDisabled(),false);
  s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(s.confirms[0],s.confirms[1]);await ctx.close();
 });
 assert.deepEqual(errors,[]);
}catch(error){results.push({name:'setup-or-final',status:'FAIL',error:String(error.stack)});for(const ctx of contexts)for(const p of ctx.pages())ledger.push({url:p.url(),dom:await p.locator('body').innerText().catch(()=> '')});}
finally{
 for(const ctx of contexts)await ctx.close().catch(()=>{});
 if(browser)await browser.close();
 for(const server of servers)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 2\n\n'+JSON.stringify({results,errors,ledger},null,2)+'\n');
 console.log(JSON.stringify({results,errors},null,2));
 if(results.some(r=>r.status==='FAIL')||errors.length)process.exitCode=1;
}

```

## Browser run 2

{
  "results": [
    {
      "name": "schema-preflight-all-variants",
      "status": "PASS"
    },
    {
      "name": "standalone-exact-overnight-1440",
      "status": "PASS"
    },
    {
      "name": "standalone-exact-overnight-390",
      "status": "PASS"
    },
    {
      "name": "huge-total-zero-servicing-duration-1440",
      "status": "PASS"
    },
    {
      "name": "moscow-duration45-service45",
      "status": "PASS"
    },
    {
      "name": "quote-rejection-INVALID_INTERVAL",
      "status": "PASS"
    },
    {
      "name": "quote-rejection-DURATION_OUT_OF_RANGE",
      "status": "PASS"
    },
    {
      "name": "quote-rejection-ROOM_OCCUPIED",
      "status": "PASS"
    },
    {
      "name": "invalid-16-minute-grid-no-quote",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\nfalse !== true\n\n    at file:///workspace/[eval1]:114:139\n    at runNextTicks (node:internal/process/task_queues:65:5)\n    at process.processImmediate (node:internal/timers:541:9)\n    at async run (file:///workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:113:2"
    },
    {
      "name": "setup-or-final",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\nfalse !== true\n\n    at file:///workspace/[eval1]:114:139\n    at runNextTicks (node:internal/process/task_queues:65:5)\n    at process.processImmediate (node:internal/timers:541:9)\n    at async run (file:///workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:113:2"
    }
  ],
  "errors": [],
  "ledger": [
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "url": "http://127.0.0.1:40005/rooms/11111111-1111-4111-8111-111111111111/book",
      "dom": "Перейти к содержимому\ntr\nTakeRoom\nПространства\nСпециалисты\nЛичный кабинет\nОбзор\nМой профиль\nКалендарь\nБронирования\nЗаявки и связи\nБезопасность\nМой аккаунт\nКалендарь комнаты\nБронирование: Кабинет\n\nПространство · Часовой пояс: Asia/Yekaterinburg\n\nВыбор времени не удерживает комнату. Оплата через TakeRoom не производится. Доступность повторно проверяется при подтверждении.\n\nИнтервал по времени локации — Asia/Yekaterinburg\nНачало аренды *\nКонец аренды *\nРассчитать стоимость\n!\nУкажите существующее местное время с шагом 15 минут.\nTakeRoom\n\nПространство для вашей практики\n\nПлощадки\nМастера\nЛичный кабинет"
    }
  ]
}

## Run2 diagnosis

Seven UI cases passed, preserved. Native stepMismatch false while model correctly shows grid error (DOM saved). Controlled datetime value can anchor native step; inspect application rejection and unchanged input/no POST, not assumed native constraint. Run3 only four outstanding cases, second harness correction.

## Exact inline probe 3

```javascript
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10d-booking-summary.md',results=[],errors=[],ledger=[],servers=[],contexts=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',actorId='33333333-3333-4333-8333-333333333333',bookingId='44444444-4444-4444-8444-444444444444';
const selection={roomId,start:'2030-11-05T18:30:00.000Z',end:'2030-11-05T20:00:00.000Z'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'12513',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:15,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:15});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Кабинет',description:null,equipment:[],schedule:{weekly:[],exceptions:[]},rentalTerms:terms});
const location=(zone)=>C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:actorId,name:'Пространство',description:null,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Садовая, 1',point:{longitude:60,latitude:55},mapUrl:null,contacts});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map(type=>[type,C.AccountResponse.parse({id:actorId,type,status:'active',email:'fixture@example.test'})]));
const failure=C.ApiError.parse({error:{code:'UNAVAILABLE',message:'Временная ошибка'}});
const list=C.LocationSearchResponse.parse({items:[],total:0}),links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=(s)=>C.BookingQuote.parse({priceMinor:s.price,currency:'RUB',durationMinutes:s.duration,servicingMinutes:s.service});
const quoteResult=(s,input=selection)=>C.BookingQuoteResult.parse(s.reject?{outcome:'rejected',code:s.reject}:{outcome:'available',...input,timezone:s.zone,roomName:room.name,locationName:location(s.zone).name,quote:quote(s)});
const snapshots=(zone)=>({roomName:room.name,locationName:'Пространство',holdingName:'Холдинг',practitionerName:'Мастер',address:'Садовая, 1',timezone:zone});
function confirmed(s,input){
 const {confirmedTotalMinor,...identity}=input;
 return C.BookingConfirmationResult.parse({outcome:'confirmed',...identity,bookingId,quote:quote({...s,price:confirmedTotalMinor}),terms,snapshots:snapshots(s.zone)});
}
function changed(s,input){return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'PRICE_CHANGED',quote:quote({...s,price:'15013'})});}
function details(s){return C.BookingDetailsResponse.parse({id:bookingId,...selection,isCancelled:false,quote:quote(s),terms,snapshots:snapshots(s.zone),timezone:s.zone,locationContacts:contacts,practitionerContacts:contacts});}
function availability(u,s){
 const resource=u.pathname.includes('/locations/')?'locations':'rooms';
 return C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?roomId:locId,locationId:locId,locationName:'Пространство',timezone:s.zone,serverNow:'2030-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:s.role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:s.service,busy:[],starts:[{start:selection.start,end:selection.end,state:s.available?'available':'unavailable'}]}],total:1,offset:0,limit:10});
}
async function serve(dir){
 const root=resolve(dir),server=createServer(async(req,res)=>{try{
  let path=resolve(root,'.'+new URL(req.url,'http://local').pathname);
  if(!path.startsWith(root+'/'))path=root+'/index.html';
  let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');res.end(body);
 }catch{res.writeHead(500).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
const until=async(fn)=>{for(let n=0;n<120;n++){if(await fn())return;await new Promise(r=>setTimeout(r,50))}assert.fail('Observed state timeout')};
async function run(name,fn){if(!['invalid-16-minute-grid-no-quote','pending-quote-and-confirm-double-click','price-change-explicit-new-attempt-previous-zero','lost-response-identical-request-retry-success'].includes(name))return;try{await fn();results.push({name,status:'PASS'});console.log('PASS',name)}catch(error){results.push({name,status:'FAIL',error:String(error.stack)});console.log('FAIL',name,error.message);throw error}}
async function setup(base,{width=1440,zone='Asia/Yekaterinburg',role='practitioner'}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});contexts.push(ctx);
 const p=await ctx.newPage();p.setDefaultTimeout(7000);
 const s={zone,role,price:'12513',duration:90,service:15,reject:null,mode:'normal',quotes:[],confirms:[],available:true,contextError:false,sessionError:false,holdQuote:false,holdConfirm:false,releaseQuote:null,releaseConfirm:null};
 p.on('pageerror',e=>errors.push(String(e)));
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==base){errors.push('external '+u.href);return route.abort()}
  if(!u.pathname.startsWith('/api/v1/'))return route.continue();
  ledger.push({path:u.pathname,method:req.method()});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current')return json(role==='guest'||s.sessionError?failure:accounts[role],role==='guest'?401:s.sessionError?503:200);
   if(u.pathname==='/api/v1/booking-quotes'){
    const input=C.BookingQuoteRequest.parse(req.postDataJSON());s.quotes.push(input);
    if(s.holdQuote)await new Promise(r=>s.releaseQuote=r);
    return json(quoteResult(s,input));
   }
   if(u.pathname==='/api/v1/booking-confirmations'){
    const input=C.BookingConfirmationRequest.parse(req.postDataJSON());s.confirms.push(input);
    if(s.holdConfirm)await new Promise(r=>s.releaseConfirm=r);
    if(s.mode==='lost')return route.abort('failed');
    return json(s.mode==='changed'?changed(s,input):confirmed(s,input),s.mode==='changed'?409:200);
   }
   if(req.method()!=='GET')throw Error('Unexpected mutation');
   if(u.pathname.endsWith('/availability'))return json(availability(u,s));
   if(u.pathname==='/api/v1/public/rooms/'+roomId)return json(s.contextError?failure:room,s.contextError?503:200);
   if(u.pathname==='/api/v1/public/locations/'+locId)return json(location(s.zone));
   if(u.pathname==='/api/v1/public/locations')return json(list);
   if(u.pathname.endsWith('/practitioners'))return json(links);
   if(u.pathname==='/api/v1/bookings/'+bookingId)return json(details(s));
   throw Error('Unexpected API '+u.pathname);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,s,ctx};
}
const summary=p=>p.getByRole('region',{name:'Подтверждение брони',exact:true});
const calculate=p=>p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
const action=p=>summary(p).getByRole('button');
async function open(p,base){await p.goto(base+'/rooms/'+roomId+'/book');await p.locator('#booking-start').fill('2030-11-05T23:30');await p.locator('#booking-end').fill('2030-11-06T01:00');}
async function prepared(p,base){await open(p,base);await calculate(p);await summary(p).waitFor();}
try{
 for(const zone of ['Asia/Yekaterinburg','Europe/Moscow'])for(const price of ['12513','999999999999999999999999999999','0'])for(const duration of [45,90,1440])for(const service of [0,15,45]){
  const s={zone,price,duration,service,role:'practitioner',available:true};location(zone);quoteResult(s);details(s);
  const request=C.BookingConfirmationRequest.parse({...selection,attemptId:actorId,confirmedTotalMinor:price});confirmed(s,request);changed(s,request);
  for(const resource of ['rooms','locations'])availability(new URL('http://fixture/'+resource+'/?start=2030-11-04T19:00:00.000Z&end=2030-11-05T19:00:00.000Z&durationMinutes=90'),s);
 }
 for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED'])C.BookingQuoteResult.parse({outcome:'rejected',code});
 results.push({name:'schema-preflight-all-variants',status:'PASS'});
 browser=await chromium.launch();
 const base=await serve('apps/web/dist');
 for(const width of [1440,390])await run('standalone-exact-overnight-'+width,async()=>{
  const {p,s,ctx}=await setup(base,{width});await open(p,base);assert.equal(await summary(p).count(),0);await calculate(p);await summary(p).waitFor();
  const text=await summary(p).innerText();assert.match(text,/125,13 ₽/);assert.match(text,/05.11.2030 23:30 — 06.11.2030 01:00/);assert.match(text,/Asia\/Yekaterinburg/);assert.match(text,/90 мин/);assert.match(text,/15 мин — не оплачивается/);assert.doesNotMatch(text,/Москва|\/ час/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(width===390)await p.screenshot({path:'.cache/plan0063/K10d-booking-summary.png',fullPage:true});
  await ctx.close();
 });
 await run('huge-total-zero-servicing-duration-1440',async()=>{
  const {p,s,ctx}=await setup(base,{width:390});s.price='999999999999999999999999999999';s.service=0;s.duration=1440;
  await prepared(p,base);const text=(await summary(p).textContent()).replace(/\s/g,'');
  assert.ok(text.includes('9999999999999999999999999999,99₽'));assert.ok(text.includes('0мин—неоплачивается'));assert.ok(text.includes('1440мин'));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await ctx.close();
 });
 await run('moscow-duration45-service45',async()=>{
  const {p,s,ctx}=await setup(base,{zone:'Europe/Moscow'});s.duration=45;s.service=45;await prepared(p,base);
  assert.match(await summary(p).innerText(),/Europe\/Moscow/);assert.match(await summary(p).innerText(),/45 мин/);assert.equal(s.quotes[0].start,'2030-11-05T20:30:00.000Z');await ctx.close();
 });
 for(const code of ['INVALID_INTERVAL','DURATION_OUT_OF_RANGE','ROOM_OCCUPIED'])await run('quote-rejection-'+code,async()=>{
  const {p,s,ctx}=await setup(base);s.reject=code;await open(p,base);await calculate(p);await p.getByRole('alert').waitFor();assert.equal(await summary(p).count(),0);assert.equal(s.confirms.length,0);await ctx.close();
 });
 await run('invalid-16-minute-grid-no-quote',async()=>{
  const {p,s,ctx}=await setup(base);await open(p,base);await p.locator('#booking-end').fill('2030-11-05T23:46');await calculate(p);await p.getByRole('alert').filter({hasText:'Укажите существующее местное время с шагом 15 минут.'}).waitFor();assert.equal(await p.locator('#booking-end').inputValue(),'2030-11-05T23:46');assert.equal(s.quotes.length,0);assert.equal(await summary(p).count(),0);await ctx.close();
 });
 await run('pending-quote-and-confirm-double-click',async()=>{
  const {p,s,ctx}=await setup(base);s.holdQuote=true;await open(p,base);
  await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).evaluate(b=>{b.click();b.click()});await until(()=>s.quotes.length===1);
  assert.equal(await p.locator('#booking-start').isDisabled(),true);assert.equal(await summary(p).count(),0);
  s.releaseQuote();await summary(p).waitFor();s.holdConfirm=true;
  await action(p).focus();await action(p).evaluate(b=>{b.click();b.click()});await until(()=>s.confirms.length===1);
  assert.equal(await action(p).isDisabled(),true);assert.equal(await action(p).getAttribute('aria-busy'),'true');assert.ok(p.url().includes('/book'));
  s.releaseConfirm();await p.waitForURL('**/bookings/'+bookingId);assert.equal(s.confirms.length,1);await ctx.close();
 });
 await run('price-change-explicit-new-attempt-previous-zero',async()=>{
  const {p,s,ctx}=await setup(base);s.price='0';s.mode='changed';await prepared(p,base);await action(p).click();
  await p.getByRole('alert').filter({hasText:'Цена изменилась'}).waitFor();assert.match(await summary(p).innerText(),/Прежняя сумма: 0,00 ₽/);assert.match(await summary(p).innerText(),/150,13 ₽/);
  assert.equal(s.confirms.length,1);s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);
  assert.equal(s.confirms.length,2);assert.notEqual(s.confirms[0].attemptId,s.confirms[1].attemptId);assert.equal(s.confirms[1].confirmedTotalMinor,'15013');await ctx.close();
 });
 await run('lost-response-identical-request-retry-success',async()=>{
  const {p,s,ctx}=await setup(base);s.mode='lost';await prepared(p,base);await action(p).click();await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
  assert.equal(await p.locator('#booking-start').isDisabled(),true);assert.equal(await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).isDisabled(),true);assert.equal(await action(p).isDisabled(),false);
  s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(s.confirms[0],s.confirms[1]);await ctx.close();
 });
 assert.deepEqual(errors,[]);
}catch(error){results.push({name:'setup-or-final',status:'FAIL',error:String(error.stack)});for(const ctx of contexts)for(const p of ctx.pages())ledger.push({url:p.url(),dom:await p.locator('body').innerText().catch(()=> '')});}
finally{
 for(const ctx of contexts)await ctx.close().catch(()=>{});
 if(browser)await browser.close();
 for(const server of servers)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 3\n\n'+JSON.stringify({results,errors,ledger},null,2)+'\n');
 console.log(JSON.stringify({results,errors},null,2));
 if(results.some(r=>r.status==='FAIL')||errors.length)process.exitCode=1;
}

```

## Browser run 3

{
  "results": [
    {
      "name": "schema-preflight-all-variants",
      "status": "PASS"
    },
    {
      "name": "invalid-16-minute-grid-no-quote",
      "status": "PASS"
    },
    {
      "name": "pending-quote-and-confirm-double-click",
      "status": "PASS"
    },
    {
      "name": "price-change-explicit-new-attempt-previous-zero",
      "status": "PASS"
    },
    {
      "name": "lost-response-identical-request-retry-success",
      "status": "PASS"
    }
  ],
  "errors": [],
  "ledger": [
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    }
  ]
}

## Exact inline probe 4

```javascript
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10d-booking-summary.md',results=[],errors=[],ledger=[],servers=[],contexts=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',actorId='33333333-3333-4333-8333-333333333333',bookingId='44444444-4444-4444-8444-444444444444';
const selection={roomId,start:'2030-11-05T18:30:00.000Z',end:'2030-11-05T20:00:00.000Z'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'12513',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:15,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:15});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Кабинет',description:null,equipment:[],schedule:{weekly:[],exceptions:[]},rentalTerms:terms});
const location=(zone)=>C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:actorId,name:'Пространство',description:null,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Садовая, 1',point:{longitude:60,latitude:55},mapUrl:null,contacts});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map(type=>[type,C.AccountResponse.parse({id:actorId,type,status:'active',email:'fixture@example.test'})]));
const failure=C.ApiError.parse({error:{code:'UNAVAILABLE',message:'Временная ошибка'}});
const list=C.LocationSearchResponse.parse({items:[],total:0}),links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=(s)=>C.BookingQuote.parse({priceMinor:s.price,currency:'RUB',durationMinutes:s.duration,servicingMinutes:s.service});
const quoteResult=(s,input=selection)=>C.BookingQuoteResult.parse(s.reject?{outcome:'rejected',code:s.reject}:{outcome:'available',...input,timezone:s.zone,roomName:room.name,locationName:location(s.zone).name,quote:quote(s)});
const snapshots=(zone)=>({roomName:room.name,locationName:'Пространство',holdingName:'Холдинг',practitionerName:'Мастер',address:'Садовая, 1',timezone:zone});
function confirmed(s,input){
 const {confirmedTotalMinor,...identity}=input;
 return C.BookingConfirmationResult.parse({outcome:'confirmed',...identity,bookingId,quote:quote({...s,price:confirmedTotalMinor}),terms,snapshots:snapshots(s.zone)});
}
function changed(s,input){return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'PRICE_CHANGED',quote:quote({...s,price:'15013'})});}
function details(s){return C.BookingDetailsResponse.parse({id:bookingId,...selection,isCancelled:false,quote:quote(s),terms,snapshots:snapshots(s.zone),timezone:s.zone,locationContacts:contacts,practitionerContacts:contacts});}
function availability(u,s){
 const resource=u.pathname.includes('/locations/')?'locations':'rooms';
 return C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?roomId:locId,locationId:locId,locationName:'Пространство',timezone:s.zone,serverNow:'2030-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:s.role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:s.service,busy:[],starts:[{start:selection.start,end:selection.end,state:s.available?'available':'unavailable'}]}],total:1,offset:0,limit:10});
}
async function serve(dir){
 const root=resolve(dir),server=createServer(async(req,res)=>{try{
  let path=resolve(root,'.'+new URL(req.url,'http://local').pathname);
  if(!path.startsWith(root+'/'))path=root+'/index.html';
  let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');res.end(body);
 }catch{res.writeHead(500).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
const until=async(fn)=>{for(let n=0;n<120;n++){if(await fn())return;await new Promise(r=>setTimeout(r,50))}assert.fail('Observed state timeout')};
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS',name)}catch(error){results.push({name,status:'FAIL',error:String(error.stack)});console.log('FAIL',name,error.message);throw error}}
async function setup(base,{width=1440,zone='Asia/Yekaterinburg',role='practitioner'}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});contexts.push(ctx);
 const p=await ctx.newPage();p.setDefaultTimeout(7000);
 const s={zone,role,price:'12513',duration:90,service:15,reject:null,mode:'normal',quotes:[],confirms:[],available:true,contextError:false,sessionError:false,holdQuote:false,holdConfirm:false,releaseQuote:null,releaseConfirm:null};
 p.on('pageerror',e=>errors.push(String(e)));
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==base){errors.push('external '+u.href);return route.abort()}
  if(!u.pathname.startsWith('/api/v1/'))return route.continue();
  ledger.push({path:u.pathname,method:req.method()});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current')return json(role==='guest'||s.sessionError?failure:accounts[role],role==='guest'?401:s.sessionError?503:200);
   if(u.pathname==='/api/v1/booking-quotes'){
    const input=C.BookingQuoteRequest.parse(req.postDataJSON());s.quotes.push(input);
    if(s.holdQuote)await new Promise(r=>s.releaseQuote=r);
    return json(quoteResult(s,input));
   }
   if(u.pathname==='/api/v1/booking-confirmations'){
    const input=C.BookingConfirmationRequest.parse(req.postDataJSON());s.confirms.push(input);
    if(s.holdConfirm)await new Promise(r=>s.releaseConfirm=r);
    if(s.mode==='lost')return route.abort('failed');
    return json(s.mode==='changed'?changed(s,input):confirmed(s,input),s.mode==='changed'?409:200);
   }
   if(req.method()!=='GET')throw Error('Unexpected mutation');
   if(u.pathname.endsWith('/availability'))return json(availability(u,s));
   if(u.pathname==='/api/v1/public/rooms/'+roomId)return json(s.contextError?failure:room,s.contextError?503:200);
   if(u.pathname==='/api/v1/public/locations/'+locId)return json(location(s.zone));
   if(u.pathname==='/api/v1/public/locations')return json(list);
   if(u.pathname.endsWith('/practitioners'))return json(links);
   if(u.pathname==='/api/v1/bookings/'+bookingId)return json(details(s));
   throw Error('Unexpected API '+u.pathname);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,s,ctx};
}
const summary=p=>p.getByRole('region',{name:'Подтверждение брони',exact:true});
const calculate=p=>p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
const action=p=>summary(p).getByRole('button');
async function open(p,base){await p.goto(base+'/rooms/'+roomId+'/book');await p.locator('#booking-start').fill('2030-11-05T23:30');await p.locator('#booking-end').fill('2030-11-06T01:00');}
async function prepared(p,base){await open(p,base);await calculate(p);await summary(p).waitFor();}
try {
 const state={zone:'Asia/Yekaterinburg',role:'practitioner',price:'12513',duration:90,service:15,available:true};
 for(const resource of ['rooms','locations'])for(const role of ['guest','owner','admin','practitioner'])for(const available of [true,false])availability(new URL('http://fixture/'+resource+'/?start=2030-11-04T19:00:00.000Z&end=2030-11-05T19:00:00.000Z&durationMinutes=90'),{...state,role,available});
 quoteResult(state);confirmed(state,{...selection,attemptId:actorId,confirmedTotalMinor:'12513'});details(state);
 browser=await chromium.launch();const base=await serve('apps/web/dist');
 const url=(resource)=>base+'/public/'+resource+'/'+(resource==='rooms'?roomId:locId)+'?'+new URLSearchParams({...selection,date:'2030-11-05',durationMinutes:'90',view:'day',timezone:'Asia/Yekaterinburg'});
 for(const resource of ['rooms','locations'])for(const width of [1440,390])await run('inline-'+resource+'-'+width,async()=>{
  const {p,s,ctx}=await setup(base,{width});await p.clock.install({time:new Date('2030-11-05T00:00:00Z')});s.mode='lost';
  await p.goto(url(resource));await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).waitFor();
  assert.equal(await summary(p).count(),0);await calculate(p);await summary(p).waitFor();
  assert.match(await summary(p).innerText(),/125,13 ₽/);assert.match(await summary(p).innerText(),/05.11.2030 23:30 — 06.11.2030 01:00/);
  await action(p).click();await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
  s.available=false;await p.clock.runFor(31000);await until(()=>ledger.filter(x=>x.path.endsWith('/availability')).length>=2);
  assert.equal(await action(p).isEnabled(),true);assert.equal(await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).isDisabled(),true);
  assert.match(await summary(p).innerText(),/125,13 ₽/);
  s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(s.confirms[0],s.confirms[1]);await ctx.close();
 });
 await run('inline-unverified-session-recovery',async()=>{
  const {p,s,ctx}=await setup(base);await p.clock.install({time:new Date('2030-11-05T00:00:00Z')});s.mode='lost';
  await p.goto(url('rooms'));await calculate(p);await summary(p).waitFor();await action(p).click();await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
  s.sessionError=true;await p.clock.runFor(31000);await p.getByText(/Сессия пока не подтверждена/).waitFor();assert.equal(s.confirms.length,1);
  s.sessionError=false;await p.getByRole('button',{name:'Повторить проверку сессии',exact:true}).click();await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
  s.mode='normal';await action(p).click();await p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(s.confirms[0],s.confirms[1]);await ctx.close();
 });
 for(const role of ['guest','owner','admin'])await run('inline-role-'+role,async()=>{
  const {p,s,ctx}=await setup(base,{role});await p.goto(url('rooms'));await p.getByRole('heading',{name:'Кабинет',exact:true}).waitFor();
  assert.equal(await summary(p).count(),0);assert.equal(await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).count(),0);assert.equal(s.confirms.length,0);await ctx.close();
 });
 assert.deepEqual(errors,[]);
}catch(error){results.push({name:'setup-or-final',status:'FAIL',error:String(error.stack)});for(const ctx of contexts)for(const p of ctx.pages())ledger.push({url:p.url(),dom:await p.locator('body').innerText().catch(()=> '')});}
finally{
 for(const ctx of contexts)await ctx.close().catch(()=>{});
 if(browser)await browser.close();
 for(const server of servers)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 4 public consumers\n\n'+JSON.stringify({results,errors,ledger},null,2)+'\n');
 console.log(JSON.stringify({results,errors},null,2));
 if(results.some(r=>r.status==='FAIL')||errors.length)process.exitCode=1;
}

```

## Browser run 4 public consumers

{
  "results": [
    {
      "name": "inline-rooms-1440",
      "status": "PASS"
    },
    {
      "name": "inline-rooms-390",
      "status": "PASS"
    },
    {
      "name": "inline-locations-1440",
      "status": "PASS"
    },
    {
      "name": "inline-locations-390",
      "status": "PASS"
    },
    {
      "name": "inline-unverified-session-recovery",
      "status": "PASS"
    },
    {
      "name": "inline-role-guest",
      "status": "PASS"
    },
    {
      "name": "inline-role-owner",
      "status": "PASS"
    },
    {
      "name": "inline-role-admin",
      "status": "PASS"
    }
  ],
  "errors": [],
  "ledger": [
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-quotes",
      "method": "POST"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/booking-confirmations",
      "method": "POST"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111",
      "method": "GET"
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "method": "GET"
    },
    {
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability",
      "method": "GET"
    }
  ]
}

## Exact inline probe 5

```javascript
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10d-booking-summary.md',results=[],errors=[],ledger=[],servers=[],contexts=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',actorId='33333333-3333-4333-8333-333333333333',bookingId='44444444-4444-4444-8444-444444444444';
const selection={roomId,start:'2030-11-05T18:30:00.000Z',end:'2030-11-05T20:00:00.000Z'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'12513',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:15,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:15});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Кабинет',description:null,equipment:[],schedule:{weekly:[],exceptions:[]},rentalTerms:terms});
const location=(zone)=>C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:actorId,name:'Пространство',description:null,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Садовая, 1',point:{longitude:60,latitude:55},mapUrl:null,contacts});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map(type=>[type,C.AccountResponse.parse({id:actorId,type,status:'active',email:'fixture@example.test'})]));
const failure=C.ApiError.parse({error:{code:'UNAVAILABLE',message:'Временная ошибка'}});
const list=C.LocationSearchResponse.parse({items:[],total:0}),links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=(s)=>C.BookingQuote.parse({priceMinor:s.price,currency:'RUB',durationMinutes:s.duration,servicingMinutes:s.service});
const quoteResult=(s,input=selection)=>C.BookingQuoteResult.parse(s.reject?{outcome:'rejected',code:s.reject}:{outcome:'available',...input,timezone:s.zone,roomName:room.name,locationName:location(s.zone).name,quote:quote(s)});
const snapshots=(zone)=>({roomName:room.name,locationName:'Пространство',holdingName:'Холдинг',practitionerName:'Мастер',address:'Садовая, 1',timezone:zone});
function confirmed(s,input){
 const {confirmedTotalMinor,...identity}=input;
 return C.BookingConfirmationResult.parse({outcome:'confirmed',...identity,bookingId,quote:quote({...s,price:confirmedTotalMinor}),terms,snapshots:snapshots(s.zone)});
}
function changed(s,input){return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'PRICE_CHANGED',quote:quote({...s,price:'15013'})});}
function details(s){return C.BookingDetailsResponse.parse({id:bookingId,...selection,isCancelled:false,quote:quote(s),terms,snapshots:snapshots(s.zone),timezone:s.zone,locationContacts:contacts,practitionerContacts:contacts});}
function availability(u,s){
 const resource=u.pathname.includes('/locations/')?'locations':'rooms';
 return C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?roomId:locId,locationId:locId,locationName:'Пространство',timezone:s.zone,serverNow:'2030-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:s.role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:s.service,busy:[],starts:[{start:selection.start,end:selection.end,state:s.available?'available':'unavailable'}]}],total:1,offset:0,limit:10});
}
async function serve(dir){
 const root=resolve(dir),server=createServer(async(req,res)=>{try{
  let path=resolve(root,'.'+new URL(req.url,'http://local').pathname);
  if(!path.startsWith(root+'/'))path=root+'/index.html';
  let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');res.end(body);
 }catch{res.writeHead(500).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
const until=async(fn)=>{for(let n=0;n<120;n++){if(await fn())return;await new Promise(r=>setTimeout(r,50))}assert.fail('Observed state timeout')};
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS',name)}catch(error){results.push({name,status:'FAIL',error:String(error.stack)});console.log('FAIL',name,error.message);throw error}}
async function setup(base,{width=1440,zone='Asia/Yekaterinburg',role='practitioner'}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});contexts.push(ctx);
 const p=await ctx.newPage();p.setDefaultTimeout(7000);
 const s={zone,role,price:'12513',duration:90,service:15,reject:null,mode:'normal',quotes:[],confirms:[],available:true,contextError:false,sessionError:false,holdQuote:false,holdConfirm:false,releaseQuote:null,releaseConfirm:null};
 p.on('pageerror',e=>errors.push(String(e)));
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==base){errors.push('external '+u.href);return route.abort()}
  if(!u.pathname.startsWith('/api/v1/'))return route.continue();
  ledger.push({path:u.pathname,method:req.method()});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current')return json(role==='guest'||s.sessionError?failure:accounts[role],role==='guest'?401:s.sessionError?503:200);
   if(u.pathname==='/api/v1/booking-quotes'){
    const input=C.BookingQuoteRequest.parse(req.postDataJSON());s.quotes.push(input);
    if(s.holdQuote)await new Promise(r=>s.releaseQuote=r);
    return json(quoteResult(s,input));
   }
   if(u.pathname==='/api/v1/booking-confirmations'){
    const input=C.BookingConfirmationRequest.parse(req.postDataJSON());s.confirms.push(input);
    if(s.holdConfirm)await new Promise(r=>s.releaseConfirm=r);
    if(s.mode==='lost')return route.abort('failed');
    return json(s.mode==='changed'?changed(s,input):confirmed(s,input),s.mode==='changed'?409:200);
   }
   if(req.method()!=='GET')throw Error('Unexpected mutation');
   if(u.pathname.endsWith('/availability'))return json(availability(u,s));
   if(u.pathname==='/api/v1/public/rooms/'+roomId)return json(s.contextError?failure:room,s.contextError?503:200);
   if(u.pathname==='/api/v1/public/locations/'+locId)return json(location(s.zone));
   if(u.pathname==='/api/v1/public/locations')return json(list);
   if(u.pathname.endsWith('/practitioners'))return json(links);
   if(u.pathname==='/api/v1/bookings/'+bookingId)return json(details(s));
   throw Error('Unexpected API '+u.pathname);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,s,ctx};
}
const summary=p=>p.getByRole('region',{name:'Подтверждение брони',exact:true});
const calculate=p=>p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
const action=p=>summary(p).getByRole('button');
async function open(p,base){await p.goto(base+'/rooms/'+roomId+'/book');await p.locator('#booking-start').fill('2030-11-05T23:30');await p.locator('#booking-end').fill('2030-11-06T01:00');}
async function prepared(p,base){await open(p,base);await calculate(p);await summary(p).waitFor();}
try{
 browser=await chromium.launch();const base=await serve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8')).entries).filter(e=>['TakeRoom/Anthropic/BookingSummary','TakeRoom/Anthropic/BookingQuote'].includes(e.title)&&e.type==='story');
 assert.equal(entries.length,14);
 const ctx=await browser.newContext();contexts.push(ctx);const p=await ctx.newPage();p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400)errors.push('resource '+r.status()+' '+r.url())});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin!==base||r.request().url().includes('/api/v1/')?r.abort():r.continue());
 for(const width of [1440,390])for(const entry of entries)await run('story-'+width+'-'+entry.id,async()=>{
  await p.setViewportSize({width,height:width===390?844:1000});await p.goto(base+'/iframe.html?id='+entry.id+'&viewMode=story');const root=p.locator('#storybook-root');await root.getByRole('status').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const button=root.getByRole('button');
  if(entry.id.endsWith('--no-selection')&&entry.title.endsWith('/BookingQuote'))assert.equal(await button.count(),0);
  else if(/--(loading|pending|disabled|no-selection)$/.test(entry.id))assert.equal(await button.isDisabled(),true);
  else{assert.equal(await button.isEnabled(),true);await button.click();await root.getByRole('status').filter({hasText:/— 1\./}).waitFor();}
  if(entry.id.endsWith('--uncertain-disabled'))assert.match(await button.innerText(),/Повторить подтверждение/);
  if(entry.id.endsWith('--large-total'))assert.ok((await root.textContent()).replace(/\s/g,'').includes('9999999999999999999999999999,99₽'));
 });
 await run('storybook-manager-controls',async()=>{
  await p.setViewportSize({width:1440,height:1000});
  await p.goto(base+'/?path=/story/takeroom-anthropic-bookingsummary--selected');
  const frame=p.frameLocator('#storybook-preview-iframe');await frame.locator('#storybook-root').getByRole('button').waitFor();
  await p.getByRole('tab',{name:/Controls/}).click();
  await p.locator('#control-totalLabel').fill('987,65 ₽');
  await frame.locator('#storybook-root').getByText('987,65 ₽',{exact:true}).waitFor();
  await p.locator('#control-disabled').check();await until(()=>frame.locator('#storybook-root').getByRole('button').isDisabled());
  await p.locator('#control-disabled').uncheck();await p.locator('#control-pending').check();
  await until(async()=>await frame.locator('#storybook-root').getByRole('button').getAttribute('aria-busy')==='true');
  assert.equal(await frame.locator('#storybook-root').getByRole('button').isDisabled(),true);
 });
 assert.deepEqual(errors,[]);
}catch(error){results.push({name:'setup-or-final',status:'FAIL',error:String(error.stack)});for(const ctx of contexts)for(const p of ctx.pages())ledger.push({url:p.url(),dom:await p.locator('body').innerText().catch(()=> '')});}
finally{
 for(const ctx of contexts)await ctx.close().catch(()=>{});
 if(browser)await browser.close();
 for(const server of servers)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 5 stories\n\n'+JSON.stringify({results,errors,ledger},null,2)+'\n');
 console.log(JSON.stringify({results,errors},null,2));
 if(results.some(r=>r.status==='FAIL')||errors.length)process.exitCode=1;
}

```

## Browser run 5 stories

{
  "results": [
    {
      "name": "story-1440-takeroom-anthropic-bookingquote--selected",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingquote--no-selection",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingquote--pending",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingquote--previous-price",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingquote--uncertain-disabled",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingquote--disabled",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingquote--large-total",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingsummary--selected",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingsummary--confirmation",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingsummary--no-selection",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingsummary--loading",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingsummary--previous-price",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingsummary--uncertain-retry",
      "status": "PASS"
    },
    {
      "name": "story-1440-takeroom-anthropic-bookingsummary--decimal-and-large-total",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingquote--selected",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingquote--no-selection",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingquote--pending",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingquote--previous-price",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingquote--uncertain-disabled",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingquote--disabled",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingquote--large-total",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingsummary--selected",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingsummary--confirmation",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingsummary--no-selection",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingsummary--loading",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingsummary--previous-price",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingsummary--uncertain-retry",
      "status": "PASS"
    },
    {
      "name": "story-390-takeroom-anthropic-bookingsummary--decimal-and-large-total",
      "status": "PASS"
    },
    {
      "name": "storybook-manager-controls",
      "status": "FAIL",
      "error": "locator.check: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#control-disabled')\n    - locator resolved to <input role=\"switch\" type=\"checkbox\" name=\"disabled\" id=\"control-disabled\"/>\n  - attempting click action\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <td>…</td> intercepts pointer events\n  - retrying click action\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <html lang=\"en\">…</html> intercepts pointer events\n  - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    3 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n      - waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <html lang=\"en\">…</html> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n      - waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n      - waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <td>…</td> intercepts pointer events\n  - retrying click action\n    - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <html lang=\"en\">…</html> intercepts pointer events\n  - retrying click action\n    - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <td>…</td> intercepts pointer events\n  - retrying click action\n    - waiting 500ms\n\n    at /workspace/[eval1]:108:40\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:101:2"
    },
    {
      "name": "setup-or-final",
      "status": "FAIL",
      "error": "locator.check: Timeout 8000ms exceeded.\nCall log:\n  - waiting for locator('#control-disabled')\n    - locator resolved to <input role=\"switch\" type=\"checkbox\" name=\"disabled\" id=\"control-disabled\"/>\n  - attempting click action\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <td>…</td> intercepts pointer events\n  - retrying click action\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <html lang=\"en\">…</html> intercepts pointer events\n  - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    3 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n      - waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <html lang=\"en\">…</html> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n      - waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n      - waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <td>…</td> intercepts pointer events\n  - retrying click action\n    - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <html lang=\"en\">…</html> intercepts pointer events\n  - retrying click action\n    - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n    - <td>…</td> intercepts pointer events\n  - retrying click action\n    - waiting 500ms\n\n    at /workspace/[eval1]:108:40\n    at async run (/workspace/[eval1]:41:33)\n    at async file:///workspace/[eval1]:101:2"
    }
  ],
  "errors": [],
  "ledger": [
    {
      "url": "http://127.0.0.1:43389/?path=/story/takeroom-anthropic-bookingsummary--selected",
      "dom": "Storybook\nSkip to content\nSearch for components\n⌃ K\nStories\nTAKEROOM\nAccountLifecycle\nAdmin accounts\nCatalogs\nAnthropic\nAssociationForms\nAssociationViews\nBookingInterval\nBookingQuote\nProfile editors\nPublicPractitioner\nPublicHolding\nPublicLocation\nPublicRoom\nPublicationLifecycle\nPractitionerDetails\nAvailabilityGrid\nCalendarNavigation\nAlert\nBadge\nBookingSummary\nSelected\nSkip to content\nРасчёт перед явным подтверждением\nNo Selection\nLoading\nPrevious Price\nUncertain Retry\nDecimal And Large Total\nButton\nCheckbox\nContactValue\nEmptyState\nFilterDialog\nIconButton\nModal\nOwnerNavigation\nPagination\nRoleChooser\nSearchBar\nSegmentedControl\nSelectField\nSkeleton\nSpaceCard\nSpecialistCard\nSwitch\nTextField\nTopNav\nAssociations\nAuth\nBooking\nInlineBooking\nHolding\nLocationAddress\nLocationEditor\nLocationSavedMap\nRoomCard\nLocationSearch\nBookingCancellation\nBookingServicing\nOwnerCalendar\nPractitionerCalendar\nPractitioner city\nPractitionerSchedule\nPractitionerSearch\nPublicAssociations\nPublicPractitioner\nAvailabilityShell\nPublicPlace\nRoomEditor\nRoomRentalTerms\nRoomSchedule\nRoomDetails\nAdminAccountTable\nUnsavedChanges\nUI Kit\nLocationGroup\nToolbar\n100%\nMain preview area\nSkip to sidebar\nAddon panel\nControls\n8\nActions\nInteractions\nName\tControl\ntimezoneLabel\t\n\nintervalLabel\t\n\ntotalLabel\t\n\ndurationMinutes\t\n\nservicingMinutes\t\n\nactionLabel\t\n\npending\t\nFalseTrue\ndisabled\t\nFalseTrue\nonConfirm\t-"
    }
  ]
}

## Controls harness correction

Run5 matrix28views PASS. Manager totalLabel editing PASS before checkbox pointer interception timeout. Storybook custom switch overlays raw input; target visible True/False label, as established K05 evidence. Run6 only outstanding manager case, first correction of this case.

## Exact inline probe 6

```javascript
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10d-booking-summary.md',results=[],errors=[],ledger=[],servers=[],contexts=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',actorId='33333333-3333-4333-8333-333333333333',bookingId='44444444-4444-4444-8444-444444444444';
const selection={roomId,start:'2030-11-05T18:30:00.000Z',end:'2030-11-05T20:00:00.000Z'};
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'12513',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:15,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:15});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Кабинет',description:null,equipment:[],schedule:{weekly:[],exceptions:[]},rentalTerms:terms});
const location=(zone)=>C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:actorId,name:'Пространство',description:null,city:{providerPlaceId:'fixture',name:'Город',region:'Регион',countryCode:'ru',timezone:zone},address:'Садовая, 1',point:{longitude:60,latitude:55},mapUrl:null,contacts});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map(type=>[type,C.AccountResponse.parse({id:actorId,type,status:'active',email:'fixture@example.test'})]));
const failure=C.ApiError.parse({error:{code:'UNAVAILABLE',message:'Временная ошибка'}});
const list=C.LocationSearchResponse.parse({items:[],total:0}),links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=(s)=>C.BookingQuote.parse({priceMinor:s.price,currency:'RUB',durationMinutes:s.duration,servicingMinutes:s.service});
const quoteResult=(s,input=selection)=>C.BookingQuoteResult.parse(s.reject?{outcome:'rejected',code:s.reject}:{outcome:'available',...input,timezone:s.zone,roomName:room.name,locationName:location(s.zone).name,quote:quote(s)});
const snapshots=(zone)=>({roomName:room.name,locationName:'Пространство',holdingName:'Холдинг',practitionerName:'Мастер',address:'Садовая, 1',timezone:zone});
function confirmed(s,input){
 const {confirmedTotalMinor,...identity}=input;
 return C.BookingConfirmationResult.parse({outcome:'confirmed',...identity,bookingId,quote:quote({...s,price:confirmedTotalMinor}),terms,snapshots:snapshots(s.zone)});
}
function changed(s,input){return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'PRICE_CHANGED',quote:quote({...s,price:'15013'})});}
function details(s){return C.BookingDetailsResponse.parse({id:bookingId,...selection,isCancelled:false,quote:quote(s),terms,snapshots:snapshots(s.zone),timezone:s.zone,locationContacts:contacts,practitionerContacts:contacts});}
function availability(u,s){
 const resource=u.pathname.includes('/locations/')?'locations':'rooms';
 return C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?roomId:locId,locationId:locId,locationName:'Пространство',timezone:s.zone,serverNow:'2030-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:s.role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,servicingMinutes:s.service,busy:[],starts:[{start:selection.start,end:selection.end,state:s.available?'available':'unavailable'}]}],total:1,offset:0,limit:10});
}
async function serve(dir){
 const root=resolve(dir),server=createServer(async(req,res)=>{try{
  let path=resolve(root,'.'+new URL(req.url,'http://local').pathname);
  if(!path.startsWith(root+'/'))path=root+'/index.html';
  let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');res.end(body);
 }catch{res.writeHead(500).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
const until=async(fn)=>{for(let n=0;n<120;n++){if(await fn())return;await new Promise(r=>setTimeout(r,50))}assert.fail('Observed state timeout')};
async function run(name,fn){if(name!=='storybook-manager-controls')return;try{await fn();results.push({name,status:'PASS'});console.log('PASS',name)}catch(error){results.push({name,status:'FAIL',error:String(error.stack)});console.log('FAIL',name,error.message);throw error}}
async function setup(base,{width=1440,zone='Asia/Yekaterinburg',role='practitioner'}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});contexts.push(ctx);
 const p=await ctx.newPage();p.setDefaultTimeout(7000);
 const s={zone,role,price:'12513',duration:90,service:15,reject:null,mode:'normal',quotes:[],confirms:[],available:true,contextError:false,sessionError:false,holdQuote:false,holdConfirm:false,releaseQuote:null,releaseConfirm:null};
 p.on('pageerror',e=>errors.push(String(e)));
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==base){errors.push('external '+u.href);return route.abort()}
  if(!u.pathname.startsWith('/api/v1/'))return route.continue();
  ledger.push({path:u.pathname,method:req.method()});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  try{
   if(u.pathname==='/api/v1/auth/sessions/current')return json(role==='guest'||s.sessionError?failure:accounts[role],role==='guest'?401:s.sessionError?503:200);
   if(u.pathname==='/api/v1/booking-quotes'){
    const input=C.BookingQuoteRequest.parse(req.postDataJSON());s.quotes.push(input);
    if(s.holdQuote)await new Promise(r=>s.releaseQuote=r);
    return json(quoteResult(s,input));
   }
   if(u.pathname==='/api/v1/booking-confirmations'){
    const input=C.BookingConfirmationRequest.parse(req.postDataJSON());s.confirms.push(input);
    if(s.holdConfirm)await new Promise(r=>s.releaseConfirm=r);
    if(s.mode==='lost')return route.abort('failed');
    return json(s.mode==='changed'?changed(s,input):confirmed(s,input),s.mode==='changed'?409:200);
   }
   if(req.method()!=='GET')throw Error('Unexpected mutation');
   if(u.pathname.endsWith('/availability'))return json(availability(u,s));
   if(u.pathname==='/api/v1/public/rooms/'+roomId)return json(s.contextError?failure:room,s.contextError?503:200);
   if(u.pathname==='/api/v1/public/locations/'+locId)return json(location(s.zone));
   if(u.pathname==='/api/v1/public/locations')return json(list);
   if(u.pathname.endsWith('/practitioners'))return json(links);
   if(u.pathname==='/api/v1/bookings/'+bookingId)return json(details(s));
   throw Error('Unexpected API '+u.pathname);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,s,ctx};
}
const summary=p=>p.getByRole('region',{name:'Подтверждение брони',exact:true});
const calculate=p=>p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
const action=p=>summary(p).getByRole('button');
async function open(p,base){await p.goto(base+'/rooms/'+roomId+'/book');await p.locator('#booking-start').fill('2030-11-05T23:30');await p.locator('#booking-end').fill('2030-11-06T01:00');}
async function prepared(p,base){await open(p,base);await calculate(p);await summary(p).waitFor();}
try{
 browser=await chromium.launch();const base=await serve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8')).entries).filter(e=>['TakeRoom/Anthropic/BookingSummary','TakeRoom/Anthropic/BookingQuote'].includes(e.title)&&e.type==='story');
 assert.equal(entries.length,14);
 const ctx=await browser.newContext();contexts.push(ctx);const p=await ctx.newPage();p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400)errors.push('resource '+r.status()+' '+r.url())});
 await ctx.route('**/*',r=>new URL(r.request().url()).origin!==base||r.request().url().includes('/api/v1/')?r.abort():r.continue());
 for(const width of [1440,390])for(const entry of entries)await run('story-'+width+'-'+entry.id,async()=>{
  await p.setViewportSize({width,height:width===390?844:1000});await p.goto(base+'/iframe.html?id='+entry.id+'&viewMode=story');const root=p.locator('#storybook-root');await root.getByRole('status').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const button=root.getByRole('button');
  if(entry.id.endsWith('--no-selection')&&entry.title.endsWith('/BookingQuote'))assert.equal(await button.count(),0);
  else if(/--(loading|pending|disabled|no-selection)$/.test(entry.id))assert.equal(await button.isDisabled(),true);
  else{assert.equal(await button.isEnabled(),true);await button.click();await root.getByRole('status').filter({hasText:/— 1\./}).waitFor();}
  if(entry.id.endsWith('--uncertain-disabled'))assert.match(await button.innerText(),/Повторить подтверждение/);
  if(entry.id.endsWith('--large-total'))assert.ok((await root.textContent()).replace(/\s/g,'').includes('9999999999999999999999999999,99₽'));
 });
 await run('storybook-manager-controls',async()=>{
  await p.setViewportSize({width:1440,height:1000});
  await p.goto(base+'/?path=/story/takeroom-anthropic-bookingsummary--selected');
  const frame=p.frameLocator('#storybook-preview-iframe');await frame.locator('#storybook-root').getByRole('button').waitFor();
  await p.getByRole('tab',{name:/Controls/}).click();
  await p.locator('#control-totalLabel').fill('987,65 ₽');
  await frame.locator('#storybook-root').getByText('987,65 ₽',{exact:true}).waitFor();
  await p.locator('label[for="control-disabled"]').getByText('True',{exact:true}).click();await until(()=>frame.locator('#storybook-root').getByRole('button').isDisabled());
  await p.locator('label[for="control-disabled"]').getByText('False',{exact:true}).click();await p.locator('label[for="control-pending"]').getByText('True',{exact:true}).click();
  await until(async()=>await frame.locator('#storybook-root').getByRole('button').getAttribute('aria-busy')==='true');
  assert.equal(await frame.locator('#storybook-root').getByRole('button').isDisabled(),true);
 });
 assert.deepEqual(errors,[]);
}catch(error){results.push({name:'setup-or-final',status:'FAIL',error:String(error.stack)});for(const ctx of contexts)for(const p of ctx.pages())ledger.push({url:p.url(),dom:await p.locator('body').innerText().catch(()=> '')});}
finally{
 for(const ctx of contexts)await ctx.close().catch(()=>{});
 if(browser)await browser.close();
 for(const server of servers)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 6 Controls-only\n\n'+JSON.stringify({results,errors,ledger},null,2)+'\n');
 console.log(JSON.stringify({results,errors},null,2));
 if(results.some(r=>r.status==='FAIL')||errors.length)process.exitCode=1;
}

```

## Browser run 6 Controls-only

{
  "results": [
    {
      "name": "storybook-manager-controls",
      "status": "PASS"
    }
  ],
  "errors": [],
  "ledger": []
}

## Final integrity

B08 manifest 563/563 unchanged, digest 3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa. Immutable model/API/old CSS/story hashes 7/7 unchanged; shared index prefix unchanged. New source newline/trailing-whitespace PASS. Scoped git diff --check PASS.

## Acceptance and mapping

Status: PASS for K10d client/UI scope. Coordinator B08 common check2, web build and Storybook build PASS; agent did not repeat shared builds. Exact inline commands above were executed only as:
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<...'
Inside Make/Docker: node --input-type=module <<... with the recorded block. Targeted formatting used pnpm exec prettier --write on the five implementation/story files via the same Make shell.

- App: 11 standalone cases PASS (run2 seven plus run3 four), 8 public consumer cases PASS (run4). Actual room/location at 1440x1000 and 390x844; browser America/Los_Angeles; actual Asia/Yekaterinburg and Europe/Moscow formatting.
- Storybook: all 14 exports at both widths, 28 views PASS (run5). Selected/Confirmation retain quote semantics without fake success; NoSelection disabled shared-only, adapter null; Loading maps to pending. PreviousPrice, UncertainRetry, DecimalAndLargeTotal cover current presentation. Feature stories cover real adapter guards, not a second summary implementation.
- Actual price 12513 minor displays 125,13 RUB; 30-digit minor retains exact 28-digit whole units. Servicing0/15/45 and duration45/90/1440, previous string "0" explicitly checked. No assumed hourly rate or fixed city.
- PRICE_CHANGED shows old/new prices and requires second click/new attempt. Lost-response retry checks deep equality of the complete parsed request (attemptId, roomId, start, end, confirmedTotalMinor), fields locked, navigation only on confirmed response. Request bodies stayed entirely mocked; real API/DB concurrency/idempotency A21 not verified.
- Public room/location lost-response retry stays enabled after availability changes, new quote disabled. Unverified session hides the consumer then verified recovery restores the same pending attempt. Guest/owner/admin see no quote or confirm.
- Story Controls actual manager changes totalLabel and disabled/pending. Custom Storybook checkbox initially intercepted pointer; corrected visible True/False labels. Only manager case retried.
- Browser pageerrors0. Storybook resource errors0. Unknown API/external requests abort; no proxy, no real writes. All servers/browser contexts closed in finally.
- Screenshot .cache/plan0063/K10d-booking-summary.png taken from actual mobile standalone consumer and visually inspected by agent via SSH base64 image forwarding, no VM artifact copy: dates, money, button and card fully visible; no overflow.
- Execution history preserved: run1 eleven identical setup locator timeouts, zero product assertions reached; run2 seven PASS then incorrect native-step assumption; run3 four outstanding cases PASS; run4 eight PASS; run5 twenty-eight PASS then Storybook manager raw-input click interception; run6 Controls PASS. Fix attempts: label1, step1, manager1; none reached3. Passed groups not repeated.
- Parent/status/graph remain coordinator-owned. K10 whole package not declared done; sibling K10a/b/c/e/f own other UI; K11 details/list/cancel remains separate.

## Exact integrity inline command

```javascript
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const report='memory/verification/0063-K10d-booking-summary.md';
const text=await readFile(report,'utf8');
const hash=data=>createHash('sha256').update(data).digest('hex');
const manifest=JSON.parse(await readFile('.cache/plan0063/B08-source-sha256.json','utf8'));
for(const [path,expected]of Object.entries(manifest.files))assert.equal(hash(await readFile(path)),expected,path);
const immutable=[...text.matchAll(/^- (apps\/[^:]+): ([a-f0-9]{64})$/gm)];
for(const [,path,expected]of immutable)assert.equal(hash(await readFile(path)),expected,path);
const barrel=await readFile('apps/web/src/shared/ui/index.ts','utf8');
const addition="\nexport { BookingSummary, type BookingSummaryProps } from './BookingSummary';\n";
assert.ok(barrel.endsWith(addition));assert.equal(hash(barrel.slice(0,-addition.length)),text.match(/Shared index prefix SHA256: ([a-f0-9]+)/)[1]);
const paths=['apps/web/src/shared/ui/BookingSummary.tsx','apps/web/src/shared/ui/BookingSummary.module.css','apps/web/src/shared/ui/BookingSummary.stories.js','apps/web/src/features/booking/ui/BookingQuote.tsx','apps/web/src/features/booking/ui/BookingQuote.stories.js'];
for(const path of paths){const source=await readFile(path,'utf8');assert.ok(source.endsWith('\n'));assert.ok(!/[ \t]+$/m.test(source),path);}
await appendFile(report,'\n## Final integrity\n\nB08 manifest '+Object.keys(manifest.files).length+'/'+Object.keys(manifest.files).length+' unchanged, digest '+manifest.digest+'. Immutable model/API/old CSS/story hashes '+immutable.length+'/'+immutable.length+' unchanged; shared index prefix unchanged. New source newline/trailing-whitespace PASS. Scoped git diff --check PASS.\n');
console.log('PASS manifest563, immutable7, barrel prefix, source whitespace');

```
