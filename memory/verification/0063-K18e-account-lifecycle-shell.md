# K18e — account lifecycle and shell

Status: complete — K18e scoped acceptance PASS; K18 as a whole remains separate.
Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom; Git root: prog.
Accepted K18a/b/c retained; only nine assigned files. Existing dirty baseline preserved.

## Preserved SHA256 before source edits

```text
645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b  apps/web/src/app/AuthRoute.tsx
8d2b37fccaadea318faad6c4b89bb68eb16569bb4b6396ba7e8c065261758c96  apps/web/src/app/query-client.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
f69baa2a41624660185aed9bd035df97f441463292c6811900c3bde93e887c21  apps/web/src/features/account-lifecycle/api/lifecycle.ts
3c54c268dace0abf7118b82d4e61a253bb060aebb15d197f52bd2f31233ad3fc  apps/web/src/features/account-lifecycle/index.ts
709a956b1b90baebee4cf8c8d7f4f31f20493df8b05bdc7b8c4b5796c7140d66  apps/web/src/features/account-lifecycle/model/use-account-lifecycle.ts
90b9d35a8168c8c0a7cf337d333d915c05177c1d8cc780da03d682dbada5e697  apps/web/src/features/admin-accounts/api/admin-accounts.ts
dd6ad675fed2c2771c6b0fd95d6a82406f6d16676822fdab64e4a3afaa553d4f  apps/web/src/features/admin-accounts/index.ts
b8ac2ea42d1618e9eaea9bc637ad81f45804dd330ded7979aaa908fac3823721  apps/web/src/features/admin-accounts/model/use-admin-accounts.ts
147865d1e87ba62d7f286fce6bdd415c6e89c9bf00b3b1fbaf714a1e2dfa4ead  apps/web/src/features/admin-accounts/ui/AdminAccountForms.stories.js
758c6bf5c5b3ab5b4a92dab824444ba01d350d1e6f6a10021cc59f3992a2521e  apps/web/src/features/admin-accounts/ui/CreateAccountForm.module.css
e1e726e890f9e4573c547aa85255941a242d0a1f07e806168ed7e0821cfd723e  apps/web/src/features/admin-accounts/ui/CreateAccountForm.tsx
4adecef6b50aa26d2d73a5e1e49c15054440e630acf425b8a5f00f7487dd3d24  apps/web/src/features/admin-accounts/ui/EditCredentialsForm.module.css
37ccd5657b5f76500126fd2179baf21e312456bad63cf4e52d7e1158a1d54cd4  apps/web/src/features/admin-accounts/ui/EditCredentialsForm.tsx
c8e81f935e250e3f2659c37466dfef8619e277b7fd0975534c8d6333113485a7  apps/web/src/features/practitioner-city/api/practitioner-city.ts
9bcc03a3212d6967a52f5357529640ec58a3c835003d912d00ea7c48c46e43b6  apps/web/src/features/practitioner-city/index.ts
9dfff7572b6031132d52695cf942adc3a8f9c88c1a759fc9f37966b20d58e96c  apps/web/src/features/practitioner-city/model/use-city-search.ts
352eb441c76cebed6733983a7d53cd7b32703b6640918bd0cf13129ef3da9a94  apps/web/src/features/practitioner-city/model/use-practitioner-profile.spec.ts
1174ebaf6204b2c43e08df2d047a3caa476573ca9d1cf2f38b443acd5ac8ec72  apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts
8d82b41959b84bf26a2d6725eefffe19703a75a7b495fee3419d0b365b5e3c35  apps/web/src/features/practitioner-city/ui/CityOptions.tsx
677569faf76ecdd7e3c52daccc9bbb0ef90c08e3abab020dde43d29894b9ea57  apps/web/src/features/practitioner-city/ui/CityPicker.spec.ts
7a6466c24c83b86a4aeaf1d422ce8a9a5bd8a1bfe3be003c3694d007783994b3  apps/web/src/features/practitioner-city/ui/CityPicker.stories.js
d1b5186366a708f91eb22fc4528cad89d9da086393936f06f61c565bceb200f5  apps/web/src/features/practitioner-city/ui/CityPicker.tsx
913cfb07baf9eb637fcae6566e3f469a25db9f9d492894870a434b441abe3b66  apps/web/src/features/practitioner-city/ui/CitySearchFields.tsx
956f4ed50b96e8becaa6a064cabec32f3427e1d84f0bd03291a53d9100fdd5ca  apps/web/src/features/practitioner-city/ui/PractitionerCity.module.css
af5d5cb9d6e16d726c528bbd38e4d0b51439d4a1cc42f8a7e571e96f808041cb  apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx
b767aee546254e9c1e6d1a49d06e377097ddedcf3395c436d61d1fd87d0fdfb6  apps/web/src/pages/admin-accounts/ui/AccountsBrowser.module.css
81e8bb9d8ac97ad8286ef991b90603359710c5ad7cd505f54d5b95607b8dbfc7  apps/web/src/pages/admin-accounts/ui/AccountsBrowser.tsx
703a7d0d8d27237c679aa837dc82ccca48978a574329839cf4ac0a19fe1e0250  apps/web/src/pages/admin-accounts/ui/AdminAccountFilters.module.css
75d406ec665df1b3f413eb000d98c66251674b0d12ecd6a71f59d4cc6983ff84  apps/web/src/pages/admin-accounts/ui/AdminAccountFilters.tsx
7f7743f1d4acb96e654f90a4647ffda886d11fa67ed3f83cb5db2454525490c1  apps/web/src/pages/admin-accounts/ui/AdminAccountTable.module.css
0024c11c1b0824e153a7e798b9a9218a2d1bb8dc690b940a273525e7e5fbeb29  apps/web/src/pages/admin-accounts/ui/AdminAccountTable.stories.js
c724bfa6fc4df7d1da8607f8188c3e7089e7084de0fc4e40134d59d7c53f6e9b  apps/web/src/pages/admin-accounts/ui/AdminAccountTable.tsx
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

## Source stage

Seven scoped source files updated. Legacy imports removed from three changed TSX; registration, selection, mutation and API unchanged. Desktop shell uses wide WorkspacePage, 740px minimum list and 320px editor; stacks below 1240px. Existing unused list/filter/account CSS retained.

Commands via direct SSH local (shell=/bin/sh, login=false):
- make -C prog sh stdin: pnpm exec prettier --write plus the seven scope source paths — PASS.
- git -C prog diff --check -- apps/web/src/features/account-lifecycle/ui apps/web/src/pages/admin-accounts/ui memory/verification/0063-K18e-account-lifecycle-shell.md — PASS.
- Inline Python SHA256 comparison: 66/66 unchanged.

SOURCE_READY; shared check/web/Storybook pending coordinator. No browser run.

## Shared gate

Coordinator B10 common check1/web/Storybook PASS; frozen manifest 583 files digest 35478477fa0d8471183860e166b997a759fa7098b442637d52ab3e4889dc4116. GO_BROWSER received.

## Browser run 1 inline script

Command: direct SSH local, make -C prog sh stdin node --input-type=module <<"JS" with the following script. Existing Vite preview and Storybook static server bind only 127.0.0.1 inside tools container; every page intercepted before navigation. All fixture variants schema preflight; unknown API/external requests abort. Source query defaults reviewed: list staleTime 30000, refetchOnWindowFocus false; lifecycle retry false, invalidates admin-accounts/publication/booking.

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';
import {AccountResponse,AccountListResponse,AccountLifecycleRequest,AccountLifecycleResponse,UpdateAccountCredentialsRequest,ApiError,CityListResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K18e-account-lifecycle-shell.md',results=[],errors=[],unknown=[],secret=randomUUID(),fence=String.fromCharCode(96).repeat(3);
const pairs=[['owner','active'],['practitioner','active'],['owner','blocked'],['practitioner','blocked'],['owner','deleted'],['practitioner','deleted'],['admin','active']];
const items=pairs.map(([type,status],i)=>AccountResponse.parse({id:'00000000-0000-4000-8000-00000000000'+(i+1),type,status,email:(i===0?'long-account-contact.for.layout@example.test':type+i+'@example.test')}));
const sessions=['admin','owner','practitioner'].map(type=>AccountResponse.parse({...items[6],type}));
const refusal=ApiError.parse({error:{code:'CONFLICT',message:'Удаление запрещено: есть будущие или идущие брони'}});
const guestError=ApiError.parse({error:{code:'UNAUTHORIZED',message:'Необходим вход'}});
const cities=CityListResponse.parse({items:[]});
AccountListResponse.parse({items,total:items.length});
for(const item of items)for(const status of ['active','blocked','deleted']){
 AccountResponse.parse({...item,status});
 AccountListResponse.parse({items:items.map(x=>x.id===item.id?{...x,status}:x),total:items.length});
 for(const cancelledBookings of [0,3])AccountLifecycleResponse.parse({accountId:item.id,status,cancelledBookings});
}
AccountLifecycleResponse.parse({accountId:'10000000-0000-4000-8000-000000000001',status:'blocked',cancelledBookings:3});
for(const email of ['updated@example.test','draft@example.test'])AccountResponse.parse({...items[0],email});
UpdateAccountCredentialsRequest.parse({email:'updated@example.test'});
const require=createRequire(resolve('apps/web/package.json')),{preview}=await import(require.resolve('vite'));
const sbRoot=resolve('apps/web/dist/storybook');
let browser,server,sb,appOrigin,sbOrigin;
const clean=e=>String(e).replaceAll(secret,'[redacted]');
async function scenario(name,fn){try{await fn();results.push({name,result:'PASS',attempt:1});}catch(e){results.push({name,result:'FAIL',attempt:1,error:clean(e)});}console.log(name+': '+results.at(-1).result);}
const label={block:'Заблокировать аккаунт',unblock:'Разблокировать аккаунт',delete:'Удалить аккаунт'};
const region=(p,i)=>p.getByRole('region',{name:'Состояние аккаунта '+items[i].email,exact:true});
const edit=(p,i)=>p.getByRole('button',{name:'Изменить '+items[i].email,exact:true});
const editor=p=>p.getByRole('form',{name:'Изменение данных входа',exact:true});
async function mockPage(width,role='admin'){
 const p=await browser.newPage({viewport:{width,height:width===390?844:1000},serviceWorkers:'block'});
 p.setDefaultTimeout(7000);
 const state={posts:[],patches:[],gets:0,list:items.map(x=>({...x})),mode:'ok',cancelled:3,hold:null,entered:false};
 p.on('pageerror',e=>errors.push(clean(e)));
 p.on('response',r=>{if(r.status()>=400&&!/\/(api\/)?v1\//.test(r.url()))errors.push('asset '+r.status()+' '+r.url());});
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname.replace(/^\/api/,'');
  const send=(status,data)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  try{
   if(path.startsWith('/v1/')){
    if(path==='/v1/auth/sessions/current'&&req.method()==='GET')return role==='guest'?send(401,guestError):send(200,sessions.find(x=>x.type===role));
    if(path==='/v1/admin/accounts'&&req.method()==='GET'){state.gets++;return send(200,AccountListResponse.parse({items:state.list,total:state.list.length}));}
    if(path==='/v1/geography/cities/search'&&req.method()==='POST')return send(200,cities);
    const m=path.match(/^\/v1\/admin\/accounts\/([^/]+)\/lifecycle$/);
    if(m&&req.method()==='POST'){
     const body=AccountLifecycleRequest.parse(req.postDataJSON());assert.deepEqual(Object.keys(req.postDataJSON()),['action']);
     state.posts.push({id:m[1],body});state.entered=true;if(state.hold)await state.hold;
     if(state.mode==='refusal')return send(409,refusal);
     if(state.mode==='generic')return route.abort('failed');
     const status=body.action==='block'?'blocked':body.action==='unblock'?'active':'deleted';
     state.list=state.list.map(x=>x.id===m[1]?AccountResponse.parse({...x,status}):x);
     return send(200,AccountLifecycleResponse.parse({accountId:m[1],status,cancelledBookings:state.cancelled}));
    }
    const c=path.match(/^\/v1\/admin\/accounts\/([^/]+)\/credentials$/);
    if(c&&req.method()==='PATCH'){
     const body=UpdateAccountCredentialsRequest.parse(req.postDataJSON());state.patches.push({id:c[1],keys:Object.keys(body)});
     state.list=state.list.map(x=>x.id===c[1]?AccountResponse.parse({...x,...(body.email?{email:body.email}:{})}):x);
     return route.fulfill({status:204});
    }
   }
   if([appOrigin,sbOrigin].includes(url.origin)&&!url.pathname.startsWith('/api/')&&req.method()==='GET'&&!path.startsWith('/v1/'))return route.continue();
   unknown.push({path,method:req.method(),origin:url.origin});return route.abort('blockedbyclient');
  }catch(e){errors.push('route '+clean(e));await route.abort('failed');}
 });
 return {p,state};
}
async function open(width=1440,role='admin'){
 const out=await mockPage(width,role);await out.p.goto(appOrigin+'/admin/accounts');
 if(role==='admin')await out.p.getByRole('table',{name:'Аккаунты',exact:true}).waitFor();
 return out;
}
async function select(p,i=0){await edit(p,i).click();await editor(p).waitFor();}
async function poll(fn){for(let i=0;i<100;i++){if(await fn())return;await new Promise(r=>setTimeout(r,30));}assert.fail('poll timeout');}
async function noOverflow(p){assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
async function focusTrap(p,d){
 const controls=d.locator('button:not(:disabled)');const first=controls.first(),last=controls.last();
 await last.focus();await p.keyboard.press('Tab');assert.equal(await first.evaluate(x=>x===document.activeElement),true);
 await first.focus();await p.keyboard.press('Shift+Tab');assert.equal(await last.evaluate(x=>x===document.activeElement),true);
 assert.notEqual(await last.evaluate(x=>getComputedStyle(x).outlineStyle),'none');
}
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});
 appOrigin=server.resolvedUrls.local[0].replace(/\/$/,'');
 sb=createServer(async(req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname,path=resolve(sbRoot,'.'+(pathname==='/'?'/index.html':pathname));try{assert.ok(path.startsWith(sbRoot+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));sbOrigin='http://127.0.0.1:'+sb.address().port;
 const entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(x=>x.type==='story'&&['TakeRoom/AccountLifecycle','TakeRoom/DiscardAccountDraft'].includes(x.title));assert.equal(entries.length,9);
 browser=await chromium.launch({headless:true});
 for(const width of [1440,390])await scenario('page-status-actions-navigation-layout-'+width,async()=>{
  const {p,state}=await open(width);try{
   for(let i=0;i<4;i++){await region(p,i).getByRole('button',{name:label[i<2?'block':'unblock'],exact:true}).waitFor();await region(p,i).getByRole('button',{name:label.delete,exact:true}).waitFor();}
   for(const i of [4,5]){const row=p.getByRole('row').filter({has:p.getByText(items[i].email,{exact:true})});await row.getByRole('status').filter({hasText:'История сохранена'}).waitFor();assert.equal(await row.getByRole('button').count(),0);}
   assert.equal(await region(p,6).count(),0);
   const links=p.getByRole('navigation',{name:'Разделы администрирования'}).getByRole('link');
   assert.deepEqual(await links.evaluateAll(xs=>xs.map(x=>x.getAttribute('href'))),['/account','/bookings','/associations','/admin/catalogs/equipment','/admin/catalogs/activities','/admin/catalogs/services']);
   await noOverflow(p);
   const tableScroll=p.getByRole('region',{name:'Таблица аккаунтов',exact:true});
   if(width===1440){
    assert.equal(await tableScroll.evaluate(x=>x.scrollWidth<=x.clientWidth+1),true);
    const rect=await region(p,0).getByRole('button',{name:label.block,exact:true}).boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<1440);
    assert.equal(await p.locator('input[type=password]').evaluateAll(xs=>xs.every(x=>x.value==='')),true);
    await p.screenshot({path:'.cache/plan0063/K18e-account-lifecycle-shell.png',fullPage:true});
   }else assert.ok(await tableScroll.evaluate(x=>x.scrollWidth>x.clientWidth));
   await edit(p,0).focus();await p.keyboard.press('Tab');assert.notEqual(await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none');
   assert.equal(state.posts.length,0);
  }finally{await p.close();}
 });
 for(const [i,action] of [[0,'block'],[1,'block'],[2,'unblock'],[3,'unblock'],[0,'delete'],[1,'delete']])await scenario('confirmation-cancel-'+i+'-'+action,async()=>{
  const {p,state}=await open();try{
   const r=region(p,i);await r.getByRole('button',{name:label[action],exact:true}).click();
   await r.getByText(label[action]+': '+items[i].email,{exact:true}).waitFor();
   const consequence=action==='delete'?'Удаление возможно только без будущих и идущих броней. История сохранится; восстановить аккаунт нельзя.':action==='unblock'?'Потребуется новый вход. Отменённые брони не восстановятся.':i===1?'Доступ будет закрыт. Будущие и идущие брони мастера будут отменены.':'Доступ будет закрыт. Существующие брони сохранятся.';
   await r.getByText(consequence,{exact:true}).waitFor();assert.equal(state.posts.length,0);
   await r.getByRole('button',{name:'Не изменять аккаунт',exact:true}).click();assert.equal(await r.getByRole('button',{name:'Подтвердить действие',exact:true}).count(),0);assert.equal(state.posts.length,0);
  }finally{await p.close();}
 });
 for(const [i,action,count] of [[0,'block',0],[1,'block',3],[2,'unblock',0],[3,'unblock',0],[0,'delete',0],[1,'delete',0]])await scenario('success-target-refetch-'+i+'-'+action,async()=>{
  const {p,state}=await open();try{
   state.cancelled=count;await select(p,i===0?1:0);const selected=await p.locator('#edit-email').inputValue();
   const r=region(p,i);await r.getByRole('button',{name:label[action],exact:true}).click();await r.getByRole('button',{name:'Подтвердить действие',exact:true}).click();
   await poll(()=>state.gets>=2);
   if(action==='delete')await p.getByRole('row').filter({has:p.getByText(items[i].email,{exact:true})}).getByText('Аккаунт удалён. История сохранена.',{exact:true}).waitFor();
   else {await r.getByRole('button',{name:label[action==='block'?'unblock':'block'],exact:true}).waitFor();await r.getByRole('status').filter({hasText:'Отменено броней: '+count}).waitFor();}
   assert.deepEqual(state.posts,[{id:items[i].id,body:{action}}]);assert.equal(state.patches.length,0);assert.equal(await p.locator('#edit-email').inputValue(),selected);
  }finally{await p.close();}
 });
 await scenario('pending-no-repeat-no-cancel',async()=>{
  const {p,state}=await open();let release;try{
   state.hold=new Promise(r=>{release=r;});const r=region(p,1);await r.getByRole('button',{name:label.block,exact:true}).click();await r.getByRole('button',{name:'Подтвердить действие',exact:true}).click();await poll(()=>state.entered);
   for(const b of await r.getByRole('button').all())assert.equal(await b.isDisabled(),true);
   await r.getByRole('button',{name:'Подтвердить действие',exact:true}).press('Enter');assert.equal(state.posts.length,1);
   assert.equal(await r.getByRole('button',{name:'Подтвердить действие',exact:true}).getAttribute('aria-busy'),'true');release();await r.getByRole('status').waitFor();assert.equal(state.posts.length,1);
  }finally{release?.();await p.close();}
 });
 for(const i of [0,1])await scenario('delete-refusal-future-inprogress-'+i,async()=>{
  const {p,state}=await open();try{
   state.mode='refusal';const r=region(p,i);await r.getByRole('button',{name:label.delete,exact:true}).click();await r.getByRole('button',{name:'Подтвердить действие',exact:true}).click();
   await r.getByRole('alert').filter({hasText:refusal.error.message}).waitFor();await r.getByText(/Проверьте актуальный статус перед повтором/).waitFor();
   assert.equal(await r.getByRole('status').count(),0);assert.equal(state.posts.length,1);assert.ok(state.gets>=2);
   await r.getByRole('button',{name:label.block,exact:true}).waitFor();assert.equal(state.list[i].status,'active');
  }finally{await p.close();}
 });
 await scenario('generic-error-refresh-status-retry',async()=>{
  const {p,state}=await open();try{
   state.mode='generic';const r=region(p,1);await r.getByRole('button',{name:label.block,exact:true}).click();await r.getByRole('button',{name:'Подтвердить действие',exact:true}).click();
   await r.getByRole('alert').filter({hasText:'Не удалось получить результат запроса'}).waitFor();assert.ok(state.gets>=2);
   await r.getByRole('button',{name:label.block,exact:true}).waitFor();state.mode='ok';
   await r.getByRole('button',{name:label.block,exact:true}).click();assert.equal(await r.getByRole('alert').count(),0);await r.getByRole('button',{name:'Подтвердить действие',exact:true}).click();await r.getByRole('status').waitFor();assert.equal(state.posts.length,2);
  }finally{await p.close();}
 });
 for(const mode of ['create','editor'])for(const exit of ['stay','escape','close','backdrop','discard'])await scenario('dirty-'+mode+'-'+exit,async()=>{
  const {p,state}=await open(exit==='backdrop'?390:1440);try{
   if(mode==='editor')await select(p,0);
   const field=p.locator(mode==='create'?'#create-email':'#edit-email'),pwd=p.locator(mode==='create'?'#create-password':'#edit-password');
   await field.fill('draft@example.test');await pwd.fill(secret);await edit(p,1).click();
   const d=p.getByRole('dialog',{name:'Есть несохранённые изменения',exact:true});await d.waitFor();
   await focusTrap(p,d);
   if(exit==='stay')await d.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();
   if(exit==='escape')await p.keyboard.press('Escape');
   if(exit==='close')await d.getByRole('button',{name:'Закрыть',exact:true}).click();
   if(exit==='backdrop')await p.mouse.click(1,1);
   if(exit==='discard')await d.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();
   await d.waitFor({state:'hidden'});
   if(exit==='discard'){assert.equal(await p.locator('#edit-email').inputValue(),items[1].email);assert.equal(await p.locator('#create-email').inputValue(),'');assert.equal(await p.locator('input[type=password]').evaluateAll(xs=>xs.every(x=>x.value==='')),true);}
   else {assert.equal(await field.inputValue(),'draft@example.test');assert.equal(await pwd.inputValue(),secret);assert.equal(await edit(p,1).evaluate(x=>x===document.activeElement),true);if(mode==='editor')await editor(p).getByText(items[0].email,{exact:true}).waitFor();else assert.equal(await editor(p).count(),0);}
   assert.equal(state.posts.length+state.patches.length,0);await noOverflow(p);
  }finally{await p.close();}
 });
 await scenario('same-id-noop-and-password-only-policy',async()=>{
  const {p,state}=await open();try{
   await select(p,0);await p.locator('#edit-email').fill('draft@example.test');await edit(p,0).click();assert.equal(await p.getByRole('dialog').isVisible(),false);assert.equal(await p.locator('#edit-email').inputValue(),'draft@example.test');
   await p.locator('#edit-email').fill(items[0].email);await p.locator('#edit-password').fill(secret);await edit(p,1).click();assert.equal(await p.locator('#edit-email').inputValue(),items[1].email);assert.equal(await p.locator('#edit-password').inputValue(),'');assert.equal(state.patches.length,0);
  }finally{await p.close();}
 });
 for(const self of [false,true])await scenario('credentials-'+(self?'self-session-clear':'other-invalidation-close'),async()=>{
  const {p,state}=await open();try{
   const i=self?6:0;await select(p,i);await p.locator('#edit-email').fill('updated@example.test');await editor(p).getByRole('button',{name:'Сохранить данные входа',exact:true}).click();
   if(self)await p.waitForURL('**/login?changed=1');else {await editor(p).waitFor({state:'detached'});await p.getByRole('status').filter({hasText:'Изменения сохранены'}).waitFor();assert.ok(state.gets>=2);}
   assert.deepEqual(state.patches,[{id:items[i].id,keys:['email']}]);assert.equal(state.posts.length,0);
  }finally{await p.close();}
 });
 for(const role of ['guest','owner','practitioner'])await scenario('guard-'+role,async()=>{
  const {p,state}=await open(390,role);try{
   if(role==='guest')await p.waitForURL('**/login');else await p.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
   assert.equal(await p.getByRole('table',{name:'Аккаунты',exact:true}).count(),0);assert.equal(state.gets,0);await noOverflow(p);
  }finally{await p.close();}
 });
 for(const width of [1440,390])for(const entry of entries)await scenario('story-'+entry.id+'-'+width,async()=>{
  const {p,state}=await mockPage(width);try{
   await p.goto(sbOrigin+'/iframe.html?id='+entry.id+'&viewMode=story');
   await p.locator('#storybook-root').waitFor();const root=p.locator('#storybook-root');
   if(entry.title==='TakeRoom/DiscardAccountDraft'){
    const trigger=root.getByRole('button',{name:'Выбрать другой аккаунт',exact:true});await trigger.click();const d=root.getByRole('dialog');await d.waitFor();await focusTrap(p,d);await p.keyboard.press('Escape');await d.waitFor({state:'hidden'});assert.equal(await trigger.evaluate(x=>x===document.activeElement),true);
    await trigger.click();await d.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await root.getByRole('status').filter({hasText:'Черновик отброшен'}).waitFor();
   }else if(entry.name==='Admin'){await p.waitForFunction(()=>document.body.classList.contains('sb-show-main'));assert.equal(await root.getByRole('button').count(),0);}
   else if(entry.name.includes('Deleted'))await root.getByText('Аккаунт удалён. История сохранена.',{exact:true}).waitFor();
   else {
    const action=entry.name.includes('Blocked')?'unblock':'block';await root.getByRole('button',{name:label[action],exact:true}).click();await root.getByRole('button',{name:'Не изменять аккаунт',exact:true}).click();assert.equal(state.posts.length,0);
    if(entry.name==='Active'){await root.getByRole('button',{name:label.block,exact:true}).click();await root.getByRole('button',{name:'Подтвердить действие',exact:true}).click();await root.getByRole('status').filter({hasText:'Отменено броней: 3'}).waitFor();assert.deepEqual(state.posts,[{id:'10000000-0000-4000-8000-000000000001',body:{action:'block'}}]);}
   }
   await noOverflow(p);
  }finally{await p.close();}
 });
 await scenario('no-js-assets-unexpected-requests',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){errors.push('harness '+clean(e));}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,realWrites:0,browserClosed:true,serversClosed:true};
 await appendFile(report,'\n## Browser run 1 results\n\n'+fence+'json\n'+JSON.stringify(evidence,null,2)+'\n'+fence+'\n');console.log(JSON.stringify(evidence));
 if(results.some(x=>x.result==='FAIL')||errors.length||unknown.length)process.exitCode=1;
}

```

