# K08b — Practitioner search fields

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. All commands direct SSH; Node/browser via Make/Docker.

## Baseline

Only prior K08a result TSX modified and result CSS untracked in scoped UI directory. Target TSX/CSS files tracked and clean; three new field CSS modules/report/PNG absent. Existing dirty baseline preserved.

Immutable source SHA256:

```json
{
  "apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx": "7cf46e45bbc81b2d09731aabf34f6aa1dc90f7067e73957bc8457cb89190e2c9",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js": "d361bfb4059278c0638f0f7c323477f89bc858342e929c818dc285d19647cedc",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx": "525cca71f395f64af83d545746cc31f9576a3df12ee255aa36b4aabbd74e4d69",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css": "44b5961ceeb8e3ab80f7772cb7e8cc4ce4fa1f8e0f3be25f0ba0e49898885c91",
  "apps/web/src/features/practitioner-search/model/search-params.ts": "04d0b97c2383fbd9924ca719e4036fd0bf040b6504800bd5043ef0238054c026",
  "apps/web/src/features/practitioner-search/model/use-practitioner-search.ts": "07b60893f24e9a71508f6803f37ee8639953a28fa800199c6ce36f418ed9d9e1",
  "apps/web/src/features/practitioner-search/model/use-public-city-search.ts": "caac92cb9bf80271590f6289e993df41825ce55141ceb2d0f988c6b151bc9244",
  "apps/web/src/features/practitioner-search/api/search.ts": "4bd5a33d9a05f818eec4c4a4012ca783ad219795a3991ff91531a610adcdc02a",
  "apps/web/src/shared/public-city/CityRestoreStatus.tsx": "ff53b6497957c8719c8c2744a5d1488a950e43252aa241d560d6e89f65742ed3",
  "apps/web/src/shared/public-city/index.ts": "37c8c98a850afdf27273eb86f04ecc98aa7141c14816e2f2d62eeea11904220c",
  "apps/web/src/shared/public-city/use-restored-city.ts": "bb2436a9ab26fd6205417096edf3546eea34fe72a4e966028716a3fcba5559bc",
  "packages/contracts/src/account-lifecycle.ts": "20e46844dd71958e4c40c4c56a279f0eddcc86c9efa7bfc7dec100246ed67b1b",
  "packages/contracts/src/accounts.ts": "cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8",
  "packages/contracts/src/activities.ts": "3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b",
  "packages/contracts/src/associations.ts": "7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914",
  "packages/contracts/src/auth.ts": "28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83",
  "packages/contracts/src/booking-cancellation.ts": "e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f",
  "packages/contracts/src/booking-confirmation.ts": "517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847",
  "packages/contracts/src/booking-details.ts": "2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef",
  "packages/contracts/src/booking-servicing.ts": "a7b407d2bb03258ff85cf7cbb339d5136ff4cb3457ead6ff92a24ec3ce993759",
  "packages/contracts/src/equipment.ts": "ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f",
  "packages/contracts/src/errors.ts": "381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8",
  "packages/contracts/src/geography.ts": "092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa",
  "packages/contracts/src/health.ts": "7cf7b18c697a0c74af0da4b07afd93d84cca1f1c5505c1699f37ff5ba25304ef",
  "packages/contracts/src/holdings.ts": "41c145dd8e6d1f85e363c424dfab7770eeef3c65c47c12f6426f2949824fd907",
  "packages/contracts/src/index.ts": "fd9d80202f271d26704f721a6f9332734f8cb224c40f9c322e3951588b9df8c3",
  "packages/contracts/src/location-editor.ts": "3669e5c23cea9b7fe5429aa5e04dcb62ff45e197fe568f1039c66d627f63dd15",
  "packages/contracts/src/location-geography.ts": "a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b",
  "packages/contracts/src/location-search.ts": "d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05",
  "packages/contracts/src/locations.ts": "8b60334b4164c9a6d640322f64dc3ba867bfb88d5e6bb6a58a67a20ed2290cee",
  "packages/contracts/src/manual-blocks.ts": "bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e",
  "packages/contracts/src/owner-calendar.ts": "ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202",
  "packages/contracts/src/page-lifecycle.ts": "937b58c1a0ec5e537c1cd710100627143f3e4760acaae73f4ff3fc80f810f3cc",
  "packages/contracts/src/practitioner-calendar.ts": "7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6",
  "packages/contracts/src/practitioner-schedules.ts": "bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5",
  "packages/contracts/src/practitioner-search.ts": "957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239",
  "packages/contracts/src/practitioners.ts": "f98adf23bd35c070cb80000af689ca38a65e7abc87ca4a34005ae1f8a12e2e6f",
  "packages/contracts/src/public-availability.ts": "98ccd4a7ce971f3c120ab4a734e45a41cb0fc5a75d6627cad7b99aa1db5385cf",
  "packages/contracts/src/public-pages.ts": "eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f",
  "packages/contracts/src/publication.ts": "1866248d8ac39b43a38880ac913e5ae3c5fbea81a576321db4ce14d5187f5fea",
  "packages/contracts/src/rental-terms.ts": "b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f",
  "packages/contracts/src/room-schedules.ts": "20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f",
  "packages/contracts/src/rooms.ts": "ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653",
  "packages/contracts/src/services.ts": "bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e",
  "apps/web/src/shared/ui/SearchBar.tsx": "3c6562dac8a8250fa064902e8fea50b1de9be4a29718b0d1356e11d747693a81",
  "apps/web/src/shared/ui/SearchBar.module.css": "ae8e1e27eb9b095d9bc7aa72d87a8dad5c9a0dae2ed2178222bb455a5a6df80f",
  "apps/web/src/shared/ui/SearchBar.stories.js": "4f133160ea1ee3de51944554ad6dc5d934b5c3df1c81faed5b6ba34bdb13049b",
  "apps/web/src/shared/ui/SpecialistCard.tsx": "f3872cdc514d5966b3ec976eedcd6f5a1aaa4f10482fcb11d13638c9d9a5ee8b",
  "apps/web/src/shared/ui/SpecialistCard.module.css": "be4616ff5a5e7cfdf270caad9ab0586c7c35daaeb7b34ea94a974af630422394",
  "apps/web/src/shared/ui/SpecialistCard.stories.js": "3f6cf01fb622c139a1f5754605910bdb107e4100c7b6718909c771baf5d4d4c0"
}
```

## Source

Implemented and verified. Shared SearchBar/index and hooks/API/contracts unchanged. Activity/service refinements remain legacy kit; orchestration/intro and final Home are separate mandatory tasks.

## Browser attempt 1

Command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.

