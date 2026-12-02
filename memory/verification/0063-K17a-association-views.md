# K17a — association views
Date: 2026-11-05. Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
Status: DONE for K17a scoped migration; source and browser acceptance completed on B07 frozen revision.

## Scope
- apps/web/src/features/associations/ui/AssociationList.tsx
- apps/web/src/features/associations/ui/AssociationPagination.tsx
- apps/web/src/features/associations/ui/AssociationDetail.tsx
- apps/web/src/features/associations/ui/AssociationDetailView.tsx
- apps/web/src/features/associations/ui/AssociationHistory.tsx
- apps/web/src/features/associations/ui/AssociationViews.module.css
- apps/web/src/features/associations/ui/AssociationViews.stories.js
- memory/verification/0063-K17a-association-views.md
- .cache/plan0063/K17a-association-detail.png

## Source review
Scoped initial git status clean. Seven states, seven events, existing eventTime UTC formatter,
history order/keys/escaped text, actorId query keys, arbitrary offsets, optional name fallback,
native links and permittedActions composition preserved. Action forms and outer page remain K17b.
No API/DB/dependency/config changes, commits or real writes.
New stories use production views with schema-parsed UUID/millisecond fixtures.
Source review does not establish browser acceptance or A28 lifecycle mutation acceptance.

## Commands
Every command uses direct ssh taskstree-local with remote cd -- /home/vladimir/Documents/TakeRoom;
shell=/bin/sh, login=false.
- hostname && pwd: verified above.
- git -C prog status --short -- apps/web/src/features/associations: initially clean.
- make -C prog sh, stdin pnpm exec prettier --write followed by the seven scoped source paths: PASS.
- git -C prog diff --check -- apps/web/src/features/associations/ui: PASS.
- Shared check2/web/Storybook builds: PASS, coordinator B07 revision below.
- Inline browser: PASS after two harness corrections below. No legacy DB probe or full suite run.

## Preserved SHA256 (before implementation)
Checked at source stage; unchanged baseline:
```text
eff796ab4b53699893158b2967bc6b8666007835b20c69a870f0f8f34bbde5b5  apps/web/src/features/associations/model/labels.ts
f86ab602a945716c40fc43447cf7348cde516155e826e44ebad951c301cf2110  apps/web/src/features/associations/model/use-associations.ts
b5d6f3ef831ebe6ab26a4af482964dde3891ab63da095f8894dd7995a3a19e49  apps/web/src/features/associations/api/associations.ts
7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914  packages/contracts/src/associations.ts
dd26bc605e6b6bf06def89c40381ffe078d4e2f96c3953bd199723f7945778af  apps/web/src/features/associations/ui/AssociationActions.tsx
8067992a9ec4eb7d50ee03c4654719c82a9dce3daa667f5819093e3c21511bf2  apps/web/src/features/associations/ui/AssociationActionForm.tsx
dd39b3740d66736c5dc93a5c0b363d23c5af7bc0b3b1267997a61d8ed493c046  apps/web/src/features/associations/ui/SubmitAssociation.tsx
b904bcee4f69ae33c2e6136dfa6ac9ed7a5992ae1960a017f722f99030ee461e  apps/web/src/features/associations/ui/AssociationLocationChoices.tsx
05508167f49999d2c71db0b8f5599122c98c69da9795074b6eb67ea6eb606bd2  apps/web/src/features/associations/ui/Associations.stories.js
ea7d3340c9d83ee388cd63c62ef5e0499c28325de12301c2a82541fab815e50d  apps/web/src/pages/associations/AssociationsPage.tsx
```

