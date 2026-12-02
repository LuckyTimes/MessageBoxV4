# K07a — LocationResults / SpaceCard

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. All commands direct SSH, shell=/bin/sh login=false. Node/browser only make -C prog sh (Docker).

Complete; shared gate and scoped browser acceptance PASS.

Baseline: LocationResults.tsx, LocationSearch.stories.js and shared/ui/index.ts existed; scoped git status was empty before edits (index already had accepted core exports). SpaceCard.tsx/.module.css/.stories.js, LocationResults.module.css, this report and screenshot were absent. Other dirty baseline is preserved.

Adaptation: optional priceLabel/priceUnit without hourly default; children preserve real matching rooms/description/holding link; h2 and React Router Link replace demo h3/anchors/modal. Default/WithoutImage/Loading/LongName map one-to-one to original exports; GuestWithoutPrice added. Demonstration SVG is inline story-only. Runtime has no image/API addition. Availability and prices are rendered from contracts; server invariants are not re-proved. CompactFilters keeps existing form and behavior; UUID fixture IDs and returnTo added for valid context.

## Preserved source SHA256 (captured before edits, confirmed after source)

- `apps/web/src/features/location-search/model/search-params.ts`: `6213111f4987a0012bde8aa0377344230099bf20eef27663fe7f3b09b396907f`
- `apps/web/src/features/location-search/model/use-city-search.ts`: `877f131ff78b28b35fdc76dc9f4aa4524815a71cf779b04fd0e1be53b11536f2`
- `apps/web/src/features/location-search/model/use-location-search.ts`: `6927405245fa047ef2ce793dd93889bac8e148bfb813016e591a5e35ae198ffb`
- `apps/web/src/features/location-search/api/search.ts`: `f839b276971604dc0cc9a1c2627cd42558fd68ea2537aa9c9f845704d6c875ed`
- `apps/web/src/features/location-search/ui/LocationFilters.tsx`: `8ebb87e29fa298ea6cb85914acc221362cd7d2a6ae095a183f8a1e8a38fe4e22`
- `apps/web/src/features/location-search/ui/PublicCityPicker.tsx`: `6db0a96c9c888ffd510fa33e9f60f7b3f8e9606e7bd24d55d41b8e324a12f697`
- `apps/web/src/features/location-search/ui/LocationSearch.tsx`: `de6c53b13806334313d41dce1c7e28b16340d1ef6f3baa86ee48aeccc67c01cf`
- `apps/web/src/features/location-search/ui/LocationSearch.module.css`: `543c512e32d69ea4074f1ee46723181d5d72839b9682e2bcf80e3bf8b4cd3326`
- `apps/web/src/shared/booking-context/booking-context.spec.ts`: `4c4e8a27b69709eed93546bababc9c22d844467b77d67cb3ce70661eba6f4e02`
- `apps/web/src/shared/booking-context/login-return.ts`: `433a17c868958a0ad3cf08d9e32fdcda3ae7a8ff98cb1db90ab943a16aec3037`
- `apps/web/src/shared/booking-context/index.ts`: `4cd60b3f5863754f10bdb0ac1bf182729982cca104175534f474b855418ba8dc`
- `apps/web/src/shared/booking-context/booking-context.ts`: `efac140e30894f22406b2bdc2a85c006a50d90a27be8bb6a92ed055a4f743895`
- `packages/contracts/src/location-search.ts`: `d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05`

## Checks

- Scoped Prettier via make -C prog sh: PASS. Shared index released immediately after one export; not formatted or changed again.
- Shared check/web/storybook build: coordinator gate PASS; details below.
- No new tests, API writes, deps/config changes, commit/push/reset/restore/clean.

## Exact browser command (attempt 1)

