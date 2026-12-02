# K07c — FilterDialog

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. All operations direct SSH; Node/pnpm/browser only Make/Docker.

## Baseline

K07a/K07b/K05 accepted before GO_SOURCE. LocationFilters, LocationSearch.stories and index already dirty; preserved. FilterDialog and LocationRefinements files absent. Shared index: appended only FilterDialog/Props export, then released to K12h. No other index edits.

Preserved SHA256:

```json
{
  "apps/web/src/features/location-search/model/search-params.ts": "6213111f4987a0012bde8aa0377344230099bf20eef27663fe7f3b09b396907f",
  "apps/web/src/features/location-search/model/use-city-search.ts": "877f131ff78b28b35fdc76dc9f4aa4524815a71cf779b04fd0e1be53b11536f2",
  "apps/web/src/features/location-search/model/use-location-search.ts": "6927405245fa047ef2ce793dd93889bac8e148bfb813016e591a5e35ae198ffb",
  "apps/web/src/features/location-search/api/search.ts": "f839b276971604dc0cc9a1c2627cd42558fd68ea2537aa9c9f845704d6c875ed",
  "apps/web/src/shared/public-city/index.ts": "37c8c98a850afdf27273eb86f04ecc98aa7141c14816e2f2d62eeea11904220c",
  "apps/web/src/shared/public-city/CityRestoreStatus.tsx": "ff53b6497957c8719c8c2744a5d1488a950e43252aa241d560d6e89f65742ed3",
  "apps/web/src/shared/public-city/use-restored-city.ts": "bb2436a9ab26fd6205417096edf3546eea34fe72a4e966028716a3fcba5559bc",
  "packages/contracts/src/publication.ts": "1866248d8ac39b43a38880ac913e5ae3c5fbea81a576321db4ce14d5187f5fea",
  "packages/contracts/src/equipment.ts": "ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f",
  "packages/contracts/src/location-editor.ts": "3669e5c23cea9b7fe5429aa5e04dcb62ff45e197fe568f1039c66d627f63dd15",
  "packages/contracts/src/practitioner-search.ts": "957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239",
  "packages/contracts/src/booking-details.ts": "2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef",
  "packages/contracts/src/rental-terms.ts": "b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f",
  "packages/contracts/src/manual-blocks.ts": "bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e",
  "packages/contracts/src/errors.ts": "381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8",
  "packages/contracts/src/health.ts": "7cf7b18c697a0c74af0da4b07afd93d84cca1f1c5505c1699f37ff5ba25304ef",
  "packages/contracts/src/booking-cancellation.ts": "e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f",
  "packages/contracts/src/locations.ts": "8b60334b4164c9a6d640322f64dc3ba867bfb88d5e6bb6a58a67a20ed2290cee",
  "packages/contracts/src/owner-calendar.ts": "ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202",
  "packages/contracts/src/index.ts": "fd9d80202f271d26704f721a6f9332734f8cb224c40f9c322e3951588b9df8c3",
  "packages/contracts/src/practitioner-schedules.ts": "bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5",
  "packages/contracts/src/practitioners.ts": "f98adf23bd35c070cb80000af689ca38a65e7abc87ca4a34005ae1f8a12e2e6f",
  "packages/contracts/src/rooms.ts": "ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653",
  "packages/contracts/src/geography.ts": "092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa",
  "packages/contracts/src/auth.ts": "28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83",
  "packages/contracts/src/location-search.ts": "d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05",
  "packages/contracts/src/room-schedules.ts": "20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f",
  "packages/contracts/src/practitioner-calendar.ts": "7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6",
  "packages/contracts/src/holdings.ts": "41c145dd8e6d1f85e363c424dfab7770eeef3c65c47c12f6426f2949824fd907",
  "packages/contracts/src/activities.ts": "3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b",
  "packages/contracts/src/location-geography.ts": "a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b",
  "packages/contracts/src/services.ts": "bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e",
  "packages/contracts/src/accounts.ts": "cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8",
  "packages/contracts/src/page-lifecycle.ts": "937b58c1a0ec5e537c1cd710100627143f3e4760acaae73f4ff3fc80f810f3cc",
  "packages/contracts/src/booking-confirmation.ts": "517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847",
  "packages/contracts/src/booking-servicing.ts": "a7b407d2bb03258ff85cf7cbb339d5136ff4cb3457ead6ff92a24ec3ce993759",
  "packages/contracts/src/public-availability.ts": "98ccd4a7ce971f3c120ab4a734e45a41cb0fc5a75d6627cad7b99aa1db5385cf",
  "packages/contracts/src/account-lifecycle.ts": "20e46844dd71958e4c40c4c56a279f0eddcc86c9efa7bfc7dec100246ed67b1b",
  "packages/contracts/src/associations.ts": "7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914",
  "packages/contracts/src/public-pages.ts": "eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f",
  "apps/web/src/features/location-search/ui/PublicCityPicker.tsx": "3e858cfdf7cc1fe965b763e72678058df50a6ae170ac840c5059ec421ed4623b",
  "apps/web/src/features/location-search/ui/PublicCityPicker.module.css": "4c6e090c757cb4ffcfb9950b411b006ae335a0cf50503c4ec682204ac3e77ffb",
  "apps/web/src/features/location-search/ui/LocationSearch.tsx": "de6c53b13806334313d41dce1c7e28b16340d1ef6f3baa86ee48aeccc67c01cf",
  "apps/web/src/features/location-search/ui/LocationSearch.module.css": "01e5d7d043fa0b91c9d9564770a18fe3fe48fe3cb1a76b21c881e2b53524ac72"
}
```

Preserved TimeFields SHA256: 6b340d18c1aa45ef7f68dcf5d7246d9eb0cec45da3b8b208e0db54523aa3aef1

## Source implementation

Production FilterDialog composes Modal/Button children and callback actions. LocationFilters owns draft/snapshot and existing formParams/parseSearch preflight. Modal stays inside the one outer form; mounted closed controls remain FormData members. Apply requests native submission after dialog cleanup, including Enter in an open dialog input, preserving browser validation for main fields. TimeFields body preserved verbatim.

Story mapping: source Spaces → shared isolated Spaces presentation + LocationSearch AdditionalFilters real contract. InvalidRange → shared error fixture + feature InvalidRange validation. CancelAndReset → shared callbacks + feature draft behavior. Source Specialists deferred to K08/K19; no fake specialist filters. Shared stories have no feature/model/API imports. Previous LocationSearch story exports preserved.

Scoped Prettier via make -C prog sh: PASS. Scoped git diff --check: PASS. Common check/build owned by coordinator; browser pending GATE_READY. No new tests/dependencies/config/API/DB changes.

## Browser core — exact inline command

Direct SSH project root; make -C prog sh stdin; node --input-type=module stdin.

