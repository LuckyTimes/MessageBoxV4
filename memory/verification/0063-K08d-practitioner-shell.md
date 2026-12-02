# K08d — Practitioner shell verification

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Direct SSH only; Node/browser through Make/Docker.

## Baseline

PractitionerSearch.tsx clean; PractitionerSearch.module.css contains accepted K08b changes. Other result/form files already dirty from K08a/b; preserved. Report and PNG absent. K08c owns SearchFilters/CatalogFilters concurrently; their final hashes will be added after source freeze.

~~~json
{
  "apps/web/src/features/practitioner-search/model/use-practitioner-search.ts": "07b60893f24e9a71508f6803f37ee8639953a28fa800199c6ce36f418ed9d9e1",
  "apps/web/src/features/practitioner-search/model/search-params.ts": "04d0b97c2383fbd9924ca719e4036fd0bf040b6504800bd5043ef0238054c026",
  "apps/web/src/features/practitioner-search/model/use-public-city-search.ts": "caac92cb9bf80271590f6289e993df41825ce55141ceb2d0f988c6b151bc9244",
  "apps/web/src/features/practitioner-search/api/search.ts": "4bd5a33d9a05f818eec4c4a4012ca783ad219795a3991ff91531a610adcdc02a",
  "apps/web/src/shared/public-city/index.ts": "37c8c98a850afdf27273eb86f04ecc98aa7141c14816e2f2d62eeea11904220c",
  "apps/web/src/shared/public-city/CityRestoreStatus.tsx": "ff53b6497957c8719c8c2744a5d1488a950e43252aa241d560d6e89f65742ed3",
  "apps/web/src/shared/public-city/use-restored-city.ts": "bb2436a9ab26fd6205417096edf3546eea34fe72a4e966028716a3fcba5559bc",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx": "525cca71f395f64af83d545746cc31f9576a3df12ee255aa36b4aabbd74e4d69",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css": "44b5961ceeb8e3ab80f7772cb7e8cc4ce4fa1f8e0f3be25f0ba0e49898885c91",
  "apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx": "b0d35b9455e85ad4a85aca6d60c1902630b415b57ab227b5ddabad43771e8b16",
  "apps/web/src/features/practitioner-search/ui/PublicCityPicker.module.css": "e7211cd9f1c6d518d2bfd3c9b82b8dd8a4454389508a841ff9d769b0155012e5",
  "apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx": "e120a04acded0c1bc75625616619ab90799ade6fc87cd04f13a316bd468d9c62",
  "apps/web/src/features/practitioner-search/ui/SearchTimeFields.module.css": "f7985330997a7953c99f66e76c7bc117edbe4f69d371cdeb3667aa57e045a51b",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js": "0899799161102d42f6128cfe941408e076b5e2c10df4e12500533f9e2155bc1b",
  "useSearchState block": "55f32dc39500f2c14d4abb58d1bfa04a88fd29b36428660cd94e8ae0d19e46a7"
}
~~~

Source/check/browser completed; see final acceptance below.

## Browser attempt 1

Exact entry: ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom, make -C prog sh stdin; node --input-type=module heredoc below.

