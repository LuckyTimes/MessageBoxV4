# K11c — production booking stories

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Git root: prog.

Status: implementation and bounded browser acceptance complete; 59/59 final cases PASS (38 viewport/story cases plus 21 targeted/inspection cases), 3 failed harness attempts retained.

Original scope paths clean before this task. K11b production changes are coordinated baseline, not K11c edits. K11a BookingTable stories remain outside scope.

## Read-only SHA256 baseline

```text
55f243b7232c9a38c2c823950fc0418e2f90b172720c4813b520baf4dc971353  Makefile
39cf47b845955cf05599d9db9a032e8e60a028ffc4390d1e76aa964330db2280  apps/web/.storybook/main.js
f7d7db589ed612dc3adec2dcbb16575c2679ece5dd2b8b403d1c42bd5e9fd157  apps/web/.storybook/preview.js
9a22131abc8ef61e0c27cc92cc1bdd47c42cf8e3d83581d78b27db25e1b67e41  apps/web/package.json
5682bae82df5242226dc2ae7b202b47f08272868b382565e7f3e7175fcd1487c  apps/web/src/features/booking/api/booking.ts
d5314ff9ff87ad5a29718903a575e4f00984663201eda88dd9a848c6a653d0db  apps/web/src/features/booking/model/booking-actions.ts
e1102513d5fd63149cb2ed3fbbe9c104260ce2d6c416ed54e7d1ab71600a3819  apps/web/src/features/booking/model/booking-display.ts
2e2b1cede36a131a5425e44e188992e247c7b8d686146a14f70c659a60a0da22  apps/web/src/features/booking/model/use-booking.ts
afbb29d81e9480769fd7aa293abb843613aa29331141ce753fb1bbaa21a15697  apps/web/src/features/booking/model/use-public-booking.ts
19d557cc0fd2a3c8eba78ad497ca8141bd338fbd1ea33511b9fa285fe246b240  apps/web/src/features/booking/ui/BookingDetails.module.css
570d51117a7b45f45291a3460bb2feb79fe61a6c4c92355055520eed386e600b  apps/web/src/features/booking/ui/BookingDetails.tsx
393cfc05766c1e3f34af7fa0d7ddac0c4b42427c150cc13c913813d376cfb878  apps/web/src/features/booking/ui/BookingForm.module.css
ae049a9f956e54b2c9d49d2898531096be8b00a7f571115fe3eb321d61bc6915  apps/web/src/features/booking/ui/BookingForm.tsx
0931b8fe457d0c7ed188475514dacd4a4f5156a408db70853dea3bbbf18a7d1e  apps/web/src/features/manage-bookings/api/bookings.ts
6db7fe84bf0ba0a306a59fd3d904cf86a4818d93121c595cb629f8137c1e06d7  apps/web/src/features/manage-bookings/api/servicing.ts
c4f7760d187bd87a6efcc8afaa087f08f9b2f7dd2a796cbe523f551cc3e8c7f9  apps/web/src/features/manage-bookings/model/booking-state.ts
d21e936ea4944e6b129e227c74a11b33bb16543e7caa341c8a83ffed6f6788ca  apps/web/src/features/manage-bookings/model/use-booking-clock.ts
e2d9b5611f1b47af2acd978946029f518902f7e1690801e5b26637f8424b7dce  apps/web/src/features/manage-bookings/model/use-bookings.ts
c1a1d6fd4fc6c703ddad4ea8939ed8f3eaeba5e09a116410ae25e43b59810c2b  apps/web/src/features/manage-bookings/model/use-servicing.ts
ffb821fb66ca5c45729d9f8f0fdf937bda33444a7b5d8f04f2ddf82a70dbc279  apps/web/src/features/manage-bookings/ui/CancelBooking.module.css
7667e9e0f978e7eade81d94a209830c317516ac730a935fd83dc4b1b9dd9962f  apps/web/src/features/manage-bookings/ui/CancelBooking.tsx
6defcf957207a3d1703ccdbf4e44ca672ed550335808e301ac1304e7df1a7b2c  apps/web/src/features/manage-bookings/ui/ShortenServicing.module.css
9a7a28ff1f5d91e2f8563e38fcd7c994ce7d7accbd108e438d207994c2e1778c  apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx
0392fc416b58568b69ff5c342d898b0bc1ebe7fa8cba10549272004cf9ba5f79  apps/web/src/pages/booking-details/ui/BookingDetailsPage.module.css
4f1d17fa2dcbb44001ba4c375c31bcefb33b8970cab206cb11cf10017c9b3fb4  apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx
f1b01e47bcfbbd928638fe0576a38c36132c511dc54be60431aef8351bc4e4b5  compose.yaml
7c74430c9bced0d327b2ec7320bd4f8585ecb45f93250c10b79d4c758ef485d6  eslint.config.js
b85a8f1c7baa5bf340c48fe6d07bd36c80dc16d1644ec1c78994f3f4f3c2b8c5  package.json
20e46844dd71958e4c40c4c56a279f0eddcc86c9efa7bfc7dec100246ed67b1b  packages/contracts/src/account-lifecycle.ts
cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8  packages/contracts/src/accounts.ts
3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b  packages/contracts/src/activities.ts
7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914  packages/contracts/src/associations.ts
28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83  packages/contracts/src/auth.ts
e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f  packages/contracts/src/booking-cancellation.ts
517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847  packages/contracts/src/booking-confirmation.ts
2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef  packages/contracts/src/booking-details.ts
a7b407d2bb03258ff85cf7cbb339d5136ff4cb3457ead6ff92a24ec3ce993759  packages/contracts/src/booking-servicing.ts
ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f  packages/contracts/src/equipment.ts
381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8  packages/contracts/src/errors.ts
092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa  packages/contracts/src/geography.ts
7cf7b18c697a0c74af0da4b07afd93d84cca1f1c5505c1699f37ff5ba25304ef  packages/contracts/src/health.ts
41c145dd8e6d1f85e363c424dfab7770eeef3c65c47c12f6426f2949824fd907  packages/contracts/src/holdings.ts
fd9d80202f271d26704f721a6f9332734f8cb224c40f9c322e3951588b9df8c3  packages/contracts/src/index.ts
3669e5c23cea9b7fe5429aa5e04dcb62ff45e197fe568f1039c66d627f63dd15  packages/contracts/src/location-editor.ts
a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b  packages/contracts/src/location-geography.ts
d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05  packages/contracts/src/location-search.ts
8b60334b4164c9a6d640322f64dc3ba867bfb88d5e6bb6a58a67a20ed2290cee  packages/contracts/src/locations.ts
bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e  packages/contracts/src/manual-blocks.ts
ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202  packages/contracts/src/owner-calendar.ts
937b58c1a0ec5e537c1cd710100627143f3e4760acaae73f4ff3fc80f810f3cc  packages/contracts/src/page-lifecycle.ts
7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6  packages/contracts/src/practitioner-calendar.ts
bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5  packages/contracts/src/practitioner-schedules.ts
957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239  packages/contracts/src/practitioner-search.ts
f98adf23bd35c070cb80000af689ca38a65e7abc87ca4a34005ae1f8a12e2e6f  packages/contracts/src/practitioners.ts
98ccd4a7ce971f3c120ab4a734e45a41cb0fc5a75d6627cad7b99aa1db5385cf  packages/contracts/src/public-availability.ts
eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f  packages/contracts/src/public-pages.ts
1866248d8ac39b43a38880ac913e5ae3c5fbea81a576321db4ce14d5187f5fea  packages/contracts/src/publication.ts
b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f  packages/contracts/src/rental-terms.ts
20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f  packages/contracts/src/room-schedules.ts
ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653  packages/contracts/src/rooms.ts
bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e  packages/contracts/src/services.ts
```

## Source revision

Three scoped stories now render the production components with actual args. Cancellation/servicing fixtures are complete BookingDetailsResponse objects parsed at story mount; relative time is calculated there, never at module import. Controls receive that initial full object through useArgs. QueryClient is stable in a mounted keyed boundary and cleared on unmount. No mutation hooks or production files replaced.

Interval still renders BookingForm with its original room/name/location/timezone/onBooked props. Its QueryClient is now stable. Original four detail exports preserved, including exact string LargeTotal and explicitly adversarial ContactSafety props (not an API response). Added LongDetails (long snapshot/contact text, absent tariff) and EmptyContacts; the base interval crosses Moscow midnight. Cancellation adds CancelledWithoutHistory, InProgress (admin during rental), Finished (admin after end). All six servicing exports preserved.

Expected title/export mapping; actual index IDs await the common Storybook build:
- TakeRoom/Booking: Interval → BookingForm; Confirmed/LargeTotal/Cancelled/ContactSafety → BookingDetails. Added LongDetails/EmptyContacts.
- TakeRoom/BookingCancellation: Ordinary/Administrator/History → CancelBooking. Added CancelledWithoutHistory/InProgress/Finished.
- TakeRoom/BookingServicing: Future/InProgress/Finished/Removed/Cancelled/Practitioner → ShortenServicing.
- Original total 14 (13 target + Interval context), added 5; this does not account for all 87 proposal stories.

Source preparation command:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'"'"'SH'"'"'
pnpm exec prettier --write apps/web/src/features/booking/ui/Booking.stories.js apps/web/src/features/manage-bookings/ui/Bookings.stories.js apps/web/src/features/manage-bookings/ui/Servicing.stories.js
SH'
```
Result: PASS formatting. No independent check/build/browser run before SOURCE_READY; coordinator common gate pending. K11b is making a coordinated BookingDetails helper extraction after the recorded baseline; this will be distinguished from immutable files.

Acceptance limits to preserve: mock-only requests do not establish backend authorization/DB behavior; component props updates after mutation are separate from page query refetch; native OS focus is not DOM keyboard focus. Full attempts ledger and inline scripts will follow the browser GO.

## Browser run 1 — matrix and Controls inspection

Exact command: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh'` with stdin below.

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {BookingDetailsResponse,BookingCancellation,BookingServicingResponse,ApiError,BookingQuoteResult} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11c-booking-stories.md';
const previous=await readFile(report,'utf8');
const history=[...previous.matchAll(/<!-- K11C_RESULT\n([\s\S]*?)\n-->/g)].map(m=>JSON.parse(m[1]));
const outcomes=[], fatal=[], requests=[], pageErrors=[], resourceErrors=[], unknown=[];
const currentTime=Date.parse('2030-01-01T19:00:00.000Z');
const id='10000000-0000-4000-8000-000000000001';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const files=[
 ['apps/web/src/features/booking/ui/Booking.stories.js',['Interval','Confirmed','LargeTotal','Cancelled','ContactSafety','LongDetails','EmptyContacts']],
 ['apps/web/src/features/manage-bookings/ui/Bookings.stories.js',['Ordinary','Administrator','History','CancelledWithoutHistory','InProgress','Finished']],
 ['apps/web/src/features/manage-bookings/ui/Servicing.stories.js',['Future','InProgress','Finished','Removed','Cancelled','Practitioner']],
];
const mapping=[], fixtures={};
for(const [path,names] of files){
 const src=(await readFile(path,'utf8')).replace(/^import .*;\n/gm,'').replace('export default','const metadata =').replaceAll('export const','const');
 const symbols=['BookingDetailsResponse','BookingDetails','BookingForm','CancelBooking','ShortenServicing','createElement','useState','useEffect','useArgs','QueryClient','QueryClientProvider'];
 const result=Function(...symbols,src+'\nreturn {metadata,stories:{'+names.join(',')+'}, fixture:typeof fixture==="function"?fixture:null};')(BookingDetailsResponse,...symbols.slice(1).map(()=>()=>null));
 if(result.fixture)for(const state of ['Ordinary','History','Cancelled','InProgress','Finished','Removed','Future'])BookingDetailsResponse.parse(result.fixture(state));
 for(const name of names){
  const entry=Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.exportName===name)
   ??Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.id.endsWith('--'+name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase()));
  assert.ok(entry,'missing '+name);
  const args={...result.metadata.args,...result.stories[name].args};
  if(args.booking && name!=='ContactSafety')BookingDetailsResponse.parse(args.booking);
  mapping.push({title:result.metadata.title,export:name,id:entry.id,original:!['LongDetails','EmptyContacts','CancelledWithoutHistory'].includes(name)&&!(result.metadata.title.endsWith('Cancellation')&&['InProgress','Finished'].includes(name))});
  if(args.booking)fixtures[name]=args.booking;
 }
}
const base=BookingDetailsResponse.parse({...fixtures.Confirmed,start:new Date(currentTime+3600000).toISOString(),end:new Date(currentTime+7200000).toISOString()});
const causes=['ordinary','admin','owner_close','practitioner_hide','practitioner_block'];
const roles=['owner','practitioner','admin'];
const cancellation=BookingCancellation.parse({actorId:id,actorRole:'owner',cause:'ordinary',reason:'Проверенная причина',cancelledAt:new Date(currentTime).toISOString()});
const error=ApiError.parse({error:{code:'CONFLICT',message:'Проверочный конфликт'}});
const updates=[{...base,isCancelled:true,cancellation},{...base,terms:{...base.terms,tariff:null}}];
for(const cause of causes)for(const actorRole of roles)updates.push({...base,isCancelled:true,cancellation:{...cancellation,cause,actorRole,reason:'Длинная причина '.repeat(100)}});
for(const fixture of updates)BookingDetailsResponse.parse(fixture);
const responses=[0,15].map(servicingMinutes=>BookingServicingResponse.parse({bookingId:id,servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+servicingMinutes*60000).toISOString()}));
let server,browser,origin;
async function test(name,fn){
 const past=history.flatMap(r=>r.outcomes??[]).filter(x=>x.name===name);
 if(past.some(x=>x.status==='PASS'))return;
 if(past.filter(x=>x.status==='FAIL').length>=3){outcomes.push({name,status:'BLOCKED',reason:'Three prior failures'});return;}
 try{const evidence=await fn();outcomes.push({name,status:'PASS',attempt:past.length+1,evidence});}
 catch(e){outcomes.push({name,status:'FAIL',attempt:past.length+1,error:String(e.stack)});}
 console.log(name+': '+outcomes.at(-1).status);
}
async function open(story,{width=1440,manager=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);
 const localErrors=[],localResources=[];
 page.on('pageerror',e=>{localErrors.push(String(e));pageErrors.push(String(e));});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/')){localResources.push(r.url()+':'+r.status());resourceErrors.push(r.url()+':'+r.status());}});
 const state={mode:'success',pending:null,calls:[],localErrors,localResources};
 await ctx.route('**/api/v1/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  try{
   const call={method:req.method(),path,body:req.postDataJSON()};requests.push(call);state.calls.push(call);
   if(req.method()!=='POST'||![`/api/v1/bookings/${id}/cancellation`,`/api/v1/bookings/${id}/servicing`].includes(path)){unknown.push(call);return await route.abort();}
   if(state.mode==='pending')await new Promise(r=>state.pending=r);
   if(state.mode==='error'||state.mode==='conflict')return await route.fulfill({status:state.mode==='error'?500:409,json:error});
   const json=path.endsWith('cancellation')?BookingCancellation.parse({...cancellation,reason:call.body.reason}):BookingServicingResponse.parse({bookingId:id,servicingMinutes:call.body.servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+call.body.servicingMinutes*60000).toISOString()});
   await route.fulfill({json});
  }catch(e){fatal.push('route: '+e);await route.abort();}
 });
 await page.clock.install({time:currentTime});
 await page.goto(origin+(manager?'/?path=/story/'+story:'/iframe.html?id='+story+'&viewMode=story'));
 const frame=manager?page.frameLocator('#storybook-preview-iframe'):page;
 const scope=frame.locator('#storybook-root');
 await scope.locator('h1,h2,[role="alert"],[role="status"]').first().waitFor();
 return {ctx,page,frame,scope,state};
}
async function args(e,story,updated){
 await e.page.evaluate(({story,updated})=>window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:story,updatedArgs:updated}),{story,updated});
 await e.page.waitForTimeout(150);
}
function sid(title,name){return mapping.find(m=>m.title===title&&m.export===name).id;}
async function close(e){if(e.state.pending){e.state.mode='success';e.state.pending();}await e.ctx.close();}
async function visual(e){
 const data=await e.scope.evaluate(root=>{
  const html=document.documentElement,heading=root.querySelector('h1,h2'),field=root.querySelector('textarea,input[type=number]'),button=root.querySelector('button[type=submit]');
  const style=el=>el?Object.fromEntries(['fontFamily','fontSize','color','backgroundColor','boxSizing'].map(p=>[p,getComputedStyle(el)[p]])):null;
  return {overflow:html.scrollWidth>innerWidth+1,heading:style(heading),field:style(field),button:style(button),text:root.textContent};
 });
 assert.equal(data.overflow,false);assert.deepEqual(e.state.localErrors,[]);assert.deepEqual(e.state.localResources,[]);
 if(data.heading){assert.match(data.heading.fontFamily,/Segoe UI/);assert.equal(data.heading.boxSizing,'border-box');assert.equal(data.heading.color,'rgb(36, 36, 36)');}
 if(data.field){assert.match(data.field.fontFamily,/Segoe UI/);assert.equal(data.field.boxSizing,'border-box');assert.equal(data.field.color,'rgb(36, 36, 36)');}
 if(data.button){assert.match(data.button.fontFamily,/Segoe UI/);assert.equal(data.button.boxSizing,'border-box');}
 return data;
}
try{
 server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://local').pathname;assert.ok(!p.startsWith('/api/'));const file=resolve(root,'.'+(p==='/'?'/index.html':p));assert.ok(file.startsWith(root+'/'));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 for(const m of mapping)for(const width of [1440,390])await test('matrix '+m.id+' '+width,async()=>{
  const e=await open(m.id,{width});
  try{
   const data=await visual(e);
   if(m.title==='TakeRoom/Booking'&&m.export!=='Interval'){
    assert.match(data.text,/Оплата через TakeRoom не производится/);
    if(m.export==='LargeTotal')assert.match(data.text.replace(/\s/g,''),/8854437155380584774,72₽/);
    if(m.export==='ContactSafety')assert.equal(await e.scope.locator('a[href^="javascript:"],a[href^="//"],a[href^="data:"]').count(),0);
    if(m.export==='LongDetails')assert.doesNotMatch(data.text,/Сохранённый тариф:/);
   }
   if(m.id==='takeroom-booking--confirmed'&&width===1440)await e.page.screenshot({path:'.cache/plan0063/K11c-booking-stories.png',fullPage:true});
   return {heading:data.heading,field:data.field,button:data.button,text:data.text.slice(0,190)};
  }finally{await close(e);}
 });
 await test('manager inspect',async()=>{
  const e=await open(sid('TakeRoom/BookingCancellation','Ordinary'),{manager:true});
  try{
   await e.page.getByRole('tab',{name:/Controls/}).click();
   await e.page.locator('table').first().waitFor();
   return {table:await e.page.locator('table').first().innerHTML(),channel:await e.page.evaluate(()=>Boolean(window.__STORYBOOK_ADDONS_CHANNEL__))};
  }finally{await close(e);}
 });

}catch(e){fatal.push(String(e.stack));}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 const result={outcomes,fatal,unknown,pageErrors,resourceErrors,requests,mapping};
 await appendFile(report,'\n<!-- K11C_RESULT\n'+JSON.stringify(result,null,2)+'\n-->\n');
 console.log(JSON.stringify({outcomes:outcomes.map(({name,status,error})=>({name,status,error})),fatal,unknown}));
}

