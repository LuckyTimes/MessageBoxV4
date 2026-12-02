# K08c — Practitioner filters

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.

## Authorized read-only B04 stale-id baseline

Source/dist unchanged; prerequisites K07c/K08b accepted by coordinator. K08d owns PractitionerSearch.module.css entirely.

Exact command: direct SSH project cwd; make -C prog sh stdin; node --input-type=module stdin.

~~~js
(async function baseline() {
const fs=await import("node:fs/promises");
const {createRequire}=await import("node:module");
const {resolve}=await import("node:path");
const requireWeb=createRequire(resolve("apps/web/package.json"));
const {preview}=await import(requireWeb.resolve("vite"));
const {chromium}=await import("playwright");
const C=await import("./packages/contracts/dist/index.js");
const id=n=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0");
const activities=C.ActivityListResponse.parse({items:[{id:id(1),name:"Массажист"}]});
const services=C.ServiceListResponse.parse({items:[{id:id(2),name:"Массаж лица",activityIds:[]}]});
const locations=C.LocationSearchResponse.parse({items:[],total:0});
const response=C.PractitionerSearchResponse.parse({items:[],total:0,searchCity:null});
const requests=[],errors=[]; let browser,server; const observations=[];
const report="memory/verification/0063-K08c-practitioner-filters.md";
await fs.writeFile(report,"# K08c — Practitioner filters\n\nHost: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.\n\n## Authorized read-only B04 stale-id baseline\n\nSource/dist unchanged; prerequisites K07c/K08b accepted by coordinator. K08d owns PractitionerSearch.module.css entirely.\n\nExact command: direct SSH project cwd; make -C prog sh stdin; node --input-type=module stdin.\n\n~~~js\n("+baseline.toString()+")();\n~~~\n");
try {
server=await preview({root:resolve("apps/web"),configFile:false,preview:{host:"127.0.0.1",port:0,proxy:{}}});
browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const page=await browser.newPage();
page.on("pageerror",e=>errors.push(e.message));
await page.route("**/*",async route=>{
 const req=route.request(),u=new URL(req.url());if(!u.pathname.startsWith("/api/"))return route.continue();
 let body,status=200;
 if(u.pathname==="/api/v1/auth/sessions/current"){body={message:"Unauthorized"};status=401;}
 else if(u.pathname==="/api/v1/catalogs/activities")body=activities;
 else if(u.pathname==="/api/v1/catalogs/services")body=services;
 else if(u.pathname==="/api/v1/public/locations")body=locations;
 else if(u.pathname==="/api/v1/public/practitioners/search"){requests.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));body=response;}
 else {errors.push("Unexpected API "+u.pathname);return route.abort();}
 await route.fulfill({status,contentType:"application/json",body:JSON.stringify(body)});
});
await page.goto(server.resolvedUrls.local[0]+"public/practitioners?activityId="+id(90)+"&serviceIds="+id(2)+"&serviceIds="+id(91));
await page.getByRole("button",{name:"Найти мастеров",exact:true}).waitFor();
await page.locator("summary").filter({hasText:"Деятельность и услуги"}).click();
observations.push({stage:"before submit",url:page.url(),form:await page.locator("form").evaluate(f=>Array.from(new FormData(f))),activity:await page.locator("[name=activityId]").evaluate(e=>({tag:e.tagName,value:e.value,text:e.textContent})),checked:await page.locator("[name=serviceIds]").evaluateAll(es=>es.map(e=>({value:e.value,checked:e.checked})))});
await page.getByRole("button",{name:"Найти мастеров",exact:true}).click();
await page.waitForURL(u=>!u.searchParams.getAll("serviceIds").includes(id(91)));
observations.push({stage:"after submit",url:page.url(),form:await page.locator("form").evaluate(f=>Array.from(new FormData(f)))});
if(errors.length)throw new Error(JSON.stringify(errors));
await fs.appendFile(report,"\nObserved baseline (PASS):\n\n~~~json\n"+JSON.stringify({observations,requests,errors},null,2)+"\n~~~\n");
console.log(JSON.stringify({observations,requests,errors},null,2));
} catch(e){await fs.appendFile(report,"\nBaseline failure: "+e.stack+"\n");throw e;}
finally {await browser?.close();await server?.httpServer.close();}
})();
~~~

Observed baseline (PASS):

~~~json
{
  "observations": [
    {
      "stage": "before submit",
      "url": "http://127.0.0.1:42891/public/practitioners?activityId=11111111-1111-4111-8111-000000000090&serviceIds=11111111-1111-4111-8111-000000000002&serviceIds=11111111-1111-4111-8111-000000000091",
      "form": [
        [
          "locationId",
          ""
        ],
        [
          "start",
          ""
        ],
        [
          "end",
          ""
        ],
        [
          "activityId",
          ""
        ],
        [
          "serviceIds",
          "11111111-1111-4111-8111-000000000002"
        ]
      ],
      "activity": {
        "tag": "SELECT",
        "value": "",
        "text": "Любая деятельностьМассажист"
      },
      "checked": [
        {
          "value": "11111111-1111-4111-8111-000000000002",
          "checked": true
        }
      ]
    },
    {
      "stage": "after submit",
      "url": "http://127.0.0.1:42891/public/practitioners?serviceIds=11111111-1111-4111-8111-000000000002",
      "form": [
        [
          "locationId",
          ""
        ],
        [
          "start",
          ""
        ],
        [
          "end",
          ""
        ],
        [
          "activityId",
          ""
        ],
        [
          "serviceIds",
          "11111111-1111-4111-8111-000000000002"
        ]
      ]
    }
  ],
  "requests": [
    {
      "activityId": "11111111-1111-4111-8111-000000000090",
      "serviceIds": [
        "11111111-1111-4111-8111-000000000002",
        "11111111-1111-4111-8111-000000000091"
      ],
      "offset": 0,
      "limit": 20
    },
    {
      "serviceIds": [
        "11111111-1111-4111-8111-000000000002"
      ],
      "offset": 0,
      "limit": 20
    }
  ],
  "errors": []
}
~~~

## Source baseline

Existing dirty K08b/K08a source preserved. CatalogFilters files absent before this task. PractitionerSearch.module.css owned by K08d and excluded.

