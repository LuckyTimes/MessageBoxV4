# K09e — public associations consumer audit

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom, Git root prog. Direct ssh taskstree-local; shell=/bin/sh login=false. Scope: this report and .cache/plan0063/K09e-public-associations-audit.png only. No source edits or Git mutations.

## Accepted revision and evidence reuse

Coordinator GO_AUDIT: corrected B07 check3 PASS; web build unchanged; corrected Storybook rebuild PASS. Original manifest .cache/plan0063/B07-source-sha256.json digest 055bc78286d6929fb76d67b1acd6edd754abbc0eb341f6e643681fd3891d3158; corrected manifest .cache/plan0063/B07-storyfix-source-sha256.json digest d728965a8582a07838628f708c75e761ca1872641eff89304251fb07e4b1e26f, 547 files. Exact comparison/integrity results below. Sole difference is PublicLocation.stories.js LongContent fixture/schema preflight; production runtime hashes are identical, enabling reuse of accepted K09b/d app evidence. No check/build or passed browser groups repeated.

## Actual consumer matrix

Paths relative to apps/web/src. Search covered entire src and apps/web/.storybook, including CSS imports and barrel exports.

| Symbol | Actual import/render chain | Classification |
|---|---|---|
| PublicAssociationLinks | features/public-associations/ui/PublicAssociationPage.tsx -> Links; PublicAssociations.stories.js -> render -> Links; index.ts export | Historical stories Practitioners/Locations/Empty and compatibility export only; no current route/new production story |
| PublicAssociationPage | features/public-associations/index.ts export only; no JSX import consumer | Export-only compatibility shell; its hook and nested Links/Content are not mounted by current routes |
| PublicPageContent | PublicAssociationPage.tsx -> Content; PublicPractitionerContent.stories.js component | Historical TakeRoom/PublicPractitioner Complete/NoServicesOrSchedule/OptionalTerms/ExactLargePrice; otherwise unreachable compatibility shell |
| PublicPageContent.module.css | PublicAssociationPage.tsx, PublicAssociationLinks.tsx, PublicPageContent.tsx | Exactly three historical/compatibility consumers; new practitioner Content imports PublicPractitioner.module.css |
| PublicLocationContent | router.tsx:43 -> PublicLocationPage -> PublicLocation -> PublicLocationContent -> local ApprovedLinks | Production /public/locations/:id; approved id/name link to /public/practitioners/:id; new TakeRoom/Anthropic/PublicLocation story imports same Content |
| PublicPractitioner | router.tsx:44 -> PublicPractitionerPage -> PublicPractitioner -> local Locations | Production /public/practitioners/:id; approved id/name link to /public/locations/:id; new TakeRoom/Anthropic/PublicPractitioner story imports same component |
| PublicPractitionerContent/Schedule | PublicPractitioner -> Details children Content -> Schedule; historical PublicPageContent also renders Content | Shared migrated production content also used by historical wrapper; reverse dependency does not put old wrapper into production |

The model's local type named PublicAssociationPage in model/use-public-associations.ts is a data type, not a UI consumer. The historical Links stories contain display-only id "one"; these are not API fixtures or production profiles.

No legacy runtime residue in the three audited compatibility components. K09b/d already suffice; no migration/deletion/renaming of their common wrappers, CSS or exports is needed. K09a holding/K09c room own their routes; K17a list/detail/history and K17b actions/submit/private shell own private associations. Audit introduces no duplicate owner.

## Preserved source contracts

Practitioner page preserves key=id. usePublicAssociations key is ['public-associations', resource, id, offset], retry:false/staleTime:0; sequential page GET then opposite-resource links GET with limit20/offset. Location key=id and usePublicPlace preserve separate room offset and linksOffset, sequential page/list/links requests. /v1/public/locations?locationId=id&offset=N&limit=20 and /v1/public/locations/id/practitioners?limit=20&offset=N remain actual endpoints. Practitioner links use /v1/public/practitioners/id/locations?limit=20&offset=N.

PublicAssociationListResponse is strict items={UUID id,string name}, total nonnegative integer. No city/services/photo/private reasons/history/permissions are fabricated. API filters approved visibility; links imply neither rental rights nor confirmed presence. Practitioner management link /associations remains under existing guard. Location still composes real booking/availability; K10 owns unfinished visual/locked-recovery acceptance.

## Reused acceptance and explicit limits

