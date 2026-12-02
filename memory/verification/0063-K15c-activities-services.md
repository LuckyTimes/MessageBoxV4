# K15c activities and services verification

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All project actions use direct ssh taskstree-local and this cwd; tooling runs through make -C prog sh in Docker.

Baseline: K15b accepted before GO_SOURCE. Existing dirty changes in ContactsFields, ProfileForm, ProfileEditor, ProfileEditor.module.css and ProfileEditors.stories.js preserved. K15c modifies only ActivitiesEditor.tsx, ServicesEditor.tsx, ServiceForm.tsx, the activities CSS block plus appended service classes, and Activities/MultipleDrafts story bodies. Content CSS, story title, all exports and guarded decorator retained. Parallel city/publication changes belong to K15d and are not K15c changes.

Scope: production primitives, semantic sections, stable activity IDs, explicit DOM event adapters, accessible field bindings and invalid-field focus. Hooks, payloads, exact price parsing and nullable duration unchanged. City/publication and K15 overall remain outside completion.

Reference: anthropic/app.js profileForm: restrained bordered sections, independent activities/services, service title and labelled terms. No fictional media or profile fields introduced.

Source command: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh' with stdin:
```sh
pnpm exec prettier --write apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx apps/web/src/features/practitioner-editor/ui/ServicesEditor.tsx apps/web/src/features/practitioner-editor/ui/ServiceForm.tsx apps/web/src/features/practitioner-editor/ui/ProfileEditor.module.css apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.js
```
Result: PASS. One earlier shell-quoting attempt failed before SSH execution and performed no write; corrected quoting used for actual changes. No check failure/retry involved.

Shared check, diff whitespace check and web/Storybook builds: delegated to coordinator; awaiting GATE_READY. Browser acceptance and screenshot pending; no browser PASS claimed.

Gate: B04 check1 lint failed on two void shorthand callbacks; fixed both with blocks and scoped prettier PASS. B04 check2/web/Storybook PASS per coordinator, memory/verification/0063-B04.md. Source/dist frozen.

## Exact browser command attempt 1

`ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh'` with stdin `node --input-type=module` heredoc containing:

