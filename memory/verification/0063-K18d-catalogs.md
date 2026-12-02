# K18d — Equipment and activity catalogs

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.

Status: source implementation in progress; shared checks/build/browser pending.

## Readonly baseline SHA256

Accounts are concurrently owned by K18a; their baseline is recorded for attribution, not asserted unchanged across B07.

```text
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
90b9d35a8168c8c0a7cf337d333d915c05177c1d8cc780da03d682dbada5e697  apps/web/src/features/admin-accounts/api/admin-accounts.ts
dd6ad675fed2c2771c6b0fd95d6a82406f6d16676822fdab64e4a3afaa553d4f  apps/web/src/features/admin-accounts/index.ts
b8ac2ea42d1618e9eaea9bc637ad81f45804dd330ded7979aaa908fac3823721  apps/web/src/features/admin-accounts/model/use-admin-accounts.ts
4bf20ddc4bfc11e37ebb6df0b77de71063b8596b47058ca6ab98ce0860521fbe  apps/web/src/features/admin-accounts/ui/AdminAccountForms.stories.js
3d7fe423739e9ffb6ac47a5b17149297c8be79e5251c896ec171be01d7edda89  apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx
714d113f4fd27032aa72a5b40d7657dc9e5b4e094560f052c5939eb1e56ce847  apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx
7a34aead71a3c3d545b6f4c6568794668314701e451ca97c53a96ca22e95ddac  apps/web/src/features/admin-activities/api/activities.ts
b840bb3e59aeec25ee7f57a549cfd494ca393fc3af0d8ca5d51097e7ca84058c  apps/web/src/features/admin-activities/index.ts
5eb49e7a11e1d5c3ad8c754f6b9792762f38a10ee3e30aab1a54f97c6c161bd4  apps/web/src/features/admin-activities/model/use-activities.ts
f49921b8249df6ca591f06dd089e7246d30467e741f099b08a267da23ceb673f  apps/web/src/features/admin-equipment/api/equipment.ts
d226f0fe5161e9c019b4f8f7dc52894a9ea9fc495892ef44b553fa50ab75f36a  apps/web/src/features/admin-equipment/index.ts
4892fb966837af31924d2b51c04a767cfe5b7031a9c51ae71a62cb266722b37a  apps/web/src/features/admin-equipment/model/use-equipment.ts
4d9148e09fbb3852fc81cd37add7db381cd18c52dac8dbcbd94199a0ad622f7c  apps/web/src/features/admin-services/api/services.ts
9e034d8bf2e1db4cf1625342a6aa1eac57a311644c3e012692003923b45793a2  apps/web/src/features/admin-services/index.ts
56f88184abd9ed3c596b75fc7b55ef95e0f7f4d69f6af6218879851f745eaff9  apps/web/src/features/admin-services/model/use-services.ts
5649e0d966c9e71c95d0a924c26189e9c87bb690f66a2c804675f43b24e1892e  apps/web/src/features/admin-services/ui/ServiceActivitiesEditor.tsx
525be550de460f3aafab373d84d3c48bec871dec7d064406f0aca6ba9187de14  apps/web/src/features/admin-services/ui/ServiceCatalog.module.css
88c5230d2d5c84c1eb0fae5d08391a6d2fa29dada43d9c4c1fb001454e6ef901  apps/web/src/features/admin-services/ui/ServiceForm.stories.js
dbe3dc90dde18a9527315437479c3b07000dfe90ac0caf4ff1ced4d026b51c16  apps/web/src/features/admin-services/ui/ServiceForm.tsx
81b8b84fbc220878ba8e82c6e8a8a36afab74f153409658eed4dac4893b2483d  apps/web/src/features/admin-services/ui/ServicesList.tsx
c2c7388853206fbf11d005fb5dab0819d60141373f1427414f8a8970ab438fd2  apps/web/src/pages/admin-accounts/index.ts
132b54a04c66dab853a970d731ad9ad3b062988d23212ee16fcdb13bf132339a  apps/web/src/pages/admin-accounts/ui/AdminAccountFilters.tsx
1df0b1839f9953bfddd8a6ce888951d850d1959972de4570ed08b28f7cc061f4  apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.module.css
e64833c53583a02fd900240ed18bc8536318c24e5ee7e285869dd98c2a82c0ab  apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx
ce3db385a423a60366ad12fc686f7e5390973a3cf296408fbbc42f9e63912c5d  apps/web/src/pages/admin-accounts/ui/DiscardAccountDraft.tsx
3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b  packages/contracts/src/activities.ts
ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f  packages/contracts/src/equipment.ts
bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e  packages/contracts/src/services.ts
```

## Source ready

Eight authorized production files migrated. Form schema/IDs/noValidate, actorId/session key and guards, rename lifecycle, full server-order items and visibility payloads preserved. Hooks/API/contracts/router/services match recorded baseline. Accounts remain separately owned by K18a; this agent did not change them. No stories or tests added.

Docker formatter: make -C prog sh, stdin pnpm exec prettier --write with the eight source paths. Scoped git -C prog diff --check PASS. Source review PASS. Check/build/browser NOT RUN, awaiting shared B07 gate and browser GO.

```text
086eefa8fc600ec95bb25c94e1f24c2285475b569cf243f3412f06df8bc3d6df  apps/web/src/features/admin-activities/ui/ActivitiesList.tsx
93d2ab5532a2559d0fda68be9fb4ea4b15559aaf5de2b936dc378a5df9aa716e  apps/web/src/features/admin-activities/ui/ActivityCatalog.module.css
8381dff39845514944ef748a885463c408eac9ef65ab46c4e4110ffd38878046  apps/web/src/features/admin-activities/ui/ActivityForm.tsx
93d2ab5532a2559d0fda68be9fb4ea4b15559aaf5de2b936dc378a5df9aa716e  apps/web/src/features/admin-equipment/ui/EquipmentCatalog.module.css
571c3d36827029461112fc9b3d244682902c32a228dcb3cbe4b884fcdc92c336  apps/web/src/features/admin-equipment/ui/EquipmentForm.tsx
0e59174505c52d7dade7f987b896a42a6a518b97c6fe060180d0f58a364f6bb2  apps/web/src/features/admin-equipment/ui/EquipmentList.tsx
efdbb5cefe24065071ca8bb1b6e7eea33da9f128714d28c5af404b715ca43329  apps/web/src/pages/admin-activities/ui/AdminActivitiesPage.tsx
5cefa135706d1d2c3570a02e691109f82c64f99c7419ff90dd3eb0b442977189  apps/web/src/pages/admin-equipment/ui/AdminEquipmentPage.tsx
```

## B07 shared gate

Root reports check2/web/Storybook PASS; frozen manifest547 digest055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158.

## Browser inline script v1

Executed through direct SSH, `cd -- /home/vladimir/Documents/TakeRoom`, `make -C prog sh` stdin `node --input-type=module`. No harness file.

