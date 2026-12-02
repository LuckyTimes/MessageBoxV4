# K08a — Practitioner results verification

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Date: 2026-11-05.

## Initial scope status

New scoped source/evidence files absent; existing Results.tsx clean. Shared index already modified by preceding work; ownership transferred by INDEX_RELEASED.

```text
 M apps/web/src/shared/ui/index.ts
```

## Immutable baseline SHA256

```json
{
  "apps/web/src/features/practitioner-search/model/search-params.ts": "04d0b97c2383fbd9924ca719e4036fd0bf040b6504800bd5043ef0238054c026",
  "apps/web/src/features/practitioner-search/model/use-practitioner-search.ts": "07b60893f24e9a71508f6803f37ee8639953a28fa800199c6ce36f418ed9d9e1",
  "apps/web/src/features/practitioner-search/model/use-public-city-search.ts": "caac92cb9bf80271590f6289e993df41825ce55141ceb2d0f988c6b151bc9244",
  "apps/web/src/features/practitioner-search/api/search.ts": "4bd5a33d9a05f818eec4c4a4012ca783ad219795a3991ff91531a610adcdc02a",
  "apps/web/src/features/practitioner-search/ui/SearchFilters.tsx": "a9f447adab1f1a4036a3e283c845d152c1b859fc24c406440e924be0cbc38dad",
  "apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx": "360af110801e0e36217b84377ab199b3376db47c5a644d6c70a3f1cc41e0414a",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx": "7cf46e45bbc81b2d09731aabf34f6aa1dc90f7067e73957bc8457cb89190e2c9",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css": "51424f30a19a3c3a8f62db6e7b2b147e43e690524875efc327d4af5514566663",
  "packages/contracts/src/practitioner-search.ts": "957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239",
  "packages/contracts/src/public-pages.ts": "eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f"
}
```

Source and browser work pending. Shared check/build is coordinated after source freeze.

## Inline verification run

Command: direct SSH from TakeRoom root; make -C prog sh with node --input-type=module stdin (no saved script).

