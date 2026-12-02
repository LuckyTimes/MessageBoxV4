# K17b — association forms

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Date: 2026-11-05.
Status: source in progress; browser NOT RUN.

## Preserved sources before implementation

~~~text
eff796ab4b53699893158b2967bc6b8666007835b20c69a870f0f8f34bbde5b5  apps/web/src/features/associations/model/labels.ts
f86ab602a945716c40fc43447cf7348cde516155e826e44ebad951c301cf2110  apps/web/src/features/associations/model/use-associations.ts
b5d6f3ef831ebe6ab26a4af482964dde3891ab63da095f8894dd7995a3a19e49  apps/web/src/features/associations/api/associations.ts
7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914  packages/contracts/src/associations.ts
381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8  packages/contracts/src/errors.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
1bb98c951ecb1746a2a5e17e5b760b7974e1d61defd4487dfa5aa9b4f6983ed3  apps/web/src/features/associations/ui/AssociationList.tsx
0a0610dc938ba6b96b886960a98a4afbab20e283825f341da686b86a4d40c03b  apps/web/src/features/associations/ui/AssociationPagination.tsx
b46cbd6fdace5be0fd2f1600901dae7fb748cc32b1e70d344000317399c086e5  apps/web/src/features/associations/ui/AssociationDetail.tsx
ec851553d7568fd9bd500711dc785504fcc7fdec397bdc0cc78630446cb5be00  apps/web/src/features/associations/ui/AssociationDetailView.tsx
d225857a11d774949b4918379cc71ec4e1428cff04be9a07976978c900266f91  apps/web/src/features/associations/ui/AssociationHistory.tsx
acc72bb4f9e9bd03d8e76587f4a9e772ee7fb9ada13cdc12049908f1b57db9f1  apps/web/src/features/associations/ui/AssociationViews.module.css
39b7eb79435b72682758347624898f4b49fe564c438d45d13003ba87d9e09161  apps/web/src/features/associations/ui/AssociationViews.stories.js
05508167f49999d2c71db0b8f5599122c98c69da9795074b6eb67ea6eb606bd2  apps/web/src/features/associations/ui/Associations.stories.js
~~~

## Initial scoped Git status

~~~text
 M apps/web/src/features/associations/ui/AssociationDetail.tsx
 M apps/web/src/features/associations/ui/AssociationDetailView.tsx
 M apps/web/src/features/associations/ui/AssociationHistory.tsx
 M apps/web/src/features/associations/ui/AssociationList.tsx
 M apps/web/src/features/associations/ui/AssociationPagination.tsx
?? apps/web/src/features/associations/ui/AssociationViews.module.css
?? apps/web/src/features/associations/ui/AssociationViews.stories.js
~~~

## Inline browser script

