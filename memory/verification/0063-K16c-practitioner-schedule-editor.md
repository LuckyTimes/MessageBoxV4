# K16c — Practitioner informational schedule editor

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom; Git root: prog.

Status: COMPLETE. Source migration, shared B09 gate and24/24 browser cases verified; screenshot viewed. History below retains intermediate stages and harness failures.

## Baseline

Existing shared dirty tree retained. Scoped status before edits:

```text
 M apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.tsx
 M apps/web/src/features/practitioner-schedule/ui/PractitionerSchedule.stories.js
 M apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx
?? apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.module.css
```

Immutable SHA256 before edits (K16a view source already released):

```text
21fcb1b419be25eb5d0fa9ec03b21cbaed1aa59cdd9e3a3fb49b177fb5110ad4  apps/web/src/features/practitioner-schedule/model/schedule-draft.ts
c9054a6808f3aa36fa1cc9bef38ae212798f83fb32902c501818ed2284273334  apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts
dc04bdffa19fbc615762a5240e796d6aa83290288b9f321f28f65c2d4085e754  apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts
85befcb13a8ec3d1fd499745cec8abe63174bf23ea38e0c4ac2af1c1de6a852f  apps/web/src/features/practitioner-schedule/api/schedule.ts
bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5  packages/contracts/src/practitioner-schedules.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b  apps/web/src/app/AuthRoute.tsx
1174ebaf6204b2c43e08df2d047a3caa476573ca9d1cf2f38b443acd5ac8ec72  apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts
af5d5cb9d6e16d726c528bbd38e4d0b51439d4a1cc42f8a7e571e96f808041cb  apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx
f6846d5dca3c3996ad312c2460c4eaa024444dca60bb696e350468d8ea4b6cfe  apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx
f3ad8acca5bbf18eaa8eea3a3f30204dc77430835047506669de3804372f296d  apps/web/src/features/room-schedule/ui/LocationAddressSearch.tsx
b11cc4e45cf61cd7f4f4e0167f04b2ee4328f552b9835c856ea7a40eef96bbd7  apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.tsx
1dec518930a497266c17520b6caeb99ba39497934aff5f2a25113d94ef5244c5  apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx
72a30bf1ba78a08d4a9d59965e2258f1e4a4a56f80c8c79a333b5013bdb7d8ec  apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.module.css
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d  apps/web/src/shared/navigation/unsaved-changes-context.ts
75dfdea4512c2e967c5d3073a6c40445788a025760353b32cc1b592fedb55bbd  apps/web/src/shared/navigation/UnsavedChangesProvider.module.css
627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f  apps/web/src/shared/navigation/index.ts
bc2eba8aa18461d120a7089f9ca8b27aa01ba43f0c5bc65be695a47e3c8150c7  apps/web/src/shared/navigation/UnsavedChanges.stories.js
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb  apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx
0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b  apps/web/src/shared/navigation/unsaved-changes.spec.ts
c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6  apps/web/src/shared/navigation/use-unsaved-changes.ts
3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad  apps/web/src/shared/navigation/UnsavedChangesProvider.tsx
1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7  apps/web/src/shared/navigation/use-route-anchor.ts
6b00b779b9be353305723e4b6bbdf50f20b12e5ba5385a75c448c631184b015e  apps/web/src/shared/ui/field-errors.ts
5c82fe240b4f1a7c470b491187cff71c21619709905b8b0ff28792d98507ab06  apps/web/src/shared/ui/FieldError.tsx
7fff5372014695b460afc376a977616970c7eba1f3ab4d32f6767b0ae1e6f9e6  apps/web/src/shared/ui/TextField.tsx
f9dda873df3fdc8f8fe682d3bcb0fd02327350b08222538e4bb3a10f291a5165  apps/web/src/shared/ui/Button.tsx
bf39d0c373d1514e38fa3378fe99c4846f2435720e60766a7b80458dbbc97761  apps/web/src/shared/ui/Alert.tsx
0148f40c29ecc8be30705e798c5b18a3fa0d87c9a9f713d12f13a491d13ef5e9  apps/web/src/shared/ui/Badge.tsx
ccdb358228f693fdb2f2372c73784916d08affed25c93c335b73d5e9448443a5  apps/web/src/shared/ui/Skeleton.tsx
```

K16a shared stories baseline contains Filled/Empty/MissingCity/Pending/SaveFailure/Midnight, GuardedStory and ViewFilled/ViewEmpty/ViewMissingCity/ViewExceptions/ViewMidnight. All will remain. Other owners may change shared/ui/index.ts; it is not owned here.

## Source stage

Eight source files prepared. Five scoped TSX use existing #shared/ui primitives and semantic HTML; editor models/API unchanged. New page CSS is local; feature CSS uses --tr-* tokens and collapses columns on narrow screens. Existing weekdays, stable IDs, native time/date values, add/remove callbacks, disabled gate, submit, notices and guard preserved. Weekly group error now also describes its fieldset. Stories change only Error to globalThis.Error; K16a View* exports and decorator retained.

Verification: scoped git -C prog diff --check PASS; exact eight-source Prettier through make -C prog sh PASS; inline Node via make -C prog sh immutable SHA 30/30 PASS, final newline/trailing whitespace9/9 PASS, story exports11/11 PASS. No check/web/Storybook build or browser run by this executor.

Status: SOURCE_READY awaiting coordinator shared gate and GO_BROWSER. Browser assertions and screenshot remain unverified. K16a source preserved, not independently accepted here; K16b calendar/shared grid, K09 public consumer and geography are outside this task. K13d geography already accepted separately.

Coordinator B09 check1: types PASS, lint FAIL (this task: PractitionerScheduleEditor 56 lines >50). Correction1: extracted existing weekly/exceptions markup unchanged into local ScheduleFields in the same file. Targeted Prettier via make -C prog sh and scoped git diff --check PASS. No executor check/build. Awaiting shared check2.

## Browser run 1 exact command

B09 coordinator check2/web/Storybook PASS. Frozen manifest578 digest1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19. All variants parsed before first navigation. API allowlist is explicit in script; any other API or external network aborts. Same-origin static GET only continues to local generated output server.

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'"'"'SH'"'"'
node --input-type=module <<'"'"'JS'"'"'

