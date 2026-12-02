# K06f — WorkspacePage and dirty guard

Verified host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. Every project action direct SSH taskstree-local, shell=/bin/sh login=false. Node/browser through Make/Docker. Source limited to four scoped TSX/CSS; SOURCE_READY sent; shared B06 gate PASS. No stories, contracts, API, AppLayout, App.tsx/theme/global CSS, CityRestoreStatus or exports changed by this task.

## Bounded consumer review
18 route consumers: associations; admin activities/equipment/services/accounts/practitioner; room/editor/schedule/rental terms; location schedules; booking/details/bookings; practitioner schedule; owner/practitioner calendars. Only calendars use wide. Other consumers use default content. No runtime form-width consumer found. UnsavedChangesProvider historical stories found in practitioner-editor, room-schedule, room-rental-terms, location-editor, edit-holding, room-editor, practitioner-city, publication, practitioner-schedule. No direct WorkspacePage stories found in bounded src search. Stories remain unchanged.

## Source review
WorkspacePage retains children, width default content, content1100/form560/wide unconstrained and a single main beneath AppLayout div#page-content. Main retains flex column/gap. Structural compatibility selectors use zero specificity so accepted consumer classes retain their own geometry (RoomForm max-width760/fieldset10px) and typography. Legacy Heading selectors specifically target tt-heading, while classed accepted headings retain their fonts. Base font applies locally, not to the whole shell.

Registry/provider order, useBlocker pathname/search comparison (hash-only ignored), useBeforeUnload dirty preventDefault, stay reset/discard proceed only when blocked all unchanged. Modal handles focus/Escape/close. Discard has no save/registry mutation. Native browser unload and native session focus are not claimed; K19 retains them. Form width verified separately below on actual SSR output; no runtime form-width route exists.

## Preserved read-only SHA256 at SOURCE_READY
~~~text
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d shared/navigation/unsaved-changes-context.ts
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb shared/navigation/UnsavedChangesRegistryProvider.tsx
ff53b6497957c8719c8c2744a5d1488a950e43252aa241d560d6e89f65742ed3 shared/public-city/CityRestoreStatus.tsx
37c8c98a850afdf27273eb86f04ecc98aa7141c14816e2f2d62eeea11904220c shared/public-city/index.ts
f1e0a252fdd37a9d9197759ec2c6ea363b9f3abd842b85db2389f2353ca6267c app/AppLayout.tsx
7835f87ee44d0d5834fb4aba1057ec9ade6cf97e7cea5087d89f661cb2d3735b shared/ui/Modal.tsx
f054f124cc7f27bfdcfb217dd399f49ff26a3599656411e2760cd43f5892bc9e pages/room-editor/ui/RoomEditorPage.tsx
d9297be3cf390d10c1772a0441afe610412b09ebc0281a4742b5c2ea69c19c54 features/room-editor/ui/RoomForm.tsx
~~~
Paths above relative to prog/apps/web/src. K13a/b/c and other B06 owners legitimately change their own consumers; their diffs are not attributed to K06f. Shared frozen revision will be recorded after coordinator gate.

## Full inline browser probe
Executed only after GO_BROWSER, via direct SSH cd root and make -C prog sh stdin, node --input-type=module. No harness file created. All API intercepted before navigation; fixtures parse current schemas; unexpected API abort+fail; save requests forbidden.

