# K15d practitioner city verification

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
All project operations direct ssh taskstree-local with quoted cd command, shell=/bin/sh login=false. Node/formatter/browser through existing Make/Docker only.

## Baseline and scope

Baseline source read before GO_SOURCE; CityPicker.tsx already dirty with onSearch clearing selection, SHA256 d1b5186366a708f91eb22fc4528cad89d9da086393936f06f61c565bceb200f5. This file is unchanged by K15d.
AccountPage.module.css baseline SHA256 1814ef817268c3fe319d77cfccc78a38c5a66e02a89b49b5e482ef0da66d423d retained including temporary legacy city font declaration pending runtime proof.
CityOptions baseline 774c586a04c022f76a8a6a51c0745762952d6ccded6a47900baa0401e93bff12; CitySearchFields 42925a9682e78d3a2be8a2acf3d6fbe3e95523229c81735abc55ccc5d221fb6c; PractitionerCityPanel e300bcc5d7f5a4427b30af9dc3dc581b6cd60d7f5816d55842e42407a267cd54; stories 0ed4f525a4302f00430408965c93b1d6aae1297b5b91864cb60de1734c86ef51.

Scoped changes: PractitionerCityPanel, CitySearchFields, CityOptions, CityPicker.stories.js and new PractitionerCity.module.css. No changes to hooks/model/API/contracts/admin consumers/AccountPage.tsx, common memory/status/graph, dependencies or configuration. K15c activities/services and K12g publication changes belong to parallel owners; protected hash acceptance uses coordinator shared manifest.

Reference read: anthropic/app.js account/profileForm in artifacts/design-round4-2026-11-04/anthropic, ADR0057 and K06 typography evidence. Local typography/spacing/borders use production --tr tokens. No fictional profile fields or city relocation introduced.

## Commands and gate history

Every command below uses ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'.

- hostname && pwd: expected host/cwd confirmed.
- make -C prog sh stdin: pnpm exec prettier --write apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx apps/web/src/features/practitioner-city/ui/CitySearchFields.tsx apps/web/src/features/practitioner-city/ui/CityOptions.tsx apps/web/src/features/practitioner-city/ui/PractitionerCity.module.css apps/web/src/features/practitioner-city/ui/CityPicker.stories.js — PASS.
- git -C prog diff --check — PASS after source stage.
- Shared B04 check1: types PASS; lint FAIL. K15d had two void-expression shorthand callbacks and CitySearchFields 55-line function. Corrected callbacks with block bodies and extracted private SearchFeedback in same file, unchanged props/behavior. Scoped formatter PASS. Coordinator owns retry gate/builds; no independent duplicate checks run.

## Pending acceptance

Browser scenarios, exact inline script, screenshot, compiled builds and computed typography evidence pending shared GATE_READY. Native unload/window-focus remains unverified; do not infer it from synthetic events. K15 publication/readiness and K16 schedule remain separate work.

## Exact browser stage 1 script

B04 check2/web/Storybook PASS; coordinator manifest digest ac6d355d51d0c70ba41f5dc33dfb05cbe64e651382fe023865d62c42eccf3d3f. Execute via direct SSH cd envelope, make -C prog sh stdin node --input-type=module heredoc. All API and external requests intercepted before navigation; unknown aborted.