SSH to project root; `make -C prog sh` stdin:

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const report='memory/verification/0063-K07a-results.md',root=resolve('apps/web/dist/storybook');
const manifest=JSON.parse(await readFile('.cache/plan0063/K0781215-batch-source-sha256.json','utf8'));
for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&['TakeRoom/Anthropic/SpaceCard','TakeRoom/LocationSearch'].includes(e.title));
assert.equal(entries.length,18);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const server=createServer(async(req,res)=>{
const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
if(!p.startsWith(root+'/')){res.writeHead(404).end();return;}
try{const b=await readFile(p);res.writeHead(200,{'content-type':mime[extname(p)]??'application/octet-stream'});res.end(b);}catch{res.writeHead(404).end();}
});
let browser;const errors=[],resources=[],external=[],api=[];let views=0;
try{
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();const page=await browser.newPage();page.setDefaultTimeout(10000);
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push(r.url());});
await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.pathname.startsWith('/api/')){api.push(u.pathname);return route.fulfill({status:200,contentType:'application/json',body:'{"items":[]}'});}if(u.origin!==origin&&!['data:','blob:'].includes(u.protocol)){external.push(u.href);return route.abort();}return route.continue();});
await page.route('**/api/v1/**',route=>{api.push(route.request().url());return route.fulfill({status:200,contentType:'application/json',body:'{"items":[]}'});});
async function visit(name,space=false){const e=entries.find(e=>e.title===(space?'TakeRoom/Anthropic/SpaceCard':'TakeRoom/LocationSearch')&&e.id.endsWith('--'+name));assert.ok(e,name);await page.goto(origin+'/iframe.html?id='+e.id+'&viewMode=story');if(space)await page.locator('article').waitFor();else if(name==='loading')await page.getByText('Поиск площадок…',{exact:true}).waitFor();else if(name==='error')await page.getByRole('button',{name:'Повторить поиск'}).waitFor();else await page.getByRole('region',{name:'Результаты поиска'}).waitFor();}
for(const width of [1440,390]){await page.setViewportSize({width,height:width===1440?1000:844});for(const e of entries){await visit(e.id.split('--')[1],e.title.includes('/Anthropic/'));assert.equal(await page.locator('a a').count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),e.id+' overflow '+width);views++;}}
await page.setViewportSize({width:1440,height:1000});
for(const n of ['guest','guest-interval']){await visit(n);const t=await page.locator('#storybook-root').innerText();assert.ok(!/₽|Справочно/.test(t));assert.ok(t.includes('Массажный стол'));}
await visit('guest-without-price',true);assert.ok(!(await page.locator('article').innerText()).includes('₽'));
await visit('interval');const t=await page.locator('article').innerText();
assert.ok(t.includes('От 1500,00 ₽')&&t.includes('за 90 мин.')&&t.includes('Справочно от 1000,00 ₽/час')&&t.includes('1800,00 ₽ за 90 мин.'));
assert.equal(await page.locator('article li').count(),2);assert.ok(t.includes('Доступно на весь выбранный период · Europe/Moscow'));
assert.equal(await page.getByRole('link',{name:'Холдинг'}).getAttribute('href'),'/public/holdings/33333333-3333-4333-8333-333333333333');
const heading=page.locator('article h2 a'),href=await heading.getAttribute('href'),q=new URL(href,origin).searchParams;
assert.equal(q.get('roomId'),'11111111-1111-4111-8111-111111111111');assert.equal(q.get('start'),'2026-11-06T09:00:00.000Z');assert.equal(q.get('end'),'2026-11-06T10:30:00.000Z');assert.equal(q.get('timezone'),'Europe/Moscow');assert.equal(q.get('returnTo'),'/public/locations?cityId=city&durationMinutes=90');
await heading.click();assert.equal(await page.getByLabel('Текущий маршрут').innerText(),href);
await visit('interval');const room=page.getByRole('link',{name:'Кабинет консультаций'}),rh=await room.getAttribute('href'),rq=new URL(rh,origin).searchParams;
assert.equal(rq.get('roomId'),'44444444-4444-4444-8444-444444444444');assert.equal(rq.get('returnTo'),q.get('returnTo'));assert.equal(rq.get('timezone'),'Europe/Moscow');await room.click();assert.equal(await page.getByLabel('Текущий маршрут').innerText(),rh);
await visit('guest');assert.equal(await page.getByRole('link',{name:'Кабинет массажа'}).getAttribute('href'),'/public/rooms/11111111-1111-4111-8111-111111111111');assert.ok((await page.locator('article').innerText()).includes('Доступность не проверена'));
await visit('empty-location');assert.equal(await page.locator('article').count(),1);await page.getByRole('heading',{name:'Нет опубликованных комнат'}).waitFor();
await visit('empty');await page.getByRole('heading',{name:'Подходящих площадок нет'}).waitFor();
await visit('loading');assert.equal(await page.getByRole('status').getAttribute('aria-busy'),'true');
await visit('loading',true);assert.equal(await page.locator('article').getAttribute('aria-busy'),'true');assert.equal(await page.locator('article a').count(),0);
await visit('error');assert.equal(await page.getByLabel('Вызовы').innerText(),'');await page.getByRole('button',{name:'Повторить поиск'}).click();assert.equal(await page.getByLabel('Вызовы').innerText(),'retry');
for(const [n,b,f] of [['pagination-first',true,false],['pagination-middle',false,false],['pagination-last',false,true]]){await visit(n);const prev=page.getByRole('button',{name:'Назад',exact:true}),next=page.getByRole('button',{name:'Далее',exact:true});assert.equal(await prev.isDisabled(),b);assert.equal(await next.isDisabled(),f);assert.equal(await page.getByLabel('Вызовы').innerText(),'');if(b||f){await(b?prev:next).evaluate(e=>e.click());assert.equal(await page.getByLabel('Вызовы').innerText(),'');}if(!b){await prev.click();assert.equal(await page.getByLabel('Вызовы').innerText(),n==='pagination-last'?'page:20':'page:0');}if(!f){await next.click();assert.ok((await page.getByLabel('Вызовы').innerText()).includes(n==='pagination-middle'?'page:40':'page:20'));}}
for(const [n,tag] of [['guest','A'],['error','BUTTON']]){await visit(n);await page.keyboard.press('Tab');assert.ok(await page.evaluate(tag=>{const e=document.activeElement,s=getComputedStyle(e);return e.tagName===tag&&s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0;},tag));}
await visit('compact-filters');await page.getByText('Оборудование и цена',{exact:true}).click();await page.getByRole('checkbox',{name:'Массажный стол'}).check();assert.ok(await page.getByRole('checkbox',{name:'Массажный стол'}).isChecked());await page.getByRole('button',{name:'Найти площадки',exact:true}).click();
await visit('interval');await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K07a-results.png',fullPage:true});
const visual=await page.locator('article').evaluate(e=>{const h=e.querySelector('h2'),a=e.querySelector('a'),r=a.getBoundingClientRect();return{heading:getComputedStyle(h).fontSize,weight:getComputedStyle(h).fontWeight,photoRatio:r.width/r.height,photoRadius:getComputedStyle(a).borderRadius};});
assert.equal(visual.heading,'20px');assert.equal(visual.photoRadius,'15px');assert.ok(Math.abs(visual.photoRatio-1.75)<.02);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(external,[]);
const output={status:'PASS',views,stories:entries.length,errors,resources,external,api,visual};console.log(JSON.stringify(output));await appendFile(report,'\nBrowser output: '+JSON.stringify(output)+'\n');
}catch(error){await appendFile(report,'\nBrowser FAIL: '+error.stack+'\n');throw error;}
finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}

