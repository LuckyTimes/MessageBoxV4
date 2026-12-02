# K12e — Location geography

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. Direct SSH, shell=/bin/sh login=false; Make/Docker only. Six scoped source files changed; stories unchanged. Hooks/API/contracts/K12d preserved. Scoped prettier and diff --check PASS. B05 shared check2/web/Storybook PASS (coordinator), 516 source files digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. Source frozen. K12d three harness failures and Pending story aggregate limitation remain historical, not automatically closed.

## Exact inline browser script
Run via direct SSH cd project then make -C prog sh; stdin node --input-type=module. API and external requests intercepted, no live writes.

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
const count=(x,kind)=>x.calls.filter(c=>c.path.endsWith('/'+kind+'/search')).length;
async function ready(x){await name(x.page).waitFor();}
async function guard(x,confirm=false){
 await x.page.getByRole('link',{name:x.options.create?'Обзор':'Календарь локации',exact:true}).click();
 const d=x.page.getByRole('dialog');await d.waitFor();assert.equal(await d.evaluate(el=>el.contains(document.activeElement)),true);
 await x.page.getByRole('button',{name:confirm?'Уйти без сохранения':'Остаться и продолжить'}).click();
 if(!confirm)assert.equal(new URL(x.page.url()).pathname,x.path);
}
async function pickCity(x){
 const p=x.page;await p.getByLabel('Город',{exact:true}).fill('Москва');
 await p.getByRole('button',{name:'Найти город',exact:true}).click();
 await p.getByRole('button',{name:city.name+', '+city.region+' — '+city.timezone,exact:true}).click();
}
async function pickAddress(x){
 const p=x.page;await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');
 const before=count(x,'addresses');await p.getByRole('button',{name:'Найти адрес',exact:true}).click();
 await p.waitForFunction(()=>!document.querySelector('button[aria-busy="true"]'));
 assert.equal(count(x,'addresses'),before+1);
 await p.getByRole('button',{name:address.formatted,exact:true}).click();
 await p.locator('.maplibregl-canvas').waitFor();await p.locator('.maplibregl-marker').waitFor();
}
async function measure(p){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 return p.getByLabel('Город',{exact:true}).evaluate(el=>{const s=getComputedStyle(el);return {radius:s.borderRadius,color:s.color,font:s.fontFamily};});
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await ready(x);
  await x.page.getByRole('link',{name:'Календарь локации'}).waitFor();
  assert.equal(await x.page.getByRole('link',{name:'Календарь локации'}).getAttribute('href'),'/locations/'+id(1)+'/calendar');
  await x.page.getByRole('img',{name:'Сохранённая карта локации'}).waitFor();
  await name(x.page).fill('Без изменения адреса');await save(x.page).click();
  await x.page.getByText('Локация сохранена',{exact:true}).waitFor();
  assert.equal(puts(x)[0].body.geography,undefined);assert.equal(puts(x)[0].body.revision,'a'.repeat(64));
  assert.ok(x.calls.some(c=>c.path.endsWith('/rooms')));assert.ok(x.calls.some(c=>c.path.endsWith('/publication')));
  await x.context.close();results.push(role+' unchanged edit/slots PASS');
 }
 for(const role of ['owner','admin']){
  const x=await open({create:true,role,putError:500});await ready(x);const p=x.page;
  assert.equal(await p.getByRole('link',{name:'Календарь локации'}).count(),0);
  assert.equal(x.calls.filter(c=>c.path.endsWith('/rooms')||c.path.endsWith('/publication')).length,0);
  await name(p).fill('Локация адресной проверки');
  await p.getByLabel('Город',{exact:true}).fill('Мо');assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).isDisabled(),true);assert.equal(count(x,'cities'),0);
  await guard(x);await pickCity(x);await p.getByLabel('Адрес',{exact:true}).fill('Ла');assert.equal(await p.getByRole('button',{name:'Найти адрес',exact:true}).isDisabled(),true);assert.equal(count(x,'addresses'),0);
  await pickAddress(x);await guard(x);
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});results.push({role,width,styles:await measure(p)});}
  await p.setViewportSize({width:1440,height:1000});
  const marker=p.locator('.maplibregl-marker');await marker.scrollIntoViewIfNeeded();
  const box=await marker.boundingBox();assert.ok(box);
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+80,box.y+box.height/2-30,{steps:20});await p.mouse.up();
  await save(p).click();await p.getByText('HTTP 500',{exact:true}).first().waitFor();
  const first=puts(x)[0].body;assert.equal(first.geography.selectionToken,'address-token');assert.equal(first.holdingId,id(2));assert.equal(first.revision,null);
  assert.notDeepEqual(first.geography.point,point);results.push({role,dragPoint:first.geography.point,token:first.geography.selectionToken});
  await guard(x);
  // A repeated explicit query must invalidate the selected token before any result is selected.
  const before=count(x,'addresses');await p.getByRole('button',{name:'Найти адрес',exact:true}).click();
  await p.waitForFunction(()=>!document.querySelector('button[aria-busy="true"]'));assert.equal(count(x,'addresses'),before+1);
  assert.equal(await p.locator('.maplibregl-marker').count(),0);
  await save(p).click();await p.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,1);
  await p.getByRole('button',{name:address.formatted,exact:true}).click();await p.locator('.maplibregl-marker').waitFor();
  await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский изменён');assert.equal(await p.locator('.maplibregl-marker').count(),0);
  await save(p).click();assert.equal(puts(x).length,1);await pickAddress(x);
  await p.getByLabel('Город',{exact:true}).fill('Москва изменена');assert.equal(await p.getByLabel('Адрес',{exact:true}).count(),0);assert.equal(await p.locator('.maplibregl-marker').count(),0);
  await pickCity(x);await pickAddress(x);
  if(role==='owner'){await p.locator('.maplibregl-marker').scrollIntoViewIfNeeded();await p.screenshot({path:'.cache/plan0063/K12e-location-geography.png',fullPage:true});}
  x.options.putError=0;x.options.pending=true;await save(p).click();await p.locator('form button[aria-busy="true"]').waitFor();
  assert.equal(await p.getByLabel('Город',{exact:true}).isDisabled(),true);assert.equal(await p.getByRole('button',{name:'Найти адрес',exact:true}).isDisabled(),true);
  await p.locator('form').evaluate(el=>el.requestSubmit());assert.equal(puts(x).length,2);
  assert.equal(puts(x)[1].body.id,first.id);assert.deepEqual(puts(x)[1].body.geography,{selectionToken:'address-token',point});
  await respond(x.held.put,x.data);await p.waitForURL('**/locations/'+first.id);
  await p.getByRole('link',{name:'Обзор',exact:true}).click();await p.waitForURL('**/account');assert.equal(await p.getByRole('dialog').count(),0);
  await x.context.close();results.push(role+' create/search/reset/drag/guard/pending/stable-id/save PASS');
 }
 for(const opts of [{role:'practitioner'},{session:401},{session:403}]){
  const x=await open(opts);if(opts.session===401)await x.page.waitForURL('**/login**');else await x.page.getByText('Доступ запрещён',{exact:true}).waitFor();
  assert.equal(await name(x.page).count(),0);await x.context.close();
 }results.push('wrong role/401/403 PASS (mock frontend only)');
 const retry=await open({getError:true});await retry.page.getByText('Локация недоступна',{exact:true}).waitFor();await retry.page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(retry);await retry.context.close();results.push('editor retry PASS');
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));
 for(const story of Object.values(index.entries).filter(e=>e.title==='TakeRoom/LocationSavedMap'&&e.type==='story')){
  const p=await browser.newPage();observe(p);let requests=0;
  await intercept(p,r=>{requests++;const u=new URL(r.request().url());assert.equal(u.searchParams.get('revision'),id(2));assert.equal(u.pathname,'/api/v1/locations/'+(story.name==='Unavailable'?id(3):id(1))+'/map');return r.fulfill({status:story.name==='Unavailable'?503:200,contentType:'image/png',body:png});});
  await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');
  if(story.name==='Missing'){await p.locator('#storybook-root').waitFor();assert.equal(await p.locator('figure').count(),0);assert.equal(requests,0);}
  else{
   await p.getByRole('img',{name:'Сохранённая карта локации'}).waitFor();
   if(story.name==='Unavailable')await p.getByRole('alert').waitFor();else await p.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0);
   for(const width of [1440,390]){await p.setViewportSize({width,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
   assert.equal(await p.getByRole('link').count(),2);assert.equal(requests,1);
  }
  await p.close();results.push('saved story '+story.name+' PASS');
 }
 const story=Object.values(index.entries).find(e=>e.title==='TakeRoom/LocationAddress'&&e.name==='Empty');
 const p=await browser.newPage();observe(p);const requests=[];let mode='pending',held;
 await intercept(p,async r=>{
  const u=new URL(r.request().url()),b=r.request().postDataJSON();requests.push({path:u.pathname,body:b});
  if(u.pathname.endsWith('/cities/search'))SearchCitiesRequest.parse(b);else if(u.pathname.endsWith('/addresses/search'))SearchAddressesRequest.parse(b);else{unexpected.push(u.pathname);return respond(r,{},418);}
  if(mode==='pending'){held=r;return;}
  if(mode==='error')return respond(r,{},503);
  return respond(r,mode==='empty'?{items:[]}:u.pathname.endsWith('/cities/search')?cities:addresses);
 });
 await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');
 await p.getByLabel('Город',{exact:true}).fill('Москва');assert.equal(requests.length,0);
 await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.locator('button[aria-busy="true"]').waitFor();assert.equal(requests.length,1);
 await respond(held,{items:[]});await p.getByText('Города не найдены',{exact:true}).waitFor();
 mode='error';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('alert').waitFor();
 mode='success';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('button',{name:city.name+', '+city.region+' — '+city.timezone,exact:true}).click();
 await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');mode='pending';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.locator('button[aria-busy="true"]').waitFor();await respond(held,{items:[]});await p.getByText('Адреса не найдены',{exact:true}).waitFor();
 mode='error';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.getByRole('alert').waitFor();
 mode='success';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.getByRole('button',{name:address.formatted,exact:true}).click();await p.locator('.maplibregl-marker').waitFor();
 for(const r of requests)assert.deepEqual(r.body,r.path.endsWith('/cities/search')?{query:'Москва'}:{query:'Лаврушинский',cityToken:'city-token'});
 await p.setViewportSize({width:390,height:844});results.push({story:'Empty',styles:await measure(p)});
 await p.getByLabel('Город',{exact:true}).focus();await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).evaluate(el=>el===document.activeElement),true);
 assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
 await p.close();results.push('story city/address explicit/pending/empty/error/retry exact payload + keyboard PASS');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('aggregate PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile('memory/verification/0063-K12e-location-geography.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected,limitations},null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

