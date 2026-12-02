# K09c — public room

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
All commands: direct ssh taskstree-local, shell=/bin/sh login=false.
GO_SOURCE B07 received; K09a accepted; index released by K09b.
Scope: eight source files, this report and .cache/plan0063/K09c-public-room.png.
Baseline: scoped existing page/schedule/terms clean; index already contains PublicPlace/PublicHolding/PublicLocation. Other dirty baseline preserved.

## Protected baseline SHA256

```text
7607a4ed94591c1713e18bddf2af7d082f2990b3f3fea4843014bfa745dab534  apps/web/src/features/public-places/model/use-public-place.ts
46250b5d9e38369e04288a439815e268e185d5ff37b843f96f18bd33ca54456a  apps/web/src/features/public-places/api/public-places.ts
1178ce9a1d5bf31601ad7ee5d2ae1ed0c2cd8536de8236a57aad1bb398fbbb9d  apps/web/src/features/public-availability/api/public-availability.ts
b310f16f1d522e676d9a2e7277e5aca9013ab57001fc0a84ac205a40656bda8c  apps/web/src/features/public-availability/index.ts
b653741646c5b75289091b3d5520b1347b4a76daffcbe49796c78eec8b06c5dc  apps/web/src/features/public-availability/model/reveal-selection.spec.ts
3f60c120c57d7e7a3cb3b9860ed70048771500be7f90ddb71a16fea7aeba6909  apps/web/src/features/public-availability/model/reveal-selection.ts
1fff32183567f3af46a974661501d95c21f65e861dbbda4497b09efd0469471e  apps/web/src/features/public-availability/model/use-availability-context.ts
d6153e869ca8b01118b069d3d0124272d8d6d2ae6d4f4716ce6b939a7c06c97a  apps/web/src/features/public-availability/model/use-public-availability.ts
8214c0bf8ea7fcd5355acb0403209ccda0ceffe32ccd9cfdd6ae62b8ef8fd521  apps/web/src/features/public-availability/ui/AvailabilityControls.tsx
7f1fb47d5149d72fa921dd0cff7e325651fef26236029e3beee1203dfff18078  apps/web/src/features/public-availability/ui/AvailabilitySelectionPanel.tsx
e3200bdbd5a542d911f01d8d9deef44bffc473c6da192df6fd391857b1580ec1  apps/web/src/features/public-availability/ui/PublicAvailability.module.css
388f79fdeafa020f3167cf72ee073229eb7be753dd0f7041491f8ab6339c8baf  apps/web/src/features/public-availability/ui/PublicAvailability.tsx
5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c  apps/web/src/features/booking/api/booking.ts
eda03ebe1a67a932926bf5ba5a73192cb110b56a812cdc1c358c867137c1c922  apps/web/src/features/booking/index.ts
d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db  apps/web/src/features/booking/model/booking-actions.ts
e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819  apps/web/src/features/booking/model/booking-display.ts
2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22  apps/web/src/features/booking/model/use-booking.ts
afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697  apps/web/src/features/booking/model/use-public-booking.ts
4888050cb12c852e75777f71d6547badc44f467f1a79ce509f865e392abb241c  apps/web/src/features/booking/ui/Booking.module.css
f6baac049184970d44b0e066c7643b075a354b13bf9735174947a411cc57a0a4  apps/web/src/features/booking/ui/Booking.stories.js
9683a158faa85f061a56c497559c16924dec26a3f1be910642ec50e000a718a5  apps/web/src/features/booking/ui/BookingDetails.tsx
1ed303bba4f89f53e9cf1c3bb692cc0311a9bdc91c065736a2933fc9c2e6a6b7  apps/web/src/features/booking/ui/BookingForm.tsx
1445065d079bd7069916a4782db116545517c3e5ad0c8cfcafca9eff7251f971  apps/web/src/features/booking/ui/BookingInterval.tsx
4865dd2e3c9a829a21228164377bf0e6250b992b911aa8d41d62678f581c6220  apps/web/src/features/booking/ui/BookingQuote.tsx
da133a6090142081f7632cff30a6023f768216fd0de176b8b258375348c88b60  apps/web/src/features/booking/ui/InlineBooking.tsx
dae7590c89869e245643eebe0a77538062bab2d887bcdaf1950ec2bd85c70d6a  apps/web/src/features/booking/ui/PublicBooking.tsx
efd29c76aa8e20f1e69fcebf11a7feb4133b4b19a7c260740e17c14183258219  apps/web/src/shared/calendar/AvailabilityGrid.module.css
325ae8c168f6bc5b0e6ac3e89ae49903a5fd7b6fdabf9484a7ea0ba80befe2c6  apps/web/src/shared/calendar/AvailabilityGrid.stories.js
4c2d430b7f4f8d044ccec03e5806a7387495cbcddc2bae7a87681e85b8d6260a  apps/web/src/shared/calendar/AvailabilityGrid.tsx
f9ce1fbd44b2f8176267cd74e2e72757a3e61a43ee0360d7a21ce2e89d56270b  apps/web/src/shared/calendar/AvailabilityMonth.tsx
63f407d8e248179e2208e904a551933eb3172379afb7a8adbb842b8a5974c5d3  apps/web/src/shared/calendar/AvailabilityTimeline.tsx
0e406cce2f855c9d6fa2ea2567d70c249da82a6c7e35474790bb250145c5789c  apps/web/src/shared/calendar/Calendar.module.css
e4faaf78c663d19fa53c9b03681c2c79768a041ea49f201f7c7f6b497a8f7d8c  apps/web/src/shared/calendar/CalendarGrid.tsx
80b4a5b98297faa2772162691280d0af44c68ac4ecf9fa60be181f54c9abf5aa  apps/web/src/shared/calendar/CalendarNavigation.tsx
4943927e92fc573848751e49fe3e1265559e1a6b21ea8a3b2c07224a3863d123  apps/web/src/shared/calendar/availability-selection.spec.ts
bc6821f37aebc3033e1777c9771e99d15a218285a96c8c812e7855ccc0067ee5  apps/web/src/shared/calendar/availability-selection.ts
ce221af44fcf46c163c0af9402ca78530a36bb18228bb659a34e1fd667771316  apps/web/src/shared/calendar/calendar-time.ts
bfbfba6d68a697a80804006a19090d5852b5572e8c8ba24e47128a2ac187877b  apps/web/src/shared/calendar/index.ts
d4462aa1574b8c4c667492a299b4161b1570d02dbd51a45c1a081961ff2b290b  apps/web/src/shared/calendar/use-availability-selection.ts
2731f4f91d8355077397cfaa5f4b0e2adb9b678ae430d2330343aa4d96c7e8cd  apps/web/src/shared/calendar/use-calendar-selection.ts
4c4e8a27b69709eed93546bababc9c22d844467b77d67cb3ce70661eba6f4e02  apps/web/src/shared/booking-context/booking-context.spec.ts
efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895  apps/web/src/shared/booking-context/booking-context.ts
4cd60b3f5863754f10bdb0ac1bf182729982cca104175534f474b855418ba8dc  apps/web/src/shared/booking-context/index.ts
433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037  apps/web/src/shared/booking-context/login-return.ts
faddc2cdf90f191549282d7cfdc4ace55b31664ea9d492fdc0d73965c94ad2f2  apps/web/src/features/public-places/ui/PublicPlace.tsx
6ed105adfe22ab7b2aab7bfaeea7c41b014d9fb73fdc347f9b5246704db119e3  apps/web/src/features/public-places/ui/PublicPlaceDetails.tsx
51ea576d873ce69d71ecf2a4d80df0742793b1e3ffc08a4676e7d54d2a11e65b  apps/web/src/features/public-places/ui/PublicPlaceError.tsx
e0e7c08ebf87b060503873581ee996f2583daa23fbba48ca5d747f9634f0acf3  apps/web/src/features/public-places/ui/PublicPlace.module.css
5d7eb0b38c4c88f92dacbec5909a848367984853d9cd8c954fc8df2dec9cae93  apps/web/src/features/public-places/ui/PublicPlace.stories.js
fa9a7c4b40121979c716d56115242664963c31b3541ba862a874fa21e6a365dc  apps/web/src/pages/public-holding/PublicHoldingPage.tsx
1a9ea5e97ec38e4e02fd88e2f69c9df70db89eae245f425e697519d6e56121b8  apps/web/src/pages/public-holding/index.ts
```

