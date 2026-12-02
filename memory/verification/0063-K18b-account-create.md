# K18b — account create

Status: complete — K18b scoped browser acceptance PASS on frozen B08 revision.
Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom.

## Preserved baseline SHA256

```text
6ca05c8a3d70a702794d2dd71ba4af97ec4138b3558de87ce5c7d2b3c5c2066b  prog/apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx
1df0b1839f9953bfddd8a6ce888951d850d1959972de4570ed08b28f7cc061f4  prog/apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.module.css
b8ac2ea42d1618e9eaea9bc637ad81f45804dd330ded7979aaa908fac3823721  prog/apps/web/src/features/admin-accounts/model/use-admin-accounts.ts
90b9d35a8168c8c0a7cf337d333d915c05177c1d8cc780da03d682dbada5e697  prog/apps/web/src/features/admin-accounts/api/admin-accounts.ts
714d113f4fd27032aa72a5b40d7657dc9e5b4e094560f052c5939eb1e56ce847  prog/apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx
d1b5186366a708f91eb22fc4528cad89d9da086393936f06f61c565bceb200f5  prog/apps/web/src/features/practitioner-city/ui/CityPicker.tsx
913cfb07baf9eb637fcae6566e3f469a25db9f9d492894870a434b441abe3b66  prog/apps/web/src/features/practitioner-city/ui/CitySearchFields.tsx
8d82b41959b84bf26a2d6725eefffe19703a75a7b495fee3419d0b365b5e3c35  prog/apps/web/src/features/practitioner-city/ui/CityOptions.tsx
645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b  prog/apps/web/src/app/AuthRoute.tsx
cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8  prog/packages/contracts/src/accounts.ts
```

Baseline target source was clean. No git mutations. Initial report shell quoting failed before hashing; corrected using Python literals.