```

## Browser attempt results
{
  "results": [
    "owner unchanged edit/slots PASS",
    "admin unchanged edit/slots PASS",
    {
      "role": "owner",
      "width": 1440,
      "styles": {
        "radius": "10px",
        "color": "rgb(36, 36, 36)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
      }
    },
    {
      "FAIL": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\nfalse !== true\n\n    at measure (file:///workspace/[eval1]:108:9)\n    at async file:///workspace/[eval1]:131:127"
    }
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [],
  "limitations": []
}

## Read-only diagnostic script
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
const count=(x,kind)=>x.calls.filter(c=>c.path.endsWith('/'+kind+'/search')).length;
async function ready(x){await name(x.page).waitFor();}
async function guard(x,confirm=false){
 await x.page.getByRole('link',{name:x.options.create?'Обзор':'Календарь локации',exact:true}).click();
 const d=x.page.getByRole('dialog');await d.waitFor();assert.equal(await d.evaluate(el=>el.contains(document.activeElement)),true);
 await x.page.getByRole('button',{name:confirm?'Уйти без сохранения':'Остаться и продолжить'}).click();
 if(!confirm)assert.equal(new URL(x.page.url()).pathname,x.path);
}
async function pickCity(x){
 const p=x.page;await p.getByLabel('Город',{exact:true}).fill('Москва');
 await p.getByRole('button',{name:'Найти город',exact:true}).click();
 await p.getByRole('button',{name:city.name+', '+city.region+' — '+city.timezone,exact:true}).click();
}
async function pickAddress(x){
 const p=x.page;await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');
 const before=count(x,'addresses');await p.getByRole('button',{name:'Найти адрес',exact:true}).click();
 await p.waitForFunction(()=>!document.querySelector('button[aria-busy="true"]'));
 assert.equal(count(x,'addresses'),before+1);
 await p.getByRole('button',{name:address.formatted,exact:true}).click();
 await p.locator('.maplibregl-canvas').waitFor();await p.locator('.maplibregl-marker').waitFor();
}
async function measure(p){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 return p.getByLabel('Город',{exact:true}).evaluate(el=>{const s=getComputedStyle(el);return {radius:s.borderRadius,color:s.color,font:s.fontFamily};});
}
try{
 const x=await open({create:true});await ready(x);await pickCity(x);await pickAddress(x);
 await x.page.setViewportSize({width:390,height:844});
 await x.page.waitForTimeout(400);
 results.push(await x.page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,els:[...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,cls:e.className,w:e.getBoundingClientRect().width,x:e.getBoundingClientRect().x,sw:e.scrollWidth})).filter(e=>e.w>innerWidth||e.x+e.w>innerWidth+1)})));
 await x.page.screenshot({path:'.cache/plan0063/K12e-location-geography.png',fullPage:true});
 console.log(JSON.stringify(results));
}finally{
 await appendFile('memory/verification/0063-K12e-location-geography.md','\n## Overflow diagnosis\n'+JSON.stringify(results,null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}
```