```javascript
(async function probe(){

const assert = (await import('node:assert/strict')).default;
const {createServer} = await import('node:http');
const {readFile,appendFile} = await import('node:fs/promises');
const {resolve,extname} = await import('node:path');
const {createHash} = await import('node:crypto');
const {chromium} = await import('playwright');
const C = await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K07c-filters.md', errors=[], servers=[], results=[];
const id='11111111-1111-4111-8111-111111111111';
const e1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', e2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const selection=C.CitySelection.parse({city:{providerPlaceId:'fixture-city',name:'Тестовый город',region:'Тестовая область',countryCode:'ru',timezone:'Europe/Moscow'},selectionToken:'read-only-fixture'});
const cities=C.CityListResponse.parse({items:[selection]});
const equipment=C.EquipmentListResponse.parse({items:[{id:e1,name:'Массажный стол'},{id:e2,name:'Зеркало'}]});
const empty=C.LocationSearchResponse.parse({items:[],total:0});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const frozen=JSON.parse(await readFile('.cache/plan0063/B04-source-sha256.json','utf8'));
async function unchanged() {
 for(const [path,sha] of Object.entries(frozen.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);
}
await unchanged();
async function serve(rootPath) {
 const root=resolve(rootPath);
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')) {res.writeHead(404).end();return;}
  try {const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch {if(req.headers.accept?.includes('text/html'))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));servers.push(server);
 return 'http://127.0.0.1:'+server.address().port;
}
let browser;
const base=await serve('apps/web/dist'), storyBase=await serve('apps/web/dist/storybook');
async function pageFor(role='practitioner',query='',emptyEquipment=false) {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 page.setDefaultTimeout(10000);
 const seen=[],api=[],state={role};
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.text().includes('not focusable'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
   if(![base,storyBase].includes(new URL(route.request().url()).origin)){errors.push('external '+route.request().url());await route.abort();}
   else await route.continue();
 });
 await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());api.push(req.method()+' '+u.pathname);
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   body=state.role==='guest'?{message:'Unauthorized'}:C.AccountResponse.parse({id,type:state.role,email:'fixture@example.test',status:'active'});
   status=state.role==='guest'?401:200;
  } else if(u.pathname==='/api/v1/catalogs/equipment'&&req.method()==='GET')body=emptyEquipment?C.EquipmentListResponse.parse({items:[]}):equipment;
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());body=cities;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET')body=selection;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET'){C.LocationSearchQuery.parse(Object.fromEntries(u.searchParams));seen.push(u.searchParams);body=empty;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 if(query!==null){
  await page.goto(base+'/public/locations'+query);
  await page.getByRole('button',{name:'Фильтры',exact:true}).waitFor();
  await page.getByText('Подходящих площадок нет',{exact:true}).waitFor();
  if(role==='practitioner')await page.locator('[name=minTotalMinor]').waitFor({state:'attached'});
 }
 return {page,seen,api,state};
}
const trigger=page=>page.getByRole('button',{name:'Фильтры',exact:true});
const dialog=page=>page.getByRole('dialog',{name:'Фильтры'});
const action=(page,name)=>dialog(page).getByRole('button',{name,exact:true});
async function open(page){await trigger(page).click();await dialog(page).waitFor();}
async function apply(page,seen){
 const n=seen.length;
 const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');
 await action(page,'Показать подборку').click();await response;
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.waitForTimeout(100);
 assert.equal(seen.length,n+1,'apply exactly one request');
 return seen.at(-1);
}
async function stable(page){await page.waitForTimeout(100);}
function pass(name){results.push(name);console.log('PASS '+name);}

await appendFile(report,'\n## Browser core — exact inline command\n\nDirect SSH project root; make -C prog sh stdin; node --input-type=module stdin.\n\n```javascript\n('+probe.toString()+')();\n```\n');
try { browser=await chromium.launch();

 const {page,seen,api}=await pageFor('practitioner','?holdingId='+id+'&locationId='+id+'&cityId=fixture-city&offset=20&equipmentIds='+e1+'&minTotalMinor=10000');
 await page.getByText('Выбран город: Тестовый город',{exact:true}).waitFor();
 await page.locator('[name=start]').fill('2026-12-10T12:00');
 await page.locator('[name=durationMinutes]').fill('90');
 const beforeUrl=page.url(), initialApi=api.length;
 await open(page);
 assert.equal(await page.locator('form').count(),1);
 assert.equal(await page.locator('form form').count(),0);
 await page.getByLabel('Зеркало',{exact:true}).check();
 await page.getByLabel('Цена от',{exact:true}).fill('1250,5');
 await page.getByLabel('Цена от',{exact:true}).press('0');
 await page.getByLabel('Цена до',{exact:true}).fill('1500.75');
 const q=await apply(page,seen);
 assert.equal(q.get('equipmentIds'),e1+','+e2);
 assert.equal(q.get('minTotalMinor'),'125050');assert.equal(q.get('maxTotalMinor'),'150075');
 assert.equal(q.get('holdingId'),id);assert.equal(q.get('locationId'),id);
 assert.equal(q.get('cityId'),'fixture-city');assert.equal(q.get('start'),'2026-12-10T12:00:00');
 assert.equal(q.get('durationMinutes'),'90');assert(!q.has('offset'));
 assert.notEqual(page.url(),beforeUrl);
 pass('apply one request, equipment AND payload, final typed digit, comma/dot minor conversion, city/time/holding/location, offset reset');
 await open(page);assert(await page.getByLabel('Зеркало',{exact:true}).isChecked());
 assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),'1250,50');
 await action(page,'Отмена').click();
 const formData=await page.locator('form').evaluate(form=>{
  const data=new FormData(form);return {equipment:data.getAll('equipmentIds'),min:data.get('minTotalMinor'),max:data.get('maxTotalMinor')};
 });
 assert.deepEqual(formData,{equipment:[e1,e2],min:'1250,50',max:'1500,75'});
 const n=seen.length;const mainResponse=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');
 await page.getByRole('button',{name:'Найти площадки',exact:true}).click();await mainResponse;await stable(page);
 assert.equal(seen.length,n+1);assert.equal(seen.at(-1).get('equipmentIds'),e1+','+e2);
 pass('reopen applied values, closed dialog successful controls without duplicates, main submit');
 for(const mode of ['Отмена','escape','backdrop','Закрыть']){
  await open(page);const oldUrl=page.url(),count=api.length;
  await page.getByLabel('Массажный стол',{exact:true}).uncheck();await page.getByLabel('Цена от',{exact:true}).fill('999');
  if(mode==='escape')await page.keyboard.press('Escape');
  else if(mode==='backdrop')await page.mouse.click(1,1);
  else await action(page,mode).click();
  await dialog(page).waitFor({state:'hidden'});await stable(page);
  assert.equal(page.url(),oldUrl);assert.equal(api.length,count,'cancel no API '+mode);
  assert(await trigger(page).evaluate(el=>el===document.activeElement),'focus return '+mode);
  await open(page);assert(await page.getByLabel('Массажный стол',{exact:true}).isChecked());
  assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),'1250,50');
  await action(page,'Отмена').click();
 }
 pass('cancel/Escape/backdrop/close snapshot restoration, URL/API unchanged, focus return');
 await open(page);
 const first=action(page,'Закрыть'),last=action(page,'Показать подборку');
 await first.focus();await page.keyboard.press('Shift+Tab');assert(await last.evaluate(el=>el===document.activeElement));
 await page.keyboard.press('Tab');assert(await first.evaluate(el=>el===document.activeElement));
 const beforeReset=api.length;await action(page,'Сбросить').click();await stable(page);assert.equal(api.length,beforeReset);
 assert.equal(await page.locator('dialog input:checked').count(),0);
 assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),'');
 assert.equal(await page.getByLabel('Цена до',{exact:true}).inputValue(),'');
 await action(page,'Отмена').click();await open(page);
 assert(await page.getByLabel('Массажный стол',{exact:true}).isChecked());
 await action(page,'Сбросить').click();
 const emptyQ=await apply(page,seen);
 for(const key of ['equipmentIds','minTotalMinor','maxTotalMinor'])assert(!emptyQ.has(key));
 for(const key of ['cityId','start','durationMinutes','holdingId','locationId'])assert.equal(emptyQ.get(key),q.get(key));
 pass('focus trap, reset is draft, cancel reset, empty price bounds omitted, reset preserves primary fields');
 await open(page);
 await page.getByLabel('Массажный стол',{exact:true}).check();
 await page.getByLabel('Зеркало',{exact:true}).check();
 await page.getByLabel('Цена от',{exact:true}).fill('800');
 await page.getByLabel('Цена до',{exact:true}).fill('1600');
 await apply(page,seen);
 const selected=page.url();
 await page.getByRole('button',{name:'Сбросить фильтры',exact:true}).click();await page.waitForURL(u=>!u.search);
 assert.equal(await page.locator('[name=durationMinutes]').inputValue(),'60');
 await page.getByText('Все города',{exact:true}).waitFor();
 await page.goBack();await page.waitForURL(selected);
 await page.getByText('Выбран город: Тестовый город',{exact:true}).waitFor();
 await open(page);assert(await page.getByLabel('Зеркало',{exact:true}).isChecked());
 assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),'800,00');
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:1000});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow '+width);
  assert(await dialog(page).evaluate(el=>el.scrollWidth<=el.clientWidth),'dialog overflow '+width);
  const visual=await dialog(page).evaluate(el=>({background:getComputedStyle(el).backgroundColor,radius:getComputedStyle(el).borderRadius,font:getComputedStyle(el).fontFamily}));
  assert.equal(visual.background,'rgb(255, 255, 255)');assert.notEqual(visual.radius,'0px');console.log('VISUAL '+width+' '+JSON.stringify(visual));
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.screenshot({path:'.cache/plan0063/K07c-filters.png',fullPage:true});
 await action(page,'Отмена').click();
 await page.goForward();await page.waitForURL(u=>!u.search);await open(page);
 assert.equal(await page.locator('dialog input:checked').count(),0);
 assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),'');
 await page.close();
 pass('global reset, Back/Forward URL restoration, desktop1440/narrow390 no overflow, real dialog PNG');

assert.deepEqual(errors,[]);await unchanged();await appendFile(report,'\nPASS: '+results.join('; ')+'\nJS/resource/focus errors: 0. Frozen manifest508 unchanged.\n');
} catch(error){await appendFile(report,'\nFAIL core: '+String(error)+'\nCompleted: '+results.join('; ')+'\n');throw error;} finally {if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));}
})();
```

