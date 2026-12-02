# K10a — availability shell

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
All operations: direct ssh taskstree-local; shell=/bin/sh login=false; Node/pnpm/browser through Make/Docker.

GO_SOURCE B08 received after K09e acceptance; K09b/K09c accepted by coordinator. Scoped baseline clean; story/report/png absent. No API/DB/dependencies/config/commits. Shared check/web/Storybook build owned by coordinator after SOURCE_READY.

## Protected baseline SHA256

CalendarNavigation and PublicBooking/InlineBooking may change only through the other authorized K10 batch owners. Their changes are not K10a changes.

```text
1fff32183567f3af46a974661501d95c21f65e861dbbda4497b09efd0469471e  apps/web/src/features/public-availability/model/use-availability-context.ts
d6153e869ca8b01118b069d3d0124272d8d6d2ae6d4f4716ce6b939a7c06c97a  apps/web/src/features/public-availability/model/use-public-availability.ts
3f60c120c57d7e7a3cb3b9860ed70048771500be7f90ddb71a16fea7aeba6909  apps/web/src/features/public-availability/model/reveal-selection.ts
1178ce9a1d5bf31601ad7ee5d2ae1ed0c2cd8536de8236a57aad1bb398fbbb9d  apps/web/src/features/public-availability/api/public-availability.ts
b310f16f1d522e676d9a2e7277e5aca9013ab57001fc0a84ac205a40656bda8c  apps/web/src/features/public-availability/index.ts
4c2d430b7f4f8d044ccec03e5806a7387495cbcddc2bae7a87681e85b8d6260a  apps/web/src/shared/calendar/AvailabilityGrid.tsx
63f407d8e248179e2208e904a551933eb3172379afb7a8adbb842b8a5974c5d3  apps/web/src/shared/calendar/AvailabilityTimeline.tsx
f9ce1fbd44b2f8176267cd74e2e72757a3e61a43ee0360d7a21ce2e89d56270b  apps/web/src/shared/calendar/AvailabilityMonth.tsx
f41980b57717b7e41e7de7b5adb1176021fd72064de629ded52d5b8779edd64d  apps/web/src/shared/calendar/CalendarNavigation.tsx
ce221af44fcf46c163c0af9402ca78530a36bb18228bb659a34e1fd667771316  apps/web/src/shared/calendar/calendar-time.ts
efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895  apps/web/src/shared/booking-context/booking-context.ts
433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037  apps/web/src/shared/booking-context/login-return.ts
4cd60b3f5863754f10bdb0ac1bf182729982cca104175534f474b855418ba8dc  apps/web/src/shared/booking-context/index.ts
afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697  apps/web/src/features/booking/model/use-public-booking.ts
2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22  apps/web/src/features/booking/model/use-booking.ts
5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c  apps/web/src/features/booking/api/booking.ts
dae7590c89869e245643eebe0a77538062bab2d887bcdaf1950ec2bd85c70d6a  apps/web/src/features/booking/ui/PublicBooking.tsx
da133a6090142081f7632cff30a6023f768216fd0de176b8b258375348c88b60  apps/web/src/features/booking/ui/InlineBooking.tsx
7893a616aa63e5936f996b9e4c5f1bf964b357d87627022e00c134fabd972c54  apps/web/src/pages/public-room/PublicRoomPage.tsx
e21eb9c04e8872ca2f85e91771a3abf758b8b9440e25ddb0dd6f040d13d0ab25  apps/web/src/pages/public-location/PublicLocationPage.tsx
```

## Source phase

Changed only three UI TSX, local CSS, and production-hook stories. Model/API/public props/query/reveal/action/interval calculations preserved. New stories use MemoryRouter and actual useAvailabilityContext, actual controls/panel, schema-validated demonstrative data. Eleven stories cover empty/invalid URL, roles, unknown/unavailable, room controls and valid/invalid duration interactions. InvalidDuration is exercised by entering 16 and blurring, not a fake error implementation.

Commands through SSH local:
- make -C prog sh with inline Node writes only scoped files and captures SHA above.
- make -C prog sh with pnpm exec prettier --write for five scoped source files: PASS.
- git -C prog diff --check -- apps/web/src/features/public-availability/ui memory/verification/0063-K10a-availability-shell.md: PASS.
- make -C prog sh inline Node trailing-whitespace/final-newline check including new story/report: PASS.

SOURCE_READY; own builds/browser not run. Await shared gate and browser GO. K10a does not migrate shared grid/CalendarNavigation or booking panel; authorized other K10 consumers perform those separately. No backend concurrency, actual pricing or idempotency claim.

## Browser acceptance exact inline script

B08 common check2/web/Storybook PASS reported by coordinator. Frozen manifest: .cache/plan0063/B08-source-sha256.json, 563 files, digest 3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa.
Command: direct SSH; make -C prog sh with node --input-type=module via stdin heredoc. The script skips previously passed cases and limits each case to three total attempts. App serves built web only; all API is intercepted; unknown requests aborted.