~~~js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,RoomResponse,EquipmentListResponse,OwnerCalendarResponse,AdminActivityListResponse,AssociationListResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K06f-shared.md';
const require=createRequire(resolve('apps/web/package.json')), {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],traffic=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const equipment=EquipmentListResponse.parse({items:[{id:id(10),name:'Массажный стол'},{id:id(11),name:'Кресло'}]});
const room=RoomResponse.parse({id:id(1),locationId:id(7),name:'Кабинет массажа',description:'Светлая комната',equipment:equipment.items});
const calendar=OwnerCalendarResponse.parse({locationId:id(7),locationName:'Локация',timezone:'Europe/Moscow',rooms:[{id:id(1),title:'Кабинет массажа'}],events:[]});
const catalog=AdminActivityListResponse.parse({items:[{id:id(10),name:'Массаж',visible:true}]});
const associations=AssociationListResponse.parse({items:[],total:0});
const respond=(r,data)=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}}),origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
async function open(path,role='owner',width=1440,story=false){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}}),p=await context.newPage();p.setDefaultTimeout(10000);
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)resources.push([r.status(),r.url()]);});
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url()),method=r.request().method();
  if(u.pathname.startsWith('/api/v1/')){
   traffic.push({method,path:u.pathname+u.search});
   if(method==='GET'&&!story){
    if(u.pathname==='/api/v1/auth/sessions/current')return respond(r,AccountResponse.parse({id:id(3),type:role,status:'active',email:'fixture@example.test'}));
    if(u.pathname==='/api/v1/catalogs/equipment')return respond(r,equipment);
    if(u.pathname==='/api/v1/rooms/'+id(1))return respond(r,room);
    if(u.pathname==='/api/v1/locations/'+id(7)+'/calendar')return respond(r,calendar);
    if(u.pathname==='/api/v1/admin/catalogs/activities')return respond(r,catalog);
    if(u.pathname==='/api/v1/associations')return respond(r,associations);
   }
   unexpected.push(method+' '+u.href);return r.abort();
  }
  if([origin,storyOrigin].includes(u.origin))return r.continue();
  unexpected.push(method+' '+u.href);return r.abort();
 });
 await p.goto((story?storyOrigin:origin)+path);return {context,p};
}
const guard=p=>p.getByRole('dialog',{name:'Есть несохранённые изменения',exact:true});
const trigger=p=>p.getByRole('link',{name:'Безопасность',exact:true});
async function layout(p){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(await p.locator('main').count(),1);
 assert.equal(await p.locator('main main').count(),0);
 assert.equal(await p.locator('#page-content').count(),1);
 const s=await p.locator('main').evaluate(e=>{const c=getComputedStyle(e),base=getComputedStyle(e.parentElement);return {font:base.fontFamily,size:base.fontSize,color:base.color,width:e.parentElement.getBoundingClientRect().width,maxWidth:base.maxWidth,padding:c.padding};});
 assert.ok(s.font.includes('Segoe UI'));assert.equal(s.size,'16px');assert.equal(s.color,'rgb(36, 36, 36)');return s;
}
async function openGuard(p){await trigger(p).focus();await trigger(p).press('Enter');await guard(p).waitFor();}
async function unchanged(p,url){assert.equal(p.url(),url);assert.equal(await p.locator('#room-name').inputValue(),'Несохранённая комната');assert.equal(await trigger(p).evaluate(e=>e===document.activeElement),true);}
try {
 for(const width of [1440,390]){
  const {context,p}=await open('/rooms/'+id(1)+'/edit?probe=k06f','owner',width);await p.locator('#room-name').waitFor();const original=p.url();
  const base=await layout(p);assert.equal(base.maxWidth,'1100px');
  const own=await p.locator('form[aria-label="Комната"]').evaluate(e=>({max:getComputedStyle(e).maxWidth,font:getComputedStyle(e).fontFamily}));
  assert.equal(own.max,'760px');assert.ok(own.font.includes('Segoe UI'));
  assert.equal(await p.getByRole('heading',{level:1}).evaluate(e=>getComputedStyle(e).fontSize),width===390?'27px':'37px');
  assert.equal(await p.locator('fieldset').evaluate(e=>getComputedStyle(e).borderRadius),'10px');
  await p.locator('#room-name').fill('Несохранённая комната');await p.evaluate(()=>window.__k06fMarker='same-document');
  await openGuard(p);
  const dialog=guard(p),buttons=dialog.getByRole('button');assert.equal(await buttons.count(),3);
  await buttons.last().focus();await p.keyboard.press('Tab');assert.equal(await buttons.first().evaluate(e=>e===document.activeElement),true);
  await p.keyboard.press('Shift+Tab');assert.equal(await buttons.last().evaluate(e=>e===document.activeElement),true);
  const visual=await dialog.evaluate(e=>{const c=getComputedStyle(e),body=getComputedStyle(e.querySelector('p')),title=getComputedStyle(e.querySelector('h2'));return {font:c.fontFamily,color:c.color,size:c.fontSize,body:{font:body.fontFamily,size:body.fontSize,line:body.lineHeight,color:body.color},title:{size:title.fontSize,weight:title.fontWeight},bounds:{width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}};});
  assert.ok(visual.font.includes('Segoe UI'));assert.equal(visual.size,'16px');assert.equal(visual.body.line,'24px');assert.equal(visual.body.color,'rgb(113, 113, 113)');assert.equal(visual.title.weight,'650');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  for(const button of await buttons.all()){assert.equal(await button.isVisible(),true);await button.scrollIntoViewIfNeeded();assert.equal(await button.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}),true);}
  await dialog.screenshot({path:'.cache/plan0063/K06f-shared-'+(width===390?'narrow':'desktop')+'.png'});
  await p.screenshot({path:'.cache/plan0063/K06f-shared-'+(width===390?'narrow':'desktop')+'.png',fullPage:true});
  await p.keyboard.press('Escape');await guard(p).waitFor({state:'hidden'});await unchanged(p,original);
  await openGuard(p);await guard(p).getByRole('button',{name:'Закрыть',exact:true}).click();await unchanged(p,original);
  await openGuard(p);await guard(p).getByRole('button',{name:'Остаться и продолжить',exact:true}).click();await unchanged(p,original);
  await openGuard(p);await guard(p).getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.waitForURL(origin+'/account/password');await p.getByRole('heading',{level:1}).waitFor();
  assert.equal(await p.evaluate(()=>window.__k06fMarker),'same-document');assert.equal(await guard(p).count(),0);
  results.push({dirtyGuard:'Escape/close/stay/reopen/discard/focus trap+restore/SPA no save PASS',width,base,own,visual});
  await context.close();
 }
 const clean=await open('/rooms/'+id(1)+'/edit');await clean.p.locator('#room-name').waitFor();await trigger(clean.p).click();await clean.p.waitForURL(origin+'/account/password');assert.equal(await guard(clean.p).count(),0);await clean.context.close();results.push('clean shell SPA navigation PASS');
 for(const [path,role,heading,widthType] of [
  ['/locations/'+id(7)+'/calendar?date=2026-11-05&view=day','owner','Календарь локации: Локация','wide'],
  ['/admin/catalogs/activities','admin','Профессиональные деятельности','content'],
  ['/associations','owner','Заявки и связи','content'],
 ])for(const width of [1440,390]){
  const {context,p}=await open(path,role,width);await p.getByRole('heading',{level:1,name:heading,exact:true}).waitFor();await p.getByRole('heading',{level:1,name:heading,exact:true}).scrollIntoViewIfNeeded();const s=await layout(p);
  assert.equal(s.maxWidth,widthType==='wide'?'none':'1100px');assert.equal(await p.locator('[data-width="'+widthType+'"]').count(),1);
  if(path.includes('activities')){await p.getByRole('list',{name:heading,exact:true}).waitFor();await p.getByRole('button',{name:'Переименовать Массаж',exact:true}).focus();assert.equal(await p.getByRole('button',{name:'Переименовать Массаж',exact:true}).evaluate(e=>e===document.activeElement),true);}
  results.push({smoke:path,width,layout:s});await context.close();
 }
 const index=JSON.parse(await readFile(root+'/index.json','utf8')),story=Object.values(index.entries).find(e=>e.title==='TakeRoom/RoomEditor'&&e.name==='Filled');assert.ok(story);
 for(const width of [1440,390]){
  const {context,p}=await open('/iframe.html?id='+story.id+'&viewMode=story','owner',width,true);await p.locator('#room-name').waitFor();await p.locator('#room-name').fill('Новый черновик');
  await p.locator('#storybook-root').getByRole('link',{name:'Проверить переход',exact:true}).click();await guard(p).waitFor();await guard(p).getByRole('button',{name:'Остаться и продолжить',exact:true}).click();assert.equal(await p.locator('#room-name').inputValue(),'Новый черновик');
  await p.locator('#storybook-root').getByRole('link',{name:'Проверить переход',exact:true}).click();await guard(p).getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.locator('#storybook-root').getByRole('heading',{name:'Переход выполнен',exact:true}).waitFor();results.push({story:story.id,width,result:'dirty stay/discard PASS'});await context.close();
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.ok(traffic.every(t=>t.method==='GET'));results.push('AGGREGATE PASS');
} catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile(report,'\n## Browser attempt results\n~~~json\n'+JSON.stringify({results,unexpected,errors,resources,traffic},null,2)+'\n~~~\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}
~~~

## Browser attempt results
~~~json
{
  "results": [
    {
      "dirtyGuard": "Escape/close/stay/reopen/discard/focus trap+restore/SPA no save PASS",
      "width": 1440,
      "base": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 1100,
        "maxWidth": "1100px",
        "padding": "32px"
      },
      "own": {
        "max": "760px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
      },
      "visual": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "size": "16px",
        "body": {
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)"
        },
        "title": {
          "size": "25px",
          "weight": "650"
        },
        "bounds": {
          "width": 630,
          "height": 282
        }
      }
    },
    {
      "FAIL": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\nfalse !== true\n\n    at unchanged (file:///workspace/[eval1]:56:147)\n    at async file:///workspace/[eval1]:76:77"
    }
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "traffic": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    }
  ]
}
~~~