```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {AccountResponse,PractitionerDetailsResponse,PractitionerProfileResponse,ActivityListResponse,ServiceListResponse,UpdatePractitionerContentRequest,UpdatePractitionerActivitiesRequest,UpdatePractitionerServicesRequest,PractitionerScheduleResponse,PublicationResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K15c-activities-services.md';
const id='00000000-0000-4000-8000-000000000101',actor='00000000-0000-4000-8000-000000000001';
const a='00000000-0000-4000-8000-000000000201',a2='00000000-0000-4000-8000-000000000202',ah='00000000-0000-4000-8000-000000000203';
const s1='00000000-0000-4000-8000-000000000301',s2='00000000-0000-4000-8000-000000000302',sh='00000000-0000-4000-8000-000000000303',s4='00000000-0000-4000-8000-000000000304';
const profile=PractitionerDetailsResponse.parse({id,name:'Анна Мастер',city:null,editable:true,description:'Описание',education:'Образование',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[{id:a,name:'Массажист',visible:true},{id:ah,name:'Скрытая деятельность',visible:false}],services:[{serviceId:s1,name:'Массаж лица',visible:true,price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:25},{serviceId:s2,name:'Без условий',visible:true,price:null,durationMinutes:null},{serviceId:sh,name:'Скрытая услуга',visible:false,price:{minor:'50000',currency:'RUB'},durationMinutes:50}]});
const activities=ActivityListResponse.parse({items:[{id:a,name:'Массажист'},{id:a2,name:'Косметолог'}]});
const services=ServiceListResponse.parse({items:[{id:s1,name:'Массаж лица',activityIds:[a]},{id:s2,name:'Без условий',activityIds:[a2]},{id:s4,name:'Новая услуга',activityIds:[a2]}]});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const schedule=PractitionerScheduleResponse.parse({practitionerId:id,name:profile.name,city:null,schedule:{weekly:[],exceptions:[]}});
const results=[],unknown=[],errors=[],requests=[],mutations=[],servers=[],computed=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',message:e.message});console.log('FAIL '+name+' '+e.message);}}
async function serve(root){root=resolve(root);const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let data;try{data=await readFile(p);}catch{p=root+'/index.html';data=await readFile(p);}res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(p)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;}
let browser;
try {
const web=await serve('apps/web/dist'),story=await serve('apps/web/dist/storybook');browser=await chromium.launch({headless:true});
async function scenario(o,fn){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}});const p=await ctx.newPage();p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push(e.message));
 let current=PractitionerDetailsResponse.parse({...structuredClone(profile),...o.profile}),optionCalls=0,patchCalls=0;
 const saved=[];const account=AccountResponse.parse({id:o.actor??actor,type:o.admin?'admin':'practitioner',email:'fixture@example.test',status:'active'});
 const catalogA=ActivityListResponse.parse(o.empty?{items:[]}:activities),catalogS=ServiceListResponse.parse(o.empty?{items:[]}:services);
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method();
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(!path.startsWith('/api/')){if(u.origin===web)return route.continue();unknown.push('external '+req.url());return route.abort();}
  requests.push(method+' '+path);
  if(path==='/api/v1/auth/sessions/current'&&method==='GET')return send(account);
  const prefix=o.admin?'/api/v1/admin/practitioners/'+id:'/api/v1/practitioners/mine';
  if(path===prefix+'/details'&&method==='GET')return send(current);
  if(path==='/api/v1/catalogs/activities'&&method==='GET'){optionCalls++;if(o.optionsDelay&&optionCalls===1)await new Promise(r=>setTimeout(r,800));if(o.optionsError&&optionCalls===1)return send({},503);return send(catalogA);}
  if(path==='/api/v1/catalogs/services'&&method==='GET')return send(catalogS);
  if(method==='PATCH'&&[prefix+'/activities',prefix+'/services',prefix+'/content'].includes(path)){
    patchCalls++;const kind=path.split('/').at(-1);const schema=kind==='services'?UpdatePractitionerServicesRequest:kind==='activities'?UpdatePractitionerActivitiesRequest:UpdatePractitionerContentRequest;const body=schema.parse(req.postDataJSON());saved.push({kind,body,path});mutations.push({kind,body,path});
    if(o.delay)await new Promise(r=>setTimeout(r,800));
    if(o.failure&&patchCalls===1)return send({},503);
    if(kind==='services'){
      const entries=current.services.filter(e=>!body.removeIds.includes(e.serviceId));
      for(const offering of body.upsert){const index=entries.findIndex(e=>e.serviceId===offering.serviceId);if(index>=0)entries[index]={...entries[index],...offering};else{const option=catalogS.items.find(e=>e.id===offering.serviceId);entries.push({...offering,name:option.name,visible:true});}}
      current=PractitionerDetailsResponse.parse({...current,services:entries});
    }else if(kind==='activities'){
      const entries=current.activities.filter(e=>!body.removeIds.includes(e.id));for(const aid of body.addIds){if(!entries.some(e=>e.id===aid)){const option=catalogA.items.find(e=>e.id===aid);entries.push({...option,visible:true});}}current=PractitionerDetailsResponse.parse({...current,activities:entries});
    }else current=PractitionerDetailsResponse.parse({...current,...body,contacts:{...current.contacts,...body.contacts}});
    return send(current);
  }
  if((path==='/api/v1/practitioners/mine'||path==='/api/v1/admin/accounts/'+actor+'/practitioner')&&method==='GET')return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));
  if((path==='/api/v1/practitioners/mine/schedule'||path==='/api/v1/admin/practitioners/'+id+'/schedule')&&method==='GET')return send(schedule);
  if(path==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(publication);
  unknown.push(method+' '+path);return route.abort();
 });
 try{await p.goto(web+(o.admin?'/admin/accounts/'+actor+'/practitioner':'/account/profile/edit'));await fn(p,{saved,current:()=>current,count:()=>patchCalls});}finally{await ctx.close();}
}
const form=(p,id=s1)=>p.getByRole('form',{name:'Условия услуги '+id,exact:true});
const price=f=>f.getByLabel('Цена услуги, ₽ (необязательно)',{exact:true});
const duration=f=>f.getByLabel('Длительность услуги, минут (необязательно)',{exact:true});
const save=f=>f.getByRole('button',{name:'Сохранить условия услуги',exact:true});
const add=p=>p.getByRole('form',{name:'Добавить услугу',exact:true});
async function success(p){await p.getByText('Изменения сохранены',{exact:true}).waitFor();}
async function guard(p,confirm=false){await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:confirm?'Уйти без сохранения':'Остаться и продолжить'}).click();if(confirm)await p.waitForURL('**/account/profile');}
await check('desktop exact terms hidden labels keyboard focus screenshot',()=>scenario({},async(p,s)=>{
 await form(p).waitFor();assert.equal(await price(form(p)).inputValue(),'92233720368547758,07');assert.equal(await duration(form(p)).inputValue(),'25');
 await p.getByText('Скрытая деятельность (скрыта в справочнике)',{exact:true}).waitFor();const hidden=p.getByRole('region',{name:'Скрытая услуга',exact:true});assert.equal(await hidden.locator('form').count(),0);await hidden.getByText('Скрыта в справочнике',{exact:true}).waitFor();
 const checkbox=p.getByRole('checkbox',{name:'Косметолог',exact:true});await checkbox.focus();await p.keyboard.press('Space');await success(p);assert.ok(await checkbox.isChecked());assert.deepEqual(s.saved[0].body,{addIds:[a2],removeIds:[]});
 await price(form(p)).focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),s1+'-duration');
 computed.push(await duration(form(p)).evaluate(el=>{const x=getComputedStyle(el);return{font:x.fontFamily,color:x.color,outline:x.outlineStyle,outlineWidth:x.outlineWidth};}));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.getByRole('heading',{name:'Профессиональные деятельности',exact:true}).scrollIntoViewIfNeeded();await mkdir('artifacts/anthropic-migration-0063',{recursive:true});await p.screenshot({path:'artifacts/anthropic-migration-0063/K15c-activities-services.png'});
}));
await check('activity pending success independent draft and failure rollback',async()=>{
 await scenario({delay:true},async(p,s)=>{await price(form(p)).fill('125,13');const c=p.getByRole('checkbox',{name:'Массажист',exact:true});await c.uncheck();assert.ok(await c.isDisabled());await success(p);assert.deepEqual(s.saved[0].body,{addIds:[],removeIds:[a]});assert.deepEqual(s.current().services,profile.services);assert.equal(await price(form(p)).inputValue(),'125,13');await guard(p);});
 await scenario({failure:true},async(p,s)=>{const c=p.getByRole('checkbox',{name:'Массажист',exact:true});await c.uncheck();await p.getByRole('alert').waitFor();assert.ok(await c.isChecked());assert.deepEqual(s.current().services,profile.services);});
});
await check('exact maximum then comma dot 25 and 50 preserve activities',()=>scenario({},async(p,s)=>{
 await save(form(p)).click();await success(p);assert.deepEqual(s.saved[0].body,{upsert:[{serviceId:s1,price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:25}],removeIds:[]});
 for(const text of ['125,13','125.13']){await price(form(p)).fill(text);await duration(form(p)).fill('50');await save(form(p)).click();await success(p);assert.equal(s.saved.at(-1).body.upsert[0].price.minor,'12513');assert.equal(s.saved.at(-1).body.upsert[0].durationMinutes,50);}
 assert.deepEqual(s.current().activities,profile.activities);
}));
await check('add nullable options keyboard reset and remove hidden retained',()=>scenario({},async(p,s)=>{
 const f=add(p);await f.getByRole('combobox').click();assert.equal(await p.getByRole('option',{name:'Массаж лица',exact:true}).count(),0);assert.equal(await p.getByRole('option',{name:'Скрытая услуга',exact:true}).count(),0);await p.getByRole('option',{name:'Новая услуга',exact:true}).click();await f.getByRole('button',{name:'Добавить услугу',exact:true}).click();await success(p);
 assert.deepEqual(s.saved[0].body,{upsert:[{serviceId:s4,price:null,durationMinutes:null}],removeIds:[]});assert.equal(await price(f).inputValue(),'');assert.equal(await duration(f).inputValue(),'');assert.ok((await f.getByRole('combobox').innerText()).includes('Выберите услугу'));
 assert.deepEqual(s.current().services.find(e=>e.serviceId===sh),profile.services[2]);await p.getByRole('button',{name:'Удалить услугу Скрытая услуга',exact:true}).click();await success(p);assert.deepEqual(s.saved.at(-1).body,{upsert:[],removeIds:[sh]});assert.ok(!s.current().services.some(e=>e.serviceId===sh));assert.deepEqual(s.current().activities,profile.activities);
}));
await check('validation price duration and missing selection accessible focus no PATCH',()=>scenario({},async(p,s)=>{
 const f=form(p);for(const text of ['0','-1','92233720368547758,08','125,131']){await price(f).fill(text);await save(f).click();await price(f).and(p.locator('[aria-invalid="true"]')).waitFor();const described=await price(f).getAttribute('aria-describedby');assert.ok(described);await p.locator('[id="'+described+'"]').waitFor();await p.waitForFunction(id=>document.activeElement.id===id,s1+'-price');}
 await price(f).fill('1');for(const text of ['0','1.5','2147483648']){await duration(f).fill(text);await save(f).click();await duration(f).and(p.locator('[aria-invalid="true"]')).waitFor();}
 const af=add(p);await af.getByRole('button',{name:'Добавить услугу',exact:true}).click();const combobox=af.getByRole('combobox');assert.equal(await combobox.getAttribute('aria-invalid'),'true');assert.ok(await combobox.getAttribute('aria-describedby'));assert.equal(s.count(),0);
}));
await check('pending prevents duplicate failed save draft guard retry clean',()=>scenario({failure:true,delay:true},async(p,s)=>{
 const f=form(p);await price(f).fill('150');await save(f).click();assert.ok(await save(f).isDisabled());await f.evaluate(el=>el.requestSubmit());await p.getByRole('alert').waitFor();assert.equal(s.count(),1);assert.equal(await price(f).inputValue(),'150');await guard(p);await save(f).click();await success(p);assert.equal(s.count(),2);await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.waitForURL('**/account/profile');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('three drafts per-form guard save coexistence cancel confirm',()=>scenario({},async(p,s)=>{
 const content=p.getByRole('form',{name:'Содержание профиля мастера'});await p.getByLabel('Имя мастера').fill('Черновик содержания');await price(form(p)).fill('100');await duration(form(p,s2)).fill('50');
 await save(form(p)).click();await success(p);assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Черновик содержания');assert.equal(await duration(form(p,s2)).inputValue(),'50');await guard(p);
 await content.getByRole('button',{name:'Сохранить профиль',exact:true}).click();await success(p);assert.equal(await duration(form(p,s2)).inputValue(),'50');await guard(p);
 await save(form(p,s2)).click();await success(p);await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.waitForURL('**/account/profile');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('navigation confirm discards draft new actor context clean',async()=>{
 await scenario({},async p=>{await price(form(p)).fill('123');await guard(p,true);});
 await scenario({actor:'00000000-0000-4000-8000-000000000002'},async p=>{assert.equal(await price(form(p)).inputValue(),'92233720368547758,07');await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.waitForURL('**/account/profile');assert.equal(await p.getByRole('dialog').count(),0);});
});
await check('read-only self and admin route no mutations',async()=>{
 for(const admin of [false,true])await scenario({admin,profile:{editable:false}},async(p,s)=>{await form(p).waitFor();for(const el of await p.getByRole('region',{name:'Услуги мастера',exact:true}).locator('input,button').all())assert.ok(await el.isDisabled());for(const el of await p.getByRole('checkbox').all())assert.ok(await el.isDisabled());assert.equal(await add(p).count(),0);assert.equal(s.count(),0);});
});
await check('admin actual route activity service target',()=>scenario({admin:true},async(p,s)=>{await p.getByRole('checkbox',{name:'Косметолог',exact:true}).check();await success(p);await duration(form(p)).fill('50');await save(form(p)).click();await success(p);assert.ok(s.saved.every(e=>e.path.startsWith('/api/v1/admin/practitioners/'+id+'/')));assert.equal(s.saved.length,2);}));
await check('catalog loading error retry refresh retains terms',async()=>{
 await scenario({optionsDelay:true},async p=>{await p.getByRole('status').filter({hasText:'Загрузка справочников…'}).waitFor();await form(p).waitFor();});
 await scenario({optionsError:true},async p=>{await p.getByText('Не удалось загрузить справочники',{exact:true}).waitFor();await p.getByRole('button',{name:'Повторить загрузку справочников'}).click();await form(p).waitFor();await price(form(p)).fill('130');await p.getByRole('button',{name:'Обновить справочники',exact:true}).click();assert.equal(await price(form(p)).inputValue(),'130');await p.getByText('Скрытая деятельность (скрыта в справочнике)',{exact:true}).waitFor();});
});
await check('empty catalogs services city null mobile long name no overflow',async()=>{
 await scenario({empty:true,profile:{activities:[],services:[]}},async p=>{await p.getByRole('heading',{name:'Деятельности пока не добавлены в справочник'}).waitFor();await p.getByRole('heading',{name:'Услуги пока не выбраны'}).waitFor();assert.equal(new URL(p.url()).pathname,'/account/profile/edit');});
 await scenario({profile:{services:profile.services.map(e=>({...e,name:e.name+' ОченьДлинноеНазвание'.repeat(8)}))}},async p=>{await form(p).waitFor();for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){await p.setViewportSize(viewport);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await save(form(p)).isVisible());}});
});
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/Profile editors');assert.equal(entries.length,12);
for(const e of entries)await check('story '+e.id,async()=>{
 const ctx=await browser.newContext();const p=await ctx.newPage();p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push(e.message));await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===story&&!u.pathname.startsWith('/api/'))return route.continue();unknown.push('storybook '+u.href);return route.abort();});
 try{await p.goto(story+'/iframe.html?id='+e.id+'&viewMode=story');const root=p.locator('#storybook-root');await root.locator('input,button').first().waitFor();
 if(e.name==='Hidden Admin Service')assert.equal(await root.getByRole('form').count(),1);
 if(e.name==='Activities')await root.getByText('Скрытая деятельность (скрыта в справочнике)',{exact:true}).waitFor();
 if(e.name==='Optional Terms'){assert.equal(await price(root.getByRole('form').first()).inputValue(),'');assert.equal(await duration(root.getByRole('form').first()).inputValue(),'');}
 if(e.name==='Services Failure'){await price(form(root)).fill('300');await save(form(root)).click();assert.equal(await price(form(root)).inputValue(),'300');await root.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();}
 if(e.name==='Add Service'){await root.getByRole('combobox').focus();await p.keyboard.press('ArrowDown');await p.keyboard.press('End');await p.keyboard.press('Enter');assert.ok((await root.getByRole('combobox').innerText()).includes('Массаж лица'));}
 if(e.name==='Multiple Drafts')assert.equal(await root.getByRole('form').count(),4);
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){await p.setViewportSize(viewport);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 }finally{await ctx.close();}
});
await check('no unexpected API external or JS errors',()=>{assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);});
}finally{if(browser)await browser.close();for(const s of servers)await new Promise(r=>s.close(r));const summary={results,computed,requests:[...new Set(requests)],mutations,unknown,errors};await appendFile(report,'\n## Browser results attempt 1\n\n'+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify(summary,null,2)+'\n'+String.fromCharCode(96).repeat(3)+'\n');console.log(JSON.stringify({results,computed,unknown,errors},null,2));}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;

```

