# K09a — Public holding verification

Status: DONE; B06 shared gate/build and mocked browser acceptance PASS.

## Host and scope

Independently verified via direct SSH: vladimir-CompName, /home/vladimir/Documents/TakeRoom.
All project reads/writes and formatting run on local through ssh taskstree-local with remote cd to that root; shell=/bin/sh, login=false.
Coordinator approved GO_SOURCE B06 after K07/K08 catalog acceptance. Shared final home/shell work is independent.

Changed: PublicHoldingPage.tsx, public-places/index.ts, new PublicHolding.tsx, PublicHoldingContent.tsx, PublicHolding.module.css, PublicHolding.stories.js, this report. Screenshot pending.

## Source review

- AppLayout supplies div#page-content; holding supplies one semantic main in loading/error/success.
- Existing usePublicPlace and readPlace unchanged: actorId in query key, retry:false, staleTime:0, gcTime:0, polling30000.
- Holding request followed by locations request with holdingId/offset/limit20; no extra room requests, no added fetch layer.
- Resource explicitly narrowed to holdings before content; unexpected resources show neutral error.
- Only response holding data/public contacts/location data shown; no rooms/prices/booking/media/favorites or fake addresses.
- key=id in route retained; useSession(30000), actorId retained, only obsolete canPrice/resource removed.
- ContactValue reused unchanged; safe links/copy feedback inherited.
- Pagination production primitive converts page to offset; total retained.
- Six stories use production PublicHoldingContent inside MemoryRouter; fixtures confined to stories.

## Commands so far

All commands use ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && …'.
- hostname && pwd: vladimir-CompName and expected project root.
- make -C prog sh with stdin pnpm exec prettier --write followed by the six scoped source paths: PASS.
- git -C prog diff --check -- apps/web/src/pages/public-holding/PublicHoldingPage.tsx apps/web/src/features/public-places: PASS.

## Preserved boundary SHA256

Captured before edits and re-read after source edits:

faddc2cdf90f191549282d7cfdc4ace55b31664ea9d492fdc0d73965c94ad2f2  apps/web/src/features/public-places/ui/PublicPlace.tsx
6ed105adfe22ab7b2aab7bfaeea7c41b014d9fb73fdc347f9b5246704db119e3  apps/web/src/features/public-places/ui/PublicPlaceDetails.tsx
51ea576d873ce69d71ecf2a4d80df0742793b1e3ffc08a4676e7d54d2a11e65b  apps/web/src/features/public-places/ui/PublicPlaceError.tsx
e0e7c08ebf87b060503873581ee996f2583daa23fbba48ca5d747f9634f0acf3  apps/web/src/features/public-places/ui/PublicPlace.module.css
7607a4ed94591c1713e18bddf2af7d082f2990b3f3fea4843014bfa745dab534  apps/web/src/features/public-places/model/use-public-place.ts
46250b5d9e38369e04288a439815e268e185d5ff37b843f96f18bd33ca54456a  apps/web/src/features/public-places/api/public-places.ts
1aae831c4840a36cb3a10678b252afbbf2e6e0db397a39a6a4e36fa730564e36  apps/web/src/shared/ui/ContactValue.tsx
7d2f92b3f3f2777535b28f1244d08dac37e6db2fec6520c1909f6fc127aeeec2  apps/web/src/shared/ui/ContactValue.module.css
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx

## Limits

Shared check/build/browser now PASS (final result below). No claim of server visibility/lifecycle/inheritance validation from mocked browser. No live API writes, new tests, deps/config/API/DB changes, commits or other milestones.

## Exact browser run1 script

Direct SSH remote make -C prog sh; stdin node --input-type=module:

```js
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K09a-public-holding.md', results=[],errors=[],requests=[],servers=[];
let browser;
const id='11111111-1111-4111-8111-111111111111',other='11111111-1111-4111-8111-111111111112',loc='22222222-2222-4222-8222-222222222222',room='33333333-3333-4333-8333-333333333333';
const contacts={phone:'+7 999 123-45-67',contactEmail:'hello@example.test',website:'https://example.test/holding',telegram:'@balance',whatsapp:'javascript:alert(1)'};
const holding=C.PublicPageResponse.parse({resource:'holdings',id,name:'Холдинг Баланс',description:'Первая строка\nВторая строка',contacts});
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const item={id:loc,holdingId:id,name:'Садовая локация',description:'Тихая локация',city,address:'Садовая улица, 1',contacts,mapUrl:null,rooms:[{id:room,name:'Комната не должна появиться',description:null,equipment:[],availability:'not_checked',rentalPrice:{totalMinor:'100000',hourlyReferenceMinor:'100000',currency:'RUB',durationMinutes:60}}],interval:null};
const list=C.LocationSearchResponse.parse({items:[item],total:1});
const location=C.PublicPageResponse.parse({resource:'locations',id:loc,holdingId:id,name:item.name,description:item.description,city,address:item.address,point:{longitude:37.6,latitude:55.7},contacts,mapUrl:null});
const roomPage=C.PublicPageResponse.parse({resource:'rooms',id:room,locationId:loc,name:'Комната для smoke',description:null,equipment:[],schedule:{weekly:[],exceptions:[]}});
const account=C.AccountResponse.parse({id:other,type:'practitioner',email:'private@example.test',status:'active'});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'})}catch(e){results.push({name,status:'FAIL',error:String(e.stack)})}}
async function setup(base,{role='guest',mode='normal',width=1440}={}){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}}),state={mode,status:200},p=await context.newPage();p.setDefaultTimeout(7000);
 p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
 await context.addInitScript(()=>{window.copyFail=false;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(text)=>{if(window.copyFail)throw Error('denied');window.copied=text}}})});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==base){errors.push('external '+u.href);await route.abort();return}
  if(!u.pathname.startsWith('/api/')){await route.continue();return}
  requests.push({method:route.request().method(),path:u.pathname,query:u.search});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(route.request().method()!=='GET'){errors.push('mutation '+u.href);await route.abort();return}
  if(u.pathname==='/api/v1/auth/sessions/current'){await json(role==='guest'?{message:'Unauthorized'}:account,role==='guest'?401:200);return}
  if(u.pathname.startsWith('/api/v1/public/holdings/')){
   if(state.mode==='delay')await new Promise(r=>setTimeout(r,900));
   if(state.status!==200){await json({message:'unavailable'},state.status);return}
   let value={...holding,id:u.pathname.endsWith(other)?other:id};if(value.id===other)value.name='Другой холдинг';
   if(state.mode==='null')value={...value,description:null,contacts:{phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null}};
   if(state.mode==='long')value={...value,name:'Длинное имя холдинга '.repeat(18),description:'Описание\n'.repeat(20),contacts:{...contacts,telegram:'@'+'long'.repeat(150)}};
   await json(C.PublicPageResponse.parse(value));return;
  }
  if(u.pathname==='/api/v1/public/locations'){
   assert.equal(u.searchParams.get('limit'),'20');
   const offset=Number(u.searchParams.get('offset'));let value=list;
   if(state.mode==='empty')value={items:[],total:0};
   if(state.mode==='pages')value={items:[{...item,name:offset===20?'Вторая страница локаций':item.name}],total:21};
   if(state.mode==='long')value={items:[{...item,name:'Локация '.repeat(40),address:'Длинный адрес '.repeat(60)}],total:1};
   await json(C.LocationSearchResponse.parse(value));return;
  }
  if(u.pathname.endsWith('/availability')){
   const resource=u.pathname.includes('/rooms/')?'rooms':'locations';
   await json(C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?room:loc,locationId:loc,locationName:item.name,timezone:city.timezone,serverNow:new Date().toISOString(),start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:'public',rooms:[],total:0,offset:0,limit:10}));return;
  }
  if(u.pathname==='/api/v1/public/locations/'+loc+'/practitioners'){await json(links);return}
  if(u.pathname==='/api/v1/public/locations/'+loc){await json(location);return}
  if(u.pathname==='/api/v1/public/rooms/'+room){await json(roomPage);return}
  errors.push('unexpected '+u.href);await route.abort();
 });return {p,context,state};
}
async function mainReady(p,name=holding.name){await p.getByRole('heading',{level:1,name,exact:true}).waitFor();assert.equal(await p.locator('main').count(),1)}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{
 const base=await serve('apps/web/dist'),sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 for(const role of ['guest','practitioner'])await run(role+' contacts/hierarchy/single',async()=>{
  const {p,context}=await setup(base,{role});try{await p.goto(base+'/public/holdings/'+id);await mainReady(p);
   assert.equal(new URL(p.url()).pathname,'/public/holdings/'+id);
   assert.equal(await p.locator('main a[href="/public/locations/'+loc+'"]').count(),1);
   assert.equal(await p.locator('main').getByText('Комната не должна появиться').count(),0);
   assert.equal(await p.locator('main').getByText(/₽|Забронировать|Арендовать/).count(),0);
   assert.equal(await p.locator('a[href="tel:'+contacts.phone+'"]').count(),1);
   assert.equal(await p.locator('a[href="mailto:'+contacts.contactEmail+'"]').count(),1);
   assert.match(await p.getByRole('link',{name:contacts.website,exact:true}).getAttribute('rel'),/noopener/);
   assert.equal(await p.locator('a[href^="javascript:"]').count(),0);assert.equal(await p.getByText(contacts.whatsapp,{exact:true}).count(),1);
   await p.getByRole('button',{name:'Скопировать: Телефон',exact:true}).click();await p.getByText('Скопировано',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>window.copied),contacts.phone);
   await p.evaluate(()=>window.copyFail=true);await p.getByRole('button',{name:'Скопировать: Электронная почта',exact:true}).click();await p.getByText('Не удалось скопировать. Выделите значение и скопируйте вручную.',{exact:true}).waitFor();
   assert.equal(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);assert.equal(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);await noOverflow(p);
   if(role==='guest'){await mkdir('.cache/plan0063',{recursive:true});await p.screenshot({path:'.cache/plan0063/K09a-public-holding.png',fullPage:true})}
  }finally{await context.close()}
 });
 await run('pagination and SPA reset and keyboard',async()=>{
  const {p,context}=await setup(base,{mode:'pages'});try{await p.goto(base+'/public/holdings/'+id);await mainReady(p);
   await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Вторая страница локаций',exact:true}).waitFor();
   assert.equal(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);assert(requests.some(r=>r.query.includes('holdingId='+id)&&r.query.includes('offset=20')&&r.query.includes('limit=20')));
   await p.getByRole('button',{name:'Назад',exact:true}).click();await p.getByRole('link',{name:item.name,exact:true}).waitFor();
   await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Вторая страница локаций',exact:true}).waitFor();
   await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},'/public/holdings/'+other);await mainReady(p,'Другой холдинг');
   assert.equal(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);assert(requests.some(r=>r.query.includes('holdingId='+other)&&r.query.includes('offset=0')));
   assert.equal(await p.getByRole('heading',{level:1,name:holding.name,exact:true}).count(),0);
   await p.locator('main nav').first().getByRole('link').focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.notEqual(await p.locator('main nav').first().getByRole('link').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
   await p.getByRole('link',{name:item.name,exact:true}).focus();await p.keyboard.press('Enter');await p.waitForURL('**/public/locations/'+loc);await mainReady(p,item.name);
  }finally{await context.close()}
 });
 for(const mode of ['empty','null','long'])await run(mode+' narrow390',async()=>{const {p,context}=await setup(base,{mode,width:390});try{await p.goto(base+'/public/holdings/'+id);await p.locator('main h1').waitFor();await noOverflow(p);
  if(mode==='empty')await p.getByText('Пока нет опубликованных локаций',{exact:true}).waitFor();
  if(mode==='null'){await p.getByText('Контакты не указаны',{exact:true}).waitFor();assert.equal(await p.locator('main dl').count(),0)}
  if(mode==='long')assert((await p.locator('main h1').textContent()).length>200);
 }finally{await context.close()}});
 await run('loading,500 retry,visible→404 polling',async()=>{const {p,context,state}=await setup(base,{mode:'delay'});try{
  await p.goto(base+'/public/holdings/'+id);await p.getByRole('main',{name:'Загрузка страницы холдинга'}).waitFor();await mainReady(p);
  state.mode='normal';state.status=500;await p.reload();await p.getByRole('heading',{name:'Не удалось загрузить страницу',exact:true}).waitFor();state.status=200;
  await p.getByRole('button',{name:'Повторить',exact:true}).click();await mainReady(p);state.status=404;await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor({timeout:35000});
  assert.equal(await p.getByText(contacts.phone,{exact:true}).count(),0);assert.equal(await p.getByRole('link',{name:item.name,exact:true}).count(),0);assert.equal(await p.getByText(holding.name,{exact:true}).count(),0);
 }finally{await context.close()}});
 await run('practitioner404',async()=>{const {p,context,state}=await setup(base,{role:'practitioner'});try{state.status=404;await p.goto(base+'/public/holdings/'+id);await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.getByText(holding.name,{exact:true}).count(),0)}finally{await context.close()}});
 await run('legacy location/room',async()=>{const {p,context}=await setup(base);try{for(const [path,name] of [['locations/'+loc,item.name],['rooms/'+room,roomPage.name]]){await p.goto(base+'/public/'+path);await mainReady(p,name)}}finally{await context.close()}});
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const stories=Object.values(index.entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/PublicHolding'||e.title==='TakeRoom/PublicPlace'&&e.name==='Location'));assert.equal(stories.length,7);
 for(const entry of stories)for(const width of [1440,390])await run('Storybook '+entry.name+' '+width,async()=>{const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});try{
  const p=await context.newPage();p.on('pageerror',e=>errors.push(String(e)));await context.route('**/*',async r=>{if(new URL(r.request().url()).origin!==sb){errors.push('storybook external '+r.request().url());await r.abort()}else if(new URL(r.request().url()).pathname.startsWith('/api/')){errors.push('storybook API');await r.abort()}else await r.continue()});
  await p.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');await p.locator('#storybook-root h1').waitFor();await noOverflow(p);
  if(entry.name==='Multiple Pages'){await p.locator('#storybook-root').getByRole('button',{name:'Далее',exact:true}).click();await p.locator('#storybook-root').getByText('2 из 2',{exact:true}).waitFor()}
 }finally{await context.close()}});
 assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(results.filter(r=>r.status==='FAIL').length,0,JSON.stringify(results.filter(r=>r.status==='FAIL')));
}catch(e){errors.push(String(e.stack));process.exitCode=1}
finally{await appendFile(report,'\n## Browser run1 results\n\n'+JSON.stringify({results,errors,requests},null,2)+'\n');console.log(JSON.stringify({results,errors},null,2));await browser?.close();for(const s of servers)await new Promise(r=>s.close(r))}

```