import assert from '"'"'node:assert/strict'"'"';
import {createServer} from '"'"'node:http'"'"';
import {readFile,appendFile,mkdir} from '"'"'node:fs/promises'"'"';
import {resolve,extname} from '"'"'node:path'"'"';
import {chromium} from '"'"'playwright'"'"';
import * as C from '"'"'./packages/contracts/dist/index.js'"'"';
const report='"'"'memory/verification/0063-K16c-practitioner-schedule-editor.md'"'"';
const previous=await readFile(report,'"'"'utf8'"'"'), passed=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const failures=[...previous.matchAll(/^- FAIL: (.+)$/gm)].map(x=>x[1]);
const results=[],unexpected=[],jsErrors=[],resources=[],requests=[],contexts=[],states=[],servers=[];
let browser,current='"'"'preflight'"'"',failure,app,sb;
const id='"'"'00000000-0000-4000-8000-000000000001'"'"',id2='"'"'00000000-0000-4000-8000-000000000002'"'"',actor='"'"'00000000-0000-4000-8000-000000000003'"'"',actor2='"'"'00000000-0000-4000-8000-000000000004'"'"';
const own='"'"'/account/profile/schedule'"'"',admin='"'"'/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',admin2='"'"'/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const ownApi='"'"'/api/v1/practitioners/mine/schedule'"'"',adminApi='"'"'/api/v1/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',adminApi2='"'"'/api/v1/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const city={providerPlaceId:'"'"'vladivostok'"'"',name:'"'"'Владивосток'"'"',region:'"'"'Приморский край'"'"',countryCode:'"'"'ru'"'"',timezone:'"'"'Asia/Vladivostok'"'"'};
const initial={practitionerId:id,name:'"'"'Мария — мастер с длинным профессиональным именем и специализацией'"'"',city,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],exceptions:[{date:'"'"'2026-11-20'"'"',intervals:[]},{date:'"'"'2026-11-21'"'"',intervals:[{startMinute:720,endMinute:960}]}]}};
const second={...initial,practitionerId:id2,name:'"'"'Другой мастер'"'"',schedule:{weekly:[{weekday:1,intervals:[{startMinute:660,endMinute:780}]}],exceptions:[]}};
const changedCity={...initial,city:{...city,providerPlaceId:'"'"'perm'"'"',name:'"'"'Пермь'"'"',region:'"'"'Пермский край'"'"',timezone:'"'"'Asia/Yekaterinburg'"'"'}},missing={...initial,city:null};
const normalized={...initial,schedule:{...initial.schedule,weekly:[{weekday:1,intervals:[{startMinute:600,endMinute:720}]}]}};
for(const f of [initial,second,changedCity,missing,normalized])C.PractitionerScheduleResponse.parse(f);
const accounts={};for(const role of ['"'"'practitioner'"'"','"'"'admin'"'"','"'"'owner'"'"'])for(const a of [actor,actor2])accounts[role+a]=C.AccountResponse.parse({id:a,email:'"'"'probe@example.test'"'"',type:role,status:'"'"'active'"'"'});
const profile=C.PractitionerProfileResponse.parse({id,name:'"'"'Мария'"'"',city});
const details=C.PractitionerDetailsResponse.parse({...profile,editable:true,description:null,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[],services:[]});
const catalogs={activities:C.ActivityListResponse.parse({items:[]}),services:C.ServiceListResponse.parse({items:[]})},accountList=C.AccountListResponse.parse({items:[],total:0});
const errors={};for(const [code,msg] of [[401,'"'"'Нет сессии'"'"'],[503,'"'"'Расписание временно недоступно'"'"'],[400,'"'"'Сервер отклонил пересекающиеся интервалы'"'"'],[409,'"'"'Mock 409: расписание не сохранено'"'"']])errors[code]=C.ApiError.parse({error:{code:'"'"'TEST_ERROR'"'"',message:msg}});
const mime={'"'"'.html'"'"':'"'"'text/html'"'"','"'"'.js'"'"':'"'"'text/javascript'"'"','"'"'.css'"'"':'"'"'text/css'"'"','"'"'.json'"'"':'"'"'application/json'"'"','"'"'.svg'"'"':'"'"'image/svg+xml'"'"','"'"'.png'"'"':'"'"'image/png'"'"','"'"'.woff2'"'"':'"'"'font/woff2'"'"','"'"'.ico'"'"':'"'"'image/x-icon'"'"'};
async function serve(directory,fallback){
 const root=resolve(directory),server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'"'"'http://localhost'"'"').pathname,path=resolve(root,'"'"'.'"'"'+(pathname==='"'"'/'"'"'?'"'"'/index.html'"'"':pathname));
  if(!path.startsWith(root+'"'"'/'"'"')){res.writeHead(403).end();return;}
  try{const body=await readFile(path);res.writeHead(200,{'"'"'content-type'"'"':mime[extname(path)]??'"'"'application/octet-stream'"'"'}).end(body);}
  catch{if(fallback&&!extname(pathname))res.writeHead(200,{'"'"'content-type'"'"':'"'"'text/html'"'"'}).end(await readFile(root+'"'"'/index.html'"'"'));else res.writeHead(404).end();}
 });await new Promise(done=>server.listen(0,'"'"'127.0.0.1'"'"',done));servers.push(server);return '"'"'http://127.0.0.1:'"'"'+server.address().port;
}
async function response(route,data,status=200){await route.fulfill({status,contentType:'"'"'application/json'"'"',body:JSON.stringify(data)});}
async function makePage(mode={},origin=app){
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'"'"'UTC'"'"',serviceWorkers:'"'"'block'"'"'});contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('"'"'pageerror'"'"',e=>jsErrors.push(e.message));page.on('"'"'response'"'"',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('"'"'/api/'"'"'))resources.push(r.status()+'"'"' '"'"'+r.url());});
 const state={data:structuredClone(initial),role:'"'"'practitioner'"'"',actor,writes:[],gets:0,sessionGets:0,...mode};states.push(state);
 await context.route('"'"'**/*'"'"',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
  try{
   if(url.origin!==origin){unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   if(!path.startsWith('"'"'/api/'"'"')){if(method==='"'"'GET'"'"'){await route.continue();return;}unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   requests.push(method+'"'"' '"'"'+url.pathname+url.search);
   if(path==='"'"'/api/v1/auth/sessions/current'"'"'&&method==='"'"'GET'"'"'){state.sessionGets++;await response(route,state.guest?errors[401]:accounts[state.role+state.actor],state.guest?401:200);return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'GET'"'"'){state.gets++;if(state.holdGet)await new Promise(done=>state.releaseGet=done);if(state.errorGet){await response(route,errors[503],503);return;}await response(route,C.PractitionerScheduleResponse.parse(path===adminApi2?second:state.data));return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'PUT'"'"'){
    const body=C.PractitionerScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['"'"'exceptions'"'"','"'"'weekly'"'"']);state.writes.push({method,path,body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);if(state.failSave){await response(route,errors[state.failSave],state.failSave);return;}
    state.data=C.PractitionerScheduleResponse.parse(state.normalize?{...state.data,schedule:normalized.schedule}:{...state.data,schedule:body});await response(route,state.data);return;
   }
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine'"'"'){await response(route,profile);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine/details'"'"'){await response(route,details);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/activities'"'"'){await response(route,catalogs.activities);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/services'"'"'){await response(route,catalogs.services);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/admin/accounts'"'"'&&url.search==='"'"'?offset=0&limit=50'"'"'){await response(route,accountList);return;}
   unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();
  }catch(e){unexpected.push('"'"'handler '"'"'+String(e));await route.abort();}
 });return {page,state,context};
}
const form=p=>p.getByRole('"'"'form'"'"',{name:'"'"'Расписание мастера'"'"',exact:true}),time=(p,label)=>form(p).getByLabel(label,{exact:true}),save=p=>form(p).getByRole('"'"'button'"'"',{name:'"'"'Сохранить расписание'"'"',exact:true});
async function ready(p){await time(p,'"'"'Понедельник начало 1'"'"').waitFor();}
async function open(mode={},path=own){const x=await makePage(mode);await x.page.goto(app+path);return x;}
async function until(fn){for(let i=0;i<200;i++){if(fn())return;await new Promise(done=>setTimeout(done,25));}assert.fail('"'"'condition timeout'"'"');}
async function check(name,fn){if(passed.has(name)){console.log('"'"'SKIP '"'"'+name);return;}assert(failures.filter(n=>n===name).length<3,'"'"'attempt cap '"'"'+name);current=name;await fn();results.push(name);console.log('"'"'PASS '"'"'+name);}
async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
async function linked(p,field){assert.equal(await field.getAttribute('"'"'aria-invalid'"'"'),'"'"'true'"'"');const id=await field.getAttribute('"'"'aria-describedby'"'"');assert(id);assert.equal(id.split('"'"' '"'"').length,1);assert(await p.locator('"'"'[id="'"'"'+id+'"'"'"]'"'"').textContent());}
try{
 app=await serve('"'"'apps/web/dist'"'"',true);sb=await serve('"'"'apps/web/dist/storybook'"'"',false);browser=await chromium.launch({headless:true});
 await check('"'"'own admin desktop mobile and local timezone'"'"',async()=>{
  for(const [role,path] of [['"'"'practitioner'"'"',own],['"'"'admin'"'"',admin]]){const {page,state,context}=await open({role},path);await ready(page);assert.equal(await page.locator('"'"'main'"'"').count(),1);assert((await form(page).textContent()).includes('"'"'Asia/Vladivostok'"'"'));assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');
   for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);await save(page).scrollIntoViewIfNeeded();assert(await save(page).isVisible());}assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'guest wrong roles and invalid admin id'"'"',async()=>{
  for(const [mode,path] of [[{guest:true},own],[{role:'"'"'owner'"'"'},own],[{role:'"'"'admin'"'"'},own],[{role:'"'"'practitioner'"'"'},admin],[{role:'"'"'admin'"'"'},'"'"'/admin/practitioners/invalid/schedule'"'"']]){const {page,state,context}=await open(mode,path);
   if(mode.guest)await page.waitForURL(app+'"'"'/login'"'"');else if(path.includes('"'"'invalid'"'"'))await page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Профиль недоступен'"'"'}).waitFor();else await page.getByRole('"'"'heading'"'"',{name:'"'"'Доступ запрещён'"'"'}).waitFor();assert.equal(state.gets,0);assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'delayed loading and read error retry'"'"',async()=>{
  const x=await open({holdGet:true});await x.page.getByRole('"'"'status'"'"').filter({hasText:'"'"'Загрузка расписания…'"'"'}).waitFor();x.state.holdGet=false;x.state.releaseGet();await ready(x.page);await x.context.close();
  const y=await open({errorGet:true});await y.page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Расписание недоступно'"'"'}).waitFor();y.state.errorGet=false;await y.page.getByRole('"'"'button'"'"',{name:'"'"'Повторить'"'"',exact:true}).click();await ready(y.page);assert(y.state.gets>=2);await y.context.close();
 });
 await check('"'"'missing city disabled and existing profile link'"'"',async()=>{
  const {page,state,context}=await open({data:missing});await ready(page);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);assert.equal(state.writes.length,0);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Редактировать профиль мастера'"'"',exact:true}).waitFor();await page.getByLabel('"'"'Имя мастера'"'"',{exact:false}).waitFor();await context.close();
 });
 await check('"'"'multiple intervals midnight exceptions pending exact own PUT'"'"',async()=>{
  const {page,state,context}=await open({holdSave:true});await ready(page);const monday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true});
  await monday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');assert.equal(await time(page,'"'"'Понедельник конец 3'"'"').inputValue(),'"'"'18:00'"'"');await monday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 3'"'"',exact:true}).click();
  await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'22:00'"'"');await time(page,'"'"'Понедельник конец 2'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник начало 1'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник конец 1'"'"').fill('"'"'02:00'"'"');
  const wednesday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Среда'"'"',exact:true});await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await wednesday.getByText('"'"'Закрыто'"'"',{exact:true}).waitFor();
  await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();const exception=form(page).getByRole('"'"'group'"'"',{name:'"'"'Исключение даты'"'"',exact:true}).last();assert.equal(await exception.getByLabel('"'"'Дата'"'"',{exact:true}).inputValue(),'"'"''"'"');await exception.getByLabel('"'"'Дата'"'"',{exact:true}).fill('"'"'2026-12-01'"'"');await exception.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Вернуть часы недели'"'"',exact:true}).click();
  await save(page).click();await until(()=>state.writes.length===1);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:540,endMinute:720},{startMinute:1320,endMinute:1440}]:i===1?[{startMinute:0,endMinute:120}]:[]})),exceptions:initial.schedule.exceptions};
  assert.deepEqual(state.writes,[{method:'"'"'PUT'"'"',path:ownApi,body:expected}]);state.holdSave=false;state.releaseSave();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'linked validation blank time date and 15 minute step no PUT'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);const start=time(page,'"'"'Понедельник начало 1'"'"');await start.fill('"'"'09:10'"'"');await save(page).click();await linked(page,start);await start.fill('"'"''"'"');await save(page).click();await linked(page,start);await start.fill('"'"'09:00'"'"');await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();await save(page).click();await linked(page,form(page).getByLabel('"'"'Дата'"'"',{exact:true}).last());assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'server-only invalidity 409 retained draft normalized success and cancel guard'"'"',async()=>{
  const {page,state,context}=await open({failSave:400});await ready(page);await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Сервер отклонил'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=409;await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Mock 409'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.getByRole('"'"'dialog'"'"').waitFor();await page.getByRole('"'"'button'"'"',{name:'"'"'Остаться и продолжить'"'"'}).click();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=0;state.normalize=true;await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:00'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').count(),0);assert.equal(state.writes.length,3);assert.deepEqual(state.writes[0].body,state.writes[2].body);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'dirty confirm navigation and admin endpoint back link'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(state.writes.length,1);assert.equal(state.writes[0].path,adminApi);
  await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'11:15'"'"');await page.getByRole('"'"'navigation'"'"',{name:'"'"'Навигация расписания'"'"'}).getByRole('"'"'link'"'"',{name:'"'"'Управление аккаунтами'"'"'}).click();await page.getByRole('"'"'button'"'"',{name:'"'"'Уйти без сохранения'"'"'}).click();await page.waitForURL(app+'"'"'/admin/accounts'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Управление аккаунтами'"'"'}).waitFor();assert.equal(state.writes.length,1);await context.close();
 });
 await check('"'"'two actors same mounted route reset draft'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');const before=state.sessionGets;state.actor=actor2;state.data=structuredClone(second);await page.evaluate(()=>document.dispatchEvent(new Event('"'"'visibilitychange'"'"')));await until(()=>state.sessionGets>before);await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'two admin targets mounted history transition reset draft'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.evaluate(path=>{history.pushState({idx:1},'"'"''"'"',path);dispatchEvent(new PopStateEvent('"'"'popstate'"'"',{state:{idx:1}}));},admin2);await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'simulated city fresh mount and reconnect dirty refetch local hours'"'"',async()=>{
  const x=await open({data:changedCity});await ready(x.page);assert((await form(x.page).textContent()).includes('"'"'Asia/Yekaterinburg'"'"'));assert.equal(await time(x.page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');await x.context.close();
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.clock.install();await page.clock.fastForward(31000);const before=state.gets;state.data=structuredClone(changedCity);await page.evaluate(()=>{dispatchEvent(new Event('"'"'offline'"'"'));dispatchEvent(new Event('"'"'online'"'"'));});await until(()=>state.gets>before);await form(page).getByText('"'"'Все часы — по времени города профиля: Asia/Yekaterinburg'"'"',{exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:15'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'14:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 const index=JSON.parse(await readFile('"'"'apps/web/dist/storybook/index.json'"'"','"'"'utf8'"'"')),stories=Object.values(index.entries).filter(e=>e.type==='"'"'story'"'"'&&e.title==='"'"'TakeRoom/PractitionerSchedule'"'"');
 await check('"'"'actual Storybook index six editor five view'"'"',async()=>{assert.equal(stories.length,11);for(const suffix of ['"'"'filled'"'"','"'"'empty'"'"','"'"'missing-city'"'"','"'"'pending'"'"','"'"'save-failure'"'"','"'"'midnight'"'"','"'"'view-filled'"'"','"'"'view-empty'"'"','"'"'view-missing-city'"'"','"'"'view-exceptions'"'"','"'"'view-midnight'"'"'])assert(stories.some(s=>s.id.endsWith('"'"'--'"'"'+suffix)));});
 for(const story of stories)await check('"'"'story '"'"'+story.id,async()=>{
  const {page,context}=await makePage({},sb);await page.goto(sb+'"'"'/iframe.html?id='"'"'+story.id+'"'"'&viewMode=story'"'"');const root=page.locator('"'"'#storybook-root'"'"'),isView=story.id.includes('"'"'--view-'"'"');
  if(isView){await root.getByRole('"'"'region'"'"',{name:'"'"'Информационные часы мастера'"'"'}).waitFor();assert((await root.textContent()).includes(story.id.endsWith('"'"'--view-missing-city'"'"')?'"'"'город не выбран'"'"':'"'"'Europe/Moscow'"'"'));}
  else{
   await form(page).waitFor();assert.equal(await form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).count(),1);
   if(story.id.endsWith('"'"'--pending'"'"')||story.id.endsWith('"'"'--missing-city'"'"'))assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
   if(story.id.endsWith('"'"'--empty'"'"'))assert.equal(await form(page).getByText('"'"'Закрыто'"'"',{exact:true}).count(),7);
   if(story.id.endsWith('"'"'--midnight'"'"'))assert.equal(await time(page,'"'"'Понедельник конец 1'"'"').inputValue(),'"'"'00:00'"'"');
   if(story.id.endsWith('"'"'--save-failure'"'"')){await save(page).click();await root.getByRole('"'"'alert'"'"').waitFor();}
   if(story.id.endsWith('"'"'--filled'"'"')){const add=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true});await time(page,'"'"'Понедельник начало 1'"'"').focus();for(let i=0;i<5;i++)await page.keyboard.press('"'"'Tab'"'"');assert(await form(page).evaluate(e=>e.contains(document.activeElement)));await add.focus();assert(await add.evaluate(e=>getComputedStyle(e).outlineStyle!=='"'"'none'"'"'));await page.keyboard.press('"'"'Enter'"'"');assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');}
  }for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);}await context.close();
 });
 await check('"'"'screenshot counters'"'"',async()=>{
  const {page,context}=await open();await ready(page);await mkdir('"'"'artifacts/anthropic-migration-0063'"'"',{recursive:true});await page.screenshot({path:'"'"'artifacts/anthropic-migration-0063/K16c-practitioner-schedule-editor.png'"'"',fullPage:true});await context.close();assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(resources,[]);
 });
}catch(e){failure=e;console.error('"'"'FAIL '"'"'+current+'"'"' '"'"'+String(e));}
finally{
 const summary={passed:results.length,failed:failure?current:null,unexpected,jsErrors,resources,realWrites:0,mockPuts:states.reduce((sum,s)=>sum+s.writes.length,0),requests:[...new Set(requests)].sort(),writes:states.flatMap(s=>s.writes)};
 await appendFile(report,'"'"'\n## Browser execution results\n\n'"'"'+results.map(n=>'"'"'- PASS: '"'"'+n).join('"'"'\n'"'"')+(failure?'"'"'\n- FAIL: '"'"'+current+'"'"'\n\n'"'"'+String(failure)+'"'"'\n'"'"':'"'"''"'"')+'"'"'\n\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'json\n'"'"'+JSON.stringify(summary,null,2)+'"'"'\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'\n'"'"');
 for(const state of states){state.releaseGet?.();state.releaseSave?.();}for(const context of contexts)await context.close();if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));console.log(JSON.stringify(summary));
}
if(failure)throw failure;

