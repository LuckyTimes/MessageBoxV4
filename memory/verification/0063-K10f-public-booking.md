# K10f — inline/public booking

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
Direct SSH, shell=/bin/sh login=false. Node/pnpm/browser only Make/Docker.
Source four files: InlineBooking.tsx, PublicBooking.tsx, PublicBooking.module.css, InlineBooking.stories.js.
Existing dirty baseline preserved. No hooks/API/context/navigation/storage changes.
SOURCE_READY reported; common gate and browser GO pending.

Formatting command: make -C prog sh stdin:
pnpm exec prettier --write apps/web/src/features/booking/ui/InlineBooking.tsx apps/web/src/features/booking/ui/PublicBooking.tsx apps/web/src/features/booking/ui/PublicBooking.module.css apps/web/src/features/booking/ui/InlineBooking.stories.js
Result PASS (all four).

git -C prog diff --check -- apps/web/src/features/booking/ui/InlineBooking.tsx apps/web/src/features/booking/ui/PublicBooking.tsx → PASS.

Stories: Editable, NoSelection, NonPractitioner, ContextPending, ContextError, Pending, UncertainUnavailable, PriceChanged, LockedMismatch, LongContent.
Callbacks only update observable output; object/available controls modify actual component props.
Story states are presentation evidence, not proof of hook identity.

## Protected source baseline before browser

K10d/e are concurrent authorized owners; their final quote/standalone hashes will be captured at common freeze.
d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db  prog/apps/web/src/features/booking/model/booking-actions.ts
e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819  prog/apps/web/src/features/booking/model/booking-display.ts
2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22  prog/apps/web/src/features/booking/model/use-booking.ts
afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697  prog/apps/web/src/features/booking/model/use-public-booking.ts
5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c  prog/apps/web/src/features/booking/api/booking.ts
4c4e8a27b69709eed93546bababc9c22d844467b77d67cb3ce70661eba6f4e02  prog/apps/web/src/shared/booking-context/booking-context.spec.ts
efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895  prog/apps/web/src/shared/booking-context/booking-context.ts
4cd60b3f5863754f10bdb0ac1bf182729982cca104175534f474b855418ba8dc  prog/apps/web/src/shared/booking-context/index.ts
433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037  prog/apps/web/src/shared/booking-context/login-return.ts
627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f  prog/apps/web/src/shared/navigation/index.ts
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d  prog/apps/web/src/shared/navigation/unsaved-changes-context.ts
0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b  prog/apps/web/src/shared/navigation/unsaved-changes.spec.ts
1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7  prog/apps/web/src/shared/navigation/use-route-anchor.ts
c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6  prog/apps/web/src/shared/navigation/use-unsaved-changes.ts
3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad  prog/apps/web/src/shared/navigation/UnsavedChangesProvider.tsx
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb  prog/apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx
c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333  prog/apps/web/src/features/auth/model/use-session.ts
7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54  prog/apps/web/src/pages/public-room/PublicRoomPage.tsx
e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25  prog/apps/web/src/pages/public-location/PublicLocationPage.tsx

## Browser script (run only after GO_BROWSER)

Exact command wrapper: direct SSH cd root, python3 extracts this javascript block and pipes within remote command to make -C prog sh; stdin contains node --input-type=module heredoc. No standalone harness file.