```javascript
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report='memory/verification/0063-K18d-catalogs.md';
const prior=await readFile(report,'utf8');
const passed=new Set([...prior.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const results=[], failures=[], routeErrors=[], jsErrors=[], assetErrors=[], contexts=[], releases=[], shots=[];
let browser;
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const longName='Длинное название '+ '𐐀'.repeat(90);
const configs=[
 {key:'equipment',title:'Оборудование',prefix:'Equipment',story:'TakeRoom/Catalogs/Equipment'},
 {key:'activities',title:'Профессиональные деятельности',prefix:'Activity',story:'TakeRoom/Catalogs/Activity'}
].map(x=>({...x,
 response:C['Admin'+x.prefix+'Response'],list:C['Admin'+x.prefix+'ListResponse'],
 create:C['Create'+x.prefix+'Request'],rename:C['Rename'+x.prefix+'Request'],visibility:C['Set'+x.prefix+'VisibilityRequest'],
 items:[{id:uid(1),name:'Видимая запись',visible:true},{id:uid(2),name:longName,visible:false}]}));
const error=C.ApiError.parse({error:{code:'MOCK_FAILURE',message:'Проверочная ошибка сохранения'}});
const session=role=>C.AccountResponse.parse({id:uid(99),email:'catalogs@example.test',type:role,status:'active'});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
async function serve(directory,fallback){
 const root=resolve(directory);
 const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!path.startsWith(root+'/'))return res.writeHead(403).end();
  try{res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}
  catch{if(fallback&&!extname(pathname))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const app=await serve('apps/web/dist',true), sb=await serve('apps/web/dist/storybook',false);
async function verifyManifest(){
 const manifest=JSON.parse(await readFile('.cache/plan0063/B07-source-sha256.json','utf8'));
 assert.equal(manifest.digest,'055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158');
 for(const [path,hash]of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
 assert.equal(Object.keys(manifest.files).length,547);
}
async function wait(fn){for(let i=0;i<200;i++){if(await fn())return;await new Promise(r=>setTimeout(r,20));}assert.fail('observable condition not reached');}
async function check(name,fn){
 if(passed.has(name)){console.log('SKIP previously PASS '+name);return;}
 const oldFailures=[...prior.matchAll(/^- FAIL: (.+?) \|/gm)].filter(x=>x[1]===name).length;
 if(oldFailures>=3){failures.push({name,error:'blocked: 3 prior failures'});return;}
 try{await fn();results.push(name);console.log('PASS '+name);}
 catch(e){failures.push({name,error:String(e.stack??e),attempt:oldFailures+1});console.log('FAIL '+name+' '+e.message);}
}
async function respond(route,data,status=200){await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});}
async function makePage(cfg,mode={},origin=app.origin){
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(6000);
 page.on('pageerror',e=>jsErrors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assetErrors.push(r.status()+' '+r.url());});
 const state={items:structuredClone(cfg.items),writes:[],gets:0,role:'admin',...mode};
 const endpoint='/api/v1/admin/catalogs/'+cfg.key;
 await context.route('**/*',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   if(url.origin!==origin)throw new Error('Unexpected external '+req.url());
   if(!path.startsWith('/api/')){await route.continue();return;}
   if(path==='/api/v1/auth/sessions/current'&&method==='GET'){
    await respond(route,state.role==='guest'?error:session(state.role),state.role==='guest'?401:200);return;
   }
   if(path===endpoint&&method==='GET'){
    assert.equal(url.search,'');state.gets++;
    if(state.holdGet)await new Promise(done=>{state.releaseGet=done;releases.push(done);});
    if(state.failGet){await respond(route,error,503);return;}
    await respond(route,cfg.list.parse({items:state.items}));return;
   }
   if(state.role!=='admin')throw new Error('Nonadmin mutation');
   let kind,id,body;
   if(path===endpoint&&method==='POST'){kind='create';body=cfg.create.parse(req.postDataJSON());}
   else{
    const match=path.match(new RegExp('^'+endpoint+'/([^/]+)/(name|visibility)$'));
    if(!match)throw new Error('Unexpected API '+method+' '+path);
    id=match[1];kind=match[2]==='name'?'rename':'visibility';
    assert.equal(method,kind==='rename'?'PATCH':'PUT');
    body=(kind==='rename'?cfg.rename:cfg.visibility).parse(req.postDataJSON());
   }
   assert.deepEqual(req.postDataJSON(),body);
   state.writes.push({method,path,body,kind,id});
   if(state.holdSave)await new Promise(done=>{state.releaseSave=done;releases.push(done);});
   if(state.failSave){await respond(route,error,503);return;}
   let entry;
   if(kind==='create'){entry=cfg.response.parse({id:uid(100+state.writes.length),name:body.name,visible:true});state.items.push(entry);}
   else{const i=state.items.findIndex(x=>x.id===id);assert.ok(i>=0);entry=cfg.response.parse({...state.items[i],...body});state.items[i]=entry;}
   await respond(route,entry);
  }catch(e){routeErrors.push(String(e.stack??e));await route.abort().catch(()=>{});}
 });
 return {page,state,context};
}
const createForm=p=>p.getByRole('form',{name:'Создание записи',exact:true});
const renameForm=p=>p.getByRole('form',{name:'Переименование записи',exact:true});
const field=form=>form.getByRole('textbox',{name:'Название'});
const submit=form=>form.getByRole('button',{name:/^(Создать|Сохранить название)$/});
async function open(cfg,mode={}){const x=await makePage(cfg,mode);await x.page.goto(app.origin+'/admin/catalogs/'+cfg.key);return x;}
async function ready(p,cfg){await p.getByRole('heading',{name:cfg.title,exact:true,level:1}).waitFor();await createForm(p).waitFor();}
async function rows(p,cfg,n){await wait(async()=>await p.getByRole('list',{name:cfg.title,exact:true}).locator('li').count()===n);}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function viewportChecks(p){for(const size of [{width:1440,height:1000},{width:390,height:844}]){await p.setViewportSize(size);await overflow(p);}}
async function success(p){await p.getByRole('status').filter({hasText:'Изменения сохранены'}).waitFor();}
try{
 await check('preflight fixtures schemas stories and frozen manifest',async()=>{
  await verifyManifest();
  for(const role of ['admin','owner','practitioner'])session(role);
  const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
  for(const cfg of configs){
   cfg.list.parse({items:cfg.items});cfg.list.parse({items:[]});
   cfg.create.parse({name:'  Создано  '});cfg.rename.parse({name:'Переименовано'});cfg.visibility.parse({visible:false});cfg.visibility.parse({visible:true});
   for(const name of ['', '   ', '𐐀'.repeat(121),'a\u0001b','\uD800'])assert.equal(cfg.create.safeParse({name}).success,false);
   assert.equal(cfg.create.parse({name:'𐐀'.repeat(120)}).name.length,240);
   for(const variant of ['create','pending','rename-hidden','failed-save','list']){
    assert.ok(Object.values(index.entries).some(e=>e.title===cfg.story&&e.id.endsWith('--'+variant)));
   }
  }
 });
 browser=await chromium.launch({headless:true});
 for(const cfg of configs){
  await check(cfg.key+' GET pending empty mixed error retry responsive',async()=>{
   const {page,state,context}=await open(cfg,{holdGet:true,items:[]});await ready(page,cfg);
   await page.getByRole('status').filter({hasText:'Загрузка справочника'}).waitFor();await viewportChecks(page);
   state.holdGet=false;state.releaseGet();
   await page.getByRole('heading',{name:'В справочнике пока нет записей'}).waitFor();await viewportChecks(page);
   state.items=structuredClone(cfg.items);state.failGet=true;
   await page.reload();await page.getByRole('alert').filter({hasText:'Не удалось загрузить справочник'}).waitFor();await viewportChecks(page);
   state.failGet=false;await page.getByRole('button',{name:'Повторить',exact:true}).click();
   await rows(page,cfg,2);
   assert.deepEqual(await page.getByRole('list',{name:cfg.title,exact:true}).locator('li p').allTextContents(),cfg.items.map(x=>x.name));
   assert.equal(await page.getByText('Скрыто',{exact:true}).count(),1);
   await viewportChecks(page);assert.equal(state.writes.length,0);assert.equal(state.gets,3);await context.close();
  });
  await check(cfg.key+' validation Unicode boundaries and keyboard creation',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   const form=createForm(page),input=field(form);
   assert.equal(await input.getAttribute('maxlength'),null);
   for(const invalid of ['', '   ','𐐀'.repeat(121),'a\u0001b']){
    await input.fill(invalid);await submit(form).click();
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    const described=await input.getAttribute('aria-describedby');assert.ok(described?.endsWith('-error'));
    await form.getByRole('alert').waitFor();assert.equal(state.writes.length,0);
   }
   const valid='𐐀'.repeat(120);
   await input.fill('  '+valid+'  ');await input.focus();
   assert.equal(await input.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Tab');assert.equal(await submit(form).evaluate(e=>e===document.activeElement),true);
   assert.equal(await submit(form).evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Enter');await success(page);await rows(page,cfg,3);
   assert.equal(state.writes.length,1);assert.deepEqual(state.writes[0].body,{name:valid});
   assert.equal(state.writes[0].method,'POST');assert.equal(state.gets,2);
   assert.equal(await input.inputValue(),'');await viewportChecks(page);await context.close();
  });
  await check(cfg.key+' rename visible hidden switch cancel and exact payloads',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Переименовать '+cfg.items[0].name,exact:true}).click();
   assert.equal(await field(renameForm(page)).inputValue(),cfg.items[0].name);
   await field(renameForm(page)).fill('Черновик');
   await page.getByRole('button',{name:'Переименовать '+cfg.items[1].name,exact:true}).click();
   assert.equal(await field(renameForm(page)).inputValue(),cfg.items[1].name);
   await renameForm(page).getByRole('button',{name:'Отмена',exact:true}).click();
   assert.equal(await renameForm(page).count(),0);assert.equal(state.writes.length,0);
   for(const [i,name]of [[0,'Новое видимое'],[1,'Новое скрытое']]){
    await page.getByRole('button',{name:'Переименовать '+cfg.items[i].name,exact:true}).click();
    await field(renameForm(page)).fill(' '+name+' ');
    await submit(renameForm(page)).click();await wait(async()=>await renameForm(page).count()===0);
    await page.getByRole('button',{name:'Переименовать '+name,exact:true}).waitFor();
    assert.deepEqual(state.writes.at(-1),{method:'PATCH',path:'/api/v1/admin/catalogs/'+cfg.key+'/'+uid(i+1)+'/name',body:{name},kind:'rename',id:uid(i+1)});
    assert.equal(state.items[i].visible,cfg.items[i].visible);
   }
   assert.equal(state.gets,3);await viewportChecks(page);await context.close();
  });
  await check(cfg.key+' hide restore exact id boolean and invalidation',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Скрыть '+cfg.items[0].name,exact:true}).click();
   await page.getByRole('button',{name:'Восстановить '+cfg.items[0].name,exact:true}).waitFor();
   assert.deepEqual(state.writes[0].body,{visible:false});assert.equal(state.writes[0].id,uid(1));
   await page.getByRole('button',{name:'Восстановить '+cfg.items[0].name,exact:true}).click();
   await page.getByRole('button',{name:'Скрыть '+cfg.items[0].name,exact:true}).waitFor();
   assert.deepEqual(state.writes[1].body,{visible:true});assert.equal(state.writes[1].id,uid(1));
   assert.ok(state.writes.every(x=>x.method==='PUT'&&x.path.endsWith('/visibility')));
   assert.deepEqual(state.items,cfg.items);assert.equal(state.gets,3);await context.close();
  });
  await check(cfg.key+' failed create retry keeps draft and clears on success',async()=>{
   const {page,state,context}=await open(cfg,{failSave:true});await ready(page,cfg);
   const form=createForm(page);await field(form).fill('  Черновик создания  ');await submit(form).click();
   await page.getByRole('alert').filter({hasText:error.error.message}).waitFor();
   assert.equal(await field(form).inputValue(),'  Черновик создания  ');assert.equal(state.gets,1);assert.equal(state.writes.length,1);
   await viewportChecks(page);state.failSave=false;
   await submit(form).click();await success(page);await rows(page,cfg,3);
   assert.equal(await field(form).inputValue(),'');assert.deepEqual(state.writes.map(x=>x.body),[{name:'Черновик создания'},{name:'Черновик создания'}]);await context.close();
  });
  await check(cfg.key+' failed rename delayed retry blocks duplicate actions',async()=>{
   const {page,state,context}=await open(cfg,{failSave:true});await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Переименовать '+cfg.items[1].name,exact:true}).click();
   const form=renameForm(page),input=field(form);await input.fill(' Сохранённый черновик ');await submit(form).click();
   await page.getByRole('alert').filter({hasText:error.error.message}).waitFor();
   assert.equal(await input.inputValue(),' Сохранённый черновик ');assert.equal(state.writes.length,1);
   state.failSave=false;state.holdSave=true;await input.press('Enter');await wait(()=>state.writes.length===2);
   assert.equal(await input.isDisabled(),true);assert.equal(await form.getByRole('button',{name:'Отмена'}).isDisabled(),true);
   assert.equal(await createForm(page).locator('input:enabled,button:enabled').count(),0);
   assert.equal(await page.getByRole('list',{name:cfg.title,exact:true}).locator('button:enabled').count(),0);
   await form.dispatchEvent('submit');await page.keyboard.press('Enter');
   assert.equal(state.writes.length,2);
   state.holdSave=false;state.releaseSave();await wait(async()=>await renameForm(page).count()===0);
   await page.getByRole('button',{name:'Переименовать Сохранённый черновик',exact:true}).waitFor();
   assert.equal(state.writes.length,2);assert.equal(state.gets,2);assert.equal(state.items[1].visible,false);await context.close();
  });
  await check(cfg.key+' guest owner practitioner denied without catalog requests',async()=>{
   for(const role of ['guest','owner','practitioner']){
    const {page,state,context}=await open(cfg,{role});
    if(role==='guest')await page.waitForURL(/\/login/);
    else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
    assert.equal(state.gets,0);assert.equal(state.writes.length,0);await viewportChecks(page);await context.close();
   }
  });
  await check(cfg.key+' existing story compatibility ten views',async()=>{
   const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
   for(const variant of ['create','pending','rename-hidden','failed-save','list']){
    const story=Object.values(index.entries).find(e=>e.title===cfg.story&&e.id.endsWith('--'+variant));
    for(const width of [1440,390]){
     const {page,context}=await makePage(cfg,{},sb.origin);await page.setViewportSize({width,height:width===390?844:1000});
     await page.goto(sb.origin+'/iframe.html?id='+story.id+'&viewMode=story');
     const root=page.locator('#storybook-root');await root.locator('form').waitFor();
     await overflow(page);assert.equal(await root.locator('.tt-input,.tt-button').count(),0);
     const form=root.getByRole('form',{name:variant==='rename-hidden'?'Переименование записи':'Создание записи',exact:true});
     if(variant==='pending'){assert.equal(await form.locator('input:enabled,button:enabled').count(),0);}
     if(variant==='rename-hidden')assert.equal(await field(form).inputValue(),'Пример записи');
     if(variant==='failed-save'){await field(form).fill('Черновик story');await submit(form).click();assert.equal(await field(form).inputValue(),'Черновик story');}
     if(variant==='list')assert.equal(await root.locator('li').count(),2);
     await context.close();
    }
   }
  });
 }
 await check('composite screenshots both routes desktop mobile',async()=>{
  for(const cfg of configs){
   const {page,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   for(const size of [{width:1440,height:1000},{width:390,height:844}]){
    await page.setViewportSize(size);await overflow(page);
    shots.push({label:cfg.title+' '+size.width+'×'+size.height,data:(await page.screenshot({fullPage:true})).toString('base64')});
   }
   await context.close();
  }
  const context=await browser.newContext({viewport:{width:1460,height:1000}});contexts.push(context);
  const page=await context.newPage();
  await page.setContent('<html><body style="margin:0;background:#eee;font:20px Arial"><div style="display:grid;grid-template-columns:1040px 400px;gap:10px">'+shots.map(s=>'<section><h2 style="font-size:20px;padding:8px">'+s.label+'</h2><img style="width:100%;display:block" src="data:image/png;base64,'+s.data+'"></section>').join('')+'</div></body></html>');
  await page.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
  await page.screenshot({path:'.cache/plan0063/K18d-catalogs.png',fullPage:true});await context.close();
 });
 await check('final no unexpected requests JS assets and unchanged 547 source files',async()=>{
  assert.deepEqual(routeErrors,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(assetErrors,[]);await verifyManifest();
 });
}finally{
 for(const release of releases)release();
 for(const context of contexts)await context.close().catch(()=>{});
 if(browser)await browser.close();
 await Promise.all([app,sb].map(x=>new Promise(done=>x.server.close(done))));
 const text='\n## Browser run '+new Date().toISOString()+'\n\n'+results.map(x=>'- PASS: '+x+'\n').join('')+failures.map(x=>'- FAIL: '+x.name+' | attempt '+x.attempt+' | '+x.error.replaceAll('\n',' / ')+'\n').join('')+'\nRoute errors: '+JSON.stringify(routeErrors)+'\n\nJS errors: '+JSON.stringify(jsErrors)+'\n\nAsset errors: '+JSON.stringify(assetErrors)+'\n';
 await appendFile(report,text);
 console.log(JSON.stringify({passed:results.length,failed:failures.length,routeErrors,jsErrors,assetErrors}));
}
if(failures.length)process.exitCode=1;
```

