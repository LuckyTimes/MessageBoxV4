# K12g — publication presentation

Status: DONE. B04 common check/build PASS; 68 independent mocked browser checks PASS.
Host: vladimir-CompName. cwd: /home/vladimir/Documents/TakeRoom.
All project operations direct SSH taskstree-local, /bin/sh login=false.

## Baseline and scope
Publication scope clean before edits. Publication.module.css/report/PNG absent.
Accepted reference: .cache/plan0063/K07b12bc15b-batch-source-sha256.json.
Consumers legitimately change in batch8; final comparison uses coordinator manifest.
No hooks/API/contracts/invalidation/consumer edits. No DB/API writes or fixture scripts.
No dependency/config/test changes, no commits.

## Source verification
- make -C prog publication-format F="apps/web/src/features/publication/ui/PublicationControls.tsx apps/web/src/features/publication/ui/PublicationReadiness.tsx apps/web/src/features/publication/ui/CancelFutureBookings.tsx apps/web/src/features/publication/ui/Publication.module.css apps/web/src/features/publication/ui/Publication.stories.js" — PASS.
- make -C prog test F=apps/api/src/modules/places/domain/visibility.spec.ts — PASS 8/8, first attempt.
- git -C prog diff --check -- apps/web/src/features/publication/ui — PASS.
All commands prefixed ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && …'.

## Immutable shared/model/API comparison
77 manifest files checked; differences: ["apps/web/src/shared/ui/ContactValue.module.css", "apps/web/src/shared/ui/ContactValue.tsx", "apps/web/src/shared/ui/index.ts"].

## Source hashes
{
  "apps/web/src/features/publication/ui/PublicationReadiness.tsx": {
    "before": "4674d3c3c43039b269a0431e830a8351e65ac3278b644a15b4ee4061d8afebdd",
    "after": "69300ab890ee7130e7e940679ab74f7cc74f9193fd54d1c74ced2c794e9406a7"
  },
  "apps/web/src/features/publication/ui/Publication.stories.js": {
    "before": "68246582af0274ffb516f39a482ed3fb68cae1089e5a8c0be1aad9527d123053",
    "after": "160142f5e289d4dbc2852b5999e421c38ee7c0ed763d357a248b8f98e38878cb"
  },
  "apps/web/src/features/publication/ui/Publication.module.css": {
    "before": null,
    "after": "2b36676e47dacc4dbe5e31d2fe4126742d19f15e9769a6392e9bffc0084ee6d8"
  },
  "apps/web/src/features/publication/ui/PublicationControls.tsx": {
    "before": "9f948b18db1bd37c3fad173dcef9ad711994eb14994b8381f2465c8199404938",
    "after": "b7f8d14883b03084626a1fd42357cea0ffe19b13b502ba428b063d3a05734f03"
  },
  "apps/web/src/features/publication/ui/CancelFutureBookings.tsx": {
    "before": "982c6016d8f2a87e80d2a8fd783ca8d30ddd372c814f2219987f7fff2ead47e3",
    "after": "c8d0b306917401199a5e1335f8ae742273e7782322b20e2ad0c9023110791afa"
  }
}

## Acceptance boundary
Backend transaction/permissions consequences cannot be inferred from mocked browser evidence.

## B04 shared gate
Coordinator reports check2/web/Storybook PASS. Evidence: memory/verification/0063-B04.md.
Accepted manifest .cache/plan0063/B04-source-sha256.json (508 files), digest ac6d355d51d0c70ba41f5dc33dfb05cbe64e651382fe023865d62c42eccf3d3f.
Browser group2 awaiting GO; no rerun of shared checks.

## Inline browser probe
Executed through direct SSH and make -C prog sh, Node stdin; static ephemeral server and browser closed in finally. Successful independent cases append PASS checkpoints; retries skip prior completed cases. All fixtures schema validated before delivery. Consumer GET fixtures: AccountResponse current session; HoldingResponse + LocationListResponse; RoomResponse; LocationEditorResponse + RoomListResponse; PractitionerProfileResponse, PractitionerDetailsResponse, PractitionerScheduleResponse, ActivityListResponse, ServiceListResponse. No adjacent editor writes.

