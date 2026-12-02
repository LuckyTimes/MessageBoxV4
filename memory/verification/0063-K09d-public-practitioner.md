# K09d — public practitioner migration
Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. All project work via direct ssh taskstree-local, shell=/bin/sh login=false.
State: scoped implementation and browser acceptance PASS; final integrity 547/547 unchanged.

## Scope
Eight runtime/story files in K09d scope. Verification document and final PNG are the remaining two artifacts. No parent/status/graph changes.
Actual AppLayout uses div, so this route supplies one main. PublicAssociations hook unchanged: GET /v1/public/practitioners/:id then GET /v1/public/practitioners/:id/locations?limit=20&offset=N. Key=id resets local offset on route change.
Profile union narrowed by resource. Service minor formatting remains string-only: 9223372036854775807 → 92233720368547758,07 ₽. No Number conversion of money.
Weekly split intervals, end1440, timezone and replacement exceptions remain informational; no rental subtraction/client booking.
Reference publicMaster from prog/artifacts/design-round4-2026-11-04/anthropic/app.js: header, section rail, two-column content/contacts, service rows. No fictitious experience/reviews/media.
Common legacy content stories continue to render the migrated Content/Schedule.

## Source verification
- Read actual AGENTS/root/prog, current status/project, relevant rules, ADR0057, plan0063/K09d and lessons 2026-11-05.
- make -C prog sh with pnpm exec prettier --write, exact eight scoped source files: PASS.
- git -C prog diff --check -- apps/web/src/features/public-associations apps/web/src/pages/public-practitioner: PASS.
- Shared UI/API SHA before/after identical:
  - PublicAssociationPage.tsx fac01c3047e91dc4f791db165c12b9db7b14283aa709fc03ff3886bd82323660
  - PublicPageContent.tsx c336f22340669d38b7baa15794e7996c86ec5dd844b41a8bd0f5cd9b81d328bd
  - PublicAssociationLinks.tsx 7988bf7810039fbd8bf2f70f8fb443aba24752fd584ac4b935c34fb9ac111543
  - PublicPageContent.module.css de005afadd012439b23a1c46e91cfc60e41763e4a9b7612fd92d8f906b2b04b6
  - use-public-associations.ts 576d4e77bd96eff25eed50a0be8b10e532df463f68555883989070e693644c41
  - api/public-associations.ts 031d3558f67cdd12fbe1ed1c90d4024ecd6bdd903ee69189a8eeeb7c6499cdb0
  - contracts/public-pages.ts eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f

## Source-stage status (historical)
Shared check/web/Storybook and browser matrix pending coordinator gate; no acceptance claims yet.
No real API writes, dependency/config/contract/DB changes, new tests or commits.