```js
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report = 'memory/verification/0063-K10a-availability-shell.md';
const previous = [...(await readFile(report,'utf8')).matchAll(/^K10A_RESULT (.+)$/gm)].map(m=>JSON.parse(m[1]));
const results=[], errors=[], requests=[], unexpected=[], servers=[];
let browser, base, storybase;
const rid='11111111-1111-4111-8111-111111111111', lid='22222222-2222-4222-8222-222222222222';
const aid='33333333-3333-4333-8333-333333333333', hid='44444444-4444-4444-8444-444444444444';
const zone='Europe/Moscow', date='2026-11-09', start='2026-11-09T09:00:00.000Z', end='2026-11-09T10:00:00.000Z';
const roompath='/public/rooms/'+rid, locationpath='/public/locations/'+lid;
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:30});
const room=C.PublicPageResponse.parse({resource:'rooms',id:rid,locationId:lid,name:'Комната для практики',description:'Демонстрационные данные приёмки.',equipment:[],schedule:{weekly:[{weekday:1,intervals:[{startMinute:0,endMinute:1440}]}],exceptions:[]},rentalTerms:terms});
const location=C.PublicPageResponse.parse({resource:'locations',id:lid,holdingId:hid,name:'Локация на Садовой',description:null,city:{providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:zone},address:'Садовая улица, 12',point:{longitude:37.6,latitude:55.7},mapUrl:null,contacts});
const failure=C.ApiError.parse({error:{code:'FIXTURE_ERROR',message:'Ошибка проверки в демонстрационном ответе'}});
const accounts=Object.fromEntries(['owner','admin','practitioner'].map(type=>[type,C.AccountResponse.parse({id:aid,type,status:'active',email:'fixture@example.test'})]));
const list=C.LocationSearchResponse.parse({items:[],total:0});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=C.BookingQuoteResult.parse({outcome:'available',roomId:rid,start,end,timezone:zone,roomName:room.name,locationName:location.name,quote:{priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:30}});
function available(u,state) {
  const resource=u.pathname.includes('/locations/')?'locations':'rooms';
  const q=(resource==='rooms'?C.PublicRoomAvailabilityQuery:C.PublicLocationAvailabilityQuery).parse(Object.fromEntries(u.searchParams));
  const first=Date.parse(q.start), last=Date.parse(q.end);
  const starts=state.mode==='unknown'?[]:Array.from({length:(last-first)/900000},(_,i)=>({
    start:new Date(first+i*900000).toISOString(),end:new Date(first+i*900000+q.durationMinutes*60000).toISOString(),
    state:state.mode==='servicing'?'busy':state.mode==='zero'?'available':state.mode,
  }));
  return C.PublicAvailabilityResponse.parse({
    resource,id:resource==='rooms'?rid:lid,locationId:lid,locationName:location.name,timezone:zone,
    serverNow:'2026-11-05T00:00:00.000Z',start:new Date(first).toISOString(),end:new Date(last).toISOString(),
    durationMinutes:q.durationMinutes,context:state.role==='practitioner'?'practitioner':'public',
    rooms:state.mode==='zero'?[]:[{id:rid,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,
      bookingHorizonDays:30,servicingMinutes:30,
      busy:state.mode==='servicing'?[{start:'2026-11-09T10:15:00.000Z',end:'2026-11-09T11:00:00.000Z',title:'Занято'}]:[],
      starts}],
    total:state.mode==='zero'?0:resource==='locations'?21:1,offset:q.offset??0,limit:q.limit??10,
  });
}
function fixtureUrl(resource='rooms',minutes=60) {
  return new URL('http://fixture/api/v1/public/'+resource+'/'+(resource==='rooms'?rid:lid)+'/availability?'+new URLSearchParams({
    start:'2026-11-08T21:00:00.000Z',end:'2026-11-09T21:00:00.000Z',durationMinutes:String(minutes),
    ...(resource==='locations'?{offset:'0',limit:'10'}:{}),
  }));
}
for(const resource of ['rooms','locations'])for(const role of ['guest','owner','admin','practitioner'])
for(const mode of ['available','unavailable','busy','unknown','servicing','zero'])for(const minutes of [15,45,60,90,120,1440])
  available(fixtureUrl(resource,minutes),{role,mode});
console.log('PRE_FLIGHT schemas PASS all fixture variants');
async function serve(dir) {
  const root=resolve(dir),server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://local');
      if(url.pathname.startsWith('/api/')){unexpected.push('static server API '+url.pathname);res.writeHead(500);res.end();return}
      let path=resolve(root,'.'+url.pathname);
      if(!path.startsWith(root+'/'))path=root+'/index.html';
      let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
      res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');
      res.end(body);
    }catch(e){errors.push('server '+e.message);res.writeHead(500);res.end()}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);
  return 'http://127.0.0.1:'+server.address().port;
}
async function setup(options={}) {
  const state={role:'guest',mode:'available',availabilityStatus:200,delay:0,sessionStatus:200,...options};
  const context=await browser.newContext({viewport:{width:options.width??1440,height:options.width===390?844:1000},timezoneId:'America/Los_Angeles'});
  const p=await context.newPage();p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
  await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),method=req.method();
    const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    try {
      if(u.origin!==base)throw Error('External request '+u.href);
      if(!u.pathname.startsWith('/api/')){await route.continue();return}
      requests.push({method,path:u.pathname,query:u.search});
      if(!u.pathname.startsWith('/api/v1/'))throw Error('Unexpected API version '+u.href);
      if(u.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){
        await json(state.sessionStatus!==200||state.role==='guest'?failure:accounts[state.role],state.sessionStatus!==200?state.sessionStatus:state.role==='guest'?401:200);return;
      }
      if(u.pathname==='/api/v1/booking-quotes'&&method==='POST'){
        C.BookingQuoteRequest.parse(req.postDataJSON());await json(quote);return;
      }
      if(u.pathname==='/api/v1/booking-confirmations'&&method==='POST'){
        C.BookingConfirmationRequest.parse(req.postDataJSON());await new Promise(r=>setTimeout(r,400));await json(failure,503);return;
      }
      if(method!=='GET')throw Error('Unexpected mutation '+method+' '+u.href);
      if(u.pathname==='/api/v1/public/rooms/'+rid){await json(room);return}
      if(u.pathname==='/api/v1/public/locations/'+lid){await json(location);return}
      if(u.pathname==='/api/v1/public/locations'){await json(list);return}
      if(u.pathname==='/api/v1/public/locations/'+lid+'/practitioners'){await json(links);return}
      if(u.pathname==='/api/v1/public/rooms/'+rid+'/availability'||u.pathname==='/api/v1/public/locations/'+lid+'/availability'){
        const response=available(u,state),status=state.availabilityStatus;
        if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
        await json(status===200?response:failure,status);return;
      }
      throw Error('Unexpected API '+u.href);
    }catch(e){unexpected.push(e.message);await route.abort().catch(()=>{})}
  });
  return {p,context,state};
}
const calendar=p=>p.getByRole('region',{name:'Календарь доступности',exact:true});
const panel=p=>p.getByRole('region',{name:'Выбранный интервал',exact:true});
const cta=p=>panel(p).getByRole('link');
function query(fields={}){return new URLSearchParams({date,view:'day',...fields}).toString()}
function selected(fields={}){return query({roomId:rid,start,end,...fields})}
async function ready(p){await calendar(p).getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor()}
async function open(p,fields={},resource='rooms',selection=false){
  await p.goto(base+(resource==='rooms'?roompath:locationpath)+'?'+(selection?selected(fields):query(fields)));await ready(p);
}
async function run(name,fn) {
  if(previous.some(r=>r.name===name&&r.status==='PASS')){console.log('SKIP passed '+name);return}
  const attempt=previous.filter(r=>r.name===name).length+1;
  if(attempt>3)throw Error('Three-attempt limit '+name);
  const result={name,attempt,status:'PASS'};
  try{await fn();console.log('PASS '+name)}
  catch(e){result.status='FAIL';result.error=String(e.stack);console.log('FAIL '+name+' '+e.message)}
  finally{results.push(result);await appendFile(report,'\nK10A_RESULT '+JSON.stringify(result)+'\n')}
}
async function withPage(options,fn){const f=await setup(options);try{await fn(f)}finally{await f.context.close()}}
try {
  base=await serve('apps/web/dist');storybase=await serve('apps/web/dist/storybook');browser=await chromium.launch();
  await run('desktop mobile timezone screenshot',()=>withPage({},async({p})=>{
    await open(p,{},'rooms',true);await cta(p).waitFor();
    assert.equal(await p.getByLabel('Начало интервала',{exact:true}).inputValue(),'2026-11-09T12:00');
    assert.equal(await p.getByLabel('Конец интервала',{exact:true}).inputValue(),'2026-11-09T13:00');
    await calendar(p).getByText('Часовой пояс: '+zone,{exact:true}).waitFor();
    assert.equal(await p.locator('main').getByText(/₽/).count(),0);
    const input=p.getByLabel('Длительность, минут',{exact:true});
    assert.match(await input.getAttribute('class'),/input/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.setViewportSize({width:390,height:844});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.getByRole('button',{name:'Очистить выбор',exact:true}).focus();
    assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Очистить выбор');
    await p.setViewportSize({width:1440,height:1000});
    await mkdir('.cache/plan0063',{recursive:true});
    await calendar(p).screenshot({path:'.cache/plan0063/K10a-availability-shell.png'});
  }));
  await run('duration valid invalid blur Enter URL',()=>withPage({},async({p})=>{
    await open(p,{},'rooms',true);
    const field=p.getByLabel('Длительность, минут',{exact:true});
    for(const value of ['15','45','90','1440']){
      await field.fill(value);await field.press(value==='45'?'Tab':'Enter');
      await p.waitForURL(u=>u.searchParams.get('durationMinutes')===value&&!u.searchParams.has('start'));
      await ready(p);assert.equal(await field.inputValue(),value);assert.equal(await panel(p).count(),0);
    }
    const saved=p.url();
    for(const value of ['','0','16','1441']){
      await field.fill(value);await field.press('Enter');
      await calendar(p).getByText('Введите от 15 до 1440 минут с шагом 15.',{exact:true}).waitFor();
      assert.equal(p.url(),saved);
      assert.equal(await field.getAttribute('aria-invalid'),'true');
      const description=await field.getAttribute('aria-describedby');
      assert.ok(description&&!description.includes(' '));
      assert.equal(await p.locator('[id="'+description+'"]').count(),1);
      await field.press('Tab');assert.equal(p.url(),saved);
    }
    assert.equal(requests.filter(r=>r.method==='POST').length,0);
  }));
  await run('location date offset pagination query contract',()=>withPage({},async({p})=>{
    await open(p,{offset:'10'},'locations');
    const nav=calendar(p).getByRole('navigation',{name:'Комнаты календаря'});
    await nav.getByRole('button',{name:'Следующие комнаты',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('offset')==='20');await ready(p);
    await p.getByRole('button',{name:'Следующий день',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-10'&&u.searchParams.get('offset')==='0');await ready(p);
    await p.getByRole('button',{name:'Предыдущий день',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('date')===date);await ready(p);
    await p.getByLabel('Дата',{exact:true}).fill('2026-11-12');
    await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-12'&&u.searchParams.get('offset')==='0');await ready(p);
    const before=p.url();await p.getByLabel('Дата',{exact:true}).fill('');assert.equal(p.url(),before);
    const req=requests.filter(r=>r.path.endsWith('/locations/'+lid+'/availability')).at(-1);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(req.query)),{start:'2026-11-11T21:00:00.000Z',end:'2026-11-12T21:00:00.000Z',durationMinutes:'60',offset:'0',limit:'10'});
  }));
  await run('room default week day month original query',()=>withPage({},async({p})=>{
    await p.goto(base+roompath+'?date='+date);await ready(p);
    assert.equal(await p.locator('button[data-row="48"]').count(),7);
    let req=requests.filter(r=>r.path.endsWith('/rooms/'+rid+'/availability')).at(-1);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(req.query)),{start:'2026-11-08T21:00:00.000Z',end:'2026-11-15T21:00:00.000Z',durationMinutes:'60'});
    await p.getByRole('button',{name:'День',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('view')==='day');await ready(p);
    assert.equal(await p.locator('button[data-row="48"]').count(),1);
    await p.getByRole('button',{name:'Месяц',exact:true}).click();
    await p.getByLabel('Выберите день месяца',{exact:true}).waitFor();
    assert.equal(await p.getByLabel('Выберите день месяца',{exact:true}).getByRole('button').count(),42);
    await p.getByLabel('Выберите день месяца',{exact:true}).getByRole('button').nth(15).click();
    await p.waitForURL(u=>u.searchParams.get('view')==='day');await ready(p);
    assert.equal(await p.locator('button[data-row="48"]').count(),1);
  }));
  await run('native grid select drag and interval exact instants',()=>withPage({},async({p})=>{
    await open(p);const first=p.locator('button[data-row="48"][data-column="0"]');
    await first.click();await cta(p).waitFor();
    assert.equal(new URL(p.url()).searchParams.get('start'),start);
    assert.equal(new URL(p.url()).searchParams.get('end'),end);
    await p.getByLabel('Конец интервала',{exact:true}).fill('2026-11-09T13:30');
    await p.waitForURL(u=>u.searchParams.get('end')==='2026-11-09T10:30:00.000Z'&&u.searchParams.get('durationMinutes')==='90');await ready(p);await cta(p).waitFor();
    await p.getByRole('button',{name:'Очистить выбор',exact:true}).click();
    await first.scrollIntoViewIfNeeded();const last=p.locator('button[data-row="51"][data-column="0"]');
    await last.scrollIntoViewIfNeeded();const a=await first.boundingBox(),b=await last.boundingBox();assert.ok(a&&b);
    await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();
    await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8});await p.mouse.up();
    await p.waitForURL(u=>u.searchParams.get('start')===start&&u.searchParams.get('end')===end&&u.searchParams.get('durationMinutes')==='60');await ready(p);
  }));
  await run('overnight and invalid interval preserves behavior',()=>withPage({},async({p})=>{
    await open(p,{start:'2026-11-09T20:00:00.000Z',end:'2026-11-09T22:00:00.000Z'},'rooms',true);
    assert.equal(await p.getByLabel('Начало интервала',{exact:true}).inputValue(),'2026-11-09T23:00');
    assert.equal(await p.getByLabel('Конец интервала',{exact:true}).inputValue(),'2026-11-10T01:00');
    await p.getByLabel('Конец интервала',{exact:true}).fill('2026-11-10T01:15');
    await p.waitForURL(u=>u.searchParams.get('end')==='2026-11-09T22:15:00.000Z'&&u.searchParams.get('durationMinutes')==='135');
    for(const value of ['2026-11-09T12:00','2026-11-09T12:01','2026-11-10T12:15']){
      await open(p,{},'rooms',true);
      await p.getByLabel('Конец интервала',{exact:true}).fill(value);
      await panel(p).getByText('Выберите положительный интервал до 24 часов с шагом 15 минут.',{exact:true}).waitFor();
      assert.equal(await cta(p).count(),0);
      assert.equal(new URL(p.url()).searchParams.has('start'),false);
    }
    await open(p,{},'rooms',true);const before=p.url();
    await p.getByLabel('Конец интервала',{exact:true}).fill('');assert.equal(p.url(),before);
  }));
  for(const mode of ['unavailable','busy','unknown','servicing'])await run('unavailable state '+mode,()=>withPage({mode},async({p})=>{
    await open(p,{},'rooms',true);assert.equal(await cta(p).count(),0);
    await panel(p).getByText(mode==='unknown'?'Доступность неизвестна':mode==='unavailable'?'Недоступно':'Занято',{exact:true}).waitFor();
    await panel(p).getByText('Минимум 15 мин · максимум 1440 мин · горизонт 30 дней',{exact:true}).waitFor();
    if(mode==='servicing')assert.ok(await p.locator('button[data-occupied="true"]').count()>0);
    assert.equal(await p.locator('main').getByText(/₽/).count(),0);
  }));
  await run('stale pending clears old CTA and availability',()=>withPage({},async({p,state})=>{
    await open(p,{},'rooms',true);await cta(p).waitFor();state.delay=1200;
    await p.getByRole('button',{name:'Неделя',exact:true}).click();
    await calendar(p).getByText('Проверяем доступность…',{exact:true}).waitFor();
    assert.equal(await cta(p).count(),0);
    assert.equal(await p.locator('button[data-state="available"]').count(),0);
    await ready(p);await cta(p).waitFor();
  }));
  for(const status of [403,404])await run('availability '+status+' hides stale data',()=>withPage({},async({p,state})=>{
    await open(p,{},'rooms',true);await cta(p).waitFor();state.availabilityStatus=status;
    await p.getByRole('button',{name:'Неделя',exact:true}).click();
    await calendar(p).getByText('Не удалось проверить доступность.',{exact:false}).waitFor();
    assert.equal(await cta(p).count(),0);assert.equal(await p.getByRole('grid').count(),0);
  }));
  await run('actor not ready suppresses availability',()=>withPage({sessionStatus:503},async({p})=>{
    const before=requests.filter(r=>r.path.endsWith('/availability')).length;
    await p.goto(base+roompath+'?'+selected());
    await calendar(p).getByText('Проверяем доступность…',{exact:true}).waitFor();
    assert.equal(await cta(p).count(),0);assert.equal(await p.getByRole('grid').count(),0);
    assert.equal(requests.filter(r=>r.path.endsWith('/availability')).length,before);
  }));
  await run('transient retry zero rooms malformed URL',()=>withPage({availabilityStatus:503},async({p,state})=>{
    await p.goto(base+locationpath+'?'+query());
    await calendar(p).getByText('Не удалось проверить доступность.',{exact:false}).waitFor();
    state.availabilityStatus=200;await calendar(p).getByRole('button',{name:'Повторить',exact:true}).click();await ready(p);await p.getByRole('grid').waitFor();
    state.mode='zero';await p.reload();await ready(p);
    await calendar(p).getByRole('heading',{name:'В этой локации пока нет доступных для публикации комнат.',exact:true}).waitFor();
    assert.equal(await p.getByRole('grid').count(),0);
    state.mode='available';await open(p,{roomId:'bad',start:'bad',end:'bad'});
    await calendar(p).getByText('Некорректный интервал в ссылке. Выберите время заново.',{exact:true}).waitFor();
    assert.equal(await panel(p).count(),0);
  }));
  for(const role of ['guest','practitioner','owner','admin'])await run('role link contract '+role,()=>withPage({role},async({p})=>{
    const returnTo='/public/locations?cityId=moscow&offset=20';
    await open(p,{returnTo},'rooms',true);await panel(p).waitFor();
    if(role==='owner'||role==='admin'){assert.equal(await cta(p).count(),0);return}
    await cta(p).waitFor();const href=new URL(await cta(p).getAttribute('href'),base);
    const target=role==='guest'?new URL(href.searchParams.get('returnTo'),base):href;
    assert.equal(href.pathname,role==='guest'?'/login':'/rooms/'+rid+'/book');
    assert.equal(target.searchParams.get('roomId'),rid);assert.equal(target.searchParams.get('start'),start);assert.equal(target.searchParams.get('end'),end);
    assert.equal(target.searchParams.get('returnTo'),returnTo);
    if(role==='practitioner')assert.equal(target.searchParams.get('timezone'),zone);
    else {assert.equal(target.pathname,roompath);assert.equal(target.searchParams.get('date'),date)}
  }));
  await run('reveal restores day focus and clear retains query',()=>withPage({},async({p})=>{
    await open(p,{tracking:'keep'},'rooms',true);
    await p.getByRole('button',{name:'Месяц',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('view')==='month');
    await p.getByLabel('Дата',{exact:true}).fill('2026-12-09');
    await p.waitForURL(u=>u.searchParams.get('date')==='2026-12-09');await ready(p);
    await p.getByRole('button',{name:'Показать выбранное время',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('date')===date&&u.searchParams.get('view')==='day');await ready(p);
    await p.waitForFunction(({rid,start})=>document.activeElement?.dataset.room===rid&&document.activeElement?.dataset.instant===start,{rid,start});
    const before=new URL(p.url()).searchParams;
    await p.getByRole('button',{name:'Очистить выбор',exact:true}).click();
    await p.waitForURL(u=>!u.searchParams.has('start')&&!u.searchParams.has('end')&&!u.searchParams.has('roomId'));
    const after=new URL(p.url()).searchParams;
    for(const [key,value] of before)if(!['roomId','start','end'].includes(key))assert.equal(after.get(key),value);
  }));
  await run('locked recovery outside inert controls mocked only',()=>withPage({role:'practitioner'},async({p})=>{
    await open(p,{},'rooms',true);
    await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
    await p.getByRole('button',{name:/Подтвердить за/}).click();
    await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
    assert.equal(await calendar(p).locator('[inert]').count(),1);
    const recovery=p.getByRole('button',{name:'Повторить подтверждение',exact:true});
    assert.equal(await recovery.evaluate(el=>Boolean(el.closest('[inert]'))),false);
    assert.equal(await recovery.isEnabled(),true);await recovery.focus();
    assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Повторить подтверждение');
    assert.equal(await p.getByLabel('Длительность, минут',{exact:true}).evaluate(el=>Boolean(el.closest('[inert]'))),true);
  }));
  await run('eleven production stories desktop mobile interactions',async()=>{
    const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
    const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/AvailabilityShell');
    assert.equal(entries.length,11);
    const context=await browser.newContext({timezoneId:'America/Los_Angeles'}),p=await context.newPage();p.setDefaultTimeout(8000);
    p.on('pageerror',e=>errors.push('story '+e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push('story resource '+r.status()+' '+r.url())});
    await context.route('**/api/**',route=>{unexpected.push('story API '+route.request().url());return route.abort()});
    try{
      for(const width of [1440,390])for(const entry of entries){
        await p.setViewportSize({width,height:width===390?844:1000});
        await p.goto(storybase+'/iframe.html?id='+entry.id+'&viewMode=story');
        const root=p.locator('#storybook-root');await root.getByLabel('Длительность, минут',{exact:true}).waitFor();
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        if(entry.id.endsWith('--invalid-duration')){
          const field=root.getByLabel('Длительность, минут',{exact:true});const before=await root.getByLabel('URL состояния',{exact:true}).textContent();
          await field.fill('16');await field.press('Tab');await root.getByText('Введите от 15 до 1440 минут с шагом 15.',{exact:true}).waitFor();
          assert.equal(await root.getByLabel('URL состояния',{exact:true}).textContent(),before);
          await field.fill('45');await field.press('Enter');
          await root.getByLabel('URL состояния',{exact:true}).filter({hasText:'durationMinutes=45'}).waitFor();
        }
        if(entry.id.endsWith('--guest')){
          await root.getByRole('button',{name:'Очистить выбор',exact:true}).click();
          await root.getByRole('heading',{name:'Выберите интервал',exact:true}).waitFor();
        }
      }
    }finally{await context.close()}
  });
} catch(e) {
  errors.push(String(e.stack));console.log('FATAL '+e.message);
} finally {
  if(browser)await browser.close();
  for(const server of servers)await new Promise(r=>server.close(r));
  const summary={results,errors,unexpected,requests,limitations:['Fully mocked UI only; no real backend writes, price correctness, concurrency or idempotency verified.','Shared calendar/navigation/booking UI belong to other B08 owners; K10a only changes its feature UI.']};
  await appendFile(report,'\nK10A_RUN '+JSON.stringify(summary)+'\n');
  console.log(JSON.stringify({results:results.map(({name,status,attempt})=>({name,status,attempt})),errors,unexpected,requestCount:requests.length}));
  if(errors.length||unexpected.length||results.some(r=>r.status==='FAIL'))process.exitCode=1;
}

```