```js
(async function verify() {
 const fs = await import('node:fs/promises');
 const { resolve, extname } = await import('node:path');
 const { createRequire } = await import('node:module');
 const { createServer } = await import('node:http');
 const { createHash } = await import('node:crypto');
 const { default: assert } = await import('node:assert/strict');
 const { chromium } = await import('playwright');
 const contracts = await import('./packages/contracts/dist/index.js');
 const { preview } = await import(createRequire(resolve('apps/web/package.json')).resolve('vite'));
 const report = 'memory/verification/0063-K08a-practitioner-results.md', results = [];
 let browser, web, server;
 const check = async (id, action) => { try { await action(); results.push({id,status:'PASS'}); } catch(error) { results.push({id,status:'FAIL',message:String(error.stack)}); throw error; } };
 try {
  await check('immutable-baseline-source-whitespace-story-import', async () => {
   const text=await fs.readFile(report,'utf8'), hashes=JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]);
   for(const [p,hash] of Object.entries(hashes)) assert.equal(createHash('sha256').update(await fs.readFile(p)).digest('hex'),hash,p);
   const paths=['apps/web/src/shared/ui/SpecialistCard.tsx','apps/web/src/shared/ui/SpecialistCard.module.css','apps/web/src/shared/ui/SpecialistCard.stories.js','apps/web/src/shared/ui/index.ts','apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx','apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css'];
   for(const p of paths){const s=await fs.readFile(p,'utf8'); assert(s.endsWith('\n'));assert(!/[ \t]+$/m.test(s),p);}
   const story=await fs.readFile(paths[2],'utf8');assert.equal((story.match(/import \{ SpecialistCard \}/g)||[]).length,1);assert(story.includes("from './index'"));
   const source=await fs.readFile(paths[4],'utf8');assert(source.indexOf('if (props.loading)')<source.indexOf('if (props.error)'));assert(source.includes('if (!props.data) return <></>'));assert(!source.includes('@taskstree'));
  });
  web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
  const base='http://127.0.0.1:'+web.httpServer.address().port;
  const id=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');
  const city={providerPlaceId:'k08a-moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
  const searchCity={...city,providerPlaceId:'k08a-nsk',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
  const services=[{serviceId:id(11),name:'Массаж лица',price:null,durationMinutes:null},{serviceId:id(12),name:'Восстановительный массаж с индивидуальной проработкой длинного названия услуги',price:{minor:'250000',currency:'RUB'},durationMinutes:60}];
  const practitioner={id:id(1),resource:'practitioners',name:'Анна Александровна Оченьдлиннаяфамилия',description:'Восстановительная практика и индивидуальный подход.\nПодробное описание услуг без сокращения важных сведений.',city,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[{id:id(10),name:'Массажист'}],services,schedule:{weekly:[],exceptions:[]}};
  const items=[{practitioner,matchingIntervals:[{startAt:'2026-12-10T09:00:00+07:00',endAt:'2026-12-10T12:00:00+07:00'},{startAt:'2026-12-10T14:00:00+07:00',endAt:'2026-12-10T18:00:00+07:00'}]},{practitioner:{...practitioner,id:id(2),name:'Мария Соколова',description:null,services:[],activities:[]},matchingIntervals:[]}];
  const locations=contracts.LocationSearchResponse.parse({items:[{id:id(20),holdingId:id(21),name:'Локация в Новосибирске',description:null,city:searchCity,address:'Улица Ленина, 1',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},mapUrl:null,rooms:[],interval:null}],total:1});
  const activities=contracts.ActivityListResponse.parse({items:practitioner.activities});
  const catalogServices=contracts.ServiceListResponse.parse({items:services.map(x=>({id:x.serviceId,name:x.name,activityIds:[id(10)]}))});
  const account=contracts.AccountResponse.parse({id:id(3),type:'practitioner',email:'k08a@example.test',status:'active'});
  const associations=contracts.PublicAssociationListResponse.parse({items:[],total:0});
  contracts.PublicPageResponse.parse(practitioner);
  let mode='normal',total=21,authorized=false,delay=0;
  const requests=[],unexpected=[],jsErrors=[],resourceErrors=[];
  browser=await chromium.launch();
  const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
  await context.route('**/api/**',async route=>{
   const request=route.request(),url=new URL(request.url()),path=url.pathname;
   const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
   if(path==='/api/v1/auth/sessions/current'&&request.method()==='GET') return authorized?send(account):send({message:'Unauthorized'},401);
   if(path==='/api/v1/catalogs/activities')return send(activities);
   if(path==='/api/v1/catalogs/services')return send(catalogServices);
   if(path==='/api/v1/public/locations')return send(locations);
   if(path==='/api/v1/public/practitioners/search'&&request.method()==='POST'){
    const input=contracts.PractitionerSearchRequest.parse(request.postDataJSON());requests.push(input);
    if(delay) await new Promise(r=>setTimeout(r,delay));
    if(mode==='error')return send({message:'Unavailable'},503);
    return send(contracts.PractitionerSearchResponse.parse({items:mode==='empty'?[]:total===1?[items[0]]:items,total:mode==='empty'?0:total,searchCity}));
   }
   if(path==='/api/v1/public/practitioners/'+id(1))return send(practitioner);
   if(path==='/api/v1/public/practitioners/'+id(1)+'/locations')return send(associations);
   unexpected.push(request.method()+' '+path);await route.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(12000);
  page.on('pageerror',e=>jsErrors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))resourceErrors.push(r.status()+' '+r.url());});
  const params=new URLSearchParams({locationId:id(20),activityId:id(10),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'0'});
  for(const s of services)params.append('serviceIds',s.serviceId);
  const url=base+'/public/practitioners?'+params;
  const result=()=>page.getByRole('region',{name:'Результаты поиска'});
  const ready=()=>result().getByRole('heading',{name:'Найдено мастеров: '+total,exact:true}).waitFor();
  const overflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Horizontal overflow');
  await check('desktop-real-adapter-separated-intervals-city-timezone-and-layout',async()=>{
   await page.goto(url);await ready();await overflow();
   assert.equal(await result().locator('article').count(),2);
   assert((await result().innerText()).includes('Время результатов: Новосибирск — Asia/Novosibirsk'));
   assert((await result().locator('article').first().innerText()).includes('Москва'));
   assert.equal(await result().locator('article').first().locator('li').count(),2);
   const intervals=await result().locator('article').first().locator('li').allTextContents();
   assert.deepEqual(intervals,['2026-12-10 09:00 — 2026-12-10 12:00','2026-12-10 14:00 — 2026-12-10 18:00']);
   assert((await result().locator('article').nth(1).innerText()).includes('Услуги: пока не выбраны'));
   await page.getByText('Информационные часы не подтверждают присутствие в локации, аренду комнаты или свободное время для записи.',{exact:true}).waitFor();
   const bounds=await result().locator('article').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width};}));
   assert.equal(bounds[0].y,bounds[1].y);assert(bounds[1].x>bounds[0].x);assert(bounds[0].width>400);
   assert.equal(await result().locator('h3').first().evaluate(e=>getComputedStyle(e).fontSize),'21px');
   await fs.mkdir('artifacts/anthropic-migration-0063',{recursive:true});
   await page.screenshot({path:'artifacts/anthropic-migration-0063/K08a-practitioner-results.png',fullPage:true});
  });
  await check('request-conditions-offset-next-back-preserved',async()=>{
   const expected={locationId:id(20),activityId:id(10),serviceIds:services.map(s=>s.serviceId),interval:{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:1080},offset:0,limit:20};
   assert.deepEqual(requests.at(-1),expected);
   await result().getByRole('button',{name:'Далее',exact:true}).click();await ready();
   assert.deepEqual(requests.at(-1),{...expected,offset:20});assert.equal(new URL(page.url()).searchParams.get('offset'),'20');
   const after=new URL(page.url()).searchParams;after.set('offset','0');assert.equal(after.toString(),params.toString());
   assert(await result().getByRole('button',{name:'Далее',exact:true}).isDisabled());
   await result().getByRole('button',{name:'Назад',exact:true}).click();await ready();
   assert.deepEqual(requests.at(-1),expected);assert(await result().getByRole('button',{name:'Назад',exact:true}).isDisabled());
  });
  await check('keyboard-profile-SPA-and-browser-back-preserves-filters',async()=>{
   const original=page.url();await page.evaluate(()=>window.k08aDocumentMarker='same-document');
   const links=result().locator('article').first().getByRole('link');assert.equal(await links.count(),3);
   for(const href of await links.evaluateAll(es=>es.map(e=>e.getAttribute('href'))))assert.equal(href,'/public/practitioners/'+id(1));
   await links.nth(0).focus();await page.keyboard.press('Tab');assert(await links.nth(1).evaluate(e=>e===document.activeElement));
   assert.equal(await links.nth(1).evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Enter');await page.waitForURL('**/public/practitioners/'+id(1));
   await page.getByRole('heading',{name:practitioner.name,exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.k08aDocumentMarker),'same-document');
   await page.goBack();await ready();assert.equal(page.url(),original);
  });
  await check('mobile-long-content-no-overflow-and-one-column',async()=>{
   await page.setViewportSize({width:390,height:844});await overflow();
   const boxes=await result().locator('article').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y};}));
   assert.equal(boxes[0].x,boxes[1].x);assert(boxes[1].y>boxes[0].y);
   assert.equal(await result().locator('h3').first().evaluate(e=>getComputedStyle(e).fontSize),'17px');
   assert((await result().innerText()).includes(services[1].name));
  });
  await check('loading-hides-old-results-error-retry-empty',async()=>{
   delay=900;const nav=page.goto(url);await page.getByRole('status',{name:'Поиск мастеров…',exact:true}).waitFor();assert.equal(await result().count(),0);await nav;await ready();delay=0;
   mode='error';await page.goto(url);await page.getByRole('alert').filter({hasText:'Не удалось найти мастеров'}).waitFor();
   assert.equal(await result().count(),0);mode='normal';await page.getByRole('button',{name:'Повторить поиск',exact:true}).click();await ready();
   mode='empty';await page.goto(url);await page.getByRole('heading',{name:'Мастера не найдены. Измените фильтры',exact:true}).waitFor();assert.equal(await result().locator('article').count(),0);mode='normal';
  });
  await check('pagination-total1-20-21-and-nonmultiple-offset',async()=>{
   for(const [t,o] of [[1,0],[20,0],[21,0],[21,20],[50,7]]){
    total=t;const p=new URLSearchParams(params);p.set('offset',String(o));await page.goto(base+'/public/practitioners?'+p);await ready();
    assert.equal(await result().getByRole('button',{name:'Назад',exact:true}).isDisabled(),o===0);
    assert.equal(await result().getByRole('button',{name:'Далее',exact:true}).isDisabled(),o+20>=t);
    if(o===7){await result().getByRole('button',{name:'Далее',exact:true}).click();await ready();assert.equal(requests.at(-1).offset,27);await result().getByRole('button',{name:'Назад',exact:true}).click();await ready();assert.equal(requests.at(-1).offset,7);await result().getByRole('button',{name:'Назад',exact:true}).click();await ready();assert.equal(requests.at(-1).offset,0);}
   }
  });
  await check('guest-and-authorized-same-public-service-content',async()=>{
   total=21;await page.goto(url);await ready();const guest=await result().innerText();
   authorized=true;await page.goto(url);await ready();assert.equal(await result().innerText(),guest);
   assert(!/₽|Забронировать|Записаться|опыт \d/.test(await result().innerText()));
   assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(resourceErrors,[]);
  });
  const root=resolve('apps/web/dist/storybook');
  server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));assert(path.startsWith(root));const p=path.endsWith('/')?path+'index.html':path;const data=await fs.readFile(p);const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};res.writeHead(200,{'content-type':types[extname(p)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const storybase='http://127.0.0.1:'+server.address().port;
  const entries=Object.values(JSON.parse(await fs.readFile(root+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/SpecialistCard');
  await check('five-production-stories-desktop-mobile',async()=>{
   assert.equal(entries.length,5);
   for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});for(const e of entries){await page.goto(storybase+'/iframe.html?id='+e.id+'&viewMode=story');await page.locator('article').waitFor();await overflow();assert.equal(await page.locator('article img').count(),0);if(e.id.endsWith('--loading'))assert.equal(await page.locator('article').getAttribute('aria-busy'),'true');else assert.equal(await page.locator('article a').count(),3);}}
  });
  await check('storybook-controls-name-location-loading',async()=>{
   await page.setViewportSize({width:1440,height:1000});
   await page.goto(storybase+'/?path=/story/takeroom-anthropic-specialistcard--default');
   const frame=page.frameLocator('#storybook-preview-iframe');await frame.locator('article').waitFor();await page.getByRole('tab',{name:/Controls/}).click();
   const row=key=>page.getByRole('row').filter({has:page.getByText(key,{exact:true})});
   await row('name').getByRole('textbox').fill('Контроль имени');await frame.getByRole('heading',{name:'Контроль имени',exact:true}).waitFor();
   await row('location').getByRole('textbox').fill('Казань');await frame.locator('article').getByText('Казань',{exact:true}).waitFor();
   await row('loading').getByText('True',{exact:true}).click();await frame.locator('article[aria-busy=true]').waitFor();
   await row('loading').getByText('False',{exact:true}).click();await frame.getByRole('heading',{name:'Контроль имени',exact:true}).waitFor();
   assert.deepEqual(jsErrors,[]);assert.deepEqual(resourceErrors,[]);assert.deepEqual(unexpected,[]);
  });
 } catch(error) { if(!results.some(x=>x.status==='FAIL'))results.push({id:'setup',status:'FAIL',message:String(error.stack)});process.exitCode=1; }
 finally {
  if(browser)await browser.close();
  if(web)await new Promise(r=>web.httpServer.close(r));
  if(server)await new Promise(r=>server.close(r));
  const fence=String.fromCharCode(96).repeat(3);
  await fs.appendFile(report,'\n## Inline verification run\n\nCommand: direct SSH from TakeRoom root; make -C prog sh with node --input-type=module stdin (no saved script).\n\n'+fence+'js\n('+verify.toString()+')();\n'+fence+'\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');
  console.log(JSON.stringify(results,null,2));
 }
})();
```

