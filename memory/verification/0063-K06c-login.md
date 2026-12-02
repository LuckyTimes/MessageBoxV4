# K06c login verification

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom/prog

## Baseline read-only SHA256

apps/web/src/features/auth/model/use-auth-actions.ts bb7a6826e99086a88f78aaf94cb4776c9dbffc35f721a8aa16991284c006d71d
apps/web/src/features/auth/model/use-session.ts c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333
apps/web/src/features/auth/api/auth.ts fe2eae6a6604acf8ee435d1e824399350e985b84f826bfe62a469f7f71701393
apps/web/src/features/auth/index.ts 8ff2ecdd0a0aad6e8ed9f402f84098bd2e30d9a2fda2b17306bdde51a319df8a
apps/web/src/shared/booking-context/login-return.ts 433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037
apps/web/src/shared/booking-context/booking-context.ts efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895
apps/web/src/app/AuthRoute.tsx 645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b
apps/web/src/app/router.tsx efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409
apps/web/src/shared/api/http-client.ts ce7cdae5926388d314f8496f97bff2bbf0561ffd10152e2ed94083525bd8c159
packages/contracts/src/auth.ts 28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83
packages/contracts/src/accounts.ts cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8

## Preserved original exports

export { WorkspacePage } from './WorkspacePage';
export { ContactValue } from './ContactValue';
export { FieldError } from './FieldError';
export {
  FieldValidationError,
  fieldErrorsFrom,
  fieldBindings,
  useFieldValidation,
  type FieldErrors,
} from './field-errors';
export { Button, type ButtonProps } from './Button';
export { IconButton, type IconButtonProps } from './IconButton';
export { Badge, type BadgeProps } from './Badge';
export { TextField, type TextFieldProps } from './TextField';
export { Checkbox, type CheckboxProps } from './Checkbox';
export { Switch, type SwitchProps } from './Switch';
export { SelectField, type SelectFieldProps, type SelectOption } from './SelectField';
export { Modal, type ModalProps } from './Modal';
export { Alert, type AlertProps } from './Alert';
export { Skeleton, type SkeletonProps } from './Skeleton';
export { EmptyState, type EmptyStateProps } from './EmptyState';
export {
  SegmentedControl,
  type SegmentOption,
  type SegmentedControlProps,
} from './SegmentedControl';
export { Pagination, type PaginationProps } from './Pagination';
export { TopNav, type TopNavProps } from './TopNav';


## Inline browser script