## Verification
Pending common gate and browser GO. No checks/build/browser run before source freeze.

## Boundary
K10 remains mandatory: calendar, controls, selection panel, quote/confirmation and booking summary are unchanged. No full A12–A22 acceptance claimed.

## Browser run1 exact script

Command: make -C prog sh stdin node --input-type=module (direct SSH).

```js
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K09c-public-room.md',results=[],errors=[],requests=[],servers=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',accountId='33333333-3333-4333-8333-333333333333',otherId='44444444-4444-4444-8444-444444444444';
const city={providerPlaceId:'vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'};
const contacts={phone:'+7 999 123-45-67',contactEmail:'hello@example.test',website:'https://example.test/room',telegram:'@practice',whatsapp:'javascript:alert(1)'};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'150000',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:45,maximumDurationMinutes:240,bookingHorizonDays:30,defaultServicingMinutes:30});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Комната для практики — 北',description:'Тихое пространство.\nВторая строка описания.',equipment:[{id:otherId,name:'Массажный стол'}],schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1440}]}],exceptions:[{date:'2026-12-01',intervals:[]}]},rentalTerms:terms});
const parent=C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:otherId,name:'Баланс на Садовой',description:null,city,address:'Садовая улица, 12',point:{longitude:131.9,latitude:43.1},mapUrl:null,contacts});
const emptyRoom=C.PublicPageResponse.parse({...room,description:null,equipment:[],schedule:{weekly:[],exceptions:[]}});
const longRoom=C.PublicPageResponse.parse({...room,name:room.name.repeat(12),description:room.description.repeat(30),equipment:[{id:otherId,name:'Оборудование'.repeat(80)}]});
const emptyParent=C.PublicPageResponse.parse({...parent,contacts:Object.fromEntries(Object.keys(contacts).map(k=>[k,null]))});
const longParent=C.PublicPageResponse.parse({...parent,address:'Длинный адрес '.repeat(60),contacts:{...contacts,telegram:'@'+'contact'.repeat(90)}});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Временная ошибка проверки'}});
const accounts=Object.fromEntries(['owner','admin','practitioner'].map(type=>[type,C.AccountResponse.parse({id:accountId,type,status:'active',email:'fixture@example.test'})]));
const selection={roomId,start:'2026-11-10T00:00:00.000Z',end:'2026-11-10T01:00:00.000Z'};
const query=new URLSearchParams({...selection,date:'2026-11-10',view:'day',timezone:city.timezone,returnTo:'/public/locations?cityId=vladivostok'}).toString();
const path='/public/rooms/'+roomId;
const quote=C.BookingQuoteResult.parse({outcome:'available',...selection,timezone:city.timezone,roomName:room.name,locationName:parent.name,quote:{priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:30}});
function available(u,role){
 return C.PublicAvailabilityResponse.parse({resource:'rooms',id:roomId,locationId:locId,locationName:parent.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:45,maximumDurationMinutes:240,bookingHorizonDays:30,servicingMinutes:30,busy:[{start:'2026-11-10T02:00:00.000Z',end:'2026-11-10T03:00:00.000Z',title:'Занято'}],starts:[{start:selection.start,end:selection.end,state:'available'}]}],total:1,offset:0,limit:10});
}
available(new URL('http://fixture?start=2026-11-09T14:00:00.000Z&end=2026-11-10T14:00:00.000Z&durationMinutes=60'),'guest');
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}
async function setup(base,{role='guest',width=1440,mode='normal'}={}){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'}),p=await context.newPage(),state={role,mode,roomStatus:200,parentStatus:200,delay:0};
 p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
 await context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}})});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),method=route.request().method();
  try{
   if(u.origin!==base){errors.push('external '+u.href);await route.abort();return}
   if(!u.pathname.startsWith('/api/')){await route.continue();return}
   requests.push({method,path:u.pathname});
   const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
   if(u.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){await json(state.role==='guest'?failure:accounts[state.role],state.role==='guest'?401:200);return}
   if(u.pathname==='/api/v1/auth/sessions'&&method==='POST'){state.role='practitioner';await json(C.SessionResponse.parse({account:accounts.practitioner}));return}
   if(u.pathname==='/api/v1/booking-quotes'&&method==='POST'){C.BookingQuoteRequest.parse(route.request().postDataJSON());await json(quote);return}
   if(u.pathname==='/api/v1/booking-confirmations'&&method==='POST'){C.BookingConfirmationRequest.parse(route.request().postDataJSON());await new Promise(r=>setTimeout(r,1200));await json(failure,503);return}
   if(method!=='GET')throw Error('unexpected mutation '+u.href);
   if(u.pathname===path.replace('/public/','/api/v1/public/')){
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.roomStatus!==200){await json(failure,state.roomStatus);return}
    await json(state.mode==='empty'?emptyRoom:state.mode==='long'?longRoom:room);return;
   }
   if(u.pathname==='/api/v1/public/locations/'+locId){
    if(state.parentStatus!==200){await json(failure,state.parentStatus);return}
    await json(state.mode==='empty'?emptyParent:state.mode==='long'?longParent:parent);return;
   }
   if(u.pathname==='/api/v1/public/rooms/'+roomId+'/availability'){await json(available(u,state.role));return}
   throw Error('unexpected '+u.href);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,context,state};
}
async function ready(p,name=room.name){await p.getByRole('heading',{level:1,name,exact:true}).waitFor();assert.equal(await p.locator('main').count(),1)}
async function gridReady(p){await p.getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor();await p.getByRole('grid').waitFor()}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try {
 const base=await serve('apps/web/dist'),sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 for(const role of ['guest','owner','admin','practitioner'])await run('role '+role,async()=>{
  const {p,context}=await setup(base,{role});try{
   await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p);await gridReady(p);
   assert.equal(await p.locator('#room-terms').count(),role==='practitioner'?1:0);
   assert.equal(await p.locator('main').getByText(/₽/).count(),role==='practitioner'?1:0);
   assert.equal(await p.locator('#room-about p').textContent(),room.description);
   assert.equal(await p.locator('#room-equipment').getByText('Массажный стол',{exact:true}).count(),1);
   assert.equal(await p.locator('main a[href="/public/holdings/'+otherId+'"]').count(),1);
   assert.equal(await p.locator('a[href^="javascript:"]').count(),0);
   assert.equal(await p.locator('#room-contacts').getByText(contacts.whatsapp,{exact:true}).count(),1);
   assert.equal(await p.locator('a[href="tel:'+contacts.phone+'"]').count(),1);
   assert.match(await p.getByRole('link',{name:contacts.website,exact:true}).getAttribute('rel'),/noopener/);
   await p.getByRole('button',{name:'Скопировать: Telegram',exact:true}).click();
   assert.equal(await p.evaluate(()=>window.copied),contacts.telegram);
   await p.locator('nav[aria-label="Разделы комнаты"] a').first().focus();assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Доступное время');
   assert.equal(await p.evaluate(()=>document.querySelector('#room-availability').compareDocumentPosition(document.querySelector('#room-about'))&Node.DOCUMENT_POSITION_FOLLOWING),4);
   await p.locator('#room-schedule').getByText('09:00–00:00 следующего дня',{exact:true}).waitFor();
   await p.locator('#room-schedule').getByText('2026-12-01',{exact:true}).waitFor();
   await noOverflow(p);
  }finally{await context.close()}
 });
 for(const mode of ['empty','long'])await run('content '+mode+' 390',async()=>{
  const {p,context}=await setup(base,{mode,width:390});try{await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p,mode==='long'?longRoom.name:room.name);await gridReady(p);await noOverflow(p);
   if(mode==='empty'){await p.getByText('Описание не указано',{exact:true}).waitFor();await p.getByRole('heading',{name:'Оборудование не указано',exact:true}).waitFor();await p.getByText('Контакты не указаны',{exact:true}).waitFor()}
  }finally{await context.close()}
 });
 await run('desktop mobile screenshot and slot selection no write',async()=>{
  const {p,context}=await setup(base);try{await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p);await gridReady(p);
   const before=requests.filter(r=>r.method!=='GET').length;
   await p.locator('button[data-instant="'+selection.start+'"][data-room="'+roomId+'"]').click();
   await p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true}).waitFor();
   assert.equal(requests.filter(r=>r.method!=='GET').length,before);
   await p.getByLabel('Календарь доступности').getByText('Часовой пояс: '+city.timezone,{exact:true}).waitFor();
   await p.setViewportSize({width:390,height:844});await noOverflow(p);
   await p.setViewportSize({width:1440,height:1000});await mkdir('.cache/plan0063',{recursive:true});await p.screenshot({path:'.cache/plan0063/K09c-public-room.png',fullPage:true});
  }finally{await context.close()}
 });
 await run('pending retry room404 parent404',async()=>{
  const {p,context,state}=await setup(base);try{
   state.delay=900;await p.goto(base+path);await p.getByText('Загрузка страницы…',{exact:true}).waitFor();await ready(p);state.delay=0;
   state.roomStatus=503;await p.reload();await p.getByRole('heading',{name:'Не удалось загрузить комнату',exact:true}).waitFor();assert.equal(await p.getByText(room.name,{exact:true}).count(),0);
   state.roomStatus=200;await p.getByRole('button',{name:'Повторить',exact:true}).click();await ready(p);
   state.roomStatus=404;await p.reload();await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.locator('#room-contacts').count(),0);
   state.roomStatus=200;state.parentStatus=404;await p.reload();await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.locator('#room-equipment').count(),0);
  }finally{await context.close()}
 });
 await run('selection login returnTo and invalid room',async()=>{
  const {p,context,state}=await setup(base);try{
   await p.goto(base+path+'?'+query);await ready(p);await gridReady(p);
   const cta=p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true});await cta.waitFor();
   const login=new URL(await cta.getAttribute('href'),base),returnUrl=new URL(login.searchParams.get('returnTo'),base);
   for(const key of ['date','roomId','start','end'])assert.equal(returnUrl.searchParams.get(key),new URLSearchParams(query).get(key));
   await cta.click();await p.getByLabel('Email',{exact:true}).fill('fixture@example.test');await p.getByLabel('Пароль',{exact:true}).fill('fixture-password');
   await p.getByRole('button',{name:'Войти',exact:true}).click();await ready(p);await gridReady(p);assert.equal(state.role,'practitioner');
   const book=new URL(await p.locator('#room-terms').getByRole('link',{name:'Забронировать',exact:true}).getAttribute('href'),base);
   assert.equal(book.searchParams.get('roomId'),roomId);assert.equal(book.searchParams.get('start'),selection.start);
   state.role='guest';
   await p.goto(base+path+'?'+query.replace('roomId='+roomId,'roomId='+otherId));await ready(p);await gridReady(p);
   assert.equal(await p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true}).count(),0);
   await p.goto(base+path+'?roomId=bad&start=bad&end=bad');await ready(p);await p.getByText('Некорректный интервал в ссылке. Выберите время заново.',{exact:true}).waitFor();
  }finally{await context.close()}
 });
 await run('booking recovery pending and room query error',async()=>{
  const {p,context,state}=await setup(base,{role:'practitioner'});try{
   await p.goto(base+path+'?'+query);await ready(p);await gridReady(p);
   await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
   await p.getByRole('button',{name:/Подтвердить за/}).click();
   await p.getByText(/Дождитесь результата этой попытки/).waitFor();
   await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
   state.roomStatus=503;
   await p.waitForTimeout(31000);
   await p.getByRole('heading',{name:'Не удалось загрузить комнату',exact:true}).waitFor();
   await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
   assert.equal(await p.getByText(/Ответ не получен. Повторите подтверждение/).count(),1);
  }finally{await context.close()}
 });
 await run('storybook production and previous schedule terms',async()=>{
  const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
  const entries=Object.values(index.entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/PublicRoom'||(e.title==='TakeRoom/PublicPlace'&&['Schedule','Terms','Empty Schedule','Split And Overnight Schedule'].includes(e.name))));
  assert.ok(entries.length>=10);
  const context=await browser.newContext();const p=await context.newPage();p.on('pageerror',e=>errors.push('story '+e.message));p.setDefaultTimeout(10000);
  await context.route('**/api/**',route=>{errors.push('story API '+route.request().url());return route.abort()});
  try{for(const e of entries){await p.goto(sb+'/iframe.html?id='+e.id+'&viewMode=story');await p.locator('#storybook-root').waitFor();await p.waitForFunction(()=>document.querySelector('#storybook-root')?.textContent?.trim().length>0);assert.equal(await p.locator('.sb-errordisplay').count(),0);
    if(e.name==='Large Money')assert.match(await p.locator('#storybook-root').innerText(),/92233720368547758,07/);
    if(e.name==='Null Terms')assert.match(await p.locator('#storybook-root').innerText(),/максимум: 1440/);
   }results.push({name:'story ids',ids:entries.map(e=>e.id)})}finally{await context.close()}
 });
 assert.deepEqual(errors,[]);
} catch(e){results.push({name:'infrastructure',status:'FAIL',error:String(e.stack)})}
finally{
 await browser?.close();for(const s of servers)await new Promise(r=>s.close(r));
 await appendFile(report,'\n## Browser run1 results\n\n'+JSON.stringify({results,errors,apiCounters:{get:requests.filter(r=>r.method==='GET').length,mockedPost:requests.filter(r=>r.method==='POST').length,realWrites:0}},null,2)+'\n');
 console.log(JSON.stringify({results,errors,requests:requests.length},null,2));
}

```