## Shared gate
B07 check2/web/Storybook PASS (coordinator), frozen manifest 547 files, digest 055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158.
## Inline probe command, attempt 1
Executed via make -C prog sh stdin, node --input-type=module:
```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
const req = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(req.resolve('vite'));
const C = await import(req.resolve('@app/contracts'));
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-11-05T12:30:00.000Z';
const states = ['pending','approved','rejected','withdrawn','revoked','left','closed'];
const labels = ['Ожидает решения','Связь одобрена','Отклонена','Отозвана','Одобрение отозвано','Мастер покинул локацию','Закрыта после удаления аккаунта'];
const actions = ['submitted','approved','rejected','withdrawn','revoked','left','account_deleted'];
const events = ['Заявка подана','Связь одобрена','Заявка отклонена','Заявка отозвана','Одобрение отозвано','Мастер покинул локацию','Аккаунт удалён'];
const reason = '<img src=x onerror=alert(1)> Кириллица & причина\n' + 'ДлинноеОбъяснение'.repeat(30);
const pair = { practitionerAccountId:id(1), ownerAccountId:id(2), locationId:id(3) };
const history = actions.map((action,index)=>({action, actorAccountId:index===0||index===3||index===5?id(1):index===6?id(4):id(2), at, reason:index<2?null:reason}));
const application = { id:id(5),pair,state:'pending',submittedAt:at,history };
const items = states.map((state,index)=>({...application,id:id(index+10),state,locationName:'Студия на Невском',practitionerName:'Анна Смирнова'}));
items.push({...application,id:id(30)});
const baseView = {application,location:{id:id(3),name:'Студия на Невском'},practitioner:{id:id(1),name:'Анна Смирнова'},ownerName:'Пространство',processingSuspended:false,permittedActions:['approve','reject']};
const views = Object.fromEntries(states.map(state=>[state,C.AssociationViewResponse.parse({...baseView,application:{...application,state},processingSuspended:true,permittedActions:state==='pending'?['approve','reject']:[]})]));
const locations = C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'Студия на Невском',address:'Невский проспект, 1'}],total:1});
const accounts = Object.fromEntries(['owner','practitioner','admin'].map((type,index)=>[type,C.AccountResponse.parse({id:id(index+1),type,email:type+'@example.test',status:'active'})]));
const list = offset=>C.AssociationListResponse.parse({items:offset>=27?[]:offset===20?items.slice(0,1):items,total:27});
for(const offset of [0,7,20,27,40])list(offset);
const errorBody = C.ApiError.parse({error:{code:'FIXTURE_READ',message:'Контрольная ошибка чтения'}});
C.AssociationViewResponse.parse(baseView);
for(const permittedActions of [['withdraw'],[],['approve','reject','withdraw','revoke','leave']]) C.AssociationViewResponse.parse({...baseView,permittedActions});
const results=[],apiRequests=[],unexpected=[],runtime=[],resources=[];
let web,server,browser;
const report='memory/verification/0063-K17a-association-views.md';
const storyRoot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(error){results.push({name,status:'FAIL',error:error.message});}console.log(JSON.stringify(results.at(-1)));}
try{
 web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
 const base='http://127.0.0.1:'+web.httpServer.address().port;
 server=createServer(async(request,response)=>{const file=resolve(storyRoot,'.'+new URL(request.url,'http://localhost').pathname);try{assert.ok(file.startsWith(storyRoot+'/'));const body=await readFile(file);response.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(body);}catch{response.writeHead(404).end();}});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const storyBase='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
 async function scenario(name,settings,fn){
  await check(name,async()=>{
   const context=await browser.newContext({viewport:{width:settings.width??1440,height:settings.width===390?844:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
   let readCount=0,detailCount=0;
   await context.route('**/*',route=>{const url=new URL(route.request().url());if([base,storyBase].includes(url.origin)&&!url.pathname.startsWith('/api/'))return route.continue();unexpected.push(route.request().method()+' '+url.pathname);return route.abort();});
   await context.route('**/api/v1/**',async route=>{
    const request=route.request(),url=new URL(request.url());
    apiRequests.push({scenario:name,method:request.method(),path:url.pathname+url.search});
    const fulfill=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    if(request.method()!=='GET'){unexpected.push(request.method()+' '+url.pathname);await route.abort();return;}
    if(url.pathname==='/api/v1/auth/sessions/current')return fulfill(settings.guest?errorBody:accounts[settings.role??'owner'],settings.guest?401:200);
    if(url.pathname==='/api/v1/associations/locations')return fulfill(locations);
    if(url.pathname==='/api/v1/associations'){
      readCount++;
      if(settings.listDelay)await new Promise(done=>setTimeout(done,700));
      if(settings.listError&&readCount===1)return fulfill(errorBody,503);
      assert.equal(url.searchParams.get('limit'),'20');
      return fulfill(list(Number(url.searchParams.get('offset'))));
    }
    if(url.pathname==='/api/v1/associations/'+id(5)+'/view'||/^\/api\/v1\/associations\/[a-f0-9-]+\/view$/.test(url.pathname)){
      detailCount++;
      if(settings.detailDelay)await new Promise(done=>setTimeout(done,700));
      if(settings.detailError&&detailCount===1)return fulfill(errorBody,settings.detailError);
      return fulfill(C.AssociationViewResponse.parse(settings.view??baseView));
    }
    unexpected.push(request.method()+' '+url.pathname);return route.abort();
   });
   const page=await context.newPage();page.setDefaultTimeout(10000);
   page.on('pageerror',error=>runtime.push({scenario:name,message:error.message}));
   page.on('response',response=>{if(response.status()>=400&&!response.url().includes('/api/v1/'))resources.push({scenario:name,status:response.status(),url:response.url()});});
   page.on('requestfailed',request=>{if(!request.url().includes('/api/v1/')&&request.failure()?.errorText!=='net::ERR_ABORTED')resources.push({scenario:name,failed:request.url()});});
   try{await fn(page,base,storyBase);}finally{await context.close();}
  });
 }
 const visible=(page,text)=>page.getByText(text,{exact:true}).waitFor();
 const detailPath='/associations/'+id(5);
 const noOverflow=async page=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await scenario('list seven states, fallback, UTC, keyboard links',{},async(page,base)=>{
  await page.goto(base+'/associations?offset=0&keep=yes');
  for(const label of labels)await visible(page,label);
  await visible(page,'Заявка 10000000 — названия недоступны');
  assert.ok((await page.locator('time').allTextContents()).every(text=>text.includes('12:30:00 UTC')));
  const link=page.getByRole('link',{name:'Студия на Невском · Анна Смирнова'}).first();
  assert.ok((await link.getAttribute('href')).endsWith('?offset=0'));
  await link.focus();assert.equal(await link.evaluate(node=>node===document.activeElement),true);
  await page.keyboard.press('Enter');await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  await page.goBack();await page.waitForURL('**/associations?offset=0&keep=yes');
  await noOverflow(page);
 });
 await scenario('offset20 last page, back0, query preservation',{},async(page,base)=>{
  await page.goto(base+'/associations?offset=0&keep=yes');await visible(page,'Всего: 27');
  await page.getByRole('button',{name:'Далее',exact:true}).click();await page.waitForURL('**offset=20&keep=yes');
  await page.waitForFunction(()=>document.querySelectorAll('time').length===1);
  assert.equal(await page.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Назад',exact:true}).click();await page.waitForURL('**offset=0&keep=yes');await visible(page,'Отклонена');
 });
 await scenario('arbitrary offset7 next27 back7 and back0',{},async(page,base)=>{
  await page.goto(base+'/associations?offset=7&keep=yes');await visible(page,'Всего: 27');
  await page.getByRole('button',{name:'Далее',exact:true}).click();await page.waitForURL('**offset=27&keep=yes');await visible(page,'Заявок пока нет');
  await page.getByRole('button',{name:'Назад',exact:true}).click();await page.waitForURL('**offset=7&keep=yes');await visible(page,'Отклонена');
  await page.getByRole('button',{name:'Назад',exact:true}).click();await page.waitForURL('**offset=0&keep=yes');
 });
 await scenario('empty offset40 reset0; invalid fallback',{},async(page,base)=>{
  await page.goto(base+'/associations?offset=40&keep=yes');await visible(page,'Заявок пока нет');
  await page.getByRole('button',{name:'В начало списка',exact:true}).click();await page.waitForURL('**offset=0&keep=yes');await visible(page,'Отклонена');
  await page.goto(base+'/associations?offset=invalid');await visible(page,'Отклонена');
  assert.equal(await page.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);
 });
 await scenario('list pending',{listDelay:true},async(page,base)=>{await page.goto(base+'/associations');await visible(page,'Загрузка заявок…');await visible(page,'Отклонена');});
 await scenario('list error explicit retry',{listError:true},async(page,base)=>{await page.goto(base+'/associations');await visible(page,'Контрольная ошибка чтения');await page.getByRole('button',{name:'Повторить',exact:true}).click();await visible(page,'Отклонена');});
 await scenario('detail pending',{detailDelay:true},async(page,base)=>{await page.goto(base+detailPath);await visible(page,'Загрузка заявки…');await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();});
 for(const status of [403,404,503])await scenario('detail '+status+' private error and retry',{detailError:status},async(page,base)=>{
  await page.goto(base+detailPath);await visible(page,'Контрольная ошибка чтения');assert.equal(await page.getByRole('heading',{name:'История заявки',exact:true}).count(),0);assert.equal(await page.getByText('Анна Смирнова',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Повторить',exact:true}).click();await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  const count=apiRequests.filter(r=>r.scenario==='detail '+status+' private error and retry'&&r.path.endsWith('/view')).length;
  const response=page.waitForResponse(r=>r.url().endsWith('/view'));await page.getByRole('button',{name:'Обновить заявку',exact:true}).click();await response;
  assert.equal(apiRequests.filter(r=>r.scenario==='detail '+status+' private error and retry'&&r.path.endsWith('/view')).length,count+1);
 });
 for(const role of ['owner','practitioner','admin'])await scenario(role+' permitted actions and list', {role,view:{...baseView,permittedActions:role==='owner'?['approve','reject']:role==='practitioner'?['withdraw']:[]}},async(page,base)=>{
  await page.goto(base+'/associations');await visible(page,'Отклонена');
  if(role==='practitioner')await page.getByRole('heading',{name:'Подать заявку в локацию',exact:true}).waitFor();
  await page.goto(base+detailPath+'?offset=7');await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  for(const [action,label]of Object.entries({approve:'Одобрить',reject:'Отклонить',withdraw:'Отозвать заявку',revoke:'Отозвать одобрение',leave:'Покинуть локацию'})){
   const expected=role==='owner'?['approve','reject']:role==='practitioner'?['withdraw']:[];
   assert.equal(await page.getByRole('button',{name:label,exact:true}).count(),expected.includes(action)?1:0);
  }
  if(role==='owner'){await page.getByRole('button',{name:'Отклонить',exact:true}).click();await page.getByLabel('Причина (видна обеим сторонам)').waitFor();await page.getByRole('button',{name:'Отмена',exact:true}).click();}
  await page.getByRole('link',{name:'Все заявки',exact:true}).click();await page.waitForURL('**/associations?offset=7');
 });
 await scenario('guest guard',{guest:true},async(page,base)=>{await page.goto(base+detailPath);await page.waitForURL('**/login**');assert.equal(await page.getByRole('heading',{name:'История заявки',exact:true}).count(),0);});
 for(const state of states)await scenario('detail state '+state,{view:views[state]},async(page,base)=>{
  await page.goto(base+detailPath);await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  assert.equal(await page.getByText('Обработка приостановлена:',{exact:false}).count(),state==='pending'?1:0);
  const ticket=page.locator('section').filter({has:page.getByRole('heading',{name:'Студия на Невском · Анна Смирнова',exact:true})});
  await ticket.getByText(labels[states.indexOf(state)],{exact:true}).waitFor();
 });
 for(const width of [1440,390])await scenario('history UTC escaped reasons order and layout '+width,{width,view:{...baseView,application:{...application,state:'closed'},permittedActions:[]}},async(page,base)=>{
  await page.goto(base+detailPath);const region=page.getByRole('region',{name:'История заявки',exact:true});await region.waitFor();
  const rows=region.locator('li');assert.equal(await rows.count(),7);
  for(let i=0;i<7;i++){assert.ok((await rows.nth(i).textContent()).includes(events[i]));assert.ok((await rows.nth(i).textContent()).includes('12:30:00 UTC'));if(i>=2)assert.ok((await rows.nth(i).textContent()).includes(reason));}
  assert.equal(await region.locator('img').count(),0);
  assert.ok((await rows.nth(0).textContent()).includes('Участник: Анна Смирнова'));
  assert.ok((await rows.nth(1).textContent()).includes('Участник: Пространство'));
  assert.ok((await rows.nth(6).textContent()).includes('Участник: Администратор'));
  await noOverflow(page);
  if(width===1440){await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K17a-association-detail.png',fullPage:true});}
 });
 const entries=Object.values(JSON.parse(await readFile(storyRoot+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/AssociationViews'||e.title==='TakeRoom/Associations'&&['Owner','Submit'].includes(e.name)));
 assert.equal(entries.length,11);
 for(const width of [1440,390])for(const entry of entries)await scenario('story '+entry.id+' '+width,{width},async(page,base,storyBase)=>{
  await page.goto(storyBase+'/iframe.html?id='+entry.id+'&viewMode=story');
  const root=page.locator('#storybook-root');
  if(entry.name==='Loading')await root.getByText('Загрузка заявок…',{exact:true}).waitFor();
  else if(entry.name==='Empty')await root.getByRole('heading',{name:'Заявок пока нет',exact:true}).waitFor();
  else if(entry.name==='All States')await root.getByText('Отклонена',{exact:true}).waitFor();
  else if(entry.name==='Missing Names')await root.getByText('Заявка 10000000 — названия недоступны',{exact:true}).waitFor();
  else if(entry.name==='Submit')await root.getByRole('heading',{name:'Подать заявку в локацию',exact:true}).waitFor();
  else await root.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  await noOverflow(page);
 });
 await check('no unexpected requests or mutations',()=>{assert.deepEqual(unexpected,[]);assert.ok(apiRequests.every(r=>r.method==='GET'));});
 await check('zero JS and resource errors',()=>{assert.deepEqual(runtime,[]);assert.deepEqual(resources,[]);});
}catch(error){results.push({name:'probe setup/fatal',status:'FAIL',error:error.stack});}
finally{
 if(browser)await browser.close();
 if(server?.listening)await new Promise(done=>server.close(done));
 if(web)await new Promise(done=>web.httpServer.close(done));
 const counts={};for(const r of apiRequests)counts[r.method+' '+r.path]=(counts[r.method+' '+r.path]??0)+1;
 const result={results,requestCounts:counts,requestTotal:apiRequests.length,unexpected,runtime,resources,realWrites:0};
 await appendFile(report,'\n## Browser execution '+new Date().toISOString()+'\n\n```json\n'+JSON.stringify(result,null,2)+'\n```\n');
 console.log(JSON.stringify(result));
 if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
}
```