JS
SH'
```

## Browser execution results

- PASS: own admin desktop mobile and local timezone
- PASS: guest wrong roles and invalid admin id
- PASS: delayed loading and read error retry
- PASS: missing city disabled and existing profile link
- FAIL: multiple intervals midnight exceptions pending exact own PUT

AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

27 !== 0



```json
{
  "passed": 4,
  "failed": "multiple intervals midnight exceptions pending exact own PUT",
  "unexpected": [],
  "jsErrors": [],
  "resources": [],
  "realWrites": 0,
  "mockPuts": 1,
  "requests": [
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000001/schedule",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/practitioners/mine/schedule",
    "PUT /api/v1/practitioners/mine/schedule"
  ],
  "writes": [
    {
      "method": "PUT",
      "path": "/api/v1/practitioners/mine/schedule",
      "body": {
        "weekly": [
          {
            "weekday": 1,
            "intervals": [
              {
                "startMinute": 540,
                "endMinute": 720
              },
              {
                "startMinute": 1320,
                "endMinute": 1440
              }
            ]
          },
          {
            "weekday": 2,
            "intervals": [
              {
                "startMinute": 0,
                "endMinute": 120
              }
            ]
          },
          {
            "weekday": 3,
            "intervals": []
          },
          {
            "weekday": 4,
            "intervals": []
          },
          {
            "weekday": 5,
            "intervals": []
          },
          {
            "weekday": 6,
            "intervals": []
          },
          {
            "weekday": 7,
            "intervals": []
          }
        ],
        "exceptions": [
          {
            "date": "2026-11-20",
            "intervals": []
          },
          {
            "date": "2026-11-21",
            "intervals": [
              {
                "startMinute": 720,
                "endMinute": 960
              }
            ]
          }
        ]
      }
    }
  ]
}
```

## Browser run 2 exact command

Run1 pending assertion sampled before React disabled commit; harness fix1 waits for submit disabled. Source unchanged; four PASS cases skipped. Failure count for this case1, all others0.

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'"'"'SH'"'"'
node --input-type=module <<'"'"'JS'"'"'

import assert from '"'"'node:assert/strict'"'"';
import {createServer} from '"'"'node:http'"'"';
import {readFile,appendFile,mkdir} from '"'"'node:fs/promises'"'"';
import {resolve,extname} from '"'"'node:path'"'"';
import {chromium} from '"'"'playwright'"'"';
import * as C from '"'"'./packages/contracts/dist/index.js'"'"';
const report='"'"'memory/verification/0063-K16c-practitioner-schedule-editor.md'"'"';
const previous=await readFile(report,'"'"'utf8'"'"'), passed=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const failures=[...previous.matchAll(/^- FAIL: (.+)$/gm)].map(x=>x[1]);
const results=[],unexpected=[],jsErrors=[],resources=[],requests=[],contexts=[],states=[],servers=[];
let browser,current='"'"'preflight'"'"',failure,app,sb;
const id='"'"'00000000-0000-4000-8000-000000000001'"'"',id2='"'"'00000000-0000-4000-8000-000000000002'"'"',actor='"'"'00000000-0000-4000-8000-000000000003'"'"',actor2='"'"'00000000-0000-4000-8000-000000000004'"'"';
const own='"'"'/account/profile/schedule'"'"',admin='"'"'/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',admin2='"'"'/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const ownApi='"'"'/api/v1/practitioners/mine/schedule'"'"',adminApi='"'"'/api/v1/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',adminApi2='"'"'/api/v1/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const city={providerPlaceId:'"'"'vladivostok'"'"',name:'"'"'Владивосток'"'"',region:'"'"'Приморский край'"'"',countryCode:'"'"'ru'"'"',timezone:'"'"'Asia/Vladivostok'"'"'};
const initial={practitionerId:id,name:'"'"'Мария — мастер с длинным профессиональным именем и специализацией'"'"',city,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],exceptions:[{date:'"'"'2026-11-20'"'"',intervals:[]},{date:'"'"'2026-11-21'"'"',intervals:[{startMinute:720,endMinute:960}]}]}};
const second={...initial,practitionerId:id2,name:'"'"'Другой мастер'"'"',schedule:{weekly:[{weekday:1,intervals:[{startMinute:660,endMinute:780}]}],exceptions:[]}};
const changedCity={...initial,city:{...city,providerPlaceId:'"'"'perm'"'"',name:'"'"'Пермь'"'"',region:'"'"'Пермский край'"'"',timezone:'"'"'Asia/Yekaterinburg'"'"'}},missing={...initial,city:null};
const normalized={...initial,schedule:{...initial.schedule,weekly:[{weekday:1,intervals:[{startMinute:600,endMinute:720}]}]}};
for(const f of [initial,second,changedCity,missing,normalized])C.PractitionerScheduleResponse.parse(f);
const accounts={};for(const role of ['"'"'practitioner'"'"','"'"'admin'"'"','"'"'owner'"'"'])for(const a of [actor,actor2])accounts[role+a]=C.AccountResponse.parse({id:a,email:'"'"'probe@example.test'"'"',type:role,status:'"'"'active'"'"'});
const profile=C.PractitionerProfileResponse.parse({id,name:'"'"'Мария'"'"',city});
const details=C.PractitionerDetailsResponse.parse({...profile,editable:true,description:null,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[],services:[]});
const catalogs={activities:C.ActivityListResponse.parse({items:[]}),services:C.ServiceListResponse.parse({items:[]})},accountList=C.AccountListResponse.parse({items:[],total:0});
const errors={};for(const [code,msg] of [[401,'"'"'Нет сессии'"'"'],[503,'"'"'Расписание временно недоступно'"'"'],[400,'"'"'Сервер отклонил пересекающиеся интервалы'"'"'],[409,'"'"'Mock 409: расписание не сохранено'"'"']])errors[code]=C.ApiError.parse({error:{code:'"'"'TEST_ERROR'"'"',message:msg}});
const mime={'"'"'.html'"'"':'"'"'text/html'"'"','"'"'.js'"'"':'"'"'text/javascript'"'"','"'"'.css'"'"':'"'"'text/css'"'"','"'"'.json'"'"':'"'"'application/json'"'"','"'"'.svg'"'"':'"'"'image/svg+xml'"'"','"'"'.png'"'"':'"'"'image/png'"'"','"'"'.woff2'"'"':'"'"'font/woff2'"'"','"'"'.ico'"'"':'"'"'image/x-icon'"'"'};
async function serve(directory,fallback){
 const root=resolve(directory),server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'"'"'http://localhost'"'"').pathname,path=resolve(root,'"'"'.'"'"'+(pathname==='"'"'/'"'"'?'"'"'/index.html'"'"':pathname));
  if(!path.startsWith(root+'"'"'/'"'"')){res.writeHead(403).end();return;}
  try{const body=await readFile(path);res.writeHead(200,{'"'"'content-type'"'"':mime[extname(path)]??'"'"'application/octet-stream'"'"'}).end(body);}
  catch{if(fallback&&!extname(pathname))res.writeHead(200,{'"'"'content-type'"'"':'"'"'text/html'"'"'}).end(await readFile(root+'"'"'/index.html'"'"'));else res.writeHead(404).end();}
 });await new Promise(done=>server.listen(0,'"'"'127.0.0.1'"'"',done));servers.push(server);return '"'"'http://127.0.0.1:'"'"'+server.address().port;
}
async function response(route,data,status=200){await route.fulfill({status,contentType:'"'"'application/json'"'"',body:JSON.stringify(data)});}
async function makePage(mode={},origin=app){
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'"'"'UTC'"'"',serviceWorkers:'"'"'block'"'"'});contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('"'"'pageerror'"'"',e=>jsErrors.push(e.message));page.on('"'"'response'"'"',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('"'"'/api/'"'"'))resources.push(r.status()+'"'"' '"'"'+r.url());});
 const state={data:structuredClone(initial),role:'"'"'practitioner'"'"',actor,writes:[],gets:0,sessionGets:0,...mode};states.push(state);
 await context.route('"'"'**/*'"'"',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
  try{
   if(url.origin!==origin){unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   if(!path.startsWith('"'"'/api/'"'"')){if(method==='"'"'GET'"'"'){await route.continue();return;}unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   requests.push(method+'"'"' '"'"'+url.pathname+url.search);
   if(path==='"'"'/api/v1/auth/sessions/current'"'"'&&method==='"'"'GET'"'"'){state.sessionGets++;await response(route,state.guest?errors[401]:accounts[state.role+state.actor],state.guest?401:200);return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'GET'"'"'){state.gets++;if(state.holdGet)await new Promise(done=>state.releaseGet=done);if(state.errorGet){await response(route,errors[503],503);return;}await response(route,C.PractitionerScheduleResponse.parse(path===adminApi2?second:state.data));return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'PUT'"'"'){
    const body=C.PractitionerScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['"'"'exceptions'"'"','"'"'weekly'"'"']);state.writes.push({method,path,body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);if(state.failSave){await response(route,errors[state.failSave],state.failSave);return;}
    state.data=C.PractitionerScheduleResponse.parse(state.normalize?{...state.data,schedule:normalized.schedule}:{...state.data,schedule:body});await response(route,state.data);return;
   }
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine'"'"'){await response(route,profile);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine/details'"'"'){await response(route,details);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/activities'"'"'){await response(route,catalogs.activities);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/services'"'"'){await response(route,catalogs.services);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/admin/accounts'"'"'&&url.search==='"'"'?offset=0&limit=50'"'"'){await response(route,accountList);return;}
   unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();
  }catch(e){unexpected.push('"'"'handler '"'"'+String(e));await route.abort();}
 });return {page,state,context};
}
const form=p=>p.getByRole('"'"'form'"'"',{name:'"'"'Расписание мастера'"'"',exact:true}),time=(p,label)=>form(p).getByLabel(label,{exact:true}),save=p=>form(p).getByRole('"'"'button'"'"',{name:'"'"'Сохранить расписание'"'"',exact:true});
async function ready(p){await time(p,'"'"'Понедельник начало 1'"'"').waitFor();}
async function open(mode={},path=own){const x=await makePage(mode);await x.page.goto(app+path);return x;}
async function until(fn){for(let i=0;i<200;i++){if(fn())return;await new Promise(done=>setTimeout(done,25));}assert.fail('"'"'condition timeout'"'"');}
async function check(name,fn){if(passed.has(name)){console.log('"'"'SKIP '"'"'+name);return;}assert(failures.filter(n=>n===name).length<3,'"'"'attempt cap '"'"'+name);current=name;await fn();results.push(name);console.log('"'"'PASS '"'"'+name);}
async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
async function linked(p,field){assert.equal(await field.getAttribute('"'"'aria-invalid'"'"'),'"'"'true'"'"');const id=await field.getAttribute('"'"'aria-describedby'"'"');assert(id);assert.equal(id.split('"'"' '"'"').length,1);assert(await p.locator('"'"'[id="'"'"'+id+'"'"'"]'"'"').textContent());}
try{
 app=await serve('"'"'apps/web/dist'"'"',true);sb=await serve('"'"'apps/web/dist/storybook'"'"',false);browser=await chromium.launch({headless:true});
 await check('"'"'own admin desktop mobile and local timezone'"'"',async()=>{
  for(const [role,path] of [['"'"'practitioner'"'"',own],['"'"'admin'"'"',admin]]){const {page,state,context}=await open({role},path);await ready(page);assert.equal(await page.locator('"'"'main'"'"').count(),1);assert((await form(page).textContent()).includes('"'"'Asia/Vladivostok'"'"'));assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');
   for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);await save(page).scrollIntoViewIfNeeded();assert(await save(page).isVisible());}assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'guest wrong roles and invalid admin id'"'"',async()=>{
  for(const [mode,path] of [[{guest:true},own],[{role:'"'"'owner'"'"'},own],[{role:'"'"'admin'"'"'},own],[{role:'"'"'practitioner'"'"'},admin],[{role:'"'"'admin'"'"'},'"'"'/admin/practitioners/invalid/schedule'"'"']]){const {page,state,context}=await open(mode,path);
   if(mode.guest)await page.waitForURL(app+'"'"'/login'"'"');else if(path.includes('"'"'invalid'"'"'))await page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Профиль недоступен'"'"'}).waitFor();else await page.getByRole('"'"'heading'"'"',{name:'"'"'Доступ запрещён'"'"'}).waitFor();assert.equal(state.gets,0);assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'delayed loading and read error retry'"'"',async()=>{
  const x=await open({holdGet:true});await x.page.getByRole('"'"'status'"'"').filter({hasText:'"'"'Загрузка расписания…'"'"'}).waitFor();x.state.holdGet=false;x.state.releaseGet();await ready(x.page);await x.context.close();
  const y=await open({errorGet:true});await y.page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Расписание недоступно'"'"'}).waitFor();y.state.errorGet=false;await y.page.getByRole('"'"'button'"'"',{name:'"'"'Повторить'"'"',exact:true}).click();await ready(y.page);assert(y.state.gets>=2);await y.context.close();
 });
 await check('"'"'missing city disabled and existing profile link'"'"',async()=>{
  const {page,state,context}=await open({data:missing});await ready(page);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);assert.equal(state.writes.length,0);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Редактировать профиль мастера'"'"',exact:true}).waitFor();await page.getByLabel('"'"'Имя мастера'"'"',{exact:false}).waitFor();await context.close();
 });
 await check('"'"'multiple intervals midnight exceptions pending exact own PUT'"'"',async()=>{
  const {page,state,context}=await open({holdSave:true});await ready(page);const monday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true});
  await monday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');assert.equal(await time(page,'"'"'Понедельник конец 3'"'"').inputValue(),'"'"'18:00'"'"');await monday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 3'"'"',exact:true}).click();
  await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'22:00'"'"');await time(page,'"'"'Понедельник конец 2'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник начало 1'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник конец 1'"'"').fill('"'"'02:00'"'"');
  const wednesday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Среда'"'"',exact:true});await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await wednesday.getByText('"'"'Закрыто'"'"',{exact:true}).waitFor();
  await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();const exception=form(page).getByRole('"'"'group'"'"',{name:'"'"'Исключение даты'"'"',exact:true}).last();assert.equal(await exception.getByLabel('"'"'Дата'"'"',{exact:true}).inputValue(),'"'"''"'"');await exception.getByLabel('"'"'Дата'"'"',{exact:true}).fill('"'"'2026-12-01'"'"');await exception.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Вернуть часы недели'"'"',exact:true}).click();
  await save(page).click();await until(()=>state.writes.length===1);await page.waitForFunction(()=>document.querySelector('"'"'form[aria-label="Расписание мастера"] button[type="submit"]'"'"')?.disabled);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:540,endMinute:720},{startMinute:1320,endMinute:1440}]:i===1?[{startMinute:0,endMinute:120}]:[]})),exceptions:initial.schedule.exceptions};
  assert.deepEqual(state.writes,[{method:'"'"'PUT'"'"',path:ownApi,body:expected}]);state.holdSave=false;state.releaseSave();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'linked validation blank time date and 15 minute step no PUT'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);const start=time(page,'"'"'Понедельник начало 1'"'"');await start.fill('"'"'09:10'"'"');await save(page).click();await linked(page,start);await start.fill('"'"''"'"');await save(page).click();await linked(page,start);await start.fill('"'"'09:00'"'"');await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();await save(page).click();await linked(page,form(page).getByLabel('"'"'Дата'"'"',{exact:true}).last());assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'server-only invalidity 409 retained draft normalized success and cancel guard'"'"',async()=>{
  const {page,state,context}=await open({failSave:400});await ready(page);await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Сервер отклонил'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=409;await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Mock 409'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.getByRole('"'"'dialog'"'"').waitFor();await page.getByRole('"'"'button'"'"',{name:'"'"'Остаться и продолжить'"'"'}).click();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=0;state.normalize=true;await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:00'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').count(),0);assert.equal(state.writes.length,3);assert.deepEqual(state.writes[0].body,state.writes[2].body);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'dirty confirm navigation and admin endpoint back link'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(state.writes.length,1);assert.equal(state.writes[0].path,adminApi);
  await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'11:15'"'"');await page.getByRole('"'"'navigation'"'"',{name:'"'"'Навигация расписания'"'"'}).getByRole('"'"'link'"'"',{name:'"'"'Управление аккаунтами'"'"'}).click();await page.getByRole('"'"'button'"'"',{name:'"'"'Уйти без сохранения'"'"'}).click();await page.waitForURL(app+'"'"'/admin/accounts'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Управление аккаунтами'"'"'}).waitFor();assert.equal(state.writes.length,1);await context.close();
 });
 await check('"'"'two actors same mounted route reset draft'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');const before=state.sessionGets;state.actor=actor2;state.data=structuredClone(second);await page.evaluate(()=>document.dispatchEvent(new Event('"'"'visibilitychange'"'"')));await until(()=>state.sessionGets>before);await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'two admin targets mounted history transition reset draft'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.evaluate(path=>{history.pushState({idx:1},'"'"''"'"',path);dispatchEvent(new PopStateEvent('"'"'popstate'"'"',{state:{idx:1}}));},admin2);await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'simulated city fresh mount and reconnect dirty refetch local hours'"'"',async()=>{
  const x=await open({data:changedCity});await ready(x.page);assert((await form(x.page).textContent()).includes('"'"'Asia/Yekaterinburg'"'"'));assert.equal(await time(x.page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');await x.context.close();
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.clock.install();await page.clock.fastForward(31000);const before=state.gets;state.data=structuredClone(changedCity);await page.evaluate(()=>{dispatchEvent(new Event('"'"'offline'"'"'));dispatchEvent(new Event('"'"'online'"'"'));});await until(()=>state.gets>before);await form(page).getByText('"'"'Все часы — по времени города профиля: Asia/Yekaterinburg'"'"',{exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:15'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'14:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 const index=JSON.parse(await readFile('"'"'apps/web/dist/storybook/index.json'"'"','"'"'utf8'"'"')),stories=Object.values(index.entries).filter(e=>e.type==='"'"'story'"'"'&&e.title==='"'"'TakeRoom/PractitionerSchedule'"'"');
 await check('"'"'actual Storybook index six editor five view'"'"',async()=>{assert.equal(stories.length,11);for(const suffix of ['"'"'filled'"'"','"'"'empty'"'"','"'"'missing-city'"'"','"'"'pending'"'"','"'"'save-failure'"'"','"'"'midnight'"'"','"'"'view-filled'"'"','"'"'view-empty'"'"','"'"'view-missing-city'"'"','"'"'view-exceptions'"'"','"'"'view-midnight'"'"'])assert(stories.some(s=>s.id.endsWith('"'"'--'"'"'+suffix)));});
 for(const story of stories)await check('"'"'story '"'"'+story.id,async()=>{
  const {page,context}=await makePage({},sb);await page.goto(sb+'"'"'/iframe.html?id='"'"'+story.id+'"'"'&viewMode=story'"'"');const root=page.locator('"'"'#storybook-root'"'"'),isView=story.id.includes('"'"'--view-'"'"');
  if(isView){await root.getByRole('"'"'region'"'"',{name:'"'"'Информационные часы мастера'"'"'}).waitFor();assert((await root.textContent()).includes(story.id.endsWith('"'"'--view-missing-city'"'"')?'"'"'город не выбран'"'"':'"'"'Europe/Moscow'"'"'));}
  else{
   await form(page).waitFor();assert.equal(await form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).count(),1);
   if(story.id.endsWith('"'"'--pending'"'"')||story.id.endsWith('"'"'--missing-city'"'"'))assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
   if(story.id.endsWith('"'"'--empty'"'"'))assert.equal(await form(page).getByText('"'"'Закрыто'"'"',{exact:true}).count(),7);
   if(story.id.endsWith('"'"'--midnight'"'"'))assert.equal(await time(page,'"'"'Понедельник конец 1'"'"').inputValue(),'"'"'00:00'"'"');
   if(story.id.endsWith('"'"'--save-failure'"'"')){await save(page).click();await root.getByRole('"'"'alert'"'"').waitFor();}
   if(story.id.endsWith('"'"'--filled'"'"')){const add=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true});await time(page,'"'"'Понедельник начало 1'"'"').focus();for(let i=0;i<5;i++)await page.keyboard.press('"'"'Tab'"'"');assert(await form(page).evaluate(e=>e.contains(document.activeElement)));await add.focus();assert(await add.evaluate(e=>getComputedStyle(e).outlineStyle!=='"'"'none'"'"'));await page.keyboard.press('"'"'Enter'"'"');assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');}
  }for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);}await context.close();
 });
 await check('"'"'screenshot counters'"'"',async()=>{
  const {page,context}=await open();await ready(page);await mkdir('"'"'artifacts/anthropic-migration-0063'"'"',{recursive:true});await page.screenshot({path:'"'"'artifacts/anthropic-migration-0063/K16c-practitioner-schedule-editor.png'"'"',fullPage:true});await context.close();assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(resources,[]);
 });
}catch(e){failure=e;console.error('"'"'FAIL '"'"'+current+'"'"' '"'"'+String(e));}
finally{
 const summary={passed:results.length,failed:failure?current:null,unexpected,jsErrors,resources,realWrites:0,mockPuts:states.reduce((sum,s)=>sum+s.writes.length,0),requests:[...new Set(requests)].sort(),writes:states.flatMap(s=>s.writes)};
 await appendFile(report,'"'"'\n## Browser execution results\n\n'"'"'+results.map(n=>'"'"'- PASS: '"'"'+n).join('"'"'\n'"'"')+(failure?'"'"'\n- FAIL: '"'"'+current+'"'"'\n\n'"'"'+String(failure)+'"'"'\n'"'"':'"'"''"'"')+'"'"'\n\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'json\n'"'"'+JSON.stringify(summary,null,2)+'"'"'\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'\n'"'"');
 for(const state of states){state.releaseGet?.();state.releaseSave?.();}for(const context of contexts)await context.close();if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));console.log(JSON.stringify(summary));
}
if(failure)throw failure;

JS
SH'
```