```javascript
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K10f-public-booking.md';
const results=[],errors=[],requests=[],servers=[],contexts=[];
process.on('uncaughtException',async error=>{await appendFile(report,'\nPreflight/setup failure: '+String(error.stack)+'\n');console.error(error);process.exitCode=1;});
const selectedCases=(process.env.K10F_CASES??'').split(',').filter(Boolean);
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',actorId='33333333-3333-4333-8333-333333333333',otherId='44444444-4444-4444-8444-444444444444',bookingId='55555555-5555-4555-8555-555555555555';
const city={providerPlaceId:'vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'};
const contacts={phone:'+7 999 123-45-67',contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:240,bookingHorizonDays:30,defaultServicingMinutes:30});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Кабинет восстановления — 北',description:'Комната для практики',equipment:[],schedule:{weekly:[{weekday:2,intervals:[{startMinute:540,endMinute:1200}]}],exceptions:[]},rentalTerms:terms});
const location=C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:otherId,name:'Баланс у моря',description:null,city,address:'Садовая улица, 12',point:{longitude:131.9,latitude:43.1},mapUrl:null,contacts});
const longRoom=C.PublicPageResponse.parse({...room,name:'Кабинет для индивидуальной практики '.repeat(7)});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Временная ошибка проверки'}});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map(type=>[type,C.AccountResponse.parse({id:actorId,type,status:'active',email:'fixture@example.test'})]));
const otherAccount=C.AccountResponse.parse({...accounts.practitioner,id:otherId});
const selection={roomId,start:'2026-11-10T00:00:00.000Z',end:'2026-11-10T01:00:00.000Z'};
const quote={priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:30};
const snapshots={roomName:room.name,locationName:location.name,holdingName:'Холдинг',practitionerName:'Мастер',address:location.address,timezone:city.timezone};
const quotes=Object.fromEntries(['normal','large','changed'].map(mode=>[mode,C.BookingQuoteResult.parse({outcome:'available',...selection,timezone:city.timezone,roomName:room.name,locationName:location.name,quote:{...quote,priceMinor:mode==='large'?'885443715538058477472':mode==='changed'?'150000':'100000'}})]));
const rejectedQuote=C.BookingQuoteResult.parse({outcome:'rejected',code:'ROOM_OCCUPIED'});
const list=C.LocationSearchResponse.parse({items:[],total:40});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
const details=C.BookingDetailsResponse.parse({id:bookingId,...selection,isCancelled:false,quote,terms,snapshots,timezone:city.timezone,locationContacts:contacts,practitionerContacts:contacts});
function confirmation(input,mode){
 if(mode==='changed') return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'PRICE_CHANGED',quote:quotes.changed.quote});
 if(mode==='rejected') return C.BookingConfirmationResult.parse({outcome:'rejected',attemptId:input.attemptId,code:'ROOM_OCCUPIED'});
 const {confirmedTotalMinor,...identity}=input;
 return C.BookingConfirmationResult.parse({outcome:'confirmed',...identity,bookingId,quote:{...quote,priceMinor:confirmedTotalMinor},terms,snapshots});
}
const exampleRequest=C.BookingConfirmationRequest.parse({...selection,attemptId:otherId,confirmedTotalMinor:quote.priceMinor});
for(const mode of ['changed','rejected','normal'])confirmation(exampleRequest,mode);
function availability(u,s){
 const resource=u.pathname.includes('/locations/')?'locations':'rooms';
 return C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?roomId:locId,locationId:locId,locationName:location.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:s.role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:s.long?longRoom.name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:240,bookingHorizonDays:30,servicingMinutes:30,busy:[],starts:[{start:selection.start,end:selection.end,state:s.available?'available':'unavailable'}]}],total:1,offset:0,limit:10});
}
for(const resource of ['rooms','locations'])for(const role of ['guest','practitioner','owner','admin'])for(const available of [true,false])for(const long of [true,false])availability(new URL('http://fixture/'+resource+'/?start=2026-11-09T14:00:00.000Z&end=2026-11-10T14:00:00.000Z&durationMinutes=60'),{role,available,long});
const protectedFiles=[
'apps/web/src/features/booking/model/use-public-booking.ts','apps/web/src/features/booking/model/use-booking.ts','apps/web/src/features/booking/model/booking-actions.ts','apps/web/src/features/booking/model/booking-display.ts','apps/web/src/features/booking/api/booking.ts',
'apps/web/src/shared/booking-context/booking-context.ts','apps/web/src/shared/booking-context/login-return.ts','apps/web/src/shared/navigation/UnsavedChangesProvider.tsx','apps/web/src/features/auth/model/use-session.ts',
'apps/web/src/features/booking/ui/BookingQuote.tsx','apps/web/src/shared/ui/BookingSummary.tsx','apps/web/src/features/booking/ui/BookingForm.tsx','apps/web/src/features/booking/ui/BookingInterval.tsx','apps/web/src/pages/booking/ui/BookingPage.tsx','apps/web/src/pages/public-room/PublicRoomPage.tsx','apps/web/src/pages/public-location/PublicLocationPage.tsx'];
async function hashes(){return Object.fromEntries(await Promise.all(protectedFiles.map(async p=>[p,createHash('sha256').update(await readFile(p)).digest('hex')])));}
const before=await hashes();
async function serve(dir){
 const root=resolve(dir),s=createServer(async(req,res)=>{try{
 let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';
 let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}
 res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body);
 }catch{res.writeHead(500);res.end()}});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port;
}
async function run(name,fn){
 if(selectedCases.length&&!selectedCases.includes(name))return;
 try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}
 catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<150;i++){if(await fn())return;await sleep(40)}assert.fail('timed out waiting for observed state');}
async function setup(base,{role='practitioner',width=1440,resource='rooms',selected=true,long=false,contextDelay=0}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});contexts.push(ctx);
 const p=await ctx.newPage();p.setDefaultTimeout(8000);await p.clock.install({time:new Date('2026-11-05T00:00:00Z')});
 const s={role,available:true,long,sessionStatus:200,roomStatus:200,locationStatus:200,quoteMode:'normal',confirmMode:'lost',quotes:[],confirms:[],contextDelay,holdList:false,holdConfirm:false,holdQuote:false,listRelease:null,confirmRelease:null,quoteRelease:null,sessionRequests:0};
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
 await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),method=req.method();
 try{
 if(u.origin!==base){errors.push('external '+u.href);await route.abort();return}
 if(!u.pathname.startsWith('/api/v1/')){await route.continue();return}
 requests.push({method,path:u.pathname});
 const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 if(u.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){
 s.sessionRequests++;
 if(s.sessionStatus!==200)return await json(failure,s.sessionStatus);
 return await json(s.role==='guest'?failure:s.role==='other'?otherAccount:accounts[s.role],s.role==='guest'?401:200);
 }
 if(u.pathname==='/api/v1/booking-quotes'&&method==='POST'){
 const input=C.BookingQuoteRequest.parse(req.postDataJSON());s.quotes.push(input);
 if(s.holdQuote)await new Promise(r=>s.quoteRelease=r);
 if(s.quoteMode==='network')return await route.abort();
 return await json(s.quoteMode==='rejected'?rejectedQuote:quotes[s.quoteMode]);
 }
 if(u.pathname==='/api/v1/booking-confirmations'&&method==='POST'){
 const input=C.BookingConfirmationRequest.parse(req.postDataJSON());s.confirms.push(input);
 if(s.holdConfirm)await new Promise(r=>s.confirmRelease=r);
 if(s.confirmMode==='lost')return await route.abort();
 return await json(confirmation(input,s.confirmMode),['changed','rejected'].includes(s.confirmMode)?409:200);
 }
 if(method!=='GET')throw Error('unexpected mutation '+u.href);
 if(u.pathname.endsWith('/availability'))return await json(availability(u,s));
 if(u.pathname==='/api/v1/public/rooms/'+roomId){
 if(s.contextDelay)await sleep(s.contextDelay);
 return await json(s.roomStatus===200?(s.long?longRoom:room):failure,s.roomStatus);
 }
 if(u.pathname==='/api/v1/public/locations/'+locId)return await json(s.locationStatus===200?location:failure,s.locationStatus);
 if(u.pathname==='/api/v1/public/locations'){
 if(s.holdList)await new Promise(r=>s.listRelease=r);
 return await json(list);
 }
 if(u.pathname==='/api/v1/public/locations/'+locId+'/practitioners')return await json(links);
 if(u.pathname==='/api/v1/bookings/'+bookingId)return await json(details);
 throw Error('unexpected API '+method+' '+u.href);
 }catch(e){errors.push('route '+String(e));await route.abort().catch(()=>{});}
 });
 const q=selected?new URLSearchParams({...selection,date:'2026-11-10',view:'day',durationMinutes:'60',timezone:city.timezone,returnTo:'/public/locations?cityId=vladivostok'}).toString():'';
 await p.goto(base+'/public/'+resource+'/'+(resource==='rooms'?roomId:locId)+(q?'?'+q:''));
 const box=p.getByRole('region',{name:'Бронирование выбранного интервала',exact:true});
 const calculate=p.getByRole('button',{name:'Рассчитать стоимость',exact:true});
 const confirm=()=>p.getByRole('button',{name:/^(Подтвердить за|Повторить подтверждение)/});
 return {p,s,ctx,box,calculate,confirm};
}
async function ready(x){await x.calculate.waitFor();await until(()=>x.calculate.isEnabled());}
async function calculate(x){await ready(x);await x.calculate.click();await x.confirm().waitFor();}
async function lost(x){await calculate(x);await x.confirm().click();await x.p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();}
async function tick(x){const old=x.s.sessionRequests;await x.p.clock.fastForward(31000);await until(()=>x.s.sessionRequests>old);}
async function storage(p){return p.evaluate(()=>({local:{...localStorage},session:{...sessionStorage}}));}
try{
 const base=await serve('apps/web/dist'),stories=await serve('apps/web/dist/storybook');
 browser=await chromium.launch();
 for(const role of ['guest','owner','admin'])await run('role-'+role,async()=>{const x=await setup(base,{role});await x.p.getByRole('heading',{name:room.name,exact:true}).waitFor();assert.equal(await x.box.count(),0);assert.equal(x.s.quotes.length,0);await x.ctx.close();});
 for(const resource of ['rooms','locations'])await run('editable-'+resource,async()=>{const x=await setup(base,{resource});await ready(x);assert.match(await x.box.innerText(),/10.11.2026 10:00.*10.11.2026 11:00/s);assert.match(await x.box.innerText(),/Asia\/Vladivostok/);await x.calculate.focus();const focus=await x.calculate.evaluate(e=>({active:e===document.activeElement,outline:getComputedStyle(e).outlineStyle}));assert(focus.active);assert.notEqual(focus.outline,'none');await x.p.keyboard.press('Enter');await x.confirm().waitFor();assert.equal(x.s.quotes.length,1);assert.equal(x.s.confirms.length,0);await x.ctx.close();});
 await run('no-selection-invalid',async()=>{for(const suffix of ['', '?roomId=bad&start=bad&end=bad']){const x=await setup(base,{selected:false});if(suffix)await x.p.goto(base+'/public/rooms/'+roomId+suffix);await x.p.getByRole('heading',{name:room.name,exact:true}).waitFor();assert.equal(await x.box.count(),0);await x.ctx.close();}});
 await run('quote-pending-rejections',async()=>{const x=await setup(base);await ready(x);x.s.holdQuote=true;await x.calculate.click();await until(()=>Boolean(x.s.quoteRelease));assert(await x.calculate.isDisabled());await x.calculate.evaluate(e=>{e.click();e.click()});assert.equal(x.s.quotes.length,1);x.s.quoteRelease();await x.confirm().waitFor();x.s.holdQuote=false;x.s.quoteMode='rejected';await x.calculate.click();await x.p.getByRole('alert').filter({hasText:'Комната уже занята'}).waitFor();assert.equal(await x.confirm().count(),0);x.s.quoteMode='network';await x.calculate.click();await x.p.getByRole('alert').filter({hasText:/Failed to fetch|fetch|Network/}).waitFor();assert.equal(x.s.confirms.length,0);await x.ctx.close();});
 await run('price-changed-explicit',async()=>{const x=await setup(base);x.s.confirmMode='changed';await calculate(x);await x.confirm().click();await x.p.getByRole('alert').filter({hasText:'Цена изменилась'}).waitFor();assert.match(await x.box.innerText(),/Прежняя сумма/);assert.equal(x.s.confirms.length,1);assert.equal(x.s.confirms[0].confirmedTotalMinor,'100000');await until(()=>x.confirm().isEnabled());x.s.confirmMode='normal';await x.confirm().click();await x.p.waitForURL('**/bookings/'+bookingId);assert.equal(x.s.confirms.length,2);assert.equal(x.s.confirms[1].confirmedTotalMinor,'150000');assert.notEqual(x.s.confirms[0].attemptId,x.s.confirms[1].attemptId);assert.equal(await x.p.getByRole('dialog').count(),0);await x.ctx.close();});
 await run('confirm-pending-double-rejection',async()=>{const x=await setup(base);await calculate(x);x.s.holdConfirm=true;x.s.confirmMode='rejected';await x.confirm().click();await until(()=>Boolean(x.s.confirmRelease));assert(await x.confirm().isDisabled());await x.confirm().evaluate(e=>{e.click();e.click()});assert.equal(x.s.confirms.length,1);x.s.confirmRelease();await x.p.getByRole('alert').filter({hasText:'Комната уже занята'}).waitFor();assert.equal(await x.confirm().count(),0);await x.ctx.close();});
 await run('uncertain-unavailable-guard-storage',async()=>{const x=await setup(base);const initial=await storage(x.p);await calculate(x);x.s.available=false;await x.confirm().click();await x.p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();assert(await x.calculate.isDisabled());assert(await x.confirm().isEnabled());await x.p.getByRole('link',{name:'Каталог площадок',exact:true}).first().click();await x.p.getByRole('dialog').waitFor();await x.p.getByRole('button',{name:'Остаться и продолжить'}).click();assert(await x.confirm().isEnabled());x.s.confirmMode='normal';await x.confirm().click();await x.p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(x.s.confirms[0],x.s.confirms[1]);assert.equal(Object.keys(x.s.confirms[0]).length,5);assert.deepEqual(await storage(x.p),initial);await x.ctx.close();});
 await run('session-503-reverify-same-attempt',async()=>{const x=await setup(base);await lost(x);x.s.sessionStatus=503;await tick(x);const warning=x.p.getByRole('alert').filter({hasText:'Сессия пока не подтверждена'});await warning.waitFor();assert.equal(await x.box.count(),0);assert.equal(await warning.locator('[role=alert]').count(),0);x.s.sessionStatus=200;await x.p.getByRole('button',{name:'Повторить проверку сессии'}).click();await x.p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();x.s.confirmMode='normal';await x.confirm().click();await x.p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(x.s.confirms[0],x.s.confirms[1]);await x.ctx.close();});
 await run('confirmed-unverified-delays-navigation',async()=>{const x=await setup(base);await calculate(x);x.s.holdConfirm=true;x.s.confirmMode='normal';await x.confirm().click();await until(()=>Boolean(x.s.confirmRelease));x.s.sessionStatus=503;await tick(x);await x.p.getByRole('button',{name:'Повторить проверку сессии'}).waitFor();x.s.confirmRelease();await sleep(300);assert(x.p.url().includes('/public/rooms/'));x.s.sessionStatus=200;await x.p.getByRole('button',{name:'Повторить проверку сессии'}).click();await x.p.waitForURL('**/bookings/'+bookingId);assert.equal(x.s.confirms.length,1);await x.ctx.close();});
 await run('identity-change-stale-completion',async()=>{const x=await setup(base);await calculate(x);x.s.holdConfirm=true;x.s.confirmMode='normal';await x.confirm().click();await until(()=>Boolean(x.s.confirmRelease));x.s.role='other';await tick(x);await until(()=>x.calculate.isEnabled());assert.equal(await x.confirm().count(),0);x.s.confirmRelease();await sleep(300);assert(x.p.url().includes('/public/rooms/'));assert.equal(await x.confirm().count(),0);x.s.role='owner';await tick(x);await until(async()=>await x.box.count()===0);await x.ctx.close();});
 await run('room-error-recovery',async()=>{const x=await setup(base);await lost(x);x.s.roomStatus=503;await tick(x);await x.p.getByRole('heading',{name:'Не удалось загрузить комнату'}).waitFor();assert.match(await x.box.innerText(),new RegExp(room.name));assert(await x.confirm().isEnabled());x.s.confirmMode='normal';await x.confirm().click();await x.p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(x.s.confirms[0],x.s.confirms[1]);await x.ctx.close();});
 await run('location-pending-recovery',async()=>{const x=await setup(base,{resource:'locations'});await lost(x);x.s.holdList=true;await x.p.getByRole('navigation',{name:'Комнаты локации',exact:true}).getByRole('button',{name:'Далее'}).click();await until(()=>Boolean(x.s.listRelease));await x.p.getByText('Загрузка страницы…',{exact:true}).waitFor();assert.match(await x.box.innerText(),new RegExp(room.name));assert(await x.confirm().isEnabled());x.s.listRelease();await x.p.getByRole('heading',{name:location.name,exact:true}).waitFor();x.s.holdList=false;x.s.confirmMode='normal';await x.confirm().click();await x.p.waitForURL('**/bookings/'+bookingId);assert.deepEqual(x.s.confirms[0],x.s.confirms[1]);await x.ctx.close();});
 for(const width of [1440,390])await run('visual-'+width,async()=>{
 for(const resource of ['rooms','locations'])for(const recovery of [false,true]){
 const x=await setup(base,{width,long:true,resource});x.s.quoteMode='large';await calculate(x);
 if(recovery){
 await x.confirm().click();await x.p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
 if(resource==='rooms')x.s.roomStatus=503;else x.s.locationStatus=503;
 await tick(x);await x.p.getByRole('heading',{name:resource==='rooms'?'Не удалось загрузить комнату':'Не удалось загрузить страницу',exact:true}).waitFor();
 }
 const styles=await x.box.evaluate(e=>{const h=e.querySelector('h2'),p=e.querySelector('p'),a=getComputedStyle(h),b=getComputedStyle(p);return {heading:a.fontSize,weight:a.fontWeight,headingLine:a.lineHeight,tracking:a.letterSpacing,text:b.fontSize,line:b.lineHeight,width:e.clientWidth,scroll:e.scrollWidth}});
 results.push({name:'computed-'+width+'-'+resource+(recovery?'-recovery':''),styles});
 assert.equal(styles.heading,'21px');assert.equal(styles.weight,'600');assert.equal(styles.headingLine,'27.3px');assert.equal(styles.tracking,'normal');assert.equal(styles.text,'14px');assert(styles.scroll<=styles.width+1);
 assert((await x.box.innerText()).replace(/\D/g,'').includes('885443715538058477472'));
 assert(await x.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await x.box.scrollIntoViewIfNeeded();
 if(width===390&&resource==='rooms'&&!recovery)await x.p.screenshot({path:'.cache/plan0063/K10f-public-booking.png',fullPage:true});
 await x.ctx.close();
 }
 });
 await run('context-error-retry',async()=>{const x=await setup(base);await calculate(x);x.s.roomStatus=503;x.s.confirmMode='rejected';await x.confirm().click();await x.p.getByRole('button',{name:'Повторить проверку комнаты',exact:true}).waitFor();assert(await x.calculate.isDisabled());x.s.roomStatus=200;await x.p.getByRole('button',{name:'Повторить проверку комнаты',exact:true}).click();await until(()=>x.calculate.isEnabled());assert.equal(x.s.confirms.length,1);await x.ctx.close();});
 await run('availability-refetch',async()=>{const x=await setup(base);await ready(x);x.s.available=false;await tick(x);await until(()=>x.calculate.isDisabled());assert.equal(x.s.quotes.length,0);x.s.available=true;await tick(x);await until(()=>x.calculate.isEnabled());await x.ctx.close();});
 await run('login-returnto',async()=>{const x=await setup(base,{role:'guest'});const link=x.p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true});await link.waitFor();const href=await link.getAttribute('href');const target=new URL('http://test'+href).searchParams.get('returnTo');assert(target.includes('/public/rooms/'+roomId));assert(target.includes('roomId='+roomId));assert(target.includes('date=2026-11-10'));const bad=x.p.url().replace(/returnTo=[^&]*/,'returnTo=https%3A%2F%2Fevil.example%2F');await x.p.goto(bad);await link.waitFor();assert(!(await link.getAttribute('href')).includes('evil.example'));await x.ctx.close();});
 await run('storybook-controls',async()=>{const c=await browser.newContext();contexts.push(c);const p=await c.newPage();await p.goto(stories+'/?path=/story/takeroom-inlinebooking--editable');const frame=p.frameLocator('#storybook-preview-iframe');await frame.getByRole('button',{name:'Рассчитать стоимость'}).waitFor();await p.getByRole('tab',{name:/Controls/}).click();const row=p.getByRole('row').filter({hasText:/available/});const control=row.locator('input[type=checkbox]');await control.waitFor({state:'attached'});await row.getByText('False',{exact:true}).click();await until(()=>frame.getByRole('button',{name:'Рассчитать стоимость'}).isDisabled());await row.getByText('True',{exact:true}).click();await until(()=>frame.getByRole('button',{name:'Рассчитать стоимость'}).isEnabled());await c.close();});
 const exports=['editable','no-selection','non-practitioner','context-pending','context-error','pending','uncertain-unavailable','price-changed','locked-mismatch','long-content'];
 for(const width of [1440,390])await run('stories-'+width,async()=>{const c=await browser.newContext({viewport:{width,height:width===390?844:1000}});contexts.push(c);const p=await c.newPage();await c.route('**/api/**',route=>{errors.push('unexpected story API '+route.request().url());return route.abort()});p.on('response',r=>{if(r.status()>=400)errors.push('story resource '+r.status()+' '+r.url())});p.on('pageerror',e=>errors.push(String(e)));for(const name of exports){await p.goto(stories+'/iframe.html?id=takeroom-inlinebooking--'+name+'&viewMode=story');await p.locator('#storybook-root output').waitFor();const root=p.locator('#storybook-root');if(['no-selection','non-practitioner'].includes(name))assert.equal(await root.getByRole('region').count(),0);if(name==='editable'){await root.getByRole('button',{name:'Рассчитать стоимость'}).focus();await p.keyboard.press('Space');await until(async()=>await root.locator('output').innerText()==='Рассчитать стоимость');}if(name==='context-error'){await root.getByRole('button',{name:'Повторить проверку комнаты'}).click();assert.equal(await root.locator('output').innerText(),'Повторить проверку комнаты');}if(name==='uncertain-unavailable'){await root.getByRole('button',{name:'Повторить подтверждение'}).click();assert.equal(await root.locator('output').innerText(),'Подтвердить');}assert.equal(await root.locator('[role=alert] [role=alert]').count(),0);}await c.close();});
}finally{
 for(const c of contexts)await c.close().catch(()=>{});
 if(browser)await browser.close();
 for(const s of servers)await new Promise(r=>s.close(r));
 const after=await hashes();
 const stable=JSON.stringify(before)===JSON.stringify(after);
 const result={results,errors,requests,protectedBefore:before,protectedAfter:after,stable};
 await appendFile(report,'\n## Browser execution '+new Date().toISOString()+'\n\n```json\n'+JSON.stringify(result,null,2)+'\n```\n');
 console.log(JSON.stringify({results,errors,requests:requests.length,stable}));
 if(results.some(r=>r.status==='FAIL')||errors.length||!stable)process.exitCode=1;
}
```

