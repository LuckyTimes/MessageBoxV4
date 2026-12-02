# K12i — Private room overview

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. Direct SSH taskstree-local, shell=/bin/sh login=false. Node/browser only Make/Docker.

## Source evidence

Scoped baseline clean; new CSS/stories/report/PNG absent before writes. Existing dirty tree preserved. Changed five scoped source/story files; hooks/API/query keys/publication lifecycle unchanged. Scoped prettier via make -C prog sh PASS; scoped git diff --check PASS.

Shared B05 gate coordinator: check2/web/Storybook PASS. Frozen manifest .cache/plan0063/B05-source-sha256.json, 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. No individual shared checks repeated.

## Inline browser command

ssh taskstree-local with quoted remote command starting cd -- /home/vladimir/Documents/TakeRoom; make -C prog sh stdin; node --input-type=module heredoc below. All API/external requests intercepted before navigation. No writes to real API.

~~~js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, extname } from 'node:path';
import { readFile, appendFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import {AccountResponse, RoomResponse, PublicationResponse, EquipmentListResponse, RoomScheduleResponse, RentalTermsResponse} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json')), {preview}=await import(require.resolve('vite'));
const report='memory/verification/0063-K12i-room-overview.md';
const results=[], unexpected=[], errors=[], resources=[], expected=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const room=(n=1,actor=3,mode='long')=>RoomResponse.parse({
 id:id(n),locationId:id(9),name:'Комната '+n+' актора '+actor+' — fixture '+('длинное название '.repeat(7)),
 description:mode==='null'?null:mode==='empty'?'':'Полное описание комнаты. '.repeat(80),
 equipment:mode==='null'?[]:[{id:id(51),name:'Первый видимый прибор '+('ДлинноеОборудование'.repeat(7)),visible:true},{id:id(52),name:'Второй видимый прибор'},{id:id(53),name:'Скрытый прибор',visible:false}]
});
const pub=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const equipment=EquipmentListResponse.parse({items:[]});
const schedule=RoomScheduleResponse.parse({roomId:id(1),roomName:'Комната fixture',locationId:id(9),locationName:'Локация fixture',geography:null,schedule:{weekly:[],exceptions:[]}});
const terms=RentalTermsResponse.parse({tariff:null,minimumDurationMinutes:null,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:null});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'), mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);assert.ok(path.startsWith(root+'/'));res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(p){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
async function intercept(p,api){await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/'))return api(r,u);if([origin,storyOrigin].includes(u.origin))return r.continue();unexpected.push(r.request().method()+' '+u.href);return r.abort();});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(12000);observe(page);
 const calls=[],held=[],state={actor:3,role:'owner',mode:'long',...options};
 await intercept(page,async(r,u)=>{
  const path=u.pathname,method=r.request().method();calls.push({path,method,actor:state.actor});
  if(method==='GET'&&path==='/api/v1/auth/sessions/current')return respond(r,state.session?{}:AccountResponse.parse({id:id(state.actor),type:state.role,status:'active',email:'fixture@example.test'}),state.session??200);
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+$/.test(path)){
   const n=path.endsWith(id(2))?2:1, data=room(n,state.actor,state.mode);
   if(state.pending){held.push({r,data});return;}return respond(r,state.roomError?{}:data,state.roomError||200);
  }
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+\/publication$/.test(path)){
   if(state.pubPending){held.push({r,data:pub});return;}return respond(r,state.pubError?{}:pub,state.pubError||200);
  }
  if(state.destination&&method==='GET'){
   if(path==='/api/v1/catalogs/equipment')return respond(r,equipment);
   if(path==='/api/v1/rooms/'+id(1)+'/schedule')return respond(r,schedule);
   if(path==='/api/v1/rooms/'+id(1)+'/rental-terms')return respond(r,terms);
   if(path==='/api/v1/location-editor/'+id(9))return respond(r,{},403);
  }
  unexpected.push(method+' '+u.href);return r.abort();
 });
 await page.goto(origin+'/rooms/'+id(1));return {context,page,state,calls,held};
}
const roomCalls=x=>x.calls.filter(c=>/^\/api\/v1\/rooms\/[^/]+$/.test(c.path));
async function ready(x,n=1){await x.page.getByRole('heading',{level:1,name:room(n,x.state.actor,x.state.mode).name,exact:true}).waitFor();}
async function overview(x,n=1){
 const p=x.page,data=room(n,x.state.actor,x.state.mode);await ready(x,n);
 assert.equal(await p.locator('h1').count(),1);
 assert.equal(await p.getByRole('link',{name:'К локации',exact:true}).getAttribute('href'),'/locations/'+id(9));
 for(const [name,suffix]of [['Редактировать комнату','edit'],['Расписание комнаты','schedule'],['Условия аренды','rental-terms']])assert.equal(await p.getByRole('link',{name,exact:true}).getAttribute('href'),'/rooms/'+id(n)+'/'+suffix);
 assert.equal(await p.getByText('Скрытый прибор',{exact:true}).count(),0);
 const items=p.getByRole('region',{name:'Оборудование',exact:true}).locator('li');
 assert.deepEqual(await items.allTextContents(),data.equipment.filter(e=>e.visible!==false).map(e=>e.name));
 if(data.description)assert.equal(await p.getByText(data.description,{exact:true}).textContent(),data.description);
 else await p.getByText('Описание пока не добавлено',{exact:true}).waitFor();
}
async function dimensions(p,rootLocator=p.locator('main')){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const h=rootLocator.locator('h1');const style=await h.evaluate(e=>{const s=getComputedStyle(e);return {font:s.fontFamily,color:s.color,size:s.fontSize};});
 assert.ok(style.font.includes('Segoe UI'));assert.equal(style.color,'rgb(36, 36, 36)');assert.equal(style.size,p.viewportSize().width===390?'27px':'37px');
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await overview(x);await x.page.getByRole('heading',{name:'Публикация и состояние',exact:true}).waitFor();
  assert.ok(x.calls.some(c=>c.path==='/api/v1/rooms/'+id(1)+'/publication'&&c.actor===3));
  assert.ok(x.calls.every(c=>c.path==='/api/v1/auth/sessions/current'||/^\/api\/v1\/rooms\/[^/]+(\/publication)?$/.test(c.path)));
  for(const width of [1440,390]){await x.page.setViewportSize({width,height:width===390?844:1000});await dimensions(x.page);}
  await x.page.setViewportSize({width:1440,height:1000});
  const back=x.page.getByRole('link',{name:'К локации',exact:true});await back.focus();await x.page.keyboard.press('Tab');assert.equal(await x.page.evaluate(()=>document.activeElement.textContent),'Редактировать комнату');await x.page.keyboard.press('Shift+Tab');assert.notEqual(await back.evaluate(e=>getComputedStyle(e).outlineStyle),'none');
  if(role==='owner')await x.page.locator('main').screenshot({path:'.cache/plan0063/K12i-room-overview.png'});
  await x.context.close();
 }results.push('owner/admin identity, exact hrefs/equipment/description, requests, typography/overflow1440/390, Tab/focus PASS');
 for(const mode of ['null','empty']){
  const x=await open({mode});await overview(x);if(mode==='null')await x.page.getByText('Оборудование не указано',{exact:true}).waitFor();await x.context.close();
 }results.push('null/empty API description canonical null and equipment empty PASS');
 const pending=await open({pending:true});await pending.page.getByRole('status').filter({hasText:'Загрузка комнаты…'}).waitFor();assert.equal(await pending.page.locator('h1').count(),0);assert.equal(pending.calls.some(c=>c.path.endsWith('/publication')),false);pending.state.pending=false;for(const h of pending.held)await respond(h.r,h.data);await overview(pending);await pending.context.close();results.push('delayed room pending: accessible status, no stale identity/publication PASS');
 for(const key of ['Enter','Space']){
  const x=await open({roomError:503});await x.page.getByText('Комната недоступна',{exact:true}).waitFor();assert.equal(await x.page.locator('h1').count(),0);assert.equal(x.calls.some(c=>c.path.endsWith('/publication')),false);const count=roomCalls(x).length;x.state.roomError=0;await x.page.getByRole('button',{name:'Повторить',exact:true}).focus();await x.page.keyboard.press(key);await overview(x);assert.equal(roomCalls(x).length,count+1);await x.context.close();
 }results.push('room503 retry Enter/Space makes same GET then success, no publication on error PASS');
 for(const options of [{role:'practitioner'},{session:401},{session:403},{roomError:401},{roomError:403}]){
  const x=await open(options);if(options.session===401||options.roomError===401)await x.page.waitForURL(/\/login/);else if(options.roomError)await x.page.getByText('Комната недоступна',{exact:true}).waitFor();else await x.page.getByRole('heading',{name:'Доступ запрещён'}).waitFor();if(!options.roomError)assert.equal(roomCalls(x).length,0);await x.context.close();
 }results.push('guest401/wrong-role/session403/room401/403 frontend guards PASS; backend not tested');
 for(const option of [{pubPending:true},{pubError:503}]){
  const x=await open(option);await overview(x);await x.page.getByText(option.pubPending?'Загрузка публикации…':'Публикация недоступна',{exact:true}).waitFor();if(option.pubPending){x.state.pubPending=false;for(const h of x.held)await respond(h.r,h.data);}await x.context.close();
 }results.push('publication pending/error preserve loaded overview PASS');
 const isolation=await open();await overview(isolation);
 await isolation.page.evaluate(path=>{history.pushState(null,'',path);dispatchEvent(new PopStateEvent('popstate'));},'/rooms/'+id(2));await overview(isolation,2);await isolation.page.getByRole('heading',{name:'Публикация и состояние',exact:true}).waitFor();assert.ok(isolation.calls.some(c=>c.path==='/api/v1/rooms/'+id(2)+'/publication'));
 isolation.state.actor=4;await isolation.page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await overview(isolation,2);await isolation.page.getByRole('heading',{name:'Публикация и состояние',exact:true}).waitFor();assert.ok(roomCalls(isolation).some(c=>c.actor===4&&c.path.endsWith(id(2))));assert.ok(isolation.calls.some(c=>c.actor===4&&c.path==='/api/v1/rooms/'+id(2)+'/publication'));await isolation.context.close();results.push('two room identities and actor cache isolation from actual GETs PASS; synthetic visibility trigger');
 for(const [name,path] of [['Редактировать комнату','/rooms/'+id(1)+'/edit'],['Расписание комнаты','/rooms/'+id(1)+'/schedule'],['Условия аренды','/rooms/'+id(1)+'/rental-terms'],['К локации','/locations/'+id(9)]]){
  const x=await open({destination:true});await overview(x);await x.page.evaluate(()=>window.__k12i=1);const link=x.page.getByRole('link',{name,exact:true});await link.focus();await x.page.keyboard.press('Enter');await x.page.waitForURL(origin+path);assert.equal(await x.page.evaluate(()=>window.__k12i),1);
  if(name==='К локации')await x.page.getByText(/Локация недоступна/).first().waitFor();else await x.page.locator('form').first().waitFor();
  await x.context.close();
 }results.push('four actual Router links via Enter SPA destinations PASS, location403 fixture; destination internals not accepted here');
 const index=JSON.parse(await readFile(resolve(root,'index.json'),'utf8')),stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/RoomDetails');assert.equal(stories.length,4);
 for(const story of stories)for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(p);await intercept(p,r=>{unexpected.push(r.request().url());return r.abort();});await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');const r=p.locator('#storybook-root');await r.locator('h1').waitFor();await dimensions(p,r);assert.equal(await r.getByText('Скрытое оборудование',{exact:true}).count(),0);
  if(story.name==='Empty Description'){assert.equal(await r.getByText('Описание пока не добавлено',{exact:true}).count(),0);assert.equal(await r.locator('p').first().textContent(),'');}
  const link=r.getByRole('link',{name:'К локации',exact:true});await link.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.notEqual(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'none');await p.close();results.push(story.id+' '+width+' PASS');
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
 await appendFile(report,'\n## Browser result\n\nPASS attempt 1.\n\n~~~json\n'+JSON.stringify({results,unexpected,errors,resources,expected},null,2)+'\n~~~\n');
 console.log(JSON.stringify({results,unexpected,errors,resources,expectedResponses:expected.length}));
}catch(e){await appendFile(report,'\n## Failed browser attempt\n\n~~~\n'+e.stack+'\n~~~\nPartial: '+JSON.stringify({results,unexpected,errors,resources,expected})+'\n');throw e;}
finally{await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));}

