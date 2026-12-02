# K18a — accounts list verification

Date: 2026-11-05. Agent: k18a_implementation.
Host: vladimir-CompName. SSH cwd: /home/vladimir/Documents/TakeRoom. Git root: prog.
Status: Complete — scoped browser acceptance PASS on frozen B07 source; parent K18 remains incomplete.

## Scope and preservation

Eight source files from K18a only: AccountsBrowser.tsx/.module.css, AdminAccountTable.tsx/.module.css/.stories.js, AdminAccountFilters.tsx/.module.css, AdminAccountsPage.tsx.
Baseline target files clean; new targets absent. Full repository already dirty, retained.
readAccountQuery/accountQueryParams/formQuery byte-identical to HEAD baseline.
AdminAccountsPage from Registration through end byte-identical to baseline: selected/requested/draftEpoch, actor isolation, registration and dirty guard unchanged.
AccountLifecycle remains real production component in actions cell; create/edit/discard/page-shell legacy kit deferred to separate K18 tasks.
Anthropic table/toolbar adapted to AccountResponse: no mock names, photos, dates, sorting or mass actions. Exact offset +/-50 preserved including offset25.

## Source commands

All commands direct SSH taskstree-local, shell=/bin/sh, login=false, remote prefix cd -- /home/vladimir/Documents/TakeRoom.
- hostname && pwd: confirmed above.
- git -C prog status --short -- apps/web/src/pages/admin-accounts: clean before edits.
- make -C prog sh, stdin pnpm exec prettier --write followed by the eight source paths: PASS.
- git -C prog diff --check -- apps/web/src/pages/admin-accounts: PASS.
- Inline python3 source comparison and final-newline/trailing-space review: PASS (all eight files).
No check/build/browser run by this agent yet. No new tests or dependency/config/API/DB/Git mutations.

## Preserved SHA256

Before source edits; values retained for final comparison.

```text
b8ac2ea42d1618e9eaea9bc637ad81f45804dd330ded7979aaa908fac3823721  apps/web/src/features/admin-accounts/model/use-admin-accounts.ts
90b9d35a8168c8c0a7cf337d333d915c05177c1d8cc780da03d682dbada5e697  apps/web/src/features/admin-accounts/api/admin-accounts.ts
3d7fe423739e9ffb6ac47a5b17149297c8be79e5251c896ec171be01d7edda89  apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx
714d113f4fd27032aa72a5b40d7657dc9e5b4e094560f052c5939eb1e56ce847  apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx
6f45175fef1adb3020b6b644c2804c6b4b9784cabc91b67df47e185777fe2597  apps/web/src/features/account-lifecycle/ui/AccountLifecycle.tsx
ce3db385a423a60366ad12fc686f7e5390973a3cf296408fbbc42f9e63912c5d  apps/web/src/pages/admin-accounts/ui/DiscardAccountDraft.tsx
1df0b1839f9953bfddd8a6ce888951d850d1959972de4570ed08b28f7cc061f4  apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.module.css
cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8  packages/contracts/src/accounts.ts
```

## Browser
Pending GO; no runtime PASS claimed. Screenshot not yet created.

## Inline browser script (run 1)