## Harness failure1

Run1 exited with unhandled route ZodError: long telegram601 characters violated contactText max200. This is a fixture failure, no product change. Final block did not execute; earlier case outcomes have no persisted evidence and are not claimed. Run2 repeats only cases without recorded outcomes, with contact181, all special fixture schemas parsed before navigation, route error catch and per-case persistence.

## Exact browser run2 script

```js
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K09a-public-holding.md', results=[],errors=[],requests=[],servers=[];
let browser;
const id='11111111-1111-4111-8111-111111111111',other='11111111-1111-4111-8111-111111111112',loc='22222222-2222-4222-8222-222222222222',room='33333333-3333-4333-8333-333333333333';
const contacts={phone:'+7 999 123-45-67',contactEmail:'hello@example.test',website:'https://example.test/holding',telegram:'@balance',whatsapp:'javascript:alert(1)'};
const holding=C.PublicPageResponse.parse({resource:'holdings',id,name:'Холдинг Баланс',description:'Первая строка\nВторая строка',contacts});
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const item={id:loc,holdingId:id,name:'Садовая локация',description:'Тихая локация',city,address:'Садовая улица, 1',contacts,mapUrl:null,rooms:[{id:room,name:'Комната не должна появиться',description:null,equipment:[],availability:'not_checked',rentalPrice:{totalMinor:'100000',hourlyReferenceMinor:'100000',currency:'RUB',durationMinutes:60}}],interval:null};
const list=C.LocationSearchResponse.parse({items:[item],total:1});
const location=C.PublicPageResponse.parse({resource:'locations',id:loc,holdingId:id,name:item.name,description:item.description,city,address:item.address,point:{longitude:37.6,latitude:55.7},contacts,mapUrl:null});
const roomPage=C.PublicPageResponse.parse({resource:'rooms',id:room,locationId:loc,name:'Комната для smoke',description:null,equipment:[],schedule:{weekly:[],exceptions:[]}});
const account=C.AccountResponse.parse({id:other,type:'practitioner',email:'private@example.test',status:'active'});
const links=C.PublicAssociationListResponse.parse({items:[],total:0});
async function serve(dir){const root=resolve(dir);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let body;try{body=await readFile(p)}catch{p=root+'/index.html';body=await readFile(p)}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'})[extname(p)]??'application/octet-stream');res.end(body)}catch{res.writeHead(500);res.end()}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port}
async function run(name,fn){try{await fn();results.push({name,status:'PASS'})}catch(e){results.push({name,status:'FAIL',error:String(e.stack)})}finally{await appendFile(report,'\n'+JSON.stringify(results.at(-1))+'\n')}}
async function setup(base,{role='guest',mode='normal',width=1440}={}){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}}),state={mode,status:200},p=await context.newPage();p.setDefaultTimeout(7000);
 p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url())});
 await context.addInitScript(()=>{window.copyFail=false;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(text)=>{if(window.copyFail)throw Error('denied');window.copied=text}}})});
 await context.route('**/*',async route=>{
  try{const u=new URL(route.request().url());if(u.origin!==base){errors.push('external '+u.href);await route.abort();return}
  if(!u.pathname.startsWith('/api/')){await route.continue();return}
  requests.push({method:route.request().method(),path:u.pathname,query:u.search});
  const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(route.request().method()!=='GET'){errors.push('mutation '+u.href);await route.abort();return}
  if(u.pathname==='/api/v1/auth/sessions/current'){await json(role==='guest'?{message:'Unauthorized'}:account,role==='guest'?401:200);return}
  if(u.pathname.startsWith('/api/v1/public/holdings/')){
   if(state.mode==='delay')await new Promise(r=>setTimeout(r,900));
   if(state.status!==200){await json({message:'unavailable'},state.status);return}
   let value={...holding,id:u.pathname.endsWith(other)?other:id};if(value.id===other)value.name='Другой холдинг';
   if(state.mode==='null')value={...value,description:null,contacts:{phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null}};
   if(state.mode==='long')value={...value,name:'Длинное имя холдинга '.repeat(18),description:'Описание\n'.repeat(20),contacts:{...contacts,telegram:'@'+'long'.repeat(45)}};
   await json(C.PublicPageResponse.parse(value));return;
  }
  if(u.pathname==='/api/v1/public/locations'){
   assert.equal(u.searchParams.get('limit'),'20');
   const offset=Number(u.searchParams.get('offset'));let value=list;
   if(state.mode==='empty')value={items:[],total:0};
   if(state.mode==='pages')value={items:[{...item,name:offset===20?'Вторая страница локаций':item.name}],total:21};
   if(state.mode==='long')value={items:[{...item,name:'Локация '.repeat(40),address:'Длинный адрес '.repeat(60)}],total:1};
   await json(C.LocationSearchResponse.parse(value));return;
  }
  if(u.pathname.endsWith('/availability')){
   const resource=u.pathname.includes('/rooms/')?'rooms':'locations';
   await json(C.PublicAvailabilityResponse.parse({resource,id:resource==='rooms'?room:loc,locationId:loc,locationName:item.name,timezone:city.timezone,serverNow:new Date().toISOString(),start:u.searchParams.get('start'),end:u.searchParams.get('end'),durationMinutes:Number(u.searchParams.get('durationMinutes')),context:'public',rooms:[],total:0,offset:0,limit:10}));return;
  }
  if(u.pathname==='/api/v1/public/locations/'+loc+'/practitioners'){await json(links);return}
  if(u.pathname==='/api/v1/public/locations/'+loc){await json(location);return}
  if(u.pathname==='/api/v1/public/rooms/'+room){await json(roomPage);return}
  errors.push('unexpected '+u.href);await route.abort();}catch(e){errors.push('route '+String(e));await route.abort()}
 });return {p,context,state};
}
async function mainReady(p,name=holding.name){await p.getByRole('heading',{level:1,name,exact:true}).waitFor();assert.equal(await p.locator('main').count(),1)}
async function noOverflow(p){assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)}
try{
 C.PublicPageResponse.parse({...holding,description:null,contacts:{phone:null,contactEmail:null,website:null,telegram:null,whatsapp:null}});
 C.PublicPageResponse.parse({...holding,name:'Длинное имя холдинга '.repeat(18),description:'Описание\n'.repeat(20),contacts:{...contacts,telegram:'@'+'long'.repeat(45)}});
 C.LocationSearchResponse.parse({items:[{...item,name:'Локация '.repeat(40),address:'Длинный адрес '.repeat(60)}],total:1});
 C.LocationSearchResponse.parse({items:[],total:0});
 C.LocationSearchResponse.parse({items:[{...item,name:'Вторая страница локаций'}],total:21});
 const base=await serve('apps/web/dist'),sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 for(const role of ['guest','practitioner'])await run(role+' contacts/hierarchy/single',async()=>{
  const {p,context}=await setup(base,{role});try{await p.goto(base+'/public/holdings/'+id);await mainReady(p);
   assert.equal(new URL(p.url()).pathname,'/public/holdings/'+id);
   assert.equal(await p.locator('main a[href="/public/locations/'+loc+'"]').count(),1);
   assert.equal(await p.locator('main').getByText('Комната не должна появиться').count(),0);
   assert.equal(await p.locator('main').getByText(/₽|Забронировать|Арендовать/).count(),0);
   assert.equal(await p.locator('a[href="tel:'+contacts.phone+'"]').count(),1);
   assert.equal(await p.locator('a[href="mailto:'+contacts.contactEmail+'"]').count(),1);
   assert.match(await p.getByRole('link',{name:contacts.website,exact:true}).getAttribute('rel'),/noopener/);
   assert.equal(await p.locator('a[href^="javascript:"]').count(),0);assert.equal(await p.getByText(contacts.whatsapp,{exact:true}).count(),1);
   await p.getByRole('button',{name:'Скопировать: Телефон',exact:true}).click();await p.getByText('Скопировано',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>window.copied),contacts.phone);
   await p.evaluate(()=>window.copyFail=true);await p.getByRole('button',{name:'Скопировать: Электронная почта',exact:true}).click();await p.getByText('Не удалось скопировать. Выделите значение и скопируйте вручную.',{exact:true}).waitFor();
   assert.equal(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);assert.equal(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);await noOverflow(p);
   if(role==='guest'){await mkdir('.cache/plan0063',{recursive:true});await p.screenshot({path:'.cache/plan0063/K09a-public-holding.png',fullPage:true})}
  }finally{await context.close()}
 });
 await run('pagination and SPA reset and keyboard',async()=>{
  const {p,context}=await setup(base,{mode:'pages'});try{await p.goto(base+'/public/holdings/'+id);await mainReady(p);
   await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Вторая страница локаций',exact:true}).waitFor();
   assert.equal(await p.getByRole('button',{name:'Далее',exact:true}).isDisabled(),true);assert(requests.some(r=>r.query.includes('holdingId='+id)&&r.query.includes('offset=20')&&r.query.includes('limit=20')));
   await p.getByRole('button',{name:'Назад',exact:true}).click();await p.getByRole('link',{name:item.name,exact:true}).waitFor();
   await p.getByRole('button',{name:'Далее',exact:true}).click();await p.getByRole('link',{name:'Вторая страница локаций',exact:true}).waitFor();
   await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'))},'/public/holdings/'+other);await mainReady(p,'Другой холдинг');
   assert.equal(await p.getByRole('button',{name:'Назад',exact:true}).isDisabled(),true);assert(requests.some(r=>r.query.includes('holdingId='+other)&&r.query.includes('offset=0')));
   assert.equal(await p.getByRole('heading',{level:1,name:holding.name,exact:true}).count(),0);
   await p.locator('main nav').first().getByRole('link').focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.notEqual(await p.locator('main nav').first().getByRole('link').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
   await p.getByRole('link',{name:item.name,exact:true}).focus();await p.keyboard.press('Enter');await p.waitForURL('**/public/locations/'+loc);await mainReady(p,item.name);
  }finally{await context.close()}
 });
 for(const mode of ['empty','null','long'])await run(mode+' narrow390',async()=>{const {p,context}=await setup(base,{mode,width:390});try{await p.goto(base+'/public/holdings/'+id);await p.locator('main h1').waitFor();await noOverflow(p);
  if(mode==='empty')await p.getByText('Пока нет опубликованных локаций',{exact:true}).waitFor();
  if(mode==='null'){await p.getByText('Контакты не указаны',{exact:true}).waitFor();assert.equal(await p.locator('main dl').count(),0)}
  if(mode==='long')assert((await p.locator('main h1').textContent()).length>200);
 }finally{await context.close()}});
 await run('loading,500 retry,visible→404 polling',async()=>{const {p,context,state}=await setup(base,{mode:'delay'});try{
  await p.goto(base+'/public/holdings/'+id);await p.getByRole('main',{name:'Загрузка страницы холдинга'}).waitFor();await mainReady(p);
  state.mode='normal';state.status=500;await p.reload();await p.getByRole('heading',{name:'Не удалось загрузить страницу',exact:true}).waitFor();state.status=200;
  await p.getByRole('button',{name:'Повторить',exact:true}).click();await mainReady(p);state.status=404;await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor({timeout:35000});
  assert.equal(await p.getByText(contacts.phone,{exact:true}).count(),0);assert.equal(await p.getByRole('link',{name:item.name,exact:true}).count(),0);assert.equal(await p.getByText(holding.name,{exact:true}).count(),0);
 }finally{await context.close()}});
 await run('practitioner404',async()=>{const {p,context,state}=await setup(base,{role:'practitioner'});try{state.status=404;await p.goto(base+'/public/holdings/'+id);await p.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();assert.equal(await p.getByText(holding.name,{exact:true}).count(),0)}finally{await context.close()}});
 await run('legacy location/room',async()=>{const {p,context}=await setup(base);try{for(const [path,name] of [['locations/'+loc,item.name],['rooms/'+room,roomPage.name]]){await p.goto(base+'/public/'+path);await mainReady(p,name)}}finally{await context.close()}});
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const stories=Object.values(index.entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/PublicHolding'||e.title==='TakeRoom/PublicPlace'&&e.name==='Location'));assert.equal(stories.length,7);
 for(const entry of stories)for(const width of [1440,390])await run('Storybook '+entry.name+' '+width,async()=>{const context=await browser.newContext({viewport:{width,height:width===390?844:1000}});try{
  const p=await context.newPage();p.on('pageerror',e=>errors.push(String(e)));await context.route('**/*',async r=>{if(new URL(r.request().url()).origin!==sb){errors.push('storybook external '+r.request().url());await r.abort()}else if(new URL(r.request().url()).pathname.startsWith('/api/')){errors.push('storybook API');await r.abort()}else await r.continue()});
  await p.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');await p.locator('#storybook-root h1').waitFor();await noOverflow(p);
  if(entry.name==='Multiple Pages'){await p.locator('#storybook-root').getByRole('button',{name:'Далее',exact:true}).click();await p.locator('#storybook-root').getByText('2 из 2',{exact:true}).waitFor()}
 }finally{await context.close()}});
 assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(results.filter(r=>r.status==='FAIL').length,0,JSON.stringify(results.filter(r=>r.status==='FAIL')));
}catch(e){errors.push(String(e.stack));process.exitCode=1}
finally{await appendFile(report,'\n## Browser run2 results\n\n'+JSON.stringify({results,errors,requests},null,2)+'\n');console.log(JSON.stringify({results,errors},null,2));await browser?.close();for(const s of servers)await new Promise(r=>s.close(r))}

```