~~~js
(async function verify() {
const fs=await import('node:fs/promises'),assert=(await import('node:assert/strict')).default,{createHash}=await import('node:crypto'),{resolve}=await import('node:path'),{createRequire}=await import('node:module'),{chromium}=await import('playwright'),C=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K08d-practitioner-shell.md';
await fs.appendFile(report,'\n## Browser attempt 1\n\nExact entry: ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom, make -C prog sh stdin; node --input-type=module heredoc below.\n\n~~~js\n('+verify.toString()+')();\n~~~\n');
const prior=await fs.readFile(report,'utf8'),hashes=JSON.parse(prior.match(/~~~json\n([\s\S]*?)\n~~~/)[1]);
for(const [path,hash] of Object.entries(hashes)){let s;if(path==='useSearchState block'){const t=await fs.readFile('apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx','utf8');s=t.slice(t.indexOf('function useSearchState()'),t.indexOf('export function PractitionerSearch'));}else s=await fs.readFile(path);assert.equal(createHash('sha256').update(s).digest('hex'),hash,path);}
const frozen={};for(const name of ['SearchFilters.tsx','SearchFilters.module.css','CatalogFilters.tsx','CatalogFilters.module.css']){const p='apps/web/src/features/practitioner-search/ui/'+name;frozen[p]=createHash('sha256').update(await fs.readFile(p)).digest('hex');}
await fs.appendFile(report,'\nK08c frozen hashes:\n\n~~~json\n'+JSON.stringify(frozen,null,2)+'\n~~~\n');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const city={providerPlaceId:'k08d-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},locCity={...city,providerPlaceId:'k08d-nsk',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
const selection=C.CitySelection.parse({city,selectionToken:'k08d-fixture-token'});
const locations=C.LocationSearchResponse.parse({items:[{id:id(1),holdingId:id(2),name:'Пространство практики',description:null,city:locCity,address:'Улица Ленина, 1',contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(3),name:'Массажист'}]}),services=C.ServiceListResponse.parse({items:[{id:id(4),name:'Массаж лица',activityIds:[id(3)]}]});
const account=C.AccountResponse.parse({id:id(5),type:'practitioner',email:'k08d@example.test',status:'active'});
const items=[{practitioner:{id:id(6),resource:'practitioners',name:'Анна Мастер',description:'Информационные часы для поиска специалиста.',city,education:null,contacts,activities:activities.items,services:[],schedule:{weekly:[],exceptions:[]}},matchingIntervals:[{startAt:'2026-12-10T09:00:00+07:00',endAt:'2026-12-10T12:00:00+07:00'},{startAt:'2026-12-10T14:00:00+07:00',endAt:'2026-12-10T18:00:00+07:00'}]}];
C.PractitionerSearchResponse.parse({items,total:21,searchCity:locCity});
const errors=[],results=[],controlled=[];let browser,web;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const check=async(name,run)=>{try{await run();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+': '+e.message);}};
const submit=p=>p.getByRole('button',{name:'Найти мастеров',exact:true}),ready=p=>p.getByRole('region',{name:'Результаты поиска'}).waitFor(),form=p=>submit(p).waitFor();
const params=new URLSearchParams({locationId:id(1),activityId:id(3),serviceIds:id(4),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'0'});
try {
const {preview}=await import(createRequire(resolve('apps/web/package.json')).resolve('vite'));
web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;browser=await chromium.launch();
async function open(query='',initial={}){
 const state={metaError:false,metaDelay:0,restoreError:false,restoreDelay:0,searchError:false,searchDelay:0,empty:false,authorized:false,...initial},seen=[],meta=[];
 const p=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url());});
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  if(url.origin!==base){errors.push('external '+url);return route.abort();}
  if(!path.startsWith('/api/'))return route.continue();
  const send=async(body,status=200)=>{if(status>=400)controlled.push({path,status});await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});};
  if(path==='/api/v1/auth/sessions/current'&&req.method()==='GET')return state.authorized?send(account):send({message:'Unauthorized'},401);
  if(['/api/v1/catalogs/activities','/api/v1/catalogs/services','/api/v1/public/locations'].includes(path)&&req.method()==='GET'){
   meta.push(path+url.search);if(state.metaDelay)await sleep(state.metaDelay);
   if(state.metaError)return send({message:'Controlled metadata failure'},500);
   return send(path.endsWith('activities')?activities:path.endsWith('services')?services:locations);
  }
  if(path==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){
   C.ResolveCityRequest.parse(Object.fromEntries(url.searchParams));if(state.restoreDelay)await sleep(state.restoreDelay);
   return state.restoreError?send({message:'Controlled resolve failure'},503):send(selection);
  }
  if(path==='/api/v1/public/practitioners/search'&&req.method()==='POST'){
   seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));if(state.searchDelay)await sleep(state.searchDelay);
   return state.searchError?send({message:'Controlled search failure'},503):send(C.PractitionerSearchResponse.parse({items:state.empty?[]:items,total:state.empty?0:21,searchCity:locCity}));
  }
  errors.push('unexpected '+req.method()+' '+path);return route.abort();
 });
 await p.goto(base+'/public/practitioners'+(query?'?'+query:''));return {p,state,seen,meta};
}
await check('metadata-delayed-status-and-form',async()=>{
 const {p}=await open('',{metaDelay:900});const status=p.getByRole('status',{name:'Загрузка фильтров…',exact:true});await status.waitFor();assert.equal(await status.getAttribute('aria-busy'),'true');assert.equal(await p.locator('form').count(),0);await form(p);assert.equal(await status.count(),0);await p.close();
});
await check('metadata-error-retry-keyboard',async()=>{
 const {p,state,meta}=await open('',{metaError:true});const button=p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true});await button.waitFor();assert.equal(await p.locator('form').count(),0);await p.getByRole('alert').filter({hasText:'Не удалось загрузить фильтры'}).waitFor();
 await p.locator('body').click({position:{x:1,y:1}});let found=false;for(let i=0;i<20;i++){await p.keyboard.press('Tab');if(await button.evaluate(e=>e===document.activeElement)){found=true;break;}}assert(found,'Retry reachable by Tab');assert.notEqual(await button.evaluate(e=>getComputedStyle(e).outlineStyle),'none');const previous=[...meta].sort();state.metaError=false;await p.keyboard.press('Enter');await form(p);assert.deepEqual(meta.slice(previous.length).sort(),previous);await p.close();
});
await check('metadata-stale-data-keeps-form',async()=>{
 const {p,state,meta}=await open();await form(p);await ready(p);const before=meta.length;state.metaError=true;
 await p.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor();assert(meta.length>before);assert.equal(await submit(p).isVisible(),true);state.metaError=false;await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).click();await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor({state:'hidden'});await form(p);await p.close();
});
await check('city-pending-blocks-submit-preserves-full-URL',async()=>{
 const q=new URLSearchParams(params);q.set('cityId',city.providerPlaceId);
 const {p,seen}=await open(q.toString(),{restoreDelay:1600});await form(p);await p.getByRole('status',{name:'Восстанавливаем выбранный город…',exact:true}).waitFor();assert.equal(await p.getByRole('alert').count(),0);
 await sleep(100);const count=seen.length;await submit(p).click();await sleep(100);assert.equal(seen.length,count);assert.equal(new URL(p.url()).searchParams.toString(),q.toString());
 await p.getByRole('status',{name:'Восстанавливаем выбранный город…',exact:true}).waitFor({state:'hidden'});await p.getByText('Выбран город: Москва',{exact:true}).waitFor();assert.equal(new URL(p.url()).searchParams.toString(),q.toString());await ready(p);await p.close();
});
await check('city-error-retry-and-validation-guard',async()=>{
 const q=new URLSearchParams({cityId:city.providerPlaceId,start:'2026-12-10T18:00',end:'2026-12-10T09:00'});
 const {p,state,seen}=await open(q.toString(),{restoreError:true});const retry=p.getByRole('button',{name:'Повторить восстановление города',exact:true});await retry.waitFor();assert.equal(await p.getByRole('alert').count(),1);assert.equal(seen.length,0);
 await retry.focus();assert(await retry.evaluate(e=>e===document.activeElement));state.restoreError=false;await retry.press('Enter');await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала; конец должен быть позже начала'}).waitFor();assert.equal(await retry.count(),0);assert.equal(seen.length,0);assert.equal(new URL(p.url()).searchParams.toString(),q.toString());await p.close();
});
await check('invalid-params-and-submit-validation-no-search',async()=>{
 const {p,seen}=await open('offset=invalid');await form(p);await p.getByRole('alert').filter({hasText:'Проверьте фильтры: даты, шаг времени 15 минут и выбранные значения'}).waitFor();assert.equal(seen.length,0);await p.close();
 const t=await open();await form(t.p);await ready(t.p);const before=t.seen.length;await t.p.locator('[name=start]').fill('2026-12-10T18:00');await t.p.locator('[name=end]').fill('2026-12-10T09:00');await submit(t.p).click();await t.p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();assert.equal(t.seen.length,before);await t.p.close();
});
await check('results-pagination-refetch-error-empty-and-URL',async()=>{
 const {p,state,seen}=await open(params.toString());await form(p);await ready(p);const q=new URLSearchParams(new URL(p.url()).search);await p.getByRole('navigation',{name:'Страницы каталога'}).getByRole('button',{name:'Далее',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('offset')==='20');await ready(p);assert.equal(seen.at(-1).offset,20);q.set('offset','20');assert.equal(new URL(p.url()).searchParams.toString(),q.toString());await p.getByRole('navigation',{name:'Страницы каталога'}).getByRole('button',{name:'Назад',exact:true}).click();await p.waitForURL(u=>u.searchParams.get('offset')==='0');await ready(p);
 state.searchDelay=500;await submit(p).click();await p.getByRole('status',{name:'Поиск мастеров…',exact:true}).waitFor();await ready(p);await p.waitForURL(u=>!u.searchParams.has('offset'));const normalized=p.url(),n=seen.length;await submit(p).click();await p.getByRole('status',{name:'Поиск мастеров…',exact:true}).waitFor();await ready(p);assert.equal(p.url(),normalized);assert.equal(seen.length,n+1);
 state.searchDelay=0;state.searchError=true;await submit(p).click();await p.getByRole('button',{name:'Повторить поиск',exact:true}).waitFor();state.searchError=false;await p.getByRole('button',{name:'Повторить поиск',exact:true}).click();await ready(p);state.empty=true;await submit(p).click();await p.getByText('Мастера не найдены. Измените фильтры',{exact:true}).waitFor();assert.equal(await p.getByRole('heading',{name:'Найдено мастеров: 0',exact:true}).count(),1);assert.equal(seen.at(-1).interval.startMinute,540);await p.close();
});
await check('guest-auth-desktop-narrow-keyboard-intervals-notice-screenshot',async()=>{
 for(const authorized of [false,true]){
  const {p,seen}=await open(params.toString(),{authorized});await form(p);await ready(p);assert.equal(await p.locator('h1').count(),1);assert.equal(await p.getByRole('heading',{name:'Каталог мастеров',exact:true}).count(),1);
  const notice=p.getByText('Информационные часы не подтверждают присутствие в локации, аренду комнаты или свободное время для записи.',{exact:true});await notice.waitFor();assert.equal(await notice.getAttribute('role'),null);
  await p.getByText('Часовой пояс поиска: Asia/Novosibirsk',{exact:true}).waitFor();await p.getByText('Время результатов: Новосибирск — Asia/Novosibirsk',{exact:true}).waitFor();
  const region=p.getByRole('region',{name:'Результаты поиска'});assert.deepEqual(await region.locator('li').allTextContents(),['2026-12-10 09:00 — 2026-12-10 12:00','2026-12-10 14:00 — 2026-12-10 18:00']);assert.equal(seen.at(-1).locationId,id(1));assert.deepEqual(seen.at(-1).serviceIds,[id(4)]);
  await submit(p).focus();await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Сбросить фильтры',exact:true}).evaluate(e=>e===document.activeElement),true);
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===1440?1000:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);await notice.waitFor();}
  if(!authorized){await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'.cache/plan0063/K08d-practitioner-shell.png',fullPage:true});}await p.close();
 }
});
assert.equal(errors.length,0,JSON.stringify(errors));
for(const [p,h] of Object.entries(frozen))assert.equal(createHash('sha256').update(await fs.readFile(p)).digest('hex'),h,p);
} finally {
if(browser)await browser.close();if(web)await new Promise(r=>web.httpServer.close(r));
await fs.appendFile(report,'\n~~~json\n'+JSON.stringify({results,errors,controlled},null,2)+'\n~~~\n');
}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;
})();
~~~