~~~js
(async function probe() {
const assert=(await import('node:assert/strict')).default,fs=await import('node:fs/promises');
const {resolve,extname}=await import('node:path'),{createRequire}=await import('node:module'),{createServer}=await import('node:http'),{createHash}=await import('node:crypto'),{chromium}=await import('playwright'),C=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K08b-practitioner-search-fields.md';
await fs.appendFile(report,'\n## Browser attempt 1\n\nCommand: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.\n\n~~~js\n('+probe.toString()+')();\n~~~\n');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const city={providerPlaceId:'k08b-city',name:'Москва',region:'Московская область',countryCode:'ru',timezone:'Europe/Moscow'};
const selection=C.CitySelection.parse({city,selectionToken:'k08b-read-only-token'});
const locationCity={...city,providerPlaceId:'k08b-location',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},locationName='Пространство для профессиональной практики с длинным названием';
const locations=C.LocationSearchResponse.parse({items:[{id:id(1),holdingId:id(2),name:locationName,description:null,city:locationCity,address:'Проспект Академика Лаврентьева, дом 100, корпус 25',contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(3),name:'Массажист'}]});
const services=C.ServiceListResponse.parse({items:[{id:id(4),name:'Массаж лица',activityIds:[id(3)]},{id:id(5),name:'Массаж спины',activityIds:[id(3)]}]});
const cities=C.CityListResponse.parse({items:[selection]}),account=C.AccountResponse.parse({id:id(6),type:'practitioner',email:'fixture@example.test',status:'active'});
const response=C.PractitionerSearchResponse.parse({items:[{practitioner:{id:id(7),resource:'practitioners',name:'Анна Мастер',description:'Проверка сохранённых информационных часов.',city,education:null,contacts,activities:activities.items,services:[],schedule:{weekly:[],exceptions:[]}},matchingIntervals:[{startAt:'2026-12-10T09:00:00+03:00',endAt:'2026-12-10T12:00:00+03:00'},{startAt:'2026-12-10T14:00:00+03:00',endAt:'2026-12-10T18:00:00+03:00'}]}],total:1,searchCity:city});
let web,browser,storyServer;const errors=[],passed=[],failed=[];
const requireWeb=createRequire(resolve('apps/web/package.json')),{preview}=await import(requireWeb.resolve('vite'));
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
async function record(name,run){try{await run();passed.push(name);console.log('PASS '+name);}catch(e){failed.push(name+': '+e.stack);console.log('FAIL '+name+': '+e.message);}}
try {
web=await preview({root:resolve('apps/web'),configFile:false,preview:{host:'127.0.0.1',port:0,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;browser=await chromium.launch();
async function pageFor(query='',role='guest',restore='ready') {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});page.setDefaultTimeout(10000);
 const seen=[],state={geo:0,geoError:false,geoDelay:0,restore};
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin!==base){errors.push('external '+u);await route.abort();return;}if(!u.pathname.startsWith('/api/')){await route.continue();return;}
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){body=role==='guest'?{message:'Unauthorized'}:account;status=role==='guest'?401:200;}
  else if(u.pathname==='/api/v1/catalogs/activities'&&req.method()==='GET')body=activities;
  else if(u.pathname==='/api/v1/catalogs/services'&&req.method()==='GET')body=services;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET')body=locations;
  else if(u.pathname==='/api/v1/public/practitioners/search'&&req.method()==='POST'){seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));body=response;}
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());state.geo++;if(state.geoDelay)await sleep(state.geoDelay);body=state.geoError?{message:'Fixture unavailable'}:cities;status=state.geoError?503:200;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){if(state.restore==='pending')await new Promise(done=>{state.release=done;});body=state.restore==='error'?{message:'Fixture unavailable'}:selection;status=state.restore==='error'?503:200;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto(base+'/public/practitioners'+query);await page.getByRole('button',{name:'Найти мастеров',exact:true}).waitFor();return {page,seen,state};
}
const submit=p=>p.getByRole('button',{name:'Найти мастеров',exact:true}),loc=p=>p.getByRole('combobox',{name:/Локация/});
async function search(p){const wait=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/practitioners/search');await submit(p).click();await wait;await p.getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();}
async function selectLocation(p,value){await loc(p).click();await p.getByRole('option',{name:value}).click();}
await record('default-city-location-keyboard',async()=>{
 const {page:p,seen,state}=await pageFor();
 assert.equal(await p.locator('form').count(),1);assert.equal(await p.locator('[name=start]').inputValue(),'');assert.equal(await p.locator('[name=end]').inputValue(),'');
 await p.getByText('Все города',{exact:true}).waitFor();assert.match(await loc(p).textContent(),/Все локации/);
 const q=p.getByLabel('Поиск города',{exact:true}),find=p.getByRole('button',{name:'Найти город',exact:true});
 await q.fill('Мо');await find.click();await p.getByRole('alert').filter({hasText:'Введите от 3 до 200 символов'}).waitFor();assert.equal(state.geo,0);
 await q.fill('Москва');state.geoDelay=250;await find.click();await p.getByRole('status').filter({hasText:'Поиск городов…'}).waitFor();assert.equal(await find.isDisabled(),true);
 await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();await p.getByText('Выбран город: Москва',{exact:true}).waitFor();await p.getByText('Часовой пояс поиска: Europe/Moscow',{exact:true}).waitFor();
 await selectLocation(p,new RegExp(locationName));assert.equal(await q.isDisabled(),true);assert.equal(await p.getByRole('group',{name:'Город мастера',exact:true}).locator('button:enabled,input:enabled').count(),0);
 await p.getByText('Часовой пояс поиска: Asia/Novosibirsk',{exact:true}).waitFor();await selectLocation(p,'Все локации');assert.equal(await q.isEnabled(),true);await p.getByText('Выбран город: Москва',{exact:true}).waitFor();
 await loc(p).focus();await p.keyboard.press('ArrowDown');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');assert.equal(await loc(p).evaluate(e=>e===document.activeElement),true);
 await loc(p).press('Space');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');
 const count=seen.length;await q.fill('Казань');await p.getByText('Все города',{exact:true}).waitFor();state.geoError=true;await find.click();await p.getByRole('alert').filter({hasText:'Не удалось найти город'}).waitFor();
 state.geoError=false;await find.click();await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();await p.getByRole('button',{name:'Убрать город',exact:true}).click();assert.equal(await q.inputValue(),'');assert.equal(seen.length,count);
 assert.equal(await p.getByRole('link',{name:'Поиск городов — Geoapify'}).getAttribute('href'),'https://www.geoapify.com/');await q.focus();await p.keyboard.press('Tab');assert.equal(await find.evaluate(e=>e===document.activeElement),true);await p.close();
});
await record('URL-FormData-refetch-history-roles-mobile',async()=>{
 for(const role of ['guest','practitioner']){
  const params=new URLSearchParams({locationId:id(1),activityId:id(3),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'20'});params.append('serviceIds',id(4));params.append('serviceIds',id(5));
  const {page:p,seen}=await pageFor('?'+params,role);await p.getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.equal(await p.locator('[name=start]').inputValue(),'2026-12-10T09:00');assert.equal(await p.locator('details').getAttribute('open'),null);
  const data=await p.locator('form').evaluate(f=>Array.from(new FormData(f).entries()));assert.deepEqual(data.filter(([k])=>k==='serviceIds').map(([,v])=>v),[id(4),id(5)]);
  await search(p);await p.waitForURL(u=>!u.searchParams.has('offset'));assert.deepEqual(seen.at(-1),{locationId:id(1),activityId:id(3),serviceIds:[id(4),id(5)],interval:{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:1080},offset:0,limit:20});
  const n=seen.length;await search(p);assert.equal(seen.length,n+1);await p.getByText('Деятельность и услуги',{exact:true}).click();assert.equal(await p.getByLabel('Массаж лица',{exact:true}).isChecked(),true);assert.equal(await p.getByLabel('Массаж спины',{exact:true}).isChecked(),true);await p.getByText('Деятельность и услуги',{exact:true}).click();
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===1440?1000:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);}
  await p.setViewportSize({width:1440,height:1000});if(role==='guest')await p.screenshot({path:'.cache/plan0063/K08b-practitioner-search-fields.png',fullPage:true});
  await p.getByRole('button',{name:'Сбросить фильтры',exact:true}).click();await p.waitForURL(u=>!u.search);await p.getByText('Все города',{exact:true}).waitFor();assert.equal(await p.locator('[name=start]').inputValue(),'');
  await p.goBack();await p.waitForURL(u=>u.searchParams.get('locationId')===id(1));assert.equal(await p.locator('[name=start]').inputValue(),'2026-12-10T09:00');await p.goForward();await p.waitForURL(u=>!u.search);assert.equal(await p.locator('[name=end]').inputValue(),'');
  assert.match(await p.locator('main').innerText(),/не подтверждают присутствие/);await p.close();
 }
});
await record('stale-location',async()=>{
 const {page:p,seen}=await pageFor('?locationId='+id(99));await p.getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.match(await loc(p).textContent(),/Локация недоступна/);assert(await p.getByLabel('Поиск города',{exact:true}).isDisabled());await search(p);assert.equal(seen.at(-1).locationId,id(99));await p.close();
});
await record('date-validation-city-timezone',async()=>{
 const {page:p,seen}=await pageFor();const start=p.locator('[name=start]'),end=p.locator('[name=end]');await p.getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();const initial=seen.length;
 await start.fill('2026-12-10T09:00');await end.fill('2026-12-10T10:00');await submit(p).click();await p.getByRole('alert').filter({hasText:'Для поиска по времени выберите город или локацию'}).waitFor();assert.equal(seen.length,initial);
 await end.fill('');await submit(p).click();await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();await end.fill('2026-12-10T08:00');await submit(p).click();await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();assert.equal(seen.length,initial);
 await start.fill('2026-12-10T09:01');await end.fill('2026-12-10T10:00');assert.equal(await start.evaluate(e=>e.validity.stepMismatch),true);await submit(p).click();assert.equal(seen.length,initial);
 await start.fill('');await end.fill('');await search(p);await p.getByLabel('Поиск города',{exact:true}).fill('Москва');await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();
 await start.fill('2026-12-10T09:00');await end.fill('2026-12-10T10:00');await search(p);assert.equal(seen.at(-1).cityToken,selection.selectionToken);assert.deepEqual(seen.at(-1).interval,{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:600});assert(!p.url().includes('token'));assert.equal(new URL(p.url()).searchParams.get('cityId'),city.providerPlaceId);await p.close();
});
await record('restore-pending-error-retry',async()=>{
 for(const mode of ['pending','error']){
 const {page:p,seen,state}=await pageFor('?cityId='+city.providerPlaceId+'&start=2026-12-10T09%3A00&end=2026-12-10T10%3A00','guest',mode);
 if(mode==='pending'){await p.getByText('Восстанавливаем выбранный город…',{exact:true}).waitFor();await submit(p).click();assert.equal(seen.length,0);state.restore='ready';state.release();}
 else {await p.getByText('Не удалось восстановить выбранный город',{exact:true}).waitFor();await submit(p).click();assert.equal(seen.length,0);state.restore='ready';await p.getByRole('button',{name:'Повторить восстановление города',exact:true}).click();}
 await p.getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.equal(seen.at(-1).cityToken,selection.selectionToken);await p.getByText('Выбран город: Москва',{exact:true}).waitFor();await p.close();
 }
});
await record('computed-styles-separate-intervals',async()=>{
 const {page:p}=await pageFor();await p.getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();
 const styles=await p.locator('[name=start]').evaluate(e=>{const s=getComputedStyle(e),t=getComputedStyle(document.documentElement);return {font:s.fontFamily,trFont:t.getPropertyValue('--tr-font-family').trim(),radius:s.borderRadius,trRadius:t.getPropertyValue('--tr-radius-field').trim(),padding:s.paddingTop,margin:s.marginTop};});
 assert.equal(styles.font,styles.trFont);assert.equal(styles.radius,styles.trRadius);assert.equal(styles.padding,'12px');assert.equal(styles.margin,'0px');
 const label=await p.getByText('Начало интервала',{exact:true}).evaluate(e=>({font:getComputedStyle(e).fontSize,margin:getComputedStyle(e).marginTop}));assert.equal(label.font,'13px');assert.equal(label.margin,'0px');await p.locator('[name=start]').focus();assert.equal(await p.locator('[name=start]').evaluate(e=>getComputedStyle(e).outlineWidth),'3px');
 const text=await p.locator('main').innerText();assert.match(text,/09:00.*12:00/s);assert.match(text,/14:00.*18:00/s);await p.close();
});
await record('storybook-desktop-mobile',async()=>{
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'},root=resolve('apps/web/dist/storybook');
 storyServer=createServer(async(req,res)=>{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/')){res.writeHead(404).end();return;}try{res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(await fs.readFile(path));}catch{res.writeHead(404).end();}});
 await new Promise(done=>storyServer.listen(0,'127.0.0.1',done));const sb='http://127.0.0.1:'+storyServer.address().port,index=JSON.parse(await fs.readFile(root+'/index.json','utf8')),entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/PractitionerSearch'&&e.id.endsWith('--filters-and-results'));assert(entry);
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.route('**/api/**',r=>{errors.push('unexpected story API');return r.abort();});await p.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');const scope=p.locator('#storybook-root');await scope.getByRole('button',{name:'Найти мастеров',exact:true}).waitFor();assert.equal(await scope.locator('form').count(),1);assert.equal(await scope.getByRole('group',{name:'Параметры поиска',exact:true}).count(),1);
 for(const width of [1440,390]){await p.setViewportSize({width,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}await p.close();
});
await record('immutable-hashes-whitespace',async()=>{
 const reportText=await fs.readFile(report,'utf8'),fence=String.fromCharCode(96).repeat(3),hashes=JSON.parse(reportText.split(fence+'json\n')[1].split('\n'+fence)[0]);
 for(const [path,hash]of Object.entries(hashes))assert.equal(createHash('sha256').update(await fs.readFile(path)).digest('hex'),hash,path);
 for(const path of ['SearchFilters.module.css','SearchTimeFields.module.css','PublicCityPicker.module.css'].map(n=>'apps/web/src/features/practitioner-search/ui/'+n)){const t=await fs.readFile(path,'utf8');assert(t.endsWith('\n'));assert(!/[ \t]+$/m.test(t));}console.log('immutable files '+Object.keys(hashes).length);
});
assert.deepEqual(errors,[]);
} finally {if(browser)await browser.close();if(web)await new Promise(done=>web.httpServer.close(done));if(storyServer)await new Promise(done=>storyServer.close(done));await fs.appendFile(report,'\nOutput:\n\n~~~text\nPASS '+passed.join('\nPASS ')+'\n'+failed.join('\n')+'\nErrors: '+JSON.stringify(errors)+'\n~~~\n');}
assert.deepEqual(failed,[]);
})();
~~~

Output:

~~~text
PASS default-city-location-keyboard
PASS storybook-desktop-mobile
PASS immutable-hashes-whitespace
URL-FormData-refetch-history-roles-mobile: locator.waitFor: Error: strict mode violation: getByRole('link', { name: 'Анна Мастер', exact: true }) resolved to 2 elements:
    1) <a data-discover="true" aria-label="Анна Мастер" class="_portrait_e5vli_24" href="/public/practitioners/10000000-0000-4000-8000-000000000007">…</a> aka getByLabel('Анна Мастер', { exact: true })
    2) <a data-discover="true" href="/public/practitioners/10000000-0000-4000-8000-000000000007">Анна Мастер</a> aka getByText('Анна Мастер')

