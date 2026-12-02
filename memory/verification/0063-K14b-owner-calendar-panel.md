# K14b — Owner calendar panel

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. Direct SSH; Make/Docker execution.

Source stage only. Shared gate/browser pending. Scoped sources initially clean; existing K14a changes preserved. K11b source currently coordinated and may change until B09 freeze; its changes must be distinguished from immutable models/API/contracts.

## Protected baseline SHA256

```text
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
570d51117a7b45f45291a3460bb2feb79fe61a6c4c92355055520eed386e600b  apps/web/src/features/booking/ui/BookingDetails.tsx
0931b8fe457d0c7ed188475514dacd4a4f5156a408db70853dea3bbbf18a7d1e  apps/web/src/features/manage-bookings/api/bookings.ts
6db7fe84bf0ba0a306a59fd3d904cf86a4818d93121c595cb629f8137c1e06d7  apps/web/src/features/manage-bookings/api/servicing.ts
c4f7760d187bd87a6efcc8afaa087f08f9b2f7dd2a796cbe523f551cc3e8c7f9  apps/web/src/features/manage-bookings/model/booking-state.ts
d21e936ea4944e6b129e227c74a11b33bb16543e7caa341c8a83ffed6f6788ca  apps/web/src/features/manage-bookings/model/use-booking-clock.ts
e2d9b5611f1b47af2acd978946029f518902f7e1690801e5b26637f8424b7dce  apps/web/src/features/manage-bookings/model/use-bookings.ts
c1a1d6fd4fc6c703ddad4ea8939ed8f3eaeba5e09a116410ae25e43b59810c2b  apps/web/src/features/manage-bookings/model/use-servicing.ts
7667e9e0f978e7eade81d94a209830c317516ac730a935fd83dc4b1b9dd9962f  apps/web/src/features/manage-bookings/ui/CancelBooking.tsx
9a7a28ff1f5d91e2f8563e38fcd7c994ce7d7accbd108e438d207994c2e1778c  apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx
64f468fcabb5bce0a316683e1d682ac61203b64a7d1cd516fde3e9e3b59cd3e9  apps/web/src/features/owner-calendar/api/owner-calendar.ts
eabdacd494513d25beddcb956faf6b5a7dce115d9082145ef903059277202379  apps/web/src/features/owner-calendar/model/use-block-form.ts
846d0620e76dfcb15fd18e81e0bb1fb06169c4f31c4167295d9dc8d06c533848  apps/web/src/features/owner-calendar/model/use-calendar-actions.ts
edbc991e5be116292581b40af0a4e26d0ac41ce3fb1fcae54d25523814f83eab  apps/web/src/features/owner-calendar/model/use-owner-calendar.ts
3de6e49ea8026f1076ae36fb7d3df7acbf3a006bb96142e947c6e45568e93daf  apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css
d8d2f0301d98570df0fc1aafb6169a027b0874a557dad112fdc266c88f32dca2  apps/web/src/features/owner-calendar/ui/OwnerCalendarBody.tsx
85959e472243a423bf5050f7538787ec668ffdd563a63855bebad443dd6391d8  apps/web/src/features/owner-calendar/ui/OwnerCalendarControls.tsx
0e890ea9033a1f157b78a4739893517a89e9774bb9e4e2bb81228e567cbcc8e9  apps/web/src/features/owner-calendar/ui/OwnerCalendarEvents.tsx
6b9a726eb25a6b8d4dec3e12ba6c90a9b040c6bc29e500c64d08d3fd26659eec  apps/web/src/features/owner-calendar/ui/OwnerCalendarGrid.tsx
bec728b8a668c7672a96ee0c0c4da2ee76fd4ef7b053db4c0b20e5f7d38fa9ed  apps/web/src/shared/calendar/AvailabilityGrid.module.css
f3b914acf947ba9ac013cea3cc122ecb7945c33e24195eb74cdb59f8ebcb2f29  apps/web/src/shared/calendar/AvailabilityGrid.stories.js
4c2d430b7f4f8d044ccec03e5806a7387495cbcddc2bae7a87681e85b8d6260a  apps/web/src/shared/calendar/AvailabilityGrid.tsx
f9ce1fbd44b2f8176267cd74e2e72757a3e61a43ee0360d7a21ce2e89d56270b  apps/web/src/shared/calendar/AvailabilityMonth.tsx
63f407d8e248179e2208e904a551933eb3172379afb7a8adbb842b8a5974c5d3  apps/web/src/shared/calendar/AvailabilityTimeline.tsx
0e406cce2f855c9d6fa2ea2567d70c249da82a6c7e35474790bb250145c5789c  apps/web/src/shared/calendar/Calendar.module.css
e4faaf78c663d19fa53c9b03681c2c79768a041ea49f201f7c7f6b497a8f7d8c  apps/web/src/shared/calendar/CalendarGrid.tsx
2ac98045a24a1a14787f10e78a5545f7e3c275fa4adb710e41fcb2e4f1549490  apps/web/src/shared/calendar/CalendarNavigation.module.css
75bb4dac92d366f96dab671cc9667ecdd52bc0ba5fb2d29cc00ae587b80d2d13  apps/web/src/shared/calendar/CalendarNavigation.stories.js
4144eec5bd83e7cc052c7744b84c9b2bc52aba13e06ea3c186ddd3650864abd1  apps/web/src/shared/calendar/CalendarNavigation.tsx
4943927e92fc573848751e49fe3e1265559e1a6b21ea8a3b2c07224a3863d123  apps/web/src/shared/calendar/availability-selection.spec.ts
bc6821f37aebc3033e1777c9771e99d15a218285a96c8c812e7855ccc0067ee5  apps/web/src/shared/calendar/availability-selection.ts
ce221af44fcf46c163c0af9402ca78530a36bb18228bb659a34e1fd667771316  apps/web/src/shared/calendar/calendar-time.ts
bfbfba6d68a697a80804006a19090d5852b5572e8c8ba24e47128a2ac187877b  apps/web/src/shared/calendar/index.ts
d4462aa1574b8c4c667492a299b4161b1570d02dbd51a45c1a081961ff2b290b  apps/web/src/shared/calendar/use-availability-selection.ts
2731f4f91d8355077397cfaa5f4b0e2adb9b678ae430d2330343aa4d96c7e8cd  apps/web/src/shared/calendar/use-calendar-selection.ts
5901178ec35d791d4c89a50b113d89edf62e79a8689a60a2f697d35513a5ba7d  apps/web/src/shared/query-invalidation/index.ts
1c547522870839763e81ff009daa4b9fd8692ae0c29aa7ede4da60f29ead502f  apps/web/src/shared/query-invalidation/invalidate-availability.ts
bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e  packages/contracts/src/manual-blocks.ts
ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202  packages/contracts/src/owner-calendar.ts
```

## Source stage

Eight source files migrated; the ninth scoped path is this report, screenshot pending. Native required room select retained per coordinator clarification. Panel marker and focus hook/keys unchanged; model/API/contracts/time calculations unchanged. Four new stories: ActiveBlock, BookingDetails, ServicingDetails, LongContent; eleven original exports preserved. Form and detail callbacks expose their actual result.

Prettier first run: stories quoting syntax error; corrected within the same file; second targeted formatting PASS. Scoped git diff --check PASS. New text files whitespace/final-newline PASS through make -C prog sh. No standalone check/build/browser run. Protected sources comparison: all match baseline.

## Browser script (prepared, not yet executed)