~~~

## Failed browser attempt

~~~
AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
+ actual - expected

+ [
+   'GET http://127.0.0.1:44149/api/v1/locations/00000000-0000-4000-8000-000000000009/publication',
+   'GET http://127.0.0.1:44149/api/v1/locations/00000000-0000-4000-8000-000000000009/rooms?limit=20&offset=0'
+ ]
- []

    at file:///workspace/[eval1]:109:9
~~~
Partial: {"results":["owner/admin identity, exact hrefs/equipment/description, requests, typography/overflow1440/390, Tab/focus PASS","null/empty API description canonical null and equipment empty PASS","delayed room pending: accessible status, no stale identity/publication PASS","room503 retry Enter/Space makes same GET then success, no publication on error PASS","guest401/wrong-role/session403/room401/403 frontend guards PASS; backend not tested","publication pending/error preserve loaded overview PASS","two room identities and actor cache isolation from actual GETs PASS; synthetic visibility trigger","four actual Router links via Enter SPA destinations PASS, location403 fixture; destination internals not accepted here","takeroom-roomdetails--overview 1440 PASS","takeroom-roomdetails--overview 390 PASS","takeroom-roomdetails--empty 1440 PASS","takeroom-roomdetails--empty 390 PASS","takeroom-roomdetails--empty-description 1440 PASS","takeroom-roomdetails--empty-description 390 PASS","takeroom-roomdetails--long-content 1440 PASS","takeroom-roomdetails--long-content 390 PASS"],"unexpected":["GET http://127.0.0.1:44149/api/v1/locations/00000000-0000-4000-8000-000000000009/publication","GET http://127.0.0.1:44149/api/v1/locations/00000000-0000-4000-8000-000000000009/rooms?limit=20&offset=0"],"errors":[],"resources":[],"expected":[[503,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001"],[503,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001"],[503,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001"],[503,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001"],[401,"http://127.0.0.1:44149/api/v1/auth/sessions/current"],[403,"http://127.0.0.1:44149/api/v1/auth/sessions/current"],[401,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001"],[403,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001"],[403,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001"],[503,"http://127.0.0.1:44149/api/v1/rooms/00000000-0000-4000-8000-000000000001/publication"],[403,"http://127.0.0.1:44149/api/v1/location-editor/00000000-0000-4000-8000-000000000009"]]}

## Attempt 2 harness correction

Attempt 1 finished all UI/story scenarios but final unexpected-request assertion failed: location destination also mounts its own publication and rooms GETs while location-editor returns mocked403. Both were safely aborted. Added explicit destination-only validated PublicationResponse/RoomListResponse handlers. No production changes.

Full final script:

~~~js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve, extname } from 'node:path';
import { readFile, appendFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import {AccountResponse, RoomResponse, RoomListResponse, PublicationResponse, EquipmentListResponse, RoomScheduleResponse, RentalTermsResponse} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json')), {preview}=await import(require.resolve('vite'));
const report='memory/verification/0063-K12i-room-overview.md';
const results=[], unexpected=[], errors=[], resources=[], expected=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const room=(n=1,actor=3,mode='long')=>RoomResponse.parse({
 id:id(n),locationId:id(9),name:'Комната '+n+' актора '+actor+' — fixture '+('длинное название '.repeat(7)),
 description:mode==='null'?null:mode==='empty'?'':'Полное описание комнаты. '.repeat(80),
 equipment:mode==='null'?[]:[{id:id(51),name:'Первый видимый прибор '+('ДлинноеОборудование'.repeat(7)),visible:true},{id:id(52),name:'Второй видимый прибор'},{id:id(53),name:'Скрытый прибор',visible:false}]
});
const pub=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const equipment=EquipmentListResponse.parse({items:[]});
const emptyRooms=RoomListResponse.parse({items:[],total:0});
const schedule=RoomScheduleResponse.parse({roomId:id(1),roomName:'Комната fixture',locationId:id(9),locationName:'Локация fixture',geography:null,schedule:{weekly:[],exceptions:[]}});
const terms=RentalTermsResponse.parse({tariff:null,minimumDurationMinutes:null,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:null});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'), mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);assert.ok(path.startsWith(root+'/'));res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(p){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
async function intercept(p,api){await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/'))return api(r,u);if([origin,storyOrigin].includes(u.origin))return r.continue();unexpected.push(r.request().method()+' '+u.href);return r.abort();});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(12000);observe(page);
 const calls=[],held=[],state={actor:3,role:'owner',mode:'long',...options};
 await intercept(page,async(r,u)=>{
  const path=u.pathname,method=r.request().method();calls.push({path,method,actor:state.actor});
  if(method==='GET'&&path==='/api/v1/auth/sessions/current')return respond(r,state.session?{}:AccountResponse.parse({id:id(state.actor),type:state.role,status:'active',email:'fixture@example.test'}),state.session??200);
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+$/.test(path)){
   const n=path.endsWith(id(2))?2:1, data=room(n,state.actor,state.mode);
   if(state.pending){held.push({r,data});return;}return respond(r,state.roomError?{}:data,state.roomError||200);
  }
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+\/publication$/.test(path)){
   if(state.pubPending){held.push({r,data:pub});return;}return respond(r,state.pubError?{}:pub,state.pubError||200);
  }
  if(state.destination&&method==='GET'){
   if(path==='/api/v1/locations/'+id(9)+'/publication')return respond(r,pub);
   if(path==='/api/v1/locations/'+id(9)+'/rooms')return respond(r,emptyRooms);
   if(path==='/api/v1/catalogs/equipment')return respond(r,equipment);
   if(path==='/api/v1/rooms/'+id(1)+'/schedule')return respond(r,schedule);
   if(path==='/api/v1/rooms/'+id(1)+'/rental-terms')return respond(r,terms);
   if(path==='/api/v1/location-editor/'+id(9))return respond(r,{},403);
  }
  unexpected.push(method+' '+u.href);return r.abort();
 });
 await page.goto(origin+'/rooms/'+id(1));return {context,page,state,calls,held};
}
const roomCalls=x=>x.calls.filter(c=>/^\/api\/v1\/rooms\/[^/]+$/.test(c.path));
async function ready(x,n=1){await x.page.getByRole('heading',{level:1,name:room(n,x.state.actor,x.state.mode).name,exact:true}).waitFor();}
async function overview(x,n=1){
 const p=x.page,data=room(n,x.state.actor,x.state.mode);await ready(x,n);
 assert.equal(await p.locator('h1').count(),1);
 assert.equal(await p.getByRole('link',{name:'К локации',exact:true}).getAttribute('href'),'/locations/'+id(9));
 for(const [name,suffix]of [['Редактировать комнату','edit'],['Расписание комнаты','schedule'],['Условия аренды','rental-terms']])assert.equal(await p.getByRole('link',{name,exact:true}).getAttribute('href'),'/rooms/'+id(n)+'/'+suffix);
 assert.equal(await p.getByText('Скрытый прибор',{exact:true}).count(),0);
 const items=p.getByRole('region',{name:'Оборудование',exact:true}).locator('li');
 assert.deepEqual(await items.allTextContents(),data.equipment.filter(e=>e.visible!==false).map(e=>e.name));
 if(data.description)assert.equal(await p.getByText(data.description,{exact:true}).textContent(),data.description);
 else await p.getByText('Описание пока не добавлено',{exact:true}).waitFor();
}
async function dimensions(p,rootLocator=p.locator('main')){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const h=rootLocator.locator('h1');const style=await h.evaluate(e=>{const s=getComputedStyle(e);return {font:s.fontFamily,color:s.color,size:s.fontSize};});
 assert.ok(style.font.includes('Segoe UI'));assert.equal(style.color,'rgb(36, 36, 36)');assert.equal(style.size,p.viewportSize().width===390?'27px':'37px');
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await overview(x);await x.page.getByRole('heading',{name:'Публикация и состояние',exact:true}).waitFor();
  assert.ok(x.calls.some(c=>c.path==='/api/v1/rooms/'+id(1)+'/publication'&&c.actor===3));
  assert.ok(x.calls.every(c=>c.path==='/api/v1/auth/sessions/current'||/^\/api\/v1\/rooms\/[^/]+(\/publication)?$/.test(c.path)));
  for(const width of [1440,390]){await x.page.setViewportSize({width,height:width===390?844:1000});await dimensions(x.page);}
  await x.page.setViewportSize({width:1440,height:1000});
  const back=x.page.getByRole('link',{name:'К локации',exact:true});await back.focus();await x.page.keyboard.press('Tab');assert.equal(await x.page.evaluate(()=>document.activeElement.textContent),'Редактировать комнату');await x.page.keyboard.press('Shift+Tab');assert.notEqual(await back.evaluate(e=>getComputedStyle(e).outlineStyle),'none');
  if(role==='owner')await x.page.locator('main').screenshot({path:'.cache/plan0063/K12i-room-overview.png'});
  await x.context.close();
 }results.push('owner/admin identity, exact hrefs/equipment/description, requests, typography/overflow1440/390, Tab/focus PASS');
 for(const mode of ['null','empty']){
  const x=await open({mode});await overview(x);if(mode==='null')await x.page.getByText('Оборудование не указано',{exact:true}).waitFor();await x.context.close();
 }results.push('null/empty API description canonical null and equipment empty PASS');
 const pending=await open({pending:true});await pending.page.getByRole('status').filter({hasText:'Загрузка комнаты…'}).waitFor();assert.equal(await pending.page.locator('h1').count(),0);assert.equal(pending.calls.some(c=>c.path.endsWith('/publication')),false);pending.state.pending=false;for(const h of pending.held)await respond(h.r,h.data);await overview(pending);await pending.context.close();results.push('delayed room pending: accessible status, no stale identity/publication PASS');
 for(const key of ['Enter','Space']){
  const x=await open({roomError:503});await x.page.getByText('Комната недоступна',{exact:true}).waitFor();assert.equal(await x.page.locator('h1').count(),0);assert.equal(x.calls.some(c=>c.path.endsWith('/publication')),false);const count=roomCalls(x).length;x.state.roomError=0;await x.page.getByRole('button',{name:'Повторить',exact:true}).focus();await x.page.keyboard.press(key);await overview(x);assert.equal(roomCalls(x).length,count+1);await x.context.close();
 }results.push('room503 retry Enter/Space makes same GET then success, no publication on error PASS');
 for(const options of [{role:'practitioner'},{session:401},{session:403},{roomError:401},{roomError:403}]){
  const x=await open(options);if(options.session===401||options.roomError===401)await x.page.waitForURL(/\/login/);else if(options.roomError)await x.page.getByText('Комната недоступна',{exact:true}).waitFor();else await x.page.getByRole('heading',{name:'Доступ запрещён'}).waitFor();if(!options.roomError)assert.equal(roomCalls(x).length,0);await x.context.close();
 }results.push('guest401/wrong-role/session403/room401/403 frontend guards PASS; backend not tested');
 for(const option of [{pubPending:true},{pubError:503}]){
  const x=await open(option);await overview(x);await x.page.getByText(option.pubPending?'Загрузка публикации…':'Публикация недоступна',{exact:true}).waitFor();if(option.pubPending){x.state.pubPending=false;for(const h of x.held)await respond(h.r,h.data);}await x.context.close();
 }results.push('publication pending/error preserve loaded overview PASS');
 const isolation=await open();await overview(isolation);
 await isolation.page.evaluate(path=>{history.pushState(null,'',path);dispatchEvent(new PopStateEvent('popstate'));},'/rooms/'+id(2));await overview(isolation,2);await isolation.page.getByRole('heading',{name:'Публикация и состояние',exact:true}).waitFor();assert.ok(isolation.calls.some(c=>c.path==='/api/v1/rooms/'+id(2)+'/publication'));
 isolation.state.actor=4;await isolation.page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await overview(isolation,2);await isolation.page.getByRole('heading',{name:'Публикация и состояние',exact:true}).waitFor();assert.ok(roomCalls(isolation).some(c=>c.actor===4&&c.path.endsWith(id(2))));assert.ok(isolation.calls.some(c=>c.actor===4&&c.path==='/api/v1/rooms/'+id(2)+'/publication'));await isolation.context.close();results.push('two room identities and actor cache isolation from actual GETs PASS; synthetic visibility trigger');
 for(const [name,path] of [['Редактировать комнату','/rooms/'+id(1)+'/edit'],['Расписание комнаты','/rooms/'+id(1)+'/schedule'],['Условия аренды','/rooms/'+id(1)+'/rental-terms'],['К локации','/locations/'+id(9)]]){
  const x=await open({destination:true});await overview(x);await x.page.evaluate(()=>window.__k12i=1);const link=x.page.getByRole('link',{name,exact:true});await link.focus();await x.page.keyboard.press('Enter');await x.page.waitForURL(origin+path);assert.equal(await x.page.evaluate(()=>window.__k12i),1);
  if(name==='К локации')await x.page.getByText(/Локация недоступна/).first().waitFor();else await x.page.locator('form').first().waitFor();
  await x.context.close();
 }results.push('four actual Router links via Enter SPA destinations PASS, location403 fixture; destination internals not accepted here');
 const index=JSON.parse(await readFile(resolve(root,'index.json'),'utf8')),stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/RoomDetails');assert.equal(stories.length,4);
 for(const story of stories)for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(p);await intercept(p,r=>{unexpected.push(r.request().url());return r.abort();});await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');const r=p.locator('#storybook-root');await r.locator('h1').waitFor();await dimensions(p,r);assert.equal(await r.getByText('Скрытое оборудование',{exact:true}).count(),0);
  if(story.name==='Empty Description'){assert.equal(await r.getByText('Описание пока не добавлено',{exact:true}).count(),0);assert.equal(await r.locator('p').first().textContent(),'');}
  const link=r.getByRole('link',{name:'К локации',exact:true});await link.focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.notEqual(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'none');await p.close();results.push(story.id+' '+width+' PASS');
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
 await appendFile(report,'\n## Browser result\n\nPASS attempt 2.\n\n~~~json\n'+JSON.stringify({results,unexpected,errors,resources,expected},null,2)+'\n~~~\n');
 console.log(JSON.stringify({results,unexpected,errors,resources,expectedResponses:expected.length}));
}catch(e){await appendFile(report,'\n## Failed browser attempt\n\n~~~\n'+e.stack+'\n~~~\nPartial: '+JSON.stringify({results,unexpected,errors,resources,expected})+'\n');throw e;}
finally{await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));}