## Exact inline browser script (run 1)
Executed with ssh taskstree-local; make -C prog sh; node --input-type=module. No script file; API fail-closed before navigation.
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {PublicPageResponse,PublicAssociationListResponse,AccountResponse,LocationSearchResponse} from './packages/contracts/dist/index.js';
const results=[],errors=[],network=[],requests=[];
const check=async(name,fn)=>{try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:String(e)});}};
const id='00000000-0000-4000-8000-000000000101',id2='00000000-0000-4000-8000-000000000102';
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const contacts={phone:'+7 999 123-45-67',contactEmail:'anna@example.test',telegram:'@anna',website:'https://example.test',whatsapp:null};
const profile=PublicPageResponse.parse({resource:'practitioners',id,name:'Анна Смирнова',description:'Массаж и бережный уход.',education:'Медицинский колледж',city,contacts,activities:[{id:'00000000-0000-4000-8000-000000000201',name:'Массажист'}],services:[{serviceId:'00000000-0000-4000-8000-000000000301',name:'Массаж лица',price:{minor:'12513',currency:'RUB'},durationMinutes:25}],schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:1200,endMinute:1440}]}],exceptions:[{date:'2026-12-10',intervals:[]}]}});
const optional=PublicPageResponse.parse({...profile,education:null,description:null,contacts:{phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null},activities:[],services:[],schedule:{weekly:[],exceptions:[]}});
const nullable=PublicPageResponse.parse({...profile,services:[{...profile.services[0],price:null,durationMinutes:null}]});
const large=PublicPageResponse.parse({...profile,services:[{...profile.services[0],price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:50}]});
const long=PublicPageResponse.parse({...profile,name:'ОченьДлинноеИмяМастера'.repeat(7),contacts:{...contacts,telegram:'@'+'longcontact'.repeat(24)},services:[{...profile.services[0],name:'ДлинноеНазваниеУслуги'.repeat(12)}]});
const items=Array.from({length:23},(_,i)=>({id:'00000000-0000-4000-8000-'+String(400+i).padStart(12,'0'),name:'Пространство '+(i+1)}));
const linked=PublicPageResponse.parse({resource:'locations',id:items[0].id,name:items[0].name,description:null,holdingId:id2,contacts,city,address:'Садовая, 1',point:{latitude:55,longitude:37},mapUrl:null});
PublicAssociationListResponse.parse({items,total:23});LocationSearchResponse.parse({items:[],total:0});
const actors=Object.fromEntries(['owner','practitioner','admin'].map(type=>[type,AccountResponse.parse({id:id2,type,email:type+'@example.test',status:'active'})]));
let state={page:profile,links:items,role:null,mode:'success'},release;
let web,browser,sb,ctx,p;
const rw=createRequire(resolve('apps/web/package.json'));const {preview}=await import(rw.resolve('vite'));
const sbRoot=resolve('apps/web/dist/storybook');
try{
web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});const base='http://127.0.0.1:'+web.httpServer.address().port;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
sb=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;const file=resolve(sbRoot,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(sbRoot+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>sb.listen(0,'127.0.0.1',r));const sbBase='http://127.0.0.1:'+sb.address().port;
browser=await chromium.launch();ctx=await browser.newContext({viewport:{width:1440,height:1000}});
await ctx.route('**/api/v1/**',async route=>{const req=route.request(),u=new URL(req.url());requests.push(req.method()+' '+u.pathname+u.search);try{assert.equal(req.method(),'GET');const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
if(u.pathname==='/api/v1/auth/sessions/current')return state.role?send(actors[state.role]):send({},401);
if(u.pathname==='/api/v1/public/locations')return send({items:[],total:0});
if(u.pathname==='/api/v1/public/locations/'+items[0].id)return send(linked);
if(u.pathname==='/api/v1/public/locations/'+items[0].id+'/practitioners')return send({items:[],total:0});
if(u.pathname.startsWith('/api/v1/public/practitioners/')){
if(state.mode==='pending')await new Promise(r=>{release=r;});
if(state.mode==='error')return send({},503);if(state.mode==='404')return send({},404);
if(u.pathname.endsWith('/locations')){const offset=Number(u.searchParams.get('offset'));return send(PublicAssociationListResponse.parse({items:state.links.slice(offset,offset+20),total:state.links.length}));}
if(state.mode==='malformed')return send({resource:'practitioners'});if(state.mode==='other')return send(linked);
return send(u.pathname.endsWith(id2)?{...state.page,id:id2,name:'Другой мастер'}:state.page);
}throw Error('Unexpected API '+u.pathname);
}catch(e){network.push(String(e));await route.abort();}});
p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))network.push('resource '+r.status()+' '+r.url());});
const open=async(page=profile,mode='success')=>{state={...state,page,mode};await p.goto(base+'/public/practitioners/'+id);};
const loaded=async(name=state.page.name)=>p.getByRole('heading',{level:1,name,exact:true}).waitFor();
await check('desktop terms/hours/single main/screenshot',async()=>{await open();await loaded();assert.equal(await p.locator('main').count(),1);const text=await p.locator('main').innerText();for(const x of ['125,13 ₽','25 минут','09:00–12:00, 14:00–18:00','00:00 следующего дня','Europe/Moscow','Исключение полностью заменяет','2026-12-10','Закрыто','Часы не подтверждают'])assert.ok(text.includes(x),x);assert.ok(!/Отзывы|Портфолио|лет опыта|Забронировать/.test(text));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await p.screenshot({path:'.cache/plan0063/K09d-public-practitioner.png',fullPage:true});});
await check('safe contacts and clipboard success/failure',async()=>{assert.equal(await p.getByRole('link',{name:'anna@example.test',exact:true}).getAttribute('href'),'mailto:anna@example.test');assert.equal(await p.getByRole('link',{name:'https://example.test',exact:true}).getAttribute('rel'),'noopener noreferrer');assert.equal(await p.getByRole('link',{name:'@anna',exact:true}).count(),0);
await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{globalThis.copied=value;}}}));await p.getByRole('button',{name:'Скопировать: Telegram',exact:true}).click();await p.getByText('Скопировано',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>globalThis.copied),'@anna');
await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied');}}}));await p.getByRole('button',{name:'Скопировать: Сайт',exact:true}).click();await p.getByText('Не удалось скопировать. Выделите значение и скопируйте вручную.',{exact:true}).waitFor();});
await check('pagination20→0/boundaries and route key reset',async()=>{assert.equal(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Пространство 21 →',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);await p.getByRole('button',{name:'Назад',exact:true}).click();await p.getByRole('link',{name:'Пространство 1 →',exact:true}).waitFor();await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Пространство 21 →',exact:true}).waitFor();await p.evaluate(target=>{history.pushState({},'',target);dispatchEvent(new PopStateEvent('popstate'));},'/public/practitioners/'+id2);await loaded('Другой мастер');await p.getByRole('link',{name:'Пространство 1 →',exact:true}).waitFor();assert.ok(requests.some(r=>r.includes(id2+'/locations?limit=20&offset=0')));assert.equal(await p.getByRole('link',{name:'Пространство 21 →',exact:true}).count(),0);});
await check('keyboard focus/rail/location navigation',async()=>{await open();await loaded();const rail=p.getByRole('navigation',{name:'Разделы профиля'}).getByRole('link',{name:'Услуги',exact:true});await rail.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.equal(await rail.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');await rail.press('Enter');assert.ok(p.url().endsWith('#practitioner-services'));const link=p.getByRole('link',{name:'Пространство 1 →',exact:true});await link.focus();await link.press('Enter');await p.waitForURL('**/public/locations/'+items[0].id);await p.getByRole('heading',{name:'Пространство 1',level:1,exact:true}).waitFor();});
await check('guest associations guard',async()=>{await open();await loaded();await p.getByRole('link',{name:'Управлять заявками и связями'}).click();await p.waitForURL('**/login?**');assert.equal(new URL(p.url()).searchParams.get('returnTo'),'/associations');});
await check('owner/practitioner/admin public prices',async()=>{for(const role of ['owner','practitioner','admin']){state.role=role;await open();await loaded();await p.getByText('125,13 ₽',{exact:true}).waitFor();}state.role=null;});
await check('empty optional profile',async()=>{state.links=[];await open(optional);await loaded();for(const x of ['Деятельности не выбраны','Услуги пока не выбраны','Расписание не указано','Нет исключений','Публичных связей пока нет'])await p.getByRole('heading',{name:x,exact:true}).waitFor();for(const x of ['Образование','Контакты'])assert.equal(await p.getByRole('heading',{name:x,exact:true}).count(),0);assert.equal(await p.getByRole('link',{name:'Связаться',exact:true}).count(),0);});
await check('null and exact large price/50 minutes',async()=>{await open(nullable);await loaded();await p.getByText('Цена не указана',{exact:true}).waitFor();await p.getByText('Длительность не указана',{exact:true}).waitFor();await open(large);await loaded();await p.getByText('92233720368547758,07 ₽',{exact:true}).waitFor();await p.getByText('50 минут',{exact:true}).waitFor();});
await check('390x844 populated/long overflow',async()=>{await p.setViewportSize({width:390,height:844});state.links=items;for(const data of [profile,long]){await open(data);await loaded();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}});
await check('pending→success',async()=>{await open(profile,'pending');await p.getByRole('status',{name:'Загрузка профиля мастера'}).waitFor();state.mode='success';release();await loaded();});
await check('503→keyboard retry→success',async()=>{await open(profile,'error');await p.getByRole('heading',{name:'Не удалось загрузить страницу'}).waitFor();state.mode='success';const retry=p.getByRole('button',{name:'Повторить'});await retry.focus();await retry.press('Enter');await loaded();});
await check('404/malformed/other resource no stale profile',async()=>{for(const mode of ['404','malformed','other']){await open(profile,mode);await p.getByRole('heading',{name:mode==='malformed'?'Не удалось загрузить страницу':'Страница недоступна'}).waitFor();assert.equal(await p.getByRole('heading',{name:profile.name,exact:true}).count(),0);assert.equal(await p.getByRole('link',{name:'Пространство 1 →',exact:true}).count(),0);}});
const index=JSON.parse(await readFile(resolve(sbRoot,'index.json'),'utf8'));const entries=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Anthropic/PublicPractitioner');const ids=entries.filter(e=>e.type==='story').map(e=>e.id);results.push({name:'actual story IDs',status:'INFO',ids,docs:entries.filter(e=>e.type==='docs').map(e=>e.id)});
await check('11 new stories desktop/mobile overflow',async()=>{for(const story of ids)for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});await p.goto(sbBase+'/iframe.html?id='+story+'&viewMode=story');const root=p.locator('#storybook-root');if(story.endsWith('--pending'))await root.getByRole('status',{name:'Загрузка профиля мастера'}).waitFor();else if(story.endsWith('--server-error'))await root.getByRole('heading',{name:'Не удалось загрузить страницу'}).waitFor();else if(story.endsWith('--not-found'))await root.getByRole('heading',{name:'Страница недоступна'}).waitFor();else await root.getByRole('heading',{level:1}).waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,story+width);}});
await check('legacy consumer complete/large minor smoke',async()=>{for(const suffix of ['complete','exact-large-price']){await p.goto(sbBase+'/iframe.html?id=takeroom-publicpractitioner--'+suffix+'&viewMode=story');await p.locator('#storybook-root').getByRole('heading',{name:'Анна Мастер',exact:true}).waitFor();await p.getByText(suffix==='complete'?'125,13 ₽':'92233720368547758,07 ₽',{exact:true}).waitFor();}});
await check('same-frame story switching/Controls/fetch cleanup/Docs',async()=>{await p.goto(sbBase+'/iframe.html?id=takeroom-anthropic-publicpractitioner--populated&viewMode=story');await p.getByRole('heading',{name:'Анна Смирнова',level:1}).waitFor();
const select=async(storyId)=>p.evaluate(storyId=>globalThis.__STORYBOOK_ADDONS_CHANNEL__.emit('setCurrentStory',{storyId,viewMode:'story'}),storyId);
await select('takeroom-anthropic-publicpractitioner--pending');await p.getByRole('status',{name:'Загрузка профиля мастера'}).waitFor();await select('takeroom-anthropic-publicpractitioner--server-error');await p.getByRole('heading',{name:'Не удалось загрузить страницу'}).waitFor();await select('takeroom-anthropic-publicpractitioner--populated');await p.getByRole('heading',{name:'Анна Смирнова',level:1}).waitFor();
for(const state of ['error','success']){await p.evaluate(state=>globalThis.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs',{storyId:'takeroom-anthropic-publicpractitioner--populated',updatedArgs:{state}}),state);await p.getByRole('heading',{name:state==='error'?'Не удалось загрузить страницу':'Анна Смирнова',level:1}).waitFor();}
await select('takeroom-publicpractitioner--complete');await p.getByRole('heading',{name:'Анна Мастер',level:1}).waitFor();assert.equal(await p.evaluate(()=>Function.prototype.toString.call(fetch).includes('[native code]')),true);assert.equal(entries.filter(e=>e.type==='docs').length,0);});
await check('no JS/resource/unexpected API errors/writes',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.ok(requests.every(r=>r.startsWith('GET ')));});
}finally{release?.();await ctx?.close();await browser?.close();if(web)await new Promise(r=>web.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));const out={results,errors,network,requests};console.log(JSON.stringify(out,null,2));const fence=String.fromCharCode(96).repeat(3);await appendFile('memory/verification/0063-K09d-public-practitioner.md','\n## Browser run 1\n\n'+fence+'json\n'+JSON.stringify(out,null,2)+'\n'+fence+'\n');}
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;