NODE
```

<!-- K11C_RESULT
{
  "outcomes": [
    {
      "name": "matrix takeroom-booking--interval 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "37px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(255, 255, 255)",
          "backgroundColor": "rgb(49, 85, 207)",
          "boxSizing": "border-box"
        },
        "text": "Бронирование: Кабинет массажаНа Арбате · Часовой пояс: Europe/MoscowВыбор времени не удерживает комнату. Оплата через TakeRoom не производится. Доступность повторно проверяется при подтвержд"
      }
    },
    {
      "name": "matrix takeroom-booking--interval 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "27px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(255, 255, 255)",
          "backgroundColor": "rgb(49, 85, 207)",
          "boxSizing": "border-box"
        },
        "text": "Бронирование: Кабинет массажаНа Арбате · Часовой пояс: Europe/MoscowВыбор времени не удерживает комнату. Оплата через TakeRoom не производится. Доступность повторно проверяется при подтвержд"
      }
    },
    {
      "name": "matrix takeroom-booking--confirmed 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "37px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-booking--confirmed 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "30px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-booking--large-total 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "37px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-booking--large-total 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "30px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-booking--cancelled 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "37px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь отмененаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква, Ар"
      }
    },
    {
      "name": "matrix takeroom-booking--cancelled 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "30px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь отмененаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква, Ар"
      }
    },
    {
      "name": "matrix takeroom-booking--contact-safety 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "37px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-booking--contact-safety 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "30px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-booking--long-details 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "37px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет для продолжительных восстановительных"
      }
    },
    {
      "name": "matrix takeroom-booking--long-details 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "30px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет для продолжительных восстановительных"
      }
    },
    {
      "name": "matrix takeroom-booking--empty-contacts 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "37px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-booking--empty-contacts 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "30px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Ваша броньНомер: 10000000-0000-4000-8000-000000000001Бронь подтвержденаИнтервал аренды01.01.2030 23:00 — 02.01.2030 01:00120 мин. · Europe/MoscowКабинет массажаПространство · На АрбатеМосква"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--ordinary 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(119, 119, 119)",
          "backgroundColor": "rgb(237, 237, 237)",
          "boxSizing": "border-box"
        },
        "text": "Отмена брониОтмена доступна только до начала аренды. Причина будет видна обеим сторонам.Причина отменыОтменить бронь"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--ordinary 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(119, 119, 119)",
          "backgroundColor": "rgb(237, 237, 237)",
          "boxSizing": "border-box"
        },
        "text": "Отмена брониОтмена доступна только до начала аренды. Причина будет видна обеим сторонам.Причина отменыОтменить бронь"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--administrator 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(119, 119, 119)",
          "backgroundColor": "rgb(237, 237, 237)",
          "boxSizing": "border-box"
        },
        "text": "Отмена администраторомМожно отменить будущую или идущую аренду. Другие брони и аккаунт не изменятся. Причина будет видна обеим сторонам.Причина отменыОтменить бронь"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--administrator 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(119, 119, 119)",
          "backgroundColor": "rgb(237, 237, 237)",
          "boxSizing": "border-box"
        },
        "text": "Отмена администраторомМожно отменить будущую или идущую аренду. Другие брони и аккаунт не изменятся. Причина будет видна обеим сторонам.Причина отменыОтменить бронь"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--history 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Бронь отмененаПричина: Отмена по просьбе клиентаКто отменил: ХозяинДействие: Отмена участникомВремя отмены: 01.01.2030, 21:59:00 · Europe/Moscow"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--history 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Бронь отмененаПричина: Отмена по просьбе клиентаКто отменил: ХозяинДействие: Отмена участникомВремя отмены: 01.01.2030, 21:59:00 · Europe/Moscow"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--cancelled-without-history 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": null,
        "field": null,
        "button": null,
        "text": "!Бронь уже отменена"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--cancelled-without-history 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": null,
        "field": null,
        "button": null,
        "text": "!Бронь уже отменена"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--in-progress 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(119, 119, 119)",
          "backgroundColor": "rgb(237, 237, 237)",
          "boxSizing": "border-box"
        },
        "text": "Отмена администраторомМожно отменить будущую или идущую аренду. Другие брони и аккаунт не изменятся. Причина будет видна обеим сторонам.Причина отменыОтменить бронь"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--in-progress 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(119, 119, 119)",
          "backgroundColor": "rgb(237, 237, 237)",
          "boxSizing": "border-box"
        },
        "text": "Отмена администраторомМожно отменить будущую или идущую аренду. Другие брони и аккаунт не изменятся. Причина будет видна обеим сторонам.Причина отменыОтменить бронь"
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--finished 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": null,
        "field": null,
        "button": null,
        "text": "!Завершённую бронь нельзя отменить."
      }
    },
    {
      "name": "matrix takeroom-bookingcancellation--finished 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": null,
        "field": null,
        "button": null,
        "text": "!Завершённую бронь нельзя отменить."
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--future 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(255, 255, 255)",
          "backgroundColor": "rgb(49, 85, 207)",
          "boxSizing": "border-box"
        },
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 02.01.2030, 00:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.Новая длительность обслуживания, мин. *У"
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--future 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(255, 255, 255)",
          "backgroundColor": "rgb(49, 85, 207)",
          "boxSizing": "border-box"
        },
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 02.01.2030, 00:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.Новая длительность обслуживания, мин. *У"
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--in-progress 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "15px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(255, 255, 255)",
          "backgroundColor": "rgb(49, 85, 207)",
          "boxSizing": "border-box"
        },
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 01.01.2030, 22:20 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.Новая длительность обслуживания, мин. *У"
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--in-progress 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgb(255, 255, 255)",
          "boxSizing": "border-box"
        },
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(255, 255, 255)",
          "backgroundColor": "rgb(49, 85, 207)",
          "boxSizing": "border-box"
        },
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 01.01.2030, 22:20 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.Новая длительность обслуживания, мин. *У"
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--finished 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 01.01.2030, 21:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iОбслуживание завершено."
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--finished 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 01.01.2030, 21:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iОбслуживание завершено."
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--removed 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 0 мин.Окончание: 02.01.2030, 00:00 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iОбслуживание не предусмотрено."
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--removed 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 0 мин.Окончание: 02.01.2030, 00:00 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iОбслуживание не предусмотрено."
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--cancelled 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 02.01.2030, 00:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iБронь отменена; обслуживание недоступно"
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--cancelled 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 02.01.2030, 00:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iБронь отменена; обслуживание недоступно"
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--practitioner 1440",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 02.01.2030, 00:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iСокращать обслуживание может хозяин или"
      }
    },
    {
      "name": "matrix takeroom-bookingservicing--practitioner 390",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "heading": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "21px",
          "color": "rgb(36, 36, 36)",
          "backgroundColor": "rgba(0, 0, 0, 0)",
          "boxSizing": "border-box"
        },
        "field": null,
        "button": null,
        "text": "Обслуживание комнатыТекущая длительность: 30 мин.Окончание: 02.01.2030, 00:30 · Europe/MoscowОбслуживание не оплачивается и не занимает время мастера.iСокращать обслуживание может хозяин или"
      }
    },
    {
      "name": "manager inspect",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "table": "<thead class=\"docblock-argstable-head\"><tr><th><span>Name</span></th><th><span>Control</span></th></tr></thead><tbody class=\"docblock-argstable-body\"><tr class=\"css-eaulyu\"><td class=\"css-4lbn0a\"><span class=\"css-in3yi3\">booking</span></td><td><div class=\"css-1rqsrhq\"><button aria-label=\"Edit booking as JSON\" role=\"switch\" aria-checked=\"false\" class=\"css-uxoess\" tabindex=\"0\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M13.854 2.146l-2-2a.5.5 0 00-.708 0l-1.5 1.5-8.995 8.995a.499.499 0 00-.143.268L.012 13.39a.495.495 0 00.135.463.5.5 0 00.462.134l2.482-.496a.495.495 0 00.267-.143l8.995-8.995 1.5-1.5a.5.5 0 000-.708zM12 3.293l.793-.793L11.5 1.207 10.707 2 12 3.293zm-2-.586L1.707 11 3 12.293 11.293 4 10 2.707zM1.137 12.863l.17-.849.679.679-.849.17z\" fill=\"currentColor\"></path></svg></button><div class=\"rejt-tree\"><div class=\"css-k6i788\"><button type=\"button\" aria-expanded=\"true\" id=\"root-booking--1-trigger\" aria-controls=\"root-booking--1-region\" class=\"rejt-accordion-button css-91thgh\">booking :</button><div role=\"group\" id=\"root-booking--1-region\" aria-labelledby=\"root-booking--1-trigger\" class=\"rejt-accordion-region css-6n7j50\"><span class=\"rejt-not-collapsed-delimiter\">{</span><button type=\"button\" class=\"rejt-plus-menu css-1vm0prb\" aria-label=\"add a new property to the object 'booking'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M7 3a.5.5 0 01.5.5v3h3a.5.5 0 010 1h-3v3a.5.5 0 01-1 0v-3h-3a.5.5 0 010-1h3v-3A.5.5 0 017 3z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M7 14A7 7 0 107 0a7 7 0 000 14zm0-1A6 6 0 107 1a6 6 0 000 12z\" fill=\"currentColor\"></path></svg></button><ul class=\"rejt-not-collapsed-list\"><li class=\"rejt-value-node\"><span class=\"rejt-name\">id : </span><span class=\"rejt-value\">\"10000000-0000-4000-8000-000000000001\"</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the property 'id' with value '10000000-0000-4000-8000-000000000001' from 'undefined'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></li><li class=\"rejt-value-node\"><span class=\"rejt-name\">roomId : </span><span class=\"rejt-value\">\"10000000-0000-4000-8000-000000000001\"</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the property 'roomId' with value '10000000-0000-4000-8000-000000000001' from 'undefined'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></li><li class=\"rejt-value-node\"><span class=\"rejt-name\">start : </span><span class=\"rejt-value\">2030-01-01T20:00:01.544Z</span></li><li class=\"rejt-value-node\"><span class=\"rejt-name\">end : </span><span class=\"rejt-value\">2030-01-01T21:00:01.544Z</span></li><li class=\"rejt-value-node\"><span class=\"rejt-name\">isCancelled : </span><span class=\"rejt-value\">false</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the property 'isCancelled' with value 'false' from 'undefined'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></li><li class=\"rejt-value-node\"><span class=\"rejt-name\">cancellation : </span><span class=\"rejt-value\">null</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the property 'cancellation' with value 'null' from 'undefined'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></li><li class=\"css-k6i788\"><button type=\"button\" aria-expanded=\"false\" id=\"quote-quote-0-trigger\" aria-controls=\"quote-quote-0-region\" class=\"rejt-accordion-button css-91thgh\">quote :</button><div role=\"group\" id=\"quote-quote-0-region\" aria-labelledby=\"quote-quote-0-trigger\" class=\"rejt-accordion-region css-6n7j50\"><span class=\"rejt-collapsed-value\">{...} 4 keys</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the object 'quote'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></div></li><li class=\"css-k6i788\"><button type=\"button\" aria-expanded=\"false\" id=\"terms-terms-0-trigger\" aria-controls=\"terms-terms-0-region\" class=\"rejt-accordion-button css-91thgh\">terms :</button><div role=\"group\" id=\"terms-terms-0-region\" aria-labelledby=\"terms-terms-0-trigger\" class=\"rejt-accordion-region css-6n7j50\"><span class=\"rejt-collapsed-value\">{...} 5 keys</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the object 'terms'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></div></li><li class=\"css-k6i788\"><button type=\"button\" aria-expanded=\"false\" id=\"snapshots-snapshots-0-trigger\" aria-controls=\"snapshots-snapshots-0-region\" class=\"rejt-accordion-button css-91thgh\">snapshots :</button><div role=\"group\" id=\"snapshots-snapshots-0-region\" aria-labelledby=\"snapshots-snapshots-0-trigger\" class=\"rejt-accordion-region css-6n7j50\"><span class=\"rejt-collapsed-value\">{...} 6 keys</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the object 'snapshots'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></div></li><li class=\"rejt-value-node\"><span class=\"rejt-name\">timezone : </span><span class=\"rejt-value\">\"Europe/Moscow\"</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the property 'timezone' with value 'Europe/Moscow' from 'undefined'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></li><li class=\"css-k6i788\"><button type=\"button\" aria-expanded=\"false\" id=\"locationContacts-locationContacts-0-trigger\" aria-controls=\"locationContacts-locationContacts-0-region\" class=\"rejt-accordion-button css-91thgh\">locationContacts :</button><div role=\"group\" id=\"locationContacts-locationContacts-0-region\" aria-labelledby=\"locationContacts-locationContacts-0-trigger\" class=\"rejt-accordion-region css-6n7j50\"><span class=\"rejt-collapsed-value\">{...} 5 keys</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the object 'locationContacts'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></div></li><li class=\"css-k6i788\"><button type=\"button\" aria-expanded=\"false\" id=\"practitionerContacts-practitionerContacts-0-trigger\" aria-controls=\"practitionerContacts-practitionerContacts-0-region\" class=\"rejt-accordion-button css-91thgh\">practitionerContacts :</button><div role=\"group\" id=\"practitionerContacts-practitionerContacts-0-region\" aria-labelledby=\"practitionerContacts-practitionerContacts-0-trigger\" class=\"rejt-accordion-region css-6n7j50\"><span class=\"rejt-collapsed-value\">{...} 5 keys</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the object 'practitionerContacts'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></div></li></ul><span class=\"rejt-not-collapsed-delimiter\">}</span><button type=\"button\" class=\"rejt-minus-menu css-1vm0prb\" aria-label=\"remove the object 'booking'\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 14 14\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.5 6.5a.5.5 0 000 1h7a.5.5 0 000-1h-7z\" fill=\"currentColor\"></path><path fill-rule=\"evenodd\" clip-rule=\"evenodd\" d=\"M14 7A7 7 0 110 7a7 7 0 0114 0zm-1 0A6 6 0 111 7a6 6 0 0112 0z\" fill=\"currentColor\"></path></svg></button></div></div></div></div></td></tr><tr class=\"css-eaulyu\"><td class=\"css-4lbn0a\"><span class=\"css-in3yi3\">isAdmin</span></td><td><label aria-disabled=\"false\" for=\"control-isAdmin\" aria-label=\"isAdmin\" class=\"css-1u2j7r0\"><input id=\"control-isAdmin\" type=\"checkbox\" role=\"switch\" name=\"isAdmin\"><span aria-hidden=\"true\">False</span><span aria-hidden=\"true\">True</span></label></td></tr></tbody>",
        "channel": true
      }
    }
  ],
  "fatal": [],
  "unknown": [],
  "pageErrors": [],
  "resourceErrors": [],
  "requests": [],
  "mapping": [
    {
      "title": "TakeRoom/Booking",
      "export": "Interval",
      "id": "takeroom-booking--interval",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Confirmed",
      "id": "takeroom-booking--confirmed",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LargeTotal",
      "id": "takeroom-booking--large-total",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Cancelled",
      "id": "takeroom-booking--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "ContactSafety",
      "id": "takeroom-booking--contact-safety",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LongDetails",
      "id": "takeroom-booking--long-details",
      "original": false
    },
    {
      "title": "TakeRoom/Booking",
      "export": "EmptyContacts",
      "id": "takeroom-booking--empty-contacts",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Ordinary",
      "id": "takeroom-bookingcancellation--ordinary",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Administrator",
      "id": "takeroom-bookingcancellation--administrator",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "History",
      "id": "takeroom-bookingcancellation--history",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "CancelledWithoutHistory",
      "id": "takeroom-bookingcancellation--cancelled-without-history",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "InProgress",
      "id": "takeroom-bookingcancellation--in-progress",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Finished",
      "id": "takeroom-bookingcancellation--finished",
      "original": false
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Future",
      "id": "takeroom-bookingservicing--future",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "InProgress",
      "id": "takeroom-bookingservicing--in-progress",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Finished",
      "id": "takeroom-bookingservicing--finished",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Removed",
      "id": "takeroom-bookingservicing--removed",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Cancelled",
      "id": "takeroom-bookingservicing--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Practitioner",
      "id": "takeroom-bookingservicing--practitioner",
      "original": true
    }
  ]
}
-->

## Browser run 2 — targeted behavior and actual manager Controls

Same direct SSH + Make/Docker command, stdin:
```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {BookingDetailsResponse,BookingCancellation,BookingServicingResponse,ApiError,BookingQuoteResult} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11c-booking-stories.md';
const previous=await readFile(report,'utf8');
const history=[...previous.matchAll(/<!-- K11C_RESULT\n([\s\S]*?)\n-->/g)].map(m=>JSON.parse(m[1]));
const outcomes=[], fatal=[], requests=[], pageErrors=[], resourceErrors=[], unknown=[];
const currentTime=Date.parse('2030-01-01T19:00:00.000Z');
const id='10000000-0000-4000-8000-000000000001';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const files=[
 ['apps/web/src/features/booking/ui/Booking.stories.js',['Interval','Confirmed','LargeTotal','Cancelled','ContactSafety','LongDetails','EmptyContacts']],
 ['apps/web/src/features/manage-bookings/ui/Bookings.stories.js',['Ordinary','Administrator','History','CancelledWithoutHistory','InProgress','Finished']],
 ['apps/web/src/features/manage-bookings/ui/Servicing.stories.js',['Future','InProgress','Finished','Removed','Cancelled','Practitioner']],
];
const mapping=[], fixtures={};
for(const [path,names] of files){
 const src=(await readFile(path,'utf8')).replace(/^import .*;\n/gm,'').replace('export default','const metadata =').replaceAll('export const','const');
 const symbols=['BookingDetailsResponse','BookingDetails','BookingForm','CancelBooking','ShortenServicing','createElement','useState','useEffect','useArgs','QueryClient','QueryClientProvider'];
 const result=Function(...symbols,src+'\nreturn {metadata,stories:{'+names.join(',')+'}, fixture:typeof fixture==="function"?fixture:null};')(BookingDetailsResponse,...symbols.slice(1).map(()=>()=>null));
 if(result.fixture)for(const state of ['Ordinary','History','Cancelled','InProgress','Finished','Removed','Future'])BookingDetailsResponse.parse(result.fixture(state));
 for(const name of names){
  const entry=Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.exportName===name)
   ??Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.id.endsWith('--'+name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase()));
  assert.ok(entry,'missing '+name);
  const args={...result.metadata.args,...result.stories[name].args};
  if(args.booking && name!=='ContactSafety')BookingDetailsResponse.parse(args.booking);
  mapping.push({title:result.metadata.title,export:name,id:entry.id,original:!['LongDetails','EmptyContacts','CancelledWithoutHistory'].includes(name)&&!(result.metadata.title.endsWith('Cancellation')&&['InProgress','Finished'].includes(name))});
  if(args.booking)fixtures[name]=args.booking;
 }
}
const base=BookingDetailsResponse.parse({...fixtures.Confirmed,start:new Date(currentTime+3600000).toISOString(),end:new Date(currentTime+7200000).toISOString()});
const causes=['ordinary','admin','owner_close','practitioner_hide','practitioner_block'];
const roles=['owner','practitioner','admin'];
const cancellation=BookingCancellation.parse({actorId:id,actorRole:'owner',cause:'ordinary',reason:'Проверенная причина',cancelledAt:new Date(currentTime).toISOString()});
const error=ApiError.parse({error:{code:'CONFLICT',message:'Проверочный конфликт'}});
const updates=[{...base,isCancelled:true,cancellation},{...base,terms:{...base.terms,tariff:null}}];
for(const cause of causes)for(const actorRole of roles)updates.push({...base,isCancelled:true,cancellation:{...cancellation,cause,actorRole,reason:'Длинная причина '.repeat(100)}});
for(const fixture of updates)BookingDetailsResponse.parse(fixture);
const responses=[0,15].map(servicingMinutes=>BookingServicingResponse.parse({bookingId:id,servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+servicingMinutes*60000).toISOString()}));
let server,browser,origin;
async function test(name,fn){
 const past=history.flatMap(r=>r.outcomes??[]).filter(x=>x.name===name);
 if(past.some(x=>x.status==='PASS'))return;
 if(past.filter(x=>x.status==='FAIL').length>=3){outcomes.push({name,status:'BLOCKED',reason:'Three prior failures'});return;}
 try{const evidence=await fn();outcomes.push({name,status:'PASS',attempt:past.length+1,evidence});}
 catch(e){outcomes.push({name,status:'FAIL',attempt:past.length+1,error:String(e.stack)});}
 console.log(name+': '+outcomes.at(-1).status);
}
async function open(story,{width=1440,manager=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);
 const localErrors=[],localResources=[];
 page.on('pageerror',e=>{localErrors.push(String(e));pageErrors.push(String(e));});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/')){localResources.push(r.url()+':'+r.status());resourceErrors.push(r.url()+':'+r.status());}});
 const state={mode:'success',pending:null,calls:[],localErrors,localResources};
 await ctx.route('**/api/v1/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  try{
   const call={method:req.method(),path,body:req.postDataJSON()};requests.push(call);state.calls.push(call);
   if(req.method()!=='POST'||![`/api/v1/bookings/${id}/cancellation`,`/api/v1/bookings/${id}/servicing`].includes(path)){unknown.push(call);return await route.abort();}
   if(state.mode==='pending')await new Promise(r=>state.pending=r);
   if(state.mode==='error'||state.mode==='conflict')return await route.fulfill({status:state.mode==='error'?500:409,json:error});
   const json=path.endsWith('cancellation')?BookingCancellation.parse({...cancellation,reason:call.body.reason}):BookingServicingResponse.parse({bookingId:id,servicingMinutes:call.body.servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+call.body.servicingMinutes*60000).toISOString()});
   await route.fulfill({json});
  }catch(e){fatal.push('route: '+e);await route.abort();}
 });
 await page.clock.install({time:currentTime});
 await page.goto(origin+(manager?'/?path=/story/'+story:'/iframe.html?id='+story+'&viewMode=story'));
 const frame=manager?page.frameLocator('#storybook-preview-iframe'):page;
 const scope=frame.locator('#storybook-root');
 await scope.locator('h1,h2,[role="alert"],[role="status"]').first().waitFor();
 return {ctx,page,frame,scope,state};
}
async function args(e,story,updated){
 await e.page.evaluate(({story,updated})=>window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:story,updatedArgs:updated}),{story,updated});
 await e.page.waitForTimeout(150);
}
function sid(title,name){return mapping.find(m=>m.title===title&&m.export===name).id;}
async function close(e){if(e.state.pending){e.state.mode='success';e.state.pending();}await e.ctx.close();}
async function visual(e){
 const data=await e.scope.evaluate(root=>{
  const html=document.documentElement,heading=root.querySelector('h1,h2'),field=root.querySelector('textarea,input[type=number]'),button=root.querySelector('button[type=submit]');
  const style=el=>el?Object.fromEntries(['fontFamily','fontSize','color','backgroundColor','boxSizing'].map(p=>[p,getComputedStyle(el)[p]])):null;
  return {overflow:html.scrollWidth>innerWidth+1,heading:style(heading),field:style(field),button:style(button),text:root.textContent};
 });
 assert.equal(data.overflow,false);assert.deepEqual(e.state.localErrors,[]);assert.deepEqual(e.state.localResources,[]);
 if(data.heading){assert.match(data.heading.fontFamily,/Segoe UI/);assert.equal(data.heading.boxSizing,'border-box');assert.equal(data.heading.color,'rgb(36, 36, 36)');}
 if(data.field){assert.match(data.field.fontFamily,/Segoe UI/);assert.equal(data.field.boxSizing,'border-box');assert.equal(data.field.color,'rgb(36, 36, 36)');}
 if(data.button){assert.match(data.button.fontFamily,/Segoe UI/);assert.equal(data.button.boxSizing,'border-box');}
 return data;
}
try{
 server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://local').pathname;assert.ok(!p.startsWith('/api/'));const file=resolve(root,'.'+(p==='/'?'/index.html':p));assert.ok(file.startsWith(root+'/'));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 const cancellationId=sid('TakeRoom/BookingCancellation','Ordinary'),servicingId=sid('TakeRoom/BookingServicing','Future');
 await test('details semantics timezone and controls args',async()=>{
  const story=sid('TakeRoom/Booking','Confirmed'),e=await open(story,{width:390});
  try{
   const text=await e.scope.textContent();
   for(const value of ['Кабинет массажа','Пространство','На Арбате','Анна','Москва, Арбат, 1','01.01.2030 23:00','02.01.2030 01:00','Максимальная: 1440','Контакты не указаны'])assert.ok(text.includes(value),value);
   assert.equal(await e.scope.locator('a[href^="tel:"]').count(),1);
   await args(e,story,{booking:{...fixtures.Confirmed,isCancelled:true}});
   assert.match(await e.scope.textContent(),/Бронь отменена/);assert.match(await e.scope.textContent(),/01.01.2030 23:00/);
   await args(e,story,{booking:{...fixtures.Confirmed,terms:{...fixtures.Confirmed.terms,tariff:null}}});
   assert.doesNotMatch(await e.scope.textContent(),/Сохранённый тариф:/);
   return {timezone:'America/Los_Angeles browser; Europe/Moscow booking',intervalPreserved:true};
  }finally{await close(e);}
 });
 for(const [admin,boundary] of [[false,'start'],[true,'end']])await test('cancellation exact '+boundary,async()=>{
  const e=await open(cancellationId);
  try{
   await args(e,cancellationId,{booking:base,isAdmin:admin});
   await e.page.clock.setFixedTime(Date.parse(base[boundary])-1);
   await e.page.clock.runFor(1000);
   assert.equal(await e.scope.locator('textarea').count(),1);
   await e.page.clock.setFixedTime(Date.parse(base[boundary]));
   await e.page.clock.runFor(1000);
   assert.equal(await e.scope.locator('textarea').count(),0);
   assert.match(await e.scope.textContent(),admin?/Завершённую бронь нельзя отменить/:/Отмена доступна только до начала аренды/);
   return {before:true,exact:true,calls:e.state.calls};
  }finally{await close(e);}
 });
 await test('cancellation all causes roles long history',async()=>{
  const e=await open(cancellationId,{width:390});
  try{
   const labels=['Отмена участником','Отмена администратором','Закрытие комнаты или локации','Скрытие страницы мастера','Блокировка мастера'];
   const roleLabels=['Хозяин','Мастер','Администратор'];
   for(const fixture of updates.slice(2)){
    await args(e,cancellationId,{booking:fixture});
    const text=await e.scope.textContent();
    assert.ok(text.includes(labels[causes.indexOf(fixture.cancellation.cause)]));
    assert.ok(text.includes(roleLabels[roles.indexOf(fixture.cancellation.actorRole)]));
    assert.ok(text.includes(fixture.cancellation.reason));assert.equal(await e.scope.locator('textarea').count(),0);
    await visual(e);
   }
   return {combinations:15};
  }finally{await close(e);}
 });
 await test('cancellation native validation keyboard pending error retry',async()=>{
  const e=await open(cancellationId);
  try{
   const field=e.scope.locator('#booking-cancellation-reason'),button=e.scope.getByRole('button',{name:'Отменить бронь'});
   assert.equal(await field.getAttribute('required'),'');assert.equal(await field.getAttribute('maxlength'),'2000');
   assert.equal(await field.evaluate(el=>el.labels?.length),1);
   assert.equal(await field.evaluate(el=>el.checkValidity()),false);
   await field.fill('   ');assert.equal(await button.isDisabled(),true);
   await field.press('Enter');assert.equal(e.state.calls.length,0);
   await field.fill('Причина с пробелами по краям ');
   await field.focus();await field.press('Tab');
   assert.equal(await button.evaluate(el=>document.activeElement===el),true);
   const focus=await button.evaluate(el=>({width:getComputedStyle(el).outlineWidth,style:getComputedStyle(el).outlineStyle}));
   assert.notEqual(focus.style,'none');assert.notEqual(focus.width,'0px');
   e.state.mode='pending';await button.press('Enter');
   await e.page.waitForFunction(()=>document.querySelector('#booking-cancellation-reason')?.disabled);
   assert.equal(e.state.calls.length,1);assert.equal(await button.isDisabled(),true);
   await e.scope.locator('form').evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
   assert.equal(e.state.calls.length,1);
   e.state.mode='error';e.state.pending();e.state.pending=null;
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   e.state.mode='success';await button.click();
   await e.page.waitForFunction(()=>!document.querySelector('#booking-cancellation-reason')?.disabled);
   assert.equal(e.state.calls.length,2);
   for(const call of e.state.calls)assert.deepEqual(call,{method:'POST',path:'/api/v1/bookings/'+id+'/cancellation',body:{reason:'Причина с пробелами по краям '}});
   assert.equal(await e.scope.locator('textarea').count(),1);
   await args(e,cancellationId,{booking:{...base,isCancelled:true,cancellation}});
   await e.scope.getByRole('region',{name:'История отмены'}).waitFor();
   return {requests:e.state.calls,focus,history:'Explicit args update after success; no mounted query/refetch'};
  }finally{await close(e);}
 });
 for(const value of ['', '-15','7','30','45'])await test('servicing invalid '+JSON.stringify(value),async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes');await field.fill(value);
   assert.equal(await field.evaluate(el=>el.checkValidity()),false);
   await e.scope.getByRole('button',{name:'Сократить обслуживание'}).click();
   assert.equal(e.state.calls.length,0);return {value,noPOST:true};
  }finally{await close(e);}
 });
 for(const minutes of [15,0])await test('servicing pending success '+minutes,async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes'),button=e.scope.getByRole('button',{name:'Сократить обслуживание'});
   assert.equal(await field.inputValue(),'15');
   assert.equal(await field.getAttribute('min'),'0');assert.equal(await field.getAttribute('max'),'15');assert.equal(await field.getAttribute('step'),'15');assert.equal(await field.getAttribute('required'),'');
   assert.equal(await field.evaluate(el=>el.labels?.length),1);
   await field.fill(String(minutes));e.state.mode='pending';
   await field.focus();await field.press('Tab');assert.equal(await button.evaluate(el=>document.activeElement===el),true);
   const focus=await button.evaluate(el=>getComputedStyle(el).outlineStyle);assert.notEqual(focus,'none');
   await button.press('Enter');
   await e.page.waitForFunction(()=>document.querySelector('#servicing-minutes')?.disabled);
   assert.equal(await button.isDisabled(),true);assert.equal(e.state.calls.length,1);
   await e.scope.locator('form').evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
   assert.equal(e.state.calls.length,1);
   e.state.mode='success';e.state.pending();e.state.pending=null;
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   assert.deepEqual(e.state.calls[0],{method:'POST',path:'/api/v1/bookings/'+id+'/servicing',body:{servicingMinutes:minutes}});
   await field.fill(minutes===0?'15':'0');assert.equal(await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).count(),0);
   await args(e,servicingId,{booking:{...base,quote:{...base.quote,servicingMinutes:minutes}}});
   assert.match(await e.scope.textContent(),new RegExp('Текущая длительность: '+minutes+' мин'));
   return {requests:e.state.calls,focus,props:'Explicit args update, not refetch'};
  }finally{await close(e);}
 });
 for(const mode of ['error','conflict'])await test('servicing '+mode+' edit reset retry',async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes'),button=e.scope.getByRole('button',{name:'Сократить обслуживание'});
   e.state.mode=mode;await button.click();
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   assert.match(await e.scope.textContent(),/Проверьте актуальную длительность перед повтором/);
   await field.fill('0');assert.equal(await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).count(),0);
   e.state.mode='success';await button.click();
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   assert.equal(e.state.calls.length,2);
   return {requests:e.state.calls};
  }finally{await close(e);}
 });
 await test('servicing exact end timezone midnight and readonly',async()=>{
  const e=await open(servicingId);
  try{
   const booking={...base,start:'2030-01-01T19:30:00.000Z',end:'2030-01-01T20:45:00.000Z'};
   BookingDetailsResponse.parse(booking);
   await args(e,servicingId,{booking});
   assert.match(await e.scope.textContent(),/02.01.2030, 00:15/);
   const end=Date.parse(booking.end)+1800000;
   await e.page.clock.setFixedTime(end-1);await e.page.clock.runFor(1000);assert.equal(await e.scope.locator('input').count(),1);
   await e.page.clock.setFixedTime(end);await e.page.clock.runFor(1000);assert.equal(await e.scope.locator('input').count(),0);
   assert.match(await e.scope.textContent(),/Обслуживание завершено/);
   await args(e,servicingId,{canEdit:false});assert.match(await e.scope.textContent(),/может хозяин или администратор/);
   return {before:true,exact:true};
  }finally{await close(e);}
 });
 await test('manager real Controls booking isAdmin cache stable',async()=>{
  const story=cancellationId,e=await open(story,{manager:true});
  try{
   await e.page.getByRole('tab',{name:/Controls/}).click();
   await e.page.locator('#control-isAdmin').focus();await e.page.keyboard.press('Space');
   await e.scope.getByRole('heading',{name:'Отмена администратором'}).waitFor();
   const field=e.scope.locator('#booking-cancellation-reason');await field.fill('Сохранённый черновик');
   e.state.mode='pending';await e.scope.getByRole('button',{name:'Отменить бронь'}).click();
   await e.page.locator('#control-isAdmin').focus();await e.page.keyboard.press('Space');
   await e.scope.getByRole('heading',{name:'Отмена брони',exact:true}).waitFor();
   assert.equal(await field.inputValue(),'Сохранённый черновик');assert.equal(await field.isDisabled(),true);
   assert.equal(e.state.calls.length,1);e.state.mode='error';e.state.pending();e.state.pending=null;
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   const row=e.page.locator('tr').filter({has:e.page.getByRole('switch',{name:'Edit booking as JSON'})});
   await e.page.getByRole('switch',{name:'Edit booking as JSON'}).click();
   const edit=row.locator('textarea');await edit.fill(JSON.stringify({...base,isCancelled:true,cancellation}));await edit.press('Tab');
   await e.scope.getByRole('region',{name:'История отмены'}).waitFor();
   return {realManager:true,draftAndPendingSurviveControls:true,bookingChangesHistory:true};
  }finally{await close(e);}
 });
 await test('manager real Controls canEdit and booking',async()=>{
  const e=await open(servicingId,{manager:true});
  try{
   await e.page.getByRole('tab',{name:/Controls/}).click();
   await e.page.locator('#control-canEdit').focus();await e.page.keyboard.press('Space');
   await e.scope.getByText('Сокращать обслуживание может хозяин или администратор.',{exact:true}).waitFor();
   assert.equal(await e.scope.locator('input').count(),0);
   await e.page.locator('#control-canEdit').focus();await e.page.keyboard.press('Space');await e.scope.locator('#servicing-minutes').waitFor();
   const row=e.page.locator('tr').filter({has:e.page.getByRole('switch',{name:'Edit booking as JSON'})});
   await e.page.getByRole('switch',{name:'Edit booking as JSON'}).click();
   const edit=row.locator('textarea');await edit.fill(JSON.stringify({...base,quote:{...base.quote,servicingMinutes:0}}));await edit.press('Tab');
   await e.scope.getByText('Обслуживание не предусмотрено.',{exact:true}).waitFor();
   return {realManager:true,canEdit:true,booking:true};
  }finally{await close(e);}
 });

}catch(e){fatal.push(String(e.stack));}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 const result={outcomes,fatal,unknown,pageErrors,resourceErrors,requests,mapping};
 await appendFile(report,'\n<!-- K11C_RESULT\n'+JSON.stringify(result,null,2)+'\n-->\n');
 console.log(JSON.stringify({outcomes:outcomes.map(({name,status,error})=>({name,status,error})),fatal,unknown}));
}