```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, extname } from 'node:path';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const require = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(require.resolve('vite'));
const results=[], errors=[], unmatched=[];
const check=(name)=>{results.push(name); console.log('PASS '+name);};
const vite = await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,proxy:{}}, server:{proxy:{}}});
const origin='http://127.0.0.1:'+vite.httpServer.address().port;
const sbroot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 const path=resolve(sbroot,'.'+new URL(req.url,'http://localhost').pathname);
 if(!path.startsWith(sbroot+'/')) {res.writeHead(404).end();return;}
 try {res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'});res.end(await readFile(path));}
 catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const sb='http://127.0.0.1:'+server.address().port;
let browser;
const account=(type)=>({id:'11111111-1111-4111-8111-111111111111',type,email:'fixture@example.test',status:'active'});
const target='/public/practitioners?offset=20&returnTo=%2Fpublic%2Flocations%3Foffset%3D40';
async function setup({type=null,status=200,delay=false}={}) {
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('/api/'))errors.push('resource '+r.status()+' '+r.url());});
 const state={type,posts:0,release:null};
 await context.route('**/api/**',async(route)=>{
  const p=new URL(route.request().url()).pathname,m=route.request().method();
  const json=(body,code=200)=>route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(body)});
  if(p==='/api/v1/auth/sessions/current'&&m==='GET')return state.type?json(account(state.type)):json({},401);
  if(p==='/api/v1/auth/sessions'&&m==='POST'){
    state.posts++;
    assert.deepEqual(Object.keys(route.request().postDataJSON()).sort(),['email','password']);
    if(delay)await new Promise(r=>state.release=r);
    if(status==='network')return route.abort('failed');
    if(status!==200)return json({error:{code:'FIXTURE',message:'PRIVATE_SERVER_DETAIL'}},status);
    state.type=type??'admin';return json({account:account(state.type),expiresAt:'2030-01-01T00:00:00Z'});
  }
  if(m==='GET'&&['/api/v1/catalogs/activities','/api/v1/catalogs/services'].includes(p))return json({items:[]});
  if(m==='GET'&&p==='/api/v1/public/locations')return json({items:[],total:0});
  if(m==='POST'&&p==='/api/v1/public/practitioners/search')return json({items:[],total:0,searchCity:null});
  unmatched.push(m+' '+p);return route.abort();
 });
 return {context,page,state};
}
const opener=p=>p.getByRole('button',{name:'Выбрать другой способ входа',exact:true});
const submit=p=>p.locator('form button[type=submit]');
async function fields(p){await p.locator('#login-email').fill('fixture@example.test');await p.locator('#login-password').fill('FixturePassword12');}
async function loginPage(p,query=''){await p.goto(origin+'/login'+query);await p.locator('#login-email').waitFor();}
async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
try {
 browser=await chromium.launch();
 {
 const {context,page:p,state}=await setup();
 await loginPage(p,'?returnTo='+encodeURIComponent(target));
 assert.equal(await p.locator('dialog').isVisible(),false);
 await fields(p);
 const original=p.url();
 await opener(p).click();
 const d=p.getByRole('dialog');
 assert.equal(await d.getByRole('button').count(),4);
 const first=d.getByRole('button',{name:'Закрыть',exact:true}),last=d.getByRole('button',{name:/Владелец пространства/});
 await first.focus();await p.keyboard.press('Shift+Tab');assert(await last.evaluate(e=>e===document.activeElement));
 await p.keyboard.press('Tab');assert(await first.evaluate(e=>e===document.activeElement));
 await p.keyboard.press('Escape');assert(await opener(p).evaluate(e=>e===document.activeElement));
 await opener(p).click();await first.click();assert(await opener(p).evaluate(e=>e===document.activeElement));
 for(const role of ['Специалист','Владелец пространства']){
 await opener(p).click();await d.getByRole('button',{name:new RegExp('^'+role)}).click();
 assert.equal(p.url(),original);assert.equal(state.posts,0);
 assert.equal(await p.locator('#login-email').inputValue(),'fixture@example.test');
 assert.equal(await p.locator('#login-password').inputValue(),'FixturePassword12');
 }
 await p.locator('#login-email').fill('');await p.locator('#login-password').fill('');
 await submit(p).click();await p.getByRole('alert').waitFor();assert.equal(state.posts,0);
 await p.locator('#login-email').fill('invalid');await submit(p).click();assert.equal(state.posts,0);
 await loginPage(p);await noOverflow(p);
 await mkdir('.cache/plan0063',{recursive:true});
 await p.screenshot({path:'.cache/plan0063/K06c-login.png',fullPage:true});
 await p.setViewportSize({width:390,height:844});await noOverflow(p);
 await opener(p).click();await noOverflow(p);await d.getByRole('button',{name:/^Клиент/}).click();
 await p.waitForURL('**/public/practitioners');assert.equal(state.posts,0);
 check('guest chooser keyboard close focus, preserved fields/query, validation, client guest, desktop/mobile overflow');
 await context.close();
 }
 for(const status of [401,403,429,503,'network']){
 const {context,page:p,state}=await setup({status,delay:true});
 await loginPage(p);await fields(p);await submit(p).click();
 await p.waitForFunction(()=>document.querySelector('form button').getAttribute('aria-busy')==='true');
 assert(await p.locator('#login-email').isDisabled());assert(await p.locator('#login-password').isDisabled());
 assert(await submit(p).isDisabled());assert.equal(await p.locator('#login-password').inputValue(),'');
 await p.locator('form').evaluate(f=>f.requestSubmit());assert.equal(state.posts,1);
 state.release();await p.getByRole('alert').waitFor();
 const text=await p.getByRole('alert').innerText();
 const expected={401:'Не удалось выполнить вход. Проверьте данные',403:'Доступ запрещён',429:'Слишком много попыток или сервис занят. Попробуйте позже',503:'Не удалось выполнить запрос. Попробуйте ещё раз',network:'Не удалось связаться с сервером. Попробуйте ещё раз'};
 assert(text.includes(expected[status]));assert(!text.includes('PRIVATE_SERVER_DETAIL'));assert(!text.includes('FixturePassword12'));
 assert.equal(await p.locator('#login-email').inputValue(),'fixture@example.test');
 assert.equal(await p.locator('#login-password').inputValue(),'');assert(await submit(p).isEnabled());
 await p.locator('#login-password').fill('FixturePassword12');await submit(p).click();
 await p.waitForFunction(()=>document.querySelector('form button').getAttribute('aria-busy')==='true');
 assert.equal(state.posts,2);state.release();await p.getByRole('alert').waitFor();
 check('pending lock, exact payload, password clearing, safe error and retry '+status);await context.close();
 }
 for(const type of ['owner','practitioner','admin']){
 const {context,page:p,state}=await setup({type});
 state.type=null;
 await loginPage(p,'?returnTo='+encodeURIComponent(target));
 const history=await p.evaluate(()=>window.history.length);
 if(type!=='admin'){await opener(p).click();await p.getByRole('dialog').getByRole('button',{name:type==='owner'?/^Специалист/:/^Владелец пространства/}).click();}
 await fields(p);await submit(p).click();await p.waitForURL(origin+target);
 assert.equal(await p.evaluate(()=>window.history.length),history);
 assert.equal(state.type,type);assert.equal(state.posts,1);
 await p.locator('header a[href="/account"]').count();
 assert(await p.getByRole('link',{name:'Личный кабинет',exact:true}).first().isVisible());
 check('server role '+type+' independent of choice, safe nested returnTo query and replace, session updated');
 await context.close();
 }
 for(const query of ['', '?expired=1','?changed=1']){
 const {context,page:p}=await setup({type:'admin'});
 await p.goto(origin+'/login'+query);
 if(!query){await p.waitForURL('**/account');}
 else {await p.locator('#login-email').waitFor();assert(await p.getByText(query.includes('expired')?'Для продолжения войдите заново.':'Пароль изменён. Войдите заново.',{exact:true}).isVisible());assert.equal(await p.locator('dialog').isVisible(),false);}
 check('existing session redirect/notification '+(query||'default'));await context.close();
 }
 {
 const {context,page:p,state}=await setup();await loginPage(p,'?returnTo='+encodeURIComponent('https://evil.invalid/account'));
 await fields(p);await submit(p).click();await p.waitForURL(origin+'/account');
 assert.equal(state.posts,1);check('unsafe external returnTo falls back to account, administrator direct login');await context.close();
 }
 {
 const index=JSON.parse(await readFile(sbroot+'/index.json','utf8'));
 const entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/Anthropic/RoleChooser'&&e.exportName==='ThreeRoles');
 assert(entry);
 const context=await browser.newContext({serviceWorkers:'block'});const p=await context.newPage();
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)errors.push('story resource '+r.status());});
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
 await p.setViewportSize(viewport);await p.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');
 await p.getByRole('button',{name:'Войти',exact:true}).click();await p.getByRole('dialog').waitFor();await noOverflow(p);
 await p.getByRole('button',{name:/^Специалист/}).click();await p.getByText('Роль выбрана. Реальная авторизация не выполняется.',{exact:true}).waitFor();
 }
 await p.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story&args=open:true');
 await p.getByRole('dialog').waitFor();await p.keyboard.press('Escape');assert.equal(await p.getByRole('dialog').isVisible(),false);
 check('production ThreeRoles story selection desktop/mobile, Controls open true and close');await context.close();
 }
 assert.deepEqual(unmatched,[]);assert.deepEqual(errors,[]);
 check('zero unmatched API, JS and resource errors; all API intercepted');
} finally {
 await browser?.close();await new Promise(r=>vite.httpServer.close(r));await new Promise(r=>server.close(r));
 await appendFile('memory/verification/0063-K06c-login.md','\n## Browser actual output\n\n'+results.map(x=>'PASS '+x).join('\n')+'\nUnmatched API: '+JSON.stringify(unmatched)+'\nErrors: '+JSON.stringify(errors)+'\n');
}

```