## Overflow diagnosis
[
  {
    "width": 390,
    "scroll": 816,
    "els": [
      {
        "tag": "P",
        "cls": "_note_qvi1z_9",
        "w": 800,
        "x": 16,
        "sw": 800
      },
      {
        "tag": "DIV",
        "cls": "_alert_lsulv_1",
        "w": 800,
        "x": 16,
        "sw": 798
      },
      {
        "tag": "DIV",
        "cls": "_content_lsulv_27",
        "w": 727,
        "x": 70,
        "sw": 727
      },
      {
        "tag": "DIV",
        "cls": "",
        "w": 727,
        "x": 70,
        "sw": 727
      },
      {
        "tag": "DIV",
        "cls": "_map_qvi1z_35 maplibregl-map",
        "w": 800,
        "x": 16,
        "sw": 800
      },
      {
        "tag": "DIV",
        "cls": "maplibregl-canvas-container maplibregl-interactive maplibregl-touch-drag-pan maplibregl-touch-zoom-rotate",
        "w": 800,
        "x": 16,
        "sw": 800
      },
      {
        "tag": "CANVAS",
        "cls": "maplibregl-canvas",
        "w": 800,
        "x": 16,
        "sw": 800
      },
      {
        "tag": "DIV",
        "cls": "maplibregl-marker maplibregl-marker-anchor-center maplibregl-marker-draggable",
        "w": 27,
        "x": 402.5,
        "sw": 27
      },
      {
        "tag": "svg",
        "cls": {},
        "w": 27,
        "x": 402.5,
        "sw": 27
      },
      {
        "tag": "g",
        "cls": {},
        "w": 27,
        "x": 402.5,
        "sw": 0
      },
      {
        "tag": "g",
        "cls": {},
        "w": 21,
        "x": 405.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 21,
        "x": 405.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 21,
        "x": 405.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 19,
        "x": 406.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 17,
        "x": 407.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 15,
        "x": 408.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 13,
        "x": 409.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 11,
        "x": 410.5,
        "sw": 0
      },
      {
        "tag": "ellipse",
        "cls": {},
        "w": 9,
        "x": 411.5,
        "sw": 0
      },
      {
        "tag": "g",
        "cls": {},
        "w": 27,
        "x": 402.5,
        "sw": 0
      },
      {
        "tag": "path",
        "cls": {},
        "w": 27,
        "x": 402.5,
        "sw": 0
      },
      {
        "tag": "g",
        "cls": {},
        "w": 27,
        "x": 402.5,
        "sw": 0
      },
      {
        "tag": "path",
        "cls": {},
        "w": 27,
        "x": 402.5,
        "sw": 0
      },
      {
        "tag": "g",
        "cls": {},
        "w": 0,
        "x": 408.5,
        "sw": 0
      },
      {
        "tag": "g",
        "cls": {},
        "w": 11,
        "x": 410.5,
        "sw": 0
      },
      {
        "tag": "circle",
        "cls": {},
        "w": 11,
        "x": 410.5,
        "sw": 0
      },
      {
        "tag": "circle",
        "cls": {},
        "w": 11,
        "x": 410.5,
        "sw": 0
      },
      {
        "tag": "DIV",
        "cls": "maplibregl-control-container",
        "w": 800,
        "x": 16,
        "sw": 800
      },
      {
        "tag": "DIV",
        "cls": "maplibregl-ctrl-top-right ",
        "w": 0,
        "x": 816,
        "sw": 0
      },
      {
        "tag": "DIV",
        "cls": "maplibregl-ctrl-bottom-right ",
        "w": 172.9375,
        "x": 643.0625,
        "sw": 173
      },
      {
        "tag": "DETAILS",
        "cls": "maplibregl-ctrl maplibregl-ctrl-attrib",
        "w": 172.9375,
        "x": 643.0625,
        "sw": 173
      },
      {
        "tag": "DIV",
        "cls": "maplibregl-ctrl-attrib-inner",
        "w": 162.9375,
        "x": 648.0625,
        "sw": 163
      },
      {
        "tag": "A",
        "cls": "",
        "w": 84.71875,
        "x": 660.25,
        "sw": 0
      }
    ]
  }
]