## Browser run 1 results

```json
{
  "results": [
    {
      "name": "page-status-actions-navigation-layout-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "page-status-actions-navigation-layout-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "confirmation-cancel-0-block",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "confirmation-cancel-1-block",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "confirmation-cancel-2-unblock",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "confirmation-cancel-3-unblock",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "confirmation-cancel-0-delete",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "confirmation-cancel-1-delete",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "success-target-refetch-0-block",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "success-target-refetch-1-block",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "success-target-refetch-2-unblock",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "success-target-refetch-3-unblock",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "success-target-refetch-0-delete",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "success-target-refetch-1-delete",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "pending-no-repeat-no-cancel",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "delete-refusal-future-inprogress-0",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "delete-refusal-future-inprogress-1",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "generic-error-refresh-status-retry",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-create-stay",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-create-escape",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-create-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-create-backdrop",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-create-discard",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-editor-stay",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-editor-escape",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-editor-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-editor-backdrop",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "dirty-editor-discard",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "same-id-noop-and-password-only-policy",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "credentials-other-invalidation-close",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "credentials-self-session-clear",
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
      "name": "story-takeroom-accountlifecycle--active-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--blocked-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--deleted-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--owner-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--admin-1440",
      "result": "FAIL",
      "attempt": 1,
      "error": "TimeoutError: locator.waitFor: Timeout 7000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root') to be visible\n    2 × locator resolved to hidden <div id=\"storybook-root\"></div>\n    16 × locator resolved to hidden <div id=\"storybook-root\">…</div>\n"
    },
    {
      "name": "story-takeroom-accountlifecycle--owner-blocked-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--owner-deleted-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--long-content-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-discardaccountdraft--default-1440",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--active-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--blocked-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--deleted-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--owner-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--admin-390",
      "result": "FAIL",
      "attempt": 1,
      "error": "TimeoutError: locator.waitFor: Timeout 7000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root') to be visible\n    3 × locator resolved to hidden <div id=\"storybook-root\"></div>\n    15 × locator resolved to hidden <div id=\"storybook-root\">…</div>\n"
    },
    {
      "name": "story-takeroom-accountlifecycle--owner-blocked-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--owner-deleted-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-accountlifecycle--long-content-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "story-takeroom-discardaccountdraft--default-390",
      "result": "PASS",
      "attempt": 1
    },
    {
      "name": "no-js-assets-unexpected-requests",
      "result": "PASS",
      "attempt": 1
    }
  ],
  "errors": [],
  "unknown": [],
  "realWrites": 0,
  "browserClosed": true,
  "serversClosed": true
}
```