## Browser execution 2026-11-05T10:34:10.044Z

```json
{
  "results": [
    {
      "name": "role-guest",
      "status": "PASS"
    },
    {
      "name": "role-owner",
      "status": "PASS"
    },
    {
      "name": "role-admin",
      "status": "PASS"
    },
    {
      "name": "editable-rooms",
      "status": "PASS"
    },
    {
      "name": "editable-locations",
      "status": "PASS"
    },
    {
      "name": "no-selection-invalid",
      "status": "PASS"
    },
    {
      "name": "quote-pending-rejections",
      "status": "PASS"
    },
    {
      "name": "price-changed-explicit",
      "status": "PASS"
    },
    {
      "name": "confirm-pending-double-rejection",
      "status": "PASS"
    },
    {
      "name": "uncertain-unavailable-guard-storage",
      "status": "PASS"
    },
    {
      "name": "session-503-reverify-same-attempt",
      "status": "PASS"
    },
    {
      "name": "confirmed-unverified-delays-navigation",
      "status": "PASS"
    },
    {
      "name": "identity-change-stale-completion",
      "status": "PASS"
    },
    {
      "name": "room-error-recovery",
      "status": "PASS"
    },
    {
      "name": "location-pending-recovery",
      "status": "PASS"
    },
    {
      "name": "visual-1440",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n'27px' !== '21px'\n\n    at file:///workspace/[eval1]:138:420\n    at async run (file:///workspace/[eval1]:60:6)\n    at async file:///workspace/[eval1]:138:32"
    },
    {
      "name": "visual-390",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n'23px' !== '21px'\n\n    at file:///workspace/[eval1]:138:420\n    at async run (file:///workspace/[eval1]:60:6)\n    at async file:///workspace/[eval1]:138:32"
    },
    {
      "name": "stories-1440",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 30000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root output') to be visible\n\n    at /workspace/[eval1]:140:394\n    at async run (/workspace/[eval1]:60:6)\n    at async file:///workspace/[eval1]:140:32"
    },
    {
      "name": "stories-390",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 30000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root output') to be visible\n\n    at /workspace/[eval1]:140:394\n    at async run (/workspace/[eval1]:60:6)\n    at async file:///workspace/[eval1]:140:32"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    }
  ],
  "protectedBefore": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "protectedAfter": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "stable": true
}
```