Immutable SHA256:
~~~json
{
  "apps/web/src/features/practitioner-search/model/use-practitioner-search.ts": "07b60893f24e9a71508f6803f37ee8639953a28fa800199c6ce36f418ed9d9e1",
  "apps/web/src/features/practitioner-search/model/search-params.ts": "04d0b97c2383fbd9924ca719e4036fd0bf040b6504800bd5043ef0238054c026",
  "apps/web/src/features/practitioner-search/model/use-public-city-search.ts": "caac92cb9bf80271590f6289e993df41825ce55141ceb2d0f988c6b151bc9244",
  "apps/web/src/features/practitioner-search/api/search.ts": "4bd5a33d9a05f818eec4c4a4012ca783ad219795a3991ff91531a610adcdc02a",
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
  "apps/web/src/shared/ui/FilterDialog.module.css": "5ddddddcc7b139813277209be37218a60114e963b4a1ea733e84b2d5945d6d1a",
  "apps/web/src/shared/ui/FilterDialog.tsx": "1c83c6fe6e9345b4becbf8974cd22fb560f13c8266a3db53742b48a2ed0db330",
  "apps/web/src/shared/ui/SearchBar.tsx": "3c6562dac8a8250fa064902e8fea50b1de9be4a29718b0d1356e11d747693a81",
  "apps/web/src/shared/ui/SearchBar.module.css": "ae8e1e27eb9b095d9bc7aa72d87a8dad5c9a0dae2ed2178222bb455a5a6df80f",
  "apps/web/src/shared/ui/SearchBar.stories.js": "4f133160ea1ee3de51944554ad6dc5d934b5c3df1c81faed5b6ba34bdb13049b",
  "apps/web/src/features/practitioner-search/ui/PublicCityPicker.module.css": "e7211cd9f1c6d518d2bfd3c9b82b8dd8a4454389508a841ff9d769b0155012e5",
  "apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx": "b0d35b9455e85ad4a85aca6d60c1902630b415b57ab227b5ddabad43771e8b16",
  "apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx": "e120a04acded0c1bc75625616619ab90799ade6fc87cd04f13a316bd468d9c62",
  "apps/web/src/features/practitioner-search/ui/SearchTimeFields.module.css": "f7985330997a7953c99f66e76c7bc117edbe4f69d371cdeb3667aa57e045a51b",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css": "44b5961ceeb8e3ab80f7772cb7e8cc4ce4fa1f8e0f3be25f0ba0e49898885c91",
  "apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx": "525cca71f395f64af83d545746cc31f9576a3df12ee255aa36b4aabbd74e4d69"
}
~~~

## Source ready — B05

Six source files changed: SearchFilters.tsx/.module.css, new CatalogFilters.tsx/.module.css, PractitionerSearch.stories.js, shared FilterDialog.stories.js. Existing six feature story exports and three shared dialog story exports preserved. New feature FilterDraft renders production SearchFilters and records FormData; Specialists composes shared controls only. No shared runtime/index changes. K08d owns PractitionerSearch.module.css.

Controlled draft/snapshot preserves cancel, reset only clears activity/services; post-close effect submits the outer form once. Existing parseSearch/formParams validate apply and show accessible dialog error. Metadata-stale activity renders/submits the empty activity value; stale services have no checkbox, matching measured baseline. Draft selection never changes URL before apply/main submit.

Scoped formatting PASS through direct SSH/project cwd, make -C prog sh stdin:
~~~
pnpm exec prettier --write apps/web/src/features/practitioner-search/ui/SearchFilters.tsx apps/web/src/features/practitioner-search/ui/SearchFilters.module.css apps/web/src/features/practitioner-search/ui/CatalogFilters.tsx apps/web/src/features/practitioner-search/ui/CatalogFilters.module.css apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js apps/web/src/shared/ui/FilterDialog.stories.js
~~~

SOURCE_READY sent; source frozen pending coordinator common check/build and browser GO. No new test/probe/fixture files, API/DB writes, dependencies/config or Git commit/push.

## Browser acceptance attempt 1

Common B05 check1 TypeScript PASS/lint failed two void callbacks; braces correction then coordinator check2/web/Storybook PASS. Source manifest 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. All API mocked; schemas parsed before navigation; expected guest401/controlled503 excluded from resource errors.

Exact command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.