```js
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { AccountResponse, AccountListResponse, AccountListQuery, ApiError, AccountLifecycleRequest, AccountLifecycleResponse } from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const { preview }=await import(require.resolve('vite'));
const report='memory/verification/0063-K18a-accounts-list.md';
const results=[], errors=[], unknown=[], routes=[], mutations=[];
const items=[
{id:'00000000-0000-4000-8000-000000000001',type:'owner',email:'owner@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000002',type:'practitioner',email:'practitioner@example.test',status:'blocked'},
{id:'00000000-0000-4000-8000-000000000003',type:'admin',email:'admin@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000004',type:'owner',email:'deleted@example.test',status:'deleted'}
].map(x=>AccountResponse.parse(x));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[2],type}));
const failure=ApiError.parse({error:{code:'FIXTURE',message:'Fixture failure'}});
for(const type of [undefined,'owner','practitioner','admin']) for(const status of [undefined,'active','blocked','deleted']){
 const query=AccountListQuery.parse({type,status,offset:0,limit:50});
 AccountListResponse.parse({items:items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status)),total:125});
}
AccountListResponse.parse({items:[],total:0});
const lifecycle=AccountLifecycleResponse.parse({accountId:items[0].id,status:'blocked',cancelledBookings:0});
let browser, server, sb;
const check=async(name,fn)=>{try{await fn();results.push({name,result:'PASS'});}catch(e){results.push({name,result:'FAIL',error:String(e)});throw e;}};
const table=p=>p.getByRole('table',{name:'Аккаунты',exact:true});
const filter=p=>p.getByRole('form',{name:'Фильтры аккаунтов'});
const next=p=>p.getByRole('button',{name:'Следующая страница',exact:true});
const prev=p=>p.getByRole('button',{name:'Предыдущая страница',exact:true});
const edit=(p,email)=>p.getByRole('button',{name:'Изменить '+email,exact:true});
async function open(width=1440, options={}){
 const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(!r.url().includes('/api/'))errors.push(r.url()+':'+r.failure()?.errorText);});
 const state={fail:false,delay:0,role:'admin',...options};
 await page.route('**/api/**',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   const send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(path==='/api/v1/auth/sessions/current'&&method==='GET')return state.role==='guest'?send(401,failure):send(200,sessions.find(x=>x.type===state.role));
   if(path==='/api/v1/admin/accounts'&&method==='GET'){
    const query=AccountListQuery.parse(Object.fromEntries(url.searchParams));routes.push(query);
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.fail)return send(503,failure);
    const empty=query.q==='empty';
    const filtered=items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status));
    return send(200,AccountListResponse.parse({items:empty?[]:filtered,total:empty?0:125}));
   }
   if(path==='/api/v1/admin/accounts/'+items[0].id+'/lifecycle'&&method==='POST'){
    mutations.push(AccountLifecycleRequest.parse(req.postDataJSON()));return send(200,lifecycle);
   }
   unknown.push({path,method});return send(500,failure);
  }catch(e){errors.push('route:'+String(e));await route.fulfill({status:500,contentType:'application/json',body:JSON.stringify(failure)});}
 });
 await page.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+'/admin/accounts'+(options.query??''));
 return {page,state};
}
async function ready(p){await table(p).waitFor();await p.getByText('Найдено аккаунтов: 125',{exact:true}).waitFor();}
async function choose(p,label,value){
 const combo=filter(p).getByRole('combobox',{name:new RegExp('^'+label)});
 await combo.click();await filter(p).getByRole('option',{name:value,exact:true}).click();
}
async function apply(p){await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/admin/accounts'),filter(p).getByRole('button',{name:'Применить фильтры'}).click()]);await table(p).waitFor();}
async function pageOffset(p,value,button){
 await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/admin/accounts'&&new URL(r.url()).searchParams.get('offset')===String(value)),button.click()]);
 await p.waitForFunction(v=>(new URL(location.href).searchParams.get('offset')??'0')===String(v),value);
 await table(p).waitFor();
}
async function dom(p){
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await table(p).locator('th[scope=col]').count(),5);
 assert.equal(await p.locator('[invalid],[describedby]').count(),0);
 assert.deepEqual(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return ids.filter((x,i)=>ids.indexOf(x)!==i);}),[]);
}
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});
 browser=await chromium.launch({headless:true});
 for(const width of [1440,390]){
  await check('list-layout-links-'+width,async()=>{
   const {page}=await open(width);try{await ready(page);await dom(page);
    assert.equal(await table(page).getByRole('row').count(),5);
    assert.equal(await table(page).getByRole('link',{name:'Холдинг '+items[0].email}).getAttribute('href'),'/admin/accounts/'+items[0].id+'/holding');
    assert.equal(await table(page).getByRole('link',{name:'Профиль '+items[1].email}).getAttribute('href'),'/admin/accounts/'+items[1].id+'/practitioner');
    const adminrow=table(page).getByRole('row').filter({hasText:items[2].email});
    assert.equal(await adminrow.getByRole('link').count(),0);assert.equal(await adminrow.getByRole('region').count(),0);
    assert.equal(await edit(page,items[3].email).count(),0);await page.getByText('Аккаунт удалён. История сохранена.',{exact:true}).waitFor();
    const area=page.getByRole('region',{name:'Таблица аккаунтов',exact:true});await area.focus();assert.equal(await area.evaluate(e=>e===document.activeElement),true);
    assert.notEqual(await area.evaluate(e=>getComputedStyle(e).outlineStyle),'none');
    await filter(page).getByLabel('Поиск по email').focus();await page.keyboard.press('Tab');await page.keyboard.press('ArrowDown');
    await filter(page).getByRole('listbox').waitFor();await page.keyboard.press('Escape');
    if(width===1440){await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K18a-accounts-list.png',fullPage:true});}
   }finally{await page.close();}
  });
 }
 await check('filters-all-values-trim-reset',async()=>{
  const {page}=await open();try{await ready(page);
   for(const [value,label] of [['owner','Хозяин'],['practitioner','Мастер'],['admin','Администратор']]){
    await choose(page,'Роль',label);await apply(page);assert.equal(new URL(page.url()).searchParams.get('type'),value);assert.equal(routes.at(-1).type,value);
   }
   await choose(page,'Роль','Все роли');
   for(const [value,label] of [['active','Активен'],['blocked','Заблокирован'],['deleted','Удалён']]){
    await choose(page,'Статус',label);await apply(page);assert.equal(new URL(page.url()).searchParams.get('status'),value);assert.equal(routes.at(-1).status,value);
   }
   await filter(page).getByLabel('Поиск по email').fill('  owner@example.test  ');await apply(page);
   assert.equal(routes.at(-1).q,'owner@example.test');
   await filter(page).getByRole('button',{name:'Сбросить фильтры'}).click();await page.waitForURL('**/admin/accounts');
   await ready(page);assert.equal(await filter(page).getByLabel('Поиск по email').inputValue(),'');
  }finally{await page.close();}
 });
 await check('offset25-75-25-0-50-100-last-url-back-refresh',async()=>{
  const {page,state}=await open(1440,{query:'?offset=25&type=owner'});try{await ready(page);
   await pageOffset(page,75,next(page));await pageOffset(page,25,prev(page));await pageOffset(page,0,prev(page));
   assert.equal(await prev(page).isDisabled(),true);
   state.delay=600;const response=page.waitForResponse(r=>new URL(r.url()).searchParams.get('offset')==='50');
   await next(page).click();await page.getByText('Загрузка аккаунтов…',{exact:true}).waitFor();assert.equal(await next(page).isDisabled(),true);assert.equal(await prev(page).isDisabled(),true);await response;state.delay=0;await ready(page);
   await pageOffset(page,100,next(page));assert.equal(await next(page).isDisabled(),true);
   await page.reload();await ready(page);assert.equal(new URL(page.url()).searchParams.get('offset'),'100');
   await page.goBack();await ready(page);assert.equal(new URL(page.url()).searchParams.get('offset'),'50');
   assert.match(await filter(page).getByRole('combobox',{name:/^Роль/}).innerText(),/Хозяин/);
   await choose(page,'Роль','Мастер');await apply(page);assert.equal(new URL(page.url()).searchParams.has('offset'),false);
  }finally{await page.close();}
 });
 await check('loading-error-retry-empty',async()=>{
  const {page,state}=await open(390,{fail:true,delay:700});try{
   await page.getByText('Загрузка аккаунтов…',{exact:true}).waitFor();
   await page.getByText('Не удалось загрузить аккаунты',{exact:true}).waitFor();
   state.fail=false;state.delay=0;await page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(page);
   await filter(page).getByLabel('Поиск по email').fill('empty');await apply(page);
   await page.getByText('По выбранным фильтрам аккаунтов нет',{exact:true}).waitFor();
   assert.equal(await next(page).isDisabled(),true);assert.equal(await table(page).locator('tbody tr').count(),0);
  }finally{await page.close();}
 });
 await check('create-edit-dirty-selection-preserved',async()=>{
  const {page}=await open(390);try{await ready(page);
   await page.locator('#create-email').fill('draft@example.test');await edit(page,items[0].email).click();
   const dialog=page.getByRole('dialog',{name:'Есть несохранённые изменения'});
   await dialog.waitFor();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();
   assert.equal(await page.locator('#create-email').inputValue(),'draft@example.test');assert.equal(await page.locator('#edit-email').count(),0);
   await edit(page,items[1].email).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();
   await page.locator('#edit-email').waitFor();assert.equal(await page.locator('#edit-email').inputValue(),items[1].email);assert.equal(await page.locator('#create-email').inputValue(),'');
   await page.locator('#edit-email').fill('changed@example.test');await edit(page,items[0].email).click();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();
   assert.equal(await page.locator('#edit-email').inputValue(),'changed@example.test');
   await edit(page,items[0].email).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();
   assert.equal(await page.locator('#edit-email').inputValue(),items[0].email);
   const create=page.getByRole('form',{name:'Создание аккаунта'});
   assert.equal(await create.getByText('Администратор',{exact:true}).count(),0);
   await create.getByRole('combobox',{name:'Тип аккаунта'}).click();
   await page.getByRole('option',{name:'Мастер',exact:true}).click();
   await create.getByLabel('Имя мастера',{exact:true}).waitFor();
   await create.getByRole('group',{name:'Город мастера (обязательно)'}).waitFor();
  }finally{await page.close();}
 });
 await check('lifecycle-confirm-cancel-mocked-outcome',async()=>{
  const {page}=await open();try{await ready(page);
   const scope=page.getByRole('region',{name:'Состояние аккаунта '+items[0].email,exact:true});
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByText('Доступ будет закрыт. Существующие брони сохранятся.',{exact:true}).waitFor();
   await scope.getByRole('button',{name:'Не изменять аккаунт'}).click();assert.equal(mutations.length,0);
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByRole('button',{name:'Подтвердить действие'}).click();
   await scope.getByText('Состояние аккаунта сохранено. Отменено броней: 0',{exact:true}).waitFor();
   assert.deepEqual(mutations,[{action:'block'}]);
  }finally{await page.close();}
 });
 for(const role of ['guest','owner','practitioner'])await check('guard-'+role,async()=>{
  const {page}=await open(390,{role});try{if(role==='guest')await page.waitForURL('**/login');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(await table(page).count(),0);}finally{await page.close();}
 });
 const sbRoot=resolve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/AdminAccountTable');
 assert.equal(entries.length,4);
 sb=createServer(async(req,res)=>{const path=resolve(sbRoot,'.'+new URL(req.url,'http://localhost').pathname);try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await check('story-'+entry.id+'-'+width,async()=>{
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/**',r=>{unknown.push({story:entry.id,url:r.request().url()});return r.fulfill({status:500,body:JSON.stringify(failure)});});
  try{await page.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');await root.getByRole('table').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(entry.name==='Pending')assert.equal(await root.getByRole('button',{name:/^Изменить /}).first().isDisabled(),true);if(entry.name==='Empty')assert.equal(await root.locator('tbody tr').count(),0);}
  finally{await page.close();}
 });
 await check('no-runtime-or-unhandled-api-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){process.exitCode=1;console.error(e);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,routes,mutations,realWrites:0};
 console.log(JSON.stringify(evidence));
 await writeFile(report,(await readFile(report,'utf8'))+'\n## Browser run 1\n\n\`\`\`json\n'+JSON.stringify(evidence,null,2)+'\n\`\`\`\n');
}

```