## Browser execution 2026-11-05T10:02:52.024Z

```json
{
  "results": [
    {
      "name": "list seven states, fallback, UTC, keyboard links",
      "status": "FAIL",
      "error": "locator.waitFor: Error: strict mode violation: getByText('Ожидает решения', { exact: true }) resolved to 2 elements:\n    1) <span data-tone=\"warning\" class=\"_badge_dwhoy_1\">…</span> aka getByText('Ожидает решения').first()\n    2) <span data-tone=\"warning\" class=\"_badge_dwhoy_1\">…</span> aka getByText('Ожидает решения').nth(1)\n\nCall log:\n  - waiting for getByText('Ожидает решения', { exact: true }) to be visible\n"
    },
    {
      "name": "offset20 last page, back0, query preservation",
      "status": "PASS"
    },
    {
      "name": "arbitrary offset7 next27 back7 and back0",
      "status": "FAIL",
      "error": "locator.click: Timeout 10000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Далее', exact: true })\n    - locator resolved to <button disabled type=\"button\" class=\"_button_1e9pp_1 _secondary_1e9pp_36 _md_1e9pp_56 \">Далее</button>\n  - attempting click action\n    2 × waiting for element to be visible, enabled and stable\n      - element is not enabled\n    - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is not enabled\n    - retrying click action\n      - waiting 100ms\n    19 × waiting for element to be visible, enabled and stable\n       - element is not enabled\n     - retrying click action\n       - waiting 500ms\n"
    },
    {
      "name": "empty offset40 reset0; invalid fallback",
      "status": "PASS"
    },
    {
      "name": "list pending",
      "status": "PASS"
    },
    {
      "name": "list error explicit retry",
      "status": "PASS"
    },
    {
      "name": "detail pending",
      "status": "PASS"
    },
    {
      "name": "detail 403 private error and retry",
      "status": "PASS"
    },
    {
      "name": "detail 404 private error and retry",
      "status": "PASS"
    },
    {
      "name": "detail 503 private error and retry",
      "status": "PASS"
    },
    {
      "name": "owner permitted actions and list",
      "status": "PASS"
    },
    {
      "name": "practitioner permitted actions and list",
      "status": "PASS"
    },
    {
      "name": "admin permitted actions and list",
      "status": "PASS"
    },
    {
      "name": "guest guard",
      "status": "PASS"
    },
    {
      "name": "detail state pending",
      "status": "PASS"
    },
    {
      "name": "detail state approved",
      "status": "PASS"
    },
    {
      "name": "detail state rejected",
      "status": "PASS"
    },
    {
      "name": "detail state withdrawn",
      "status": "PASS"
    },
    {
      "name": "detail state revoked",
      "status": "PASS"
    },
    {
      "name": "detail state left",
      "status": "PASS"
    },
    {
      "name": "detail state closed",
      "status": "PASS"
    },
    {
      "name": "history UTC escaped reasons order and layout 1440",
      "status": "PASS"
    },
    {
      "name": "history UTC escaped reasons order and layout 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--all-states 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--missing-names 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--empty 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--loading 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--owner 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--practitioner 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--administrator 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--suspended 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--history 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-associations--owner 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-associations--submit 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--all-states 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--missing-names 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--empty 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--loading 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--owner 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--practitioner 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--administrator 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--suspended 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-associationviews--history 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-associations--owner 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-associations--submit 390",
      "status": "PASS"
    },
    {
      "name": "no unexpected requests or mutations",
      "status": "PASS"
    },
    {
      "name": "zero JS and resource errors",
      "status": "PASS"
    }
  ],
  "requestCounts": {
    "GET /api/v1/auth/sessions/current": 54,
    "GET /api/v1/associations?limit=20&offset=0": 10,
    "GET /api/v1/associations?limit=20&offset=20": 1,
    "GET /api/v1/associations?limit=20&offset=7": 1,
    "GET /api/v1/associations?limit=20&offset=40": 1,
    "GET /api/v1/associations/10000000-0000-4000-8000-000000000005/view": 22,
    "GET /api/v1/associations/locations?limit=20&offset=0": 1
  },
  "requestTotal": 90,
  "unexpected": [],
  "runtime": [],
  "resources": [],
  "realWrites": 0
}
```