```

## Browser run 1

```json
{
  "results": [
    {
      "name": "desktop terms/hours/single main/screenshot",
      "status": "PASS"
    },
    {
      "name": "safe contacts and clipboard success/failure",
      "status": "PASS"
    },
    {
      "name": "pagination20→0/boundaries and route key reset",
      "status": "FAIL",
      "error": "TimeoutError: locator.waitFor: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByRole('link', { name: 'Пространство 21 →', exact: true }) to be visible\n"
    },
    {
      "name": "keyboard focus/rail/location navigation",
      "status": "FAIL",
      "error": "TimeoutError: locator.focus: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByRole('link', { name: 'Пространство 1 →', exact: true })\n"
    },
    {
      "name": "guest associations guard",
      "status": "FAIL",
      "error": "TimeoutError: page.waitForURL: Timeout 7000ms exceeded.\n=========================== logs ===========================\nwaiting for navigation to \"**/login?**\" until \"load\"\n  navigated to \"http://127.0.0.1:33999/login\"\n============================================================"
    },
    {
      "name": "owner/practitioner/admin public prices",
      "status": "PASS"
    },
    {
      "name": "empty optional profile",
      "status": "PASS"
    },
    {
      "name": "null and exact large price/50 minutes",
      "status": "PASS"
    },
    {
      "name": "390x844 populated/long overflow",
      "status": "PASS"
    },
    {
      "name": "pending→success",
      "status": "PASS"
    },
    {
      "name": "503→keyboard retry→success",
      "status": "PASS"
    },
    {
      "name": "404/malformed/other resource no stale profile",
      "status": "PASS"
    },
    {
      "name": "actual story IDs",
      "status": "INFO",
      "ids": [
        "takeroom-anthropic-publicpractitioner--populated",
        "takeroom-anthropic-publicpractitioner--no-optional-content",
        "takeroom-anthropic-publicpractitioner--optional-terms",
        "takeroom-anthropic-publicpractitioner--exact-large-price",
        "takeroom-anthropic-publicpractitioner--informational-hours",
        "takeroom-anthropic-publicpractitioner--multiple-pages",
        "takeroom-anthropic-publicpractitioner--no-locations",
        "takeroom-anthropic-publicpractitioner--pending",
        "takeroom-anthropic-publicpractitioner--server-error",
        "takeroom-anthropic-publicpractitioner--not-found",
        "takeroom-anthropic-publicpractitioner--long-content"
      ],
      "docs": []
    },
    {
      "name": "11 new stories desktop/mobile overflow",
      "status": "PASS"
    },
    {
      "name": "legacy consumer complete/large minor smoke",
      "status": "PASS"
    },
    {
      "name": "same-frame story switching/Controls/fetch cleanup/Docs",
      "status": "PASS"
    },
    {
      "name": "no JS/resource/unexpected API errors/writes",
      "status": "PASS"
    }
  ],
  "errors": [],
  "network": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=20",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0"
  ]
}
```

## Exact targeted inline run 2
Initial failures: arrow is aria-hidden, safeReturnTo excludes associations. Product unchanged.

```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {PublicPageResponse,PublicAssociationListResponse,AccountResponse,LocationSearchResponse} from './packages/contracts/dist/index.js';
const results=[],errors=[],network=[],requests=[];
const check=async(name,fn)=>{try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:String(e)});}};
const id='00000000-0000-4000-8000-000000000101',id2='00000000-0000-4000-8000-000000000102';
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const contacts={phone:'+7 999 123-45-67',contactEmail:'anna@example.test',telegram:'@anna',website:'https://example.test',whatsapp:null};
const profile=PublicPageResponse.parse({resource:'practitioners',id,name:'Анна Смирнова',description:'Массаж и бережный уход.',education:'Медицинский колледж',city,contacts,activities:[{id:'00000000-0000-4000-8000-000000000201',name:'Массажист'}],services:[{serviceId:'00000000-0000-4000-8000-000000000301',name:'Массаж лица',price:{minor:'12513',currency:'RUB'},durationMinutes:25}],schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:1200,endMinute:1440}]}],exceptions:[{date:'2026-12-10',intervals:[]}]}});
const optional=PublicPageResponse.parse({...profile,education:null,description:null,contacts:{phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null},activities:[],services:[],schedule:{weekly:[],exceptions:[]}});
const nullable=PublicPageResponse.parse({...profile,services:[{...profile.services[0],price:null,durationMinutes:null}]});
const large=PublicPageResponse.parse({...profile,services:[{...profile.services[0],price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:50}]});
const long=PublicPageResponse.parse({...profile,name:'ОченьДлинноеИмяМастера'.repeat(7),contacts:{...contacts,telegram:'@'+'longcontact'.repeat(24)},services:[{...profile.services[0],name:'ДлинноеНазваниеУслуги'.repeat(12)}]});
const items=Array.from({length:23},(_,i)=>({id:'00000000-0000-4000-8000-'+String(400+i).padStart(12,'0'),name:'Пространство '+(i+1)}));
const linked=PublicPageResponse.parse({resource:'locations',id:items[0].id,name:items[0].name,description:null,holdingId:id2,contacts,city,address:'Садовая, 1',point:{latitude:55,longitude:37},mapUrl:null});
PublicAssociationListResponse.parse({items,total:23});LocationSearchResponse.parse({items:[],total:0});
const actors=Object.fromEntries(['owner','practitioner','admin'].map(type=>[type,AccountResponse.parse({id:id2,type,email:type+'@example.test',status:'active'})]));
let state={page:profile,links:items,role:null,mode:'success'},release;
let web,browser,sb,ctx,p;
const rw=createRequire(resolve('apps/web/package.json'));const {preview}=await import(rw.resolve('vite'));
const sbRoot=resolve('apps/web/dist/storybook');
try{
web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});const base='http://127.0.0.1:'+web.httpServer.address().port;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
sb=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;const file=resolve(sbRoot,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(sbRoot+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>sb.listen(0,'127.0.0.1',r));const sbBase='http://127.0.0.1:'+sb.address().port;
browser=await chromium.launch();ctx=await browser.newContext({viewport:{width:1440,height:1000}});
await ctx.route('**/api/v1/**',async route=>{const req=route.request(),u=new URL(req.url());requests.push(req.method()+' '+u.pathname+u.search);try{assert.equal(req.method(),'GET');const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
if(u.pathname==='/api/v1/auth/sessions/current')return state.role?send(actors[state.role]):send({},401);
if(u.pathname==='/api/v1/public/locations')return send({items:[],total:0});
if(u.pathname==='/api/v1/public/locations/'+items[0].id)return send(linked);
if(u.pathname==='/api/v1/public/locations/'+items[0].id+'/practitioners')return send({items:[],total:0});
if(u.pathname.startsWith('/api/v1/public/practitioners/')){
if(state.mode==='pending')await new Promise(r=>{release=r;});
if(state.mode==='error')return send({},503);if(state.mode==='404')return send({},404);
if(u.pathname.endsWith('/locations')){const offset=Number(u.searchParams.get('offset'));return send(PublicAssociationListResponse.parse({items:state.links.slice(offset,offset+20),total:state.links.length}));}
if(state.mode==='malformed')return send({resource:'practitioners'});if(state.mode==='other')return send(linked);
return send(u.pathname.endsWith(id2)?{...state.page,id:id2,name:'Другой мастер'}:state.page);
}throw Error('Unexpected API '+u.pathname);
}catch(e){network.push(String(e));await route.abort();}});
p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))network.push('resource '+r.status()+' '+r.url());});
const open=async(page=profile,mode='success')=>{state={...state,page,mode};await p.goto(base+'/public/practitioners/'+id);};
const loaded=async(name=state.page.name)=>p.getByRole('heading',{level:1,name,exact:true}).waitFor();
await check('pagination20→0/boundaries and route key reset',async()=>{await open();await loaded();assert.equal(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Пространство 21',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);await p.getByRole('button',{name:'Назад',exact:true}).click();await p.getByRole('link',{name:'Пространство 1',exact:true}).waitFor();await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Пространство 21',exact:true}).waitFor();await p.evaluate(target=>{history.pushState({},'',target);dispatchEvent(new PopStateEvent('popstate'));},'/public/practitioners/'+id2);await loaded('Другой мастер');await p.getByRole('link',{name:'Пространство 1',exact:true}).waitFor();assert.ok(requests.some(r=>r.includes(id2+'/locations?limit=20&offset=0')));assert.equal(await p.getByRole('link',{name:'Пространство 21',exact:true}).count(),0);});
await check('keyboard focus/rail/location navigation',async()=>{await open();await loaded();const rail=p.getByRole('navigation',{name:'Разделы профиля'}).getByRole('link',{name:'Услуги',exact:true});await rail.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.equal(await rail.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');await rail.press('Enter');assert.ok(p.url().endsWith('#practitioner-services'));const link=p.getByRole('link',{name:'Пространство 1',exact:true});await link.focus();await link.press('Enter');await p.waitForURL('**/public/locations/'+items[0].id);await p.getByRole('heading',{name:'Пространство 1',level:1,exact:true}).waitFor();});
await check('guest associations guard',async()=>{await open();await loaded();await p.getByRole('link',{name:'Управлять заявками и связями'}).click();await p.waitForURL('**/login');assert.equal(new URL(p.url()).searchParams.get('returnTo'),null);});
await check('targeted zero errors/writes',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.ok(requests.every(r=>r.startsWith('GET ')));});
}finally{release?.();await ctx?.close();await browser?.close();if(web)await new Promise(r=>web.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));const out={results,errors,network,requests};console.log(JSON.stringify(out,null,2));const fence=String.fromCharCode(96).repeat(3);await appendFile('memory/verification/0063-K09d-public-practitioner.md','\n## Browser run 2 — targeted harness corrections\n\n'+fence+'json\n'+JSON.stringify(out,null,2)+'\n'+fence+'\n');}
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;