## Browser attempt results
~~~json
{
  "results": [
    {
      "dirtyGuard": "Escape/close/stay/reopen/discard/focus trap+restore/SPA no save PASS",
      "width": 390,
      "base": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 358,
        "maxWidth": "1100px",
        "padding": "16px"
      },
      "own": {
        "max": "760px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
      },
      "visual": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "size": "16px",
        "body": {
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "line": "24px",
          "color": "rgb(113, 113, 113)"
        },
        "title": {
          "size": "22px",
          "weight": "650"
        },
        "bounds": {
          "width": 354,
          "height": 349
        }
      }
    },
    "clean shell SPA navigation PASS",
    {
      "smoke": "/locations/00000000-0000-4000-8000-000000000007/calendar?date=2026-11-05&view=day",
      "width": 1440,
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 1136,
        "maxWidth": "none",
        "padding": "32px"
      }
    },
    {
      "smoke": "/locations/00000000-0000-4000-8000-000000000007/calendar?date=2026-11-05&view=day",
      "width": 390,
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 358,
        "maxWidth": "none",
        "padding": "16px"
      }
    },
    {
      "smoke": "/admin/catalogs/activities",
      "width": 1440,
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 1100,
        "maxWidth": "1100px",
        "padding": "32px"
      }
    },
    {
      "smoke": "/admin/catalogs/activities",
      "width": 390,
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 358,
        "maxWidth": "1100px",
        "padding": "16px"
      }
    },
    {
      "smoke": "/associations",
      "width": 1440,
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 1100,
        "maxWidth": "1100px",
        "padding": "32px"
      }
    },
    {
      "smoke": "/associations",
      "width": 390,
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "color": "rgb(36, 36, 36)",
        "width": 358,
        "maxWidth": "1100px",
        "padding": "16px"
      }
    },
    {
      "story": "takeroom-roomeditor--filled",
      "width": 1440,
      "result": "dirty stay/discard PASS"
    },
    {
      "story": "takeroom-roomeditor--filled",
      "width": 390,
      "result": "dirty stay/discard PASS"
    },
    "AGGREGATE PASS"
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "traffic": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/calendar?start=2026-11-05T00%3A00%3A00.000Z&end=2026-11-06T00%3A00%3A00.000Z"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/calendar?start=2026-11-04T21%3A00%3A00.000Z&end=2026-11-05T21%3A00%3A00.000Z"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/calendar?start=2026-11-05T00%3A00%3A00.000Z&end=2026-11-06T00%3A00%3A00.000Z"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/calendar?start=2026-11-04T21%3A00%3A00.000Z&end=2026-11-05T21%3A00%3A00.000Z"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/admin/catalogs/activities"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/admin/catalogs/activities"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    },
    {
      "method": "GET",
      "path": "/api/v1/associations?limit=20&offset=0"
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current"
    }
  ]
}
~~~