NODE
```

Browser FAIL: AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
+ actual - expected

+ '/'
- '/public/rooms/44444444-4444-4444-8444-444444444444?roomId=44444444-4444-4444-8444-444444444444&start=2026-11-06T09%3A00%3A00.000Z&end=2026-11-06T10%3A30%3A00.000Z&timezone=Europe%2FMoscow&returnTo=%2Fpublic%2Flocations%3FcityId%3Dcity%26durationMinutes%3D90'

    at file:///workspace/[eval1]:41:197

## Browser attempt 2

Attempt 1 failed at immediate post-click readout (room transition). Add explicit wait for React route readout, source unchanged. Exact stdin:

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const report='memory/verification/0063-K07a-results.md',root=resolve('apps/web/dist/storybook');
const manifest=JSON.parse(await readFile('.cache/plan0063/K0781215-batch-source-sha256.json','utf8'));
for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&['TakeRoom/Anthropic/SpaceCard','TakeRoom/LocationSearch'].includes(e.title));
assert.equal(entries.length,18);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const server=createServer(async(req,res)=>{
const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
if(!p.startsWith(root+'/')){res.writeHead(404).end();return;}
try{const b=await readFile(p);res.writeHead(200,{'content-type':mime[extname(p)]??'application/octet-stream'});res.end(b);}catch{res.writeHead(404).end();}
});
let browser;const errors=[],resources=[],external=[],api=[];let views=0;
try{
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();const page=await browser.newPage();page.setDefaultTimeout(10000);
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push(r.url());});
await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.pathname.startsWith('/api/')){api.push(u.pathname);return route.fulfill({status:200,contentType:'application/json',body:'{"items":[]}'});}if(u.origin!==origin&&!['data:','blob:'].includes(u.protocol)){external.push(u.href);return route.abort();}return route.continue();});
await page.route('**/api/v1/**',route=>{api.push(route.request().url());return route.fulfill({status:200,contentType:'application/json',body:'{"items":[]}'});});
async function visit(name,space=false){const e=entries.find(e=>e.title===(space?'TakeRoom/Anthropic/SpaceCard':'TakeRoom/LocationSearch')&&e.id.endsWith('--'+name));assert.ok(e,name);await page.goto(origin+'/iframe.html?id='+e.id+'&viewMode=story');if(space)await page.locator('article').waitFor();else if(name==='loading')await page.getByText('Поиск площадок…',{exact:true}).waitFor();else if(name==='error')await page.getByRole('button',{name:'Повторить поиск'}).waitFor();else await page.getByRole('region',{name:'Результаты поиска'}).waitFor();}
for(const width of [1440,390]){await page.setViewportSize({width,height:width===1440?1000:844});for(const e of entries){await visit(e.id.split('--')[1],e.title.includes('/Anthropic/'));assert.equal(await page.locator('a a').count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),e.id+' overflow '+width);views++;}}
await page.setViewportSize({width:1440,height:1000});
for(const n of ['guest','guest-interval']){await visit(n);const t=await page.locator('#storybook-root').innerText();assert.ok(!/₽|Справочно/.test(t));assert.ok(t.includes('Массажный стол'));}
await visit('guest-without-price',true);assert.ok(!(await page.locator('article').innerText()).includes('₽'));
await visit('interval');const t=await page.locator('article').innerText();
assert.ok(t.includes('От 1500,00 ₽')&&t.includes('за 90 мин.')&&t.includes('Справочно от 1000,00 ₽/час')&&t.includes('1800,00 ₽ за 90 мин.'));
assert.equal(await page.locator('article li').count(),2);assert.ok(t.includes('Доступно на весь выбранный период · Europe/Moscow'));
assert.equal(await page.getByRole('link',{name:'Холдинг'}).getAttribute('href'),'/public/holdings/33333333-3333-4333-8333-333333333333');
const heading=page.locator('article h2 a'),href=await heading.getAttribute('href'),q=new URL(href,origin).searchParams;
assert.equal(q.get('roomId'),'11111111-1111-4111-8111-111111111111');assert.equal(q.get('start'),'2026-11-06T09:00:00.000Z');assert.equal(q.get('end'),'2026-11-06T10:30:00.000Z');assert.equal(q.get('timezone'),'Europe/Moscow');assert.equal(q.get('returnTo'),'/public/locations?cityId=city&durationMinutes=90');
await heading.click();await page.waitForFunction(v=>document.querySelector('[aria-label="Текущий маршрут"]').textContent===v,href);assert.equal(await page.getByLabel('Текущий маршрут').innerText(),href);
await visit('interval');const room=page.getByRole('link',{name:'Кабинет консультаций'}),rh=await room.getAttribute('href'),rq=new URL(rh,origin).searchParams;
assert.equal(rq.get('roomId'),'44444444-4444-4444-8444-444444444444');assert.equal(rq.get('returnTo'),q.get('returnTo'));assert.equal(rq.get('timezone'),'Europe/Moscow');await room.click();await page.waitForFunction(v=>document.querySelector('[aria-label="Текущий маршрут"]').textContent===v,rh);assert.equal(await page.getByLabel('Текущий маршрут').innerText(),rh);
await visit('guest');assert.equal(await page.getByRole('link',{name:'Кабинет массажа'}).getAttribute('href'),'/public/rooms/11111111-1111-4111-8111-111111111111');assert.ok((await page.locator('article').innerText()).includes('Доступность не проверена'));
await visit('empty-location');assert.equal(await page.locator('article').count(),1);await page.getByRole('heading',{name:'Нет опубликованных комнат'}).waitFor();
await visit('empty');await page.getByRole('heading',{name:'Подходящих площадок нет'}).waitFor();
await visit('loading');assert.equal(await page.getByRole('status').getAttribute('aria-busy'),'true');
await visit('loading',true);assert.equal(await page.locator('article').getAttribute('aria-busy'),'true');assert.equal(await page.locator('article a').count(),0);
await visit('error');assert.equal(await page.getByLabel('Вызовы').innerText(),'');await page.getByRole('button',{name:'Повторить поиск'}).click();assert.equal(await page.getByLabel('Вызовы').innerText(),'retry');
for(const [n,b,f] of [['pagination-first',true,false],['pagination-middle',false,false],['pagination-last',false,true]]){await visit(n);const prev=page.getByRole('button',{name:'Назад',exact:true}),next=page.getByRole('button',{name:'Далее',exact:true});assert.equal(await prev.isDisabled(),b);assert.equal(await next.isDisabled(),f);assert.equal(await page.getByLabel('Вызовы').innerText(),'');if(b||f){await(b?prev:next).evaluate(e=>e.click());assert.equal(await page.getByLabel('Вызовы').innerText(),'');}if(!b){await prev.click();assert.equal(await page.getByLabel('Вызовы').innerText(),n==='pagination-last'?'page:20':'page:0');}if(!f){await next.click();assert.ok((await page.getByLabel('Вызовы').innerText()).includes(n==='pagination-middle'?'page:40':'page:20'));}}
for(const [n,tag] of [['guest','A'],['error','BUTTON']]){await visit(n);await page.keyboard.press('Tab');assert.ok(await page.evaluate(tag=>{const e=document.activeElement,s=getComputedStyle(e);return e.tagName===tag&&s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0;},tag));}
await visit('compact-filters');await page.getByText('Оборудование и цена',{exact:true}).click();await page.getByRole('checkbox',{name:'Массажный стол'}).check();assert.ok(await page.getByRole('checkbox',{name:'Массажный стол'}).isChecked());await page.getByRole('button',{name:'Найти площадки',exact:true}).click();
await visit('interval');await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K07a-results.png',fullPage:true});
const visual=await page.locator('article').evaluate(e=>{const h=e.querySelector('h2'),a=e.querySelector('a'),r=a.getBoundingClientRect();return{heading:getComputedStyle(h).fontSize,weight:getComputedStyle(h).fontWeight,photoRatio:r.width/r.height,photoRadius:getComputedStyle(a).borderRadius};});
assert.equal(visual.heading,'20px');assert.equal(visual.photoRadius,'15px');assert.ok(Math.abs(visual.photoRatio-1.75)<.02);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(external,[]);
const output={status:'PASS',views,stories:entries.length,errors,resources,external,api,visual};console.log(JSON.stringify(output));await appendFile(report,'\nBrowser output: '+JSON.stringify(output)+'\n');
}catch(error){await appendFile(report,'\nBrowser FAIL: '+error.stack+'\n');throw error;}
finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}

NODE
```