NODE
```

<!-- K11C_RESULT
{
  "outcomes": [
    {
      "name": "details semantics timezone and controls args",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "timezone": "America/Los_Angeles browser; Europe/Moscow booking",
        "intervalPreserved": true
      }
    },
    {
      "name": "cancellation exact start",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "before": true,
        "exact": true,
        "calls": []
      }
    },
    {
      "name": "cancellation exact end",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "before": true,
        "exact": true,
        "calls": []
      }
    },
    {
      "name": "cancellation all causes roles long history",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "combinations": 15
      }
    },
    {
      "name": "cancellation native validation keyboard pending error retry",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "requests": [
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation",
            "body": {
              "reason": "Причина с пробелами по краям "
            }
          },
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation",
            "body": {
              "reason": "Причина с пробелами по краям "
            }
          }
        ],
        "focus": {
          "width": "3px",
          "style": "solid"
        },
        "history": "Explicit args update after success; no mounted query/refetch"
      }
    },
    {
      "name": "servicing invalid \"\"",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "value": "",
        "noPOST": true
      }
    },
    {
      "name": "servicing invalid \"-15\"",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "value": "-15",
        "noPOST": true
      }
    },
    {
      "name": "servicing invalid \"7\"",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "value": "7",
        "noPOST": true
      }
    },
    {
      "name": "servicing invalid \"30\"",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "value": "30",
        "noPOST": true
      }
    },
    {
      "name": "servicing invalid \"45\"",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "value": "45",
        "noPOST": true
      }
    },
    {
      "name": "servicing pending success 15",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "requests": [
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
            "body": {
              "servicingMinutes": 15
            }
          }
        ],
        "focus": "solid",
        "props": "Explicit args update, not refetch"
      }
    },
    {
      "name": "servicing pending success 0",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "requests": [
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
            "body": {
              "servicingMinutes": 0
            }
          }
        ],
        "focus": "solid",
        "props": "Explicit args update, not refetch"
      }
    },
    {
      "name": "servicing error edit reset retry",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "requests": [
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
            "body": {
              "servicingMinutes": 15
            }
          },
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
            "body": {
              "servicingMinutes": 0
            }
          }
        ]
      }
    },
    {
      "name": "servicing conflict edit reset retry",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "requests": [
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
            "body": {
              "servicingMinutes": 15
            }
          },
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
            "body": {
              "servicingMinutes": 0
            }
          }
        ]
      }
    },
    {
      "name": "servicing exact end timezone midnight and readonly",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "before": true,
        "exact": true
      }
    },
    {
      "name": "manager real Controls booking isAdmin cache stable",
      "status": "FAIL",
      "attempt": 1,
      "error": "locator.waitFor: Timeout 6000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-preview-iframe').contentFrame().locator('#storybook-root').getByRole('heading', { name: 'Отмена брони', exact: true }) to be visible\n\n    at /workspace/[eval1]:248:72\n    at async test (/workspace/[eval1]:51:21)\n    at async file:///workspace/[eval1]:239:2"
    },
    {
      "name": "manager real Controls canEdit and booking",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "realManager": true,
        "canEdit": true,
        "booking": true
      }
    }
  ],
  "fatal": [],
  "unknown": [],
  "pageErrors": [],
  "resourceErrors": [],
  "requests": [
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation",
      "body": {
        "reason": "Причина с пробелами по краям "
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation",
      "body": {
        "reason": "Причина с пробелами по краям "
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
      "body": {
        "servicingMinutes": 15
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
      "body": {
        "servicingMinutes": 0
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
      "body": {
        "servicingMinutes": 15
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
      "body": {
        "servicingMinutes": 0
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
      "body": {
        "servicingMinutes": 15
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
      "body": {
        "servicingMinutes": 0
      }
    },
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation",
      "body": {
        "reason": "Сохранённый черновик"
      }
    }
  ],
  "mapping": [
    {
      "title": "TakeRoom/Booking",
      "export": "Interval",
      "id": "takeroom-booking--interval",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Confirmed",
      "id": "takeroom-booking--confirmed",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LargeTotal",
      "id": "takeroom-booking--large-total",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Cancelled",
      "id": "takeroom-booking--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "ContactSafety",
      "id": "takeroom-booking--contact-safety",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LongDetails",
      "id": "takeroom-booking--long-details",
      "original": false
    },
    {
      "title": "TakeRoom/Booking",
      "export": "EmptyContacts",
      "id": "takeroom-booking--empty-contacts",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Ordinary",
      "id": "takeroom-bookingcancellation--ordinary",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Administrator",
      "id": "takeroom-bookingcancellation--administrator",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "History",
      "id": "takeroom-bookingcancellation--history",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "CancelledWithoutHistory",
      "id": "takeroom-bookingcancellation--cancelled-without-history",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "InProgress",
      "id": "takeroom-bookingcancellation--in-progress",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Finished",
      "id": "takeroom-bookingcancellation--finished",
      "original": false
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Future",
      "id": "takeroom-bookingservicing--future",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "InProgress",
      "id": "takeroom-bookingservicing--in-progress",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Finished",
      "id": "takeroom-bookingservicing--finished",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Removed",
      "id": "takeroom-bookingservicing--removed",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Cancelled",
      "id": "takeroom-bookingservicing--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Practitioner",
      "id": "takeroom-bookingservicing--practitioner",
      "original": true
    }
  ]
}
-->

## Browser run 3 — retry only failed manager case

Run 2: 16 targeted cases passed; isAdmin second keyboard toggle did not change heading while mutation pending (case attempt 1). Use visible manager label click; source remains frozen. History-based runner skips all passed cases.

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {BookingDetailsResponse,BookingCancellation,BookingServicingResponse,ApiError,BookingQuoteResult} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11c-booking-stories.md';
const previous=await readFile(report,'utf8');
const history=[...previous.matchAll(/<!-- K11C_RESULT\n([\s\S]*?)\n-->/g)].map(m=>JSON.parse(m[1]));
const outcomes=[], fatal=[], requests=[], pageErrors=[], resourceErrors=[], unknown=[];
const currentTime=Date.parse('2030-01-01T19:00:00.000Z');
const id='10000000-0000-4000-8000-000000000001';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const files=[
 ['apps/web/src/features/booking/ui/Booking.stories.js',['Interval','Confirmed','LargeTotal','Cancelled','ContactSafety','LongDetails','EmptyContacts']],
 ['apps/web/src/features/manage-bookings/ui/Bookings.stories.js',['Ordinary','Administrator','History','CancelledWithoutHistory','InProgress','Finished']],
 ['apps/web/src/features/manage-bookings/ui/Servicing.stories.js',['Future','InProgress','Finished','Removed','Cancelled','Practitioner']],
];
const mapping=[], fixtures={};
for(const [path,names] of files){
 const src=(await readFile(path,'utf8')).replace(/^import .*;\n/gm,'').replace('export default','const metadata =').replaceAll('export const','const');
 const symbols=['BookingDetailsResponse','BookingDetails','BookingForm','CancelBooking','ShortenServicing','createElement','useState','useEffect','useArgs','QueryClient','QueryClientProvider'];
 const result=Function(...symbols,src+'\nreturn {metadata,stories:{'+names.join(',')+'}, fixture:typeof fixture==="function"?fixture:null};')(BookingDetailsResponse,...symbols.slice(1).map(()=>()=>null));
 if(result.fixture)for(const state of ['Ordinary','History','Cancelled','InProgress','Finished','Removed','Future'])BookingDetailsResponse.parse(result.fixture(state));
 for(const name of names){
  const entry=Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.exportName===name)
   ??Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.id.endsWith('--'+name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase()));
  assert.ok(entry,'missing '+name);
  const args={...result.metadata.args,...result.stories[name].args};
  if(args.booking && name!=='ContactSafety')BookingDetailsResponse.parse(args.booking);
  mapping.push({title:result.metadata.title,export:name,id:entry.id,original:!['LongDetails','EmptyContacts','CancelledWithoutHistory'].includes(name)&&!(result.metadata.title.endsWith('Cancellation')&&['InProgress','Finished'].includes(name))});
  if(args.booking)fixtures[name]=args.booking;
 }
}
const base=BookingDetailsResponse.parse({...fixtures.Confirmed,start:new Date(currentTime+3600000).toISOString(),end:new Date(currentTime+7200000).toISOString()});
const causes=['ordinary','admin','owner_close','practitioner_hide','practitioner_block'];
const roles=['owner','practitioner','admin'];
const cancellation=BookingCancellation.parse({actorId:id,actorRole:'owner',cause:'ordinary',reason:'Проверенная причина',cancelledAt:new Date(currentTime).toISOString()});
const error=ApiError.parse({error:{code:'CONFLICT',message:'Проверочный конфликт'}});
const updates=[{...base,isCancelled:true,cancellation},{...base,terms:{...base.terms,tariff:null}}];
for(const cause of causes)for(const actorRole of roles)updates.push({...base,isCancelled:true,cancellation:{...cancellation,cause,actorRole,reason:'Длинная причина '.repeat(100)}});
for(const fixture of updates)BookingDetailsResponse.parse(fixture);
const responses=[0,15].map(servicingMinutes=>BookingServicingResponse.parse({bookingId:id,servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+servicingMinutes*60000).toISOString()}));
let server,browser,origin;
async function test(name,fn){
 const past=history.flatMap(r=>r.outcomes??[]).filter(x=>x.name===name);
 if(past.some(x=>x.status==='PASS'))return;
 if(past.filter(x=>x.status==='FAIL').length>=3){outcomes.push({name,status:'BLOCKED',reason:'Three prior failures'});return;}
 try{const evidence=await fn();outcomes.push({name,status:'PASS',attempt:past.length+1,evidence});}
 catch(e){outcomes.push({name,status:'FAIL',attempt:past.length+1,error:String(e.stack)});}
 console.log(name+': '+outcomes.at(-1).status);
}
async function open(story,{width=1440,manager=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);
 const localErrors=[],localResources=[];
 page.on('pageerror',e=>{localErrors.push(String(e));pageErrors.push(String(e));});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/')){localResources.push(r.url()+':'+r.status());resourceErrors.push(r.url()+':'+r.status());}});
 const state={mode:'success',pending:null,calls:[],localErrors,localResources};
 await ctx.route('**/api/v1/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  try{
   const call={method:req.method(),path,body:req.postDataJSON()};requests.push(call);state.calls.push(call);
   if(req.method()!=='POST'||![`/api/v1/bookings/${id}/cancellation`,`/api/v1/bookings/${id}/servicing`].includes(path)){unknown.push(call);return await route.abort();}
   if(state.mode==='pending')await new Promise(r=>state.pending=r);
   if(state.mode==='error'||state.mode==='conflict')return await route.fulfill({status:state.mode==='error'?500:409,json:error});
   const json=path.endsWith('cancellation')?BookingCancellation.parse({...cancellation,reason:call.body.reason}):BookingServicingResponse.parse({bookingId:id,servicingMinutes:call.body.servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+call.body.servicingMinutes*60000).toISOString()});
   await route.fulfill({json});
  }catch(e){fatal.push('route: '+e);await route.abort();}
 });
 await page.clock.install({time:currentTime});
 await page.goto(origin+(manager?'/?path=/story/'+story:'/iframe.html?id='+story+'&viewMode=story'));
 const frame=manager?page.frameLocator('#storybook-preview-iframe'):page;
 const scope=frame.locator('#storybook-root');
 await scope.locator('h1,h2,[role="alert"],[role="status"]').first().waitFor();
 return {ctx,page,frame,scope,state};
}
async function args(e,story,updated){
 await e.page.evaluate(({story,updated})=>window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:story,updatedArgs:updated}),{story,updated});
 await e.page.waitForTimeout(150);
}
function sid(title,name){return mapping.find(m=>m.title===title&&m.export===name).id;}
async function close(e){if(e.state.pending){e.state.mode='success';e.state.pending();}await e.ctx.close();}
async function visual(e){
 const data=await e.scope.evaluate(root=>{
  const html=document.documentElement,heading=root.querySelector('h1,h2'),field=root.querySelector('textarea,input[type=number]'),button=root.querySelector('button[type=submit]');
  const style=el=>el?Object.fromEntries(['fontFamily','fontSize','color','backgroundColor','boxSizing'].map(p=>[p,getComputedStyle(el)[p]])):null;
  return {overflow:html.scrollWidth>innerWidth+1,heading:style(heading),field:style(field),button:style(button),text:root.textContent};
 });
 assert.equal(data.overflow,false);assert.deepEqual(e.state.localErrors,[]);assert.deepEqual(e.state.localResources,[]);
 if(data.heading){assert.match(data.heading.fontFamily,/Segoe UI/);assert.equal(data.heading.boxSizing,'border-box');assert.equal(data.heading.color,'rgb(36, 36, 36)');}
 if(data.field){assert.match(data.field.fontFamily,/Segoe UI/);assert.equal(data.field.boxSizing,'border-box');assert.equal(data.field.color,'rgb(36, 36, 36)');}
 if(data.button){assert.match(data.button.fontFamily,/Segoe UI/);assert.equal(data.button.boxSizing,'border-box');}
 return data;
}
try{
 server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://local').pathname;assert.ok(!p.startsWith('/api/'));const file=resolve(root,'.'+(p==='/'?'/index.html':p));assert.ok(file.startsWith(root+'/'));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 const cancellationId=sid('TakeRoom/BookingCancellation','Ordinary'),servicingId=sid('TakeRoom/BookingServicing','Future');
 await test('details semantics timezone and controls args',async()=>{
  const story=sid('TakeRoom/Booking','Confirmed'),e=await open(story,{width:390});
  try{
   const text=await e.scope.textContent();
   for(const value of ['Кабинет массажа','Пространство','На Арбате','Анна','Москва, Арбат, 1','01.01.2030 23:00','02.01.2030 01:00','Максимальная: 1440','Контакты не указаны'])assert.ok(text.includes(value),value);
   assert.equal(await e.scope.locator('a[href^="tel:"]').count(),1);
   await args(e,story,{booking:{...fixtures.Confirmed,isCancelled:true}});
   assert.match(await e.scope.textContent(),/Бронь отменена/);assert.match(await e.scope.textContent(),/01.01.2030 23:00/);
   await args(e,story,{booking:{...fixtures.Confirmed,terms:{...fixtures.Confirmed.terms,tariff:null}}});
   assert.doesNotMatch(await e.scope.textContent(),/Сохранённый тариф:/);
   return {timezone:'America/Los_Angeles browser; Europe/Moscow booking',intervalPreserved:true};
  }finally{await close(e);}
 });
 for(const [admin,boundary] of [[false,'start'],[true,'end']])await test('cancellation exact '+boundary,async()=>{
  const e=await open(cancellationId);
  try{
   await args(e,cancellationId,{booking:base,isAdmin:admin});
   await e.page.clock.setFixedTime(Date.parse(base[boundary])-1);
   await e.page.clock.runFor(1000);
   assert.equal(await e.scope.locator('textarea').count(),1);
   await e.page.clock.setFixedTime(Date.parse(base[boundary]));
   await e.page.clock.runFor(1000);
   assert.equal(await e.scope.locator('textarea').count(),0);
   assert.match(await e.scope.textContent(),admin?/Завершённую бронь нельзя отменить/:/Отмена доступна только до начала аренды/);
   return {before:true,exact:true,calls:e.state.calls};
  }finally{await close(e);}
 });
 await test('cancellation all causes roles long history',async()=>{
  const e=await open(cancellationId,{width:390});
  try{
   const labels=['Отмена участником','Отмена администратором','Закрытие комнаты или локации','Скрытие страницы мастера','Блокировка мастера'];
   const roleLabels=['Хозяин','Мастер','Администратор'];
   for(const fixture of updates.slice(2)){
    await args(e,cancellationId,{booking:fixture});
    const text=await e.scope.textContent();
    assert.ok(text.includes(labels[causes.indexOf(fixture.cancellation.cause)]));
    assert.ok(text.includes(roleLabels[roles.indexOf(fixture.cancellation.actorRole)]));
    assert.ok(text.includes(fixture.cancellation.reason));assert.equal(await e.scope.locator('textarea').count(),0);
    await visual(e);
   }
   return {combinations:15};
  }finally{await close(e);}
 });
 await test('cancellation native validation keyboard pending error retry',async()=>{
  const e=await open(cancellationId);
  try{
   const field=e.scope.locator('#booking-cancellation-reason'),button=e.scope.getByRole('button',{name:'Отменить бронь'});
   assert.equal(await field.getAttribute('required'),'');assert.equal(await field.getAttribute('maxlength'),'2000');
   assert.equal(await field.evaluate(el=>el.labels?.length),1);
   assert.equal(await field.evaluate(el=>el.checkValidity()),false);
   await field.fill('   ');assert.equal(await button.isDisabled(),true);
   await field.press('Enter');assert.equal(e.state.calls.length,0);
   await field.fill('Причина с пробелами по краям ');
   await field.focus();await field.press('Tab');
   assert.equal(await button.evaluate(el=>document.activeElement===el),true);
   const focus=await button.evaluate(el=>({width:getComputedStyle(el).outlineWidth,style:getComputedStyle(el).outlineStyle}));
   assert.notEqual(focus.style,'none');assert.notEqual(focus.width,'0px');
   e.state.mode='pending';await button.press('Enter');
   await e.page.waitForFunction(()=>document.querySelector('#booking-cancellation-reason')?.disabled);
   assert.equal(e.state.calls.length,1);assert.equal(await button.isDisabled(),true);
   await e.scope.locator('form').evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
   assert.equal(e.state.calls.length,1);
   e.state.mode='error';e.state.pending();e.state.pending=null;
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   e.state.mode='success';await button.click();
   await e.page.waitForFunction(()=>!document.querySelector('#booking-cancellation-reason')?.disabled);
   assert.equal(e.state.calls.length,2);
   for(const call of e.state.calls)assert.deepEqual(call,{method:'POST',path:'/api/v1/bookings/'+id+'/cancellation',body:{reason:'Причина с пробелами по краям '}});
   assert.equal(await e.scope.locator('textarea').count(),1);
   await args(e,cancellationId,{booking:{...base,isCancelled:true,cancellation}});
   await e.scope.getByRole('region',{name:'История отмены'}).waitFor();
   return {requests:e.state.calls,focus,history:'Explicit args update after success; no mounted query/refetch'};
  }finally{await close(e);}
 });
 for(const value of ['', '-15','7','30','45'])await test('servicing invalid '+JSON.stringify(value),async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes');await field.fill(value);
   assert.equal(await field.evaluate(el=>el.checkValidity()),false);
   await e.scope.getByRole('button',{name:'Сократить обслуживание'}).click();
   assert.equal(e.state.calls.length,0);return {value,noPOST:true};
  }finally{await close(e);}
 });
 for(const minutes of [15,0])await test('servicing pending success '+minutes,async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes'),button=e.scope.getByRole('button',{name:'Сократить обслуживание'});
   assert.equal(await field.inputValue(),'15');
   assert.equal(await field.getAttribute('min'),'0');assert.equal(await field.getAttribute('max'),'15');assert.equal(await field.getAttribute('step'),'15');assert.equal(await field.getAttribute('required'),'');
   assert.equal(await field.evaluate(el=>el.labels?.length),1);
   await field.fill(String(minutes));e.state.mode='pending';
   await field.focus();await field.press('Tab');assert.equal(await button.evaluate(el=>document.activeElement===el),true);
   const focus=await button.evaluate(el=>getComputedStyle(el).outlineStyle);assert.notEqual(focus,'none');
   await button.press('Enter');
   await e.page.waitForFunction(()=>document.querySelector('#servicing-minutes')?.disabled);
   assert.equal(await button.isDisabled(),true);assert.equal(e.state.calls.length,1);
   await e.scope.locator('form').evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
   assert.equal(e.state.calls.length,1);
   e.state.mode='success';e.state.pending();e.state.pending=null;
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   assert.deepEqual(e.state.calls[0],{method:'POST',path:'/api/v1/bookings/'+id+'/servicing',body:{servicingMinutes:minutes}});
   await field.fill(minutes===0?'15':'0');assert.equal(await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).count(),0);
   await args(e,servicingId,{booking:{...base,quote:{...base.quote,servicingMinutes:minutes}}});
   assert.match(await e.scope.textContent(),new RegExp('Текущая длительность: '+minutes+' мин'));
   return {requests:e.state.calls,focus,props:'Explicit args update, not refetch'};
  }finally{await close(e);}
 });
 for(const mode of ['error','conflict'])await test('servicing '+mode+' edit reset retry',async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes'),button=e.scope.getByRole('button',{name:'Сократить обслуживание'});
   e.state.mode=mode;await button.click();
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   assert.match(await e.scope.textContent(),/Проверьте актуальную длительность перед повтором/);
   await field.fill('0');assert.equal(await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).count(),0);
   e.state.mode='success';await button.click();
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   assert.equal(e.state.calls.length,2);
   return {requests:e.state.calls};
  }finally{await close(e);}
 });
 await test('servicing exact end timezone midnight and readonly',async()=>{
  const e=await open(servicingId);
  try{
   const booking={...base,start:'2030-01-01T19:30:00.000Z',end:'2030-01-01T20:45:00.000Z'};
   BookingDetailsResponse.parse(booking);
   await args(e,servicingId,{booking});
   assert.match(await e.scope.textContent(),/02.01.2030, 00:15/);
   const end=Date.parse(booking.end)+1800000;
   await e.page.clock.setFixedTime(end-1);await e.page.clock.runFor(1000);assert.equal(await e.scope.locator('input').count(),1);
   await e.page.clock.setFixedTime(end);await e.page.clock.runFor(1000);assert.equal(await e.scope.locator('input').count(),0);
   assert.match(await e.scope.textContent(),/Обслуживание завершено/);
   await args(e,servicingId,{canEdit:false});assert.match(await e.scope.textContent(),/может хозяин или администратор/);
   return {before:true,exact:true};
  }finally{await close(e);}
 });
 await test('manager real Controls booking isAdmin cache stable',async()=>{
  const story=cancellationId,e=await open(story,{manager:true});
  try{
   await e.page.getByRole('tab',{name:/Controls/}).click();
   await e.page.locator('label[for="control-isAdmin"]').click();
   await e.scope.getByRole('heading',{name:'Отмена администратором'}).waitFor();
   const field=e.scope.locator('#booking-cancellation-reason');await field.fill('Сохранённый черновик');
   e.state.mode='pending';await e.scope.getByRole('button',{name:'Отменить бронь'}).click();
   await e.page.locator('label[for="control-isAdmin"]').click();
   await e.scope.getByRole('heading',{name:'Отмена брони',exact:true}).waitFor();
   assert.equal(await field.inputValue(),'Сохранённый черновик');assert.equal(await field.isDisabled(),true);
   assert.equal(e.state.calls.length,1);e.state.mode='error';e.state.pending();e.state.pending=null;
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   const row=e.page.locator('tr').filter({has:e.page.getByRole('switch',{name:'Edit booking as JSON'})});
   await e.page.getByRole('switch',{name:'Edit booking as JSON'}).click();
   const edit=row.locator('textarea');await edit.fill(JSON.stringify({...base,isCancelled:true,cancellation}));await edit.press('Tab');
   await e.scope.getByRole('region',{name:'История отмены'}).waitFor();
   return {realManager:true,draftAndPendingSurviveControls:true,bookingChangesHistory:true};
  }finally{await close(e);}
 });
 await test('manager real Controls canEdit and booking',async()=>{
  const e=await open(servicingId,{manager:true});
  try{
   await e.page.getByRole('tab',{name:/Controls/}).click();
   await e.page.locator('#control-canEdit').focus();await e.page.keyboard.press('Space');
   await e.scope.getByText('Сокращать обслуживание может хозяин или администратор.',{exact:true}).waitFor();
   assert.equal(await e.scope.locator('input').count(),0);
   await e.page.locator('#control-canEdit').focus();await e.page.keyboard.press('Space');await e.scope.locator('#servicing-minutes').waitFor();
   const row=e.page.locator('tr').filter({has:e.page.getByRole('switch',{name:'Edit booking as JSON'})});
   await e.page.getByRole('switch',{name:'Edit booking as JSON'}).click();
   const edit=row.locator('textarea');await edit.fill(JSON.stringify({...base,quote:{...base.quote,servicingMinutes:0}}));await edit.press('Tab');
   await e.scope.getByText('Обслуживание не предусмотрено.',{exact:true}).waitFor();
   return {realManager:true,canEdit:true,booking:true};
  }finally{await close(e);}
 });

}catch(e){fatal.push(String(e.stack));}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 const result={outcomes,fatal,unknown,pageErrors,resourceErrors,requests,mapping};
 await appendFile(report,'\n<!-- K11C_RESULT\n'+JSON.stringify(result,null,2)+'\n-->\n');
 console.log(JSON.stringify({outcomes:outcomes.map(({name,status,error})=>({name,status,error})),fatal,unknown}));
}

NODE
```