K08c frozen hashes:

~~~json
{
  "apps/web/src/features/practitioner-search/ui/SearchFilters.tsx": "cd61ecd2e5887187ee13bb9992418b7f52a9ca8f9cc86fdd292f9b9910ce52e2",
  "apps/web/src/features/practitioner-search/ui/SearchFilters.module.css": "c1c434273469ad84074ec06bc68e3024d1c6d92dd42e16f4b3105e06cb1c0da6",
  "apps/web/src/features/practitioner-search/ui/CatalogFilters.tsx": "c1e8b72685781c95f01467984d15dfc0b16e213bf5d7f81170bd36badedcb54e",
  "apps/web/src/features/practitioner-search/ui/CatalogFilters.module.css": "25cdb34515a48b97c965038ccc5df5c9527680a3b10481fa305d42c6a81a8a32"
}
~~~

~~~json
{
  "results": [
    {
      "name": "metadata-delayed-status-and-form",
      "status": "PASS"
    },
    {
      "name": "metadata-error-retry-keyboard",
      "status": "PASS"
    },
    {
      "name": "metadata-stale-data-keeps-form",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 12000ms exceeded.\nCall log:\n  - waiting for getByRole('button', { name: 'Повторить загрузку фильтров', exact: true }) to be visible\n\n    at /workspace/[eval1]:62:152\n    at async check (/workspace/[eval1]:19:35)\n    at async verify (/workspace/[eval1]:60:1)"
    },
    {
      "name": "city-pending-blocks-submit-preserves-full-URL",
      "status": "PASS"
    },
    {
      "name": "city-error-retry-and-validation-guard",
      "status": "PASS"
    },
    {
      "name": "invalid-params-and-submit-validation-no-search",
      "status": "PASS"
    },
    {
      "name": "results-pagination-refetch-error-empty-and-URL",
      "status": "FAIL",
      "error": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n0 !== 20\n\n    at file:///workspace/[eval1]:80:329\n    at async check (file:///workspace/[eval1]:19:35)\n    at async verify (file:///workspace/[eval1]:79:1)"
    },
    {
      "name": "guest-auth-desktop-narrow-keyboard-intervals-notice-screenshot",
      "status": "PASS"
    }
  ],
  "errors": [],
  "controlled": [
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/catalogs/activities",
      "status": 500
    },
    {
      "path": "/api/v1/catalogs/services",
      "status": 500
    },
    {
      "path": "/api/v1/public/locations",
      "status": 500
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/public/geography/cities/resolve",
      "status": 503
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    }
  ]
}
~~~

## Browser attempt 2 — only previously failed harness groups

Exact entry: ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom, make -C prog sh stdin; node --input-type=module heredoc below.