## Browser infrastructure attempt 1

Preflight schema/stories/frozen manifest PASS. Static server crashed ERR_HTTP_HEADERS_SENT: headers were set before await readFile on an SPA path. No product case completed and no product changes. Infrastructure failure counter 1. Fixed inline server to read file before setting headers. Processes terminated with Docker container; no persistent server. Initial orchestration expression had a quoting SyntaxError before executing any tool; not a browser run.

## Browser inline script v2

```javascript
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report='memory/verification/0063-K18d-catalogs.md';
const prior=await readFile(report,'utf8');
const passed=new Set([...prior.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
const results=[], failures=[], routeErrors=[], jsErrors=[], assetErrors=[], contexts=[], releases=[], shots=[];
let browser;
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const longName='Длинное название '+ '𐐀'.repeat(90);
const configs=[
 {key:'equipment',title:'Оборудование',prefix:'Equipment',story:'TakeRoom/Catalogs/Equipment'},
 {key:'activities',title:'Профессиональные деятельности',prefix:'Activity',story:'TakeRoom/Catalogs/Activity'}
].map(x=>({...x,
 response:C['Admin'+x.prefix+'Response'],list:C['Admin'+x.prefix+'ListResponse'],
 create:C['Create'+x.prefix+'Request'],rename:C['Rename'+x.prefix+'Request'],visibility:C['Set'+x.prefix+'VisibilityRequest'],
 items:[{id:uid(1),name:'Видимая запись',visible:true},{id:uid(2),name:longName,visible:false}]}));
const error=C.ApiError.parse({error:{code:'MOCK_FAILURE',message:'Проверочная ошибка сохранения'}});
const session=role=>C.AccountResponse.parse({id:uid(99),email:'catalogs@example.test',type:role,status:'active'});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
async function serve(directory,fallback){
 const root=resolve(directory);
 const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!path.startsWith(root+'/'))return res.writeHead(403).end();
  try{const body=await readFile(path);res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(body);}
  catch{if(fallback&&!extname(pathname))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const app=await serve('apps/web/dist',true), sb=await serve('apps/web/dist/storybook',false);
async function verifyManifest(){
 const manifest=JSON.parse(await readFile('.cache/plan0063/B07-source-sha256.json','utf8'));
 assert.equal(manifest.digest,'055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158');
 for(const [path,hash]of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
 assert.equal(Object.keys(manifest.files).length,547);
}
async function wait(fn){for(let i=0;i<200;i++){if(await fn())return;await new Promise(r=>setTimeout(r,20));}assert.fail('observable condition not reached');}
async function check(name,fn){
 if(passed.has(name)){console.log('SKIP previously PASS '+name);return;}
 const oldFailures=[...prior.matchAll(/^- FAIL: (.+?) \|/gm)].filter(x=>x[1]===name).length;
 if(oldFailures>=3){failures.push({name,error:'blocked: 3 prior failures'});return;}
 try{await fn();results.push(name);console.log('PASS '+name);}
 catch(e){failures.push({name,error:String(e.stack??e),attempt:oldFailures+1});console.log('FAIL '+name+' '+e.message);}
}
async function respond(route,data,status=200){await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});}
async function makePage(cfg,mode={},origin=app.origin){
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(6000);
 page.on('pageerror',e=>jsErrors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assetErrors.push(r.status()+' '+r.url());});
 const state={items:structuredClone(cfg.items),writes:[],gets:0,role:'admin',...mode};
 const endpoint='/api/v1/admin/catalogs/'+cfg.key;
 await context.route('**/*',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   if(url.origin!==origin)throw new Error('Unexpected external '+req.url());
   if(!path.startsWith('/api/')){await route.continue();return;}
   if(path==='/api/v1/auth/sessions/current'&&method==='GET'){
    await respond(route,state.role==='guest'?error:session(state.role),state.role==='guest'?401:200);return;
   }
   if(path===endpoint&&method==='GET'){
    assert.equal(url.search,'');state.gets++;
    if(state.holdGet)await new Promise(done=>{state.releaseGet=done;releases.push(done);});
    if(state.failGet){await respond(route,error,503);return;}
    await respond(route,cfg.list.parse({items:state.items}));return;
   }
   if(state.role!=='admin')throw new Error('Nonadmin mutation');
   let kind,id,body;
   if(path===endpoint&&method==='POST'){kind='create';body=cfg.create.parse(req.postDataJSON());}
   else{
    const match=path.match(new RegExp('^'+endpoint+'/([^/]+)/(name|visibility)$'));
    if(!match)throw new Error('Unexpected API '+method+' '+path);
    id=match[1];kind=match[2]==='name'?'rename':'visibility';
    assert.equal(method,kind==='rename'?'PATCH':'PUT');
    body=(kind==='rename'?cfg.rename:cfg.visibility).parse(req.postDataJSON());
   }
   assert.deepEqual(req.postDataJSON(),body);
   state.writes.push({method,path,body,kind,id});
   if(state.holdSave)await new Promise(done=>{state.releaseSave=done;releases.push(done);});
   if(state.failSave){await respond(route,error,503);return;}
   let entry;
   if(kind==='create'){entry=cfg.response.parse({id:uid(100+state.writes.length),name:body.name,visible:true});state.items.push(entry);}
   else{const i=state.items.findIndex(x=>x.id===id);assert.ok(i>=0);entry=cfg.response.parse({...state.items[i],...body});state.items[i]=entry;}
   await respond(route,entry);
  }catch(e){routeErrors.push(String(e.stack??e));await route.abort().catch(()=>{});}
 });
 return {page,state,context};
}
const createForm=p=>p.getByRole('form',{name:'Создание записи',exact:true});
const renameForm=p=>p.getByRole('form',{name:'Переименование записи',exact:true});
const field=form=>form.getByRole('textbox',{name:'Название'});
const submit=form=>form.getByRole('button',{name:/^(Создать|Сохранить название)$/});
async function open(cfg,mode={}){const x=await makePage(cfg,mode);await x.page.goto(app.origin+'/admin/catalogs/'+cfg.key);return x;}
async function ready(p,cfg){await p.getByRole('heading',{name:cfg.title,exact:true,level:1}).waitFor();await createForm(p).waitFor();}
async function rows(p,cfg,n){await wait(async()=>await p.getByRole('list',{name:cfg.title,exact:true}).locator('li').count()===n);}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function viewportChecks(p){for(const size of [{width:1440,height:1000},{width:390,height:844}]){await p.setViewportSize(size);await overflow(p);}}
async function success(p){await p.getByRole('status').filter({hasText:'Изменения сохранены'}).waitFor();}
try{
 await check('preflight fixtures schemas stories and frozen manifest',async()=>{
  await verifyManifest();
  for(const role of ['admin','owner','practitioner'])session(role);
  const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
  for(const cfg of configs){
   cfg.list.parse({items:cfg.items});cfg.list.parse({items:[]});
   cfg.create.parse({name:'  Создано  '});cfg.rename.parse({name:'Переименовано'});cfg.visibility.parse({visible:false});cfg.visibility.parse({visible:true});
   for(const name of ['', '   ', '𐐀'.repeat(121),'a\u0001b','\uD800'])assert.equal(cfg.create.safeParse({name}).success,false);
   assert.equal(cfg.create.parse({name:'𐐀'.repeat(120)}).name.length,240);
   for(const variant of ['create','pending','rename-hidden','failed-save','list']){
    assert.ok(Object.values(index.entries).some(e=>e.title===cfg.story&&e.id.endsWith('--'+variant)));
   }
  }
 });
 browser=await chromium.launch({headless:true});
 for(const cfg of configs){
  await check(cfg.key+' GET pending empty mixed error retry responsive',async()=>{
   const {page,state,context}=await open(cfg,{holdGet:true,items:[]});await ready(page,cfg);
   await page.getByRole('status').filter({hasText:'Загрузка справочника'}).waitFor();await viewportChecks(page);
   state.holdGet=false;state.releaseGet();
   await page.getByRole('heading',{name:'В справочнике пока нет записей'}).waitFor();await viewportChecks(page);
   state.items=structuredClone(cfg.items);state.failGet=true;
   await page.reload();await page.getByRole('alert').filter({hasText:'Не удалось загрузить справочник'}).waitFor();await viewportChecks(page);
   state.failGet=false;await page.getByRole('button',{name:'Повторить',exact:true}).click();
   await rows(page,cfg,2);
   assert.deepEqual(await page.getByRole('list',{name:cfg.title,exact:true}).locator('li p').allTextContents(),cfg.items.map(x=>x.name));
   assert.equal(await page.getByText('Скрыто',{exact:true}).count(),1);
   await viewportChecks(page);assert.equal(state.writes.length,0);assert.equal(state.gets,3);await context.close();
  });
  await check(cfg.key+' validation Unicode boundaries and keyboard creation',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   const form=createForm(page),input=field(form);
   assert.equal(await input.getAttribute('maxlength'),null);
   for(const invalid of ['', '   ','𐐀'.repeat(121),'a\u0001b']){
    await input.fill(invalid);await submit(form).click();
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    const described=await input.getAttribute('aria-describedby');assert.ok(described?.endsWith('-error'));
    await form.getByRole('alert').waitFor();assert.equal(state.writes.length,0);
   }
   const valid='𐐀'.repeat(120);
   await input.fill('  '+valid+'  ');await input.focus();
   assert.equal(await input.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Tab');assert.equal(await submit(form).evaluate(e=>e===document.activeElement),true);
   assert.equal(await submit(form).evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Enter');await success(page);await rows(page,cfg,3);
   assert.equal(state.writes.length,1);assert.deepEqual(state.writes[0].body,{name:valid});
   assert.equal(state.writes[0].method,'POST');assert.equal(state.gets,2);
   assert.equal(await input.inputValue(),'');await viewportChecks(page);await context.close();
  });
  await check(cfg.key+' rename visible hidden switch cancel and exact payloads',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Переименовать '+cfg.items[0].name,exact:true}).click();
   assert.equal(await field(renameForm(page)).inputValue(),cfg.items[0].name);
   await field(renameForm(page)).fill('Черновик');
   await page.getByRole('button',{name:'Переименовать '+cfg.items[1].name,exact:true}).click();
   assert.equal(await field(renameForm(page)).inputValue(),cfg.items[1].name);
   await renameForm(page).getByRole('button',{name:'Отмена',exact:true}).click();
   assert.equal(await renameForm(page).count(),0);assert.equal(state.writes.length,0);
   for(const [i,name]of [[0,'Новое видимое'],[1,'Новое скрытое']]){
    await page.getByRole('button',{name:'Переименовать '+cfg.items[i].name,exact:true}).click();
    await field(renameForm(page)).fill(' '+name+' ');
    await submit(renameForm(page)).click();await wait(async()=>await renameForm(page).count()===0);
    await page.getByRole('button',{name:'Переименовать '+name,exact:true}).waitFor();
    assert.deepEqual(state.writes.at(-1),{method:'PATCH',path:'/api/v1/admin/catalogs/'+cfg.key+'/'+uid(i+1)+'/name',body:{name},kind:'rename',id:uid(i+1)});
    assert.equal(state.items[i].visible,cfg.items[i].visible);
   }
   assert.equal(state.gets,3);await viewportChecks(page);await context.close();
  });
  await check(cfg.key+' hide restore exact id boolean and invalidation',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Скрыть '+cfg.items[0].name,exact:true}).click();
   await page.getByRole('button',{name:'Восстановить '+cfg.items[0].name,exact:true}).waitFor();
   assert.deepEqual(state.writes[0].body,{visible:false});assert.equal(state.writes[0].id,uid(1));
   await page.getByRole('button',{name:'Восстановить '+cfg.items[0].name,exact:true}).click();
   await page.getByRole('button',{name:'Скрыть '+cfg.items[0].name,exact:true}).waitFor();
   assert.deepEqual(state.writes[1].body,{visible:true});assert.equal(state.writes[1].id,uid(1));
   assert.ok(state.writes.every(x=>x.method==='PUT'&&x.path.endsWith('/visibility')));
   assert.deepEqual(state.items,cfg.items);assert.equal(state.gets,3);await context.close();
  });
  await check(cfg.key+' failed create retry keeps draft and clears on success',async()=>{
   const {page,state,context}=await open(cfg,{failSave:true});await ready(page,cfg);
   const form=createForm(page);await field(form).fill('  Черновик создания  ');await submit(form).click();
   await page.getByRole('alert').filter({hasText:error.error.message}).waitFor();
   assert.equal(await field(form).inputValue(),'  Черновик создания  ');assert.equal(state.gets,1);assert.equal(state.writes.length,1);
   await viewportChecks(page);state.failSave=false;
   await submit(form).click();await success(page);await rows(page,cfg,3);
   assert.equal(await field(form).inputValue(),'');assert.deepEqual(state.writes.map(x=>x.body),[{name:'Черновик создания'},{name:'Черновик создания'}]);await context.close();
  });
  await check(cfg.key+' failed rename delayed retry blocks duplicate actions',async()=>{
   const {page,state,context}=await open(cfg,{failSave:true});await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Переименовать '+cfg.items[1].name,exact:true}).click();
   const form=renameForm(page),input=field(form);await input.fill(' Сохранённый черновик ');await submit(form).click();
   await page.getByRole('alert').filter({hasText:error.error.message}).waitFor();
   assert.equal(await input.inputValue(),' Сохранённый черновик ');assert.equal(state.writes.length,1);
   state.failSave=false;state.holdSave=true;await input.press('Enter');await wait(()=>state.writes.length===2);
   assert.equal(await input.isDisabled(),true);assert.equal(await form.getByRole('button',{name:'Отмена'}).isDisabled(),true);
   assert.equal(await createForm(page).locator('input:enabled,button:enabled').count(),0);
   assert.equal(await page.getByRole('list',{name:cfg.title,exact:true}).locator('button:enabled').count(),0);
   await form.dispatchEvent('submit');await page.keyboard.press('Enter');
   assert.equal(state.writes.length,2);
   state.holdSave=false;state.releaseSave();await wait(async()=>await renameForm(page).count()===0);
   await page.getByRole('button',{name:'Переименовать Сохранённый черновик',exact:true}).waitFor();
   assert.equal(state.writes.length,2);assert.equal(state.gets,2);assert.equal(state.items[1].visible,false);await context.close();
  });
  await check(cfg.key+' guest owner practitioner denied without catalog requests',async()=>{
   for(const role of ['guest','owner','practitioner']){
    const {page,state,context}=await open(cfg,{role});
    if(role==='guest')await page.waitForURL(/\/login/);
    else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
    assert.equal(state.gets,0);assert.equal(state.writes.length,0);await viewportChecks(page);await context.close();
   }
  });
  await check(cfg.key+' existing story compatibility ten views',async()=>{
   const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
   for(const variant of ['create','pending','rename-hidden','failed-save','list']){
    const story=Object.values(index.entries).find(e=>e.title===cfg.story&&e.id.endsWith('--'+variant));
    for(const width of [1440,390]){
     const {page,context}=await makePage(cfg,{},sb.origin);await page.setViewportSize({width,height:width===390?844:1000});
     await page.goto(sb.origin+'/iframe.html?id='+story.id+'&viewMode=story');
     const root=page.locator('#storybook-root');await root.locator('form').waitFor();
     await overflow(page);assert.equal(await root.locator('.tt-input,.tt-button').count(),0);
     const form=root.getByRole('form',{name:variant==='rename-hidden'?'Переименование записи':'Создание записи',exact:true});
     if(variant==='pending'){assert.equal(await form.locator('input:enabled,button:enabled').count(),0);}
     if(variant==='rename-hidden')assert.equal(await field(form).inputValue(),'Пример записи');
     if(variant==='failed-save'){await field(form).fill('Черновик story');await submit(form).click();assert.equal(await field(form).inputValue(),'Черновик story');}
     if(variant==='list')assert.equal(await root.locator('li').count(),2);
     await context.close();
    }
   }
  });
 }
 await check('composite screenshots both routes desktop mobile',async()=>{
  for(const cfg of configs){
   const {page,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   for(const size of [{width:1440,height:1000},{width:390,height:844}]){
    await page.setViewportSize(size);await overflow(page);
    shots.push({label:cfg.title+' '+size.width+'×'+size.height,data:(await page.screenshot({fullPage:true})).toString('base64')});
   }
   await context.close();
  }
  const context=await browser.newContext({viewport:{width:1460,height:1000}});contexts.push(context);
  const page=await context.newPage();
  await page.setContent('<html><body style="margin:0;background:#eee;font:20px Arial"><div style="display:grid;grid-template-columns:1040px 400px;gap:10px">'+shots.map(s=>'<section><h2 style="font-size:20px;padding:8px">'+s.label+'</h2><img style="width:100%;display:block" src="data:image/png;base64,'+s.data+'"></section>').join('')+'</div></body></html>');
  await page.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
  await page.screenshot({path:'.cache/plan0063/K18d-catalogs.png',fullPage:true});await context.close();
 });
 await check('final no unexpected requests JS assets and unchanged 547 source files',async()=>{
  assert.deepEqual(routeErrors,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(assetErrors,[]);await verifyManifest();
 });
}finally{
 for(const release of releases)release();
 for(const context of contexts)await context.close().catch(()=>{});
 if(browser)await browser.close();
 await Promise.all([app,sb].map(x=>new Promise(done=>x.server.close(done))));
 const text='\n## Browser run '+new Date().toISOString()+'\n\n'+results.map(x=>'- PASS: '+x+'\n').join('')+failures.map(x=>'- FAIL: '+x.name+' | attempt '+x.attempt+' | '+x.error.replaceAll('\n',' / ')+'\n').join('')+'\nRoute errors: '+JSON.stringify(routeErrors)+'\n\nJS errors: '+JSON.stringify(jsErrors)+'\n\nAsset errors: '+JSON.stringify(assetErrors)+'\n';
 await appendFile(report,text);
 console.log(JSON.stringify({passed:results.length,failed:failures.length,routeErrors,jsErrors,assetErrors}));
}
if(failures.length)process.exitCode=1;
```

