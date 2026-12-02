# K07d — Search shell

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Direct SSH; Node/browser only Make/Docker. B04 accepted before GO_SOURCE.

## Preserved baseline

Other dirty baseline preserved; scoped CSS/stories already dirty from K07b/c.

```json
{
  "apps/web/src/features/location-search/model/search-params.ts": "6213111f4987a0012bde8aa0377344230099bf20eef27663fe7f3b09b396907f",
  "apps/web/src/features/location-search/model/use-city-search.ts": "877f131ff78b28b35fdc76dc9f4aa4524815a71cf779b04fd0e1be53b11536f2",
  "apps/web/src/features/location-search/model/use-location-search.ts": "6927405245fa047ef2ce793dd93889bac8e148bfb813016e591a5e35ae198ffb",
  "apps/web/src/features/location-search/api/search.ts": "f839b276971604dc0cc9a1c2627cd42558fd68ea2537aa9c9f845704d6c875ed",
  "apps/web/src/shared/public-city/index.ts": "37c8c98a850afdf27273eb86f04ecc98aa7141c14816e2f2d62eeea11904220c",
  "apps/web/src/shared/public-city/CityRestoreStatus.tsx": "ff53b6497957c8719c8c2744a5d1488a950e43252aa241d560d6e89f65742ed3",
  "apps/web/src/shared/public-city/use-restored-city.ts": "bb2436a9ab26fd6205417096edf3546eea34fe72a4e966028716a3fcba5559bc",
  "apps/web/src/pages/location-search/LocationSearchPage.tsx": "84c092b7aba3c9b657f05bc4b8b45e63c7ec5c82e4466d035a41c4c326baad87",
  "apps/web/src/features/location-search/ui/LocationResults.tsx": "482684ce60c3a42be848a6c2decf7a9022851f2c4320ab08883af97e4a77194c",
  "apps/web/src/features/location-search/ui/LocationResults.module.css": "889d41415a5d5226d62df5ae451e865bc885bc47c6db8d814d1f11b6c0075cf6",
  "apps/web/src/features/location-search/ui/LocationFilters.tsx": "b16b3e23328b2ae01406f50656fc6b5ea16593a5fda40e9694c6a909b563bfa2",
  "apps/web/src/features/location-search/ui/PublicCityPicker.module.css": "4c6e090c757cb4ffcfb9950b411b006ae335a0cf50503c4ec682204ac3e77ffb",
  "apps/web/src/features/location-search/ui/PublicCityPicker.tsx": "3e858cfdf7cc1fe965b763e72678058df50a6ae170ac840c5059ec421ed4623b",
  "apps/web/src/features/location-search/ui/LocationRefinements.tsx": "b024cf1577bb4ad5de199aca3f82bbdb5320bdf76191b4349149e6c94b986b33",
  "apps/web/src/features/location-search/ui/LocationRefinements.module.css": "8ccf752077b02d8b40f07e32f4444af2c59451a5e11df1794941214b461b3b37",
  "apps/web/src/shared/ui/SearchBar.tsx": "3c6562dac8a8250fa064902e8fea50b1de9be4a29718b0d1356e11d747693a81",
  "apps/web/src/shared/ui/SearchBar.module.css": "ae8e1e27eb9b095d9bc7aa72d87a8dad5c9a0dae2ed2178222bb455a5a6df80f",
  "apps/web/src/shared/ui/SearchBar.stories.js": "4f133160ea1ee3de51944554ad6dc5d934b5c3df1c81faed5b6ba34bdb13049b",
  "apps/web/src/shared/ui/FilterDialog.module.css": "5ddddddcc7b139813277209be37218a60114e963b4a1ea733e84b2d5945d6d1a",
  "apps/web/src/shared/ui/FilterDialog.stories.js": "ce8e520ba019099627a7f1b53f4186a14055f29e9757a2409ccde01b354544fc",
  "apps/web/src/shared/ui/FilterDialog.tsx": "1c83c6fe6e9345b4becbf8974cd22fb560f13c8266a3db53742b48a2ed0db330"
}
```

useSearchState SHA256: 63fe365244212a016d2eb706681542684e699e8d81c11672ce78752e3b85bfa6

Previous story exports: Empty, Loading, Error, Guest, Practitioner, EmptyLocation, CompactFilters, Interval, GuestInterval, PaginationFirst, PaginationMiddle, PaginationLast, LongResults, AdditionalFilters, InvalidRange, CancelAndReset, GuestFilters, EmptyEquipment