~~~js
(async function verify() {
const fs=await import('node:fs/promises'),assert=(await import('node:assert/strict')).default,{createHash}=await import('node:crypto'),{resolve}=await import('node:path'),{createRequire}=await import('node:module'),{chromium}=await import('playwright'),C=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K08d-practitioner-shell.md';
await fs.appendFile(report,'\n## Browser attempt 2 — only previously failed harness groups\n\nExact entry: ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom, make -C prog sh stdin; node --input-type=module heredoc below.\n\n~~~js\n('+verify.toString()+')();\n~~~\n');
const prior=await fs.readFile(report,'utf8'),hashes=JSON.parse(prior.match(/~~~json\n([\s\S]*?)\n~~~/)[1]);
for(const [path,hash] of Object.entries(hashes)){let s;if(path==='useSearchState block'){const t=await fs.readFile('apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx','utf8');s=t.slice(t.indexOf('function useSearchState()'),t.indexOf('export function PractitionerSearch'));}else s=await fs.readFile(path);assert.equal(createHash('sha256').update(s).digest('hex'),hash,path);}
const frozen={};for(const name of ['SearchFilters.tsx','SearchFilters.module.css','CatalogFilters.tsx','CatalogFilters.module.css']){const p='apps/web/src/features/practitioner-search/ui/'+name;frozen[p]=createHash('sha256').update(await fs.readFile(p)).digest('hex');}
await fs.appendFile(report,'\nK08c frozen hashes:\n\n~~~json\n'+JSON.stringify(frozen,null,2)+'\n~~~\n');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const city={providerPlaceId:'k08d-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},locCity={...city,providerPlaceId:'k08d-nsk',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
const selection=C.CitySelection.parse({city,selectionToken:'k08d-fixture-token'});
const locations=C.LocationSearchResponse.parse({items:[{id:id(1),holdingId:id(2),name:'Пространство практики',description:null,city:locCity,address:'Улица Ленина, 1',contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(3),name:'Массажист'}]}),services=C.ServiceListResponse.parse({items:[{id:id(4),name:'Массаж лица',activityIds:[id(3)]}]});
const account=C.AccountResponse.parse({id:id(5),type:'practitioner',email:'k08d@example.test',status:'active'});
const items=[{practitioner:{id:id(6),resource:'practitioners',name:'Анна Мастер',description:'Информационные часы для поиска специалиста.',city,education:null,contacts,activities:activities.items,services:[],schedule:{weekly:[],exceptions:[]}},matchingIntervals:[{startAt:'2026-12-10T09:00:00+07:00',endAt:'2026-12-10T12:00:00+07:00'},{startAt:'2026-12-10T14:00:00+07:00',endAt:'2026-12-10T18:00:00+07:00'}]}];
C.PractitionerSearchResponse.parse({items,total:21,searchCity:locCity});
const errors=[],results=[],controlled=[];let browser,web;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const check=async(name,run)=>{if(!['metadata-stale-data-keeps-form','results-pagination-refetch-error-empty-and-URL'].includes(name))return;try{await run();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+': '+e.message);}};
const submit=p=>p.getByRole('button',{name:'Найти мастеров',exact:true}),ready=p=>p.getByRole('region',{name:'Результаты поиска'}).waitFor(),form=p=>submit(p).waitFor();
const params=new URLSearchParams({locationId:id(1),activityId:id(3),serviceIds:id(4),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'0'});
try {
const {preview}=await import(createRequire(resolve('apps/web/package.json')).resolve('vite'));
web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;browser=await chromium.launch();
async function open(query='',initial={}){
 const state={metaError:false,metaDelay:0,restoreError:false,restoreDelay:0,searchError:false,searchDelay:0,empty:false,authorized:false,...initial},seen=[],meta=[];
 const p=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url());});
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  if(url.origin!==base){errors.push('external '+url);return route.abort();}
  if(!path.startsWith('/api/'))return route.continue();
  const send=async(body,status=200)=>{if(status>=400)controlled.push({path,status});await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});};
  if(path==='/api/v1/auth/sessions/current'&&req.method()==='GET')return state.authorized?send(account):send({message:'Unauthorized'},401);
  if(['/api/v1/catalogs/activities','/api/v1/catalogs/services','/api/v1/public/locations'].includes(path)&&req.method()==='GET'){
   meta.push(path+url.search);if(state.metaDelay)await sleep(state.metaDelay);
   if(state.metaError)return send({message:'Controlled metadata failure'},500);
   return send(path.endsWith('activities')?activities:path.endsWith('services')?services:locations);
  }
  if(path==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){
   C.ResolveCityRequest.parse(Object.fromEntries(url.searchParams));if(state.restoreDelay)await sleep(state.restoreDelay);
   return state.restoreError?send({message:'Controlled resolve failure'},503):send(selection);
  }
  if(path==='/api/v1/public/practitioners/search'&&req.method()==='POST'){
   seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));if(state.searchDelay)await sleep(state.searchDelay);
   return state.searchError?send({message:'Controlled search failure'},503):send(C.PractitionerSearchResponse.parse({items:state.empty?[]:items,total:state.empty?0:21,searchCity:locCity}));
  }
  errors.push('unexpected '+req.method()+' '+path);return route.abort();
 });
 await p.goto(base+'/public/practitioners'+(query?'?'+query:''));return {p,state,seen,meta};
}
await check('metadata-delayed-status-and-form',async()=>{
 const {p}=await open('',{metaDelay:900});const status=p.getByRole('status',{name:'Загрузка фильтров…',exact:true});await status.waitFor();assert.equal(await status.getAttribute('aria-busy'),'true');assert.equal(await p.locator('form').count(),0);await form(p);assert.equal(await status.count(),0);await p.close();
});
await check('metadata-error-retry-keyboard',async()=>{
 const {p,state,meta}=await open('',{metaError:true});const button=p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true});await button.waitFor();assert.equal(await p.locator('form').count(),0);await p.getByRole('alert').filter({hasText:'Не удалось загрузить фильтры'}).waitFor();
 await p.locator('body').click({position:{x:1,y:1}});let found=false;for(let i=0;i<20;i++){await p.keyboard.press('Tab');if(await button.evaluate(e=>e===document.activeElement)){found=true;break;}}assert(found,'Retry reachable by Tab');assert.notEqual(await button.evaluate(e=>getComputedStyle(e).outlineStyle),'none');const previous=[...meta].sort();state.metaError=false;await p.keyboard.press('Enter');await form(p);assert.deepEqual(meta.slice(previous.length).sort(),previous);await p.close();
});
await check('metadata-stale-data-keeps-form',async()=>{
 const {p,state,meta}=await open();await form(p);await ready(p);const before=meta.length;state.metaError=true;
 await p.getByRole('link',{name:'Войти',exact:true}).click();await p.waitForURL(u=>u.pathname==='/login');await p.goBack();await p.waitForURL(u=>u.pathname==='/public/practitioners');await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor();assert(meta.length>before);assert.equal(await submit(p).isVisible(),true);state.metaError=false;await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).click();await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor({state:'hidden'});await form(p);await p.close();
});
await check('city-pending-blocks-submit-preserves-full-URL',async()=>{
 const q=new URLSearchParams(params);q.set('cityId',city.providerPlaceId);
 const {p,seen}=await open(q.toString(),{restoreDelay:1600});await form(p);await p.getByRole('status',{name:'Восстанавливаем выбранный город…',exact:true}).waitFor();assert.equal(await p.getByRole('alert').count(),0);
 await sleep(100);const count=seen.length;await submit(p).click();await sleep(100);assert.equal(seen.length,count);assert.equal(new URL(p.url()).searchParams.toString(),q.toString());
 await p.getByRole('status',{name:'Восстанавливаем выбранный город…',exact:true}).waitFor({state:'hidden'});await p.getByText('Выбран город: Москва',{exact:true}).waitFor();assert.equal(new URL(p.url()).searchParams.toString(),q.toString());await ready(p);await p.close();
});
await check('city-error-retry-and-validation-guard',async()=>{
 const q=new URLSearchParams({cityId:city.providerPlaceId,start:'2026-12-10T18:00',end:'2026-12-10T09:00'});
 const {p,state,seen}=await open(q.toString(),{restoreError:true});const retry=p.getByRole('button',{name:'Повторить восстановление города',exact:true});await retry.waitFor();assert.equal(await p.getByRole('alert').count(),1);assert.equal(seen.length,0);
 await retry.focus();assert(await retry.evaluate(e=>e===document.activeElement));state.restoreError=false;await retry.press('Enter');await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала; конец должен быть позже начала'}).waitFor();assert.equal(await retry.count(),0);assert.equal(seen.length,0);assert.equal(new URL(p.url()).searchParams.toString(),q.toString());await p.close();
});
await check('invalid-params-and-submit-validation-no-search',async()=>{
 const {p,seen}=await open('offset=invalid');await form(p);await p.getByRole('alert').filter({hasText:'Проверьте фильтры: даты, шаг времени 15 минут и выбранные значения'}).waitFor();assert.equal(seen.length,0);await p.close();
 const t=await open();await form(t.p);await ready(t.p);const before=t.seen.length;await t.p.locator('[name=start]').fill('2026-12-10T18:00');await t.p.locator('[name=end]').fill('2026-12-10T09:00');await submit(t.p).click();await t.p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();assert.equal(t.seen.length,before);await t.p.close();
});
await check('results-pagination-refetch-error-empty-and-URL',async()=>{
 const {p,state,seen}=await open(params.toString());await form(p);await ready(p);const q=new URLSearchParams(new URL(p.url()).search);const nextResponse=p.waitForResponse(r=>r.url().includes('/public/practitioners/search')&&r.request().postDataJSON().offset===20);await p.getByRole('navigation',{name:'Страницы каталога'}).getByRole('button',{name:'Далее',exact:true}).click();await nextResponse;await p.waitForURL(u=>u.searchParams.get('offset')==='20');await ready(p);assert.equal(seen.at(-1).offset,20);q.set('offset','20');assert.equal(new URL(p.url()).searchParams.toString(),q.toString());const backResponse=p.waitForResponse(r=>r.url().includes('/public/practitioners/search')&&r.request().postDataJSON().offset===0);await p.getByRole('navigation',{name:'Страницы каталога'}).getByRole('button',{name:'Назад',exact:true}).click();await backResponse;await p.waitForURL(u=>u.searchParams.get('offset')==='0');await ready(p);
 state.searchDelay=500;await submit(p).click();await p.getByRole('status',{name:'Поиск мастеров…',exact:true}).waitFor();await ready(p);await p.waitForURL(u=>!u.searchParams.has('offset'));const normalized=p.url(),n=seen.length;await submit(p).click();await p.getByRole('status',{name:'Поиск мастеров…',exact:true}).waitFor();await ready(p);assert.equal(p.url(),normalized);assert.equal(seen.length,n+1);
 state.searchDelay=0;state.searchError=true;await submit(p).click();await p.getByRole('button',{name:'Повторить поиск',exact:true}).waitFor();state.searchError=false;await p.getByRole('button',{name:'Повторить поиск',exact:true}).click();await ready(p);state.empty=true;await submit(p).click();await p.getByText('Мастера не найдены. Измените фильтры',{exact:true}).waitFor();assert.equal(await p.getByRole('heading',{name:'Найдено мастеров: 0',exact:true}).count(),1);assert.equal(seen.at(-1).interval.startMinute,540);await p.close();
});
await check('guest-auth-desktop-narrow-keyboard-intervals-notice-screenshot',async()=>{
 for(const authorized of [false,true]){
  const {p,seen}=await open(params.toString(),{authorized});await form(p);await ready(p);assert.equal(await p.locator('h1').count(),1);assert.equal(await p.getByRole('heading',{name:'Каталог мастеров',exact:true}).count(),1);
  const notice=p.getByText('Информационные часы не подтверждают присутствие в локации, аренду комнаты или свободное время для записи.',{exact:true});await notice.waitFor();assert.equal(await notice.getAttribute('role'),null);
  await p.getByText('Часовой пояс поиска: Asia/Novosibirsk',{exact:true}).waitFor();await p.getByText('Время результатов: Новосибирск — Asia/Novosibirsk',{exact:true}).waitFor();
  const region=p.getByRole('region',{name:'Результаты поиска'});assert.deepEqual(await region.locator('li').allTextContents(),['2026-12-10 09:00 — 2026-12-10 12:00','2026-12-10 14:00 — 2026-12-10 18:00']);assert.equal(seen.at(-1).locationId,id(1));assert.deepEqual(seen.at(-1).serviceIds,[id(4)]);
  await submit(p).focus();await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Сбросить фильтры',exact:true}).evaluate(e=>e===document.activeElement),true);
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===1440?1000:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);await notice.waitFor();}
  if(!authorized){await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'.cache/plan0063/K08d-practitioner-shell.png',fullPage:true});}await p.close();
 }
});
assert.equal(errors.length,0,JSON.stringify(errors));
for(const [p,h] of Object.entries(frozen))assert.equal(createHash('sha256').update(await fs.readFile(p)).digest('hex'),h,p);
} finally {
if(browser)await browser.close();if(web)await new Promise(r=>web.httpServer.close(r));
await fs.appendFile(report,'\n~~~json\n'+JSON.stringify({results,errors,controlled},null,2)+'\n~~~\n');
}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;
})();
~~~