```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K12g-publication.md';
const id='10000000-0000-4000-8000-000000000001', owner='10000000-0000-4000-8000-000000000009', admin='10000000-0000-4000-8000-000000000008';
const holding='10000000-0000-4000-8000-000000000002', location='10000000-0000-4000-8000-000000000003', profile='10000000-0000-4000-8000-000000000004';
const base={published:true,closed:false,visible:true,missingRequirements:[]};
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const fixtures={
 holding:C.HoldingResponse.parse({id:holding,ownerAccountId:owner,name:'Холдинг',description:null,contacts}),
 locations:C.LocationListResponse.parse({items:[],total:0}),
 room:C.RoomResponse.parse({id,locationId:location,name:'Комната',description:null,equipment:[]}),
 rooms:C.RoomListResponse.parse({items:[],total:0}),
 profile:C.PractitionerProfileResponse.parse({id:profile,name:'Мастер',city:null}),
 details:C.PractitionerDetailsResponse.parse({id:profile,name:'Мастер',city:null,editable:true,description:null,education:null,contacts,activities:[],services:[]}),
 schedule:C.PractitionerScheduleResponse.parse({practitionerId:profile,name:'Мастер',city:null,schedule:{weekly:[],exceptions:[]}}),
 editor:C.LocationEditorResponse.parse({location:{id:location,holdingId:holding,name:'Локация',description:null,contactOverrides:contacts,effectiveContacts:contacts},geography:null,mapId:null,revision:'a'.repeat(64)}),
 activities:C.ActivityListResponse.parse({items:[]}),
 services:C.ServiceListResponse.parse({items:[]}),
};
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/PublicationLifecycle');
const story=(name)=>{const e=entries.find(e=>e.name===name);assert.ok(e,'story '+name);return e.id;};
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');const sb=u.pathname.startsWith('/sb/');
 const root=resolve(sb?'apps/web/dist/storybook':'apps/web/dist');
 let p=resolve(root,'.'+(sb?u.pathname.slice(3):u.pathname));
 if(!p.startsWith(root+'/'))p=root+'/index.html';
 try {const data=await readFile(p);res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream'});res.end(data);}
 catch {if(!sb&&!extname(p)){res.writeHead(200,{'content-type':'text/html'});res.end(await readFile(root+'/index.html'));}else res.writeHead(404).end();}
});
let browser;const checks=[], unexpected=[], js=[], resources=[];
const previous=new Set((await readFile(report,'utf8')).split('\n').filter(x=>x.startsWith('- PASS: ')).map(x=>x.slice(8)));
const check=async(name,fn)=>{if(previous.has(name)){console.log('SKIP previously passed',name);return;}await fn();checks.push(name);await appendFile(report,'\n- PASS: '+name+'\n');console.log('PASS',name);};
let origin;
async function setup({resource='rooms',state=base,role='owner',getError=0,mutationError=0,delay=0,count=3,errorMessage}={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();page.setDefaultTimeout(6000);
 page.on('pageerror',e=>js.push(String(e)));
 let current=C.PublicationResponse.parse(state), fail=getError;
 const requests=[];
 const error=(status)=>C.ApiError.parse({error:{code:'MOCK_ERROR',message:errorMessage||'Ошибка '+status}});
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname;
  if(url.origin!==origin){unexpected.push('external '+url.origin+p);return route.abort();}
  if(!p.startsWith('/api/'))return route.continue();
  requests.push({method:req.method(),path:p,body:req.postDataJSON()});
  const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(p.endsWith('/publication')||p.endsWith('/closure')||p.endsWith('/cancel-future-bookings')){
   if(req.method()==='GET'){
    if(fail){return json(error(fail),fail);}
    if(delay)await new Promise(r=>setTimeout(r,delay));
    return json(current);
   }
   if(delay)await new Promise(r=>setTimeout(r,delay));
   if(mutationError==='network')return route.abort('failed');
   if(mutationError)return json(error(mutationError),mutationError);
   const b=req.postDataJSON();
   if(p.endsWith('/publication')){C.SetPublicationRequest.parse(b);current=C.PublicationResponse.parse({...current,published:b.published,visible:b.published&&!current.closed});return json(current);}
   if(p.endsWith('/closure')){C.SetClosureRequest.parse(b);current=C.PublicationResponse.parse({...current,closed:b.closed,visible:current.published&&!b.closed});return json(current);}
   C.PageLifecycleRequest.parse(b);
   current=C.PublicationResponse.parse({...current,visible:false,...(resource==='practitioners'?{published:false}:{closed:true})});
   return json(C.PageLifecycleResponse.parse({publication:current,cancelledBookings:count}));
  }
  if(req.method()!=='GET'){unexpected.push(req.method()+' '+p);return route.abort();}
  if(p==='/api/v1/auth/sessions/current')return role==='guest'?json(error(401),401):json(C.AccountResponse.parse({id:role==='admin'?admin:owner,type:role,email:'fixture@example.test',status:'active'}));
  if(p.endsWith('/holding')||p==='/api/v1/holdings/mine')return json(fixtures.holding);
  if(p==='/api/v1/holdings/'+holding+'/locations')return json(fixtures.locations);
  if(p==='/api/v1/rooms/'+id)return json(fixtures.room);
  if(p==='/api/v1/location-editor/'+location)return json(fixtures.editor);
  if(p==='/api/v1/locations/'+location+'/rooms')return json(fixtures.rooms);
  if(p.endsWith('/details'))return json(fixtures.details);
  if(p.endsWith('/schedule'))return json(fixtures.schedule);
  if(p.endsWith('/practitioner')||p==='/api/v1/practitioners/mine')return json(fixtures.profile);
  if(p==='/api/v1/catalogs/activities')return json(fixtures.activities);
  if(p==='/api/v1/catalogs/services')return json(fixtures.services);
  unexpected.push(req.method()+' '+p);return route.abort();
 });
 page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))resources.push(r.status()+' '+r.url());});
 return {context,page,requests,retry:()=>{fail=0;},close:()=>context.close()};
}
async function remote(options={}){
 const s=await setup(options);
 await s.page.goto(origin+'/sb/iframe.html?id='+story('Remote State')+'&viewMode=story&args=resource:'+ (options.resource||'rooms'));
 return s;
}
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const writes=s=>s.requests.filter(r=>r.method!=='GET');
async function ready(s){await s.page.getByRole('heading',{name:'Публикация и состояние',exact:true}).waitFor();}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
async function bulk(s){
 await button(s.page,s.resource==='practitioners'?'Скрыть и отменить будущие брони':'Закрыть и отменить будущие брони').click();
 await s.page.getByLabel('Общий комментарий',{exact:true}).fill('  Проверочная причина  ');
 await button(s.page,'Продолжить к подтверждению').click();
}
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch();
 await check('original ten stories retained',async()=>{for(const name of ['Published','Hidden','Closed','Not Ready','Confirmation','Pending','Readiness Owner','Readiness Admin','Inactive Account','Async Anchor Navigation'])story(name);});
 for(const resource of ['holdings','locations','rooms','practitioners']){
  await check(resource+' loaded actions and toggles',async()=>{
   const s=await remote({resource,delay:150});await ready(s);
   assert.equal(await button(s.page,'Закрыть без отмены броней').count(),['locations','rooms'].includes(resource)?1:0);
   assert.equal(await s.page.getByRole('button',{name:/и отменить будущие брони/}).count(),resource==='holdings'?0:1);
   await button(s.page,'Скрыть страницу').click();
   await s.page.waitForFunction(()=>[...document.querySelectorAll('button')].filter(b=>b.textContent.includes('страницу')).every(b=>b.disabled));
   await button(s.page,'Опубликовать страницу').waitFor();
   await button(s.page,'Опубликовать страницу').click();await button(s.page,'Скрыть страницу').waitFor();
   if(['locations','rooms'].includes(resource)){
    await button(s.page,'Закрыть без отмены броней').click();await button(s.page,'Открыть для бронирования').waitFor();
    await button(s.page,'Открыть для бронирования').click();await button(s.page,'Закрыть без отмены броней').waitFor();
   }
   const w=writes(s);assert.deepEqual(w.map(x=>x.body),[{published:false},{published:true},...(['rooms','locations'].includes(resource)?[{closed:true},{closed:false}]:[])]);
   assert.ok(w.every(x=>x.method==='PUT'&&x.path.startsWith('/api/v1/'+resource+'/'+id+'/')));
   assert.ok(s.requests.filter(x=>x.method==='GET').length>=w.length+1);await s.close();
  });
  await check(resource+' GET error and explicit retry',async()=>{
   const s=await remote({resource,getError:403});await s.page.getByText('Публикация недоступна',{exact:true}).waitFor();assert.equal(writes(s).length,0);
   s.retry();await button(s.page,'Повторить').click();await ready(s);await s.close();
  });
  await check(resource+' published invisible and narrow',async()=>{
   const s=await remote({resource,state:{...base,visible:false,visibilityIssues:[{code:'accountInactive',target:{resource,id},missingRequirements:[]}]}});await ready(s);
   await s.page.getByText('Публикация включена, но страница пока не видна публично.').waitFor();await button(s.page,'Скрыть страницу').waitFor();
   await s.page.setViewportSize({width:390,height:844});await noOverflow(s.page);await s.close();
  });
 }
 for(const resource of ['locations','rooms','practitioners']){
  await check(resource+' bulk validation back abort confirm pending',async()=>{
   const s=await remote({resource,delay:200,count:resource==='rooms'?0:3});s.resource=resource;await ready(s);
   await button(s.page,resource==='practitioners'?'Скрыть и отменить будущие брони':'Закрыть и отменить будущие брони').click();
   const input=s.page.getByLabel('Общий комментарий',{exact:true});
   assert.equal(await input.getAttribute('maxlength'),'2000');assert.equal(await button(s.page,'Продолжить к подтверждению').isDisabled(),true);
   await input.fill('   ');assert.equal(await button(s.page,'Продолжить к подтверждению').isDisabled(),true);
   await input.fill('  Первая причина  ');await button(s.page,'Продолжить к подтверждению').click();
   await button(s.page,'Изменить комментарий').click();assert.equal(await input.inputValue(),'  Первая причина  ');
   await button(s.page,'Не отменять брони').click();assert.equal(writes(s).length,0);
   await bulk(s);await button(s.page,'Подтвердить отмену будущих броней').click();
   await s.page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Изменить комментарий'&&b.disabled));assert.equal(await button(s.page,'Не отменять брони').isDisabled(),true);
   await s.page.getByText('Отменено броней: '+(resource==='rooms'?0:3),{exact:true}).waitFor();
   assert.deepEqual(writes(s),[{method:'POST',path:'/api/v1/'+resource+'/'+id+'/cancel-future-bookings',body:{reason:'Проверочная причина',confirmed:true}}]);
   await s.close();
  });
 }
 for(const error of [403,409,'network']){
  await check('bulk error '+error+' no retry no optimistic success',async()=>{
   const s=await remote({mutationError:error});s.resource='rooms';await ready(s);await bulk(s);
   await button(s.page,'Подтвердить отмену будущих броней').click();
   await s.page.getByText(/Проверьте состояние страницы и историю броней перед новым действием/).waitFor();
   assert.equal(await s.page.getByText(/Отменено броней:/).count(),0);
   assert.equal(writes(s).length,1);assert.ok(s.requests.filter(r=>r.method==='GET').length>=2);await s.close();
  });
 }
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  for(const entry of entries.filter(e=>e.name!=='Async Anchor Navigation')){
   await check('story '+entry.name+' '+viewport.width,async()=>{
    const s=await setup();await s.page.setViewportSize(viewport);
    await s.page.goto(origin+'/sb/iframe.html?id='+entry.id+'&viewMode=story');await s.page.locator('#storybook-root section').first().waitFor();
    await noOverflow(s.page);
    if(entry.name==='Confirmation'){
     const input=s.page.getByLabel('Общий комментарий',{exact:true});await input.fill('Длинная причина '.repeat(120));
     await button(s.page,'Продолжить к подтверждению').click();await noOverflow(s.page);
     await s.page.getByText(/Идущие и завершённые сохранятся/).waitFor();
    }
    if(entry.name==='Readiness Owner'&&viewport.width===1440)await s.page.screenshot({path:'artifacts/anthropic-migration-0063/K12g-publication.png'});
    await s.close();
   });
  }
 }
 const issueTargets=[{resource:'rooms',id},{resource:'locations',id:location},{resource:'holdings',id:holding},{resource:'practitioners',id:profile}];
 for(const ownerId of [undefined,owner]){
  await check('readiness all codes links owner='+ownerId,async()=>{
   const state={...base,visible:false,visibilityIssues:issueTargets.flatMap(target=>[
    {code:'requirements',target,missingRequirements:['name','address','contact','schedule','tariff','minimumDuration','city','unknown']},
    {code:'unpublished',target,missingRequirements:[]},{code:'closed',target,missingRequirements:[]}])};
   // The production actor in RemoteState is "owner"; valid UUID owner IDs exercise foreign/admin and absent cases.
   if(ownerId&&ownerId!=='owner')state.ownerAccountId=ownerId;
   const s=await remote({state});await ready(s);
   const hrefs=await s.page.locator('[aria-label="Готовность публикации"] a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
   for(const suffix of ['/schedule#room-schedule','/rental-terms#terms-price','/rental-terms#terms-minimum','/edit#room-name'])assert.ok(hrefs.includes('/rooms/'+id+suffix));
   for(const anchor of ['name','address','contacts'])assert.ok(hrefs.includes('/locations/'+location+'#location-'+anchor));
   assert.ok(hrefs.includes('/rooms/'+id+'#publication-state'));
   if(state.ownerAccountId){assert.ok(hrefs.includes('/admin/accounts/'+owner+'/holding/edit#holding-name'));assert.ok(hrefs.includes('/admin/accounts/'+owner+'/practitioner'));}
   else assert.ok(hrefs.every(h=>!h.includes('/admin/')&&!h.includes('/account/')));
   await s.close();
  });
 }
 await check('readiness owner exact links and keyboard focus',async()=>{
  const s=await setup();await s.page.goto(origin+'/sb/iframe.html?id='+story('Readiness Owner')+'&viewMode=story');await ready(s);
  assert.equal(await s.page.getByRole('link',{name:'Открыть управление публикацией'}).first().getAttribute('href'),'/account/holding#publication-state');
  await s.page.keyboard.press('Tab');assert.ok(await s.page.evaluate(()=>document.activeElement.tagName==='A'||document.activeElement.tagName==='BUTTON'));await s.close();
 });
 await check('legacy readiness fallback and empty explicit issues precedence',async()=>{
  for(const state of [
   {...base,visible:false,missingRequirements:['schedule','unknown']},
   {...base,visible:false,missingRequirements:['schedule'],visibilityIssues:[]},
   base
  ]){
   const s=await remote({state});await ready(s);
   if(state.visibilityIssues){assert.equal(await s.page.getByRole('link',{name:'расписание',exact:true}).count(),0);await s.page.getByText(/Проверьте публикацию родительской страницы/).waitFor();}
   else if(!state.visible){await s.page.getByRole('link',{name:'расписание',exact:true}).waitFor();await s.page.getByText('unknown',{exact:true}).waitFor();}
   else assert.equal(await s.page.getByLabel('Готовность публикации',{exact:true}).count(),0);
   await s.close();
  }
 });
 const routes=[
  ['/account/holding','owner','holdings',holding],
  ['/admin/accounts/'+owner+'/holding','admin','holdings',holding],
  ['/locations/'+location,'owner','locations',location],
  ['/rooms/'+id,'owner','rooms',id],
  ['/account/profile','practitioner','practitioners',profile],
  ['/admin/accounts/'+owner+'/practitioner','admin','practitioners',profile],
 ];
 for(const [path,role,resource,targetId] of routes){
  await check('consumer '+path,async()=>{
   const s=await setup({role,resource,state:{...base,visible:false,ownerAccountId:owner,visibilityIssues:[{code:'requirements',target:{resource,id:targetId},missingRequirements:resource==='practitioners'?['name','city']:['name']}]}});await s.page.goto(origin+path);await ready(s);
   assert.ok(s.requests.some(r=>r.path==='/api/v1/'+resource+'/'+targetId+'/publication'));
   if(resource==='practitioners'){
    const hrefs=await s.page.locator('[aria-label="Готовность публикации"] a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
    assert.ok(hrefs.includes(role==='admin'?'/admin/accounts/'+owner+'/practitioner':'/account/profile'));
    assert.ok(hrefs.includes(role==='admin'?'/admin/accounts/'+owner+'/practitioner#practitioner-name':'/account/profile/edit#practitioner-name'));
   }
   assert.equal(writes(s).length,0);await s.close();
  });
 }
 for(const [path,role] of [['/account/holding','guest'],['/account/holding','practitioner'],['/admin/accounts/'+owner+'/holding','owner']]){
  await check('AuthRoute '+path+' '+role,async()=>{
   const s=await setup({role});await s.page.goto(origin+path);await s.page.waitForTimeout(400);
   assert.equal(await s.page.locator('#publication-state').count(),0);
   assert.equal(s.requests.filter(r=>r.path.endsWith('/publication')).length,0);await s.close();
  });
 }
 await check('async anchor dirty guard',async()=>{
  const s=await setup();await s.page.goto(origin+'/sb/iframe.html?id='+story('Async Anchor Navigation')+'&viewMode=story');
  await s.page.getByLabel('Черновик перед переходом').fill('draft');await s.page.getByRole('link',{name:'К полю после загрузки'}).click();
  await s.page.getByRole('dialog').waitFor();await button(s.page,'Остаться и продолжить').click();assert.equal(await s.page.getByLabel('Черновик перед переходом').inputValue(),'draft');await s.page.getByRole('link',{name:'К полю после загрузки'}).click();await button(s.page,'Уйти без сохранения').click();await s.page.getByLabel('Загруженное поле').waitFor();await s.close();
 });
 for(const resource of ['holdings','locations','rooms','practitioners']){
  await check(resource+' loading hidden and closure independence',async()=>{
   const s=await remote({resource,delay:500,state:{...base,published:false,closed:true,visible:false}});
   await s.page.getByRole('status').filter({hasText:'Загрузка публикации'}).waitFor();
   await ready(s);await button(s.page,'Опубликовать страницу').waitFor();
   if(['rooms','locations'].includes(resource))await button(s.page,'Открыть для бронирования').waitFor();
   await s.close();
  });
 }
 await check('long error review pending narrow',async()=>{
  const s=await remote({mutationError:409,delay:500,errorMessage:'Длинное сообщение сервера '.repeat(50)});s.resource='rooms';await ready(s);
  await s.page.setViewportSize({width:390,height:844});await bulk(s);await noOverflow(s.page);
  await button(s.page,'Подтвердить отмену будущих броней').click();
  await s.page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Изменить комментарий'&&b.disabled));
  await noOverflow(s.page);
  await s.page.getByText(/Длинное сообщение сервера/).waitFor();await noOverflow(s.page);assert.equal(writes(s).length,1);await s.close();
 });
 assert.deepEqual(unexpected,[]);assert.deepEqual(js,[]);assert.deepEqual(resources,[]);
 await appendFile(report,'\n## Browser attempt result\nPASS '+checks.length+' checks. JS/resource/unexpected API errors: 0. Mutations mocked in memory.\n'+checks.map(x=>'- '+x).join('\n')+'\n');
 console.log('TOTAL PASS',checks.length);
}catch(error){
 await appendFile(report,'\n## Browser attempt failure\n'+String(error)+'\nCompleted: '+checks.length+'\nUnexpected: '+JSON.stringify(unexpected)+'\nJS: '+JSON.stringify(js)+'\nResources: '+JSON.stringify(resources)+'\n');
 throw error;
}finally{await browser?.close();await new Promise(r=>server.close(r));}

```