Run1 preflight FAIL before browser launch: longParent.telegram 631 chars exceeds PublicContacts max200; corrected to176. No product edits. SessionResponse expiresAt preflight added.

## Browser run2 exact script

```js
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K09c-public-room.md',results=[],errors=[],requests=[],servers=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',accountId='33333333-3333-4333-8333-333333333333',otherId='44444444-4444-4444-8444-444444444444';
const city={providerPlaceId:'vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'};
const contacts={phone:'+7 999 123-45-67',contactEmail:'hello@example.test',website:'https://example.test/room',telegram:'@practice',whatsapp:'javascript:alert(1)'};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'150000',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:45,maximumDurationMinutes:240,bookingHorizonDays:30,defaultServicingMinutes:30});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Комната для практики — 北',description:'Тихое пространство.\nВторая строка описания.',equipment:[{id:otherId,name:'Массажный стол'}],schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1440}]}],exceptions:[{date:'2026-12-01',intervals:[]}]},rentalTerms:terms});
const parent=C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:otherId,name:'Баланс на Садовой',description:null,city,address:'Садовая улица, 12',point:{longitude:131.9,latitude:43.1},mapUrl:null,contacts});
const emptyRoom=C.PublicPageResponse.parse({...room,description:null,equipment:[],schedule:{weekly:[],exceptions:[]}});
const longRoom=C.PublicPageResponse.parse({...room,name:room.name.repeat(12),description:room.description.repeat(30),equipment:[{id:otherId,name:'Оборудование'.repeat(80)}]});
const emptyParent=C.PublicPageResponse.parse({...parent,contacts:Object.fromEntries(Object.keys(contacts).map(k=>[k,null]))});
const longParent=C.PublicPageResponse.parse({...parent,address:'Длинный адрес '.repeat(60),contacts:{...contacts,telegram:'@'+'contact'.repeat(25)}});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Временная ошибка проверки'}});
const accounts=Object.fromEntries(['owner','admin','practitioner'].map(type=>[type,C.AccountResponse.parse({id:accountId,type,status:'active',email:'fixture@example.test'})]));
C.SessionResponse.parse({account:accounts.practitioner,expiresAt:'2026-12-05T00:00:00.000Z'});
const selection={roomId,start:'2026-11-10T00:00:00.000Z',end:'2026-11-10T01:00:00.000Z'};
const query=new URLSearchParams({...selection,date:'2026-11-10',view:'day',timezone:city.timezone,returnTo:'/public/locations?cityId=vladivostok'}).toString();
const path='/public/rooms/'+roomId;
const quote=C.BookingQuoteResult.parse({outcome:'available',...selection,timezone:city.timezone,roomName:room.name,locationName:parent.name,quote:{priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:30}});
function available(u,role){
 return C.PublicAvailabilityResponse.parse({resource:'rooms',id:roomId,locationId:locId,locationName:parent.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:45,maximumDurationMinutes:240,bookingHorizonDays:30,servicingMinutes:30,busy:[{start:'2026-11-10T02:00:00.000Z',end:'2026-11-10T03:00:00.000Z',title:'Занято'}],starts:[{start:selection.start,end:selection.end,state:'available'}]}],total:1,offset:0,limit:10});
}
available(new URL('http://fixture?start=2026-11-09T14:00:00.000Z&end=2026-11-10T14:00:00.000Z&durationMinutes=60'),'guest');
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}
async function setup(base,{role='guest',width=1440,mode='normal'}={}){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'}),p=await context.newPage(),state={role,mode,roomStatus:200,parentStatus:200,delay:0};
 p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
 await context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}})});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),method=route.request().method();
  try{
   if(u.origin!==base){errors.push('external '+u.href);await route.abort();return}
   if(!u.pathname.startsWith('/api/')){await route.continue();return}
   requests.push({method,path:u.pathname});
   const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
   if(u.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){await json(state.role==='guest'?failure:accounts[state.role],state.role==='guest'?401:200);return}
   if(u.pathname==='/api/v1/auth/sessions'&&method==='POST'){state.role='practitioner';await json(C.SessionResponse.parse({account:accounts.practitioner,expiresAt:'2026-12-05T00:00:00.000Z'}));return}
   if(u.pathname==='/api/v1/booking-quotes'&&method==='POST'){C.BookingQuoteRequest.parse(route.request().postDataJSON());await json(quote);return}
   if(u.pathname==='/api/v1/booking-confirmations'&&method==='POST'){C.BookingConfirmationRequest.parse(route.request().postDataJSON());await new Promise(r=>setTimeout(r,1200));await json(failure,503);return}
   if(method!=='GET')throw Error('unexpected mutation '+u.href);
   if(u.pathname===path.replace('/public/','/api/v1/public/')){
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.roomStatus!==200){await json(failure,state.roomStatus);return}
    await json(state.mode==='empty'?emptyRoom:state.mode==='long'?longRoom:room);return;
   }
   if(u.pathname==='/api/v1/public/locations/'+locId){
    if(state.parentStatus!==200){await json(failure,state.parentStatus);return}
    await json(state.mode==='empty'?emptyParent:state.mode==='long'?longParent:parent);return;
   }
   if(u.pathname==='/api/v1/public/rooms/'+roomId+'/availability'){await json(available(u,state.role));return}
   throw Error('unexpected '+u.href);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,context,state};
}
async function ready(p,name=room.name){await p.getByRole('heading',{level:1,name,exact:true}).waitFor();assert.equal(await p.locator('main').count(),1)}
async function gridReady(p){await p.getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor();await p.getByRole('grid').waitFor()}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try {
 const base=await serve('apps/web/dist'),sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 for(const role of ['guest','owner','admin','practitioner'])await run('role '+role,async()=>{
  const {p,context}=await setup(base,{role});try{
   await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p);await gridReady(p);
   assert.equal(await p.locator('#room-terms').count(),role==='practitioner'?1:0);
   assert.equal(await p.locator('main').getByText(/₽/).count(),role==='practitioner'?1:0);
   assert.equal(await p.locator('#room-about p').textContent(),room.description);
   assert.equal(await p.locator('#room-equipment').getByText('Массажный стол',{exact:true}).count(),1);
   assert.equal(await p.locator('main a[href="/public/holdings/'+otherId+'"]').count(),1);
   assert.equal(await p.locator('a[href^="javascript:"]').count(),0);
   assert.equal(await p.locator('#room-contacts').getByText(contacts.whatsapp,{exact:true}).count(),1);
   assert.equal(await p.locator('a[href="tel:'+contacts.phone+'"]').count(),1);
   assert.match(await p.getByRole('link',{name:contacts.website,exact:true}).getAttribute('rel'),/noopener/);
   await p.getByRole('button',{name:'Скопировать: Telegram',exact:true}).click();
   assert.equal(await p.evaluate(()=>window.copied),contacts.telegram);
   await p.locator('nav[aria-label="Разделы комнаты"] a').first().focus();assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Доступное время');
   assert.equal(await p.evaluate(()=>document.querySelector('#room-availability').compareDocumentPosition(document.querySelector('#room-about'))&Node.DOCUMENT_POSITION_FOLLOWING),4);
   await p.locator('#room-schedule').getByText('09:00–00:00 следующего дня',{exact:true}).waitFor();
   await p.locator('#room-schedule').getByText('2026-12-01',{exact:true}).waitFor();
   await noOverflow(p);
  }finally{await context.close()}
 });
 for(const mode of ['empty','long'])await run('content '+mode+' 390',async()=>{
  const {p,context}=await setup(base,{mode,width:390});try{await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p,mode==='long'?longRoom.name:room.name);await gridReady(p);await noOverflow(p);
   if(mode==='empty'){await p.getByText('Описание не указано',{exact:true}).waitFor();await p.getByRole('heading',{name:'Оборудование не указано',exact:true}).waitFor();await p.getByText('Контакты не указаны',{exact:true}).waitFor()}
  }finally{await context.close()}
 });
 await run('desktop mobile screenshot and slot selection no write',async()=>{
  const {p,context}=await setup(base);try{await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p);await gridReady(p);
   const before=requests.filter(r=>r.method!=='GET').length;
   await p.locator('button[data-instant="'+selection.start+'"][data-room="'+roomId+'"]').click();
   await p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true}).waitFor();
   assert.equal(requests.filter(r=>r.method!=='GET').length,before);
   await p.getByLabel('Календарь доступности').getByText('Часовой пояс: '+city.timezone,{exact:true}).waitFor();
   await p.setViewportSize({width:390,height:844});await noOverflow(p);
   await p.setViewportSize({width:1440,height:1000});await mkdir('.cache/plan0063',{recursive:true});await p.screenshot({path:'.cache/plan0063/K09c-public-room.png',fullPage:true});
  }finally{await context.close()}
 });
 await run('pending retry room404 parent404',async()=>{
  const {p,context,state}=await setup(base);try{
   state.delay=900;await p.goto(base+path);await p.getByText('Загрузка страницы…',{exact:true}).waitFor();await ready(p);state.delay=0;
   state.roomStatus=503;await p.reload();await p.getByRole('heading',{name:'Не удалось загрузить комнату',exact:true}).waitFor();assert.equal(await p.getByText(room.name,{exact:true}).count(),0);
   state.roomStatus=200;await p.getByRole('button',{name:'Повторить',exact:true}).click();await ready(p);
   state.roomStatus=404;await p.reload();await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.locator('#room-contacts').count(),0);
   state.roomStatus=200;state.parentStatus=404;await p.reload();await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.locator('#room-equipment').count(),0);
  }finally{await context.close()}
 });
 await run('selection login returnTo and invalid room',async()=>{
  const {p,context,state}=await setup(base);try{
   await p.goto(base+path+'?'+query);await ready(p);await gridReady(p);
   const cta=p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true});await cta.waitFor();
   const login=new URL(await cta.getAttribute('href'),base),returnUrl=new URL(login.searchParams.get('returnTo'),base);
   for(const key of ['date','roomId','start','end'])assert.equal(returnUrl.searchParams.get(key),new URLSearchParams(query).get(key));
   await cta.click();await p.getByLabel('Email',{exact:true}).fill('fixture@example.test');await p.getByLabel('Пароль',{exact:true}).fill('fixture-password');
   await p.getByRole('button',{name:'Войти',exact:true}).click();await ready(p);await gridReady(p);assert.equal(state.role,'practitioner');
   const book=new URL(await p.locator('#room-terms').getByRole('link',{name:'Забронировать',exact:true}).getAttribute('href'),base);
   assert.equal(book.searchParams.get('roomId'),roomId);assert.equal(book.searchParams.get('start'),selection.start);
   state.role='guest';
   await p.goto(base+path+'?'+query.replace('roomId='+roomId,'roomId='+otherId));await ready(p);await gridReady(p);
   assert.equal(await p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true}).count(),0);
   await p.goto(base+path+'?roomId=bad&start=bad&end=bad');await ready(p);await p.getByText('Некорректный интервал в ссылке. Выберите время заново.',{exact:true}).waitFor();
  }finally{await context.close()}
 });
 await run('booking recovery pending and room query error',async()=>{
  const {p,context,state}=await setup(base,{role:'practitioner'});try{
   await p.goto(base+path+'?'+query);await ready(p);await gridReady(p);
   await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
   await p.getByRole('button',{name:/Подтвердить за/}).click();
   await p.getByText(/Дождитесь результата этой попытки/).waitFor();
   await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
   state.roomStatus=503;
   await p.waitForTimeout(31000);
   await p.getByRole('heading',{name:'Не удалось загрузить комнату',exact:true}).waitFor();
   await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
   assert.equal(await p.getByText(/Ответ не получен. Повторите подтверждение/).count(),1);
  }finally{await context.close()}
 });
 await run('storybook production and previous schedule terms',async()=>{
  const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
  const entries=Object.values(index.entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/PublicRoom'||(e.title==='TakeRoom/PublicPlace'&&['Schedule','Terms','Empty Schedule','Split And Overnight Schedule'].includes(e.name))));
  assert.ok(entries.length>=10);
  const context=await browser.newContext();const p=await context.newPage();p.on('pageerror',e=>errors.push('story '+e.message));p.setDefaultTimeout(10000);
  await context.route('**/api/**',route=>{errors.push('story API '+route.request().url());return route.abort()});
  try{for(const e of entries){await p.goto(sb+'/iframe.html?id='+e.id+'&viewMode=story');await p.locator('#storybook-root').waitFor();await p.waitForFunction(()=>document.querySelector('#storybook-root')?.textContent?.trim().length>0);assert.equal(await p.locator('.sb-errordisplay').count(),0);
    if(e.name==='Large Money')assert.match(await p.locator('#storybook-root').innerText(),/92233720368547758,07/);
    if(e.name==='Null Terms')assert.match(await p.locator('#storybook-root').innerText(),/максимум: 1440/);
   }results.push({name:'story ids',ids:entries.map(e=>e.id)})}finally{await context.close()}
 });
 assert.deepEqual(errors,[]);
} catch(e){results.push({name:'infrastructure',status:'FAIL',error:String(e.stack)})}
finally{
 await browser?.close();for(const s of servers)await new Promise(r=>s.close(r));
 await appendFile(report,'\n## Browser run2 results\n\n'+JSON.stringify({results,errors,apiCounters:{get:requests.filter(r=>r.method==='GET').length,mockedPost:requests.filter(r=>r.method==='POST').length,realWrites:0}},null,2)+'\n');
 console.log(JSON.stringify({results,errors,requests:requests.length},null,2));
}

```