## Browser run 2 — only two Admin story cases

Attempt 1 failed because visible root was required for a deliberately null component. Product unchanged. Targeted attempt 2 waits for static assets and attached root, asserts empty rendered result and no story error. Completed PASS cases not repeated. Supplemental all-story account fixture schema validation included (the initial full run preflight covered every mock HTTP response; story fixture source itself was prevalidated here).

Same direct SSH + make -C prog sh + node --input-type=module command with this inline script:

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K18e-account-lifecycle-shell.md',root=resolve('apps/web/dist/storybook'),results=[],errors=[],unknown=[];
for(const type of ['owner','practitioner','admin'])for(const status of ['active','blocked','deleted'])for(const email of ['lifecycle@example.test','long.account.contact.for.lifecycle@example.test'])AccountResponse.parse({id:'10000000-0000-4000-8000-000000000001',type,status,email});
let server,browser;
try{
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));assert.equal(index.entries['takeroom-accountlifecycle--admin'].type,'story');
 server=createServer(async(req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname,path=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));try{assert.ok(path.startsWith(root+'/'));const data=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?844:1000},serviceWorkers:'block'});const name='story-takeroom-accountlifecycle--admin-'+width;
  p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push('asset '+r.status()+' '+r.url());});
  await p.route('**/*',route=>{const req=route.request(),u=new URL(req.url());if(u.origin===origin&&req.method()==='GET'&&!/\/(api|v1)\//.test(u.pathname))return route.continue();unknown.push({path:u.pathname,method:req.method()});return route.abort('blockedbyclient');});
  try{
   await p.goto(origin+'/iframe.html?id=takeroom-accountlifecycle--admin&viewMode=story');await p.waitForLoadState('networkidle');
   const component=p.locator('#storybook-root');await component.waitFor({state:'attached'});
   assert.equal((await component.textContent()).trim(),'');assert.equal(await component.getByRole('button').count(),0);assert.equal(await component.locator('section').count(),0);
   assert.equal(await p.locator('.sb-errordisplay').isVisible(),false);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   results.push({name,result:'PASS',attempt:2,bodyClass:await p.locator('body').getAttribute('class')});
  }catch(e){results.push({name,result:'FAIL',attempt:2,error:String(e)});}finally{await p.close();}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);
}catch(e){errors.push('harness '+String(e));}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
 const evidence={results,errors,unknown,realWrites:0,browserClosed:true,serverClosed:true},fence=String.fromCharCode(96).repeat(3);
 await appendFile(report,'\n## Browser run 2 targeted results\n\n'+fence+'json\n'+JSON.stringify(evidence,null,2)+'\n'+fence+'\n');console.log(JSON.stringify(evidence));
 if(results.some(x=>x.result==='FAIL')||errors.length||unknown.length)process.exitCode=1;
}