- PASS: original ten stories retained

- PASS: holdings loaded actions and toggles

- PASS: holdings GET error and explicit retry

- PASS: holdings published invisible and narrow

- PASS: locations loaded actions and toggles

- PASS: locations GET error and explicit retry

- PASS: locations published invisible and narrow

- PASS: rooms loaded actions and toggles

- PASS: rooms GET error and explicit retry

- PASS: rooms published invisible and narrow

- PASS: practitioners loaded actions and toggles

- PASS: practitioners GET error and explicit retry

- PASS: practitioners published invisible and narrow

## Browser attempt failure
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

false !== true

Completed: 13
Unexpected: []
JS: []
Resources: []

Attempt1 bulk pending assertion ran before React pending render; wait for observable disabled state. Completed13 checks retained. Source unchanged.

- PASS: locations bulk validation back abort confirm pending

- PASS: rooms bulk validation back abort confirm pending

- PASS: practitioners bulk validation back abort confirm pending

- PASS: bulk error 403 no retry no optimistic success

- PASS: bulk error 409 no retry no optimistic success

- PASS: bulk error network no retry no optimistic success

- PASS: story Published 1440

- PASS: story Hidden 1440

- PASS: story Closed 1440

- PASS: story Not Ready 1440

- PASS: story Confirmation 1440