FAIL core: AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

'90' !== '60'

Completed: apply one request, equipment AND payload, final typed digit, comma/dot minor conversion, city/time/holding/location, offset reset; reopen applied values, closed dialog successful controls without duplicates, main submit; cancel/Escape/backdrop/close snapshot restoration, URL/API unchanged, focus return; focus trap, reset is draft, cancel reset, empty price bounds omitted, reset preserves primary fields

## Remaining navigation/layout (core attempt2, prior passed cases not repeated)

Previous failure: URL wait precedes React remount; wait observable duration before inspecting it. No product edits.

```javascript
(async function remainingNavigation(){

const assert = (await import('node:assert/strict')).default;
const {createServer} = await import('node:http');
const {readFile,appendFile} = await import('node:fs/promises');
const {resolve,extname} = await import('node:path');
const {createHash} = await import('node:crypto');
const {chromium} = await import('playwright');
const C = await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K07c-filters.md', errors=[], servers=[], results=[];
const id='11111111-1111-4111-8111-111111111111';
const e1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', e2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const selection=C.CitySelection.parse({city:{providerPlaceId:'fixture-city',name:'Тестовый город',region:'Тестовая область',countryCode:'ru',timezone:'Europe/Moscow'},selectionToken:'read-only-fixture'});
const cities=C.CityListResponse.parse({items:[selection]});
const equipment=C.EquipmentListResponse.parse({items:[{id:e1,name:'Массажный стол'},{id:e2,name:'Зеркало'}]});
const empty=C.LocationSearchResponse.parse({items:[],total:0});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const frozen=JSON.parse(await readFile('.cache/plan0063/B04-source-sha256.json','utf8'));
async function unchanged() {
 for(const [path,sha] of Object.entries(frozen.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);
}
await unchanged();
async function serve(rootPath) {
 const root=resolve(rootPath);
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')) {res.writeHead(404).end();return;}
  try {const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch {if(req.headers.accept?.includes('text/html'))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));servers.push(server);
 return 'http://127.0.0.1:'+server.address().port;
}
let browser;
const base=await serve('apps/web/dist'), storyBase=await serve('apps/web/dist/storybook');
async function pageFor(role='practitioner',query='',emptyEquipment=false) {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 page.setDefaultTimeout(10000);
 const seen=[],api=[],state={role};
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.text().includes('not focusable'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
   if(![base,storyBase].includes(new URL(route.request().url()).origin)){errors.push('external '+route.request().url());await route.abort();}
   else await route.continue();
 });
 await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());api.push(req.method()+' '+u.pathname);
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   body=state.role==='guest'?{message:'Unauthorized'}:C.AccountResponse.parse({id,type:state.role,email:'fixture@example.test',status:'active'});
   status=state.role==='guest'?401:200;
  } else if(u.pathname==='/api/v1/catalogs/equipment'&&req.method()==='GET')body=emptyEquipment?C.EquipmentListResponse.parse({items:[]}):equipment;
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());body=cities;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET')body=selection;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET'){C.LocationSearchQuery.parse(Object.fromEntries(u.searchParams));seen.push(u.searchParams);body=empty;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 if(query!==null){
  await page.goto(base+'/public/locations'+query);
  await page.getByRole('button',{name:'Фильтры',exact:true}).waitFor();
  await page.getByText('Подходящих площадок нет',{exact:true}).waitFor();
  if(role==='practitioner')await page.locator('[name=minTotalMinor]').waitFor({state:'attached'});
 }
 return {page,seen,api,state};
}
const trigger=page=>page.getByRole('button',{name:'Фильтры',exact:true});
const dialog=page=>page.getByRole('dialog',{name:'Фильтры'});
const action=(page,name)=>dialog(page).getByRole('button',{name,exact:true});
async function open(page){await trigger(page).click();await dialog(page).waitFor();}
async function apply(page,seen){
 const n=seen.length;
 const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');
 await action(page,'Показать подборку').click();await response;
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.waitForTimeout(100);
 assert.equal(seen.length,n+1,'apply exactly one request');
 return seen.at(-1);
}
async function stable(page){await page.waitForTimeout(100);}
function pass(name){results.push(name);console.log('PASS '+name);}

await appendFile(report,'\n## Remaining navigation/layout (core attempt2, prior passed cases not repeated)\n\nPrevious failure: URL wait precedes React remount; wait observable duration before inspecting it. No product edits.\n\n```javascript\n('+remainingNavigation.toString()+')();\n```\n');
try{browser=await chromium.launch();
 const query='?cityId=fixture-city&holdingId='+id+'&locationId='+id+'&start=2026-12-10T12:00:00&durationMinutes=90&equipmentIds='+e1+','+e2+'&minTotalMinor=80000&maxTotalMinor=160000';
 const {page}=await pageFor('practitioner',query);
 await page.getByText('Выбран город: Тестовый город',{exact:true}).waitFor();
 const selected=page.url();
 await page.getByRole('button',{name:'Сбросить фильтры',exact:true}).click();
 await page.waitForURL(u=>!u.search);
 await page.waitForFunction(()=>document.querySelector('[name=durationMinutes]')?.value==='60');
 await page.getByText('Все города',{exact:true}).waitFor();
 await page.goBack();await page.waitForURL(selected);
 await page.getByText('Выбран город: Тестовый город',{exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[name=durationMinutes]')?.value==='90');
 await open(page);assert(await page.getByLabel('Зеркало',{exact:true}).isChecked());
 assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),'800,00');
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===390?844:1000});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow '+width);
  assert(await dialog(page).evaluate(el=>el.scrollWidth<=el.clientWidth),'dialog overflow '+width);
  const visual=await dialog(page).evaluate(el=>({background:getComputedStyle(el).backgroundColor,radius:getComputedStyle(el).borderRadius,font:getComputedStyle(el).fontFamily}));
  assert.equal(visual.background,'rgb(255, 255, 255)');assert.notEqual(visual.radius,'0px');
  await appendFile(report,'\nVisual '+width+': '+JSON.stringify(visual)+'\n');
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.screenshot({path:'.cache/plan0063/K07c-filters.png',fullPage:true});
 await action(page,'Отмена').click();
 await page.goForward();await page.waitForURL(u=>!u.search);
 await page.waitForFunction(()=>document.querySelector('[name=durationMinutes]')?.value==='60');
 await open(page);
 assert.equal(await page.locator('dialog input:checked').count(),0);
 assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),'');
 await page.close();
 pass('global reset settled, Back/Forward URL restoration, desktop1440/narrow390 no overflow, real dialog PNG');

assert.deepEqual(errors,[]);await unchanged();await appendFile(report,'\nPASS: '+results.join('; ')+'\nJS/resource/focus errors0; manifest508 unchanged.\n');}catch(error){await appendFile(report,'\nFAIL navigation: '+String(error)+'\n');throw error;}finally{if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));}
})();
```