```js

import assert from 'node:assert/strict';
import { readFile, appendFile, readdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report = 'memory/verification/0063-K14b-owner-calendar-panel.md';
const results = { run: 1, cases: [], errors: [], unexpected: [], requests: [], expectedHTTP: [], realWrites: 0 };
const rid='10000000-0000-4000-8000-000000000001', rid2='20000000-0000-4000-8000-000000000001';
const bid='10000000-0000-4000-8000-000000000002', bookingId='10000000-0000-4000-8000-000000000003';
const lid='10000000-0000-4000-8000-000000000004', aid='10000000-0000-4000-8000-000000000005';
const now='2026-11-03T05:00:00.000Z';
const block={id:'block:example',roomId:rid,kind:'block',title:'Ручная блокировка',start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',blockId:bid,bookingId:null,comment:'Подготовка комнаты'};
const booking={...block,id:'booking:example',kind:'booking',title:'Бронь мастера',start:'2026-11-03T08:00:00.000Z',end:'2026-11-03T09:00:00.000Z',blockId:null,bookingId,comment:null};
const service={...booking,id:'servicing:example',kind:'servicing',title:'Обслуживание через полночь',start:'2026-11-03T20:45:00.000Z',end:'2026-11-03T21:15:00.000Z'};
const other={...block,id:'block:other',roomId:rid2,blockId:rid2,title:'Другая блокировка',comment:'Соседний блок',start:'2026-11-03T06:15:00.000Z',end:'2026-11-03T07:15:00.000Z'};
const data={locationId:lid,locationName:'Проверка панели',timezone:'Europe/Moscow',rooms:[{id:rid,title:'Комната 1'},{id:rid2,title:'Комната 2'}],events:[block,booking,service,other]};
const longData={...data,rooms:data.rooms.map(r=>({...r,title:r.title+' Длинное название'.repeat(20)})),events:[{...block,title:'Длинное название комнаты и ручной блокировки '.repeat(10),comment:'Ж'.repeat(2000)},booking,service,other]};
const account=role=>({id:aid,type:role,email:'owner@example.test',status:'active'});
const apiError=message=>({error:{code:'FIXTURE',message}});
const response=(event,removedAt=null)=>({id:event.blockId,roomId:event.roomId,start:event.start,end:event.end,comment:event.comment,createdAt:'2026-11-01T00:00:00.000Z',updatedAt:now,removedAt});
const calendarVariants=[data,longData,{...data,rooms:[data.rooms[0]],events:[block,booking,service]},{...data,timezone:'America/New_York'},{...data,events:[{...block,start:'2026-11-03T04:00:00.000Z',end:now}]}];
for(const v of calendarVariants)C.OwnerCalendarResponse.parse(v);
for(const role of ['owner','admin','practitioner'])C.AccountResponse.parse(account(role));
for(const e of [block,other,longData.events[0]]){C.ManualBlockResponse.parse(response(e));C.ManualBlockResponse.parse(response(e,now));}
C.ManualBlockResponse.parse({...response(block),comment:'Новый комментарий'});
C.ManualBlockResponse.parse({...response(block),start:'2026-11-03T05:15:00.000Z',end:'2026-11-03T06:15:00.000Z',comment:'Создание'});
for(const status of [401,403,409])C.ApiError.parse(apiError('Ошибка '+status));
C.OwnerCalendarEvent.parse({...block,title:'Длинное название комнаты и ручной блокировки '.repeat(10),comment:'Комментарий '.repeat(166)+'12345678'});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(40);}throw new Error('Observable state timeout');}
async function test(name,fn){try{await fn();results.cases.push({name,status:'PASS'});}catch(error){results.cases.push({name,status:'FAIL',error:String(error.stack)});}}
let browser,server,base;
const contexts=[];
const root=resolve('apps/web/dist');
const files=new Set();
async function scan(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,entry.name);if(entry.isDirectory())await scan(p);else files.add(p);}}
await scan(root);
async function open(options={}){
 const config={role:'owner',data:structuredClone(data),status:200,mutationStatus:200,delay:0,...options};
 const counts={gets:0,mutations:[]};
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
 contexts.push(context);
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();
  try{
   if(u.origin!==base){results.unexpected.push(req.url());return route.abort();}
   if(u.pathname.startsWith('/api/')){
    results.requests.push(method+' '+u.pathname);
    const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    if(method==='GET'&&u.pathname==='/api/v1/auth/sessions/current')return config.role==='guest'?send(apiError('Ошибка 401'),401):send(C.AccountResponse.parse(account(config.role)));
    if(method==='GET'&&u.pathname==='/api/v1/locations/'+lid+'/calendar'){
     counts.gets++;if(config.status!==200)return send(apiError('Ошибка '+config.status),config.status);
     return send(C.OwnerCalendarResponse.parse(config.data));
    }
    const path='/api/v1/rooms/';
    if(u.pathname.startsWith(path)&&u.pathname.includes('/manual-blocks')&&['POST','PATCH','DELETE'].includes(method)){
     const parts=u.pathname.split('/'),roomId=parts[4],blockId=parts[6];
     assert.ok([rid,rid2].includes(roomId));
     assert.equal(parts[5],'manual-blocks');assert.equal(parts.length,method==='POST'?6:7);
     const payload=method==='DELETE'?null:req.postDataJSON();
     if(method==='POST')C.CreateManualBlockRequest.parse(payload);
     if(method==='PATCH')C.UpdateManualBlockRequest.parse(payload);
     counts.mutations.push({method,path:u.pathname,body:payload});
     await pause(config.delay);
     if(config.mutationStatus!==200)return send(apiError('Ошибка '+config.mutationStatus),config.mutationStatus);
     if(method==='POST'){
      const created={...block,...payload,roomId,id:'block:created',blockId:'30000000-0000-4000-8000-000000000001'};
      config.data.events.push(created);
      return send(C.ManualBlockResponse.parse(response(created)));
     }
     const event=config.data.events.find(e=>e.blockId===blockId&&e.roomId===roomId);
     assert.ok(event,'correct block');
     if(method==='PATCH')event.comment=payload.comment;
     if(method==='DELETE')config.data.events=config.data.events.filter(e=>e!==event);
     return send(C.ManualBlockResponse.parse(response(event,method==='DELETE'?now:null)));
    }
    results.unexpected.push(method+' '+u.pathname);return route.abort();
   }
   const file=resolve(root,'.'+u.pathname);
   if(files.has(file)||u.pathname==='/locations/'+lid+'/calendar'||u.pathname==='/login'||u.pathname==='/'){
    return route.continue();
   }
   results.unexpected.push(method+' '+u.pathname);await route.abort();
  }catch(error){results.unexpected.push(String(error.stack));await route.abort();}
 });
 const page=await context.newPage();
 page.setDefaultTimeout(5000);
 page.on('pageerror',error=>results.errors.push(String(error)));
 page.on('response',res=>{if(res.status()>=400){if(res.url().includes('/api/'))results.expectedHTTP.push(res.status());else results.errors.push(res.status()+' '+res.url());}});
 page.on('requestfailed',req=>{if(!req.failure()?.errorText.includes('ERR_ABORTED'))results.errors.push(req.url()+' '+req.failure()?.errorText);});
 await page.clock.install({time:new Date(options.time??now)});
 await page.clock.pauseAt(new Date(options.time??now));
 return {page,context,config,counts};
}
async function routePage(options={}){
 const state=await open(options);
 await state.page.goto(base+'/locations/'+lid+'/calendar');
 if(!['guest','practitioner'].includes(state.config.role)&&state.config.status===200)await state.page.getByRole('button',{name:'Создать блокировку',exact:true}).waitFor();
 return state;
}
const panel=page=>page.getByRole('region',{name:'Действия календаря',exact:true});
const closeButton=page=>panel(page).getByRole('button',{name:'Закрыть',exact:true});
const fields=page=>({start:panel(page).locator('input[type="datetime-local"]').nth(0),end:panel(page).locator('input[type="datetime-local"]').nth(1),room:panel(page).locator('select'),comment:panel(page).locator('textarea')});
async function create(page){await page.getByRole('button',{name:'Создать блокировку',exact:true}).click();await panel(page).waitFor();}
async function selectBlock(page,title='Ручная блокировка'){await page.locator('.rbc-event').filter({hasText:title}).first().click();await panel(page).waitFor();}
async function layout(page){
 assert.equal(await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0,'page overflow');
 assert.equal(await page.locator('main').count()<=1,true);
}
try{
 server=createServer(async(req,res)=>{
  try{
   const pathname=new URL(req.url,'http://static').pathname;
   let file=resolve(root,'.'+pathname);
   if(!files.has(file)){if(pathname==='/locations/'+lid+'/calendar'||pathname==='/login'||pathname==='/')file=resolve(root,'index.html');else {res.writeHead(404);return res.end();}}
   const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
   res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});res.end(await readFile(file));
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise(r=>server.listen(0,'0.0.0.0',r));base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const exports=['day','week','month','empty','create','pending','error','finished','navigation','workspace','pending-panel','active-block','booking-details','servicing-details','long-content'];
 for(const slug of exports)assert.ok(index.entries['takeroom-ownercalendar--'+slug],slug);
 for(const width of [1440,390])for(const slug of exports){
  await test('story-'+slug+'-'+width,async()=>{
   const {page,context}=await open();
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(base+'/storybook/iframe.html?id=takeroom-ownercalendar--'+slug+'&viewMode=story');
   const root=page.locator('#storybook-root');await until(async()=>await root.locator('*').count()>0);
   await layout(page);
   if(['create','pending','error'].includes(slug)){
    assert.equal(await root.locator('select').getAttribute('required'),'');
    assert.equal(await root.locator('input[type="datetime-local"]').count(),2);
    assert.equal(await root.locator('textarea').getAttribute('maxlength'),'2000');
    if(slug==='pending')assert.equal(await root.locator('textarea').isDisabled(),true);
    if(slug==='error')assert.match(await root.getByRole('alert').innerText(),/Блокировка уже завершена/);
   }
   if(slug==='pending-panel'){
    await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);assert.equal(await closeButton(page).isDisabled(),true);
   }
   if(slug==='finished')assert.equal(await root.getByRole('button',{name:'Удалить блокировку',exact:true}).count(),0);
   if(slug==='active-block'){
    await root.getByRole('textbox',{name:'Новый комментарий',exact:true}).fill('Новый комментарий');
    await root.getByRole('button',{name:'Сохранить комментарий',exact:true}).click();
    assert.match(await root.locator('output').innerText(),/Новый комментарий/);
    await root.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
    await root.getByRole('button',{name:'Не удалять',exact:true}).click();
    assert.equal(await root.getByRole('group',{name:'Подтверждение удаления'}).count(),0);
    await root.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
    await root.getByRole('button',{name:'Подтвердить удаление',exact:true}).click();
    assert.match(await root.locator('output').innerText(),/"kind":"remove"/);
   }
   if(['booking-details','servicing-details'].includes(slug)){
    assert.equal(await root.getByRole('link',{name:'Открыть бронь и обслуживание'}).getAttribute('href'),'/bookings/'+bookingId);
    if(slug==='servicing-details')assert.match(await root.innerText(),/03.11.2026 23:45.*04.11.2026 00:15/s);
   }
   await context.close();
  });
 }
 await test('default-create-validation-pending-409-retry',async()=>{
  const {page,context,config,counts}=await routePage({delay:600,mutationStatus:409});
  await create(page);const f=fields(page);
  assert.equal(await f.start.inputValue(),'2026-11-03T08:15');
  assert.equal(await f.end.inputValue(),'2026-11-03T09:15');
  assert.equal(await f.room.inputValue(),'');
  assert.equal(await panel(page).evaluate(e=>e===document.activeElement),true);
  const save=panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true});
  await save.click();assert.equal(counts.mutations.length,0);
  await f.room.selectOption(rid);await save.click();assert.equal(counts.mutations.length,0);
  await f.comment.fill('  Создание  ');
  await f.start.fill('');await save.click();assert.equal(counts.mutations.length,0);
  await f.start.fill('2026-11-03T08:15');
  await f.end.fill('2026-11-03T09:15');
  const before=counts.gets;
  await save.click();await until(()=>counts.mutations.length===1);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);
  for(const el of [f.room,f.start,f.end,f.comment,closeButton(page)])assert.equal(await el.isDisabled(),true);
  await panel(page).getByRole('alert').waitFor();
  assert.match(await panel(page).getByRole('alert').innerText(),/Ошибка 409/);
  assert.equal(await f.comment.inputValue(),'  Создание  ');
  await until(()=>counts.gets>before);
  assert.deepEqual(counts.mutations[0],{method:'POST',path:'/api/v1/rooms/'+rid+'/manual-blocks',body:{start:'2026-11-03T05:15:00.000Z',end:'2026-11-03T06:15:00.000Z',comment:'Создание'}});
  config.mutationStatus=200;await save.click();await until(async()=>await panel(page).count()===0);
  assert.equal(counts.mutations.length,2);
  assert.equal(await page.getByRole('button',{name:'Создать блокировку',exact:true}).evaluate(e=>e===document.activeElement),true);
  assert.deepEqual(config.data.events.slice(0,4),data.events);
  await context.close();
 });
 await test('403-draft-retry-single-room-and-close',async()=>{
  const {page,context,config,counts}=await routePage({data:structuredClone(calendarVariants[2]),mutationStatus:403});
  await create(page);const f=fields(page);assert.equal(await f.room.inputValue(),rid);
  await f.comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/Ошибка 403/);
  assert.equal(await f.comment.inputValue(),'Создание');assert.equal(counts.mutations.length,1);
  await closeButton(page).click();assert.equal(await panel(page).count(),0);
  await create(page);assert.equal(await fields(page).comment.inputValue(),'');assert.equal(await panel(page).getByRole('alert').count(),0);
  config.mutationStatus=200;
  await fields(page).comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await until(async()=>await panel(page).count()===0);await context.close();
 });
 await test('selected-room-and-slot-15min',async()=>{
  const {page,context,counts}=await routePage();
  const roomFilter=page.getByRole('combobox').first();
  await roomFilter.click();await page.getByRole('option',{name:'Комната 2',exact:true}).click();
  await create(page);assert.equal(await fields(page).room.inputValue(),rid2);await closeButton(page).click();
  const slot=page.locator('.rbc-day-slot .rbc-timeslot-group').nth(10).locator('.rbc-time-slot').nth(0);
  await slot.scrollIntoViewIfNeeded();await slot.click();await panel(page).waitFor();
  const f=fields(page);assert.equal(await f.room.inputValue(),rid2);
  const start=await f.start.inputValue(),end=await f.end.inputValue();
  assert.equal(Date.parse(end+'Z')-Date.parse(start+'Z'),900000);
  await f.comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await until(async()=>await panel(page).count()===0);
  assert.equal(counts.mutations.length,1);assert.equal(counts.mutations[0].path,'/api/v1/rooms/'+rid2+'/manual-blocks');
  assert.equal(Date.parse(counts.mutations[0].body.start),Date.parse(start+'Z')-10800000);
  assert.equal(Date.parse(counts.mutations[0].body.end),Date.parse(end+'Z')-10800000);
  await context.close();
 });
 await test('invalid-wall-time-and-step',async()=>{
  const {page,context,counts}=await routePage({data:structuredClone(calendarVariants[3])});
  await create(page);const f=fields(page);await f.room.selectOption(rid);await f.comment.fill('Создание');
  await f.start.fill('2027-03-14T02:15');await f.end.fill('2027-03-14T04:15');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/местное время не существует/);assert.equal(counts.mutations.length,0);
  await f.start.fill('2027-03-14T03:17');
  const step=await f.start.evaluate(e=>({step:e.step,stepMismatch:e.validity.stepMismatch,value:e.value,attribute:e.getAttribute('value')}));
  assert.equal(step.step,'900');
  results.cases.push({name:'controlled-step-base-observation',status:'OBSERVED',...step});
  // Native step base is recorded without changing DOM validation attributes.
  await context.close();
 });
 await test('patch-delete-pending-error-refetch-neighbors',async()=>{
  const {page,context,config,counts}=await routePage({delay:600,mutationStatus:409});
  await selectBlock(page);const comments=panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true});
  await comments.fill('  Новый комментарий  ');
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await until(()=>counts.mutations.length===1);
  assert.equal(await comments.isDisabled(),true);
  for(const name of ['Сохранить комментарий','Удалить блокировку','Закрыть'])assert.equal(await panel(page).getByRole('button',{name,exact:true}).isDisabled(),true);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);
  await panel(page).getByRole('alert').waitFor();
  assert.equal(await comments.inputValue(),'  Новый комментарий  ');
  assert.deepEqual(counts.mutations[0],{method:'PATCH',path:'/api/v1/rooms/'+rid+'/manual-blocks/'+bid,body:{comment:'Новый комментарий'}});
  config.mutationStatus=200;
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await until(async()=>await panel(page).count()===0);
  await selectBlock(page);assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Новый комментарий');
  await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).click();
  await panel(page).getByRole('button',{name:'Не удалять',exact:true}).click();assert.equal(counts.mutations.length,2);
  await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).click();config.mutationStatus=403;
  await panel(page).getByRole('button',{name:'Подтвердить удаление',exact:true}).click();await until(()=>counts.mutations.length===3);
  for(const name of ['Не удалять','Подтвердить удаление','Закрыть'])assert.equal(await panel(page).getByRole('button',{name,exact:true}).isDisabled(),true);
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/Ошибка 403/);
  assert.equal(config.data.events.length,4);
  config.mutationStatus=200;
  await panel(page).getByRole('button',{name:'Подтвердить удаление',exact:true}).click();await until(async()=>await panel(page).count()===0);
  assert.deepEqual(counts.mutations.at(-1),{method:'DELETE',path:'/api/v1/rooms/'+rid+'/manual-blocks/'+bid,body:null});
  assert.deepEqual(config.data.events,data.events.slice(1));await context.close();
 });
 await test('future-inprogress-exact-end-readonly',async()=>{
  const {page,context,counts}=await routePage({time:'2026-11-03T05:59:59.000Z'});
  await selectBlock(page);
  assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.fastForward(1000);assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.fastForward(3599000);assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.fastForward(1000);await until(async()=>await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count()===0);
  assert.match(await panel(page).innerText(),/только для чтения/);
  await page.clock.fastForward(1000);assert.equal(await panel(page).locator('textarea').count(),0);assert.equal(counts.mutations.length,0);
  await context.close();
 });
 await test('selection-refetch-reset-navigation-and-focus',async()=>{
  const {page,context,config,counts}=await routePage({mutationStatus:409});
  await selectBlock(page);await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).fill('Черновик');
  config.data.events[0].title='Обновлённая блокировка';
  const getCount=counts.gets;await page.clock.fastForward(30000);await until(()=>counts.gets>getCount);
  await until(async()=>(await panel(page).innerText()).includes('Обновлённая блокировка'));
  assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Черновик');
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await panel(page).getByRole('alert').waitFor();
  await selectBlock(page,'Другая блокировка');assert.equal(await panel(page).getByRole('alert').count(),0);
  assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Соседний блок');
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),0);
  await create(page);await fields(page).comment.fill('Черновик');
  await page.getByRole('button',{name:'Сегодня',exact:true}).click();assert.equal(await panel(page).count(),0);
  await create(page);assert.equal(await fields(page).comment.inputValue(),'');
  await page.keyboard.press('Tab');assert.equal(await fields(page).room.evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),0);
  await context.close();
 });
 for(const width of [1440,390])await test('long-panel-layout-typography-'+width,async()=>{
  const {page,context}=await routePage({data:structuredClone(longData)});
  await page.setViewportSize({width,height:width===390?844:1000});
  await selectBlock(page,'Длинное название комнаты');
  const p=panel(page);await layout(page);
  assert.equal(await p.locator('textarea').inputValue(),'Ж'.repeat(2000));
  const styles=await p.evaluate(e=>{
   const title=e.querySelector('h2'),primary=[...e.querySelectorAll('button')].find(x=>x.textContent==='Сохранить комментарий'),danger=[...e.querySelectorAll('button')].find(x=>x.textContent==='Удалить блокировку');
   return {font:getComputedStyle(title).fontFamily,size:getComputedStyle(title).fontSize,primary:getComputedStyle(primary).backgroundColor,danger:getComputedStyle(danger).color,scroll:e.scrollHeight>e.clientHeight,overflow:getComputedStyle(e).overflow};
  });
  assert.equal(styles.size,'22px');assert.match(styles.font,/Segoe UI/);assert.equal(styles.primary,'rgb(49, 85, 207)');assert.equal(styles.danger,'rgb(179, 67, 64)');
  if(width===1440){assert.equal(styles.scroll,true);assert.equal(styles.overflow,'auto');}
  results.cases.push({name:'computed-'+width,status:'OBSERVED',...styles});
  await p.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
  await layout(page);await closeButton(page).click();
  await create(page);await layout(page);
  assert.equal(await fields(page).room.getAttribute('required'),'');
  if(width===390)await page.screenshot({path:'.cache/plan0063/K14b-owner-calendar-panel.png',fullPage:true});
  await context.close();
 });
 for(const role of ['owner','admin','practitioner','guest'])await test('permission-'+role,async()=>{
  const {page,context,counts}=await routePage({role});
  if(['owner','admin'].includes(role)){await create(page);assert.equal(await panel(page).count(),1);}
  else if(role==='guest')await until(()=>page.url().includes('/login'));
  else {await until(async()=>(await page.locator('body').innerText()).includes('доступ'));assert.equal(counts.gets,0);}
  await context.close();
 });
 await test('calendar-403-no-internal-data',async()=>{
  const {page,context,counts}=await routePage({status:403});
  await until(()=>counts.gets>=1);await pause(150);await page.clock.fastForward(2000);
  await page.getByRole('alert').waitFor();assert.equal(await page.getByText('Подготовка комнаты',{exact:true}).count(),0);
  assert.equal(await panel(page).count(),0);await context.close();
 });
}finally{
 for(const context of contexts)await context.close().catch(()=>{});
 if(browser)await browser.close();
 if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 1 results\n\n'+JSON.stringify(results,null,2)+'\n');
 console.log(JSON.stringify(results,null,2));
}
if(results.cases.some(c=>c.status==='FAIL')||results.errors.length||results.unexpected.length)process.exitCode=1;

```