- PASS: story Pending 1440

- PASS: story Readiness Owner 1440

- PASS: story Readiness Admin 1440

- PASS: story Inactive Account 1440

- PASS: story Holding 1440

- PASS: story Location 1440

- PASS: story Practitioner 1440

- PASS: story Published Invisible 1440

- PASS: story Remote State 1440

- PASS: story Long Content 1440

- PASS: story Published 390

- PASS: story Hidden 390

- PASS: story Closed 390

- PASS: story Not Ready 390

- PASS: story Confirmation 390

- PASS: story Pending 390

- PASS: story Readiness Owner 390

- PASS: story Readiness Admin 390

- PASS: story Inactive Account 390

- PASS: story Holding 390

- PASS: story Location 390

- PASS: story Practitioner 390

- PASS: story Published Invisible 390

- PASS: story Remote State 390

- PASS: story Long Content 390

- PASS: readiness all codes links owner=undefined

- PASS: readiness all codes links owner=10000000-0000-4000-8000-000000000009

- PASS: readiness owner exact links and keyboard focus

- PASS: legacy readiness fallback and empty explicit issues precedence

- PASS: consumer /account/holding

- PASS: consumer /admin/accounts/10000000-0000-4000-8000-000000000009/holding

- PASS: consumer /locations/10000000-0000-4000-8000-000000000003