## Browser results attempt 1

```json
{
  "results": [
    {
      "name": "desktop exact terms hidden labels keyboard focus screenshot",
      "status": "PASS"
    },
    {
      "name": "activity pending success independent draft and failure rollback",
      "status": "PASS"
    },
    {
      "name": "exact maximum then comma dot 25 and 50 preserve activities",
      "status": "PASS"
    },
    {
      "name": "add nullable options keyboard reset and remove hidden retained",
      "status": "PASS"
    },
    {
      "name": "validation price duration and missing selection accessible focus no PATCH",
      "status": "PASS"
    },
    {
      "name": "pending prevents duplicate failed save draft guard retry clean",
      "status": "FAIL",
      "message": "The expression evaluated to a falsy value:\n\n  assert.ok(await save(f).isDisabled())\n"
    },
    {
      "name": "three drafts per-form guard save coexistence cancel confirm",
      "status": "PASS"
    },
    {
      "name": "navigation confirm discards draft new actor context clean",
      "status": "PASS"
    },
    {
      "name": "read-only self and admin route no mutations",
      "status": "PASS"
    },
    {
      "name": "admin actual route activity service target",
      "status": "PASS"
    },
    {
      "name": "catalog loading error retry refresh retains terms",
      "status": "PASS"
    },
    {
      "name": "empty catalogs services city null mobile long name no overflow",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--content",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--pending",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--read-only",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--empty",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--activities",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--services",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--optional-terms",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--hidden-admin-service",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--save-failure",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--services-failure",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--add-service",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--multiple-drafts",
      "status": "PASS"
    },
    {
      "name": "no unexpected API external or JS errors",
      "status": "PASS"
    }
  ],
  "computed": [
    {
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "color": "rgb(36, 36, 36)",
      "outline": "solid",
      "outlineWidth": "3px"
    }
  ],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "PATCH /api/v1/practitioners/mine/activities",
    "PATCH /api/v1/practitioners/mine/services",
    "PATCH /api/v1/practitioners/mine/content",
    "GET /api/v1/practitioners/00000000-0000-4000-8000-000000000101/publication",
    "GET /api/v1/practitioners/mine/schedule",
    "GET /api/v1/admin/accounts/00000000-0000-4000-8000-000000000001/practitioner",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/details",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/schedule",
    "PATCH /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/activities",
    "PATCH /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/services"
  ],
  "mutations": [
    {
      "kind": "activities",
      "body": {
        "addIds": [
          "00000000-0000-4000-8000-000000000202"
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/activities"
    },
    {
      "kind": "activities",
      "body": {
        "addIds": [],
        "removeIds": [
          "00000000-0000-4000-8000-000000000201"
        ]
      },
      "path": "/api/v1/practitioners/mine/activities"
    },
    {
      "kind": "activities",
      "body": {
        "addIds": [],
        "removeIds": [
          "00000000-0000-4000-8000-000000000201"
        ]
      },
      "path": "/api/v1/practitioners/mine/activities"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "9223372036854775807",
              "currency": "RUB"
            },
            "durationMinutes": 25
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "12513",
              "currency": "RUB"
            },
            "durationMinutes": 50
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "12513",
              "currency": "RUB"
            },
            "durationMinutes": 50
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000304",
            "price": null,
            "durationMinutes": null
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [],
        "removeIds": [
          "00000000-0000-4000-8000-000000000303"
        ]
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "15000",
              "currency": "RUB"
            },
            "durationMinutes": 25
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "10000",
              "currency": "RUB"
            },
            "durationMinutes": 25
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "content",
      "body": {
        "name": "Черновик содержания"
      },
      "path": "/api/v1/practitioners/mine/content"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000302",
            "price": null,
            "durationMinutes": 50
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "activities",
      "body": {
        "addIds": [
          "00000000-0000-4000-8000-000000000202"
        ],
        "removeIds": []
      },
      "path": "/api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/activities"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "9223372036854775807",
              "currency": "RUB"
            },
            "durationMinutes": 50
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/services"
    }
  ],
  "unknown": [],
  "errors": []
}
```

