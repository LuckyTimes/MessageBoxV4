# K06d account/password/logout

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. Source frozen after scoped Prettier via make -C prog sh. Shared gate pending.

Adaptation: neutral role cards and real session identity; no mock metrics, repeated-password field or fabricated status. City editor remains legacy K15; K12 patterns deferred. AuthRoute belongs to concurrent K06e.

## Inline browser probe

```js
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin=server.resolvedUrls.local[0];
const browser=await chromium.launch();
const results=[]; const unexpected=[]; const jsErrors=[];
const id='11111111-1111-4111-8111-111111111111';
const city={providerPlaceId:'fixture-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
async function scenario(type='owner',sessionStatus=200){
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const page=await context.newPage(); page.on('pageerror',e=>jsErrors.push(e.message));
 const state={signed:true,passwordStatus:500,logoutStatus:500,puts:0,deletes:0,profileStatus:200,delay:0};
 await context.route('**/api/**',async route=>{
  const url=new URL(route.request().url()); const method=route.request().method();
  const json=(status,body)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(url.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){
   if(state.delay) await new Promise(r=>setTimeout(r,state.delay));
   return json(state.signed?sessionStatus:401,state.signed&&sessionStatus===200?{id,type,email:type+'@example.test',status:'active'}:{});
  }
  if(url.pathname==='/api/v1/practitioners/mine'&&method==='GET') return json(state.profileStatus,{id,name:'Мастер проверки',city});
  if(url.pathname==='/api/v1/geography/cities/search'&&method==='POST') return json(200,{items:[{city,selectionToken:'fixture-selection'}]});
  if(url.pathname==='/api/v1/auth/password'&&method==='PUT'){
   state.puts++; const payload=route.request().postDataJSON();
   assert.deepEqual(Object.keys(payload).sort(),['currentPassword','newPassword']);
   assert.equal(payload.currentPassword,'x'.repeat(12));assert.equal(payload.newPassword,'y'.repeat(12));
   await new Promise(r=>setTimeout(r,250));
   if(state.passwordStatus==='network')return route.abort('failed');
   if(state.passwordStatus===204){state.signed=false;return route.fulfill({status:204});}
   return json(state.passwordStatus,{});
  }
  if(url.pathname==='/api/v1/auth/sessions/current'&&method==='DELETE'){
   state.deletes++;await new Promise(r=>setTimeout(r,250));
   if(state.logoutStatus===204){state.signed=false;return route.fulfill({status:204});}
   return json(state.logoutStatus,{});
  }
  unexpected.push(method+' '+url.pathname);return route.abort();
 });
 return {context,page,state};
}
async function ready(page,path='/account'){await page.goto(origin+path.slice(1));await page.getByRole('heading',{name:path==='/account'?'Мой аккаунт':'Смена пароля',exact:true}).waitFor();}
async function noOverflow(page){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
try {
 for(const type of ['owner','practitioner','admin']){
  const {context,page}=await scenario(type);await ready(page);
  const main=page.getByRole('main');await main.getByText(type+'@example.test',{exact:true}).waitFor();
  const links=await main.locator('a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')).filter(h=>h.startsWith('/')));
  const role={owner:['/account/holding','/account/holding/edit'],practitioner:['/account/calendar','/account/profile','/account/profile/edit'],admin:['/admin/accounts','/admin/catalogs/equipment','/admin/catalogs/activities','/admin/catalogs/services']};
  assert.deepEqual(links,[...role[type],'/bookings','/associations','/account/password','/']);
  if(type==='owner')await page.screenshot({path:'artifacts/anthropic-migration-0063/K06d-account.png',fullPage:true});
  if(type==='practitioner'){
   await main.getByText('Мастер проверки',{exact:true}).waitFor();
   await page.getByLabel('Поиск города',{exact:true}).fill('Москва');
   await main.getByRole('link',{name:'Сменить пароль'}).click();
   await page.getByRole('button',{name:'Остаться и продолжить'}).click();
   assert.equal(await page.getByLabel('Поиск города',{exact:true}).inputValue(),'Москва');
   await main.getByRole('link',{name:'Сменить пароль'}).click();
   await page.getByRole('button',{name:'Уйти без сохранения'}).click();
  }else{assert.equal(await page.getByLabel('Поиск города',{exact:true}).count(),0);await main.getByRole('link',{name:'Сменить пароль'}).click();}
  await page.getByRole('heading',{name:'Смена пароля',exact:true}).waitFor();await noOverflow(page);
  await page.setViewportSize({width:390,height:844});await noOverflow(page);
  await page.getByRole('link',{name:'К аккаунту',exact:true}).click();await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();await noOverflow(page);
  results.push(type+' roles/navigation/mobile PASS');await context.close();
 }
 const {context,page,state}=await scenario();await ready(page,'/account/password');
 const submit=page.getByRole('button',{name:'Изменить пароль',exact:true});
 await submit.click();await page.getByRole('alert').waitFor();assert.equal(state.puts,0);
 for(const status of [500,429,'network']){
  state.passwordStatus=status;
  await page.locator('#current-password').fill('x'.repeat(12));await page.locator('#new-password').fill('y'.repeat(12));
  await submit.click();assert(await submit.isDisabled());assert.equal(await submit.getAttribute('aria-busy'),'true');
  assert.equal(await page.locator('#current-password').inputValue(),'');assert.equal(await page.locator('#new-password').inputValue(),'');
  await page.getByRole('alert').waitFor();await submit.waitFor({state:'visible'});
  await page.waitForFunction(()=>!document.querySelector('button[type=submit]').disabled);
 }
 assert.equal(state.puts,3);
 state.passwordStatus=204;await page.locator('#current-password').fill('x'.repeat(12));await page.locator('#new-password').fill('y'.repeat(12));
 await page.locator('#new-password').press('Enter');await page.waitForURL(/login.*changed=1/);assert.equal(state.puts,4);
 await page.goto(origin+'account');await page.waitForURL(/login/);results.push('password validation/pending/clear/errors/Enter/success/private guard PASS');await context.close();
 const logout=await scenario();await ready(logout.page);const button=logout.page.getByRole('button',{name:'Выйти',exact:true});
 await button.click();assert(await button.isDisabled());await logout.page.getByRole('alert').waitFor();assert(logout.page.url().endsWith('/account'));assert.equal(logout.state.deletes,1);
 logout.state.logoutStatus=204;await button.click();await logout.page.waitForURL(/login/);assert.equal(logout.state.deletes,2);await logout.context.close();results.push('logout pending/failure/success PASS');
 for(const path of ['/account','/account/password']){const s=await scenario('owner',401);await s.page.goto(origin+path.slice(1));await s.page.waitForURL(/login/);assert.equal(new URL(s.page.url()).searchParams.get('returnTo'),path);await s.context.close();}
 for(const status of [403,500]){const s=await scenario('owner',status);await s.page.goto(origin+'account');await s.page.getByRole('heading',{name:status===403?'Доступ запрещён':'Не удалось проверить сессию',exact:true}).waitFor();await s.context.close();}
 results.push('guest returnTo and 403/500 guards PASS');
 assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);console.log(JSON.stringify({results,unexpected,jsErrors,realWrites:0}));
}finally{await browser.close();await server.httpServer.close();}

```