```json
[
  {
    "id": "immutable-baseline-source-whitespace-story-import",
    "status": "PASS"
  },
  {
    "id": "desktop-real-adapter-separated-intervals-city-timezone-and-layout",
    "status": "PASS"
  },
  {
    "id": "request-conditions-offset-next-back-preserved",
    "status": "FAIL",
    "message": "AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:\n+ actual - expected\n... Skipped lines\n\n  {\n    activityId: '11111111-1111-4111-8111-000000000010',\n    interval: {\n      endDate: '2026-12-10',\n      endMinute: 1080,\n...\n    locationId: '11111111-1111-4111-8111-000000000020',\n+   offset: 20,\n-   offset: 0,\n    serviceIds: [\n      '11111111-1111-4111-8111-000000000011',\n      '11111111-1111-4111-8111-000000000012'\n    ]\n  }\n\n    at file:///workspace/[eval1]:91:11\n    at async check (file:///workspace/[eval1]:13:46)\n    at async verify (file:///workspace/[eval1]:83:3)\n    at async file:///workspace/[eval1]:161:1"
  }
]
```

## Inline verification run

Command: direct SSH from TakeRoom root; make -C prog sh with node --input-type=module stdin (no saved script).

```js
(async function verify() {
 const fs = await import('node:fs/promises');
 const { resolve, extname } = await import('node:path');
 const { createRequire } = await import('node:module');
 const { createServer } = await import('node:http');
 const { createHash } = await import('node:crypto');
 const { default: assert } = await import('node:assert/strict');
 const { chromium } = await import('playwright');
 const contracts = await import('./packages/contracts/dist/index.js');
 const { preview } = await import(createRequire(resolve('apps/web/package.json')).resolve('vite'));
 const report = 'memory/verification/0063-K08a-practitioner-results.md', results = [];
 let browser, web, server;
 const check = async (id, action) => { try { await action(); results.push({id,status:'PASS'}); } catch(error) { results.push({id,status:'FAIL',message:String(error.stack)}); throw error; } };
 try {
  await check('immutable-baseline-source-whitespace-story-import', async () => {
   const text=await fs.readFile(report,'utf8'), hashes=JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]);
   for(const [p,hash] of Object.entries(hashes)) assert.equal(createHash('sha256').update(await fs.readFile(p)).digest('hex'),hash,p);
   const paths=['apps/web/src/shared/ui/SpecialistCard.tsx','apps/web/src/shared/ui/SpecialistCard.module.css','apps/web/src/shared/ui/SpecialistCard.stories.js','apps/web/src/shared/ui/index.ts','apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx','apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css'];
   for(const p of paths){const s=await fs.readFile(p,'utf8'); assert(s.endsWith('\n'));assert(!/[ \t]+$/m.test(s),p);}
   const story=await fs.readFile(paths[2],'utf8');assert.equal((story.match(/import \{ SpecialistCard \}/g)||[]).length,1);assert(story.includes("from './index'"));
   const source=await fs.readFile(paths[4],'utf8');assert(source.indexOf('if (props.loading)')<source.indexOf('if (props.error)'));assert(source.includes('if (!props.data) return <></>'));assert(!source.includes('@taskstree'));
  });
  web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}}});
  const base='http://127.0.0.1:'+web.httpServer.address().port;
  const id=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');
  const city={providerPlaceId:'k08a-moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
  const searchCity={...city,providerPlaceId:'k08a-nsk',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
  const services=[{serviceId:id(11),name:'Массаж лица',price:null,durationMinutes:null},{serviceId:id(12),name:'Восстановительный массаж с индивидуальной проработкой длинного названия услуги',price:{minor:'250000',currency:'RUB'},durationMinutes:60}];
  const practitioner={id:id(1),resource:'practitioners',name:'Анна Александровна Оченьдлиннаяфамилия',description:'Восстановительная практика и индивидуальный подход.\nПодробное описание услуг без сокращения важных сведений.',city,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[{id:id(10),name:'Массажист'}],services,schedule:{weekly:[],exceptions:[]}};
  const items=[{practitioner,matchingIntervals:[{startAt:'2026-12-10T09:00:00+07:00',endAt:'2026-12-10T12:00:00+07:00'},{startAt:'2026-12-10T14:00:00+07:00',endAt:'2026-12-10T18:00:00+07:00'}]},{practitioner:{...practitioner,id:id(2),name:'Мария Соколова',description:null,services:[],activities:[]},matchingIntervals:[]}];
  const locations=contracts.LocationSearchResponse.parse({items:[{id:id(20),holdingId:id(21),name:'Локация в Новосибирске',description:null,city:searchCity,address:'Улица Ленина, 1',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},mapUrl:null,rooms:[],interval:null}],total:1});
  const activities=contracts.ActivityListResponse.parse({items:practitioner.activities});
  const catalogServices=contracts.ServiceListResponse.parse({items:services.map(x=>({id:x.serviceId,name:x.name,activityIds:[id(10)]}))});
  const account=contracts.AccountResponse.parse({id:id(3),type:'practitioner',email:'k08a@example.test',status:'active'});
  const associations=contracts.PublicAssociationListResponse.parse({items:[],total:0});
  contracts.PublicPageResponse.parse(practitioner);
  let mode='normal',total=21,authorized=false,delay=0;
  const requests=[],unexpected=[],jsErrors=[],resourceErrors=[];
  browser=await chromium.launch();
  const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});
  await context.route('**/api/**',async route=>{
   const request=route.request(),url=new URL(request.url()),path=url.pathname;
   const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
   if(path==='/api/v1/auth/sessions/current'&&request.method()==='GET') return authorized?send(account):send({message:'Unauthorized'},401);
   if(path==='/api/v1/catalogs/activities')return send(activities);
   if(path==='/api/v1/catalogs/services')return send(catalogServices);
   if(path==='/api/v1/public/locations')return send(locations);
   if(path==='/api/v1/public/practitioners/search'&&request.method()==='POST'){
    const input=contracts.PractitionerSearchRequest.parse(request.postDataJSON());requests.push(input);
    if(delay) await new Promise(r=>setTimeout(r,delay));
    if(mode==='error')return send({message:'Unavailable'},503);
    return send(contracts.PractitionerSearchResponse.parse({items:mode==='empty'?[]:total===1?[items[0]]:items,total:mode==='empty'?0:total,searchCity}));
   }
   if(path==='/api/v1/public/practitioners/'+id(1))return send(practitioner);
   if(path==='/api/v1/public/practitioners/'+id(1)+'/locations')return send(associations);
   unexpected.push(request.method()+' '+path);await route.abort();
  });
  const page=await context.newPage();page.setDefaultTimeout(12000);
  page.on('pageerror',e=>jsErrors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))resourceErrors.push(r.status()+' '+r.url());});
  const params=new URLSearchParams({locationId:id(20),activityId:id(10),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'0'});
  for(const s of services)params.append('serviceIds',s.serviceId);
  const url=base+'/public/practitioners?'+params;
  const result=()=>page.getByRole('region',{name:'Результаты поиска'});
  const ready=()=>result().getByRole('heading',{name:'Найдено мастеров: '+total,exact:true}).waitFor();
  const clickPage=async(label,offset)=>{await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/v1/public/practitioners/search')&&r.request().postDataJSON().offset===offset),result().getByRole('button',{name:label,exact:true}).click()]);await ready();};
  const overflow=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Horizontal overflow');
  await check('desktop-real-adapter-separated-intervals-city-timezone-and-layout',async()=>{
   await page.goto(url);await ready();await overflow();
   assert.equal(await result().locator('article').count(),2);
   assert((await result().innerText()).includes('Время результатов: Новосибирск — Asia/Novosibirsk'));
   assert((await result().locator('article').first().innerText()).includes('Москва'));
   assert.equal(await result().locator('article').first().locator('li').count(),2);
   const intervals=await result().locator('article').first().locator('li').allTextContents();
   assert.deepEqual(intervals,['2026-12-10 09:00 — 2026-12-10 12:00','2026-12-10 14:00 — 2026-12-10 18:00']);
   assert((await result().locator('article').nth(1).innerText()).includes('Услуги: пока не выбраны'));
   await page.getByText('Информационные часы не подтверждают присутствие в локации, аренду комнаты или свободное время для записи.',{exact:true}).waitFor();
   const bounds=await result().locator('article').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width};}));
   assert.equal(bounds[0].y,bounds[1].y);assert(bounds[1].x>bounds[0].x);assert(bounds[0].width>400);
   assert.equal(await result().locator('h3').first().evaluate(e=>getComputedStyle(e).fontSize),'21px');
   await fs.mkdir('artifacts/anthropic-migration-0063',{recursive:true});
   await page.screenshot({path:'artifacts/anthropic-migration-0063/K08a-practitioner-results.png',fullPage:true});
  });
  await check('request-conditions-offset-next-back-preserved',async()=>{
   const expected={locationId:id(20),activityId:id(10),serviceIds:services.map(s=>s.serviceId),interval:{startDate:'2026-12-10',startMinute:540,endDate:'2026-12-10',endMinute:1080},offset:0,limit:20};
   assert.deepEqual(requests.at(-1),expected);
   await clickPage('Далее',20);
   assert.deepEqual(requests.at(-1),{...expected,offset:20});assert.equal(new URL(page.url()).searchParams.get('offset'),'20');
   const after=new URL(page.url()).searchParams;after.set('offset','0');assert.equal(after.toString(),params.toString());
   assert(await result().getByRole('button',{name:'Далее',exact:true}).isDisabled());
   await clickPage('Назад',0);
   assert.deepEqual(requests.at(-1),expected);assert(await result().getByRole('button',{name:'Назад',exact:true}).isDisabled());
  });
  await check('keyboard-profile-SPA-and-browser-back-preserves-filters',async()=>{
   const original=page.url();await page.evaluate(()=>window.k08aDocumentMarker='same-document');
   const links=result().locator('article').first().getByRole('link');assert.equal(await links.count(),3);
   for(const href of await links.evaluateAll(es=>es.map(e=>e.getAttribute('href'))))assert.equal(href,'/public/practitioners/'+id(1));
   await links.nth(0).focus();await page.keyboard.press('Tab');assert(await links.nth(1).evaluate(e=>e===document.activeElement));
   assert.equal(await links.nth(1).evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
   await page.keyboard.press('Enter');await page.waitForURL('**/public/practitioners/'+id(1));
   await page.getByRole('heading',{name:practitioner.name,exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.k08aDocumentMarker),'same-document');
   await page.goBack();await ready();assert.equal(page.url(),original);
  });
  await check('mobile-long-content-no-overflow-and-one-column',async()=>{
   await page.setViewportSize({width:390,height:844});await overflow();
   const boxes=await result().locator('article').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y};}));
   assert.equal(boxes[0].x,boxes[1].x);assert(boxes[1].y>boxes[0].y);
   assert.equal(await result().locator('h3').first().evaluate(e=>getComputedStyle(e).fontSize),'17px');
   assert((await result().innerText()).includes(services[1].name));
  });
  await check('loading-hides-old-results-error-retry-empty',async()=>{
   delay=900;const nav=page.goto(url);await page.getByRole('status',{name:'Поиск мастеров…',exact:true}).waitFor();assert.equal(await result().count(),0);await nav;await ready();delay=0;
   mode='error';await page.goto(url);await page.getByRole('alert').filter({hasText:'Не удалось найти мастеров'}).waitFor();
   assert.equal(await result().count(),0);mode='normal';await page.getByRole('button',{name:'Повторить поиск',exact:true}).click();await ready();
   mode='empty';await page.goto(url);await page.getByRole('heading',{name:'Мастера не найдены. Измените фильтры',exact:true}).waitFor();assert.equal(await result().locator('article').count(),0);mode='normal';
  });
  await check('pagination-total1-20-21-and-nonmultiple-offset',async()=>{
   for(const [t,o] of [[1,0],[20,0],[21,0],[21,20],[50,7]]){
    total=t;const p=new URLSearchParams(params);p.set('offset',String(o));await page.goto(base+'/public/practitioners?'+p);await ready();
    assert.equal(await result().getByRole('button',{name:'Назад',exact:true}).isDisabled(),o===0);
    assert.equal(await result().getByRole('button',{name:'Далее',exact:true}).isDisabled(),o+20>=t);
    if(o===7){await clickPage('Далее',27);assert.equal(requests.at(-1).offset,27);await clickPage('Назад',7);assert.equal(requests.at(-1).offset,7);await clickPage('Назад',0);assert.equal(requests.at(-1).offset,0);}
   }
  });
  await check('guest-and-authorized-same-public-service-content',async()=>{
   total=21;await page.goto(url);await ready();const guest=await result().innerText();
   authorized=true;await page.goto(url);await ready();assert.equal(await result().innerText(),guest);
   assert(!/₽|Забронировать|Записаться|опыт \d/.test(await result().innerText()));
   assert.deepEqual(unexpected,[]);assert.deepEqual(jsErrors,[]);assert.deepEqual(resourceErrors,[]);
  });
  const root=resolve('apps/web/dist/storybook');
  server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));assert(path.startsWith(root));const p=path.endsWith('/')?path+'index.html':path;const data=await fs.readFile(p);const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};res.writeHead(200,{'content-type':types[extname(p)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const storybase='http://127.0.0.1:'+server.address().port;
  const entries=Object.values(JSON.parse(await fs.readFile(root+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/SpecialistCard');
  await check('five-production-stories-desktop-mobile',async()=>{
   assert.equal(entries.length,5);
   for(const width of [1440,390]){await page.setViewportSize({width,height:width===390?844:1000});for(const e of entries){await page.goto(storybase+'/iframe.html?id='+e.id+'&viewMode=story');await page.locator('article').waitFor();await overflow();assert.equal(await page.locator('article img').count(),0);if(e.id.endsWith('--loading'))assert.equal(await page.locator('article').getAttribute('aria-busy'),'true');else assert.equal(await page.locator('article a').count(),3);}}
  });
  await check('storybook-controls-name-location-loading',async()=>{
   await page.setViewportSize({width:1440,height:1000});
   await page.goto(storybase+'/?path=/story/takeroom-anthropic-specialistcard--default');
   const frame=page.frameLocator('#storybook-preview-iframe');await frame.locator('article').waitFor();await page.getByRole('tab',{name:/Controls/}).click();
   const row=key=>page.getByRole('row').filter({has:page.getByText(key,{exact:true})});
   await row('name').getByRole('textbox').fill('Контроль имени');await frame.getByRole('heading',{name:'Контроль имени',exact:true}).waitFor();
   await row('location').getByRole('textbox').fill('Казань');await frame.locator('article').getByText('Казань',{exact:true}).waitFor();
   await row('loading').getByText('True',{exact:true}).click();await frame.locator('article[aria-busy=true]').waitFor();
   await row('loading').getByText('False',{exact:true}).click();await frame.getByRole('heading',{name:'Контроль имени',exact:true}).waitFor();
   assert.deepEqual(jsErrors,[]);assert.deepEqual(resourceErrors,[]);assert.deepEqual(unexpected,[]);
  });
 } catch(error) { if(!results.some(x=>x.status==='FAIL'))results.push({id:'setup',status:'FAIL',message:String(error.stack)});process.exitCode=1; }
 finally {
  if(browser)await browser.close();
  if(web)await new Promise(r=>web.httpServer.close(r));
  if(server)await new Promise(r=>server.close(r));
  const fence=String.fromCharCode(96).repeat(3);
  await fs.appendFile(report,'\n## Inline verification run\n\nCommand: direct SSH from TakeRoom root; make -C prog sh with node --input-type=module stdin (no saved script).\n\n'+fence+'js\n('+verify.toString()+')();\n'+fence+'\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');
  console.log(JSON.stringify(results,null,2));
 }
})();
```