Run1 history: 15 business groups PASS; visual1440/390 attempt1 actual defect heading27/23 vs21; stories1440/390 attempt1 harness used wrong directory apps/web/storybook-static. Corrected to actual apps/web/dist/storybook; IDs verified from built index.json. Run2 only stories + previously unrun context-error-retry, availability-refetch, login-returnto, storybook-controls. Source unchanged.

## Browser execution 2026-11-05T10:36:06.340Z

```json
{
  "results": [
    {
      "name": "context-error-retry",
      "status": "PASS"
    },
    {
      "name": "availability-refetch",
      "status": "PASS"
    },
    {
      "name": "login-returnto",
      "status": "PASS"
    },
    {
      "name": "storybook-controls",
      "status": "FAIL",
      "error": "locator.click: Timeout 30000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: /Controls/ })\n\n    at /workspace/[eval1]:142:366\n    at async run (/workspace/[eval1]:60:6)\n    at async file:///workspace/[eval1]:142:2"
    },
    {
      "name": "stories-1440",
      "status": "PASS"
    },
    {
      "name": "stories-390",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    }
  ],
  "protectedBefore": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "protectedAfter": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "stable": true
}
```

Run2: context-error-retry, availability-refetch, login-returnto PASS; 20 story views PASS (stories each attempt2); Controls attempt1 harness role button incorrect. Actual manager Controls is role tab, verified prior accepted K05a evidence. Run3 only Controls attempt2 using actual tab and False/True labels.