## Browser run 1

```json
{
  "results": [
    {
      "name": "list-layout-links-1440",
      "result": "PASS"
    },
    {
      "name": "list-layout-links-390",
      "result": "PASS"
    },
    {
      "name": "filters-all-values-trim-reset",
      "result": "PASS"
    },
    {
      "name": "offset25-75-25-0-50-100-last-url-back-refresh",
      "result": "FAIL",
      "error": "TimeoutError: page.waitForResponse: Timeout 12000ms exceeded while waiting for event \"response\""
    }
  ],
  "errors": [],
  "unknown": [],
  "routes": [
    {
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 0,
      "limit": 50
    },
    {
      "type": "practitioner",
      "offset": 0,
      "limit": 50
    },
    {
      "type": "admin",
      "offset": 0,
      "limit": 50
    },
    {
      "status": "active",
      "offset": 0,
      "limit": 50
    },
    {
      "status": "blocked",
      "offset": 0,
      "limit": 50
    },
    {
      "status": "deleted",
      "offset": 0,
      "limit": 50
    },
    {
      "q": "owner@example.test",
      "status": "deleted",
      "offset": 0,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 25,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 75,
      "limit": 50
    }
  ],
  "mutations": [],
  "realWrites": 0
}
```

Run1 failed only probe pagination response expectation: cached offset25 navigates without network. Source unchanged; run2 retries affected and unexecuted scenarios.

## Inline browser script (run 2)