Visual 1440: {"background":"rgb(255, 255, 255)","radius":"22px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"}

Visual 390: {"background":"rgb(255, 255, 255)","radius":"22px","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"}

PASS: global reset settled, Back/Forward URL restoration, desktop1440/narrow390 no overflow, real dialog PNG
JS/resource/focus errors0; manifest508 unchanged.

## Validation and roles — exact inline script

```javascript
(async function validationAndRoles(){

const assert = (await import('node:assert/strict')).default;
const {createServer} = await import('node:http');
const {readFile,appendFile} = await import('node:fs/promises');
const {resolve,extname} = await import('node:path');
const {createHash} = await import('node:crypto');
const {chromium} = await import('playwright');
const C = await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K07c-filters.md', errors=[], servers=[], results=[];
const id='11111111-1111-4111-8111-111111111111';
const e1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', e2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const selection=C.CitySelection.parse({city:{providerPlaceId:'fixture-city',name:'Тестовый город',region:'Тестовая область',countryCode:'ru',timezone:'Europe/Moscow'},selectionToken:'read-only-fixture'});
const cities=C.CityListResponse.parse({items:[selection]});
const equipment=C.EquipmentListResponse.parse({items:[{id:e1,name:'Массажный стол'},{id:e2,name:'Зеркало'}]});
const empty=C.LocationSearchResponse.parse({items:[],total:0});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const frozen=JSON.parse(await readFile('.cache/plan0063/B04-source-sha256.json','utf8'));
async function unchanged() {
 for(const [path,sha] of Object.entries(frozen.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);
}
await unchanged();
async function serve(rootPath) {
 const root=resolve(rootPath);
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')) {res.writeHead(404).end();return;}
  try {const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch {if(req.headers.accept?.includes('text/html'))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));servers.push(server);
 return 'http://127.0.0.1:'+server.address().port;
}
let browser;
const base=await serve('apps/web/dist'), storyBase=await serve('apps/web/dist/storybook');
async function pageFor(role='practitioner',query='',emptyEquipment=false) {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 page.setDefaultTimeout(10000);
 const seen=[],api=[],state={role};
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.text().includes('not focusable'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
   if(![base,storyBase].includes(new URL(route.request().url()).origin)){errors.push('external '+route.request().url());await route.abort();}
   else await route.continue();
 });
 await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());api.push(req.method()+' '+u.pathname);
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   body=state.role==='guest'?{message:'Unauthorized'}:C.AccountResponse.parse({id,type:state.role,email:'fixture@example.test',status:'active'});
   status=state.role==='guest'?401:200;
  } else if(u.pathname==='/api/v1/catalogs/equipment'&&req.method()==='GET')body=emptyEquipment?C.EquipmentListResponse.parse({items:[]}):equipment;
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());body=cities;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET')body=selection;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET'){C.LocationSearchQuery.parse(Object.fromEntries(u.searchParams));seen.push(u.searchParams);body=empty;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 if(query!==null){
  await page.goto(base+'/public/locations'+query);
  await page.getByRole('button',{name:'Фильтры',exact:true}).waitFor();
  await page.getByText('Подходящих площадок нет',{exact:true}).waitFor();
  if(role==='practitioner')await page.locator('[name=minTotalMinor]').waitFor({state:'attached'});
 }
 return {page,seen,api,state};
}
const trigger=page=>page.getByRole('button',{name:'Фильтры',exact:true});
const dialog=page=>page.getByRole('dialog',{name:'Фильтры'});
const action=(page,name)=>dialog(page).getByRole('button',{name,exact:true});
async function open(page){await trigger(page).click();await dialog(page).waitFor();}
async function apply(page,seen){
 const n=seen.length;
 const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');
 await action(page,'Показать подборку').click();await response;
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.waitForTimeout(100);
 assert.equal(seen.length,n+1,'apply exactly one request');
 return seen.at(-1);
}
async function stable(page){await page.waitForTimeout(100);}
function pass(name){results.push(name);console.log('PASS '+name);}

await appendFile(report,'\n## Validation and roles — exact inline script\n\n```javascript\n('+validationAndRoles.toString()+')();\n```\n');
try{browser=await chromium.launch();
 const {page,seen}=await pageFor('practitioner','?cityId=fixture-city');
 await page.getByText('Выбран город: Тестовый город',{exact:true}).waitFor();
 await open(page);
 for(const [min,max] of [['5000','1000'],['123.456',''],['-1','']]){
  await page.getByLabel('Цена от',{exact:true}).fill(min);
  await page.getByLabel('Цена до',{exact:true}).fill(max);
  const n=seen.length;
  await action(page,'Показать подборку').click();await dialog(page).getByRole('alert').waitFor();
  assert.equal(seen.length,n);assert.equal(await page.getByLabel('Цена от',{exact:true}).inputValue(),min);
  assert(await page.getByLabel('Цена от',{exact:true}).getAttribute('aria-describedby'));
 }
 await action(page,'Отмена').click();
 pass('invalid range/decimal/negative rejected, draft preserved and associated error');
 for(const [name,value] of [['durationMinutes','14'],['durationMinutes','1441'],['start','2026-12-10T12:07']]){
  await page.locator('[name='+name+']').fill(value);
  await open(page);const n=seen.length;
  await action(page,'Показать подборку').click();await dialog(page).getByRole('alert').waitFor();
  assert.equal(seen.length,n);assert(await dialog(page).isVisible());
  await page.getByLabel('Цена от',{exact:true}).focus();await page.keyboard.press('Enter');
  assert.equal(seen.length,n);
  await action(page,'Отмена').click();
  await page.locator('[name='+name+']').fill(name==='start'?'':'60');
 }
 await page.locator('[name=durationMinutes]').fill('');
 await open(page);const n=seen.length;
 await action(page,'Показать подборку').click();await dialog(page).waitFor({state:'hidden'});
 assert.equal(seen.length,n);
 assert.equal(await page.locator('[name=durationMinutes]').evaluate(el=>el.checkValidity()),false);
 assert(await page.locator('[name=durationMinutes]').evaluate(el=>el===document.activeElement));
 await page.locator('[name=durationMinutes]').fill('60');
 pass('invalid main start/duration and Enter safe, native required focuses main field after close, no disabled validation');
 await open(page);
 await page.getByLabel('Цена от',{exact:true}).fill('100');
 await page.getByLabel('Цена до',{exact:true}).fill('100');
 const equal=await apply(page,seen);assert.equal(equal.get('minTotalMinor'),'10000');assert.equal(equal.get('maxTotalMinor'),'10000');
 await open(page);await page.getByLabel('Цена от',{exact:true}).fill('');
 const upper=await apply(page,seen);assert(!upper.has('minTotalMinor'));assert.equal(upper.get('maxTotalMinor'),'10000');
 await open(page);await page.getByLabel('Цена от',{exact:true}).fill('90');await page.getByLabel('Цена до',{exact:true}).fill('');
 const lower=await apply(page,seen);assert.equal(lower.get('minTotalMinor'),'9000');assert(!lower.has('maxTotalMinor'));
 await page.close();
 pass('equal inclusive boundary accepted, independently empty min/max omitted');
 for(const role of ['guest','owner','admin']){
  const {page:rp,seen:requests}=await pageFor(role,'?minTotalMinor=10000&maxTotalMinor=20000');
  assert.equal(await rp.locator('[name=minTotalMinor],[name=maxTotalMinor]').count(),0);
  assert(!requests.at(-1).has('minTotalMinor'));assert(!requests.at(-1).has('maxTotalMinor'));
  await open(rp);await rp.getByLabel('Массажный стол',{exact:true}).check();
  const rq=await apply(rp,requests);assert.equal(rq.get('equipmentIds'),e1);
  assert(!rq.has('minTotalMinor'));assert(!rq.has('maxTotalMinor'));
  await rp.close();pass(role+' price absent DOM and request');
 }
 const {page:ep,api}=await pageFor('practitioner','',true);
 await open(ep);await dialog(ep).getByText('Нет доступного оборудования',{exact:true}).waitFor();
 assert.equal(await ep.locator('dialog input[type=checkbox]').count(),0);await action(ep,'Отмена').click();
 await ep.getByLabel('Поиск города',{exact:true}).fill('Тест');await ep.getByRole('button',{name:'Найти город',exact:true}).click();
 await ep.getByRole('button',{name:'Тестовый город — Тестовая область',exact:true}).click();
 await ep.getByText('Выбран город: Тестовый город',{exact:true}).waitFor();
 assert(api.includes('POST /api/v1/public/geography/cities/search'));await ep.close();
 pass('empty equipment production EmptyState and schema-validated intercepted geography POST');

assert.deepEqual(errors,[]);await unchanged();await appendFile(report,'\nPASS: '+results.join('; ')+'\nJS/resource/focus errors0; manifest508 unchanged.\n');}catch(error){await appendFile(report,'\nFAIL validation/roles: '+String(error)+'\nCompleted: '+results.join('; ')+'\n');throw error;}finally{if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));}
})();
```

