# K12h — LocationGroup и комнаты выбранной локации

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Все операции direct SSH taskstree-local; shell=/bin/sh login=false. Node/browser только make -C prog sh / Docker.

## Source evidence
Baseline scoped feature files clean; новые LocationGroup paths отсутствовали. Existing dirty tree сохранён. Изменены только 8 разрешённых source/story файлов; query/hooks/routes не менялись. index экспорт добавлен после INDEX_RELEASED поверх K07c FilterDialog export. Scoped prettier --write через make -C prog sh PASS.

Общий gate координатора: B04 check2, web build и Storybook build PASS; memory/verification/0063-B04.md. Frozen manifest .cache/plan0063/B04-source-sha256.json: 508 files, digest ac6d355d51d0c70ba41f5dc33dfb05cbe64e651382fe023865d62c42eccf3d3f. Индивидуальный check/build не повторялся.

## Inline browser command
Direct ssh taskstree-local quoted command starts cd -- /home/vladimir/Documents/TakeRoom, then make -C prog sh stdin. Within Docker: node --input-type=module heredoc. Full script:

~~~js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,LocationEditorResponse,RoomResponse,RoomListResponse,PublicationResponse,EquipmentListResponse} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[],limitations=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},point={longitude:37.61,latitude:55.75};
const editor=n=>LocationEditorResponse.parse({location:{id:id(n),holdingId:id(9),name:'Локация '+n,description:'Описание локации',contactOverrides:{...contacts,telegram:'@override'},effectiveContacts:{...contacts,phone:'+71234567890',telegram:'@override'}},geography:{city:{providerPlaceId:'fixture-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},address:{providerPlaceId:'fixture-address',formatted:'Москва, Тестовая улица, 1',originalPoint:point},point},mapId:id(8),revision:'a'.repeat(64)});
const pub=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]}),equipment=EquipmentListResponse.parse({items:[]});
const room=(n,location=1,actor=3)=>RoomResponse.parse({id:id(100+n),locationId:id(location),name:'Комната '+n+' локации '+location+' актора '+actor+' '+('ДлинноеНазвание '.repeat(6)),description:'Полный текст описания комнаты. '.repeat(30),equipment:[{id:id(501),name:'Видимое оборудование',visible:true},{id:id(502),name:'Оборудование по умолчанию'},{id:id(503),name:'Скрытое оборудование',visible:false}]});
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}}),origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch(),imagePage=await browser.newPage();
await imagePage.setContent('<div style="width:800px;height:450px;background:#eee">Локальная карта fixture</div>');
const image=await imagePage.locator('div').screenshot();await imagePage.close();
function observe(p){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function intercept(p,api){await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/'))return api(r,u);if([origin,storyOrigin].includes(u.origin))return r.continue();unexpected.push(r.request().method()+' '+u.href);return r.abort();});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(12000);observe(page);
 const calls=[],held=[],state={actor:3,role:'owner',total:41,...options};
 const payload=(location,offset)=>RoomListResponse.parse({items:Array.from({length:Math.max(0,Math.min(20,state.total-offset))},(_,i)=>room(offset+i+1,location,state.actor)),total:state.total});
 await intercept(page,async(r,u)=>{
  const method=r.request().method(),path=u.pathname;calls.push({path,search:u.search,method,actor:state.actor});
  if(method==='GET'&&path==='/api/v1/auth/sessions/current')return respond(r,state.session?{}:AccountResponse.parse({id:id(state.actor),type:state.role,status:'active',email:'fixture@example.test'}),state.session??200);
  if(method==='GET'&&/^\/api\/v1\/location-editor\//.test(path))return respond(r,editor(path.endsWith(id(2))?2:1));
  if(method==='GET'&&/^\/api\/v1\/locations\/[^/]+\/map$/.test(path))return r.fulfill({contentType:'image/png',body:image});
  if(method==='GET'&&/^\/api\/v1\/(locations|rooms)\/[^/]+\/publication$/.test(path))return respond(r,pub);
  if(method==='GET'&&/^\/api\/v1\/locations\/[^/]+\/rooms$/.test(path)){
   assert.equal(u.searchParams.get('limit'),'20');const offset=Number(u.searchParams.get('offset'));assert.ok([0,20,40].includes(offset));const data=payload(path.includes(id(2))?2:1,offset);
   if(state.pending){held.push({r,data});return;}return respond(r,state.roomError?{}:data,state.roomError||200);
  }
  if(state.destination&&method==='GET'&&path==='/api/v1/catalogs/equipment')return respond(r,equipment);
  if(state.destination&&method==='GET'&&/^\/api\/v1\/rooms\/[^/]+$/.test(path))return respond(r,room(1));
  unexpected.push(method+' '+u.href);return r.abort();
 });
 await page.goto(origin+(options.path??'/locations/'+id(1)));return {context,page,calls,held,state};
}
const group=p=>p.getByRole('region',{name:'Комнаты локации',exact:true}),roomCalls=x=>x.calls.filter(c=>/^\/api\/v1\/locations\/[^/]+\/rooms$/.test(c.path));
async function ready(x){await group(x.page).getByRole('link',{name:/^Комната 1 /}).waitFor();}
async function composition(x){
 await x.page.locator('#location-name').waitFor();assert.equal(await x.page.locator('#location-telegram').inputValue(),'@override');await x.page.getByText('Сейчас действует: +71234567890',{exact:true}).waitFor();
 assert.equal(await x.page.getByRole('link',{name:'Календарь локации',exact:true}).getAttribute('href'),'/locations/'+id(1)+'/calendar');
 assert.equal(await x.page.getByRole('link',{name:'© OpenStreetMap contributors',exact:true}).getAttribute('href'),'https://www.openstreetmap.org/copyright');
 assert.equal(await x.page.getByAltText('Сохранённая карта локации').evaluate(e=>e.complete&&e.naturalWidth>0),true);assert.ok(x.calls.some(c=>c.path==='/api/v1/locations/'+id(1)+'/publication'));
}
async function dimensions(p){
 const s=await group(p).evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {width:r.width,right:r.right,font:s.fontFamily,border:s.borderRadius,color:s.color,overflow:e.scrollWidth>e.clientWidth};});
 assert.equal(s.border,'14px');assert.equal(s.color,'rgb(36, 36, 36)');assert.equal(s.overflow,false);assert.ok(s.font.includes('Segoe UI'));
 const global=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));if(global.scroll>global.width)limitations.push({pageOverflow:global});results.push({dimensions:s,global});
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await ready(x);await composition(x);const g=group(x.page);
  assert.equal(await g.getByText('Скрытое оборудование',{exact:true}).count(),0);assert.equal(await g.getByText('Видимое оборудование',{exact:true}).count(),20);assert.equal(await g.getByText('Оборудование по умолчанию',{exact:true}).count(),20);
  assert.equal(await g.getByRole('heading',{name:'Комнаты',exact:true}).count(),1);
  assert.equal(await g.getByRole('link',{name:/^Комната 1 /}).getAttribute('href'),'/rooms/'+id(101));assert.equal(await g.getByRole('link',{name:'Добавить комнату'}).getAttribute('href'),'/locations/'+id(1)+'/rooms/new');
  const desc=g.locator('p').first();assert.equal(await desc.textContent(),room(1).description);assert.equal(await desc.evaluate(e=>getComputedStyle(e).webkitLineClamp),'3');
  for(const width of [1440,390]){await x.page.setViewportSize({width,height:width===390?844:1000});await dimensions(x.page);}
  if(role==='owner')await g.screenshot({path:'.cache/plan0063/K12h-location-rooms.png'});
  await x.page.setViewportSize({width:1440,height:1000});await g.getByText('1–20 из 41',{exact:true}).waitFor();assert.equal(await g.getByRole('button',{name:'Предыдущие'}).isDisabled(),true);
  for(const [label,range,key] of [['Следующие','21–40 из 41','Enter'],['Следующие','41–41 из 41','Space'],['Предыдущие','21–40 из 41','Enter'],['Предыдущие','1–20 из 41','Space']]){
   const b=g.getByRole('button',{name:label,exact:true});await b.focus();await x.page.keyboard.press('Tab');await x.page.keyboard.press('Shift+Tab');assert.notEqual(await b.evaluate(e=>getComputedStyle(e).outlineStyle),'none');await b.press(key);await g.getByText(range,{exact:true}).waitFor();if(range==='41–41 из 41')assert.equal(await g.getByRole('button',{name:'Следующие'}).isDisabled(),true);
  }
  assert.deepEqual([...new Set(roomCalls(x).map(c=>c.search))].sort(),['?limit=20&offset=0','?limit=20&offset=20','?limit=20&offset=40']);assert.equal(x.calls.some(c=>c.path.includes('/catalogs/')||/^\/api\/v1\/rooms\//.test(c.path)),false);
  await x.context.close();results.push(role+' rows/equipment/pager/keyboard/composition PASS');
 }
 const pending=await open({pending:true});await group(pending.page).getByRole('status').waitFor();await composition(pending);assert.equal(await group(pending.page).getByRole('link').count(),0);pending.state.pending=false;for(const h of pending.held)await respond(h.r,h.data);await ready(pending);await pending.context.close();results.push('pending/status/skeleton/no Add/composition PASS');
 const retry=await open({roomError:503});await group(retry.page).getByRole('alert').waitFor();await composition(retry);assert.equal(await group(retry.page).getByRole('link').count(),0);const before=retry.calls.length;retry.state.roomError=0;await group(retry.page).getByRole('button',{name:'Повторить'}).click();await ready(retry);assert.equal(retry.calls.slice(before).every(c=>/^\/api\/v1\/locations\/[^/]+\/rooms$/.test(c.path)&&c.method==='GET'),true);await retry.context.close();results.push('503 retry same GET only PASS');
 for(const total of [0,1]){
  const x=await open({total});if(total)await ready(x);else{await group(x.page).getByRole('status').waitFor();await group(x.page).getByText('Комнат пока нет',{exact:true}).waitFor();assert.equal(await group(x.page).getByRole('link',{name:'Добавить комнату'}).count(),1);}assert.equal(await group(x.page).getByRole('navigation').count(),0);await x.context.close();
 }results.push('empty/total<=20 PASS');
 for(const options of [{role:'practitioner'},{session:401},{session:403},{roomError:403},{roomError:401}]){
  const x=await open(options);if(options.session===401||options.roomError===401)await x.page.waitForURL(/\/login/);else if(options.roomError)await group(x.page).getByRole('alert').waitFor();else await x.page.getByText(/Доступ/).first().waitFor();if(!options.roomError)assert.equal(roomCalls(x).length,0);await x.context.close();
 }results.push('wrong-role/guest401/session403/rooms401/403 PASS (mocked frontend)');
 const create=await open({path:'/holdings/'+id(9)+'/locations/new'});await create.page.getByText('Новая локация',{exact:true}).waitFor();assert.equal(await group(create.page).count(),0);assert.equal(roomCalls(create).length,0);await create.context.close();results.push('create no rooms section/query PASS');
 for(const destination of ['room','add']){
  const x=await open({destination:true,total:1});await ready(x);const name=x.page.locator('#location-name');await name.fill('Несохранённое имя');const link=()=>group(x.page).getByRole('link',{name:destination==='add'?'Добавить комнату':/^Комната 1 /});
  await link().click();await x.page.getByRole('dialog').waitFor();await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,'/locations/'+id(1));assert.equal(await name.inputValue(),'Несохранённое имя');
  await link().click();await x.page.getByRole('button',{name:'Уйти без сохранения'}).click();await x.page.waitForURL(origin+(destination==='add'?'/locations/'+id(1)+'/rooms/new':'/rooms/'+id(101)));if(destination==='room')await x.page.getByText(room(1).name,{exact:true}).waitFor();else await x.page.locator('form').waitFor();await x.context.close();results.push(destination+' href/SPA/dirty cancel+confirm PASS');
 }
 const isolation=await open();await ready(isolation);await group(isolation.page).getByRole('button',{name:'Следующие'}).click();await group(isolation.page).getByText('21–40 из 41',{exact:true}).waitFor();
 await isolation.page.evaluate(path=>{history.pushState(null,'',path);dispatchEvent(new PopStateEvent('popstate'));},'/locations/'+id(2));await group(isolation.page).getByRole('link',{name:/^Комната 1 локации 2 актора 3 /}).waitFor();assert.equal(await group(isolation.page).getByRole('link',{name:/локации 1/}).count(),0);assert.ok(roomCalls(isolation).some(c=>c.path.includes(id(2))&&c.search==='?limit=20&offset=0'));
 isolation.state.actor=4;await isolation.page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await group(isolation.page).getByRole('link',{name:/^Комната 1 локации 2 актора 4 /}).waitFor();assert.equal(await group(isolation.page).getByRole('link',{name:/актора 3 /}).count(),0);assert.ok(roomCalls(isolation).some(c=>c.actor===4&&c.search==='?limit=20&offset=0'));await isolation.context.close();results.push('location/actor isolation offset0 PASS; synthetic visibility only');
 const index=JSON.parse(await readFile(root+'/index.json','utf8')),stories=Object.values(index.entries).filter(e=>['TakeRoom/LocationGroup','TakeRoom/RoomCard'].includes(e.title)&&e.type==='story');assert.equal(stories.length,7);
 for(const story of stories)for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(p);await intercept(p,r=>{unexpected.push(r.request().url());return r.abort();});await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');await p.locator('#storybook-root > *').first().waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);if(story.title==='TakeRoom/LocationGroup')await dimensions(p);
  const links=p.locator('#storybook-root a');if(await links.count()){await links.first().focus();await p.keyboard.press('Tab');await p.keyboard.press('Shift+Tab');assert.notEqual(await links.first().evaluate(e=>getComputedStyle(e).outlineStyle),'none');}await p.close();results.push(story.id+' '+width+' PASS');
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('aggregate scoped PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{await appendFile('memory/verification/0063-K12h-location-rooms.md','\n## Browser attempt results\n~~~json\n'+JSON.stringify({results,unexpected,errors,resources,expected,limitations},null,2)+'\n~~~\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));}

~~~

## Browser attempt results
~~~json
{
  "results": [
    {
      "dimensions": {
        "width": 1046,
        "right": 1363,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 1440,
        "scroll": 1440
      }
    },
    {
      "dimensions": {
        "width": 320,
        "right": 355,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 390,
        "scroll": 390
      }
    },
    "owner rows/equipment/pager/keyboard/composition PASS",
    {
      "dimensions": {
        "width": 1046,
        "right": 1243,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 1440,
        "scroll": 1440
      }
    },
    {
      "dimensions": {
        "width": 320,
        "right": 355,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 390,
        "scroll": 390
      }
    },
    "admin rows/equipment/pager/keyboard/composition PASS",
    "pending/status/skeleton/no Add/composition PASS",
    "503 retry same GET only PASS",
    "empty/total<=20 PASS",
    "wrong-role/guest401/session403/rooms401/403 PASS (mocked frontend)",
    "create no rooms section/query PASS",
    "room href/SPA/dirty cancel+confirm PASS",
    "add href/SPA/dirty cancel+confirm PASS",
    "location/actor isolation offset0 PASS; synthetic visibility only",
    "takeroom-roomcard--empty 1440 PASS",
    "takeroom-roomcard--empty 390 PASS",
    "takeroom-roomcard--equipment 1440 PASS",
    "takeroom-roomcard--equipment 390 PASS",
    "takeroom-roomcard--long-content 1440 PASS",
    "takeroom-roomcard--long-content 390 PASS",
    {
      "dimensions": {
        "width": 1408,
        "right": 1424,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 1440,
        "scroll": 1440
      }
    },
    "takeroom-locationgroup--rooms 1440 PASS",
    {
      "dimensions": {
        "width": 358,
        "right": 374,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 390,
        "scroll": 390
      }
    },
    "takeroom-locationgroup--rooms 390 PASS",
    {
      "dimensions": {
        "width": 1408,
        "right": 1424,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 1440,
        "scroll": 1440
      }
    },
    "takeroom-locationgroup--empty 1440 PASS",
    {
      "dimensions": {
        "width": 358,
        "right": 374,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 390,
        "scroll": 390
      }
    },
    "takeroom-locationgroup--empty 390 PASS",
    {
      "dimensions": {
        "width": 1408,
        "right": 1424,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 1440,
        "scroll": 1440
      }
    },
    "takeroom-locationgroup--pending 1440 PASS",
    {
      "dimensions": {
        "width": 358,
        "right": 374,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 390,
        "scroll": 390
      }
    },
    "takeroom-locationgroup--pending 390 PASS",
    {
      "dimensions": {
        "width": 1408,
        "right": 1424,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 1440,
        "scroll": 1440
      }
    },
    "takeroom-locationgroup--error 1440 PASS",
    {
      "dimensions": {
        "width": 358,
        "right": 374,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "border": "14px",
        "color": "rgb(36, 36, 36)",
        "overflow": false
      },
      "global": {
        "width": 390,
        "scroll": 390
      }
    },
    "takeroom-locationgroup--error 390 PASS",
    "aggregate scoped PASS"
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      503,
      "http://127.0.0.1:35751/api/v1/locations/00000000-0000-4000-8000-000000000001/rooms?limit=20&offset=0"
    ],
    [
      503,
      "http://127.0.0.1:35751/api/v1/locations/00000000-0000-4000-8000-000000000001/rooms?limit=20&offset=0"
    ],
    [
      401,
      "http://127.0.0.1:35751/api/v1/auth/sessions/current"
    ],
    [
      403,
      "http://127.0.0.1:35751/api/v1/auth/sessions/current"
    ],
    [
      403,
      "http://127.0.0.1:35751/api/v1/locations/00000000-0000-4000-8000-000000000001/rooms?limit=20&offset=0"
    ],
    [
      403,
      "http://127.0.0.1:35751/api/v1/locations/00000000-0000-4000-8000-000000000001/rooms?limit=20&offset=0"
    ],
    [
      401,
      "http://127.0.0.1:35751/api/v1/locations/00000000-0000-4000-8000-000000000001/rooms?limit=20&offset=0"
    ]
  ],
  "limitations": []
}
~~~