## Browser execution 2026-11-05T10:36:26.347Z

```json
{
  "results": [
    {
      "name": "storybook-controls",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [],
  "protectedBefore": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "protectedAfter": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "stable": true
}
```

CSS correction authorized by coordinator after all B08 browsers closed: .heading to .booking .heading; added letter-spacing: normal. Exact competitors: PublicRoom/PublicLocation .page h2 27px/line1.25/tracking-.025em, mobile23px. No global/parent source changes. Visual attempt2 will inspect own21px/27.3px/normal heading plus14px text, overflow/large-money on room/location in normal and error-recovery slots at1440/390. Business PASS cases skipped; recovery setup only constructs visual states.

## Browser execution 2026-11-05T10:46:00.005Z

```json
{
  "results": [
    {
      "name": "computed-1440-rooms",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 358,
        "scroll": 358
      }
    },
    {
      "name": "computed-1440-rooms-recovery",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 1134,
        "scroll": 1134
      }
    },
    {
      "name": "computed-1440-locations",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 358,
        "scroll": 358
      }
    },
    {
      "name": "computed-1440-locations-recovery",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 1054,
        "scroll": 1054
      }
    },
    {
      "name": "visual-1440",
      "status": "PASS"
    },
    {
      "name": "computed-390-rooms",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 324,
        "scroll": 324
      }
    },
    {
      "name": "computed-390-rooms-recovery",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 324,
        "scroll": 324
      }
    },
    {
      "name": "computed-390-locations",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 324,
        "scroll": 324
      }
    },
    {
      "name": "computed-390-locations-recovery",
      "styles": {
        "heading": "21px",
        "weight": "600",
        "headingLine": "27.3px",
        "tracking": "normal",
        "text": "14px",
        "line": "22.4px",
        "width": 324,
        "scroll": 324
      }
    },
    {
      "name": "visual-390",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-quotes"
    },
    {
      "method": "POST",
      "path": "/api/v1/booking-confirmations"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/11111111-1111-4111-8111-111111111111"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability"
    }
  ],
  "protectedBefore": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "protectedAfter": {
    "apps/web/src/features/booking/model/use-public-booking.ts": "afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697",
    "apps/web/src/features/booking/model/use-booking.ts": "2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22",
    "apps/web/src/features/booking/model/booking-actions.ts": "d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db",
    "apps/web/src/features/booking/model/booking-display.ts": "e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819",
    "apps/web/src/features/booking/api/booking.ts": "5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c",
    "apps/web/src/shared/booking-context/booking-context.ts": "efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895",
    "apps/web/src/shared/booking-context/login-return.ts": "433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037",
    "apps/web/src/shared/navigation/UnsavedChangesProvider.tsx": "3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad",
    "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
    "apps/web/src/features/booking/ui/BookingQuote.tsx": "55956845443a4b84e8fa03d823616340d2ba7e9beb00b9bb8003dc30e8d656f0",
    "apps/web/src/shared/ui/BookingSummary.tsx": "4235b34719c9af8ea75bdcee9baf079b59cfedf46c1c15c83200b84ae135ad3e",
    "apps/web/src/features/booking/ui/BookingForm.tsx": "ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915",
    "apps/web/src/features/booking/ui/BookingInterval.tsx": "aedf9c83feb56390c609e6d203c9d5a0920d382d6c5ff38c768937e33518c77b",
    "apps/web/src/pages/booking/ui/BookingPage.tsx": "69124936861bb175be1f0bc149663827b5c8b0516516ba2938ed03fba4e2230f",
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/pages/public-location/PublicLocationPage.tsx": "e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25"
  },
  "stable": true
}
```