## Source

Removed legacy shell imports; semantic main/embedded section; neutral round4 catalog intro. Existing useSearchState body unchanged. Private pending/restore feedback uses Alert/Button/Skeleton. Legacy CSS removed only after consumer search (LocationSearch, LocationFilters, stories); filters/timeFields/period retained. Five real-component stories added, existing exports retained.

Scoped Prettier via make -C prog sh: PASS. Inline Node SHA baseline/useSearchState/exports: PASS. Initial editing command had shell quoting failure before SSH and made no changes; corrected safely. Shared check/build/browser pending coordinator gate.

## Browser attempt

Direct SSH project cwd; make -C prog sh stdin; node --input-type=module stdin.

```javascript
(async function probe() {
const assert=(await import('node:assert/strict')).default;
const {createServer}=await import('node:http');
const {readFile,appendFile}=await import('node:fs/promises');
const {resolve,extname}=await import('node:path');
const {chromium}=await import('playwright');
const {AccountResponse,CitySelection,CityListResponse,EquipmentListResponse,LocationSearchResponse}=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K07d-shell.md',fence=String.fromCharCode(96).repeat(3);
await appendFile(report,'\n## Browser attempt\n\nDirect SSH project cwd; make -C prog sh stdin; node --input-type=module stdin.\n\n'+fence+'javascript\n('+probe.toString()+')();\n'+fence+'\n');
const id='11111111-1111-4111-8111-111111111111',rid='22222222-2222-4222-8222-222222222222',eid='33333333-3333-4333-8333-333333333333';
const selection=CitySelection.parse({city:{providerPlaceId:'fixture-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},selectionToken:'read-only-fixture'});
const equipment=EquipmentListResponse.parse({items:[{id:eid,name:'Массажный стол'}]}),cities=CityListResponse.parse({items:[selection]});
const account=AccountResponse.parse({id,type:'practitioner',email:'fixture@example.test',status:'active'});
const empty=LocationSearchResponse.parse({items:[],total:0});
const success=LocationSearchResponse.parse({items:[{id,holdingId:id,name:'Пространство Практика',description:'Кабинеты для индивидуальной работы',city:selection.city,address:'Москва, улица Мира, 1',contacts:{},mapUrl:null,interval:{start:'2026-12-10T09:00:00Z',end:'2026-12-10T10:00:00Z',timezone:'Europe/Moscow'},rentalPrice:{fromTotalMinor:'100000',hourlyReferenceFromMinor:'100000',currency:'RUB',durationMinutes:60},rooms:[{id:rid,name:'Кабинет массажа',description:'Светлая комната',equipment:equipment.items,availability:'available',rentalPrice:{totalMinor:'100000',hourlyReferenceMinor:'100000',currency:'RUB',durationMinutes:60}}]}],total:45});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const servers=[],errors=[],cases=[],capture=[];let browser;
async function serve(path){
 const root=resolve(path),server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://local').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch{if(req.headers.accept?.includes('text/html'))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
try{
 const base=await serve('apps/web/dist'),sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 async function open({role='guest',query='',eq='ready',restore='ready',results='ready',home=false}={}){
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(10000);
  const state={eq,restore,results},seen=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
  await page.route('**/api/**',async route=>{
   const req=route.request(),url=new URL(req.url()),path=url.pathname;capture.push(req.method()+' '+path);let data,status=200;
   if(path==='/api/v1/auth/sessions/current'&&req.method()==='GET'){data=role==='guest'?{message:'Unauthorized'}:account;status=role==='guest'?401:200;}
   else if(path==='/api/v1/catalogs/equipment'&&req.method()==='GET'){
    if(state.eq==='pending')await new Promise(done=>{state.releaseEq=done;});
    data=state.eq==='error'?{message:'Fixture error'}:equipment;status=state.eq==='error'?503:200;
   }else if(path==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){
    if(state.restore==='pending')await new Promise(done=>{state.releaseCity=done;});
    data=state.restore==='error'?{message:'Fixture error'}:selection;status=state.restore==='error'?503:200;
   }else if(path==='/api/v1/public/geography/cities/search'&&req.method()==='POST')data=cities;
   else if(path==='/api/v1/public/locations'&&req.method()==='GET'){
    seen.push(url.search);if(state.results==='pending')await new Promise(done=>{state.releaseResults=done;});
    data=state.results==='error'?{message:'Fixture error'}:state.results==='empty'?empty:success;status=state.results==='error'?503:200;
   }else{errors.push('unexpected '+req.method()+' '+path);await route.abort();return;}
   await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  });
  await page.goto(base+(home?'/':'/public/locations')+query);await page.locator('main').waitFor();return {page,state,seen};
 }
 const button=(page,name)=>page.getByRole('button',{name,exact:true});
 async function loaded(page){await page.getByText('Найдено локаций: 45',{exact:true}).waitFor();}
 async function focus(el,page){await el.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');assert(await el.evaluate(e=>e===document.activeElement));assert(await el.evaluate(e=>getComputedStyle(e).outlineStyle!=='none'));}
 async function widths(page){for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);}}
 for(const role of ['guest','practitioner']){
  const query='?cityId=fixture-city&start=2026-12-10T12%3A00%3A00&durationMinutes=60';
  const {page,seen}=await open({role,query});await loaded(page);
  assert.equal(await page.locator('main').count(),1);assert.equal(await page.getByRole('heading',{level:1,name:'Пространства',exact:true}).count(),1);
  assert.equal((await page.locator('main').innerText()).includes('₽'),role==='practitioner');
  for(const link of [page.getByRole('link',{name:'Пространство Практика',exact:true}).last(),page.getByRole('link',{name:'Кабинет массажа',exact:true})]){
   const url=new URL(await link.getAttribute('href'),base);
   assert.equal(url.searchParams.get('returnTo'),'/public/locations'+query);assert.equal(url.searchParams.get('roomId'),rid);
   assert.equal(url.searchParams.get('start'),'2026-12-10T09:00:00Z');assert.equal(url.searchParams.get('end'),'2026-12-10T10:00:00Z');assert.equal(url.searchParams.get('timezone'),'Europe/Moscow');
  }
  await focus(button(page,'Найти площадки'),page);await focus(button(page,'Далее'),page);
  await button(page,'Далее').click();await page.waitForURL(u=>u.searchParams.get('offset')==='20');await loaded(page);assert.equal(new URLSearchParams(seen.at(-1)).get('offset'),'20');
  await page.goBack();await page.waitForURL(u=>!u.searchParams.has('offset'));await loaded(page);
  await page.goForward();await page.waitForURL(u=>u.searchParams.get('offset')==='20');await loaded(page);
  await button(page,'Назад').click();await page.waitForURL(u=>u.searchParams.get('offset')==='0');await loaded(page);
  await button(page,'Найти площадки').click();await page.waitForURL(u=>!u.searchParams.has('offset'));await loaded(page);
  const n=seen.length,again=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');await button(page,'Найти площадки').click();await again;await loaded(page);assert(seen.length>n);
  await button(page,'Сбросить фильтры').click();await page.waitForURL(u=>!u.search);await loaded(page);assert.equal(await page.locator('[name=durationMinutes]').inputValue(),'60');await page.getByText('Все города',{exact:true}).waitFor();
  await widths(page);if(role==='practitioner'){await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'.cache/plan0063/K07d-shell.png',fullPage:true});}
  cases.push(role+': landmark/prices/links/context/offset/back/forward/refetch/reset/focus/viewports PASS');await page.close();
 }
 for(const mode of ['pending','error']){
  const {page,state}=await open({eq:mode});
  if(mode==='pending'){await page.getByText('Загрузка фильтров…',{exact:true}).waitFor();assert.equal(await page.locator('form').count(),0);state.eq='ready';state.releaseEq();}
  else{await button(page,'Повторить загрузку фильтров').waitFor();assert.equal(await page.locator('form').count(),0);await focus(button(page,'Повторить загрузку фильтров'),page);state.eq='ready';await button(page,'Повторить загрузку фильтров').click();}
  await button(page,'Найти площадки').waitFor();await loaded(page);cases.push('equipment '+mode+' recovery PASS');await page.close();
 }
 for(const mode of ['pending','error']){
  const {page,state,seen}=await open({query:'?cityId=fixture-city',restore:mode});await button(page,'Найти площадки').waitFor();
  if(mode==='pending')await page.getByText('Восстанавливаем выбранный город…',{exact:true}).waitFor();else await button(page,'Повторить восстановление города').waitFor();
  await button(page,'Найти площадки').click();assert.equal(seen.length,0);state.restore='ready';
  if(mode==='pending')state.releaseCity();else{await focus(button(page,'Повторить восстановление города'),page);await button(page,'Повторить восстановление города').click();}
  await loaded(page);assert(seen.length>0);assert.equal(await page.getByText('Восстанавливаем выбранный город…',{exact:true}).count(),0);
  cases.push('city '+mode+' submit/request gate and recovery PASS');await page.close();
 }
 {
  const {page,seen}=await open({query:'?durationMinutes=1500'});
  await page.getByRole('alert').filter({hasText:'Максимальная длительность — 1440 минут'}).waitFor();assert.equal(seen.length,0);assert.equal(await page.getByRole('region',{name:'Результаты поиска'}).count(),0);await page.close();
  const s=await open({results:'empty'});await s.page.getByText('Подходящих площадок нет',{exact:true}).waitFor();
  await s.page.locator('[name=start]').fill('2026-12-10T12:00');const n=s.seen.length;
  await button(s.page,'Найти площадки').click();await s.page.getByRole('alert').filter({hasText:'Для поиска по времени выберите город'}).waitFor();assert.equal(s.seen.length,n);assert.equal(await s.page.getByText('Найдено локаций: 45',{exact:true}).count(),0);
  cases.push('invalid URL and submit original messages/no successful request PASS');await s.page.close();
 }
 for(const mode of ['pending','error','empty']){
  const {page,state}=await open({results:mode});
  if(mode==='pending'){await page.getByText('Поиск площадок…',{exact:true}).waitFor();state.results='ready';state.releaseResults();await loaded(page);}
  else if(mode==='error'){await button(page,'Повторить поиск').waitFor();await focus(button(page,'Повторить поиск'),page);state.results='ready';await button(page,'Повторить поиск').click();await loaded(page);}
  else{await page.getByText('Найдено локаций: 0',{exact:true}).waitFor();await page.getByText('Подходящих площадок нет',{exact:true}).waitFor();}
  cases.push('results '+mode+' PASS');await page.close();
 }
 {
  const {page}=await open({home:true});await loaded(page);assert.equal(await page.locator('main').count(),1);assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('main > section').count(),2);assert.equal(await page.getByRole('heading',{level:1,name:'Пространства',exact:true}).count(),0);await widths(page);cases.push('Home embedded section/no duplicate intro/h1 smoke PASS');await page.close();
 }
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 for(const suffix of ['shell-ready','shell-equipment-pending','shell-equipment-error','shell-invalid-url','shell-embedded']){
  const entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/LocationSearch'&&e.id.endsWith('--'+suffix));assert(entry);
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/**',async r=>{errors.push('unexpected story API '+r.request().url());await r.abort();});
  await page.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');
  if(suffix==='shell-equipment-pending')await root.getByText('Загрузка фильтров…',{exact:true}).waitFor();
  else if(suffix==='shell-equipment-error')await root.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor();
  else if(suffix==='shell-invalid-url')await root.getByRole('alert').filter({hasText:'Максимальная длительность — 1440 минут'}).waitFor();
  else await root.getByText('Найдено локаций: 1',{exact:true}).waitFor();
  if(suffix==='shell-embedded')assert.equal(await root.locator('h1,main').count(),0);
  await widths(page);await page.close();cases.push('story '+suffix+' PASS');
 }
 assert.deepEqual(errors,[]);
 await appendFile(report,'\nResult: PASS\n\n'+cases.map(x=>'- '+x).join('\n')+'\n\nJS/resource/unexpected API errors: 0. All API intercepted before navigation, fixtures Zod validated, no real writes. Captured requests: '+JSON.stringify(capture)+'\n');
 console.log(cases.join('\n'));
}catch(e){await appendFile(report,'\nBrowser failure: '+String(e)+'\n');throw e;}
finally{if(browser)await browser.close();await Promise.all(servers.map(s=>new Promise(done=>s.close(done))));}
})();
```