## Attempt 2: only two failed harness cases
Run1: 45 PASS, 2 FAIL. Duplicated pending badge requires presence .first locator; total27 makes offset7 next correctly disabled, use preflight schema-valid total47 for arbitrary-offset navigation. No source changes. Per-case attempt2 for these two only.
```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
const req = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(req.resolve('vite'));
const C = await import(req.resolve('@app/contracts'));
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = '2026-11-05T12:30:00.000Z';
const states = ['pending','approved','rejected','withdrawn','revoked','left','closed'];
const labels = ['Ожидает решения','Связь одобрена','Отклонена','Отозвана','Одобрение отозвано','Мастер покинул локацию','Закрыта после удаления аккаунта'];
const actions = ['submitted','approved','rejected','withdrawn','revoked','left','account_deleted'];
const events = ['Заявка подана','Связь одобрена','Заявка отклонена','Заявка отозвана','Одобрение отозвано','Мастер покинул локацию','Аккаунт удалён'];
const reason = '<img src=x onerror=alert(1)> Кириллица & причина\n' + 'ДлинноеОбъяснение'.repeat(30);
const pair = { practitionerAccountId:id(1), ownerAccountId:id(2), locationId:id(3) };
const history = actions.map((action,index)=>({action, actorAccountId:index===0||index===3||index===5?id(1):index===6?id(4):id(2), at, reason:index<2?null:reason}));
const application = { id:id(5),pair,state:'pending',submittedAt:at,history };
const items = states.map((state,index)=>({...application,id:id(index+10),state,locationName:'Студия на Невском',practitionerName:'Анна Смирнова'}));
items.push({...application,id:id(30)});
const baseView = {application,location:{id:id(3),name:'Студия на Невском'},practitioner:{id:id(1),name:'Анна Смирнова'},ownerName:'Пространство',processingSuspended:false,permittedActions:['approve','reject']};
const views = Object.fromEntries(states.map(state=>[state,C.AssociationViewResponse.parse({...baseView,application:{...application,state},processingSuspended:true,permittedActions:state==='pending'?['approve','reject']:[]})]));
const locations = C.AssociationLocationsResponse.parse({items:[{id:id(3),name:'Студия на Невском',address:'Невский проспект, 1'}],total:1});
const accounts = Object.fromEntries(['owner','practitioner','admin'].map((type,index)=>[type,C.AccountResponse.parse({id:id(index+1),type,email:type+'@example.test',status:'active'})]));
const list = offset=>C.AssociationListResponse.parse({items:offset>=27?[]:offset===20?items.slice(0,1):items,total:27});
for(const offset of [0,7,20,27,40])list(offset);
for(const offset of [0,7,27])C.AssociationListResponse.parse({items:offset>=27?items.slice(0,1):items,total:47});
const errorBody = C.ApiError.parse({error:{code:'FIXTURE_READ',message:'Контрольная ошибка чтения'}});
C.AssociationViewResponse.parse(baseView);
for(const permittedActions of [['withdraw'],[],['approve','reject','withdraw','revoke','leave']]) C.AssociationViewResponse.parse({...baseView,permittedActions});
const results=[],apiRequests=[],unexpected=[],runtime=[],resources=[];
let web,server,browser;
const report='memory/verification/0063-K17a-association-views.md';
const storyRoot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(error){results.push({name,status:'FAIL',error:error.message});}console.log(JSON.stringify(results.at(-1)));}
try{
 web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
 const base='http://127.0.0.1:'+web.httpServer.address().port;
 server=createServer(async(request,response)=>{const file=resolve(storyRoot,'.'+new URL(request.url,'http://localhost').pathname);try{assert.ok(file.startsWith(storyRoot+'/'));const body=await readFile(file);response.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(body);}catch{response.writeHead(404).end();}});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const storyBase='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
 async function scenario(name,settings,fn){
  if(!['list seven states, fallback, UTC, keyboard links','arbitrary offset7 next27 back7 and back0'].includes(name))return;
  await check(name,async()=>{
   const context=await browser.newContext({viewport:{width:settings.width??1440,height:settings.width===390?844:1000},timezoneId:'America/Los_Angeles',serviceWorkers:'block'});
   let readCount=0,detailCount=0;
   await context.route('**/*',route=>{const url=new URL(route.request().url());if([base,storyBase].includes(url.origin)&&!url.pathname.startsWith('/api/'))return route.continue();unexpected.push(route.request().method()+' '+url.pathname);return route.abort();});
   await context.route('**/api/v1/**',async route=>{
    const request=route.request(),url=new URL(request.url());
    apiRequests.push({scenario:name,method:request.method(),path:url.pathname+url.search});
    const fulfill=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    if(request.method()!=='GET'){unexpected.push(request.method()+' '+url.pathname);await route.abort();return;}
    if(url.pathname==='/api/v1/auth/sessions/current')return fulfill(settings.guest?errorBody:accounts[settings.role??'owner'],settings.guest?401:200);
    if(url.pathname==='/api/v1/associations/locations')return fulfill(locations);
    if(url.pathname==='/api/v1/associations'){
      readCount++;
      if(settings.listDelay)await new Promise(done=>setTimeout(done,700));
      if(settings.listError&&readCount===1)return fulfill(errorBody,503);
      assert.equal(url.searchParams.get('limit'),'20');
      const offset=Number(url.searchParams.get('offset'));
      return fulfill(settings.arbitrary?C.AssociationListResponse.parse({items:offset>=27?items.slice(0,1):items,total:47}):list(offset));
    }
    if(url.pathname==='/api/v1/associations/'+id(5)+'/view'||/^\/api\/v1\/associations\/[a-f0-9-]+\/view$/.test(url.pathname)){
      detailCount++;
      if(settings.detailDelay)await new Promise(done=>setTimeout(done,700));
      if(settings.detailError&&detailCount===1)return fulfill(errorBody,settings.detailError);
      return fulfill(C.AssociationViewResponse.parse(settings.view??baseView));
    }
    unexpected.push(request.method()+' '+url.pathname);return route.abort();
   });
   const page=await context.newPage();page.setDefaultTimeout(10000);
   page.on('pageerror',error=>runtime.push({scenario:name,message:error.message}));
   page.on('response',response=>{if(response.status()>=400&&!response.url().includes('/api/v1/'))resources.push({scenario:name,status:response.status(),url:response.url()});});
   page.on('requestfailed',request=>{if(!request.url().includes('/api/v1/')&&request.failure()?.errorText!=='net::ERR_ABORTED')resources.push({scenario:name,failed:request.url()});});
   try{await fn(page,base,storyBase);}finally{await context.close();}
  });
 }
 const visible=(page,text)=>page.getByText(text,{exact:true}).waitFor();
 const detailPath='/associations/'+id(5);
 const noOverflow=async page=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 await scenario('list seven states, fallback, UTC, keyboard links',{},async(page,base)=>{
  await page.goto(base+'/associations?offset=0&keep=yes');
  for(const label of labels)await page.getByText(label,{exact:true}).first().waitFor();
  await visible(page,'Заявка 10000000 — названия недоступны');
  assert.ok((await page.locator('time').allTextContents()).every(text=>text.includes('12:30:00 UTC')));
  const link=page.getByRole('link',{name:'Студия на Невском · Анна Смирнова'}).first();
  assert.ok((await link.getAttribute('href')).endsWith('?offset=0'));
  await link.focus();assert.equal(await link.evaluate(node=>node===document.activeElement),true);
  await page.keyboard.press('Enter');await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  await page.goBack();await page.waitForURL('**/associations?offset=0&keep=yes');
  await noOverflow(page);
 });
 await scenario('offset20 last page, back0, query preservation',{},async(page,base)=>{
  await page.goto(base+'/associations?offset=0&keep=yes');await visible(page,'Всего: 27');
  await page.getByRole('button',{name:'Далее',exact:true}).click();await page.waitForURL('**offset=20&keep=yes');
  await page.waitForFunction(()=>document.querySelectorAll('time').length===1);
  assert.equal(await page.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);
  await page.getByRole('button',{name:'Назад',exact:true}).click();await page.waitForURL('**offset=0&keep=yes');await visible(page,'Отклонена');
 });
 await scenario('arbitrary offset7 next27 back7 and back0',{arbitrary:true},async(page,base)=>{
  await page.goto(base+'/associations?offset=7&keep=yes');await visible(page,'Всего: 47');
  await page.getByRole('button',{name:'Далее',exact:true}).click();await page.waitForURL('**offset=27&keep=yes');await page.waitForFunction(()=>document.querySelectorAll('time').length===1);
  await page.getByRole('button',{name:'Назад',exact:true}).click();await page.waitForURL('**offset=7&keep=yes');await visible(page,'Отклонена');
  await page.getByRole('button',{name:'Назад',exact:true}).click();await page.waitForURL('**offset=0&keep=yes');
 });
 await scenario('empty offset40 reset0; invalid fallback',{},async(page,base)=>{
  await page.goto(base+'/associations?offset=40&keep=yes');await visible(page,'Заявок пока нет');
  await page.getByRole('button',{name:'В начало списка',exact:true}).click();await page.waitForURL('**offset=0&keep=yes');await visible(page,'Отклонена');
  await page.goto(base+'/associations?offset=invalid');await visible(page,'Отклонена');
  assert.equal(await page.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);
 });
 await scenario('list pending',{listDelay:true},async(page,base)=>{await page.goto(base+'/associations');await visible(page,'Загрузка заявок…');await visible(page,'Отклонена');});
 await scenario('list error explicit retry',{listError:true},async(page,base)=>{await page.goto(base+'/associations');await visible(page,'Контрольная ошибка чтения');await page.getByRole('button',{name:'Повторить',exact:true}).click();await visible(page,'Отклонена');});
 await scenario('detail pending',{detailDelay:true},async(page,base)=>{await page.goto(base+detailPath);await visible(page,'Загрузка заявки…');await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();});
 for(const status of [403,404,503])await scenario('detail '+status+' private error and retry',{detailError:status},async(page,base)=>{
  await page.goto(base+detailPath);await visible(page,'Контрольная ошибка чтения');assert.equal(await page.getByRole('heading',{name:'История заявки',exact:true}).count(),0);assert.equal(await page.getByText('Анна Смирнова',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Повторить',exact:true}).click();await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  const count=apiRequests.filter(r=>r.scenario==='detail '+status+' private error and retry'&&r.path.endsWith('/view')).length;
  const response=page.waitForResponse(r=>r.url().endsWith('/view'));await page.getByRole('button',{name:'Обновить заявку',exact:true}).click();await response;
  assert.equal(apiRequests.filter(r=>r.scenario==='detail '+status+' private error and retry'&&r.path.endsWith('/view')).length,count+1);
 });
 for(const role of ['owner','practitioner','admin'])await scenario(role+' permitted actions and list', {role,view:{...baseView,permittedActions:role==='owner'?['approve','reject']:role==='practitioner'?['withdraw']:[]}},async(page,base)=>{
  await page.goto(base+'/associations');await visible(page,'Отклонена');
  if(role==='practitioner')await page.getByRole('heading',{name:'Подать заявку в локацию',exact:true}).waitFor();
  await page.goto(base+detailPath+'?offset=7');await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  for(const [action,label]of Object.entries({approve:'Одобрить',reject:'Отклонить',withdraw:'Отозвать заявку',revoke:'Отозвать одобрение',leave:'Покинуть локацию'})){
   const expected=role==='owner'?['approve','reject']:role==='practitioner'?['withdraw']:[];
   assert.equal(await page.getByRole('button',{name:label,exact:true}).count(),expected.includes(action)?1:0);
  }
  if(role==='owner'){await page.getByRole('button',{name:'Отклонить',exact:true}).click();await page.getByLabel('Причина (видна обеим сторонам)').waitFor();await page.getByRole('button',{name:'Отмена',exact:true}).click();}
  await page.getByRole('link',{name:'Все заявки',exact:true}).click();await page.waitForURL('**/associations?offset=7');
 });
 await scenario('guest guard',{guest:true},async(page,base)=>{await page.goto(base+detailPath);await page.waitForURL('**/login**');assert.equal(await page.getByRole('heading',{name:'История заявки',exact:true}).count(),0);});
 for(const state of states)await scenario('detail state '+state,{view:views[state]},async(page,base)=>{
  await page.goto(base+detailPath);await page.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  assert.equal(await page.getByText('Обработка приостановлена:',{exact:false}).count(),state==='pending'?1:0);
  const ticket=page.locator('section').filter({has:page.getByRole('heading',{name:'Студия на Невском · Анна Смирнова',exact:true})});
  await ticket.getByText(labels[states.indexOf(state)],{exact:true}).waitFor();
 });
 for(const width of [1440,390])await scenario('history UTC escaped reasons order and layout '+width,{width,view:{...baseView,application:{...application,state:'closed'},permittedActions:[]}},async(page,base)=>{
  await page.goto(base+detailPath);const region=page.getByRole('region',{name:'История заявки',exact:true});await region.waitFor();
  const rows=region.locator('li');assert.equal(await rows.count(),7);
  for(let i=0;i<7;i++){assert.ok((await rows.nth(i).textContent()).includes(events[i]));assert.ok((await rows.nth(i).textContent()).includes('12:30:00 UTC'));if(i>=2)assert.ok((await rows.nth(i).textContent()).includes(reason));}
  assert.equal(await region.locator('img').count(),0);
  assert.ok((await rows.nth(0).textContent()).includes('Участник: Анна Смирнова'));
  assert.ok((await rows.nth(1).textContent()).includes('Участник: Пространство'));
  assert.ok((await rows.nth(6).textContent()).includes('Участник: Администратор'));
  await noOverflow(page);
  if(width===1440){await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K17a-association-detail.png',fullPage:true});}
 });
 const entries=Object.values(JSON.parse(await readFile(storyRoot+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/AssociationViews'||e.title==='TakeRoom/Associations'&&['Owner','Submit'].includes(e.name)));
 assert.equal(entries.length,11);
 for(const width of [1440,390])for(const entry of entries)await scenario('story '+entry.id+' '+width,{width},async(page,base,storyBase)=>{
  await page.goto(storyBase+'/iframe.html?id='+entry.id+'&viewMode=story');
  const root=page.locator('#storybook-root');
  if(entry.name==='Loading')await root.getByText('Загрузка заявок…',{exact:true}).waitFor();
  else if(entry.name==='Empty')await root.getByRole('heading',{name:'Заявок пока нет',exact:true}).waitFor();
  else if(entry.name==='All States')await root.getByText('Отклонена',{exact:true}).waitFor();
  else if(entry.name==='Missing Names')await root.getByText('Заявка 10000000 — названия недоступны',{exact:true}).waitFor();
  else if(entry.name==='Submit')await root.getByRole('heading',{name:'Подать заявку в локацию',exact:true}).waitFor();
  else await root.getByRole('heading',{name:'История заявки',exact:true}).waitFor();
  await noOverflow(page);
 });
 await check('no unexpected requests or mutations',()=>{assert.deepEqual(unexpected,[]);assert.ok(apiRequests.every(r=>r.method==='GET'));});
 await check('zero JS and resource errors',()=>{assert.deepEqual(runtime,[]);assert.deepEqual(resources,[]);});
}catch(error){results.push({name:'probe setup/fatal',status:'FAIL',error:error.stack});}
finally{
 if(browser)await browser.close();
 if(server?.listening)await new Promise(done=>server.close(done));
 if(web)await new Promise(done=>web.httpServer.close(done));
 const counts={};for(const r of apiRequests)counts[r.method+' '+r.path]=(counts[r.method+' '+r.path]??0)+1;
 const result={results,requestCounts:counts,requestTotal:apiRequests.length,unexpected,runtime,resources,realWrites:0};
 await appendFile(report,'\n## Browser execution '+new Date().toISOString()+'\n\n```json\n'+JSON.stringify(result,null,2)+'\n```\n');
 console.log(JSON.stringify(result));
 if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
}
```