## Read-only SHA256 before browser

```json
{
  "apps/web/src/features/auth/model/use-auth-actions.ts": "bb7a6826e99086a88f78aaf94cb4776c9dbffc35f721a8aa16991284c006d71d",
  "apps/web/src/features/auth/model/use-session.ts": "c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333",
  "apps/web/src/features/auth/model/use-session.spec.ts": "cfeb313072330cf9ad8e8a9b9ad0cd08722c02ed7ee7fc3895c59399a7bd9335",
  "apps/web/src/features/auth/api/auth.ts": "fe2eae6a6604acf8ee435d1e824399350e985b84f826bfe62a469f7f71701393",
  "apps/web/src/features/practitioner-city/index.ts": "9bcc03a3212d6967a52f5357529640ec58a3c835003d912d00ea7c48c46e43b6",
  "apps/web/src/features/practitioner-city/api/practitioner-city.ts": "c8e81f935e250e3f2659c37466dfef8619e277b7fd0975534c8d6333113485a7",
  "apps/web/src/features/practitioner-city/ui/CitySearchFields.tsx": "42925a9682e78d3a2be8a2acf3d6fbe3e95523229c81735abc55ccc5d221fb6c",
  "apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx": "e300bcc5d7f5a4427b30af9dc3dc581b6cd60d7f5816d55842e42407a267cd54",
  "apps/web/src/features/practitioner-city/ui/CityPicker.spec.ts": "677569faf76ecdd7e3c52daccc9bbb0ef90c08e3abab020dde43d29894b9ea57",
  "apps/web/src/features/practitioner-city/ui/CityPicker.tsx": "d1b5186366a708f91eb22fc4528cad89d9da086393936f06f61c565bceb200f5",
  "apps/web/src/features/practitioner-city/ui/CityOptions.tsx": "774c586a04c022f76a8a6a51c0745762952d6ccded6a47900baa0401e93bff12",
  "apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts": "1174ebaf6204b2c43e08df2d047a3caa476573ca9d1cf2f38b443acd5ac8ec72",
  "apps/web/src/features/practitioner-city/model/use-city-search.ts": "9dfff7572b6031132d52695cf942adc3a8f9c88c1a759fc9f37966b20d58e96c",
  "apps/web/src/features/practitioner-city/model/use-practitioner-profile.spec.ts": "352eb441c76cebed6733983a7d53cd7b32703b6640918bd0cf13129ef3da9a94",
  "packages/contracts/src/publication.ts": "1866248d8ac39b43a38880ac913e5ae3c5fbea81a576321db4ce14d5187f5fea",
  "packages/contracts/src/equipment.ts": "ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f",
  "packages/contracts/src/location-editor.ts": "3669e5c23cea9b7fe5429aa5e04dcb62ff45e197fe568f1039c66d627f63dd15",
  "packages/contracts/src/practitioner-search.ts": "957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239",
  "packages/contracts/src/booking-details.ts": "2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef",
  "packages/contracts/src/rental-terms.ts": "b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f",
  "packages/contracts/src/manual-blocks.ts": "bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e",
  "packages/contracts/src/errors.ts": "381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8",
  "packages/contracts/src/health.ts": "7cf7b18c697a0c74af0da4b07afd93d84cca1f1c5505c1699f37ff5ba25304ef",
  "packages/contracts/src/booking-cancellation.ts": "e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f",
  "packages/contracts/src/locations.ts": "8b60334b4164c9a6d640322f64dc3ba867bfb88d5e6bb6a58a67a20ed2290cee",
  "packages/contracts/src/owner-calendar.ts": "ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202",
  "packages/contracts/src/index.ts": "fd9d80202f271d26704f721a6f9332734f8cb224c40f9c322e3951588b9df8c3",
  "packages/contracts/src/practitioner-schedules.ts": "bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5",
  "packages/contracts/src/practitioners.ts": "f98adf23bd35c070cb80000af689ca38a65e7abc87ca4a34005ae1f8a12e2e6f",
  "packages/contracts/src/rooms.ts": "ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653",
  "packages/contracts/src/geography.ts": "092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa",
  "packages/contracts/src/auth.ts": "28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83",
  "packages/contracts/src/location-search.ts": "d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05",
  "packages/contracts/src/room-schedules.ts": "20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f",
  "packages/contracts/src/practitioner-calendar.ts": "7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6",
  "packages/contracts/src/holdings.ts": "41c145dd8e6d1f85e363c424dfab7770eeef3c65c47c12f6426f2949824fd907",
  "packages/contracts/src/activities.ts": "3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b",
  "packages/contracts/src/location-geography.ts": "a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b",
  "packages/contracts/src/services.ts": "bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e",
  "packages/contracts/src/accounts.ts": "cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8",
  "packages/contracts/src/page-lifecycle.ts": "937b58c1a0ec5e537c1cd710100627143f3e4760acaae73f4ff3fc80f810f3cc",
  "packages/contracts/src/booking-confirmation.ts": "517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847",
  "packages/contracts/src/booking-servicing.ts": "a7b407d2bb03258ff85cf7cbb339d5136ff4cb3457ead6ff92a24ec3ce993759",
  "packages/contracts/src/public-availability.ts": "98ccd4a7ce971f3c120ab4a734e45a41cb0fc5a75d6627cad7b99aa1db5385cf",
  "packages/contracts/src/account-lifecycle.ts": "20e46844dd71958e4c40c4c56a279f0eddcc86c9efa7bfc7dec100246ed67b1b",
  "packages/contracts/src/associations.ts": "7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914",
  "packages/contracts/src/public-pages.ts": "eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f",
  "apps/web/src/app/router.tsx": "efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409"
}
```