{"name":"guest contacts/hierarchy/single","status":"PASS"}

{"name":"practitioner contacts/hierarchy/single","status":"PASS"}

{"name":"pagination and SPA reset and keyboard","status":"PASS"}

{"name":"empty narrow390","status":"PASS"}

{"name":"null narrow390","status":"PASS"}

{"name":"long narrow390","status":"PASS"}

{"name":"loading,500 retry,visible→404 polling","status":"PASS"}

{"name":"practitioner404","status":"PASS"}

{"name":"legacy location/room","status":"PASS"}

{"name":"Storybook Populated 1440","status":"PASS"}

{"name":"Storybook Populated 390","status":"PASS"}

{"name":"Storybook Single Location 1440","status":"PASS"}

{"name":"Storybook Single Location 390","status":"PASS"}

{"name":"Storybook Empty Locations 1440","status":"PASS"}

{"name":"Storybook Empty Locations 390","status":"PASS"}

{"name":"Storybook No Contacts 1440","status":"PASS"}

{"name":"Storybook No Contacts 390","status":"PASS"}

{"name":"Storybook Long Text 1440","status":"PASS"}

{"name":"Storybook Long Text 390","status":"PASS"}

{"name":"Storybook Multiple Pages 1440","status":"PASS"}

{"name":"Storybook Multiple Pages 390","status":"PASS"}