PASS: invalid range/decimal/negative rejected, draft preserved and associated error; invalid main start/duration and Enter safe, native required focuses main field after close, no disabled validation; equal inclusive boundary accepted, independently empty min/max omitted; guest price absent DOM and request; owner price absent DOM and request; admin price absent DOM and request; empty equipment production EmptyState and schema-validated intercepted geography POST
JS/resource/focus errors0; manifest508 unchanged.

## Storybook and live role change — exact inline script

```javascript
(async function storiesAndRoleChange(){

const assert = (await import('node:assert/strict')).default;
const {createServer} = await import('node:http');
const {readFile,appendFile} = await import('node:fs/promises');
const {resolve,extname} = await import('node:path');
const {createHash} = await import('node:crypto');
const {chromium} = await import('playwright');
const C = await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K07c-filters.md', errors=[], servers=[], results=[];
const id='11111111-1111-4111-8111-111111111111';
const e1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', e2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const selection=C.CitySelection.parse({city:{providerPlaceId:'fixture-city',name:'Тестовый город',region:'Тестовая область',countryCode:'ru',timezone:'Europe/Moscow'},selectionToken:'read-only-fixture'});
const cities=C.CityListResponse.parse({items:[selection]});
const equipment=C.EquipmentListResponse.parse({items:[{id:e1,name:'Массажный стол'},{id:e2,name:'Зеркало'}]});
const empty=C.LocationSearchResponse.parse({items:[],total:0});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const frozen=JSON.parse(await readFile('.cache/plan0063/B04-source-sha256.json','utf8'));
async function unchanged() {
 for(const [path,sha] of Object.entries(frozen.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);
}
await unchanged();
async function serve(rootPath) {
 const root=resolve(rootPath);
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')) {res.writeHead(404).end();return;}
  try {const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch {if(req.headers.accept?.includes('text/html'))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));servers.push(server);
 return 'http://127.0.0.1:'+server.address().port;
}
let browser;
const base=await serve('apps/web/dist'), storyBase=await serve('apps/web/dist/storybook');
async function pageFor(role='practitioner',query='',emptyEquipment=false) {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 page.setDefaultTimeout(10000);
 const seen=[],api=[],state={role};
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.text().includes('not focusable'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
   if(![base,storyBase].includes(new URL(route.request().url()).origin)){errors.push('external '+route.request().url());await route.abort();}
   else await route.continue();
 });
 await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());api.push(req.method()+' '+u.pathname);
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   body=state.role==='guest'?{message:'Unauthorized'}:C.AccountResponse.parse({id,type:state.role,email:'fixture@example.test',status:'active'});
   status=state.role==='guest'?401:200;
  } else if(u.pathname==='/api/v1/catalogs/equipment'&&req.method()==='GET')body=emptyEquipment?C.EquipmentListResponse.parse({items:[]}):equipment;
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());body=cities;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET')body=selection;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET'){C.LocationSearchQuery.parse(Object.fromEntries(u.searchParams));seen.push(u.searchParams);body=empty;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 if(query!==null){
  await page.goto(base+'/public/locations'+query);
  await page.getByRole('button',{name:'Фильтры',exact:true}).waitFor();
  await page.getByText('Подходящих площадок нет',{exact:true}).waitFor();
  if(role==='practitioner')await page.locator('[name=minTotalMinor]').waitFor({state:'attached'});
 }
 return {page,seen,api,state};
}
const trigger=page=>page.getByRole('button',{name:'Фильтры',exact:true});
const dialog=page=>page.getByRole('dialog',{name:'Фильтры'});
const action=(page,name)=>dialog(page).getByRole('button',{name,exact:true});
async function open(page){await trigger(page).click();await dialog(page).waitFor();}
async function apply(page,seen){
 const n=seen.length;
 const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');
 await action(page,'Показать подборку').click();await response;
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.waitForTimeout(100);
 assert.equal(seen.length,n+1,'apply exactly one request');
 return seen.at(-1);
}
async function stable(page){await page.waitForTimeout(100);}
function pass(name){results.push(name);console.log('PASS '+name);}

await appendFile(report,'\n## Storybook and live role change — exact inline script\n\n```javascript\n('+storiesAndRoleChange.toString()+')();\n```\n');
try{browser=await chromium.launch();
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const entries=Object.values(index.entries).filter(e=>e.type==='story'&&(
 e.title==='TakeRoom/Anthropic/FilterDialog'||(e.title==='TakeRoom/LocationSearch'&&['additional-filters','invalid-range','cancel-and-reset','guest-filters','empty-equipment'].some(s=>e.id.endsWith('--'+s)))));
 assert.equal(entries.length,8);
 for(const entry of entries){
  const {page}=await pageFor('guest',null);
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:1000});
   await page.goto(storyBase+'/iframe.html?id='+entry.id+'&viewMode=story');
   const root=page.locator('#storybook-root');
   await root.getByRole('button',{name:'Фильтры',exact:true}).waitFor();
   if(!(await root.locator('dialog').evaluate(el=>el.open)))await root.getByRole('button',{name:'Фильтры',exact:true}).click();
   await root.getByRole('dialog',{name:'Фильтры'}).waitFor();
   assert.equal(await root.locator('dialog').count(),1);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'story overflow '+entry.id+width);
   assert(await root.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth),'story dialog overflow '+entry.id+width);
   if(entry.title==='TakeRoom/LocationSearch'){
    if(entry.id.endsWith('--invalid-range')){
      await action(page,'Показать подборку').click();
      await root.getByRole('alert').filter({hasText:'Минимальная цена не может превышать максимальную'}).waitFor();
      assert.equal(await root.getByLabel('Цена от',{exact:true}).inputValue(),'5000,00');
    } else if(entry.id.endsWith('--guest-filters')){
      assert.equal(await root.locator('[name=minTotalMinor],[name=maxTotalMinor]').count(),0);
    } else if(entry.id.endsWith('--empty-equipment')){
      await root.getByText('Нет доступного оборудования',{exact:true}).waitFor();
    } else if(entry.id.endsWith('--cancel-and-reset')){
      await action(page,'Сбросить').click();await action(page,'Отмена').click();
      await root.getByRole('button',{name:'Фильтры',exact:true}).click();
      assert(await root.getByLabel('Массажный стол',{exact:true}).isChecked());
      assert.equal(await root.getByLabel('Цена от',{exact:true}).inputValue(),'1250,50');
    } else {
      await root.getByLabel('Зеркало',{exact:true}).check();
      await root.getByLabel('Цена от',{exact:true}).fill('123.45');
      await action(page,'Показать подборку').click();
      await root.getByRole('status').filter({hasText:'minTotalMinor=12345'}).waitFor();
    }
   } else if(entry.id.endsWith('--invalid-range')){
     await root.getByRole('alert').filter({hasText:'Минимальная цена не может превышать максимальную'}).waitFor();
   } else {
     await root.getByLabel('Массажный стол',{exact:true}).check();await action(page,'Сбросить').click();
     assert(!(await root.getByLabel('Массажный стол',{exact:true}).isChecked()));
     await action(page,'Отмена').click();await root.getByRole('status').filter({hasText:'Отмена'}).waitFor();
   }
  }
  await page.close();pass('Storybook '+entry.id+' desktop1440/narrow390');
 }
 const {page:rp,seen:rs,state}=await pageFor('practitioner','?minTotalMinor=10000&maxTotalMinor=20000');
 await rp.clock.install();
 state.role='owner';
 const roleResponse=rp.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/auth/sessions/current');
 await rp.clock.fastForward(31000);await roleResponse;
 await rp.locator('[name=minTotalMinor]').waitFor({state:'detached'});
 await open(rp);assert.equal(await rp.locator('[name=minTotalMinor],[name=maxTotalMinor]').count(),0);
 await rp.getByLabel('Зеркало',{exact:true}).check();
 const roleQuery=await apply(rp,rs);assert(!roleQuery.has('minTotalMinor'));assert(!roleQuery.has('maxTotalMinor'));
 await rp.close();pass('live canPrice change through mocked session interval remount removes stale price controls/request');

assert.deepEqual(errors,[]);await unchanged();await appendFile(report,'\nPASS: '+results.join('; ')+'\nJS/resource/focus errors0; manifest508 unchanged.\n');}catch(error){await appendFile(report,'\nFAIL stories/role: '+String(error)+'\nCompleted: '+results.join('; ')+'\n');throw error;}finally{if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));}
})();
```