~~~js
(async function verify() {
const fs=await import("node:fs/promises"),assert=(await import("node:assert/strict")).default;
const {resolve,extname}=await import("node:path"),{createRequire}=await import("node:module"),{createServer}=await import("node:http");
const {chromium}=await import("playwright"),C=await import("./packages/contracts/dist/index.js");
const {preview}=await import(createRequire(resolve("apps/web/package.json")).resolve("vite"));
const report="memory/verification/0063-K08c-practitioner-filters.md",passed=[],failed=[],errors=[];
await fs.appendFile(report,"\n## Browser acceptance attempt 1\n\nCommon B05 check1 TypeScript PASS/lint failed two void callbacks; braces correction then coordinator check2/web/Storybook PASS. Source manifest 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. All API mocked; schemas parsed before navigation; expected guest401/controlled503 excluded from resource errors.\n\nExact command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.\n\n~~~js\n("+verify.toString()+")();\n~~~\n");
const id=n=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0");
const city={providerPlaceId:"k08c-city",name:"Москва",region:"Москва",countryCode:"ru",timezone:"Europe/Moscow"};
const selection=C.CitySelection.parse({city,selectionToken:"k08c-read-only-token"});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const locations=C.LocationSearchResponse.parse({items:[{id:id(10),holdingId:id(11),name:"Локация",description:null,city,address:"Улица Мира 1",contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(1),name:"Массажист"},{id:id(3),name:"Косметолог"}]});
const services=C.ServiceListResponse.parse({items:[{id:id(2),name:"Массаж лица",activityIds:[id(1)]},{id:id(4),name:"Массаж тела",activityIds:[id(1)]}]});
const response=C.PractitionerSearchResponse.parse({items:[],total:0,searchCity:null});
const emptyA=C.ActivityListResponse.parse({items:[]}),emptyS=C.ServiceListResponse.parse({items:[]});
let browser,web,storyServer;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function record(name,fn){try{await fn();passed.push(name);console.log("PASS "+name);}catch(e){failed.push(name+": "+e.stack);console.log("FAIL "+name+": "+e.message);}}
try {
 web=await preview({root:resolve("apps/web"),configFile:false,preview:{host:"127.0.0.1",port:0,proxy:{}}});
 const base=web.resolvedUrls.local[0];browser=await chromium.launch();
 async function makePage(query="",role="guest",mode="normal"){
  const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:"America/Los_Angeles"});page.setDefaultTimeout(8000);
  const seen=[],state={mode,metadata:0};const account=role==="guest"?null:C.AccountResponse.parse({id:id(20),type:role,email:"fixture@example.test",status:"active"});
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith("/api/"))errors.push("resource "+r.url());});
  await page.route("**/*",async route=>{
   const req=route.request(),u=new URL(req.url());if(u.origin!==new URL(base).origin){errors.push("external "+u);return route.abort();}
   if(!u.pathname.startsWith("/api/"))return route.continue();
   let body,status=200;
   if(u.pathname==="/api/v1/auth/sessions/current"){body=account??{message:"Unauthorized"};status=account?200:401;}
   else if(["/api/v1/catalogs/activities","/api/v1/catalogs/services","/api/v1/public/locations"].includes(u.pathname)){
    state.metadata++;
    if(state.mode==="slow")await sleep(700);
    body=u.pathname.endsWith("activities")?(state.mode==="empty"?emptyA:activities):u.pathname.endsWith("services")?(state.mode==="empty"?emptyS:services):locations;
    if(state.mode==="error"){body={message:"Fixture unavailable"};status=503;}
   } else if(u.pathname==="/api/v1/public/practitioners/search"){seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));body=response;}
   else if(u.pathname==="/api/v1/public/geography/cities/resolve")body=selection;
   else {errors.push("unexpected "+req.method()+" "+u.pathname);return route.abort();}
   await route.fulfill({status,contentType:"application/json",body:JSON.stringify(body)});
  });
  await page.goto(base+"public/practitioners"+query);
  if(mode!=="error"&&mode!=="slow")await page.getByRole("button",{name:"Деятельность и услуги",exact:true}).waitFor();
  return {p:page,seen,state};
 }
 const trigger=p=>p.getByRole("button",{name:"Деятельность и услуги",exact:true});
 const dialog=p=>p.getByRole("dialog",{name:"Фильтры",exact:true});
 const activity=p=>dialog(p).getByRole("combobox",{name:/Деятельность/});
 const checkbox=(p,name)=>dialog(p).getByRole("checkbox",{name,exact:true});
 async function choose(p,name){await activity(p).click();await dialog(p).getByRole("option",{name,exact:true}).click();}
 async function applied(p,seen){const count=seen.length;await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).click();await dialog(p).waitFor({state:"hidden"});await p.waitForFunction(()=>!document.querySelector("dialog[open]"));await sleep(220);assert.equal(seen.length,count+1);}
 async function open(p){await trigger(p).click();await dialog(p).waitFor();}
 async function overflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await record("latest draft, activity/services independent, AND payload, closed form submit, history/global reset",async()=>{
  const {p,seen,state}=await makePage();await sleep(100);const initial=seen.length,meta=state.metadata,url=p.url();
  await open(p);await choose(p,"Массажист");await checkbox(p,"Массаж лица").check();await checkbox(p,"Массаж тела").check();
  assert.equal(p.url(),url);assert.equal(seen.length,initial);assert.equal(state.metadata,meta);
  assert.equal(await p.locator("form").count(),1);
  await applied(p,seen);assert.equal(seen.at(-1).activityId,id(1));assert.deepEqual(seen.at(-1).serviceIds,[id(2),id(4)]);
  const combined=p.url();await open(p);await choose(p,"Любая деятельность");assert(await checkbox(p,"Массаж лица").isChecked());await applied(p,seen);
  assert(!seen.at(-1).activityId);assert.deepEqual(seen.at(-1).serviceIds,[id(2),id(4)]);
  await p.goBack();await p.waitForURL(combined);await open(p);assert.match(await activity(p).textContent(),/Массажист/);await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();
  await p.goForward();await p.waitForURL(u=>!u.searchParams.has("activityId"));
  const before=seen.length;await p.getByRole("button",{name:"Найти мастеров",exact:true}).click();await sleep(200);assert.equal(seen.length,before+1);assert.deepEqual(seen.at(-1).serviceIds,[id(2),id(4)]);
  const data=await p.locator("form").evaluate(f=>Array.from(new FormData(f)));assert.equal(data.filter(([k])=>k==="activityId").length,1);assert.deepEqual(data.filter(([k])=>k==="serviceIds").map(([,v])=>v),[id(2),id(4)]);
  await p.getByRole("button",{name:"Сбросить фильтры",exact:true}).click();await p.waitForURL(u=>!u.search);await open(p);assert(!(await checkbox(p,"Массаж лица").isChecked()));await choose(p,"Косметолог");await applied(p,seen);assert.equal(seen.at(-1).activityId,id(3));assert.deepEqual(seen.at(-1).serviceIds,[]);
  await p.close();
 });
 await record("all cancel paths, reset draft, main location/city/time preservation, exact latest apply",async()=>{
  const params=new URLSearchParams({locationId:id(10),cityId:city.providerPlaceId,cityName:city.name,start:"2026-12-10T09:00",end:"2026-12-10T18:00",activityId:id(1),offset:"20"});params.append("serviceIds",id(2));
  const {p,seen,state}=await makePage("?"+params);await p.getByText("Выбран город: Москва",{exact:true}).waitFor();await sleep(150);
  const old=p.url(),initial=seen.length,meta=state.metadata;
  for(const close of ["cancel","escape","close","backdrop"]){
   await open(p);await checkbox(p,"Массаж тела").check();await choose(p,"Косметолог");
   if(close==="cancel")await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();
   if(close==="escape")await p.keyboard.press("Escape");
   if(close==="close")await dialog(p).getByRole("button",{name:"Закрыть",exact:true}).click();
   if(close==="backdrop")await p.mouse.click(3,3);
   await dialog(p).waitFor({state:"hidden"});assert(await trigger(p).evaluate(e=>document.activeElement===e));assert.equal(p.url(),old);
   await open(p);assert.match(await activity(p).textContent(),/Массажист/);assert(!(await checkbox(p,"Массаж тела").isChecked()));
   await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();
  }
  assert.equal(seen.length,initial);assert.equal(state.metadata,meta);
  await open(p);await dialog(p).getByRole("button",{name:"Сбросить",exact:true}).click();assert.equal(p.url(),old);
  assert.equal(await p.locator("[name=locationId]").inputValue(),id(10));assert.equal(await p.locator("[name=start]").inputValue(),"2026-12-10T09:00");assert.equal(await p.locator("[name=end]").inputValue(),"2026-12-10T18:00");
  await choose(p,"Косметолог");await checkbox(p,"Массаж тела").check();await applied(p,seen);
  assert.equal(seen.at(-1).locationId,id(10));assert.equal(seen.at(-1).activityId,id(3));assert.deepEqual(seen.at(-1).serviceIds,[id(4)]);assert.equal(seen.at(-1).interval.startMinute,540);assert.equal(seen.at(-1).offset,0);
  assert.equal(new URL(p.url()).searchParams.get("cityId"),city.providerPlaceId);assert(!p.url().includes("selectionToken"));assert(!p.url().includes("k08c-read-only-token"));
  await p.close();
 });
 await record("keyboard listbox, nested Escape, checkbox Space, modal trap, 1440/390 geometry",async()=>{
  const {p}=await makePage();await open(p);await activity(p).focus();await p.keyboard.press("ArrowDown");await p.getByRole("listbox").waitFor();
  await p.keyboard.press("End");assert.equal(await p.locator(":focus").textContent(),"Косметолог");await p.keyboard.press("Home");assert.match(await p.locator(":focus").textContent(),/Любая/);
  await p.keyboard.press("ArrowDown");assert.match(await p.locator(":focus").textContent(),/Массажист/);await p.keyboard.press("ArrowUp");
  await p.keyboard.press("К");assert.match(await p.locator(":focus").textContent(),/Косметолог/);await p.keyboard.press("Enter");assert.match(await activity(p).textContent(),/Косметолог/);
  await activity(p).click();await p.keyboard.press("Escape");assert(await dialog(p).isVisible());assert.equal(await p.getByRole("listbox").count(),0);assert(await activity(p).evaluate(e=>e===document.activeElement));
  await checkbox(p,"Массаж лица").focus();await p.keyboard.press("Space");assert(await checkbox(p,"Массаж лица").isChecked());
  await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).focus();await p.keyboard.press("Tab");assert.equal(await p.locator(":focus").getAttribute("aria-label"),"Закрыть");
  await p.keyboard.press("Shift+Tab");assert.equal(await p.locator(":focus").textContent(),"Показать подборку");
  for(let i=0;i<12;i++){await p.keyboard.press("Tab");assert(await p.locator(":focus").evaluate(e=>Boolean(e.closest("dialog"))));assert(!(await p.locator(":focus").isDisabled()));}
  const ids=await p.locator("[id]").evaluateAll(es=>es.map(e=>e.id));assert.equal(new Set(ids).size,ids.length);
  const style=await checkbox(p,"Массаж лица").evaluate(e=>({accent:getComputedStyle(e).backgroundColor,token:getComputedStyle(e).getPropertyValue("--tr-color-accent")}));assert(style.token.trim());
  await overflow(p);await p.screenshot({path:".cache/plan0063/K08c-practitioner-filters.png",fullPage:true});
  await p.setViewportSize({width:390,height:844});await overflow(p);const box=await dialog(p).boundingBox();assert(box.x>=0&&box.x+box.width<=390);
  await p.keyboard.press("Escape");await dialog(p).waitFor({state:"hidden"});assert(await trigger(p).evaluate(e=>e===document.activeElement));await p.close();
 });
 await record("metadata empty, slow, error/retry; roles same supported filters",async()=>{
  for(const mode of ["empty","slow","error"]){
   const {p,state}=await makePage("","guest",mode);
   if(mode==="slow"){await p.getByText("Загрузка фильтров…",{exact:true}).waitFor();assert.equal(await trigger(p).count(),0);}
   if(mode==="error"){await p.getByRole("button",{name:"Повторить загрузку фильтров",exact:true}).waitFor();state.mode="normal";await p.getByRole("button",{name:"Повторить загрузку фильтров",exact:true}).click();}
   await trigger(p).waitFor();await open(p);
   if(mode==="empty"){await dialog(p).getByText("Нет доступных услуг",{exact:true}).waitFor();await activity(p).click();assert.equal(await p.getByRole("option").count(),1);await p.keyboard.press("Escape");}
   else assert.equal(await dialog(p).getByRole("checkbox").count(),2);
   await p.close();
  }
  for(const role of ["owner","practitioner","admin"]){
   const {p}=await makePage("",role);await open(p);assert.equal(await dialog(p).getByRole("combobox").count(),1);assert.equal(await dialog(p).getByRole("checkbox").count(),2);assert.equal(await dialog(p).getByRole("textbox").count(),0);await p.close();
  }
 });
 await record("stale ids preserve baseline before submit, invalid interval blocks apply with accessible error",async()=>{
  const {p,seen}=await makePage("?activityId="+id(90)+"&serviceIds="+id(2)+"&serviceIds="+id(91));
  assert.equal(new URL(p.url()).searchParams.get("activityId"),id(90));assert.equal(await p.locator("[name=activityId]").inputValue(),"");assert.deepEqual(await p.locator("[name=serviceIds]:checked").evaluateAll(es=>es.map(e=>e.value)),[id(2)]);
  await open(p);assert.match(await activity(p).textContent(),/Любая деятельность/);await applied(p,seen);assert(!new URL(p.url()).searchParams.has("activityId"));assert.deepEqual(seen.at(-1).serviceIds,[id(2)]);
  await p.locator("[name=start]").fill("2026-12-10T18:00");await p.locator("[name=end]").fill("2026-12-10T09:00");
  const count=seen.length;await open(p);await checkbox(p,"Массаж тела").check();await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).click();
  await dialog(p).getByRole("alert").filter({hasText:"конец должен быть позже начала"}).waitFor();assert.equal(seen.length,count);assert(await checkbox(p,"Массаж тела").isChecked());
  await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();await p.locator("[name=start]").fill("");await p.locator("[name=end]").fill("");await open(p);assert(!(await checkbox(p,"Массаж тела").isChecked()));await p.close();
 });
 await record("Storybook feature payload and shared Specialists real runtime",async()=>{
  const root=resolve("apps/web/dist/storybook"),mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".woff2":"font/woff2",".png":"image/png"};
  storyServer=createServer(async(req,res)=>{const path=resolve(root,"."+new URL(req.url,"http://local").pathname);if(!path.startsWith(root+"/"))return res.writeHead(404).end();try{res.writeHead(200,{"content-type":mime[extname(path)]??"application/octet-stream"}).end(await fs.readFile(path));}catch{res.writeHead(404).end();}});
  await new Promise(r=>storyServer.listen(0,"127.0.0.1",r));const sb="http://127.0.0.1:"+storyServer.address().port,index=JSON.parse(await fs.readFile(root+"/index.json","utf8"));
  for(const [title,suffix] of [["TakeRoom/PractitionerSearch","--filter-draft"],["TakeRoom/Anthropic/FilterDialog","--specialists"]]){
   const entry=Object.values(index.entries).find(e=>e.title===title&&e.id.endsWith(suffix));assert(entry);
   const p=await browser.newPage();p.on("pageerror",e=>errors.push(e.message));await p.route("**/api/**",route=>{errors.push("unexpected story API");return route.abort();});
   await p.goto(sb+"/iframe.html?id="+entry.id+"&viewMode=story");await p.locator("#storybook-root").getByRole("button",{name:"Деятельность и услуги",exact:true}).click();await checkbox(p,"Массаж лица").check();await checkbox(p,"Массаж тела").check();await choose(p,"Массажист");await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).click();
   await p.waitForFunction(()=>document.querySelector("#storybook-root output")?.textContent.length>0);
   const output=await p.locator("#storybook-root output").textContent();assert(output.includes("services")||output.includes("serviceIds"));
   await p.close();
  }
 });
 assert.equal(errors.length,0);assert.equal(failed.length,0);
} finally {
 await browser?.close();if(web)await new Promise(r=>web.httpServer.close(r));if(storyServer)await new Promise(r=>storyServer.close(r));
 await fs.appendFile(report,"\nOutput:\n~~~text\nPASS "+passed.join("\nPASS ")+"\n"+failed.join("\n")+"\nUnexpected errors: "+JSON.stringify(errors)+"\n~~~\n");
 console.log(JSON.stringify({passed,failed,errors}));
}
})();
~~~