<!-- K11C_RESULT
{
  "outcomes": [
    {
      "name": "manager real Controls booking isAdmin cache stable",
      "status": "FAIL",
      "attempt": 2,
      "error": "locator.waitFor: Timeout 6000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-preview-iframe').contentFrame().locator('#storybook-root').getByRole('heading', { name: 'Отмена брони', exact: true }) to be visible\n\n    at /workspace/[eval1]:248:72\n    at async test (/workspace/[eval1]:51:21)\n    at async file:///workspace/[eval1]:239:2"
    }
  ],
  "fatal": [],
  "unknown": [],
  "pageErrors": [],
  "resourceErrors": [],
  "requests": [
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation",
      "body": {
        "reason": "Сохранённый черновик"
      }
    }
  ],
  "mapping": [
    {
      "title": "TakeRoom/Booking",
      "export": "Interval",
      "id": "takeroom-booking--interval",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Confirmed",
      "id": "takeroom-booking--confirmed",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LargeTotal",
      "id": "takeroom-booking--large-total",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Cancelled",
      "id": "takeroom-booking--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "ContactSafety",
      "id": "takeroom-booking--contact-safety",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LongDetails",
      "id": "takeroom-booking--long-details",
      "original": false
    },
    {
      "title": "TakeRoom/Booking",
      "export": "EmptyContacts",
      "id": "takeroom-booking--empty-contacts",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Ordinary",
      "id": "takeroom-bookingcancellation--ordinary",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Administrator",
      "id": "takeroom-bookingcancellation--administrator",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "History",
      "id": "takeroom-bookingcancellation--history",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "CancelledWithoutHistory",
      "id": "takeroom-bookingcancellation--cancelled-without-history",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "InProgress",
      "id": "takeroom-bookingcancellation--in-progress",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Finished",
      "id": "takeroom-bookingcancellation--finished",
      "original": false
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Future",
      "id": "takeroom-bookingservicing--future",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "InProgress",
      "id": "takeroom-bookingservicing--in-progress",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Finished",
      "id": "takeroom-bookingservicing--finished",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Removed",
      "id": "takeroom-bookingservicing--removed",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Cancelled",
      "id": "takeroom-bookingservicing--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Practitioner",
      "id": "takeroom-bookingservicing--practitioner",
      "original": true
    }
  ]
}
-->