```js
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { AccountResponse, AccountListResponse, AccountListQuery, ApiError, AccountLifecycleRequest, AccountLifecycleResponse } from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const { preview }=await import(require.resolve('vite'));
const report='memory/verification/0063-K18a-accounts-list.md';
const results=[], errors=[], unknown=[], routes=[], mutations=[];
const items=[
{id:'00000000-0000-4000-8000-000000000001',type:'owner',email:'owner@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000002',type:'practitioner',email:'practitioner@example.test',status:'blocked'},
{id:'00000000-0000-4000-8000-000000000003',type:'admin',email:'admin@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000004',type:'owner',email:'deleted@example.test',status:'deleted'}
].map(x=>AccountResponse.parse(x));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[2],type}));
const failure=ApiError.parse({error:{code:'FIXTURE',message:'Fixture failure'}});
for(const type of [undefined,'owner','practitioner','admin']) for(const status of [undefined,'active','blocked','deleted']){
 const query=AccountListQuery.parse({type,status,offset:0,limit:50});
 AccountListResponse.parse({items:items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status)),total:125});
}
AccountListResponse.parse({items:[],total:0});
const lifecycle=AccountLifecycleResponse.parse({accountId:items[0].id,status:'blocked',cancelledBookings:0});
let browser, server, sb;
const check=async(name,fn)=>{try{await fn();results.push({name,result:'PASS'});}catch(e){results.push({name,result:'FAIL',error:String(e)});throw e;}};
const table=p=>p.getByRole('table',{name:'Аккаунты',exact:true});
const filter=p=>p.getByRole('form',{name:'Фильтры аккаунтов'});
const next=p=>p.getByRole('button',{name:'Следующая страница',exact:true});
const prev=p=>p.getByRole('button',{name:'Предыдущая страница',exact:true});
const edit=(p,email)=>p.getByRole('button',{name:'Изменить '+email,exact:true});
async function open(width=1440, options={}){
 const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(!r.url().includes('/api/'))errors.push(r.url()+':'+r.failure()?.errorText);});
 const state={fail:false,delay:0,role:'admin',...options};
 await page.route('**/api/**',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   const send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(path==='/api/v1/auth/sessions/current'&&method==='GET')return state.role==='guest'?send(401,failure):send(200,sessions.find(x=>x.type===state.role));
   if(path==='/api/v1/admin/accounts'&&method==='GET'){
    const query=AccountListQuery.parse(Object.fromEntries(url.searchParams));routes.push(query);
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.fail)return send(503,failure);
    const empty=query.q==='empty';
    const filtered=items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status));
    return send(200,AccountListResponse.parse({items:empty?[]:filtered,total:empty?0:125}));
   }
   if(path==='/api/v1/admin/accounts/'+items[0].id+'/lifecycle'&&method==='POST'){
    mutations.push(AccountLifecycleRequest.parse(req.postDataJSON()));return send(200,lifecycle);
   }
   unknown.push({path,method});return send(500,failure);
  }catch(e){errors.push('route:'+String(e));await route.fulfill({status:500,contentType:'application/json',body:JSON.stringify(failure)});}
 });
 await page.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+'/admin/accounts'+(options.query??''));
 return {page,state};
}
async function ready(p){await table(p).waitFor();await p.getByText('Найдено аккаунтов: 125',{exact:true}).waitFor();}
async function choose(p,label,value){
 const combo=filter(p).getByRole('combobox',{name:new RegExp('^'+label)});
 await combo.click();await filter(p).getByRole('option',{name:value,exact:true}).click();
}
async function apply(p){await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/admin/accounts'),filter(p).getByRole('button',{name:'Применить фильтры'}).click()]);await table(p).waitFor();}
async function pageOffset(p,value,button){
 await button.click();
 await p.waitForFunction(v=>(new URL(location.href).searchParams.get('offset')??'0')===String(v),value);
 await table(p).waitFor();
}
async function dom(p){
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await table(p).locator('th[scope=col]').count(),5);
 assert.equal(await p.locator('[invalid],[describedby]').count(),0);
 assert.deepEqual(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return ids.filter((x,i)=>ids.indexOf(x)!==i);}),[]);
}
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});
 browser=await chromium.launch({headless:true});
 await check('offset25-75-25-0-50-100-last-url-back-refresh',async()=>{
  const {page,state}=await open(1440,{query:'?offset=25&type=owner'});try{await ready(page);
   await pageOffset(page,75,next(page));await pageOffset(page,25,prev(page));await pageOffset(page,0,prev(page));
   assert.equal(await prev(page).isDisabled(),true);
   state.delay=600;const response=page.waitForResponse(r=>new URL(r.url()).searchParams.get('offset')==='50');
   await next(page).click();await page.getByText('Загрузка аккаунтов…',{exact:true}).waitFor();assert.equal(await next(page).isDisabled(),true);assert.equal(await prev(page).isDisabled(),true);await response;state.delay=0;await ready(page);
   await pageOffset(page,100,next(page));assert.equal(await next(page).isDisabled(),true);
   await page.reload();await ready(page);assert.equal(new URL(page.url()).searchParams.get('offset'),'100');
   await page.goBack();await ready(page);assert.equal(new URL(page.url()).searchParams.get('offset'),'50');
   assert.match(await filter(page).getByRole('combobox',{name:/^Роль/}).innerText(),/Хозяин/);
   await choose(page,'Роль','Мастер');await apply(page);assert.equal(new URL(page.url()).searchParams.has('offset'),false);
  }finally{await page.close();}
 });
 await check('loading-error-retry-empty',async()=>{
  const {page,state}=await open(390,{fail:true,delay:700});try{
   await page.getByText('Загрузка аккаунтов…',{exact:true}).waitFor();
   await page.getByText('Не удалось загрузить аккаунты',{exact:true}).waitFor();
   state.fail=false;state.delay=0;await page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(page);
   await filter(page).getByLabel('Поиск по email').fill('empty');await apply(page);
   await page.getByText('По выбранным фильтрам аккаунтов нет',{exact:true}).waitFor();
   assert.equal(await next(page).isDisabled(),true);assert.equal(await table(page).locator('tbody tr').count(),0);
  }finally{await page.close();}
 });
 await check('create-edit-dirty-selection-preserved',async()=>{
  const {page}=await open(390);try{await ready(page);
   await page.locator('#create-email').fill('draft@example.test');await edit(page,items[0].email).click();
   const dialog=page.getByRole('dialog',{name:'Есть несохранённые изменения'});
   await dialog.waitFor();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();
   assert.equal(await page.locator('#create-email').inputValue(),'draft@example.test');assert.equal(await page.locator('#edit-email').count(),0);
   await edit(page,items[1].email).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();
   await page.locator('#edit-email').waitFor();assert.equal(await page.locator('#edit-email').inputValue(),items[1].email);assert.equal(await page.locator('#create-email').inputValue(),'');
   await page.locator('#edit-email').fill('changed@example.test');await edit(page,items[0].email).click();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();
   assert.equal(await page.locator('#edit-email').inputValue(),'changed@example.test');
   await edit(page,items[0].email).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();
   assert.equal(await page.locator('#edit-email').inputValue(),items[0].email);
   const create=page.getByRole('form',{name:'Создание аккаунта'});
   assert.equal(await create.getByText('Администратор',{exact:true}).count(),0);
   await create.getByRole('combobox',{name:'Тип аккаунта'}).click();
   await page.getByRole('option',{name:'Мастер',exact:true}).click();
   await create.getByLabel('Имя мастера',{exact:true}).waitFor();
   await create.getByRole('group',{name:'Город мастера (обязательно)'}).waitFor();
  }finally{await page.close();}
 });
 await check('lifecycle-confirm-cancel-mocked-outcome',async()=>{
  const {page}=await open();try{await ready(page);
   const scope=page.getByRole('region',{name:'Состояние аккаунта '+items[0].email,exact:true});
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByText('Доступ будет закрыт. Существующие брони сохранятся.',{exact:true}).waitFor();
   await scope.getByRole('button',{name:'Не изменять аккаунт'}).click();assert.equal(mutations.length,0);
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByRole('button',{name:'Подтвердить действие'}).click();
   await scope.getByText('Состояние аккаунта сохранено. Отменено броней: 0',{exact:true}).waitFor();
   assert.deepEqual(mutations,[{action:'block'}]);
  }finally{await page.close();}
 });
 for(const role of ['guest','owner','practitioner'])await check('guard-'+role,async()=>{
  const {page}=await open(390,{role});try{if(role==='guest')await page.waitForURL('**/login');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(await table(page).count(),0);}finally{await page.close();}
 });
 const sbRoot=resolve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/AdminAccountTable');
 assert.equal(entries.length,4);
 sb=createServer(async(req,res)=>{const path=resolve(sbRoot,'.'+new URL(req.url,'http://localhost').pathname);try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await check('story-'+entry.id+'-'+width,async()=>{
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/**',r=>{unknown.push({story:entry.id,url:r.request().url()});return r.fulfill({status:500,body:JSON.stringify(failure)});});
  try{await page.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');await root.getByRole('table').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(entry.name==='Pending')assert.equal(await root.getByRole('button',{name:/^Изменить /}).first().isDisabled(),true);if(entry.name==='Empty')assert.equal(await root.locator('tbody tr').count(),0);}
  finally{await page.close();}
 });
 await check('no-runtime-or-unhandled-api-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){process.exitCode=1;console.error(e);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,routes,mutations,realWrites:0};
 console.log(JSON.stringify(evidence));
 await writeFile(report,(await readFile(report,'utf8'))+'\n## Browser run 2\n\n\`\`\`json\n'+JSON.stringify(evidence,null,2)+'\n\`\`\`\n');
}

```

## Browser run 2

```json
{
  "results": [
    {
      "name": "offset25-75-25-0-50-100-last-url-back-refresh",
      "result": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\nfalse !== true\n"
    }
  ],
  "errors": [],
  "unknown": [],
  "routes": [
    {
      "type": "owner",
      "offset": 25,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 75,
      "limit": 50
    }
  ],
  "mutations": [],
  "realWrites": 0
}
```

Run2 failed probe immediate DOM assertion after cached navigation URL update. Source unchanged. Run3 waits observable rendered navigation disabled states. Native legacy role select uses selectOption.

## Inline browser script (run 3)