```

## Browser run 2 — targeted harness corrections

```json
{
  "results": [
    {
      "name": "pagination20→0/boundaries and route key reset",
      "status": "PASS"
    },
    {
      "name": "keyboard focus/rail/location navigation",
      "status": "PASS"
    },
    {
      "name": "guest associations guard",
      "status": "PASS"
    },
    {
      "name": "targeted zero errors/writes",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:\n+ actual - expected\n\n+ [\n+   'Error: Unexpected API /api/v1/public/locations/00000000-0000-4000-8000-000000000400/availability'\n+ ]\n- []\n"
    }
  ],
  "errors": [],
  "network": [
    "Error: Unexpected API /api/v1/public/locations/00000000-0000-4000-8000-000000000400/availability"
  ],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=20",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=20",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000102",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000102/locations?limit=20&offset=0",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/public/locations/00000000-0000-4000-8000-000000000400",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/locations?locationId=00000000-0000-4000-8000-000000000400&offset=0&limit=20",
    "GET /api/v1/public/locations/00000000-0000-4000-8000-000000000400/practitioners?limit=20&offset=0",
    "GET /api/v1/public/locations/00000000-0000-4000-8000-000000000400/availability?start=2026-11-04T21%3A00%3A00.000Z&end=2026-11-05T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0"
  ]
}
```

## Exact targeted inline run 3
Only keyboard destination and zero-error aggregate. Added actual public availability empty response, not practitioner schedule data.

```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {PublicPageResponse,PublicAssociationListResponse,AccountResponse,LocationSearchResponse,PublicAvailabilityResponse} from './packages/contracts/dist/index.js';
const results=[],errors=[],network=[],requests=[];
const check=async(name,fn)=>{try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',error:String(e)});}};
const id='00000000-0000-4000-8000-000000000101',id2='00000000-0000-4000-8000-000000000102';
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const contacts={phone:'+7 999 123-45-67',contactEmail:'anna@example.test',telegram:'@anna',website:'https://example.test',whatsapp:null};
const profile=PublicPageResponse.parse({resource:'practitioners',id,name:'Анна Смирнова',description:'Массаж и бережный уход.',education:'Медицинский колледж',city,contacts,activities:[{id:'00000000-0000-4000-8000-000000000201',name:'Массажист'}],services:[{serviceId:'00000000-0000-4000-8000-000000000301',name:'Массаж лица',price:{minor:'12513',currency:'RUB'},durationMinutes:25}],schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]},{weekday:2,intervals:[{startMinute:1200,endMinute:1440}]}],exceptions:[{date:'2026-12-10',intervals:[]}]}});
const optional=PublicPageResponse.parse({...profile,education:null,description:null,contacts:{phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null},activities:[],services:[],schedule:{weekly:[],exceptions:[]}});
const nullable=PublicPageResponse.parse({...profile,services:[{...profile.services[0],price:null,durationMinutes:null}]});
const large=PublicPageResponse.parse({...profile,services:[{...profile.services[0],price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:50}]});
const long=PublicPageResponse.parse({...profile,name:'ОченьДлинноеИмяМастера'.repeat(7),contacts:{...contacts,telegram:'@'+'longcontact'.repeat(24)},services:[{...profile.services[0],name:'ДлинноеНазваниеУслуги'.repeat(12)}]});
const items=Array.from({length:23},(_,i)=>({id:'00000000-0000-4000-8000-'+String(400+i).padStart(12,'0'),name:'Пространство '+(i+1)}));
const linked=PublicPageResponse.parse({resource:'locations',id:items[0].id,name:items[0].name,description:null,holdingId:id2,contacts,city,address:'Садовая, 1',point:{latitude:55,longitude:37},mapUrl:null});
PublicAssociationListResponse.parse({items,total:23});LocationSearchResponse.parse({items:[],total:0});
const actors=Object.fromEntries(['owner','practitioner','admin'].map(type=>[type,AccountResponse.parse({id:id2,type,email:type+'@example.test',status:'active'})]));
let state={page:profile,links:items,role:null,mode:'success'},release;
let web,browser,sb,ctx,p;
const rw=createRequire(resolve('apps/web/package.json'));const {preview}=await import(rw.resolve('vite'));
const sbRoot=resolve('apps/web/dist/storybook');
try{
web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});const base='http://127.0.0.1:'+web.httpServer.address().port;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
sb=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://local').pathname;const file=resolve(sbRoot,'.'+(path==='/'?'/index.html':path));assert.ok(file.startsWith(sbRoot+'/'));res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(await readFile(file));}catch{res.writeHead(404).end();}});
await new Promise(r=>sb.listen(0,'127.0.0.1',r));const sbBase='http://127.0.0.1:'+sb.address().port;
browser=await chromium.launch();ctx=await browser.newContext({viewport:{width:1440,height:1000}});
await ctx.route('**/api/v1/**',async route=>{const req=route.request(),u=new URL(req.url());requests.push(req.method()+' '+u.pathname+u.search);try{assert.equal(req.method(),'GET');const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
if(u.pathname==='/api/v1/auth/sessions/current')return state.role?send(actors[state.role]):send({},401);
if(u.pathname==='/api/v1/public/locations/'+items[0].id+'/availability')return send(PublicAvailabilityResponse.parse({resource:'locations',id:items[0].id,locationId:items[0].id,locationName:items[0].name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start:new Date(u.searchParams.get('start')).toISOString(),end:new Date(u.searchParams.get('end')).toISOString(),durationMinutes:60,context:'public',rooms:[],total:0,offset:0,limit:10}));
if(u.pathname==='/api/v1/public/locations')return send({items:[],total:0});
if(u.pathname==='/api/v1/public/locations/'+items[0].id)return send(linked);
if(u.pathname==='/api/v1/public/locations/'+items[0].id+'/practitioners')return send({items:[],total:0});
if(u.pathname.startsWith('/api/v1/public/practitioners/')){
if(state.mode==='pending')await new Promise(r=>{release=r;});
if(state.mode==='error')return send({},503);if(state.mode==='404')return send({},404);
if(u.pathname.endsWith('/locations')){const offset=Number(u.searchParams.get('offset'));return send(PublicAssociationListResponse.parse({items:state.links.slice(offset,offset+20),total:state.links.length}));}
if(state.mode==='malformed')return send({resource:'practitioners'});if(state.mode==='other')return send(linked);
return send(u.pathname.endsWith(id2)?{...state.page,id:id2,name:'Другой мастер'}:state.page);
}throw Error('Unexpected API '+u.pathname);
}catch(e){network.push(String(e));await route.abort();}});
p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))network.push('resource '+r.status()+' '+r.url());});
const open=async(page=profile,mode='success')=>{state={...state,page,mode};await p.goto(base+'/public/practitioners/'+id);};
const loaded=async(name=state.page.name)=>p.getByRole('heading',{level:1,name,exact:true}).waitFor();
await check('keyboard focus/rail/location navigation',async()=>{await open();await loaded();const rail=p.getByRole('navigation',{name:'Разделы профиля'}).getByRole('link',{name:'Услуги',exact:true});await rail.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.equal(await rail.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');await rail.press('Enter');assert.ok(p.url().endsWith('#practitioner-services'));const link=p.getByRole('link',{name:'Пространство 1',exact:true});await link.focus();await link.press('Enter');await p.waitForURL('**/public/locations/'+items[0].id);await p.getByRole('heading',{name:'Пространство 1',level:1,exact:true}).waitFor();});
await check('targeted zero errors/writes',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(network,[]);assert.ok(requests.every(r=>r.startsWith('GET ')));});
}finally{release?.();await ctx?.close();await browser?.close();if(web)await new Promise(r=>web.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));const out={results,errors,network,requests};console.log(JSON.stringify(out,null,2));const fence=String.fromCharCode(96).repeat(3);await appendFile('memory/verification/0063-K09d-public-practitioner.md','\n## Browser run 3 — destination availability fixture\n\n'+fence+'json\n'+JSON.stringify(out,null,2)+'\n'+fence+'\n');}
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;