Call log:
  - waiting for getByRole('link', { name: 'Анна Мастер', exact: true }) to be visible

    at /workspace/[eval1]:65:112
    at async record (/workspace/[eval1]:20:37)
    at async probe (/workspace/[eval1]:62:1)
stale-location: locator.waitFor: Error: strict mode violation: getByRole('link', { name: 'Анна Мастер', exact: true }) resolved to 2 elements:
    1) <a data-discover="true" aria-label="Анна Мастер" class="_portrait_e5vli_24" href="/public/practitioners/10000000-0000-4000-8000-000000000007">…</a> aka getByLabel('Анна Мастер', { exact: true })
    2) <a data-discover="true" href="/public/practitioners/10000000-0000-4000-8000-000000000007">Анна Мастер</a> aka getByText('Анна Мастер')

Call log:
  - waiting for getByRole('link', { name: 'Анна Мастер', exact: true }) to be visible

    at /workspace/[eval1]:77:117
    at async record (/workspace/[eval1]:20:37)
    at async probe (/workspace/[eval1]:76:1)
date-validation-city-timezone: locator.waitFor: Error: strict mode violation: getByRole('link', { name: 'Анна Мастер', exact: true }) resolved to 2 elements:
    1) <a data-discover="true" aria-label="Анна Мастер" class="_portrait_e5vli_24" href="/public/practitioners/10000000-0000-4000-8000-000000000007">…</a> aka getByLabel('Анна Мастер', { exact: true })
    2) <a data-discover="true" href="/public/practitioners/10000000-0000-4000-8000-000000000007">Анна Мастер</a> aka getByText('Анна Мастер')