## Source review

Read-only baseline SHA256 all unchanged; original exports preserved. safeLoginReturnTo + replace redirect + expired/changed conditions preserved. Client selection only navigates public catalog. Server role/payload unchanged. First shared gate types PASS; lint found four void-expression callbacks; corrected only callback braces with coordinator authorization and scoped Prettier. No other source edits after freeze.

## Browser actual output

PASS guest chooser keyboard close focus, preserved fields/query, validation, client guest, desktop/mobile overflow
PASS pending lock, exact payload, password clearing, safe error and retry 401
PASS pending lock, exact payload, password clearing, safe error and retry 403
PASS pending lock, exact payload, password clearing, safe error and retry 429
PASS pending lock, exact payload, password clearing, safe error and retry 503
PASS pending lock, exact payload, password clearing, safe error and retry network
PASS server role owner independent of choice, safe nested returnTo query and replace, session updated
PASS server role practitioner independent of choice, safe nested returnTo query and replace, session updated
PASS server role admin independent of choice, safe nested returnTo query and replace, session updated
PASS existing session redirect/notification default
PASS existing session redirect/notification ?expired=1
PASS existing session redirect/notification ?changed=1
PASS unsafe external returnTo falls back to account, administrator direct login
PASS production ThreeRoles story selection desktop/mobile, Controls open true and close
PASS zero unmatched API, JS and resource errors; all API intercepted
Unmatched API: []
Errors: []