~~~js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
const req = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(req.resolve('vite'));
const C = await import(req.resolve('@app/contracts'));
const report = 'memory/verification/0063-K17b-association-forms.md';
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12,'0');
const at = '2026-11-05T12:30:00.000Z';
const reason = '  Кириллица: причина\n<img src=x onerror=alert(1)> & ' + 'ДлинноеОбъяснение'.repeat(20) + '  ';
const pair = { practitionerAccountId:id(1),ownerAccountId:id(2),locationId:id(3) };
const labels = {approve:'Одобрить',reject:'Отклонить',withdraw:'Отозвать заявку',revoke:'Отозвать одобрение',leave:'Покинуть локацию'};
const targets = {approve:'approved',reject:'rejected',withdraw:'withdrawn',revoke:'revoked',leave:'left'};
const stateLabels = {approved:'Связь одобрена',rejected:'Отклонена',withdrawn:'Отозвана',revoked:'Одобрение отозвано',left:'Мастер покинул локацию'};
const baseApp = C.AssociationApplicationResponse.parse({id:id(5),pair,state:'pending',submittedAt:at,history:[{action:'submitted',actorAccountId:id(1),at,reason:null}]});
const approvedApp = C.AssociationApplicationResponse.parse({...baseApp,state:'approved',history:[...baseApp.history,{action:'approved',actorAccountId:id(2),at,reason:null}]});
const appFor = action => ['revoke','leave'].includes(action)?approvedApp:baseApp;
const changed = Object.fromEntries(Object.keys(labels).map(action=>[action,C.AssociationApplicationResponse.parse({...appFor(action),state:targets[action],history:[...appFor(action).history,{action:targets[action],actorAccountId:['withdraw','leave'].includes(action)?id(1):id(2),at,reason:action==='approve'?null:reason}]})]));
const reapplied = C.AssociationApplicationResponse.parse({...baseApp,id:id(6)});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map((type,i)=>[type,C.AccountResponse.parse({id:id(i+1),type,status:'active',email:type+'@example.test'})]));
accounts.second=C.AccountResponse.parse({...accounts.practitioner,id:id(7),email:'second@example.test'});
const locations=C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'Студия на Невском',address:'Невский проспект, 1'}],total:21});
const page2=C.AssociationLocationsResponse.parse({items:[{id:id(4),name:'Вторая локация',address:'Улица Мира, 2'}],total:21});
const empty=C.AssociationLocationsResponse.parse({items:[],total:0});
const long=C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'ОченьДлинноеНазвание'.repeat(25),address:'Адрес с кириллицей '.repeat(15)}],total:1});
const makeView=(application,actions,suspended=false,longName=false)=>C.AssociationViewResponse.parse({application,location:{id:id(3),name:longName?long.items[0].name:'Студия на Невском'},practitioner:{id:id(1),name:'Анна Смирнова'},ownerName:'Пространство',permittedActions:actions,processingSuspended:suspended});
const views={};
for(const action of Object.keys(labels)){
 views[action]=makeView(appFor(action),[action]);
 views[action+'-done']=makeView(changed[action],[]);
}
views.none=makeView(baseApp,[]);
views.all=makeView(baseApp,Object.keys(labels));
views.owner=makeView(baseApp,['approve','reject']);
views['suspended-pending']=makeView(baseApp,[],true);
views['suspended-revoke']=makeView(approvedApp,['revoke'],true);
views['suspended-leave']=makeView(approvedApp,['leave'],true);
views.long=makeView(baseApp,['reject'],false,true);
views.reapplied=makeView(reapplied,['withdraw']);
const listFor=(items,total=items.length)=>C.AssociationListResponse.parse({items:items.map(a=>({...a,locationName:'Студия на Невском',practitionerName:'Анна Смирнова'})),total});
for(const a of [baseApp,approvedApp,...Object.values(changed),reapplied]) listFor([a],47);
listFor([changed.reject,reapplied]);
const errors=Object.fromEntries([401,403,409,503].map(status=>[status,C.ApiError.parse({error:{code:status===409?'ASSOCIATION_CONFLICT':'FIXTURE_'+status,message:'Контрольная ошибка '+status}})]));
const results=[],requests=[],unexpected=[],runtime=[],resources=[];
let web,staticServer,browser;
const storyRoot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const filter=process.env.K17B_CASES?JSON.parse(process.env.K17B_CASES):null;
async function waitUntil(fn){for(let i=0;i<400;i++){if(fn())return;await new Promise(r=>setTimeout(r,20));}throw new Error('Condition timeout');}
try{
 web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
 const base='http://127.0.0.1:'+web.httpServer.address().port;
 staticServer=createServer(async(req,res)=>{try{const file=resolve(storyRoot,'.'+new URL(req.url,'http://localhost').pathname);assert.ok(file.startsWith(storyRoot+'/'));res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
 await new Promise(done=>staticServer.listen(0,'127.0.0.1',done));
 const storyBase='http://127.0.0.1:'+staticServer.address().port;
 browser=await chromium.launch({headless:true});
 async function scenario(name,config,fn){
  if(filter&&!filter.includes(name))return;
  const c={view:views[config.action??'owner'],role:'owner',postCount:0,readLocations:0,held:false,removeActions:false,stale:false,second:false,...config};
  const context=await browser.newContext({viewport:{width:c.width??1440,height:c.width===390?844:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
  let page;
  try{
   await context.route('**/*',route=>{const u=new URL(route.request().url());if([base,storyBase].includes(u.origin)&&!u.pathname.startsWith('/api/'))return route.continue();unexpected.push({name,method:route.request().method(),path:u.pathname});return route.abort();});
   await context.route('**/api/v1/**',async route=>{
    const request=route.request(),u=new URL(request.url()),method=request.method();
    const entry={name,method,path:u.pathname+u.search};requests.push(entry);
    const fulfill=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    try{
     if(method==='GET'&&u.pathname==='/api/v1/auth/sessions/current')return fulfill(c.guest?errors[401]:accounts[c.second?'second':c.role],c.guest?401:200);
     if(method==='GET'&&u.pathname==='/api/v1/associations/locations'){
      c.readLocations++;assert.equal(u.searchParams.get('limit'),'20');
      if(c.locationsDelay)await new Promise(r=>setTimeout(r,700));
      if(c.locationsError&&c.readLocations===1)return fulfill(errors[503],503);
      const data=c.stale||c.empty?empty:c.long?long:Number(u.searchParams.get('offset'))>0?(c.emptyPage?empty:page2):locations;
      return fulfill(C.AssociationLocationsResponse.parse(data));
     }
     if(method==='GET'&&u.pathname==='/api/v1/associations'){
      assert.equal(u.searchParams.get('limit'),'20');
      return fulfill(listFor(c.reapply?[changed.reject,...(c.submitted?[reapplied]:[])]:[c.view.application],c.total??47));
     }
     if(method==='GET'&&/^\/api\/v1\/associations\/[^/]+\/view$/.test(u.pathname)){
      let view=c.reapply?(u.pathname.includes(id(6))?views.reapplied:views['reject-done']):c.view;
      if(c.removeActions)view={...view,permittedActions:[]};
      return fulfill(C.AssociationViewResponse.parse(view));
     }
     if(method==='POST'&&u.pathname==='/api/v1/associations'){
      const body=C.SubmitAssociationApplicationRequest.parse(request.postDataJSON());
      assert.equal(body.locationId,c.expectedLocation??id(3));
      entry.body=body;c.postCount++;
      if(c.hold){c.held=true;await new Promise(resolve=>{c.release=resolve;});}
      if(c.postError&&c.postCount===1)return fulfill(errors[c.postError],c.postError);
      c.submitted=true;return fulfill(reapplied);
     }
     if(method==='POST'&&c.action&&u.pathname==='/api/v1/associations/'+id(5)+'/'+c.action){
      const body=request.postDataJSON();assert.deepEqual(body,c.action==='approve'?{}:{reason});
      entry.body=body;c.postCount++;
      if(c.hold){c.held=true;await new Promise(resolve=>{c.release=resolve;});}
      if(c.postError&&c.postCount===1)return fulfill(errors[c.postError],c.postError);
      c.view=views[c.action+'-done'];return fulfill(changed[c.action]);
     }
     throw new Error('Unexpected API '+method+' '+u.pathname);
    }catch(error){unexpected.push({name,message:error.message});await route.abort();}
   });
   page=await context.newPage();page.setDefaultTimeout(10000);
   page.on('pageerror',e=>runtime.push({name,message:e.message}));
   page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))resources.push({name,status:r.status(),url:r.url()});});
   await fn(page,c,base,storyBase);
   results.push({name,status:'PASS',posts:c.postCount});
  }catch(error){results.push({name,status:'FAIL',error:error.message,posts:c.postCount});}
  finally{c.release?.();await context.close();console.log(JSON.stringify(results.at(-1)));}
 }
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 const detail=async(p,base)=>{await p.goto(base+'/associations/'+id(5)+'?offset=7');await p.getByRole('heading',{name:'История заявки',exact:true}).waitFor();};
 const open=async(p,action)=>{await button(p,labels[action]).click();await button(p,'Подтвердить').waitFor();};
 const reasonInput=p=>p.getByLabel('Причина (видна обеим сторонам)',{exact:true});
 const noOverflow=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const choose=async(p,name='Студия на Невском — Невский проспект, 1')=>{await p.getByRole('combobox').click();await p.getByRole('option',{name,exact:true}).click();};
 const refreshFocus=async p=>{await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});};
 for(const action of Object.keys(labels))await scenario('transition '+action,{action,role:['withdraw','leave'].includes(action)?'practitioner':'owner',hold:true},async(p,c,base)=>{
  await detail(p,base);await open(p,action);
  assert.equal(await reasonInput(p).count(),action==='approve'?0:1);
  await button(p,'Отмена').click();assert.equal(c.postCount,0);
  await open(p,action);
  if(action!=='approve'){assert.equal(await button(p,'Подтвердить').isDisabled(),true);await reasonInput(p).fill(' \n ');assert.equal(await button(p,'Подтвердить').isDisabled(),true);assert.equal(c.postCount,0);await reasonInput(p).fill(reason);}
  await button(p,'Подтвердить').focus();await p.keyboard.press('Enter');
  await waitUntil(()=>c.held);assert.equal(c.postCount,1);
  assert.equal(await button(p,'Отмена').isDisabled(),true);assert.equal(await button(p,labels[action]).isDisabled(),true);assert.equal(await button(p,'Подтвердить').isDisabled(),true);
  if(action!=='approve')assert.equal(await reasonInput(p).isDisabled(),true);
  await p.keyboard.press('Enter');await p.locator('form').evaluate(form=>form.requestSubmit());
  assert.equal(c.postCount,1);c.release();
  await p.getByText('Действие выполнено',{exact:true}).waitFor();assert.equal(await button(p,'Подтвердить').count(),0);
  const history=p.getByRole('region',{name:'История заявки',exact:true});assert.ok((await history.textContent()).includes('12:30:00 UTC'));
  if(action!=='approve')assert.ok((await history.textContent()).includes(reason.trim()));
  assert.equal(await history.locator('img').count(),0);
  await p.getByText(stateLabels[targets[action]],{exact:true}).first().waitFor();
 });
 for(const status of [409,403,503])await scenario('transition error '+status,{action:'reject',postError:status},async(p,c,base)=>{
  await detail(p,base);await open(p,'reject');await reasonInput(p).fill(reason);await button(p,'Подтвердить').click();
  await p.getByRole('alert').filter({hasText:'Контрольная ошибка '+status}).waitFor();
  assert.ok((await p.getByRole('alert').textContent()).includes('Обновите заявку'));assert.equal(c.postCount,1);
  assert.equal(await reasonInput(p).inputValue(),reason);
  if(status===503){await button(p,'Подтвердить').click();await p.getByText('Действие выполнено',{exact:true}).waitFor();assert.equal(c.postCount,2);}
  else{c.removeActions=true;await button(p,'Обновить заявку').click();await button(p,'Подтвердить').waitFor({state:'detached'});assert.equal(c.postCount,1);}
 });
 for(const [name,view,role] of [['admin empty',views.none,'admin'],['admin supplied',views.all,'admin'],['suspended pending',views['suspended-pending'],'owner'],['suspended revoke',views['suspended-revoke'],'owner'],['suspended leave',views['suspended-leave'],'practitioner']])await scenario(name,{view,role},async(p,c,base)=>{
  await detail(p,base);for(const [action,label]of Object.entries(labels))assert.equal(await button(p,label).count(),view.permittedActions.includes(action)?1:0);
 });
 for(const role of ['owner','practitioner','admin'])await scenario('list role '+role,{role},async(p,c,base)=>{
  await p.goto(base+'/associations?offset=7&keep=yes');await p.getByText('Всего: 47',{exact:true}).waitFor();
  assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),role==='practitioner'?1:0);
  await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).click();
  await p.waitForURL('**/'+id(5)+'?offset=7');assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),0);
  await p.getByRole('link',{name:'Все заявки',exact:true}).click();await p.waitForURL('**/associations?offset=7');
 });
 await scenario('guest guard',{guest:true},async(p,c,base)=>{await p.goto(base+'/associations');await p.waitForURL('**/login**');assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),0);});
 await scenario('submit pagination and success',{role:'practitioner',hold:true,expectedLocation:id(4)},async(p,c,base)=>{
  await p.goto(base+'/associations?offset=7&keep=yes');const section=p.getByRole('region',{name:'Новая заявка',exact:true});await choose(p);
  await section.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();
  assert.ok(p.url().endsWith('offset=7&keep=yes'));assert.equal(await button(p,'Подать заявку').isDisabled(),true);
  await choose(p,'Вторая локация — Улица Мира, 2');await button(p,'Подать заявку').click();await waitUntil(()=>c.held);
  assert.equal(await p.getByRole('combobox').isDisabled(),true);assert.equal(await button(p,'Подать заявку').isDisabled(),true);
  await p.keyboard.press('Enter');assert.equal(c.postCount,1);c.release();
  await p.getByRole('link',{name:'Открыть историю',exact:true}).waitFor();assert.ok((await p.getByRole('link',{name:'Открыть историю',exact:true}).getAttribute('href')).endsWith(id(6)));
  await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();assert.equal(await section.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);
 });
 await scenario('submit conflict',{role:'practitioner',postError:409},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);await button(p,'Подать заявку').click();await p.getByRole('alert').filter({hasText:'Контрольная ошибка 409'}).waitFor();assert.equal(await p.getByRole('link',{name:'Открыть историю',exact:true}).count(),0);assert.equal(c.postCount,1);
 });
 for(const mode of ['empty','emptyPage','locationsError','locationsDelay'])await scenario('locations '+mode,{role:'practitioner',[mode]:true},async(p,c,base)=>{
  await p.goto(base+'/associations');const section=p.getByRole('region',{name:'Новая заявка',exact:true});
  if(mode==='locationsDelay'){await section.getByRole('status').filter({hasText:'Загрузка локаций…'}).waitFor();await p.getByRole('combobox').waitFor();}
  if(mode==='locationsError'){await section.getByRole('alert').waitFor();await section.getByRole('button',{name:'Повторить',exact:true}).click();await p.getByRole('combobox').waitFor();}
  if(mode==='emptyPage'){await section.getByRole('button',{name:'Далее',exact:true}).click();}
  if(mode==='empty'||mode==='emptyPage'){await section.getByText('Доступных локаций нет. Ожидающие заявки и действующие связи исключены.',{exact:true}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);}
 });
 await scenario('stale selected location after refetch',{role:'practitioner'},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);const reads=c.readLocations;c.stale=true;await refreshFocus(p);await waitUntil(()=>c.readLocations>reads);
  await p.getByText('Доступных локаций нет. Ожидающие заявки и действующие связи исключены.',{exact:true}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);assert.equal(c.postCount,0);
 });
 await scenario('actor switch clears selection',{role:'practitioner'},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);const reads=c.readLocations;c.second=true;await refreshFocus(p);await waitUntil(()=>c.readLocations>reads);
  await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);
 });
 await scenario('reapply distinct history',{role:'practitioner',reapply:true},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);await button(p,'Подать заявку').click();await p.getByRole('link',{name:'Открыть историю',exact:true}).click();await p.waitForURL('**/'+id(6));
  const history=p.getByRole('region',{name:'История заявки',exact:true});await history.waitFor();assert.equal(await history.locator('li').count(),1);
  await p.getByRole('link',{name:'Все заявки',exact:true}).click();await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).nth(1).waitFor();
  await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).first().click();await p.waitForURL('**/'+id(5)+'?offset=0');await history.waitFor();assert.equal(await history.locator('li').count(),2);assert.ok((await history.textContent()).includes(reason.trim()));
 });
 for(const width of [1440,390])await scenario('keyboard long layout '+width,{role:'practitioner',width,long:true,view:views.long},async(p,c,base)=>{
  await p.goto(base+'/associations');const combo=p.getByRole('combobox');await combo.focus();await p.keyboard.press('ArrowDown');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');await p.getByRole('listbox').waitFor({state:'detached'});await combo.focus();await p.keyboard.press('Space');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await noOverflow(p);
  await detail(p,base);await button(p,'Отклонить').focus();await p.keyboard.press('Space');await reasonInput(p).fill(reason);await p.keyboard.press('Tab');assert.equal(await button(p,'Подтвердить').evaluate(el=>el===document.activeElement),true);await noOverflow(p);
  if(width===1440)await p.screenshot({path:'.cache/plan0063/K17b-association-forms.png',fullPage:true});
 });
 const entries=Object.values(JSON.parse(await readFile(storyRoot+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/AssociationForms'||e.title==='TakeRoom/Associations'&&['Owner','Submit'].includes(e.name)));
 assert.equal(entries.length,20);
 for(const entry of entries)await scenario('story '+entry.name,{role:'owner'},async(p,c,base,storyBase)=>{
  await p.goto(storyBase+'/iframe.html?id='+entry.id+'&viewMode=story');await p.locator('#storybook-root').waitFor();await p.waitForFunction(()=>document.querySelector('#storybook-root')?.textContent.trim().length>0);
  if(entry.title!=='TakeRoom/Anthropic/AssociationForms')return;
  const root=p.locator('#storybook-root');
  if(entry.name==='Error'){await root.getByRole('button',{name:'Одобрить',exact:true}).click();await root.getByRole('button',{name:'Подтвердить',exact:true}).click();await root.getByRole('alert').waitFor();}
  if(entry.name==='Success'){await root.getByRole('button',{name:'Одобрить',exact:true}).click();await root.getByRole('button',{name:'Подтвердить',exact:true}).click();await root.getByText('Действие выполнено',{exact:true}).waitFor();}
  if(entry.name==='Submit Error'){await root.getByRole('button',{name:'Повторить',exact:true}).click();await root.getByRole('combobox').waitFor();}
  if(entry.name==='Long Reason')await waitUntil(async()=>true);
  assert.equal(requests.filter(r=>r.name==='story '+entry.name).length,0);
 });
 assert.equal(unexpected.length,0);assert.equal(runtime.length,0);assert.equal(resources.length,0);
} catch(error) { results.push({name:'aggregate',status:'FAIL',error:error.message}); }
finally {
 if(browser)await browser.close();if(web)await new Promise(r=>web.httpServer.close(r));if(staticServer)await new Promise(r=>staticServer.close(r));
 const evidence={results,requests,unexpected,runtime,resources,realWrites:0,postsByPath:requests.filter(r=>r.method==='POST').reduce((a,r)=>(a[r.path]=(a[r.path]??0)+1,a),{})};
 await appendFile(report,'\n## Browser run '+new Date().toISOString()+'\n\n~~~json\n'+JSON.stringify(evidence,null,2)+'\n~~~\n');
 console.log(JSON.stringify({pass:results.filter(r=>r.status==='PASS').length,fail:results.filter(r=>r.status==='FAIL').length,unexpected,runtime,resources}));
 if(results.some(r=>r.status==='FAIL')||unexpected.length||runtime.length||resources.length)process.exitCode=1;
}
~~~

Harness launch 1: FAIL before browser/preflight; extractor split on literal ~~~ inside JavaScript result string. No cases executed. Correct delimiter is newline + fence + newline; source unchanged.

## Browser run 2026-11-05T10:35:24.285Z

~~~json
{
  "results": [
    {
      "name": "transition approve",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "transition reject",
      "status": "FAIL",
      "error": "Expected values to be strictly equal:\n\nfalse !== true\n",
      "posts": 1
    },
    {
      "name": "transition withdraw",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "transition revoke",
      "status": "FAIL",
      "error": "Expected values to be strictly equal:\n\nfalse !== true\n",
      "posts": 1
    },
    {
      "name": "transition leave",
      "status": "FAIL",
      "error": "Expected values to be strictly equal:\n\nfalse !== true\n",
      "posts": 1
    },
    {
      "name": "transition error 409",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "transition error 403",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "transition error 503",
      "status": "PASS",
      "posts": 2
    },
    {
      "name": "admin empty",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "admin supplied",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "suspended pending",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "suspended revoke",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "suspended leave",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "list role owner",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "list role practitioner",
      "status": "FAIL",
      "error": "Expected values to be strictly equal:\n\n1 !== 0\n",
      "posts": 0
    },
    {
      "name": "list role admin",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "guest guard",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "submit pagination and success",
      "status": "FAIL",
      "error": "Expected values to be strictly equal:\n\nfalse !== true\n",
      "posts": 1
    },
    {
      "name": "submit conflict",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "locations empty",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "locations emptyPage",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "locations locationsError",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "locations locationsDelay",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "stale selected location after refetch",
      "status": "FAIL",
      "error": "Condition timeout",
      "posts": 0
    },
    {
      "name": "actor switch clears selection",
      "status": "FAIL",
      "error": "Condition timeout",
      "posts": 0
    },
    {
      "name": "reapply distinct history",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "keyboard long layout 1440",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "keyboard long layout 390",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Approve",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Reject",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Withdraw",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Revoke",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Leave",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story No Actions",
      "status": "FAIL",
      "error": "page.waitForFunction: Timeout 10000ms exceeded.",
      "posts": 0
    },
    {
      "name": "story Choose And Cancel",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Pending",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Error",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Success",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Submit Ready",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Submit Empty",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Submit Loading",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Submit Error",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Submit Pending",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Submit Conflict",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Long Names",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Long Reason",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Owner",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story Submit",
      "status": "PASS",
      "posts": 0
    }
  ],
  "requests": [
    {
      "name": "transition approve",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition approve",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition approve",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition approve",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/approve",
      "body": {}
    },
    {
      "name": "transition approve",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition reject",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition reject",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition reject",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition reject",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition withdraw",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition withdraw",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition withdraw",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition withdraw",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/withdraw",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition withdraw",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition revoke",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition revoke",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition revoke",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition revoke",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/revoke",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition leave",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition leave",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition leave",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition leave",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/leave",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition error 409",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition error 409",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 409",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition error 409",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition error 409",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 409",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 403",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition error 403",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 403",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition error 403",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition error 403",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 403",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 503",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition error 503",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 503",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition error 503",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition error 503",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition error 503",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition error 503",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "admin empty",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "admin empty",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "admin empty",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "admin supplied",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "admin supplied",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "admin supplied",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "suspended pending",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "suspended pending",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "suspended pending",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "suspended revoke",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "suspended revoke",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "suspended revoke",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "suspended leave",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "suspended leave",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "suspended leave",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role owner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role owner",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=7"
    },
    {
      "name": "list role owner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role owner",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=7"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role admin",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role admin",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=7"
    },
    {
      "name": "list role admin",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role admin",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "guest guard",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "guest guard",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=7"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=20"
    },
    {
      "name": "submit pagination and success",
      "method": "POST",
      "path": "/api/v1/associations",
      "body": {
        "locationId": "10000000-0000-4000-8000-000000000004"
      }
    },
    {
      "name": "submit conflict",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "submit conflict",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "submit conflict",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "submit conflict",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "submit conflict",
      "method": "POST",
      "path": "/api/v1/associations",
      "body": {
        "locationId": "10000000-0000-4000-8000-000000000003"
      }
    },
    {
      "name": "submit conflict",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "submit conflict",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "locations empty",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "locations empty",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "locations empty",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "locations empty",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "locations emptyPage",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "locations emptyPage",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "locations emptyPage",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "locations emptyPage",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "locations emptyPage",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=20"
    },
    {
      "name": "locations locationsError",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "locations locationsError",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "locations locationsError",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "locations locationsError",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "locations locationsError",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "locations locationsDelay",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "locations locationsDelay",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "locations locationsDelay",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "locations locationsDelay",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "reapply distinct history",
      "method": "POST",
      "path": "/api/v1/associations",
      "body": {
        "locationId": "10000000-0000-4000-8000-000000000003"
      }
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000006/view"
    },
    {
      "name": "reapply distinct history",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "keyboard long layout 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "keyboard long layout 1440",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "keyboard long layout 1440",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "keyboard long layout 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "keyboard long layout 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "keyboard long layout 1440",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "keyboard long layout 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "keyboard long layout 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "keyboard long layout 390",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "keyboard long layout 390",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "keyboard long layout 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "keyboard long layout 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "keyboard long layout 390",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "keyboard long layout 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    }
  ],
  "unexpected": [],
  "runtime": [],
  "resources": [],
  "realWrites": 0,
  "postsByPath": {
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/approve": 1,
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject": 5,
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/withdraw": 1,
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/revoke": 1,
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/leave": 1,
    "/api/v1/associations": 3
  }
}
~~~

## Harness corrections after run 1

8 failed cases only: wait pending disabled UI commit, wait detail heading after URL, dispatch visibilitychange on window per installed focusManager, expect intentional empty NoActions root. Assertions preserved. Synthetic visibilitychange establishes callback/refetch, not native OS focus. No source changes. Original 40 passes retained.

## Inline browser script v2

~~~js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
const req = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(req.resolve('vite'));
const C = await import(req.resolve('@app/contracts'));
const report = 'memory/verification/0063-K17b-association-forms.md';
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12,'0');
const at = '2026-11-05T12:30:00.000Z';
const reason = '  Кириллица: причина\n<img src=x onerror=alert(1)> & ' + 'ДлинноеОбъяснение'.repeat(20) + '  ';
const pair = { practitionerAccountId:id(1),ownerAccountId:id(2),locationId:id(3) };
const labels = {approve:'Одобрить',reject:'Отклонить',withdraw:'Отозвать заявку',revoke:'Отозвать одобрение',leave:'Покинуть локацию'};
const targets = {approve:'approved',reject:'rejected',withdraw:'withdrawn',revoke:'revoked',leave:'left'};
const stateLabels = {approved:'Связь одобрена',rejected:'Отклонена',withdrawn:'Отозвана',revoked:'Одобрение отозвано',left:'Мастер покинул локацию'};
const baseApp = C.AssociationApplicationResponse.parse({id:id(5),pair,state:'pending',submittedAt:at,history:[{action:'submitted',actorAccountId:id(1),at,reason:null}]});
const approvedApp = C.AssociationApplicationResponse.parse({...baseApp,state:'approved',history:[...baseApp.history,{action:'approved',actorAccountId:id(2),at,reason:null}]});
const appFor = action => ['revoke','leave'].includes(action)?approvedApp:baseApp;
const changed = Object.fromEntries(Object.keys(labels).map(action=>[action,C.AssociationApplicationResponse.parse({...appFor(action),state:targets[action],history:[...appFor(action).history,{action:targets[action],actorAccountId:['withdraw','leave'].includes(action)?id(1):id(2),at,reason:action==='approve'?null:reason}]})]));
const reapplied = C.AssociationApplicationResponse.parse({...baseApp,id:id(6)});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map((type,i)=>[type,C.AccountResponse.parse({id:id(i+1),type,status:'active',email:type+'@example.test'})]));
accounts.second=C.AccountResponse.parse({...accounts.practitioner,id:id(7),email:'second@example.test'});
const locations=C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'Студия на Невском',address:'Невский проспект, 1'}],total:21});
const page2=C.AssociationLocationsResponse.parse({items:[{id:id(4),name:'Вторая локация',address:'Улица Мира, 2'}],total:21});
const empty=C.AssociationLocationsResponse.parse({items:[],total:0});
const long=C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'ОченьДлинноеНазвание'.repeat(25),address:'Адрес с кириллицей '.repeat(15)}],total:1});
const makeView=(application,actions,suspended=false,longName=false)=>C.AssociationViewResponse.parse({application,location:{id:id(3),name:longName?long.items[0].name:'Студия на Невском'},practitioner:{id:id(1),name:'Анна Смирнова'},ownerName:'Пространство',permittedActions:actions,processingSuspended:suspended});
const views={};
for(const action of Object.keys(labels)){
 views[action]=makeView(appFor(action),[action]);
 views[action+'-done']=makeView(changed[action],[]);
}
views.none=makeView(baseApp,[]);
views.all=makeView(baseApp,Object.keys(labels));
views.owner=makeView(baseApp,['approve','reject']);
views['suspended-pending']=makeView(baseApp,[],true);
views['suspended-revoke']=makeView(approvedApp,['revoke'],true);
views['suspended-leave']=makeView(approvedApp,['leave'],true);
views.long=makeView(baseApp,['reject'],false,true);
views.reapplied=makeView(reapplied,['withdraw']);
const listFor=(items,total=items.length)=>C.AssociationListResponse.parse({items:items.map(a=>({...a,locationName:'Студия на Невском',practitionerName:'Анна Смирнова'})),total});
for(const a of [baseApp,approvedApp,...Object.values(changed),reapplied]) listFor([a],47);
listFor([changed.reject,reapplied]);
const errors=Object.fromEntries([401,403,409,503].map(status=>[status,C.ApiError.parse({error:{code:status===409?'ASSOCIATION_CONFLICT':'FIXTURE_'+status,message:'Контрольная ошибка '+status}})]));
const results=[],requests=[],unexpected=[],runtime=[],resources=[];
let web,staticServer,browser;
const storyRoot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const filter=process.env.K17B_CASES?JSON.parse(process.env.K17B_CASES):null;
async function waitUntil(fn){for(let i=0;i<400;i++){if(fn())return;await new Promise(r=>setTimeout(r,20));}throw new Error('Condition timeout');}
try{
 web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
 const base='http://127.0.0.1:'+web.httpServer.address().port;
 staticServer=createServer(async(req,res)=>{try{const file=resolve(storyRoot,'.'+new URL(req.url,'http://localhost').pathname);assert.ok(file.startsWith(storyRoot+'/'));res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
 await new Promise(done=>staticServer.listen(0,'127.0.0.1',done));
 const storyBase='http://127.0.0.1:'+staticServer.address().port;
 browser=await chromium.launch({headless:true});
 async function scenario(name,config,fn){
  if(filter&&!filter.includes(name))return;
  const c={view:views[config.action??'owner'],role:'owner',postCount:0,readLocations:0,held:false,removeActions:false,stale:false,second:false,...config};
  const context=await browser.newContext({viewport:{width:c.width??1440,height:c.width===390?844:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
  let page;
  try{
   await context.route('**/*',route=>{const u=new URL(route.request().url());if([base,storyBase].includes(u.origin)&&!u.pathname.startsWith('/api/'))return route.continue();unexpected.push({name,method:route.request().method(),path:u.pathname});return route.abort();});
   await context.route('**/api/v1/**',async route=>{
    const request=route.request(),u=new URL(request.url()),method=request.method();
    const entry={name,method,path:u.pathname+u.search};requests.push(entry);
    const fulfill=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    try{
     if(method==='GET'&&u.pathname==='/api/v1/auth/sessions/current')return fulfill(c.guest?errors[401]:accounts[c.second?'second':c.role],c.guest?401:200);
     if(method==='GET'&&u.pathname==='/api/v1/associations/locations'){
      c.readLocations++;assert.equal(u.searchParams.get('limit'),'20');
      if(c.locationsDelay)await new Promise(r=>setTimeout(r,700));
      if(c.locationsError&&c.readLocations===1)return fulfill(errors[503],503);
      const data=c.stale||c.empty?empty:c.long?long:Number(u.searchParams.get('offset'))>0?(c.emptyPage?empty:page2):locations;
      return fulfill(C.AssociationLocationsResponse.parse(data));
     }
     if(method==='GET'&&u.pathname==='/api/v1/associations'){
      assert.equal(u.searchParams.get('limit'),'20');
      return fulfill(listFor(c.reapply?[changed.reject,...(c.submitted?[reapplied]:[])]:[c.view.application],c.total??47));
     }
     if(method==='GET'&&/^\/api\/v1\/associations\/[^/]+\/view$/.test(u.pathname)){
      let view=c.reapply?(u.pathname.includes(id(6))?views.reapplied:views['reject-done']):c.view;
      if(c.removeActions)view={...view,permittedActions:[]};
      return fulfill(C.AssociationViewResponse.parse(view));
     }
     if(method==='POST'&&u.pathname==='/api/v1/associations'){
      const body=C.SubmitAssociationApplicationRequest.parse(request.postDataJSON());
      assert.equal(body.locationId,c.expectedLocation??id(3));
      entry.body=body;c.postCount++;
      if(c.hold){c.held=true;await new Promise(resolve=>{c.release=resolve;});}
      if(c.postError&&c.postCount===1)return fulfill(errors[c.postError],c.postError);
      c.submitted=true;return fulfill(reapplied);
     }
     if(method==='POST'&&c.action&&u.pathname==='/api/v1/associations/'+id(5)+'/'+c.action){
      const body=request.postDataJSON();assert.deepEqual(body,c.action==='approve'?{}:{reason});
      entry.body=body;c.postCount++;
      if(c.hold){c.held=true;await new Promise(resolve=>{c.release=resolve;});}
      if(c.postError&&c.postCount===1)return fulfill(errors[c.postError],c.postError);
      c.view=views[c.action+'-done'];return fulfill(changed[c.action]);
     }
     throw new Error('Unexpected API '+method+' '+u.pathname);
    }catch(error){unexpected.push({name,message:error.message});await route.abort();}
   });
   page=await context.newPage();page.setDefaultTimeout(10000);
   page.on('pageerror',e=>runtime.push({name,message:e.message}));
   page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))resources.push({name,status:r.status(),url:r.url()});});
   await fn(page,c,base,storyBase);
   results.push({name,status:'PASS',posts:c.postCount});
  }catch(error){results.push({name,status:'FAIL',error:error.message,stack:error.stack,posts:c.postCount});}
  finally{c.release?.();await context.close();console.log(JSON.stringify(results.at(-1)));}
 }
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 const detail=async(p,base)=>{await p.goto(base+'/associations/'+id(5)+'?offset=7');await p.getByRole('heading',{name:'История заявки',exact:true}).waitFor();};
 const open=async(p,action)=>{await button(p,labels[action]).click();await button(p,'Подтвердить').waitFor();};
 const reasonInput=p=>p.getByLabel('Причина (видна обеим сторонам)',{exact:true});
 const noOverflow=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const choose=async(p,name='Студия на Невском — Невский проспект, 1')=>{await p.getByRole('combobox').click();await p.getByRole('option',{name,exact:true}).click();};
 const refreshFocus=async p=>{await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});window.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});window.dispatchEvent(new Event('visibilitychange'));});};
 for(const action of Object.keys(labels))await scenario('transition '+action,{action,role:['withdraw','leave'].includes(action)?'practitioner':'owner',hold:true},async(p,c,base)=>{
  await detail(p,base);await open(p,action);
  assert.equal(await reasonInput(p).count(),action==='approve'?0:1);
  await button(p,'Отмена').click();assert.equal(c.postCount,0);
  await open(p,action);
  if(action!=='approve'){assert.equal(await button(p,'Подтвердить').isDisabled(),true);await reasonInput(p).fill(' \n ');assert.equal(await button(p,'Подтвердить').isDisabled(),true);assert.equal(c.postCount,0);await reasonInput(p).fill(reason);}
  await button(p,'Подтвердить').focus();await p.keyboard.press('Enter');
  await waitUntil(()=>c.held);await p.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Отмена'&&b.disabled));assert.equal(c.postCount,1);
  assert.equal(await button(p,'Отмена').isDisabled(),true);assert.equal(await button(p,labels[action]).isDisabled(),true);assert.equal(await button(p,'Подтвердить').isDisabled(),true);
  if(action!=='approve')assert.equal(await reasonInput(p).isDisabled(),true);
  const rect=await button(p,'Подтвердить').boundingBox();await p.mouse.dblclick(rect.x+rect.width/2,rect.y+rect.height/2);await p.keyboard.press('Enter');await p.locator('form').evaluate(form=>form.requestSubmit());
  assert.equal(c.postCount,1);c.release();
  await p.getByText('Действие выполнено',{exact:true}).waitFor();assert.equal(await button(p,'Подтвердить').count(),0);
  const history=p.getByRole('region',{name:'История заявки',exact:true});assert.ok((await history.textContent()).includes('12:30:00 UTC'));
  if(action!=='approve')assert.ok((await history.textContent()).includes(reason.trim()));
  assert.equal(await history.locator('img').count(),0);
  await p.getByText(stateLabels[targets[action]],{exact:true}).first().waitFor();
 });
 for(const status of [409,403,503])await scenario('transition error '+status,{action:'reject',postError:status},async(p,c,base)=>{
  await detail(p,base);await open(p,'reject');await reasonInput(p).fill(reason);await button(p,'Подтвердить').click();
  await p.getByRole('alert').filter({hasText:'Контрольная ошибка '+status}).waitFor();
  assert.ok((await p.getByRole('alert').textContent()).includes('Обновите заявку'));assert.equal(c.postCount,1);
  assert.equal(await reasonInput(p).inputValue(),reason);
  if(status===503){await button(p,'Подтвердить').click();await p.getByText('Действие выполнено',{exact:true}).waitFor();assert.equal(c.postCount,2);}
  else{c.removeActions=true;await button(p,'Обновить заявку').click();await button(p,'Подтвердить').waitFor({state:'detached'});assert.equal(c.postCount,1);}
 });
 for(const [name,view,role] of [['admin empty',views.none,'admin'],['admin supplied',views.all,'admin'],['suspended pending',views['suspended-pending'],'owner'],['suspended revoke',views['suspended-revoke'],'owner'],['suspended leave',views['suspended-leave'],'practitioner']])await scenario(name,{view,role},async(p,c,base)=>{
  await detail(p,base);for(const [action,label]of Object.entries(labels))assert.equal(await button(p,label).count(),view.permittedActions.includes(action)?1:0);
 });
 for(const role of ['owner','practitioner','admin'])await scenario('list role '+role,{role},async(p,c,base)=>{
  await p.goto(base+'/associations?offset=7&keep=yes');await p.getByText('Всего: 47',{exact:true}).waitFor();
  assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),role==='practitioner'?1:0);
  await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).click();
  await p.waitForURL('**/'+id(5)+'?offset=7');await p.getByRole('heading',{name:'История заявки',exact:true}).waitFor();assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),0);
  await p.getByRole('link',{name:'Все заявки',exact:true}).click();await p.waitForURL('**/associations?offset=7');
 });
 await scenario('guest guard',{guest:true},async(p,c,base)=>{await p.goto(base+'/associations');await p.waitForURL('**/login**');assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),0);});
 await scenario('submit pagination and success',{role:'practitioner',hold:true,expectedLocation:id(4)},async(p,c,base)=>{
  await p.goto(base+'/associations?offset=7&keep=yes');const section=p.getByRole('region',{name:'Новая заявка',exact:true});await choose(p);
  await section.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();
  assert.ok(p.url().endsWith('offset=7&keep=yes'));assert.equal(await button(p,'Подать заявку').isDisabled(),true);
  await choose(p,'Вторая локация — Улица Мира, 2');await button(p,'Подать заявку').click();await waitUntil(()=>c.held);await p.waitForFunction(()=>document.querySelector('[role=combobox]')?.disabled);
  assert.equal(await p.getByRole('combobox').isDisabled(),true);assert.equal(await button(p,'Подать заявку').isDisabled(),true);
  await p.keyboard.press('Enter');assert.equal(c.postCount,1);c.release();
  await p.getByRole('link',{name:'Открыть историю',exact:true}).waitFor();assert.ok((await p.getByRole('link',{name:'Открыть историю',exact:true}).getAttribute('href')).endsWith(id(6)));
  await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();assert.equal(await section.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);
 });
 await scenario('submit conflict',{role:'practitioner',postError:409},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);await button(p,'Подать заявку').click();await p.getByRole('alert').filter({hasText:'Контрольная ошибка 409'}).waitFor();assert.equal(await p.getByRole('link',{name:'Открыть историю',exact:true}).count(),0);assert.equal(c.postCount,1);
 });
 for(const mode of ['empty','emptyPage','locationsError','locationsDelay'])await scenario('locations '+mode,{role:'practitioner',[mode]:true},async(p,c,base)=>{
  await p.goto(base+'/associations');const section=p.getByRole('region',{name:'Новая заявка',exact:true});
  if(mode==='locationsDelay'){await section.getByRole('status').filter({hasText:'Загрузка локаций…'}).waitFor();await p.getByRole('combobox').waitFor();}
  if(mode==='locationsError'){await section.getByRole('alert').waitFor();await section.getByRole('button',{name:'Повторить',exact:true}).click();await p.getByRole('combobox').waitFor();}
  if(mode==='emptyPage'){await section.getByRole('button',{name:'Далее',exact:true}).click();}
  if(mode==='empty'||mode==='emptyPage'){await section.getByText('Доступных локаций нет. Ожидающие заявки и действующие связи исключены.',{exact:true}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);}
 });
 await scenario('stale selected location after refetch',{role:'practitioner'},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);const reads=c.readLocations;c.stale=true;await refreshFocus(p);await waitUntil(()=>c.readLocations>reads);
  await p.getByText('Доступных локаций нет. Ожидающие заявки и действующие связи исключены.',{exact:true}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);assert.equal(c.postCount,0);
 });
 await scenario('actor switch clears selection',{role:'practitioner'},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);const reads=c.readLocations;c.second=true;await refreshFocus(p);await waitUntil(()=>c.readLocations>reads);
  await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);
 });
 await scenario('reapply distinct history',{role:'practitioner',reapply:true},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);await button(p,'Подать заявку').click();await p.getByRole('link',{name:'Открыть историю',exact:true}).click();await p.waitForURL('**/'+id(6));
  const history=p.getByRole('region',{name:'История заявки',exact:true});await history.waitFor();assert.equal(await history.locator('li').count(),1);
  await p.getByRole('link',{name:'Все заявки',exact:true}).click();await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).nth(1).waitFor();
  await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).first().click();await p.waitForURL('**/'+id(5)+'?offset=0');await history.waitFor();assert.equal(await history.locator('li').count(),2);assert.ok((await history.textContent()).includes(reason.trim()));
 });
 for(const width of [1440,390])await scenario('keyboard long layout '+width,{role:'practitioner',width,long:true,view:views.long},async(p,c,base)=>{
  await p.goto(base+'/associations');const combo=p.getByRole('combobox');await combo.focus();await p.keyboard.press('ArrowDown');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');await p.getByRole('listbox').waitFor({state:'detached'});await combo.focus();await p.keyboard.press('Space');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await noOverflow(p);
  await detail(p,base);await button(p,'Отклонить').focus();await p.keyboard.press('Space');await reasonInput(p).fill(reason);await p.keyboard.press('Tab');assert.equal(await button(p,'Подтвердить').evaluate(el=>el===document.activeElement),true);await noOverflow(p);
  if(width===1440)await p.screenshot({path:'.cache/plan0063/K17b-association-forms.png',fullPage:true});
 });
 const entries=Object.values(JSON.parse(await readFile(storyRoot+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/AssociationForms'||e.title==='TakeRoom/Associations'&&['Owner','Submit'].includes(e.name)));
 assert.equal(entries.length,20);
 for(const entry of entries)await scenario('story '+entry.name,{role:'owner'},async(p,c,base,storyBase)=>{
  await p.goto(storyBase+'/iframe.html?id='+entry.id+'&viewMode=story');await p.locator('#storybook-root').waitFor();if(entry.name==='No Actions')await p.locator('#storybook-root > div').waitFor({state:'attached'});else await p.waitForFunction(()=>document.querySelector('#storybook-root')?.textContent.trim().length>0);
  if(entry.title!=='TakeRoom/Anthropic/AssociationForms')return;
  const root=p.locator('#storybook-root');
  if(entry.name==='Error'){await root.getByRole('button',{name:'Одобрить',exact:true}).click();await root.getByRole('button',{name:'Подтвердить',exact:true}).click();await root.getByRole('alert').waitFor();}
  if(entry.name==='Success'){await root.getByRole('button',{name:'Одобрить',exact:true}).click();await root.getByRole('button',{name:'Подтвердить',exact:true}).click();await root.getByText('Действие выполнено',{exact:true}).waitFor();}
  if(entry.name==='Submit Error'){await root.getByRole('button',{name:'Повторить',exact:true}).click();await root.getByRole('combobox').waitFor();}
  if(entry.name==='Long Reason')assert.ok((await root.locator('textarea').inputValue()).includes('Длинная причина'));
  assert.equal(requests.filter(r=>r.name==='story '+entry.name).length,0);
 });
 assert.equal(unexpected.length,0);assert.equal(runtime.length,0);assert.equal(resources.length,0);
} catch(error) { results.push({name:'aggregate',status:'FAIL',error:error.message}); }
finally {
 if(browser)await browser.close();if(web)await new Promise(r=>web.httpServer.close(r));if(staticServer)await new Promise(r=>staticServer.close(r));
 const evidence={results,requests,unexpected,runtime,resources,realWrites:0,postsByPath:requests.filter(r=>r.method==='POST').reduce((a,r)=>(a[r.path]=(a[r.path]??0)+1,a),{})};
 await appendFile(report,'\n## Browser run '+new Date().toISOString()+'\n\n~~~json\n'+JSON.stringify(evidence,null,2)+'\n~~~\n');
 console.log(JSON.stringify({pass:results.filter(r=>r.status==='PASS').length,fail:results.filter(r=>r.status==='FAIL').length,unexpected,runtime,resources}));
 if(results.some(r=>r.status==='FAIL')||unexpected.length||runtime.length||resources.length)process.exitCode=1;
}
~~~

## Browser run 2026-11-05T10:36:06.801Z

~~~json
{
  "results": [
    {
      "name": "transition reject",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "transition revoke",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "transition leave",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "list role practitioner",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "submit pagination and success",
      "status": "PASS",
      "posts": 1
    },
    {
      "name": "stale selected location after refetch",
      "status": "FAIL",
      "error": "Condition timeout",
      "stack": "Error: Condition timeout\n    at waitUntil (file:///workspace/[eval1]:52:114)\n    at async file:///workspace/[eval1]:180:117\n    at async scenario (file:///workspace/[eval1]:110:4)\n    at async file:///workspace/[eval1]:179:2",
      "posts": 0
    },
    {
      "name": "actor switch clears selection",
      "status": "PASS",
      "posts": 0
    },
    {
      "name": "story No Actions",
      "status": "PASS",
      "posts": 0
    }
  ],
  "requests": [
    {
      "name": "transition reject",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition reject",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition reject",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition reject",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition reject",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition revoke",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition revoke",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition revoke",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition revoke",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/revoke",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition revoke",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition leave",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition leave",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "transition leave",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "transition leave",
      "method": "POST",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/leave",
      "body": {
        "reason": "  Кириллица: причина\n<img src=x onerror=alert(1)> & ДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснениеДлинноеОбъяснение  "
      }
    },
    {
      "name": "transition leave",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=7"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "list role practitioner",
      "method": "GET",
      "path": "/api/v1/associations/10000000-0000-4000-8000-000000000005/view"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=7"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=20"
    },
    {
      "name": "submit pagination and success",
      "method": "POST",
      "path": "/api/v1/associations",
      "body": {
        "locationId": "10000000-0000-4000-8000-000000000004"
      }
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=7"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=20"
    },
    {
      "name": "submit pagination and success",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "actor switch clears selection",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    }
  ],
  "unexpected": [],
  "runtime": [],
  "resources": [],
  "realWrites": 0,
  "postsByPath": {
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject": 1,
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/revoke": 1,
    "/api/v1/associations/10000000-0000-4000-8000-000000000005/leave": 1,
    "/api/v1/associations": 1
  }
}
~~~

## Stale-selected targeted attempt 3

Installed app query defaults: staleTime 30000, refetchOnWindowFocus false. Installed Playwright Clock install/fastForward API verified. Use controlled elapsed clock + window offline/online events for stale cache refetch; this is not real OS/network lifecycle. Original two failures retained. No other cases rerun.

## Inline browser script v3

~~~js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
const req = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(req.resolve('vite'));
const C = await import(req.resolve('@app/contracts'));
const report = 'memory/verification/0063-K17b-association-forms.md';
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12,'0');
const at = '2026-11-05T12:30:00.000Z';
const reason = '  Кириллица: причина\n<img src=x onerror=alert(1)> & ' + 'ДлинноеОбъяснение'.repeat(20) + '  ';
const pair = { practitionerAccountId:id(1),ownerAccountId:id(2),locationId:id(3) };
const labels = {approve:'Одобрить',reject:'Отклонить',withdraw:'Отозвать заявку',revoke:'Отозвать одобрение',leave:'Покинуть локацию'};
const targets = {approve:'approved',reject:'rejected',withdraw:'withdrawn',revoke:'revoked',leave:'left'};
const stateLabels = {approved:'Связь одобрена',rejected:'Отклонена',withdrawn:'Отозвана',revoked:'Одобрение отозвано',left:'Мастер покинул локацию'};
const baseApp = C.AssociationApplicationResponse.parse({id:id(5),pair,state:'pending',submittedAt:at,history:[{action:'submitted',actorAccountId:id(1),at,reason:null}]});
const approvedApp = C.AssociationApplicationResponse.parse({...baseApp,state:'approved',history:[...baseApp.history,{action:'approved',actorAccountId:id(2),at,reason:null}]});
const appFor = action => ['revoke','leave'].includes(action)?approvedApp:baseApp;
const changed = Object.fromEntries(Object.keys(labels).map(action=>[action,C.AssociationApplicationResponse.parse({...appFor(action),state:targets[action],history:[...appFor(action).history,{action:targets[action],actorAccountId:['withdraw','leave'].includes(action)?id(1):id(2),at,reason:action==='approve'?null:reason}]})]));
const reapplied = C.AssociationApplicationResponse.parse({...baseApp,id:id(6)});
const accounts=Object.fromEntries(['practitioner','owner','admin'].map((type,i)=>[type,C.AccountResponse.parse({id:id(i+1),type,status:'active',email:type+'@example.test'})]));
accounts.second=C.AccountResponse.parse({...accounts.practitioner,id:id(7),email:'second@example.test'});
const locations=C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'Студия на Невском',address:'Невский проспект, 1'}],total:21});
const page2=C.AssociationLocationsResponse.parse({items:[{id:id(4),name:'Вторая локация',address:'Улица Мира, 2'}],total:21});
const empty=C.AssociationLocationsResponse.parse({items:[],total:0});
const long=C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'ОченьДлинноеНазвание'.repeat(25),address:'Адрес с кириллицей '.repeat(15)}],total:1});
const makeView=(application,actions,suspended=false,longName=false)=>C.AssociationViewResponse.parse({application,location:{id:id(3),name:longName?long.items[0].name:'Студия на Невском'},practitioner:{id:id(1),name:'Анна Смирнова'},ownerName:'Пространство',permittedActions:actions,processingSuspended:suspended});
const views={};
for(const action of Object.keys(labels)){
 views[action]=makeView(appFor(action),[action]);
 views[action+'-done']=makeView(changed[action],[]);
}
views.none=makeView(baseApp,[]);
views.all=makeView(baseApp,Object.keys(labels));
views.owner=makeView(baseApp,['approve','reject']);
views['suspended-pending']=makeView(baseApp,[],true);
views['suspended-revoke']=makeView(approvedApp,['revoke'],true);
views['suspended-leave']=makeView(approvedApp,['leave'],true);
views.long=makeView(baseApp,['reject'],false,true);
views.reapplied=makeView(reapplied,['withdraw']);
const listFor=(items,total=items.length)=>C.AssociationListResponse.parse({items:items.map(a=>({...a,locationName:'Студия на Невском',practitionerName:'Анна Смирнова'})),total});
for(const a of [baseApp,approvedApp,...Object.values(changed),reapplied]) listFor([a],47);
listFor([changed.reject,reapplied]);
const errors=Object.fromEntries([401,403,409,503].map(status=>[status,C.ApiError.parse({error:{code:status===409?'ASSOCIATION_CONFLICT':'FIXTURE_'+status,message:'Контрольная ошибка '+status}})]));
const results=[],requests=[],unexpected=[],runtime=[],resources=[];
let web,staticServer,browser;
const storyRoot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const filter=process.env.K17B_CASES?JSON.parse(process.env.K17B_CASES):null;
async function waitUntil(fn){for(let i=0;i<400;i++){if(fn())return;await new Promise(r=>setTimeout(r,20));}throw new Error('Condition timeout');}
try{
 web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
 const base='http://127.0.0.1:'+web.httpServer.address().port;
 staticServer=createServer(async(req,res)=>{try{const file=resolve(storyRoot,'.'+new URL(req.url,'http://localhost').pathname);assert.ok(file.startsWith(storyRoot+'/'));res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
 await new Promise(done=>staticServer.listen(0,'127.0.0.1',done));
 const storyBase='http://127.0.0.1:'+staticServer.address().port;
 browser=await chromium.launch({headless:true});
 async function scenario(name,config,fn){
  if(filter&&!filter.includes(name))return;
  const c={view:views[config.action??'owner'],role:'owner',postCount:0,readLocations:0,held:false,removeActions:false,stale:false,second:false,...config};
  const context=await browser.newContext({viewport:{width:c.width??1440,height:c.width===390?844:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
  let page;
  try{
   await context.route('**/*',route=>{const u=new URL(route.request().url());if([base,storyBase].includes(u.origin)&&!u.pathname.startsWith('/api/'))return route.continue();unexpected.push({name,method:route.request().method(),path:u.pathname});return route.abort();});
   await context.route('**/api/v1/**',async route=>{
    const request=route.request(),u=new URL(request.url()),method=request.method();
    const entry={name,method,path:u.pathname+u.search};requests.push(entry);
    const fulfill=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    try{
     if(method==='GET'&&u.pathname==='/api/v1/auth/sessions/current')return fulfill(c.guest?errors[401]:accounts[c.second?'second':c.role],c.guest?401:200);
     if(method==='GET'&&u.pathname==='/api/v1/associations/locations'){
      c.readLocations++;assert.equal(u.searchParams.get('limit'),'20');
      if(c.locationsDelay)await new Promise(r=>setTimeout(r,700));
      if(c.locationsError&&c.readLocations===1)return fulfill(errors[503],503);
      const data=c.stale||c.empty?empty:c.long?long:Number(u.searchParams.get('offset'))>0?(c.emptyPage?empty:page2):locations;
      return fulfill(C.AssociationLocationsResponse.parse(data));
     }
     if(method==='GET'&&u.pathname==='/api/v1/associations'){
      assert.equal(u.searchParams.get('limit'),'20');
      return fulfill(listFor(c.reapply?[changed.reject,...(c.submitted?[reapplied]:[])]:[c.view.application],c.total??47));
     }
     if(method==='GET'&&/^\/api\/v1\/associations\/[^/]+\/view$/.test(u.pathname)){
      let view=c.reapply?(u.pathname.includes(id(6))?views.reapplied:views['reject-done']):c.view;
      if(c.removeActions)view={...view,permittedActions:[]};
      return fulfill(C.AssociationViewResponse.parse(view));
     }
     if(method==='POST'&&u.pathname==='/api/v1/associations'){
      const body=C.SubmitAssociationApplicationRequest.parse(request.postDataJSON());
      assert.equal(body.locationId,c.expectedLocation??id(3));
      entry.body=body;c.postCount++;
      if(c.hold){c.held=true;await new Promise(resolve=>{c.release=resolve;});}
      if(c.postError&&c.postCount===1)return fulfill(errors[c.postError],c.postError);
      c.submitted=true;return fulfill(reapplied);
     }
     if(method==='POST'&&c.action&&u.pathname==='/api/v1/associations/'+id(5)+'/'+c.action){
      const body=request.postDataJSON();assert.deepEqual(body,c.action==='approve'?{}:{reason});
      entry.body=body;c.postCount++;
      if(c.hold){c.held=true;await new Promise(resolve=>{c.release=resolve;});}
      if(c.postError&&c.postCount===1)return fulfill(errors[c.postError],c.postError);
      c.view=views[c.action+'-done'];return fulfill(changed[c.action]);
     }
     throw new Error('Unexpected API '+method+' '+u.pathname);
    }catch(error){unexpected.push({name,message:error.message});await route.abort();}
   });
   page=await context.newPage();page.setDefaultTimeout(10000);
   page.on('pageerror',e=>runtime.push({name,message:e.message}));
   page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))resources.push({name,status:r.status(),url:r.url()});});
   await fn(page,c,base,storyBase);
   results.push({name,status:'PASS',posts:c.postCount});
  }catch(error){results.push({name,status:'FAIL',error:error.message,stack:error.stack,posts:c.postCount});}
  finally{c.release?.();await context.close();console.log(JSON.stringify(results.at(-1)));}
 }
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 const detail=async(p,base)=>{await p.goto(base+'/associations/'+id(5)+'?offset=7');await p.getByRole('heading',{name:'История заявки',exact:true}).waitFor();};
 const open=async(p,action)=>{await button(p,labels[action]).click();await button(p,'Подтвердить').waitFor();};
 const reasonInput=p=>p.getByLabel('Причина (видна обеим сторонам)',{exact:true});
 const noOverflow=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const choose=async(p,name='Студия на Невском — Невский проспект, 1')=>{await p.getByRole('combobox').click();await p.getByRole('option',{name,exact:true}).click();};
 const refreshFocus=async p=>{await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});window.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});window.dispatchEvent(new Event('visibilitychange'));});};
 for(const action of Object.keys(labels))await scenario('transition '+action,{action,role:['withdraw','leave'].includes(action)?'practitioner':'owner',hold:true},async(p,c,base)=>{
  await detail(p,base);await open(p,action);
  assert.equal(await reasonInput(p).count(),action==='approve'?0:1);
  await button(p,'Отмена').click();assert.equal(c.postCount,0);
  await open(p,action);
  if(action!=='approve'){assert.equal(await button(p,'Подтвердить').isDisabled(),true);await reasonInput(p).fill(' \n ');assert.equal(await button(p,'Подтвердить').isDisabled(),true);assert.equal(c.postCount,0);await reasonInput(p).fill(reason);}
  await button(p,'Подтвердить').focus();await p.keyboard.press('Enter');
  await waitUntil(()=>c.held);await p.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Отмена'&&b.disabled));assert.equal(c.postCount,1);
  assert.equal(await button(p,'Отмена').isDisabled(),true);assert.equal(await button(p,labels[action]).isDisabled(),true);assert.equal(await button(p,'Подтвердить').isDisabled(),true);
  if(action!=='approve')assert.equal(await reasonInput(p).isDisabled(),true);
  const rect=await button(p,'Подтвердить').boundingBox();await p.mouse.dblclick(rect.x+rect.width/2,rect.y+rect.height/2);await p.keyboard.press('Enter');await p.locator('form').evaluate(form=>form.requestSubmit());
  assert.equal(c.postCount,1);c.release();
  await p.getByText('Действие выполнено',{exact:true}).waitFor();assert.equal(await button(p,'Подтвердить').count(),0);
  const history=p.getByRole('region',{name:'История заявки',exact:true});assert.ok((await history.textContent()).includes('12:30:00 UTC'));
  if(action!=='approve')assert.ok((await history.textContent()).includes(reason.trim()));
  assert.equal(await history.locator('img').count(),0);
  await p.getByText(stateLabels[targets[action]],{exact:true}).first().waitFor();
 });
 for(const status of [409,403,503])await scenario('transition error '+status,{action:'reject',postError:status},async(p,c,base)=>{
  await detail(p,base);await open(p,'reject');await reasonInput(p).fill(reason);await button(p,'Подтвердить').click();
  await p.getByRole('alert').filter({hasText:'Контрольная ошибка '+status}).waitFor();
  assert.ok((await p.getByRole('alert').textContent()).includes('Обновите заявку'));assert.equal(c.postCount,1);
  assert.equal(await reasonInput(p).inputValue(),reason);
  if(status===503){await button(p,'Подтвердить').click();await p.getByText('Действие выполнено',{exact:true}).waitFor();assert.equal(c.postCount,2);}
  else{c.removeActions=true;await button(p,'Обновить заявку').click();await button(p,'Подтвердить').waitFor({state:'detached'});assert.equal(c.postCount,1);}
 });
 for(const [name,view,role] of [['admin empty',views.none,'admin'],['admin supplied',views.all,'admin'],['suspended pending',views['suspended-pending'],'owner'],['suspended revoke',views['suspended-revoke'],'owner'],['suspended leave',views['suspended-leave'],'practitioner']])await scenario(name,{view,role},async(p,c,base)=>{
  await detail(p,base);for(const [action,label]of Object.entries(labels))assert.equal(await button(p,label).count(),view.permittedActions.includes(action)?1:0);
 });
 for(const role of ['owner','practitioner','admin'])await scenario('list role '+role,{role},async(p,c,base)=>{
  await p.goto(base+'/associations?offset=7&keep=yes');await p.getByText('Всего: 47',{exact:true}).waitFor();
  assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),role==='practitioner'?1:0);
  await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).click();
  await p.waitForURL('**/'+id(5)+'?offset=7');await p.getByRole('heading',{name:'История заявки',exact:true}).waitFor();assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),0);
  await p.getByRole('link',{name:'Все заявки',exact:true}).click();await p.waitForURL('**/associations?offset=7');
 });
 await scenario('guest guard',{guest:true},async(p,c,base)=>{await p.goto(base+'/associations');await p.waitForURL('**/login**');assert.equal(await p.getByRole('region',{name:'Новая заявка',exact:true}).count(),0);});
 await scenario('submit pagination and success',{role:'practitioner',hold:true,expectedLocation:id(4)},async(p,c,base)=>{
  await p.goto(base+'/associations?offset=7&keep=yes');const section=p.getByRole('region',{name:'Новая заявка',exact:true});await choose(p);
  await section.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();
  assert.ok(p.url().endsWith('offset=7&keep=yes'));assert.equal(await button(p,'Подать заявку').isDisabled(),true);
  await choose(p,'Вторая локация — Улица Мира, 2');await button(p,'Подать заявку').click();await waitUntil(()=>c.held);await p.waitForFunction(()=>document.querySelector('[role=combobox]')?.disabled);
  assert.equal(await p.getByRole('combobox').isDisabled(),true);assert.equal(await button(p,'Подать заявку').isDisabled(),true);
  await p.keyboard.press('Enter');assert.equal(c.postCount,1);c.release();
  await p.getByRole('link',{name:'Открыть историю',exact:true}).waitFor();assert.ok((await p.getByRole('link',{name:'Открыть историю',exact:true}).getAttribute('href')).endsWith(id(6)));
  await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();assert.equal(await section.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);
 });
 await scenario('submit conflict',{role:'practitioner',postError:409},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);await button(p,'Подать заявку').click();await p.getByRole('alert').filter({hasText:'Контрольная ошибка 409'}).waitFor();assert.equal(await p.getByRole('link',{name:'Открыть историю',exact:true}).count(),0);assert.equal(c.postCount,1);
 });
 for(const mode of ['empty','emptyPage','locationsError','locationsDelay'])await scenario('locations '+mode,{role:'practitioner',[mode]:true},async(p,c,base)=>{
  await p.goto(base+'/associations');const section=p.getByRole('region',{name:'Новая заявка',exact:true});
  if(mode==='locationsDelay'){await section.getByRole('status').filter({hasText:'Загрузка локаций…'}).waitFor();await p.getByRole('combobox').waitFor();}
  if(mode==='locationsError'){await section.getByRole('alert').waitFor();await section.getByRole('button',{name:'Повторить',exact:true}).click();await p.getByRole('combobox').waitFor();}
  if(mode==='emptyPage'){await section.getByRole('button',{name:'Далее',exact:true}).click();}
  if(mode==='empty'||mode==='emptyPage'){await section.getByText('Доступных локаций нет. Ожидающие заявки и действующие связи исключены.',{exact:true}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);}
 });
 await scenario('stale selected location after refetch',{role:'practitioner'},async(p,c,base)=>{
  await p.clock.install();await p.goto(base+'/associations');await choose(p);const reads=c.readLocations;c.stale=true;await p.clock.fastForward(31001);await p.evaluate(()=>{window.dispatchEvent(new Event('offline'));window.dispatchEvent(new Event('online'));});await waitUntil(()=>c.readLocations>reads);
  await p.getByText('Доступных локаций нет. Ожидающие заявки и действующие связи исключены.',{exact:true}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);assert.equal(c.postCount,0);
 });
 await scenario('actor switch clears selection',{role:'practitioner'},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);const reads=c.readLocations;c.second=true;await refreshFocus(p);await waitUntil(()=>c.readLocations>reads);
  await p.getByRole('combobox').filter({hasText:'Выберите локацию'}).waitFor();assert.equal(await button(p,'Подать заявку').isDisabled(),true);
 });
 await scenario('reapply distinct history',{role:'practitioner',reapply:true},async(p,c,base)=>{
  await p.goto(base+'/associations');await choose(p);await button(p,'Подать заявку').click();await p.getByRole('link',{name:'Открыть историю',exact:true}).click();await p.waitForURL('**/'+id(6));
  const history=p.getByRole('region',{name:'История заявки',exact:true});await history.waitFor();assert.equal(await history.locator('li').count(),1);
  await p.getByRole('link',{name:'Все заявки',exact:true}).click();await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).nth(1).waitFor();
  await p.getByRole('link',{name:'Студия на Невском · Анна Смирнова',exact:true}).first().click();await p.waitForURL('**/'+id(5)+'?offset=0');await history.waitFor();assert.equal(await history.locator('li').count(),2);assert.ok((await history.textContent()).includes(reason.trim()));
 });
 for(const width of [1440,390])await scenario('keyboard long layout '+width,{role:'practitioner',width,long:true,view:views.long},async(p,c,base)=>{
  await p.goto(base+'/associations');const combo=p.getByRole('combobox');await combo.focus();await p.keyboard.press('ArrowDown');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');await p.getByRole('listbox').waitFor({state:'detached'});await combo.focus();await p.keyboard.press('Space');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await noOverflow(p);
  await detail(p,base);await button(p,'Отклонить').focus();await p.keyboard.press('Space');await reasonInput(p).fill(reason);await p.keyboard.press('Tab');assert.equal(await button(p,'Подтвердить').evaluate(el=>el===document.activeElement),true);await noOverflow(p);
  if(width===1440)await p.screenshot({path:'.cache/plan0063/K17b-association-forms.png',fullPage:true});
 });
 const entries=Object.values(JSON.parse(await readFile(storyRoot+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/AssociationForms'||e.title==='TakeRoom/Associations'&&['Owner','Submit'].includes(e.name)));
 assert.equal(entries.length,20);
 for(const entry of entries)await scenario('story '+entry.name,{role:'owner'},async(p,c,base,storyBase)=>{
  await p.goto(storyBase+'/iframe.html?id='+entry.id+'&viewMode=story');await p.locator('#storybook-root').waitFor();if(entry.name==='No Actions')await p.locator('#storybook-root > div').waitFor({state:'attached'});else await p.waitForFunction(()=>document.querySelector('#storybook-root')?.textContent.trim().length>0);
  if(entry.title!=='TakeRoom/Anthropic/AssociationForms')return;
  const root=p.locator('#storybook-root');
  if(entry.name==='Error'){await root.getByRole('button',{name:'Одобрить',exact:true}).click();await root.getByRole('button',{name:'Подтвердить',exact:true}).click();await root.getByRole('alert').waitFor();}
  if(entry.name==='Success'){await root.getByRole('button',{name:'Одобрить',exact:true}).click();await root.getByRole('button',{name:'Подтвердить',exact:true}).click();await root.getByText('Действие выполнено',{exact:true}).waitFor();}
  if(entry.name==='Submit Error'){await root.getByRole('button',{name:'Повторить',exact:true}).click();await root.getByRole('combobox').waitFor();}
  if(entry.name==='Long Reason')assert.ok((await root.locator('textarea').inputValue()).includes('Длинная причина'));
  assert.equal(requests.filter(r=>r.name==='story '+entry.name).length,0);
 });
 assert.equal(unexpected.length,0);assert.equal(runtime.length,0);assert.equal(resources.length,0);
} catch(error) { results.push({name:'aggregate',status:'FAIL',error:error.message}); }
finally {
 if(browser)await browser.close();if(web)await new Promise(r=>web.httpServer.close(r));if(staticServer)await new Promise(r=>staticServer.close(r));
 const evidence={results,requests,unexpected,runtime,resources,realWrites:0,postsByPath:requests.filter(r=>r.method==='POST').reduce((a,r)=>(a[r.path]=(a[r.path]??0)+1,a),{})};
 await appendFile(report,'\n## Browser run '+new Date().toISOString()+'\n\n~~~json\n'+JSON.stringify(evidence,null,2)+'\n~~~\n');
 console.log(JSON.stringify({pass:results.filter(r=>r.status==='PASS').length,fail:results.filter(r=>r.status==='FAIL').length,unexpected,runtime,resources}));
 if(results.some(r=>r.status==='FAIL')||unexpected.length||runtime.length||resources.length)process.exitCode=1;
}
~~~

## Browser run 2026-11-05T10:36:58.227Z

~~~json
{
  "results": [
    {
      "name": "stale selected location after refetch",
      "status": "PASS",
      "posts": 0
    }
  ],
  "requests": [
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations/locations?limit=20&offset=0"
    },
    {
      "name": "stale selected location after refetch",
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    }
  ],
  "unexpected": [],
  "runtime": [],
  "resources": [],
  "realWrites": 0,
  "postsByPath": {}
}
~~~

## Acceptance and limitations

Status: DONE for scoped K17b; parent K17/K19 acceptance remains with coordinator.
48 distinct cases PASS; initial browser run 40 PASS / 8 FAIL, targeted retry 7 PASS / 1 FAIL,
final stale-selected attempt 3 PASS. Only failed cases rerun. Initial extractor syntax failure
occurred before any browser or preflight; its launch history remains above.
All executed runs: unexpected API requests 0, runtime errors 0, resource errors 0, real API/DB writes 0.
Every POST was fulfilled in the route mock with checked method/path/body; counts below include failed attempts.
POST responses, session/list/view/locations/errors and long/suspended/reapply variants validated against
actual contracts before launch. Runtime route exceptions caught and recorded; results persisted in finally.
Stories use the production hooks/components and local QueryClient option overrides, not real backend calls.
Legacy Owner/Submit smoke passed without interaction/mutations; their old fixtures were preserved.

Synthetic window visibilitychange proves session callback/refetch/actor-key behavior, not native OS focus.
Synthetic offline/online plus Playwright clock proves stale cache replacement and invalid selection guard,
not a real network lifecycle. Reapply fixture retains old UUID/history and creates a distinct new UUID;
this proves UI response only, not DB lifecycle or backend invariants.
K19 remains responsible for integrated A07/A28/A29/public-association lifecycle acceptance.

Screenshot: .cache/plan0063/K17b-association-forms.png (1440 desktop, long title/reason, real built route);
visually inspected by implementer through SSH bytes. Form labels, native textarea, focus ring,
confirmation/cancel visible; no horizontal overflow. 390 layout/keyboard/long content also PASS.

## Source changes (eight files)
- apps/web/src/features/associations/ui/AssociationActions.tsx
- apps/web/src/features/associations/ui/AssociationActionForm.tsx
- apps/web/src/features/associations/ui/SubmitAssociation.tsx
- apps/web/src/features/associations/ui/AssociationLocationChoices.tsx
- apps/web/src/features/associations/ui/AssociationForms.module.css
- apps/web/src/features/associations/ui/AssociationForms.stories.js
- apps/web/src/pages/associations/AssociationsPage.tsx
- apps/web/src/pages/associations/AssociationsPage.module.css

Evidence: this report and .cache/plan0063/K17b-association-forms.png. No other files created.

## Gate and commands
All shell calls: shell=/bin/sh, login=false; direct ssh taskstree-local, single quoted remote command
starting cd -- /home/vladimir/Documents/TakeRoom. No Bash wrappers, VM project work or project/auth copies.
- Read AGENTS/rules/status/project/plan/K17a/K17b/ADR0057/lessons and installed component/query APIs.
- make -C prog sh with stdin pnpm exec prettier --write and the eight exact source files: PASS.
- Shared make -C prog check1: types PASS; scoped lint errors fixed (empty callbacks, missing global,
  function length). No rule suppression.
- Shared make -C prog check2: PASS (coordinator).
- Source review found export Error shadowing global Error; two constructors corrected to globalThis.Error.
- make -C prog sh with stdin pnpm exec eslint apps/web/src/features/associations/ui/AssociationForms.stories.js: PASS.
- Shared web build / Storybook build: PASS (coordinator, B08 final frozen source before browser).
- Manifest .cache/plan0063/B08-source-sha256.json, 563 files,
  digest 3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa.
- Browser execution: python3 reads the recorded inline script from this report, sends
  node --input-type=module heredoc through make -C prog sh. Script v1 full run; v2 K17B_CASES selects
  the eight recorded failures; v3 selects only stale selected location after refetch.
  Both ephemeral servers, browser contexts and browser closed in finally; no proxy and no real writes.
- Scoped git diff --check: PASS. Preserved hashes and scoped newline/trailing whitespace: checked below.
- No full suite, legacy DB probes, dependency/config/API/DB changes, commit/push/reset/restore/clean.

## Intercepted POST totals across all attempts

~~~json
{
  "/api/v1/associations/10000000-0000-4000-8000-000000000005/approve": 1,
  "/api/v1/associations/10000000-0000-4000-8000-000000000005/reject": 6,
  "/api/v1/associations/10000000-0000-4000-8000-000000000005/withdraw": 1,
  "/api/v1/associations/10000000-0000-4000-8000-000000000005/revoke": 2,
  "/api/v1/associations/10000000-0000-4000-8000-000000000005/leave": 2,
  "/api/v1/associations": 4
}
~~~

Final preserved SHA256: 14/14 unchanged. Four new text files final newline/trailing whitespace: PASS.