## Browser run 4 — final allowed manager attempt

Attempt2 failed at same heading wait; no production change. Attempt3 records checkbox/iframe/requests diagnostics and awaits mutation settling into pending before toggle. Passed cases skipped.

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {BookingDetailsResponse,BookingCancellation,BookingServicingResponse,ApiError,BookingQuoteResult} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11c-booking-stories.md';
const previous=await readFile(report,'utf8');
const history=[...previous.matchAll(/<!-- K11C_RESULT\n([\s\S]*?)\n-->/g)].map(m=>JSON.parse(m[1]));
const outcomes=[], fatal=[], requests=[], pageErrors=[], resourceErrors=[], unknown=[];
const currentTime=Date.parse('2030-01-01T19:00:00.000Z');
const id='10000000-0000-4000-8000-000000000001';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const files=[
 ['apps/web/src/features/booking/ui/Booking.stories.js',['Interval','Confirmed','LargeTotal','Cancelled','ContactSafety','LongDetails','EmptyContacts']],
 ['apps/web/src/features/manage-bookings/ui/Bookings.stories.js',['Ordinary','Administrator','History','CancelledWithoutHistory','InProgress','Finished']],
 ['apps/web/src/features/manage-bookings/ui/Servicing.stories.js',['Future','InProgress','Finished','Removed','Cancelled','Practitioner']],
];
const mapping=[], fixtures={};
for(const [path,names] of files){
 const src=(await readFile(path,'utf8')).replace(/^import .*;\n/gm,'').replace('export default','const metadata =').replaceAll('export const','const');
 const symbols=['BookingDetailsResponse','BookingDetails','BookingForm','CancelBooking','ShortenServicing','createElement','useState','useEffect','useArgs','QueryClient','QueryClientProvider'];
 const result=Function(...symbols,src+'\nreturn {metadata,stories:{'+names.join(',')+'}, fixture:typeof fixture==="function"?fixture:null};')(BookingDetailsResponse,...symbols.slice(1).map(()=>()=>null));
 if(result.fixture)for(const state of ['Ordinary','History','Cancelled','InProgress','Finished','Removed','Future'])BookingDetailsResponse.parse(result.fixture(state));
 for(const name of names){
  const entry=Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.exportName===name)
   ??Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.id.endsWith('--'+name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase()));
  assert.ok(entry,'missing '+name);
  const args={...result.metadata.args,...result.stories[name].args};
  if(args.booking && name!=='ContactSafety')BookingDetailsResponse.parse(args.booking);
  mapping.push({title:result.metadata.title,export:name,id:entry.id,original:!['LongDetails','EmptyContacts','CancelledWithoutHistory'].includes(name)&&!(result.metadata.title.endsWith('Cancellation')&&['InProgress','Finished'].includes(name))});
  if(args.booking)fixtures[name]=args.booking;
 }
}
const base=BookingDetailsResponse.parse({...fixtures.Confirmed,start:new Date(currentTime+3600000).toISOString(),end:new Date(currentTime+7200000).toISOString()});
const causes=['ordinary','admin','owner_close','practitioner_hide','practitioner_block'];
const roles=['owner','practitioner','admin'];
const cancellation=BookingCancellation.parse({actorId:id,actorRole:'owner',cause:'ordinary',reason:'Проверенная причина',cancelledAt:new Date(currentTime).toISOString()});
const error=ApiError.parse({error:{code:'CONFLICT',message:'Проверочный конфликт'}});
const updates=[{...base,isCancelled:true,cancellation},{...base,terms:{...base.terms,tariff:null}}];
for(const cause of causes)for(const actorRole of roles)updates.push({...base,isCancelled:true,cancellation:{...cancellation,cause,actorRole,reason:'Длинная причина '.repeat(100)}});
for(const fixture of updates)BookingDetailsResponse.parse(fixture);
const responses=[0,15].map(servicingMinutes=>BookingServicingResponse.parse({bookingId:id,servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+servicingMinutes*60000).toISOString()}));
let server,browser,origin;
async function test(name,fn){
 const past=history.flatMap(r=>r.outcomes??[]).filter(x=>x.name===name);
 if(past.some(x=>x.status==='PASS'))return;
 if(past.filter(x=>x.status==='FAIL').length>=3){outcomes.push({name,status:'BLOCKED',reason:'Three prior failures'});return;}
 try{const evidence=await fn();outcomes.push({name,status:'PASS',attempt:past.length+1,evidence});}
 catch(e){outcomes.push({name,status:'FAIL',attempt:past.length+1,error:String(e.stack)});}
 console.log(name+': '+outcomes.at(-1).status);
}
async function open(story,{width=1440,manager=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);
 const localErrors=[],localResources=[];
 page.on('pageerror',e=>{localErrors.push(String(e));pageErrors.push(String(e));});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/')){localResources.push(r.url()+':'+r.status());resourceErrors.push(r.url()+':'+r.status());}});
 const state={mode:'success',pending:null,calls:[],localErrors,localResources};
 await ctx.route('**/api/v1/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  try{
   const call={method:req.method(),path,body:req.postDataJSON()};requests.push(call);state.calls.push(call);
   if(req.method()!=='POST'||![`/api/v1/bookings/${id}/cancellation`,`/api/v1/bookings/${id}/servicing`].includes(path)){unknown.push(call);return await route.abort();}
   if(state.mode==='pending')await new Promise(r=>state.pending=r);
   if(state.mode==='error'||state.mode==='conflict')return await route.fulfill({status:state.mode==='error'?500:409,json:error});
   const json=path.endsWith('cancellation')?BookingCancellation.parse({...cancellation,reason:call.body.reason}):BookingServicingResponse.parse({bookingId:id,servicingMinutes:call.body.servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+call.body.servicingMinutes*60000).toISOString()});
   await route.fulfill({json});
  }catch(e){fatal.push('route: '+e);await route.abort();}
 });
 await page.clock.install({time:currentTime});
 await page.goto(origin+(manager?'/?path=/story/'+story:'/iframe.html?id='+story+'&viewMode=story'));
 const frame=manager?page.frameLocator('#storybook-preview-iframe'):page;
 const scope=frame.locator('#storybook-root');
 await scope.locator('h1,h2,[role="alert"],[role="status"]').first().waitFor();
 return {ctx,page,frame,scope,state};
}
async function args(e,story,updated){
 await e.page.evaluate(({story,updated})=>window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:story,updatedArgs:updated}),{story,updated});
 await e.page.waitForTimeout(150);
}
function sid(title,name){return mapping.find(m=>m.title===title&&m.export===name).id;}
async function close(e){if(e.state.pending){e.state.mode='success';e.state.pending();}await e.ctx.close();}
async function visual(e){
 const data=await e.scope.evaluate(root=>{
  const html=document.documentElement,heading=root.querySelector('h1,h2'),field=root.querySelector('textarea,input[type=number]'),button=root.querySelector('button[type=submit]');
  const style=el=>el?Object.fromEntries(['fontFamily','fontSize','color','backgroundColor','boxSizing'].map(p=>[p,getComputedStyle(el)[p]])):null;
  return {overflow:html.scrollWidth>innerWidth+1,heading:style(heading),field:style(field),button:style(button),text:root.textContent};
 });
 assert.equal(data.overflow,false);assert.deepEqual(e.state.localErrors,[]);assert.deepEqual(e.state.localResources,[]);
 if(data.heading){assert.match(data.heading.fontFamily,/Segoe UI/);assert.equal(data.heading.boxSizing,'border-box');assert.equal(data.heading.color,'rgb(36, 36, 36)');}
 if(data.field){assert.match(data.field.fontFamily,/Segoe UI/);assert.equal(data.field.boxSizing,'border-box');assert.equal(data.field.color,'rgb(36, 36, 36)');}
 if(data.button){assert.match(data.button.fontFamily,/Segoe UI/);assert.equal(data.button.boxSizing,'border-box');}
 return data;
}
try{
 server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://local').pathname;assert.ok(!p.startsWith('/api/'));const file=resolve(root,'.'+(p==='/'?'/index.html':p));assert.ok(file.startsWith(root+'/'));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 const cancellationId=sid('TakeRoom/BookingCancellation','Ordinary'),servicingId=sid('TakeRoom/BookingServicing','Future');
 await test('details semantics timezone and controls args',async()=>{
  const story=sid('TakeRoom/Booking','Confirmed'),e=await open(story,{width:390});
  try{
   const text=await e.scope.textContent();
   for(const value of ['Кабинет массажа','Пространство','На Арбате','Анна','Москва, Арбат, 1','01.01.2030 23:00','02.01.2030 01:00','Максимальная: 1440','Контакты не указаны'])assert.ok(text.includes(value),value);
   assert.equal(await e.scope.locator('a[href^="tel:"]').count(),1);
   await args(e,story,{booking:{...fixtures.Confirmed,isCancelled:true}});
   assert.match(await e.scope.textContent(),/Бронь отменена/);assert.match(await e.scope.textContent(),/01.01.2030 23:00/);
   await args(e,story,{booking:{...fixtures.Confirmed,terms:{...fixtures.Confirmed.terms,tariff:null}}});
   assert.doesNotMatch(await e.scope.textContent(),/Сохранённый тариф:/);
   return {timezone:'America/Los_Angeles browser; Europe/Moscow booking',intervalPreserved:true};
  }finally{await close(e);}
 });
 for(const [admin,boundary] of [[false,'start'],[true,'end']])await test('cancellation exact '+boundary,async()=>{
  const e=await open(cancellationId);
  try{
   await args(e,cancellationId,{booking:base,isAdmin:admin});
   await e.page.clock.setFixedTime(Date.parse(base[boundary])-1);
   await e.page.clock.runFor(1000);
   assert.equal(await e.scope.locator('textarea').count(),1);
   await e.page.clock.setFixedTime(Date.parse(base[boundary]));
   await e.page.clock.runFor(1000);
   assert.equal(await e.scope.locator('textarea').count(),0);
   assert.match(await e.scope.textContent(),admin?/Завершённую бронь нельзя отменить/:/Отмена доступна только до начала аренды/);
   return {before:true,exact:true,calls:e.state.calls};
  }finally{await close(e);}
 });
 await test('cancellation all causes roles long history',async()=>{
  const e=await open(cancellationId,{width:390});
  try{
   const labels=['Отмена участником','Отмена администратором','Закрытие комнаты или локации','Скрытие страницы мастера','Блокировка мастера'];
   const roleLabels=['Хозяин','Мастер','Администратор'];
   for(const fixture of updates.slice(2)){
    await args(e,cancellationId,{booking:fixture});
    const text=await e.scope.textContent();
    assert.ok(text.includes(labels[causes.indexOf(fixture.cancellation.cause)]));
    assert.ok(text.includes(roleLabels[roles.indexOf(fixture.cancellation.actorRole)]));
    assert.ok(text.includes(fixture.cancellation.reason));assert.equal(await e.scope.locator('textarea').count(),0);
    await visual(e);
   }
   return {combinations:15};
  }finally{await close(e);}
 });
 await test('cancellation native validation keyboard pending error retry',async()=>{
  const e=await open(cancellationId);
  try{
   const field=e.scope.locator('#booking-cancellation-reason'),button=e.scope.getByRole('button',{name:'Отменить бронь'});
   assert.equal(await field.getAttribute('required'),'');assert.equal(await field.getAttribute('maxlength'),'2000');
   assert.equal(await field.evaluate(el=>el.labels?.length),1);
   assert.equal(await field.evaluate(el=>el.checkValidity()),false);
   await field.fill('   ');assert.equal(await button.isDisabled(),true);
   await field.press('Enter');assert.equal(e.state.calls.length,0);
   await field.fill('Причина с пробелами по краям ');
   await field.focus();await field.press('Tab');
   assert.equal(await button.evaluate(el=>document.activeElement===el),true);
   const focus=await button.evaluate(el=>({width:getComputedStyle(el).outlineWidth,style:getComputedStyle(el).outlineStyle}));
   assert.notEqual(focus.style,'none');assert.notEqual(focus.width,'0px');
   e.state.mode='pending';await button.press('Enter');
   await e.page.waitForFunction(()=>document.querySelector('#booking-cancellation-reason')?.disabled);
   assert.equal(e.state.calls.length,1);assert.equal(await button.isDisabled(),true);
   await e.scope.locator('form').evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
   assert.equal(e.state.calls.length,1);
   e.state.mode='error';e.state.pending();e.state.pending=null;
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   e.state.mode='success';await button.click();
   await e.page.waitForFunction(()=>!document.querySelector('#booking-cancellation-reason')?.disabled);
   assert.equal(e.state.calls.length,2);
   for(const call of e.state.calls)assert.deepEqual(call,{method:'POST',path:'/api/v1/bookings/'+id+'/cancellation',body:{reason:'Причина с пробелами по краям '}});
   assert.equal(await e.scope.locator('textarea').count(),1);
   await args(e,cancellationId,{booking:{...base,isCancelled:true,cancellation}});
   await e.scope.getByRole('region',{name:'История отмены'}).waitFor();
   return {requests:e.state.calls,focus,history:'Explicit args update after success; no mounted query/refetch'};
  }finally{await close(e);}
 });
 for(const value of ['', '-15','7','30','45'])await test('servicing invalid '+JSON.stringify(value),async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes');await field.fill(value);
   assert.equal(await field.evaluate(el=>el.checkValidity()),false);
   await e.scope.getByRole('button',{name:'Сократить обслуживание'}).click();
   assert.equal(e.state.calls.length,0);return {value,noPOST:true};
  }finally{await close(e);}
 });
 for(const minutes of [15,0])await test('servicing pending success '+minutes,async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes'),button=e.scope.getByRole('button',{name:'Сократить обслуживание'});
   assert.equal(await field.inputValue(),'15');
   assert.equal(await field.getAttribute('min'),'0');assert.equal(await field.getAttribute('max'),'15');assert.equal(await field.getAttribute('step'),'15');assert.equal(await field.getAttribute('required'),'');
   assert.equal(await field.evaluate(el=>el.labels?.length),1);
   await field.fill(String(minutes));e.state.mode='pending';
   await field.focus();await field.press('Tab');assert.equal(await button.evaluate(el=>document.activeElement===el),true);
   const focus=await button.evaluate(el=>getComputedStyle(el).outlineStyle);assert.notEqual(focus,'none');
   await button.press('Enter');
   await e.page.waitForFunction(()=>document.querySelector('#servicing-minutes')?.disabled);
   assert.equal(await button.isDisabled(),true);assert.equal(e.state.calls.length,1);
   await e.scope.locator('form').evaluate(el=>el.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
   assert.equal(e.state.calls.length,1);
   e.state.mode='success';e.state.pending();e.state.pending=null;
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   assert.deepEqual(e.state.calls[0],{method:'POST',path:'/api/v1/bookings/'+id+'/servicing',body:{servicingMinutes:minutes}});
   await field.fill(minutes===0?'15':'0');assert.equal(await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).count(),0);
   await args(e,servicingId,{booking:{...base,quote:{...base.quote,servicingMinutes:minutes}}});
   assert.match(await e.scope.textContent(),new RegExp('Текущая длительность: '+minutes+' мин'));
   return {requests:e.state.calls,focus,props:'Explicit args update, not refetch'};
  }finally{await close(e);}
 });
 for(const mode of ['error','conflict'])await test('servicing '+mode+' edit reset retry',async()=>{
  const e=await open(servicingId);
  try{
   const field=e.scope.locator('#servicing-minutes'),button=e.scope.getByRole('button',{name:'Сократить обслуживание'});
   e.state.mode=mode;await button.click();
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   assert.match(await e.scope.textContent(),/Проверьте актуальную длительность перед повтором/);
   await field.fill('0');assert.equal(await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).count(),0);
   e.state.mode='success';await button.click();
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   assert.equal(e.state.calls.length,2);
   return {requests:e.state.calls};
  }finally{await close(e);}
 });
 await test('servicing exact end timezone midnight and readonly',async()=>{
  const e=await open(servicingId);
  try{
   const booking={...base,start:'2030-01-01T19:30:00.000Z',end:'2030-01-01T20:45:00.000Z'};
   BookingDetailsResponse.parse(booking);
   await args(e,servicingId,{booking});
   assert.match(await e.scope.textContent(),/02.01.2030, 00:15/);
   const end=Date.parse(booking.end)+1800000;
   await e.page.clock.setFixedTime(end-1);await e.page.clock.runFor(1000);assert.equal(await e.scope.locator('input').count(),1);
   await e.page.clock.setFixedTime(end);await e.page.clock.runFor(1000);assert.equal(await e.scope.locator('input').count(),0);
   assert.match(await e.scope.textContent(),/Обслуживание завершено/);
   await args(e,servicingId,{canEdit:false});assert.match(await e.scope.textContent(),/может хозяин или администратор/);
   return {before:true,exact:true};
  }finally{await close(e);}
 });
 await test('manager real Controls booking isAdmin cache stable',async()=>{
  const story=cancellationId,e=await open(story,{manager:true});
  try{
   await e.page.getByRole('tab',{name:/Controls/}).click();
   await e.page.locator('label[for="control-isAdmin"]').click();
   await e.scope.getByRole('heading',{name:'Отмена администратором'}).waitFor();
   const field=e.scope.locator('#booking-cancellation-reason');await field.fill('Сохранённый черновик');
   e.state.mode='pending';await e.scope.getByRole('button',{name:'Отменить бронь'}).click();
   await field.waitFor();await e.page.waitForTimeout(250);
   console.log('manager-before-toggle',await e.scope.textContent(),await e.page.locator('#control-isAdmin').isChecked(),await field.isDisabled());
   await e.page.locator('label[for="control-isAdmin"]').click();
   await e.page.waitForTimeout(500);
   const diagnostic={text:await e.scope.textContent(),checked:await e.page.locator('#control-isAdmin').isChecked(),disabled:await field.isDisabled(),calls:e.state.calls};
   console.log('manager-after-toggle',JSON.stringify(diagnostic));await appendFile(report,'\nManager attempt3 diagnostic: '+JSON.stringify(diagnostic)+'\n');
   await e.scope.getByRole('heading',{name:'Отмена брони',exact:true}).waitFor();
   assert.equal(await field.inputValue(),'Сохранённый черновик');assert.equal(await field.isDisabled(),true);
   assert.equal(e.state.calls.length,1);e.state.mode='error';e.state.pending();e.state.pending=null;
   await e.scope.getByRole('alert').filter({hasText:'Проверочный конфликт'}).waitFor();
   const row=e.page.locator('tr').filter({has:e.page.getByRole('switch',{name:'Edit booking as JSON'})});
   await e.page.getByRole('switch',{name:'Edit booking as JSON'}).click();
   const edit=row.locator('textarea');await edit.fill(JSON.stringify({...base,isCancelled:true,cancellation}));await edit.press('Tab');
   await e.scope.getByRole('region',{name:'История отмены'}).waitFor();
   return {realManager:true,draftAndPendingSurviveControls:true,bookingChangesHistory:true};
  }finally{await close(e);}
 });
 await test('manager real Controls canEdit and booking',async()=>{
  const e=await open(servicingId,{manager:true});
  try{
   await e.page.getByRole('tab',{name:/Controls/}).click();
   await e.page.locator('#control-canEdit').focus();await e.page.keyboard.press('Space');
   await e.scope.getByText('Сокращать обслуживание может хозяин или администратор.',{exact:true}).waitFor();
   assert.equal(await e.scope.locator('input').count(),0);
   await e.page.locator('#control-canEdit').focus();await e.page.keyboard.press('Space');await e.scope.locator('#servicing-minutes').waitFor();
   const row=e.page.locator('tr').filter({has:e.page.getByRole('switch',{name:'Edit booking as JSON'})});
   await e.page.getByRole('switch',{name:'Edit booking as JSON'}).click();
   const edit=row.locator('textarea');await edit.fill(JSON.stringify({...base,quote:{...base.quote,servicingMinutes:0}}));await edit.press('Tab');
   await e.scope.getByText('Обслуживание не предусмотрено.',{exact:true}).waitFor();
   return {realManager:true,canEdit:true,booking:true};
  }finally{await close(e);}
 });

}catch(e){fatal.push(String(e.stack));}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 const result={outcomes,fatal,unknown,pageErrors,resourceErrors,requests,mapping};
 await appendFile(report,'\n<!-- K11C_RESULT\n'+JSON.stringify(result,null,2)+'\n-->\n');
 console.log(JSON.stringify({outcomes:outcomes.map(({name,status,error})=>({name,status,error})),fatal,unknown}));
}