Output:
~~~text
PASS all cancel paths, reset draft, main location/city/time preservation, exact latest apply
PASS metadata empty, slow, error/retry; roles same supported filters
PASS stale ids preserve baseline before submit, invalid interval blocks apply with accessible error
PASS Storybook feature payload and shared Specialists real runtime
latest draft, activity/services independent, AND payload, closed form submit, history/global reset: AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

6 !== 5

    at file:///workspace/[eval1]:65:123
    at async record (file:///workspace/[eval1]:19:36)
    at async verify (file:///workspace/[eval1]:55:2)
    at async file:///workspace/[eval1]:151:1
keyboard listbox, nested Escape, checkbox Space, modal trap, 1440/390 geometry: keyboard.press: Unknown key: "К"
    at /workspace/[eval1]:96:20
    at async record (/workspace/[eval1]:19:36)
    at async verify (/workspace/[eval1]:92:2)
    at async file:///workspace/[eval1]:151:1
Unexpected errors: []
~~~

## Browser acceptance attempt 2 — affected groups only

Common B05 check1 TypeScript PASS/lint failed two void callbacks; braces correction then coordinator check2/web/Storybook PASS. Source manifest 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. All API mocked; schemas parsed before navigation; expected guest401/controlled503 excluded from resource errors.

Exact command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.

~~~js
(async function verify() {
const fs=await import("node:fs/promises"),assert=(await import("node:assert/strict")).default;
const {resolve,extname}=await import("node:path"),{createRequire}=await import("node:module"),{createServer}=await import("node:http");
const {chromium}=await import("playwright"),C=await import("./packages/contracts/dist/index.js");
const {preview}=await import(createRequire(resolve("apps/web/package.json")).resolve("vite"));
const report="memory/verification/0063-K08c-practitioner-filters.md",passed=[],failed=[],errors=[];
await fs.appendFile(report,"\n## Browser acceptance attempt 2 — affected groups only\n\nCommon B05 check1 TypeScript PASS/lint failed two void callbacks; braces correction then coordinator check2/web/Storybook PASS. Source manifest 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. All API mocked; schemas parsed before navigation; expected guest401/controlled503 excluded from resource errors.\n\nExact command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.\n\n~~~js\n("+verify.toString()+")();\n~~~\n");
const id=n=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0");
const city={providerPlaceId:"k08c-city",name:"Москва",region:"Москва",countryCode:"ru",timezone:"Europe/Moscow"};
const selection=C.CitySelection.parse({city,selectionToken:"k08c-read-only-token"});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const locations=C.LocationSearchResponse.parse({items:[{id:id(10),holdingId:id(11),name:"Локация",description:null,city,address:"Улица Мира 1",contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(1),name:"Массажист"},{id:id(3),name:"Косметолог"}]});
const services=C.ServiceListResponse.parse({items:[{id:id(2),name:"Массаж лица",activityIds:[id(1)]},{id:id(4),name:"Массаж тела",activityIds:[id(1)]}]});
const response=C.PractitionerSearchResponse.parse({items:[],total:0,searchCity:null});
const emptyA=C.ActivityListResponse.parse({items:[]}),emptyS=C.ServiceListResponse.parse({items:[]});
let browser,web,storyServer;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function record(name,fn){if(!name.startsWith("latest draft")&&!name.startsWith("keyboard"))return;try{await fn();passed.push(name);console.log("PASS "+name);}catch(e){failed.push(name+": "+e.stack);console.log("FAIL "+name+": "+e.message);}}
try {
 web=await preview({root:resolve("apps/web"),configFile:false,preview:{host:"127.0.0.1",port:0,proxy:{}}});
 const base=web.resolvedUrls.local[0];browser=await chromium.launch();
 async function makePage(query="",role="guest",mode="normal"){
  const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:"America/Los_Angeles"});page.setDefaultTimeout(8000);
  const seen=[],state={mode,metadata:0};const account=role==="guest"?null:C.AccountResponse.parse({id:id(20),type:role,email:"fixture@example.test",status:"active"});
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith("/api/"))errors.push("resource "+r.url());});
  await page.route("**/*",async route=>{
   const req=route.request(),u=new URL(req.url());if(u.origin!==new URL(base).origin){errors.push("external "+u);return route.abort();}
   if(!u.pathname.startsWith("/api/"))return route.continue();
   let body,status=200;
   if(u.pathname==="/api/v1/auth/sessions/current"){body=account??{message:"Unauthorized"};status=account?200:401;}
   else if(["/api/v1/catalogs/activities","/api/v1/catalogs/services","/api/v1/public/locations"].includes(u.pathname)){
    state.metadata++;
    if(state.mode==="slow")await sleep(700);
    body=u.pathname.endsWith("activities")?(state.mode==="empty"?emptyA:activities):u.pathname.endsWith("services")?(state.mode==="empty"?emptyS:services):locations;
    if(state.mode==="error"){body={message:"Fixture unavailable"};status=503;}
   } else if(u.pathname==="/api/v1/public/practitioners/search"){seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));body=response;}
   else if(u.pathname==="/api/v1/public/geography/cities/resolve")body=selection;
   else {errors.push("unexpected "+req.method()+" "+u.pathname);return route.abort();}
   await route.fulfill({status,contentType:"application/json",body:JSON.stringify(body)});
  });
  await page.goto(base+"public/practitioners"+query);
  if(mode!=="error"&&mode!=="slow")await page.getByRole("button",{name:"Деятельность и услуги",exact:true}).waitFor();
  return {p:page,seen,state};
 }
 const trigger=p=>p.getByRole("button",{name:"Деятельность и услуги",exact:true});
 const dialog=p=>p.getByRole("dialog",{name:"Фильтры",exact:true});
 const activity=p=>dialog(p).getByRole("combobox",{name:/Деятельность/});
 const checkbox=(p,name)=>dialog(p).getByRole("checkbox",{name,exact:true});
 async function choose(p,name){await activity(p).click();await dialog(p).getByRole("option",{name,exact:true}).click();}
 async function applied(p,seen){const count=seen.length;await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).click();await dialog(p).waitFor({state:"hidden"});await p.waitForFunction(()=>!document.querySelector("dialog[open]"));await sleep(220);assert.equal(seen.length,count+1);}
 async function open(p){await trigger(p).click();await dialog(p).waitFor();}
 async function overflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await record("latest draft, activity/services independent, AND payload, closed form submit, history/global reset",async()=>{
  const {p,seen,state}=await makePage();await sleep(100);const initial=seen.length,meta=state.metadata,url=p.url();
  await open(p);await choose(p,"Массажист");await checkbox(p,"Массаж лица").check();await checkbox(p,"Массаж тела").check();
  assert.equal(p.url(),url);assert.equal(seen.length,initial);assert.equal(state.metadata,meta);
  assert.equal(await p.locator("form").count(),1);
  await applied(p,seen);assert.equal(seen.at(-1).activityId,id(1));assert.deepEqual(seen.at(-1).serviceIds,[id(2),id(4)]);
  const combined=p.url();await open(p);await choose(p,"Любая деятельность");assert(await checkbox(p,"Массаж лица").isChecked());await applied(p,seen);
  assert(!seen.at(-1).activityId);assert.deepEqual(seen.at(-1).serviceIds,[id(2),id(4)]);
  await p.goBack();await p.waitForURL(combined);await open(p);assert.match(await activity(p).textContent(),/Массажист/);await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();
  await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==="/api/v1/public/practitioners/search"),p.goForward()]);await p.waitForURL(u=>!u.searchParams.has("activityId"));await sleep(150);
  const before=seen.length;await p.getByRole("button",{name:"Найти мастеров",exact:true}).click();await sleep(200);assert.equal(seen.length,before+1);assert.deepEqual(seen.at(-1).serviceIds,[id(2),id(4)]);
  const data=await p.locator("form").evaluate(f=>Array.from(new FormData(f)));assert.equal(data.filter(([k])=>k==="activityId").length,1);assert.deepEqual(data.filter(([k])=>k==="serviceIds").map(([,v])=>v),[id(2),id(4)]);
  await Promise.all([p.waitForResponse(r=>new URL(r.url()).pathname==="/api/v1/public/practitioners/search"),p.getByRole("button",{name:"Сбросить фильтры",exact:true}).click()]);await p.waitForURL(u=>!u.search);await open(p);assert(!(await checkbox(p,"Массаж лица").isChecked()));await choose(p,"Косметолог");await applied(p,seen);assert.equal(seen.at(-1).activityId,id(3));assert.deepEqual(seen.at(-1).serviceIds,[]);
  await p.close();
 });
 await record("all cancel paths, reset draft, main location/city/time preservation, exact latest apply",async()=>{
  const params=new URLSearchParams({locationId:id(10),cityId:city.providerPlaceId,cityName:city.name,start:"2026-12-10T09:00",end:"2026-12-10T18:00",activityId:id(1),offset:"20"});params.append("serviceIds",id(2));
  const {p,seen,state}=await makePage("?"+params);await p.getByText("Выбран город: Москва",{exact:true}).waitFor();await sleep(150);
  const old=p.url(),initial=seen.length,meta=state.metadata;
  for(const close of ["cancel","escape","close","backdrop"]){
   await open(p);await checkbox(p,"Массаж тела").check();await choose(p,"Косметолог");
   if(close==="cancel")await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();
   if(close==="escape")await p.keyboard.press("Escape");
   if(close==="close")await dialog(p).getByRole("button",{name:"Закрыть",exact:true}).click();
   if(close==="backdrop")await p.mouse.click(3,3);
   await dialog(p).waitFor({state:"hidden"});assert(await trigger(p).evaluate(e=>document.activeElement===e));assert.equal(p.url(),old);
   await open(p);assert.match(await activity(p).textContent(),/Массажист/);assert(!(await checkbox(p,"Массаж тела").isChecked()));
   await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();
  }
  assert.equal(seen.length,initial);assert.equal(state.metadata,meta);
  await open(p);await dialog(p).getByRole("button",{name:"Сбросить",exact:true}).click();assert.equal(p.url(),old);
  assert.equal(await p.locator("[name=locationId]").inputValue(),id(10));assert.equal(await p.locator("[name=start]").inputValue(),"2026-12-10T09:00");assert.equal(await p.locator("[name=end]").inputValue(),"2026-12-10T18:00");
  await choose(p,"Косметолог");await checkbox(p,"Массаж тела").check();await applied(p,seen);
  assert.equal(seen.at(-1).locationId,id(10));assert.equal(seen.at(-1).activityId,id(3));assert.deepEqual(seen.at(-1).serviceIds,[id(4)]);assert.equal(seen.at(-1).interval.startMinute,540);assert.equal(seen.at(-1).offset,0);
  assert.equal(new URL(p.url()).searchParams.get("cityId"),city.providerPlaceId);assert(!p.url().includes("selectionToken"));assert(!p.url().includes("k08c-read-only-token"));
  await p.close();
 });
 await record("keyboard listbox, nested Escape, checkbox Space, modal trap, 1440/390 geometry",async()=>{
  const {p}=await makePage();await open(p);await activity(p).focus();await p.keyboard.press("ArrowDown");await p.getByRole("listbox").waitFor();
  await p.keyboard.press("End");assert.equal(await p.locator(":focus").textContent(),"Косметолог");await p.keyboard.press("Home");assert.match(await p.locator(":focus").textContent(),/Любая/);
  await p.keyboard.press("ArrowDown");assert.match(await p.locator(":focus").textContent(),/Массажист/);await p.keyboard.press("ArrowUp");
  await p.locator(":focus").dispatchEvent("keydown",{key:"К",bubbles:true});assert.match(await p.locator(":focus").textContent(),/Косметолог/);await p.keyboard.press("Enter");assert.match(await activity(p).textContent(),/Косметолог/);
  await activity(p).click();await p.keyboard.press("Escape");assert(await dialog(p).isVisible());assert.equal(await p.getByRole("listbox").count(),0);assert(await activity(p).evaluate(e=>e===document.activeElement));
  await checkbox(p,"Массаж лица").focus();await p.keyboard.press("Space");assert(await checkbox(p,"Массаж лица").isChecked());
  await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).focus();await p.keyboard.press("Tab");assert.equal(await p.locator(":focus").getAttribute("aria-label"),"Закрыть");
  await p.keyboard.press("Shift+Tab");assert.equal(await p.locator(":focus").textContent(),"Показать подборку");
  for(let i=0;i<12;i++){await p.keyboard.press("Tab");assert(await p.locator(":focus").evaluate(e=>Boolean(e.closest("dialog"))));assert(!(await p.locator(":focus").isDisabled()));}
  const ids=await p.locator("[id]").evaluateAll(es=>es.map(e=>e.id));assert.equal(new Set(ids).size,ids.length);
  const style=await checkbox(p,"Массаж лица").evaluate(e=>({accent:getComputedStyle(e).backgroundColor,token:getComputedStyle(e).getPropertyValue("--tr-color-accent")}));assert(style.token.trim());
  await overflow(p);await p.screenshot({path:".cache/plan0063/K08c-practitioner-filters.png",fullPage:true});
  await p.setViewportSize({width:390,height:844});await overflow(p);const box=await dialog(p).boundingBox();assert(box.x>=0&&box.x+box.width<=390);
  await p.keyboard.press("Escape");await dialog(p).waitFor({state:"hidden"});assert(await trigger(p).evaluate(e=>e===document.activeElement));await p.close();
 });
 await record("metadata empty, slow, error/retry; roles same supported filters",async()=>{
  for(const mode of ["empty","slow","error"]){
   const {p,state}=await makePage("","guest",mode);
   if(mode==="slow"){await p.getByText("Загрузка фильтров…",{exact:true}).waitFor();assert.equal(await trigger(p).count(),0);}
   if(mode==="error"){await p.getByRole("button",{name:"Повторить загрузку фильтров",exact:true}).waitFor();state.mode="normal";await p.getByRole("button",{name:"Повторить загрузку фильтров",exact:true}).click();}
   await trigger(p).waitFor();await open(p);
   if(mode==="empty"){await dialog(p).getByText("Нет доступных услуг",{exact:true}).waitFor();await activity(p).click();assert.equal(await p.getByRole("option").count(),1);await p.keyboard.press("Escape");}
   else assert.equal(await dialog(p).getByRole("checkbox").count(),2);
   await p.close();
  }
  for(const role of ["owner","practitioner","admin"]){
   const {p}=await makePage("",role);await open(p);assert.equal(await dialog(p).getByRole("combobox").count(),1);assert.equal(await dialog(p).getByRole("checkbox").count(),2);assert.equal(await dialog(p).getByRole("textbox").count(),0);await p.close();
  }
 });
 await record("stale ids preserve baseline before submit, invalid interval blocks apply with accessible error",async()=>{
  const {p,seen}=await makePage("?activityId="+id(90)+"&serviceIds="+id(2)+"&serviceIds="+id(91));
  assert.equal(new URL(p.url()).searchParams.get("activityId"),id(90));assert.equal(await p.locator("[name=activityId]").inputValue(),"");assert.deepEqual(await p.locator("[name=serviceIds]:checked").evaluateAll(es=>es.map(e=>e.value)),[id(2)]);
  await open(p);assert.match(await activity(p).textContent(),/Любая деятельность/);await applied(p,seen);assert(!new URL(p.url()).searchParams.has("activityId"));assert.deepEqual(seen.at(-1).serviceIds,[id(2)]);
  await p.locator("[name=start]").fill("2026-12-10T18:00");await p.locator("[name=end]").fill("2026-12-10T09:00");
  const count=seen.length;await open(p);await checkbox(p,"Массаж тела").check();await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).click();
  await dialog(p).getByRole("alert").filter({hasText:"конец должен быть позже начала"}).waitFor();assert.equal(seen.length,count);assert(await checkbox(p,"Массаж тела").isChecked());
  await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();await p.locator("[name=start]").fill("");await p.locator("[name=end]").fill("");await open(p);assert(!(await checkbox(p,"Массаж тела").isChecked()));await p.close();
 });
 await record("Storybook feature payload and shared Specialists real runtime",async()=>{
  const root=resolve("apps/web/dist/storybook"),mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".woff2":"font/woff2",".png":"image/png"};
  storyServer=createServer(async(req,res)=>{const path=resolve(root,"."+new URL(req.url,"http://local").pathname);if(!path.startsWith(root+"/"))return res.writeHead(404).end();try{res.writeHead(200,{"content-type":mime[extname(path)]??"application/octet-stream"}).end(await fs.readFile(path));}catch{res.writeHead(404).end();}});
  await new Promise(r=>storyServer.listen(0,"127.0.0.1",r));const sb="http://127.0.0.1:"+storyServer.address().port,index=JSON.parse(await fs.readFile(root+"/index.json","utf8"));
  for(const [title,suffix] of [["TakeRoom/PractitionerSearch","--filter-draft"],["TakeRoom/Anthropic/FilterDialog","--specialists"]]){
   const entry=Object.values(index.entries).find(e=>e.title===title&&e.id.endsWith(suffix));assert(entry);
   const p=await browser.newPage();p.on("pageerror",e=>errors.push(e.message));await p.route("**/api/**",route=>{errors.push("unexpected story API");return route.abort();});
   await p.goto(sb+"/iframe.html?id="+entry.id+"&viewMode=story");await p.locator("#storybook-root").getByRole("button",{name:"Деятельность и услуги",exact:true}).click();await checkbox(p,"Массаж лица").check();await checkbox(p,"Массаж тела").check();await choose(p,"Массажист");await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).click();
   await p.waitForFunction(()=>document.querySelector("#storybook-root output")?.textContent.length>0);
   const output=await p.locator("#storybook-root output").textContent();assert(output.includes("services")||output.includes("serviceIds"));
   await p.close();
  }
 });
 assert.equal(errors.length,0);assert.equal(failed.length,0);
} finally {
 await browser?.close();if(web)await new Promise(r=>web.httpServer.close(r));if(storyServer)await new Promise(r=>storyServer.close(r));
 await fs.appendFile(report,"\nOutput:\n~~~text\nPASS "+passed.join("\nPASS ")+"\n"+failed.join("\n")+"\nUnexpected errors: "+JSON.stringify(errors)+"\n~~~\n");
 console.log(JSON.stringify({passed,failed,errors}));
}
})();
~~~