## Browser run2 results

{
  "results": [
    {
      "name": "role guest",
      "status": "PASS"
    },
    {
      "name": "role owner",
      "status": "PASS"
    },
    {
      "name": "role admin",
      "status": "PASS"
    },
    {
      "name": "role practitioner",
      "status": "PASS"
    },
    {
      "name": "content empty 390",
      "status": "PASS"
    },
    {
      "name": "content long 390",
      "status": "PASS"
    },
    {
      "name": "desktop mobile screenshot and slot selection no write",
      "status": "PASS"
    },
    {
      "name": "pending retry room404 parent404",
      "status": "PASS"
    },
    {
      "name": "selection login returnTo and invalid room",
      "status": "FAIL",
      "error": "locator.fill: Timeout 8000ms exceeded.\nCall log:\n  - waiting for getByLabel('Email', { exact: true })\n\n    at /workspace/[eval1]:122:63\n    at async run (/workspace/[eval1]:31:33)\n    at async file:///workspace/[eval1]:116:2"
    },
    {
      "name": "booking recovery pending and room query error",
      "status": "PASS"
    },
    {
      "name": "storybook production and previous schedule terms",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n1 !== 0\n\n    at file:///workspace/[eval1]:152:243\n    at async run (file:///workspace/[eval1]:31:33)\n    at async file:///workspace/[eval1]:146:2"
    }
  ],
  "errors": [],
  "apiCounters": {
    "get": 71,
    "mockedPost": 2,
    "realWrites": 0
  }
}