## Browser run 2026-11-05T10:05:56.354Z

- PASS: preflight fixtures schemas stories and frozen manifest
- PASS: equipment GET pending empty mixed error retry responsive
- PASS: equipment validation Unicode boundaries and keyboard creation
- PASS: equipment rename visible hidden switch cancel and exact payloads
- PASS: equipment hide restore exact id boolean and invalidation
- PASS: equipment failed create retry keeps draft and clears on success
- PASS: equipment failed rename delayed retry blocks duplicate actions
- PASS: equipment guest owner practitioner denied without catalog requests
- PASS: equipment existing story compatibility ten views
- PASS: activities GET pending empty mixed error retry responsive
- PASS: activities validation Unicode boundaries and keyboard creation
- PASS: activities rename visible hidden switch cancel and exact payloads
- PASS: activities hide restore exact id boolean and invalidation
- PASS: activities failed create retry keeps draft and clears on success
- PASS: activities guest owner practitioner denied without catalog requests
- PASS: activities existing story compatibility ten views
- PASS: composite screenshots both routes desktop mobile
- PASS: final no unexpected requests JS assets and unchanged 547 source files
- FAIL: activities failed rename delayed retry blocks duplicate actions | attempt 1 | AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: /  / false !== true /  /     at file:///workspace/[eval1]:204:11 /     at async check (file:///workspace/[eval1]:50:6) /     at async file:///workspace/[eval1]:197:3