Source gate history: B09 check1 types PASS, lint failed on ManualBlockActions void shorthand; this callback corrected with braces, scoped formatting/diff check PASS. Awaiting coordinator check2/build results. Query defaults reviewed: retry1, staleTime30000, refetchOnWindowFocus false; owner calendar interval30000 unchanged.

## Browser run 1 results

{
  "run": 1,
  "cases": [
    {
      "name": "story-day-1440",
      "status": "PASS"
    },
    {
      "name": "story-week-1440",
      "status": "PASS"
    },
    {
      "name": "story-month-1440",
      "status": "PASS"
    },
    {
      "name": "story-empty-1440",
      "status": "PASS"
    },
    {
      "name": "story-create-1440",
      "status": "PASS"
    },
    {
      "name": "story-pending-1440",
      "status": "PASS"
    },
    {
      "name": "story-error-1440",
      "status": "PASS"
    },
    {
      "name": "story-finished-1440",
      "status": "PASS"
    },
    {
      "name": "story-navigation-1440",
      "status": "PASS"
    },
    {
      "name": "story-workspace-1440",
      "status": "PASS"
    },
    {
      "name": "story-pending-panel-1440",
      "status": "PASS"
    },
    {
      "name": "story-active-block-1440",
      "status": "PASS"
    },
    {
      "name": "story-booking-details-1440",
      "status": "PASS"
    },
    {
      "name": "story-servicing-details-1440",
      "status": "PASS"
    },
    {
      "name": "story-long-content-1440",
      "status": "PASS"
    },
    {
      "name": "story-day-390",
      "status": "PASS"
    },
    {
      "name": "story-week-390",
      "status": "PASS"
    },
    {
      "name": "story-month-390",
      "status": "PASS"
    },
    {
      "name": "story-empty-390",
      "status": "PASS"
    },
    {
      "name": "story-create-390",
      "status": "PASS"
    },
    {
      "name": "story-pending-390",
      "status": "PASS"
    },
    {
      "name": "story-error-390",
      "status": "PASS"
    },
    {
      "name": "story-finished-390",
      "status": "PASS"
    },
    {
      "name": "story-navigation-390",
      "status": "PASS"
    },
    {
      "name": "story-workspace-390",
      "status": "PASS"
    },
    {
      "name": "story-pending-panel-390",
      "status": "PASS"
    },
    {
      "name": "story-active-block-390",
      "status": "PASS"
    },
    {
      "name": "story-booking-details-390",
      "status": "PASS"
    },
    {
      "name": "story-servicing-details-390",
      "status": "PASS"
    },
    {
      "name": "story-long-content-390",
      "status": "PASS"
    },
    {
      "name": "default-create-validation-pending-409-retry",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:165:38\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:164:2"
    },
    {
      "name": "403-draft-retry-single-room-and-close",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:194:38\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:193:2"
    },
    {
      "name": "selected-room-and-slot-15min",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:208:31\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:207:2"
    },
    {
      "name": "invalid-wall-time-and-step",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:226:31\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:225:2"
    },
    {
      "name": "patch-delete-pending-error-refetch-neighbors",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:239:38\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:238:2"
    },
    {
      "name": "future-inprogress-exact-end-readonly",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:265:31\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:264:2"
    },
    {
      "name": "selection-refetch-reset-navigation-and-focus",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:276:38\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:275:2"
    },
    {
      "name": "long-panel-layout-typography-1440",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:294:24\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:293:32"
    },
    {
      "name": "long-panel-layout-typography-390",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:294:24\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:293:32"
    },
    {
      "name": "permission-owner",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:314:31\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:313:61"
    },
    {
      "name": "permission-admin",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 5000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Создать блокировку', exact: true }) to be visible\n\n    at routePage (<inline-script>:101:162)\n    at async <inline-script>:314:31\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:313:61"
    },
    {
      "name": "permission-practitioner",
      "status": "FAIL",
      "error": "Error: Observable state timeout\n    at until (<inline-script>:33:93)\n    at async <inline-script>:317:9\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:313:61"
    },
    {
      "name": "permission-guest",
      "status": "FAIL",
      "error": "Error: Observable state timeout\n    at until (<inline-script>:33:93)\n    at async <inline-script>:316:26\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:313:61"
    },
    {
      "name": "calendar-403-no-internal-data",
      "status": "FAIL",
      "error": "Error: Observable state timeout\n    at until (<inline-script>:33:93)\n    at async <inline-script>:322:3\n    at async test (<inline-script>:34:34)\n    at async <inline-script>:320:2"
    }
  ],
  "errors": [],
  "unexpected": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current"
  ],
  "expectedHTTP": [
    401
  ],
  "realWrites": 0
}