{"name":"Storybook Location 1440","status":"PASS"}

{"name":"Storybook Location 390","status":"PASS"}

## Browser run2 results

{
  "results": [
    {
      "name": "guest contacts/hierarchy/single",
      "status": "PASS"
    },
    {
      "name": "practitioner contacts/hierarchy/single",
      "status": "PASS"
    },
    {
      "name": "pagination and SPA reset and keyboard",
      "status": "PASS"
    },
    {
      "name": "empty narrow390",
      "status": "PASS"
    },
    {
      "name": "null narrow390",
      "status": "PASS"
    },
    {
      "name": "long narrow390",
      "status": "PASS"
    },
    {
      "name": "loading,500 retry,visible→404 polling",
      "status": "PASS"
    },
    {
      "name": "practitioner404",
      "status": "PASS"
    },
    {
      "name": "legacy location/room",
      "status": "PASS"
    },
    {
      "name": "Storybook Populated 1440",
      "status": "PASS"
    },
    {
      "name": "Storybook Populated 390",
      "status": "PASS"
    },
    {
      "name": "Storybook Single Location 1440",
      "status": "PASS"
    },
    {
      "name": "Storybook Single Location 390",
      "status": "PASS"
    },
    {
      "name": "Storybook Empty Locations 1440",
      "status": "PASS"
    },
    {
      "name": "Storybook Empty Locations 390",
      "status": "PASS"
    },
    {
      "name": "Storybook No Contacts 1440",
      "status": "PASS"
    },
    {
      "name": "Storybook No Contacts 390",
      "status": "PASS"
    },
    {
      "name": "Storybook Long Text 1440",
      "status": "PASS"
    },
    {
      "name": "Storybook Long Text 390",
      "status": "PASS"
    },
    {
      "name": "Storybook Multiple Pages 1440",
      "status": "PASS"
    },
    {
      "name": "Storybook Multiple Pages 390",
      "status": "PASS"
    },
    {
      "name": "Storybook Location 1440",
      "status": "PASS"
    },
    {
      "name": "Storybook Location 390",
      "status": "PASS"
    }
  ],
  "errors": [],
  "requests": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=20&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=20&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111112",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111112&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?locationId=22222222-2222-4222-8222-222222222222&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners",
      "query": "?limit=20&offset=0"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "query": "?start=2026-11-04T21%3A00%3A00.000Z&end=2026-11-05T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?holdingId=11111111-1111-4111-8111-111111111111&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/holdings/11111111-1111-4111-8111-111111111111",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations",
      "query": "?locationId=22222222-2222-4222-8222-222222222222&offset=0&limit=20"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/practitioners",
      "query": "?limit=20&offset=0"
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222/availability",
      "query": "?start=2026-11-04T21%3A00%3A00.000Z&end=2026-11-05T21%3A00%3A00.000Z&durationMinutes=60&offset=0&limit=10"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/33333333-3333-4333-8333-333333333333",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/locations/22222222-2222-4222-8222-222222222222",
      "query": ""
    },
    {
      "method": "GET",
      "path": "/api/v1/public/rooms/33333333-3333-4333-8333-333333333333/availability",
      "query": "?start=2026-11-01T21%3A00%3A00.000Z&end=2026-11-08T21%3A00%3A00.000Z&durationMinutes=60"
    }
  ]
}