NODE
```

Manager attempt3 diagnostic: {"text":"Отмена брониОтмена доступна только до начала аренды. Причина будет видна обеим сторонам.Причина отменыСохранённый черновикОтменить бронь","checked":false,"disabled":true,"calls":[{"method":"POST","path":"/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation","body":{"reason":"Сохранённый черновик"}}]}

<!-- K11C_RESULT
{
  "outcomes": [
    {
      "name": "manager real Controls booking isAdmin cache stable",
      "status": "PASS",
      "attempt": 3,
      "evidence": {
        "realManager": true,
        "draftAndPendingSurviveControls": true,
        "bookingChangesHistory": true
      }
    }
  ],
  "fatal": [],
  "unknown": [],
  "pageErrors": [],
  "resourceErrors": [],
  "requests": [
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/cancellation",
      "body": {
        "reason": "Сохранённый черновик"
      }
    }
  ],
  "mapping": [
    {
      "title": "TakeRoom/Booking",
      "export": "Interval",
      "id": "takeroom-booking--interval",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Confirmed",
      "id": "takeroom-booking--confirmed",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LargeTotal",
      "id": "takeroom-booking--large-total",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Cancelled",
      "id": "takeroom-booking--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "ContactSafety",
      "id": "takeroom-booking--contact-safety",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LongDetails",
      "id": "takeroom-booking--long-details",
      "original": false
    },
    {
      "title": "TakeRoom/Booking",
      "export": "EmptyContacts",
      "id": "takeroom-booking--empty-contacts",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Ordinary",
      "id": "takeroom-bookingcancellation--ordinary",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Administrator",
      "id": "takeroom-bookingcancellation--administrator",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "History",
      "id": "takeroom-bookingcancellation--history",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "CancelledWithoutHistory",
      "id": "takeroom-bookingcancellation--cancelled-without-history",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "InProgress",
      "id": "takeroom-bookingcancellation--in-progress",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Finished",
      "id": "takeroom-bookingcancellation--finished",
      "original": false
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Future",
      "id": "takeroom-bookingservicing--future",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "InProgress",
      "id": "takeroom-bookingservicing--in-progress",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Finished",
      "id": "takeroom-bookingservicing--finished",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Removed",
      "id": "takeroom-bookingservicing--removed",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Cancelled",
      "id": "takeroom-bookingservicing--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Practitioner",
      "id": "takeroom-bookingservicing--practitioner",
      "original": true
    }
  ]
}
-->

## Browser run 5 — remaining independent acceptance

Run4 manager case PASS at attempt3 after waiting for pending/DOM commit. Previous two failures preserved, no source fix. Additional cases below do not repeat passed acceptance cases.

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {BookingDetailsResponse,BookingCancellation,BookingServicingResponse,ApiError,BookingQuoteResult} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11c-booking-stories.md';
const previous=await readFile(report,'utf8');
const history=[...previous.matchAll(/<!-- K11C_RESULT\n([\s\S]*?)\n-->/g)].map(m=>JSON.parse(m[1]));
const outcomes=[], fatal=[], requests=[], pageErrors=[], resourceErrors=[], unknown=[];
const currentTime=Date.parse('2030-01-01T19:00:00.000Z');
const id='10000000-0000-4000-8000-000000000001';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const files=[
 ['apps/web/src/features/booking/ui/Booking.stories.js',['Interval','Confirmed','LargeTotal','Cancelled','ContactSafety','LongDetails','EmptyContacts']],
 ['apps/web/src/features/manage-bookings/ui/Bookings.stories.js',['Ordinary','Administrator','History','CancelledWithoutHistory','InProgress','Finished']],
 ['apps/web/src/features/manage-bookings/ui/Servicing.stories.js',['Future','InProgress','Finished','Removed','Cancelled','Practitioner']],
];
const mapping=[], fixtures={};
for(const [path,names] of files){
 const src=(await readFile(path,'utf8')).replace(/^import .*;\n/gm,'').replace('export default','const metadata =').replaceAll('export const','const');
 const symbols=['BookingDetailsResponse','BookingDetails','BookingForm','CancelBooking','ShortenServicing','createElement','useState','useEffect','useArgs','QueryClient','QueryClientProvider'];
 const result=Function(...symbols,src+'\nreturn {metadata,stories:{'+names.join(',')+'}, fixture:typeof fixture==="function"?fixture:null};')(BookingDetailsResponse,...symbols.slice(1).map(()=>()=>null));
 if(result.fixture)for(const state of ['Ordinary','History','Cancelled','InProgress','Finished','Removed','Future'])BookingDetailsResponse.parse(result.fixture(state));
 for(const name of names){
  const entry=Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.exportName===name)
   ??Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.id.endsWith('--'+name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase()));
  assert.ok(entry,'missing '+name);
  const args={...result.metadata.args,...result.stories[name].args};
  if(args.booking && name!=='ContactSafety')BookingDetailsResponse.parse(args.booking);
  mapping.push({title:result.metadata.title,export:name,id:entry.id,original:!['LongDetails','EmptyContacts','CancelledWithoutHistory'].includes(name)&&!(result.metadata.title.endsWith('Cancellation')&&['InProgress','Finished'].includes(name))});
  if(args.booking)fixtures[name]=args.booking;
 }
}
const base=BookingDetailsResponse.parse({...fixtures.Confirmed,start:new Date(currentTime+3600000).toISOString(),end:new Date(currentTime+7200000).toISOString()});
const causes=['ordinary','admin','owner_close','practitioner_hide','practitioner_block'];
const roles=['owner','practitioner','admin'];
const cancellation=BookingCancellation.parse({actorId:id,actorRole:'owner',cause:'ordinary',reason:'Проверенная причина',cancelledAt:new Date(currentTime).toISOString()});
const error=ApiError.parse({error:{code:'CONFLICT',message:'Проверочный конфликт'}});
const updates=[{...base,isCancelled:true,cancellation},{...base,terms:{...base.terms,tariff:null}}];
for(const cause of causes)for(const actorRole of roles)updates.push({...base,isCancelled:true,cancellation:{...cancellation,cause,actorRole,reason:'Длинная причина '.repeat(100)}});
for(const fixture of updates)BookingDetailsResponse.parse(fixture);
const responses=[0,15].map(servicingMinutes=>BookingServicingResponse.parse({bookingId:id,servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+servicingMinutes*60000).toISOString()}));
let server,browser,origin;
async function test(name,fn){
 const past=history.flatMap(r=>r.outcomes??[]).filter(x=>x.name===name);
 if(past.some(x=>x.status==='PASS'))return;
 if(past.filter(x=>x.status==='FAIL').length>=3){outcomes.push({name,status:'BLOCKED',reason:'Three prior failures'});return;}
 try{const evidence=await fn();outcomes.push({name,status:'PASS',attempt:past.length+1,evidence});}
 catch(e){outcomes.push({name,status:'FAIL',attempt:past.length+1,error:String(e.stack)});}
 console.log(name+': '+outcomes.at(-1).status);
}
async function open(story,{width=1440,manager=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);
 const localErrors=[],localResources=[];
 page.on('pageerror',e=>{localErrors.push(String(e));pageErrors.push(String(e));});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/')){localResources.push(r.url()+':'+r.status());resourceErrors.push(r.url()+':'+r.status());}});
 const state={mode:'success',pending:null,calls:[],localErrors,localResources};
 await ctx.route('**/api/v1/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  try{
   const call={method:req.method(),path,body:req.postDataJSON()};requests.push(call);state.calls.push(call);
   if(req.method()!=='POST'||![`/api/v1/bookings/${id}/cancellation`,`/api/v1/bookings/${id}/servicing`].includes(path)){unknown.push(call);return await route.abort();}
   if(state.mode==='pending')await new Promise(r=>state.pending=r);
   if(state.mode==='error'||state.mode==='conflict')return await route.fulfill({status:state.mode==='error'?500:409,json:error});
   const json=path.endsWith('cancellation')?BookingCancellation.parse({...cancellation,reason:call.body.reason}):BookingServicingResponse.parse({bookingId:id,servicingMinutes:call.body.servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+call.body.servicingMinutes*60000).toISOString()});
   await route.fulfill({json});
  }catch(e){fatal.push('route: '+e);await route.abort();}
 });
 await page.clock.install({time:currentTime});
 await page.goto(origin+(manager?'/?path=/story/'+story:'/iframe.html?id='+story+'&viewMode=story'));
 const frame=manager?page.frameLocator('#storybook-preview-iframe'):page;
 const scope=frame.locator('#storybook-root');
 await scope.locator('h1,h2,[role="alert"],[role="status"]').first().waitFor();
 return {ctx,page,frame,scope,state};
}
async function args(e,story,updated){
 await e.page.evaluate(({story,updated})=>window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:story,updatedArgs:updated}),{story,updated});
 await e.page.waitForTimeout(150);
}
function sid(title,name){return mapping.find(m=>m.title===title&&m.export===name).id;}
async function close(e){if(e.state.pending){e.state.mode='success';e.state.pending();}await e.ctx.close();}
async function visual(e){
 const data=await e.scope.evaluate(root=>{
  const html=document.documentElement,heading=root.querySelector('h1,h2'),field=root.querySelector('textarea,input[type=number]'),button=root.querySelector('button[type=submit]');
  const style=el=>el?Object.fromEntries(['fontFamily','fontSize','color','backgroundColor','boxSizing'].map(p=>[p,getComputedStyle(el)[p]])):null;
  return {overflow:html.scrollWidth>innerWidth+1,heading:style(heading),field:style(field),button:style(button),text:root.textContent};
 });
 assert.equal(data.overflow,false);assert.deepEqual(e.state.localErrors,[]);assert.deepEqual(e.state.localResources,[]);
 if(data.heading){assert.match(data.heading.fontFamily,/Segoe UI/);assert.equal(data.heading.boxSizing,'border-box');assert.equal(data.heading.color,'rgb(36, 36, 36)');}
 if(data.field){assert.match(data.field.fontFamily,/Segoe UI/);assert.equal(data.field.boxSizing,'border-box');assert.equal(data.field.color,'rgb(36, 36, 36)');}
 if(data.button){assert.match(data.button.fontFamily,/Segoe UI/);assert.equal(data.button.boxSizing,'border-box');}
 return data;
}
try{
 server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://local').pathname;assert.ok(!p.startsWith('/api/'));const file=resolve(root,'.'+(p==='/'?'/index.html':p));assert.ok(file.startsWith(root+'/'));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 await test('cancellation maxLength active danger style',async()=>{
  const e=await open(sid('TakeRoom/BookingCancellation','Ordinary'),{width:390});
  try{
   const field=e.scope.locator('#booking-cancellation-reason');
   await field.fill('А'.repeat(1999));await field.press('End');await field.pressSequentially('БВГ');
   assert.equal((await field.inputValue()).length,2000);
   const data=await visual(e);assert.equal(data.button.backgroundColor,'rgb(179, 67, 64)');assert.equal(data.button.color,'rgb(255, 255, 255)');
   return {maxLength:2000,button:data.button,noPOST:e.state.calls.length===0};
  }finally{await close(e);}
 });
 await test('safe contacts and long content unclipped',async()=>{
  const e=await open(sid('TakeRoom/Booking','ContactSafety'),{width:390});
  try{
   const hrefs=await e.scope.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
   for(const href of ['https://example.test/path','https://t.me/example','http://example.test/contact','mailto:info@example.test'])assert.ok(hrefs.includes(href),href);
   await args(e,sid('TakeRoom/Booking','ContactSafety'),{booking:fixtures.LongDetails});
   const clips=await e.scope.locator('h1,h2,p,dd,a').evaluateAll(nodes=>nodes.filter(el=>{
    const cs=getComputedStyle(el);return (el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)&&['hidden','clip'].includes(cs.overflow);
   }).map(el=>el.textContent));
   assert.deepEqual(clips,[]);
   return {safeHrefs:hrefs,clipped:clips};
  }finally{await close(e);}
 });
 await test('manager story navigation isolates mutation cache',async()=>{
  const future=sid('TakeRoom/BookingServicing','Future'),practitioner=sid('TakeRoom/BookingServicing','Practitioner'),e=await open(future,{manager:true});
  try{
   await e.scope.getByRole('button',{name:'Сократить обслуживание'}).click();
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   await e.page.locator('a[href$="'+practitioner+'"]').click();
   await e.scope.getByText('Сокращать обслуживание может хозяин или администратор.',{exact:true}).waitFor();
   assert.equal(await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).count(),0);
   await e.page.locator('a[href$="'+future+'"]').click();
   await e.scope.locator('#servicing-minutes').waitFor();
   assert.equal(await e.scope.locator('#servicing-minutes').inputValue(),'15');
   assert.equal(await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).count(),0);
   assert.equal(e.state.calls.length,1);
   return {realSidebarNavigation:true,mutationSuccessDoesNotLeak:true,requests:e.state.calls};
  }finally{await close(e);}
 });

}catch(e){fatal.push(String(e.stack));}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 const result={outcomes,fatal,unknown,pageErrors,resourceErrors,requests,mapping};
 await appendFile(report,'\n<!-- K11C_RESULT\n'+JSON.stringify(result,null,2)+'\n-->\n');
 console.log(JSON.stringify({outcomes:outcomes.map(({name,status,error})=>({name,status,error})),fatal,unknown}));
}

NODE
```