Attempt 1: fixture schema rejected missing PublicContacts strings before browser launch. Corrected all five fields; no product failure or real requests. Booking context expectations use existing ISO normalization.

## Browser attempt

Direct SSH project cwd; make -C prog sh stdin; node --input-type=module stdin.

```javascript
(async function probe() {
const assert=(await import('node:assert/strict')).default;
const {createServer}=await import('node:http');
const {readFile,appendFile}=await import('node:fs/promises');
const {resolve,extname}=await import('node:path');
const {chromium}=await import('playwright');
const {AccountResponse,CitySelection,CityListResponse,EquipmentListResponse,LocationSearchResponse}=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K07d-shell.md',fence=String.fromCharCode(96).repeat(3);
await appendFile(report,'\nAttempt 1: fixture schema rejected missing PublicContacts strings before browser launch. Corrected all five fields; no product failure or real requests. Booking context expectations use existing ISO normalization.\n');
await appendFile(report,'\n## Browser attempt\n\nDirect SSH project cwd; make -C prog sh stdin; node --input-type=module stdin.\n\n'+fence+'javascript\n('+probe.toString()+')();\n'+fence+'\n');
const id='11111111-1111-4111-8111-111111111111',rid='22222222-2222-4222-8222-222222222222',eid='33333333-3333-4333-8333-333333333333';
const selection=CitySelection.parse({city:{providerPlaceId:'fixture-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},selectionToken:'read-only-fixture'});
const equipment=EquipmentListResponse.parse({items:[{id:eid,name:'Массажный стол'}]}),cities=CityListResponse.parse({items:[selection]});
const account=AccountResponse.parse({id,type:'practitioner',email:'fixture@example.test',status:'active'});
const empty=LocationSearchResponse.parse({items:[],total:0});
const success=LocationSearchResponse.parse({items:[{id,holdingId:id,name:'Пространство Практика',description:'Кабинеты для индивидуальной работы',city:selection.city,address:'Москва, улица Мира, 1',contacts:{phone:'',contactEmail:'',telegram:'',whatsapp:'',website:''},mapUrl:null,interval:{start:'2026-12-10T09:00:00Z',end:'2026-12-10T10:00:00Z',timezone:'Europe/Moscow'},rentalPrice:{fromTotalMinor:'100000',hourlyReferenceFromMinor:'100000',currency:'RUB',durationMinutes:60},rooms:[{id:rid,name:'Кабинет массажа',description:'Светлая комната',equipment:equipment.items,availability:'available',rentalPrice:{totalMinor:'100000',hourlyReferenceMinor:'100000',currency:'RUB',durationMinutes:60}}]}],total:45});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const servers=[],errors=[],cases=[],capture=[];let browser;
async function serve(path){
 const root=resolve(path),server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://local').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}
  try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch{if(req.headers.accept?.includes('text/html'))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));servers.push(server);return 'http://127.0.0.1:'+server.address().port;
}
try{
 const base=await serve('apps/web/dist'),sb=await serve('apps/web/dist/storybook');browser=await chromium.launch();
 async function open({role='guest',query='',eq='ready',restore='ready',results='ready',home=false}={}){
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(10000);
  const state={eq,restore,results},seen=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
  await page.route('**/api/**',async route=>{
   const req=route.request(),url=new URL(req.url()),path=url.pathname;capture.push(req.method()+' '+path);let data,status=200;
   if(path==='/api/v1/auth/sessions/current'&&req.method()==='GET'){data=role==='guest'?{message:'Unauthorized'}:account;status=role==='guest'?401:200;}
   else if(path==='/api/v1/catalogs/equipment'&&req.method()==='GET'){
    if(state.eq==='pending')await new Promise(done=>{state.releaseEq=done;});
    data=state.eq==='error'?{message:'Fixture error'}:equipment;status=state.eq==='error'?503:200;
   }else if(path==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){
    if(state.restore==='pending')await new Promise(done=>{state.releaseCity=done;});
    data=state.restore==='error'?{message:'Fixture error'}:selection;status=state.restore==='error'?503:200;
   }else if(path==='/api/v1/public/geography/cities/search'&&req.method()==='POST')data=cities;
   else if(path==='/api/v1/public/locations'&&req.method()==='GET'){
    seen.push(url.search);if(state.results==='pending')await new Promise(done=>{state.releaseResults=done;});
    data=state.results==='error'?{message:'Fixture error'}:state.results==='empty'?empty:success;status=state.results==='error'?503:200;
   }else{errors.push('unexpected '+req.method()+' '+path);await route.abort();return;}
   await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  });
  await page.goto(base+(home?'/':'/public/locations')+query);await page.locator('main').waitFor();return {page,state,seen};
 }
 const button=(page,name)=>page.getByRole('button',{name,exact:true});
 async function loaded(page){await page.getByText('Найдено локаций: 45',{exact:true}).waitFor();}
 async function focus(el,page){await el.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');assert(await el.evaluate(e=>e===document.activeElement));assert(await el.evaluate(e=>getComputedStyle(e).outlineStyle!=='none'));}
 async function widths(page){for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);}}
 for(const role of ['guest','practitioner']){
  const query='?cityId=fixture-city&start=2026-12-10T12%3A00%3A00&durationMinutes=60';
  const {page,seen}=await open({role,query});await loaded(page);
  assert.equal(await page.locator('main').count(),1);assert.equal(await page.getByRole('heading',{level:1,name:'Пространства',exact:true}).count(),1);
  assert.equal((await page.locator('main').innerText()).includes('₽'),role==='practitioner');
  for(const link of [page.getByRole('link',{name:'Пространство Практика',exact:true}).last(),page.getByRole('link',{name:'Кабинет массажа',exact:true})]){
   const url=new URL(await link.getAttribute('href'),base);
   assert.equal(url.searchParams.get('returnTo'),'/public/locations'+query);assert.equal(url.searchParams.get('roomId'),rid);
   assert.equal(url.searchParams.get('start'),'2026-12-10T09:00:00.000Z');assert.equal(url.searchParams.get('end'),'2026-12-10T10:00:00.000Z');assert.equal(url.searchParams.get('timezone'),'Europe/Moscow');
  }
  await focus(button(page,'Найти площадки'),page);await focus(button(page,'Далее'),page);
  await button(page,'Далее').click();await page.waitForURL(u=>u.searchParams.get('offset')==='20');await loaded(page);assert.equal(new URLSearchParams(seen.at(-1)).get('offset'),'20');
  await page.goBack();await page.waitForURL(u=>!u.searchParams.has('offset'));await loaded(page);
  await page.goForward();await page.waitForURL(u=>u.searchParams.get('offset')==='20');await loaded(page);
  await button(page,'Назад').click();await page.waitForURL(u=>u.searchParams.get('offset')==='0');await loaded(page);
  await button(page,'Найти площадки').click();await page.waitForURL(u=>!u.searchParams.has('offset'));await loaded(page);
  const n=seen.length,again=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');await button(page,'Найти площадки').click();await again;await loaded(page);assert(seen.length>n);
  await button(page,'Сбросить фильтры').click();await page.waitForURL(u=>!u.search);await loaded(page);assert.equal(await page.locator('[name=durationMinutes]').inputValue(),'60');await page.getByText('Все города',{exact:true}).waitFor();
  await widths(page);if(role==='practitioner'){await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'.cache/plan0063/K07d-shell.png',fullPage:true});}
  cases.push(role+': landmark/prices/links/context/offset/back/forward/refetch/reset/focus/viewports PASS');await page.close();
 }
 for(const mode of ['pending','error']){
  const {page,state}=await open({eq:mode});
  if(mode==='pending'){await page.getByText('Загрузка фильтров…',{exact:true}).waitFor();assert.equal(await page.locator('form').count(),0);state.eq='ready';state.releaseEq();}
  else{await button(page,'Повторить загрузку фильтров').waitFor();assert.equal(await page.locator('form').count(),0);await focus(button(page,'Повторить загрузку фильтров'),page);state.eq='ready';await button(page,'Повторить загрузку фильтров').click();}
  await button(page,'Найти площадки').waitFor();await loaded(page);cases.push('equipment '+mode+' recovery PASS');await page.close();
 }
 for(const mode of ['pending','error']){
  const {page,state,seen}=await open({query:'?cityId=fixture-city',restore:mode});await button(page,'Найти площадки').waitFor();
  if(mode==='pending')await page.getByText('Восстанавливаем выбранный город…',{exact:true}).waitFor();else await button(page,'Повторить восстановление города').waitFor();
  await button(page,'Найти площадки').click();assert.equal(seen.length,0);state.restore='ready';
  if(mode==='pending')state.releaseCity();else{await focus(button(page,'Повторить восстановление города'),page);await button(page,'Повторить восстановление города').click();}
  await loaded(page);assert(seen.length>0);assert.equal(await page.getByText('Восстанавливаем выбранный город…',{exact:true}).count(),0);
  cases.push('city '+mode+' submit/request gate and recovery PASS');await page.close();
 }
 {
  const {page,seen}=await open({query:'?durationMinutes=1500'});
  await page.getByRole('alert').filter({hasText:'Максимальная длительность — 1440 минут'}).waitFor();assert.equal(seen.length,0);assert.equal(await page.getByRole('region',{name:'Результаты поиска'}).count(),0);await page.close();
  const s=await open({results:'empty'});await s.page.getByText('Подходящих площадок нет',{exact:true}).waitFor();
  await s.page.locator('[name=start]').fill('2026-12-10T12:00');const n=s.seen.length;
  await button(s.page,'Найти площадки').click();await s.page.getByRole('alert').filter({hasText:'Для поиска по времени выберите город'}).waitFor();assert.equal(s.seen.length,n);assert.equal(await s.page.getByText('Найдено локаций: 45',{exact:true}).count(),0);
  cases.push('invalid URL and submit original messages/no successful request PASS');await s.page.close();
 }
 for(const mode of ['pending','error','empty']){
  const {page,state}=await open({results:mode});
  if(mode==='pending'){await page.getByText('Поиск площадок…',{exact:true}).waitFor();state.results='ready';state.releaseResults();await loaded(page);}
  else if(mode==='error'){await button(page,'Повторить поиск').waitFor();await focus(button(page,'Повторить поиск'),page);state.results='ready';await button(page,'Повторить поиск').click();await loaded(page);}
  else{await page.getByText('Найдено локаций: 0',{exact:true}).waitFor();await page.getByText('Подходящих площадок нет',{exact:true}).waitFor();}
  cases.push('results '+mode+' PASS');await page.close();
 }
 {
  const {page}=await open({home:true});await loaded(page);assert.equal(await page.locator('main').count(),1);assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('main > section').count(),2);assert.equal(await page.getByRole('heading',{level:1,name:'Пространства',exact:true}).count(),0);await widths(page);cases.push('Home embedded section/no duplicate intro/h1 smoke PASS');await page.close();
 }
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 for(const suffix of ['shell-ready','shell-equipment-pending','shell-equipment-error','shell-invalid-url','shell-embedded']){
  const entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/LocationSearch'&&e.id.endsWith('--'+suffix));assert(entry);
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/api/**',async r=>{errors.push('unexpected story API '+r.request().url());await r.abort();});
  await page.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');
  if(suffix==='shell-equipment-pending')await root.getByText('Загрузка фильтров…',{exact:true}).waitFor();
  else if(suffix==='shell-equipment-error')await root.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor();
  else if(suffix==='shell-invalid-url')await root.getByRole('alert').filter({hasText:'Максимальная длительность — 1440 минут'}).waitFor();
  else await root.getByText('Найдено локаций: 1',{exact:true}).waitFor();
  if(suffix==='shell-embedded')assert.equal(await root.locator('h1,main').count(),0);
  await widths(page);await page.close();cases.push('story '+suffix+' PASS');
 }
 assert.deepEqual(errors,[]);
 await appendFile(report,'\nResult: PASS\n\n'+cases.map(x=>'- '+x).join('\n')+'\n\nJS/resource/unexpected API errors: 0. All API intercepted before navigation, fixtures Zod validated, no real writes. Captured requests: '+JSON.stringify(capture)+'\n');
 console.log(cases.join('\n'));
}catch(e){await appendFile(report,'\nBrowser failure: '+String(e)+'\n');throw e;}
finally{if(browser)await browser.close();await Promise.all(servers.map(s=>new Promise(done=>s.close(done))));}
})();
```