## Affected-stage attempt 2

First attempt completed 24/25 stages; pending stage asserted synchronously before observable request/disabled transition. Only this affected stage is repeated with request and disabled synchronization; passing stages are not rerun. Same SSH/make invocation, exact stdin script:

```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {AccountResponse,PractitionerDetailsResponse,PractitionerProfileResponse,ActivityListResponse,ServiceListResponse,UpdatePractitionerContentRequest,UpdatePractitionerActivitiesRequest,UpdatePractitionerServicesRequest,PractitionerScheduleResponse,PublicationResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K15c-activities-services.md';
const id='00000000-0000-4000-8000-000000000101',actor='00000000-0000-4000-8000-000000000001';
const a='00000000-0000-4000-8000-000000000201',a2='00000000-0000-4000-8000-000000000202',ah='00000000-0000-4000-8000-000000000203';
const s1='00000000-0000-4000-8000-000000000301',s2='00000000-0000-4000-8000-000000000302',sh='00000000-0000-4000-8000-000000000303',s4='00000000-0000-4000-8000-000000000304';
const profile=PractitionerDetailsResponse.parse({id,name:'Анна Мастер',city:null,editable:true,description:'Описание',education:'Образование',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[{id:a,name:'Массажист',visible:true},{id:ah,name:'Скрытая деятельность',visible:false}],services:[{serviceId:s1,name:'Массаж лица',visible:true,price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:25},{serviceId:s2,name:'Без условий',visible:true,price:null,durationMinutes:null},{serviceId:sh,name:'Скрытая услуга',visible:false,price:{minor:'50000',currency:'RUB'},durationMinutes:50}]});
const activities=ActivityListResponse.parse({items:[{id:a,name:'Массажист'},{id:a2,name:'Косметолог'}]});
const services=ServiceListResponse.parse({items:[{id:s1,name:'Массаж лица',activityIds:[a]},{id:s2,name:'Без условий',activityIds:[a2]},{id:s4,name:'Новая услуга',activityIds:[a2]}]});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const schedule=PractitionerScheduleResponse.parse({practitionerId:id,name:profile.name,city:null,schedule:{weekly:[],exceptions:[]}});
const results=[],unknown=[],errors=[],requests=[],mutations=[],servers=[],computed=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',message:e.message});console.log('FAIL '+name+' '+e.message);}}
async function serve(root){root=resolve(root);const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let data;try{data=await readFile(p);}catch{p=root+'/index.html';data=await readFile(p);}res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(p)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;}
let browser;
try {
const web=await serve('apps/web/dist'),story=await serve('apps/web/dist/storybook');browser=await chromium.launch({headless:true});
async function scenario(o,fn){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}});const p=await ctx.newPage();p.setDefaultTimeout(6500);p.on('pageerror',e=>errors.push(e.message));
 let current=PractitionerDetailsResponse.parse({...structuredClone(profile),...o.profile}),optionCalls=0,patchCalls=0;
 const saved=[];const account=AccountResponse.parse({id:o.actor??actor,type:o.admin?'admin':'practitioner',email:'fixture@example.test',status:'active'});
 const catalogA=ActivityListResponse.parse(o.empty?{items:[]}:activities),catalogS=ServiceListResponse.parse(o.empty?{items:[]}:services);
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method();
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(!path.startsWith('/api/')){if(u.origin===web)return route.continue();unknown.push('external '+req.url());return route.abort();}
  requests.push(method+' '+path);
  if(path==='/api/v1/auth/sessions/current'&&method==='GET')return send(account);
  const prefix=o.admin?'/api/v1/admin/practitioners/'+id:'/api/v1/practitioners/mine';
  if(path===prefix+'/details'&&method==='GET')return send(current);
  if(path==='/api/v1/catalogs/activities'&&method==='GET'){optionCalls++;if(o.optionsDelay&&optionCalls===1)await new Promise(r=>setTimeout(r,2000));if(o.optionsError&&optionCalls===1)return send({},503);return send(catalogA);}
  if(path==='/api/v1/catalogs/services'&&method==='GET')return send(catalogS);
  if(method==='PATCH'&&[prefix+'/activities',prefix+'/services',prefix+'/content'].includes(path)){
    patchCalls++;const kind=path.split('/').at(-1);const schema=kind==='services'?UpdatePractitionerServicesRequest:kind==='activities'?UpdatePractitionerActivitiesRequest:UpdatePractitionerContentRequest;const body=schema.parse(req.postDataJSON());saved.push({kind,body,path});mutations.push({kind,body,path});
    if(o.delay)await new Promise(r=>setTimeout(r,2000));
    if(o.failure&&patchCalls===1)return send({},503);
    if(kind==='services'){
      const entries=current.services.filter(e=>!body.removeIds.includes(e.serviceId));
      for(const offering of body.upsert){const index=entries.findIndex(e=>e.serviceId===offering.serviceId);if(index>=0)entries[index]={...entries[index],...offering};else{const option=catalogS.items.find(e=>e.id===offering.serviceId);entries.push({...offering,name:option.name,visible:true});}}
      current=PractitionerDetailsResponse.parse({...current,services:entries});
    }else if(kind==='activities'){
      const entries=current.activities.filter(e=>!body.removeIds.includes(e.id));for(const aid of body.addIds){if(!entries.some(e=>e.id===aid)){const option=catalogA.items.find(e=>e.id===aid);entries.push({...option,visible:true});}}current=PractitionerDetailsResponse.parse({...current,activities:entries});
    }else current=PractitionerDetailsResponse.parse({...current,...body,contacts:{...current.contacts,...body.contacts}});
    return send(current);
  }
  if((path==='/api/v1/practitioners/mine'||path==='/api/v1/admin/accounts/'+actor+'/practitioner')&&method==='GET')return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));
  if((path==='/api/v1/practitioners/mine/schedule'||path==='/api/v1/admin/practitioners/'+id+'/schedule')&&method==='GET')return send(schedule);
  if(path==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(publication);
  unknown.push(method+' '+path);return route.abort();
 });
 try{await p.goto(web+(o.admin?'/admin/accounts/'+actor+'/practitioner':'/account/profile/edit'));await fn(p,{saved,current:()=>current,count:()=>patchCalls});}finally{await ctx.close();}
}
const form=(p,id=s1)=>p.getByRole('form',{name:'Условия услуги '+id,exact:true});
const price=f=>f.getByLabel('Цена услуги, ₽ (необязательно)',{exact:true});
const duration=f=>f.getByLabel('Длительность услуги, минут (необязательно)',{exact:true});
const save=f=>f.getByRole('button',{name:'Сохранить условия услуги',exact:true});
const add=p=>p.getByRole('form',{name:'Добавить услугу',exact:true});
async function success(p){await p.getByText('Изменения сохранены',{exact:true}).waitFor();}
async function guard(p,confirm=false){await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:confirm?'Уйти без сохранения':'Остаться и продолжить'}).click();if(confirm)await p.waitForURL('**/account/profile');}
await check('pending prevents duplicate failed save draft guard retry clean',()=>scenario({failure:true,delay:true},async(p,s)=>{
 const f=form(p);await price(f).fill('150');const requested=p.waitForRequest(r=>r.method()==='PATCH');await save(f).click();await requested;await save(f).and(p.locator(':disabled')).waitFor();await f.evaluate(el=>el.requestSubmit());await p.getByRole('alert').waitFor();assert.equal(s.count(),1);assert.equal(await price(f).inputValue(),'150');await guard(p);await save(f).click();await success(p);assert.equal(s.count(),2);await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.waitForURL('**/account/profile');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('no unexpected API external or JS errors',()=>{assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);});
}finally{if(browser)await browser.close();for(const s of servers)await new Promise(r=>s.close(r));const summary={results,computed,requests:[...new Set(requests)],mutations,unknown,errors};await appendFile(report,'\n## Browser results affected attempt 2\n\n'+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify(summary,null,2)+'\n'+String.fromCharCode(96).repeat(3)+'\n');console.log(JSON.stringify({results,computed,unknown,errors},null,2));}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;

```