<!-- K11C_RESULT
{
  "outcomes": [
    {
      "name": "cancellation maxLength active danger style",
      "status": "FAIL",
      "attempt": 1,
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'rgb(247, 241, 240)'\n- 'rgb(179, 67, 64)'\n       ^\n\n    at file:///workspace/[eval1]:108:38\n    at async test (file:///workspace/[eval1]:51:21)\n    at async file:///workspace/[eval1]:102:2"
    },
    {
      "name": "safe contacts and long content unclipped",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "safeHrefs": [
          "tel:+7 999 123-45-67",
          "mailto:info@example.test",
          "https://t.me/example",
          "http://example.test/contact",
          "https://example.test/path"
        ],
        "clipped": []
      }
    },
    {
      "name": "manager story navigation isolates mutation cache",
      "status": "PASS",
      "attempt": 1,
      "evidence": {
        "realSidebarNavigation": true,
        "mutationSuccessDoesNotLeak": true,
        "requests": [
          {
            "method": "POST",
            "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
            "body": {
              "servicingMinutes": 15
            }
          }
        ]
      }
    }
  ],
  "fatal": [],
  "unknown": [],
  "pageErrors": [],
  "resourceErrors": [],
  "requests": [
    {
      "method": "POST",
      "path": "/api/v1/bookings/10000000-0000-4000-8000-000000000001/servicing",
      "body": {
        "servicingMinutes": 15
      }
    }
  ],
  "mapping": [
    {
      "title": "TakeRoom/Booking",
      "export": "Interval",
      "id": "takeroom-booking--interval",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Confirmed",
      "id": "takeroom-booking--confirmed",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LargeTotal",
      "id": "takeroom-booking--large-total",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Cancelled",
      "id": "takeroom-booking--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "ContactSafety",
      "id": "takeroom-booking--contact-safety",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LongDetails",
      "id": "takeroom-booking--long-details",
      "original": false
    },
    {
      "title": "TakeRoom/Booking",
      "export": "EmptyContacts",
      "id": "takeroom-booking--empty-contacts",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Ordinary",
      "id": "takeroom-bookingcancellation--ordinary",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Administrator",
      "id": "takeroom-bookingcancellation--administrator",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "History",
      "id": "takeroom-bookingcancellation--history",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "CancelledWithoutHistory",
      "id": "takeroom-bookingcancellation--cancelled-without-history",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "InProgress",
      "id": "takeroom-bookingcancellation--in-progress",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Finished",
      "id": "takeroom-bookingcancellation--finished",
      "original": false
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Future",
      "id": "takeroom-bookingservicing--future",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "InProgress",
      "id": "takeroom-bookingservicing--in-progress",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Finished",
      "id": "takeroom-bookingservicing--finished",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Removed",
      "id": "takeroom-bookingservicing--removed",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Cancelled",
      "id": "takeroom-bookingservicing--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Practitioner",
      "id": "takeroom-bookingservicing--practitioner",
      "original": true
    }
  ]
}
-->

## Browser run 6 — active danger style expectation correction