## Final result

DONE scoped K09a. Coordinator B06 shared check2, web build and Storybook build PASS; logs .cache/plan0063/B06-check-2.log, B06-web.log, B06-storybook.log. Shared check1 TypeScript PASS/ESLint callback error corrected with block body; history B06-check.log retained. Executor did not repeat shared gates.

Run2: 23/23 cases PASS, errors=[], all recorded requests GET, fully mocked API. Single-location route stays holding, rooms/prices absent, guest/practitioner contacts equal, safe/plain contact paths and copy success/failure verified. Next offset20/limit20, previous0 and SPA id reset verified. Loading,500 retry and real30s mock polling visible→404 remove stale content. This is browser response handling evidence, not backend visibility/inheritance testing.
Six new production-content stories plus legacy Location story passed at1440 and390. Legacy location/room route smoke PASS. Screenshot visually inspected: neutral contact panel, typography, hierarchy and one location card; no added media/booking column. Narrow variants no horizontal overflow.

Screenshot: .cache/plan0063/K09a-public-holding.png
SHA256: afd2f2534f23994536932ef6469f4cab97bf4b6f3c87b4243ab808b45a5406b6

No source/dist edits after shared B06 gate. Frozen manifest digest1f08ac46d4da740c4ef01fe5dd5f30eb3299fbe5ce66c47cd7b97a819b2652b1.
Exact final verification command uses direct SSH remote make -C prog sh stdin node --input-type=module:
```js
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const manifest=JSON.parse(await readFile('.cache/plan0063/B06-source-sha256.json','utf8'));
for(const [path,hash] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
const sources=['apps/web/src/pages/public-holding/PublicHoldingPage.tsx','apps/web/src/features/public-places/index.ts',...['PublicHolding.tsx','PublicHoldingContent.tsx','PublicHolding.module.css','PublicHolding.stories.js'].map(f=>'apps/web/src/features/public-places/ui/'+f),'memory/verification/0063-K09a-public-holding.md'];
for(const path of sources){const text=await readFile(path,'utf8');assert(text.endsWith('\n'),path);assert(!/[\t ]+$/m.test(text),path)}
const text=await readFile('memory/verification/0063-K09a-public-holding.md','utf8');
const hashes=[...text.matchAll(/^([a-f0-9]{64})  (apps\/[^\n]+)$/gm)];
assert.equal(hashes.length,9);
for(const [,hash,path] of hashes)assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
await appendFile('memory/verification/0063-K09a-public-holding.md','\nFinal source check: '+Object.keys(manifest.files).length+'/524 manifest hashes unchanged; nine preserved boundary hashes unchanged; all seven scoped text files final newline/trailing whitespace PASS.\n');
console.log('PASS manifest524, boundary9, text7');

```
Final git command: git -C prog diff --check -- apps/web/src/pages/public-holding/PublicHoldingPage.tsx apps/web/src/features/public-places memory/verification/0063-K09a-public-holding.md → PASS.

Final source check: 524/524 manifest hashes unchanged; nine preserved boundary hashes unchanged; all seven scoped text files final newline/trailing whitespace PASS.
