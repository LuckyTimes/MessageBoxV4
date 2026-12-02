# K18c — account credentials editor

Status: complete — 37 scoped browser cases PASS on frozen B09 source.
Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom.

Scope: EditCredentialsForm.tsx, its CSS Module, AdminAccountForms.stories.js, this report, .cache/plan0063/K18c-account-edit.png. K18b Create exports preserved. Existing dirty baseline retained.

## Preserved baseline SHA256

```text
6ca05c8a3d70a702794d2dd71ba4af97ec4138b3558de87ce5c7d2b3c5c2066b  apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.tsx
1df0b1839f9953bfddd8a6ce888951d850d1959972de4570ed08b28f7cc061f4  apps/web/src/pages/admin-accounts/ui/AdminAccountsPage.module.css
81e8bb9d8ac97ad8286ef991b90603359710c5ad7cd505f54d5b95607b8dbfc7  apps/web/src/pages/admin-accounts/ui/AccountsBrowser.tsx
c724bfa6fc4df7d1da8607f8188c3e7089e7084de0fc4e40134d59d7c53f6e9b  apps/web/src/pages/admin-accounts/ui/AdminAccountTable.tsx
ce3db385a423a60366ad12fc686f7e5390973a3cf296408fbbc42f9e63912c5d  apps/web/src/pages/admin-accounts/ui/DiscardAccountDraft.tsx
e1e726e890f9e4573c547aa85255941a242d0a1f07e806168ed7e0821cfd723e  apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx
758c6bf5c5b3ab5b4a92dab824444ba01d350d1e6f6a10021cc59f3992a2521e  apps/web/src/features/admin-accounts/ui/CreateAccountForm.module.css
b8ac2ea42d1618e9eaea9bc637ad81f45804dd330ded7979aaa908fac3823721  apps/web/src/features/admin-accounts/model/use-admin-accounts.ts
90b9d35a8168c8c0a7cf337d333d915c05177c1d8cc780da03d682dbada5e697  apps/web/src/features/admin-accounts/api/admin-accounts.ts
cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8  packages/contracts/src/accounts.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b  apps/web/src/app/AuthRoute.tsx
3c54c268dace0abf7118b82d4e61a253bb060aebb15d197f52bd2f31233ad3fc  apps/web/src/features/account-lifecycle/index.ts
f69baa2a41624660185aed9bd035df97f441463292c6811900c3bde93e887c21  apps/web/src/features/account-lifecycle/api/lifecycle.ts
6f45175fef1adb3020b6b644c2804c6b4b9784cabc91b67df47e185777fe2597  apps/web/src/features/account-lifecycle/ui/AccountLifecycle.tsx
b68a40adc59b0ff14b5e72b0e3c3c7d1bb68c5cbb65523a20b31c4d0ffee98fc  apps/web/src/features/account-lifecycle/ui/AccountLifecycle.stories.js
709a956b1b90baebee4cf8c8d7f4f31f20493df8b05bdc7b8c4b5796c7140d66  apps/web/src/features/account-lifecycle/model/use-account-lifecycle.ts
```

## Source commands

Direct SSH with cd to project; Python scoped file edits. No check/build/browser before coordinator gate.