## Run 1 diagnosis

30 story cases PASS. Route cases failed before calendar mount: pauseAt prevented asynchronous query notification timers. No calendar request or mutation occurred. Timer harness corrected to fixed Date with running timers; all successful story cases excluded from run 2. Large inline data URL stack locations replaced by <inline-script>; error messages and line numbers preserved.

## Browser script run 2

```js

import assert from 'node:assert/strict';
import { readFile, appendFile, readdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report = 'memory/verification/0063-K14b-owner-calendar-panel.md';
const results = { run: 2, cases: [], errors: [], unexpected: [], requests: [], expectedHTTP: [], realWrites: 0 };
const rid='10000000-0000-4000-8000-000000000001', rid2='20000000-0000-4000-8000-000000000001';
const bid='10000000-0000-4000-8000-000000000002', bookingId='10000000-0000-4000-8000-000000000003';
const lid='10000000-0000-4000-8000-000000000004', aid='10000000-0000-4000-8000-000000000005';
const now='2026-11-03T05:00:00.000Z';
const block={id:'block:example',roomId:rid,kind:'block',title:'Ручная блокировка',start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',blockId:bid,bookingId:null,comment:'Подготовка комнаты'};
const booking={...block,id:'booking:example',kind:'booking',title:'Бронь мастера',start:'2026-11-03T08:00:00.000Z',end:'2026-11-03T09:00:00.000Z',blockId:null,bookingId,comment:null};
const service={...booking,id:'servicing:example',kind:'servicing',title:'Обслуживание через полночь',start:'2026-11-03T20:45:00.000Z',end:'2026-11-03T21:15:00.000Z'};
const other={...block,id:'block:other',roomId:rid2,blockId:rid2,title:'Другая блокировка',comment:'Соседний блок',start:'2026-11-03T06:15:00.000Z',end:'2026-11-03T07:15:00.000Z'};
const data={locationId:lid,locationName:'Проверка панели',timezone:'Europe/Moscow',rooms:[{id:rid,title:'Комната 1'},{id:rid2,title:'Комната 2'}],events:[block,booking,service,other]};
const longData={...data,rooms:data.rooms.map(r=>({...r,title:r.title+' Длинное название'.repeat(20)})),events:[{...block,title:'Длинное название комнаты и ручной блокировки '.repeat(10),comment:'Ж'.repeat(2000)},booking,service,other]};
const account=role=>({id:aid,type:role,email:'owner@example.test',status:'active'});
const apiError=message=>({error:{code:'FIXTURE',message}});
const response=(event,removedAt=null)=>({id:event.blockId,roomId:event.roomId,start:event.start,end:event.end,comment:event.comment,createdAt:'2026-11-01T00:00:00.000Z',updatedAt:now,removedAt});
const calendarVariants=[data,longData,{...data,rooms:[data.rooms[0]],events:[block,booking,service]},{...data,timezone:'America/New_York'},{...data,events:[{...block,start:'2026-11-03T04:00:00.000Z',end:now}]}];
for(const v of calendarVariants)C.OwnerCalendarResponse.parse(v);
for(const role of ['owner','admin','practitioner'])C.AccountResponse.parse(account(role));
for(const e of [block,other,longData.events[0]]){C.ManualBlockResponse.parse(response(e));C.ManualBlockResponse.parse(response(e,now));}
C.ManualBlockResponse.parse({...response(block),comment:'Новый комментарий'});
C.ManualBlockResponse.parse({...response(block),start:'2026-11-03T05:15:00.000Z',end:'2026-11-03T06:15:00.000Z',comment:'Создание'});
for(const status of [401,403,409])C.ApiError.parse(apiError('Ошибка '+status));
C.OwnerCalendarEvent.parse({...block,title:'Длинное название комнаты и ручной блокировки '.repeat(10),comment:'Комментарий '.repeat(166)+'12345678'});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(40);}throw new Error('Observable state timeout');}
async function test(name,fn){if(name.startsWith('story-'))return;try{await fn();results.cases.push({name,status:'PASS'});}catch(error){results.cases.push({name,status:'FAIL',error:String(error.stack).replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,'<inline-script>')});}}
let browser,server,base;
const contexts=[];
const root=resolve('apps/web/dist');
const files=new Set();
async function scan(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,entry.name);if(entry.isDirectory())await scan(p);else files.add(p);}}
await scan(root);
async function open(options={}){
 const config={role:'owner',data:structuredClone(data),status:200,mutationStatus:200,delay:0,...options};
 const counts={gets:0,mutations:[]};
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
 contexts.push(context);
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();
  try{
   if(u.origin!==base){results.unexpected.push(req.url());return route.abort();}
   if(u.pathname.startsWith('/api/')){
    results.requests.push(method+' '+u.pathname);
    const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    if(method==='GET'&&u.pathname==='/api/v1/auth/sessions/current')return config.role==='guest'?send(apiError('Ошибка 401'),401):send(C.AccountResponse.parse(account(config.role)));
    if(method==='GET'&&u.pathname==='/api/v1/locations/'+lid+'/calendar'){
     counts.gets++;if(config.status!==200)return send(apiError('Ошибка '+config.status),config.status);
     return send(C.OwnerCalendarResponse.parse(config.data));
    }
    const path='/api/v1/rooms/';
    if(u.pathname.startsWith(path)&&u.pathname.includes('/manual-blocks')&&['POST','PATCH','DELETE'].includes(method)){
     const parts=u.pathname.split('/'),roomId=parts[4],blockId=parts[6];
     assert.ok([rid,rid2].includes(roomId));
     assert.equal(parts[5],'manual-blocks');assert.equal(parts.length,method==='POST'?6:7);
     const payload=method==='DELETE'?null:req.postDataJSON();
     if(method==='POST')C.CreateManualBlockRequest.parse(payload);
     if(method==='PATCH')C.UpdateManualBlockRequest.parse(payload);
     counts.mutations.push({method,path:u.pathname,body:payload});
     await pause(config.delay);
     if(config.mutationStatus!==200)return send(apiError('Ошибка '+config.mutationStatus),config.mutationStatus);
     if(method==='POST'){
      const created={...block,...payload,roomId,id:'block:created',blockId:'30000000-0000-4000-8000-000000000001'};
      config.data.events.push(created);
      return send(C.ManualBlockResponse.parse(response(created)));
     }
     const event=config.data.events.find(e=>e.blockId===blockId&&e.roomId===roomId);
     assert.ok(event,'correct block');
     if(method==='PATCH')event.comment=payload.comment;
     if(method==='DELETE')config.data.events=config.data.events.filter(e=>e!==event);
     return send(C.ManualBlockResponse.parse(response(event,method==='DELETE'?now:null)));
    }
    results.unexpected.push(method+' '+u.pathname);return route.abort();
   }
   const file=resolve(root,'.'+u.pathname);
   if(files.has(file)||u.pathname==='/locations/'+lid+'/calendar'||u.pathname==='/login'||u.pathname==='/'){
    return route.continue();
   }
   results.unexpected.push(method+' '+u.pathname);await route.abort();
  }catch(error){results.unexpected.push(String(error.stack).replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,'<inline-script>'));await route.abort();}
 });
 const page=await context.newPage();
 page.setDefaultTimeout(5000);
 page.on('pageerror',error=>results.errors.push(String(error)));
 page.on('response',res=>{if(res.status()>=400){if(res.url().includes('/api/'))results.expectedHTTP.push(res.status());else results.errors.push(res.status()+' '+res.url());}});
 page.on('requestfailed',req=>{if(!req.failure()?.errorText.includes('ERR_ABORTED'))results.errors.push(req.url()+' '+req.failure()?.errorText);});
 await page.clock.install({time:new Date(options.time??now)});
 await page.clock.setFixedTime(new Date(options.time??now));
 return {page,context,config,counts};
}
async function routePage(options={}){
 const state=await open(options);
 await state.page.goto(base+'/locations/'+lid+'/calendar');
 if(!['guest','practitioner'].includes(state.config.role)&&state.config.status===200)await state.page.getByRole('button',{name:'Создать блокировку',exact:true}).waitFor();
 return state;
}
const panel=page=>page.getByRole('region',{name:'Действия календаря',exact:true});
const closeButton=page=>panel(page).getByRole('button',{name:'Закрыть',exact:true});
const fields=page=>({start:panel(page).locator('input[type="datetime-local"]').nth(0),end:panel(page).locator('input[type="datetime-local"]').nth(1),room:panel(page).locator('select'),comment:panel(page).locator('textarea')});
async function create(page){await page.getByRole('button',{name:'Создать блокировку',exact:true}).click();await panel(page).waitFor();}
async function selectBlock(page,title='Ручная блокировка'){await page.locator('.rbc-event').filter({hasText:title}).first().click();await panel(page).waitFor();}
async function layout(page){
 assert.equal(await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0,'page overflow');
 assert.equal(await page.locator('main').count()<=1,true);
}
try{
 server=createServer(async(req,res)=>{
  try{
   const pathname=new URL(req.url,'http://static').pathname;
   let file=resolve(root,'.'+pathname);
   if(!files.has(file)){if(pathname==='/locations/'+lid+'/calendar'||pathname==='/login'||pathname==='/')file=resolve(root,'index.html');else {res.writeHead(404);return res.end();}}
   const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
   res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});res.end(await readFile(file));
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise(r=>server.listen(0,'0.0.0.0',r));base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const exports=['day','week','month','empty','create','pending','error','finished','navigation','workspace','pending-panel','active-block','booking-details','servicing-details','long-content'];
 for(const slug of exports)assert.ok(index.entries['takeroom-ownercalendar--'+slug],slug);
 for(const width of [1440,390])for(const slug of exports){
  await test('story-'+slug+'-'+width,async()=>{
   const {page,context}=await open();
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(base+'/storybook/iframe.html?id=takeroom-ownercalendar--'+slug+'&viewMode=story');
   const root=page.locator('#storybook-root');await until(async()=>await root.locator('*').count()>0);
   await layout(page);
   if(['create','pending','error'].includes(slug)){
    assert.equal(await root.locator('select').getAttribute('required'),'');
    assert.equal(await root.locator('input[type="datetime-local"]').count(),2);
    assert.equal(await root.locator('textarea').getAttribute('maxlength'),'2000');
    if(slug==='pending')assert.equal(await root.locator('textarea').isDisabled(),true);
    if(slug==='error')assert.match(await root.getByRole('alert').innerText(),/Блокировка уже завершена/);
   }
   if(slug==='pending-panel'){
    await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);assert.equal(await closeButton(page).isDisabled(),true);
   }
   if(slug==='finished')assert.equal(await root.getByRole('button',{name:'Удалить блокировку',exact:true}).count(),0);
   if(slug==='active-block'){
    await root.getByRole('textbox',{name:'Новый комментарий',exact:true}).fill('Новый комментарий');
    await root.getByRole('button',{name:'Сохранить комментарий',exact:true}).click();
    assert.match(await root.locator('output').innerText(),/Новый комментарий/);
    await root.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
    await root.getByRole('button',{name:'Не удалять',exact:true}).click();
    assert.equal(await root.getByRole('group',{name:'Подтверждение удаления'}).count(),0);
    await root.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
    await root.getByRole('button',{name:'Подтвердить удаление',exact:true}).click();
    assert.match(await root.locator('output').innerText(),/"kind":"remove"/);
   }
   if(['booking-details','servicing-details'].includes(slug)){
    assert.equal(await root.getByRole('link',{name:'Открыть бронь и обслуживание'}).getAttribute('href'),'/bookings/'+bookingId);
    if(slug==='servicing-details')assert.match(await root.innerText(),/03.11.2026 23:45.*04.11.2026 00:15/s);
   }
   await context.close();
  });
 }
 await test('default-create-validation-pending-409-retry',async()=>{
  const {page,context,config,counts}=await routePage({delay:600,mutationStatus:409});
  await create(page);const f=fields(page);
  assert.equal(await f.start.inputValue(),'2026-11-03T08:15');
  assert.equal(await f.end.inputValue(),'2026-11-03T09:15');
  assert.equal(await f.room.inputValue(),'');
  assert.equal(await panel(page).evaluate(e=>e===document.activeElement),true);
  const save=panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true});
  await save.click();assert.equal(counts.mutations.length,0);
  await f.room.selectOption(rid);await save.click();assert.equal(counts.mutations.length,0);
  await f.comment.fill('  Создание  ');
  await f.start.fill('');await save.click();assert.equal(counts.mutations.length,0);
  await f.start.fill('2026-11-03T08:15');
  await f.end.fill('2026-11-03T09:15');
  const before=counts.gets;
  await save.click();await until(()=>counts.mutations.length===1);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);
  for(const el of [f.room,f.start,f.end,f.comment,closeButton(page)])assert.equal(await el.isDisabled(),true);
  await panel(page).getByRole('alert').waitFor();
  assert.match(await panel(page).getByRole('alert').innerText(),/Ошибка 409/);
  assert.equal(await f.comment.inputValue(),'  Создание  ');
  await until(()=>counts.gets>before);
  assert.deepEqual(counts.mutations[0],{method:'POST',path:'/api/v1/rooms/'+rid+'/manual-blocks',body:{start:'2026-11-03T05:15:00.000Z',end:'2026-11-03T06:15:00.000Z',comment:'Создание'}});
  config.mutationStatus=200;await save.click();await until(async()=>await panel(page).count()===0);
  assert.equal(counts.mutations.length,2);
  assert.equal(await page.getByRole('button',{name:'Создать блокировку',exact:true}).evaluate(e=>e===document.activeElement),true);
  assert.deepEqual(config.data.events.slice(0,4),data.events);
  await context.close();
 });
 await test('403-draft-retry-single-room-and-close',async()=>{
  const {page,context,config,counts}=await routePage({data:structuredClone(calendarVariants[2]),mutationStatus:403});
  await create(page);const f=fields(page);assert.equal(await f.room.inputValue(),rid);
  await f.comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/Ошибка 403/);
  assert.equal(await f.comment.inputValue(),'Создание');assert.equal(counts.mutations.length,1);
  await closeButton(page).click();assert.equal(await panel(page).count(),0);
  await create(page);assert.equal(await fields(page).comment.inputValue(),'');assert.equal(await panel(page).getByRole('alert').count(),0);
  config.mutationStatus=200;
  await fields(page).comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await until(async()=>await panel(page).count()===0);await context.close();
 });
 await test('selected-room-and-slot-15min',async()=>{
  const {page,context,counts}=await routePage();
  const roomFilter=page.getByRole('combobox').first();
  await roomFilter.click();await page.getByRole('option',{name:'Комната 2',exact:true}).click();
  await create(page);assert.equal(await fields(page).room.inputValue(),rid2);await closeButton(page).click();
  const slot=page.locator('.rbc-day-slot .rbc-timeslot-group').nth(10).locator('.rbc-time-slot').nth(0);
  await slot.scrollIntoViewIfNeeded();await slot.click();await panel(page).waitFor();
  const f=fields(page);assert.equal(await f.room.inputValue(),rid2);
  const start=await f.start.inputValue(),end=await f.end.inputValue();
  assert.equal(Date.parse(end+'Z')-Date.parse(start+'Z'),900000);
  await f.comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await until(async()=>await panel(page).count()===0);
  assert.equal(counts.mutations.length,1);assert.equal(counts.mutations[0].path,'/api/v1/rooms/'+rid2+'/manual-blocks');
  assert.equal(Date.parse(counts.mutations[0].body.start),Date.parse(start+'Z')-10800000);
  assert.equal(Date.parse(counts.mutations[0].body.end),Date.parse(end+'Z')-10800000);
  await context.close();
 });
 await test('invalid-wall-time-and-step',async()=>{
  const {page,context,counts}=await routePage({data:structuredClone(calendarVariants[3])});
  await create(page);const f=fields(page);await f.room.selectOption(rid);await f.comment.fill('Создание');
  await f.start.fill('2027-03-14T02:15');await f.end.fill('2027-03-14T04:15');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/местное время не существует/);assert.equal(counts.mutations.length,0);
  await f.start.fill('2027-03-14T03:17');
  const step=await f.start.evaluate(e=>({step:e.step,stepMismatch:e.validity.stepMismatch,value:e.value,attribute:e.getAttribute('value')}));
  assert.equal(step.step,'900');
  results.cases.push({name:'controlled-step-base-observation',status:'OBSERVED',...step});
  // Native step base is recorded without changing DOM validation attributes.
  await context.close();
 });
 await test('patch-delete-pending-error-refetch-neighbors',async()=>{
  const {page,context,config,counts}=await routePage({delay:600,mutationStatus:409});
  await selectBlock(page);const comments=panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true});
  await comments.fill('  Новый комментарий  ');
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await until(()=>counts.mutations.length===1);
  assert.equal(await comments.isDisabled(),true);
  for(const name of ['Сохранить комментарий','Удалить блокировку','Закрыть'])assert.equal(await panel(page).getByRole('button',{name,exact:true}).isDisabled(),true);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);
  await panel(page).getByRole('alert').waitFor();
  assert.equal(await comments.inputValue(),'  Новый комментарий  ');
  assert.deepEqual(counts.mutations[0],{method:'PATCH',path:'/api/v1/rooms/'+rid+'/manual-blocks/'+bid,body:{comment:'Новый комментарий'}});
  config.mutationStatus=200;
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await until(async()=>await panel(page).count()===0);
  await selectBlock(page);assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Новый комментарий');
  await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).click();
  await panel(page).getByRole('button',{name:'Не удалять',exact:true}).click();assert.equal(counts.mutations.length,2);
  await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).click();config.mutationStatus=403;
  await panel(page).getByRole('button',{name:'Подтвердить удаление',exact:true}).click();await until(()=>counts.mutations.length===3);
  for(const name of ['Не удалять','Подтвердить удаление','Закрыть'])assert.equal(await panel(page).getByRole('button',{name,exact:true}).isDisabled(),true);
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/Ошибка 403/);
  assert.equal(config.data.events.length,4);
  config.mutationStatus=200;
  await panel(page).getByRole('button',{name:'Подтвердить удаление',exact:true}).click();await until(async()=>await panel(page).count()===0);
  assert.deepEqual(counts.mutations.at(-1),{method:'DELETE',path:'/api/v1/rooms/'+rid+'/manual-blocks/'+bid,body:null});
  assert.deepEqual(config.data.events,data.events.slice(1));await context.close();
 });
 await test('future-inprogress-exact-end-readonly',async()=>{
  const {page,context,counts}=await routePage({time:'2026-11-03T05:59:59.000Z'});
  await selectBlock(page);
  assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.setFixedTime(new Date('2026-11-03T06:00:00.000Z'));await page.clock.fastForward(1000);assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.setFixedTime(new Date('2026-11-03T06:59:59.000Z'));await page.clock.fastForward(1000);assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.setFixedTime(new Date('2026-11-03T07:00:00.000Z'));await page.clock.fastForward(1000);await until(async()=>await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count()===0);
  assert.match(await panel(page).innerText(),/только для чтения/);
  await page.clock.fastForward(1000);assert.equal(await panel(page).locator('textarea').count(),0);assert.equal(counts.mutations.length,0);
  await context.close();
 });
 await test('selection-refetch-reset-navigation-and-focus',async()=>{
  const {page,context,config,counts}=await routePage({mutationStatus:409});
  await selectBlock(page);await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).fill('Черновик');
  config.data.events[0].title='Обновлённая блокировка';
  const getCount=counts.gets;await page.clock.fastForward(30000);await until(()=>counts.gets>getCount);
  await until(async()=>(await panel(page).innerText()).includes('Обновлённая блокировка'));
  assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Черновик');
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await panel(page).getByRole('alert').waitFor();
  await selectBlock(page,'Другая блокировка');assert.equal(await panel(page).getByRole('alert').count(),0);
  assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Соседний блок');
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),0);
  await create(page);await fields(page).comment.fill('Черновик');
  await page.getByRole('button',{name:'Сегодня',exact:true}).click();assert.equal(await panel(page).count(),0);
  await create(page);assert.equal(await fields(page).comment.inputValue(),'');
  await page.keyboard.press('Tab');assert.equal(await fields(page).room.evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),0);
  await context.close();
 });
 for(const width of [1440,390])await test('long-panel-layout-typography-'+width,async()=>{
  const {page,context}=await routePage({data:structuredClone(longData)});
  await page.setViewportSize({width,height:width===390?844:1000});
  await selectBlock(page,'Длинное название комнаты');
  const p=panel(page);await layout(page);
  assert.equal(await p.locator('textarea').inputValue(),'Ж'.repeat(2000));
  const styles=await p.evaluate(e=>{
   const title=e.querySelector('h2'),primary=[...e.querySelectorAll('button')].find(x=>x.textContent==='Сохранить комментарий'),danger=[...e.querySelectorAll('button')].find(x=>x.textContent==='Удалить блокировку');
   return {font:getComputedStyle(title).fontFamily,size:getComputedStyle(title).fontSize,primary:getComputedStyle(primary).backgroundColor,danger:getComputedStyle(danger).color,scroll:e.scrollHeight>e.clientHeight,overflow:getComputedStyle(e).overflow};
  });
  assert.equal(styles.size,'22px');assert.match(styles.font,/Segoe UI/);assert.equal(styles.primary,'rgb(49, 85, 207)');assert.equal(styles.danger,'rgb(179, 67, 64)');
  if(width===1440){assert.equal(styles.scroll,true);assert.equal(styles.overflow,'auto');}
  results.cases.push({name:'computed-'+width,status:'OBSERVED',...styles});
  await p.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
  await layout(page);await closeButton(page).click();
  await create(page);await layout(page);
  assert.equal(await fields(page).room.getAttribute('required'),'');
  if(width===390)await page.screenshot({path:'.cache/plan0063/K14b-owner-calendar-panel.png',fullPage:true});
  await context.close();
 });
 for(const role of ['owner','admin','practitioner','guest'])await test('permission-'+role,async()=>{
  const {page,context,counts}=await routePage({role});
  if(['owner','admin'].includes(role)){await create(page);assert.equal(await panel(page).count(),1);}
  else if(role==='guest')await until(()=>page.url().includes('/login'));
  else {await until(async()=>(await page.locator('body').innerText()).includes('доступ'));assert.equal(counts.gets,0);}
  await context.close();
 });
 await test('calendar-403-no-internal-data',async()=>{
  const {page,context,counts}=await routePage({status:403});
  await until(()=>counts.gets>=1);await pause(150);await page.clock.fastForward(2000);
  await page.getByRole('alert').waitFor();assert.equal(await page.getByText('Подготовка комнаты',{exact:true}).count(),0);
  assert.equal(await panel(page).count(),0);await context.close();
 });
}finally{
 for(const context of contexts)await context.close().catch(()=>{});
 if(browser)await browser.close();
 if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 2 results\n\n'+JSON.stringify(results,null,2)+'\n');
 console.log(JSON.stringify({run:results.run,cases:results.cases,errors:results.errors,unexpected:results.unexpected,requests:results.requests.length},null,2));
}
if(results.cases.some(c=>c.status==='FAIL')||results.errors.length||results.unexpected.length)process.exitCode=1;

```

