# K13d — Location geography

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom; Git root: prog.

SOURCE preparation; runtime not yet verified. Sole consumer: RoomSchedulePage → LocationGeographyEditor → LocationAddressSearch. No backend requests/writes.

## Read-only baseline SHA256

- apps/web/src/pages/room-schedule/ui/RoomSchedulePage.tsx eb86308fc63926110e3a170fa45bfd658703c73f2a1f508dec9285953f84c213
- apps/web/src/features/room-schedule/model/use-location-address.ts 9476a091c81e8cc4027b3eacc23bc3cf4be201d122af50697808089c5cad20e4
- apps/web/src/features/room-schedule/model/use-room-schedule.ts 6b545cead06f1127190b0ecb305602f9b9011a2728408365a23597bacd503f8d
- apps/web/src/features/room-schedule/model/use-schedule-editor.ts 0ff5a1a57cb5ba2f9f3822e20be5616e857c21200fcc07f18bb8aabb0db68c53
- apps/web/src/features/room-schedule/model/schedule-draft.ts d72cf54b29e6f1b746529a69728244ce4a2f1c3699d230e025433e16672f55c5
- apps/web/src/features/room-schedule/api/room-schedule.ts e74d0324316834f03a98c51c9053d064b523c56c91b1d6ea04e7960681058818
- packages/contracts/src/geography.ts 092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa
- packages/contracts/src/location-geography.ts a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b
- packages/contracts/src/room-schedules.ts 20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f
- apps/web/src/app/router.tsx efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409
- apps/web/src/app/AuthRoute.tsx 645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b
- apps/web/src/shared/ui/WorkspacePage.tsx 3e90fc8ea4cce392eb1d7c07ee94ae6a4b079555e51d1379e15127856b519355
- apps/web/src/shared/navigation/UnsavedChangesProvider.tsx 3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad

## Commands

Direct SSH taskstree-local, remote cd -- /home/vladimir/Documents/TakeRoom, shell=/bin/sh login=false. Node/pnpm/browser only Make/Docker. hostname/pwd and applicable AGENTS read. One initial shell quoting attempt failed before SSH execution; no writes occurred.

## Source-ready

Two TSX components now use production TextField/Button/Alert/EmptyState and a scoped CSS Module. Hook calls, mutation arguments, disabled conditions and attribution preserved. Read-only baseline 13/13 unchanged. Scoped git diff --check PASS. Prettier run via make -C prog sh with pnpm exec prettier --write on the three scoped source paths. No check/build/browser before root gate.

B07 check1: types PASS; lint FAIL no-confusing-void-expression in two onChange callbacks. Corrected only callback braces; shared gate rerun owned by root. History: B07-check.log.