## Browser execution results

- PASS: multiple intervals midnight exceptions pending exact own PUT
- PASS: linked validation blank time date and 15 minute step no PUT
- PASS: server-only invalidity 409 retained draft normalized success and cancel guard
- PASS: dirty confirm navigation and admin endpoint back link
- FAIL: two actors same mounted route reset draft

AssertionError [ERR_ASSERTION]: condition timeout


```json
{
  "passed": 4,
  "failed": "two actors same mounted route reset draft",
  "unexpected": [],
  "jsErrors": [],
  "resources": [],
  "realWrites": 0,
  "mockPuts": 5,
  "requests": [
    "GET /api/v1/admin/accounts?offset=0&limit=50",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000001/schedule",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/practitioners/mine/schedule",
    "PUT /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000001/schedule",
    "PUT /api/v1/practitioners/mine/schedule"
  ],
  "writes": [
    {
      "method": "PUT",
      "path": "/api/v1/practitioners/mine/schedule",
      "body": {
        "weekly": [
          {
            "weekday": 1,
            "intervals": [
              {
                "startMinute": 540,
                "endMinute": 720
              },
              {
                "startMinute": 1320,
                "endMinute": 1440
              }
            ]
          },
          {
            "weekday": 2,
            "intervals": [
              {
                "startMinute": 0,
                "endMinute": 120
              }
            ]
          },
          {
            "weekday": 3,
            "intervals": []
          },
          {
            "weekday": 4,
            "intervals": []
          },
          {
            "weekday": 5,
            "intervals": []
          },
          {
            "weekday": 6,
            "intervals": []
          },
          {
            "weekday": 7,
            "intervals": []
          }
        ],
        "exceptions": [
          {
            "date": "2026-11-20",
            "intervals": []
          },
          {
            "date": "2026-11-21",
            "intervals": [
              {
                "startMinute": 720,
                "endMinute": 960
              }
            ]
          }
        ]
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/practitioners/mine/schedule",
      "body": {
        "weekly": [
          {
            "weekday": 1,
            "intervals": [
              {
                "startMinute": 540,
                "endMinute": 720
              },
              {
                "startMinute": 615,
                "endMinute": 1080
              }
            ]
          },
          {
            "weekday": 2,
            "intervals": [
              {
                "startMinute": 600,
                "endMinute": 1140
              }
            ]
          },
          {
            "weekday": 3,
            "intervals": []
          },
          {
            "weekday": 4,
            "intervals": []
          },
          {
            "weekday": 5,
            "intervals": []
          },
          {
            "weekday": 6,
            "intervals": []
          },
          {
            "weekday": 7,
            "intervals": []
          }
        ],
        "exceptions": [
          {
            "date": "2026-11-20",
            "intervals": []
          },
          {
            "date": "2026-11-21",
            "intervals": [
              {
                "startMinute": 720,
                "endMinute": 960
              }
            ]
          }
        ]
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/practitioners/mine/schedule",
      "body": {
        "weekly": [
          {
            "weekday": 1,
            "intervals": [
              {
                "startMinute": 540,
                "endMinute": 720
              },
              {
                "startMinute": 615,
                "endMinute": 1080
              }
            ]
          },
          {
            "weekday": 2,
            "intervals": [
              {
                "startMinute": 600,
                "endMinute": 1140
              }
            ]
          },
          {
            "weekday": 3,
            "intervals": []
          },
          {
            "weekday": 4,
            "intervals": []
          },
          {
            "weekday": 5,
            "intervals": []
          },
          {
            "weekday": 6,
            "intervals": []
          },
          {
            "weekday": 7,
            "intervals": []
          }
        ],
        "exceptions": [
          {
            "date": "2026-11-20",
            "intervals": []
          },
          {
            "date": "2026-11-21",
            "intervals": [
              {
                "startMinute": 720,
                "endMinute": 960
              }
            ]
          }
        ]
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/practitioners/mine/schedule",
      "body": {
        "weekly": [
          {
            "weekday": 1,
            "intervals": [
              {
                "startMinute": 540,
                "endMinute": 720
              },
              {
                "startMinute": 615,
                "endMinute": 1080
              }
            ]
          },
          {
            "weekday": 2,
            "intervals": [
              {
                "startMinute": 600,
                "endMinute": 1140
              }
            ]
          },
          {
            "weekday": 3,
            "intervals": []
          },
          {
            "weekday": 4,
            "intervals": []
          },
          {
            "weekday": 5,
            "intervals": []
          },
          {
            "weekday": 6,
            "intervals": []
          },
          {
            "weekday": 7,
            "intervals": []
          }
        ],
        "exceptions": [
          {
            "date": "2026-11-20",
            "intervals": []
          },
          {
            "date": "2026-11-21",
            "intervals": [
              {
                "startMinute": 720,
                "endMinute": 960
              }
            ]
          }
        ]
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/admin/practitioners/00000000-0000-4000-8000-000000000001/schedule",
      "body": {
        "weekly": [
          {
            "weekday": 1,
            "intervals": [
              {
                "startMinute": 615,
                "endMinute": 720
              },
              {
                "startMinute": 840,
                "endMinute": 1080
              }
            ]
          },
          {
            "weekday": 2,
            "intervals": [
              {
                "startMinute": 600,
                "endMinute": 1140
              }
            ]
          },
          {
            "weekday": 3,
            "intervals": []
          },
          {
            "weekday": 4,
            "intervals": []
          },
          {
            "weekday": 5,
            "intervals": []
          },
          {
            "weekday": 6,
            "intervals": []
          },
          {
            "weekday": 7,
            "intervals": []
          }
        ],
        "exceptions": [
          {
            "date": "2026-11-20",
            "intervals": []
          },
          {
            "date": "2026-11-21",
            "intervals": [
              {
                "startMinute": 720,
                "endMinute": 960
              }
            ]
          }
        ]
      }
    }
  ]
}
```