```js
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { AccountResponse, AccountListResponse, AccountListQuery, ApiError, AccountLifecycleRequest, AccountLifecycleResponse } from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const { preview }=await import(require.resolve('vite'));
const report='memory/verification/0063-K18a-accounts-list.md';
const results=[], errors=[], unknown=[], routes=[], mutations=[];
const items=[
{id:'00000000-0000-4000-8000-000000000001',type:'owner',email:'owner@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000002',type:'practitioner',email:'practitioner@example.test',status:'blocked'},
{id:'00000000-0000-4000-8000-000000000003',type:'admin',email:'admin@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000004',type:'owner',email:'deleted@example.test',status:'deleted'}
].map(x=>AccountResponse.parse(x));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[2],type}));
const failure=ApiError.parse({error:{code:'FIXTURE',message:'Fixture failure'}});
for(const type of [undefined,'owner','practitioner','admin']) for(const status of [undefined,'active','blocked','deleted']){
 const query=AccountListQuery.parse({type,status,offset:0,limit:50});
 AccountListResponse.parse({items:items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status)),total:125});
}
AccountListResponse.parse({items:[],total:0});
const lifecycle=AccountLifecycleResponse.parse({accountId:items[0].id,status:'blocked',cancelledBookings:0});
let browser, server, sb;
const check=async(name,fn)=>{try{await fn();results.push({name,result:'PASS'});}catch(e){results.push({name,result:'FAIL',error:String(e)});throw e;}};
const table=p=>p.getByRole('table',{name:'Аккаунты',exact:true});
const filter=p=>p.getByRole('form',{name:'Фильтры аккаунтов'});
const next=p=>p.getByRole('button',{name:'Следующая страница',exact:true});
const prev=p=>p.getByRole('button',{name:'Предыдущая страница',exact:true});
const edit=(p,email)=>p.getByRole('button',{name:'Изменить '+email,exact:true});
async function open(width=1440, options={}){
 const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(!r.url().includes('/api/'))errors.push(r.url()+':'+r.failure()?.errorText);});
 const state={fail:false,delay:0,role:'admin',...options};
 await page.route('**/api/**',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   const send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(path==='/api/v1/auth/sessions/current'&&method==='GET')return state.role==='guest'?send(401,failure):send(200,sessions.find(x=>x.type===state.role));
   if(path==='/api/v1/admin/accounts'&&method==='GET'){
    const query=AccountListQuery.parse(Object.fromEntries(url.searchParams));routes.push(query);
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.fail)return send(503,failure);
    const empty=query.q==='empty';
    const filtered=items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status));
    return send(200,AccountListResponse.parse({items:empty?[]:filtered,total:empty?0:125}));
   }
   if(path==='/api/v1/admin/accounts/'+items[0].id+'/lifecycle'&&method==='POST'){
    mutations.push(AccountLifecycleRequest.parse(req.postDataJSON()));return send(200,lifecycle);
   }
   unknown.push({path,method});return send(500,failure);
  }catch(e){errors.push('route:'+String(e));await route.fulfill({status:500,contentType:'application/json',body:JSON.stringify(failure)});}
 });
 await page.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+'/admin/accounts'+(options.query??''));
 return {page,state};
}
async function ready(p){await table(p).waitFor();await p.getByText('Найдено аккаунтов: 125',{exact:true}).waitFor();}
async function choose(p,label,value){
 const combo=filter(p).getByRole('combobox',{name:new RegExp('^'+label)});
 await combo.click();await filter(p).getByRole('option',{name:value,exact:true}).click();
}
async function apply(p){await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/admin/accounts'),filter(p).getByRole('button',{name:'Применить фильтры'}).click()]);await table(p).waitFor();}
async function pageOffset(p,value,button){
 await button.click();
 await p.waitForFunction(v=>(new URL(location.href).searchParams.get('offset')??'0')===String(v),value);
 await table(p).waitFor();
 await p.waitForFunction(v=>{
  const controls=[...document.querySelectorAll('nav[aria-label="Страницы аккаунтов"] button')];
  return controls.length===2 && controls[0].disabled===(v===0) && controls[1].disabled===(v+50>=125);
 },value);
}
async function dom(p){
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await table(p).locator('th[scope=col]').count(),5);
 assert.equal(await p.locator('[invalid],[describedby]').count(),0);
 assert.deepEqual(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return ids.filter((x,i)=>ids.indexOf(x)!==i);}),[]);
}
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});
 browser=await chromium.launch({headless:true});
 await check('offset25-75-25-0-50-100-last-url-back-refresh',async()=>{
  const {page,state}=await open(1440,{query:'?offset=25&type=owner'});try{await ready(page);
   await pageOffset(page,75,next(page));await pageOffset(page,25,prev(page));await pageOffset(page,0,prev(page));
   assert.equal(await prev(page).isDisabled(),true);
   state.delay=600;const response=page.waitForResponse(r=>new URL(r.url()).searchParams.get('offset')==='50');
   await next(page).click();await page.getByText('Загрузка аккаунтов…',{exact:true}).waitFor();assert.equal(await next(page).isDisabled(),true);assert.equal(await prev(page).isDisabled(),true);await response;state.delay=0;await ready(page);
   await pageOffset(page,100,next(page));assert.equal(await next(page).isDisabled(),true);
   await page.reload();await ready(page);assert.equal(new URL(page.url()).searchParams.get('offset'),'100');
   await page.goBack();await ready(page);assert.equal(new URL(page.url()).searchParams.get('offset'),'50');
   assert.match(await filter(page).getByRole('combobox',{name:/^Роль/}).innerText(),/Хозяин/);
   await choose(page,'Роль','Мастер');await apply(page);assert.equal(new URL(page.url()).searchParams.has('offset'),false);
  }finally{await page.close();}
 });
 await check('loading-error-retry-empty',async()=>{
  const {page,state}=await open(390,{fail:true,delay:700});try{
   await page.getByText('Загрузка аккаунтов…',{exact:true}).waitFor();
   await page.getByText('Не удалось загрузить аккаунты',{exact:true}).waitFor();
   state.fail=false;state.delay=0;await page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(page);
   await filter(page).getByLabel('Поиск по email').fill('empty');await apply(page);
   await page.getByText('По выбранным фильтрам аккаунтов нет',{exact:true}).waitFor();
   assert.equal(await next(page).isDisabled(),true);assert.equal(await table(page).locator('tbody tr').count(),0);
  }finally{await page.close();}
 });
 await check('create-edit-dirty-selection-preserved',async()=>{
  const {page}=await open(390);try{await ready(page);
   await page.locator('#create-email').fill('draft@example.test');await edit(page,items[0].email).click();
   const dialog=page.getByRole('dialog',{name:'Есть несохранённые изменения'});
   await dialog.waitFor();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();
   assert.equal(await page.locator('#create-email').inputValue(),'draft@example.test');assert.equal(await page.locator('#edit-email').count(),0);
   await edit(page,items[1].email).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();
   await page.locator('#edit-email').waitFor();assert.equal(await page.locator('#edit-email').inputValue(),items[1].email);assert.equal(await page.locator('#create-email').inputValue(),'');
   await page.locator('#edit-email').fill('changed@example.test');await edit(page,items[0].email).click();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();
   assert.equal(await page.locator('#edit-email').inputValue(),'changed@example.test');
   await edit(page,items[0].email).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();
   assert.equal(await page.locator('#edit-email').inputValue(),items[0].email);
   const create=page.getByRole('form',{name:'Создание аккаунта'});
   assert.equal(await create.getByText('Администратор',{exact:true}).count(),0);
   await create.getByRole('combobox',{name:'Тип аккаунта'}).selectOption('practitioner');
   await create.getByLabel('Имя мастера',{exact:true}).waitFor();
   await create.getByRole('group',{name:'Город мастера (обязательно)'}).waitFor();
  }finally{await page.close();}
 });
 await check('lifecycle-confirm-cancel-mocked-outcome',async()=>{
  const {page}=await open();try{await ready(page);
   const scope=page.getByRole('region',{name:'Состояние аккаунта '+items[0].email,exact:true});
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByText('Доступ будет закрыт. Существующие брони сохранятся.',{exact:true}).waitFor();
   await scope.getByRole('button',{name:'Не изменять аккаунт'}).click();assert.equal(mutations.length,0);
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByRole('button',{name:'Подтвердить действие'}).click();
   await scope.getByText('Состояние аккаунта сохранено. Отменено броней: 0',{exact:true}).waitFor();
   assert.deepEqual(mutations,[{action:'block'}]);
  }finally{await page.close();}
 });
 for(const role of ['guest','owner','practitioner'])await check('guard-'+role,async()=>{
  const {page}=await open(390,{role});try{if(role==='guest')await page.waitForURL('**/login');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(await table(page).count(),0);}finally{await page.close();}
 });
 const sbRoot=resolve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/AdminAccountTable');
 assert.equal(entries.length,4);
 sb=createServer(async(req,res)=>{const path=resolve(sbRoot,'.'+new URL(req.url,'http://localhost').pathname);try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await check('story-'+entry.id+'-'+width,async()=>{
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/**',r=>{unknown.push({story:entry.id,url:r.request().url()});return r.fulfill({status:500,body:JSON.stringify(failure)});});
  try{await page.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');await root.getByRole('table').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(entry.name==='Pending')assert.equal(await root.getByRole('button',{name:/^Изменить /}).first().isDisabled(),true);if(entry.name==='Empty')assert.equal(await root.locator('tbody tr').count(),0);}
  finally{await page.close();}
 });
 await check('no-runtime-or-unhandled-api-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){process.exitCode=1;console.error(e);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,routes,mutations,realWrites:0};
 console.log(JSON.stringify(evidence));
 await writeFile(report,(await readFile(report,'utf8'))+'\n## Browser run 3\n\n\`\`\`json\n'+JSON.stringify(evidence,null,2)+'\n\`\`\`\n');
}

```