FAIL stories/role: TimeoutError: page.waitForResponse: Timeout 10000ms exceeded while waiting for event "response"
Completed: Storybook takeroom-locationsearch--additional-filters desktop1440/narrow390; Storybook takeroom-locationsearch--invalid-range desktop1440/narrow390; Storybook takeroom-locationsearch--cancel-and-reset desktop1440/narrow390; Storybook takeroom-locationsearch--guest-filters desktop1440/narrow390; Storybook takeroom-locationsearch--empty-equipment desktop1440/narrow390; Storybook takeroom-anthropic-filterdialog--spaces desktop1440/narrow390; Storybook takeroom-anthropic-filterdialog--invalid-range desktop1440/narrow390; Storybook takeroom-anthropic-filterdialog--cancel-and-reset desktop1440/narrow390

## Remaining live role / aggregate errors (role attempt2)

Clock installed before navigation because existing native timers were missed by late installation. Prior 8 story interaction/layout cases not repeated; only their unresolved resource/JS aggregate loaded.

```javascript
(async function remainingRoleAndErrors(){

const assert = (await import('node:assert/strict')).default;
const {createServer} = await import('node:http');
const {readFile,appendFile} = await import('node:fs/promises');
const {resolve,extname} = await import('node:path');
const {createHash} = await import('node:crypto');
const {chromium} = await import('playwright');
const C = await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K07c-filters.md', errors=[], servers=[], results=[];
const id='11111111-1111-4111-8111-111111111111';
const e1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', e2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const selection=C.CitySelection.parse({city:{providerPlaceId:'fixture-city',name:'Тестовый город',region:'Тестовая область',countryCode:'ru',timezone:'Europe/Moscow'},selectionToken:'read-only-fixture'});
const cities=C.CityListResponse.parse({items:[selection]});
const equipment=C.EquipmentListResponse.parse({items:[{id:e1,name:'Массажный стол'},{id:e2,name:'Зеркало'}]});
const empty=C.LocationSearchResponse.parse({items:[],total:0});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const frozen=JSON.parse(await readFile('.cache/plan0063/B04-source-sha256.json','utf8'));
async function unchanged() {
 for(const [path,sha] of Object.entries(frozen.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);
}
await unchanged();
async function serve(rootPath) {
 const root=resolve(rootPath);
 const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!file.startsWith(root+'/')) {res.writeHead(404).end();return;}
  try {const data=await readFile(file);res.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'}).end(data);}
  catch {if(req.headers.accept?.includes('text/html'))res.writeHead(200,{'content-type':'text/html'}).end(await readFile(root+'/index.html'));else res.writeHead(404).end();}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));servers.push(server);
 return 'http://127.0.0.1:'+server.address().port;
}
let browser;
const base=await serve('apps/web/dist'), storyBase=await serve('apps/web/dist/storybook');
async function pageFor(role='practitioner',query='',emptyEquipment=false) {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
 await page.clock.install();
 page.setDefaultTimeout(10000);
 const seen=[],api=[],state={role};
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.text().includes('not focusable'))errors.push(m.text());});
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
   if(![base,storyBase].includes(new URL(route.request().url()).origin)){errors.push('external '+route.request().url());await route.abort();}
   else await route.continue();
 });
 await page.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url());api.push(req.method()+' '+u.pathname);
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   body=state.role==='guest'?{message:'Unauthorized'}:C.AccountResponse.parse({id,type:state.role,email:'fixture@example.test',status:'active'});
   status=state.role==='guest'?401:200;
  } else if(u.pathname==='/api/v1/catalogs/equipment'&&req.method()==='GET')body=emptyEquipment?C.EquipmentListResponse.parse({items:[]}):equipment;
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());body=cities;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET')body=selection;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET'){C.LocationSearchQuery.parse(Object.fromEntries(u.searchParams));seen.push(u.searchParams);body=empty;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 if(query!==null){
  await page.goto(base+'/public/locations'+query);
  await page.getByRole('button',{name:'Фильтры',exact:true}).waitFor();
  await page.getByText('Подходящих площадок нет',{exact:true}).waitFor();
  if(role==='practitioner')await page.locator('[name=minTotalMinor]').waitFor({state:'attached'});
 }
 return {page,seen,api,state};
}
const trigger=page=>page.getByRole('button',{name:'Фильтры',exact:true});
const dialog=page=>page.getByRole('dialog',{name:'Фильтры'});
const action=(page,name)=>dialog(page).getByRole('button',{name,exact:true});
async function open(page){await trigger(page).click();await dialog(page).waitFor();}
async function apply(page,seen){
 const n=seen.length;
 const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/locations');
 await action(page,'Показать подборку').click();await response;
 await page.waitForFunction(()=>!document.querySelector('dialog[open]'));
 await page.waitForTimeout(100);
 assert.equal(seen.length,n+1,'apply exactly one request');
 return seen.at(-1);
}
async function stable(page){await page.waitForTimeout(100);}
function pass(name){results.push(name);console.log('PASS '+name);}

await appendFile(report,'\n## Remaining live role / aggregate errors (role attempt2)\n\nClock installed before navigation because existing native timers were missed by late installation. Prior 8 story interaction/layout cases not repeated; only their unresolved resource/JS aggregate loaded.\n\n```javascript\n('+remainingRoleAndErrors.toString()+')();\n```\n');
try{browser=await chromium.launch();
 const {page:rp,seen:rs,state}=await pageFor('practitioner','?minTotalMinor=10000&maxTotalMinor=20000');
 state.role='owner';
 const roleResponse=rp.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/auth/sessions/current');
 await rp.clock.fastForward(31000);await roleResponse;
 await rp.locator('[name=minTotalMinor]').waitFor({state:'detached'});
 await open(rp);assert.equal(await rp.locator('[name=minTotalMinor],[name=maxTotalMinor]').count(),0);
 await rp.getByLabel('Зеркало',{exact:true}).check();
 const roleQuery=await apply(rp,rs);assert(!roleQuery.has('minTotalMinor'));assert(!roleQuery.has('maxTotalMinor'));
 await actionAfterClosed(rp);
 await rp.close();pass('live canPrice change via mocked session interval removes stale price controls/request; closed dialog not in accessibility snapshot or Tab order');
 async function actionAfterClosed(page){
  const tree=await page.locator('body').ariaSnapshot();assert(!tree.includes('Массажный стол'));assert(!tree.includes('Зеркало'));
  await trigger(page).focus();
  for(let i=0;i<6;i++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>!document.activeElement?.closest('dialog')));}
 }
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const entries=Object.values(index.entries).filter(e=>e.type==='story'&&(e.title==='TakeRoom/Anthropic/FilterDialog'||(e.title==='TakeRoom/LocationSearch'&&['additional-filters','invalid-range','cancel-and-reset','guest-filters','empty-equipment'].some(s=>e.id.endsWith('--'+s)))));
 for(const entry of entries){
  const {page}=await pageFor('guest',null);
  await page.goto(storyBase+'/iframe.html?id='+entry.id+'&viewMode=story');
  await page.locator('#storybook-root').getByRole('button',{name:'Фильтры',exact:true}).waitFor();
  await page.close();
 }
 pass('previously completed stories resource/JS aggregate supplemental check');

assert.deepEqual(errors,[]);await unchanged();await appendFile(report,'\nPASS: '+results.join('; ')+'\nJS/resource/focus errors0; manifest508 unchanged.\n');}catch(error){await appendFile(report,'\nFAIL remaining role: '+String(error)+'\nCompleted: '+results.join('; ')+'\nErrors: '+JSON.stringify(errors)+'\n');throw error;}finally{if(browser)await browser.close();for(const server of servers)await new Promise(done=>server.close(done));}
})();
```