## Additional actual browser scripts

### Storybook manager Controls

```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, extname } from 'node:path';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
const require = createRequire(resolve('apps/web/package.json'));
const { preview } = await import(require.resolve('vite'));
const results=[], errors=[], unmatched=[];
const check=(name)=>{results.push(name); console.log('PASS '+name);};
const vite = await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,proxy:{}}, server:{proxy:{}}});
const origin='http://127.0.0.1:'+vite.httpServer.address().port;
const sbroot=resolve('apps/web/dist/storybook');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname; const path=resolve(sbroot,'.'+(pathname==='/'?'/index.html':pathname));
 if(!path.startsWith(sbroot+'/')) {res.writeHead(404).end();return;}
 try {res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'});res.end(await readFile(path));}
 catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const sb='http://127.0.0.1:'+server.address().port;

const browser=await chromium.launch();
try {
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));
 const index=JSON.parse(await readFile(sbroot+'/index.json','utf8'));
 const entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/Anthropic/RoleChooser'&&e.exportName==='ThreeRoles');
 await p.goto(sb+'/?path=/story/'+entry.id);
 const frame=p.frameLocator('#storybook-preview-iframe');
 await frame.getByRole('button',{name:'Войти',exact:true}).waitFor();
 await p.getByRole('tab',{name:/Controls/}).click();
 const row=p.getByRole('row').filter({has:p.getByText('open',{exact:true})});
 await row.getByText('True',{exact:true}).click();await frame.getByRole('dialog').waitFor();
 await row.getByText('False',{exact:true}).click();await frame.locator('dialog').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);console.log('PASS actual Storybook manager Controls open true/false, JS0');
} finally {await browser.close();await new Promise(r=>vite.httpServer.close(r));await new Promise(r=>server.close(r));}

```

Output: PASS actual Storybook manager Controls open true/false, JS0.

### Visual diagnostic