## Attempt 2 independent behavior; known mobile overflow recorded, not passed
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
const count=(x,kind)=>x.calls.filter(c=>c.path.endsWith('/'+kind+'/search')).length;
async function ready(x){await name(x.page).waitFor();}
async function guard(x,confirm=false){
 await x.page.getByRole('link',{name:x.options.create?'Обзор':'Календарь локации',exact:true}).click();
 const d=x.page.getByRole('dialog');await d.waitFor();assert.equal(await d.evaluate(el=>el.contains(document.activeElement)),true);
 await x.page.getByRole('button',{name:confirm?'Уйти без сохранения':'Остаться и продолжить'}).click();
 if(!confirm)assert.equal(new URL(x.page.url()).pathname,x.path);
}
async function pickCity(x){
 const p=x.page;await p.getByLabel('Город',{exact:true}).fill('Москва');
 await p.getByRole('button',{name:'Найти город',exact:true}).click();
 await p.getByRole('button',{name:city.name+', '+city.region+' — '+city.timezone,exact:true}).click();
}
async function pickAddress(x){
 const p=x.page;await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');
 const before=count(x,'addresses');await p.getByRole('button',{name:'Найти адрес',exact:true}).click();
 await p.waitForFunction(()=>!document.querySelector('button[aria-busy="true"]'));
 assert.equal(count(x,'addresses'),before+1);
 await p.getByRole('button',{name:address.formatted,exact:true}).click();
 await p.locator('.maplibregl-canvas').waitFor();await p.locator('.maplibregl-marker').waitFor();
}
async function measure(p){
 if(!await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))limitations.push('Known mobile grid overflow awaiting correction');
 return p.getByLabel('Город',{exact:true}).evaluate(el=>{const s=getComputedStyle(el);return {radius:s.borderRadius,color:s.color,font:s.fontFamily};});
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await ready(x);
  await x.page.getByRole('link',{name:'Календарь локации'}).waitFor();
  assert.equal(await x.page.getByRole('link',{name:'Календарь локации'}).getAttribute('href'),'/locations/'+id(1)+'/calendar');
  await x.page.getByRole('img',{name:'Сохранённая карта локации'}).waitFor();
  await name(x.page).fill('Без изменения адреса');await save(x.page).click();
  await x.page.getByText('Локация сохранена',{exact:true}).waitFor();
  assert.equal(puts(x)[0].body.geography,undefined);assert.equal(puts(x)[0].body.revision,'a'.repeat(64));
  assert.ok(x.calls.some(c=>c.path.endsWith('/rooms')));assert.ok(x.calls.some(c=>c.path.endsWith('/publication')));
  await x.context.close();results.push(role+' unchanged edit/slots PASS');
 }
 for(const role of ['owner','admin']){
  const x=await open({create:true,role,putError:500});await ready(x);const p=x.page;
  assert.equal(await p.getByRole('link',{name:'Календарь локации'}).count(),0);
  assert.equal(x.calls.filter(c=>c.path.endsWith('/rooms')||c.path.endsWith('/publication')).length,0);
  await name(p).fill('Локация адресной проверки');
  await p.getByLabel('Город',{exact:true}).fill('Мо');assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).isDisabled(),true);assert.equal(count(x,'cities'),0);
  await guard(x);await pickCity(x);await p.getByLabel('Адрес',{exact:true}).fill('Ла');assert.equal(await p.getByRole('button',{name:'Найти адрес',exact:true}).isDisabled(),true);assert.equal(count(x,'addresses'),0);
  await pickAddress(x);await guard(x);
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});results.push({role,width,styles:await measure(p)});}
  await p.setViewportSize({width:1440,height:1000});
  const marker=p.locator('.maplibregl-marker');await marker.scrollIntoViewIfNeeded();
  const box=await marker.boundingBox();assert.ok(box);
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+80,box.y+box.height/2-30,{steps:20});await p.mouse.up();
  await save(p).click();await p.getByText('HTTP 500',{exact:true}).first().waitFor();
  const first=puts(x)[0].body;assert.equal(first.geography.selectionToken,'address-token');assert.equal(first.holdingId,id(2));assert.equal(first.revision,null);
  assert.notDeepEqual(first.geography.point,point);results.push({role,dragPoint:first.geography.point,token:first.geography.selectionToken});
  await guard(x);
  // A repeated explicit query must invalidate the selected token before any result is selected.
  const before=count(x,'addresses');await p.getByRole('button',{name:'Найти адрес',exact:true}).click();
  await p.waitForFunction(()=>!document.querySelector('button[aria-busy="true"]'));assert.equal(count(x,'addresses'),before+1);
  assert.equal(await p.locator('.maplibregl-marker').count(),0);
  await save(p).click();await p.getByText('Выберите адрес из результатов поиска.',{exact:true}).waitFor();assert.equal(puts(x).length,1);
  await p.getByRole('button',{name:address.formatted,exact:true}).click();await p.locator('.maplibregl-marker').waitFor();
  await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский изменён');assert.equal(await p.locator('.maplibregl-marker').count(),0);
  await save(p).click();assert.equal(puts(x).length,1);await pickAddress(x);
  await p.getByLabel('Город',{exact:true}).fill('Москва изменена');assert.equal(await p.getByLabel('Адрес',{exact:true}).count(),0);assert.equal(await p.locator('.maplibregl-marker').count(),0);
  await pickCity(x);await pickAddress(x);
  if(role==='owner'){await p.locator('.maplibregl-marker').scrollIntoViewIfNeeded();await p.screenshot({path:'.cache/plan0063/K12e-location-geography.png',fullPage:true});}
  x.options.putError=0;x.options.pending=true;await save(p).click();await p.locator('form button[aria-busy="true"]').waitFor();
  assert.equal(await p.getByLabel('Город',{exact:true}).isDisabled(),true);assert.equal(await p.getByRole('button',{name:'Найти адрес',exact:true}).isDisabled(),true);
  await p.locator('form').evaluate(el=>el.requestSubmit());assert.equal(puts(x).length,2);
  assert.equal(puts(x)[1].body.id,first.id);assert.deepEqual(puts(x)[1].body.geography,{selectionToken:'address-token',point});
  await respond(x.held.put,x.data);await p.waitForURL('**/locations/'+first.id);
  await p.getByRole('link',{name:'Обзор',exact:true}).click();await p.waitForURL('**/account');assert.equal(await p.getByRole('dialog').count(),0);
  await x.context.close();results.push(role+' create/search/reset/drag/guard/pending/stable-id/save PASS');
 }
 for(const opts of [{role:'practitioner'},{session:401},{session:403}]){
  const x=await open(opts);if(opts.session===401)await x.page.waitForURL('**/login**');else await x.page.getByText('Доступ запрещён',{exact:true}).waitFor();
  assert.equal(await name(x.page).count(),0);await x.context.close();
 }results.push('wrong role/401/403 PASS (mock frontend only)');
 const retry=await open({getError:true});await retry.page.getByText('Локация недоступна',{exact:true}).waitFor();await retry.page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(retry);await retry.context.close();results.push('editor retry PASS');
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));
 for(const story of Object.values(index.entries).filter(e=>e.title==='TakeRoom/LocationSavedMap'&&e.type==='story')){
  const p=await browser.newPage();observe(p);let requests=0;
  await intercept(p,r=>{requests++;const u=new URL(r.request().url());assert.equal(u.searchParams.get('revision'),id(2));assert.equal(u.pathname,'/api/v1/locations/'+(story.name==='Unavailable'?id(3):id(1))+'/map');return r.fulfill({status:story.name==='Unavailable'?503:200,contentType:'image/png',body:png});});
  await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');
  if(story.name==='Missing'){await p.locator('#storybook-root').waitFor();assert.equal(await p.locator('figure').count(),0);assert.equal(requests,0);}
  else{
   await p.getByRole('img',{name:'Сохранённая карта локации'}).waitFor();
   if(story.name==='Unavailable')await p.getByRole('alert').waitFor();else await p.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0);
   for(const width of [1440,390]){await p.setViewportSize({width,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
   assert.equal(await p.getByRole('link').count(),2);assert.equal(requests,1);
  }
  await p.close();results.push('saved story '+story.name+' PASS');
 }
 const story=Object.values(index.entries).find(e=>e.title==='TakeRoom/LocationAddress'&&e.name==='Empty');
 const p=await browser.newPage();observe(p);const requests=[];let mode='pending',held;
 await intercept(p,async r=>{
  const u=new URL(r.request().url()),b=r.request().postDataJSON();requests.push({path:u.pathname,body:b});
  if(u.pathname.endsWith('/cities/search'))SearchCitiesRequest.parse(b);else if(u.pathname.endsWith('/addresses/search'))SearchAddressesRequest.parse(b);else{unexpected.push(u.pathname);return respond(r,{},418);}
  if(mode==='pending'){held=r;return;}
  if(mode==='error')return respond(r,{},503);
  return respond(r,mode==='empty'?{items:[]}:u.pathname.endsWith('/cities/search')?cities:addresses);
 });
 await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');
 await p.getByLabel('Город',{exact:true}).fill('Москва');assert.equal(requests.length,0);
 await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.locator('button[aria-busy="true"]').waitFor();assert.equal(requests.length,1);
 await respond(held,{items:[]});await p.getByText('Города не найдены',{exact:true}).waitFor();
 mode='error';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('alert').waitFor();
 mode='success';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('button',{name:city.name+', '+city.region+' — '+city.timezone,exact:true}).click();
 await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');mode='pending';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.locator('button[aria-busy="true"]').waitFor();await respond(held,{items:[]});await p.getByText('Адреса не найдены',{exact:true}).waitFor();
 mode='error';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.getByRole('alert').waitFor();
 mode='success';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.getByRole('button',{name:address.formatted,exact:true}).click();await p.locator('.maplibregl-marker').waitFor();
 for(const r of requests)assert.deepEqual(r.body,r.path.endsWith('/cities/search')?{query:'Москва'}:{query:'Лаврушинский',cityToken:'city-token'});
 await p.setViewportSize({width:390,height:844});results.push({story:'Empty',styles:await measure(p)});
 await p.getByLabel('Город',{exact:true}).focus();await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).evaluate(el=>el===document.activeElement),true);
 assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
 await p.close();results.push('story city/address explicit/pending/empty/error/retry exact payload + keyboard PASS');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('aggregate PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile('memory/verification/0063-K12e-location-geography.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected,limitations},null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