PASS: live canPrice change via mocked session interval removes stale price controls/request; closed dialog not in accessibility snapshot or Tab order; previously completed stories resource/JS aggregate supplemental check
JS/resource/focus errors0; manifest508 unchanged.

## Final acceptance

- Common coordinator gate: `make -C prog check` B04 attempt2 PASS; `make -C prog sh` stdin `pnpm --filter @app/web run build` and `pnpm --filter @app/web run storybook:build` PASS. Evidence: memory/verification/0063-B04.md and .cache/plan0063/B04-{check-2,web,storybook}.log. K07c needed no source fixes after SOURCE_READY.
- Browser: all scoped cases completed. Two harness failures retained above: early read after URL reset (navigation attempt2 PASS); clock installed after application timers (live-role attempt2 PASS). Passed interaction stages were not repeated. No product defect or limit escalation.
- All API routes intercepted before navigation, unexpected API/external requests abort. Response fixtures parsed with installed schemas; requests parsed with LocationSearchQuery/SearchCitiesRequest. No real DB requests/writes.
- Source AND semantics verified as both equipment IDs once in outgoing payload; this is UI/request mapping, not server-side AND proof. Inclusive boundary equality and exact money conversions verified; no money-rule rewrite.
- Original Spaces maps to isolated shared Spaces plus feature AdditionalFilters; InvalidRange maps to shared error fixture plus actual feature validation; CancelAndReset verifies both layers. All eight new stories at desktop1440 and narrow390 PASS. Source Specialists is deferred to K08/K19.
- Screenshot: .cache/plan0063/K07c-filters.png, real practitioner catalog modal at1440x1000. Visually inspected through SSH image bytes, no VM copy. White rounded panel, dimmed blurred backdrop, two-column equipment/prices, separated footer and readable controls match chosen FilterDialog/Modal; extra cancel action required by production semantics. At390 refinements stack; page and dialog horizontal overflow0.
- Frozen B04 manifest508 digest ac6d355d51d0c70ba41f5dc33dfb05cbe64e651382fe023865d62c42eccf3d3f unchanged during browser runs. No source/dist edits after SOURCE_READY.
- Changes are exactly eight scoped source/story/index files, this report and PNG. No new script/server/fixture/test/config files, dependencies, APIs, DB changes, full suite, deploy, commit or push. Existing dirty baseline preserved.
- Final Home/K07/K08 composition and K19 full87-story acceptance remain separate mandatory work.

