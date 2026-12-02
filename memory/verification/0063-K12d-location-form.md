# K12d — Location form migration

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. All project operations via direct SSH; shell=/bin/sh, login=false. Node/browser via make -C prog sh (Docker). No live API/backend/geocoder/DB writes.

Baseline: .cache/plan0063/K07b12bc15b-batch-source-sha256.json, 494 files; digest 34572b1f3d9cf4960e04ff571383a9e0cd5cfc6280b26007ef593d5a30f6d6d1. Concurrent batch owners legitimately change publication/ContactValue/CityPicker/LocationRooms; untouched is relative to coordinator batch manifest, not a claim those files stayed frozen during source development.

Source: only LocationEditor.tsx, LocationForm.tsx, LocationEditor.module.css, LocationForm.stories.js. Hooks/API/contracts/routes/address/maps remain unchanged by K12d. Seven story exports preserved, geography and inherited override fixtures completed. Existing .map geometry preserved. Form native textarea has one linked error. Legacy outer page/address/map slots remain, K12 overall is not closed.

Scoped prettier via make -C prog sh PASS; git -C prog diff --check -- apps/web/src/features/location-editor/ui PASS. Coordinator owns common check/web build/Storybook build; not run by this agent.

One initial shell edit command failed parsing before SSH and made no project changes; corrected quoting used for subsequent writes. No check attempt consumed by that shell parser failure.

## Exact inline browser script