K08c frozen hashes:

~~~json
{
  "apps/web/src/features/practitioner-search/ui/SearchFilters.tsx": "cd61ecd2e5887187ee13bb9992418b7f52a9ca8f9cc86fdd292f9b9910ce52e2",
  "apps/web/src/features/practitioner-search/ui/SearchFilters.module.css": "c1c434273469ad84074ec06bc68e3024d1c6d92dd42e16f4b3105e06cb1c0da6",
  "apps/web/src/features/practitioner-search/ui/CatalogFilters.tsx": "c1e8b72685781c95f01467984d15dfc0b16e213bf5d7f81170bd36badedcb54e",
  "apps/web/src/features/practitioner-search/ui/CatalogFilters.module.css": "25cdb34515a48b97c965038ccc5df5c9527680a3b10481fa305d42c6a81a8a32"
}
~~~

~~~json
{
  "results": [
    {
      "name": "metadata-stale-data-keeps-form",
      "status": "PASS"
    },
    {
      "name": "results-pagination-refetch-error-empty-and-URL",
      "status": "FAIL",
      "error": "locator.waitFor: Timeout 12000ms exceeded.\nCall log:\n  - waiting for getByRole('status', { name: 'Поиск мастеров…', exact: true }) to be visible\n\n    at /workspace/[eval1]:81:112\n    at async check (/workspace/[eval1]:19:145)\n    at async verify (/workspace/[eval1]:79:1)"
    }
  ],
  "errors": [],
  "controlled": [
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/catalogs/activities",
      "status": 500
    },
    {
      "path": "/api/v1/catalogs/services",
      "status": 500
    },
    {
      "path": "/api/v1/public/locations",
      "status": 500
    },
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    }
  ]
}
~~~