Browser failure: TimeoutError: locator.waitFor: Timeout 10000ms exceeded.
Call log:
  - waiting for locator('#storybook-root').getByRole('button', { name: 'Повторить загрузку фильтров', exact: true }) to be visible


Attempt 2 completed every app assertion and first two stories (shell-ready, shell-equipment-pending), then stopped waiting for shell-equipment-error retry button. Code review identifies new Error(...) shadowing by existing export const Error. App assertions completed before failure: both roles/prices/landmarks/context; pagination/Back/Forward/same-query refetch/reset; focus; 1440/390 overflow; equipment and city pending/error/recovery and city guard; validation; result states; embedded Home. These passed groups will not be repeated.

## Visual review

PNG .cache/plan0063/K07d-shell.png visually inspected via direct-SSH base64 image (no local copy). Full standalone page1440: neutral h1 and baseline subtitle, search/refinement/results spacing, readable cards, footer and no overlaps. Matches round4 catalog headline37px/layout direction. Intentional differences: real city search/attribution and timezone hints; actual rental-period/minutes controls; no sorting or duplicate count/reset; approved K07a location/room details and hourly reference prices; B009 media remains placeholder. Fixture returns one item with total45 solely to exercise pagination; screenshot is a mocked UI, not live inventory. Home is compatibility smoke only; no final Home/K07 or server acceptance claim.