## Actual form-width component probe
~~~json
{
  "results": [
    {
      "width": 1440,
      "data": {
        "maxWidth": "560px",
        "width": 560,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "mains": 1,
        "nested": 0,
        "padding": "32px",
        "heading": "37px"
      },
      "result": "Actual WorkspacePage SSR width=form under real provider with built CSS PASS"
    },
    {
      "width": 390,
      "data": {
        "maxWidth": "560px",
        "width": 390,
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "16px",
        "mains": 1,
        "nested": 0,
        "padding": "16px",
        "heading": "27px"
      },
      "result": "Actual WorkspacePage SSR width=form under real provider with built CSS PASS"
    }
  ],
  "unexpected": [],
  "errors": []
}
~~~

## Shared gate and final scope
Coordinator B06: make -C prog check (check2), make -C prog sh stdin pnpm --filter @app/web run build and pnpm --filter @app/web run storybook:build PASS. Frozen manifest .cache/plan0063/B06-source-sha256.json: 524 files, digest 1f08ac46d4da740c4ef01fe5dd5f30eb3299fbe5ce66c47cd7b97a819b2652b1. These gates were shared, not independently repeated.

## Attempt history and final execution
Attempt1 passed the complete desktop dirty group, then narrow immediate focus assertion after Escape failed. URL/input were preserved; there were no API/JS/resource failures. Attempt2 added a bounded observable focus wait (React cleanup completion) and skipped the already passed desktop group. It passed narrow lifecycle and all remaining consumer/story groups. No source changes or gate reruns. Failure count1; no product defect inferred from the premature assertion. Exact final second probe follows; attempt1 code above remains as history.

