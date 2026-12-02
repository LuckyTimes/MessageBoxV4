# K12f — ContactValue migration

Status: PASS for bounded K12f; source frozen at B04.
Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
Every project operation used direct ssh taskstree-local, shell=/bin/sh, login=false. Node/pnpm/browser ran only in existing Make/Docker. No dependencies/config/API/DB writes, commit/push, server deployment/restart, new test files or probe files.

## Changes and protected behavior
- ContactValue.tsx uses existing relative Button ghost/sm, type=button, original copy text and aria-label.
- ContactValue.module.css sets tokenized inline wrapping layout, text, link/focus and feedback.
- ContactValue.stories.js adds nine production-component stories with type/label/value controls; no clipboard patch in stories.
- This report and four allowed PNGs complete the eight-file scope. Consumer source, shared index, Button and tokens were not edited by K12f. Other B04 owners legitimately changed their own source before the shared freeze.

Source diff confirms contactHref and copy bodies unchanged, preserving pre-migration href and raw clipboard semantics. Legacy email type remains plain text; contactEmail remains mailto. Browser checks never activate external/tel/mailto links.
Source SHA256 after freeze and final review:
- ContactValue.tsx: 1aae831c4840a36cb3a10678b252afbbf2e6e0db397a39a6a4e36fa730564e36
- ContactValue.module.css: 7d2f92b3f3f2777535b28f1244d08dac37e6db2fec6520c1909f6fc127aeeec2
- ContactValue.stories.js: 962a1f159a8622b39ede3d5d83475050e68fbe12e276d6dc02e2550698ceef7b
- Unmodified HoldingDetails.spec.ts: e7487693beb2c7325a2ac3bebf03bfd82e8e890cf6f4d062d75606572d2201a9

## Commands and gates
All commands below run inside the quoted SSH remote command beginning cd -- /home/vladimir/Documents/TakeRoom.
- make -C prog sh with stdin pnpm exec prettier --write apps/web/src/shared/ui/ContactValue.tsx apps/web/src/shared/ui/ContactValue.module.css apps/web/src/shared/ui/ContactValue.stories.js: PASS.
- make -C prog test F=apps/web/src/features/view-holding/ui/HoldingDetails.spec.ts: first run failed waiting 15s for initial phone link on the intermediate shared revision; no interaction reached, not a product RED. Read-only inline extraction of the existing fixture subsequently displayed all five contacts, no pageerror/HTTP errors; Vite HMR websocket errors were diagnostic-only (localhost network access and port0 unsafe-port). No source/test changes made for this failure.
- Coordinated repeat of the exact unchanged regression after all SOURCE_READY: PASS 1/1, .cache/plan0063/B04-contact-regression.log.
- Coordinator make -C prog check attempt2 PASS; web build and storybook:build PASS. Shared attempt1 lint failures belonged to other B04 scopes, preserved in [B04](0063-B04.md).
- Gate manifest .cache/plan0063/B04-source-sha256.json, 508 files, digest ac6d355d51d0c70ba41f5dc33dfb05cbe64e651382fe023865d62c42eccf3d3f includes final K12f source.
- git -C prog diff --check -- apps/web/src/shared/ui/ContactValue.tsx apps/web/src/shared/ui/ContactValue.module.css apps/web/src/shared/ui/ContactValue.stories.js memory/verification/0063-K12f-contact-value.md: PASS.
- New story/report final newline and trailing whitespace checked inline Node through make -C prog sh: PASS.