- [K09b](0063-K09b-public-location.md): run3 plus targeted navigation retry2, aggregate28/28; guest/owner/practitioner/admin, approved links, empty/long text, exact independent offsets/limits/boundaries, loading/error/retry/404, map/contacts, desktop1440/narrow390, seven production stories x2, error/write ledger. Old failed attempts remain in that report. Corrected LongContent affected probe: 1440 and390 PASS with all7 story schema preflight; no other story/app source changed.
- [K09d](0063-K09d-public-practitioner.md): runs1–3 union accepted; profile/roles/services/schedule, empty/null/large minor 92233720368547758,07 RUB, offset20/0/key reset, errors/retry/unavailable, keyboard/focus/location navigation and guest management guard; 11 new production stories x2, switching/Controls/native-fetch restoration; JS/resource/no-write assertions. Destination fixture correction was harness-only and prior failures remain.
- Historical browser evidence is specifically Complete and ExactLargePrice in K09d. Historical NoServicesOrSchedule/OptionalTerms and PublicAssociations Practitioners/Locations/Empty are source-reviewed here, NOT claimed freshly browser-tested. Their symbols are outside production runtime. Latest coordinator clarification permits evidence reuse and source classification instead of full historical replay.
- This audit does not upgrade absent exact per-role private destination checks, separate links500 assertions, exhaustive computed-style matrix or backend lifecycle to PASS. Reused assertions remain exactly as implemented in linked reports.
- No Docs entry/addon exists in current K09d Storybook evidence; concurrent Docs rendering not claimed. Fully mocked UI does not prove API visibility/security/DB lifecycle; A07/A28/A29 remain K19. K10 booking/calendar and locked recovery remain open independently.

## Exact source review commands

All remote arguments start cd -- /home/vladimir/Documents/TakeRoom. Commands executed through direct SSH:
- hostname && pwd; cat /home/vladimir/AGENTS.md AGENTS.md prog/AGENTS.md; relevant memory, rules, task/ADR reads.
- grep -R -n -E "PublicAssociationLinks|PublicAssociationPage|PublicPageContent" prog/apps/web/src prog/apps/web/.storybook
- grep -n -E "public/(locations|practitioners)|PublicLocationPage|PublicPractitionerPage" prog/apps/web/src/app/router.tsx
- cat actual route adapters, public associations index/UI/model/API, PublicLocationContent/public-places API and production/historical story files.
- git -C prog status --short (read-only dirty baseline preserved).
rg unavailable on local; grep used. No Playbook/Superpowers/Orca/deps/config/API/DB changes.

## Minimal capture rationale and exact execution

Single fresh guest practitioner route capture supplies this audit's required PNG with a real approved-location link. It adds screenshot evidence, not a full repeated matrix. All JSON fixtures preflight actual Zod schemas before navigation; strict /api/v1/** interception, unexpected methods/endpoints abort, external network blocked, server has no API proxy. Results persisted in finally. No new harness file.

Execution: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<...'
Inside Make/Docker shell: node --input-type=module <<... (script below).
```js
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {PublicPageResponse,PublicAssociationListResponse,ApiError} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K09e-public-associations-audit.md';
const fence=String.fromCharCode(96).repeat(3);
const results={status:'PENDING',requests:[],errors:[],realWrites:0};
let server,browser;
try {
const original=JSON.parse(await readFile('.cache/plan0063/B07-source-sha256.json','utf8'));
const manifest=JSON.parse(await readFile('.cache/plan0063/B07-storyfix-source-sha256.json','utf8'));
const changed=Object.keys(manifest.files).filter(p=>manifest.files[p]!==original.files[p]);
assert.deepEqual(changed,['apps/web/src/features/public-places/ui/PublicLocation.stories.js']);
for(const [p,hash] of Object.entries(manifest.files)) assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),hash,p);
results.integrity={files:Object.keys(manifest.files).length,digest:manifest.digest,changedSinceOriginal:changed};
const id='00000000-0000-4000-8000-000000000101';
const page=PublicPageResponse.parse({resource:'practitioners',id,name:'Анна Смирнова',description:'Публичный профиль с одобренной связью.',education:null,city:{providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},contacts:{phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null},activities:[],services:[],schedule:{weekly:[],exceptions:[]}});
const links=PublicAssociationListResponse.parse({items:[{id:'00000000-0000-4000-8000-000000000400',name:'Пространство на Садовой'}],total:1});
const unauthorized=ApiError.parse({code:'UNAUTHORIZED',message:'Unauthorized'});
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{let f=resolve(root,'.'+new URL(req.url,'http://local').pathname);assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
const context=await browser.newContext({viewport:{width:1440,height:1000}});
await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){results.errors.push('External request '+u.href);await route.abort();}else await route.continue();});
await context.route('**/api/v1/**',async route=>{const req=route.request(),u=new URL(req.url());results.requests.push(req.method()+' '+u.pathname+u.search);try{assert.equal(req.method(),'GET');let body,status=200;
if(u.pathname==='/api/v1/auth/sessions/current'){body=unauthorized;status=401;}
else if(u.pathname==='/api/v1/public/practitioners/'+id){body=page;}
else if(u.pathname==='/api/v1/public/practitioners/'+id+'/locations'){assert.equal(u.search,'?limit=20&offset=0');body=links;}
else throw Error('Unexpected API '+u.href);
await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
}catch(e){results.errors.push(String(e));await route.abort();}});
const p=await context.newPage();p.setDefaultTimeout(7000);
p.on('pageerror',e=>results.errors.push(String(e)));
p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))results.errors.push('Resource '+r.status()+' '+r.url());});
await p.goto(base+'/public/practitioners/'+id);
await p.getByRole('heading',{name:page.name,level:1,exact:true}).waitFor();
const link=p.getByRole('link',{name:links.items[0].name,exact:true});
assert.equal(await link.getAttribute('href'),'/public/locations/'+links.items[0].id);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await link.focus();
results.capture={route:'/public/practitioners/'+id,role:'guest',viewport:'1440x1000',href:await link.getAttribute('href'),focus:await link.evaluate(e=>({outline:getComputedStyle(e).outlineStyle,color:getComputedStyle(e).color,font:getComputedStyle(e).fontFamily}))};
await p.screenshot({path:'.cache/plan0063/K09e-public-associations-audit.png',fullPage:true});
assert.deepEqual(results.errors,[]);
for(const [path,hash] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
results.status='PASS';
}catch(e){results.status='FAIL';results.errors.push(String(e.stack));process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Own minimal capture results\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');console.log(JSON.stringify(results,null,2));}

```