## Browser run 3 exact command

Run2 actor case failure1: synthetic visibilitychange incorrectly dispatched on document; installed query-core/src/focusManager.ts28 listens on window. Harness correction sends event to window. Source unchanged; eight earlier PASS cases skipped. Prior pending case failure1 resolved on run2; actor failure count1.

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'"'"'SH'"'"'
node --input-type=module <<'"'"'JS'"'"'

import assert from '"'"'node:assert/strict'"'"';
import {createServer} from '"'"'node:http'"'"';
import {readFile,appendFile,mkdir} from '"'"'node:fs/promises'"'"';
import {resolve,extname} from '"'"'node:path'"'"';
import {chromium} from '"'"'playwright'"'"';
import * as C from '"'"'./packages/contracts/dist/index.js'"'"';
const report='"'"'memory/verification/0063-K16c-practitioner-schedule-editor.md'"'"';
const previous=await readFile(report,'"'"'utf8'"'"'), passed=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const failures=[...previous.matchAll(/^- FAIL: (.+)$/gm)].map(x=>x[1]);
const results=[],unexpected=[],jsErrors=[],resources=[],requests=[],contexts=[],states=[],servers=[];
let browser,current='"'"'preflight'"'"',failure,app,sb;
const id='"'"'00000000-0000-4000-8000-000000000001'"'"',id2='"'"'00000000-0000-4000-8000-000000000002'"'"',actor='"'"'00000000-0000-4000-8000-000000000003'"'"',actor2='"'"'00000000-0000-4000-8000-000000000004'"'"';
const own='"'"'/account/profile/schedule'"'"',admin='"'"'/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',admin2='"'"'/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const ownApi='"'"'/api/v1/practitioners/mine/schedule'"'"',adminApi='"'"'/api/v1/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',adminApi2='"'"'/api/v1/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const city={providerPlaceId:'"'"'vladivostok'"'"',name:'"'"'Владивосток'"'"',region:'"'"'Приморский край'"'"',countryCode:'"'"'ru'"'"',timezone:'"'"'Asia/Vladivostok'"'"'};
const initial={practitionerId:id,name:'"'"'Мария — мастер с длинным профессиональным именем и специализацией'"'"',city,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],exceptions:[{date:'"'"'2026-11-20'"'"',intervals:[]},{date:'"'"'2026-11-21'"'"',intervals:[{startMinute:720,endMinute:960}]}]}};
const second={...initial,practitionerId:id2,name:'"'"'Другой мастер'"'"',schedule:{weekly:[{weekday:1,intervals:[{startMinute:660,endMinute:780}]}],exceptions:[]}};
const changedCity={...initial,city:{...city,providerPlaceId:'"'"'perm'"'"',name:'"'"'Пермь'"'"',region:'"'"'Пермский край'"'"',timezone:'"'"'Asia/Yekaterinburg'"'"'}},missing={...initial,city:null};
const normalized={...initial,schedule:{...initial.schedule,weekly:[{weekday:1,intervals:[{startMinute:600,endMinute:720}]}]}};
for(const f of [initial,second,changedCity,missing,normalized])C.PractitionerScheduleResponse.parse(f);
const accounts={};for(const role of ['"'"'practitioner'"'"','"'"'admin'"'"','"'"'owner'"'"'])for(const a of [actor,actor2])accounts[role+a]=C.AccountResponse.parse({id:a,email:'"'"'probe@example.test'"'"',type:role,status:'"'"'active'"'"'});
const profile=C.PractitionerProfileResponse.parse({id,name:'"'"'Мария'"'"',city});
const details=C.PractitionerDetailsResponse.parse({...profile,editable:true,description:null,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[],services:[]});
const catalogs={activities:C.ActivityListResponse.parse({items:[]}),services:C.ServiceListResponse.parse({items:[]})},accountList=C.AccountListResponse.parse({items:[],total:0});
const errors={};for(const [code,msg] of [[401,'"'"'Нет сессии'"'"'],[503,'"'"'Расписание временно недоступно'"'"'],[400,'"'"'Сервер отклонил пересекающиеся интервалы'"'"'],[409,'"'"'Mock 409: расписание не сохранено'"'"']])errors[code]=C.ApiError.parse({error:{code:'"'"'TEST_ERROR'"'"',message:msg}});
const mime={'"'"'.html'"'"':'"'"'text/html'"'"','"'"'.js'"'"':'"'"'text/javascript'"'"','"'"'.css'"'"':'"'"'text/css'"'"','"'"'.json'"'"':'"'"'application/json'"'"','"'"'.svg'"'"':'"'"'image/svg+xml'"'"','"'"'.png'"'"':'"'"'image/png'"'"','"'"'.woff2'"'"':'"'"'font/woff2'"'"','"'"'.ico'"'"':'"'"'image/x-icon'"'"'};
async function serve(directory,fallback){
 const root=resolve(directory),server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'"'"'http://localhost'"'"').pathname,path=resolve(root,'"'"'.'"'"'+(pathname==='"'"'/'"'"'?'"'"'/index.html'"'"':pathname));
  if(!path.startsWith(root+'"'"'/'"'"')){res.writeHead(403).end();return;}
  try{const body=await readFile(path);res.writeHead(200,{'"'"'content-type'"'"':mime[extname(path)]??'"'"'application/octet-stream'"'"'}).end(body);}
  catch{if(fallback&&!extname(pathname))res.writeHead(200,{'"'"'content-type'"'"':'"'"'text/html'"'"'}).end(await readFile(root+'"'"'/index.html'"'"'));else res.writeHead(404).end();}
 });await new Promise(done=>server.listen(0,'"'"'127.0.0.1'"'"',done));servers.push(server);return '"'"'http://127.0.0.1:'"'"'+server.address().port;
}
async function response(route,data,status=200){await route.fulfill({status,contentType:'"'"'application/json'"'"',body:JSON.stringify(data)});}
async function makePage(mode={},origin=app){
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'"'"'UTC'"'"',serviceWorkers:'"'"'block'"'"'});contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('"'"'pageerror'"'"',e=>jsErrors.push(e.message));page.on('"'"'response'"'"',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('"'"'/api/'"'"'))resources.push(r.status()+'"'"' '"'"'+r.url());});
 const state={data:structuredClone(initial),role:'"'"'practitioner'"'"',actor,writes:[],gets:0,sessionGets:0,...mode};states.push(state);
 await context.route('"'"'**/*'"'"',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
  try{
   if(url.origin!==origin){unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   if(!path.startsWith('"'"'/api/'"'"')){if(method==='"'"'GET'"'"'){await route.continue();return;}unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   requests.push(method+'"'"' '"'"'+url.pathname+url.search);
   if(path==='"'"'/api/v1/auth/sessions/current'"'"'&&method==='"'"'GET'"'"'){state.sessionGets++;await response(route,state.guest?errors[401]:accounts[state.role+state.actor],state.guest?401:200);return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'GET'"'"'){state.gets++;if(state.holdGet)await new Promise(done=>state.releaseGet=done);if(state.errorGet){await response(route,errors[503],503);return;}await response(route,C.PractitionerScheduleResponse.parse(path===adminApi2?second:state.data));return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'PUT'"'"'){
    const body=C.PractitionerScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['"'"'exceptions'"'"','"'"'weekly'"'"']);state.writes.push({method,path,body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);if(state.failSave){await response(route,errors[state.failSave],state.failSave);return;}
    state.data=C.PractitionerScheduleResponse.parse(state.normalize?{...state.data,schedule:normalized.schedule}:{...state.data,schedule:body});await response(route,state.data);return;
   }
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine'"'"'){await response(route,profile);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine/details'"'"'){await response(route,details);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/activities'"'"'){await response(route,catalogs.activities);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/services'"'"'){await response(route,catalogs.services);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/admin/accounts'"'"'&&url.search==='"'"'?offset=0&limit=50'"'"'){await response(route,accountList);return;}
   unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();
  }catch(e){unexpected.push('"'"'handler '"'"'+String(e));await route.abort();}
 });return {page,state,context};
}
const form=p=>p.getByRole('"'"'form'"'"',{name:'"'"'Расписание мастера'"'"',exact:true}),time=(p,label)=>form(p).getByLabel(label,{exact:true}),save=p=>form(p).getByRole('"'"'button'"'"',{name:'"'"'Сохранить расписание'"'"',exact:true});
async function ready(p){await time(p,'"'"'Понедельник начало 1'"'"').waitFor();}
async function open(mode={},path=own){const x=await makePage(mode);await x.page.goto(app+path);return x;}
async function until(fn){for(let i=0;i<200;i++){if(fn())return;await new Promise(done=>setTimeout(done,25));}assert.fail('"'"'condition timeout'"'"');}
async function check(name,fn){if(passed.has(name)){console.log('"'"'SKIP '"'"'+name);return;}assert(failures.filter(n=>n===name).length<3,'"'"'attempt cap '"'"'+name);current=name;await fn();results.push(name);console.log('"'"'PASS '"'"'+name);}
async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
async function linked(p,field){assert.equal(await field.getAttribute('"'"'aria-invalid'"'"'),'"'"'true'"'"');const id=await field.getAttribute('"'"'aria-describedby'"'"');assert(id);assert.equal(id.split('"'"' '"'"').length,1);assert(await p.locator('"'"'[id="'"'"'+id+'"'"'"]'"'"').textContent());}
try{
 app=await serve('"'"'apps/web/dist'"'"',true);sb=await serve('"'"'apps/web/dist/storybook'"'"',false);browser=await chromium.launch({headless:true});
 await check('"'"'own admin desktop mobile and local timezone'"'"',async()=>{
  for(const [role,path] of [['"'"'practitioner'"'"',own],['"'"'admin'"'"',admin]]){const {page,state,context}=await open({role},path);await ready(page);assert.equal(await page.locator('"'"'main'"'"').count(),1);assert((await form(page).textContent()).includes('"'"'Asia/Vladivostok'"'"'));assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');
   for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);await save(page).scrollIntoViewIfNeeded();assert(await save(page).isVisible());}assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'guest wrong roles and invalid admin id'"'"',async()=>{
  for(const [mode,path] of [[{guest:true},own],[{role:'"'"'owner'"'"'},own],[{role:'"'"'admin'"'"'},own],[{role:'"'"'practitioner'"'"'},admin],[{role:'"'"'admin'"'"'},'"'"'/admin/practitioners/invalid/schedule'"'"']]){const {page,state,context}=await open(mode,path);
   if(mode.guest)await page.waitForURL(app+'"'"'/login'"'"');else if(path.includes('"'"'invalid'"'"'))await page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Профиль недоступен'"'"'}).waitFor();else await page.getByRole('"'"'heading'"'"',{name:'"'"'Доступ запрещён'"'"'}).waitFor();assert.equal(state.gets,0);assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'delayed loading and read error retry'"'"',async()=>{
  const x=await open({holdGet:true});await x.page.getByRole('"'"'status'"'"').filter({hasText:'"'"'Загрузка расписания…'"'"'}).waitFor();x.state.holdGet=false;x.state.releaseGet();await ready(x.page);await x.context.close();
  const y=await open({errorGet:true});await y.page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Расписание недоступно'"'"'}).waitFor();y.state.errorGet=false;await y.page.getByRole('"'"'button'"'"',{name:'"'"'Повторить'"'"',exact:true}).click();await ready(y.page);assert(y.state.gets>=2);await y.context.close();
 });
 await check('"'"'missing city disabled and existing profile link'"'"',async()=>{
  const {page,state,context}=await open({data:missing});await ready(page);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);assert.equal(state.writes.length,0);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Редактировать профиль мастера'"'"',exact:true}).waitFor();await page.getByLabel('"'"'Имя мастера'"'"',{exact:false}).waitFor();await context.close();
 });
 await check('"'"'multiple intervals midnight exceptions pending exact own PUT'"'"',async()=>{
  const {page,state,context}=await open({holdSave:true});await ready(page);const monday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true});
  await monday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');assert.equal(await time(page,'"'"'Понедельник конец 3'"'"').inputValue(),'"'"'18:00'"'"');await monday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 3'"'"',exact:true}).click();
  await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'22:00'"'"');await time(page,'"'"'Понедельник конец 2'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник начало 1'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник конец 1'"'"').fill('"'"'02:00'"'"');
  const wednesday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Среда'"'"',exact:true});await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await wednesday.getByText('"'"'Закрыто'"'"',{exact:true}).waitFor();
  await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();const exception=form(page).getByRole('"'"'group'"'"',{name:'"'"'Исключение даты'"'"',exact:true}).last();assert.equal(await exception.getByLabel('"'"'Дата'"'"',{exact:true}).inputValue(),'"'"''"'"');await exception.getByLabel('"'"'Дата'"'"',{exact:true}).fill('"'"'2026-12-01'"'"');await exception.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Вернуть часы недели'"'"',exact:true}).click();
  await save(page).click();await until(()=>state.writes.length===1);await page.waitForFunction(()=>document.querySelector('"'"'form[aria-label="Расписание мастера"] button[type="submit"]'"'"')?.disabled);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:540,endMinute:720},{startMinute:1320,endMinute:1440}]:i===1?[{startMinute:0,endMinute:120}]:[]})),exceptions:initial.schedule.exceptions};
  assert.deepEqual(state.writes,[{method:'"'"'PUT'"'"',path:ownApi,body:expected}]);state.holdSave=false;state.releaseSave();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'linked validation blank time date and 15 minute step no PUT'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);const start=time(page,'"'"'Понедельник начало 1'"'"');await start.fill('"'"'09:10'"'"');await save(page).click();await linked(page,start);await start.fill('"'"''"'"');await save(page).click();await linked(page,start);await start.fill('"'"'09:00'"'"');await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();await save(page).click();await linked(page,form(page).getByLabel('"'"'Дата'"'"',{exact:true}).last());assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'server-only invalidity 409 retained draft normalized success and cancel guard'"'"',async()=>{
  const {page,state,context}=await open({failSave:400});await ready(page);await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Сервер отклонил'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=409;await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Mock 409'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.getByRole('"'"'dialog'"'"').waitFor();await page.getByRole('"'"'button'"'"',{name:'"'"'Остаться и продолжить'"'"'}).click();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=0;state.normalize=true;await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:00'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').count(),0);assert.equal(state.writes.length,3);assert.deepEqual(state.writes[0].body,state.writes[2].body);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'dirty confirm navigation and admin endpoint back link'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(state.writes.length,1);assert.equal(state.writes[0].path,adminApi);
  await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'11:15'"'"');await page.getByRole('"'"'navigation'"'"',{name:'"'"'Навигация расписания'"'"'}).getByRole('"'"'link'"'"',{name:'"'"'Управление аккаунтами'"'"'}).click();await page.getByRole('"'"'button'"'"',{name:'"'"'Уйти без сохранения'"'"'}).click();await page.waitForURL(app+'"'"'/admin/accounts'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Управление аккаунтами'"'"'}).waitFor();assert.equal(state.writes.length,1);await context.close();
 });
 await check('"'"'two actors same mounted route reset draft'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');const before=state.sessionGets;state.actor=actor2;state.data=structuredClone(second);await page.evaluate(()=>window.dispatchEvent(new Event('"'"'visibilitychange'"'"')));await until(()=>state.sessionGets>before);await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'two admin targets mounted history transition reset draft'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.evaluate(path=>{history.pushState({idx:1},'"'"''"'"',path);dispatchEvent(new PopStateEvent('"'"'popstate'"'"',{state:{idx:1}}));},admin2);await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'simulated city fresh mount and reconnect dirty refetch local hours'"'"',async()=>{
  const x=await open({data:changedCity});await ready(x.page);assert((await form(x.page).textContent()).includes('"'"'Asia/Yekaterinburg'"'"'));assert.equal(await time(x.page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');await x.context.close();
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.clock.install();await page.clock.fastForward(31000);const before=state.gets;state.data=structuredClone(changedCity);await page.evaluate(()=>{dispatchEvent(new Event('"'"'offline'"'"'));dispatchEvent(new Event('"'"'online'"'"'));});await until(()=>state.gets>before);await form(page).getByText('"'"'Все часы — по времени города профиля: Asia/Yekaterinburg'"'"',{exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:15'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'14:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 const index=JSON.parse(await readFile('"'"'apps/web/dist/storybook/index.json'"'"','"'"'utf8'"'"')),stories=Object.values(index.entries).filter(e=>e.type==='"'"'story'"'"'&&e.title==='"'"'TakeRoom/PractitionerSchedule'"'"');
 await check('"'"'actual Storybook index six editor five view'"'"',async()=>{assert.equal(stories.length,11);for(const suffix of ['"'"'filled'"'"','"'"'empty'"'"','"'"'missing-city'"'"','"'"'pending'"'"','"'"'save-failure'"'"','"'"'midnight'"'"','"'"'view-filled'"'"','"'"'view-empty'"'"','"'"'view-missing-city'"'"','"'"'view-exceptions'"'"','"'"'view-midnight'"'"'])assert(stories.some(s=>s.id.endsWith('"'"'--'"'"'+suffix)));});
 for(const story of stories)await check('"'"'story '"'"'+story.id,async()=>{
  const {page,context}=await makePage({},sb);await page.goto(sb+'"'"'/iframe.html?id='"'"'+story.id+'"'"'&viewMode=story'"'"');const root=page.locator('"'"'#storybook-root'"'"'),isView=story.id.includes('"'"'--view-'"'"');
  if(isView){await root.getByRole('"'"'region'"'"',{name:'"'"'Информационные часы мастера'"'"'}).waitFor();assert((await root.textContent()).includes(story.id.endsWith('"'"'--view-missing-city'"'"')?'"'"'город не выбран'"'"':'"'"'Europe/Moscow'"'"'));}
  else{
   await form(page).waitFor();assert.equal(await form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).count(),1);
   if(story.id.endsWith('"'"'--pending'"'"')||story.id.endsWith('"'"'--missing-city'"'"'))assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
   if(story.id.endsWith('"'"'--empty'"'"'))assert.equal(await form(page).getByText('"'"'Закрыто'"'"',{exact:true}).count(),7);
   if(story.id.endsWith('"'"'--midnight'"'"'))assert.equal(await time(page,'"'"'Понедельник конец 1'"'"').inputValue(),'"'"'00:00'"'"');
   if(story.id.endsWith('"'"'--save-failure'"'"')){await save(page).click();await root.getByRole('"'"'alert'"'"').waitFor();}
   if(story.id.endsWith('"'"'--filled'"'"')){const add=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true});await time(page,'"'"'Понедельник начало 1'"'"').focus();for(let i=0;i<5;i++)await page.keyboard.press('"'"'Tab'"'"');assert(await form(page).evaluate(e=>e.contains(document.activeElement)));await add.focus();assert(await add.evaluate(e=>getComputedStyle(e).outlineStyle!=='"'"'none'"'"'));await page.keyboard.press('"'"'Enter'"'"');assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');}
  }for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);}await context.close();
 });
 await check('"'"'screenshot counters'"'"',async()=>{
  const {page,context}=await open();await ready(page);await mkdir('"'"'artifacts/anthropic-migration-0063'"'"',{recursive:true});await page.screenshot({path:'"'"'artifacts/anthropic-migration-0063/K16c-practitioner-schedule-editor.png'"'"',fullPage:true});await context.close();assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(resources,[]);
 });
}catch(e){failure=e;console.error('"'"'FAIL '"'"'+current+'"'"' '"'"'+String(e));}
finally{
 const summary={passed:results.length,failed:failure?current:null,unexpected,jsErrors,resources,realWrites:0,mockPuts:states.reduce((sum,s)=>sum+s.writes.length,0),requests:[...new Set(requests)].sort(),writes:states.flatMap(s=>s.writes)};
 await appendFile(report,'"'"'\n## Browser execution results\n\n'"'"'+results.map(n=>'"'"'- PASS: '"'"'+n).join('"'"'\n'"'"')+(failure?'"'"'\n- FAIL: '"'"'+current+'"'"'\n\n'"'"'+String(failure)+'"'"'\n'"'"':'"'"''"'"')+'"'"'\n\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'json\n'"'"'+JSON.stringify(summary,null,2)+'"'"'\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'\n'"'"');
 for(const state of states){state.releaseGet?.();state.releaseSave?.();}for(const context of contexts)await context.close();if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));console.log(JSON.stringify(summary));
}
if(failure)throw failure;