Run2 failed selectors: exact Email did not include required marker; use actual login-email/password IDs. Storybook error display exists hidden, assert visibility and report its text if visible. Only these two affected cases rerun.

## Browser run3 exact script

```js
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K09c-public-room.md',results=[],errors=[],requests=[],servers=[];
let browser;
const roomId='11111111-1111-4111-8111-111111111111',locId='22222222-2222-4222-8222-222222222222',accountId='33333333-3333-4333-8333-333333333333',otherId='44444444-4444-4444-8444-444444444444';
const city={providerPlaceId:'vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'};
const contacts={phone:'+7 999 123-45-67',contactEmail:'hello@example.test',website:'https://example.test/room',telegram:'@practice',whatsapp:'javascript:alert(1)'};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'150000',currency:'RUB',baseDurationMinutes:90},minimumDurationMinutes:45,maximumDurationMinutes:240,bookingHorizonDays:30,defaultServicingMinutes:30});
const room=C.PublicPageResponse.parse({resource:'rooms',id:roomId,locationId:locId,name:'Комната для практики — 北',description:'Тихое пространство.\nВторая строка описания.',equipment:[{id:otherId,name:'Массажный стол'}],schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1440}]}],exceptions:[{date:'2026-12-01',intervals:[]}]},rentalTerms:terms});
const parent=C.PublicPageResponse.parse({resource:'locations',id:locId,holdingId:otherId,name:'Баланс на Садовой',description:null,city,address:'Садовая улица, 12',point:{longitude:131.9,latitude:43.1},mapUrl:null,contacts});
const emptyRoom=C.PublicPageResponse.parse({...room,description:null,equipment:[],schedule:{weekly:[],exceptions:[]}});
const longRoom=C.PublicPageResponse.parse({...room,name:room.name.repeat(12),description:room.description.repeat(30),equipment:[{id:otherId,name:'Оборудование'.repeat(80)}]});
const emptyParent=C.PublicPageResponse.parse({...parent,contacts:Object.fromEntries(Object.keys(contacts).map(k=>[k,null]))});
const longParent=C.PublicPageResponse.parse({...parent,address:'Длинный адрес '.repeat(60),contacts:{...contacts,telegram:'@'+'contact'.repeat(25)}});
const failure=C.ApiError.parse({error:{code:'TEST_UNAVAILABLE',message:'Временная ошибка проверки'}});
const accounts=Object.fromEntries(['owner','admin','practitioner'].map(type=>[type,C.AccountResponse.parse({id:accountId,type,status:'active',email:'fixture@example.test'})]));
C.SessionResponse.parse({account:accounts.practitioner,expiresAt:'2026-12-05T00:00:00.000Z'});
const selection={roomId,start:'2026-11-10T00:00:00.000Z',end:'2026-11-10T01:00:00.000Z'};
const query=new URLSearchParams({...selection,date:'2026-11-10',view:'day',timezone:city.timezone,returnTo:'/public/locations?cityId=vladivostok'}).toString();
const path='/public/rooms/'+roomId;
const quote=C.BookingQuoteResult.parse({outcome:'available',...selection,timezone:city.timezone,roomName:room.name,locationName:parent.name,quote:{priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:30}});
function available(u,role){
 return C.PublicAvailabilityResponse.parse({resource:'rooms',id:roomId,locationId:locId,locationName:parent.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:role==='practitioner'?'practitioner':'public',rooms:[{id:roomId,name:room.name,minimumDurationMinutes:45,maximumDurationMinutes:240,bookingHorizonDays:30,servicingMinutes:30,busy:[{start:'2026-11-10T02:00:00.000Z',end:'2026-11-10T03:00:00.000Z',title:'Занято'}],starts:[{start:selection.start,end:selection.end,state:'available'}]}],total:1,offset:0,limit:10});
}
available(new URL('http://fixture?start=2026-11-09T14:00:00.000Z&end=2026-11-10T14:00:00.000Z&durationMinutes=60'),'guest');
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){if(!['selection login returnTo and invalid room','storybook production and previous schedule terms'].includes(name))return;try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name)}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+' '+e.message)}}
async function setup(base,{role='guest',width=1440,mode='normal'}={}){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'}),p=await context.newPage(),state={role,mode,roomStatus:200,parentStatus:200,delay:0};
 p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
 await context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}})});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),method=route.request().method();
  try{
   if(u.origin!==base){errors.push('external '+u.href);await route.abort();return}
   if(!u.pathname.startsWith('/api/')){await route.continue();return}
   requests.push({method,path:u.pathname});
   const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
   if(u.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){await json(state.role==='guest'?failure:accounts[state.role],state.role==='guest'?401:200);return}
   if(u.pathname==='/api/v1/auth/sessions'&&method==='POST'){state.role='practitioner';await json(C.SessionResponse.parse({account:accounts.practitioner,expiresAt:'2026-12-05T00:00:00.000Z'}));return}
   if(u.pathname==='/api/v1/booking-quotes'&&method==='POST'){C.BookingQuoteRequest.parse(route.request().postDataJSON());await json(quote);return}
   if(u.pathname==='/api/v1/booking-confirmations'&&method==='POST'){C.BookingConfirmationRequest.parse(route.request().postDataJSON());await new Promise(r=>setTimeout(r,1200));await json(failure,503);return}
   if(method!=='GET')throw Error('unexpected mutation '+u.href);
   if(u.pathname===path.replace('/public/','/api/v1/public/')){
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.roomStatus!==200){await json(failure,state.roomStatus);return}
    await json(state.mode==='empty'?emptyRoom:state.mode==='long'?longRoom:room);return;
   }
   if(u.pathname==='/api/v1/public/locations/'+locId){
    if(state.parentStatus!==200){await json(failure,state.parentStatus);return}
    await json(state.mode==='empty'?emptyParent:state.mode==='long'?longParent:parent);return;
   }
   if(u.pathname==='/api/v1/public/rooms/'+roomId+'/availability'){await json(available(u,state.role));return}
   throw Error('unexpected '+u.href);
  }catch(e){errors.push(String(e));await route.abort().catch(()=>{})}
 });
 return {p,context,state};
}
async function ready(p,name=room.name){await p.getByRole('heading',{level:1,name,exact:true}).waitFor();assert.equal(await p.locator('main').count(),1)}
async function gridReady(p){await p.getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor();await p.getByRole('grid').waitFor()}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try {
 const base=await serve('apps/web/dist'),sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 for(const role of ['guest','owner','admin','practitioner'])await run('role '+role,async()=>{
  const {p,context}=await setup(base,{role});try{
   await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p);await gridReady(p);
   assert.equal(await p.locator('#room-terms').count(),role==='practitioner'?1:0);
   assert.equal(await p.locator('main').getByText(/₽/).count(),role==='practitioner'?1:0);
   assert.equal(await p.locator('#room-about p').textContent(),room.description);
   assert.equal(await p.locator('#room-equipment').getByText('Массажный стол',{exact:true}).count(),1);
   assert.equal(await p.locator('main a[href="/public/holdings/'+otherId+'"]').count(),1);
   assert.equal(await p.locator('a[href^="javascript:"]').count(),0);
   assert.equal(await p.locator('#room-contacts').getByText(contacts.whatsapp,{exact:true}).count(),1);
   assert.equal(await p.locator('a[href="tel:'+contacts.phone+'"]').count(),1);
   assert.match(await p.getByRole('link',{name:contacts.website,exact:true}).getAttribute('rel'),/noopener/);
   await p.getByRole('button',{name:'Скопировать: Telegram',exact:true}).click();
   assert.equal(await p.evaluate(()=>window.copied),contacts.telegram);
   await p.locator('nav[aria-label="Разделы комнаты"] a').first().focus();assert.equal(await p.evaluate(()=>document.activeElement?.textContent),'Доступное время');
   assert.equal(await p.evaluate(()=>document.querySelector('#room-availability').compareDocumentPosition(document.querySelector('#room-about'))&Node.DOCUMENT_POSITION_FOLLOWING),4);
   await p.locator('#room-schedule').getByText('09:00–00:00 следующего дня',{exact:true}).waitFor();
   await p.locator('#room-schedule').getByText('2026-12-01',{exact:true}).waitFor();
   await noOverflow(p);
  }finally{await context.close()}
 });
 for(const mode of ['empty','long'])await run('content '+mode+' 390',async()=>{
  const {p,context}=await setup(base,{mode,width:390});try{await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p,mode==='long'?longRoom.name:room.name);await gridReady(p);await noOverflow(p);
   if(mode==='empty'){await p.getByText('Описание не указано',{exact:true}).waitFor();await p.getByRole('heading',{name:'Оборудование не указано',exact:true}).waitFor();await p.getByText('Контакты не указаны',{exact:true}).waitFor()}
  }finally{await context.close()}
 });
 await run('desktop mobile screenshot and slot selection no write',async()=>{
  const {p,context}=await setup(base);try{await p.goto(base+path+'?date=2026-11-10&view=day');await ready(p);await gridReady(p);
   const before=requests.filter(r=>r.method!=='GET').length;
   await p.locator('button[data-instant="'+selection.start+'"][data-room="'+roomId+'"]').click();
   await p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true}).waitFor();
   assert.equal(requests.filter(r=>r.method!=='GET').length,before);
   await p.getByLabel('Календарь доступности').getByText('Часовой пояс: '+city.timezone,{exact:true}).waitFor();
   await p.setViewportSize({width:390,height:844});await noOverflow(p);
   await p.setViewportSize({width:1440,height:1000});await mkdir('.cache/plan0063',{recursive:true});await p.screenshot({path:'.cache/plan0063/K09c-public-room.png',fullPage:true});
  }finally{await context.close()}
 });
 await run('pending retry room404 parent404',async()=>{
  const {p,context,state}=await setup(base);try{
   state.delay=900;await p.goto(base+path);await p.getByText('Загрузка страницы…',{exact:true}).waitFor();await ready(p);state.delay=0;
   state.roomStatus=503;await p.reload();await p.getByRole('heading',{name:'Не удалось загрузить комнату',exact:true}).waitFor();assert.equal(await p.getByText(room.name,{exact:true}).count(),0);
   state.roomStatus=200;await p.getByRole('button',{name:'Повторить',exact:true}).click();await ready(p);
   state.roomStatus=404;await p.reload();await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.locator('#room-contacts').count(),0);
   state.roomStatus=200;state.parentStatus=404;await p.reload();await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.locator('#room-equipment').count(),0);
  }finally{await context.close()}
 });
 await run('selection login returnTo and invalid room',async()=>{
  const {p,context,state}=await setup(base);try{
   await p.goto(base+path+'?'+query);await ready(p);await gridReady(p);
   const cta=p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true});await cta.waitFor();
   const login=new URL(await cta.getAttribute('href'),base),returnUrl=new URL(login.searchParams.get('returnTo'),base);
   for(const key of ['date','roomId','start','end'])assert.equal(returnUrl.searchParams.get(key),new URLSearchParams(query).get(key));
   await cta.click();await p.locator('#login-email').fill('fixture@example.test');await p.locator('#login-password').fill('fixture-password');
   await p.getByRole('button',{name:'Войти',exact:true}).click();await ready(p);await gridReady(p);assert.equal(state.role,'practitioner');
   const book=new URL(await p.locator('#room-terms').getByRole('link',{name:'Забронировать',exact:true}).getAttribute('href'),base);
   assert.equal(book.searchParams.get('roomId'),roomId);assert.equal(book.searchParams.get('start'),selection.start);
   state.role='guest';
   await p.goto(base+path+'?'+query.replace('roomId='+roomId,'roomId='+otherId));await ready(p);await gridReady(p);
   assert.equal(await p.getByRole('link',{name:'Войти и продолжить бронирование',exact:true}).count(),0);
   await p.goto(base+path+'?roomId=bad&start=bad&end=bad');await ready(p);await p.getByText('Некорректный интервал в ссылке. Выберите время заново.',{exact:true}).waitFor();
  }finally{await context.close()}
 });
 await run('booking recovery pending and room query error',async()=>{
  const {p,context,state}=await setup(base,{role:'practitioner'});try{
   await p.goto(base+path+'?'+query);await ready(p);await gridReady(p);
   await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
   await p.getByRole('button',{name:/Подтвердить за/}).click();
   await p.getByText(/Дождитесь результата этой попытки/).waitFor();
   await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
   state.roomStatus=503;
   await p.waitForTimeout(31000);
   await p.getByRole('heading',{name:'Не удалось загрузить комнату',exact:true}).waitFor();
   await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
   assert.equal(await p.getByText(/Ответ не получен. Повторите подтверждение/).count(),1);
  }finally{await context.close()}
 });
 await run('storybook production and previous schedule terms',async()=>{
  const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
  const entries=Object.values(index.entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/PublicRoom'||(e.title==='TakeRoom/PublicPlace'&&['Schedule','Terms','Empty Schedule','Split And Overnight Schedule'].includes(e.name))));
  assert.ok(entries.length>=10);
  const context=await browser.newContext();const p=await context.newPage();p.on('pageerror',e=>errors.push('story '+e.message));p.setDefaultTimeout(10000);
  await context.route('**/api/**',route=>{errors.push('story API '+route.request().url());return route.abort()});
  try{for(const e of entries){await p.goto(sb+'/iframe.html?id='+e.id+'&viewMode=story');await p.locator('#storybook-root').waitFor();await p.waitForFunction(()=>document.querySelector('#storybook-root')?.textContent?.trim().length>0);assert.equal(await p.locator('.sb-errordisplay').isVisible(),false,e.id+': '+await p.locator('.sb-errordisplay').textContent());
    if(e.name==='Large Money')assert.match(await p.locator('#storybook-root').innerText(),/92233720368547758,07/);
    if(e.name==='Null Terms')assert.match(await p.locator('#storybook-root').innerText(),/максимум: 1440/);
   }results.push({name:'story ids',ids:entries.map(e=>e.id)})}finally{await context.close()}
 });
 assert.deepEqual(errors,[]);
} catch(e){results.push({name:'infrastructure',status:'FAIL',error:String(e.stack)})}
finally{
 await browser?.close();for(const s of servers)await new Promise(r=>s.close(r));
 await appendFile(report,'\n## Browser run3 affected results\n\n'+JSON.stringify({results,errors,apiCounters:{get:requests.filter(r=>r.method==='GET').length,mockedPost:requests.filter(r=>r.method==='POST').length,realWrites:0}},null,2)+'\n');
 console.log(JSON.stringify({results,errors,requests:requests.length},null,2));
}

```