## Result and scope limits

Browser attempt1 PASS: owner/admin, pending with status+Skeleton, failed rooms GET503→retry→success, 401/403/role/guest frontend behavior, zero/one room, all pager bounds and exact limit20 offsets0/20/40, visible true/false/absent equipment, no N+1, create route without rooms, real href/SPA transitions and dirty guard cancel/confirm, actor/location changes reset offset with actual recorded requests. Seven production stories ×1440×1000/390×844 PASS. No horizontal overflow on app or stories; no unexpected JS/resource/API/external requests. Expected mocked503/401/403 responses are listed above. Synthetic visibility event used to trigger session change; native window focus is not claimed.

Composition smoke PASS: calendar href, publication GET target, contact override/effective hint, saved local-image map and attribution remain visible during rooms pending/error. Full publication/contact/map lifecycle and joint identity/address/location composition acceptance remain separate K12d–g/K19 work; this does not close whole K12 or claim backend authorization coverage.

Screenshot: .cache/plan0063/K12h-location-rooms.png, mobile actual application section. Viewed via SSH-read PNG emitted directly to image viewer without copying project data to runtime filesystem. Heading/Add link wrap correctly, long room names/descriptions/equipment stay within divided rows, paging controls remain readable. Description clamp3 retains full DOM text.

Existing nonstandard empty items with total>0 retains original offset+1…offset+items.length display; no backend assumption was introduced. No source tests/deps/config/API/DB/live writes/deploy/commit/push. Parent plan/status/graph untouched.

## Final verification commands
- Scoped format: `make -C prog sh` stdin `pnpm exec prettier --write apps/web/src/shared/ui/LocationGroup.tsx apps/web/src/shared/ui/LocationGroup.module.css apps/web/src/shared/ui/LocationGroup.stories.js apps/web/src/shared/ui/index.ts apps/web/src/features/location-rooms/ui/LocationRooms.tsx apps/web/src/features/location-rooms/ui/RoomCard.tsx apps/web/src/features/location-rooms/ui/RoomCard.module.css apps/web/src/features/location-rooms/ui/RoomCard.stories.js` → PASS.
- `git -C prog diff --check --` eight scoped source/story paths plus this report → PASS.
- Docker inline Node validates final newline and trailing whitespace for all nine scoped text files, SHA256 of all B04 frozen manifest entries → recorded below.

9 scoped text files whitespace/newline PASS; B04 manifest 508/508 unchanged PASS.