Call log:
  - waiting for getByRole('link', { name: 'Анна Мастер', exact: true }) to be visible

    at /workspace/[eval1]:80:162
    at async record (/workspace/[eval1]:20:37)
    at async probe (/workspace/[eval1]:79:1)
restore-pending-error-retry: locator.waitFor: Error: strict mode violation: getByRole('link', { name: 'Анна Мастер', exact: true }) resolved to 2 elements:
    1) <a data-discover="true" aria-label="Анна Мастер" class="_portrait_e5vli_24" href="/public/practitioners/10000000-0000-4000-8000-000000000007">…</a> aka getByLabel('Анна Мастер', { exact: true })
    2) <a data-discover="true" href="/public/practitioners/10000000-0000-4000-8000-000000000007">Анна Мастер</a> aka getByText('Анна Мастер')

Call log:
  - waiting for getByRole('link', { name: 'Анна Мастер', exact: true }) to be visible

    at /workspace/[eval1]:92:60
    at async record (/workspace/[eval1]:20:37)
    at async probe (/workspace/[eval1]:87:1)
computed-styles-separate-intervals: locator.waitFor: Error: strict mode violation: getByRole('link', { name: 'Анна Мастер', exact: true }) resolved to 2 elements:
    1) <a data-discover="true" aria-label="Анна Мастер" class="_portrait_e5vli_24" href="/public/practitioners/10000000-0000-4000-8000-000000000007">…</a> aka getByLabel('Анна Мастер', { exact: true })
    2) <a data-discover="true" href="/public/practitioners/10000000-0000-4000-8000-000000000007">Анна Мастер</a> aka getByText('Анна Мастер')

Call log:
  - waiting for getByRole('link', { name: 'Анна Мастер', exact: true }) to be visible

    at /workspace/[eval1]:96:91
    at async record (/workspace/[eval1]:20:37)
    at async probe (/workspace/[eval1]:95:1)
Errors: []
~~~

Harness attempt1 failure: portrait and heading links share accessible name. Scoped locator to heading. Already passed city/keyboard, Storybook and hashes are not rerun. One orchestration syntax error occurred before SSH and executed nothing.

## Browser attempt 2 — affected groups only

Command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.