## Browser attempt 3 — remaining integration harness only

Exact entry: ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom, make -C prog sh stdin; node --input-type=module heredoc below.

~~~js
(async function verify() {
const fs=await import('node:fs/promises'),assert=(await import('node:assert/strict')).default,{createHash}=await import('node:crypto'),{resolve}=await import('node:path'),{createRequire}=await import('node:module'),{chromium}=await import('playwright'),C=await import('./packages/contracts/dist/index.js');
const report='memory/verification/0063-K08d-practitioner-shell.md';
await fs.appendFile(report,'\n## Browser attempt 3 — remaining integration harness only\n\nExact entry: ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom, make -C prog sh stdin; node --input-type=module heredoc below.\n\n~~~js\n('+verify.toString()+')();\n~~~\n');
const prior=await fs.readFile(report,'utf8'),hashes=JSON.parse(prior.match(/~~~json\n([\s\S]*?)\n~~~/)[1]);
for(const [path,hash] of Object.entries(hashes)){let s;if(path==='useSearchState block'){const t=await fs.readFile('apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx','utf8');s=t.slice(t.indexOf('function useSearchState()'),t.indexOf('export function PractitionerSearch'));}else s=await fs.readFile(path);assert.equal(createHash('sha256').update(s).digest('hex'),hash,path);}
const frozen={};for(const name of ['SearchFilters.tsx','SearchFilters.module.css','CatalogFilters.tsx','CatalogFilters.module.css']){const p='apps/web/src/features/practitioner-search/ui/'+name;frozen[p]=createHash('sha256').update(await fs.readFile(p)).digest('hex');}
await fs.appendFile(report,'\nK08c frozen hashes:\n\n~~~json\n'+JSON.stringify(frozen,null,2)+'\n~~~\n');
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const city={providerPlaceId:'k08d-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},locCity={...city,providerPlaceId:'k08d-nsk',name:'Новосибирск',region:'Новосибирская область',timezone:'Asia/Novosibirsk'};
const selection=C.CitySelection.parse({city,selectionToken:'k08d-fixture-token'});
const locations=C.LocationSearchResponse.parse({items:[{id:id(1),holdingId:id(2),name:'Пространство практики',description:null,city:locCity,address:'Улица Ленина, 1',contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(3),name:'Массажист'}]}),services=C.ServiceListResponse.parse({items:[{id:id(4),name:'Массаж лица',activityIds:[id(3)]}]});
const account=C.AccountResponse.parse({id:id(5),type:'practitioner',email:'k08d@example.test',status:'active'});
const items=[{practitioner:{id:id(6),resource:'practitioners',name:'Анна Мастер',description:'Информационные часы для поиска специалиста.',city,education:null,contacts,activities:activities.items,services:[],schedule:{weekly:[],exceptions:[]}},matchingIntervals:[{startAt:'2026-12-10T09:00:00+07:00',endAt:'2026-12-10T12:00:00+07:00'},{startAt:'2026-12-10T14:00:00+07:00',endAt:'2026-12-10T18:00:00+07:00'}]}];
C.PractitionerSearchResponse.parse({items,total:21,searchCity:locCity});
const errors=[],results=[],controlled=[];let browser,web;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const check=async(name,run)=>{if(!['results-pagination-refetch-error-empty-and-URL'].includes(name))return;try{await run();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',error:String(e.stack)});console.log('FAIL '+name+': '+e.message);}};
const submit=p=>p.getByRole('button',{name:'Найти мастеров',exact:true}),ready=p=>p.getByRole('region',{name:'Результаты поиска'}).waitFor(),form=p=>submit(p).waitFor();
const params=new URLSearchParams({locationId:id(1),activityId:id(3),serviceIds:id(4),start:'2026-12-10T09:00',end:'2026-12-10T18:00',offset:'0'});
try {
const {preview}=await import(createRequire(resolve('apps/web/package.json')).resolve('vite'));
web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const base='http://127.0.0.1:'+web.httpServer.address().port;browser=await chromium.launch();
async function open(query='',initial={}){
 const state={metaError:false,metaDelay:0,restoreError:false,restoreDelay:0,searchError:false,searchDelay:0,empty:false,authorized:false,...initial},seen=[],meta=[];
 const p=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:'America/Los_Angeles'});p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push('resource '+r.status()+' '+r.url());});
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),path=url.pathname;
  if(url.origin!==base){errors.push('external '+url);return route.abort();}
  if(!path.startsWith('/api/'))return route.continue();
  const send=async(body,status=200)=>{if(status>=400)controlled.push({path,status});await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});};
  if(path==='/api/v1/auth/sessions/current'&&req.method()==='GET')return state.authorized?send(account):send({message:'Unauthorized'},401);
  if(['/api/v1/catalogs/activities','/api/v1/catalogs/services','/api/v1/public/locations'].includes(path)&&req.method()==='GET'){
   meta.push(path+url.search);if(state.metaDelay)await sleep(state.metaDelay);
   if(state.metaError)return send({message:'Controlled metadata failure'},500);
   return send(path.endsWith('activities')?activities:path.endsWith('services')?services:locations);
  }
  if(path==='/api/v1/public/geography/cities/resolve'&&req.method()==='GET'){
   C.ResolveCityRequest.parse(Object.fromEntries(url.searchParams));if(state.restoreDelay)await sleep(state.restoreDelay);
   return state.restoreError?send({message:'Controlled resolve failure'},503):send(selection);
  }
  if(path==='/api/v1/public/practitioners/search'&&req.method()==='POST'){
   seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));if(state.searchDelay)await sleep(state.searchDelay);
   return state.searchError?send({message:'Controlled search failure'},503):send(C.PractitionerSearchResponse.parse({items:state.empty?[]:items,total:state.empty?0:21,searchCity:locCity}));
  }
  errors.push('unexpected '+req.method()+' '+path);return route.abort();
 });
 await p.goto(base+'/public/practitioners'+(query?'?'+query:''));return {p,state,seen,meta};
}
await check('metadata-delayed-status-and-form',async()=>{
 const {p}=await open('',{metaDelay:900});const status=p.getByRole('status',{name:'Загрузка фильтров…',exact:true});await status.waitFor();assert.equal(await status.getAttribute('aria-busy'),'true');assert.equal(await p.locator('form').count(),0);await form(p);assert.equal(await status.count(),0);await p.close();
});
await check('metadata-error-retry-keyboard',async()=>{
 const {p,state,meta}=await open('',{metaError:true});const button=p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true});await button.waitFor();assert.equal(await p.locator('form').count(),0);await p.getByRole('alert').filter({hasText:'Не удалось загрузить фильтры'}).waitFor();
 await p.locator('body').click({position:{x:1,y:1}});let found=false;for(let i=0;i<20;i++){await p.keyboard.press('Tab');if(await button.evaluate(e=>e===document.activeElement)){found=true;break;}}assert(found,'Retry reachable by Tab');assert.notEqual(await button.evaluate(e=>getComputedStyle(e).outlineStyle),'none');const previous=[...meta].sort();state.metaError=false;await p.keyboard.press('Enter');await form(p);assert.deepEqual(meta.slice(previous.length).sort(),previous);await p.close();
});
await check('metadata-stale-data-keeps-form',async()=>{
 const {p,state,meta}=await open();await form(p);await ready(p);const before=meta.length;state.metaError=true;
 await p.getByRole('link',{name:'Войти',exact:true}).click();await p.waitForURL(u=>u.pathname==='/login');await p.goBack();await p.waitForURL(u=>u.pathname==='/public/practitioners');await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor();assert(meta.length>before);assert.equal(await submit(p).isVisible(),true);state.metaError=false;await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).click();await p.getByRole('button',{name:'Повторить загрузку фильтров',exact:true}).waitFor({state:'hidden'});await form(p);await p.close();
});
await check('city-pending-blocks-submit-preserves-full-URL',async()=>{
 const q=new URLSearchParams(params);q.set('cityId',city.providerPlaceId);
 const {p,seen}=await open(q.toString(),{restoreDelay:1600});await form(p);await p.getByRole('status',{name:'Восстанавливаем выбранный город…',exact:true}).waitFor();assert.equal(await p.getByRole('alert').count(),0);
 await sleep(100);const count=seen.length;await submit(p).click();await sleep(100);assert.equal(seen.length,count);assert.equal(new URL(p.url()).searchParams.toString(),q.toString());
 await p.getByRole('status',{name:'Восстанавливаем выбранный город…',exact:true}).waitFor({state:'hidden'});await p.getByText('Выбран город: Москва',{exact:true}).waitFor();assert.equal(new URL(p.url()).searchParams.toString(),q.toString());await ready(p);await p.close();
});
await check('city-error-retry-and-validation-guard',async()=>{
 const q=new URLSearchParams({cityId:city.providerPlaceId,start:'2026-12-10T18:00',end:'2026-12-10T09:00'});
 const {p,state,seen}=await open(q.toString(),{restoreError:true});const retry=p.getByRole('button',{name:'Повторить восстановление города',exact:true});await retry.waitFor();assert.equal(await p.getByRole('alert').count(),1);assert.equal(seen.length,0);
 await retry.focus();assert(await retry.evaluate(e=>e===document.activeElement));state.restoreError=false;await retry.press('Enter');await p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала; конец должен быть позже начала'}).waitFor();assert.equal(await retry.count(),0);assert.equal(seen.length,0);assert.equal(new URL(p.url()).searchParams.toString(),q.toString());await p.close();
});
await check('invalid-params-and-submit-validation-no-search',async()=>{
 const {p,seen}=await open('offset=invalid');await form(p);await p.getByRole('alert').filter({hasText:'Проверьте фильтры: даты, шаг времени 15 минут и выбранные значения'}).waitFor();assert.equal(seen.length,0);await p.close();
 const t=await open();await form(t.p);await ready(t.p);const before=t.seen.length;await t.p.locator('[name=start]').fill('2026-12-10T18:00');await t.p.locator('[name=end]').fill('2026-12-10T09:00');await submit(t.p).click();await t.p.getByRole('alert').filter({hasText:'Укажите начало и конец интервала'}).waitFor();assert.equal(t.seen.length,before);await t.p.close();
});
await check('results-pagination-refetch-error-empty-and-URL',async()=>{
 const {p,state,seen}=await open(params.toString());await form(p);await ready(p);const q=new URLSearchParams(new URL(p.url()).search);const nextResponse=p.waitForResponse(r=>r.url().includes('/public/practitioners/search')&&r.request().postDataJSON().offset===20);await p.getByRole('navigation',{name:'Страницы каталога'}).getByRole('button',{name:'Далее',exact:true}).click();await nextResponse;await p.waitForURL(u=>u.searchParams.get('offset')==='20');await ready(p);assert.equal(seen.at(-1).offset,20);q.set('offset','20');assert.equal(new URL(p.url()).searchParams.toString(),q.toString());const backResponse=p.waitForResponse(r=>r.url().includes('/public/practitioners/search')&&r.request().postDataJSON().offset===0);await p.getByRole('navigation',{name:'Страницы каталога'}).getByRole('button',{name:'Назад',exact:true}).click();await backResponse;await p.waitForURL(u=>u.searchParams.get('offset')==='0');await ready(p);
 await submit(p).click();await p.waitForURL(u=>!u.searchParams.has('offset'));await ready(p);state.searchDelay=900;const normalized=p.url(),n=seen.length;await submit(p).click();await p.getByRole('status',{name:'Поиск мастеров…',exact:true}).waitFor();await ready(p);assert.equal(p.url(),normalized);assert.equal(seen.length,n+1);
 state.searchDelay=0;state.searchError=true;await submit(p).click();await p.getByRole('button',{name:'Повторить поиск',exact:true}).waitFor();state.searchError=false;await p.getByRole('button',{name:'Повторить поиск',exact:true}).click();await ready(p);state.empty=true;await submit(p).click();await p.getByText('Мастера не найдены. Измените фильтры',{exact:true}).waitFor();assert.equal(await p.getByRole('heading',{name:'Найдено мастеров: 0',exact:true}).count(),1);assert.equal(seen.at(-1).interval.startMinute,540);await p.close();
});
await check('guest-auth-desktop-narrow-keyboard-intervals-notice-screenshot',async()=>{
 for(const authorized of [false,true]){
  const {p,seen}=await open(params.toString(),{authorized});await form(p);await ready(p);assert.equal(await p.locator('h1').count(),1);assert.equal(await p.getByRole('heading',{name:'Каталог мастеров',exact:true}).count(),1);
  const notice=p.getByText('Информационные часы не подтверждают присутствие в локации, аренду комнаты или свободное время для записи.',{exact:true});await notice.waitFor();assert.equal(await notice.getAttribute('role'),null);
  await p.getByText('Часовой пояс поиска: Asia/Novosibirsk',{exact:true}).waitFor();await p.getByText('Время результатов: Новосибирск — Asia/Novosibirsk',{exact:true}).waitFor();
  const region=p.getByRole('region',{name:'Результаты поиска'});assert.deepEqual(await region.locator('li').allTextContents(),['2026-12-10 09:00 — 2026-12-10 12:00','2026-12-10 14:00 — 2026-12-10 18:00']);assert.equal(seen.at(-1).locationId,id(1));assert.deepEqual(seen.at(-1).serviceIds,[id(4)]);
  await submit(p).focus();await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Сбросить фильтры',exact:true}).evaluate(e=>e===document.activeElement),true);
  for(const width of [1440,390]){await p.setViewportSize({width,height:width===1440?1000:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);await notice.waitFor();}
  if(!authorized){await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'.cache/plan0063/K08d-practitioner-shell.png',fullPage:true});}await p.close();
 }
});
assert.equal(errors.length,0,JSON.stringify(errors));
for(const [p,h] of Object.entries(frozen))assert.equal(createHash('sha256').update(await fs.readFile(p)).digest('hex'),h,p);
} finally {
if(browser)await browser.close();if(web)await new Promise(r=>web.httpServer.close(r));
await fs.appendFile(report,'\n~~~json\n'+JSON.stringify({results,errors,controlled},null,2)+'\n~~~\n');
}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;
})();
~~~