- PASS: consumer /rooms/10000000-0000-4000-8000-000000000001

- PASS: consumer /account/profile

- PASS: consumer /admin/accounts/10000000-0000-4000-8000-000000000009/practitioner

- PASS: AuthRoute /account/holding guest

- PASS: AuthRoute /account/holding practitioner

- PASS: AuthRoute /admin/accounts/10000000-0000-4000-8000-000000000009/holding owner

- PASS: async anchor dirty guard

## Browser attempt result
PASS 50 checks. JS/resource/unexpected API errors: 0. Mutations mocked in memory.
- locations bulk validation back abort confirm pending
- rooms bulk validation back abort confirm pending
- practitioners bulk validation back abort confirm pending
- bulk error 403 no retry no optimistic success
- bulk error 409 no retry no optimistic success
- bulk error network no retry no optimistic success
- story Published 1440
- story Hidden 1440
- story Closed 1440
- story Not Ready 1440
- story Confirmation 1440
- story Pending 1440
- story Readiness Owner 1440
- story Readiness Admin 1440
- story Inactive Account 1440
- story Holding 1440
- story Location 1440
- story Practitioner 1440
- story Published Invisible 1440
- story Remote State 1440
- story Long Content 1440
- story Published 390
- story Hidden 390
- story Closed 390
- story Not Ready 390
- story Confirmation 390
- story Pending 390
- story Readiness Owner 390
- story Readiness Admin 390
- story Inactive Account 390
- story Holding 390
- story Location 390
- story Practitioner 390
- story Published Invisible 390
- story Remote State 390
- story Long Content 390
- readiness all codes links owner=undefined
- readiness all codes links owner=10000000-0000-4000-8000-000000000009
- readiness owner exact links and keyboard focus
- legacy readiness fallback and empty explicit issues precedence
- consumer /account/holding
- consumer /admin/accounts/10000000-0000-4000-8000-000000000009/holding
- consumer /locations/10000000-0000-4000-8000-000000000003
- consumer /rooms/10000000-0000-4000-8000-000000000001
- consumer /account/profile
- consumer /admin/accounts/10000000-0000-4000-8000-000000000009/practitioner
- AuthRoute /account/holding guest
- AuthRoute /account/holding practitioner
- AuthRoute /admin/accounts/10000000-0000-4000-8000-000000000009/holding owner
- async anchor dirty guard