## Browser run 2 results

{
  "run": 2,
  "cases": [
    {
      "name": "default-create-validation-pending-409-retry",
      "status": "PASS"
    },
    {
      "name": "403-draft-retry-single-room-and-close",
      "status": "PASS"
    },
    {
      "name": "selected-room-and-slot-15min",
      "status": "FAIL",
      "error": "locator.click: Timeout 5000ms exceeded.\nCall log:\n  - waiting for locator('.rbc-day-slot .rbc-timeslot-group').nth(10).locator('.rbc-time-slot').first()\n    - locator resolved to <div class=\"rbc-time-slot\"></div>\n  - attempting click action\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-event-content\">Другая блокировка · Комната 2</div> from <div class=\"rbc-events-container\">…</div> subtree intercepts pointer events\n    - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-event-content\">Другая блокировка · Комната 2</div> from <div class=\"rbc-events-container\">…</div> subtree intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    9 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-event-content\">Другая блокировка · Комната 2</div> from <div class=\"rbc-events-container\">…</div> subtree intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n    - element is visible, enabled and stable\n    - scrolling into view if needed\n    - done scrolling\n\n    at <inline-script>:213:50\n    at async test (<inline-script>:34:70)\n    at async <inline-script>:207:2"
    },
    {
      "name": "controlled-step-base-observation",
      "status": "OBSERVED",
      "step": "900",
      "stepMismatch": false,
      "value": "2027-03-14T03:17",
      "attribute": "2027-03-14T03:17"
    },
    {
      "name": "invalid-wall-time-and-step",
      "status": "PASS"
    },
    {
      "name": "patch-delete-pending-error-refetch-neighbors",
      "status": "PASS"
    },
    {
      "name": "future-inprogress-exact-end-readonly",
      "status": "PASS"
    },
    {
      "name": "selection-refetch-reset-navigation-and-focus",
      "status": "PASS"
    },
    {
      "name": "computed-1440",
      "status": "OBSERVED",
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "22px",
      "primary": "rgb(49, 85, 207)",
      "danger": "rgb(179, 67, 64)",
      "scroll": true,
      "overflow": "auto"
    },
    {
      "name": "long-panel-layout-typography-1440",
      "status": "PASS"
    },
    {
      "name": "computed-390",
      "status": "OBSERVED",
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "22px",
      "primary": "rgb(49, 85, 207)",
      "danger": "rgb(179, 67, 64)",
      "scroll": false,
      "overflow": "auto"
    },
    {
      "name": "long-panel-layout-typography-390",
      "status": "PASS"
    },
    {
      "name": "permission-owner",
      "status": "PASS"
    },
    {
      "name": "permission-admin",
      "status": "PASS"
    },
    {
      "name": "permission-practitioner",
      "status": "PASS"
    },
    {
      "name": "permission-guest",
      "status": "PASS"
    },
    {
      "name": "calendar-403-no-internal-data",
      "status": "PASS"
    }
  ],
  "errors": [],
  "unexpected": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "POST /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "POST /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "POST /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "POST /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "PATCH /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "PATCH /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "DELETE /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "DELETE /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "PATCH /api/v1/rooms/10000000-0000-4000-8000-000000000001/manual-blocks/10000000-0000-4000-8000-000000000002",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar"
  ],
  "expectedHTTP": [
    409,
    403,
    409,
    403,
    409,
    401,
    401,
    403,
    403
  ],
  "realWrites": 0
}