Execute from TakeRoom through ssh taskstree-local with one quoted remote command: cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh; stdin contains node --input-type=module heredoc below. Browser uses built preview proxy:{} and static Storybook only. All /api/** and external requests intercepted before navigation; unexpected request fails, no API route.continue.

```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,LocationEditorResponse,LocationEditorRequest,PublicationResponse,RoomListResponse,CityListResponse,AddressListResponse,SearchCitiesRequest,SearchAddressesRequest} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[],limitations=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+71234567890',contactEmail:'contact@example.test',telegram:'@location',whatsapp:'+79990000001',website:'https://example.test/'};
const nullContacts=Object.fromEntries(Object.keys(contacts).map(k=>[k,null]));
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const point={longitude:37.62,latitude:55.74};
const address={providerPlaceId:'address1',formatted:'Москва, Лаврушинский переулок, 10',originalPoint:point};
const base=LocationEditorResponse.parse({location:{id:id(1),holdingId:id(2),name:'Локация у метро',description:'Кабинеты для мастеров',contactOverrides:contacts,effectiveContacts:contacts},geography:{city,address,point},mapId:id(4),revision:'a'.repeat(64)});
const cities=CityListResponse.parse({items:[{city,selectionToken:'city-token'}]});
const addresses=AddressListResponse.parse({items:[{city,address,selectionToken:'address-token'}]});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const rooms=RoomListResponse.parse({items:[],total:0});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBuoAAAAASUVORK5CYII=','base64');
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function intercept(page,api){
 await page.route('**/*',async r=>{
  const url=new URL(r.request().url());
  if(url.pathname.startsWith('/api/'))return api(r);
  if(url.origin===origin||url.origin===storyOrigin)return r.continue();
  if(url.hostname==='tile.openstreetmap.org')return r.fulfill({contentType:'image/png',body:png});
  unexpected.push('external '+url.href);return r.abort();
 });
}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const data=structuredClone(options.empty?{...base,location:{...base.location,name:null,description:null,contactOverrides:nullContacts,effectiveContacts:nullContacts}}:base);
 LocationEditorResponse.parse(data);
 const account=AccountResponse.parse({id:id(3),type:options.role??'owner',status:'active',email:'login@example.test'});
 const calls=[],held={};
 await intercept(page,async r=>{
  const req=r.request(),url=new URL(req.url()),path=url.pathname;calls.push({path,method:req.method(),body:req.postDataJSON(),query:url.search});
  if(path==='/api/v1/auth/sessions/current')return respond(r,options.session?{}:account,options.session??200);
  if(req.method()==='GET'&&path.startsWith('/api/v1/location-editor/')){
   assert.equal(path,'/api/v1/location-editor/'+data.location.id);
   if(options.loading){held.get=r;return;}
   if(options.getError){options.getError=false;return respond(r,{},503);}
   return respond(r,LocationEditorResponse.parse(data));
  }
  if(req.method()==='PUT'&&path==='/api/v1/location-editor'){
   const payload=LocationEditorRequest.parse(req.postDataJSON());
   if(options.putError)return respond(r,{},options.putError);
   data.location={...data.location,id:payload.id,holdingId:payload.holdingId,...payload.content,effectiveContacts:{...contacts,...Object.fromEntries(Object.entries(payload.content.contactOverrides).filter(([,v])=>v!==null))}};
   data.revision='b'.repeat(64);
   if(payload.geography)data.geography={city,address,point:payload.geography.point??point};
   LocationEditorResponse.parse(data);
   if(options.pending){held.put=r;return;}
   return respond(r,data);
  }
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/publication')return respond(r,publication);
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/rooms')return respond(r,rooms);
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/map'){
   assert.equal(url.searchParams.get('revision'),data.mapId);
   return r.fulfill({status:options.mapError?503:200,contentType:'image/png',body:options.mapError?Buffer.alloc(0):png});
  }
  if(req.method()==='POST'&&path==='/api/v1/geography/cities/search'){
   assert.deepEqual(SearchCitiesRequest.parse(req.postDataJSON()),{query:'Москва'});return respond(r,cities);
  }
  if(req.method()==='POST'&&path==='/api/v1/geography/addresses/search'){
   assert.deepEqual(SearchAddressesRequest.parse(req.postDataJSON()),{query:'Лаврушинский',cityToken:'city-token'});return respond(r,addresses);
  }
  unexpected.push(req.method()+' '+path);return respond(r,{},418);
 });
 const path=options.create?'/holdings/'+id(2)+'/locations/new':'/locations/'+id(1);
 await page.goto(origin+path);return {page,context,calls,held,options,data,path};
}
const name=p=>p.getByLabel('Название',{exact:true}),save=p=>p.getByRole('button',{name:'Сохранить',exact:true});
const puts=x=>x.calls.filter(c=>c.method==='PUT');
async function ready(x){await name(x.page).waitFor();}
async function guard(x,calendar=false){
 await x.page.getByRole('link',{name:calendar?'Календарь локации':'Обзор',exact:true}).click();
 const dialog=x.page.getByRole('dialog');await dialog.waitFor();
 assert.equal(await dialog.evaluate(el=>el.contains(document.activeElement)),true);
 await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,x.path);
}
async function measure(page,scope='form'){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const result=await page.locator(scope+' textarea').evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,bg:s.backgroundColor,radius:s.borderRadius,font:s.fontFamily,padding:s.padding};});
 assert.equal(result.radius,'10px');assert.equal(result.color,'rgb(36, 36, 36)');assert.ok(result.font.includes('Segoe UI'));
 const input=await page.locator(scope+' #location-name').evaluate(el=>{const s=getComputedStyle(el);return {padding:s.padding,color:s.color,radius:s.borderRadius};});
 assert.equal(input.radius,'10px');assert.equal(input.color,'rgb(36, 36, 36)');
 return {textarea:result,input};
}
async function selectAddress(x){
 const section=x.page.getByRole('region',{name:'Выбор адреса'});
 await section.locator('input').first().fill('Москва');await guard(x);
 await section.getByRole('button',{name:'Найти город',exact:true}).click();
 await section.getByRole('button',{name:'Москва, Москва — Europe/Moscow',exact:true}).click();
 await section.locator('input').nth(1).fill('Лаврушинский');
 await section.getByRole('button',{name:'Найти адрес',exact:true}).click();
 await section.getByRole('button',{name:address.formatted,exact:true}).click();
 await x.page.locator('.maplibregl-canvas').waitFor();
 await x.page.locator('.maplibregl-marker').waitFor();
 await x.page.getByText('OpenStreetMap',{exact:true}).first().waitFor();
 return section;
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await ready(x);assert.equal(await name(x.page).inputValue(),base.location.name);
  assert.ok(x.calls.some(c=>c.path==='/api/v1/location-editor/'+id(1)));
  for(const width of [1440,390]){await x.page.setViewportSize({width,height:width===390?844:1000});results.push({role,width,styles:await measure(x.page)});}
  await x.page.setViewportSize({width:1440,height:1000});
  if(role==='owner')await x.page.screenshot({path:'.cache/plan0063/K12d-location-form.png',fullPage:true});
  await name(x.page).fill('  Новая локация  ');await x.page.getByLabel('Описание',{exact:true}).fill('  Новое описание  ');
  for(const [key,value] of Object.entries(contacts))await x.page.locator('#location-'+key).fill('  '+value+'  ');
  await x.page.locator('#location-phone').fill('');
  assert.equal(await x.page.locator('#location-phone-hint').textContent(),'Сейчас действует: '+contacts.phone);
  await guard(x,true);if(role==='owner')await guard(x);
  await save(x.page).click();await x.page.getByText('Локация сохранена',{exact:true}).waitFor();
  assert.deepEqual(puts(x).at(-1).body,{id:id(1),holdingId:id(2),revision:'a'.repeat(64),content:{name:'Новая локация',description:'Новое описание',contactOverrides:{...contacts,phone:null}}});
  assert.equal(new URL(x.page.url()).pathname,'/locations/'+id(1));
  if(role==='owner'){await x.page.getByRole('link',{name:'Обзор',exact:true}).click();await x.page.waitForURL('**/account');assert.equal(await x.page.getByRole('dialog').count(),0);}
  await x.context.close();results.push(role+' edit payload/hints/guard/clean save PASS');
 }
 const x=await open({empty:true});await ready(x);assert.equal(await name(x.page).inputValue(),'');
 for(const [selector,value] of [['#location-contactEmail','bad'],['#location-website','ftp://example.test'],['#location-name','x'.repeat(201)],['#location-description','x'.repeat(10001)],['#location-phone','x'.repeat(201)]]){
  const field=x.page.locator(selector);await field.fill(value);await save(x.page).click();await x.page.locator(selector+'[aria-invalid="true"]').waitFor();assert.equal(puts(x).length,0);
  const described=(await field.getAttribute('aria-describedby')).split(' ');assert.ok(described.some(s=>s.endsWith('-error')));for(const id of described)assert.equal(await x.page.locator('[id="'+id+'"]').count(),1);await field.fill('');
 }
 await save(x.page).click();await x.page.getByText('Локация сохранена',{exact:true}).waitFor();
 assert.deepEqual(puts(x)[0].body.content,{name:null,description:null,contactOverrides:nullContacts});await x.context.close();results.push('null/limits/linked errors PASS');
 for(const status of [400,500]){
  const x=await open({putError:status});await ready(x);await name(x.page).fill('Ошибка сохраняет ввод');await save(x.page).click();await x.page.getByText('HTTP '+status,{exact:true}).first().waitFor();assert.equal(await name(x.page).inputValue(),'Ошибка сохраняет ввод');await guard(x);x.options.putError=0;await save(x.page).click();await x.page.getByText('Локация сохранена',{exact:true}).waitFor();await x.context.close();results.push(status+' retry dirty PASS');
 }
 const pending=await open({pending:true});await ready(pending);await name(pending.page).fill('Pending');await save(pending.page).click();await pending.page.locator('form button[aria-busy="true"]').waitFor();assert.equal(await pending.page.locator('form input:disabled,form textarea:disabled').count(),7);
 await pending.page.locator('form').evaluate(el=>el.requestSubmit());assert.equal(puts(pending).length,1);
 await respond(pending.held.put,pending.data);await pending.page.getByText('Локация сохранена',{exact:true}).waitFor();await pending.context.close();results.push('pending lock PASS');
 const loading=await open({loading:true});await loading.page.getByText('Загрузка локации…',{exact:true}).waitFor();assert.equal(await name(loading.page).count(),0);loading.options.loading=false;await respond(loading.held.get,loading.data);await ready(loading);await loading.context.close();
 const retry=await open({getError:true});await retry.page.getByText('Локация недоступна',{exact:true}).waitFor();await retry.page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(retry);await retry.context.close();results.push('loading/retry PASS');
 for(const opts of [{role:'practitioner'},{session:401},{session:403}]){
  const x=await open(opts);if(opts.session===401)await x.page.waitForURL('**/login**');else await x.page.getByText('Доступ запрещён',{exact:true}).waitFor();assert.equal(await name(x.page).count(),0);assert.equal(x.calls.filter(c=>c.path.includes('/location-editor/')).length,0);await x.context.close();
 }results.push('wrong role/401/403 PASS');
 const broken=await open({mapError:true});await ready(broken);await broken.page.getByText('Сохранённая карта недоступна. Повторите загрузку страницы.',{exact:true}).waitFor();await broken.context.close();results.push('saved map failure PASS');
 for(const role of ['owner','admin']){
  const x=await open({create:true,role,putError:500});await ready(x);
  assert.equal(x.calls.filter(c=>c.path.includes('/location-editor/')).length,0);
  assert.equal(await x.page.locator('#location-phone-hint').textContent(),'Сейчас действует: не указан');
  await name(x.page).fill('Созданная локация');await save(x.page).click();await x.page.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,0);
  const section=await selectAddress(x);
  await measure(x.page);
  const marker=x.page.locator('.maplibregl-marker'),box=await marker.boundingBox();
  if(box){await x.page.mouse.move(box.x+box.width/2,box.y+box.height/2);await x.page.mouse.down();await x.page.mouse.move(box.x+box.width/2+35,box.y+box.height/2+20,{steps:10});await x.page.mouse.up();}
  await save(x.page).click();await x.page.getByText('HTTP 500',{exact:true}).first().waitFor();
  const first=puts(x)[0].body;assert.equal(first.revision,null);assert.equal(first.holdingId,id(2));assert.equal(first.geography.selectionToken,'address-token');
  if(first.geography.point.longitude===point.longitude&&first.geography.point.latitude===point.latitude)limitations.push('Marker drag not verified: runtime did not change coordinates');else results.push('marker drag changed point; selection token/city/timezone preserved PASS');
  await section.locator('input').nth(1).fill('Несохранённый поиск');await save(x.page).click();await x.page.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,1);await guard(x);
  await section.locator('input').nth(1).fill('Лаврушинский');await section.getByRole('button',{name:'Найти адрес',exact:true}).click();await section.getByRole('button',{name:address.formatted,exact:true}).click();
  x.options.putError=0;await save(x.page).click();await x.page.waitForURL('**/locations/'+first.id);assert.equal(puts(x)[1].body.id,first.id);assert.equal(puts(x)[1].body.revision,null);
  await x.page.getByRole('link',{name:'Обзор',exact:true}).click();await x.page.waitForURL('**/account');assert.equal(await x.page.getByRole('dialog').count(),0);await x.context.close();results.push('create stable id/search/reset/guard/navigation PASS');
 }
 const key=await open();await ready(key);await name(key.page).fill('Длинное '+ 'Л'.repeat(180));await key.page.getByLabel('Описание',{exact:true}).fill('Описание '.repeat(1000));await key.page.setViewportSize({width:390,height:844});await measure(key.page);
 await name(key.page).focus();await key.page.keyboard.press('Tab');assert.equal(await key.page.getByLabel('Описание',{exact:true}).evaluate(el=>el===document.activeElement),true);
 assert.equal(await key.page.getByLabel('Описание',{exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
 await key.page.getByRole('link',{name:'Обзор',exact:true}).click();await key.page.getByRole('button',{name:'Уйти без сохранения'}).click();await key.page.waitForURL('**/account');await key.context.close();results.push('long/mobile/keyboard/confirmed guard PASS');
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/LocationEditor'&&e.type==='story');assert.equal(stories.length,7);
 for(const story of stories){for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(page);await intercept(page,r=>{unexpected.push('story API '+r.request().url());return respond(r,{},418);});
  await page.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');await page.locator('#storybook-root form').waitFor();results.push({story:story.name,width,styles:await measure(page,'#storybook-root form')});
  if(story.name==='Pending')assert.equal(await page.locator('#storybook-root input:disabled,#storybook-root textarea:disabled').count(),7);
  if(story.id.endsWith('--save-failure')){await save(page).click();await page.getByText('Не удалось сохранить локацию',{exact:true}).waitFor();}
  if(story.id.endsWith('--save-success-navigation')){await save(page).click();await page.getByText('Переход выполнен',{exact:true}).waitFor();}
  await page.close();
 }}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('aggregate PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile('memory/verification/0063-K12d-location-form.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected,limitations},null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

```

## Shared gate accepted

Coordinator B04 check2/web build/Storybook build PASS; evidence memory/verification/0063-B04.md. Browser baseline .cache/plan0063/B04-source-sha256.json: 508 files, digest ac6d355d51d0c70ba41f5dc33dfb05cbe64e651382fe023865d62c42eccf3d3f. Source/dist readonly. Waiting for GROUP2_GO; no local repetition of shared gates.

## Browser attempt results
{
  "results": [
    {
      "FAIL": "locator.waitFor: Timeout 10000ms exceeded.\nCall log:\n  - waiting for getByLabel('Название', { exact: true }) to be visible\n\n    at ready (/workspace/[eval1]:85:44)\n    at /workspace/[eval1]:115:36"
    }
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [],
  "limitations": []
}

## Attempt 2 harness correction

Attempt1 failed before first scenario: getByLabel exact label text did not match required marker. No product/source change. Use existing stable id #location-name. All prior failure results retained.

```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,LocationEditorResponse,LocationEditorRequest,PublicationResponse,RoomListResponse,CityListResponse,AddressListResponse,SearchCitiesRequest,SearchAddressesRequest} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[],limitations=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+71234567890',contactEmail:'contact@example.test',telegram:'@location',whatsapp:'+79990000001',website:'https://example.test/'};
const nullContacts=Object.fromEntries(Object.keys(contacts).map(k=>[k,null]));
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const point={longitude:37.62,latitude:55.74};
const address={providerPlaceId:'address1',formatted:'Москва, Лаврушинский переулок, 10',originalPoint:point};
const base=LocationEditorResponse.parse({location:{id:id(1),holdingId:id(2),name:'Локация у метро',description:'Кабинеты для мастеров',contactOverrides:contacts,effectiveContacts:contacts},geography:{city,address,point},mapId:id(4),revision:'a'.repeat(64)});
const cities=CityListResponse.parse({items:[{city,selectionToken:'city-token'}]});
const addresses=AddressListResponse.parse({items:[{city,address,selectionToken:'address-token'}]});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const rooms=RoomListResponse.parse({items:[],total:0});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBuoAAAAASUVORK5CYII=','base64');
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function intercept(page,api){
 await page.route('**/*',async r=>{
  const url=new URL(r.request().url());
  if(url.pathname.startsWith('/api/'))return api(r);
  if(url.origin===origin||url.origin===storyOrigin)return r.continue();
  if(url.hostname==='tile.openstreetmap.org')return r.fulfill({contentType:'image/png',body:png});
  unexpected.push('external '+url.href);return r.abort();
 });
}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const data=structuredClone(options.empty?{...base,location:{...base.location,name:null,description:null,contactOverrides:nullContacts,effectiveContacts:nullContacts}}:base);
 LocationEditorResponse.parse(data);
 const account=AccountResponse.parse({id:id(3),type:options.role??'owner',status:'active',email:'login@example.test'});
 const calls=[],held={};
 await intercept(page,async r=>{
  const req=r.request(),url=new URL(req.url()),path=url.pathname;calls.push({path,method:req.method(),body:req.postDataJSON(),query:url.search});
  if(path==='/api/v1/auth/sessions/current')return respond(r,options.session?{}:account,options.session??200);
  if(req.method()==='GET'&&path.startsWith('/api/v1/location-editor/')){
   assert.equal(path,'/api/v1/location-editor/'+data.location.id);
   if(options.loading){held.get=r;return;}
   if(options.getError){options.getError=false;return respond(r,{},503);}
   return respond(r,LocationEditorResponse.parse(data));
  }
  if(req.method()==='PUT'&&path==='/api/v1/location-editor'){
   const payload=LocationEditorRequest.parse(req.postDataJSON());
   if(options.putError)return respond(r,{},options.putError);
   data.location={...data.location,id:payload.id,holdingId:payload.holdingId,...payload.content,effectiveContacts:{...contacts,...Object.fromEntries(Object.entries(payload.content.contactOverrides).filter(([,v])=>v!==null))}};
   data.revision='b'.repeat(64);
   if(payload.geography)data.geography={city,address,point:payload.geography.point??point};
   LocationEditorResponse.parse(data);
   if(options.pending){held.put=r;return;}
   return respond(r,data);
  }
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/publication')return respond(r,publication);
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/rooms')return respond(r,rooms);
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/map'){
   assert.equal(url.searchParams.get('revision'),data.mapId);
   return r.fulfill({status:options.mapError?503:200,contentType:'image/png',body:options.mapError?Buffer.alloc(0):png});
  }
  if(req.method()==='POST'&&path==='/api/v1/geography/cities/search'){
   assert.deepEqual(SearchCitiesRequest.parse(req.postDataJSON()),{query:'Москва'});return respond(r,cities);
  }
  if(req.method()==='POST'&&path==='/api/v1/geography/addresses/search'){
   assert.deepEqual(SearchAddressesRequest.parse(req.postDataJSON()),{query:'Лаврушинский',cityToken:'city-token'});return respond(r,addresses);
  }
  unexpected.push(req.method()+' '+path);return respond(r,{},418);
 });
 const path=options.create?'/holdings/'+id(2)+'/locations/new':'/locations/'+id(1);
 await page.goto(origin+path);return {page,context,calls,held,options,data,path};
}
const name=p=>p.locator('#location-name'),save=p=>p.getByRole('button',{name:'Сохранить',exact:true});
const puts=x=>x.calls.filter(c=>c.method==='PUT');
async function ready(x){await name(x.page).waitFor();}
async function guard(x,calendar=false){
 await x.page.getByRole('link',{name:calendar?'Календарь локации':'Обзор',exact:true}).click();
 const dialog=x.page.getByRole('dialog');await dialog.waitFor();
 assert.equal(await dialog.evaluate(el=>el.contains(document.activeElement)),true);
 await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,x.path);
}
async function measure(page,scope='form'){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const result=await page.locator(scope+' textarea').evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,bg:s.backgroundColor,radius:s.borderRadius,font:s.fontFamily,padding:s.padding};});
 assert.equal(result.radius,'10px');assert.equal(result.color,'rgb(36, 36, 36)');assert.ok(result.font.includes('Segoe UI'));
 const input=await page.locator(scope+' #location-name').evaluate(el=>{const s=getComputedStyle(el);return {padding:s.padding,color:s.color,radius:s.borderRadius};});
 assert.equal(input.radius,'10px');assert.equal(input.color,'rgb(36, 36, 36)');
 return {textarea:result,input};
}
async function selectAddress(x){
 const section=x.page.getByRole('region',{name:'Выбор адреса'});
 await section.locator('input').first().fill('Москва');await guard(x);
 await section.getByRole('button',{name:'Найти город',exact:true}).click();
 await section.getByRole('button',{name:'Москва, Москва — Europe/Moscow',exact:true}).click();
 await section.locator('input').nth(1).fill('Лаврушинский');
 await section.getByRole('button',{name:'Найти адрес',exact:true}).click();
 await section.getByRole('button',{name:address.formatted,exact:true}).click();
 await x.page.locator('.maplibregl-canvas').waitFor();
 await x.page.locator('.maplibregl-marker').waitFor();
 await x.page.getByText('OpenStreetMap',{exact:true}).first().waitFor();
 return section;
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await ready(x);assert.equal(await name(x.page).inputValue(),base.location.name);
  assert.ok(x.calls.some(c=>c.path==='/api/v1/location-editor/'+id(1)));
  for(const width of [1440,390]){await x.page.setViewportSize({width,height:width===390?844:1000});results.push({role,width,styles:await measure(x.page)});}
  await x.page.setViewportSize({width:1440,height:1000});
  if(role==='owner')await x.page.screenshot({path:'.cache/plan0063/K12d-location-form.png',fullPage:true});
  await name(x.page).fill('  Новая локация  ');await x.page.getByLabel('Описание',{exact:true}).fill('  Новое описание  ');
  for(const [key,value] of Object.entries(contacts))await x.page.locator('#location-'+key).fill('  '+value+'  ');
  await x.page.locator('#location-phone').fill('');
  assert.equal(await x.page.locator('#location-phone-hint').textContent(),'Сейчас действует: '+contacts.phone);
  await guard(x,true);if(role==='owner')await guard(x);
  await save(x.page).click();await x.page.getByText('Локация сохранена',{exact:true}).waitFor();
  assert.deepEqual(puts(x).at(-1).body,{id:id(1),holdingId:id(2),revision:'a'.repeat(64),content:{name:'Новая локация',description:'Новое описание',contactOverrides:{...contacts,phone:null}}});
  assert.equal(new URL(x.page.url()).pathname,'/locations/'+id(1));
  if(role==='owner'){await x.page.getByRole('link',{name:'Обзор',exact:true}).click();await x.page.waitForURL('**/account');assert.equal(await x.page.getByRole('dialog').count(),0);}
  await x.context.close();results.push(role+' edit payload/hints/guard/clean save PASS');
 }
 const x=await open({empty:true});await ready(x);assert.equal(await name(x.page).inputValue(),'');
 for(const [selector,value] of [['#location-contactEmail','bad'],['#location-website','ftp://example.test'],['#location-name','x'.repeat(201)],['#location-description','x'.repeat(10001)],['#location-phone','x'.repeat(201)]]){
  const field=x.page.locator(selector);await field.fill(value);await save(x.page).click();await x.page.locator(selector+'[aria-invalid="true"]').waitFor();assert.equal(puts(x).length,0);
  const described=(await field.getAttribute('aria-describedby')).split(' ');assert.ok(described.some(s=>s.endsWith('-error')));for(const id of described)assert.equal(await x.page.locator('[id="'+id+'"]').count(),1);await field.fill('');
 }
 await save(x.page).click();await x.page.getByText('Локация сохранена',{exact:true}).waitFor();
 assert.deepEqual(puts(x)[0].body.content,{name:null,description:null,contactOverrides:nullContacts});await x.context.close();results.push('null/limits/linked errors PASS');
 for(const status of [400,500]){
  const x=await open({putError:status});await ready(x);await name(x.page).fill('Ошибка сохраняет ввод');await save(x.page).click();await x.page.getByText('HTTP '+status,{exact:true}).first().waitFor();assert.equal(await name(x.page).inputValue(),'Ошибка сохраняет ввод');await guard(x);x.options.putError=0;await save(x.page).click();await x.page.getByText('Локация сохранена',{exact:true}).waitFor();await x.context.close();results.push(status+' retry dirty PASS');
 }
 const pending=await open({pending:true});await ready(pending);await name(pending.page).fill('Pending');await save(pending.page).click();await pending.page.locator('form button[aria-busy="true"]').waitFor();assert.equal(await pending.page.locator('form input:disabled,form textarea:disabled').count(),7);
 await pending.page.locator('form').evaluate(el=>el.requestSubmit());assert.equal(puts(pending).length,1);
 await respond(pending.held.put,pending.data);await pending.page.getByText('Локация сохранена',{exact:true}).waitFor();await pending.context.close();results.push('pending lock PASS');
 const loading=await open({loading:true});await loading.page.getByText('Загрузка локации…',{exact:true}).waitFor();assert.equal(await name(loading.page).count(),0);loading.options.loading=false;await respond(loading.held.get,loading.data);await ready(loading);await loading.context.close();
 const retry=await open({getError:true});await retry.page.getByText('Локация недоступна',{exact:true}).waitFor();await retry.page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(retry);await retry.context.close();results.push('loading/retry PASS');
 for(const opts of [{role:'practitioner'},{session:401},{session:403}]){
  const x=await open(opts);if(opts.session===401)await x.page.waitForURL('**/login**');else await x.page.getByText('Доступ запрещён',{exact:true}).waitFor();assert.equal(await name(x.page).count(),0);assert.equal(x.calls.filter(c=>c.path.includes('/location-editor/')).length,0);await x.context.close();
 }results.push('wrong role/401/403 PASS');
 const broken=await open({mapError:true});await ready(broken);await broken.page.getByText('Сохранённая карта недоступна. Повторите загрузку страницы.',{exact:true}).waitFor();await broken.context.close();results.push('saved map failure PASS');
 for(const role of ['owner','admin']){
  const x=await open({create:true,role,putError:500});await ready(x);
  assert.equal(x.calls.filter(c=>c.path.includes('/location-editor/')).length,0);
  assert.equal(await x.page.locator('#location-phone-hint').textContent(),'Сейчас действует: не указан');
  await name(x.page).fill('Созданная локация');await save(x.page).click();await x.page.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,0);
  const section=await selectAddress(x);
  await measure(x.page);
  const marker=x.page.locator('.maplibregl-marker'),box=await marker.boundingBox();
  if(box){await x.page.mouse.move(box.x+box.width/2,box.y+box.height/2);await x.page.mouse.down();await x.page.mouse.move(box.x+box.width/2+35,box.y+box.height/2+20,{steps:10});await x.page.mouse.up();}
  await save(x.page).click();await x.page.getByText('HTTP 500',{exact:true}).first().waitFor();
  const first=puts(x)[0].body;assert.equal(first.revision,null);assert.equal(first.holdingId,id(2));assert.equal(first.geography.selectionToken,'address-token');
  if(first.geography.point.longitude===point.longitude&&first.geography.point.latitude===point.latitude)limitations.push('Marker drag not verified: runtime did not change coordinates');else results.push('marker drag changed point; selection token/city/timezone preserved PASS');
  await section.locator('input').nth(1).fill('Несохранённый поиск');await save(x.page).click();await x.page.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,1);await guard(x);
  await section.locator('input').nth(1).fill('Лаврушинский');await section.getByRole('button',{name:'Найти адрес',exact:true}).click();await section.getByRole('button',{name:address.formatted,exact:true}).click();
  x.options.putError=0;await save(x.page).click();await x.page.waitForURL('**/locations/'+first.id);assert.equal(puts(x)[1].body.id,first.id);assert.equal(puts(x)[1].body.revision,null);
  await x.page.getByRole('link',{name:'Обзор',exact:true}).click();await x.page.waitForURL('**/account');assert.equal(await x.page.getByRole('dialog').count(),0);await x.context.close();results.push('create stable id/search/reset/guard/navigation PASS');
 }
 const key=await open();await ready(key);await name(key.page).fill('Длинное '+ 'Л'.repeat(180));await key.page.getByLabel('Описание',{exact:true}).fill('Описание '.repeat(1000));await key.page.setViewportSize({width:390,height:844});await measure(key.page);
 await name(key.page).focus();await key.page.keyboard.press('Tab');assert.equal(await key.page.getByLabel('Описание',{exact:true}).evaluate(el=>el===document.activeElement),true);
 assert.equal(await key.page.getByLabel('Описание',{exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
 await key.page.getByRole('link',{name:'Обзор',exact:true}).click();await key.page.getByRole('button',{name:'Уйти без сохранения'}).click();await key.page.waitForURL('**/account');await key.context.close();results.push('long/mobile/keyboard/confirmed guard PASS');
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/LocationEditor'&&e.type==='story');assert.equal(stories.length,7);
 for(const story of stories){for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(page);await intercept(page,r=>{unexpected.push('story API '+r.request().url());return respond(r,{},418);});
  await page.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');await page.locator('#storybook-root form').waitFor();results.push({story:story.name,width,styles:await measure(page,'#storybook-root form')});
  if(story.name==='Pending')assert.equal(await page.locator('#storybook-root input:disabled,#storybook-root textarea:disabled').count(),7);
  if(story.id.endsWith('--save-failure')){await save(page).click();await page.getByText('Не удалось сохранить локацию',{exact:true}).waitFor();}
  if(story.id.endsWith('--save-success-navigation')){await save(page).click();await page.getByText('Переход выполнен',{exact:true}).waitFor();}
  await page.close();
 }}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('aggregate PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile('memory/verification/0063-K12d-location-form.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected,limitations},null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

```

## Attempt 2 result and attempt 3 remaining stages

Attempt2 completed owner/admin edit payload and desktop/mobile styles, null/limits/linked errors, failure/retry dirty, pending duplicate guard, loading/retry, wrong-role/401/403 and saved-map failure before reaching owner create. Screenshot produced and visually reviewed. An assertion in the asynchronous address route handler terminated Node outside the main try/finally; structured result buffer was lost. These earlier stages are inferred from ordered execution reaching the failing later statement; final aggregate was NOT PASS. Address search unexpectedly requested query `Несохранённый поиск` with correct cityToken while testing draft reset. No source changed. Last allowed attempt3 runs only remaining create/address/keyboard/stories, flushes stages immediately, records unexpected query and continues independent scenarios without treating that query as PASS.

```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {appendFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,LocationEditorResponse,LocationEditorRequest,PublicationResponse,RoomListResponse,CityListResponse,AddressListResponse,SearchCitiesRequest,SearchAddressesRequest} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[],limitations=[];
results.push=(...items)=>{for(const item of items){console.log(JSON.stringify(item));appendFileSync('memory/verification/0063-K12d-location-form.md','\nStage: '+JSON.stringify(item)+'\n');}return Array.prototype.push.apply(results,items);};
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+71234567890',contactEmail:'contact@example.test',telegram:'@location',whatsapp:'+79990000001',website:'https://example.test/'};
const nullContacts=Object.fromEntries(Object.keys(contacts).map(k=>[k,null]));
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const point={longitude:37.62,latitude:55.74};
const address={providerPlaceId:'address1',formatted:'Москва, Лаврушинский переулок, 10',originalPoint:point};
const base=LocationEditorResponse.parse({location:{id:id(1),holdingId:id(2),name:'Локация у метро',description:'Кабинеты для мастеров',contactOverrides:contacts,effectiveContacts:contacts},geography:{city,address,point},mapId:id(4),revision:'a'.repeat(64)});
const cities=CityListResponse.parse({items:[{city,selectionToken:'city-token'}]});
const addresses=AddressListResponse.parse({items:[{city,address,selectionToken:'address-token'}]});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const rooms=RoomListResponse.parse({items:[],total:0});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBuoAAAAASUVORK5CYII=','base64');
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function intercept(page,api){
 await page.route('**/*',async r=>{
  const url=new URL(r.request().url());
  if(url.pathname.startsWith('/api/'))return api(r);
  if(url.origin===origin||url.origin===storyOrigin)return r.continue();
  if(url.hostname==='tile.openstreetmap.org')return r.fulfill({contentType:'image/png',body:png});
  unexpected.push('external '+url.href);return r.abort();
 });
}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const data=structuredClone(options.empty?{...base,location:{...base.location,name:null,description:null,contactOverrides:nullContacts,effectiveContacts:nullContacts}}:base);
 LocationEditorResponse.parse(data);
 const account=AccountResponse.parse({id:id(3),type:options.role??'owner',status:'active',email:'login@example.test'});
 const calls=[],held={};
 await intercept(page,async r=>{
  const req=r.request(),url=new URL(req.url()),path=url.pathname;calls.push({path,method:req.method(),body:req.postDataJSON(),query:url.search});
  if(path==='/api/v1/auth/sessions/current')return respond(r,options.session?{}:account,options.session??200);
  if(req.method()==='GET'&&path.startsWith('/api/v1/location-editor/')){
   assert.equal(path,'/api/v1/location-editor/'+data.location.id);
   if(options.loading){held.get=r;return;}
   if(options.getError){options.getError=false;return respond(r,{},503);}
   return respond(r,LocationEditorResponse.parse(data));
  }
  if(req.method()==='PUT'&&path==='/api/v1/location-editor'){
   const payload=LocationEditorRequest.parse(req.postDataJSON());
   if(options.putError)return respond(r,{},options.putError);
   data.location={...data.location,id:payload.id,holdingId:payload.holdingId,...payload.content,effectiveContacts:{...contacts,...Object.fromEntries(Object.entries(payload.content.contactOverrides).filter(([,v])=>v!==null))}};
   data.revision='b'.repeat(64);
   if(payload.geography)data.geography={city,address,point:payload.geography.point??point};
   LocationEditorResponse.parse(data);
   if(options.pending){held.put=r;return;}
   return respond(r,data);
  }
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/publication')return respond(r,publication);
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/rooms')return respond(r,rooms);
  if(req.method()==='GET'&&path==='/api/v1/locations/'+data.location.id+'/map'){
   assert.equal(url.searchParams.get('revision'),data.mapId);
   return r.fulfill({status:options.mapError?503:200,contentType:'image/png',body:options.mapError?Buffer.alloc(0):png});
  }
  if(req.method()==='POST'&&path==='/api/v1/geography/cities/search'){
   assert.deepEqual(SearchCitiesRequest.parse(req.postDataJSON()),{query:'Москва'});return respond(r,cities);
  }
  if(req.method()==='POST'&&path==='/api/v1/geography/addresses/search'){
   const request=SearchAddressesRequest.parse(req.postDataJSON());assert.equal(request.cityToken,'city-token');if(request.query!=='Лаврушинский')unexpected.push({kind:'address draft query',request});return respond(r,addresses);
  }
  unexpected.push(req.method()+' '+path);return respond(r,{},418);
 });
 const path=options.create?'/holdings/'+id(2)+'/locations/new':'/locations/'+id(1);
 await page.goto(origin+path);return {page,context,calls,held,options,data,path};
}
const name=p=>p.locator('#location-name'),save=p=>p.getByRole('button',{name:'Сохранить',exact:true});
const puts=x=>x.calls.filter(c=>c.method==='PUT');
async function ready(x){await name(x.page).waitFor();}
async function guard(x,calendar=false){
 await x.page.getByRole('link',{name:calendar?'Календарь локации':'Обзор',exact:true}).click();
 const dialog=x.page.getByRole('dialog');await dialog.waitFor();
 assert.equal(await dialog.evaluate(el=>el.contains(document.activeElement)),true);
 await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,x.path);
}
async function measure(page,scope='form'){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const result=await page.locator(scope+' textarea').evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,bg:s.backgroundColor,radius:s.borderRadius,font:s.fontFamily,padding:s.padding};});
 assert.equal(result.radius,'10px');assert.equal(result.color,'rgb(36, 36, 36)');assert.ok(result.font.includes('Segoe UI'));
 const input=await page.locator(scope+' #location-name').evaluate(el=>{const s=getComputedStyle(el);return {padding:s.padding,color:s.color,radius:s.borderRadius};});
 assert.equal(input.radius,'10px');assert.equal(input.color,'rgb(36, 36, 36)');
 return {textarea:result,input};
}
async function selectAddress(x){
 const section=x.page.getByRole('region',{name:'Выбор адреса'});
 await section.locator('input').first().fill('Москва');await guard(x);
 await section.getByRole('button',{name:'Найти город',exact:true}).click();
 await section.getByRole('button',{name:'Москва, Москва — Europe/Moscow',exact:true}).click();
 await section.locator('input').nth(1).fill('Лаврушинский');
 await section.getByRole('button',{name:'Найти адрес',exact:true}).click();
 await section.getByRole('button',{name:address.formatted,exact:true}).click();
 await x.page.locator('.maplibregl-canvas').waitFor();
 await x.page.locator('.maplibregl-marker').waitFor();
 await x.page.getByText('OpenStreetMap',{exact:true}).first().waitFor();
 return section;
}
try{
 for(const role of ['owner','admin']){
  const x=await open({create:true,role,putError:500});try{await ready(x);
  assert.equal(x.calls.filter(c=>c.path.includes('/location-editor/')).length,0);
  assert.equal(await x.page.locator('#location-phone-hint').textContent(),'Сейчас действует: не указан');
  await name(x.page).fill('Созданная локация');await save(x.page).click();await x.page.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,0);
  const section=await selectAddress(x);
  await measure(x.page);
  const marker=x.page.locator('.maplibregl-marker'),box=await marker.boundingBox();
  if(box){await x.page.mouse.move(box.x+box.width/2,box.y+box.height/2);await x.page.mouse.down();await x.page.mouse.move(box.x+box.width/2+35,box.y+box.height/2+20,{steps:10});await x.page.mouse.up();}
  await save(x.page).click();await x.page.getByText('HTTP 500',{exact:true}).first().waitFor();
  const first=puts(x)[0].body;assert.equal(first.revision,null);assert.equal(first.holdingId,id(2));assert.equal(first.geography.selectionToken,'address-token');
  if(first.geography.point.longitude===point.longitude&&first.geography.point.latitude===point.latitude)limitations.push('Marker drag not verified: runtime did not change coordinates');else results.push('marker drag changed point; selection token/city/timezone preserved PASS');
  await section.locator('input').nth(1).fill('Несохранённый поиск');await save(x.page).click();await x.page.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,1);await guard(x);
  await section.locator('input').nth(1).fill('Лаврушинский');await section.getByRole('button',{name:'Найти адрес',exact:true}).click();await section.getByRole('button',{name:address.formatted,exact:true}).click();
  x.options.putError=0;await save(x.page).click();await x.page.waitForURL('**/locations/'+first.id);assert.equal(puts(x)[1].body.id,first.id);assert.equal(puts(x)[1].body.revision,null);
  await x.page.getByRole('link',{name:'Обзор',exact:true}).click();await x.page.waitForURL('**/account');assert.equal(await x.page.getByRole('dialog').count(),0);await x.context.close();results.push(role+' create stable id/search/reset/guard/navigation PASS');
 }catch(e){results.push({scenario:role+' create',FAIL:e.stack});}finally{results.push({role,calls:x.calls});await x.context.close();}
 }
 const key=await open();try{await ready(key);await name(key.page).fill('Длинное '+ 'Л'.repeat(180));await key.page.getByLabel('Описание',{exact:true}).fill('Описание '.repeat(1000));await key.page.setViewportSize({width:390,height:844});await measure(key.page);
 await name(key.page).focus();await key.page.keyboard.press('Tab');assert.equal(await key.page.getByLabel('Описание',{exact:true}).evaluate(el=>el===document.activeElement),true);
 assert.equal(await key.page.getByLabel('Описание',{exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
 await key.page.getByRole('link',{name:'Обзор',exact:true}).click();await key.page.getByRole('button',{name:'Уйти без сохранения'}).click();await key.page.waitForURL('**/account');await key.context.close();results.push('long/mobile/keyboard/confirmed guard PASS');}catch(e){results.push({scenario:'long/keyboard',FAIL:e.stack});}finally{await key.context.close();}
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/LocationEditor'&&e.type==='story');assert.equal(stories.length,7);
 for(const story of stories){for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(page);await intercept(page,r=>{unexpected.push('story API '+r.request().url());return respond(r,{},418);});
  try{await page.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');await page.locator('#storybook-root form').waitFor();results.push({story:story.name,width,styles:await measure(page,'#storybook-root form')});
  if(story.name==='Pending')assert.equal(await page.locator('#storybook-root input:disabled,#storybook-root textarea:disabled').count(),7);
  if(story.id.endsWith('--save-failure')){await save(page).click();await page.getByText('Не удалось сохранить локацию',{exact:true}).waitFor();}
  if(story.id.endsWith('--save-success-navigation')){await save(page).click();await page.getByText('Переход выполнен',{exact:true}).waitFor();}
  }catch(e){results.push({scenario:story.name,width,FAIL:e.stack});}finally{await page.close();}
 }}
 results.push({remainingComplete:true,unexpected,errors,resources,limitations});
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile('memory/verification/0063-K12d-location-form.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected,limitations},null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

```

Stage: "owner create stable id/search/reset/guard/navigation PASS"

Stage: {"role":"owner","calls":[{"path":"/api/v1/auth/sessions/current","method":"GET","body":null,"query":""},{"path":"/api/v1/auth/sessions/current","method":"GET","body":null,"query":""},{"path":"/api/v1/geography/cities/search","method":"POST","body":{"query":"Москва"},"query":""},{"path":"/api/v1/geography/addresses/search","method":"POST","body":{"query":"Лаврушинский","cityToken":"city-token"},"query":""},{"path":"/api/v1/location-editor","method":"PUT","body":{"id":"4f89e2df-b37d-4019-bbf9-f32cbcfef550","holdingId":"00000000-0000-4000-8000-000000000002","revision":null,"content":{"name":"Созданная локация","description":null,"contactOverrides":{"phone":null,"contactEmail":null,"telegram":null,"whatsapp":null,"website":null}},"geography":{"selectionToken":"address-token","point":{"longitude":37.62,"latitude":55.74}}},"query":""},{"path":"/api/v1/geography/addresses/search","method":"POST","body":{"query":"Лаврушинский","cityToken":"city-token"},"query":""},{"path":"/api/v1/location-editor","method":"PUT","body":{"id":"4f89e2df-b37d-4019-bbf9-f32cbcfef550","holdingId":"00000000-0000-4000-8000-000000000002","revision":null,"content":{"name":"Созданная локация","description":null,"contactOverrides":{"phone":null,"contactEmail":null,"telegram":null,"whatsapp":null,"website":null}},"geography":{"selectionToken":"address-token","point":{"longitude":37.62,"latitude":55.74}}},"query":""},{"path":"/api/v1/locations/4f89e2df-b37d-4019-bbf9-f32cbcfef550/map","method":"GET","body":null,"query":"?revision=00000000-0000-4000-8000-000000000004"},{"path":"/api/v1/locations/4f89e2df-b37d-4019-bbf9-f32cbcfef550/publication","method":"GET","body":null,"query":""},{"path":"/api/v1/locations/4f89e2df-b37d-4019-bbf9-f32cbcfef550/rooms","method":"GET","body":null,"query":"?limit=20&offset=0"}]}

Stage: "admin create stable id/search/reset/guard/navigation PASS"

Stage: {"role":"admin","calls":[{"path":"/api/v1/auth/sessions/current","method":"GET","body":null,"query":""},{"path":"/api/v1/auth/sessions/current","method":"GET","body":null,"query":""},{"path":"/api/v1/geography/cities/search","method":"POST","body":{"query":"Москва"},"query":""},{"path":"/api/v1/geography/addresses/search","method":"POST","body":{"query":"Лаврушинский","cityToken":"city-token"},"query":""},{"path":"/api/v1/location-editor","method":"PUT","body":{"id":"e95f49c4-568f-4b52-b59d-c92e61e61d27","holdingId":"00000000-0000-4000-8000-000000000002","revision":null,"content":{"name":"Созданная локация","description":null,"contactOverrides":{"phone":null,"contactEmail":null,"telegram":null,"whatsapp":null,"website":null}},"geography":{"selectionToken":"address-token","point":{"longitude":37.62,"latitude":55.74}}},"query":""},{"path":"/api/v1/geography/addresses/search","method":"POST","body":{"query":"Несохранённый поиск","cityToken":"city-token"},"query":""},{"path":"/api/v1/location-editor","method":"PUT","body":{"id":"e95f49c4-568f-4b52-b59d-c92e61e61d27","holdingId":"00000000-0000-4000-8000-000000000002","revision":null,"content":{"name":"Созданная локация","description":null,"contactOverrides":{"phone":null,"contactEmail":null,"telegram":null,"whatsapp":null,"website":null}},"geography":{"selectionToken":"address-token","point":{"longitude":37.62,"latitude":55.74}}},"query":""},{"path":"/api/v1/locations/e95f49c4-568f-4b52-b59d-c92e61e61d27/map","method":"GET","body":null,"query":"?revision=00000000-0000-4000-8000-000000000004"},{"path":"/api/v1/locations/e95f49c4-568f-4b52-b59d-c92e61e61d27/publication","method":"GET","body":null,"query":""},{"path":"/api/v1/locations/e95f49c4-568f-4b52-b59d-c92e61e61d27/rooms","method":"GET","body":null,"query":"?limit=20&offset=0"}]}

Stage: "long/mobile/keyboard/confirmed guard PASS"

Stage: {"story":"Filled","width":1440,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"12px 13px"},"input":{"padding":"12px 13px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Filled","width":390,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"11px"},"input":{"padding":"11px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"New","width":1440,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"12px 13px"},"input":{"padding":"12px 13px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"New","width":390,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"11px"},"input":{"padding":"11px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"scenario":"Pending","width":1440,"FAIL":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'rgb(119, 119, 119)'\n- 'rgb(36, 36, 36)'\n       ^\n\n    at measure (file:///workspace/[eval1]:97:44)\n    at async file:///workspace/[eval1]:141:179"}

Stage: {"scenario":"Pending","width":390,"FAIL":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'rgb(119, 119, 119)'\n- 'rgb(36, 36, 36)'\n       ^\n\n    at measure (file:///workspace/[eval1]:97:44)\n    at async file:///workspace/[eval1]:141:179"}

Stage: {"story":"Inherited","width":1440,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"12px 13px"},"input":{"padding":"12px 13px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Inherited","width":390,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"11px"},"input":{"padding":"11px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Validation","width":1440,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"12px 13px"},"input":{"padding":"12px 13px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Validation","width":390,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"11px"},"input":{"padding":"11px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Save Failure","width":1440,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"12px 13px"},"input":{"padding":"12px 13px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Save Failure","width":390,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"11px"},"input":{"padding":"11px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Save Success Navigation","width":1440,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"12px 13px"},"input":{"padding":"12px 13px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"story":"Save Success Navigation","width":390,"styles":{"textarea":{"color":"rgb(36, 36, 36)","bg":"rgb(255, 255, 255)","radius":"10px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","padding":"11px"},"input":{"padding":"11px","color":"rgb(36, 36, 36)","radius":"10px"}}}

Stage: {"remainingComplete":true,"unexpected":[{"kind":"address draft query","request":{"query":"Несохранённый поиск","cityToken":"city-token"}}],"errors":[],"resources":[],"limitations":["Marker drag not verified: runtime did not change coordinates","Marker drag not verified: runtime did not change coordinates"]}

## Browser attempt results
{
  "results": [
    "owner create stable id/search/reset/guard/navigation PASS",
    {
      "role": "owner",
      "calls": [
        {
          "path": "/api/v1/auth/sessions/current",
          "method": "GET",
          "body": null,
          "query": ""
        },
        {
          "path": "/api/v1/auth/sessions/current",
          "method": "GET",
          "body": null,
          "query": ""
        },
        {
          "path": "/api/v1/geography/cities/search",
          "method": "POST",
          "body": {
            "query": "Москва"
          },
          "query": ""
        },
        {
          "path": "/api/v1/geography/addresses/search",
          "method": "POST",
          "body": {
            "query": "Лаврушинский",
            "cityToken": "city-token"
          },
          "query": ""
        },
        {
          "path": "/api/v1/location-editor",
          "method": "PUT",
          "body": {
            "id": "4f89e2df-b37d-4019-bbf9-f32cbcfef550",
            "holdingId": "00000000-0000-4000-8000-000000000002",
            "revision": null,
            "content": {
              "name": "Созданная локация",
              "description": null,
              "contactOverrides": {
                "phone": null,
                "contactEmail": null,
                "telegram": null,
                "whatsapp": null,
                "website": null
              }
            },
            "geography": {
              "selectionToken": "address-token",
              "point": {
                "longitude": 37.62,
                "latitude": 55.74
              }
            }
          },
          "query": ""
        },
        {
          "path": "/api/v1/geography/addresses/search",
          "method": "POST",
          "body": {
            "query": "Лаврушинский",
            "cityToken": "city-token"
          },
          "query": ""
        },
        {
          "path": "/api/v1/location-editor",
          "method": "PUT",
          "body": {
            "id": "4f89e2df-b37d-4019-bbf9-f32cbcfef550",
            "holdingId": "00000000-0000-4000-8000-000000000002",
            "revision": null,
            "content": {
              "name": "Созданная локация",
              "description": null,
              "contactOverrides": {
                "phone": null,
                "contactEmail": null,
                "telegram": null,
                "whatsapp": null,
                "website": null
              }
            },
            "geography": {
              "selectionToken": "address-token",
              "point": {
                "longitude": 37.62,
                "latitude": 55.74
              }
            }
          },
          "query": ""
        },
        {
          "path": "/api/v1/locations/4f89e2df-b37d-4019-bbf9-f32cbcfef550/map",
          "method": "GET",
          "body": null,
          "query": "?revision=00000000-0000-4000-8000-000000000004"
        },
        {
          "path": "/api/v1/locations/4f89e2df-b37d-4019-bbf9-f32cbcfef550/publication",
          "method": "GET",
          "body": null,
          "query": ""
        },
        {
          "path": "/api/v1/locations/4f89e2df-b37d-4019-bbf9-f32cbcfef550/rooms",
          "method": "GET",
          "body": null,
          "query": "?limit=20&offset=0"
        }
      ]
    },
    "admin create stable id/search/reset/guard/navigation PASS",
    {
      "role": "admin",
      "calls": [
        {
          "path": "/api/v1/auth/sessions/current",
          "method": "GET",
          "body": null,
          "query": ""
        },
        {
          "path": "/api/v1/auth/sessions/current",
          "method": "GET",
          "body": null,
          "query": ""
        },
        {
          "path": "/api/v1/geography/cities/search",
          "method": "POST",
          "body": {
            "query": "Москва"
          },
          "query": ""
        },
        {
          "path": "/api/v1/geography/addresses/search",
          "method": "POST",
          "body": {
            "query": "Лаврушинский",
            "cityToken": "city-token"
          },
          "query": ""
        },
        {
          "path": "/api/v1/location-editor",
          "method": "PUT",
          "body": {
            "id": "e95f49c4-568f-4b52-b59d-c92e61e61d27",
            "holdingId": "00000000-0000-4000-8000-000000000002",
            "revision": null,
            "content": {
              "name": "Созданная локация",
              "description": null,
              "contactOverrides": {
                "phone": null,
                "contactEmail": null,
                "telegram": null,
                "whatsapp": null,
                "website": null
              }
            },
            "geography": {
              "selectionToken": "address-token",
              "point": {
                "longitude": 37.62,
                "latitude": 55.74
              }
            }
          },
          "query": ""
        },
        {
          "path": "/api/v1/geography/addresses/search",
          "method": "POST",
          "body": {
            "query": "Несохранённый поиск",
            "cityToken": "city-token"
          },
          "query": ""
        },
        {
          "path": "/api/v1/location-editor",
          "method": "PUT",
          "body": {
            "id": "e95f49c4-568f-4b52-b59d-c92e61e61d27",
            "holdingId": "00000000-0000-4000-8000-000000000002",
            "revision": null,
            "content": {
              "name": "Созданная локация",
              "description": null,
              "contactOverrides": {
                "phone": null,
                "contactEmail": null,
                "telegram": null,
                "whatsapp": null,
                "website": null
              }
            },
            "geography": {
              "selectionToken": "address-token",
              "point": {
                "longitude": 37.62,
                "latitude": 55.74
              }
            }
          },
          "query": ""
        },
        {
          "path": "/api/v1/locations/e95f49c4-568f-4b52-b59d-c92e61e61d27/map",
          "method": "GET",
          "body": null,
          "query": "?revision=00000000-0000-4000-8000-000000000004"
        },
        {
          "path": "/api/v1/locations/e95f49c4-568f-4b52-b59d-c92e61e61d27/publication",
          "method": "GET",
          "body": null,
          "query": ""
        },
        {
          "path": "/api/v1/locations/e95f49c4-568f-4b52-b59d-c92e61e61d27/rooms",
          "method": "GET",
          "body": null,
          "query": "?limit=20&offset=0"
        }
      ]
    },
    "long/mobile/keyboard/confirmed guard PASS",
    {
      "story": "Filled",
      "width": 1440,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "12px 13px"
        },
        "input": {
          "padding": "12px 13px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Filled",
      "width": 390,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "11px"
        },
        "input": {
          "padding": "11px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "New",
      "width": 1440,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "12px 13px"
        },
        "input": {
          "padding": "12px 13px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "New",
      "width": 390,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "11px"
        },
        "input": {
          "padding": "11px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "scenario": "Pending",
      "width": 1440,
      "FAIL": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'rgb(119, 119, 119)'\n- 'rgb(36, 36, 36)'\n       ^\n\n    at measure (file:///workspace/[eval1]:97:44)\n    at async file:///workspace/[eval1]:141:179"
    },
    {
      "scenario": "Pending",
      "width": 390,
      "FAIL": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'rgb(119, 119, 119)'\n- 'rgb(36, 36, 36)'\n       ^\n\n    at measure (file:///workspace/[eval1]:97:44)\n    at async file:///workspace/[eval1]:141:179"
    },
    {
      "story": "Inherited",
      "width": 1440,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "12px 13px"
        },
        "input": {
          "padding": "12px 13px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Inherited",
      "width": 390,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "11px"
        },
        "input": {
          "padding": "11px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Validation",
      "width": 1440,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "12px 13px"
        },
        "input": {
          "padding": "12px 13px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Validation",
      "width": 390,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "11px"
        },
        "input": {
          "padding": "11px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Save Failure",
      "width": 1440,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "12px 13px"
        },
        "input": {
          "padding": "12px 13px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Save Failure",
      "width": 390,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "11px"
        },
        "input": {
          "padding": "11px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Save Success Navigation",
      "width": 1440,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "12px 13px"
        },
        "input": {
          "padding": "12px 13px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "story": "Save Success Navigation",
      "width": 390,
      "styles": {
        "textarea": {
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "radius": "10px",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "padding": "11px"
        },
        "input": {
          "padding": "11px",
          "color": "rgb(36, 36, 36)",
          "radius": "10px"
        }
      }
    },
    {
      "remainingComplete": true,
      "unexpected": [
        {
          "kind": "address draft query",
          "request": {
            "query": "Несохранённый поиск",
            "cityToken": "city-token"
          }
        }
      ],
      "errors": [],
      "resources": [],
      "limitations": [
        "Marker drag not verified: runtime did not change coordinates",
        "Marker drag not verified: runtime did not change coordinates"
      ]
    }
  ],
  "unexpected": [
    {
      "kind": "address draft query",
      "request": {
        "query": "Несохранённый поиск",
        "cityToken": "city-token"
      }
    }
  ],
  "errors": [],
  "resources": [],
  "expected": [
    [
      500,
      "http://127.0.0.1:33003/api/v1/location-editor"
    ],
    [
      500,
      "http://127.0.0.1:33003/api/v1/location-editor"
    ]
  ],
  "limitations": [
    "Marker drag not verified: runtime did not change coordinates",
    "Marker drag not verified: runtime did not change coordinates"
  ]
}

## Final source integrity

B04 manifest comparison: {"files": 508, "changed": []}

## Final result and limits

Implementation complete within the six named files; no hooks, API, contracts, router, shared navigation, AddressPicker, PointMap, SavedMap or LocationEditorPage changed by K12d. Full K12 is NOT closed. Address/map visual migration and outer page remain separate work; current concurrent B04 publication/rooms changes belong to their respective owners.

- Shared coordinator check2/web/Storybook PASS: memory/verification/0063-B04.md. K12d ran only scoped Prettier and scoped git diff --check, both PASS.
- Attempt1 harness label selector failure before scenarios; attempt2 reached owner create after earlier edit/validation/failure/pending/auth/map stages. The latter earlier stages completed by ordered control flow, but their structured in-memory result buffer was lost when an asynchronous route assertion terminated Node. Do not describe attempt2 as aggregate PASS.
- Attempt3 ran affected/remaining stages only. Owner and admin create with valid distinct actor/holding/location identifiers: stable generated id, revision:null, exact PUT target, cityToken/selectionToken, failed save retains dirty, incomplete draft blocks further PUT, retry and real navigation to /locations/:id, then clean navigation PASS. Raw calls retained above.
- Long description/name, 390px no overflow, keyboard Tab/focus-visible, confirmed/cancelled guard and actual navigation PASS in attempt3. Desktop screenshot .cache/plan0063/K12d-location-form.png visually reviewed via SSH image bytes; fields/labels/spacing intact. Blank saved-map pixels are the deliberately mocked image fixture, not real map rendering.
- Seven stories render their production form. Twelve of fourteen desktop/mobile style checks PASS; both Pending checks stop on the harness incorrectly expecting enabled color rgb(36,36,36), whereas actual rgb(119,119,119) matches the source disabled style. This is a harness defect, not evidence of a product defect; Pending Storybook completion remains NOT VERIFIED. App pending/duplicate PUT stage was reached and completed before attempt2's later address failure, as qualified above.
- Marker drag was attempted in owner/admin create but coordinates did not change: drag runtime NOT VERIFIED. Selection-token payload and unchanged city/timezone fixtures were preserved; do not claim drag PASS by reading code.
- Address query observation: attempt3 owner second search sent Лаврушинский; admin sent Несохранённый поиск with the correct cityToken. The schema accepted both. The capture does not establish an unexpected automatic request or a product bug: the probe includes an explicit second search and input updates with asynchronous rendering. Exact trigger/query association remains unresolved for K12e/K19. Attempt2's hard-coded first-query assertion was too narrow for subsequent draft states. No hook fix or workaround was made.
- Attempt3 unexpected JS errors0, resource errors0; expected HTTP500 fixture failures logged. API routes and all external requests intercepted before navigation. Mock permissions verify frontend guards only, not backend enforcement.
- Three browser attempts consumed; no fourth run and no weakened assertion presented as PASS. Overall browser aggregate is NOT VERIFIED because of Pending story completion, drag and query-stage ambiguity. No live backend/API/geocoder/DB writes, dependencies/config changes, new tests/scripts, commit/push.
- Final B04 manifest comparison: 508/508 unchanged. Scoped git diff --check PASS; untracked report whitespace/final-newline checked separately.

Artifacts on local: /home/vladimir/Documents/TakeRoom/prog/memory/verification/0063-K12d-location-form.md and /home/vladimir/Documents/TakeRoom/prog/.cache/plan0063/K12d-location-form.png.