## Inline browser run 1

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
import {AccountResponse,AccountListResponse,UpdateAccountCredentialsRequest,ApiError,CityListResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K18c-account-edit.md',results=[],errors=[],unknown=[],secret=randomUUID(),fence=String.fromCharCode(96).repeat(3);
const long='long-account-address-for-layout-verification@long-example-domain.test';
const items=[['owner','active'],['practitioner','blocked'],['admin','active'],['owner','deleted']].map(([type,status],i)=>AccountResponse.parse({id:'00000000-0000-4000-8000-00000000000'+(i+1),type,status,email:(i===0?long:type+i+'@example.test')}));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[2],type}));
const failures=[ApiError.parse({error:{code:'CONFLICT',message:'Этот email уже используется'}}),ApiError.parse({error:{code:'INTERNAL_ERROR',message:'Не удалось сохранить данные'}})];
const cities=CityListResponse.parse({items:[]});
AccountListResponse.parse({items,total:items.length});
for(const email of ['changed@example.test','retry@example.test','both@example.test'])AccountListResponse.parse({items:items.map((x,i)=>i===0?AccountResponse.parse({...x,email}):x),total:items.length});
for(const value of [secret,String.fromCodePoint(0x1f680).repeat(12),String.fromCodePoint(0x1f680).repeat(64)])UpdateAccountCredentialsRequest.parse({password:value});
for(const value of [String.fromCodePoint(0x1f680).repeat(11),String.fromCodePoint(0x1f680).repeat(65),String.fromCharCode(0xd800)])assert.equal(UpdateAccountCredentialsRequest.safeParse({password:value}).success,false);
const require=createRequire(resolve('apps/web/package.json')),{preview}=await import(require.resolve('vite'));
let browser,server,sb;
const form=p=>p.getByRole('form',{name:'Изменение данных входа',exact:true}),submit=p=>form(p).getByRole('button',{name:'Сохранить данные входа',exact:true}),email=p=>p.locator('#edit-email'),password=p=>p.locator('#edit-password');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const clean=e=>String(e).replaceAll(secret,'[redacted]');
async function scenario(name,fn){try{await fn();results.push({name,result:'PASS',attempt:1});}catch(e){results.push({name,result:'FAIL',attempt:1,error:clean(e)});}console.log(name+': '+results.at(-1).result);}
async function open(width=1440,role='admin'){
 const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});p.setDefaultTimeout(6000);
 p.on('pageerror',e=>errors.push(clean(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('asset '+r.status()+' '+r.url());});
 const state={patches:[],gets:0,mode:'ok',delay:0,list:items.map(x=>({...x}))};
 await p.route('**/api/**',async route=>{try{
  const req=route.request(),path=new URL(req.url()).pathname,method=req.method(),send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(path==='/api/v1/auth/sessions/current'&&method==='GET')return role==='guest'?send(401,failures[0]):send(200,sessions.find(x=>x.type===role));
  if(path==='/api/v1/admin/accounts'&&method==='GET'){state.gets++;return send(200,AccountListResponse.parse({items:state.list,total:state.list.length}));}
  if(path==='/api/v1/geography/cities/search'&&method==='POST')return send(200,cities);
  const match=path.match(/^\/api\/v1\/admin\/accounts\/([^/]+)\/credentials$/);
  if(match&&method==='PATCH'){
   const body=UpdateAccountCredentialsRequest.parse(req.postDataJSON());state.patches.push({id:match[1],body});await wait(state.delay);
   if(state.mode==='conflict')return send(409,failures[0]);if(state.mode==='generic')return send(500,failures[1]);
   state.list=state.list.map(x=>x.id===match[1]?AccountResponse.parse({...x,...(body.email?{email:body.email}:{})}):x);
   return route.fulfill({status:204});
  }
  unknown.push({path,method});return route.abort('blockedbyclient');
 }catch(e){errors.push('route '+clean(e));await route.abort('failed');}});
 await p.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+'/admin/accounts');
 if(role==='admin')await p.getByRole('table',{name:'Аккаунты',exact:true}).waitFor();
 return {p,state};
}
async function select(p,i=0){await p.getByRole('button',{name:'Изменить '+items[i].email,exact:true}).click();await form(p).waitFor();}
const link=p=>p.getByRole('navigation',{name:'Разделы администрирования'}).getByRole('link',{name:'Мой аккаунт',exact:true});
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});browser=await chromium.launch({headless:true});
 await scenario('roles-status-selection-lifecycle',async()=>{
  const {p,state}=await open();try{
   for(let i=0;i<3;i++){await select(p,i);assert.equal(await email(p).inputValue(),items[i].email);}
   assert.equal(await p.getByRole('button',{name:'Изменить '+items[3].email,exact:true}).count(),0);
   await p.getByRole('region',{name:'Состояние аккаунта '+items[0].email}).getByRole('button',{name:'Заблокировать аккаунт',exact:true}).waitFor();
   await p.getByRole('region',{name:'Состояние аккаунта '+items[1].email}).getByRole('button',{name:'Разблокировать аккаунт',exact:true}).waitFor();
   assert.equal(await p.getByRole('region',{name:'Состояние аккаунта '+items[2].email}).count(),0);
   await p.getByText('Аккаунт удалён. История сохранена.',{exact:true}).waitFor();assert.equal(state.patches.length,0);
  }finally{await p.close();}
 });
 for(const mode of ['email','password','both','unicode12','unicode64'])await scenario('payload-'+mode+'-target-invalidation-close',async()=>{
  const {p,state}=await open();try{
   await select(p);const codepoint=String.fromCodePoint(0x1f680);
   if(mode==='email'||mode==='both')await email(p).fill(mode==='both'?' both@EXAMPLE.test ':' changed@EXAMPLE.test ');
   if(mode!=='email')await password(p).fill(mode==='unicode12'?codepoint.repeat(12):mode==='unicode64'?codepoint.repeat(64):secret);
   await submit(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();await form(p).waitFor({state:'detached'});
   assert.equal(state.patches.length,1);assert.equal(state.patches[0].id,items[0].id);const body=state.patches[0].body;
   assert.deepEqual(Object.keys(body).sort(),mode==='email'?['email']:mode==='both'?['email','password']:['password']);
   if(mode==='email'||mode==='both')assert.equal(body.email,mode==='both'?'both@example.test':'changed@example.test');
   assert.ok(state.gets>=2);await p.getByRole('button',{name:'Изменить '+(body.email??items[0].email),exact:true}).waitFor();
   await link(p).click();await p.waitForURL('**/account');assert.equal(await p.getByRole('dialog').count(),0);
  }finally{await p.close();}
 });
 for(const kind of ['empty-payload','empty-email','invalid-email','short','unicode11','unicode65','malformed'])await scenario('validation-'+kind,async()=>{
  const {p,state}=await open();try{
   await select(p);
   if(kind==='empty-email')await email(p).fill('');if(kind==='invalid-email')await email(p).fill('invalid');
   if(kind==='short')await password(p).fill(secret.slice(0,4));if(kind==='unicode11'||kind==='unicode65')await password(p).fill(String.fromCodePoint(0x1f680).repeat(kind==='unicode11'?11:65));
   if(kind==='malformed')await password(p).fill(String.fromCharCode(0xd800));
   const original=await password(p).inputValue();await submit(p).click();await form(p).getByRole('alert').waitFor();assert.equal(state.patches.length,0);assert.equal(await password(p).inputValue(),original);
   if(kind==='empty-payload')assert.match(await form(p).getByRole('alert').innerText(),/Укажите email или новый пароль/);
  }finally{await p.close();}
 });
 await scenario('pending-disabled-double-submit-cleared',async()=>{
  const {p,state}=await open();try{
   await select(p);await email(p).fill('changed@example.test');await password(p).fill(secret);state.delay=1000;await submit(p).click();
   await p.waitForFunction(()=>document.querySelector('#edit-email')?.disabled);assert.equal(await password(p).inputValue(),'');assert.equal(await password(p).isDisabled(),true);assert.equal(await submit(p).isDisabled(),true);assert.equal(await submit(p).getAttribute('aria-busy'),'true');
   await form(p).evaluate(e=>{e.requestSubmit();e.requestSubmit();});await p.keyboard.press('Enter');
   await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.equal(state.patches.length,1);
  }finally{await p.close();}
 });
 for(const mode of ['conflict','generic'])await scenario('server-'+mode+'-draft-cleared-password-retry',async()=>{
  const {p,state}=await open();try{
   await select(p);await email(p).fill('retry@example.test');await password(p).fill(secret);state.mode=mode;await submit(p).click();await p.getByText(failures[mode==='conflict'?0:1].error.message,{exact:true}).waitFor();
   assert.equal(await email(p).inputValue(),'retry@example.test');assert.equal(await password(p).inputValue(),'');assert.equal(await p.getByText('Изменения сохранены',{exact:true}).count(),0);
   state.mode='ok';await password(p).fill(secret);await submit(p).click();await form(p).waitFor({state:'detached'});assert.equal(state.patches.length,2);assert.equal(state.patches[1].id,items[0].id);
  }finally{await p.close();}
 });
 await scenario('self-update-session-cleared-password-changed-guard',async()=>{
  const {p,state}=await open();try{await select(p,2);await password(p).fill(secret);await submit(p).click();await p.waitForURL('**/login?changed=1');assert.equal(state.patches.length,1);assert.equal(state.patches[0].id,items[2].id);assert.deepEqual(Object.keys(state.patches[0].body),['password']);}finally{await p.close();}
 });
 await scenario('dirty-same-id-stay-escape-discard-target',async()=>{
  const {p,state}=await open();try{
   await select(p);await email(p).fill('draft@example.test');await password(p).fill(secret);await select(p);assert.equal(await email(p).inputValue(),'draft@example.test');
   await p.getByRole('button',{name:'Изменить '+items[1].email,exact:true}).click();let dialog=p.getByRole('dialog',{name:'Есть несохранённые изменения'});await dialog.waitFor();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await email(p).inputValue(),'draft@example.test');assert.ok((await password(p).inputValue()).length>0);
   await p.getByRole('button',{name:'Изменить '+items[1].email,exact:true}).click();await dialog.waitFor();await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await email(p).inputValue(),'draft@example.test');
   await p.getByRole('button',{name:'Изменить '+items[1].email,exact:true}).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();assert.equal(await email(p).inputValue(),items[1].email);assert.equal(await password(p).inputValue(),'');
   await password(p).fill(secret);await submit(p).click();await form(p).waitFor({state:'detached'});assert.equal(state.patches[0].id,items[1].id);
  }finally{await p.close();}
 });
 await scenario('dirty-navigation-guard-password-only-policy',async()=>{
  const {p}=await open();try{
   await select(p);await email(p).fill('draft@example.test');await link(p).click();const dialog=p.getByRole('dialog',{name:'Есть несохранённые изменения'});await dialog.waitFor();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await email(p).inputValue(),'draft@example.test');
   await email(p).fill(items[0].email);await password(p).fill(secret);await link(p).click();await p.waitForURL('**/account');assert.equal(await dialog.count(),0);
  }finally{await p.close();}
 });
 await scenario('refetch-preserves-selected-draft',async()=>{
  const {p,state}=await open();try{
   await select(p);await email(p).fill('draft@example.test');const initial=state.gets;
   await p.evaluate(()=>window.dispatchEvent(new Event('offline')));await wait(31000);await p.evaluate(()=>window.dispatchEvent(new Event('online')));
   for(let i=0;i<40&&state.gets===initial;i++)await wait(100);
   assert.ok(state.gets>initial);assert.equal(await email(p).inputValue(),'draft@example.test');await form(p).getByText(items[0].email,{exact:true}).waitFor();
  }finally{await p.close();}
 });
 for(const width of [1440,390])await scenario('layout-labels-keyboard-focus-'+width,async()=>{
  const {p}=await open(width);try{
   await select(p);await email(p).focus();assert.equal(await email(p).evaluate(e=>e.labels[0].textContent),'Email для входа');assert.notEqual(await email(p).evaluate(e=>getComputedStyle(e).outlineStyle),'none');await p.keyboard.press('Tab');assert.equal(await password(p).evaluate(e=>e===document.activeElement),true);
   assert.equal(await email(p).getAttribute('autocomplete'),'off');assert.equal(await password(p).getAttribute('autocomplete'),'new-password');assert.equal(await password(p).getAttribute('type'),'password');assert.equal(await form(p).getAttribute('novalidate'),'');
   await form(p).getByText(/Оставьте пароль пустым/).waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await password(p).inputValue(),'');
   if(width===1440)await p.screenshot({path:'.cache/plan0063/K18c-account-edit.png',fullPage:true});
  }finally{await p.close();}
 });
 for(const role of ['guest','owner','practitioner'])await scenario('guard-'+role,async()=>{
  const {p,state}=await open(390,role);try{if(role==='guest')await p.waitForURL('**/login');else await p.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(await form(p).count(),0);assert.equal(state.patches.length,0);}finally{await p.close();}
 });
 const sbRoot=resolve('apps/web/dist/storybook'),entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&x.title==='TakeRoom/Admin accounts'&&x.name.startsWith('Credentials'));assert.equal(entries.length,5);
 sb=createServer(async(req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname,path=resolve(sbRoot,'.'+(pathname==='/'?'/index.html':pathname));try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await scenario('story-'+entry.id+'-'+width,async()=>{
  const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push('story '+clean(e)));await p.route('**/api/**',r=>{unknown.push({story:entry.id});return r.abort('blockedbyclient');});
  try{
   await p.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');await form(p).waitFor();
   if(entry.name==='Credentials Pending'){assert.equal(await submit(p).isDisabled(),true);assert.equal(await email(p).isDisabled(),true);}
   if(entry.name==='Credentials Validation')await form(p).getByRole('alert').waitFor();
   if(entry.name==='Credentials Callback Failure'){await email(p).fill('story@example.test');await password(p).fill(secret);await submit(p).click();await p.getByRole('alert').waitFor();assert.equal(await email(p).inputValue(),'story@example.test');assert.equal(await password(p).inputValue(),'');}
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }finally{await p.close();}
 });
 await scenario('actual-storybook-manager-pending-Control',async()=>{
  const p=await browser.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(10000);await p.route('**/api/**',r=>{unknown.push({manager:true});return r.abort('blockedbyclient');});
  try{
   await p.goto('http://127.0.0.1:'+sb.address().port+'/?path=/story/takeroom-admin-accounts--credentials');await p.getByRole('tab',{name:/Controls/}).click();
   const preview=p.frameLocator('#storybook-preview-iframe');await preview.locator('#edit-email').waitFor();
   const row=p.getByRole('row').filter({has:p.getByText('pending',{exact:true})});await row.waitFor();await row.getByRole('switch').click();
   await preview.locator('#edit-email:disabled').waitFor();assert.equal(await preview.getByRole('button',{name:'Сохранить данные входа'}).isDisabled(),true);
  }finally{await p.close();}
 });
 await scenario('no-JS-asset-unknown-API-errors',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){errors.push('harness '+clean(e));}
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
      "name": "roles-status-selection-lifecycle",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "payload-email-target-invalidation-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "payload-password-target-invalidation-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "payload-both-target-invalidation-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "payload-unicode12-target-invalidation-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "payload-unicode64-target-invalidation-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "validation-empty-payload",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "validation-empty-email",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "validation-invalid-email",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "validation-short",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "validation-unicode11",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "validation-unicode65",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "validation-malformed",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "pending-disabled-double-submit-cleared",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "server-conflict-draft-cleared-password-retry",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "server-generic-draft-cleared-password-retry",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "self-update-session-cleared-password-changed-guard",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-same-id-stay-escape-discard-target",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-navigation-guard-password-only-policy",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "refetch-preserves-selected-draft",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "layout-labels-keyboard-focus-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "layout-labels-keyboard-focus-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "guard-guest",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "guard-owner",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "guard-practitioner",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-pending-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-long-email-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-validation-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-callback-failure-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-pending-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-long-email-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-validation-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-admin-accounts--credentials-callback-failure-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "actual-storybook-manager-pending-Control",
      "result": "FAIL",
      "attempt": 1,
      "error": "TimeoutError: locator.click: Timeout 10000ms exceeded.\nCall log:\n  - waiting for getByRole('row').filter({ has: getByText('pending', { exact: true }) }).getByRole('switch')\n    - locator resolved to <input role=\"switch\" name=\"pending\" type=\"checkbox\" id=\"control-pending\"/>\n  - attempting click action\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n    - waiting 20ms\n    2 × waiting for element to be visible, enabled and stable\n      - element is visible, enabled and stable\n      - scrolling into view if needed\n      - done scrolling\n      - <td>…</td> intercepts pointer events\n    - retrying click action\n      - waiting 100ms\n    19 × waiting for element to be visible, enabled and stable\n       - element is visible, enabled and stable\n       - scrolling into view if needed\n       - done scrolling\n       - <td>…</td> intercepts pointer events\n     - retrying click action\n       - waiting 500ms\n"
    },
    {
      "name": "no-JS-asset-unknown-API-errors",
      "result": "PASS",
      "attempt": 1
    }
  ],
  "errors": [],
  "unknown": [],
  "realWrites": 0
}
```

## Inline browser run 2 — only failed Controls case

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const root=resolve('apps/web/dist/storybook'),report='memory/verification/0063-K18c-account-edit.md',errors=[],unknown=[],results=[];
let sb,browser;
try{
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));assert.ok(index.entries['takeroom-admin-accounts--credentials']);
 sb=createServer(async(req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname,path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));try{assert.ok(path.startsWith(root+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));browser=await chromium.launch({headless:true});
 const p=await browser.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(10000);
 p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push('asset '+r.status()+' '+r.url());});
 await p.route('**/api/**',r=>{unknown.push(new URL(r.request().url()).pathname);return r.abort('blockedbyclient');});
 await p.goto('http://127.0.0.1:'+sb.address().port+'/?path=/story/takeroom-admin-accounts--credentials');
 await p.getByRole('tab',{name:/Controls/}).click();
 const preview=p.frameLocator('#storybook-preview-iframe');await preview.locator('#edit-email').waitFor();
 const control=p.locator('#control-pending');await control.focus();await p.keyboard.press('Space');
 await preview.locator('#edit-email:disabled').waitFor();assert.equal(await preview.getByRole('button',{name:'Сохранить данные входа'}).isDisabled(),true);
 await control.focus();await p.keyboard.press('Space');await preview.locator('#edit-email:not(:disabled)').waitFor();
 assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);results.push({name:'actual-storybook-manager-pending-Control',attempt:2,result:'PASS'});
}catch(e){results.push({name:'actual-storybook-manager-pending-Control',attempt:2,result:'FAIL',error:String(e)});process.exitCode=1;}
finally{
 if(browser)await browser.close();if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,realWrites:0},fence=String.fromCharCode(96).repeat(3);
 await appendFile(report,'\n## Browser run 2 targeted Controls results\n\n'+fence+'json\n'+JSON.stringify(evidence,null,2)+'\n'+fence+'\n');console.log(JSON.stringify(evidence));
}

```