## Browser results affected attempt 2

```json
{
  "results": [
    {
      "name": "pending prevents duplicate failed save draft guard retry clean",
      "status": "PASS"
    },
    {
      "name": "no unexpected API external or JS errors",
      "status": "PASS"
    }
  ],
  "computed": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "PATCH /api/v1/practitioners/mine/services"
  ],
  "mutations": [
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "15000",
              "currency": "RUB"
            },
            "durationMinutes": 25
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    },
    {
      "kind": "services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "15000",
              "currency": "RUB"
            },
            "durationMinutes": 25
          }
        ],
        "removeIds": []
      },
      "path": "/api/v1/practitioners/mine/services"
    }
  ],
  "unknown": [],
  "errors": []
}
```

## Final assessment

Browser: all 25 distinct stages passed across attempt 1 and affected-only attempt 2. The first pending assertion failed before synchronized request/disabled observation; the corrected probe waited for both and verified one request, rejected duplicate submit, retained draft/guard after failure, successful retry and clean navigation. No source changes after B04 gate. Prior failure remains in this report.

Actual self and admin routes tested, with admin account-target/profile-details/schedule/publication GET dependencies explicitly listed in request evidence. All API requests intercepted before navigation, real schemas validate fixtures and mutation payloads; only in-memory mutation responses. Unknown/API forwarding/external requests: 0. JavaScript errors: 0. All 12 production Storybook IDs tested, including content smoke and seven activity/service stories.