JS
SH'
```

## Browser execution results

- PASS: two actors same mounted route reset draft
- FAIL: two admin targets mounted history transition reset draft

TimeoutError: locator.waitFor: Timeout 12000ms exceeded.
Call log:
  - waiting for getByRole('heading', { name: 'Расписание: Другой мастер', exact: true }) to be visible



```json
{
  "passed": 1,
  "failed": "two admin targets mounted history transition reset draft",
  "unexpected": [],
  "jsErrors": [],
  "resources": [],
  "realWrites": 0,
  "mockPuts": 0,
  "requests": [
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000001/schedule",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/schedule"
  ],
  "writes": []
}
```

## Browser run 4 exact command

Run3 target case failure1: dirty route guard required confirmation before mounted history target transition. Harness correction confirms existing discard dialog. Actor switch PASS. Nine earlier PASS cases skipped; source unchanged. Failure ledger: pending1 resolved; actor1 resolved; target1 pending.

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'"'"'SH'"'"'
node --input-type=module <<'"'"'JS'"'"'

import assert from '"'"'node:assert/strict'"'"';
import {createServer} from '"'"'node:http'"'"';
import {readFile,appendFile,mkdir} from '"'"'node:fs/promises'"'"';
import {resolve,extname} from '"'"'node:path'"'"';
import {chromium} from '"'"'playwright'"'"';
import * as C from '"'"'./packages/contracts/dist/index.js'"'"';
const report='"'"'memory/verification/0063-K16c-practitioner-schedule-editor.md'"'"';
const previous=await readFile(report,'"'"'utf8'"'"'), passed=new Set([...previous.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const failures=[...previous.matchAll(/^- FAIL: (.+)$/gm)].map(x=>x[1]);
const results=[],unexpected=[],jsErrors=[],resources=[],requests=[],contexts=[],states=[],servers=[];
let browser,current='"'"'preflight'"'"',failure,app,sb;
const id='"'"'00000000-0000-4000-8000-000000000001'"'"',id2='"'"'00000000-0000-4000-8000-000000000002'"'"',actor='"'"'00000000-0000-4000-8000-000000000003'"'"',actor2='"'"'00000000-0000-4000-8000-000000000004'"'"';
const own='"'"'/account/profile/schedule'"'"',admin='"'"'/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',admin2='"'"'/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const ownApi='"'"'/api/v1/practitioners/mine/schedule'"'"',adminApi='"'"'/api/v1/admin/practitioners/'"'"'+id+'"'"'/schedule'"'"',adminApi2='"'"'/api/v1/admin/practitioners/'"'"'+id2+'"'"'/schedule'"'"';
const city={providerPlaceId:'"'"'vladivostok'"'"',name:'"'"'Владивосток'"'"',region:'"'"'Приморский край'"'"',countryCode:'"'"'ru'"'"',timezone:'"'"'Asia/Vladivostok'"'"'};
const initial={practitionerId:id,name:'"'"'Мария — мастер с длинным профессиональным именем и специализацией'"'"',city,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:600,endMinute:1140}]}],exceptions:[{date:'"'"'2026-11-20'"'"',intervals:[]},{date:'"'"'2026-11-21'"'"',intervals:[{startMinute:720,endMinute:960}]}]}};
const second={...initial,practitionerId:id2,name:'"'"'Другой мастер'"'"',schedule:{weekly:[{weekday:1,intervals:[{startMinute:660,endMinute:780}]}],exceptions:[]}};
const changedCity={...initial,city:{...city,providerPlaceId:'"'"'perm'"'"',name:'"'"'Пермь'"'"',region:'"'"'Пермский край'"'"',timezone:'"'"'Asia/Yekaterinburg'"'"'}},missing={...initial,city:null};
const normalized={...initial,schedule:{...initial.schedule,weekly:[{weekday:1,intervals:[{startMinute:600,endMinute:720}]}]}};
for(const f of [initial,second,changedCity,missing,normalized])C.PractitionerScheduleResponse.parse(f);
const accounts={};for(const role of ['"'"'practitioner'"'"','"'"'admin'"'"','"'"'owner'"'"'])for(const a of [actor,actor2])accounts[role+a]=C.AccountResponse.parse({id:a,email:'"'"'probe@example.test'"'"',type:role,status:'"'"'active'"'"'});
const profile=C.PractitionerProfileResponse.parse({id,name:'"'"'Мария'"'"',city});
const details=C.PractitionerDetailsResponse.parse({...profile,editable:true,description:null,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[],services:[]});
const catalogs={activities:C.ActivityListResponse.parse({items:[]}),services:C.ServiceListResponse.parse({items:[]})},accountList=C.AccountListResponse.parse({items:[],total:0});
const errors={};for(const [code,msg] of [[401,'"'"'Нет сессии'"'"'],[503,'"'"'Расписание временно недоступно'"'"'],[400,'"'"'Сервер отклонил пересекающиеся интервалы'"'"'],[409,'"'"'Mock 409: расписание не сохранено'"'"']])errors[code]=C.ApiError.parse({error:{code:'"'"'TEST_ERROR'"'"',message:msg}});
const mime={'"'"'.html'"'"':'"'"'text/html'"'"','"'"'.js'"'"':'"'"'text/javascript'"'"','"'"'.css'"'"':'"'"'text/css'"'"','"'"'.json'"'"':'"'"'application/json'"'"','"'"'.svg'"'"':'"'"'image/svg+xml'"'"','"'"'.png'"'"':'"'"'image/png'"'"','"'"'.woff2'"'"':'"'"'font/woff2'"'"','"'"'.ico'"'"':'"'"'image/x-icon'"'"'};
async function serve(directory,fallback){
 const root=resolve(directory),server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'"'"'http://localhost'"'"').pathname,path=resolve(root,'"'"'.'"'"'+(pathname==='"'"'/'"'"'?'"'"'/index.html'"'"':pathname));
  if(!path.startsWith(root+'"'"'/'"'"')){res.writeHead(403).end();return;}
  try{const body=await readFile(path);res.writeHead(200,{'"'"'content-type'"'"':mime[extname(path)]??'"'"'application/octet-stream'"'"'}).end(body);}
  catch{if(fallback&&!extname(pathname))res.writeHead(200,{'"'"'content-type'"'"':'"'"'text/html'"'"'}).end(await readFile(root+'"'"'/index.html'"'"'));else res.writeHead(404).end();}
 });await new Promise(done=>server.listen(0,'"'"'127.0.0.1'"'"',done));servers.push(server);return '"'"'http://127.0.0.1:'"'"'+server.address().port;
}
async function response(route,data,status=200){await route.fulfill({status,contentType:'"'"'application/json'"'"',body:JSON.stringify(data)});}
async function makePage(mode={},origin=app){
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'"'"'UTC'"'"',serviceWorkers:'"'"'block'"'"'});contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('"'"'pageerror'"'"',e=>jsErrors.push(e.message));page.on('"'"'response'"'"',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('"'"'/api/'"'"'))resources.push(r.status()+'"'"' '"'"'+r.url());});
 const state={data:structuredClone(initial),role:'"'"'practitioner'"'"',actor,writes:[],gets:0,sessionGets:0,...mode};states.push(state);
 await context.route('"'"'**/*'"'"',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
  try{
   if(url.origin!==origin){unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   if(!path.startsWith('"'"'/api/'"'"')){if(method==='"'"'GET'"'"'){await route.continue();return;}unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();return;}
   requests.push(method+'"'"' '"'"'+url.pathname+url.search);
   if(path==='"'"'/api/v1/auth/sessions/current'"'"'&&method==='"'"'GET'"'"'){state.sessionGets++;await response(route,state.guest?errors[401]:accounts[state.role+state.actor],state.guest?401:200);return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'GET'"'"'){state.gets++;if(state.holdGet)await new Promise(done=>state.releaseGet=done);if(state.errorGet){await response(route,errors[503],503);return;}await response(route,C.PractitionerScheduleResponse.parse(path===adminApi2?second:state.data));return;}
   if([ownApi,adminApi,adminApi2].includes(path)&&method==='"'"'PUT'"'"'){
    const body=C.PractitionerScheduleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(body).sort(),['"'"'exceptions'"'"','"'"'weekly'"'"']);state.writes.push({method,path,body});
    if(state.holdSave)await new Promise(done=>state.releaseSave=done);if(state.failSave){await response(route,errors[state.failSave],state.failSave);return;}
    state.data=C.PractitionerScheduleResponse.parse(state.normalize?{...state.data,schedule:normalized.schedule}:{...state.data,schedule:body});await response(route,state.data);return;
   }
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine'"'"'){await response(route,profile);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/practitioners/mine/details'"'"'){await response(route,details);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/activities'"'"'){await response(route,catalogs.activities);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/catalogs/services'"'"'){await response(route,catalogs.services);return;}
   if(method==='"'"'GET'"'"'&&path==='"'"'/api/v1/admin/accounts'"'"'&&url.search==='"'"'?offset=0&limit=50'"'"'){await response(route,accountList);return;}
   unexpected.push(method+'"'"' '"'"'+req.url());await route.abort();
  }catch(e){unexpected.push('"'"'handler '"'"'+String(e));await route.abort();}
 });return {page,state,context};
}
const form=p=>p.getByRole('"'"'form'"'"',{name:'"'"'Расписание мастера'"'"',exact:true}),time=(p,label)=>form(p).getByLabel(label,{exact:true}),save=p=>form(p).getByRole('"'"'button'"'"',{name:'"'"'Сохранить расписание'"'"',exact:true});
async function ready(p){await time(p,'"'"'Понедельник начало 1'"'"').waitFor();}
async function open(mode={},path=own){const x=await makePage(mode);await x.page.goto(app+path);return x;}
async function until(fn){for(let i=0;i<200;i++){if(fn())return;await new Promise(done=>setTimeout(done,25));}assert.fail('"'"'condition timeout'"'"');}
async function check(name,fn){if(passed.has(name)){console.log('"'"'SKIP '"'"'+name);return;}assert(failures.filter(n=>n===name).length<3,'"'"'attempt cap '"'"'+name);current=name;await fn();results.push(name);console.log('"'"'PASS '"'"'+name);}
async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
async function linked(p,field){assert.equal(await field.getAttribute('"'"'aria-invalid'"'"'),'"'"'true'"'"');const id=await field.getAttribute('"'"'aria-describedby'"'"');assert(id);assert.equal(id.split('"'"' '"'"').length,1);assert(await p.locator('"'"'[id="'"'"'+id+'"'"'"]'"'"').textContent());}
try{
 app=await serve('"'"'apps/web/dist'"'"',true);sb=await serve('"'"'apps/web/dist/storybook'"'"',false);browser=await chromium.launch({headless:true});
 await check('"'"'own admin desktop mobile and local timezone'"'"',async()=>{
  for(const [role,path] of [['"'"'practitioner'"'"',own],['"'"'admin'"'"',admin]]){const {page,state,context}=await open({role},path);await ready(page);assert.equal(await page.locator('"'"'main'"'"').count(),1);assert((await form(page).textContent()).includes('"'"'Asia/Vladivostok'"'"'));assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');
   for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);await save(page).scrollIntoViewIfNeeded();assert(await save(page).isVisible());}assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'guest wrong roles and invalid admin id'"'"',async()=>{
  for(const [mode,path] of [[{guest:true},own],[{role:'"'"'owner'"'"'},own],[{role:'"'"'admin'"'"'},own],[{role:'"'"'practitioner'"'"'},admin],[{role:'"'"'admin'"'"'},'"'"'/admin/practitioners/invalid/schedule'"'"']]){const {page,state,context}=await open(mode,path);
   if(mode.guest)await page.waitForURL(app+'"'"'/login'"'"');else if(path.includes('"'"'invalid'"'"'))await page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Профиль недоступен'"'"'}).waitFor();else await page.getByRole('"'"'heading'"'"',{name:'"'"'Доступ запрещён'"'"'}).waitFor();assert.equal(state.gets,0);assert.equal(state.writes.length,0);await context.close();}
 });
 await check('"'"'delayed loading and read error retry'"'"',async()=>{
  const x=await open({holdGet:true});await x.page.getByRole('"'"'status'"'"').filter({hasText:'"'"'Загрузка расписания…'"'"'}).waitFor();x.state.holdGet=false;x.state.releaseGet();await ready(x.page);await x.context.close();
  const y=await open({errorGet:true});await y.page.getByRole('"'"'alert'"'"').filter({hasText:'"'"'Расписание недоступно'"'"'}).waitFor();y.state.errorGet=false;await y.page.getByRole('"'"'button'"'"',{name:'"'"'Повторить'"'"',exact:true}).click();await ready(y.page);assert(y.state.gets>=2);await y.context.close();
 });
 await check('"'"'missing city disabled and existing profile link'"'"',async()=>{
  const {page,state,context}=await open({data:missing});await ready(page);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);assert.equal(state.writes.length,0);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Редактировать профиль мастера'"'"',exact:true}).waitFor();await page.getByLabel('"'"'Имя мастера'"'"',{exact:false}).waitFor();await context.close();
 });
 await check('"'"'multiple intervals midnight exceptions pending exact own PUT'"'"',async()=>{
  const {page,state,context}=await open({holdSave:true});await ready(page);const monday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true});
  await monday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');assert.equal(await time(page,'"'"'Понедельник конец 3'"'"').inputValue(),'"'"'18:00'"'"');await monday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 3'"'"',exact:true}).click();
  await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'22:00'"'"');await time(page,'"'"'Понедельник конец 2'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник начало 1'"'"').fill('"'"'00:00'"'"');await time(page,'"'"'Вторник конец 1'"'"').fill('"'"'02:00'"'"');
  const wednesday=form(page).getByRole('"'"'group'"'"',{name:'"'"'Среда'"'"',exact:true});await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await wednesday.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await wednesday.getByText('"'"'Закрыто'"'"',{exact:true}).waitFor();
  await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();const exception=form(page).getByRole('"'"'group'"'"',{name:'"'"'Исключение даты'"'"',exact:true}).last();assert.equal(await exception.getByLabel('"'"'Дата'"'"',{exact:true}).inputValue(),'"'"''"'"');await exception.getByLabel('"'"'Дата'"'"',{exact:true}).fill('"'"'2026-12-01'"'"');await exception.getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Удалить интервал 1'"'"',exact:true}).click();await exception.getByRole('"'"'button'"'"',{name:'"'"'Вернуть часы недели'"'"',exact:true}).click();
  await save(page).click();await until(()=>state.writes.length===1);await page.waitForFunction(()=>document.querySelector('"'"'form[aria-label="Расписание мастера"] button[type="submit"]'"'"')?.disabled);assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
  const expected={weekly:Array.from({length:7},(_,i)=>({weekday:i+1,intervals:i===0?[{startMinute:540,endMinute:720},{startMinute:1320,endMinute:1440}]:i===1?[{startMinute:0,endMinute:120}]:[]})),exceptions:initial.schedule.exceptions};
  assert.deepEqual(state.writes,[{method:'"'"'PUT'"'"',path:ownApi,body:expected}]);state.holdSave=false;state.releaseSave();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'linked validation blank time date and 15 minute step no PUT'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);const start=time(page,'"'"'Понедельник начало 1'"'"');await start.fill('"'"'09:10'"'"');await save(page).click();await linked(page,start);await start.fill('"'"''"'"');await save(page).click();await linked(page,start);await start.fill('"'"'09:00'"'"');await form(page).getByRole('"'"'button'"'"',{name:'"'"'Добавить исключение'"'"',exact:true}).click();await save(page).click();await linked(page,form(page).getByLabel('"'"'Дата'"'"',{exact:true}).last());assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'server-only invalidity 409 retained draft normalized success and cancel guard'"'"',async()=>{
  const {page,state,context}=await open({failSave:400});await ready(page);await time(page,'"'"'Понедельник начало 2'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Сервер отклонил'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=409;await save(page).click();await form(page).getByRole('"'"'alert'"'"').filter({hasText:'"'"'Mock 409'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.getByRole('"'"'dialog'"'"').waitFor();await page.getByRole('"'"'button'"'"',{name:'"'"'Остаться и продолжить'"'"'}).click();assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'10:15'"'"');
  state.failSave=0;state.normalize=true;await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:00'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').count(),0);assert.equal(state.writes.length,3);assert.deepEqual(state.writes[0].body,state.writes[2].body);await page.getByRole('"'"'link'"'"',{name:'"'"'Редактировать город профиля'"'"',exact:true}).click();await page.waitForURL(app+'"'"'/account/profile/edit'"'"');assert.equal(await page.getByRole('"'"'dialog'"'"').count(),0);await context.close();
 });
 await check('"'"'dirty confirm navigation and admin endpoint back link'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await save(page).click();await form(page).getByRole('"'"'status'"'"').filter({hasText:'"'"'Расписание сохранено'"'"'}).waitFor();assert.equal(state.writes.length,1);assert.equal(state.writes[0].path,adminApi);
  await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'11:15'"'"');await page.getByRole('"'"'navigation'"'"',{name:'"'"'Навигация расписания'"'"'}).getByRole('"'"'link'"'"',{name:'"'"'Управление аккаунтами'"'"'}).click();await page.getByRole('"'"'button'"'"',{name:'"'"'Уйти без сохранения'"'"'}).click();await page.waitForURL(app+'"'"'/admin/accounts'"'"');await page.getByRole('"'"'heading'"'"',{name:'"'"'Управление аккаунтами'"'"'}).waitFor();assert.equal(state.writes.length,1);await context.close();
 });
 await check('"'"'two actors same mounted route reset draft'"'"',async()=>{
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');const before=state.sessionGets;state.actor=actor2;state.data=structuredClone(second);await page.evaluate(()=>window.dispatchEvent(new Event('"'"'visibilitychange'"'"')));await until(()=>state.sessionGets>before);await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'two admin targets mounted history transition reset draft'"'"',async()=>{
  const {page,state,context}=await open({role:'"'"'admin'"'"'},admin);await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.evaluate(path=>{history.pushState({idx:1},'"'"''"'"',path);dispatchEvent(new PopStateEvent('"'"'popstate'"'"',{state:{idx:1}}));},admin2);await page.getByRole('"'"'button'"'"',{name:'"'"'Уйти без сохранения'"'"'}).click();await page.getByRole('"'"'heading'"'"',{name:'"'"'Расписание: Другой мастер'"'"',exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'11:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 await check('"'"'simulated city fresh mount and reconnect dirty refetch local hours'"'"',async()=>{
  const x=await open({data:changedCity});await ready(x.page);assert((await form(x.page).textContent()).includes('"'"'Asia/Yekaterinburg'"'"'));assert.equal(await time(x.page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'09:00'"'"');await x.context.close();
  const {page,state,context}=await open();await ready(page);await time(page,'"'"'Понедельник начало 1'"'"').fill('"'"'10:15'"'"');await page.clock.install();await page.clock.fastForward(31000);const before=state.gets;state.data=structuredClone(changedCity);await page.evaluate(()=>{dispatchEvent(new Event('"'"'offline'"'"'));dispatchEvent(new Event('"'"'online'"'"'));});await until(()=>state.gets>before);await form(page).getByText('"'"'Все часы — по времени города профиля: Asia/Yekaterinburg'"'"',{exact:true}).waitFor();assert.equal(await time(page,'"'"'Понедельник начало 1'"'"').inputValue(),'"'"'10:15'"'"');assert.equal(await time(page,'"'"'Понедельник начало 2'"'"').inputValue(),'"'"'14:00'"'"');assert.equal(state.writes.length,0);await context.close();
 });
 const index=JSON.parse(await readFile('"'"'apps/web/dist/storybook/index.json'"'"','"'"'utf8'"'"')),stories=Object.values(index.entries).filter(e=>e.type==='"'"'story'"'"'&&e.title==='"'"'TakeRoom/PractitionerSchedule'"'"');
 await check('"'"'actual Storybook index six editor five view'"'"',async()=>{assert.equal(stories.length,11);for(const suffix of ['"'"'filled'"'"','"'"'empty'"'"','"'"'missing-city'"'"','"'"'pending'"'"','"'"'save-failure'"'"','"'"'midnight'"'"','"'"'view-filled'"'"','"'"'view-empty'"'"','"'"'view-missing-city'"'"','"'"'view-exceptions'"'"','"'"'view-midnight'"'"'])assert(stories.some(s=>s.id.endsWith('"'"'--'"'"'+suffix)));});
 for(const story of stories)await check('"'"'story '"'"'+story.id,async()=>{
  const {page,context}=await makePage({},sb);await page.goto(sb+'"'"'/iframe.html?id='"'"'+story.id+'"'"'&viewMode=story'"'"');const root=page.locator('"'"'#storybook-root'"'"'),isView=story.id.includes('"'"'--view-'"'"');
  if(isView){await root.getByRole('"'"'region'"'"',{name:'"'"'Информационные часы мастера'"'"'}).waitFor();assert((await root.textContent()).includes(story.id.endsWith('"'"'--view-missing-city'"'"')?'"'"'город не выбран'"'"':'"'"'Europe/Moscow'"'"'));}
  else{
   await form(page).waitFor();assert.equal(await form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).count(),1);
   if(story.id.endsWith('"'"'--pending'"'"')||story.id.endsWith('"'"'--missing-city'"'"'))assert.equal(await form(page).locator('"'"'input:enabled,button:enabled'"'"').count(),0);
   if(story.id.endsWith('"'"'--empty'"'"'))assert.equal(await form(page).getByText('"'"'Закрыто'"'"',{exact:true}).count(),7);
   if(story.id.endsWith('"'"'--midnight'"'"'))assert.equal(await time(page,'"'"'Понедельник конец 1'"'"').inputValue(),'"'"'00:00'"'"');
   if(story.id.endsWith('"'"'--save-failure'"'"')){await save(page).click();await root.getByRole('"'"'alert'"'"').waitFor();}
   if(story.id.endsWith('"'"'--filled'"'"')){const add=form(page).getByRole('"'"'group'"'"',{name:'"'"'Понедельник'"'"',exact:true}).getByRole('"'"'button'"'"',{name:'"'"'Добавить интервал'"'"',exact:true});await time(page,'"'"'Понедельник начало 1'"'"').focus();for(let i=0;i<5;i++)await page.keyboard.press('"'"'Tab'"'"');assert(await form(page).evaluate(e=>e.contains(document.activeElement)));await add.focus();assert(await add.evaluate(e=>getComputedStyle(e).outlineStyle!=='"'"'none'"'"'));await page.keyboard.press('"'"'Enter'"'"');assert.equal(await time(page,'"'"'Понедельник начало 3'"'"').inputValue(),'"'"'09:00'"'"');}
  }for(const [width,height] of [[1440,1000],[390,844]]){await page.setViewportSize({width,height});await noOverflow(page);}await context.close();
 });
 await check('"'"'screenshot counters'"'"',async()=>{
  const {page,context}=await open();await ready(page);await mkdir('"'"'artifacts/anthropic-migration-0063'"'"',{recursive:true});await page.screenshot({path:'"'"'artifacts/anthropic-migration-0063/K16c-practitioner-schedule-editor.png'"'"',fullPage:true});await context.close();assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(resources,[]);
 });
}catch(e){failure=e;console.error('"'"'FAIL '"'"'+current+'"'"' '"'"'+String(e));}
finally{
 const summary={passed:results.length,failed:failure?current:null,unexpected,jsErrors,resources,realWrites:0,mockPuts:states.reduce((sum,s)=>sum+s.writes.length,0),requests:[...new Set(requests)].sort(),writes:states.flatMap(s=>s.writes)};
 await appendFile(report,'"'"'\n## Browser execution results\n\n'"'"'+results.map(n=>'"'"'- PASS: '"'"'+n).join('"'"'\n'"'"')+(failure?'"'"'\n- FAIL: '"'"'+current+'"'"'\n\n'"'"'+String(failure)+'"'"'\n'"'"':'"'"''"'"')+'"'"'\n\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'json\n'"'"'+JSON.stringify(summary,null,2)+'"'"'\n'"'"'+String.fromCharCode(96).repeat(3)+'"'"'\n'"'"');
 for(const state of states){state.releaseGet?.();state.releaseSave?.();}for(const context of contexts)await context.close();if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));console.log(JSON.stringify(summary));
}
if(failure)throw failure;

JS
SH'
```