```

## Browser attempt results
{
  "results": [
    "owner unchanged edit/slots PASS",
    "admin unchanged edit/slots PASS",
    {
      "role": "owner",
      "width": 1440,
      "styles": {
        "radius": "10px",
        "color": "rgb(36, 36, 36)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
      }
    },
    {
      "role": "owner",
      "width": 390,
      "styles": {
        "radius": "10px",
        "color": "rgb(36, 36, 36)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
      }
    },
    {
      "role": "owner",
      "dragPoint": {
        "longitude": 37.621716613768626,
        "latitude": 55.74036238568846
      },
      "token": "address-token"
    },
    "owner create/search/reset/drag/guard/pending/stable-id/save PASS",
    {
      "role": "admin",
      "width": 1440,
      "styles": {
        "radius": "10px",
        "color": "rgb(36, 36, 36)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
      }
    },
    {
      "role": "admin",
      "width": 390,
      "styles": {
        "radius": "10px",
        "color": "rgb(36, 36, 36)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
      }
    },
    {
      "role": "admin",
      "dragPoint": {
        "longitude": 37.621716613768626,
        "latitude": 55.74036238568846
      },
      "token": "address-token"
    },
    "admin create/search/reset/drag/guard/pending/stable-id/save PASS",
    "wrong role/401/403 PASS (mock frontend only)",
    "editor retry PASS",
    "saved story Saved PASS",
    {
      "FAIL": "locator.waitFor: Timeout 30000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-root') to be visible\n    3 × locator resolved to hidden <div id=\"storybook-root\"></div>\n    60 × locator resolved to hidden <div id=\"storybook-root\">…</div>\n\n    at /workspace/[eval1]:169:65"
    }
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      500,
      "http://127.0.0.1:36861/api/v1/location-editor"
    ],
    [
      500,
      "http://127.0.0.1:36861/api/v1/location-editor"
    ],
    [
      401,
      "http://127.0.0.1:36861/api/v1/auth/sessions/current"
    ],
    [
      401,
      "http://127.0.0.1:36861/api/v1/auth/sessions/current"
    ],
    [
      403,
      "http://127.0.0.1:36861/api/v1/auth/sessions/current"
    ],
    [
      503,
      "http://127.0.0.1:36861/api/v1/location-editor/00000000-0000-4000-8000-000000000001"
    ]
  ],
  "limitations": [
    "Known mobile grid overflow awaiting correction",
    "Known mobile grid overflow awaiting correction"
  ]
}

## Attempt 3 remaining stories only
Attempt 2 Missing story is correctly empty/hidden; harness now waits attached. No source change. Prior successes retained.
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
const count=(x,kind)=>x.calls.filter(c=>c.path.endsWith('/'+kind+'/search')).length;
async function ready(x){await name(x.page).waitFor();}
async function guard(x,confirm=false){
 await x.page.getByRole('link',{name:x.options.create?'Обзор':'Календарь локации',exact:true}).click();
 const d=x.page.getByRole('dialog');await d.waitFor();assert.equal(await d.evaluate(el=>el.contains(document.activeElement)),true);
 await x.page.getByRole('button',{name:confirm?'Уйти без сохранения':'Остаться и продолжить'}).click();
 if(!confirm)assert.equal(new URL(x.page.url()).pathname,x.path);
}
async function pickCity(x){
 const p=x.page;await p.getByLabel('Город',{exact:true}).fill('Москва');
 await p.getByRole('button',{name:'Найти город',exact:true}).click();
 await p.getByRole('button',{name:city.name+', '+city.region+' — '+city.timezone,exact:true}).click();
}
async function pickAddress(x){
 const p=x.page;await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');
 const before=count(x,'addresses');await p.getByRole('button',{name:'Найти адрес',exact:true}).click();
 await p.waitForFunction(()=>!document.querySelector('button[aria-busy="true"]'));
 assert.equal(count(x,'addresses'),before+1);
 await p.getByRole('button',{name:address.formatted,exact:true}).click();
 await p.locator('.maplibregl-canvas').waitFor();await p.locator('.maplibregl-marker').waitFor();
}
async function measure(p){
 if(!await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))limitations.push('Known mobile grid overflow awaiting correction');
 return p.getByLabel('Город',{exact:true}).evaluate(el=>{const s=getComputedStyle(el);return {radius:s.borderRadius,color:s.color,font:s.fontFamily};});
}
try{
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));
 for(const story of Object.values(index.entries).filter(e=>e.title==='TakeRoom/LocationSavedMap'&&e.type==='story')){
  const p=await browser.newPage();observe(p);let requests=0;
  await intercept(p,r=>{requests++;const u=new URL(r.request().url());assert.equal(u.searchParams.get('revision'),id(2));assert.equal(u.pathname,'/api/v1/locations/'+(story.name==='Unavailable'?id(3):id(1))+'/map');return r.fulfill({status:story.name==='Unavailable'?503:200,contentType:'image/png',body:png});});
  await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');
  if(story.name==='Missing'){await p.locator('#storybook-root').waitFor({state:'attached'});assert.equal(await p.locator('figure').count(),0);assert.equal(requests,0);}
  else{
   await p.getByRole('img',{name:'Сохранённая карта локации'}).waitFor();
   if(story.name==='Unavailable')await p.getByRole('alert').waitFor();else await p.waitForFunction(()=>document.querySelector('img')?.naturalWidth>0);
   for(const width of [1440,390]){await p.setViewportSize({width,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
   assert.equal(await p.getByRole('link').count(),2);assert.equal(requests,1);
  }
  await p.close();results.push('saved story '+story.name+' PASS');
 }
 const story=Object.values(index.entries).find(e=>e.title==='TakeRoom/LocationAddress'&&e.name==='Empty');
 const p=await browser.newPage();observe(p);const requests=[];let mode='pending',held;
 await intercept(p,async r=>{
  const u=new URL(r.request().url()),b=r.request().postDataJSON();requests.push({path:u.pathname,body:b});
  if(u.pathname.endsWith('/cities/search'))SearchCitiesRequest.parse(b);else if(u.pathname.endsWith('/addresses/search'))SearchAddressesRequest.parse(b);else{unexpected.push(u.pathname);return respond(r,{},418);}
  if(mode==='pending'){held=r;return;}
  if(mode==='error')return respond(r,{},503);
  return respond(r,mode==='empty'?{items:[]}:u.pathname.endsWith('/cities/search')?cities:addresses);
 });
 await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');
 await p.getByLabel('Город',{exact:true}).fill('Москва');assert.equal(requests.length,0);
 await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.locator('button[aria-busy="true"]').waitFor();assert.equal(requests.length,1);
 await respond(held,{items:[]});await p.getByText('Города не найдены',{exact:true}).waitFor();
 mode='error';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('alert').waitFor();
 mode='success';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('button',{name:city.name+', '+city.region+' — '+city.timezone,exact:true}).click();
 await p.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');mode='pending';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.locator('button[aria-busy="true"]').waitFor();await respond(held,{items:[]});await p.getByText('Адреса не найдены',{exact:true}).waitFor();
 mode='error';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.getByRole('alert').waitFor();
 mode='success';await p.getByRole('button',{name:'Найти адрес',exact:true}).click();await p.getByRole('button',{name:address.formatted,exact:true}).click();await p.locator('.maplibregl-marker').waitFor();
 for(const r of requests)assert.deepEqual(r.body,r.path.endsWith('/cities/search')?{query:'Москва'}:{query:'Лаврушинский',cityToken:'city-token'});
 await p.setViewportSize({width:390,height:844});results.push({story:'Empty',styles:await measure(p)});
 await p.getByLabel('Город',{exact:true}).focus();await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).evaluate(el=>el===document.activeElement),true);
 assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
 await p.close();results.push('story city/address explicit/pending/empty/error/retry exact payload + keyboard PASS');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('remaining stories PASS; known mobile overflow remains');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile('memory/verification/0063-K12e-location-geography.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected,limitations},null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

```