Output:
~~~text
PASS latest draft, activity/services independent, AND payload, closed form submit, history/global reset
PASS keyboard listbox, nested Escape, checkbox Space, modal trap, 1440/390 geometry

Unexpected errors: []
~~~

## Remaining city-only and narrow interaction checks

Common B05 check1 TypeScript PASS/lint failed two void callbacks; braces correction then coordinator check2/web/Storybook PASS. Source manifest 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. All API mocked; schemas parsed before navigation; expected guest401/controlled503 excluded from resource errors.

Exact command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.

~~~js
(async function verify() {
const fs=await import("node:fs/promises"),assert=(await import("node:assert/strict")).default;
const {resolve,extname}=await import("node:path"),{createRequire}=await import("node:module"),{createServer}=await import("node:http");
const {chromium}=await import("playwright"),C=await import("./packages/contracts/dist/index.js");
const {preview}=await import(createRequire(resolve("apps/web/package.json")).resolve("vite"));
const report="memory/verification/0063-K08c-practitioner-filters.md",passed=[],failed=[],errors=[];
await fs.appendFile(report,"\n## Remaining city-only and narrow interaction checks\n\nCommon B05 check1 TypeScript PASS/lint failed two void callbacks; braces correction then coordinator check2/web/Storybook PASS. Source manifest 516 files, digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. All API mocked; schemas parsed before navigation; expected guest401/controlled503 excluded from resource errors.\n\nExact command: direct SSH project cwd, make -C prog sh stdin, node --input-type=module stdin.\n\n~~~js\n("+verify.toString()+")();\n~~~\n");
const id=n=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0");
const city={providerPlaceId:"k08c-city",name:"Москва",region:"Москва",countryCode:"ru",timezone:"Europe/Moscow"};
const selection=C.CitySelection.parse({city,selectionToken:"k08c-read-only-token"});
const contacts={phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null};
const locations=C.LocationSearchResponse.parse({items:[{id:id(10),holdingId:id(11),name:"Локация",description:null,city,address:"Улица Мира 1",contacts,mapUrl:null,rooms:[],interval:null}],total:1});
const activities=C.ActivityListResponse.parse({items:[{id:id(1),name:"Массажист"},{id:id(3),name:"Косметолог"}]});
const services=C.ServiceListResponse.parse({items:[{id:id(2),name:"Массаж лица",activityIds:[id(1)]},{id:id(4),name:"Массаж тела",activityIds:[id(1)]}]});
const response=C.PractitionerSearchResponse.parse({items:[],total:0,searchCity:null});
const emptyA=C.ActivityListResponse.parse({items:[]}),emptyS=C.ServiceListResponse.parse({items:[]});
let browser,web,storyServer;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function record(name,fn){try{await fn();passed.push(name);console.log("PASS "+name);}catch(e){failed.push(name+": "+e.stack);console.log("FAIL "+name+": "+e.message);}}
try {
 web=await preview({root:resolve("apps/web"),configFile:false,preview:{host:"127.0.0.1",port:0,proxy:{}}});
 const base=web.resolvedUrls.local[0];browser=await chromium.launch();
 async function makePage(query="",role="guest",mode="normal"){
  const page=await browser.newPage({viewport:{width:1440,height:1000},timezoneId:"America/Los_Angeles"});page.setDefaultTimeout(8000);
  const seen=[],state={mode,metadata:0};const account=role==="guest"?null:C.AccountResponse.parse({id:id(20),type:role,email:"fixture@example.test",status:"active"});
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400&&!new URL(r.url()).pathname.startsWith("/api/"))errors.push("resource "+r.url());});
  await page.route("**/*",async route=>{
   const req=route.request(),u=new URL(req.url());if(u.origin!==new URL(base).origin){errors.push("external "+u);return route.abort();}
   if(!u.pathname.startsWith("/api/"))return route.continue();
   let body,status=200;
   if(u.pathname==="/api/v1/auth/sessions/current"){body=account??{message:"Unauthorized"};status=account?200:401;}
   else if(["/api/v1/catalogs/activities","/api/v1/catalogs/services","/api/v1/public/locations"].includes(u.pathname)){
    state.metadata++;
    if(state.mode==="slow")await sleep(700);
    body=u.pathname.endsWith("activities")?(state.mode==="empty"?emptyA:activities):u.pathname.endsWith("services")?(state.mode==="empty"?emptyS:services):locations;
    if(state.mode==="error"){body={message:"Fixture unavailable"};status=503;}
   } else if(u.pathname==="/api/v1/public/practitioners/search"){seen.push(C.PractitionerSearchRequest.parse(req.postDataJSON()));body=response;}
   else if(u.pathname==="/api/v1/public/geography/cities/resolve")body=selection;
   else {errors.push("unexpected "+req.method()+" "+u.pathname);return route.abort();}
   await route.fulfill({status,contentType:"application/json",body:JSON.stringify(body)});
  });
  await page.goto(base+"public/practitioners"+query);
  if(mode!=="error"&&mode!=="slow")await page.getByRole("button",{name:"Деятельность и услуги",exact:true}).waitFor();
  return {p:page,seen,state};
 }
 const trigger=p=>p.getByRole("button",{name:"Деятельность и услуги",exact:true});
 const dialog=p=>p.getByRole("dialog",{name:"Фильтры",exact:true});
 const activity=p=>dialog(p).getByRole("combobox",{name:/Деятельность/});
 const checkbox=(p,name)=>dialog(p).getByRole("checkbox",{name,exact:true});
 async function choose(p,name){await activity(p).click();await dialog(p).getByRole("option",{name,exact:true}).click();}
 async function applied(p,seen){const count=seen.length;await dialog(p).getByRole("button",{name:"Показать подборку",exact:true}).click();await dialog(p).waitFor({state:"hidden"});await p.waitForFunction(()=>!document.querySelector("dialog[open]"));await sleep(220);assert.equal(seen.length,count+1);}
 async function open(p){await trigger(p).click();await dialog(p).waitFor();}
 async function overflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}

 await record("city without location, label activation, mobile apply/reset/cancel",async()=>{
  const params=new URLSearchParams({cityId:city.providerPlaceId,cityName:city.name,start:"2026-12-10T09:00",end:"2026-12-10T18:00"});
  const {p,seen}=await makePage("?"+params);await p.getByText("Выбран город: Москва",{exact:true}).waitFor();await sleep(150);
  await p.setViewportSize({width:390,height:844});await open(p);
  await dialog(p).locator("label").filter({hasText:"Массаж лица"}).click();assert(await checkbox(p,"Массаж лица").isChecked());
  await applied(p,seen);assert(!seen.at(-1).locationId);assert.equal(seen.at(-1).cityToken,selection.selectionToken);assert.equal(seen.at(-1).interval.startMinute,540);assert.deepEqual(seen.at(-1).serviceIds,[id(2)]);
  await open(p);await dialog(p).getByRole("button",{name:"Сбросить",exact:true}).click();await dialog(p).getByRole("button",{name:"Отмена",exact:true}).click();
  await open(p);assert(await checkbox(p,"Массаж лица").isChecked());await overflow(p);
  const geometry=await dialog(p).evaluate(e=>({scroll:e.scrollWidth,client:e.clientWidth,font:getComputedStyle(e).fontFamily}));assert(geometry.scroll<=geometry.client);assert(geometry.font);
  await p.close();
 });
 assert.equal(errors.length,0);assert.equal(failed.length,0);
} finally {
 await browser?.close();if(web)await new Promise(r=>web.httpServer.close(r));if(storyServer)await new Promise(r=>storyServer.close(r));
 await fs.appendFile(report,"\nOutput:\n~~~text\nPASS "+passed.join("\nPASS ")+"\n"+failed.join("\n")+"\nUnexpected errors: "+JSON.stringify(errors)+"\n~~~\n");
 console.log(JSON.stringify({passed,failed,errors}));
}
})();
~~~