Desktop 1440×1000 and mobile 390×844 overflow checks PASS with long names. Keyboard checkbox and SelectField operations, tab progression, associated errors, focus ring and computed font/color PASS. Screenshot artifacts/anthropic-migration-0063/K15c-activities-services.png viewed by executor through SSH image data: readable headings, independent checkbox fieldset, restrained borders, labelled terms and clearly visible focus; no clipping/overlap in captured desktop area. Reference profileForm composition uses the same restrained cards and spacing; service conditions remain explicit per-form actions required by current behavior.

K15b content CSS/classes and story title/exports retained. UI edits only in five authorized source files; hooks/API/contracts/content/page sources not changed by this executor. City/publication parallel owners may legitimately modify their own scope. Parent/status untouched.

Limitations: native unload not tested or claimed; screenshots do not capture all services simultaneously. No real backend/DB writes or live integration exercised. K15c completes only activities/services; city/publication belong to separate work and K15 overall is not declared done.

Exact additional command: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check' → PASS.

Exact final source/whitespace verification: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh' with stdin node --input-type=module:
```js
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const report='memory/verification/0063-K15c-activities-services.md';
const manifest=JSON.parse(await readFile('.cache/plan0063/B04-source-sha256.json','utf8'));
for(const [path,sha] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);
const text=await readFile(report,'utf8');assert.ok(text.endsWith('\n'));assert.ok(!/[^\S\r\n]+$/m.test(text));
await appendFile(report,'\nFinal validation: B04 frozen source manifest '+Object.keys(manifest.files).length+'/'+Object.keys(manifest.files).length+' unchanged; report final newline and trailing whitespace PASS.\n');
console.log('Frozen manifest '+Object.keys(manifest.files).length+'/'+Object.keys(manifest.files).length+' unchanged; report whitespace PASS');

```

Final validation: B04 frozen source manifest 508/508 unchanged; report final newline and trailing whitespace PASS.