K10A_RESULT {"name":"desktop mobile timezone screenshot","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"duration valid invalid blur Enter URL","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"location date offset pagination query contract","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"room default week day month original query","attempt":1,"status":"FAIL","error":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n0 !== 1\n\n    at file:///workspace/[eval1]:193:12\n    at async withPage (file:///workspace/[eval1]:125:70)\n    at async run (file:///workspace/[eval1]:121:7)\n    at async file:///workspace/[eval1]:181:3"}

K10A_RESULT {"name":"native grid select drag and interval exact instants","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"overnight and invalid interval preserves behavior","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"unavailable state unavailable","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"unavailable state busy","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"unavailable state unknown","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"unavailable state servicing","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"stale pending clears old CTA and availability","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"availability 403 hides stale data","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"availability 404 hides stale data","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"actor not ready suppresses availability","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"transient retry zero rooms malformed URL","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"role link contract guest","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"role link contract practitioner","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"role link contract owner","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"role link contract admin","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"reveal restores day focus and clear retains query","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"locked recovery outside inert controls mocked only","attempt":1,"status":"PASS"}

K10A_RESULT {"name":"eleven production stories desktop mobile interactions","attempt":1,"status":"PASS"}

K10A_RUN {"results":[{"name":"desktop mobile timezone screenshot","attempt":1,"status":"PASS"},{"name":"duration valid invalid blur Enter URL","attempt":1,"status":"PASS"},{"name":"location date offset pagination query contract","attempt":1,"status":"PASS"},{"name":"room default week day month original query","attempt":1,"status":"FAIL","error":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n0 !== 1\n\n    at file:///workspace/[eval1]:193:12\n    at async withPage (file:///workspace/[eval1]:125:70)\n    at async run (file:///workspace/[eval1]:121:7)\n    at async file:///workspace/[eval1]:181:3"},{"name":"native grid select drag and interval exact instants","attempt":1,"status":"PASS"},{"name":"overnight and invalid interval preserves behavior","attempt":1,"status":"PASS"},{"name":"unavailable state unavailable","attempt":1,"status":"PASS"},{"name":"unavailable state busy","attempt":1,"status":"PASS"},{"name":"unavailable state unknown","attempt":1,"status":"PASS"},{"name":"unavailable state servicing","attempt":1,"status":"PASS"},{"name":"stale pending clears old CTA and availability","attempt":1,"status":"PASS"},{"name":"availability 403 hides stale data","attempt":1,"status":"PASS"},{"name":"availability 404 hides stale data","attempt":1,"status":"PASS"},{"name":"actor not ready suppresses availability","attempt":1,"status":"PASS"},{"name":"transient retry zero rooms malformed URL","attempt":1,"status":"PASS"},{"name":"role link contract guest","attempt":1,"status":"PASS"},{"name":"role link contract practitioner","attempt":1,"status":"PASS"},{"name":"role link contract owner","attempt":1,"status":"PASS"},{"name":"role link contract admin","attempt":1,"status":"PASS"},{"name":"reveal restores day focus and clear retains query","attempt":1,"status":"PASS"},{"name":"locked recovery outside inert controls mocked only","attempt":1,"status":"PASS"},{"name":"eleven production stories desktop mobile interactions","attempt":1,"status":"PASS"}],"errors":[],"unexpected":[],"requests":[{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=15"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=45"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=90"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=1440"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations","query":"?locationId=22222222-2222-4222-8222-222222222222&offset=0&limit=20"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners","query":"?limit=20&offset=0"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60&offset=10&limit=10"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60&offset=20&limit=10"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-09T21%3A00%3A00.000Z&end=2026-11-10T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-11T21%3A00%3A00.000Z&end=2026-11-12T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-15T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-10-25T21%3A00%3A00.000Z&end=2026-12-06T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=90"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=30"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=45"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=120"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-15T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-15T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-15T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations","query":"?locationId=22222222-2222-4222-8222-222222222222&offset=0&limit=20"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners","query":"?limit=20&offset=0"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations","query":"?locationId=22222222-2222-4222-8222-222222222222&offset=0&limit=20"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners","query":"?limit=20&offset=0"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-10-25T21%3A00%3A00.000Z&end=2026-12-06T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-29T21%3A00%3A00.000Z&end=2027-01-03T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"POST","path":"/api/v1/booking-quotes","query":""},{"method":"POST","path":"/api/v1/booking-confirmations","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""}],"limitations":["Fully mocked UI only; no real backend writes, price correctness, concurrency or idempotency verified.","Shared calendar/navigation/booking UI belong to other B08 owners; K10a only changes its feature UI."]}

## Browser attempt 2 — only failed case

Attempt1 passed21/22 groups; errors0 and unexpectedAPI0. The month→day assertion read no grid immediately after URL transition; readiness text alone belonged to prior view. Await actual grid and target row before asserting. Product source unchanged; passed groups skipped automatically. Exact final inline script follows.

```js
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report = 'memory/verification/0063-K10a-availability-shell.md';
const previous = [...(await readFile(report,'utf8')).matchAll(/^K10A_RESULT (.+)$/gm)].map(m=>JSON.parse(m[1]));
const results=[], errors=[], requests=[], unexpected=[], servers=[];
let browser, base, storybase;
const rid='11111111-1111-4111-8111-111111111111', lid='22222222-2222-4222-8222-222222222222';
const aid='33333333-3333-4333-8333-333333333333', hid='44444444-4444-4444-8444-444444444444';
const zone='Europe/Moscow', date='2026-11-09', start='2026-11-09T09:00:00.000Z', end='2026-11-09T10:00:00.000Z';
const roompath='/public/rooms/'+rid, locationpath='/public/locations/'+lid;
const contacts={phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null};
const terms=C.RentalTermsResponse.parse({tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:15,maximumDurationMinutes:1440,bookingHorizonDays:30,defaultServicingMinutes:30});
const room=C.PublicPageResponse.parse({resource:'rooms',id:rid,locationId:lid,name:'Комната для практики',description:'Демонстрационные данные приёмки.',equipment:[],schedule:{weekly:[{weekday:1,intervals:[{startMinute:0,endMinute:1440}]}],exceptions:[]},rentalTerms:terms});
const location=C.PublicPageResponse.parse({resource:'locations',id:lid,holdingId:hid,name:'Локация на Садовой',description:null,city:{providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:zone},address:'Садовая улица, 12',point:{longitude:37.6,latitude:55.7},mapUrl:null,contacts});
const failure=C.ApiError.parse({error:{code:'FIXTURE_ERROR',message:'Ошибка проверки в демонстрационном ответе'}});
const accounts=Object.fromEntries(['owner','admin','practitioner'].map(type=>[type,C.AccountResponse.parse({id:aid,type,status:'active',email:'fixture@example.test'})]));
const list=C.LocationSearchResponse.parse({items:[],total:0});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
const quote=C.BookingQuoteResult.parse({outcome:'available',roomId:rid,start,end,timezone:zone,roomName:room.name,locationName:location.name,quote:{priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:30}});
function available(u,state) {
  const resource=u.pathname.includes('/locations/')?'locations':'rooms';
  const q=(resource==='rooms'?C.PublicRoomAvailabilityQuery:C.PublicLocationAvailabilityQuery).parse(Object.fromEntries(u.searchParams));
  const first=Date.parse(q.start), last=Date.parse(q.end);
  const starts=state.mode==='unknown'?[]:Array.from({length:(last-first)/900000},(_,i)=>({
    start:new Date(first+i*900000).toISOString(),end:new Date(first+i*900000+q.durationMinutes*60000).toISOString(),
    state:state.mode==='servicing'?'busy':state.mode==='zero'?'available':state.mode,
  }));
  return C.PublicAvailabilityResponse.parse({
    resource,id:resource==='rooms'?rid:lid,locationId:lid,locationName:location.name,timezone:zone,
    serverNow:'2026-11-05T00:00:00.000Z',start:new Date(first).toISOString(),end:new Date(last).toISOString(),
    durationMinutes:q.durationMinutes,context:state.role==='practitioner'?'practitioner':'public',
    rooms:state.mode==='zero'?[]:[{id:rid,name:room.name,minimumDurationMinutes:15,maximumDurationMinutes:1440,
      bookingHorizonDays:30,servicingMinutes:30,
      busy:state.mode==='servicing'?[{start:'2026-11-09T10:15:00.000Z',end:'2026-11-09T11:00:00.000Z',title:'Занято'}]:[],
      starts}],
    total:state.mode==='zero'?0:resource==='locations'?21:1,offset:q.offset??0,limit:q.limit??10,
  });
}
function fixtureUrl(resource='rooms',minutes=60) {
  return new URL('http://fixture/api/v1/public/'+resource+'/'+(resource==='rooms'?rid:lid)+'/availability?'+new URLSearchParams({
    start:'2026-11-08T21:00:00.000Z',end:'2026-11-09T21:00:00.000Z',durationMinutes:String(minutes),
    ...(resource==='locations'?{offset:'0',limit:'10'}:{}),
  }));
}
for(const resource of ['rooms','locations'])for(const role of ['guest','owner','admin','practitioner'])
for(const mode of ['available','unavailable','busy','unknown','servicing','zero'])for(const minutes of [15,45,60,90,120,1440])
  available(fixtureUrl(resource,minutes),{role,mode});
console.log('PRE_FLIGHT schemas PASS all fixture variants');
async function serve(dir) {
  const root=resolve(dir),server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://local');
      if(url.pathname.startsWith('/api/')){unexpected.push('static server API '+url.pathname);res.writeHead(500);res.end();return}
      let path=resolve(root,'.'+url.pathname);
      if(!path.startsWith(root+'/'))path=root+'/index.html';
      let body;try{body=await readFile(path)}catch{path=root+'/index.html';body=await readFile(path)}
      res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream');
      res.end(body);
    }catch(e){errors.push('server '+e.message);res.writeHead(500);res.end()}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);
  return 'http://127.0.0.1:'+server.address().port;
}
async function setup(options={}) {
  const state={role:'guest',mode:'available',availabilityStatus:200,delay:0,sessionStatus:200,...options};
  const context=await browser.newContext({viewport:{width:options.width??1440,height:options.width===390?844:1000},timezoneId:'America/Los_Angeles'});
  const p=await context.newPage();p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
  await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),method=req.method();
    const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    try {
      if(u.origin!==base)throw Error('External request '+u.href);
      if(!u.pathname.startsWith('/api/')){await route.continue();return}
      requests.push({method,path:u.pathname,query:u.search});
      if(!u.pathname.startsWith('/api/v1/'))throw Error('Unexpected API version '+u.href);
      if(u.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){
        await json(state.sessionStatus!==200||state.role==='guest'?failure:accounts[state.role],state.sessionStatus!==200?state.sessionStatus:state.role==='guest'?401:200);return;
      }
      if(u.pathname==='/api/v1/booking-quotes'&&method==='POST'){
        C.BookingQuoteRequest.parse(req.postDataJSON());await json(quote);return;
      }
      if(u.pathname==='/api/v1/booking-confirmations'&&method==='POST'){
        C.BookingConfirmationRequest.parse(req.postDataJSON());await new Promise(r=>setTimeout(r,400));await json(failure,503);return;
      }
      if(method!=='GET')throw Error('Unexpected mutation '+method+' '+u.href);
      if(u.pathname==='/api/v1/public/rooms/'+rid){await json(room);return}
      if(u.pathname==='/api/v1/public/locations/'+lid){await json(location);return}
      if(u.pathname==='/api/v1/public/locations'){await json(list);return}
      if(u.pathname==='/api/v1/public/locations/'+lid+'/practitioners'){await json(links);return}
      if(u.pathname==='/api/v1/public/rooms/'+rid+'/availability'||u.pathname==='/api/v1/public/locations/'+lid+'/availability'){
        const response=available(u,state),status=state.availabilityStatus;
        if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
        await json(status===200?response:failure,status);return;
      }
      throw Error('Unexpected API '+u.href);
    }catch(e){unexpected.push(e.message);await route.abort().catch(()=>{})}
  });
  return {p,context,state};
}
const calendar=p=>p.getByRole('region',{name:'Календарь доступности',exact:true});
const panel=p=>p.getByRole('region',{name:'Выбранный интервал',exact:true});
const cta=p=>panel(p).getByRole('link');
function query(fields={}){return new URLSearchParams({date,view:'day',...fields}).toString()}
function selected(fields={}){return query({roomId:rid,start,end,...fields})}
async function ready(p){await calendar(p).getByText('Проверка завершена; результат указан в сетке.',{exact:true}).waitFor()}
async function open(p,fields={},resource='rooms',selection=false){
  await p.goto(base+(resource==='rooms'?roompath:locationpath)+'?'+(selection?selected(fields):query(fields)));await ready(p);
}
async function run(name,fn) {
  if(previous.some(r=>r.name===name&&r.status==='PASS')){console.log('SKIP passed '+name);return}
  const attempt=previous.filter(r=>r.name===name).length+1;
  if(attempt>3)throw Error('Three-attempt limit '+name);
  const result={name,attempt,status:'PASS'};
  try{await fn();console.log('PASS '+name)}
  catch(e){result.status='FAIL';result.error=String(e.stack);console.log('FAIL '+name+' '+e.message)}
  finally{results.push(result);await appendFile(report,'\nK10A_RESULT '+JSON.stringify(result)+'\n')}
}
async function withPage(options,fn){const f=await setup(options);try{await fn(f)}finally{await f.context.close()}}
try {
  base=await serve('apps/web/dist');storybase=await serve('apps/web/dist/storybook');browser=await chromium.launch();
  await run('desktop mobile timezone screenshot',()=>withPage({},async({p})=>{
    await open(p,{},'rooms',true);await cta(p).waitFor();
    assert.equal(await p.getByLabel('Начало интервала',{exact:true}).inputValue(),'2026-11-09T12:00');
    assert.equal(await p.getByLabel('Конец интервала',{exact:true}).inputValue(),'2026-11-09T13:00');
    await calendar(p).getByText('Часовой пояс: '+zone,{exact:true}).waitFor();
    assert.equal(await p.locator('main').getByText(/₽/).count(),0);
    const input=p.getByLabel('Длительность, минут',{exact:true});
    assert.match(await input.getAttribute('class'),/input/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.setViewportSize({width:390,height:844});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.getByRole('button',{name:'Очистить выбор',exact:true}).focus();
    assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Очистить выбор');
    await p.setViewportSize({width:1440,height:1000});
    await mkdir('.cache/plan0063',{recursive:true});
    await calendar(p).screenshot({path:'.cache/plan0063/K10a-availability-shell.png'});
  }));
  await run('duration valid invalid blur Enter URL',()=>withPage({},async({p})=>{
    await open(p,{},'rooms',true);
    const field=p.getByLabel('Длительность, минут',{exact:true});
    for(const value of ['15','45','90','1440']){
      await field.fill(value);await field.press(value==='45'?'Tab':'Enter');
      await p.waitForURL(u=>u.searchParams.get('durationMinutes')===value&&!u.searchParams.has('start'));
      await ready(p);assert.equal(await field.inputValue(),value);assert.equal(await panel(p).count(),0);
    }
    const saved=p.url();
    for(const value of ['','0','16','1441']){
      await field.fill(value);await field.press('Enter');
      await calendar(p).getByText('Введите от 15 до 1440 минут с шагом 15.',{exact:true}).waitFor();
      assert.equal(p.url(),saved);
      assert.equal(await field.getAttribute('aria-invalid'),'true');
      const description=await field.getAttribute('aria-describedby');
      assert.ok(description&&!description.includes(' '));
      assert.equal(await p.locator('[id="'+description+'"]').count(),1);
      await field.press('Tab');assert.equal(p.url(),saved);
    }
    assert.equal(requests.filter(r=>r.method==='POST').length,0);
  }));
  await run('location date offset pagination query contract',()=>withPage({},async({p})=>{
    await open(p,{offset:'10'},'locations');
    const nav=calendar(p).getByRole('navigation',{name:'Комнаты календаря'});
    await nav.getByRole('button',{name:'Следующие комнаты',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('offset')==='20');await ready(p);
    await p.getByRole('button',{name:'Следующий день',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-10'&&u.searchParams.get('offset')==='0');await ready(p);
    await p.getByRole('button',{name:'Предыдущий день',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('date')===date);await ready(p);
    await p.getByLabel('Дата',{exact:true}).fill('2026-11-12');
    await p.waitForURL(u=>u.searchParams.get('date')==='2026-11-12'&&u.searchParams.get('offset')==='0');await ready(p);
    const before=p.url();await p.getByLabel('Дата',{exact:true}).fill('');assert.equal(p.url(),before);
    const req=requests.filter(r=>r.path.endsWith('/locations/'+lid+'/availability')).at(-1);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(req.query)),{start:'2026-11-11T21:00:00.000Z',end:'2026-11-12T21:00:00.000Z',durationMinutes:'60',offset:'0',limit:'10'});
  }));
  await run('room default week day month original query',()=>withPage({},async({p})=>{
    await p.goto(base+roompath+'?date='+date);await ready(p);
    assert.equal(await p.locator('button[data-row="48"]').count(),7);
    let req=requests.filter(r=>r.path.endsWith('/rooms/'+rid+'/availability')).at(-1);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(req.query)),{start:'2026-11-08T21:00:00.000Z',end:'2026-11-15T21:00:00.000Z',durationMinutes:'60'});
    await p.getByRole('button',{name:'День',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('view')==='day');await p.getByRole('grid').waitFor();await ready(p);
    await p.locator('button[data-row="48"]').waitFor();
    assert.equal(await p.locator('button[data-row="48"]').count(),1);
    await p.getByRole('button',{name:'Месяц',exact:true}).click();
    await p.getByLabel('Выберите день месяца',{exact:true}).waitFor();
    assert.equal(await p.getByLabel('Выберите день месяца',{exact:true}).getByRole('button').count(),42);
    await p.getByLabel('Выберите день месяца',{exact:true}).getByRole('button').nth(15).click();
    await p.waitForURL(u=>u.searchParams.get('view')==='day');await p.getByRole('grid').waitFor();await ready(p);
    await p.locator('button[data-row="48"]').waitFor();
    assert.equal(await p.locator('button[data-row="48"]').count(),1);
  }));
  await run('native grid select drag and interval exact instants',()=>withPage({},async({p})=>{
    await open(p);const first=p.locator('button[data-row="48"][data-column="0"]');
    await first.click();await cta(p).waitFor();
    assert.equal(new URL(p.url()).searchParams.get('start'),start);
    assert.equal(new URL(p.url()).searchParams.get('end'),end);
    await p.getByLabel('Конец интервала',{exact:true}).fill('2026-11-09T13:30');
    await p.waitForURL(u=>u.searchParams.get('end')==='2026-11-09T10:30:00.000Z'&&u.searchParams.get('durationMinutes')==='90');await ready(p);await cta(p).waitFor();
    await p.getByRole('button',{name:'Очистить выбор',exact:true}).click();
    await first.scrollIntoViewIfNeeded();const last=p.locator('button[data-row="51"][data-column="0"]');
    await last.scrollIntoViewIfNeeded();const a=await first.boundingBox(),b=await last.boundingBox();assert.ok(a&&b);
    await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();
    await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8});await p.mouse.up();
    await p.waitForURL(u=>u.searchParams.get('start')===start&&u.searchParams.get('end')===end&&u.searchParams.get('durationMinutes')==='60');await ready(p);
  }));
  await run('overnight and invalid interval preserves behavior',()=>withPage({},async({p})=>{
    await open(p,{start:'2026-11-09T20:00:00.000Z',end:'2026-11-09T22:00:00.000Z'},'rooms',true);
    assert.equal(await p.getByLabel('Начало интервала',{exact:true}).inputValue(),'2026-11-09T23:00');
    assert.equal(await p.getByLabel('Конец интервала',{exact:true}).inputValue(),'2026-11-10T01:00');
    await p.getByLabel('Конец интервала',{exact:true}).fill('2026-11-10T01:15');
    await p.waitForURL(u=>u.searchParams.get('end')==='2026-11-09T22:15:00.000Z'&&u.searchParams.get('durationMinutes')==='135');
    for(const value of ['2026-11-09T12:00','2026-11-09T12:01','2026-11-10T12:15']){
      await open(p,{},'rooms',true);
      await p.getByLabel('Конец интервала',{exact:true}).fill(value);
      await panel(p).getByText('Выберите положительный интервал до 24 часов с шагом 15 минут.',{exact:true}).waitFor();
      assert.equal(await cta(p).count(),0);
      assert.equal(new URL(p.url()).searchParams.has('start'),false);
    }
    await open(p,{},'rooms',true);const before=p.url();
    await p.getByLabel('Конец интервала',{exact:true}).fill('');assert.equal(p.url(),before);
  }));
  for(const mode of ['unavailable','busy','unknown','servicing'])await run('unavailable state '+mode,()=>withPage({mode},async({p})=>{
    await open(p,{},'rooms',true);assert.equal(await cta(p).count(),0);
    await panel(p).getByText(mode==='unknown'?'Доступность неизвестна':mode==='unavailable'?'Недоступно':'Занято',{exact:true}).waitFor();
    await panel(p).getByText('Минимум 15 мин · максимум 1440 мин · горизонт 30 дней',{exact:true}).waitFor();
    if(mode==='servicing')assert.ok(await p.locator('button[data-occupied="true"]').count()>0);
    assert.equal(await p.locator('main').getByText(/₽/).count(),0);
  }));
  await run('stale pending clears old CTA and availability',()=>withPage({},async({p,state})=>{
    await open(p,{},'rooms',true);await cta(p).waitFor();state.delay=1200;
    await p.getByRole('button',{name:'Неделя',exact:true}).click();
    await calendar(p).getByText('Проверяем доступность…',{exact:true}).waitFor();
    assert.equal(await cta(p).count(),0);
    assert.equal(await p.locator('button[data-state="available"]').count(),0);
    await ready(p);await cta(p).waitFor();
  }));
  for(const status of [403,404])await run('availability '+status+' hides stale data',()=>withPage({},async({p,state})=>{
    await open(p,{},'rooms',true);await cta(p).waitFor();state.availabilityStatus=status;
    await p.getByRole('button',{name:'Неделя',exact:true}).click();
    await calendar(p).getByText('Не удалось проверить доступность.',{exact:false}).waitFor();
    assert.equal(await cta(p).count(),0);assert.equal(await p.getByRole('grid').count(),0);
  }));
  await run('actor not ready suppresses availability',()=>withPage({sessionStatus:503},async({p})=>{
    const before=requests.filter(r=>r.path.endsWith('/availability')).length;
    await p.goto(base+roompath+'?'+selected());
    await calendar(p).getByText('Проверяем доступность…',{exact:true}).waitFor();
    assert.equal(await cta(p).count(),0);assert.equal(await p.getByRole('grid').count(),0);
    assert.equal(requests.filter(r=>r.path.endsWith('/availability')).length,before);
  }));
  await run('transient retry zero rooms malformed URL',()=>withPage({availabilityStatus:503},async({p,state})=>{
    await p.goto(base+locationpath+'?'+query());
    await calendar(p).getByText('Не удалось проверить доступность.',{exact:false}).waitFor();
    state.availabilityStatus=200;await calendar(p).getByRole('button',{name:'Повторить',exact:true}).click();await ready(p);await p.getByRole('grid').waitFor();
    state.mode='zero';await p.reload();await ready(p);
    await calendar(p).getByRole('heading',{name:'В этой локации пока нет доступных для публикации комнат.',exact:true}).waitFor();
    assert.equal(await p.getByRole('grid').count(),0);
    state.mode='available';await open(p,{roomId:'bad',start:'bad',end:'bad'});
    await calendar(p).getByText('Некорректный интервал в ссылке. Выберите время заново.',{exact:true}).waitFor();
    assert.equal(await panel(p).count(),0);
  }));
  for(const role of ['guest','practitioner','owner','admin'])await run('role link contract '+role,()=>withPage({role},async({p})=>{
    const returnTo='/public/locations?cityId=moscow&offset=20';
    await open(p,{returnTo},'rooms',true);await panel(p).waitFor();
    if(role==='owner'||role==='admin'){assert.equal(await cta(p).count(),0);return}
    await cta(p).waitFor();const href=new URL(await cta(p).getAttribute('href'),base);
    const target=role==='guest'?new URL(href.searchParams.get('returnTo'),base):href;
    assert.equal(href.pathname,role==='guest'?'/login':'/rooms/'+rid+'/book');
    assert.equal(target.searchParams.get('roomId'),rid);assert.equal(target.searchParams.get('start'),start);assert.equal(target.searchParams.get('end'),end);
    assert.equal(target.searchParams.get('returnTo'),returnTo);
    if(role==='practitioner')assert.equal(target.searchParams.get('timezone'),zone);
    else {assert.equal(target.pathname,roompath);assert.equal(target.searchParams.get('date'),date)}
  }));
  await run('reveal restores day focus and clear retains query',()=>withPage({},async({p})=>{
    await open(p,{tracking:'keep'},'rooms',true);
    await p.getByRole('button',{name:'Месяц',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('view')==='month');
    await p.getByLabel('Дата',{exact:true}).fill('2026-12-09');
    await p.waitForURL(u=>u.searchParams.get('date')==='2026-12-09');await ready(p);
    await p.getByRole('button',{name:'Показать выбранное время',exact:true}).click();
    await p.waitForURL(u=>u.searchParams.get('date')===date&&u.searchParams.get('view')==='day');await ready(p);
    await p.waitForFunction(({rid,start})=>document.activeElement?.dataset.room===rid&&document.activeElement?.dataset.instant===start,{rid,start});
    const before=new URL(p.url()).searchParams;
    await p.getByRole('button',{name:'Очистить выбор',exact:true}).click();
    await p.waitForURL(u=>!u.searchParams.has('start')&&!u.searchParams.has('end')&&!u.searchParams.has('roomId'));
    const after=new URL(p.url()).searchParams;
    for(const [key,value] of before)if(!['roomId','start','end'].includes(key))assert.equal(after.get(key),value);
  }));
  await run('locked recovery outside inert controls mocked only',()=>withPage({role:'practitioner'},async({p})=>{
    await open(p,{},'rooms',true);
    await p.getByRole('button',{name:'Рассчитать стоимость',exact:true}).click();
    await p.getByRole('button',{name:/Подтвердить за/}).click();
    await p.getByRole('button',{name:'Повторить подтверждение',exact:true}).waitFor();
    assert.equal(await calendar(p).locator('[inert]').count(),1);
    const recovery=p.getByRole('button',{name:'Повторить подтверждение',exact:true});
    assert.equal(await recovery.evaluate(el=>Boolean(el.closest('[inert]'))),false);
    assert.equal(await recovery.isEnabled(),true);await recovery.focus();
    assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Повторить подтверждение');
    assert.equal(await p.getByLabel('Длительность, минут',{exact:true}).evaluate(el=>Boolean(el.closest('[inert]'))),true);
  }));
  await run('eleven production stories desktop mobile interactions',async()=>{
    const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
    const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/AvailabilityShell');
    assert.equal(entries.length,11);
    const context=await browser.newContext({timezoneId:'America/Los_Angeles'}),p=await context.newPage();p.setDefaultTimeout(8000);
    p.on('pageerror',e=>errors.push('story '+e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push('story resource '+r.status()+' '+r.url())});
    await context.route('**/api/**',route=>{unexpected.push('story API '+route.request().url());return route.abort()});
    try{
      for(const width of [1440,390])for(const entry of entries){
        await p.setViewportSize({width,height:width===390?844:1000});
        await p.goto(storybase+'/iframe.html?id='+entry.id+'&viewMode=story');
        const root=p.locator('#storybook-root');await root.getByLabel('Длительность, минут',{exact:true}).waitFor();
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        if(entry.id.endsWith('--invalid-duration')){
          const field=root.getByLabel('Длительность, минут',{exact:true});const before=await root.getByLabel('URL состояния',{exact:true}).textContent();
          await field.fill('16');await field.press('Tab');await root.getByText('Введите от 15 до 1440 минут с шагом 15.',{exact:true}).waitFor();
          assert.equal(await root.getByLabel('URL состояния',{exact:true}).textContent(),before);
          await field.fill('45');await field.press('Enter');
          await root.getByLabel('URL состояния',{exact:true}).filter({hasText:'durationMinutes=45'}).waitFor();
        }
        if(entry.id.endsWith('--guest')){
          await root.getByRole('button',{name:'Очистить выбор',exact:true}).click();
          await root.getByRole('heading',{name:'Выберите интервал',exact:true}).waitFor();
        }
      }
    }finally{await context.close()}
  });
} catch(e) {
  errors.push(String(e.stack));console.log('FATAL '+e.message);
} finally {
  if(browser)await browser.close();
  for(const server of servers)await new Promise(r=>server.close(r));
  const summary={results,errors,unexpected,requests,limitations:['Fully mocked UI only; no real backend writes, price correctness, concurrency or idempotency verified.','Shared calendar/navigation/booking UI belong to other B08 owners; K10a only changes its feature UI.']};
  await appendFile(report,'\nK10A_RUN '+JSON.stringify(summary)+'\n');
  console.log(JSON.stringify({results:results.map(({name,status,attempt})=>({name,status,attempt})),errors,unexpected,requestCount:requests.length}));
  if(errors.length||unexpected.length||results.some(r=>r.status==='FAIL'))process.exitCode=1;
}

```

K10A_RESULT {"name":"room default week day month original query","attempt":2,"status":"PASS"}

K10A_RUN {"results":[{"name":"room default week day month original query","attempt":2,"status":"PASS"}],"errors":[],"unexpected":[],"requests":[{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111","query":""},{"method":"GET","path":"/api/v1/auth/sessions/current","query":""},{"method":"GET","path":"/api/v1/public/locations/22222222-2222-4222-8222-222222222222","query":""},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-15T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-08T21%3A00%3A00.000Z&end=2026-11-09T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-10-25T21%3A00%3A00.000Z&end=2026-12-06T21%3A00%3A00.000Z&durationMinutes=60"},{"method":"GET","path":"/api/v1/public/rooms/11111111-1111-4111-8111-111111111111/availability","query":"?start=2026-11-09T21%3A00%3A00.000Z&end=2026-11-10T21%3A00%3A00.000Z&durationMinutes=60"}],"limitations":["Fully mocked UI only; no real backend writes, price correctness, concurrency or idempotency verified.","Shared calendar/navigation/booking UI belong to other B08 owners; K10a only changes its feature UI."]}

## Final verification

- Common gates (coordinator B08): make -C prog check attempt2 PASS; make -C prog sh / pnpm --filter @app/web run build PASS; pnpm --filter @app/web run storybook:build PASS. These shared gates were not duplicated by K10a.
- Browser aggregate:22/22 groups PASS;21 first attempt, room view transition second attempt. First race failure remains in ledger. Eleven actual production stories rendered at1440x1000 and390x844; invalid duration and clear interactions PASS. No JS/resource errors, no unexpected API requests. All174 recorded API requests fulfilled by mocks; no proxy/backend writes.
- PNG: .cache/plan0063/K10a-availability-shell.png; SHA256 805015b821e5d6ae6d561fd36bb68dbd1978982d3958d0f57b926827908f9d25. Viewed via SSH base64 image output without creating a file on the CLI host. Selected panel, fields, CTA/focus, controls and grid visible; no clipping/overlap observed. Mobile no-overflow verified in browser.
- Inline Node SHA verification: frozen B08 source 563/563 unchanged. Manifest digest 3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa.
- Protected baseline model/API/calendar selection/time/context/page adapters unchanged. Other authorized B08 owners changed only the expected protected UI files below; frozen common manifest verifies their accepted revisions.

```json
[
  {
    "path": "apps/web/src/shared/calendar/CalendarNavigation.tsx",
    "before": "f41980b57717b7e41e7de7b5adb1176021fd72064de629ded52d5b8779edd64d",
    "after": "4144eec5bd83e7cc052c7744b84c9b2bc52aba13e06ea3c186ddd3650864abd1"
  },
  {
    "path": "apps/web/src/features/booking/ui/PublicBooking.tsx",
    "before": "dae7590c89869e245643eebe0a77538062bab2d887bcdaf1950ec2bd85c70d6a",
    "after": "5f7fd251302c56906cef0ed9298e46ece3cf7294057ac1c644453f1f61d64e70"
  },
  {
    "path": "apps/web/src/features/booking/ui/InlineBooking.tsx",
    "before": "da133a6090142081f7632cff30a6023f768216fd0de176b8b258375348c88b60",
    "after": "33679d3607850072d56d6a570046884b1e3837623b6450bcecb4c756fec8cd92"
  }
]
```

## Limits and handoff

K10a is done for its bounded availability-shell scope. The shared grid, CalendarNavigation and booking panel were not migrated by K10a; on this joint frozen revision their appearance comes from K10b/c/f/d. This report does not declare all K10 complete. Servicing/unavailable states are schema-valid server-answer fixtures, not verification of backend calculation. Price changes, server concurrency and retry-idempotency remain outside this mocked UI evidence. The locked recovery test generated only intercepted quote/confirmation requests, never real writes. Native date widget locale follows browser locale; values and displayed interval remain Europe/Moscow while browser timezone is America/Los_Angeles.

Memory: only this verification report. Parent plan/status/graph remain coordinator-owned.
Noticed, not fixed: no product defect established; browser readiness race corrected only in inline acceptance script.
Questions: none.