Route errors: []

JS errors: []

Asset errors: []

## Targeted retry rationale

Activities delayed rename case failure1 observed request interception before React painted the pending disabled state; equipment equivalent passed. Wait for observable input disabled before checking the disabled subtree. No source correction. Already passed cases skipped; preflight and final integrity/errors rerun. Product case counter retained at 1 before retry.

## Browser inline script v3

```javascript
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';

const report='memory/verification/0063-K18d-catalogs.md';
const prior=await readFile(report,'utf8');
const passed=new Set([...prior.matchAll(/^- PASS: (.+)$/gm)].map(x=>x[1]));
passed.delete('preflight fixtures schemas stories and frozen manifest');
passed.delete('final no unexpected requests JS assets and unchanged 547 source files');
const results=[], failures=[], routeErrors=[], jsErrors=[], assetErrors=[], contexts=[], releases=[], shots=[];
let browser;
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const longName='Длинное название '+ '𐐀'.repeat(90);
const configs=[
 {key:'equipment',title:'Оборудование',prefix:'Equipment',story:'TakeRoom/Catalogs/Equipment'},
 {key:'activities',title:'Профессиональные деятельности',prefix:'Activity',story:'TakeRoom/Catalogs/Activity'}
].map(x=>({...x,
 response:C['Admin'+x.prefix+'Response'],list:C['Admin'+x.prefix+'ListResponse'],
 create:C['Create'+x.prefix+'Request'],rename:C['Rename'+x.prefix+'Request'],visibility:C['Set'+x.prefix+'VisibilityRequest'],
 items:[{id:uid(1),name:'Видимая запись',visible:true},{id:uid(2),name:longName,visible:false}]}));
const error=C.ApiError.parse({error:{code:'MOCK_FAILURE',message:'Проверочная ошибка сохранения'}});
const session=role=>C.AccountResponse.parse({id:uid(99),email:'catalogs@example.test',type:role,status:'active'});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
async function serve(directory,fallback){
 const root=resolve(directory);
 const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!path.startsWith(root+'/'))return res.writeHead(403).end();
  try{const body=await readFile(path);res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(body);}
  catch{if(fallback&&!extname(pathname))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const app=await serve('apps/web/dist',true), sb=await serve('apps/web/dist/storybook',false);
async function verifyManifest(){
 const manifest=JSON.parse(await readFile('.cache/plan0063/B07-source-sha256.json','utf8'));
 assert.equal(manifest.digest,'055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158');
 for(const [path,hash]of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
 assert.equal(Object.keys(manifest.files).length,547);
}
async function wait(fn){for(let i=0;i<200;i++){if(await fn())return;await new Promise(r=>setTimeout(r,20));}assert.fail('observable condition not reached');}
async function check(name,fn){
 if(passed.has(name)){console.log('SKIP previously PASS '+name);return;}
 const oldFailures=[...prior.matchAll(/^- FAIL: (.+?) \|/gm)].filter(x=>x[1]===name).length;
 if(oldFailures>=3){failures.push({name,error:'blocked: 3 prior failures'});return;}
 try{await fn();results.push(name);console.log('PASS '+name);}
 catch(e){failures.push({name,error:String(e.stack??e),attempt:oldFailures+1});console.log('FAIL '+name+' '+e.message);}
}
async function respond(route,data,status=200){await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});}
async function makePage(cfg,mode={},origin=app.origin){
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 contexts.push(context);
 const page=await context.newPage();page.setDefaultTimeout(6000);
 page.on('pageerror',e=>jsErrors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))assetErrors.push(r.status()+' '+r.url());});
 const state={items:structuredClone(cfg.items),writes:[],gets:0,role:'admin',...mode};
 const endpoint='/api/v1/admin/catalogs/'+cfg.key;
 await context.route('**/*',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   if(url.origin!==origin)throw new Error('Unexpected external '+req.url());
   if(!path.startsWith('/api/')){await route.continue();return;}
   if(path==='/api/v1/auth/sessions/current'&&method==='GET'){
    await respond(route,state.role==='guest'?error:session(state.role),state.role==='guest'?401:200);return;
   }
   if(path===endpoint&&method==='GET'){
    assert.equal(url.search,'');state.gets++;
    if(state.holdGet)await new Promise(done=>{state.releaseGet=done;releases.push(done);});
    if(state.failGet){await respond(route,error,503);return;}
    await respond(route,cfg.list.parse({items:state.items}));return;
   }
   if(state.role!=='admin')throw new Error('Nonadmin mutation');
   let kind,id,body;
   if(path===endpoint&&method==='POST'){kind='create';body=cfg.create.parse(req.postDataJSON());}
   else{
    const match=path.match(new RegExp('^'+endpoint+'/([^/]+)/(name|visibility)$'));
    if(!match)throw new Error('Unexpected API '+method+' '+path);
    id=match[1];kind=match[2]==='name'?'rename':'visibility';
    assert.equal(method,kind==='rename'?'PATCH':'PUT');
    body=(kind==='rename'?cfg.rename:cfg.visibility).parse(req.postDataJSON());
   }
   assert.deepEqual(req.postDataJSON(),body);
   state.writes.push({method,path,body,kind,id});
   if(state.holdSave)await new Promise(done=>{state.releaseSave=done;releases.push(done);});
   if(state.failSave){await respond(route,error,503);return;}
   let entry;
   if(kind==='create'){entry=cfg.response.parse({id:uid(100+state.writes.length),name:body.name,visible:true});state.items.push(entry);}
   else{const i=state.items.findIndex(x=>x.id===id);assert.ok(i>=0);entry=cfg.response.parse({...state.items[i],...body});state.items[i]=entry;}
   await respond(route,entry);
  }catch(e){routeErrors.push(String(e.stack??e));await route.abort().catch(()=>{});}
 });
 return {page,state,context};
}
const createForm=p=>p.getByRole('form',{name:'Создание записи',exact:true});
const renameForm=p=>p.getByRole('form',{name:'Переименование записи',exact:true});
const field=form=>form.getByRole('textbox',{name:'Название'});
const submit=form=>form.getByRole('button',{name:/^(Создать|Сохранить название)$/});
async function open(cfg,mode={}){const x=await makePage(cfg,mode);await x.page.goto(app.origin+'/admin/catalogs/'+cfg.key);return x;}
async function ready(p,cfg){await p.getByRole('heading',{name:cfg.title,exact:true,level:1}).waitFor();await createForm(p).waitFor();}
async function rows(p,cfg,n){await wait(async()=>await p.getByRole('list',{name:cfg.title,exact:true}).locator('li').count()===n);}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function viewportChecks(p){for(const size of [{width:1440,height:1000},{width:390,height:844}]){await p.setViewportSize(size);await overflow(p);}}
async function success(p){await p.getByRole('status').filter({hasText:'Изменения сохранены'}).waitFor();}
try{
 await check('preflight fixtures schemas stories and frozen manifest',async()=>{
  await verifyManifest();
  for(const role of ['admin','owner','practitioner'])session(role);
  const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
  for(const cfg of configs){
   cfg.list.parse({items:cfg.items});cfg.list.parse({items:[]});
   cfg.create.parse({name:'  Создано  '});cfg.rename.parse({name:'Переименовано'});cfg.visibility.parse({visible:false});cfg.visibility.parse({visible:true});
   for(const name of ['', '   ', '𐐀'.repeat(121),'a\u0001b','\uD800'])assert.equal(cfg.create.safeParse({name}).success,false);
   assert.equal(cfg.create.parse({name:'𐐀'.repeat(120)}).name.length,240);
   for(const variant of ['create','pending','rename-hidden','failed-save','list']){
    assert.ok(Object.values(index.entries).some(e=>e.title===cfg.story&&e.id.endsWith('--'+variant)));
   }
  }
 });
 browser=await chromium.launch({headless:true});
 for(const cfg of configs){
  await check(cfg.key+' GET pending empty mixed error retry responsive',async()=>{
   const {page,state,context}=await open(cfg,{holdGet:true,items:[]});await ready(page,cfg);
   await page.getByRole('status').filter({hasText:'Загрузка справочника'}).waitFor();await viewportChecks(page);
   state.holdGet=false;state.releaseGet();
   await page.getByRole('heading',{name:'В справочнике пока нет записей'}).waitFor();await viewportChecks(page);
   state.items=structuredClone(cfg.items);state.failGet=true;
   await page.reload();await page.getByRole('alert').filter({hasText:'Не удалось загрузить справочник'}).waitFor();await viewportChecks(page);
   state.failGet=false;await page.getByRole('button',{name:'Повторить',exact:true}).click();
   await rows(page,cfg,2);
   assert.deepEqual(await page.getByRole('list',{name:cfg.title,exact:true}).locator('li p').allTextContents(),cfg.items.map(x=>x.name));
   assert.equal(await page.getByText('Скрыто',{exact:true}).count(),1);
   await viewportChecks(page);assert.equal(state.writes.length,0);assert.equal(state.gets,3);await context.close();
  });
  await check(cfg.key+' validation Unicode boundaries and keyboard creation',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   const form=createForm(page),input=field(form);
   assert.equal(await input.getAttribute('maxlength'),null);
   for(const invalid of ['', '   ','𐐀'.repeat(121),'a\u0001b']){
    await input.fill(invalid);await submit(form).click();
    assert.equal(await input.getAttribute('aria-invalid'),'true');
    const described=await input.getAttribute('aria-describedby');assert.ok(described?.endsWith('-error'));
    await form.getByRole('alert').waitFor();assert.equal(state.writes.length,0);
   }
   const valid='𐐀'.repeat(120);
   await input.fill('  '+valid+'  ');await input.focus();
   assert.equal(await input.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Tab');assert.equal(await submit(form).evaluate(e=>e===document.activeElement),true);
   assert.equal(await submit(form).evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Enter');await success(page);await rows(page,cfg,3);
   assert.equal(state.writes.length,1);assert.deepEqual(state.writes[0].body,{name:valid});
   assert.equal(state.writes[0].method,'POST');assert.equal(state.gets,2);
   assert.equal(await input.inputValue(),'');await viewportChecks(page);await context.close();
  });
  await check(cfg.key+' rename visible hidden switch cancel and exact payloads',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Переименовать '+cfg.items[0].name,exact:true}).click();
   assert.equal(await field(renameForm(page)).inputValue(),cfg.items[0].name);
   await field(renameForm(page)).fill('Черновик');
   await page.getByRole('button',{name:'Переименовать '+cfg.items[1].name,exact:true}).click();
   assert.equal(await field(renameForm(page)).inputValue(),cfg.items[1].name);
   await renameForm(page).getByRole('button',{name:'Отмена',exact:true}).click();
   assert.equal(await renameForm(page).count(),0);assert.equal(state.writes.length,0);
   for(const [i,name]of [[0,'Новое видимое'],[1,'Новое скрытое']]){
    await page.getByRole('button',{name:'Переименовать '+cfg.items[i].name,exact:true}).click();
    await field(renameForm(page)).fill(' '+name+' ');
    await submit(renameForm(page)).click();await wait(async()=>await renameForm(page).count()===0);
    await page.getByRole('button',{name:'Переименовать '+name,exact:true}).waitFor();
    assert.deepEqual(state.writes.at(-1),{method:'PATCH',path:'/api/v1/admin/catalogs/'+cfg.key+'/'+uid(i+1)+'/name',body:{name},kind:'rename',id:uid(i+1)});
    assert.equal(state.items[i].visible,cfg.items[i].visible);
   }
   assert.equal(state.gets,3);await viewportChecks(page);await context.close();
  });
  await check(cfg.key+' hide restore exact id boolean and invalidation',async()=>{
   const {page,state,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Скрыть '+cfg.items[0].name,exact:true}).click();
   await page.getByRole('button',{name:'Восстановить '+cfg.items[0].name,exact:true}).waitFor();
   assert.deepEqual(state.writes[0].body,{visible:false});assert.equal(state.writes[0].id,uid(1));
   await page.getByRole('button',{name:'Восстановить '+cfg.items[0].name,exact:true}).click();
   await page.getByRole('button',{name:'Скрыть '+cfg.items[0].name,exact:true}).waitFor();
   assert.deepEqual(state.writes[1].body,{visible:true});assert.equal(state.writes[1].id,uid(1));
   assert.ok(state.writes.every(x=>x.method==='PUT'&&x.path.endsWith('/visibility')));
   assert.deepEqual(state.items,cfg.items);assert.equal(state.gets,3);await context.close();
  });
  await check(cfg.key+' failed create retry keeps draft and clears on success',async()=>{
   const {page,state,context}=await open(cfg,{failSave:true});await ready(page,cfg);
   const form=createForm(page);await field(form).fill('  Черновик создания  ');await submit(form).click();
   await page.getByRole('alert').filter({hasText:error.error.message}).waitFor();
   assert.equal(await field(form).inputValue(),'  Черновик создания  ');assert.equal(state.gets,1);assert.equal(state.writes.length,1);
   await viewportChecks(page);state.failSave=false;
   await submit(form).click();await success(page);await rows(page,cfg,3);
   assert.equal(await field(form).inputValue(),'');assert.deepEqual(state.writes.map(x=>x.body),[{name:'Черновик создания'},{name:'Черновик создания'}]);await context.close();
  });
  await check(cfg.key+' failed rename delayed retry blocks duplicate actions',async()=>{
   const {page,state,context}=await open(cfg,{failSave:true});await ready(page,cfg);await rows(page,cfg,2);
   await page.getByRole('button',{name:'Переименовать '+cfg.items[1].name,exact:true}).click();
   const form=renameForm(page),input=field(form);await input.fill(' Сохранённый черновик ');await submit(form).click();
   await page.getByRole('alert').filter({hasText:error.error.message}).waitFor();
   assert.equal(await input.inputValue(),' Сохранённый черновик ');assert.equal(state.writes.length,1);
   state.failSave=false;state.holdSave=true;await input.press('Enter');await wait(()=>state.writes.length===2);
   await wait(()=>input.isDisabled());assert.equal(await form.getByRole('button',{name:'Отмена'}).isDisabled(),true);
   assert.equal(await createForm(page).locator('input:enabled,button:enabled').count(),0);
   assert.equal(await page.getByRole('list',{name:cfg.title,exact:true}).locator('button:enabled').count(),0);
   await form.dispatchEvent('submit');await page.keyboard.press('Enter');
   assert.equal(state.writes.length,2);
   state.holdSave=false;state.releaseSave();await wait(async()=>await renameForm(page).count()===0);
   await page.getByRole('button',{name:'Переименовать Сохранённый черновик',exact:true}).waitFor();
   assert.equal(state.writes.length,2);assert.equal(state.gets,2);assert.equal(state.items[1].visible,false);await context.close();
  });
  await check(cfg.key+' guest owner practitioner denied without catalog requests',async()=>{
   for(const role of ['guest','owner','practitioner']){
    const {page,state,context}=await open(cfg,{role});
    if(role==='guest')await page.waitForURL(/\/login/);
    else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
    assert.equal(state.gets,0);assert.equal(state.writes.length,0);await viewportChecks(page);await context.close();
   }
  });
  await check(cfg.key+' existing story compatibility ten views',async()=>{
   const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
   for(const variant of ['create','pending','rename-hidden','failed-save','list']){
    const story=Object.values(index.entries).find(e=>e.title===cfg.story&&e.id.endsWith('--'+variant));
    for(const width of [1440,390]){
     const {page,context}=await makePage(cfg,{},sb.origin);await page.setViewportSize({width,height:width===390?844:1000});
     await page.goto(sb.origin+'/iframe.html?id='+story.id+'&viewMode=story');
     const root=page.locator('#storybook-root');await root.locator('form').waitFor();
     await overflow(page);assert.equal(await root.locator('.tt-input,.tt-button').count(),0);
     const form=root.getByRole('form',{name:variant==='rename-hidden'?'Переименование записи':'Создание записи',exact:true});
     if(variant==='pending'){assert.equal(await form.locator('input:enabled,button:enabled').count(),0);}
     if(variant==='rename-hidden')assert.equal(await field(form).inputValue(),'Пример записи');
     if(variant==='failed-save'){await field(form).fill('Черновик story');await submit(form).click();assert.equal(await field(form).inputValue(),'Черновик story');}
     if(variant==='list')assert.equal(await root.locator('li').count(),2);
     await context.close();
    }
   }
  });
 }
 await check('composite screenshots both routes desktop mobile',async()=>{
  for(const cfg of configs){
   const {page,context}=await open(cfg);await ready(page,cfg);await rows(page,cfg,2);
   for(const size of [{width:1440,height:1000},{width:390,height:844}]){
    await page.setViewportSize(size);await overflow(page);
    shots.push({label:cfg.title+' '+size.width+'×'+size.height,data:(await page.screenshot({fullPage:true})).toString('base64')});
   }
   await context.close();
  }
  const context=await browser.newContext({viewport:{width:1460,height:1000}});contexts.push(context);
  const page=await context.newPage();
  await page.setContent('<html><body style="margin:0;background:#eee;font:20px Arial"><div style="display:grid;grid-template-columns:1040px 400px;gap:10px">'+shots.map(s=>'<section><h2 style="font-size:20px;padding:8px">'+s.label+'</h2><img style="width:100%;display:block" src="data:image/png;base64,'+s.data+'"></section>').join('')+'</div></body></html>');
  await page.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
  await page.screenshot({path:'.cache/plan0063/K18d-catalogs.png',fullPage:true});await context.close();
 });
 await check('final no unexpected requests JS assets and unchanged 547 source files',async()=>{
  assert.deepEqual(routeErrors,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(assetErrors,[]);await verifyManifest();
 });
}finally{
 for(const release of releases)release();
 for(const context of contexts)await context.close().catch(()=>{});
 if(browser)await browser.close();
 await Promise.all([app,sb].map(x=>new Promise(done=>x.server.close(done))));
 const text='\n## Browser run '+new Date().toISOString()+'\n\n'+results.map(x=>'- PASS: '+x+'\n').join('')+failures.map(x=>'- FAIL: '+x.name+' | attempt '+x.attempt+' | '+x.error.replaceAll('\n',' / ')+'\n').join('')+'\nRoute errors: '+JSON.stringify(routeErrors)+'\n\nJS errors: '+JSON.stringify(jsErrors)+'\n\nAsset errors: '+JSON.stringify(assetErrors)+'\n';
 await appendFile(report,text);
 console.log(JSON.stringify({passed:results.length,failed:failures.length,routeErrors,jsErrors,assetErrors}));
}
if(failures.length)process.exitCode=1;
```