## Exact format command

Direct SSH project root, `make -C prog sh` stdin:

```sh
pnpm exec prettier --write apps/web/src/shared/ui/FilterDialog.tsx apps/web/src/shared/ui/FilterDialog.module.css apps/web/src/shared/ui/FilterDialog.stories.js apps/web/src/features/location-search/ui/LocationFilters.tsx apps/web/src/features/location-search/ui/LocationRefinements.tsx apps/web/src/features/location-search/ui/LocationRefinements.module.css apps/web/src/features/location-search/ui/LocationSearch.stories.js
```

Final Enter handler addition was formatted once with `pnpm exec prettier --write apps/web/src/features/location-search/ui/LocationFilters.tsx`, through the same Make/Docker stdin.

## Final preservation inline check

```javascript
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const report='memory/verification/0063-K07c-filters.md';
const text=await readFile(report,'utf8');
const baseline=JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]);
for(const [file,sha] of Object.entries(baseline))assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha,file);
const source=await readFile('apps/web/src/features/location-search/ui/LocationFilters.tsx','utf8');
assert.equal(createHash('sha256').update(source.slice(source.indexOf('function TimeFields('))).digest('hex'),text.match(/Preserved TimeFields SHA256: (\w+)/)[1]);
const previous=['Empty','Loading','Error','Guest','Practitioner','EmptyLocation','CompactFilters','Interval','GuestInterval','PaginationFirst','PaginationMiddle','PaginationLast','LongResults'];
const stories=await readFile('apps/web/src/features/location-search/ui/LocationSearch.stories.js','utf8');
for(const name of previous)assert(stories.includes('export const '+name+' ='),name);
for(const file of ['apps/web/src/shared/ui/FilterDialog.tsx','apps/web/src/shared/ui/FilterDialog.module.css','apps/web/src/shared/ui/FilterDialog.stories.js','apps/web/src/features/location-search/ui/LocationRefinements.tsx','apps/web/src/features/location-search/ui/LocationRefinements.module.css',report]){
 const value=await readFile(file,'utf8');assert(value.endsWith('\n'),file+' newline');assert(!/[ \t]+$/m.test(value),file+' trailing');
}
const frozen=JSON.parse(await readFile('.cache/plan0063/B04-source-sha256.json','utf8'));
for(const [file,sha] of Object.entries(frozen.files))assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha,file);
const result='PASS preserved baseline '+Object.keys(baseline).length+' SHA256; verbatim TimeFields; 13 previous story exports; new text whitespace/newlines; frozen manifest508.';
console.log(result);await appendFile(report,'\nFinal preservation check: '+result+'\n');

```

Final preservation check: PASS preserved baseline 44 SHA256; verbatim TimeFields; 13 previous story exports; new text whitespace/newlines; frozen manifest508.

Final command: git -C prog diff --check -- apps/web/src/shared/ui apps/web/src/features/location-search/ui memory/verification/0063-K07c-filters.md → PASS.