Final source/whitespace verification via make -C prog sh node --input-type=module:

{
  "fixedManifestFiles": 563,
  "allUnchanged": true,
  "originalToFixedChanged": [
    "apps/web/src/features/booking/ui/PublicBooking.module.css"
  ],
  "originalDigest": "3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa",
  "fixedDigest": "e5a29697221e4123351efef8a8db6e401bb039acabb995d29d07287575e4a7b3",
  "textWhitespace": "PASS"
}

## Final result

K10f scoped UI migration PASS with recorded boundaries. Six permitted files only: four source/story files, this report, PNG.
18 business groups PASS; 20 Storybook views PASS; manager available Controls PASS; final eight visual consumer states PASS.
Visual states: room/location × normal/error recovery ×1440/390. Heading21px, line27.3px, trackingnormal; body14px/22.4px. Component and document overflow absent. Large exact minor string retained.
PNG .cache/plan0063/K10f-public-booking.png: actual390px public-room consumer, long room name and large quote; remotely read through SSH and visually inspected.

Shared coordinator gates reused, not redundantly run by this worker:
- make -C prog check → B08 check2 PASS; after the CSS correction check3 PASS.
- make -C prog sh, pnpm --filter @app/web run build → corrected PASS.
- make -C prog sh, pnpm --filter @app/web run storybook:build → corrected PASS.
- Scoped git -C prog diff --check → PASS.
- Make/Docker Node final manifest/whitespace →563/563 fixed files unchanged, only PublicBooking.module.css differs original→fixed; all five scoped text files final newline/no trailing whitespace PASS.