~~~

## Browser result

PASS attempt 2.

~~~json
{
  "results": [
    "owner/admin identity, exact hrefs/equipment/description, requests, typography/overflow1440/390, Tab/focus PASS",
    "null/empty API description canonical null and equipment empty PASS",
    "delayed room pending: accessible status, no stale identity/publication PASS",
    "room503 retry Enter/Space makes same GET then success, no publication on error PASS",
    "guest401/wrong-role/session403/room401/403 frontend guards PASS; backend not tested",
    "publication pending/error preserve loaded overview PASS",
    "two room identities and actor cache isolation from actual GETs PASS; synthetic visibility trigger",
    "four actual Router links via Enter SPA destinations PASS, location403 fixture; destination internals not accepted here",
    "takeroom-roomdetails--overview 1440 PASS",
    "takeroom-roomdetails--overview 390 PASS",
    "takeroom-roomdetails--empty 1440 PASS",
    "takeroom-roomdetails--empty 390 PASS",
    "takeroom-roomdetails--empty-description 1440 PASS",
    "takeroom-roomdetails--empty-description 390 PASS",
    "takeroom-roomdetails--long-content 1440 PASS",
    "takeroom-roomdetails--long-content 390 PASS"
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      503,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      503,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      503,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      503,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      401,
      "http://127.0.0.1:43289/api/v1/auth/sessions/current"
    ],
    [
      403,
      "http://127.0.0.1:43289/api/v1/auth/sessions/current"
    ],
    [
      401,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      403,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      403,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      503,
      "http://127.0.0.1:43289/api/v1/rooms/00000000-0000-4000-8000-000000000001/publication"
    ],
    [
      403,
      "http://127.0.0.1:43289/api/v1/location-editor/00000000-0000-4000-8000-000000000009"
    ]
  ]
}
~~~