## Browser run 3

```json
{
  "results": [
    {
      "name": "offset25-75-25-0-50-100-last-url-back-refresh",
      "result": "PASS"
    },
    {
      "name": "loading-error-retry-empty",
      "result": "PASS"
    },
    {
      "name": "create-edit-dirty-selection-preserved",
      "result": "PASS"
    },
    {
      "name": "lifecycle-confirm-cancel-mocked-outcome",
      "result": "FAIL",
      "error": "TimeoutError: locator.waitFor: Timeout 12000ms exceeded.\nCall log:\n  - waiting for getByRole('region', { name: 'Состояние аккаунта owner@example.test', exact: true }).getByText('Состояние аккаунта сохранено. Отменено броней: 0', { exact: true }) to be visible\n"
    }
  ],
  "errors": [],
  "unknown": [],
  "routes": [
    {
      "type": "owner",
      "offset": 25,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 75,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 0,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 50,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 100,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 100,
      "limit": 50
    },
    {
      "type": "owner",
      "offset": 50,
      "limit": 50
    },
    {
      "type": "practitioner",
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    },
    {
      "q": "empty",
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    }
  ],
  "mutations": [
    {
      "action": "block"
    }
  ],
  "realWrites": 0
}
```

Pagination attempt3 PASS. Lifecycle attempt1 outcome exact-text locator failed after intercepted mutation; retries only affected lifecycle, then unexecuted guards/stories.

## Inline lifecycle retry and remaining

```js
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { AccountResponse, AccountListResponse, AccountListQuery, ApiError, AccountLifecycleRequest, AccountLifecycleResponse } from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const { preview }=await import(require.resolve('vite'));
const report='memory/verification/0063-K18a-accounts-list.md';
const results=[], errors=[], unknown=[], routes=[], mutations=[];
const items=[
{id:'00000000-0000-4000-8000-000000000001',type:'owner',email:'owner@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000002',type:'practitioner',email:'practitioner@example.test',status:'blocked'},
{id:'00000000-0000-4000-8000-000000000003',type:'admin',email:'admin@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000004',type:'owner',email:'deleted@example.test',status:'deleted'}
].map(x=>AccountResponse.parse(x));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[2],type}));
const failure=ApiError.parse({error:{code:'FIXTURE',message:'Fixture failure'}});
for(const type of [undefined,'owner','practitioner','admin']) for(const status of [undefined,'active','blocked','deleted']){
 const query=AccountListQuery.parse({type,status,offset:0,limit:50});
 AccountListResponse.parse({items:items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status)),total:125});
}
AccountListResponse.parse({items:[],total:0});
const lifecycle=AccountLifecycleResponse.parse({accountId:items[0].id,status:'blocked',cancelledBookings:0});
let browser, server, sb;
const check=async(name,fn)=>{try{await fn();results.push({name,result:'PASS'});}catch(e){results.push({name,result:'FAIL',error:String(e)});throw e;}};
const table=p=>p.getByRole('table',{name:'Аккаунты',exact:true});
const filter=p=>p.getByRole('form',{name:'Фильтры аккаунтов'});
const next=p=>p.getByRole('button',{name:'Следующая страница',exact:true});
const prev=p=>p.getByRole('button',{name:'Предыдущая страница',exact:true});
const edit=(p,email)=>p.getByRole('button',{name:'Изменить '+email,exact:true});
async function open(width=1440, options={}){
 const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(!r.url().includes('/api/'))errors.push(r.url()+':'+r.failure()?.errorText);});
 const state={fail:false,delay:0,role:'admin',...options};
 await page.route('**/api/**',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   const send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(path==='/api/v1/auth/sessions/current'&&method==='GET')return state.role==='guest'?send(401,failure):send(200,sessions.find(x=>x.type===state.role));
   if(path==='/api/v1/admin/accounts'&&method==='GET'){
    const query=AccountListQuery.parse(Object.fromEntries(url.searchParams));routes.push(query);
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.fail)return send(503,failure);
    const empty=query.q==='empty';
    const filtered=items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status));
    return send(200,AccountListResponse.parse({items:empty?[]:filtered,total:empty?0:125}));
   }
   if(path==='/api/v1/admin/accounts/'+items[0].id+'/lifecycle'&&method==='POST'){
    mutations.push(AccountLifecycleRequest.parse(req.postDataJSON()));return send(200,lifecycle);
   }
   unknown.push({path,method});return send(500,failure);
  }catch(e){errors.push('route:'+String(e));await route.fulfill({status:500,contentType:'application/json',body:JSON.stringify(failure)});}
 });
 await page.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+'/admin/accounts'+(options.query??''));
 return {page,state};
}
async function ready(p){await table(p).waitFor();await p.getByText('Найдено аккаунтов: 125',{exact:true}).waitFor();}
async function choose(p,label,value){
 const combo=filter(p).getByRole('combobox',{name:new RegExp('^'+label)});
 await combo.click();await filter(p).getByRole('option',{name:value,exact:true}).click();
}
async function apply(p){await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/admin/accounts'),filter(p).getByRole('button',{name:'Применить фильтры'}).click()]);await table(p).waitFor();}
async function pageOffset(p,value,button){
 await button.click();
 await p.waitForFunction(v=>(new URL(location.href).searchParams.get('offset')??'0')===String(v),value);
 await table(p).waitFor();
 await p.waitForFunction(v=>{
  const controls=[...document.querySelectorAll('nav[aria-label="Страницы аккаунтов"] button')];
  return controls.length===2 && controls[0].disabled===(v===0) && controls[1].disabled===(v+50>=125);
 },value);
}
async function dom(p){
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await table(p).locator('th[scope=col]').count(),5);
 assert.equal(await p.locator('[invalid],[describedby]').count(),0);
 assert.deepEqual(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return ids.filter((x,i)=>ids.indexOf(x)!==i);}),[]);
}
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});
 browser=await chromium.launch({headless:true});
 await check('lifecycle-confirm-cancel-mocked-outcome',async()=>{
  const {page}=await open();try{await ready(page);
   const scope=page.getByRole('region',{name:'Состояние аккаунта '+items[0].email,exact:true});
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByText('Доступ будет закрыт. Существующие брони сохранятся.',{exact:true}).waitFor();
   await scope.getByRole('button',{name:'Не изменять аккаунт'}).click();assert.equal(mutations.length,0);
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByRole('button',{name:'Подтвердить действие'}).click();
   await scope.getByRole('alert').waitFor();
   const outcome=await scope.innerText();console.log('lifecycle rendered outcome',outcome);assert.match(outcome,/Состояние аккаунта сохранено\. Отменено броней:\s*0/);
   assert.deepEqual(mutations,[{action:'block'}]);
  }finally{await page.close();}
 });
 for(const role of ['guest','owner','practitioner'])await check('guard-'+role,async()=>{
  const {page}=await open(390,{role});try{if(role==='guest')await page.waitForURL('**/login');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(await table(page).count(),0);}finally{await page.close();}
 });
 const sbRoot=resolve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/AdminAccountTable');
 assert.equal(entries.length,4);
 sb=createServer(async(req,res)=>{const path=resolve(sbRoot,'.'+new URL(req.url,'http://localhost').pathname);try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await check('story-'+entry.id+'-'+width,async()=>{
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/**',r=>{unknown.push({story:entry.id,url:r.request().url()});return r.fulfill({status:500,body:JSON.stringify(failure)});});
  try{await page.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');await root.getByRole('table').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(entry.name==='Pending')assert.equal(await root.getByRole('button',{name:/^Изменить /}).first().isDisabled(),true);if(entry.name==='Empty')assert.equal(await root.locator('tbody tr').count(),0);}
  finally{await page.close();}
 });
 await check('no-runtime-or-unhandled-api-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){process.exitCode=1;console.error(e);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,routes,mutations,realWrites:0};
 console.log(JSON.stringify(evidence));
 await writeFile(report,(await readFile(report,'utf8'))+'\n## Browser lifecycle retry and remaining\n\n\`\`\`json\n'+JSON.stringify(evidence,null,2)+'\n\`\`\`\n');
}

```