Run5 maxLength passed, but assumed filled danger palette was incorrect; production Button.module.css defines #fff5f3 background and --tr-color-danger text, with a 160ms transition from disabled. Retry only this failed case, await transition and assert actual canonical style. No source changes.

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {BookingDetailsResponse,BookingCancellation,BookingServicingResponse,ApiError,BookingQuoteResult} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K11c-booking-stories.md';
const previous=await readFile(report,'utf8');
const history=[...previous.matchAll(/<!-- K11C_RESULT\n([\s\S]*?)\n-->/g)].map(m=>JSON.parse(m[1]));
const outcomes=[], fatal=[], requests=[], pageErrors=[], resourceErrors=[], unknown=[];
const currentTime=Date.parse('2030-01-01T19:00:00.000Z');
const id='10000000-0000-4000-8000-000000000001';
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const files=[
 ['apps/web/src/features/booking/ui/Booking.stories.js',['Interval','Confirmed','LargeTotal','Cancelled','ContactSafety','LongDetails','EmptyContacts']],
 ['apps/web/src/features/manage-bookings/ui/Bookings.stories.js',['Ordinary','Administrator','History','CancelledWithoutHistory','InProgress','Finished']],
 ['apps/web/src/features/manage-bookings/ui/Servicing.stories.js',['Future','InProgress','Finished','Removed','Cancelled','Practitioner']],
];
const mapping=[], fixtures={};
for(const [path,names] of files){
 const src=(await readFile(path,'utf8')).replace(/^import .*;\n/gm,'').replace('export default','const metadata =').replaceAll('export const','const');
 const symbols=['BookingDetailsResponse','BookingDetails','BookingForm','CancelBooking','ShortenServicing','createElement','useState','useEffect','useArgs','QueryClient','QueryClientProvider'];
 const result=Function(...symbols,src+'\nreturn {metadata,stories:{'+names.join(',')+'}, fixture:typeof fixture==="function"?fixture:null};')(BookingDetailsResponse,...symbols.slice(1).map(()=>()=>null));
 if(result.fixture)for(const state of ['Ordinary','History','Cancelled','InProgress','Finished','Removed','Future'])BookingDetailsResponse.parse(result.fixture(state));
 for(const name of names){
  const entry=Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.exportName===name)
   ??Object.values(index.entries).find(e=>e.title===result.metadata.title&&e.id.endsWith('--'+name.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase()));
  assert.ok(entry,'missing '+name);
  const args={...result.metadata.args,...result.stories[name].args};
  if(args.booking && name!=='ContactSafety')BookingDetailsResponse.parse(args.booking);
  mapping.push({title:result.metadata.title,export:name,id:entry.id,original:!['LongDetails','EmptyContacts','CancelledWithoutHistory'].includes(name)&&!(result.metadata.title.endsWith('Cancellation')&&['InProgress','Finished'].includes(name))});
  if(args.booking)fixtures[name]=args.booking;
 }
}
const base=BookingDetailsResponse.parse({...fixtures.Confirmed,start:new Date(currentTime+3600000).toISOString(),end:new Date(currentTime+7200000).toISOString()});
const causes=['ordinary','admin','owner_close','practitioner_hide','practitioner_block'];
const roles=['owner','practitioner','admin'];
const cancellation=BookingCancellation.parse({actorId:id,actorRole:'owner',cause:'ordinary',reason:'Проверенная причина',cancelledAt:new Date(currentTime).toISOString()});
const error=ApiError.parse({error:{code:'CONFLICT',message:'Проверочный конфликт'}});
const updates=[{...base,isCancelled:true,cancellation},{...base,terms:{...base.terms,tariff:null}}];
for(const cause of causes)for(const actorRole of roles)updates.push({...base,isCancelled:true,cancellation:{...cancellation,cause,actorRole,reason:'Длинная причина '.repeat(100)}});
for(const fixture of updates)BookingDetailsResponse.parse(fixture);
const responses=[0,15].map(servicingMinutes=>BookingServicingResponse.parse({bookingId:id,servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+servicingMinutes*60000).toISOString()}));
let server,browser,origin;
async function test(name,fn){
 const past=history.flatMap(r=>r.outcomes??[]).filter(x=>x.name===name);
 if(past.some(x=>x.status==='PASS'))return;
 if(past.filter(x=>x.status==='FAIL').length>=3){outcomes.push({name,status:'BLOCKED',reason:'Three prior failures'});return;}
 try{const evidence=await fn();outcomes.push({name,status:'PASS',attempt:past.length+1,evidence});}
 catch(e){outcomes.push({name,status:'FAIL',attempt:past.length+1,error:String(e.stack)});}
 console.log(name+': '+outcomes.at(-1).status);
}
async function open(story,{width=1440,manager=false}={}){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:1000},timezoneId:'America/Los_Angeles'});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);
 const localErrors=[],localResources=[];
 page.on('pageerror',e=>{localErrors.push(String(e));pageErrors.push(String(e));});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/')){localResources.push(r.url()+':'+r.status());resourceErrors.push(r.url()+':'+r.status());}});
 const state={mode:'success',pending:null,calls:[],localErrors,localResources};
 await ctx.route('**/api/v1/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  try{
   const call={method:req.method(),path,body:req.postDataJSON()};requests.push(call);state.calls.push(call);
   if(req.method()!=='POST'||![`/api/v1/bookings/${id}/cancellation`,`/api/v1/bookings/${id}/servicing`].includes(path)){unknown.push(call);return await route.abort();}
   if(state.mode==='pending')await new Promise(r=>state.pending=r);
   if(state.mode==='error'||state.mode==='conflict')return await route.fulfill({status:state.mode==='error'?500:409,json:error});
   const json=path.endsWith('cancellation')?BookingCancellation.parse({...cancellation,reason:call.body.reason}):BookingServicingResponse.parse({bookingId:id,servicingMinutes:call.body.servicingMinutes,servicingEnd:new Date(Date.parse(base.end)+call.body.servicingMinutes*60000).toISOString()});
   await route.fulfill({json});
  }catch(e){fatal.push('route: '+e);await route.abort();}
 });
 await page.clock.install({time:currentTime});
 await page.goto(origin+(manager?'/?path=/story/'+story:'/iframe.html?id='+story+'&viewMode=story'));
 const frame=manager?page.frameLocator('#storybook-preview-iframe'):page;
 const scope=frame.locator('#storybook-root');
 await scope.locator('h1,h2,[role="alert"],[role="status"]').first().waitFor();
 return {ctx,page,frame,scope,state};
}
async function args(e,story,updated){
 await e.page.evaluate(({story,updated})=>window.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:story,updatedArgs:updated}),{story,updated});
 await e.page.waitForTimeout(150);
}
function sid(title,name){return mapping.find(m=>m.title===title&&m.export===name).id;}
async function close(e){if(e.state.pending){e.state.mode='success';e.state.pending();}await e.ctx.close();}
async function visual(e){
 const data=await e.scope.evaluate(root=>{
  const html=document.documentElement,heading=root.querySelector('h1,h2'),field=root.querySelector('textarea,input[type=number]'),button=root.querySelector('button[type=submit]');
  const style=el=>el?Object.fromEntries(['fontFamily','fontSize','color','backgroundColor','boxSizing'].map(p=>[p,getComputedStyle(el)[p]])):null;
  return {overflow:html.scrollWidth>innerWidth+1,heading:style(heading),field:style(field),button:style(button),text:root.textContent};
 });
 assert.equal(data.overflow,false);assert.deepEqual(e.state.localErrors,[]);assert.deepEqual(e.state.localResources,[]);
 if(data.heading){assert.match(data.heading.fontFamily,/Segoe UI/);assert.equal(data.heading.boxSizing,'border-box');assert.equal(data.heading.color,'rgb(36, 36, 36)');}
 if(data.field){assert.match(data.field.fontFamily,/Segoe UI/);assert.equal(data.field.boxSizing,'border-box');assert.equal(data.field.color,'rgb(36, 36, 36)');}
 if(data.button){assert.match(data.button.fontFamily,/Segoe UI/);assert.equal(data.button.boxSizing,'border-box');}
 return data;
}
try{
 server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://local').pathname;assert.ok(!p.startsWith('/api/'));const file=resolve(root,'.'+(p==='/'?'/index.html':p));assert.ok(file.startsWith(root+'/'));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.ico':'image/x-icon','.json':'application/json'})[extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();

 await test('cancellation maxLength active danger style',async()=>{
  const e=await open(sid('TakeRoom/BookingCancellation','Ordinary'),{width:390});
  try{
   const field=e.scope.locator('#booking-cancellation-reason');
   await field.fill('А'.repeat(1999));await field.press('End');await field.pressSequentially('БВГ');
   assert.equal((await field.inputValue()).length,2000);
   await e.page.waitForTimeout(250);const data=await visual(e);assert.equal(data.button.backgroundColor,'rgb(255, 245, 243)');assert.equal(data.button.color,'rgb(179, 67, 64)');
   return {maxLength:2000,button:data.button,noPOST:e.state.calls.length===0};
  }finally{await close(e);}
 });
 await test('safe contacts and long content unclipped',async()=>{
  const e=await open(sid('TakeRoom/Booking','ContactSafety'),{width:390});
  try{
   const hrefs=await e.scope.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
   for(const href of ['https://example.test/path','https://t.me/example','http://example.test/contact','mailto:info@example.test'])assert.ok(hrefs.includes(href),href);
   await args(e,sid('TakeRoom/Booking','ContactSafety'),{booking:fixtures.LongDetails});
   const clips=await e.scope.locator('h1,h2,p,dd,a').evaluateAll(nodes=>nodes.filter(el=>{
    const cs=getComputedStyle(el);return (el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)&&['hidden','clip'].includes(cs.overflow);
   }).map(el=>el.textContent));
   assert.deepEqual(clips,[]);
   return {safeHrefs:hrefs,clipped:clips};
  }finally{await close(e);}
 });
 await test('manager story navigation isolates mutation cache',async()=>{
  const future=sid('TakeRoom/BookingServicing','Future'),practitioner=sid('TakeRoom/BookingServicing','Practitioner'),e=await open(future,{manager:true});
  try{
   await e.scope.getByRole('button',{name:'Сократить обслуживание'}).click();
   await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).waitFor();
   await e.page.locator('a[href$="'+practitioner+'"]').click();
   await e.scope.getByText('Сокращать обслуживание может хозяин или администратор.',{exact:true}).waitFor();
   assert.equal(await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).count(),0);
   await e.page.locator('a[href$="'+future+'"]').click();
   await e.scope.locator('#servicing-minutes').waitFor();
   assert.equal(await e.scope.locator('#servicing-minutes').inputValue(),'15');
   assert.equal(await e.scope.getByText('Длительность обслуживания сохранена.',{exact:true}).count(),0);
   assert.equal(e.state.calls.length,1);
   return {realSidebarNavigation:true,mutationSuccessDoesNotLeak:true,requests:e.state.calls};
  }finally{await close(e);}
 });

}catch(e){fatal.push(String(e.stack));}finally{
 await browser?.close();await new Promise(r=>server?server.close(r):r());
 const result={outcomes,fatal,unknown,pageErrors,resourceErrors,requests,mapping};
 await appendFile(report,'\n<!-- K11C_RESULT\n'+JSON.stringify(result,null,2)+'\n-->\n');
 console.log(JSON.stringify({outcomes:outcomes.map(({name,status,error})=>({name,status,error})),fatal,unknown}));
}

NODE
```

<!-- K11C_RESULT
{
  "outcomes": [
    {
      "name": "cancellation maxLength active danger style",
      "status": "PASS",
      "attempt": 2,
      "evidence": {
        "maxLength": 2000,
        "button": {
          "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "fontSize": "14px",
          "color": "rgb(179, 67, 64)",
          "backgroundColor": "rgb(255, 245, 243)",
          "boxSizing": "border-box"
        },
        "noPOST": true
      }
    }
  ],
  "fatal": [],
  "unknown": [],
  "pageErrors": [],
  "resourceErrors": [],
  "requests": [],
  "mapping": [
    {
      "title": "TakeRoom/Booking",
      "export": "Interval",
      "id": "takeroom-booking--interval",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Confirmed",
      "id": "takeroom-booking--confirmed",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LargeTotal",
      "id": "takeroom-booking--large-total",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "Cancelled",
      "id": "takeroom-booking--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "ContactSafety",
      "id": "takeroom-booking--contact-safety",
      "original": true
    },
    {
      "title": "TakeRoom/Booking",
      "export": "LongDetails",
      "id": "takeroom-booking--long-details",
      "original": false
    },
    {
      "title": "TakeRoom/Booking",
      "export": "EmptyContacts",
      "id": "takeroom-booking--empty-contacts",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Ordinary",
      "id": "takeroom-bookingcancellation--ordinary",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Administrator",
      "id": "takeroom-bookingcancellation--administrator",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "History",
      "id": "takeroom-bookingcancellation--history",
      "original": true
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "CancelledWithoutHistory",
      "id": "takeroom-bookingcancellation--cancelled-without-history",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "InProgress",
      "id": "takeroom-bookingcancellation--in-progress",
      "original": false
    },
    {
      "title": "TakeRoom/BookingCancellation",
      "export": "Finished",
      "id": "takeroom-bookingcancellation--finished",
      "original": false
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Future",
      "id": "takeroom-bookingservicing--future",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "InProgress",
      "id": "takeroom-bookingservicing--in-progress",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Finished",
      "id": "takeroom-bookingservicing--finished",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Removed",
      "id": "takeroom-bookingservicing--removed",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Cancelled",
      "id": "takeroom-bookingservicing--cancelled",
      "original": true
    },
    {
      "title": "TakeRoom/BookingServicing",
      "export": "Practitioner",
      "id": "takeroom-bookingservicing--practitioner",
      "original": true
    }
  ]
}
-->

## Read-only final review

B09 frozen manifest digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19; 578 source files compared, differences: [].

Compared with earlier pre-source readonly baseline, coordinated differences: ["apps/web/src/features/booking/ui/BookingDetails.tsx", "apps/web/src/features/manage-bookings/ui/ShortenServicing.tsx", "apps/web/src/pages/booking-details/ui/BookingDetailsPage.tsx"]. Coordinator confirmed all three K11b changes before gate: BookingDetails SnapshotTicket/PreservedTerms, BookingDetailsPage BookingNavigation, ShortenServicing ServicingField. All are local same-markup helper extractions for the 50-line limit. Other recorded production/models/API/contracts/config remain unchanged. No K11c production edit.

## Final story accounting

| Title / export | Actual index ID | Component | Origin |
|---|---|---|---|
| TakeRoom/Booking / Interval | takeroom-booking--interval | BookingForm | original |
| TakeRoom/Booking / Confirmed | takeroom-booking--confirmed | BookingDetails | original |
| TakeRoom/Booking / LargeTotal | takeroom-booking--large-total | BookingDetails | original |
| TakeRoom/Booking / Cancelled | takeroom-booking--cancelled | BookingDetails | original |
| TakeRoom/Booking / ContactSafety | takeroom-booking--contact-safety | BookingDetails | original |
| TakeRoom/Booking / LongDetails | takeroom-booking--long-details | BookingDetails | added edge |
| TakeRoom/Booking / EmptyContacts | takeroom-booking--empty-contacts | BookingDetails | added edge |
| TakeRoom/BookingCancellation / Ordinary | takeroom-bookingcancellation--ordinary | CancelBooking | original |
| TakeRoom/BookingCancellation / Administrator | takeroom-bookingcancellation--administrator | CancelBooking | original |
| TakeRoom/BookingCancellation / History | takeroom-bookingcancellation--history | CancelBooking | original |
| TakeRoom/BookingCancellation / CancelledWithoutHistory | takeroom-bookingcancellation--cancelled-without-history | CancelBooking | added edge |
| TakeRoom/BookingCancellation / InProgress | takeroom-bookingcancellation--in-progress | CancelBooking | added edge |
| TakeRoom/BookingCancellation / Finished | takeroom-bookingcancellation--finished | CancelBooking | added edge |
| TakeRoom/BookingServicing / Future | takeroom-bookingservicing--future | ShortenServicing | original |
| TakeRoom/BookingServicing / InProgress | takeroom-bookingservicing--in-progress | ShortenServicing | original |
| TakeRoom/BookingServicing / Finished | takeroom-bookingservicing--finished | ShortenServicing | original |
| TakeRoom/BookingServicing / Removed | takeroom-bookingservicing--removed | ShortenServicing | original |
| TakeRoom/BookingServicing / Cancelled | takeroom-bookingservicing--cancelled | ShortenServicing | original |
| TakeRoom/BookingServicing / Practitioner | takeroom-bookingservicing--practitioner | ShortenServicing | original |

## Final acceptance

- Shared B09 revision: make -C prog check (check2) PASS, web build PASS, Storybook build PASS. These common gates are attributed to coordinator evidence memory/verification/0063-B09.md, not independent K11c executions. Storybook command used by common gate: make -C prog sh with stdin pnpm --filter @app/web run storybook:build. Manifest digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19 binds these checks to this source.
- 19 actual stories, including all 14 original exports, each passed desktop1440x1000/narrow390x844: 38 views. Additional component args, precise temporal boundaries, 15 history cause/role combinations, mutation payloads/pending/errors/conflict/retry/reset, validation and keyboard, actual manager Controls, navigation/cache isolation, long content and safe contacts passed.
- Browser runs 1–6 and every attempt are retained above. isAdmin/pending case: two harness timing failures then attempt3 PASS; active danger-style case: one incorrect expected palette then attempt2 PASS after reading canonical CSS. Source stayed frozen; passed cases were skipped by the ledger on retries. No unhandled JS errors, failed resources, unknown API routes, forwarding, actual login, real writes or DB fixtures.
- All API responses parsed using actual exported contracts. Runtime story fixtures are schema parsed; ContactSafety is the documented component-boundary adversarial exception. POST cancellation uses current exact reason; POST servicing uses numeric minutes. Successful mutations retain presentational booking props until explicit args/Controls change. No claim of component story query refetch; actual page refetch belongs to K11b.
- Screenshot .cache/plan0063/K11c-booking-stories.png visually reviewed through direct SSH base64 and image tool, without writing any copy on the agent machine. Confirmed ticket, terms and current contacts are readable and use the production composition. Mobile/long states verified through DOM/computed-style and overflow checks.
- QueryClient stability: draft and pending survive isAdmin Controls edit, one POST; real sidebar navigation Future→Practitioner→Future discards mutation feedback and resets local input to15, without request/cache leakage.
- git -C prog diff --check -- apps/web/src/features/booking/ui/Booking.stories.js apps/web/src/features/manage-bookings/ui/Bookings.stories.js apps/web/src/features/manage-bookings/ui/Servicing.stories.js memory/verification/0063-K11c-booking-stories.md → PASS.
- Limits: mock-only acceptance does not establish server permissions, DB transactions/concurrency, real refetch in presentational stories, or native OS focus. Interval is only preserved BookingForm smoke, not a second K10 booking-flow acceptance. K19 end-to-end acceptance and all87 proposal story accounting remain with coordinator.

Final inline Make/Docker Node check: all 4 scoped text files end in newline and have no trailing whitespace → PASS.