## Browser execution results

- PASS: two admin targets mounted history transition reset draft
- PASS: simulated city fresh mount and reconnect dirty refetch local hours
- PASS: actual Storybook index six editor five view
- PASS: story takeroom-practitionerschedule--filled
- PASS: story takeroom-practitionerschedule--empty
- PASS: story takeroom-practitionerschedule--missing-city
- PASS: story takeroom-practitionerschedule--pending
- PASS: story takeroom-practitionerschedule--save-failure
- PASS: story takeroom-practitionerschedule--midnight
- PASS: story takeroom-practitionerschedule--view-filled
- PASS: story takeroom-practitionerschedule--view-empty
- PASS: story takeroom-practitionerschedule--view-missing-city
- PASS: story takeroom-practitionerschedule--view-exceptions
- PASS: story takeroom-practitionerschedule--view-midnight
- PASS: screenshot counters

```json
{
  "passed": 15,
  "failed": null,
  "unexpected": [],
  "jsErrors": [],
  "resources": [],
  "realWrites": 0,
  "mockPuts": 0,
  "requests": [
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000001/schedule",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000002/schedule",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/schedule"
  ],
  "writes": []
}
```

## Final acceptance

24/24 unique cases PASS across runs1–4 (4+4+1+15); passed cases skipped on later runs. Three independent harness failures: pending DOM commit1, actor event target1, target dirty guard confirmation1; each resolved next attempt, no product correction after freeze. Mock PUTs across all attempts6 (one run1 before pending assertion, five run2); exact payloads recorded above. Real writes0, unknown API/external requests0, JS errors0, static resource HTTP errors0.