- PASS: holdings loading hidden and closure independence

- PASS: locations loading hidden and closure independence

- PASS: rooms loading hidden and closure independence

- PASS: practitioners loading hidden and closure independence

- PASS: long error review pending narrow

## Browser attempt result
PASS 5 checks. JS/resource/unexpected API errors: 0. Mutations mocked in memory.
- holdings loading hidden and closure independence
- locations loading hidden and closure independence
- rooms loading hidden and closure independence
- practitioners loading hidden and closure independence
- long error review pending narrow

## Final acceptance
68 unique PASS checkpoints:13 initial,50 remaining after timing correction,5 previously unasserted loading/hidden/long-error cases. No previously passed case rerun. First pending timing failure retained above; one affected-case correction passed. No source changes after freeze.
B04 final SHA508/508 unchanged. All hooks/API/readiness links/contracts/invalidation retained; legitimate ContactValue/index concurrent changes included in B04 manifest.
Screenshot artifacts/anthropic-migration-0063/K12g-publication.png reviewed from local SSH: Anthropic heading, neutral badges, bordered readiness block, secondary actions and muted danger action match production primitives. 1440×1000 and390×844 inspected by browser, no horizontal overflow.
No live writes, DB fixtures, real backend permission/transaction tests, commit or push. No account lifecycle/history or remaining consumer migration acceptance claimed. K19 integration/other package obligations remain.

Browser exact execution wrapper (inside direct SSH remote command):

```sh
python3 - <<'PY' | make -C prog sh
from pathlib import Path
s=Path('prog/memory/verification/0063-K12g-publication.md').read_text().split('```js\n',1)[1].split('\n```',1)[0]
print("node --input-type=module <<'K12G_NODE'\n"+s+"\nK12G_NODE")
PY
```

Final scoped diff-check PASS. Inline Node through make sh: new CSS and report trailing whitespace/final newline PASS. SHA contracts publication/page-lifecycle and invalidate-availability equal pre-edit baseline.