Browser FAIL: locator.getAttribute: Error: strict mode violation: getByRole('status') resolved to 3 elements:
    1) <div role="status" aria-busy="true" class="_loading_1bh3o_69">…</div> aka getByRole('status').filter({ hasText: 'Поиск площадок…' })
    2) <output aria-label="Вызовы"></output> aka getByRole('status', { name: 'Вызовы' })
    3) <output aria-label="Текущий маршрут">/</output> aka getByRole('status', { name: 'Текущий маршрут' })

Call log:
  - waiting for getByRole('status')

    at /workspace/[eval1]:45:68

## Browser attempt 3 — remaining checks only

Attempt 2: location/room SPA and context PASS. Loading probe failed because output elements have implicit status role. Narrow selector to explicit busy status. Prior 36 views, guest/interval prices, rooms, zero-room/empty, links passed; not repeated. Callback assertions wait observable state. Exact stdin:

```sh
node --input-type=module <<'NODE'

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const report='memory/verification/0063-K07a-results.md',root=resolve('apps/web/dist/storybook');
const manifest=JSON.parse(await readFile('.cache/plan0063/K0781215-batch-source-sha256.json','utf8'));
for(const [f,h] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(f)).digest('hex'),h,f);
const index=JSON.parse(await readFile(root+'/index.json','utf8'));
const entries=Object.values(index.entries).filter(e=>e.type==='story'&&['TakeRoom/Anthropic/SpaceCard','TakeRoom/LocationSearch'].includes(e.title));
assert.equal(entries.length,18);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const server=createServer(async(req,res)=>{
const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
if(!p.startsWith(root+'/')){res.writeHead(404).end();return;}
try{const b=await readFile(p);res.writeHead(200,{'content-type':mime[extname(p)]??'application/octet-stream'});res.end(b);}catch{res.writeHead(404).end();}
});
let browser;const errors=[],resources=[],external=[],api=[];let views=0;
try{
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();const page=await browser.newPage();page.setDefaultTimeout(10000);
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)resources.push(r.url());});
await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.pathname.startsWith('/api/')){api.push(u.pathname);return route.fulfill({status:200,contentType:'application/json',body:'{"items":[]}'});}if(u.origin!==origin&&!['data:','blob:'].includes(u.protocol)){external.push(u.href);return route.abort();}return route.continue();});
await page.route('**/api/v1/**',route=>{api.push(route.request().url());return route.fulfill({status:200,contentType:'application/json',body:'{"items":[]}'});});
async function visit(name,space=false){const e=entries.find(e=>e.title===(space?'TakeRoom/Anthropic/SpaceCard':'TakeRoom/LocationSearch')&&e.id.endsWith('--'+name));assert.ok(e,name);await page.goto(origin+'/iframe.html?id='+e.id+'&viewMode=story');if(space)await page.locator('article').waitFor();else if(name==='loading')await page.getByText('Поиск площадок…',{exact:true}).waitFor();else if(name==='error')await page.getByRole('button',{name:'Повторить поиск'}).waitFor();else await page.getByRole('region',{name:'Результаты поиска'}).waitFor();}
await page.setViewportSize({width:1440,height:1000});
await visit('loading');assert.equal(await page.locator('[role="status"][aria-busy="true"]').getAttribute('aria-busy'),'true');
await visit('loading',true);assert.equal(await page.locator('article').getAttribute('aria-busy'),'true');assert.equal(await page.locator('article a').count(),0);
await visit('error');assert.equal(await page.getByLabel('Вызовы').innerText(),'');await page.getByRole('button',{name:'Повторить поиск'}).click();await page.waitForFunction(()=>document.querySelector('[aria-label="Вызовы"]').textContent==='retry');assert.equal(await page.getByLabel('Вызовы').innerText(),'retry');
for(const [n,b,f] of [['pagination-first',true,false],['pagination-middle',false,false],['pagination-last',false,true]]){await visit(n);const prev=page.getByRole('button',{name:'Назад',exact:true}),next=page.getByRole('button',{name:'Далее',exact:true});assert.equal(await prev.isDisabled(),b);assert.equal(await next.isDisabled(),f);assert.equal(await page.getByLabel('Вызовы').innerText(),'');if(b||f){await(b?prev:next).evaluate(e=>e.click());assert.equal(await page.getByLabel('Вызовы').innerText(),'');}if(!b){await prev.click();await page.waitForFunction(v=>document.querySelector('[aria-label="Вызовы"]').textContent===v,n==='pagination-last'?'page:20':'page:0');assert.equal(await page.getByLabel('Вызовы').innerText(),n==='pagination-last'?'page:20':'page:0');}if(!f){await next.click();await page.waitForFunction(v=>document.querySelector('[aria-label="Вызовы"]').textContent.includes(v),n==='pagination-middle'?'page:40':'page:20');assert.ok((await page.getByLabel('Вызовы').innerText()).includes(n==='pagination-middle'?'page:40':'page:20'));}}
for(const [n,tag] of [['guest','A'],['error','BUTTON']]){await visit(n);await page.keyboard.press('Tab');assert.ok(await page.evaluate(tag=>{const e=document.activeElement,s=getComputedStyle(e);return e.tagName===tag&&s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0;},tag));}
await visit('compact-filters');await page.getByText('Оборудование и цена',{exact:true}).click();await page.getByRole('checkbox',{name:'Массажный стол'}).check();assert.ok(await page.getByRole('checkbox',{name:'Массажный стол'}).isChecked());await page.getByRole('button',{name:'Найти площадки',exact:true}).click();
await visit('interval');await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K07a-results.png',fullPage:true});
const visual=await page.locator('article').evaluate(e=>{const h=e.querySelector('h2'),a=e.querySelector('a'),r=a.getBoundingClientRect();return{heading:getComputedStyle(h).fontSize,weight:getComputedStyle(h).fontWeight,photoRatio:r.width/r.height,photoRadius:getComputedStyle(a).borderRadius};});
assert.equal(visual.heading,'20px');assert.equal(visual.photoRadius,'15px');assert.ok(Math.abs(visual.photoRatio-1.75)<.02);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.deepEqual(external,[]);
const output={status:'PASS',views,stories:entries.length,errors,resources,external,api,visual};console.log(JSON.stringify(output));await appendFile(report,'\nBrowser output: '+JSON.stringify(output)+'\n');
}catch(error){await appendFile(report,'\nBrowser FAIL: '+error.stack+'\n');throw error;}
finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}

NODE
```