Shared gate attempt 1: types PASS, lint rejected two void shorthand callbacks. Coordinator authorized block-body correction in ChangePasswordForm only; scoped Prettier PASS. Source frozen again. No independent build/check.

## Browser attempts

1. Internal links assertion included unchanged Geoapify attribution: filtered internal hrefs.
2. Required field accessible name includes asterisk: replaced exact label queries by mandated stable input IDs.
3. All role/navigation/mobile/password error and success/logout assertions passed; guest returnTo assertion was incorrect: existing allowlist excludes account routes, expected safe omission. Stopped and notified coordinator after third probe failure; no source defects or edits.

Shared gate: [K06 batch](0063-K06-batch.md), check attempt2 PASS, web/Storybook builds PASS, session regression1/1 PASS; manifest digest 5d37e968f209a6a840ae1294b38733ff77a45daf0169057e003d259d27a7cf70.

## Authorized limited final probe

Coordinator authorized correction of probe only, forbade rerunning passed groups. Exact invocation: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh'` with stdin `/bin/sh` running `node --input-type=module` heredoc below. Earlier full probes used the same invocation. All servers/browsers closed in finally.

```js
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin=server.resolvedUrls.local[0];
const browser=await chromium.launch();
const results=[]; const unexpected=[]; const jsErrors=[];
const id='11111111-1111-4111-8111-111111111111';
const city={providerPlaceId:'fixture-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
async function scenario(type='owner',sessionStatus=200){
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const page=await context.newPage(); page.on('pageerror',e=>jsErrors.push(e.message));
 const state={signed:true,passwordStatus:500,logoutStatus:500,puts:0,deletes:0,profileStatus:200,delay:0};
 await context.route('**/api/**',async route=>{
  const url=new URL(route.request().url()); const method=route.request().method();
  const json=(status,body)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(url.pathname==='/api/v1/auth/sessions/current'&&method==='GET'){
   if(state.delay) await new Promise(r=>setTimeout(r,state.delay));
   return json(state.signed?sessionStatus:401,state.signed&&sessionStatus===200?{id,type,email:type+'@example.test',status:'active'}:{});
  }
  if(url.pathname==='/api/v1/practitioners/mine'&&method==='GET') return json(state.profileStatus,{id,name:'Мастер проверки',city});
  if(url.pathname==='/api/v1/geography/cities/search'&&method==='POST') return json(200,{items:[{city,selectionToken:'fixture-selection'}]});
  if(url.pathname==='/api/v1/auth/password'&&method==='PUT'){
   state.puts++; const payload=route.request().postDataJSON();
   assert.deepEqual(Object.keys(payload).sort(),['currentPassword','newPassword']);
   assert.equal(payload.currentPassword,'x'.repeat(12));assert.equal(payload.newPassword,'y'.repeat(12));
   await new Promise(r=>setTimeout(r,250));
   if(state.passwordStatus==='network')return route.abort('failed');
   if(state.passwordStatus===204){state.signed=false;return route.fulfill({status:204});}
   return json(state.passwordStatus,{});
  }
  if(url.pathname==='/api/v1/auth/sessions/current'&&method==='DELETE'){
   state.deletes++;await new Promise(r=>setTimeout(r,250));
   if(state.logoutStatus===204){state.signed=false;return route.fulfill({status:204});}
   return json(state.logoutStatus,{});
  }
  unexpected.push(method+' '+url.pathname);return route.abort();
 });
 return {context,page,state};
}
async function ready(page,path='/account'){await page.goto(origin+path.slice(1));await page.getByRole('heading',{name:path==='/account'?'Мой аккаунт':'Смена пароля',exact:true}).waitFor();}
async function noOverflow(page){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
try {
 for(const path of ['/account','/account/password']){
  const s=await scenario('owner',401);await s.page.goto(origin+path.slice(1));await s.page.waitForURL(/login/);
  assert.equal(new URL(s.page.url()).searchParams.get('returnTo'),null);await s.context.close();
 }
 for(const status of [403,500]){
  const s=await scenario('owner',status);await s.page.goto(origin+'account');
  await s.page.getByRole('heading',{name:status===403?'Доступ запрещён':'Не удалось проверить сессию',exact:true}).waitFor();await s.context.close();
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);
 console.log(JSON.stringify({results:['guest /account and /account/password safe returnTo omission PASS','403/500 guards PASS'],unexpected,jsErrors,realWrites:0}));
}finally{await browser.close();await server.httpServer.close();}

```