~~~js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,RoomResponse,EquipmentListResponse,OwnerCalendarResponse,AdminActivityListResponse,AssociationListResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K06f-shared.md';
const require=createRequire(resolve('apps/web/package.json')), {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],traffic=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const equipment=EquipmentListResponse.parse({items:[{id:id(10),name:'Массажный стол'},{id:id(11),name:'Кресло'}]});
const room=RoomResponse.parse({id:id(1),locationId:id(7),name:'Кабинет массажа',description:'Светлая комната',equipment:equipment.items});
const calendar=OwnerCalendarResponse.parse({locationId:id(7),locationName:'Локация',timezone:'Europe/Moscow',rooms:[{id:id(1),title:'Кабинет массажа'}],events:[]});
const catalog=AdminActivityListResponse.parse({items:[{id:id(10),name:'Массаж',visible:true}]});
const associations=AssociationListResponse.parse({items:[],total:0});
const respond=(r,data)=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}}),origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
async function open(path,role='owner',width=1440,story=false){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000}}),p=await context.newPage();p.setDefaultTimeout(10000);
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)resources.push([r.status(),r.url()]);});
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url()),method=r.request().method();
  if(u.pathname.startsWith('/api/v1/')){
   traffic.push({method,path:u.pathname+u.search});
   if(method==='GET'&&!story){
    if(u.pathname==='/api/v1/auth/sessions/current')return respond(r,AccountResponse.parse({id:id(3),type:role,status:'active',email:'fixture@example.test'}));
    if(u.pathname==='/api/v1/catalogs/equipment')return respond(r,equipment);
    if(u.pathname==='/api/v1/rooms/'+id(1))return respond(r,room);
    if(u.pathname==='/api/v1/locations/'+id(7)+'/calendar')return respond(r,calendar);
    if(u.pathname==='/api/v1/admin/catalogs/activities')return respond(r,catalog);
    if(u.pathname==='/api/v1/associations')return respond(r,associations);
   }
   unexpected.push(method+' '+u.href);return r.abort();
  }
  if([origin,storyOrigin].includes(u.origin))return r.continue();
  unexpected.push(method+' '+u.href);return r.abort();
 });
 await p.goto((story?storyOrigin:origin)+path);return {context,p};
}
const guard=p=>p.getByRole('dialog',{name:'Есть несохранённые изменения',exact:true});
const trigger=p=>p.getByRole('link',{name:'Безопасность',exact:true});
async function layout(p){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(await p.locator('main').count(),1);
 assert.equal(await p.locator('main main').count(),0);
 assert.equal(await p.locator('#page-content').count(),1);
 const s=await p.locator('main').evaluate(e=>{const c=getComputedStyle(e),base=getComputedStyle(e.parentElement);return {font:base.fontFamily,size:base.fontSize,color:base.color,width:e.parentElement.getBoundingClientRect().width,maxWidth:base.maxWidth,padding:c.padding};});
 assert.ok(s.font.includes('Segoe UI'));assert.equal(s.size,'16px');assert.equal(s.color,'rgb(36, 36, 36)');return s;
}
async function openGuard(p){await trigger(p).focus();await trigger(p).press('Enter');await guard(p).waitFor();}
async function unchanged(p,url){assert.equal(p.url(),url);assert.equal(await p.locator('#room-name').inputValue(),'Несохранённая комната');await p.waitForFunction(()=>document.activeElement?.textContent==='Безопасность',{},{timeout:2000}).catch(async e=>{results.push({focusFailure:await p.evaluate(()=>({active:document.activeElement?.outerHTML,url:location.href}))});throw e;});}
try {
 for(const width of [390]){
  const {context,p}=await open('/rooms/'+id(1)+'/edit?probe=k06f','owner',width);await p.locator('#room-name').waitFor();const original=p.url();
  const base=await layout(p);assert.equal(base.maxWidth,'1100px');
  const own=await p.locator('form[aria-label="Комната"]').evaluate(e=>({max:getComputedStyle(e).maxWidth,font:getComputedStyle(e).fontFamily}));
  assert.equal(own.max,'760px');assert.ok(own.font.includes('Segoe UI'));
  assert.equal(await p.getByRole('heading',{level:1}).evaluate(e=>getComputedStyle(e).fontSize),width===390?'27px':'37px');
  assert.equal(await p.locator('fieldset').evaluate(e=>getComputedStyle(e).borderRadius),'10px');
  await p.locator('#room-name').fill('Несохранённая комната');await p.evaluate(()=>window.__k06fMarker='same-document');
  await openGuard(p);
  const dialog=guard(p),buttons=dialog.getByRole('button');assert.equal(await buttons.count(),3);
  await buttons.last().focus();await p.keyboard.press('Tab');assert.equal(await buttons.first().evaluate(e=>e===document.activeElement),true);
  await p.keyboard.press('Shift+Tab');assert.equal(await buttons.last().evaluate(e=>e===document.activeElement),true);
  const visual=await dialog.evaluate(e=>{const c=getComputedStyle(e),body=getComputedStyle(e.querySelector('p')),title=getComputedStyle(e.querySelector('h2'));return {font:c.fontFamily,color:c.color,size:c.fontSize,body:{font:body.fontFamily,size:body.fontSize,line:body.lineHeight,color:body.color},title:{size:title.fontSize,weight:title.fontWeight},bounds:{width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}};});
  assert.ok(visual.font.includes('Segoe UI'));assert.equal(visual.size,'16px');assert.equal(visual.body.line,'24px');assert.equal(visual.body.color,'rgb(113, 113, 113)');assert.equal(visual.title.weight,'650');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  for(const button of await buttons.all()){assert.equal(await button.isVisible(),true);await button.scrollIntoViewIfNeeded();assert.equal(await button.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}),true);}
  await dialog.screenshot({path:'.cache/plan0063/K06f-shared-'+(width===390?'narrow':'desktop')+'.png'});
  await p.screenshot({path:'.cache/plan0063/K06f-shared-'+(width===390?'narrow':'desktop')+'.png',fullPage:true});
  await p.keyboard.press('Escape');await guard(p).waitFor({state:'hidden'});await unchanged(p,original);
  await openGuard(p);await guard(p).getByRole('button',{name:'Закрыть',exact:true}).click();await unchanged(p,original);
  await openGuard(p);await guard(p).getByRole('button',{name:'Остаться и продолжить',exact:true}).click();await unchanged(p,original);
  await openGuard(p);await guard(p).getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.waitForURL(origin+'/account/password');await p.getByRole('heading',{level:1}).waitFor();
  assert.equal(await p.evaluate(()=>window.__k06fMarker),'same-document');assert.equal(await guard(p).count(),0);
  results.push({dirtyGuard:'Escape/close/stay/reopen/discard/focus trap+restore/SPA no save PASS',width,base,own,visual});
  await context.close();
 }
 const clean=await open('/rooms/'+id(1)+'/edit');await clean.p.locator('#room-name').waitFor();await trigger(clean.p).click();await clean.p.waitForURL(origin+'/account/password');assert.equal(await guard(clean.p).count(),0);await clean.context.close();results.push('clean shell SPA navigation PASS');
 for(const [path,role,heading,widthType] of [
  ['/locations/'+id(7)+'/calendar?date=2026-11-05&view=day','owner','Календарь локации: Локация','wide'],
  ['/admin/catalogs/activities','admin','Профессиональные деятельности','content'],
  ['/associations','owner','Заявки и связи','content'],
 ])for(const width of [1440,390]){
  const {context,p}=await open(path,role,width);await p.getByRole('heading',{level:1,name:heading,exact:true}).waitFor();await p.getByRole('heading',{level:1,name:heading,exact:true}).scrollIntoViewIfNeeded();const s=await layout(p);
  assert.equal(s.maxWidth,widthType==='wide'?'none':'1100px');assert.equal(await p.locator('[data-width="'+widthType+'"]').count(),1);
  if(path.includes('activities')){await p.getByRole('list',{name:heading,exact:true}).waitFor();await p.getByRole('button',{name:'Переименовать Массаж',exact:true}).focus();assert.equal(await p.getByRole('button',{name:'Переименовать Массаж',exact:true}).evaluate(e=>e===document.activeElement),true);}
  results.push({smoke:path,width,layout:s});await context.close();
 }
 const index=JSON.parse(await readFile(root+'/index.json','utf8')),story=Object.values(index.entries).find(e=>e.title==='TakeRoom/RoomEditor'&&e.name==='Filled');assert.ok(story);
 for(const width of [1440,390]){
  const {context,p}=await open('/iframe.html?id='+story.id+'&viewMode=story','owner',width,true);await p.locator('#room-name').waitFor();await p.locator('#room-name').fill('Новый черновик');
  await p.locator('#storybook-root').getByRole('link',{name:'Проверить переход',exact:true}).click();await guard(p).waitFor();await guard(p).getByRole('button',{name:'Остаться и продолжить',exact:true}).click();assert.equal(await p.locator('#room-name').inputValue(),'Новый черновик');
  await p.locator('#storybook-root').getByRole('link',{name:'Проверить переход',exact:true}).click();await guard(p).getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.locator('#storybook-root').getByRole('heading',{name:'Переход выполнен',exact:true}).waitFor();results.push({story:story.id,width,result:'dirty stay/discard PASS'});await context.close();
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.ok(traffic.every(t=>t.method==='GET'));results.push('AGGREGATE PASS');
} catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile(report,'\n## Browser attempt results\n~~~json\n'+JSON.stringify({results,unexpected,errors,resources,traffic},null,2)+'\n~~~\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}
~~~

## Exact supplementary actual-component probe
No runtime consumer uses width=form. This separately renders the real WorkspacePage with width=form via Vite SSR, mounts that output temporarily under the real app legacy provider and verifies frozen production CSS. It is not a route or Storybook claim. No files/config were added by this probe.

~~~js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {appendFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {AccountResponse,RoomResponse,EquipmentListResponse} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {createServer,preview}=await import(require.resolve('vite'));
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const report='memory/verification/0063-K06f-shared.md',results=[],unexpected=[],errors=[];
let dev,app,browser;
try{
 dev=await createServer({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',server:{middlewareMode:true},appType:'custom'});
 const {WorkspacePage}=await dev.ssrLoadModule('/src/shared/ui/WorkspacePage.tsx');
 const html=renderToStaticMarkup(React.createElement(WorkspacePage,{width:'form'},React.createElement('h1',null,'Форма совместимости')));
 app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
 const origin='http://127.0.0.1:'+app.httpServer.address().port,id='00000000-0000-4000-8000-000000000001';
 const fixtures={
  '/api/v1/auth/sessions/current':AccountResponse.parse({id,type:'owner',status:'active',email:'fixture@example.test'}),
  ['/api/v1/rooms/'+id]:RoomResponse.parse({id,locationId:id,name:'Комната',description:null,equipment:[]}),
  '/api/v1/catalogs/equipment':EquipmentListResponse.parse({items:[]}),
 };
 browser=await chromium.launch();
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:1000}}),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/api/v1/**',r=>{const path=new URL(r.request().url()).pathname;if(r.request().method()==='GET'&&fixtures[path])return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixtures[path])});unexpected.push(path);return r.abort();});
  await p.goto(origin+'/rooms/'+id+'/edit');await p.locator('#room-name').waitFor();
  const data=await p.evaluate(html=>{
   const provider=document.querySelector('.tt-react');if(!provider)throw Error('Actual legacy provider absent');
   const target=document.createElement('div');target.id='k06f-ssr-probe';provider.append(target);target.innerHTML=html;
   const page=target.querySelector('[data-width=form]'),main=page.querySelector('main'),c=getComputedStyle(page);
   const result={maxWidth:c.maxWidth,width:page.getBoundingClientRect().width,font:c.fontFamily,size:c.fontSize,mains:target.querySelectorAll('main').length,nested:target.querySelectorAll('main main').length,padding:getComputedStyle(main).padding,heading:getComputedStyle(main.querySelector('h1')).fontSize};
   target.remove();return result;
  },html);
  assert.equal(data.maxWidth,'560px');assert.equal(data.width,Math.min(width,560));assert.equal(data.mains,1);assert.equal(data.nested,0);assert.ok(data.font.includes('Segoe UI'));assert.equal(data.heading,width===390?'27px':'37px');results.push({width,data,result:'Actual WorkspacePage SSR width=form under real provider with built CSS PASS'});await context.close();
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile(report,'\n## Actual form-width component probe\n~~~json\n'+JSON.stringify({results,unexpected,errors},null,2)+'\n~~~\n');
 if(browser)await browser.close();if(app)await new Promise(r=>app.httpServer.close(r));if(dev)await dev.close();
}
~~~

## Visual review and limits
Both scoped PNGs read via direct SSH and viewed; no copies or artifacts on the CLI machine. Desktop1440x1000: centered630px modal, readable muted warning, secondary/danger controls, visible focus ring and full editor behind backdrop. Narrow390x844:354px modal, wrapped title, vertically wrapped footer actions, no horizontal overflow; full-page screenshot extends beyond viewport so native backdrop ends at viewport boundary. Both actions are reachable, readable and inside viewport horizontally. Modal font16/line24, title650 and production colors verified via computed styles; RoomForm max760 and fieldset radius10 retained; accepted title37/27 retained. This is primitive fidelity plus actual provider/consumer evidence, not a screenshot-only claim.

Single main/content1100/wide none/SSR form560 confirmed. Clean navigation and exact requested shell path /account/password with empty search confirmed without reload via marker. Real dirty editor preserves text and URL on Escape/close/stay, restores focus, traps both tab directions; discard performs no save. Native unload, hash-only and search-only branches have source-preservation evidence rather than separate native browser coverage. Native session focus and global legacy audit remain K19. Existing RoomEditor Filled story smoke passes both widths; nine historical provider consumers discovered but not every historical story tested. No direct WorkspacePage story exists in the bounded search; actual route smoke plus separate SSR covers it. No backend authorization/persistence claims.

## Final manifest/whitespace/screenshot SHA verification
~~~json
{
  "manifest": "1f08ac46d4da740c4ef01fe5dd5f30eb3299fbe5ce66c47cd7b97a819b2652b1",
  "sourceFiles": 524,
  "mismatches": [],
  "scopedWhitespace": "PASS",
  "photos": {
    ".cache/plan0063/K06f-shared-desktop.png": "637b613d65d3fa5756946685a84836ad1047088e7dd71b05776ec1e2b62c2e1b",
    ".cache/plan0063/K06f-shared-narrow.png": "fe52cccc7da77e3b4e390268efa6a0979950ddbb0b9f3359ee0a61fe5ecfd55a"
  }
}
~~~

Exact final SHA/whitespace inline script (same SSH/Make/Docker entry):
~~~js
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const report='memory/verification/0063-K06f-shared.md',manifest=JSON.parse(await readFile('.cache/plan0063/B06-source-sha256.json','utf8'));
const mismatches=[];
for(const [file,hash] of Object.entries(manifest.files)){if(createHash('sha256').update(await readFile(file)).digest('hex')!==hash)mismatches.push(file);}
const scoped=['apps/web/src/shared/ui/WorkspacePage.tsx','apps/web/src/shared/ui/WorkspacePage.module.css','apps/web/src/shared/navigation/UnsavedChangesProvider.tsx','apps/web/src/shared/navigation/UnsavedChangesProvider.module.css',report];
for(const file of scoped){const value=await readFile(file,'utf8');assert.ok(value.endsWith('\n'),file+' final newline');assert.equal(/[ \t]+\r?$/m.test(value),false,file+' trailing whitespace');}
assert.deepEqual(mismatches,[]);
const photos={};
for(const size of ['desktop','narrow']){const path='.cache/plan0063/K06f-shared-'+size+'.png';photos[path]=createHash('sha256').update(await readFile(path)).digest('hex');}
const result={manifest:manifest.digest,sourceFiles:Object.keys(manifest.files).length,mismatches,scopedWhitespace:'PASS',photos};
await appendFile(report,'\n## Final manifest/whitespace/screenshot SHA verification\n~~~json\n'+JSON.stringify(result,null,2)+'\n~~~\n');
console.log(JSON.stringify(result));
~~~

Final command: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check -- apps/web/src/shared/ui/WorkspacePage.tsx apps/web/src/shared/ui/WorkspacePage.module.css apps/web/src/shared/navigation/UnsavedChangesProvider.tsx apps/web/src/shared/navigation/UnsavedChangesProvider.module.css memory/verification/0063-K06f-shared.md'` → PASS. New untracked CSS/report newline/trailing whitespace separately verified above.