## Browser lifecycle retry and remaining

```json
{
  "results": [
    {
      "name": "lifecycle-confirm-cancel-mocked-outcome",
      "result": "FAIL",
      "error": "TimeoutError: locator.waitFor: Timeout 12000ms exceeded.\nCall log:\n  - waiting for getByRole('region', { name: 'Состояние аккаунта owner@example.test', exact: true }).getByRole('alert') to be visible\n"
    }
  ],
  "errors": [],
  "unknown": [],
  "routes": [
    {
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    }
  ],
  "mutations": [
    {
      "action": "block"
    }
  ],
  "realWrites": 0
}
```

Lifecycle attempt2 probe role=alert failed: installed voice-ui-kit index.js uses role=status for success. Correct to verified role, normalize whitespace, final attempt3.

## Inline lifecycle attempt3 and remaining

```js
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { AccountResponse, AccountListResponse, AccountListQuery, ApiError, AccountLifecycleRequest, AccountLifecycleResponse } from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const { preview }=await import(require.resolve('vite'));
const report='memory/verification/0063-K18a-accounts-list.md';
const results=[], errors=[], unknown=[], routes=[], mutations=[];
const items=[
{id:'00000000-0000-4000-8000-000000000001',type:'owner',email:'owner@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000002',type:'practitioner',email:'practitioner@example.test',status:'blocked'},
{id:'00000000-0000-4000-8000-000000000003',type:'admin',email:'admin@example.test',status:'active'},
{id:'00000000-0000-4000-8000-000000000004',type:'owner',email:'deleted@example.test',status:'deleted'}
].map(x=>AccountResponse.parse(x));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[2],type}));
const failure=ApiError.parse({error:{code:'FIXTURE',message:'Fixture failure'}});
for(const type of [undefined,'owner','practitioner','admin']) for(const status of [undefined,'active','blocked','deleted']){
 const query=AccountListQuery.parse({type,status,offset:0,limit:50});
 AccountListResponse.parse({items:items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status)),total:125});
}
AccountListResponse.parse({items:[],total:0});
const lifecycle=AccountLifecycleResponse.parse({accountId:items[0].id,status:'blocked',cancelledBookings:0});
let browser, server, sb;
const check=async(name,fn)=>{try{await fn();results.push({name,result:'PASS'});}catch(e){results.push({name,result:'FAIL',error:String(e)});throw e;}};
const table=p=>p.getByRole('table',{name:'Аккаунты',exact:true});
const filter=p=>p.getByRole('form',{name:'Фильтры аккаунтов'});
const next=p=>p.getByRole('button',{name:'Следующая страница',exact:true});
const prev=p=>p.getByRole('button',{name:'Предыдущая страница',exact:true});
const edit=(p,email)=>p.getByRole('button',{name:'Изменить '+email,exact:true});
async function open(width=1440, options={}){
 const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(!r.url().includes('/api/'))errors.push(r.url()+':'+r.failure()?.errorText);});
 const state={fail:false,delay:0,role:'admin',...options};
 await page.route('**/api/**',async route=>{
  try{
   const req=route.request(),url=new URL(req.url()),path=url.pathname,method=req.method();
   const send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(path==='/api/v1/auth/sessions/current'&&method==='GET')return state.role==='guest'?send(401,failure):send(200,sessions.find(x=>x.type===state.role));
   if(path==='/api/v1/admin/accounts'&&method==='GET'){
    const query=AccountListQuery.parse(Object.fromEntries(url.searchParams));routes.push(query);
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.fail)return send(503,failure);
    const empty=query.q==='empty';
    const filtered=items.filter(x=>(!query.type||x.type===query.type)&&(!query.status||x.status===query.status));
    return send(200,AccountListResponse.parse({items:empty?[]:filtered,total:empty?0:125}));
   }
   if(path==='/api/v1/admin/accounts/'+items[0].id+'/lifecycle'&&method==='POST'){
    mutations.push(AccountLifecycleRequest.parse(req.postDataJSON()));return send(200,lifecycle);
   }
   unknown.push({path,method});return send(500,failure);
  }catch(e){errors.push('route:'+String(e));await route.fulfill({status:500,contentType:'application/json',body:JSON.stringify(failure)});}
 });
 await page.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+'/admin/accounts'+(options.query??''));
 return {page,state};
}
async function ready(p){await table(p).waitFor();await p.getByText('Найдено аккаунтов: 125',{exact:true}).waitFor();}
async function choose(p,label,value){
 const combo=filter(p).getByRole('combobox',{name:new RegExp('^'+label)});
 await combo.click();await filter(p).getByRole('option',{name:value,exact:true}).click();
}
async function apply(p){await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/admin/accounts'),filter(p).getByRole('button',{name:'Применить фильтры'}).click()]);await table(p).waitFor();}
async function pageOffset(p,value,button){
 await button.click();
 await p.waitForFunction(v=>(new URL(location.href).searchParams.get('offset')??'0')===String(v),value);
 await table(p).waitFor();
 await p.waitForFunction(v=>{
  const controls=[...document.querySelectorAll('nav[aria-label="Страницы аккаунтов"] button')];
  return controls.length===2 && controls[0].disabled===(v===0) && controls[1].disabled===(v+50>=125);
 },value);
}
async function dom(p){
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await table(p).locator('th[scope=col]').count(),5);
 assert.equal(await p.locator('[invalid],[describedby]').count(),0);
 assert.deepEqual(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return ids.filter((x,i)=>ids.indexOf(x)!==i);}),[]);
}
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});
 browser=await chromium.launch({headless:true});
 await check('lifecycle-confirm-cancel-mocked-outcome',async()=>{
  const {page}=await open();try{await ready(page);
   const scope=page.getByRole('region',{name:'Состояние аккаунта '+items[0].email,exact:true});
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByText('Доступ будет закрыт. Существующие брони сохранятся.',{exact:true}).waitFor();
   await scope.getByRole('button',{name:'Не изменять аккаунт'}).click();assert.equal(mutations.length,0);
   await scope.getByRole('button',{name:'Заблокировать аккаунт',exact:true}).click();
   await scope.getByRole('button',{name:'Подтвердить действие'}).click();
   await scope.getByRole('status').waitFor();
   const outcome=(await scope.innerText()).replace(/\s+/g,' ');console.log('lifecycle rendered outcome',outcome);assert.match(outcome,/Состояние аккаунта сохранено\. Отменено броней:\s*0/);
   assert.deepEqual(mutations,[{action:'block'}]);
  }finally{await page.close();}
 });
 for(const role of ['guest','owner','practitioner'])await check('guard-'+role,async()=>{
  const {page}=await open(390,{role});try{if(role==='guest')await page.waitForURL('**/login');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(await table(page).count(),0);}finally{await page.close();}
 });
 const sbRoot=resolve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/AdminAccountTable');
 assert.equal(entries.length,4);
 sb=createServer(async(req,res)=>{const path=resolve(sbRoot,'.'+new URL(req.url,'http://localhost').pathname);try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await check('story-'+entry.id+'-'+width,async()=>{
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/**',r=>{unknown.push({story:entry.id,url:r.request().url()});return r.fulfill({status:500,body:JSON.stringify(failure)});});
  try{await page.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');await root.getByRole('table').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(entry.name==='Pending')assert.equal(await root.getByRole('button',{name:/^Изменить /}).first().isDisabled(),true);if(entry.name==='Empty')assert.equal(await root.locator('tbody tr').count(),0);}
  finally{await page.close();}
 });
 await check('no-runtime-or-unhandled-api-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){process.exitCode=1;console.error(e);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,routes,mutations,realWrites:0};
 console.log(JSON.stringify(evidence));
 await writeFile(report,(await readFile(report,'utf8'))+'\n## Browser lifecycle attempt3 and remaining\n\n\`\`\`json\n'+JSON.stringify(evidence,null,2)+'\n\`\`\`\n');
}

```