Output: guest /account and /account/password safe returnTo omission PASS; 403/500 guards PASS; unexpected=[]; jsErrors=[]; realWrites=0.

## Accepted evidence and limitations

Third full attempt completed owner/practitioner/admin exact internal link arrays, identity, absence of foreign role links/city editor, password/back navigation, practitioner draft stay/leave confirmation, 1440x1000 and390x844 overflow assertions; password invalid PUT0, pending disabled/aria-busy and both fields empty,500/429/network errors,204 keyboard Enter redirect changed=1 and private account denial; logout pending,500 session retained,204 login. The run then stopped at incorrect guest expectation; passed groups were not rerun per coordinator. Desktop screenshot: ../../artifacts/anthropic-migration-0063/K06d-account.png.

Production TextField labels/IDs/autocomplete/required checked in source. Native Tab/focus rendering, city loading/error/retry and explicit repeated submit event were not separately exercised in this probe; existing hook busy guard preserved. Resource-error blanket assertion did not execute in third run; expected intercepted500/429/network failures occurred. Limited final probe JS errors0/unmatched API0; real network API writes impossible because all /api/** intercepted and unmatched aborted. No real credentials or request bodies logged.

Primary button visual acceptance is BLOCKED on shared CSS coexistence fix discovered by K06c (separate coordinator task). Account screenshot captured, not a claim of complete visual approval. Neutral card typography/borders/spacing adapt round4 dashboard using real actions; password remains two-field contract, no demo data. PractitionerCityPanel styling remains K15 and owner patterns K12. AuthRoute is owned by concurrent K06e; not changed here.

Readonly SHA256 comparison PASS (auth hooks/API, contracts, city UI/models/API, router).

Final scoped git diff --check PASS; new CSS/report whitespace/newline check via inline Node through make -C prog sh PASS. Eight source/CSS files + this report + one screenshot; no independent check/build, no API/DB/deps/config changes, no commits.