Shared B05 coordinator evidence: check2 PASS (check1 failure belonged to K08c callbacks), web build and Storybook build PASS. Initial frozen manifest516 files digest427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. Source remains frozen pending coordinated one-line story correction.

## Attempt 3 — remaining stories only

Corrected new globalThis.Error prevents collision with original Error story export. Coordinator check3/B05-fixed-web/B05-fixed-storybook PASS. Fixed manifest516 digest625bfe27121de495f2e8512566b4dd8b1a0df2f529409174b24dc81e4125f69d.

```javascript
(async function remaining(){
const assert=(await import('node:assert/strict')).default;
const {createServer}=await import('node:http');
const {readFile,appendFile}=await import('node:fs/promises');
const {resolve,extname}=await import('node:path');
const {chromium}=await import('playwright');
const report='memory/verification/0063-K07d-shell.md',fence=String.fromCharCode(96).repeat(3);
await appendFile(report,'\n## Attempt 3 — remaining stories only\n\nCorrected new globalThis.Error prevents collision with original Error story export. Coordinator check3/B05-fixed-web/B05-fixed-storybook PASS. Fixed manifest516 digest625bfe27121de495f2e8512566b4dd8b1a0df2f529409174b24dc81e4125f69d.\n\n'+fence+'javascript\n('+remaining.toString()+')();\n'+fence+'\n');
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'},errors=[],cases=[],requests=[];
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://local').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));
 if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}
 try{const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
 catch{res.writeHead(404).end();}
});
let browser;
try{
 await new Promise(done=>server.listen(0,'127.0.0.1',done));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch();const index=JSON.parse(await readFile(root+'/index.json','utf8'));
 for(const suffix of ['shell-equipment-error','shell-invalid-url','shell-embedded']){
  const entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/LocationSearch'&&e.id.endsWith('--'+suffix));assert(entry,suffix);
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400)errors.push('resource '+r.url());});
  await page.route('**/api/**',async r=>{requests.push(r.request().method()+' '+r.request().url());errors.push('unexpected API');await r.abort();});
  await page.goto(base+'/iframe.html?id='+entry.id+'&viewMode=story');
  const r=page.locator('#storybook-root');
  if(suffix==='shell-equipment-error'){
   await r.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor();
   assert.equal(await r.locator('form').count(),0);
  }else if(suffix==='shell-invalid-url'){
   await r.getByRole('alert').filter({hasText:'Максимальная длительность — 1440 минут'}).waitFor();
   assert.equal(await r.getByRole('region',{name:'Результаты поиска'}).count(),0);
  }else{
   await r.getByText('Найдено локаций: 1',{exact:true}).waitFor();assert.equal(await r.locator('h1,main').count(),0);
  }
  for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  await page.close();cases.push(suffix+' PASS');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 console.log(cases.join('\n'));
 await appendFile(report,'\nAttempt 3 PASS: '+cases.join('; ')+'. JS/resource/unexpected API errors0; no API calls/writes.\n');
}catch(e){await appendFile(report,'\nAttempt 3 FAILED '+String(e)+'; completed '+JSON.stringify(cases)+'; errors '+JSON.stringify(errors)+'; requests '+JSON.stringify(requests)+'\n');throw e;}
finally{if(browser)await browser.close();await new Promise(done=>server.close(done));}
})();
```