## Own minimal capture results

```json
{
  "status": "FAIL",
  "requests": [],
  "errors": [
    "ZodError: [\n  {\n    \"expected\": \"object\",\n    \"code\": \"invalid_type\",\n    \"path\": [\n      \"error\"\n    ],\n    \"message\": \"Invalid input: expected object, received undefined\"\n  }\n]\n    at file:///workspace/[eval1]:22:29"
  ],
  "realWrites": 0,
  "integrity": {
    "files": 547,
    "digest": "d728965a8582a07838628f708c75e761ca1872641eff89304251fb07e4b1e26f",
    "changedSinceOriginal": [
      "apps/web/src/features/public-places/ui/PublicLocation.stories.js"
    ]
  }
}
```

## Capture preflight correction (attempt2)
Attempt1 stopped before browser launch: ApiError requires error wrapper. Corrected fixture only; assertions/source unchanged. Failure retained above. Coordinator confirmed final corrected K09b acceptance and historical source-only classification.
```js
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {PublicPageResponse,PublicAssociationListResponse,ApiError} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K09e-public-associations-audit.md';
const fence=String.fromCharCode(96).repeat(3);
const results={status:'PENDING',requests:[],errors:[],realWrites:0};
let server,browser;
try {
const original=JSON.parse(await readFile('.cache/plan0063/B07-source-sha256.json','utf8'));
const manifest=JSON.parse(await readFile('.cache/plan0063/B07-storyfix-source-sha256.json','utf8'));
const changed=Object.keys(manifest.files).filter(p=>manifest.files[p]!==original.files[p]);
assert.deepEqual(changed,['apps/web/src/features/public-places/ui/PublicLocation.stories.js']);
for(const [p,hash] of Object.entries(manifest.files)) assert.equal(createHash('sha256').update(await readFile(p)).digest('hex'),hash,p);
results.integrity={files:Object.keys(manifest.files).length,digest:manifest.digest,changedSinceOriginal:changed};
const id='00000000-0000-4000-8000-000000000101';
const page=PublicPageResponse.parse({resource:'practitioners',id,name:'Анна Смирнова',description:'Публичный профиль с одобренной связью.',education:null,city:{providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},contacts:{phone:null,contactEmail:null,telegram:null,website:null,whatsapp:null},activities:[],services:[],schedule:{weekly:[],exceptions:[]}});
const links=PublicAssociationListResponse.parse({items:[{id:'00000000-0000-4000-8000-000000000400',name:'Пространство на Садовой'}],total:1});
const unauthorized=ApiError.parse({error:{code:'UNAUTHORIZED',message:'Unauthorized'}});
const root=resolve('apps/web/dist');
server=createServer(async(req,res)=>{try{let f=resolve(root,'.'+new URL(req.url,'http://local').pathname);assert.ok(f.startsWith(root+'/'));let data;try{data=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';data=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(f)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
const context=await browser.newContext({viewport:{width:1440,height:1000}});
await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==base){results.errors.push('External request '+u.href);await route.abort();}else await route.continue();});
await context.route('**/api/v1/**',async route=>{const req=route.request(),u=new URL(req.url());results.requests.push(req.method()+' '+u.pathname+u.search);try{assert.equal(req.method(),'GET');let body,status=200;
if(u.pathname==='/api/v1/auth/sessions/current'){body=unauthorized;status=401;}
else if(u.pathname==='/api/v1/public/practitioners/'+id){body=page;}
else if(u.pathname==='/api/v1/public/practitioners/'+id+'/locations'){assert.equal(u.search,'?limit=20&offset=0');body=links;}
else throw Error('Unexpected API '+u.href);
await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
}catch(e){results.errors.push(String(e));await route.abort();}});
const p=await context.newPage();p.setDefaultTimeout(7000);
p.on('pageerror',e=>results.errors.push(String(e)));
p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))results.errors.push('Resource '+r.status()+' '+r.url());});
await p.goto(base+'/public/practitioners/'+id);
await p.getByRole('heading',{name:page.name,level:1,exact:true}).waitFor();
const link=p.getByRole('link',{name:links.items[0].name,exact:true});
assert.equal(await link.getAttribute('href'),'/public/locations/'+links.items[0].id);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await link.focus();
results.capture={route:'/public/practitioners/'+id,role:'guest',viewport:'1440x1000',href:await link.getAttribute('href'),focus:await link.evaluate(e=>({outline:getComputedStyle(e).outlineStyle,color:getComputedStyle(e).color,font:getComputedStyle(e).fontFamily}))};
await p.screenshot({path:'.cache/plan0063/K09e-public-associations-audit.png',fullPage:true});
assert.deepEqual(results.errors,[]);
for(const [path,hash] of Object.entries(manifest.files))assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),hash,path);
results.status='PASS';
}catch(e){results.status='FAIL';results.errors.push(String(e.stack));process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Own minimal capture results\n\n'+fence+'json\n'+JSON.stringify(results,null,2)+'\n'+fence+'\n');console.log(JSON.stringify(results,null,2));}

```