Per-case attempts:
- All18 business groups: attempt1 PASS.
- stories1440/390: attempt1 harness wrong output directory; attempt2 PASS. Actual index IDs verified before retry.
- Controls: attempt1 harness role button instead of tab; attempt2 PASS. Actual manager Boolean False/True toggles observable disabled state.
- visual1440/390: attempt1 RED product cascade27px/23px, attempt2 GREEN after approved selector-only correction and rebuilt freeze.
- Passed business/story/Controls cases were not repeated after CSS correction. Recovery setup in final visual run constructs necessary appearance only.
- Browser and servers closed in finally in every run; results/errors/request ledgers persisted.
- Native/browser/resource/unexpected API errors recorded:0. All mutations mocked, no live backend/proxy/DB access.

Coverage boundaries:
- ContextPending and current=false+locked are actual InlineBooking props stories. Current mismatch is not forced into the router; no artificial navigation/protocol changes were made.
- Real context error/retry and availability refetch were exercised; initial context-only pending is story evidence, not a separately isolated public-route runtime assertion.
- Session503 uses real interval refetch with Playwright clock, not native OS focus. 401 is not treated as stale authenticated data.
- Retry identity verified only within a live React Session. No reload/tab-close persistence claimed; existing local/session storage contents unchanged.
- Public page error recovery and location pending recovery use current accepted adapters. Same-payload retry is client evidence, not proof of backend idempotency or concurrency.
- Existing quote/summary/standalone models/API/context/navigation sources unchanged against frozen revision. K11, K19 and broader K10 parent acceptance remain coordinator responsibilities.

## Reproduction wrapper

All tool invocations use shell=/bin/sh, login=false. Run from direct SSH with one quoted remote command beginning cd -- /home/vladimir/Documents/TakeRoom. Inside it:

~~~sh
python3 - <<'PY' | make -C prog sh
from pathlib import Path
s=Path("prog/memory/verification/0063-K10f-public-booking.md").read_text().split("```javascript\n",1)[1].split("\n```",1)[0]
print("K10F_CASES=visual-1440,visual-390 node --input-type=module <<'K10F_SCRIPT'\n"+s+"\nK10F_SCRIPT")
PY
~~~

The actual wrapper uses ordinary newline escapes in Python (single backslash n); this printed Markdown representation documents the extraction mechanism. Commands for earlier executions use the same wrapper with filters:
1. unset K10F_CASES (original script before later additions; historical story root apps/web/storybook-static and original visual room-only assertions).
2. stories-1440,stories-390,context-error-retry,availability-refetch,login-returnto,storybook-controls
3. storybook-controls
4. visual-1440,visual-390

The full current executable script is the javascript block above; all prior failures and actual outputs are retained below that block.