```

## Browser run 3 — destination availability fixture

```json
{
  "results": [
    {
      "name": "keyboard focus/rail/location navigation",
      "status": "PASS"
    },
    {
      "name": "targeted zero errors/writes",
      "status": "PASS"
    }
  ],
  "errors": [],
  "network": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0",
    "GET /api/v1/public/locations/00000000-0000-4000-8000-000000000400",
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/locations?locationId=00000000-0000-4000-8000-000000000400&offset=0&limit=20",
    "GET /api/v1/public/locations/00000000-0000-4000-8000-000000000400/practitioners?limit=20&offset=0",
    "GET /api/v1/public/locations/00000000-0000-4000-8000-000000000400/availability?start=2026-11-04T21%3A00%3A00.000Z&end=2026-11-05T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"
  ]
}
```

## Final outcome
Done: K09d public profile migration and scoped acceptance.
Shared coordinator gate: make -C prog check (B07 check2), pnpm --filter @app/web run build and storybook:build through make sh PASS. Check1 had two story lint errors, corrected without suppression; history retained in B07-check.log.
Browser run1 passed all main content/states/roles/mobile, 22 new Storybook views, two legacy consumers, same-frame story switching, Controls updates, original native fetch restoration, JS/resource/API-write checks.
Run1 had three harness assertion errors: aria-hidden arrow mistakenly included in accessible name; guest redirect incorrectly assumed returnTo for /associations. Run2 corrected only affected checks: all three PASS. It caught one missing destination /availability fixture and aborted it fail-closed. Run3 corrected that fixture using PublicAvailabilityResponse and reran only keyboard destination plus zero-error aggregate: PASS.
No product failures; all required UI groups covered by runs1–3. No fourth run. Earlier failures are retained above.
Storybook index has 11 story IDs listed above, no Docs entry and no configured Docs addon; simultaneous Docs rendering is not a supported current surface and was not claimed tested. Switching pending/error/populated and Controls state transitions in the same iframe passed; fetch returned to native after unmount into the legacy story.
Screenshot: .cache/plan0063/K09d-public-practitioner.png; viewed from local through SSH image transport, no VM file copy. Header, rail, contact sidebar, service rows, schedule and approved-location cards visually reviewed.
Limitations: fully mocked browser UI acceptance, not backend lifecycle/security/DB E2E. No real API mutations, rentals, B009 media, dependencies/config/API changes or commits. Shared parent/status/graph owned by coordinator.


## Final source integrity
B07 source manifest 547/547 unchanged, digest 055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158. Untracked newline/trailing whitespace PASS.