## Browser attempt results
{
  "results": [
    "saved story Saved PASS",
    "saved story Missing PASS",
    {
      "FAIL": "locator.waitFor: Timeout 30000ms exceeded.\nCall log:\n  - waiting for getByRole('alert') to be visible\n\n    at /workspace/[eval1]:120:61"
    }
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      503,
      "http://127.0.0.1:35681/api/v1/locations/00000000-0000-4000-8000-000000000003/map?revision=00000000-0000-4000-8000-000000000002"
    ]
  ],
  "limitations": []
}

## Stop after three failures

Attempt 1: real mobile overflow, viewport 390/scrollWidth 816. The scoped pointMap grid auto track has min-content 800 from its map child; note/alert/map overflow despite map max-width 100%.
Attempt 2: independent app checks passed, then Missing story harness incorrectly waited for an empty root to be visible.
Attempt 3: remaining stories stopped at Unavailable. Fixture supplied valid PNG bytes even with HTTP 503; browser did not emit the expected image onError. No source defect is established by this timeout.
No fourth browser attempt; coordinator notified. History is retained.

Verified independently on frozen B05: owner/admin unchanged edit payload and calendar/publication/room slots; create with no edit slots; short query disabled; explicit city/address payload; real marker drag changes PUT point while preserving token; repeated search sends another POST and resets marker/selection, preventing PUT until explicit reselection; address/city edits reset selections; failed save retains draft/guard; pending disables inherited controls/repeated submit; stable create id and successful navigation/clean guard; frontend wrong-role/401/403; editor retry; Saved and Missing stories.