## Browser run 2 targeted Controls results

```json
{
  "results": [
    {
      "name": "actual-storybook-manager-pending-Control",
      "attempt": 2,
      "result": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "realWrites": 0
}
```

## Final verification

- Preserved baseline SHA256: 17/17 unchanged. Scoped source/report whitespace and final newline PASS through make sh / inline Node.
- Screenshot SHA256: 693a7eb428d20c7429159b64d438572d7545b618f4ec52e336aa0e3a9794a791. Visually reviewed via SSH bytes: editor long email and hint wrap, clear labels, visible keyboard focus, empty password, primary action. Existing list has internal horizontal scrolling; list/lifecycle and legacy Workspace shell are outside K18c scope.

- Shared coordinator gates: make -C prog check (B09 check2), make -C prog sh with pnpm --filter @app/web run build and pnpm --filter @app/web run storybook:build PASS. Manifest .cache/plan0063/B09-source-sha256.json: 578 entries, coordinator source digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19. No independent competing build/check.
- Browser history: run1 36 PASS, 1 FAIL (manager checkbox pointer hit intercepted by its table cell); run2 only that case, keyboard focus+Space, PASS. Passed cases were not rerun. Both runs: JS/asset errors0, unknown API0, real writes0; every /api/** request intercepted before navigation, unknown requests aborted, fixtures preflight validated, browser/servers closed in finally. Synthetic secrets generated in memory; not persisted in screenshot/log/report.
- Source handler review: useFields and submit byte-preserved from original; only presentation and event adapters changed. K18b Create/CreatePending/CreatePractitioner/CreateValidation retained; model/API/props unchanged.
- Exact shell execution envelope: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<...'`, shell=/bin/sh, login=false. Each browser script above was passed to `node --input-type=module` via stdin inside Make/Docker; no harness/fixture/server files created.
- Formatting command inside Make/Docker: `pnpm exec prettier --write apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx apps/web/src/features/admin-accounts/ui/EditCredentialsForm.module.css apps/web/src/features/admin-accounts/ui/AdminAccountForms.stories.js` PASS.
- Scoped whitespace gate: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check -- apps/web/src/features/admin-accounts/ui memory/verification/0063-K18c-account-edit.md'` PASS. New CSS/report files additionally checked inline through Make/Docker for trailing whitespace and final newline.
- Limits: mocked browser confirms UI integration and existing client behavior, not live backend writes/domain behavior or native OS focus. Legacy page/Workspace server-feedback shell, DiscardAccountDraft, AccountLifecycle and internal table scrolling remain outside K18c; K18 as a whole is not complete. Parent/status/graph maintained by coordinator. No dependencies/config/API/DB/commit/push changes.