~~~js
(async function probe() {
const assert=(await import('node:assert/strict')).default,fs=await import('node:fs/promises');
const {resolve,extname}=await import('node:path'),{createRequire}=await import('node:module'),{createServer}=await import('node:http'),{createHash}=await import('node:crypto'),{chromium}=await import('playwright'),C=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K08b-practitioner-search-fields.md';
await fs.appendFile(report,'\n## Browser attempt 2 — affected groups only\n\nCommand: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.\n\n~~~js\n('+probe.toString()+')();\n~~~\n');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const city={providerPlaceId:'k08b-city',name:'Москва',region:'Московская область',countryCode:'ru',timezone:'Europe/Moscow'};
const selection=C.CitySelection.parse({city,selectionToken:'k08b-read-only-token'});
const locationCity={...city,providerPlaceId:'k08b-location',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},locationName='Пространство для профессиональной практики с длинным названием';
const locations=C.LocationSearchResponse.parse({items:[{id:id(1),holdingId:id(2),name:locationName,description:null,city:locationCity,address:'Проспект Академика Лаврентьева, дом 100, корпус 25',contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(3),name:'Массажист'}]});
const services=C.ServiceListResponse.parse({items:[{id:id(4),name:'Массаж лица',activityIds:[id(3)]},{id:id(5),name:'Массаж спины',activityIds:[id(3)]}]});
const cities=C.CityListResponse.parse({items:[selection]}),account=C.AccountResponse.parse({id:id(6),type:'practitioner',email:'fixture@example.test',status:'active'});
const response=C.PractitionerSearchResponse.parse({items:[{practitioner:{id:id(7),resource:'practitioners',name:'Анна Мастер',description:'Проверка сохранённых информационных часов.',city,education:null,contacts,activities:activities.items,services:[],schedule:{weekly:[],exceptions:[]}},matchingIntervals:[{startAt:'2026-12-10T09:00:00+03:00',endAt:'2026-12-10T12:00:00+03:00'},{startAt:'2026-12-10T14:00:00+03:00',endAt:'2026-12-10T18:00:00+03:00'}]}],total:1,searchCity:city});
let web,browser,storyServer;const errors=[],passed=[],failed=[];
const requireWeb=createRequire(resolve('apps/web/package.json')),{preview}=await import(requireWeb.resolve('vite'));
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
async function record(name,run){if(["default-city-location-keyboard","storybook-desktop-mobile","immutable-hashes-whitespace"].includes(name))return;try{await run();passed.push(name);console.log('PASS '+name);}catch(e){failed.push(name+': '+e.stack);console.log('FAIL '+name+': '+e.message);}}
try {
web=await preview({root:resolve('apps/web'),configFile:false,preview:{host:'127.0.0.1',port:0,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;browser=await chromium.launch();
async function pageFor(query='',role='guest',restore='ready') {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});page.setDefaultTimeout(10000);
 const seen=[],state={geo:0,geoError:false,geoDelay:0,restore};
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin!==base){errors.push('external '+u);await route.abort();return;}if(!u.pathname.startsWith('/api/')){await route.continue();return;}
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){body=role==='guest'?{message:'Unauthorized'}:account;status=role==='guest'?401:200;}
  else if(u.pathname==='/api/v1/catalogs/activities'&&req.method()==='GET')body=activities;
  else if(u.pathname==='/api/v1/catalogs/services'&&req.method()==='GET')body=services;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET')body=locations;
  else if(u.pathname==='/api/v1/public/practitioners/search'&&req.method()==='POST'){seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));body=response;}
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());state.geo++;if(state.geoDelay)await sleep(state.geoDelay);body=state.geoError?{message:'Fixture unavailable'}:cities;status=state.geoError?503:200;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){if(state.restore==='pending')await new Promise(done=>{state.release=done;});body=state.restore==='error'?{message:'Fixture unavailable'}:selection;status=state.restore==='error'?503:200;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto(base+'/public/practitioners'+query);await page.getByRole('button',{name:'Найти мастеров',exact:true}).waitFor();return {page,seen,state};
}
const submit=p=>p.getByRole('button',{name:'Найти мастеров',exact:true}),loc=p=>p.getByRole('combobox',{name:/Локация/});
async function search(p){const wait=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/practitioners/search');await submit(p).click();await wait;await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();}
async function selectLocation(p,value){await loc(p).click();await p.getByRole('option',{name:value}).click();}
await record('default-city-location-keyboard',async()=>{
 const {page:p,seen,state}=await pageFor();
 assert.equal(await p.locator('form').count(),1);assert.equal(await p.locator('[name=start]').inputValue(),'');assert.equal(await p.locator('[name=end]').inputValue(),'');
 await p.getByText('Все города',{exact:true}).waitFor();assert.match(await loc(p).textContent(),/Все локации/);
 const q=p.getByLabel('Поиск города',{exact:true}),find=p.getByRole('button',{name:'Найти город',exact:true});
 await q.fill('Мо');await find.click();await p.getByRole('alert').filter({hasText:'Введите от 3 до 200 символов'}).waitFor();assert.equal(state.geo,0);
 await q.fill('Москва');state.geoDelay=250;await find.click();await p.getByRole('status').filter({hasText:'Поиск городов…'}).waitFor();assert.equal(await find.isDisabled(),true);
 await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();await p.getByText('Выбран город: Москва',{exact:true}).waitFor();await p.getByText('Часовой пояс поиска: Europe/Moscow',{exact:true}).waitFor();
 await selectLocation(p,new RegExp(locationName));assert.equal(await q.isDisabled(),true);assert.equal(await p.getByRole('group',{name:'Город мастера',exact:true}).locator('button:enabled,input:enabled').count(),0);
 await p.getByText('Часовой пояс поиска: Asia/Novosibirsk',{exact:true}).waitFor();await selectLocation(p,'Все локации');assert.equal(await q.isEnabled(),true);await p.getByText('Выбран город: Москва',{exact:true}).waitFor();
 await loc(p).focus();await p.keyboard.press('ArrowDown');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');assert.equal(await loc(p).evaluate(e=>e===document.activeElement),true);
 await loc(p).press('Space');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');
 const count=seen.length;await q.fill('Казань');await p.getByText('Все города',{exact:true}).waitFor();state.geoError=true;await find.click();await p.getByRole('alert').filter({hasText:'Не удалось найти город'}).waitFor();
 state.geoError=false;await find.click();await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();await p.getByRole('button',{name:'Убрать город',exact:true}).click();assert.equal(await q.inputValue(),'');assert.equal(seen.length,count);
 assert.equal(await p.getByRole('link',{name:'Поиск городов — Geoapify'}).getAttribute('href'),'https://www.geoapify.com/');await q.focus();await p.keyboard.press('Tab');assert.equal(await find.evaluate(e=>e===document.activeElement),true);await p.close();
});
await record('URL-FormData-refetch-history-roles-mobile',async()=>{
 for(const role of ['guest','practitioner']){
  const params=new URLSearchParams({locationId:id(1),activityId:id(3),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'20'});params.append('serviceIds',id(4));params.append('serviceIds',id(5));
  const {page:p,seen}=await pageFor('?'+params,role);await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.equal(await p.locator('[name=start]').inputValue(),'2026-12-10T09:00');assert.equal(await p.locator('details').getAttribute('open'),null);
  const data=await p.locator('form').evaluate(f=>Array.from(new FormData(f).entries()));assert.deepEqual(data.filter(([k])=>k==='serviceIds').map(([,v])=>v),[id(4),id(5)]);
  await search(p);await p.waitForURL(u=>!u.searchParams.has('offset'));assert.deepEqual(seen.at(-1),{locationId:id(1),activityId:id(3),serviceIds:[id(4),id(5)],interval:{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:1080},offset:0,limit:20});
  const n=seen.length;await search(p);assert.equal(seen.length,n+1);await p.getByText('Деятельность и услуги',{exact:true}).click();assert.equal(await p.getByLabel('Массаж лица',{exact:true}).isChecked(),true);assert.equal(await p.getByLabel('Массаж спины',{exact:true}).isChecked(),true);await p.getByText('Деятельность и услуги',{exact:true}).click();
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===1440?1000:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);}
  await p.setViewportSize({width:1440,height:1000});if(role==='guest')await p.screenshot({path:'.cache/plan0063/K08b-practitioner-search-fields.png',fullPage:true});
  await p.getByRole('button',{name:'Сбросить фильтры',exact:true}).click();await p.waitForURL(u=>!u.search);await p.getByText('Все города',{exact:true}).waitFor();assert.equal(await p.locator('[name=start]').inputValue(),'');
  await p.goBack();await p.waitForURL(u=>u.searchParams.get('locationId')===id(1));assert.equal(await p.locator('[name=start]').inputValue(),'2026-12-10T09:00');await p.goForward();await p.waitForURL(u=>!u.search);assert.equal(await p.locator('[name=end]').inputValue(),'');
  assert.match(await p.locator('main').innerText(),/не подтверждают присутствие/);await p.close();
 }
});
await record('stale-location',async()=>{
 const {page:p,seen}=await pageFor('?locationId='+id(99));await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.match(await loc(p).textContent(),/Локация недоступна/);assert(await p.getByLabel('Поиск города',{exact:true}).isDisabled());await search(p);assert.equal(seen.at(-1).locationId,id(99));await p.close();
});
await record('date-validation-city-timezone',async()=>{
 const {page:p,seen}=await pageFor();const start=p.locator('[name=start]'),end=p.locator('[name=end]');await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();const initial=seen.length;
 await start.fill('2026-12-10T09:00');await end.fill('2026-12-10T10:00');await submit(p).click();await p.getByRole('alert').filter({hasText:'Для поиска по времени выберите город или локацию'}).waitFor();assert.equal(seen.length,initial);
 await end.fill('');await submit(p).click();await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();await end.fill('2026-12-10T08:00');await submit(p).click();await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();assert.equal(seen.length,initial);
 await start.fill('2026-12-10T09:01');await end.fill('2026-12-10T10:00');assert.equal(await start.evaluate(e=>e.validity.stepMismatch),true);await submit(p).click();assert.equal(seen.length,initial);
 await start.fill('');await end.fill('');await search(p);await p.getByLabel('Поиск города',{exact:true}).fill('Москва');await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();
 await start.fill('2026-12-10T09:00');await end.fill('2026-12-10T10:00');await search(p);assert.equal(seen.at(-1).cityToken,selection.selectionToken);assert.deepEqual(seen.at(-1).interval,{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:600});assert(!p.url().includes('token'));assert.equal(new URL(p.url()).searchParams.get('cityId'),city.providerPlaceId);await p.close();
});
await record('restore-pending-error-retry',async()=>{
 for(const mode of ['pending','error']){
 const {page:p,seen,state}=await pageFor('?cityId='+city.providerPlaceId+'&start=2026-12-10T09%3A00&end=2026-12-10T10%3A00','guest',mode);
 if(mode==='pending'){await p.getByText('Восстанавливаем выбранный город…',{exact:true}).waitFor();await submit(p).click();assert.equal(seen.length,0);state.restore='ready';state.release();}
 else {await p.getByText('Не удалось восстановить выбранный город',{exact:true}).waitFor();await submit(p).click();assert.equal(seen.length,0);state.restore='ready';await p.getByRole('button',{name:'Повторить восстановление города',exact:true}).click();}
 await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.equal(seen.at(-1).cityToken,selection.selectionToken);await p.getByText('Выбран город: Москва',{exact:true}).waitFor();await p.close();
 }
});
await record('computed-styles-separate-intervals',async()=>{
 const {page:p}=await pageFor();await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();
 const styles=await p.locator('[name=start]').evaluate(e=>{const s=getComputedStyle(e),t=getComputedStyle(document.documentElement);return {font:s.fontFamily,trFont:t.getPropertyValue('--tr-font-family').trim(),radius:s.borderRadius,trRadius:t.getPropertyValue('--tr-radius-field').trim(),padding:s.paddingTop,margin:s.marginTop};});
 assert.equal(styles.font,styles.trFont);assert.equal(styles.radius,styles.trRadius);assert.equal(styles.padding,'12px');assert.equal(styles.margin,'0px');
 const label=await p.getByText('Начало интервала',{exact:true}).evaluate(e=>({font:getComputedStyle(e).fontSize,margin:getComputedStyle(e).marginTop}));assert.equal(label.font,'13px');assert.equal(label.margin,'0px');await p.locator('[name=start]').focus();assert.equal(await p.locator('[name=start]').evaluate(e=>getComputedStyle(e).outlineWidth),'3px');
 const text=await p.locator('main').innerText();assert.match(text,/09:00.*12:00/s);assert.match(text,/14:00.*18:00/s);await p.close();
});
await record('storybook-desktop-mobile',async()=>{
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'},root=resolve('apps/web/dist/storybook');
 storyServer=createServer(async(req,res)=>{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/')){res.writeHead(404).end();return;}try{res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(await fs.readFile(path));}catch{res.writeHead(404).end();}});
 await new Promise(done=>storyServer.listen(0,'127.0.0.1',done));const sb='http://127.0.0.1:'+storyServer.address().port,index=JSON.parse(await fs.readFile(root+'/index.json','utf8')),entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/PractitionerSearch'&&e.id.endsWith('--filters-and-results'));assert(entry);
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.route('**/api/**',r=>{errors.push('unexpected story API');return r.abort();});await p.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');const scope=p.locator('#storybook-root');await scope.getByRole('button',{name:'Найти мастеров',exact:true}).waitFor();assert.equal(await scope.locator('form').count(),1);assert.equal(await scope.getByRole('group',{name:'Параметры поиска',exact:true}).count(),1);
 for(const width of [1440,390]){await p.setViewportSize({width,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}await p.close();
});
await record('immutable-hashes-whitespace',async()=>{
 const reportText=await fs.readFile(report,'utf8'),fence=String.fromCharCode(96).repeat(3),hashes=JSON.parse(reportText.split(fence+'json\n')[1].split('\n'+fence)[0]);
 for(const [path,hash]of Object.entries(hashes))assert.equal(createHash('sha256').update(await fs.readFile(path)).digest('hex'),hash,path);
 for(const path of ['SearchFilters.module.css','SearchTimeFields.module.css','PublicCityPicker.module.css'].map(n=>'apps/web/src/features/practitioner-search/ui/'+n)){const t=await fs.readFile(path,'utf8');assert(t.endsWith('\n'));assert(!/[ \t]+$/m.test(t));}console.log('immutable files '+Object.keys(hashes).length);
});
assert.deepEqual(errors,[]);
} finally {if(browser)await browser.close();if(web)await new Promise(done=>web.httpServer.close(done));if(storyServer)await new Promise(done=>storyServer.close(done));await fs.appendFile(report,'\nOutput:\n\n~~~text\nPASS '+passed.join('\nPASS ')+'\n'+failed.join('\n')+'\nErrors: '+JSON.stringify(errors)+'\n~~~\n');}
assert.deepEqual(failed,[]);
})();
~~~

Output:

~~~text
PASS URL-FormData-refetch-history-roles-mobile
PASS stale-location
PASS date-validation-city-timezone
PASS restore-pending-error-retry
PASS computed-styles-separate-intervals

Errors: []
~~~

Focused supplement wrapper attempt1 had a Node parse error before browser execution (invalid multiline string). Corrected wrapper only, no source changes.

## Focused remaining checks

Command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.

~~~js
(async function probe() {
const assert=(await import('node:assert/strict')).default,fs=await import('node:fs/promises');
const {resolve,extname}=await import('node:path'),{createRequire}=await import('node:module'),{createServer}=await import('node:http'),{createHash}=await import('node:crypto'),{chromium}=await import('playwright'),C=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K08b-practitioner-search-fields.md';
await fs.appendFile(report,'\n## Focused remaining checks\n\nCommand: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.\n\n~~~js\n('+probe.toString()+')();\n~~~\n');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const city={providerPlaceId:'k08b-city',name:'Москва',region:'Московская область',countryCode:'ru',timezone:'Europe/Moscow'};
const selection=C.CitySelection.parse({city,selectionToken:'k08b-read-only-token'});
const locationCity={...city,providerPlaceId:'k08b-location',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},locationName='Пространство для профессиональной практики с длинным названием';
const locations=C.LocationSearchResponse.parse({items:[{id:id(1),holdingId:id(2),name:locationName,description:null,city:locationCity,address:'Проспект Академика Лаврентьева, дом 100, корпус 25',contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(3),name:'Массажист'}]});
const services=C.ServiceListResponse.parse({items:[{id:id(4),name:'Массаж лица',activityIds:[id(3)]},{id:id(5),name:'Массаж спины',activityIds:[id(3)]}]});
const cities=C.CityListResponse.parse({items:[selection]}),account=C.AccountResponse.parse({id:id(6),type:'practitioner',email:'fixture@example.test',status:'active'});
const response=C.PractitionerSearchResponse.parse({items:[{practitioner:{id:id(7),resource:'practitioners',name:'Анна Мастер',description:'Проверка сохранённых информационных часов.',city,education:null,contacts,activities:activities.items,services:[],schedule:{weekly:[],exceptions:[]}},matchingIntervals:[{startAt:'2026-12-10T09:00:00+03:00',endAt:'2026-12-10T12:00:00+03:00'},{startAt:'2026-12-10T14:00:00+03:00',endAt:'2026-12-10T18:00:00+03:00'}]}],total:1,searchCity:city});
let web,browser,storyServer;const errors=[],passed=[],failed=[];
const requireWeb=createRequire(resolve('apps/web/package.json')),{preview}=await import(requireWeb.resolve('vite'));
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
async function record(name,run){if(name!=="remaining-mobile-keyboard-max-query")return;try{await run();passed.push(name);console.log('PASS '+name);}catch(e){failed.push(name+': '+e.stack);console.log('FAIL '+name+': '+e.message);}}
try {
web=await preview({root:resolve('apps/web'),configFile:false,preview:{host:'127.0.0.1',port:0,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;browser=await chromium.launch();
async function pageFor(query='',role='guest',restore='ready') {
 const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});page.setDefaultTimeout(10000);
 const seen=[],state={geo:0,geoError:false,geoDelay:0,restore};
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.url());});
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin!==base){errors.push('external '+u);await route.abort();return;}if(!u.pathname.startsWith('/api/')){await route.continue();return;}
  let body,status=200;
  if(u.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){body=role==='guest'?{message:'Unauthorized'}:account;status=role==='guest'?401:200;}
  else if(u.pathname==='/api/v1/catalogs/activities'&&req.method()==='GET')body=activities;
  else if(u.pathname==='/api/v1/catalogs/services'&&req.method()==='GET')body=services;
  else if(u.pathname==='/api/v1/public/locations'&&req.method()==='GET')body=locations;
  else if(u.pathname==='/api/v1/public/practitioners/search'&&req.method()==='POST'){seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));body=response;}
  else if(u.pathname==='/api/v1/public/geography/cities/search'&&req.method()==='POST'){C.SearchCitiesRequest.parse(req.postDataJSON());state.geo++;if(state.geoDelay)await sleep(state.geoDelay);body=state.geoError?{message:'Fixture unavailable'}:cities;status=state.geoError?503:200;}
  else if(u.pathname==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){if(state.restore==='pending')await new Promise(done=>{state.release=done;});body=state.restore==='error'?{message:'Fixture unavailable'}:selection;status=state.restore==='error'?503:200;}
  else {errors.push('unexpected '+req.method()+' '+u.pathname);await route.abort();return;}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto(base+'/public/practitioners'+query);await page.getByRole('button',{name:'Найти мастеров',exact:true}).waitFor();return {page,seen,state};
}
const submit=p=>p.getByRole('button',{name:'Найти мастеров',exact:true}),loc=p=>p.getByRole('combobox',{name:/Локация/});
async function search(p){const wait=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/v1/public/practitioners/search');await submit(p).click();await wait;await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();}
async function selectLocation(p,value){await loc(p).click();await p.getByRole('option',{name:value}).click();}

await record("remaining-mobile-keyboard-max-query",async()=>{
 const {page:p,seen,state}=await pageFor();
 await p.getByRole("heading").getByRole("link",{name:"Анна Мастер",exact:true}).waitFor();
 await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const q=p.getByLabel("Поиск города",{exact:true});await q.fill("а".repeat(201));await p.getByRole("button",{name:"Найти город",exact:true}).click();
 await p.getByRole("alert").filter({hasText:"Введите от 3 до 200 символов"}).waitFor();assert.equal(state.geo,0);await q.fill("");
 await loc(p).focus();await p.keyboard.press("Enter");await p.getByRole("listbox").waitFor();await p.keyboard.press("ArrowDown");await p.keyboard.press("Enter");
 assert.equal(await p.locator("[name=locationId]").inputValue(),id(1));assert(await q.isDisabled());assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await loc(p).click();await p.getByRole("option",{name:"Все локации",exact:true}).click();
 await submit(p).focus();const wait=p.waitForResponse(r=>new URL(r.url()).pathname==="/api/v1/public/practitioners/search");await p.keyboard.press("Enter");await wait;
 await p.getByRole("heading").getByRole("link",{name:"Анна Мастер",exact:true}).waitFor();assert.equal(seen.at(-1).locationId,undefined);
 assert.equal(await p.locator("[name=start]").evaluate(e=>getComputedStyle(e).paddingTop),"11px");
 console.log("K08B_IMAGE:"+ (await p.screenshot({fullPage:true})).toString("base64"));await p.close();
});

await record('default-city-location-keyboard',async()=>{
 const {page:p,seen,state}=await pageFor();
 assert.equal(await p.locator('form').count(),1);assert.equal(await p.locator('[name=start]').inputValue(),'');assert.equal(await p.locator('[name=end]').inputValue(),'');
 await p.getByText('Все города',{exact:true}).waitFor();assert.match(await loc(p).textContent(),/Все локации/);
 const q=p.getByLabel('Поиск города',{exact:true}),find=p.getByRole('button',{name:'Найти город',exact:true});
 await q.fill('Мо');await find.click();await p.getByRole('alert').filter({hasText:'Введите от 3 до 200 символов'}).waitFor();assert.equal(state.geo,0);
 await q.fill('Москва');state.geoDelay=250;await find.click();await p.getByRole('status').filter({hasText:'Поиск городов…'}).waitFor();assert.equal(await find.isDisabled(),true);
 await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();await p.getByText('Выбран город: Москва',{exact:true}).waitFor();await p.getByText('Часовой пояс поиска: Europe/Moscow',{exact:true}).waitFor();
 await selectLocation(p,new RegExp(locationName));assert.equal(await q.isDisabled(),true);assert.equal(await p.getByRole('group',{name:'Город мастера',exact:true}).locator('button:enabled,input:enabled').count(),0);
 await p.getByText('Часовой пояс поиска: Asia/Novosibirsk',{exact:true}).waitFor();await selectLocation(p,'Все локации');assert.equal(await q.isEnabled(),true);await p.getByText('Выбран город: Москва',{exact:true}).waitFor();
 await loc(p).focus();await p.keyboard.press('ArrowDown');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');assert.equal(await loc(p).evaluate(e=>e===document.activeElement),true);
 await loc(p).press('Space');await p.getByRole('listbox').waitFor();await p.keyboard.press('Escape');
 const count=seen.length;await q.fill('Казань');await p.getByText('Все города',{exact:true}).waitFor();state.geoError=true;await find.click();await p.getByRole('alert').filter({hasText:'Не удалось найти город'}).waitFor();
 state.geoError=false;await find.click();await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();await p.getByRole('button',{name:'Убрать город',exact:true}).click();assert.equal(await q.inputValue(),'');assert.equal(seen.length,count);
 assert.equal(await p.getByRole('link',{name:'Поиск городов — Geoapify'}).getAttribute('href'),'https://www.geoapify.com/');await q.focus();await p.keyboard.press('Tab');assert.equal(await find.evaluate(e=>e===document.activeElement),true);await p.close();
});
await record('URL-FormData-refetch-history-roles-mobile',async()=>{
 for(const role of ['guest','practitioner']){
  const params=new URLSearchParams({locationId:id(1),activityId:id(3),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'20'});params.append('serviceIds',id(4));params.append('serviceIds',id(5));
  const {page:p,seen}=await pageFor('?'+params,role);await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.equal(await p.locator('[name=start]').inputValue(),'2026-12-10T09:00');assert.equal(await p.locator('details').getAttribute('open'),null);
  const data=await p.locator('form').evaluate(f=>Array.from(new FormData(f).entries()));assert.deepEqual(data.filter(([k])=>k==='serviceIds').map(([,v])=>v),[id(4),id(5)]);
  await search(p);await p.waitForURL(u=>!u.searchParams.has('offset'));assert.deepEqual(seen.at(-1),{locationId:id(1),activityId:id(3),serviceIds:[id(4),id(5)],interval:{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:1080},offset:0,limit:20});
  const n=seen.length;await search(p);assert.equal(seen.length,n+1);await p.getByText('Деятельность и услуги',{exact:true}).click();assert.equal(await p.getByLabel('Массаж лица',{exact:true}).isChecked(),true);assert.equal(await p.getByLabel('Массаж спины',{exact:true}).isChecked(),true);await p.getByText('Деятельность и услуги',{exact:true}).click();
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===1440?1000:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);}
  await p.setViewportSize({width:1440,height:1000});if(role==='guest')await p.screenshot({path:'.cache/plan0063/K08b-practitioner-search-fields.png',fullPage:true});
  await p.getByRole('button',{name:'Сбросить фильтры',exact:true}).click();await p.waitForURL(u=>!u.search);await p.getByText('Все города',{exact:true}).waitFor();assert.equal(await p.locator('[name=start]').inputValue(),'');
  await p.goBack();await p.waitForURL(u=>u.searchParams.get('locationId')===id(1));assert.equal(await p.locator('[name=start]').inputValue(),'2026-12-10T09:00');await p.goForward();await p.waitForURL(u=>!u.search);assert.equal(await p.locator('[name=end]').inputValue(),'');
  assert.match(await p.locator('main').innerText(),/не подтверждают присутствие/);await p.close();
 }
});
await record('stale-location',async()=>{
 const {page:p,seen}=await pageFor('?locationId='+id(99));await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.match(await loc(p).textContent(),/Локация недоступна/);assert(await p.getByLabel('Поиск города',{exact:true}).isDisabled());await search(p);assert.equal(seen.at(-1).locationId,id(99));await p.close();
});
await record('date-validation-city-timezone',async()=>{
 const {page:p,seen}=await pageFor();const start=p.locator('[name=start]'),end=p.locator('[name=end]');await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();const initial=seen.length;
 await start.fill('2026-12-10T09:00');await end.fill('2026-12-10T10:00');await submit(p).click();await p.getByRole('alert').filter({hasText:'Для поиска по времени выберите город или локацию'}).waitFor();assert.equal(seen.length,initial);
 await end.fill('');await submit(p).click();await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();await end.fill('2026-12-10T08:00');await submit(p).click();await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();assert.equal(seen.length,initial);
 await start.fill('2026-12-10T09:01');await end.fill('2026-12-10T10:00');assert.equal(await start.evaluate(e=>e.validity.stepMismatch),true);await submit(p).click();assert.equal(seen.length,initial);
 await start.fill('');await end.fill('');await search(p);await p.getByLabel('Поиск города',{exact:true}).fill('Москва');await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('button',{name:'Москва — Московская область',exact:true}).click();
 await start.fill('2026-12-10T09:00');await end.fill('2026-12-10T10:00');await search(p);assert.equal(seen.at(-1).cityToken,selection.selectionToken);assert.deepEqual(seen.at(-1).interval,{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:600});assert(!p.url().includes('token'));assert.equal(new URL(p.url()).searchParams.get('cityId'),city.providerPlaceId);await p.close();
});
await record('restore-pending-error-retry',async()=>{
 for(const mode of ['pending','error']){
 const {page:p,seen,state}=await pageFor('?cityId='+city.providerPlaceId+'&start=2026-12-10T09%3A00&end=2026-12-10T10%3A00','guest',mode);
 if(mode==='pending'){await p.getByText('Восстанавливаем выбранный город…',{exact:true}).waitFor();await submit(p).click();assert.equal(seen.length,0);state.restore='ready';state.release();}
 else {await p.getByText('Не удалось восстановить выбранный город',{exact:true}).waitFor();await submit(p).click();assert.equal(seen.length,0);state.restore='ready';await p.getByRole('button',{name:'Повторить восстановление города',exact:true}).click();}
 await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();assert.equal(seen.at(-1).cityToken,selection.selectionToken);await p.getByText('Выбран город: Москва',{exact:true}).waitFor();await p.close();
 }
});
await record('computed-styles-separate-intervals',async()=>{
 const {page:p}=await pageFor();await p.getByRole('heading').getByRole('link',{name:'Анна Мастер',exact:true}).waitFor();
 const styles=await p.locator('[name=start]').evaluate(e=>{const s=getComputedStyle(e),t=getComputedStyle(document.documentElement);return {font:s.fontFamily,trFont:t.getPropertyValue('--tr-font-family').trim(),radius:s.borderRadius,trRadius:t.getPropertyValue('--tr-radius-field').trim(),padding:s.paddingTop,margin:s.marginTop};});
 assert.equal(styles.font,styles.trFont);assert.equal(styles.radius,styles.trRadius);assert.equal(styles.padding,'12px');assert.equal(styles.margin,'0px');
 const label=await p.getByText('Начало интервала',{exact:true}).evaluate(e=>({font:getComputedStyle(e).fontSize,margin:getComputedStyle(e).marginTop}));assert.equal(label.font,'13px');assert.equal(label.margin,'0px');await p.locator('[name=start]').focus();assert.equal(await p.locator('[name=start]').evaluate(e=>getComputedStyle(e).outlineWidth),'3px');
 const text=await p.locator('main').innerText();assert.match(text,/09:00.*12:00/s);assert.match(text,/14:00.*18:00/s);await p.close();
});
await record('storybook-desktop-mobile',async()=>{
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'},root=resolve('apps/web/dist/storybook');
 storyServer=createServer(async(req,res)=>{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/')){res.writeHead(404).end();return;}try{res.writeHead(200,{'content-type':mime[extname(path)]??'application/octet-stream'}).end(await fs.readFile(path));}catch{res.writeHead(404).end();}});
 await new Promise(done=>storyServer.listen(0,'127.0.0.1',done));const sb='http://127.0.0.1:'+storyServer.address().port,index=JSON.parse(await fs.readFile(root+'/index.json','utf8')),entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/PractitionerSearch'&&e.id.endsWith('--filters-and-results'));assert(entry);
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.route('**/api/**',r=>{errors.push('unexpected story API');return r.abort();});await p.goto(sb+'/iframe.html?id='+entry.id+'&viewMode=story');const scope=p.locator('#storybook-root');await scope.getByRole('button',{name:'Найти мастеров',exact:true}).waitFor();assert.equal(await scope.locator('form').count(),1);assert.equal(await scope.getByRole('group',{name:'Параметры поиска',exact:true}).count(),1);
 for(const width of [1440,390]){await p.setViewportSize({width,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}await p.close();
});
await record('immutable-hashes-whitespace',async()=>{
 const reportText=await fs.readFile(report,'utf8'),fence=String.fromCharCode(96).repeat(3),hashes=JSON.parse(reportText.split(fence+'json\n')[1].split('\n'+fence)[0]);
 for(const [path,hash]of Object.entries(hashes))assert.equal(createHash('sha256').update(await fs.readFile(path)).digest('hex'),hash,path);
 for(const path of ['SearchFilters.module.css','SearchTimeFields.module.css','PublicCityPicker.module.css'].map(n=>'apps/web/src/features/practitioner-search/ui/'+n)){const t=await fs.readFile(path,'utf8');assert(t.endsWith('\n'));assert(!/[ \t]+$/m.test(t));}console.log('immutable files '+Object.keys(hashes).length);
});
assert.deepEqual(errors,[]);
} finally {if(browser)await browser.close();if(web)await new Promise(done=>web.httpServer.close(done));if(storyServer)await new Promise(done=>storyServer.close(done));await fs.appendFile(report,'\nOutput:\n\n~~~text\nPASS '+passed.join('\nPASS ')+'\n'+failed.join('\n')+'\nErrors: '+JSON.stringify(errors)+'\n~~~\n');}
assert.deepEqual(failed,[]);
})();
~~~

Output:

~~~text
PASS remaining-mobile-keyboard-max-query

Errors: []
~~~

## Final acceptance

- Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom, direct ssh taskstree-local, shell=/bin/sh login=false. No project files copied to agent host.
- Source: one external form, shared SearchBar children/actions; SelectField location preserves hidden FormData/stale location; real city hook and native datetime-local fields unchanged semantically. Local field CSS prevents legacy ancestor overrides; original refinements retain styling and FormData.
- Seven source files plus this report and .cache/plan0063/K08b-practitioner-search-fields.png; prior result TSX/CSS dirty baseline preserved. No shared source/index/hooks/API/contracts/config/dependencies modifications.
- Scoped formatting command through make -C prog sh: pnpm exec prettier --write apps/web/src/features/practitioner-search/ui/SearchFilters.tsx apps/web/src/features/practitioner-search/ui/SearchFilters.module.css apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx apps/web/src/features/practitioner-search/ui/PublicCityPicker.module.css apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx apps/web/src/features/practitioner-search/ui/SearchTimeFields.module.css apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css → PASS. Followup same prettier command on PublicCityPicker.tsx after extracting feedback helper → PASS; no gate failure caused by K08b.
- Coordinator shared gate memory/verification/0063-B04.md: make -C prog check attempt2 PASS; make -C prog sh stdin pnpm --filter @app/web run build PASS; pnpm --filter @app/web run storybook:build PASS. Attempt1 unrelated callback/size errors retained in coordinator report. Logs .cache/plan0063/B04-check-2.log, B04-web.log, B04-storybook.log. Source manifest B04-source-sha256.json508files digest ac6d355d51d0c70ba41f5dc33dfb05cbe64e651382fe023865d62c42eccf3d3f.
- Browser: first run 3 groups PASS; five groups hit one ambiguous portrait/heading-link selector. Second run only those five affected groups PASS. Focused remaining mobile/Enter/max-query check PASS after one Node wrapper parse error (no browser execution). No source changes/rebuilds during browser verification. All fixture success payloads schema-validated; unknown APIs abort, no livewrites. JS/resource errors0.
- 50 immutable source hashes PASS. Native datetime browser locale displays AM/PM in screenshots but input values/request minutes remain unchanged under America/Los_Angeles.
- Desktop saved PNG and narrow in-memory screenshot visually inspected: readable labels/actions, full stacking, no horizontal overflow/clipping. Location summary uses production SelectField ellipsis; full city/address label remains in accessible name and dropdown. Desktop fixture deliberately keeps result searchCity Moscow independent of selected location Novosibirsk to preserve server-response rendering. No client reinterpretation.
- git -C prog diff --check -- apps/web/src/features/practitioner-search/ui memory/verification/0063-K08b-practitioner-search-fields.md → PASS. New CSS final newline/trailing whitespace checked in browser script; final report whitespace checked with Node through make sh.

## Limitations and mandatory remaining work

Activity/service refinements remain existing legacy controls pending K08c/FilterDialog. Intro/orchestration/options/restore visuals and final common Home remain separate mandatory tasks. This is not full K08/visual migration completion. Mocked public requests verify unchanged payloads and frontend behavior only, not backend AND/partial-overlap permissions or live Geoapify/backend integration. K08a matching intervals remain separately rendered. No new UI tests/framework, DB changes, commit/push or fixture files.