## Run 2 diagnosis

13 route cases PASS, plus controlled step/computed-style observations. Slot case failed because the selected 10:00 cell was covered by the existing 09:15–10:15 block. No force click or data changes: run3 targets an actually free 13:00 cell. Successful cases excluded.

## Browser script run 3

```js

import assert from 'node:assert/strict';
import { readFile, appendFile, readdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report = 'memory/verification/0063-K14b-owner-calendar-panel.md';
const results = { run: 3, cases: [], errors: [], unexpected: [], requests: [], expectedHTTP: [], realWrites: 0 };
const rid='10000000-0000-4000-8000-000000000001', rid2='20000000-0000-4000-8000-000000000001';
const bid='10000000-0000-4000-8000-000000000002', bookingId='10000000-0000-4000-8000-000000000003';
const lid='10000000-0000-4000-8000-000000000004', aid='10000000-0000-4000-8000-000000000005';
const now='2026-11-03T05:00:00.000Z';
const block={id:'block:example',roomId:rid,kind:'block',title:'Ручная блокировка',start:'2026-11-03T06:00:00.000Z',end:'2026-11-03T07:00:00.000Z',blockId:bid,bookingId:null,comment:'Подготовка комнаты'};
const booking={...block,id:'booking:example',kind:'booking',title:'Бронь мастера',start:'2026-11-03T08:00:00.000Z',end:'2026-11-03T09:00:00.000Z',blockId:null,bookingId,comment:null};
const service={...booking,id:'servicing:example',kind:'servicing',title:'Обслуживание через полночь',start:'2026-11-03T20:45:00.000Z',end:'2026-11-03T21:15:00.000Z'};
const other={...block,id:'block:other',roomId:rid2,blockId:rid2,title:'Другая блокировка',comment:'Соседний блок',start:'2026-11-03T06:15:00.000Z',end:'2026-11-03T07:15:00.000Z'};
const data={locationId:lid,locationName:'Проверка панели',timezone:'Europe/Moscow',rooms:[{id:rid,title:'Комната 1'},{id:rid2,title:'Комната 2'}],events:[block,booking,service,other]};
const longData={...data,rooms:data.rooms.map(r=>({...r,title:r.title+' Длинное название'.repeat(20)})),events:[{...block,title:'Длинное название комнаты и ручной блокировки '.repeat(10),comment:'Ж'.repeat(2000)},booking,service,other]};
const account=role=>({id:aid,type:role,email:'owner@example.test',status:'active'});
const apiError=message=>({error:{code:'FIXTURE',message}});
const response=(event,removedAt=null)=>({id:event.blockId,roomId:event.roomId,start:event.start,end:event.end,comment:event.comment,createdAt:'2026-11-01T00:00:00.000Z',updatedAt:now,removedAt});
const calendarVariants=[data,longData,{...data,rooms:[data.rooms[0]],events:[block,booking,service]},{...data,timezone:'America/New_York'},{...data,events:[{...block,start:'2026-11-03T04:00:00.000Z',end:now}]}];
for(const v of calendarVariants)C.OwnerCalendarResponse.parse(v);
for(const role of ['owner','admin','practitioner'])C.AccountResponse.parse(account(role));
for(const e of [block,other,longData.events[0]]){C.ManualBlockResponse.parse(response(e));C.ManualBlockResponse.parse(response(e,now));}
C.ManualBlockResponse.parse({...response(block),comment:'Новый комментарий'});
C.ManualBlockResponse.parse({...response(block),start:'2026-11-03T05:15:00.000Z',end:'2026-11-03T06:15:00.000Z',comment:'Создание'});
for(const status of [401,403,409])C.ApiError.parse(apiError('Ошибка '+status));
C.OwnerCalendarEvent.parse({...block,title:'Длинное название комнаты и ручной блокировки '.repeat(10),comment:'Комментарий '.repeat(166)+'12345678'});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){if(await fn())return;await pause(40);}throw new Error('Observable state timeout');}
async function test(name,fn){if(name!=='selected-room-and-slot-15min')return;try{await fn();results.cases.push({name,status:'PASS'});}catch(error){results.cases.push({name,status:'FAIL',error:String(error.stack).replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,'<inline-script>')});}}
let browser,server,base;
const contexts=[];
const root=resolve('apps/web/dist');
const files=new Set();
async function scan(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,entry.name);if(entry.isDirectory())await scan(p);else files.add(p);}}
await scan(root);
async function open(options={}){
 const config={role:'owner',data:structuredClone(data),status:200,mutationStatus:200,delay:0,...options};
 const counts={gets:0,mutations:[]};
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
 contexts.push(context);
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();
  try{
   if(u.origin!==base){results.unexpected.push(req.url());return route.abort();}
   if(u.pathname.startsWith('/api/')){
    results.requests.push(method+' '+u.pathname);
    const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    if(method==='GET'&&u.pathname==='/api/v1/auth/sessions/current')return config.role==='guest'?send(apiError('Ошибка 401'),401):send(C.AccountResponse.parse(account(config.role)));
    if(method==='GET'&&u.pathname==='/api/v1/locations/'+lid+'/calendar'){
     counts.gets++;if(config.status!==200)return send(apiError('Ошибка '+config.status),config.status);
     return send(C.OwnerCalendarResponse.parse(config.data));
    }
    const path='/api/v1/rooms/';
    if(u.pathname.startsWith(path)&&u.pathname.includes('/manual-blocks')&&['POST','PATCH','DELETE'].includes(method)){
     const parts=u.pathname.split('/'),roomId=parts[4],blockId=parts[6];
     assert.ok([rid,rid2].includes(roomId));
     assert.equal(parts[5],'manual-blocks');assert.equal(parts.length,method==='POST'?6:7);
     const payload=method==='DELETE'?null:req.postDataJSON();
     if(method==='POST')C.CreateManualBlockRequest.parse(payload);
     if(method==='PATCH')C.UpdateManualBlockRequest.parse(payload);
     counts.mutations.push({method,path:u.pathname,body:payload});
     await pause(config.delay);
     if(config.mutationStatus!==200)return send(apiError('Ошибка '+config.mutationStatus),config.mutationStatus);
     if(method==='POST'){
      const created={...block,...payload,roomId,id:'block:created',blockId:'30000000-0000-4000-8000-000000000001'};
      config.data.events.push(created);
      return send(C.ManualBlockResponse.parse(response(created)));
     }
     const event=config.data.events.find(e=>e.blockId===blockId&&e.roomId===roomId);
     assert.ok(event,'correct block');
     if(method==='PATCH')event.comment=payload.comment;
     if(method==='DELETE')config.data.events=config.data.events.filter(e=>e!==event);
     return send(C.ManualBlockResponse.parse(response(event,method==='DELETE'?now:null)));
    }
    results.unexpected.push(method+' '+u.pathname);return route.abort();
   }
   const file=resolve(root,'.'+u.pathname);
   if(files.has(file)||u.pathname==='/locations/'+lid+'/calendar'||u.pathname==='/login'||u.pathname==='/'){
    return route.continue();
   }
   results.unexpected.push(method+' '+u.pathname);await route.abort();
  }catch(error){results.unexpected.push(String(error.stack).replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,'<inline-script>'));await route.abort();}
 });
 const page=await context.newPage();
 page.setDefaultTimeout(5000);
 page.on('pageerror',error=>results.errors.push(String(error)));
 page.on('response',res=>{if(res.status()>=400){if(res.url().includes('/api/'))results.expectedHTTP.push(res.status());else results.errors.push(res.status()+' '+res.url());}});
 page.on('requestfailed',req=>{if(!req.failure()?.errorText.includes('ERR_ABORTED'))results.errors.push(req.url()+' '+req.failure()?.errorText);});
 await page.clock.install({time:new Date(options.time??now)});
 await page.clock.setFixedTime(new Date(options.time??now));
 return {page,context,config,counts};
}
async function routePage(options={}){
 const state=await open(options);
 await state.page.goto(base+'/locations/'+lid+'/calendar');
 if(!['guest','practitioner'].includes(state.config.role)&&state.config.status===200)await state.page.getByRole('button',{name:'Создать блокировку',exact:true}).waitFor();
 return state;
}
const panel=page=>page.getByRole('region',{name:'Действия календаря',exact:true});
const closeButton=page=>panel(page).getByRole('button',{name:'Закрыть',exact:true});
const fields=page=>({start:panel(page).locator('input[type="datetime-local"]').nth(0),end:panel(page).locator('input[type="datetime-local"]').nth(1),room:panel(page).locator('select'),comment:panel(page).locator('textarea')});
async function create(page){await page.getByRole('button',{name:'Создать блокировку',exact:true}).click();await panel(page).waitFor();}
async function selectBlock(page,title='Ручная блокировка'){await page.locator('.rbc-event').filter({hasText:title}).first().click();await panel(page).waitFor();}
async function layout(page){
 assert.equal(await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0,'page overflow');
 assert.equal(await page.locator('main').count()<=1,true);
}
try{
 server=createServer(async(req,res)=>{
  try{
   const pathname=new URL(req.url,'http://static').pathname;
   let file=resolve(root,'.'+pathname);
   if(!files.has(file)){if(pathname==='/locations/'+lid+'/calendar'||pathname==='/login'||pathname==='/')file=resolve(root,'index.html');else {res.writeHead(404);return res.end();}}
   const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
   res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});res.end(await readFile(file));
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise(r=>server.listen(0,'0.0.0.0',r));base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const exports=['day','week','month','empty','create','pending','error','finished','navigation','workspace','pending-panel','active-block','booking-details','servicing-details','long-content'];
 for(const slug of exports)assert.ok(index.entries['takeroom-ownercalendar--'+slug],slug);
 for(const width of [1440,390])for(const slug of exports){
  await test('story-'+slug+'-'+width,async()=>{
   const {page,context}=await open();
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(base+'/storybook/iframe.html?id=takeroom-ownercalendar--'+slug+'&viewMode=story');
   const root=page.locator('#storybook-root');await until(async()=>await root.locator('*').count()>0);
   await layout(page);
   if(['create','pending','error'].includes(slug)){
    assert.equal(await root.locator('select').getAttribute('required'),'');
    assert.equal(await root.locator('input[type="datetime-local"]').count(),2);
    assert.equal(await root.locator('textarea').getAttribute('maxlength'),'2000');
    if(slug==='pending')assert.equal(await root.locator('textarea').isDisabled(),true);
    if(slug==='error')assert.match(await root.getByRole('alert').innerText(),/Блокировка уже завершена/);
   }
   if(slug==='pending-panel'){
    await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);assert.equal(await closeButton(page).isDisabled(),true);
   }
   if(slug==='finished')assert.equal(await root.getByRole('button',{name:'Удалить блокировку',exact:true}).count(),0);
   if(slug==='active-block'){
    await root.getByRole('textbox',{name:'Новый комментарий',exact:true}).fill('Новый комментарий');
    await root.getByRole('button',{name:'Сохранить комментарий',exact:true}).click();
    assert.match(await root.locator('output').innerText(),/Новый комментарий/);
    await root.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
    await root.getByRole('button',{name:'Не удалять',exact:true}).click();
    assert.equal(await root.getByRole('group',{name:'Подтверждение удаления'}).count(),0);
    await root.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
    await root.getByRole('button',{name:'Подтвердить удаление',exact:true}).click();
    assert.match(await root.locator('output').innerText(),/"kind":"remove"/);
   }
   if(['booking-details','servicing-details'].includes(slug)){
    assert.equal(await root.getByRole('link',{name:'Открыть бронь и обслуживание'}).getAttribute('href'),'/bookings/'+bookingId);
    if(slug==='servicing-details')assert.match(await root.innerText(),/03.11.2026 23:45.*04.11.2026 00:15/s);
   }
   await context.close();
  });
 }
 await test('default-create-validation-pending-409-retry',async()=>{
  const {page,context,config,counts}=await routePage({delay:600,mutationStatus:409});
  await create(page);const f=fields(page);
  assert.equal(await f.start.inputValue(),'2026-11-03T08:15');
  assert.equal(await f.end.inputValue(),'2026-11-03T09:15');
  assert.equal(await f.room.inputValue(),'');
  assert.equal(await panel(page).evaluate(e=>e===document.activeElement),true);
  const save=panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true});
  await save.click();assert.equal(counts.mutations.length,0);
  await f.room.selectOption(rid);await save.click();assert.equal(counts.mutations.length,0);
  await f.comment.fill('  Создание  ');
  await f.start.fill('');await save.click();assert.equal(counts.mutations.length,0);
  await f.start.fill('2026-11-03T08:15');
  await f.end.fill('2026-11-03T09:15');
  const before=counts.gets;
  await save.click();await until(()=>counts.mutations.length===1);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);
  for(const el of [f.room,f.start,f.end,f.comment,closeButton(page)])assert.equal(await el.isDisabled(),true);
  await panel(page).getByRole('alert').waitFor();
  assert.match(await panel(page).getByRole('alert').innerText(),/Ошибка 409/);
  assert.equal(await f.comment.inputValue(),'  Создание  ');
  await until(()=>counts.gets>before);
  assert.deepEqual(counts.mutations[0],{method:'POST',path:'/api/v1/rooms/'+rid+'/manual-blocks',body:{start:'2026-11-03T05:15:00.000Z',end:'2026-11-03T06:15:00.000Z',comment:'Создание'}});
  config.mutationStatus=200;await save.click();await until(async()=>await panel(page).count()===0);
  assert.equal(counts.mutations.length,2);
  assert.equal(await page.getByRole('button',{name:'Создать блокировку',exact:true}).evaluate(e=>e===document.activeElement),true);
  assert.deepEqual(config.data.events.slice(0,4),data.events);
  await context.close();
 });
 await test('403-draft-retry-single-room-and-close',async()=>{
  const {page,context,config,counts}=await routePage({data:structuredClone(calendarVariants[2]),mutationStatus:403});
  await create(page);const f=fields(page);assert.equal(await f.room.inputValue(),rid);
  await f.comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/Ошибка 403/);
  assert.equal(await f.comment.inputValue(),'Создание');assert.equal(counts.mutations.length,1);
  await closeButton(page).click();assert.equal(await panel(page).count(),0);
  await create(page);assert.equal(await fields(page).comment.inputValue(),'');assert.equal(await panel(page).getByRole('alert').count(),0);
  config.mutationStatus=200;
  await fields(page).comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await until(async()=>await panel(page).count()===0);await context.close();
 });
 await test('selected-room-and-slot-15min',async()=>{
  const {page,context,counts}=await routePage();
  const roomFilter=page.getByRole('combobox').first();
  await roomFilter.click();await page.getByRole('option',{name:'Комната 2',exact:true}).click();
  await create(page);assert.equal(await fields(page).room.inputValue(),rid2);await closeButton(page).click();
  const slot=page.locator('.rbc-day-slot .rbc-timeslot-group').nth(13).locator('.rbc-time-slot').nth(0);
  await slot.scrollIntoViewIfNeeded();await slot.click();await panel(page).waitFor();
  const f=fields(page);assert.equal(await f.room.inputValue(),rid2);
  const start=await f.start.inputValue(),end=await f.end.inputValue();
  assert.equal(Date.parse(end+'Z')-Date.parse(start+'Z'),900000);
  await f.comment.fill('Создание');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await until(async()=>await panel(page).count()===0);
  assert.equal(counts.mutations.length,1);assert.equal(counts.mutations[0].path,'/api/v1/rooms/'+rid2+'/manual-blocks');
  assert.equal(Date.parse(counts.mutations[0].body.start),Date.parse(start+'Z')-10800000);
  assert.equal(Date.parse(counts.mutations[0].body.end),Date.parse(end+'Z')-10800000);
  await context.close();
 });
 await test('invalid-wall-time-and-step',async()=>{
  const {page,context,counts}=await routePage({data:structuredClone(calendarVariants[3])});
  await create(page);const f=fields(page);await f.room.selectOption(rid);await f.comment.fill('Создание');
  await f.start.fill('2027-03-14T02:15');await f.end.fill('2027-03-14T04:15');
  await panel(page).getByRole('button',{name:'Сохранить блокировку',exact:true}).click();
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/местное время не существует/);assert.equal(counts.mutations.length,0);
  await f.start.fill('2027-03-14T03:17');
  const step=await f.start.evaluate(e=>({step:e.step,stepMismatch:e.validity.stepMismatch,value:e.value,attribute:e.getAttribute('value')}));
  assert.equal(step.step,'900');
  results.cases.push({name:'controlled-step-base-observation',status:'OBSERVED',...step});
  // Native step base is recorded without changing DOM validation attributes.
  await context.close();
 });
 await test('patch-delete-pending-error-refetch-neighbors',async()=>{
  const {page,context,config,counts}=await routePage({delay:600,mutationStatus:409});
  await selectBlock(page);const comments=panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true});
  await comments.fill('  Новый комментарий  ');
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await until(()=>counts.mutations.length===1);
  assert.equal(await comments.isDisabled(),true);
  for(const name of ['Сохранить комментарий','Удалить блокировку','Закрыть'])assert.equal(await panel(page).getByRole('button',{name,exact:true}).isDisabled(),true);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),1);
  await panel(page).getByRole('alert').waitFor();
  assert.equal(await comments.inputValue(),'  Новый комментарий  ');
  assert.deepEqual(counts.mutations[0],{method:'PATCH',path:'/api/v1/rooms/'+rid+'/manual-blocks/'+bid,body:{comment:'Новый комментарий'}});
  config.mutationStatus=200;
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await until(async()=>await panel(page).count()===0);
  await selectBlock(page);assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Новый комментарий');
  await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).click();
  await panel(page).getByRole('button',{name:'Не удалять',exact:true}).click();assert.equal(counts.mutations.length,2);
  await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).click();config.mutationStatus=403;
  await panel(page).getByRole('button',{name:'Подтвердить удаление',exact:true}).click();await until(()=>counts.mutations.length===3);
  for(const name of ['Не удалять','Подтвердить удаление','Закрыть'])assert.equal(await panel(page).getByRole('button',{name,exact:true}).isDisabled(),true);
  await panel(page).getByRole('alert').waitFor();assert.match(await panel(page).innerText(),/Ошибка 403/);
  assert.equal(config.data.events.length,4);
  config.mutationStatus=200;
  await panel(page).getByRole('button',{name:'Подтвердить удаление',exact:true}).click();await until(async()=>await panel(page).count()===0);
  assert.deepEqual(counts.mutations.at(-1),{method:'DELETE',path:'/api/v1/rooms/'+rid+'/manual-blocks/'+bid,body:null});
  assert.deepEqual(config.data.events,data.events.slice(1));await context.close();
 });
 await test('future-inprogress-exact-end-readonly',async()=>{
  const {page,context,counts}=await routePage({time:'2026-11-03T05:59:59.000Z'});
  await selectBlock(page);
  assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.setFixedTime(new Date('2026-11-03T06:00:00.000Z'));await page.clock.fastForward(1000);assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.setFixedTime(new Date('2026-11-03T06:59:59.000Z'));await page.clock.fastForward(1000);assert.equal(await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count(),1);
  await page.clock.setFixedTime(new Date('2026-11-03T07:00:00.000Z'));await page.clock.fastForward(1000);await until(async()=>await panel(page).getByRole('button',{name:'Удалить блокировку',exact:true}).count()===0);
  assert.match(await panel(page).innerText(),/только для чтения/);
  await page.clock.fastForward(1000);assert.equal(await panel(page).locator('textarea').count(),0);assert.equal(counts.mutations.length,0);
  await context.close();
 });
 await test('selection-refetch-reset-navigation-and-focus',async()=>{
  const {page,context,config,counts}=await routePage({mutationStatus:409});
  await selectBlock(page);await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).fill('Черновик');
  config.data.events[0].title='Обновлённая блокировка';
  const getCount=counts.gets;await page.clock.fastForward(30000);await until(()=>counts.gets>getCount);
  await until(async()=>(await panel(page).innerText()).includes('Обновлённая блокировка'));
  assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Черновик');
  await panel(page).getByRole('button',{name:'Сохранить комментарий',exact:true}).click();await panel(page).getByRole('alert').waitFor();
  await selectBlock(page,'Другая блокировка');assert.equal(await panel(page).getByRole('alert').count(),0);
  assert.equal(await panel(page).getByRole('textbox',{name:'Новый комментарий',exact:true}).inputValue(),'Соседний блок');
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),0);
  await create(page);await fields(page).comment.fill('Черновик');
  await page.getByRole('button',{name:'Сегодня',exact:true}).click();assert.equal(await panel(page).count(),0);
  await create(page);assert.equal(await fields(page).comment.inputValue(),'');
  await page.keyboard.press('Tab');assert.equal(await fields(page).room.evaluate(e=>e===document.activeElement),true);
  await page.keyboard.press('Escape');assert.equal(await panel(page).count(),0);
  await context.close();
 });
 for(const width of [1440,390])await test('long-panel-layout-typography-'+width,async()=>{
  const {page,context}=await routePage({data:structuredClone(longData)});
  await page.setViewportSize({width,height:width===390?844:1000});
  await selectBlock(page,'Длинное название комнаты');
  const p=panel(page);await layout(page);
  assert.equal(await p.locator('textarea').inputValue(),'Ж'.repeat(2000));
  const styles=await p.evaluate(e=>{
   const title=e.querySelector('h2'),primary=[...e.querySelectorAll('button')].find(x=>x.textContent==='Сохранить комментарий'),danger=[...e.querySelectorAll('button')].find(x=>x.textContent==='Удалить блокировку');
   return {font:getComputedStyle(title).fontFamily,size:getComputedStyle(title).fontSize,primary:getComputedStyle(primary).backgroundColor,danger:getComputedStyle(danger).color,scroll:e.scrollHeight>e.clientHeight,overflow:getComputedStyle(e).overflow};
  });
  assert.equal(styles.size,'22px');assert.match(styles.font,/Segoe UI/);assert.equal(styles.primary,'rgb(49, 85, 207)');assert.equal(styles.danger,'rgb(179, 67, 64)');
  if(width===1440){assert.equal(styles.scroll,true);assert.equal(styles.overflow,'auto');}
  results.cases.push({name:'computed-'+width,status:'OBSERVED',...styles});
  await p.getByRole('button',{name:'Удалить блокировку',exact:true}).click();
  await layout(page);await closeButton(page).click();
  await create(page);await layout(page);
  assert.equal(await fields(page).room.getAttribute('required'),'');
  if(width===390)await page.screenshot({path:'.cache/plan0063/K14b-owner-calendar-panel.png',fullPage:true});
  await context.close();
 });
 for(const role of ['owner','admin','practitioner','guest'])await test('permission-'+role,async()=>{
  const {page,context,counts}=await routePage({role});
  if(['owner','admin'].includes(role)){await create(page);assert.equal(await panel(page).count(),1);}
  else if(role==='guest')await until(()=>page.url().includes('/login'));
  else {await until(async()=>(await page.locator('body').innerText()).includes('доступ'));assert.equal(counts.gets,0);}
  await context.close();
 });
 await test('calendar-403-no-internal-data',async()=>{
  const {page,context,counts}=await routePage({status:403});
  await until(()=>counts.gets>=1);await pause(150);await page.clock.fastForward(2000);
  await page.getByRole('alert').waitFor();assert.equal(await page.getByText('Подготовка комнаты',{exact:true}).count(),0);
  assert.equal(await panel(page).count(),0);await context.close();
 });
}finally{
 for(const context of contexts)await context.close().catch(()=>{});
 if(browser)await browser.close();
 if(server)await new Promise(r=>server.close(r));
 await appendFile(report,'\n## Browser run 3 results\n\n'+JSON.stringify(results,null,2)+'\n');
 console.log(JSON.stringify({run:results.run,cases:results.cases,errors:results.errors,unexpected:results.unexpected,requests:results.requests.length},null,2));
}
if(results.cases.some(c=>c.status==='FAIL')||results.errors.length||results.unexpected.length)process.exitCode=1;

```