## Own minimal capture results

```json
{
  "status": "PASS",
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101",
    "GET /api/v1/public/practitioners/00000000-0000-4000-8000-000000000101/locations?limit=20&offset=0"
  ],
  "errors": [],
  "realWrites": 0,
  "integrity": {
    "files": 547,
    "digest": "d728965a8582a07838628f708c75e761ca1872641eff89304251fb07e4b1e26f",
    "changedSinceOriginal": [
      "apps/web/src/features/public-places/ui/PublicLocation.stories.js"
    ]
  },
  "capture": {
    "route": "/public/practitioners/00000000-0000-4000-8000-000000000101",
    "role": "guest",
    "viewport": "1440x1000",
    "href": "/public/locations/00000000-0000-4000-8000-000000000400",
    "focus": {
      "outline": "solid",
      "color": "rgb(49, 85, 207)",
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    }
  }
}
```

## Final visual and integrity review
Screenshot viewed via SSH base64 image transport without a VM file copy. Header, public information sections, informational schedule, approved-location card, total1/disabled boundaries and visible blue keyboard focus are readable; no demo private/profile data. Route guest1440x1000, fullPage PNG. Single browser launch (attempt1 ended at schema preflight); no navigation replay.

K09e audit PASS: no remaining production consumers of the three common compatibility components. Historical exports remain intentionally unchanged/source-only where stated. Corrected K09b dependency accepted by coordinator. Exactly two evidence files written by this agent, source547/547 unchanged before/after capture. K10/K19 limitations remain as above.

## Audited source SHA256

fac01c3047e91dc4f791db165c12b9db7b14283aa709fc03ff3886bd82323660  prog/apps/web/src/features/public-associations/ui/PublicAssociationPage.tsx
7988bf7810039fbd8bf2f70f8fb443aba24752fd584ac4b935c34fb9ac111543  prog/apps/web/src/features/public-associations/ui/PublicAssociationLinks.tsx
c336f22340669d38b7baa15794e7996c86ec5dd844b41a8bd0f5cd9b81d328bd  prog/apps/web/src/features/public-associations/ui/PublicPageContent.tsx
de005afadd012439b23a1c46e91cfc60e41763e4a9b7612fd92d8f906b2b04b6  prog/apps/web/src/features/public-associations/ui/PublicPageContent.module.css
9be1bbdc74821407b257755f6ce395e7ce1a7efa83cc9c1585bd80dde9bdf046  prog/apps/web/src/features/public-associations/ui/PublicPractitioner.tsx
6b96418b2e151798a3c078b1771a7fc2371e4d6fb508b6a588d5b1f1d30b7cb1  prog/apps/web/src/features/public-places/ui/PublicLocationContent.tsx
4443f502971b4e57e20dccf03fc3df6ae8423279b39b8c5488892977f57bcc7a  prog/apps/web/src/features/public-places/ui/PublicLocation.stories.js

Final report newline/trailing whitespace: PASS. git -C prog diff --check -- memory/verification/0063-K09e-public-associations-audit.md: PASS (untracked report separately checked above).