```js
import {createRequire} from 'node:module';import {resolve} from 'node:path';import {chromium} from 'playwright';
const {preview}=await import(createRequire(resolve('apps/web/package.json')).resolve('vite'));
const v=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,proxy:{}}});const b=await chromium.launch();
try{const p=await b.newPage();await p.route('**/api/**',r=>r.fulfill({status:401,contentType:'application/json',body:'{}'}));await p.goto('http://127.0.0.1:'+v.httpServer.address().port+'/login');await p.locator('form button').waitFor();
console.log(JSON.stringify(await p.locator('form button').evaluate(e=>({color:getComputedStyle(e).color,font:getComputedStyle(e).font,background:getComputedStyle(e).backgroundColor,rules:[...document.styleSheets].flatMap(s=>{try{return [...s.cssRules].filter(r=>r.selectorText&&e.matches(r.selectorText)&&r.style.color).map(r=>r.cssText)}catch{return[]}})})),null,2));
}finally{await b.close();await new Promise(r=>v.httpServer.close(r));}
```

Observed desktop screenshot: centered 500px card, labels, fields, role chooser trigger and home link visible with no clipping. Submit has incorrect dark text (rgb36,36,36) over blue (rgb49,85,207), font 14px/22px Onest Variable. Matched late legacy selector `.tt-react :where(button, input, select, textarea) { font: inherit; color: inherit; }` overrides production Button primary white and 600 font. Reported to coordinator; outside K06c source scope; no unauthorized source edit.

## Commands and shared gate

Every command through `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`, shell=/bin/sh login=false. Source format via `make -C prog sh` stdin `pnpm exec prettier --write` eight named source paths. Browser scripts above executed via `make -C prog sh` stdin `node --input-type=module`. No standalone script/harness created.

Coordinator shared gate: [0063-K06-batch.md](0063-K06-batch.md), attempt2 make check PASS, web build PASS, Storybook build PASS, session regression1/1 PASS. Source manifest .cache/plan0063/K06-batch-source-sha256.json (472 files), digest 5d37e968f209a6a840ae1294b38733ff77a45daf0169057e003d259d27a7cf70. Agent did not repeat check/build; used read-only dist after GATE_READY.

## Limitations

API was fully intercepted with synthetic credentials; this verifies frontend auth behavior, not real backend authentication/security. No DB or real API writes. 390x844 is a responsive component check, not deferred mobile product acceptance. ThreeRoles maps original proposal export directly to one production RoleChooser; title TakeRoom/Anthropic/RoleChooser. Common legacy CSS visual conflict remains pending coordinator disposition.

## Final scoped source hashes / whitespace

apps/web/src/shared/ui/RoleChooser.module.css 35c946448ee55b2ef25c42605af10524cd1c1c1820d0c0c43ddc29b728183268
apps/web/src/shared/ui/RoleChooser.stories.js 407bd9671312f143ef62e17a72c05767e7ee479bed8a132bc3fede437f759a6b
apps/web/src/features/auth/ui/LoginForm.module.css 26dfa98db449e2793b0808e2f377b3917900eecf99a21e4532150051ae0150e4
apps/web/src/pages/login/LoginPage.module.css 98b6a52724274323df92a7326343a8827d9f96807cad615531c0bcb392611c9c
apps/web/src/pages/login/LoginPage.tsx a96621fe1922a448e51c30b013df4625698d00659baf8092d17c9845cf9bec2a
apps/web/src/shared/ui/RoleChooser.tsx e0f8145a4bcd7c7276d263801659d4e49fc1ea12d9b1b08cce4137b1b4458715
apps/web/src/shared/ui/index.ts 60594828691a298e4321da96fd2a8f2ed65fde6fcabe391f32822aaabd9d4b8a
apps/web/src/features/auth/ui/LoginForm.tsx 6a9d1027d9a3cd112acc4541088c06b6cc4357f6463825e62934755e1e0005ea

PASS scoped tracked diff --check; eight source files including untracked checked for terminal newline and trailing whitespace in Docker Node.