NOT VERIFIED: final mobile geometry (known FAIL pending scoped correction), Empty story pending/empty/error/retry/keyboard aggregate, Unavailable image onError with proper failed-image fixture, map error/reselection/recovery, app saved-map mapId replacement, long geography result fixtures, final clean aggregate. K12d Pending story aggregate remains outside this acceptance and is not closed.

Current PNG .cache/plan0063/K12e-location-geography.png is a desktop app capture from attempt 2; it is not final mobile acceptance. Publication and rooms remain separate migration packages. Backend permissions, live API/provider/DB writes were not tested.

## Scoped correction and artifact review

Coordinator opened the correction window after all frozen browser work ended. Added exactly one CSS declaration grid-template-columns: minmax(0, 1fr) to the shared picker/searchSection/pointMap/loading rule in LocationGeography.module.css. Map width800/height450/max-width100% preserved. Scoped prettier and diff --check PASS. Untracked CSS/report trailing whitespace and final newline checked via make -C prog sh + node: PASS. No fourth browser run.

Existing desktop PNG viewed through direct SSH base64/image: fields/results readable, map marker and OSM attribution visible. It shows the mocked map-error state and the previous reset-validation message before the next submit. It does not establish successful tile loading/recovery or corrected mobile geometry.
PNG SHA256: 4f43e6b75bd5d82703c9e99b14944e3606dcfc3aef7159705c0cfd9e9d13fe89.

## Final source gate — partial acceptance

Coordinator confirmed corrected B05 check3 PASS (.cache/plan0063/B05-check-3.log), B05-fixed web/Storybook build PASS. Manifest .cache/plan0063/B05-fixed-source-sha256.json: 516 files, digest 625bfe27121de495f2e8512566b4dd8b1a0df2f529409174b24dc81e4125f69d.
Source is ready; browser acceptance remains PARTIAL. No browser after STOP3. Corrected mobile layout and other NOT VERIFIED items above require owner-authorized K19d acceptance. No claim that the three-failure gate or K12d Pending story aggregate is closed.