## Browser run 1 full command

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''SH'\''
node --input-type=module <<'\''NODE'\''
import assert from '\''node:assert/strict'\'';
import {createServer} from '\''node:http'\'';
import {readFile,appendFile,mkdir} from '\''node:fs/promises'\'';
import {resolve,extname} from '\''node:path'\'';
import {chromium} from '\''playwright'\'';
import * as C from '\''./packages/contracts/dist/index.js'\'';
const report='\''memory/verification/0063-K13d-location-geography.md'\'',results=[],unexpected=[],errors=[],resources=[],requests=[],contexts=[];
let browser,active='\''preflight'\'',failure;
const room='\''00000000-0000-4000-8000-000000000001'\'',loc='\''00000000-0000-4000-8000-000000000002'\'',actor='\''00000000-0000-4000-8000-000000000003'\'',ep='\''/api/v1/rooms/'\''+room+'\''/schedule'\'',cp='\''/api/v1/geography/cities/search'\'',ap='\''/api/v1/geography/addresses/search'\'',gp='\''/api/v1/locations/'\''+loc+'\''/geography'\'';
const point={latitude:55,longitude:37},a={providerPlaceId:'\''a'\'',name:'\''Советск'\'',region:'\''Кировская область'\'',countryCode:'\''ru'\'',timezone:'\''Europe/Moscow'\''},b={...a,providerPlaceId:'\''b'\'',region:'\''Калининградская область'\'',timezone:'\''Europe/Kaliningrad'\''},address={providerPlaceId:'\''addr'\'',formatted:'\''Советск, Ленина, 12'\'',originalPoint:point};
const cities=C.CityListResponse.parse({items:[{city:a,selectionToken:'\''city-A'\''},{city:b,selectionToken:'\''city-B'\''}]}),addresses=C.AddressListResponse.parse({items:[{city:b,address,selectionToken:'\''address-B'\''}]}),geo=C.LocationGeographyResponse.parse({city:a,address,point}),next=C.LocationGeographyResponse.parse({city:b,address,point});
const initial=C.RoomScheduleResponse.parse({roomId:room,roomName:'\''Кабинет'\'',locationId:loc,locationName:'\''Локация'\'',geography:geo,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1080}]}],exceptions:[]}});
const error=C.ApiError.parse({error:{code:'\''TEST_ERROR'\'',message:'\''Mock failure'\''}});
const longCities=C.CityListResponse.parse({items:[{city:{...b,name:'\''Очень длинное название города '\''.repeat(7),region:'\''Очень длинное название региона '\''.repeat(7)},selectionToken:'\''city-B'\''}]});
const longAddresses=C.AddressListResponse.parse({items:[{...addresses.items[0],address:{...address,formatted:'\''Очень длинный адрес улица дом корпус помещение '\''.repeat(25)}}]});
const longGeo=C.LocationGeographyResponse.parse({...next,city:longCities.items[0].city,address:longAddresses.items[0].address});
C.CityListResponse.parse({items:[]});C.AddressListResponse.parse({items:[]});C.RoomScheduleResponse.parse({...initial,geography:null});
for(const type of ['\''owner'\'','\''admin'\'','\''practitioner'\''])C.AccountResponse.parse({id:actor,type,email:'\''probe@example.test'\'',status:'\''active'\''});
const root=resolve('\''apps/web/dist'\''),mime={'\''.html'\'':'\''text/html'\'','\''.js'\'':'\''text/javascript'\'','\''.css'\'':'\''text/css'\'','\''.svg'\'':'\''image/svg+xml'\'','\''.png'\'':'\''image/png'\'','\''.woff2'\'':'\''font/woff2'\'','\''.ico'\'':'\''image/x-icon'\''};
const server=createServer(async(req,res)=>{const path=new URL(req.url,'\''http://localhost'\'').pathname,file=resolve(root,'\''.'\''+(path==='\''/'\''?'\''/index.html'\'':path));if(!file.startsWith(root+'\''/'\'')){res.writeHead(403).end();return;}try{res.writeHead(200,{'\''content-type'\'':mime[extname(file)]??'\''application/octet-stream'\''}).end(await readFile(file));}catch{if(!extname(path))res.writeHead(200,{'\''content-type'\'':'\''text/html'\''}).end(await readFile(root+'\''/index.html'\''));else res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'\''127.0.0.1'\'',r));const origin='\''http://127.0.0.1:'\''+server.address().port;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));async function until(fn){for(let i=0;i<250;i++){if(await fn())return;await sleep(20);}assert.fail('\''condition timeout '\''+active);}
async function check(name,fn){active=name;await fn();results.push(name);console.log('\''PASS '\''+name);}
async function json(r,v,status=200){await r.fulfill({status,contentType:'\''application/json'\'',body:JSON.stringify(v)});}
async function open(opts={}){
 const s={data:structuredClone(initial),role:'\''owner'\'',cityMode:'\''ok'\'',addressMode:'\''ok'\'',geoMode:'\''ok'\'',getMode:'\''ok'\'',scheduleMode:'\''ok'\'',calls:[],...opts};
 const c=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'\''block'\'',timezoneId:'\''UTC'\''});contexts.push(c);const p=await c.newPage();p.setDefaultTimeout(7000);p.on('\''pageerror'\'',e=>errors.push(e.message));p.on('\''response'\'',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('\''/api/'\''))resources.push(r.url());});
 await c.route('\''**/*'\'',async r=>{
 const req=r.request(),url=new URL(req.url()),path=url.pathname,method=req.method(),body=req.postData()?req.postDataJSON():null;
 if(url.origin!==origin){unexpected.push(req.url());await r.abort();return;}if(!path.startsWith('\''/api/'\'')){await r.continue();return;}
 const row={path,method,body};s.calls.push(row);requests.push(row);
 if(method==='\''GET'\''&&path==='\''/api/v1/auth/sessions/current'\''){await json(r,s.role==='\''guest'\''?error:C.AccountResponse.parse({id:s.actor??actor,type:s.role,email:'\''probe@example.test'\'',status:'\''active'\''}),s.role==='\''guest'\''?401:200);return;}
 if(method==='\''GET'\''&&/^\/api\/v1\/rooms\/00000000-0000-4000-8000-00000000000[14]\/schedule$/.test(path)){
 if(s.getMode==='\''hold'\'')await new Promise(r=>s.releaseGet=r);if(s.getMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.RoomScheduleResponse.parse(s.data));return;}
 if(method==='\''POST'\''&&path===cp){C.SearchCitiesRequest.parse(body);if(s.cityMode==='\''hold'\'')await new Promise(r=>s.releaseCity=r);if(s.cityMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.CityListResponse.parse(s.cityMode==='\''empty'\''?{items:[]}:s.cityMode==='\''long'\''?longCities:cities));return;}
 if(method==='\''POST'\''&&path===ap){C.SearchAddressesRequest.parse(body);if(s.addressMode==='\''hold'\'')await new Promise(r=>s.releaseAddress=r);if(s.addressMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.AddressListResponse.parse(s.addressMode==='\''empty'\''?{items:[]}:s.addressMode==='\''long'\''?longAddresses:addresses));return;}
 if(method==='\''PUT'\''&&path===gp){assert.deepEqual(body,{selectionToken:'\''address-B'\''});C.UpdateLocationGeographyRequest.parse(body);if(s.geoMode==='\''hold'\'')await new Promise(r=>s.releaseGeo=r);if(s.geoMode==='\''error'\''){await json(r,error,503);return;}s.data={...s.data,geography:next};await json(r,next);return;}
 if(method==='\''PUT'\''&&path===ep){const schedule=C.RoomScheduleRequest.parse(body);if(s.scheduleMode==='\''hold'\'')await new Promise(r=>s.releaseSchedule=r);s.data={...s.data,schedule};await json(r,C.RoomScheduleResponse.parse(s.data));return;}
 unexpected.push(method+'\'' '\''+path);await r.abort();
 });await p.goto(origin+'\''/rooms/'\''+room+'\''/schedule'\'');return {p,s,c};
}
const region=p=>p.getByRole('\''region'\'',{name:'\''Адрес локации'\'',exact:true}),city=p=>p.getByLabel('\''Поиск города'\'',{exact:true}),addr=p=>p.getByLabel('\''Поиск адреса'\'',{exact:true}),fc=p=>p.getByRole('\''button'\'',{name:'\''Найти город'\'',exact:true}),fa=p=>p.getByRole('\''button'\'',{name:'\''Найти адрес'\'',exact:true}),choose=(p,name='\''Калининградская область'\'')=>region(p).getByRole('\''button'\'',{name:'\''Советск — '\''+name,exact:true}),save=p=>region(p).getByRole('\''button'\'',{name:'\''Сохранить адрес: '\''+address.formatted,exact:true}),time=p=>p.getByLabel('\''Понедельник начало 1'\'',{exact:true});
async function ready(p){await city(p).waitFor();}
async function sc(p){await city(p).fill('\''  Советск  '\'');await fc(p).click();}
async function sa(p){await addr(p).fill('\''  Ленина  '\'');await fa(p).click();}
async function prepared(p){await sc(p);await choose(p).click();await sa(p);await save(p).waitFor();}
async function disabled(p){assert(await region(p).locator('\''input,button'\'').evaluateAll(xs=>xs.every(x=>x.disabled)));}
try{
 browser=await chromium.launch({headless:true});
 await check('\''null geography keyboard explicit search trimmed bodies reset matrix max city'\'',async()=>{
 const {p,s}=await open({data:{...initial,geography:null}});await ready(p);assert(await region(p).getByText('\''Адрес пока не выбран'\'',{exact:true}).isVisible());assert(await addr(p).isDisabled());
 for(const q of ['\'' '\'','\''аб'\'']){await city(p).fill(q);assert(await fc(p).isDisabled());}assert.equal(s.calls.filter(x=>x.path===cp).length,0);
 await city(p).fill('\''  Советск  '\'');await city(p).focus();await p.keyboard.press('\''Tab'\'');assert(await fc(p).evaluate(x=>x===document.activeElement));assert.equal(s.calls.filter(x=>x.path===cp).length,0);await p.keyboard.press('\''Enter'\'');await choose(p).waitFor();assert.deepEqual(s.calls.at(-1).body,{query:'\''Советск'\''});
 await choose(p).click();await sa(p);await save(p).waitFor();assert.deepEqual(s.calls.at(-1).body,{query:'\''Ленина'\'',cityToken:'\''city-B'\''});
 await choose(p,'\''Кировская область'\'').click();assert.equal(await city(p).inputValue(),'\''  Советск  '\'');assert.equal(await addr(p).inputValue(),'\''  Ленина  '\'');assert.equal(await save(p).count(),0);
 await sa(p);await save(p).waitFor();await addr(p).fill('\''Другой адрес'\'');assert.equal(await save(p).count(),0);assert(await region(p).getByText('\''Выбран город: Советск'\'',{exact:true}).isVisible());
 await city(p).fill('\''Другой город'\'');assert.equal(await choose(p).count(),0);assert(await addr(p).isDisabled());assert.equal(await addr(p).inputValue(),'\''Другой адрес'\'');
 await city(p).fill('\''я'\''.repeat(201));const n=s.calls.length;await fc(p).click();await region(p).getByRole('\''alert'\'').waitFor();assert.equal(s.calls.length,n);
 });
 await check('\''city and address delayed error retry empty busy max address'\'',async()=>{
 const {p,s}=await open();await ready(p);s.cityMode='\''hold'\'';await sc(p);await until(()=>s.releaseCity);await disabled(p);s.cityMode='\''error'\'';s.releaseCity();await region(p).getByRole('\''alert'\'').waitFor();s.cityMode='\''empty'\'';await fc(p).click();await region(p).getByText('\''Города не найдены'\'',{exact:true}).waitFor();s.cityMode='\''ok'\'';await fc(p).click();await choose(p).click();
 s.addressMode='\''hold'\'';await sa(p);await until(()=>s.releaseAddress);await disabled(p);s.addressMode='\''error'\'';s.releaseAddress();await region(p).getByRole('\''alert'\'').waitFor();s.addressMode='\''empty'\'';await fa(p).click();await region(p).getByText('\''Адреса не найдены'\'',{exact:true}).waitFor();s.addressMode='\''ok'\'';await fa(p).click();await save(p).waitFor();
 await addr(p).fill('\''я'\''.repeat(201));const n=s.calls.length;await fa(p).click();await region(p).getByRole('\''alert'\'').waitFor();assert.equal(s.calls.length,n);
 });
 await check('\''save pending failure retry token location refetch dirty hours navigation guard'\'',async()=>{
 const {p,s}=await open();await ready(p);await prepared(p);await time(p).fill('\''10:15'\'');s.geoMode='\''hold'\'';await save(p).click();await until(()=>s.releaseGeo);await disabled(p);s.geoMode='\''error'\'';s.releaseGeo();await region(p).getByRole('\''alert'\'').waitFor();assert(await save(p).isEnabled());assert.equal(await addr(p).inputValue(),'\''  Ленина  '\'');
 s.geoMode='\''ok'\'';await save(p).click();await region(p).getByText('\''Адрес локации сохранён'\'',{exact:true}).waitFor();assert((await region(p).textContent()).includes('\''Europe/Kaliningrad'\''));assert.equal(await time(p).inputValue(),'\''10:15'\'');assert.equal(s.calls.filter(x=>x.method==='\''PUT'\''&&x.path===ep).length,0);assert.equal(s.calls.filter(x=>x.path===gp).length,2);
 await p.getByRole('\''link'\'',{name:'\''Безопасность'\'',exact:true}).click();await p.getByRole('\''dialog'\'').waitFor();await p.getByRole('\''button'\'',{name:'\''Остаться и продолжить'\'',exact:true}).click();assert.equal(await time(p).inputValue(),'\''10:15'\'');await p.getByRole('\''link'\'',{name:'\''Безопасность'\'',exact:true}).click();await p.getByRole('\''button'\'',{name:'\''Уйти без сохранения'\'',exact:true}).click();await p.waitForURL('\''**/account/password'\'');
 });
 await check('\''schedule pending blocks geography'\'',async()=>{const {p,s}=await open();await ready(p);await time(p).fill('\''10:00'\'');s.scheduleMode='\''hold'\'';await p.getByRole('\''button'\'',{name:'\''Сохранить расписание'\'',exact:true}).click();await until(()=>s.releaseSchedule);await disabled(p);s.scheduleMode='\''ok'\'';s.releaseSchedule();await p.getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();});
 await check('\''schedule delay error retry'\'',async()=>{const {p,s}=await open({getMode:'\''hold'\''});await until(()=>s.releaseGet);await p.getByText('\''Загрузка расписания…'\'',{exact:true}).waitFor();s.getMode='\''error'\'';s.releaseGet();await p.getByRole('\''heading'\'',{name:'\''Расписание недоступно'\''}).waitFor({timeout:20000});s.getMode='\''ok'\'';await p.getByRole('\''button'\'',{name:'\''Повторить'\'',exact:true}).click();await ready(p);});
 await check('\''roles guest admin practitioner and room actor remount'\'',async()=>{
 for(const role of ['\''admin'\'','\''guest'\'','\''practitioner'\'']){const {p,s}=await open({role});if(role==='\''admin'\''){await ready(p);await sc(p);await choose(p).click();}else{if(role==='\''guest'\'')await p.waitForURL('\''**/login**'\'');else await p.getByRole('\''heading'\'',{name:'\''Доступ запрещён'\''}).waitFor();assert.equal(await city(p).count(),0);assert.equal(s.calls.filter(x=>x.path===ep).length,0);}}
 const {p}=await open();await ready(p);await sc(p);await choose(p).click();await p.goto(origin+'\''/rooms/00000000-0000-4000-8000-000000000004/schedule'\'');await ready(p);assert.equal(await city(p).inputValue(),'\'''\'');assert(await addr(p).isDisabled());const other=await open({actor:'\''00000000-0000-4000-8000-000000000005'\''});await ready(other.p);assert.equal(await city(other.p).inputValue(),'\'''\'');
 });
 await check('\''long desktop mobile typography focus overflow screenshot'\'',async()=>{
 const {p}=await open({data:{...initial,geography:longGeo},cityMode:'\''long'\'',addressMode:'\''long'\''});await ready(p);await sc(p);await region(p).getByRole('\''button'\'',{name:/Очень длинное название города/}).click();await sa(p);const button=region(p).getByRole('\''button'\'',{name:/Сохранить адрес:/});await button.waitFor();
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await button.evaluate(x=>x.scrollWidth<=x.clientWidth));await fc(p).focus();assert(await fc(p).evaluate(x=>getComputedStyle(x).outlineStyle!=='\''none'\''));assert.equal(await region(p).getByRole('\''heading'\'',{name:'\''Адрес локации'\'',exact:true}).evaluate(x=>getComputedStyle(x).fontSize),'\''27px'\'');}
 await mkdir('\''artifacts/anthropic-migration-0063'\'',{recursive:true});await region(p).screenshot({path:'\''artifacts/anthropic-migration-0063/K13d-location-geography.png'\''});
 });
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
}catch(e){failure={case:active,error:String(e.stack??e)};console.error(failure);}
finally{await appendFile(report,'\''\n## Browser run 1 results\n\n'\''+JSON.stringify({passed:results,failure,unexpected,jsErrors:errors,resourceErrors:resources,realWrites:0,requests},null,2)+'\''\n'\'');for(const c of contexts)await c.close();if(browser)await browser.close();await new Promise(r=>server.close(r));}
if(failure)process.exitCode=1;

NODE
SH'
```

## Browser history

Run 1 failed in static-server harness before scenarios: ERR_HTTP_HEADERS_SENT because writeHead preceded awaited readFile on SPA fallback. Server corrected to read first. Product source unchanged. Uncaught server error bypassed results-finally; no scenario PASS claimed. Browser run 2 full command:

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''SH'\''
node --input-type=module <<'\''NODE'\''
import assert from '\''node:assert/strict'\'';
import {createServer} from '\''node:http'\'';
import {readFile,appendFile,mkdir} from '\''node:fs/promises'\'';
import {resolve,extname} from '\''node:path'\'';
import {chromium} from '\''playwright'\'';
import * as C from '\''./packages/contracts/dist/index.js'\'';
const report='\''memory/verification/0063-K13d-location-geography.md'\'',results=[],unexpected=[],errors=[],resources=[],requests=[],contexts=[];
let browser,active='\''preflight'\'',failure;
const room='\''00000000-0000-4000-8000-000000000001'\'',loc='\''00000000-0000-4000-8000-000000000002'\'',actor='\''00000000-0000-4000-8000-000000000003'\'',ep='\''/api/v1/rooms/'\''+room+'\''/schedule'\'',cp='\''/api/v1/geography/cities/search'\'',ap='\''/api/v1/geography/addresses/search'\'',gp='\''/api/v1/locations/'\''+loc+'\''/geography'\'';
const point={latitude:55,longitude:37},a={providerPlaceId:'\''a'\'',name:'\''Советск'\'',region:'\''Кировская область'\'',countryCode:'\''ru'\'',timezone:'\''Europe/Moscow'\''},b={...a,providerPlaceId:'\''b'\'',region:'\''Калининградская область'\'',timezone:'\''Europe/Kaliningrad'\''},address={providerPlaceId:'\''addr'\'',formatted:'\''Советск, Ленина, 12'\'',originalPoint:point};
const cities=C.CityListResponse.parse({items:[{city:a,selectionToken:'\''city-A'\''},{city:b,selectionToken:'\''city-B'\''}]}),addresses=C.AddressListResponse.parse({items:[{city:b,address,selectionToken:'\''address-B'\''}]}),geo=C.LocationGeographyResponse.parse({city:a,address,point}),next=C.LocationGeographyResponse.parse({city:b,address,point});
const initial=C.RoomScheduleResponse.parse({roomId:room,roomName:'\''Кабинет'\'',locationId:loc,locationName:'\''Локация'\'',geography:geo,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1080}]}],exceptions:[]}});
const error=C.ApiError.parse({error:{code:'\''TEST_ERROR'\'',message:'\''Mock failure'\''}});
const longCities=C.CityListResponse.parse({items:[{city:{...b,name:'\''Очень длинное название города '\''.repeat(7),region:'\''Очень длинное название региона '\''.repeat(7)},selectionToken:'\''city-B'\''}]});
const longAddresses=C.AddressListResponse.parse({items:[{...addresses.items[0],address:{...address,formatted:'\''Очень длинный адрес улица дом корпус помещение '\''.repeat(25)}}]});
const longGeo=C.LocationGeographyResponse.parse({...next,city:longCities.items[0].city,address:longAddresses.items[0].address});
C.CityListResponse.parse({items:[]});C.AddressListResponse.parse({items:[]});C.RoomScheduleResponse.parse({...initial,geography:null});
for(const type of ['\''owner'\'','\''admin'\'','\''practitioner'\''])C.AccountResponse.parse({id:actor,type,email:'\''probe@example.test'\'',status:'\''active'\''});
const root=resolve('\''apps/web/dist'\''),mime={'\''.html'\'':'\''text/html'\'','\''.js'\'':'\''text/javascript'\'','\''.css'\'':'\''text/css'\'','\''.svg'\'':'\''image/svg+xml'\'','\''.png'\'':'\''image/png'\'','\''.woff2'\'':'\''font/woff2'\'','\''.ico'\'':'\''image/x-icon'\''};
const server=createServer(async(req,res)=>{const path=new URL(req.url,'\''http://localhost'\'').pathname,file=resolve(root,'\''.'\''+(path==='\''/'\''?'\''/index.html'\'':path));if(!file.startsWith(root+'\''/'\'')){res.writeHead(403).end();return;}try{const content=await readFile(file);res.writeHead(200,{'\''content-type'\'':mime[extname(file)]??'\''application/octet-stream'\''}).end(content);}catch{if(!extname(path))res.writeHead(200,{'\''content-type'\'':'\''text/html'\''}).end(await readFile(root+'\''/index.html'\''));else res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'\''127.0.0.1'\'',r));const origin='\''http://127.0.0.1:'\''+server.address().port;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));async function until(fn){for(let i=0;i<250;i++){if(await fn())return;await sleep(20);}assert.fail('\''condition timeout '\''+active);}
async function check(name,fn){active=name;await fn();results.push(name);console.log('\''PASS '\''+name);}
async function json(r,v,status=200){await r.fulfill({status,contentType:'\''application/json'\'',body:JSON.stringify(v)});}
async function open(opts={}){
 const s={data:structuredClone(initial),role:'\''owner'\'',cityMode:'\''ok'\'',addressMode:'\''ok'\'',geoMode:'\''ok'\'',getMode:'\''ok'\'',scheduleMode:'\''ok'\'',calls:[],...opts};
 const c=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'\''block'\'',timezoneId:'\''UTC'\''});contexts.push(c);const p=await c.newPage();p.setDefaultTimeout(7000);p.on('\''pageerror'\'',e=>errors.push(e.message));p.on('\''response'\'',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('\''/api/'\''))resources.push(r.url());});
 await c.route('\''**/*'\'',async r=>{
 const req=r.request(),url=new URL(req.url()),path=url.pathname,method=req.method(),body=req.postData()?req.postDataJSON():null;
 if(url.origin!==origin){unexpected.push(req.url());await r.abort();return;}if(!path.startsWith('\''/api/'\'')){await r.continue();return;}
 const row={path,method,body};s.calls.push(row);requests.push(row);
 if(method==='\''GET'\''&&path==='\''/api/v1/auth/sessions/current'\''){await json(r,s.role==='\''guest'\''?error:C.AccountResponse.parse({id:s.actor??actor,type:s.role,email:'\''probe@example.test'\'',status:'\''active'\''}),s.role==='\''guest'\''?401:200);return;}
 if(method==='\''GET'\''&&/^\/api\/v1\/rooms\/00000000-0000-4000-8000-00000000000[14]\/schedule$/.test(path)){
 if(s.getMode==='\''hold'\'')await new Promise(r=>s.releaseGet=r);if(s.getMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.RoomScheduleResponse.parse(s.data));return;}
 if(method==='\''POST'\''&&path===cp){C.SearchCitiesRequest.parse(body);if(s.cityMode==='\''hold'\'')await new Promise(r=>s.releaseCity=r);if(s.cityMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.CityListResponse.parse(s.cityMode==='\''empty'\''?{items:[]}:s.cityMode==='\''long'\''?longCities:cities));return;}
 if(method==='\''POST'\''&&path===ap){C.SearchAddressesRequest.parse(body);if(s.addressMode==='\''hold'\'')await new Promise(r=>s.releaseAddress=r);if(s.addressMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.AddressListResponse.parse(s.addressMode==='\''empty'\''?{items:[]}:s.addressMode==='\''long'\''?longAddresses:addresses));return;}
 if(method==='\''PUT'\''&&path===gp){assert.deepEqual(body,{selectionToken:'\''address-B'\''});C.UpdateLocationGeographyRequest.parse(body);if(s.geoMode==='\''hold'\'')await new Promise(r=>s.releaseGeo=r);if(s.geoMode==='\''error'\''){await json(r,error,503);return;}s.data={...s.data,geography:next};await json(r,next);return;}
 if(method==='\''PUT'\''&&path===ep){const schedule=C.RoomScheduleRequest.parse(body);if(s.scheduleMode==='\''hold'\'')await new Promise(r=>s.releaseSchedule=r);s.data={...s.data,schedule};await json(r,C.RoomScheduleResponse.parse(s.data));return;}
 unexpected.push(method+'\'' '\''+path);await r.abort();
 });await p.goto(origin+'\''/rooms/'\''+room+'\''/schedule'\'');return {p,s,c};
}
const region=p=>p.getByRole('\''region'\'',{name:'\''Адрес локации'\'',exact:true}),city=p=>p.getByLabel('\''Поиск города'\'',{exact:true}),addr=p=>p.getByLabel('\''Поиск адреса'\'',{exact:true}),fc=p=>p.getByRole('\''button'\'',{name:'\''Найти город'\'',exact:true}),fa=p=>p.getByRole('\''button'\'',{name:'\''Найти адрес'\'',exact:true}),choose=(p,name='\''Калининградская область'\'')=>region(p).getByRole('\''button'\'',{name:'\''Советск — '\''+name,exact:true}),save=p=>region(p).getByRole('\''button'\'',{name:'\''Сохранить адрес: '\''+address.formatted,exact:true}),time=p=>p.getByLabel('\''Понедельник начало 1'\'',{exact:true});
async function ready(p){await city(p).waitFor();}
async function sc(p){await city(p).fill('\''  Советск  '\'');await fc(p).click();}
async function sa(p){await addr(p).fill('\''  Ленина  '\'');await fa(p).click();}
async function prepared(p){await sc(p);await choose(p).click();await sa(p);await save(p).waitFor();}
async function disabled(p){assert(await region(p).locator('\''input,button'\'').evaluateAll(xs=>xs.every(x=>x.disabled)));}
try{
 browser=await chromium.launch({headless:true});
 await check('\''null geography keyboard explicit search trimmed bodies reset matrix max city'\'',async()=>{
 const {p,s}=await open({data:{...initial,geography:null}});await ready(p);assert(await region(p).getByText('\''Адрес пока не выбран'\'',{exact:true}).isVisible());assert(await addr(p).isDisabled());
 for(const q of ['\'' '\'','\''аб'\'']){await city(p).fill(q);assert(await fc(p).isDisabled());}assert.equal(s.calls.filter(x=>x.path===cp).length,0);
 await city(p).fill('\''  Советск  '\'');await city(p).focus();await p.keyboard.press('\''Tab'\'');assert(await fc(p).evaluate(x=>x===document.activeElement));assert.equal(s.calls.filter(x=>x.path===cp).length,0);await p.keyboard.press('\''Enter'\'');await choose(p).waitFor();assert.deepEqual(s.calls.at(-1).body,{query:'\''Советск'\''});
 await choose(p).click();await sa(p);await save(p).waitFor();assert.deepEqual(s.calls.at(-1).body,{query:'\''Ленина'\'',cityToken:'\''city-B'\''});
 await choose(p,'\''Кировская область'\'').click();assert.equal(await city(p).inputValue(),'\''  Советск  '\'');assert.equal(await addr(p).inputValue(),'\''  Ленина  '\'');assert.equal(await save(p).count(),0);
 await sa(p);await save(p).waitFor();await addr(p).fill('\''Другой адрес'\'');assert.equal(await save(p).count(),0);assert(await region(p).getByText('\''Выбран город: Советск'\'',{exact:true}).isVisible());
 await city(p).fill('\''Другой город'\'');assert.equal(await choose(p).count(),0);assert(await addr(p).isDisabled());assert.equal(await addr(p).inputValue(),'\''Другой адрес'\'');
 await city(p).fill('\''я'\''.repeat(201));const n=s.calls.length;await fc(p).click();await region(p).getByRole('\''alert'\'').waitFor();assert.equal(s.calls.length,n);
 });
 await check('\''city and address delayed error retry empty busy max address'\'',async()=>{
 const {p,s}=await open();await ready(p);s.cityMode='\''hold'\'';await sc(p);await until(()=>s.releaseCity);await disabled(p);s.cityMode='\''error'\'';s.releaseCity();await region(p).getByRole('\''alert'\'').waitFor();s.cityMode='\''empty'\'';await fc(p).click();await region(p).getByText('\''Города не найдены'\'',{exact:true}).waitFor();s.cityMode='\''ok'\'';await fc(p).click();await choose(p).click();
 s.addressMode='\''hold'\'';await sa(p);await until(()=>s.releaseAddress);await disabled(p);s.addressMode='\''error'\'';s.releaseAddress();await region(p).getByRole('\''alert'\'').waitFor();s.addressMode='\''empty'\'';await fa(p).click();await region(p).getByText('\''Адреса не найдены'\'',{exact:true}).waitFor();s.addressMode='\''ok'\'';await fa(p).click();await save(p).waitFor();
 await addr(p).fill('\''я'\''.repeat(201));const n=s.calls.length;await fa(p).click();await region(p).getByRole('\''alert'\'').waitFor();assert.equal(s.calls.length,n);
 });
 await check('\''save pending failure retry token location refetch dirty hours navigation guard'\'',async()=>{
 const {p,s}=await open();await ready(p);await prepared(p);await time(p).fill('\''10:15'\'');s.geoMode='\''hold'\'';await save(p).click();await until(()=>s.releaseGeo);await disabled(p);s.geoMode='\''error'\'';s.releaseGeo();await region(p).getByRole('\''alert'\'').waitFor();assert(await save(p).isEnabled());assert.equal(await addr(p).inputValue(),'\''  Ленина  '\'');
 s.geoMode='\''ok'\'';await save(p).click();await region(p).getByText('\''Адрес локации сохранён'\'',{exact:true}).waitFor();assert((await region(p).textContent()).includes('\''Europe/Kaliningrad'\''));assert.equal(await time(p).inputValue(),'\''10:15'\'');assert.equal(s.calls.filter(x=>x.method==='\''PUT'\''&&x.path===ep).length,0);assert.equal(s.calls.filter(x=>x.path===gp).length,2);
 await p.getByRole('\''link'\'',{name:'\''Безопасность'\'',exact:true}).click();await p.getByRole('\''dialog'\'').waitFor();await p.getByRole('\''button'\'',{name:'\''Остаться и продолжить'\'',exact:true}).click();assert.equal(await time(p).inputValue(),'\''10:15'\'');await p.getByRole('\''link'\'',{name:'\''Безопасность'\'',exact:true}).click();await p.getByRole('\''button'\'',{name:'\''Уйти без сохранения'\'',exact:true}).click();await p.waitForURL('\''**/account/password'\'');
 });
 await check('\''schedule pending blocks geography'\'',async()=>{const {p,s}=await open();await ready(p);await time(p).fill('\''10:00'\'');s.scheduleMode='\''hold'\'';await p.getByRole('\''button'\'',{name:'\''Сохранить расписание'\'',exact:true}).click();await until(()=>s.releaseSchedule);await disabled(p);s.scheduleMode='\''ok'\'';s.releaseSchedule();await p.getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();});
 await check('\''schedule delay error retry'\'',async()=>{const {p,s}=await open({getMode:'\''hold'\''});await until(()=>s.releaseGet);await p.getByText('\''Загрузка расписания…'\'',{exact:true}).waitFor();s.getMode='\''error'\'';s.releaseGet();await p.getByRole('\''heading'\'',{name:'\''Расписание недоступно'\''}).waitFor({timeout:20000});s.getMode='\''ok'\'';await p.getByRole('\''button'\'',{name:'\''Повторить'\'',exact:true}).click();await ready(p);});
 await check('\''roles guest admin practitioner and room actor remount'\'',async()=>{
 for(const role of ['\''admin'\'','\''guest'\'','\''practitioner'\'']){const {p,s}=await open({role});if(role==='\''admin'\''){await ready(p);await sc(p);await choose(p).click();}else{if(role==='\''guest'\'')await p.waitForURL('\''**/login**'\'');else await p.getByRole('\''heading'\'',{name:'\''Доступ запрещён'\''}).waitFor();assert.equal(await city(p).count(),0);assert.equal(s.calls.filter(x=>x.path===ep).length,0);}}
 const {p}=await open();await ready(p);await sc(p);await choose(p).click();await p.goto(origin+'\''/rooms/00000000-0000-4000-8000-000000000004/schedule'\'');await ready(p);assert.equal(await city(p).inputValue(),'\'''\'');assert(await addr(p).isDisabled());const other=await open({actor:'\''00000000-0000-4000-8000-000000000005'\''});await ready(other.p);assert.equal(await city(other.p).inputValue(),'\'''\'');
 });
 await check('\''long desktop mobile typography focus overflow screenshot'\'',async()=>{
 const {p}=await open({data:{...initial,geography:longGeo},cityMode:'\''long'\'',addressMode:'\''long'\''});await ready(p);await sc(p);await region(p).getByRole('\''button'\'',{name:/Очень длинное название города/}).click();await sa(p);const button=region(p).getByRole('\''button'\'',{name:/Сохранить адрес:/});await button.waitFor();
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await button.evaluate(x=>x.scrollWidth<=x.clientWidth));await fc(p).focus();assert(await fc(p).evaluate(x=>getComputedStyle(x).outlineStyle!=='\''none'\''));assert.equal(await region(p).getByRole('\''heading'\'',{name:'\''Адрес локации'\'',exact:true}).evaluate(x=>getComputedStyle(x).fontSize),'\''27px'\'');}
 await mkdir('\''artifacts/anthropic-migration-0063'\'',{recursive:true});await region(p).screenshot({path:'\''artifacts/anthropic-migration-0063/K13d-location-geography.png'\''});
 });
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
}catch(e){failure={case:active,error:String(e.stack??e)};console.error(failure);}
finally{await appendFile(report,'\''\n## Browser run 2 results\n\n'\''+JSON.stringify({passed:results,failure,unexpected,jsErrors:errors,resourceErrors:resources,realWrites:0,requests},null,2)+'\''\n'\'');for(const c of contexts)await c.close();if(browser)await browser.close();await new Promise(r=>server.close(r));}
if(failure)process.exitCode=1;

NODE
SH'
```

## Browser run 2 results

{
  "passed": [
    "null geography keyboard explicit search trimmed bodies reset matrix max city",
    "city and address delayed error retry empty busy max address",
    "save pending failure retry token location refetch dirty hours navigation guard",
    "schedule pending blocks geography",
    "schedule delay error retry",
    "roles guest admin practitioner and room actor remount"
  ],
  "failure": {
    "case": "long desktop mobile typography focus overflow screenshot",
    "error": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert(await fc(p).evaluate(x=>getComputedStyle(x).outlineStyle!=='none'))\n\n    at file:///workspace/[eval1]:78:256\n    at async check (file:///workspace/[eval1]:23:43)\n    at async file:///workspace/[eval1]:76:2"
  },
  "unexpected": [],
  "jsErrors": [],
  "resourceErrors": [],
  "realWrites": 0,
  "requests": [
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-B"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-A"
      }
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-B"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-B"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-B"
      }
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-B"
      }
    },
    {
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000002/geography",
      "method": "PUT",
      "body": {
        "selectionToken": "address-B"
      }
    },
    {
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000002/geography",
      "method": "PUT",
      "body": {
        "selectionToken": "address-B"
      }
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "PUT",
      "body": {
        "weekly": [
          {
            "weekday": 1,
            "intervals": [
              {
                "startMinute": 600,
                "endMinute": 1080
              }
            ]
          },
          {
            "weekday": 2,
            "intervals": []
          },
          {
            "weekday": 3,
            "intervals": []
          },
          {
            "weekday": 4,
            "intervals": []
          },
          {
            "weekday": 5,
            "intervals": []
          },
          {
            "weekday": 6,
            "intervals": []
          },
          {
            "weekday": 7,
            "intervals": []
          }
        ],
        "exceptions": []
      }
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000004/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-B"
      }
    }
  ]
}