## Browser run 2026-11-05T10:06:38.381Z

- PASS: preflight fixtures schemas stories and frozen manifest
- PASS: activities failed rename delayed retry blocks duplicate actions
- PASS: final no unexpected requests JS assets and unchanged 547 source files

Route errors: []

JS errors: []

Asset errors: []

## Final acceptance

K18d complete on B07 frozen revision. All 19 unique browser groups PASS across completed run plus targeted retry; 20 existing Storybook views included. No product edits after SOURCE_READY. Root check2/web/Storybook PASS. Scoped diff --check PASS.

Run history: infrastructure attempt1 crashed before product cases (fixed server reads before headers); full acceptance attempt2 had18 PASS and one activities pending assertion failure; targeted attempt3 reran only that case plus preflight/final integrity,3 PASS. Activities delayed rename case:1 failure, corrected harness wait, next attempt PASS. All other product cases:0 failures. No limit exceeded or counter reset. Browser contexts and temporary HTTP servers closed.

Both routes at1440x1000 and390x844; pending/empty/error/retry, Unicode long strings, create trimmed payload and reset, visible/hidden rename, selection reinitialization, cancel, hide/restore exact ids/booleans, GET invalidation, create/rename error retention and retry, delayed duplicate suppression, disabled inputs/actions/cancel, guest/owner/practitioner denied with0 catalog calls, keyboard Tab/Enter/focus,20 compatibility story views: PASS. No fake pagination or controls. JS errors0, asset errors0, unexpected API0, live writes0. Composite screenshot visually inspected through SSH-streamed image (no VM filesystem copy): typography, visible/hidden badges, card actions, wrapping and mobile layout PASS.

Malformed Unicode rejected by actual CreateEquipmentRequest/CreateActivityRequest schema preflight; browser transport of isolated surrogate not claimed. Backend cascades/CAT-02 linked room/profile effects were not integration-tested: synthetic frontend data only. Services/link editor/new catalog story variants remain K18f; K18d does not close all K18. Account baseline before B07 changed only by separately assigned K18a; all current account source is covered by unchanged frozen B07 manifest, not claimed unchanged since initial read-only preparation.

Exact execution command (each version selected from last javascript block at time of run):

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && python3 - <<"PY" | make -C prog sh
from pathlib import Path
text=Path("prog/memory/verification/0063-K18d-catalogs.md").read_text()
script=text.split("```javascript\n")[-1].split("```\n",1)[0]
print("node --input-type=module <<" + chr(39) + "NODE" + chr(39) + "\n" + script + "\nNODE")
PY'
```

Readonly hooks/API/contracts/router/services baseline files verified: 18. Frozen source 547/547 unchanged.

Screenshot SHA256: `ce30a57d13d014d929d1c533e01d6fe6d3dd7a7ef0c0f82ca195fdc9cd0a347e  .cache/plan0063/K18d-catalogs.png`.