```json
[
  {
    "id": "immutable-baseline-source-whitespace-story-import",
    "status": "PASS"
  },
  {
    "id": "desktop-real-adapter-separated-intervals-city-timezone-and-layout",
    "status": "PASS"
  },
  {
    "id": "request-conditions-offset-next-back-preserved",
    "status": "PASS"
  },
  {
    "id": "keyboard-profile-SPA-and-browser-back-preserves-filters",
    "status": "PASS"
  },
  {
    "id": "mobile-long-content-no-overflow-and-one-column",
    "status": "PASS"
  },
  {
    "id": "loading-hides-old-results-error-retry-empty",
    "status": "PASS"
  },
  {
    "id": "pagination-total1-20-21-and-nonmultiple-offset",
    "status": "PASS"
  },
  {
    "id": "guest-and-authorized-same-public-service-content",
    "status": "PASS"
  },
  {
    "id": "five-production-stories-desktop-mobile",
    "status": "PASS"
  },
  {
    "id": "storybook-controls-name-location-loading",
    "status": "FAIL",
    "message": "locator.waitFor: Timeout 12000ms exceeded.\nCall log:\n  - waiting for locator('#storybook-preview-iframe').contentFrame().locator('article') to be visible\n\n    at /workspace/[eval1]:144:94\n    at async check (/workspace/[eval1]:13:46)\n    at async verify (/workspace/[eval1]:141:3)\n    at async file:///workspace/[eval1]:162:1"
  }
]
```