```

## Browser run 2 targeted results

```json
{
  "results": [
    {
      "name": "story-takeroom-accountlifecycle--admin-1440",
      "result": "PASS",
      "attempt": 2,
      "bodyClass": "sb-main-padded sb-show-main"
    },
    {
      "name": "story-takeroom-accountlifecycle--admin-390",
      "result": "PASS",
      "attempt": 2,
      "bodyClass": "sb-main-padded sb-show-main"
    }
  ],
  "errors": [],
  "unknown": [],
  "realWrites": 0,
  "browserClosed": true,
  "serverClosed": true
}
```

## Final acceptance

53 unique browser cases PASS. Run 1: 51 PASS and 2 Admin-story harness failures; run 2: only those 2 cases PASS (attempt 2). Failure history preserved; no product correction or source write during browser freeze. All browser/server processes closed in finally; no unknown API/external requests, JS errors or asset errors. No real writes.

66/66 baseline hashes unchanged after browser acceptance. Source review: lifecycle mutation retains retry:false and admin-accounts/publication/booking invalidations; unchanged selected/requested/draftEpoch, Registration, actor-scoped credentials invalidation and clearSession. Server-side booking/history rules unchanged, not tested against real backend.

Screenshot .cache/plan0063/K18e-account-lifecycle-shell.png SHA256 a962a8c7b9f1722a513598c08fcf58abf8fd63967857092ad8ac22b16bf17fa6. Visually inspected by agent through SSH PNG stream without creating any CLI file: desktop table actions fully visible, long email wraps, editor separate and password empty. Browser asserts desktop1440 table scrollWidth<=clientWidth, actual action bounds inside viewport; mobile390 has no page overflow and intentionally retains local table horizontal scroll. Modal keyboard focus trap/return and stay/Escape/close/backdrop/discard tested; native OS/window focus not asserted.

## Limitations

Fully mocked frontend evidence only. No real lifecycle backend writes, booking cancellation/history/database checks. Mocked delete refusal models future/in-progress prohibition, not actual booking inventory. Generic network failure deliberately aborted; retry follows observed refreshed mocked active status. No change to password-only dirty policy. All HTTP fixture variants validated before navigation; actual Storybook account fixture variants additionally validated before targeted run 2 (not before the initial stories run). No external publication, commit, dependency/config/router/API/model changes. Shared check/build executed by coordinator on B10 frozen revision.