Run 2: six functional cases PASS. Long-content case failed focus-visible assertion after programmatic focus in pointer modality. Harness corrected to real Tab/Shift+Tab; source unchanged. Case failure count 1; static server case failure count 1. Run 3 only repeats unfinished visual case.

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<'\''SH'\''
node --input-type=module <<'\''NODE'\''
import assert from '\''node:assert/strict'\'';
import {createServer} from '\''node:http'\'';
import {readFile,appendFile,mkdir} from '\''node:fs/promises'\'';
import {resolve,extname} from '\''node:path'\'';
import {chromium} from '\''playwright'\'';
import * as C from '\''./packages/contracts/dist/index.js'\'';
const report='\''memory/verification/0063-K13d-location-geography.md'\'',results=[],unexpected=[],errors=[],resources=[],requests=[],contexts=[];
let browser,active='\''preflight'\'',failure;
const room='\''00000000-0000-4000-8000-000000000001'\'',loc='\''00000000-0000-4000-8000-000000000002'\'',actor='\''00000000-0000-4000-8000-000000000003'\'',ep='\''/api/v1/rooms/'\''+room+'\''/schedule'\'',cp='\''/api/v1/geography/cities/search'\'',ap='\''/api/v1/geography/addresses/search'\'',gp='\''/api/v1/locations/'\''+loc+'\''/geography'\'';
const point={latitude:55,longitude:37},a={providerPlaceId:'\''a'\'',name:'\''Советск'\'',region:'\''Кировская область'\'',countryCode:'\''ru'\'',timezone:'\''Europe/Moscow'\''},b={...a,providerPlaceId:'\''b'\'',region:'\''Калининградская область'\'',timezone:'\''Europe/Kaliningrad'\''},address={providerPlaceId:'\''addr'\'',formatted:'\''Советск, Ленина, 12'\'',originalPoint:point};
const cities=C.CityListResponse.parse({items:[{city:a,selectionToken:'\''city-A'\''},{city:b,selectionToken:'\''city-B'\''}]}),addresses=C.AddressListResponse.parse({items:[{city:b,address,selectionToken:'\''address-B'\''}]}),geo=C.LocationGeographyResponse.parse({city:a,address,point}),next=C.LocationGeographyResponse.parse({city:b,address,point});
const initial=C.RoomScheduleResponse.parse({roomId:room,roomName:'\''Кабинет'\'',locationId:loc,locationName:'\''Локация'\'',geography:geo,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1080}]}],exceptions:[]}});
const error=C.ApiError.parse({error:{code:'\''TEST_ERROR'\'',message:'\''Mock failure'\''}});
const longCities=C.CityListResponse.parse({items:[{city:{...b,name:'\''Очень длинное название города '\''.repeat(7),region:'\''Очень длинное название региона '\''.repeat(7)},selectionToken:'\''city-B'\''}]});
const longAddresses=C.AddressListResponse.parse({items:[{...addresses.items[0],address:{...address,formatted:'\''Очень длинный адрес улица дом корпус помещение '\''.repeat(25)}}]});
const longGeo=C.LocationGeographyResponse.parse({...next,city:longCities.items[0].city,address:longAddresses.items[0].address});
C.CityListResponse.parse({items:[]});C.AddressListResponse.parse({items:[]});C.RoomScheduleResponse.parse({...initial,geography:null});
for(const type of ['\''owner'\'','\''admin'\'','\''practitioner'\''])C.AccountResponse.parse({id:actor,type,email:'\''probe@example.test'\'',status:'\''active'\''});
const root=resolve('\''apps/web/dist'\''),mime={'\''.html'\'':'\''text/html'\'','\''.js'\'':'\''text/javascript'\'','\''.css'\'':'\''text/css'\'','\''.svg'\'':'\''image/svg+xml'\'','\''.png'\'':'\''image/png'\'','\''.woff2'\'':'\''font/woff2'\'','\''.ico'\'':'\''image/x-icon'\''};
const server=createServer(async(req,res)=>{const path=new URL(req.url,'\''http://localhost'\'').pathname,file=resolve(root,'\''.'\''+(path==='\''/'\''?'\''/index.html'\'':path));if(!file.startsWith(root+'\''/'\'')){res.writeHead(403).end();return;}try{const content=await readFile(file);res.writeHead(200,{'\''content-type'\'':mime[extname(file)]??'\''application/octet-stream'\''}).end(content);}catch{if(!extname(path))res.writeHead(200,{'\''content-type'\'':'\''text/html'\''}).end(await readFile(root+'\''/index.html'\''));else res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'\''127.0.0.1'\'',r));const origin='\''http://127.0.0.1:'\''+server.address().port;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));async function until(fn){for(let i=0;i<250;i++){if(await fn())return;await sleep(20);}assert.fail('\''condition timeout '\''+active);}
async function check(name,fn){if(!name.startsWith('\''long desktop'\''))return;active=name;await fn();results.push(name);console.log('\''PASS '\''+name);}
async function json(r,v,status=200){await r.fulfill({status,contentType:'\''application/json'\'',body:JSON.stringify(v)});}
async function open(opts={}){
 const s={data:structuredClone(initial),role:'\''owner'\'',cityMode:'\''ok'\'',addressMode:'\''ok'\'',geoMode:'\''ok'\'',getMode:'\''ok'\'',scheduleMode:'\''ok'\'',calls:[],...opts};
 const c=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'\''block'\'',timezoneId:'\''UTC'\''});contexts.push(c);const p=await c.newPage();p.setDefaultTimeout(7000);p.on('\''pageerror'\'',e=>errors.push(e.message));p.on('\''response'\'',r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith('\''/api/'\''))resources.push(r.url());});
 await c.route('\''**/*'\'',async r=>{
 const req=r.request(),url=new URL(req.url()),path=url.pathname,method=req.method(),body=req.postData()?req.postDataJSON():null;
 if(url.origin!==origin){unexpected.push(req.url());await r.abort();return;}if(!path.startsWith('\''/api/'\'')){await r.continue();return;}
 const row={path,method,body};s.calls.push(row);requests.push(row);
 if(method==='\''GET'\''&&path==='\''/api/v1/auth/sessions/current'\''){await json(r,s.role==='\''guest'\''?error:C.AccountResponse.parse({id:s.actor??actor,type:s.role,email:'\''probe@example.test'\'',status:'\''active'\''}),s.role==='\''guest'\''?401:200);return;}
 if(method==='\''GET'\''&&/^\/api\/v1\/rooms\/00000000-0000-4000-8000-00000000000[14]\/schedule$/.test(path)){
 if(s.getMode==='\''hold'\'')await new Promise(r=>s.releaseGet=r);if(s.getMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.RoomScheduleResponse.parse(s.data));return;}
 if(method==='\''POST'\''&&path===cp){C.SearchCitiesRequest.parse(body);if(s.cityMode==='\''hold'\'')await new Promise(r=>s.releaseCity=r);if(s.cityMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.CityListResponse.parse(s.cityMode==='\''empty'\''?{items:[]}:s.cityMode==='\''long'\''?longCities:cities));return;}
 if(method==='\''POST'\''&&path===ap){C.SearchAddressesRequest.parse(body);if(s.addressMode==='\''hold'\'')await new Promise(r=>s.releaseAddress=r);if(s.addressMode==='\''error'\''){await json(r,error,503);return;}await json(r,C.AddressListResponse.parse(s.addressMode==='\''empty'\''?{items:[]}:s.addressMode==='\''long'\''?longAddresses:addresses));return;}
 if(method==='\''PUT'\''&&path===gp){assert.deepEqual(body,{selectionToken:'\''address-B'\''});C.UpdateLocationGeographyRequest.parse(body);if(s.geoMode==='\''hold'\'')await new Promise(r=>s.releaseGeo=r);if(s.geoMode==='\''error'\''){await json(r,error,503);return;}s.data={...s.data,geography:next};await json(r,next);return;}
 if(method==='\''PUT'\''&&path===ep){const schedule=C.RoomScheduleRequest.parse(body);if(s.scheduleMode==='\''hold'\'')await new Promise(r=>s.releaseSchedule=r);s.data={...s.data,schedule};await json(r,C.RoomScheduleResponse.parse(s.data));return;}
 unexpected.push(method+'\'' '\''+path);await r.abort();
 });await p.goto(origin+'\''/rooms/'\''+room+'\''/schedule'\'');return {p,s,c};
}
const region=p=>p.getByRole('\''region'\'',{name:'\''Адрес локации'\'',exact:true}),city=p=>p.getByLabel('\''Поиск города'\'',{exact:true}),addr=p=>p.getByLabel('\''Поиск адреса'\'',{exact:true}),fc=p=>p.getByRole('\''button'\'',{name:'\''Найти город'\'',exact:true}),fa=p=>p.getByRole('\''button'\'',{name:'\''Найти адрес'\'',exact:true}),choose=(p,name='\''Калининградская область'\'')=>region(p).getByRole('\''button'\'',{name:'\''Советск — '\''+name,exact:true}),save=p=>region(p).getByRole('\''button'\'',{name:'\''Сохранить адрес: '\''+address.formatted,exact:true}),time=p=>p.getByLabel('\''Понедельник начало 1'\'',{exact:true});
async function ready(p){await city(p).waitFor();}
async function sc(p){await city(p).fill('\''  Советск  '\'');await fc(p).click();}
async function sa(p){await addr(p).fill('\''  Ленина  '\'');await fa(p).click();}
async function prepared(p){await sc(p);await choose(p).click();await sa(p);await save(p).waitFor();}
async function disabled(p){assert(await region(p).locator('\''input,button'\'').evaluateAll(xs=>xs.every(x=>x.disabled)));}
try{
 browser=await chromium.launch({headless:true});
 await check('\''null geography keyboard explicit search trimmed bodies reset matrix max city'\'',async()=>{
 const {p,s}=await open({data:{...initial,geography:null}});await ready(p);assert(await region(p).getByText('\''Адрес пока не выбран'\'',{exact:true}).isVisible());assert(await addr(p).isDisabled());
 for(const q of ['\'' '\'','\''аб'\'']){await city(p).fill(q);assert(await fc(p).isDisabled());}assert.equal(s.calls.filter(x=>x.path===cp).length,0);
 await city(p).fill('\''  Советск  '\'');await city(p).focus();await p.keyboard.press('\''Tab'\'');assert(await fc(p).evaluate(x=>x===document.activeElement));assert.equal(s.calls.filter(x=>x.path===cp).length,0);await p.keyboard.press('\''Enter'\'');await choose(p).waitFor();assert.deepEqual(s.calls.at(-1).body,{query:'\''Советск'\''});
 await choose(p).click();await sa(p);await save(p).waitFor();assert.deepEqual(s.calls.at(-1).body,{query:'\''Ленина'\'',cityToken:'\''city-B'\''});
 await choose(p,'\''Кировская область'\'').click();assert.equal(await city(p).inputValue(),'\''  Советск  '\'');assert.equal(await addr(p).inputValue(),'\''  Ленина  '\'');assert.equal(await save(p).count(),0);
 await sa(p);await save(p).waitFor();await addr(p).fill('\''Другой адрес'\'');assert.equal(await save(p).count(),0);assert(await region(p).getByText('\''Выбран город: Советск'\'',{exact:true}).isVisible());
 await city(p).fill('\''Другой город'\'');assert.equal(await choose(p).count(),0);assert(await addr(p).isDisabled());assert.equal(await addr(p).inputValue(),'\''Другой адрес'\'');
 await city(p).fill('\''я'\''.repeat(201));const n=s.calls.length;await fc(p).click();await region(p).getByRole('\''alert'\'').waitFor();assert.equal(s.calls.length,n);
 });
 await check('\''city and address delayed error retry empty busy max address'\'',async()=>{
 const {p,s}=await open();await ready(p);s.cityMode='\''hold'\'';await sc(p);await until(()=>s.releaseCity);await disabled(p);s.cityMode='\''error'\'';s.releaseCity();await region(p).getByRole('\''alert'\'').waitFor();s.cityMode='\''empty'\'';await fc(p).click();await region(p).getByText('\''Города не найдены'\'',{exact:true}).waitFor();s.cityMode='\''ok'\'';await fc(p).click();await choose(p).click();
 s.addressMode='\''hold'\'';await sa(p);await until(()=>s.releaseAddress);await disabled(p);s.addressMode='\''error'\'';s.releaseAddress();await region(p).getByRole('\''alert'\'').waitFor();s.addressMode='\''empty'\'';await fa(p).click();await region(p).getByText('\''Адреса не найдены'\'',{exact:true}).waitFor();s.addressMode='\''ok'\'';await fa(p).click();await save(p).waitFor();
 await addr(p).fill('\''я'\''.repeat(201));const n=s.calls.length;await fa(p).click();await region(p).getByRole('\''alert'\'').waitFor();assert.equal(s.calls.length,n);
 });
 await check('\''save pending failure retry token location refetch dirty hours navigation guard'\'',async()=>{
 const {p,s}=await open();await ready(p);await prepared(p);await time(p).fill('\''10:15'\'');s.geoMode='\''hold'\'';await save(p).click();await until(()=>s.releaseGeo);await disabled(p);s.geoMode='\''error'\'';s.releaseGeo();await region(p).getByRole('\''alert'\'').waitFor();assert(await save(p).isEnabled());assert.equal(await addr(p).inputValue(),'\''  Ленина  '\'');
 s.geoMode='\''ok'\'';await save(p).click();await region(p).getByText('\''Адрес локации сохранён'\'',{exact:true}).waitFor();assert((await region(p).textContent()).includes('\''Europe/Kaliningrad'\''));assert.equal(await time(p).inputValue(),'\''10:15'\'');assert.equal(s.calls.filter(x=>x.method==='\''PUT'\''&&x.path===ep).length,0);assert.equal(s.calls.filter(x=>x.path===gp).length,2);
 await p.getByRole('\''link'\'',{name:'\''Безопасность'\'',exact:true}).click();await p.getByRole('\''dialog'\'').waitFor();await p.getByRole('\''button'\'',{name:'\''Остаться и продолжить'\'',exact:true}).click();assert.equal(await time(p).inputValue(),'\''10:15'\'');await p.getByRole('\''link'\'',{name:'\''Безопасность'\'',exact:true}).click();await p.getByRole('\''button'\'',{name:'\''Уйти без сохранения'\'',exact:true}).click();await p.waitForURL('\''**/account/password'\'');
 });
 await check('\''schedule pending blocks geography'\'',async()=>{const {p,s}=await open();await ready(p);await time(p).fill('\''10:00'\'');s.scheduleMode='\''hold'\'';await p.getByRole('\''button'\'',{name:'\''Сохранить расписание'\'',exact:true}).click();await until(()=>s.releaseSchedule);await disabled(p);s.scheduleMode='\''ok'\'';s.releaseSchedule();await p.getByText('\''Расписание сохранено'\'',{exact:true}).waitFor();});
 await check('\''schedule delay error retry'\'',async()=>{const {p,s}=await open({getMode:'\''hold'\''});await until(()=>s.releaseGet);await p.getByText('\''Загрузка расписания…'\'',{exact:true}).waitFor();s.getMode='\''error'\'';s.releaseGet();await p.getByRole('\''heading'\'',{name:'\''Расписание недоступно'\''}).waitFor({timeout:20000});s.getMode='\''ok'\'';await p.getByRole('\''button'\'',{name:'\''Повторить'\'',exact:true}).click();await ready(p);});
 await check('\''roles guest admin practitioner and room actor remount'\'',async()=>{
 for(const role of ['\''admin'\'','\''guest'\'','\''practitioner'\'']){const {p,s}=await open({role});if(role==='\''admin'\''){await ready(p);await sc(p);await choose(p).click();}else{if(role==='\''guest'\'')await p.waitForURL('\''**/login**'\'');else await p.getByRole('\''heading'\'',{name:'\''Доступ запрещён'\''}).waitFor();assert.equal(await city(p).count(),0);assert.equal(s.calls.filter(x=>x.path===ep).length,0);}}
 const {p}=await open();await ready(p);await sc(p);await choose(p).click();await p.goto(origin+'\''/rooms/00000000-0000-4000-8000-000000000004/schedule'\'');await ready(p);assert.equal(await city(p).inputValue(),'\'''\'');assert(await addr(p).isDisabled());const other=await open({actor:'\''00000000-0000-4000-8000-000000000005'\''});await ready(other.p);assert.equal(await city(other.p).inputValue(),'\'''\'');
 });
 await check('\''long desktop mobile typography focus overflow screenshot'\'',async()=>{
 const {p}=await open({data:{...initial,geography:longGeo},cityMode:'\''long'\'',addressMode:'\''long'\''});await ready(p);await sc(p);await region(p).getByRole('\''button'\'',{name:/Очень длинное название города/}).click();await sa(p);const button=region(p).getByRole('\''button'\'',{name:/Сохранить адрес:/});await button.waitFor();
 for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await button.evaluate(x=>x.scrollWidth<=x.clientWidth));await fc(p).focus();await p.keyboard.press('\''Tab'\'');await p.keyboard.press('\''Shift+Tab'\'');assert(await fc(p).evaluate(x=>getComputedStyle(x).outlineStyle!=='\''none'\''));assert.equal(await region(p).getByRole('\''heading'\'',{name:'\''Адрес локации'\'',exact:true}).evaluate(x=>getComputedStyle(x).fontSize),'\''27px'\'');}
 await mkdir('\''artifacts/anthropic-migration-0063'\'',{recursive:true});await region(p).screenshot({path:'\''artifacts/anthropic-migration-0063/K13d-location-geography.png'\''});
 });
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
}catch(e){failure={case:active,error:String(e.stack??e)};console.error(failure);}
finally{await appendFile(report,'\''\n## Browser run 3 results\n\n'\''+JSON.stringify({passed:results,failure,unexpected,jsErrors:errors,resourceErrors:resources,realWrites:0,requests},null,2)+'\''\n'\'');for(const c of contexts)await c.close();if(browser)await browser.close();await new Promise(r=>server.close(r));}
if(failure)process.exitCode=1;

NODE
SH'
```

## Browser run 3 results

{
  "passed": [
    "long desktop mobile typography focus overflow screenshot"
  ],
  "unexpected": [],
  "jsErrors": [],
  "resourceErrors": [],
  "realWrites": 0,
  "requests": [
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "method": "GET",
      "body": null
    },
    {
      "path": "/api/v1/geography/cities/search",
      "method": "POST",
      "body": {
        "query": "Советск"
      }
    },
    {
      "path": "/api/v1/geography/addresses/search",
      "method": "POST",
      "body": {
        "query": "Ленина",
        "cityToken": "city-B"
      }
    }
  ]
}

## Final acceptance

B07 shared check2/web/Storybook PASS (root). Browser functional six cases PASS run2; desktop/mobile long-content case PASS run3. Source remained frozen. Final protected baseline 13/13 unchanged.

Exact API allowlist: GET /api/v1/auth/sessions/current; GET /api/v1/rooms/{00000000-0000-4000-8000-000000000001,00000000-0000-4000-8000-000000000004}/schedule; POST /api/v1/geography/cities/search; POST /api/v1/geography/addresses/search; PUT /api/v1/locations/00000000-0000-4000-8000-000000000002/geography; PUT /api/v1/rooms/00000000-0000-4000-8000-000000000001/schedule. Shell requires no additional reads. All API fulfilled locally; external requests abort; service workers blocked. Real writes=0; unexpected requests=0; JS errors=0; resource errors=0 in completed runs.

Screenshot artifacts/anthropic-migration-0063/K13d-location-geography.png actually viewed through SSH base64 image, without VM copy: all long text wraps, controls and keyboard outline visible; mobile full geography section captured. Widths 1440x1000 and 390x844 checked for page/control overflow.

Failure history: run1 static-server harness failed before scenario completion (count1), run2 focus-visible harness assertion failed (case count1), run3 remaining case PASS. No product fix or new test/harness files.

Untested: real provider integration, server ownership, timezone migration, native unload and cross-room backend consistency. K13 overall, K16 and location-editor not declared Done.

Final source SHA256:

- apps/web/src/features/room-schedule/ui/LocationGeographyEditor.tsx f6846d5dca3c3996ad312c2460c4eaa024444dca60bb696e350468d8ea4b6cfe
- apps/web/src/features/room-schedule/ui/LocationAddressSearch.tsx f3ad8acca5bbf18eaa8eea3a3f30204dc77430835047506669de3804372f296d
- apps/web/src/features/room-schedule/ui/LocationGeography.module.css 9b6def9f2e387bfed485d2586753ff072313faef3c8505359a401d23948c3d23