Fixture timezone Asia/Vladivostok with browser UTC retained local values; end00:00→1440/start00:00→0. Server-only overlapping interval example reached mocked server and retained draft after400/409. Normalized success replaced draft and removed navigation guard. Seven weekday groups, closed day, existing closed/open exceptions, add/remove and return-week semantics verified. Own/admin route access and destination reads verified. Actor change uses synthetic window visibilitychange session refetch; target change uses synthetic mounted history/popstate plus real discard dialog. City fresh mount and synthetic offline/online after31s prove UI/query behavior only. Native OS focus, native unload, real city mutation/invalidation and backend business behavior NOT VERIFIED here.

All11 actual Storybook entries passed desktop/mobile; View* coverage is regression smoke only, K16a separately accepted by coordinator. Native time control has segmented keyboard navigation; probe tabs through actual segments and checks focus/Enter activation without assuming one Tab per field.

Screenshot artifacts/anthropic-migration-0063/K16c-practitioner-schedule-editor.png actually viewed via SSH base64 image transport, without local filesystem copy. Shows long-name wrapping, seven day groups, two-column desktop exceptions, complete controls/notices/submit. Desktop1440x1000 and mobile390x844 overflow/access assertions passed; native time display follows browser locale while inputValue remains exact local24h time.

Final immutable SHA 30/30 PASS; B09 frozen manifest 578/578 PASS, digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19. Scoped git diff --check PASS; final newline/trailing whitespace of all9 text files PASS. Shared gate commands run by coordinator: make -C prog check (check2 PASS), make -C prog sh stdin pnpm --filter @app/web run build and pnpm --filter @app/web run storybook:build PASS. Executor performed no standalone build/check; all Node/Prettier/browser used direct SSH and make -C prog sh.

Scope: exactly8 implementation files, this report and1PNG. K16a view/CSS unchanged; shared story ownership difference from baseline is only globalThis.Error. Parent/status/graph managed by coordinator. K09 public schedule, K16b calendar/shared grid and geography are outside this package; K13d separately accepted and unchanged. No models/hooks/API/contracts/router/shared UI/dependencies/DB/commit/push changes.