## Browser run 3 results

{
  "run": 3,
  "cases": [
    {
      "name": "selected-room-and-slot-15min",
      "status": "FAIL",
      "error": "locator.click: Timeout 5000ms exceeded.\nCall log:\n  - waiting for locator('.rbc-day-slot .rbc-timeslot-group').nth(13).locator('.rbc-time-slot').first()\n    - locator resolved to <div class=\"rbc-time-slot\"></div>\n  - attempting click action\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-events-container\">…</div> intercepts pointer events\n    - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-events-container\">…</div> intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    9 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <div class=\"rbc-events-container\">…</div> intercepts pointer events\n    - retrying click action\n      - waiting 500ms\n    - waiting for element to be visible, enabled and stable\n\n    at <inline-script>:213:50\n    at async test (<inline-script>:34:82)\n    at async <inline-script>:207:2"
    }
  ],
  "errors": [],
  "unexpected": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/locations/10000000-0000-4000-8000-000000000004/calendar"
  ],
  "expectedHTTP": [],
  "realWrites": 0
}

## Final browser/source evidence

Coordinator shared gate: B09 check2, web build, Storybook build PASS; frozen manifest .cache/plan0063/B09-source-sha256.json, 578 files, digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19.

Browser runs: run1 30/30 stories PASS; 14 route cases failed on harness paused query notification timers. Run2 13 route cases PASS, 1 slot case failed on occupied-cell targeting. Run3 only remaining slot case failed because RBC events container intercepts the slot locator. Three-run limit reached: no fourth attempt. All outcomes and scripts retained above, passed cases not repeated.