## Browser results and honest failure history
1. Initial probe completed all nine isolated stories at 1440×1000 and 390×844: href/target/rel, plain unsafe/unknown, original copy value, Enter/Space, success status, computed ghost/sm button, no document overflow. Stories PNG saved. Then fallback message was visibly found, but getByRole(status).nth(2) timed out because empty statuses are display:none and absent from the accessibility query. This was a probe locator defect, not a product defect.
2. Affected fallback and remaining routes/consumers rerun using DOM [role=status] for hidden empty statuses: PASS. Clipboard reject and absent tested in separate contexts at both widths; exact full fallback, selectable original long value, neighbour statuses empty, no unhandled rejection and no overflow. Owner route at both widths and admin read-only smoke at1440 use real built components, Zod-validated session/holding/locations/publication fixtures, /api/v1/** interception with unexpected requests failed418; all calls GET, no live writes. Tab from phone link reaches copy, Enter copies exact original; no login-email leak.
3. Manager DOM inspection identified actual control IDs. Actual manager Controls then verified all type/label/value updates, 13 safe/unsafe/unsupported cases, raw copy including surrounding spaces, target/rel, browser keyboard focus, Enter/Space copy inside a form without submit. PASS.
4. Initial probe ended before aggregate assertions. Completed only the missing aggregate collection across its 18 isolated views: no pageerror, failed resource, HTTP error or unexpected API. Passed interactions were not repeated. Remaining/Controls runs likewise report empty error/resource/unexpected arrays. No expected HTTP error fixtures in these successful K12f runs; clipboard rejection is deliberately caught and causes no unhandled rejection.

Existing HoldingDetails OneLocation/NoContacts, PublicPlace ContactSafety, Booking ContactSafety rendered real components successfully. This is contact-block smoke, not acceptance of their whole page migrations.

## Computed styles and visual review
All initial isolated views and actual owner/admin buttons match selected Button ghost/sm: 12px font, weight600, 18px line-height, system font family, transparent background/border, 11px radius, min-height36px. Link color rgb(49,85,207); link and button keyboard outline rgb(154,172,235) solid3px, outline offset3px.
Reviewed via SSH base64 image output, without copying project artifacts to CLI:
- .cache/plan0063/K12f-holding-desktop.png: owner1440 full-page, five contacts, inline copy actions, phone keyboard focus/success, long site wraps within first column.
- .cache/plan0063/K12f-holding-narrow.png: owner390 full-page, single-column contacts, visible focus/status, long site wraps, no clipped action.
- .cache/plan0063/K12f-contact-stories.png: neighbouring contacts390, phone focus/success, long URL wraps, unsafe text remains plain.
- .cache/plan0063/K12f-contact-fallback.png: absent clipboard390; long original URL selected, full fallback below action, adjacent unsafe contact remains separate.
No contact overlap/clipping or horizontal overflow observed. Screenshot publication/navigation components reflect shared B04 source; their acceptance belongs to their owners.

## Limitations
K12f does not close entire K12/K09/K11 or PublicationControls task. K12a four historical harness failures remain preserved: its LongContent390 and its historical final aggregate remain K19 obligations; K12f aggregate is only this scoped contact matrix. No real clipboard permission/system clipboard, native OS focus, real data writes, full lifecycle, or broad route acceptance claimed. Clipboard success/reject/absent are explicit browser-context fixtures. Before/after link behavior is established by unchanged source bodies and existing regression history plus post-migration matrix, not a newly run pre-edit browser build.

## Exact inline execution wrapper
Each script below ran through direct SSH, shell=/bin/sh login=false:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'"'"'SH'"'"'
node --input-type=module <<'"'"'JS'"'"'
<exact script below>
JS
SH'
```

## Initial probe (failure preserved)
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const {AccountResponse,HoldingResponse,LocationListResponse,PublicationResponse}=await import('./packages/contracts/dist/index.js');
const results=[],errors=[],resources=[],unexpected=[],styles=[];
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8')).entries;
const entries=Object.values(index);
const storyId=(title,name)=>{const e=entries.find(e=>e.title===title&&e.exportName===name)||entries.find(e=>e.title===title&&e.id.endsWith('--'+name));assert.ok(e,'Story '+title+' '+name);return e.id;};
const contactTitle='TakeRoom/Anthropic/ContactValue';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));assert.ok(file.startsWith(root+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push([r.status(),r.url()]);});page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push([r.failure()?.errorText,r.url()]);});}
async function context(mode='success',width=1440){
const c=await browser.newContext({viewport:{width,height:width===390?844:1000}});
await c.addInitScript(mode=>{
window.addEventListener('unhandledrejection',e=>{window.__rejections=(window.__rejections??[]).concat(String(e.reason));});
Object.defineProperty(navigator,'clipboard',{value:mode==='absent'?undefined:{writeText:async value=>{if(mode==='reject')throw new Error('Fixture clipboard denied');document.body.dataset.copied=value;}},configurable:true});
},mode);return c;}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function openStory(c,title,name){const p=await c.newPage();observe(p);await p.goto(storyOrigin+'/iframe.html?id='+storyId(title,name)+'&viewMode=story');const s=p.locator('#storybook-root');await s.locator(':scope > *').first().waitFor();return {p,s};}
async function typography(button,label){const value=await button.evaluate(e=>{const c=getComputedStyle(e);return {fontSize:c.fontSize,fontWeight:c.fontWeight,fontFamily:c.fontFamily,lineHeight:c.lineHeight,bg:c.backgroundColor,border:c.borderColor,radius:c.borderRadius,minHeight:c.minHeight};});assert.equal(value.fontSize,'12px');assert.equal(value.fontWeight,'600');assert.equal(value.bg,'rgba(0, 0, 0, 0)');assert.equal(value.border,'rgba(0, 0, 0, 0)');assert.equal(value.radius,'11px');styles.push({label,...value});}
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+7 123 456-78-90',contactEmail:'contact@example.test',telegram:'https://t.me/example',whatsapp:'https://wa.me/71234567890',website:'https://example.test/'+'long'.repeat(70)};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Контакты пространства',description:'Проверочные данные общего ContactValue.',contacts});
const locations=LocationListResponse.parse({items:[],total:0});
const publication=PublicationResponse.parse({ownerAccountId:id(2),published:true,closed:false,visible:true,missingRequirements:[]});
try{
for(const width of [1440,390]){
const c=await context('success',width);
for(const [name,href] of [['phone','tel:+7 123 456-78-90'],['email','mailto:contact@example.test'],['website','https://example.test/contact'],['telegram','https://t.me/example'],['whats-app','https://wa.me/71234567890'],['unsafe',null],['unknown',null],['long-value',contacts.website],['neighbours',null]]){
const {p,s}=await openStory(c,contactTitle,name);
const buttons=s.getByRole('button',{name:/^Скопировать:/});await buttons.first().waitFor();
if(name!=='neighbours'){assert.equal(await s.getByRole('link').count(),href?1:0);if(href){const a=s.getByRole('link');assert.equal(await a.getAttribute('href'),href);if(!['phone','email'].includes(name)){assert.equal(await a.getAttribute('target'),'_blank');assert.equal(await a.getAttribute('rel'),'noopener noreferrer');}}}
await typography(buttons.first(),name+width);
const value=await buttons.first().evaluate(e=>e.previousElementSibling.textContent);
await buttons.first().focus();await p.keyboard.press('Enter');await s.getByRole('status').filter({hasText:'Скопировано'}).first().waitFor();assert.equal(await p.locator('body').getAttribute('data-copied'),value);
await p.keyboard.press('Space');assert.equal(await p.locator('body').getAttribute('data-copied'),value);
await overflow(p);
if(name==='neighbours'&&width===390){const b=buttons.first();await b.focus();assert.equal(await b.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');await p.screenshot({path:'.cache/plan0063/K12f-contact-stories.png',fullPage:true});}
await p.close();results.push(name+width+' links/copy/Enter/Space/overflow PASS');
}
await c.close();
}
for(const mode of ['reject','absent']){
for(const width of [1440,390]){
const c=await context(mode,width);const {p,s}=await openStory(c,contactTitle,'neighbours');
const buttons=s.getByRole('button',{name:/^Скопировать:/});
await buttons.nth(2).click();
const fallback='Не удалось скопировать. Выделите значение и скопируйте вручную.';
await s.getByRole('status').filter({hasText:fallback}).waitFor();
assert.equal(await s.getByRole('status').nth(2).textContent(),fallback);
assert.equal(await s.getByRole('status').nth(1).textContent(),'');
assert.equal(await s.getByRole('status').nth(3).textContent(),'');
assert.equal(await buttons.nth(2).evaluate(e=>{const r=document.createRange();r.selectNodeContents(e.previousElementSibling);const s=getSelection();s.removeAllRanges();s.addRange(r);return s.toString();}),contacts.website);
assert.deepEqual(await p.evaluate(()=>window.__rejections??[]),[]);
await overflow(p);
if(mode==='absent'&&width===390)await p.screenshot({path:'.cache/plan0063/K12f-contact-fallback.png',fullPage:true});
results.push(mode+width+' full fallback/selectable/no-rejection/no-neighbour-status PASS');await c.close();
}
}
for(const role of ['owner','admin']){
for(const width of role==='owner'?[1440,390]:[1440]){
const c=await context('success',width);const p=await c.newPage();observe(p);const calls=[];
const session=AccountResponse.parse({id:role==='owner'?id(2):id(3),type:role,email:'private-login@example.test',status:'active'});
const target=role==='owner'?'/api/v1/holdings/mine':'/api/v1/admin/accounts/'+id(2)+'/holding';
await p.route('**/api/v1/**',route=>{const q=route.request(),path=new URL(q.url()).pathname;calls.push(q.method()+' '+path);
let data;
if(q.method()==='GET'){if(path==='/api/v1/auth/sessions/current')data=session;else if(path===target)data=holding;else if(path==='/api/v1/holdings/'+id(1)+'/locations')data=locations;else if(path==='/api/v1/holdings/'+id(1)+'/publication')data=publication;}
if(!data){unexpected.push(q.method()+' '+path);return route.fulfill({status:418,body:'Unexpected fixture request'});}
return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});});
await p.goto(origin+(role==='owner'?'/account/holding':'/admin/accounts/'+id(2)+'/holding'));
await p.getByRole('heading',{name:holding.name,exact:true}).waitFor();const s=p.getByRole('region',{name:'Контакты холдинга'});
const b=s.getByRole('button',{name:'Скопировать: Телефон'});await b.waitFor();await typography(b,role+width);
assert.equal(await s.getByRole('link',{name:contacts.phone,exact:true}).getAttribute('href'),'tel:'+contacts.phone);
await s.getByRole('link',{name:contacts.phone,exact:true}).focus();await p.keyboard.press('Tab');assert.equal(await b.evaluate(e=>e===document.activeElement),true);
await p.keyboard.press('Enter');await s.getByRole('status').filter({hasText:'Скопировано'}).waitFor();assert.equal(await p.locator('body').getAttribute('data-copied'),contacts.phone);
assert.equal(await p.getByText('private-login@example.test').count(),0);await overflow(p);
if(role==='owner')await p.screenshot({path:'.cache/plan0063/K12f-holding-'+(width===390?'narrow':'desktop')+'.png',fullPage:true});
assert.ok(calls.includes('GET '+target));assert.ok(calls.every(x=>x.startsWith('GET ')));results.push(role+width+' validated fixture route/Tab/copy/style/overflow PASS');await c.close();
}
}
const c=await context();
for(const [title,name] of [['TakeRoom/Holding/Details','one-location'],['TakeRoom/Holding/Details','no-contacts'],['TakeRoom/Public/Place','contact-safety'],['TakeRoom/Booking/Details','contact-safety']]){
const actual=entries.find(e=>e.title===title&&e.id.endsWith('--'+name))??entries.find(e=>e.id.endsWith('--'+name)&&e.title.toLowerCase().includes(title.includes('Public')?'public':title.includes('Booking')?'booking':'holding'));
assert.ok(actual,'consumer story '+title);
const p=await c.newPage();observe(p);await p.goto(storyOrigin+'/iframe.html?id='+actual.id+'&viewMode=story');const s=p.locator('#storybook-root');await s.locator(':scope > *').first().waitFor();if(name==='no-contacts')await s.getByText('Контакты не заполнены').waitFor();else await s.getByRole('button',{name:/^Скопировать:/}).first().waitFor();
results.push(actual.id+' existing consumer smoke PASS');await p.close();
}
await c.close();
assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(unexpected,[]);
console.log(JSON.stringify({results,styles,errors,resources,unexpected},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));await app.close();}

```

Actual output:
```text
node:internal/modules/run_main:111
    triggerUncaughtException(
    ^

locator.textContent: Timeout 30000ms exceeded.
Call log:
  - waiting for locator('#storybook-root').getByRole('status').nth(2)

    at /workspace/[eval1]:62:49 {
  log: [
    "  - waiting for locator('#storybook-root').getByRole('status').nth(2)"
  ],
  name: 'TimeoutError'
}

Node.js v26.13.0

make: *** [Makefile:69: sh] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```

## Affected fallback and remaining consumer checks
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const {AccountResponse,HoldingResponse,LocationListResponse,PublicationResponse}=await import('./packages/contracts/dist/index.js');
const results=[],errors=[],resources=[],unexpected=[],styles=[];
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8')).entries;
const entries=Object.values(index);
const storyId=(title,name)=>{const e=entries.find(e=>e.title===title&&e.exportName===name)||entries.find(e=>e.title===title&&e.id.endsWith('--'+name));assert.ok(e,'Story '+title+' '+name);return e.id;};
const contactTitle='TakeRoom/Anthropic/ContactValue';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));assert.ok(file.startsWith(root+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push([r.status(),r.url()]);});page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push([r.failure()?.errorText,r.url()]);});}
async function context(mode='success',width=1440){
const c=await browser.newContext({viewport:{width,height:width===390?844:1000}});
await c.addInitScript(mode=>{
window.addEventListener('unhandledrejection',e=>{window.__rejections=(window.__rejections??[]).concat(String(e.reason));});
Object.defineProperty(navigator,'clipboard',{value:mode==='absent'?undefined:{writeText:async value=>{if(mode==='reject')throw new Error('Fixture clipboard denied');document.body.dataset.copied=value;}},configurable:true});
},mode);return c;}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function openStory(c,title,name){const p=await c.newPage();observe(p);await p.goto(storyOrigin+'/iframe.html?id='+storyId(title,name)+'&viewMode=story');const s=p.locator('#storybook-root');await s.locator(':scope > *').first().waitFor();return {p,s};}
async function typography(button,label){const value=await button.evaluate(e=>{const c=getComputedStyle(e);return {fontSize:c.fontSize,fontWeight:c.fontWeight,fontFamily:c.fontFamily,lineHeight:c.lineHeight,bg:c.backgroundColor,border:c.borderColor,radius:c.borderRadius,minHeight:c.minHeight};});assert.equal(value.fontSize,'12px');assert.equal(value.fontWeight,'600');assert.equal(value.bg,'rgba(0, 0, 0, 0)');assert.equal(value.border,'rgba(0, 0, 0, 0)');assert.equal(value.radius,'11px');styles.push({label,...value});}
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+7 123 456-78-90',contactEmail:'contact@example.test',telegram:'https://t.me/example',whatsapp:'https://wa.me/71234567890',website:'https://example.test/'+'long'.repeat(70)};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Контакты пространства',description:'Проверочные данные общего ContactValue.',contacts});
const locations=LocationListResponse.parse({items:[],total:0});
const publication=PublicationResponse.parse({ownerAccountId:id(2),published:true,closed:false,visible:true,missingRequirements:[]});
try{
for(const mode of ['reject','absent']){
for(const width of [1440,390]){
const c=await context(mode,width);const {p,s}=await openStory(c,contactTitle,'neighbours');
const buttons=s.getByRole('button',{name:/^Скопировать:/});
await buttons.nth(2).click();
const fallback='Не удалось скопировать. Выделите значение и скопируйте вручную.';
await s.getByRole('status').filter({hasText:fallback}).waitFor();
assert.equal(await s.locator('[role="status"]').nth(2).textContent(),fallback);
assert.equal(await s.locator('[role="status"]').nth(1).textContent(),'');
assert.equal(await s.locator('[role="status"]').nth(3).textContent(),'');
assert.equal(await buttons.nth(2).evaluate(e=>{const r=document.createRange();r.selectNodeContents(e.previousElementSibling);const s=getSelection();s.removeAllRanges();s.addRange(r);return s.toString();}),contacts.website);
assert.deepEqual(await p.evaluate(()=>window.__rejections??[]),[]);
await overflow(p);
if(mode==='absent'&&width===390)await p.screenshot({path:'.cache/plan0063/K12f-contact-fallback.png',fullPage:true});
results.push(mode+width+' full fallback/selectable/no-rejection/no-neighbour-status PASS');await c.close();
}
}
for(const role of ['owner','admin']){
for(const width of role==='owner'?[1440,390]:[1440]){
const c=await context('success',width);const p=await c.newPage();observe(p);const calls=[];
const session=AccountResponse.parse({id:role==='owner'?id(2):id(3),type:role,email:'private-login@example.test',status:'active'});
const target=role==='owner'?'/api/v1/holdings/mine':'/api/v1/admin/accounts/'+id(2)+'/holding';
await p.route('**/api/v1/**',route=>{const q=route.request(),path=new URL(q.url()).pathname;calls.push(q.method()+' '+path);
let data;
if(q.method()==='GET'){if(path==='/api/v1/auth/sessions/current')data=session;else if(path===target)data=holding;else if(path==='/api/v1/holdings/'+id(1)+'/locations')data=locations;else if(path==='/api/v1/holdings/'+id(1)+'/publication')data=publication;}
if(!data){unexpected.push(q.method()+' '+path);return route.fulfill({status:418,body:'Unexpected fixture request'});}
return route.fulfill({contentType:'application/json',body:JSON.stringify(data)});});
await p.goto(origin+(role==='owner'?'/account/holding':'/admin/accounts/'+id(2)+'/holding'));
await p.getByRole('heading',{name:holding.name,exact:true}).waitFor();const s=p.getByRole('region',{name:'Контакты холдинга'});
const b=s.getByRole('button',{name:'Скопировать: Телефон'});await b.waitFor();await typography(b,role+width);
assert.equal(await s.getByRole('link',{name:contacts.phone,exact:true}).getAttribute('href'),'tel:'+contacts.phone);
await s.getByRole('link',{name:contacts.phone,exact:true}).focus();await p.keyboard.press('Tab');assert.equal(await b.evaluate(e=>e===document.activeElement),true);
await p.keyboard.press('Enter');await s.getByRole('status').filter({hasText:'Скопировано'}).waitFor();assert.equal(await p.locator('body').getAttribute('data-copied'),contacts.phone);
assert.equal(await p.getByText('private-login@example.test').count(),0);await overflow(p);
if(role==='owner')await p.screenshot({path:'.cache/plan0063/K12f-holding-'+(width===390?'narrow':'desktop')+'.png',fullPage:true});
assert.ok(calls.includes('GET '+target));assert.ok(calls.every(x=>x.startsWith('GET ')));results.push(role+width+' validated fixture route/Tab/copy/style/overflow PASS');await c.close();
}
}
const c=await context();
for(const [title,name] of [['TakeRoom/Holding/Details','one-location'],['TakeRoom/Holding/Details','no-contacts'],['TakeRoom/Public/Place','contact-safety'],['TakeRoom/Booking/Details','contact-safety']]){
const actual=entries.find(e=>e.title===title&&e.id.endsWith('--'+name))??entries.find(e=>e.id.endsWith('--'+name)&&e.title.toLowerCase().includes(title.includes('Public')?'public':title.includes('Booking')?'booking':'holding'));
assert.ok(actual,'consumer story '+title);
const p=await c.newPage();observe(p);await p.goto(storyOrigin+'/iframe.html?id='+actual.id+'&viewMode=story');const s=p.locator('#storybook-root');await s.locator(':scope > *').first().waitFor();if(name==='no-contacts')await s.getByText('Контакты не заполнены').waitFor();else await s.getByRole('button',{name:/^Скопировать:/}).first().waitFor();
results.push(actual.id+' existing consumer smoke PASS');await p.close();
}
await c.close();
assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(unexpected,[]);
console.log(JSON.stringify({results,styles,errors,resources,unexpected},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));await app.close();}

```

Actual output:
```text
{
  "results": [
    "reject1440 full fallback/selectable/no-rejection/no-neighbour-status PASS",
    "reject390 full fallback/selectable/no-rejection/no-neighbour-status PASS",
    "absent1440 full fallback/selectable/no-rejection/no-neighbour-status PASS",
    "absent390 full fallback/selectable/no-rejection/no-neighbour-status PASS",
    "owner1440 validated fixture route/Tab/copy/style/overflow PASS",
    "owner390 validated fixture route/Tab/copy/style/overflow PASS",
    "admin1440 validated fixture route/Tab/copy/style/overflow PASS",
    "takeroom-holding-details--one-location existing consumer smoke PASS",
    "takeroom-holding-details--no-contacts existing consumer smoke PASS",
    "takeroom-publicplace--contact-safety existing consumer smoke PASS",
    "takeroom-booking--contact-safety existing consumer smoke PASS"
  ],
  "styles": [
    {
      "label": "owner1440",
      "fontSize": "12px",
      "fontWeight": "600",
      "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "lineHeight": "18px",
      "bg": "rgba(0, 0, 0, 0)",
      "border": "rgba(0, 0, 0, 0)",
      "radius": "11px",
      "minHeight": "36px"
    },
    {
      "label": "owner390",
      "fontSize": "12px",
      "fontWeight": "600",
      "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "lineHeight": "18px",
      "bg": "rgba(0, 0, 0, 0)",
      "border": "rgba(0, 0, 0, 0)",
      "radius": "11px",
      "minHeight": "36px"
    },
    {
      "label": "admin1440",
      "fontSize": "12px",
      "fontWeight": "600",
      "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "lineHeight": "18px",
      "bg": "rgba(0, 0, 0, 0)",
      "border": "rgba(0, 0, 0, 0)",
      "radius": "11px",
      "minHeight": "36px"
    }
  ],
  "errors": [],
  "resources": [],
  "unexpected": []
}
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```

## Read-only manager DOM inspection
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const {AccountResponse,HoldingResponse,LocationListResponse,PublicationResponse}=await import('./packages/contracts/dist/index.js');
const results=[],errors=[],resources=[],unexpected=[],styles=[];
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8')).entries;
const entries=Object.values(index);
const storyId=(title,name)=>{const e=entries.find(e=>e.title===title&&e.exportName===name)||entries.find(e=>e.title===title&&e.id.endsWith('--'+name));assert.ok(e,'Story '+title+' '+name);return e.id;};
const contactTitle='TakeRoom/Anthropic/ContactValue';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));assert.ok(file.startsWith(root+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push([r.status(),r.url()]);});page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push([r.failure()?.errorText,r.url()]);});}
async function context(mode='success',width=1440){
const c=await browser.newContext({viewport:{width,height:width===390?844:1000}});
await c.addInitScript(mode=>{
window.addEventListener('unhandledrejection',e=>{window.__rejections=(window.__rejections??[]).concat(String(e.reason));});
Object.defineProperty(navigator,'clipboard',{value:mode==='absent'?undefined:{writeText:async value=>{if(mode==='reject')throw new Error('Fixture clipboard denied');document.body.dataset.copied=value;}},configurable:true});
},mode);return c;}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function openStory(c,title,name){const p=await c.newPage();observe(p);await p.goto(storyOrigin+'/iframe.html?id='+storyId(title,name)+'&viewMode=story');const s=p.locator('#storybook-root');await s.locator(':scope > *').first().waitFor();return {p,s};}
async function typography(button,label){const value=await button.evaluate(e=>{const c=getComputedStyle(e);return {fontSize:c.fontSize,fontWeight:c.fontWeight,fontFamily:c.fontFamily,lineHeight:c.lineHeight,bg:c.backgroundColor,border:c.borderColor,radius:c.borderRadius,minHeight:c.minHeight};});assert.equal(value.fontSize,'12px');assert.equal(value.fontWeight,'600');assert.equal(value.bg,'rgba(0, 0, 0, 0)');assert.equal(value.border,'rgba(0, 0, 0, 0)');assert.equal(value.radius,'11px');styles.push({label,...value});}
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+7 123 456-78-90',contactEmail:'contact@example.test',telegram:'https://t.me/example',whatsapp:'https://wa.me/71234567890',website:'https://example.test/'+'long'.repeat(70)};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Контакты пространства',description:'Проверочные данные общего ContactValue.',contacts});
const locations=LocationListResponse.parse({items:[],total:0});
const publication=PublicationResponse.parse({ownerAccountId:id(2),published:true,closed:false,visible:true,missingRequirements:[]});
try{
const c=await context();const p=await c.newPage();observe(p);
await p.goto(storyOrigin+'/?path=/story/'+storyId(contactTitle,'phone'));
await p.locator('#storybook-preview-iframe').waitFor();
await p.getByRole('tab',{name:/Controls/}).click();
console.log('INPUTS',await p.locator('input,textarea').evaluateAll(es=>es.map(e=>({id:e.id,aria:e.getAttribute('aria-label'),value:e.value}))));
await c.close();
}finally{await browser.close();await new Promise(r=>server.close(r));await app.close();}

```

Actual output:
```text
INPUTS [
  { id: 'storybook-explorer-searchfield', aria: null, value: '' },
  { id: 'control-type', aria: null, value: 'phone' },
  { id: 'control-label', aria: null, value: 'Телефон' },
  { id: 'control-value', aria: null, value: '+7 123 456-78-90' },
  { id: '', aria: null, value: 'x' }
]
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```

## Controls / safety / form / focus
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const {AccountResponse,HoldingResponse,LocationListResponse,PublicationResponse}=await import('./packages/contracts/dist/index.js');
const results=[],errors=[],resources=[],unexpected=[],styles=[];
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8')).entries;
const entries=Object.values(index);
const storyId=(title,name)=>{const e=entries.find(e=>e.title===title&&e.exportName===name)||entries.find(e=>e.title===title&&e.id.endsWith('--'+name));assert.ok(e,'Story '+title+' '+name);return e.id;};
const contactTitle='TakeRoom/Anthropic/ContactValue';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));assert.ok(file.startsWith(root+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push([r.status(),r.url()]);});page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push([r.failure()?.errorText,r.url()]);});}
async function context(mode='success',width=1440){
const c=await browser.newContext({viewport:{width,height:width===390?844:1000}});
await c.addInitScript(mode=>{
window.addEventListener('unhandledrejection',e=>{window.__rejections=(window.__rejections??[]).concat(String(e.reason));});
Object.defineProperty(navigator,'clipboard',{value:mode==='absent'?undefined:{writeText:async value=>{if(mode==='reject')throw new Error('Fixture clipboard denied');document.body.dataset.copied=value;}},configurable:true});
},mode);return c;}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function openStory(c,title,name){const p=await c.newPage();observe(p);await p.goto(storyOrigin+'/iframe.html?id='+storyId(title,name)+'&viewMode=story');const s=p.locator('#storybook-root');await s.locator(':scope > *').first().waitFor();return {p,s};}
async function typography(button,label){const value=await button.evaluate(e=>{const c=getComputedStyle(e);return {fontSize:c.fontSize,fontWeight:c.fontWeight,fontFamily:c.fontFamily,lineHeight:c.lineHeight,bg:c.backgroundColor,border:c.borderColor,radius:c.borderRadius,minHeight:c.minHeight};});assert.equal(value.fontSize,'12px');assert.equal(value.fontWeight,'600');assert.equal(value.bg,'rgba(0, 0, 0, 0)');assert.equal(value.border,'rgba(0, 0, 0, 0)');assert.equal(value.radius,'11px');styles.push({label,...value});}
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+7 123 456-78-90',contactEmail:'contact@example.test',telegram:'https://t.me/example',whatsapp:'https://wa.me/71234567890',website:'https://example.test/'+'long'.repeat(70)};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Контакты пространства',description:'Проверочные данные общего ContactValue.',contacts});
const locations=LocationListResponse.parse({items:[],total:0});
const publication=PublicationResponse.parse({ownerAccountId:id(2),published:true,closed:false,visible:true,missingRequirements:[]});
try{
const c=await context();const p=await c.newPage();observe(p);
await p.goto(storyOrigin+'/?path=/story/'+storyId(contactTitle,'phone'));
await p.getByRole('tab',{name:/Controls/}).click();
const frame=p.frameLocator('#storybook-preview-iframe'),s=frame.locator('#storybook-root');
await s.getByRole('button').waitFor();
await p.locator('#control-label').fill('Контрольный контакт');
const b=s.getByRole('button',{name:'Скопировать: Контрольный контакт'});await b.waitFor();
const cases=[
['phone',' +7 123 ','tel: +7 123 '],
['contactEmail','contact@example.test','mailto:contact@example.test'],
['website','https://example.test/path','https://example.test/path'],
['telegram','https://t.me/example','https://t.me/example'],
['whatsapp','http://example.test/contact','http://example.test/contact'],
['website','javascript:alert(1)',null],
['website','data:text/html,unsafe',null],
['website','//evil.example',null],
['website','https://user:pass@example.test/',null],
['website','https://example.test/with space',null],
['website','https://example.test/back'+String.fromCharCode(92)+'slash',null],
['unknown','https://example.test/plain',null],
['email','contact@example.test',null]
];
for(const [type,value,href] of cases){
await p.locator('#control-type').fill(type);await p.locator('#control-value').fill(value);
await b.evaluate(async(e,value)=>{for(let i=0;i<100;i++){if(e.previousElementSibling?.textContent===value)return;await new Promise(r=>setTimeout(r,25));}throw Error('Controls value did not render');},value);
await p.waitForTimeout(100);
assert.equal(await s.getByRole('link').count(),href?1:0);
if(href){assert.equal(await s.getByRole('link').getAttribute('href'),href);if(['website','telegram','whatsapp'].includes(type)){assert.equal(await s.getByRole('link').getAttribute('target'),'_blank');assert.equal(await s.getByRole('link').getAttribute('rel'),'noopener noreferrer');}}
await b.click();
assert.equal(await s.evaluate(e=>e.ownerDocument.body.dataset.copied),value);
results.push(type+' '+JSON.stringify(value)+' controls/safe href/raw copy PASS');
}
await s.evaluate(root=>{const form=document.createElement('form');form.addEventListener('submit',e=>{e.preventDefault();root.dataset.submits=String(Number(root.dataset.submits??0)+1);});const contact=root.firstElementChild;root.append(form);form.append(contact);});
await b.focus();await p.keyboard.press('Enter');await p.keyboard.press('Space');assert.equal(await s.getAttribute('data-submits'),null);assert.equal(await b.getAttribute('type'),'button');
results.push('Copy inside form does not submit on Enter/Space PASS');
await p.locator('#control-type').fill('website');await p.locator('#control-value').fill('https://example.test/focus');
const link=s.getByRole('link',{name:'https://example.test/focus'});await link.waitFor();await link.focus();
const focus=await link.evaluate(e=>{const c=getComputedStyle(e);return {outline:c.outline,color:c.color,offset:c.outlineOffset};});
assert.equal(focus.outline,'rgb(154, 172, 235) solid 3px');assert.equal(focus.color,'rgb(49, 85, 207)');
await p.keyboard.press('Tab');assert.equal(await b.evaluate(e=>e===e.ownerDocument.activeElement),true);
assert.equal(await b.evaluate(e=>getComputedStyle(e).outline),'rgb(154, 172, 235) solid 3px');
assert.deepEqual(await s.evaluate(e=>e.ownerDocument.defaultView.__rejections??[]),[]);
await c.close();assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(unexpected,[]);
console.log(JSON.stringify({results,focus,errors,resources,unexpected},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));await app.close();}

```

Actual output:
```text
{
  "results": [
    "phone \" +7 123 \" controls/safe href/raw copy PASS",
    "contactEmail \"contact@example.test\" controls/safe href/raw copy PASS",
    "website \"https://example.test/path\" controls/safe href/raw copy PASS",
    "telegram \"https://t.me/example\" controls/safe href/raw copy PASS",
    "whatsapp \"http://example.test/contact\" controls/safe href/raw copy PASS",
    "website \"javascript:alert(1)\" controls/safe href/raw copy PASS",
    "website \"data:text/html,unsafe\" controls/safe href/raw copy PASS",
    "website \"//evil.example\" controls/safe href/raw copy PASS",
    "website \"https://user:pass@example.test/\" controls/safe href/raw copy PASS",
    "website \"https://example.test/with space\" controls/safe href/raw copy PASS",
    "website \"https://example.test/back\\\\slash\" controls/safe href/raw copy PASS",
    "unknown \"https://example.test/plain\" controls/safe href/raw copy PASS",
    "email \"contact@example.test\" controls/safe href/raw copy PASS",
    "Copy inside form does not submit on Enter/Space PASS"
  ],
  "focus": {
    "outline": "rgb(154, 172, 235) solid 3px",
    "color": "rgb(49, 85, 207)",
    "offset": "3px"
  },
  "errors": [],
  "resources": [],
  "unexpected": []
}
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```

## Missing isolated-view aggregate collection
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const {AccountResponse,HoldingResponse,LocationListResponse,PublicationResponse}=await import('./packages/contracts/dist/index.js');
const results=[],errors=[],resources=[],unexpected=[],styles=[];
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook');
const index=JSON.parse(await readFile(root+'/index.json','utf8')).entries;
const entries=Object.values(index);
const storyId=(title,name)=>{const e=entries.find(e=>e.title===title&&e.exportName===name)||entries.find(e=>e.title===title&&e.id.endsWith('--'+name));assert.ok(e,'Story '+title+' '+name);return e.id;};
const contactTitle='TakeRoom/Anthropic/ContactValue';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');const file=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));assert.ok(file.startsWith(root+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push([r.status(),r.url()]);});page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')resources.push([r.failure()?.errorText,r.url()]);});}
async function context(mode='success',width=1440){
const c=await browser.newContext({viewport:{width,height:width===390?844:1000}});
await c.addInitScript(mode=>{
window.addEventListener('unhandledrejection',e=>{window.__rejections=(window.__rejections??[]).concat(String(e.reason));});
Object.defineProperty(navigator,'clipboard',{value:mode==='absent'?undefined:{writeText:async value=>{if(mode==='reject')throw new Error('Fixture clipboard denied');document.body.dataset.copied=value;}},configurable:true});
},mode);return c;}
async function overflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
async function openStory(c,title,name){const p=await c.newPage();observe(p);await p.goto(storyOrigin+'/iframe.html?id='+storyId(title,name)+'&viewMode=story');const s=p.locator('#storybook-root');await s.locator(':scope > *').first().waitFor();return {p,s};}
async function typography(button,label){const value=await button.evaluate(e=>{const c=getComputedStyle(e);return {fontSize:c.fontSize,fontWeight:c.fontWeight,fontFamily:c.fontFamily,lineHeight:c.lineHeight,bg:c.backgroundColor,border:c.borderColor,radius:c.borderRadius,minHeight:c.minHeight};});assert.equal(value.fontSize,'12px');assert.equal(value.fontWeight,'600');assert.equal(value.bg,'rgba(0, 0, 0, 0)');assert.equal(value.border,'rgba(0, 0, 0, 0)');assert.equal(value.radius,'11px');styles.push({label,...value});}
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+7 123 456-78-90',contactEmail:'contact@example.test',telegram:'https://t.me/example',whatsapp:'https://wa.me/71234567890',website:'https://example.test/'+'long'.repeat(70)};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Контакты пространства',description:'Проверочные данные общего ContactValue.',contacts});
const locations=LocationListResponse.parse({items:[],total:0});
const publication=PublicationResponse.parse({ownerAccountId:id(2),published:true,closed:false,visible:true,missingRequirements:[]});
try{
for(const width of [1440,390]){
const c=await context('success',width);
for(const name of ['phone','email','website','telegram','whats-app','unsafe','unknown','long-value','neighbours']){
const {p,s}=await openStory(c,contactTitle,name);await s.getByRole('button',{name:/^Скопировать:/}).first().waitFor();
await p.waitForLoadState('networkidle');
results.push(name+width+' aggregate collection complete');await p.close();
}await c.close();
}
assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(unexpected,[]);
console.log(JSON.stringify({results,errors,resources,unexpected},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r));await app.close();}

```

Actual output:
```text
{
  "results": [
    "phone1440 aggregate collection complete",
    "email1440 aggregate collection complete",
    "website1440 aggregate collection complete",
    "telegram1440 aggregate collection complete",
    "whats-app1440 aggregate collection complete",
    "unsafe1440 aggregate collection complete",
    "unknown1440 aggregate collection complete",
    "long-value1440 aggregate collection complete",
    "neighbours1440 aggregate collection complete",
    "phone390 aggregate collection complete",
    "email390 aggregate collection complete",
    "website390 aggregate collection complete",
    "telegram390 aggregate collection complete",
    "whats-app390 aggregate collection complete",
    "unsafe390 aggregate collection complete",
    "unknown390 aggregate collection complete",
    "long-value390 aggregate collection complete",
    "neighbours390 aggregate collection complete"
  ],
  "errors": [],
  "resources": [],
  "unexpected": []
}
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

```