## Browser execution 2026-11-05T10:03:33.969Z

```json
{
  "results": [
    {
      "name": "list seven states, fallback, UTC, keyboard links",
      "status": "PASS"
    },
    {
      "name": "arbitrary offset7 next27 back7 and back0",
      "status": "PASS"
    },
    {
      "name": "no unexpected requests or mutations",
      "status": "PASS"
    },
    {
      "name": "zero JS and resource errors",
      "status": "PASS"
    }
  ],
  "requestCounts": {
    "GET /api/v1/auth/sessions/current": 4,
    "GET /api/v1/associations?limit=20&offset=0": 1,
    "GET /api/v1/associations/10000000-0000-4000-8000-000000000010/view": 1,
    "GET /api/v1/associations?limit=20&offset=7": 1,
    "GET /api/v1/associations?limit=20&offset=27": 1
  },
  "requestTotal": 8,
  "unexpected": [],
  "runtime": [],
  "resources": [],
  "realWrites": 0
}
```

## Final outcome
- 47 unique browser checks PASS: run1 45 PASS / 2 harness FAIL; targeted run2 2 corrected cases PASS plus network/runtime guards PASS. Maximum attempts for each failed case: 2; other cases: 1.
- Two harness failures preserved above; no assertions weakened, source changed, or product failures hidden. Duplicate pending state is expected for the fallback fixture. total27 correctly disables next at offset7; total47 exercises offset7→27→7→0.
- 98 intercepted GET requests across both runs (90 + 8); zero mutations, unexpected requests, real API/DB writes, JS errors and resource errors.
- New 9 Storybook exports and old Owner/Submit: 22 views at 1440×1000 and 390×844 PASS.
- Actual app: three roles/guest guard, seven states, warning condition, server-provided actions, native keyboard link and Back, arbitrary offset/query preservation, pending/error/retry/refetch, seven-event UTC history under America/Los_Angeles, escaped reasons/long Cyrillic text and no horizontal overflow PASS.
- Screenshot inspected directly from local via SSH base64; ticket/history composition, preserved reasons, UTC and wrapping visible.
- All 10 preserved baseline hashes rechecked after browser: unchanged.
- Shared B07 check2/web/Storybook PASS accepted without rerunning shared builds; source unchanged after SOURCE_READY.
- Scope limitation: action forms/outer page/submit remain K17b. No transition/submission sent. Full A07/A28/A29 lifecycle and broader K19 residual acceptance are not claimed.

Screenshot SHA256: 12dee7f640f9fc9a14aaba982463a1aecb3881c712a46ecbd611cdd6ad84c5f2

## Final file verification commands
- git -C prog diff --check -- apps/web/src/features/associations/ui memory/verification/0063-K17a-association-views.md → PASS.
- make -C prog sh, stdin node --input-type=module checking the CSS/story/report files with text.endsWith('\n') and !/[\t ]+$/m.test(text) → PASS.
- SSH python3 stdin hashlib.sha256 comparison against the ten preserved hashes above → PASS (10/10).
- SSH base64 -w0 prog/.cache/plan0063/K17a-association-detail.png → image inspected without creating a VM copy.