## Inline browser run 1

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
import {AccountResponse,AccountListResponse,CreateAccountRequest,CitySelection,CityListResponse,SearchCitiesRequest,ApiError} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K18b-account-create.md',results=[],errors=[],unknown=[],secret=randomUUID(),fence=String.fromCharCode(96).repeat(3);
const items=['owner','practitioner'].map((type,i)=>AccountResponse.parse({id:'00000000-0000-4000-8000-00000000000'+(i+1),type,email:type+'@example.test',status:'active'}));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[0],id:'00000000-0000-4000-8000-000000000099',type}));
const created=['owner','practitioner'].map(type=>AccountResponse.parse({...items[0],id:'00000000-0000-4000-8000-000000000003',type,email:'new@example.test'}));
const cities=['Калининградская область','Кировская область'].map((region,i)=>CitySelection.parse({city:{providerPlaceId:'fixture-'+i,name:'Советск',region,countryCode:'ru',timezone:i?'Europe/Kirov':'Europe/Kaliningrad'},selectionToken:'fixture-token-'+i}));
const cityResults=CityListResponse.parse({items:cities}),emptyCities=CityListResponse.parse({items:[]});
const failures=[ApiError.parse({error:{code:'CONFLICT',message:'Этот email уже используется'}}),ApiError.parse({error:{code:'GEOGRAPHY_TIMEOUT',message:'Не удалось найти города. Повторите поиск'}})];
AccountListResponse.parse({items,total:2});
for(const account of created)AccountListResponse.parse({items:[...items,account],total:3});
for(const type of ['owner','practitioner'])CreateAccountRequest.parse({type,email:' new@EXAMPLE.test ',password:secret,...(type==='practitioner'?{name:'  Мастер 😀  ',citySelectionToken:cities[1].selectionToken}:{})});
const require=createRequire(resolve('apps/web/package.json')),{preview}=await import(require.resolve('vite'));
let browser,server,sb;
const form=p=>p.getByRole('form',{name:'Создание аккаунта',exact:true}),submit=p=>form(p).getByRole('button',{name:'Создать аккаунт',exact:true}),combo=p=>form(p).getByRole('combobox');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function scenario(name,fn){try{await fn();results.push({name,result:'PASS'});}catch(e){results.push({name,result:'FAIL',error:String(e).replaceAll(secret,'[redacted]')});}console.log(name+': '+results.at(-1).result);}
async function open(width=1440,role='admin'){
 const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});p.setDefaultTimeout(5000);
 p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('asset '+r.status()+' '+r.url());});
 const state={posts:[],gets:0,citySearches:0,cityMode:'ok',cityDelay:0,mode:'ok',delay:0,list:[...items]};
 await p.route('**/api/**',async route=>{try{
  const req=route.request(),path=new URL(req.url()).pathname,method=req.method(),send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(path==='/api/v1/auth/sessions/current'&&method==='GET')return role==='guest'?send(401,failures[0]):send(200,sessions.find(x=>x.type===role));
  if(path==='/api/v1/admin/accounts'&&method==='GET'){state.gets++;return send(200,AccountListResponse.parse({items:state.list,total:state.list.length}));}
  if(path==='/api/v1/geography/cities/search'&&method==='POST'){SearchCitiesRequest.parse(req.postDataJSON());state.citySearches++;await wait(state.cityDelay);return state.cityMode==='error'?send(503,failures[1]):send(200,state.cityMode==='empty'?emptyCities:cityResults);}
  if(path==='/api/v1/admin/accounts'&&method==='POST'){const body=CreateAccountRequest.parse(req.postDataJSON());state.posts.push(body);await wait(state.delay);if(state.mode==='conflict')return send(409,failures[0]);if(state.mode==='network')return route.abort('failed');const output=created.find(x=>x.type===body.type);state.list=[...items,output];return send(201,output);}
  unknown.push({path,method});return route.abort('blockedbyclient');
 }catch(e){errors.push('route '+String(e).replaceAll(secret,'[redacted]'));await route.abort('failed');}});
 await p.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+'/admin/accounts');
 if(role==='admin'){await form(p).waitFor();await p.getByRole('table',{name:'Аккаунты',exact:true}).waitFor();}
 return {p,state};
}
async function choose(p,type){await combo(p).click();await form(p).getByRole('option',{name:type==='owner'?'Хозяин':'Мастер',exact:true}).click();}
async function fill(p,type='owner'){if(type==='practitioner'){await choose(p,type);await p.locator('#create-name').fill('  Мастер 😀  ');}await p.locator('#create-email').fill(' new@EXAMPLE.test ');await p.locator('#create-password').fill(secret);}
async function city(p){await form(p).getByLabel('Поиск города',{exact:true}).fill('Советск');await form(p).getByRole('button',{name:'Найти город',exact:true}).click();await form(p).getByRole('radio',{name:/Кировская область/}).check();}
const link=p=>p.getByRole('navigation',{name:'Разделы администрирования'}).getByRole('link',{name:'Мой аккаунт',exact:true});
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});browser=await chromium.launch({headless:true});
 for(const type of ['owner','practitioner'])await scenario(type+'-success-normalization-invalidation-clear',async()=>{
  const {p,state}=await open();try{
   await fill(p,type);if(type==='practitioner')await city(p);await submit(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();
   assert.equal(await p.locator('#create-email').inputValue(),'');assert.equal(await p.locator('#create-password').inputValue(),'');assert.equal(await p.locator('#create-name').count(),0);assert.match(await combo(p).innerText(),/Хозяин/);assert.ok(state.gets>=2);assert.equal(state.posts.length,1);
   const body=state.posts[0];assert.equal(body.email,'new@example.test');assert.ok(body.password===secret);assert.deepEqual(Object.keys(body).sort(),(type==='owner'?['type','email','password']:['type','email','password','name','citySelectionToken']).sort());
   if(type==='practitioner'){assert.equal(body.name,'Мастер 😀');assert.equal(body.citySelectionToken,cities[1].selectionToken);}
   await p.getByRole('button',{name:'Изменить new@example.test',exact:true}).waitFor();await link(p).click();await p.waitForURL('**/account');assert.equal(await p.getByRole('dialog').count(),0);
  }finally{await p.close();}
 });
 for(const kind of ['empty-email','bad-email','short-password','empty-name','blank-name','missing-city'])await scenario('validation-'+kind,async()=>{
  const {p,state}=await open();try{
   const practitioner=['empty-name','blank-name','missing-city'].includes(kind);await fill(p,practitioner?'practitioner':'owner');if(practitioner&&kind!=='missing-city')await city(p);
   if(kind==='empty-email')await p.locator('#create-email').fill('');if(kind==='bad-email')await p.locator('#create-email').fill('invalid');if(kind==='short-password')await p.locator('#create-password').fill(secret.slice(0,4));if(kind==='empty-name')await p.locator('#create-name').fill('');if(kind==='blank-name')await p.locator('#create-name').fill('   ');
   await submit(p).click();await form(p).getByRole('alert').waitFor();assert.equal(state.posts.length,0);assert.ok((await p.locator('#create-password').inputValue()).length>0);
   if(kind==='missing-city')assert.match(await form(p).getByRole('alert').innerText(),/Выберите город мастера/);if(kind.endsWith('name'))assert.match(await form(p).getByRole('alert').innerText(),/Имя мастера/);
  }finally{await p.close();}
 });
 await scenario('city-loading-error-empty-repeat-selection-invalidation-role',async()=>{
  const {p,state}=await open(390);try{
   await fill(p,'practitioner');state.cityMode='error';state.cityDelay=700;const search=form(p).getByRole('button',{name:'Найти город',exact:true}),query=form(p).getByLabel('Поиск города',{exact:true});
   await query.fill('Советск');await search.click();await form(p).getByText('Поиск городов…',{exact:true}).waitFor();assert.equal(await search.isDisabled(),true);await form(p).getByText(failures[1].error.message,{exact:true}).waitFor();
   state.cityMode='empty';state.cityDelay=0;await search.click();await form(p).getByText('Города не найдены. Уточните запрос',{exact:true}).waitFor();state.cityMode='ok';await search.click();await form(p).getByRole('radio',{name:/Кировская область/}).check();await form(p).getByText(/Выбран город: Советск — Кировская область/).waitFor();
   await query.fill('Советск другой');await submit(p).click();await form(p).getByText('Выберите город мастера',{exact:true}).waitFor();assert.equal(state.posts.length,0);
   await search.click();await form(p).getByRole('radio',{name:/Калининградская область/}).check();await search.click();await form(p).getByRole('radio',{name:/Кировская область/}).waitFor();await submit(p).click();assert.equal(state.posts.length,0);
   await form(p).getByRole('radio',{name:/Кировская область/}).check();await choose(p,'owner');await choose(p,'practitioner');assert.equal(await form(p).getByLabel('Поиск города',{exact:true}).inputValue(),'');
   await submit(p).click();await form(p).getByText('Выберите город мастера',{exact:true}).waitFor();assert.equal(state.posts.length,0);await choose(p,'owner');await submit(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(Object.keys(state.posts[0]).sort(),['email','password','type']);assert.ok(state.citySearches>=5);
  }finally{await p.close();}
 });
 await scenario('pending-disabled-double-submit-password-cleared',async()=>{
  const {p,state}=await open();try{
   await fill(p,'practitioner');await city(p);state.delay=1200;await submit(p).click();await p.waitForFunction(()=>document.querySelector('form[aria-label="Создание аккаунта"] button[type="submit"]').getAttribute('aria-busy')==='true');
   for(const loc of [combo(p),p.locator('#create-name'),p.locator('#create-email'),p.locator('#create-password'),form(p).getByLabel('Поиск города',{exact:true}),submit(p)])assert.equal(await loc.isDisabled(),true);
   assert.equal(await p.locator('#create-password').inputValue(),'');assert.equal(await form(p).getByRole('radio').last().isDisabled(),true);await submit(p).evaluate(e=>e.click());await form(p).evaluate(e=>e.requestSubmit());await p.keyboard.press('Enter');await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.equal(state.posts.length,1);
  }finally{await p.close();}
 });
 for(const mode of ['conflict','network'])await scenario('server-'+mode+'-retention-retry',async()=>{
  const {p,state}=await open();try{
   await fill(p,'practitioner');await city(p);state.mode=mode;await submit(p).click();await p.getByText(mode==='conflict'?failures[0].error.message:'Не удалось выполнить запрос. Попробуйте ещё раз',{exact:true}).waitFor();
   assert.equal(await p.locator('#create-password').inputValue(),'');assert.equal(await p.locator('#create-name').inputValue(),'  Мастер 😀  ');assert.equal(await p.locator('#create-email').inputValue(),'new@EXAMPLE.test');assert.equal(await form(p).getByRole('radio',{name:/Кировская область/}).isChecked(),true);assert.equal(await p.getByText('Изменения сохранены',{exact:true}).count(),0);
   state.mode='ok';await p.locator('#create-password').fill(secret);await submit(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.equal(state.posts.length,2);
  }finally{await p.close();}
 });
 for(const field of ['email','name','city'])await scenario('dirty-'+field+'-cancel-discard-requested-account',async()=>{
  const {p,state}=await open();try{
   if(field==='email')await p.locator('#create-email').fill('draft@example.test');else{await choose(p,'practitioner');if(field==='name')await p.locator('#create-name').fill('Черновик');else await city(p);}
   const edit=email=>p.getByRole('button',{name:'Изменить '+email,exact:true}),dialog=p.getByRole('dialog',{name:'Есть несохранённые изменения'});
   await edit(items[0].email).click();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();
   if(field==='email')assert.equal(await p.locator('#create-email').inputValue(),'draft@example.test');if(field==='name')assert.equal(await p.locator('#create-name').inputValue(),'Черновик');if(field==='city')assert.equal(await form(p).getByRole('radio',{name:/Кировская область/}).isChecked(),true);
   await edit(items[1].email).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();await p.locator('#edit-email').waitFor();assert.equal(await p.locator('#edit-email').inputValue(),items[1].email);assert.equal(await p.locator('#create-email').inputValue(),'');assert.equal(await p.locator('#create-name').count(),0);assert.equal(state.posts.length,0);
  }finally{await p.close();}
 });
 await scenario('dirty-navigation-and-password-only-policy',async()=>{
  const {p}=await open();try{
   await p.locator('#create-email').fill('draft@example.test');await link(p).click();const dialog=p.getByRole('dialog',{name:'Есть несохранённые изменения'});await dialog.waitFor();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await p.locator('#create-email').inputValue(),'draft@example.test');await p.locator('#create-email').fill('');await p.locator('#create-password').fill(secret);await link(p).click();await p.waitForURL('**/account');assert.equal(await dialog.count(),0);
  }finally{await p.close();}
 });
 for(const width of [1440,390])await scenario('layout-keyboard-labels-focus-'+width,async()=>{
  const {p}=await open(width);try{
   await combo(p).focus();assert.notEqual(await combo(p).evaluate(e=>getComputedStyle(e).outlineStyle),'none');await p.keyboard.press('ArrowDown');await form(p).getByRole('listbox').waitFor();await p.keyboard.press('Escape');assert.equal(await form(p).getByRole('listbox').count(),0);await p.keyboard.press('Tab');assert.equal(await p.locator('#create-email').evaluate(e=>e===document.activeElement),true);await choose(p,'practitioner');await city(p);
   assert.equal(await p.locator('#create-password').getAttribute('type'),'password');assert.equal(await p.locator('#create-password').getAttribute('autocomplete'),'new-password');assert.equal(await form(p).getAttribute('novalidate'),'');assert.equal(await p.locator('#create-name').getAttribute('required'),'');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await form(p).getByText(/Передайте его пользователю вручную/).waitFor();
   if(width===1440)await p.screenshot({path:'.cache/plan0063/K18b-account-create.png',fullPage:true});
  }finally{await p.close();}
 });
 for(const role of ['guest','owner','practitioner'])await scenario('guard-'+role,async()=>{
  const {p,state}=await open(390,role);try{if(role==='guest')await p.waitForURL('**/login');else await p.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(await form(p).count(),0);assert.equal(state.posts.length,0);}finally{await p.close();}
 });
 const sbRoot=resolve('apps/web/dist/storybook'),entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/Admin accounts'&&x.name.startsWith('Create'));assert.equal(entries.length,4);
 sb=createServer(async(req,res)=>{const path=resolve(sbRoot,'.'+new URL(req.url,'http://localhost').pathname);try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await scenario('story-'+entry.id+'-'+width,async()=>{
  const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push('story '+String(e)));await p.route('**/api/**',r=>{unknown.push({story:entry.id});return r.abort('blockedbyclient');});
  try{await p.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');await form(p).waitFor();if(entry.name==='Create Pending')assert.equal(await submit(p).isDisabled(),true);if(entry.name==='Create Practitioner'){await p.locator('#create-name').waitFor();await form(p).getByRole('button',{name:'Выбрать учебный город'}).click();await form(p).getByRole('button',{name:'Выбран учебный город'}).waitFor();}if(entry.name==='Create Validation')await form(p).getByRole('alert').waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}finally{await p.close();}
 });
 await scenario('no-JS-asset-unknown-API-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){errors.push('harness '+String(e).replaceAll(secret,'[redacted]'));}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,realWrites:0};await appendFile(report,'\n## Browser run 1 results\n\n'+fence+'json\n'+JSON.stringify(evidence,null,2)+'\n'+fence+'\n');console.log(JSON.stringify(evidence));if(results.some(x=>x.result==='FAIL')||errors.length||unknown.length)process.exitCode=1;
}

```

## Browser run 1 results

```json
{
  "results": [
    {
      "name": "owner-success-normalization-invalidation-clear",
      "result": "PASS"
    },
    {
      "name": "practitioner-success-normalization-invalidation-clear",
      "result": "PASS"
    },
    {
      "name": "validation-empty-email",
      "result": "PASS"
    },
    {
      "name": "validation-bad-email",
      "result": "PASS"
    },
    {
      "name": "validation-short-password",
      "result": "PASS"
    },
    {
      "name": "validation-empty-name",
      "result": "PASS"
    },
    {
      "name": "validation-blank-name",
      "result": "PASS"
    },
    {
      "name": "validation-missing-city",
      "result": "PASS"
    },
    {
      "name": "city-loading-error-empty-repeat-selection-invalidation-role",
      "result": "PASS"
    },
    {
      "name": "pending-disabled-double-submit-password-cleared",
      "result": "PASS"
    },
    {
      "name": "server-conflict-retention-retry",
      "result": "PASS"
    },
    {
      "name": "server-network-retention-retry",
      "result": "PASS"
    },
    {
      "name": "dirty-email-cancel-discard-requested-account",
      "result": "PASS"
    },
    {
      "name": "dirty-name-cancel-discard-requested-account",
      "result": "PASS"
    },
    {
      "name": "dirty-city-cancel-discard-requested-account",
      "result": "PASS"
    },
    {
      "name": "dirty-navigation-and-password-only-policy",
      "result": "PASS"
    },
    {
      "name": "layout-keyboard-labels-focus-1440",
      "result": "PASS"
    },
    {
      "name": "layout-keyboard-labels-focus-390",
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
      "name": "story-takeroom-admin-accounts--create-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-admin-accounts--create-pending-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-admin-accounts--create-practitioner-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-admin-accounts--create-validation-1440",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-admin-accounts--create-390",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-admin-accounts--create-pending-390",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-admin-accounts--create-practitioner-390",
      "result": "PASS"
    },
    {
      "name": "story-takeroom-admin-accounts--create-validation-390",
      "result": "PASS"
    },
    {
      "name": "no-JS-asset-unknown-API-errors",
      "result": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "realWrites": 0
}
```

## Final acceptance

- 30 browser scenarios PASS, first browser run; no retries. JS/asset errors0, unknown API0, real writes0. Synthetic passwords generated only in memory, never logged or persisted. Every /api/** call intercepted before navigation; unknown calls abort. All response variants schema-validated before browser launch. Browser and two local servers closed in finally.
- Coordinator shared B08 check2 + final K17b scoped lint, web and Storybook builds PASS; source digest 3671613507c0e2b359d43eb8c8b3295729276443f11346f24d022e93adc382aa. Frozen manifest 563/563 unchanged; preserved SHA 10/10 unchanged. Source trailing-space/final-newline checks PASS via Make/Docker inline Node.
- Command: direct SSH taskstree-local, cd -- /home/vladimir/Documents/TakeRoom; make -C prog sh with node --input-type=module inline script above. No harness/test/server files created. Scoped git diff --check PASS. Source formatting via make sh / pnpm exec prettier --write; first format failed due command quoting, fixed before source freeze; later format PASS.
- Screenshot .cache/plan0063/K18b-account-create.png visually reviewed via SSH bytes without local file copy. SHA256 58f24e884f7467310d66df7dcd45f9f7a82fb09466dd171c50821e6f4c357a8c. Empty password visible; clear labels, selected region, wrapped help copy and primary action. Mobile390 and desktop1440 no page overflow, keyboard/Escape/focus PASS.
- Scope: CreateAccountForm.tsx, CreateAccountForm.module.css, AdminAccountForms.stories.js, this report, screenshot. useFields/submit unchanged; Credentials/CredentialsPending exports retained. No dependencies/config/API/DB/git mutations.
- Limits: backend/domain behavior and native OS focus not claimed. Existing Workspace shell/server feedback, EditCredentialsForm, DiscardAccountDraft and AccountLifecycle remain outside migration scope. CityPicker slot is preserved (its fields already production kit from prior work); K18b does not claim to migrate it or complete K18. Parent/status/graph maintained by coordinator.
- Credentials and CredentialsPending export blocks compared to HEAD baseline: byte-identical.