K08c frozen hashes:

~~~json
{
  "apps/web/src/features/practitioner-search/ui/SearchFilters.tsx": "cd61ecd2e5887187ee13bb9992418b7f52a9ca8f9cc86fdd292f9b9910ce52e2",
  "apps/web/src/features/practitioner-search/ui/SearchFilters.module.css": "c1c434273469ad84074ec06bc68e3024d1c6d92dd42e16f4b3105e06cb1c0da6",
  "apps/web/src/features/practitioner-search/ui/CatalogFilters.tsx": "c1e8b72685781c95f01467984d15dfc0b16e213bf5d7f81170bd36badedcb54e",
  "apps/web/src/features/practitioner-search/ui/CatalogFilters.module.css": "25cdb34515a48b97c965038ccc5df5c9527680a3b10481fa305d42c6a81a8a32"
}
~~~

~~~json
{
  "results": [
    {
      "name": "results-pagination-refetch-error-empty-and-URL",
      "status": "PASS"
    }
  ],
  "errors": [],
  "controlled": [
    {
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "path": "/api/v1/public/practitioners/search",
      "status": 503
    }
  ]
}
~~~

## Final acceptance

- Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. All project activity direct SSH, shell=/bin/sh login=false. Node/browser executed only in existing make -C prog sh tools container. No VM artifacts, live API/DB writes, external publication, dependencies, commits or extra fixtures.
- Exactly four scoped files: PractitionerSearch.tsx, PractitionerSearch.module.css, this report, .cache/plan0063/K08d-practitioner-shell.png. Existing K08b CSS changes and all K08a–c source preserved.
- Source review: useSearchState block SHA256 unchanged; handlers/query/URL semantics/results props unchanged. No runtime @taskstree/voice-ui-kit import in shell; shared CityRestoreStatus and consumers untouched. Metadata data/error independent branches retained. Notice remains ordinary paragraph, never persistent alert/status. No broad container paragraph override; new tokens/classes only target shell elements.
- Formatting through direct SSH make -C prog sh stdin: pnpm exec prettier --write apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css → PASS.
- Coordinator B05 gate: make -C prog check attempt2 PASS; web build and Storybook build PASS. Source manifest .cache/plan0063/B05-source-sha256.json, 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. K08d required no source correction after its SOURCE_READY; unrelated B05 attempt1 history belongs to coordinator.
- Browser aggregate 8/8 groups PASS. Attempt1 passed6 and failed2 harness assumptions; attempt2 reran only failed groups, stale metadata passed and integration failed an incorrect loading expectation; attempt3 reran only integration and passed. No product source changes between attempts.
- Failure explanations preserved: refetchOnWindowFocus is false globally, so visibilitychange was unsuitable to generate metadata stale error; real SPA login/back remount generated it. URL update alone precedes asynchronous pagination response, so assertions now wait for matching response. Removing offset=0 normalizes URL but keeps the parsed query key, so a new loading state is not required; the next identical form submission correctly refetches.
- Controlled HTTP401 guest session, HTTP500 metadata and HTTP503 restore/search responses are expected and enumerated separately in each run. Unexpected API/external requests0, JS errors0, unexpected non-API resource errors0. All successful fixtures validated with existing response contracts and search requests parsed before recording. Browser and preview closed in finally.
- Metadata delayed status/aria-busy, retry keyboard and stale-data coexistence PASS. City pending submission block, full URL preservation, failure/retry and validation suppression PASS. Invalid parsed input and invalid form interval do not issue search requests.
- Public guest and existing authenticated practitioner fixture PASS. Results loading/refetch/error/retry/empty/pagination integration PASS. Pagination changes offset only; interval/service/location request values remain unchanged. Two matching intervals remain separate and use returned Novosibirsk timezone under America/Los_Angeles device timezone.
- Desktop1440x1000 and narrow390x844 have no horizontal overflow; keyboard Tab reaches retry and search controls with focus. Desktop PNG visually inspected: heading/notice/form/results readable and separated, information hours warning present, focus indicator visible. PNG is full-page capture from 1440x1000 viewport.
- Initial preserved source hashes and frozen K08c form hashes PASS. Report contains exact executed inline scripts including failed harness attempts. Scoped diff whitespace and final newline checks below complete acceptance.

## Limitations

Mocked browser verification confirms frontend rendering and unchanged request/URL orchestration, not live Geoapify/backend AND filters or server A30–A32 acceptance. Native OS focus is not claimed. Narrow width has automated visibility/overflow checks; only desktop PNG is retained. Home/K07/K19 remain mandatory separate work, not optional improvement. No new UI tests created.

Final checks: scoped git -C prog diff --check PASS; Make/Docker inline Node source hashes, newline/trailing whitespace and PNG signature PASS. PNG SHA256: 73c330b22410c226df113bf8efcc76cb28f022e54fad4b33d9c7a109d3e40803.