## Final verification and limits

B05 frozen source manifest verified 516/516 unchanged. Screenshot .cache/plan0063/K12i-room-overview.png reviewed via SSH image bytes: long heading/description/equipment wrap, clear management links, visible keyboard focus and unobstructed publication controls. PNG SHA256 6f7a06278c699fac01531a4e846c3bffca5e729b4cacc1bd4b1142f149720679bc91b38df.

Final browser attempt2 PASS, unexpected API/external/resource/JS errors zero. Attempt1 aborted two unlisted location destination requests safely; full history and both scripts retained. Attempt2 had already started when coordinator requested affected-only rerun; no further repeated checks were run.

Limitations: backend authorization and native window focus not tested. Synthetic visibilitychange triggers actor refresh. Destination editor/schedule/rental paths were opened without writes; location destination used expected403 editor fixture with its publication and room-list queries separately mocked. Their migration is not claimed. Full publication mutations/readiness lifecycle belongs to K12g; this task verifies composition, targets, actor isolation, success/pending/error only. API empty description normalizes to null; direct empty prop verified through production EmptyDescription story.

Commands: scoped prettier through make -C prog sh PASS; coordinator make -C prog check plus web/Storybook build PASS; final git -C prog diff --check scoped PASS. All source/story/report text checked for trailing whitespace and final newline through inline Node in make -C prog sh PASS. No commits, dependencies, live writes, shared source changes or UI tests.