Browser output: {"status":"PASS","views":0,"stories":18,"errors":[],"resources":[],"external":[],"api":[],"visual":{"heading":"20px","weight":"600","photoRatio":1.7500904813608396,"photoRadius":"15px"}}

## Final result

Done: production SpaceCard and LocationResults migration completed within K07a.

Changed: SpaceCard.tsx/.module.css/.stories.js; shared/ui/index.ts (one export); LocationResults.tsx/.module.css; LocationSearch.stories.js; this report; .cache/plan0063/K07a-results.png.

Verified:
- Coordinator shared attempt 1: types PASS; lint FAIL (two string/number concatenations here, two unrelated K12a errors). Only explicit String(...) corrections applied here.
- Coordinator shared attempt 2: make -C prog check PASS; web build and Storybook build PASS. Evidence: memory/verification/0063-K0781215-batch.md and .cache/plan0063/K0781215-batch-{check-2,web,storybook}.log.
- Browser attempt 1: 18 stories x desktop1440x1000/narrow390x844 = 36 views passed overflow/no nested anchors; guest fixtures containing prices stayed price-free; interval total/reference/rooms/holding/context checks passed. Immediate room SPA readout assertion raced React; history retained.
- Browser attempt 2: room and location SPA transition checks passed using observable readout wait; no-price, general room URL, zero-room and empty states passed. Generic role=status locator was ambiguous because output elements also have that implicit role.
- Browser attempt 3: only remaining loading/aria-busy, retry, pagination first/middle/last, disabled button clicks, keyboard link/button focus, CompactFilters equipment/submit, screenshot and visual geometry; PASS. 0 JS/resource/external errors and 0 API requests in this remaining run. Its views=0 explicitly means the earlier 36-view matrix was not repeated.
- Exact scripts and failed outputs retained above. All browser/server handles closed in finally. No live API forwarding; all /api/** and explicit **/api/v1/** intercepted.
- All 485 source files matched shared manifest before every browser run. Manifest digest: 6e5981ad12f343f5d21f3a62a32f0c2f0f425e35d7a35e46b682a361b8343d31.
- Screenshot reviewed: 15px placeholder radius, aspect ratio1.75, 20px/600 heading, 18px copy offset and distinct room rows correspond to selected proposal SpaceCard CSS. Runtime screenshot has no demonstration photo. Detailed metadata/room list necessarily increases card height compared with proposal.

Exact format/check commands (each via ssh taskstree-local, remote cd -- /home/vladimir/Documents/TakeRoom):
- make -C prog sh with stdin: pnpm exec prettier --write apps/web/src/shared/ui/SpaceCard.tsx apps/web/src/shared/ui/SpaceCard.module.css apps/web/src/shared/ui/SpaceCard.stories.js apps/web/src/features/location-search/ui/LocationResults.tsx apps/web/src/features/location-search/ui/LocationResults.module.css apps/web/src/features/location-search/ui/LocationSearch.stories.js
- Later scoped format: pnpm exec prettier --write apps/web/src/features/location-search/ui/LocationResults.tsx
- git -C prog diff --check -- apps/web/src/shared/ui apps/web/src/features/location-search/ui/LocationResults.tsx apps/web/src/features/location-search/ui/LocationSearch.stories.js apps/web/src/features/location-search/ui/LocationResults.module.css memory/verification/0063-K07a-results.md

Memory: this report only; coordinator owns status/plan.
Noticed, not fixed: inherited form design stays legacy until K07b; screenshot is Storybook fixture UI, not live API or proof of server booking invariants. K07a does not close whole K07/Home composition or deferred B009. No full suite, backend build or live DB interactions.
Questions: none.

Final checks: scoped git diff --check PASS; make -C prog sh / inline Node untracked whitespace+final newline PASS (SpaceCard TSX/CSS/stories, LocationResults CSS, report); SHA256 of all 485 files in shared source manifest PASS after browser. Screenshot visually inspected through SSH stdout; no project files copied to agent runtime.