~~~js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {AccountResponse,AccountListResponse,PractitionerProfileResponse,PractitionerDetailsResponse,CityListResponse,SearchCitiesRequest,SetPractitionerCityRequest,ActivityListResponse,ServiceListResponse,PractitionerScheduleResponse,PublicationResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K15d-practitioner-city.md';
const actor='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000101';
const choices=CityListResponse.parse({items:[{city:{providerPlaceId:'fixture-one',name:'Советск',region:'Калининградская область',countryCode:'ru',timezone:'Europe/Kaliningrad'},selectionToken:'opaque-one'},{city:{providerPlaceId:'fixture-two',name:'Советск',region:'Кировская область',countryCode:'ru',timezone:'Europe/Kirov'},selectionToken:'opaque-two'}]}).items;
const details=PractitionerDetailsResponse.parse({id,name:'Анна Морозова',city:null,editable:true,description:'Описание сохраняется',education:'Образование сохраняется',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[],services:[]});
const activities=ActivityListResponse.parse({items:[]}),services=ServiceListResponse.parse({items:[]}),accounts=AccountListResponse.parse({items:[],total:0}),publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const results=[],computed=[],unknown=[],errors=[],requests=[],mutations=[],servers=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',message:e.message});console.log('FAIL '+name+' '+e.message);}}
async function serve(root){root=resolve(root);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let data;try{data=await readFile(p);}catch{p=root+'/index.html';data=await readFile(p);}res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(p)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port;}
let browser;
try{
const web=await serve('apps/web/dist'),story=await serve('apps/web/dist/storybook');
browser=await chromium.launch({headless:true});
async function scenario(o,fn){
const ctx=await browser.newContext({viewport:{width:1440,height:1000}}),p=await ctx.newPage();p.setDefaultTimeout(6000);
p.on('pageerror',e=>errors.push(e.message));
let current=PractitionerDetailsResponse.parse({...structuredClone(details),...o.profile}),readCalls=0,searchCalls=0,saveCalls=0;
const state={searchMode:'ok',saveMode:'ok',queries:[],saves:[],readMode:o.readMode??'ok'};
const account=AccountResponse.parse({id:o.actor??actor,type:o.admin?'admin':'practitioner',email:'fixture@example.test',status:'active'});
await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method(),send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 if(!path.startsWith('/api/')){if([web,story].includes(u.origin))return route.continue();unknown.push('external '+req.url());return route.abort();}
 requests.push(method+' '+path);
 if(path==='/api/v1/auth/sessions/current'&&method==='GET')return send(account);
 if(path==='/api/v1/admin/accounts/'+actor+'/practitioner'&&method==='GET')return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));
 if((path==='/api/v1/practitioners/mine'||path==='/api/v1/admin/practitioners/'+id+'/details')&&method==='GET'){readCalls++;if(state.readMode==='delay')await new Promise(r=>setTimeout(r,800));if(state.readMode==='error')return send({},503);return send(path.endsWith('/details')?current:PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));}
 if(path==='/api/v1/geography/cities/search'&&method==='POST'){searchCalls++;state.queries.push(SearchCitiesRequest.parse(req.postDataJSON()));if(state.searchMode==='delay')await new Promise(r=>setTimeout(r,800));if(state.searchMode==='error')return send({},503);return send(CityListResponse.parse({items:state.searchMode==='empty'?[]:choices}));}
 if((path==='/api/v1/practitioners/mine/city'||path==='/api/v1/admin/practitioners/'+id+'/city')&&method==='PUT'){saveCalls++;const body=SetPractitionerCityRequest.parse(req.postDataJSON());state.saves.push({path,body});mutations.push({path,body});if(state.saveMode==='delay')await new Promise(r=>setTimeout(r,900));if(state.saveMode==='error')return send({},503);const choice=choices.find(x=>x.selectionToken===body.selectionToken);assert.ok(choice);current=PractitionerDetailsResponse.parse({...current,city:choice.city});return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));}
 if(path==='/api/v1/catalogs/activities'&&method==='GET')return send(activities);
 if(path==='/api/v1/catalogs/services'&&method==='GET')return send(services);
 if(path==='/api/v1/admin/practitioners/'+id+'/schedule'&&method==='GET')return send(PractitionerScheduleResponse.parse({practitionerId:id,name:current.name,city:current.city,schedule:{weekly:[],exceptions:[]}}));
 if(path==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(publication);
 if(path==='/api/v1/admin/accounts'&&method==='GET')return send(accounts);
 unknown.push(method+' '+path);return route.abort();
});
try{await p.goto(o.url??web+(o.admin?'/admin/accounts/'+actor+'/practitioner':'/account'));await fn(p,state,()=>({readCalls,searchCalls,saveCalls}));}finally{await ctx.close();}
}
async function search(p,q='Советск'){await p.getByRole('textbox',{name:'Поиск города',exact:true}).fill(q);await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('radio').first().waitFor();}
async function styles(p,label){const data=await p.locator('[class*="PractitionerCity"]').evaluateAll(els=>{const nodes=[...new Set(els.flatMap(e=>[e,...e.querySelectorAll('input,button,h2,p,legend,strong,[role="alert"],[role="status"]')]))];return nodes.filter(n=>n.getClientRects().length).map(n=>{const s=getComputedStyle(n);return {tag:n.tagName,text:n.textContent?.slice(0,60),type:n.getAttribute('type'),family:s.fontFamily,size:s.fontSize,line:s.lineHeight,color:s.color,outline:s.outlineStyle};});});computed.push({label,data});for(const n of data.filter(x=>x.type!=='radio'))assert.ok(!n.family.includes('Onest'),label+' '+n.tag+' '+n.family);}
await check('self pending, failed profile, retry, city null',()=>scenario({readMode:'delay'},async(p,s)=>{await p.getByText('Загрузка профиля…',{exact:true}).waitFor();await p.getByText('Город пока не указан').waitFor();s.readMode='error';await p.reload();await p.getByText('Не удалось загрузить профиль',{exact:true}).waitFor();await styles(p,'profile error');s.readMode='ok';await p.getByRole('button',{name:'Повторить',exact:true}).click();await p.getByText('Город пока не указан').waitFor();}));
await check('self validation, explicit search, loading, empty, error repeat, selection reset, token save failure retry',()=>scenario({},async(p,s,count)=>{
const query=p.getByRole('textbox',{name:'Поиск города',exact:true}),find=p.getByRole('button',{name:'Найти город',exact:true}),save=p.getByRole('button',{name:'Сохранить город',exact:true});
await query.fill('Со');await find.click();await p.getByText('Введите название города: от 3 до 200 символов',{exact:true}).waitFor();assert.equal(count().searchCalls,0);
await query.fill('я'.repeat(201));await find.click();assert.equal(count().searchCalls,0);
await query.fill('  Советск  ');assert.equal(count().searchCalls,0);s.searchMode='delay';await find.click();await p.getByText('Поиск городов…',{exact:true}).waitFor();assert.equal(await find.isDisabled(),true);await styles(p,'search loading');await p.getByRole('radio').first().waitFor();assert.deepEqual(s.queries[0],{query:'Советск'});
await p.getByRole('radio').first().focus();await p.keyboard.press('ArrowDown');assert.equal(await p.getByRole('radio').nth(1).isChecked(),true);await p.keyboard.press('Space');assert.equal(count().saveCalls,0);await styles(p,'selected and radio keyboard');
await query.fill('Советск новый');assert.equal(await save.isDisabled(),true);assert.equal(await p.getByRole('radio').count(),0);
s.searchMode='empty';await find.click();await p.getByRole('heading',{name:'Города не найдены. Уточните запрос'}).waitFor();await styles(p,'empty');
s.searchMode='error';await find.click();await p.getByRole('alert').waitFor();await styles(p,'search error');const before=count().searchCalls;
s.searchMode='ok';await find.click();await p.getByRole('radio').first().waitFor();assert.equal(count().searchCalls,before+1);await p.getByRole('radio').nth(1).check();
await find.click();assert.equal(await save.isDisabled(),true);await p.getByRole('radio').nth(1).check();
s.saveMode='error';await save.click();await p.getByRole('alert').waitFor();assert.equal(await p.getByRole('radio').nth(1).isChecked(),true);assert.equal(await query.inputValue(),'Советск новый');assert.equal(await save.isEnabled(),true);
s.saveMode='delay';await save.click();assert.equal(await save.isDisabled(),true);assert.equal(await query.isDisabled(),true);assert.equal(await p.getByRole('radio').nth(1).isDisabled(),true);await styles(p,'save pending');
await p.getByText('Город сохранён',{exact:true}).waitFor();assert.equal(await query.inputValue(),'');assert.equal(await p.getByRole('radio').count(),0);assert.equal(await save.isDisabled(),true);await p.getByText('Город: Советск — Кировская область (Europe/Kirov)',{exact:true}).waitFor();assert.deepEqual(s.saves.map(x=>x.body),[{selectionToken:'opaque-two'},{selectionToken:'opaque-two'}]);
const link=p.getByRole('link',{name:'Поиск городов — Geoapify'});assert.equal(await link.getAttribute('href'),'https://www.geoapify.com/');assert.equal(await link.getAttribute('target'),'_blank');assert.equal(await link.getAttribute('rel'),'noreferrer');
await p.getByRole('link',{name:'Сменить пароль',exact:true}).click();await p.waitForURL('**/account/password');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('query-only and selected SPA guard cancel/confirm',()=>scenario({},async(p,s)=>{
const query=p.getByRole('textbox',{name:'Поиск города',exact:true});await query.fill('Советск');
await p.getByRole('link',{name:'Сменить пароль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await query.inputValue(),'Советск');
await search(p);await p.getByRole('radio').first().check();await p.getByRole('link',{name:'Сменить пароль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await p.getByRole('radio').first().isChecked(),true);
await p.getByRole('link',{name:'Сменить пароль',exact:true}).click();await p.getByRole('button',{name:'Уйти без сохранения'}).click();await p.waitForURL('**/account/password');assert.equal(s.saves.length,0);
}));
await check('new actor clean draft',()=>scenario({actor:'00000000-0000-4000-8000-000000000002'},async p=>{assert.equal(await p.getByRole('textbox',{name:'Поиск города',exact:true}).inputValue(),'');assert.equal(await p.getByRole('radio').count(),0);}));
await check('self desktop screenshot, typography and mobile fit',()=>scenario({profile:{name:'Анна Морозова',city:choices[0].city}},async p=>{await search(p);await p.getByRole('radio').first().check();await styles(p,'self desktop');await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:'artifacts/anthropic-migration-0063/K15d-practitioner-city.png',fullPage:true});await p.setViewportSize({width:390,height:844});await styles(p,'self mobile');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}));
await check('admin editable target token and saved feedback',()=>scenario({admin:true},async(p,s)=>{await search(p);await p.getByRole('radio').nth(1).check();await styles(p,'admin editable');await p.getByRole('button',{name:'Сохранить город',exact:true}).click();await p.getByText('Город сохранён',{exact:true}).waitFor();assert.deepEqual(s.saves,[{path:'/api/v1/admin/practitioners/'+id+'/city',body:{selectionToken:'opaque-two'}}]);}));
await check('admin readonly no editor no PUT',()=>scenario({admin:true,profile:{editable:false,city:choices[0].city}},async(p,s)=>{await p.getByText('Аккаунт удалён. Город доступен только для просмотра.').waitFor();assert.equal(await p.getByRole('textbox',{name:'Поиск города',exact:true}).count(),0);assert.equal(await p.getByRole('button',{name:'Сохранить город',exact:true}).count(),0);await styles(p,'admin readonly');assert.equal(s.saves.length,0);}));
await check('admin registration search/selection do not submit; query clear resets city',()=>scenario({admin:true,url:web+'/admin/accounts'},async(p,s)=>{
const form=p.getByRole('form',{name:'Создание аккаунта'});await form.getByRole('combobox',{name:'Тип аккаунта'}).selectOption('practitioner');await search(p);await p.getByRole('radio').first().check();assert.equal(s.saves.length,0);assert.equal(await form.getByRole('alert').count(),0);await p.getByRole('textbox',{name:'Поиск города',exact:true}).fill('');await form.getByRole('button',{name:'Создать аккаунт',exact:true}).click();await form.getByText('Выберите город мастера',{exact:true}).waitFor();assert.equal(s.saves.length,0);await styles(p,'admin registration');
}));
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Practitioner city');assert.equal(stories.length,7);
for(const entry of stories)await check('storybook '+entry.id,()=>scenario({url:story+'/iframe.html?id='+entry.id+'&viewMode=story'},async p=>{const root=p.locator('#storybook-root');await root.waitFor();await p.getByRole('textbox',{name:'Поиск города',exact:true}).waitFor();await styles(p,'story '+entry.name);for(const width of [1440,390]){await p.setViewportSize({width,height:width===390?844:1000});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}if(entry.name==='Loading')assert.equal(await p.getByRole('button',{name:'Найти город',exact:true}).isDisabled(),true);if(entry.name==='Pending Save')assert.equal(await p.getByRole('textbox',{name:'Поиск города',exact:true}).isDisabled(),true);}));
assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);
}finally{await browser?.close();for(const s of servers)await new Promise(r=>s.close(r));await appendFile(report,'\n## Browser stage 1 results\n\n~~~json\n'+JSON.stringify({results,computed,unknown,errors,requests:[...new Set(requests)],mutations},null,2)+'\n~~~\n');}
console.log(JSON.stringify({results,unknown,errors}));

~~~

## Browser stage 1 results

~~~json
{
  "results": [
    {
      "name": "self pending, failed profile, retry, city null",
      "status": "PASS"
    },
    {
      "name": "self validation, explicit search, loading, empty, error repeat, selection reset, token save failure retry",
      "status": "FAIL",
      "message": "Expected values to be strictly equal:\n\nfalse !== true\n"
    },
    {
      "name": "query-only and selected SPA guard cancel/confirm",
      "status": "PASS"
    },
    {
      "name": "new actor clean draft",
      "status": "PASS"
    },
    {
      "name": "self desktop screenshot, typography and mobile fit",
      "status": "PASS"
    },
    {
      "name": "admin editable target token and saved feedback",
      "status": "PASS"
    },
    {
      "name": "admin readonly no editor no PUT",
      "status": "PASS"
    },
    {
      "name": "admin registration search/selection do not submit; query clear resets city",
      "status": "PASS"
    },
    {
      "name": "storybook takeroom-practitioner-city--results",
      "status": "PASS"
    },
    {
      "name": "storybook takeroom-practitioner-city--loading",
      "status": "PASS"
    },
    {
      "name": "storybook takeroom-practitioner-city--empty",
      "status": "PASS"
    },
    {
      "name": "storybook takeroom-practitioner-city--error",
      "status": "PASS"
    },
    {
      "name": "storybook takeroom-practitioner-city--pending-save",
      "status": "PASS"
    },
    {
      "name": "storybook takeroom-practitioner-city--long-content",
      "status": "PASS"
    },
    {
      "name": "storybook takeroom-practitioner-city--editor",
      "status": "PASS"
    }
  ],
  "computed": [
    {
      "label": "profile error",
      "data": []
    },
    {
      "label": "search loading",
      "data": []
    },
    {
      "label": "selected and radio keyboard",
      "data": []
    },
    {
      "label": "empty",
      "data": []
    },
    {
      "label": "search error",
      "data": []
    },
    {
      "label": "self desktop",
      "data": []
    },
    {
      "label": "self mobile",
      "data": []
    },
    {
      "label": "admin editable",
      "data": []
    },
    {
      "label": "admin readonly",
      "data": []
    },
    {
      "label": "admin registration",
      "data": []
    },
    {
      "label": "story Results",
      "data": []
    },
    {
      "label": "story Loading",
      "data": []
    },
    {
      "label": "story Empty",
      "data": []
    },
    {
      "label": "story Error",
      "data": []
    },
    {
      "label": "story Pending Save",
      "data": []
    },
    {
      "label": "story Long Content",
      "data": []
    },
    {
      "label": "story Editor",
      "data": []
    }
  ],
  "unknown": [],
  "errors": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine",
    "POST /api/v1/geography/cities/search",
    "PUT /api/v1/practitioners/mine/city",
    "GET /api/v1/admin/accounts/00000000-0000-4000-8000-000000000001/practitioner",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/details",
    "GET /api/v1/practitioners/00000000-0000-4000-8000-000000000101/publication",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/schedule",
    "PUT /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/city",
    "GET /api/v1/admin/accounts"
  ],
  "mutations": [
    {
      "path": "/api/v1/practitioners/mine/city",
      "body": {
        "selectionToken": "opaque-two"
      }
    },
    {
      "path": "/api/v1/practitioners/mine/city",
      "body": {
        "selectionToken": "opaque-two"
      }
    },
    {
      "path": "/api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/city",
      "body": {
        "selectionToken": "opaque-two"
      }
    }
  ]
}
~~~

## Stage 1 limitation and affected retry

Stage1 computed arrays were empty because generated CSS names did not contain source filename; rejected as evidence. Self retry group had premature enabled-state assertion; stage2 waits for observable enabled/disabled state and records stack on failure. Fourteen other groups passed and are not broadly repeated. Two tool orchestration syntax/API errors occurred before project execution; no browser checks occurred in those calls.

~~~js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {AccountResponse,AccountListResponse,PractitionerProfileResponse,PractitionerDetailsResponse,CityListResponse,SearchCitiesRequest,SetPractitionerCityRequest,ActivityListResponse,ServiceListResponse,PractitionerScheduleResponse,PublicationResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K15d-practitioner-city.md';
const actor='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000101';
const choices=CityListResponse.parse({items:[{city:{providerPlaceId:'fixture-one',name:'Советск',region:'Калининградская область',countryCode:'ru',timezone:'Europe/Kaliningrad'},selectionToken:'opaque-one'},{city:{providerPlaceId:'fixture-two',name:'Советск',region:'Кировская область',countryCode:'ru',timezone:'Europe/Kirov'},selectionToken:'opaque-two'}]}).items;
const details=PractitionerDetailsResponse.parse({id,name:'Анна Морозова',city:null,editable:true,description:'Описание сохраняется',education:'Образование сохраняется',contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[],services:[]});
const activities=ActivityListResponse.parse({items:[]}),services=ServiceListResponse.parse({items:[]}),accounts=AccountListResponse.parse({items:[],total:0}),publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const results=[],computed=[],unknown=[],errors=[],requests=[],mutations=[],servers=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',message:e.stack});console.log('FAIL '+name+' '+e.message);}}
async function serve(root){root=resolve(root);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let data;try{data=await readFile(p);}catch{p=root+'/index.html';data=await readFile(p);}res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(p)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port;}
let browser;
try{
const web=await serve('apps/web/dist'),story=await serve('apps/web/dist/storybook');
browser=await chromium.launch({headless:true});
async function scenario(o,fn){
const ctx=await browser.newContext({viewport:{width:1440,height:1000}}),p=await ctx.newPage();p.setDefaultTimeout(6000);
p.on('pageerror',e=>errors.push(e.message));
let current=PractitionerDetailsResponse.parse({...structuredClone(details),...o.profile}),readCalls=0,searchCalls=0,saveCalls=0;
const state={searchMode:'ok',saveMode:'ok',queries:[],saves:[],readMode:o.readMode??'ok'};
const account=AccountResponse.parse({id:o.actor??actor,type:o.admin?'admin':'practitioner',email:'fixture@example.test',status:'active'});
await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method(),send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 if(!path.startsWith('/api/')){if([web,story].includes(u.origin))return route.continue();unknown.push('external '+req.url());return route.abort();}
 requests.push(method+' '+path);
 if(path==='/api/v1/auth/sessions/current'&&method==='GET')return send(account);
 if(path==='/api/v1/admin/accounts/'+actor+'/practitioner'&&method==='GET')return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));
 if((path==='/api/v1/practitioners/mine'||path==='/api/v1/admin/practitioners/'+id+'/details')&&method==='GET'){readCalls++;if(state.readMode==='delay')await new Promise(r=>setTimeout(r,800));if(state.readMode==='error')return send({},503);return send(path.endsWith('/details')?current:PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));}
 if(path==='/api/v1/geography/cities/search'&&method==='POST'){searchCalls++;state.queries.push(SearchCitiesRequest.parse(req.postDataJSON()));if(state.searchMode==='delay')await new Promise(r=>setTimeout(r,800));if(state.searchMode==='error')return send({},503);return send(CityListResponse.parse({items:state.searchMode==='empty'?[]:choices}));}
 if((path==='/api/v1/practitioners/mine/city'||path==='/api/v1/admin/practitioners/'+id+'/city')&&method==='PUT'){saveCalls++;const body=SetPractitionerCityRequest.parse(req.postDataJSON());state.saves.push({path,body});mutations.push({path,body});if(state.saveMode==='delay')await new Promise(r=>setTimeout(r,900));if(state.saveMode==='error')return send({},503);const choice=choices.find(x=>x.selectionToken===body.selectionToken);assert.ok(choice);current=PractitionerDetailsResponse.parse({...current,city:choice.city});return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));}
 if(path==='/api/v1/catalogs/activities'&&method==='GET')return send(activities);
 if(path==='/api/v1/catalogs/services'&&method==='GET')return send(services);
 if(path==='/api/v1/admin/practitioners/'+id+'/schedule'&&method==='GET')return send(PractitionerScheduleResponse.parse({practitionerId:id,name:current.name,city:current.city,schedule:{weekly:[],exceptions:[]}}));
 if(path==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(publication);
 if(path==='/api/v1/admin/accounts'&&method==='GET')return send(accounts);
 unknown.push(method+' '+path);return route.abort();
});
try{await p.goto(o.url??web+(o.admin?'/admin/accounts/'+actor+'/practitioner':'/account'));await fn(p,state,()=>({readCalls,searchCalls,saveCalls}));}finally{await ctx.close();}
}
async function search(p,q='Советск'){await p.getByRole('textbox',{name:'Поиск города',exact:true}).fill(q);await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('radio').first().waitFor();}
async function styles(p,label){
const data=await p.evaluate(()=>{
const heading=[...document.querySelectorAll('h2')].find(n=>n.textContent==='Изменить город'||n.textContent==='Профиль мастера');
let root=heading?.parentElement?.parentElement;
if(!root){const l=[...document.querySelectorAll('label')].find(n=>n.textContent==='Поиск города');root=l?.parentElement?.parentElement;}
if(!root){const e=[...document.querySelectorAll('[role="alert"]')].find(n=>n.textContent.includes('Не удалось загрузить профиль'));root=e?.parentElement;}
return root?[root,...root.querySelectorAll('*')].filter(n=>n.getClientRects().length).map(n=>{const s=getComputedStyle(n);return {tag:n.tagName,text:n.textContent?.slice(0,45),type:n.getAttribute('type'),family:s.fontFamily,size:s.fontSize,line:s.lineHeight,color:s.color,outline:s.outlineStyle,outlineWidth:s.outlineWidth};}):[];
});assert.ok(data.length>0,label+' missing root');computed.push({label,data});for(const n of data)assert.ok(!n.family.includes('Onest'),label+' '+n.tag+' '+n.family);
}
await check('affected self save failure retry pending reset guard clean',()=>scenario({},async(p,s)=>{
 await search(p);const save=p.getByRole('button',{name:'Сохранить город',exact:true}),query=p.getByRole('textbox',{name:'Поиск города',exact:true});
 await p.getByRole('radio').nth(1).check();s.saveMode='error';await save.click();await p.getByRole('alert').waitFor();await p.locator('button:enabled').filter({hasText:'Сохранить город'}).waitFor();assert.equal(await p.getByRole('radio').nth(1).isChecked(),true);assert.equal(await query.inputValue(),'Советск');
 await styles(p,'self error selected');await p.getByRole('link',{name:'Сменить пароль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();
 s.saveMode='delay';await save.click();await p.waitForFunction(()=>document.querySelector('input[autocomplete="off"]')?.disabled===true);assert.equal(await save.isDisabled(),true);assert.equal(await p.getByRole('radio').nth(1).isDisabled(),true);await styles(p,'self save pending');
 await p.getByText('Город сохранён',{exact:true}).waitFor();assert.equal(await query.inputValue(),'');assert.equal(await p.getByRole('radio').count(),0);assert.equal(await save.isDisabled(),true);assert.deepEqual(s.saves.map(x=>x.body),[{selectionToken:'opaque-two'},{selectionToken:'opaque-two'}]);await styles(p,'self success');await p.getByText('Город: Советск — Кировская область (Europe/Kirov)',{exact:true}).waitFor();
 await p.getByRole('link',{name:'Сменить пароль',exact:true}).click();await p.waitForURL('**/account/password');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('real computed self error loading empty and keyboard focus',()=>scenario({readMode:'error'},async(p,s)=>{
 await p.getByText('Не удалось загрузить профиль',{exact:true}).waitFor();await styles(p,'self profile error');s.readMode='delay';await p.getByRole('button',{name:'Повторить',exact:true}).click();await p.getByRole('textbox',{name:'Поиск города',exact:true}).waitFor();
 s.searchMode='delay';const query=p.getByRole('textbox',{name:'Поиск города',exact:true});await query.fill('Советск');await query.press('Tab');await styles(p,'search button keyboard focus');await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByText('Поиск городов…',{exact:true}).waitFor();await styles(p,'search loading');await p.getByRole('radio').first().waitFor();await p.getByRole('radio').first().focus();await p.keyboard.press('ArrowDown');assert.equal(await p.getByRole('radio').nth(1).isChecked(),true);await styles(p,'radio keyboard focus');
 s.searchMode='empty';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('heading',{name:'Города не найдены. Уточните запрос'}).waitFor();await styles(p,'empty');
 s.searchMode='error';await p.getByRole('button',{name:'Найти город',exact:true}).click();await p.getByRole('alert').waitFor();await styles(p,'search error');
}));
await check('real computed admin editable readonly',async()=>{
 await scenario({admin:true},async p=>{await search(p);await p.getByRole('radio').first().check();await styles(p,'admin selected');});
 await scenario({admin:true,profile:{editable:false}},async p=>{await p.getByText('Аккаунт удалён. Город доступен только для просмотра.').waitFor();await styles(p,'admin readonly');});
});
assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);
}finally{await browser?.close();for(const s of servers)await new Promise(r=>s.close(r));await appendFile(report,'\n## Browser stage 2 affected results\n\n~~~json\n'+JSON.stringify({results,computed,unknown,errors,requests:[...new Set(requests)],mutations},null,2)+'\n~~~\n');}
console.log(JSON.stringify({results,unknown,errors}));

~~~

## Browser stage 2 affected results

~~~json
{
  "results": [
    {
      "name": "affected self save failure retry pending reset guard clean",
      "status": "PASS"
    },
    {
      "name": "real computed self error loading empty and keyboard focus",
      "status": "PASS"
    },
    {
      "name": "real computed admin editable readonly",
      "status": "PASS"
    }
  ],
  "computed": [
    {
      "label": "self error selected",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "FIELDSET",
          "text": "Результаты поиска городаСоветскКалининградска",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LEGEND",
          "text": "Результаты поиска города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Калининградская область (Europe/Kaliningrad)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Кировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "✓Выбран город: Советск — Кировская область (E",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "✓",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Кировская область (Eu",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Кировская область (Eu",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "!HTTP 503",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "!",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(179, 67, 64)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "HTTP 503",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "HTTP 503",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "self save pending",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "FIELDSET",
          "text": "Результаты поиска городаСоветскКалининградска",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LEGEND",
          "text": "Результаты поиска города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Калининградская область (Europe/Kaliningrad)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Кировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "✓Выбран город: Советск — Кировская область (E",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "✓",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Кировская область (Eu",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Кировская область (Eu",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "self success",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород: Советск — ",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород: Советск — ",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город: Советск — Кировская область (Europe/Ki",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "✓Город сохранён",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "✓",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Город сохранён",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Город сохранён",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "self profile error",
      "data": [
        {
          "tag": "DIV",
          "text": "!Не удалось загрузить профильПовторить",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "!Не удалось загрузить профильПовторить",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "!",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(179, 67, 64)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Не удалось загрузить профильПовторить",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Не удалось загрузить профиль",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Повторить",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Повторить",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "search button keyboard focus",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "solid",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "search loading",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Поиск городов…",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "radio keyboard focus",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "FIELDSET",
          "text": "Результаты поиска городаСоветскКалининградска",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LEGEND",
          "text": "Результаты поиска города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Калининградская область (Europe/Kaliningrad)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "solid",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Кировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "✓Выбран город: Советск — Кировская область (E",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "✓",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Кировская область (Eu",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Кировская область (Eu",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "empty",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Города не найдены. Уточните запрос",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Города не найдены. Уточните запрос",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Города не найдены. Уточните запрос",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "26px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "FIELDSET",
          "text": "Результаты поиска города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LEGEND",
          "text": "Результаты поиска города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "search error",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "!HTTP 503",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "!",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(179, 67, 64)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "HTTP 503",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "HTTP 503",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(119, 119, 119)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "admin selected",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Изменить городПоиск городаНайти городВыберите",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Изменить город",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск городаНайти городВыберите город из резу",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "Поиск города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "line": "22.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Найти город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Выберите город из результатов. Регион помогае",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "FIELDSET",
          "text": "Результаты поиска городаСоветскКалининградска",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LEGEND",
          "text": "Результаты поиска города",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "13px",
          "line": "19.5px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКалининградская область (Europe/Kalini",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Калининградская область (Europe/Kaliningrad)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "LABEL",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "INPUT",
          "text": "",
          "type": "radio",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "СоветскКировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "STRONG",
          "text": "Советск",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "Кировская область (Europe/Kirov)",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "✓Выбран город: Советск — Калининградская обла",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "✓",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Калининградская облас",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Выбран город: Советск — Калининградская облас",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(36, 97, 59)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "A",
          "text": "Поиск городов — Geoapify",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "12px",
          "line": "19.2px",
          "color": "rgb(49, 85, 207)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "BUTTON",
          "text": "Сохранить город",
          "type": "button",
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "21px",
          "color": "rgb(255, 255, 255)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    },
    {
      "label": "admin readonly",
      "data": [
        {
          "tag": "DIV",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SECTION",
          "text": "Профиль мастераАнна МорозоваГород пока не ука",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "H2",
          "text": "Профиль мастера",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "20px",
          "line": "27px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Анна Морозова",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(36, 36, 36)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "P",
          "text": "Город пока не указан",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "iАккаунт удалён. Город доступен только для пр",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "SPAN",
          "text": "i",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Аккаунт удалён. Город доступен только для про",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        },
        {
          "tag": "DIV",
          "text": "Аккаунт удалён. Город доступен только для про",
          "type": null,
          "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "line": "22.4px",
          "color": "rgb(89, 89, 89)",
          "outline": "none",
          "outlineWidth": "3px"
        }
      ]
    }
  ],
  "unknown": [],
  "errors": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine",
    "POST /api/v1/geography/cities/search",
    "PUT /api/v1/practitioners/mine/city",
    "GET /api/v1/admin/accounts/00000000-0000-4000-8000-000000000001/practitioner",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/details",
    "GET /api/v1/practitioners/00000000-0000-4000-8000-000000000101/publication",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/schedule"
  ],
  "mutations": [
    {
      "path": "/api/v1/practitioners/mine/city",
      "body": {
        "selectionToken": "opaque-two"
      }
    },
    {
      "path": "/api/v1/practitioners/mine/city",
      "body": {
        "selectionToken": "opaque-two"
      }
    }
  ]
}
~~~

## Final acceptance and limits

Stage1: 14 groups PASS; affected combined self group failed a premature assertion during asynchronous mutation state transition. Earlier validation/trim/explicit search/loading/empty/same-query retry/radio keyboard/selection-reset actions reached their recorded steps. Stage2: all 3 targeted groups PASS, including self error→retry/pending/success/reset/clean guard and nonempty computed matrices. No product changes followed B04 freeze. Two pre-execution orchestration errors did not run project/browser code.

All observed API requests were handled by the explicit script allowlist. Unknown/external requests=0, page JavaScript errors=0 in both completed stages. Self PUTs and admin PUT are in-memory only and contain exactly selectionToken; no backend forwarding, real account creation, Geoapify call, seed or DB access. Full admin composition read dependencies are listed in requests above. Registration Search/selection did not submit; clearing query restored required-city validation before account mutation.

Computed evidence under real app ThemeProvider: self/admin input15/22.5px, button14/21px, headings20/27px, radio inherited16/24px, legend13/19.5px; every sampled visible city descendant uses selected system family, no Onest. Actual keyboard tab/radio focus styles are captured in stage2. Error, readonly, loading, selected, save pending/success and empty states sampled. Stage1 empty computed arrays are explicitly NOT evidence.

Screenshot artifacts/anthropic-migration-0063/K15d-practitioner-city.png captured actual /account at desktop viewport1440×1000 (full-page image), viewed via SSH base64 image transport without CLI file copies. Readable section hierarchy, restrained borders, generous spacing and blue primary actions agree with the round4 account/profile reference; no overlay/clipping visible. Self390×844 and seven Storybook views at1440/390 had no horizontal page overflow, including long city/region story.

AccountPage.module.css legacy font wrapper retained unchanged by coordinator decision after computed evidence; removing/rebuilding it deferred to K19. Do not claim wrapper removal Done. Very long saved profile name/timezone on actual account, exhaustive resource/console auditing, native unload/native window focus, and all adjacent calendar/content/service flows are not independently verified here. Preserved source/hooks are not runtime acceptance of those adjacent features. Publication/readiness remains a separate K15 remainder; schedule K16.

No commit/push/reset/restore/clean, dependency/config/API/contracts/DB changes. Existing CityPicker callback dirty baseline retained. Report/PNG only post-freeze writes; source frozen on B04.

Final hygiene through make -C prog sh inline Node: B04 manifest 508/508 unchanged; scoped six text files newline/trailing whitespace PASS. Compared SHA256 of every manifest file; checked endsWith newline and trailing-space regex on all six changed text files. git -C prog diff --check follows.