Output:
~~~text
PASS city without location, label activation, mobile apply/reset/cancel

Unexpected errors: []
~~~

## Final verification

Immutable baseline SHA256 PASS (48 files); new/scoped text final-newline and trailing-whitespace PASS; git -C prog diff --check -- apps/web/src/features/practitioner-search/ui apps/web/src/shared/ui/FilterDialog.stories.js memory/verification/0063-K08c-practitioner-filters.md PASS. Node filesystem/hash checks run via direct SSH/project cwd, make -C prog sh stdin.

PNG: .cache/plan0063/K08c-practitioner-filters.png; SHA256 94e7fb55221723384cc78b5a5384ff282f0a53bd4c05febc03372687cc853c3f. Viewed directly from local via SSH base64, without copying to agent filesystem. Visual PASS: centered rounded production modal, readable hierarchy, activity select, distinct AND service group, selected checkbox, three footer actions and visible focus; composition adapted from selected shared kit to real activity/services. Narrow390 geometry and interactions PASS.

Browser attempt1 failed two harness checks: history response timing and unsupported Playwright keyboard.press Cyrillic; no product edit. Attempt2 reran only affected groups and passed. Cyrillic typeahead uses DOM keydown dispatch, not native OS keyboard layout; Enter/arrows/Home/End/Escape/Tab/Space exercised actual Playwright keyboard. Additional city-only/narrow apply check PASS. No unexpected JS/resource/API errors. Expected guest401 and controlled metadata503 were mocked. Browser/preview servers closed in finally.

Limitations: UI payload proves both serviceIds and independent activity selection; server-side AND/availability invariants were not executed. This package does not complete whole K08/Home/K19. No new tests/harness files, live API/DB writes, configs/dependencies, commit/push. Source remains frozen after coordinator B05 check2/web/Storybook PASS.

Final B05 full source manifest: 516/516 unchanged; digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. Verified via inline Node SHA256 loop through Make/Docker.