## Browser lifecycle attempt3 and remaining

```json
{
  "results": [
    {
      "name": "lifecycle-confirm-cancel-mocked-outcome",
      "result": "PASS"
    },
    {
      "name": "guard-guest",
      "result": "PASS"
    },
    {
      "name": "guard-owner",
      "result": "PASS"
    },
    {
      "name": "guard-practitioner",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--overview-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--pending-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--empty-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--long-email-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--overview-390",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--pending-390",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--empty-390",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-adminaccounttable--long-email-390",
      "result": "PASS"
    },
    {
      "name": "no-runtime-or-unhandled-api-errors",
      "result": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "routes": [
    {
      "offset": 0,
      "limit": 50
    },
    {
      "offset": 0,
      "limit": 50
    }
  ],
  "mutations": [
    {
      "action": "block"
    }
  ],
  "realWrites": 0
}
```

## Final acceptance

- Coordinator B07 check2/web/Storybook PASS on .cache/plan0063/B07-source-sha256.json, 547 files, digest 055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158. Shared gate reused. Check1 story empty callback lint failure fixed before check2.
- Browser aggregate: 19 named scenarios PASS (3 run1 + 3 run3 + 13 final lifecycle/stories run). Exact inline scripts and failed attempts retained above. Pagination passed attempt3; lifecycle passed attempt3. Retries scoped to affected/unexecuted scenarios.
- 1440x1000 and 390x844: semantic table, links, no fake admin profile/lifecycle, deleted no edit, label/keyboard/focus, internal scroll/no document overflow. All role/status values, email trim/reset, exact25/50 offsets, last page, busy, URL reload/back; loading/error/retry/empty; create/edit dirty cancel and discard select requested account, practitioner name/city retained; mocked lifecycle block/cancel/result; guest/owner/practitioner guards. Four actual Storybook IDs at both widths, pending edit controls and long email.
- JS/resource failures0; unhandled API0. All /api/** requests intercepted; synthetic block mutations only, real writes0. Browser/servers closed in finally. No backend/domain acceptance claimed.
- Final Make/Docker inline Node: source manifest547/547 matches; preserved hashes8/8 match; source newline/trailing whitespace8/8 PASS.
- git -C prog diff --check -- apps/web/src/pages/admin-accounts memory/verification/0063-K18a-accounts-list.md: PASS.
- Screenshot .cache/plan0063/K18a-accounts-list.png visually reviewed via SSH bytes, no VM file copy. SHA256 3c2008237db5bb89087808bacd5a58be0375ebe3fe8e6aebfc3757e1dab29d6f.
- Neutral bordered table, muted header, blue actions and labelled statuses. Names/avatars/created date omitted because AccountResponse has none. Preserved two-column shell limits table width on desktop: actions reached using local horizontal scroll, no content removed. Legacy create/edit, lifecycle, DiscardAccountDraft and shell styling remain explicit K18 follow-ups.