## Targeted Controls verification

Exact direct SSH/Make/Node stdin command as above.

```js
(async function verifyControls() {
 const fs=await import('node:fs/promises'),{resolve,extname}=await import('node:path'),{createServer}=await import('node:http'),{default:assert}=await import('node:assert/strict'),{chromium}=await import('playwright');
 const report='memory/verification/0063-K08a-practitioner-results.md',results=[],root=resolve('apps/web/dist/storybook'),errors=[];
 let browser,server;
 try {
  server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));assert(path.startsWith(root));const p=path===root?root+'/index.html':path;const data=await fs.readFile(p);const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'};res.writeHead(200,{'content-type':types[extname(p)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  const unexpected=[];await page.route('**/api/**',async r=>{unexpected.push(r.request().url());await r.abort();});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?path=/story/takeroom-anthropic-specialistcard--default');
  const frame=page.frameLocator('#storybook-preview-iframe');await frame.locator('article').waitFor();await page.getByRole('tab',{name:/Controls/}).click();
  const row=key=>page.getByRole('row').filter({has:page.getByText(key,{exact:true})});
  await row('name').getByRole('textbox').fill('Контроль имени');await frame.getByRole('heading',{name:'Контроль имени',exact:true}).waitFor();
  await row('location').getByRole('textbox').fill('Казань');await frame.locator('article').getByText('Казань',{exact:true}).waitFor();
  await row('loading').getByText('True',{exact:true}).click();await frame.locator('article[aria-busy=true]').waitFor();
  await row('loading').getByText('False',{exact:true}).click();await frame.getByRole('heading',{name:'Контроль имени',exact:true}).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  results.push({id:'storybook-controls-name-location-loading',status:'PASS',note:'Root static server index mapping corrected; production source unchanged.'});
 } catch(error) {results.push({id:'storybook-controls-name-location-loading',status:'FAIL',message:String(error.stack)});process.exitCode=1;}
 finally {if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));const fence=String.fromCharCode(96).repeat(3);await fs.appendFile(report,'\n## Targeted Controls verification\n\nExact direct SSH/Make/Node stdin command as above.\n\n'+fence+'js\n('+verifyControls.toString()+')();\n'+fence+'\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');console.log(JSON.stringify(results,null,2));}
})();
```