Attempt 3 PASS: shell-equipment-error PASS; shell-invalid-url PASS; shell-embedded PASS. JS/resource/unexpected API errors0; no API calls/writes.

## Final verification

PASS: preserved baseline21 files, verbatim useSearchState, all previous story exports, fixed frozen manifest516 files. Report final newline/trailing whitespace checked inline. Commands: direct SSH project cwd; make -C prog sh stdin with Node SHA256/assert; git -C prog diff --check -- three scoped source files and report.

Browser evidence: app assertions and first2 shell stories passed in attempt2; remaining3 stories passed attempt3 after Error export collision correction. Attempt1 failed fixture schema before browser navigation; history retained. Full-page screenshot reviewed; no source app changes after that capture (only story constructor). All page API requests handled by a pre-navigation allow-list and fulfilled/aborted locally; no real API or database writes. Geography POST is mocked, never forwarded. This is UI/request-mapping evidence, not server A01–A34 acceptance.

Limitation: attempt2 stopped at the story error before final arrays (aggregate JS/resource errors and request capture) were appended. Thus app functional assertions are recorded as completed, but the final app-wide zero-error count and capture transcript are NOT VERIFIED; no claim of full aggregate zero-errors. Attempt3 remaining stories recorded JS/resource/unexpected API errors0 and API calls0. No full suite/new tests; no final Home/K07/87-story claim.