Total unique PASS: 43 cases (30 story viewport cases +13 route cases). Slot→POST integrated case NOT VERIFIED; selected-room create default observed before targeting failure, but no slot selection/post claim. Native controlled value is its step base (stepMismatch false); no manipulated validation attributes. Required empty room/comment/time and invalid DST wall time blocked requests. Alignment remains server validation, not UI proof.

Screenshot .cache/plan0063/K14b-owner-calendar-panel.png actually viewed via direct SSH base64 image: narrow panel before grid, readable controls, page overflow0, internal wide grid retained. Desktop panel scroll and computed heading/primary/danger styles PASS; 2000-character comment and long title/room layout PASS. Source/dist unchanged by browser. JS/resource errors0, unexpected requests0, real API/DB writes0 in all runs.

Protected hash differences since source baseline: ["570d51117a7b45f45291a3460bb2feb79fe61a6c4c92355055520eed386e600b  apps/web/src/features/booking/ui/BookingDetails.tsx","9a7a28ff1f5d91e2f8563e38fcd7c994ce7d7accbd108e438d207994c2e1778c  apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx"]. Any K11b UI differences are coordinated source changes, not immutable model/API changes.

Evidence is fully mocked browser UI and source review. Server concurrency, real authorization enforcement, real OS focus, server 15-minute alignment and real persistence are not proved. Storybook exports/render/interactions were verified; manager Controls editing not exercised. Whole-calendar shared grid styling remains K14c per coordinator.

Final frozen manifest comparison: 578/578 SHA256 unchanged. Two pre-freeze baseline differences BookingDetails.tsx/ShortenServicing.tsx belong to K11b coordinated migration; immutable owner-calendar model/API/contracts/shared sources unchanged.

Coordinator accepted STOP for slot→POST after three attempts. K14a independently verifies actual-geometry slot-open with room/start/end; this may support selection only and is not combined slot→POST evidence. Overall K19 classifies the remaining acceptance limitation. No fourth run.

Final scoped git diff --check PASS; untracked report/CSS final newline and trailing-whitespace check PASS through make -C prog sh. All ten allowed paths used (8 sources, report, PNG); no external source edits, commit or push.