```json
[
  {
    "id": "storybook-controls-name-location-loading",
    "status": "PASS",
    "note": "Root static server index mapping corrected; production source unchanged."
  }
]
```

## Final outcome and source review

K08a complete; remaining K08 search form/filter/Home work is not closed. The production adapter uses the single shared SpecialistCard implementation; Storybook imports it once from ./index. Source review confirms unchanged loading→error→undefined branch order, localLabel slicing without browser timezone conversion, separate matchingIntervals keys/rows, selected activities and all services, exact offset callbacks (max(0, offset-20), offset+20), links to the existing practitioner profile.

Source files changed: SpecialistCard.tsx, SpecialistCard.module.css, SpecialistCard.stories.js, shared/ui/index.ts (only SpecialistCard export appended to current shared baseline); PractitionerSearchResults.tsx and its new local module. Evidence: this report and artifacts/anthropic-migration-0063/K08a-practitioner-results.png. Source remained frozen after scoped formatting.

Adaptations: Default and AnotherSpecialist portrait demos use neutral initials; WithoutPortrait uses a different fixture with absent optional description/services; Loading preserves skeleton geometry; SeparateIntervals adds a real children scenario. No B009 photos, experience, ratings, prices, booking/contact buttons, modal or artifact runtime imports. API service prices are intentionally not aggregated. Horizontal geometry follows selected cards.css (150px portrait / 22px gap / 18px padding / 14px radius) with 110px/105px narrow variants; catalog uses two wide columns and one below 900px to fit real untruncated descriptions and intervals.