## Browser run3 affected results

{
  "results": [
    {
      "name": "selection login returnTo and invalid room",
      "status": "PASS"
    },
    {
      "name": "story ids",
      "ids": [
        "takeroom-publicplace--schedule",
        "takeroom-publicplace--terms",
        "takeroom-publicplace--empty-schedule",
        "takeroom-publicplace--split-and-overnight-schedule",
        "takeroom-anthropic-publicroom--guest",
        "takeroom-anthropic-publicroom--practitioner",
        "takeroom-anthropic-publicroom--empty-content",
        "takeroom-anthropic-publicroom--long-content",
        "takeroom-anthropic-publicroom--weekly-exceptions",
        "takeroom-anthropic-publicroom--empty-schedule",
        "takeroom-anthropic-publicroom--large-money",
        "takeroom-anthropic-publicroom--null-terms"
      ]
    },
    {
      "name": "storybook production and previous schedule terms",
      "status": "PASS"
    }
  ],
  "errors": [],
  "apiCounters": {
    "get": 22,
    "mockedPost": 1,
    "realWrites": 0
  }
}

## Final integrity and acceptance

{
  "protectedFiles": 51,
  "commonFrozenFiles": 547,
  "digest": "055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158",
  "hashes": {
    "apps/web/src/pages/public-room/PublicRoomPage.tsx": "7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54",
    "apps/web/src/features/public-places/ui/PublicRoom.tsx": "42223f033bfdb842c1358b0c24fb4a3f5061411b3c6f551f1b4980c3c464a812",
    "apps/web/src/features/public-places/ui/PublicRoomDetails.tsx": "947b8fef304d4f446f9e28000cbcb3224f4d69a2161eef37d0b7ceec0659db57",
    "apps/web/src/features/public-places/ui/PublicRoom.module.css": "4abe23485d8197fcb074e1d46ab1cd2e382210eff05792864c27896529cd9109",
    "apps/web/src/features/public-places/ui/PublicRoomSchedule.tsx": "6b174cdeca1e8ab8e5d548a1cb912feee2eeb58052e5964dbdfd4b164780e01f",
    "apps/web/src/features/public-places/ui/PublicRoomTerms.tsx": "4f55ac94743eb512650e780304125863f7261785bae117baa7c38564f4c38bda",
    "apps/web/src/features/public-places/ui/PublicRoom.stories.js": "428b77693e4fc968384bafc13039b4410fdbb409e0e068bbaa35409a029b521b",
    "apps/web/src/features/public-places/index.ts": "a87d574b281f92e0e2d17083436567ce2354b666464ed115e246c94ca8903a7d",
    ".cache/plan0063/K09c-public-room.png": "048b736518cf8cb29734fe2bb8771e47893ba6d2f4bf48c4434169918919cabd"
  }
}

Shared coordinator gate B07 check2, web and Storybook builds PASS after check1 complexity failure corrected by private successful-data RoomContent extraction. No checks rerun by this agent.
Scoped git -C prog diff --check -- apps/web/src/pages/public-room apps/web/src/features/public-places memory/verification/0063-K09c-public-room.md: PASS.
Make/Docker inline Node: protected SHA, all547 frozen source SHA, scoped whitespace and final newline PASS.
Browser final aggregate: all11 named case groups PASS across run2 and affected-only run3; 12 built story IDs verified. Run1 fixture preflight failure before browser retained; run2 two locator failures retained, corrected run3; no assertions weakened. JS/resource/unexpected API errors0. Mocked POST login/quote/confirmation intercepted; no real writes.
Screenshot .cache/plan0063/K09c-public-room.png viewed by implementation agent via SSH base64 image: header/rail/white surface/blue links and neutral contact/schedule cards match chosen Anthropic direction. Existing calendar, time inputs and booking remain visibly legacy and require mandatory K10; no A12–A22 full-domain acceptance claim.
Source and generated outputs remained frozen during browser acceptance; only scoped report and PNG written.