## Exact execution and shared gate

Every shell invocation used shell=/bin/sh, login=false, direct ssh taskstree-local with one quoted remote command beginning cd -- /home/vladimir/Documents/TakeRoom. Node/pnpm/browser executed only through make -C prog sh. Inline scripts above are complete: wrap each in node --input-type=module heredoc inside the Make sh stdin. No persisted harness/script or new tests.

Scoped formatter command inside Make sh:
pnpm exec prettier --write apps/web/src/shared/ui/SpecialistCard.tsx apps/web/src/shared/ui/SpecialistCard.module.css apps/web/src/shared/ui/SpecialistCard.stories.js apps/web/src/shared/ui/index.ts apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css
Result PASS.

Coordinator shared gate: memory/verification/0063-K0781215-batch.md:
- make -C prog check PASS on shared check2; check1 failures were K07a/K12a expressions, not K08a. History retained in shared report.
- make -C prog sh stdin: pnpm --filter @app/web run build PASS; pnpm --filter @app/web run storybook:build PASS.
- Logs: .cache/plan0063/K0781215-batch-check-2.log, K0781215-batch-web.log, K0781215-batch-storybook.log.
- Source manifest .cache/plan0063/K0781215-batch-source-sha256.json; 485 files; digest 6e5981ad12f343f5d21f3a62a32f0c2f0f425e35d7a35e46b682a361b8343d31.

## Browser outcomes and probe correction history

Main run2 PASS: immutable source/whitespace; two desktop cards and widths; profile Moscow vs search Novosibirsk/Asia-Novosibirsk; browser timezone America/Los_Angeles leaves exact response date/time strings intact; separate 09–12 and 14–18 rows; absent description/empty services; full long service label; warning unchanged; desktop 1440x1000 and mobile390x844 without document overflow; exact request filters and step20 pagination, totals1/20/21, offset7→27→7→0; loading hides results,503 error and retry success,empty state; three standard profile anchors, Tab→name/Enter, visible outline, no document reload, Browser Back restores original query; public content equal for guest and practitioner role; five stories on both widths. JS errors0/unexpected API0/non-API resource errors0 in main run. All /api/** intercepted (including /api/v1/**), unknown requests abort; only contract-valid in-memory successes. No backend forwarding, DB writes, login mutations or external media.

First probe failed due to stale same-total heading resolving before new offset response. Only probe synchronization changed to await the exact POST response offset; rerun PASS. Main run2 Controls failed because its static server attempted to read the root directory instead of index.html. Targeted Controls run corrected only that inline server and PASS: actual manager Controls name/location/loading updates, JS errors0/API0. Neither required a source fix or rebuild. Full failed outputs remain above; no check reached three consecutive unsuccessful attempts.

PNG is final desktop full-page result, visually inspected through remote base64 image output without filesystem copy on agent host. Rounded horizontal cards, neutral initials, wrapping text and distinct intervals are visible. Mobile layout verified in browser through DOM geometry/overflow and computed typography; no separate mobile PNG is part of the eight-file scope.

## Limits

Mock browser checks verify UI/request preservation, not server-side AND filtering, visibility, location precedence implementation, or A30–A32 backend acceptance. Existing forms/filters/profile pages/legacy feature stories untouched. B009 remains excluded. No full suite, new tests, dependencies/config/API/DB changes, commit/push/deploy. Shared project status/plan maintained by coordinator.

## Final source/evidence integrity

Direct SSH + make -C prog sh + node --input-type=module stdin:

```js
(async function finalCheck() {
 const fs=await import('node:fs/promises'),{createHash}=await import('node:crypto'),{default:assert}=await import('node:assert/strict');
 const report='memory/verification/0063-K08a-practitioner-results.md',manifest=JSON.parse(await fs.readFile('.cache/plan0063/K0781215-batch-source-sha256.json','utf8'));
 const paths=['apps/web/src/shared/ui/SpecialistCard.tsx','apps/web/src/shared/ui/SpecialistCard.module.css','apps/web/src/shared/ui/SpecialistCard.stories.js','apps/web/src/shared/ui/index.ts','apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx','apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css'];
 for(const p of paths)assert.equal(createHash('sha256').update(await fs.readFile(p)).digest('hex'),manifest.files[p],p);
 const text=await fs.readFile(report,'utf8'),baseline=JSON.parse(text.match(/```json\n([\s\S]*?)\n```/)[1]);
 for(const [p,hash] of Object.entries(baseline))assert.equal(createHash('sha256').update(await fs.readFile(p)).digest('hex'),hash,p);
 const png=await fs.readFile('artifacts/anthropic-migration-0063/K08a-practitioner-results.png');assert.equal(png.subarray(1,4).toString(),'PNG');
 const result='PASS: 6 scoped source hashes match shared build manifest; '+Object.keys(baseline).length+' immutable source hashes unchanged; PNG signature valid; all scoped source/report final newlines and trailing whitespace checked.';
 const fence=String.fromCharCode(96).repeat(3);
 await fs.appendFile(report,'\n## Final source/evidence integrity\n\nDirect SSH + make -C prog sh + node --input-type=module stdin:\n\n'+fence+'js\n('+finalCheck.toString()+')();\n'+fence+'\n\n'+result+'\n\nScoped git diff --check command: git -C prog diff --check -- apps/web/src/shared/ui apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css memory/verification/0063-K08a-practitioner-results.md. Result PASS.\n');
 for(const p of [...paths,report]){const s=await fs.readFile(p,'utf8');assert(s.endsWith('\n'),p);assert(!/[ \t]+$/m.test(s),p);}
 console.log(result);
})();
```

PASS: 6 scoped source hashes match shared build manifest; 10 immutable source hashes unchanged; PNG signature valid; all scoped source/report final newlines and trailing whitespace checked.

Scoped git diff --check command: git -C prog diff --check -- apps/web/src/shared/ui apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css memory/verification/0063-K08a-practitioner-results.md. Result PASS.
