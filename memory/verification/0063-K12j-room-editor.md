# K12j — Room create/edit

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. All commands direct ssh taskstree-local, shell=/bin/sh login=false; browser/Node via Make/Docker only. Scoped baseline clean. Existing dirty tree preserved. Source: five scoped TSX/CSS files, stories unchanged (same production RoomForm); hooks/API/contracts untouched.

Scoped prettier via `make -C prog publication-format F="apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx apps/web/src/pages/room-editor/ui/RoomEditorPage.module.css apps/web/src/features/room-editor/ui/RoomForm.tsx apps/web/src/features/room-editor/ui/RoomFields.tsx apps/web/src/features/room-editor/ui/RoomForm.module.css"` PASS; scoped git diff --check PASS.

Shared coordinator gate B05 check2/web/Storybook PASS. Frozen .cache/plan0063/B05-source-sha256.json 516 files digest 427ebce690a5d1721cfe93067762e923335fabce15b6eb0b71e6144a40e152ff. Independent checks/builds not repeated.

## Full inline probe
Executed through direct SSH cd project, make -C prog sh stdin, node --input-type=module heredoc. Saved script extracted from this report, no standalone harness file.

~~~js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,RoomResponse,EquipmentListResponse,PublicationResponse,CreateRoomRequest,UpdateRoomRequest,ApiError} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K12j-room-editor.md';
const require=createRequire(resolve('apps/web/package.json')), {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[],traffic=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const A=id(10),B=id(11),H=id(12);
const equipment=EquipmentListResponse.parse({items:[{id:A,name:'Массажный стол '+('длинноеоборудование'.repeat(5))},{id:B,name:'Кресло'}]});
const hidden={id:H,name:'Скрытое оборудование',visible:false};
const room=(n=1,actor=3)=>RoomResponse.parse({id:id(n),locationId:id(7),name:'Комната '+n+' актора '+actor,description:null,equipment:[{...equipment.items[0],visible:true},hidden]});
const pub=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const failure=ApiError.parse({error:{code:'FIXTURE_FAILURE',message:'Проверочная ошибка сохранения'}});
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}}),origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(p){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function intercept(p,api){await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/'))return api(r,u);if([origin,storyOrigin].includes(u.origin))return r.continue();unexpected.push(r.request().method()+' '+u.href);return r.abort();});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const state={actor:3,role:'owner',mode:'edit',...options},calls=[],held=[],writes=[];
 await intercept(page,async(r,u)=>{
  const method=r.request().method(),path=u.pathname;calls.push({method,path,actor:state.actor});traffic.push({method,path,actor:state.actor});
  if(method==='GET'&&path==='/api/v1/auth/sessions/current')return respond(r,state.session?failure:AccountResponse.parse({id:id(state.actor),type:state.role,status:'active',email:'fixture@example.test'}),state.session??200);
  if(method==='GET'&&path==='/api/v1/catalogs/equipment'){
   const data=EquipmentListResponse.parse(state.empty?{items:[]}:equipment);if(state.hold==='catalog'){held.push({r,data});return;}return respond(r,state.error==='catalog'?failure:data,state.error==='catalog'?503:200);
  }
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+\/publication$/.test(path))return respond(r,pub);
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+$/.test(path)){
   const n=path.endsWith(id(2))?2:1;const data=state.saved??room(n,state.actor);if(state.absent)data.equipment[0]={...equipment.items[0]};
   if(state.hold==='room'){held.push({r,data});return;}return respond(r,state.error==='room'?failure:data,state.error==='room'?503:200);
  }
  if((method==='PATCH'&&/^\/api\/v1\/rooms\/[^/]+$/.test(path))||(method==='POST'&&/^\/api\/v1\/locations\/[^/]+\/rooms$/.test(path))){
   const data=(method==='PATCH'?UpdateRoomRequest:CreateRoomRequest).parse(r.request().postDataJSON());writes.push({method,path,data});
   if(state.reject)return respond(r,failure,409);
   let selected=state.saved?.equipment??room().equipment;
   if(method==='POST')selected=equipment.items.filter(e=>data.equipmentIds.includes(e.id));
   else if(data.equipmentChanges)selected=[...selected.filter(e=>!data.equipmentChanges.removeIds.includes(e.id)),...equipment.items.filter(e=>data.equipmentChanges.addIds.includes(e.id))];
   const saved=RoomResponse.parse({...room(),name:state.canonical??data.name,description:data.description,equipment:selected});state.saved=saved;
   if(state.hold==='save'){held.push({r,data:saved});return;}return respond(r,saved);
  }
  unexpected.push(method+' '+u.href);return r.abort();
 });
 await page.goto(origin+(state.mode==='create'?'/locations/'+id(state.location??7)+'/rooms/new':'/rooms/'+id(1)+'/edit'));return {context,page,state,calls,held,writes};
}
const form=p=>p.getByRole('form',{name:'Комната',exact:true});
const save=p=>form(p).getByRole('button',{name:'Сохранить',exact:true});
async function ready(x){await x.page.locator('#room-name').waitFor();}
async function close(x){await x.context.close();}
async function cleanNavigation(x){await x.page.getByRole('link',{name:'Назад',exact:true}).click();await x.page.waitForURL(origin+'/rooms/'+id(1));assert.equal(await x.page.getByRole('dialog').count(),0);}
async function dirtyCancel(x){
 const path=new URL(x.page.url()).pathname;
 await x.page.getByRole('link',{name:'Назад',exact:true}).click();await x.page.getByRole('dialog').waitFor();await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,path);
}
async function layout(p){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const c=await form(p).evaluate(e=>({font:getComputedStyle(e).fontFamily,color:getComputedStyle(e).color,width:e.getBoundingClientRect().width}));
 assert.ok(c.font.includes('Segoe UI'));assert.equal(c.color,'rgb(36, 36, 36)');
 const input=p.locator('#room-name');await input.focus();await p.keyboard.press('Tab');assert.equal(await p.locator('#room-description').evaluate(e=>e===document.activeElement),true);assert.notEqual(await p.locator('#room-description').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
 assert.equal(await p.locator('#room-description').getAttribute('rows'),'6');results.push({layout:c,viewport:p.viewportSize()});
}
try{
 for(const role of ['owner','admin'])for(const mode of ['create','edit']){
  const x=await open({role,mode});await ready(x);
  assert.equal(await x.page.getByRole('heading',{level:1}).count(),1);assert.equal(await x.page.locator('#room-description').inputValue(),'');
  assert.equal(await x.page.getByRole('checkbox').count(),2);assert.equal(await x.page.getByText(hidden.name,{exact:true}).count(),0);
  assert.equal(x.calls.filter(c=>/^\/api\/v1\/rooms\/[^/]+$/.test(c.path)).length,mode==='create'?0:1);
  assert.equal(await x.page.getByRole('link',{name:'Назад',exact:true}).getAttribute('href'),mode==='create'?'/locations/'+id(7):'/rooms/'+id(1));
  await x.page.locator('#room-name').fill('🙂'.repeat(200));await x.page.locator('#room-description').fill('Длинное описание '.repeat(100));
  for(const width of [1440,390]){await x.page.setViewportSize({width,height:width===390?844:1000});await layout(x.page);}
  if(role==='owner'&&mode==='edit')await form(x.page).screenshot({path:'.cache/plan0063/K12j-room-editor.png'});
  const b=x.page.getByRole('checkbox',{name:'Кресло',exact:true});await b.focus();await b.press('Space');assert.equal(await b.isChecked(),true);
  await close(x);results.push(role+' '+mode+' layout/resources/keyboard PASS');
 }
 for(const options of [{role:'practitioner'},{session:401},{session:403}]){
  const x=await open(options);if(options.session===401)await x.page.waitForURL(/\/login/);else await x.page.getByText(/Доступ/).first().waitFor();assert.equal(x.calls.some(c=>c.path.includes('/rooms/')||c.path.includes('/catalogs/')),false);await close(x);
 }results.push('guest401/session403/practitioner frontend gates PASS');
 for(const mode of ['create','edit'])for(const resource of (mode==='create'?['catalog']:['room','catalog'])){
  const x=await open({mode,hold:resource});await x.page.getByRole('status',{name:'Загрузка комнаты…',exact:true}).waitFor();assert.equal(await form(x.page).count(),0);
  x.state.hold=null;for(const h of x.held)await respond(h.r,h.data);await ready(x);await close(x);
  const y=await open({mode,error:resource});await y.page.getByText('Редактор комнаты недоступен',{exact:true}).waitFor();assert.equal(await form(y.page).count(),0);const offset=y.calls.length;y.state.error=null;await y.page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(y);
  const retries=y.calls.slice(offset).map(c=>c.path);assert.ok(retries.includes('/api/v1/catalogs/equipment'));assert.equal(retries.some(p=>/^\/api\/v1\/rooms\/[^/]+$/.test(p)),mode==='edit');await close(y);results.push(mode+' '+resource+' pending and 503 retry PASS');
 }
 for(const options of [{empty:true},{absent:true}]){
  const x=await open(options);await ready(x);if(options.empty){await x.page.getByText('Доступного оборудования пока нет',{exact:true}).waitFor();assert.equal(await x.page.getByRole('checkbox').count(),0);}else assert.equal(await x.page.getByRole('checkbox').first().isChecked(),true);
  await x.page.locator('#room-name').fill('Без изменения оборудования');await save(x.page).click();await x.page.getByText('Комната сохранена',{exact:true}).waitFor();assert.equal('equipmentChanges' in x.writes[0].data,false);await close(x);
 }results.push('empty catalog/visible absent preserve delta PASS');
 const valid=await open({mode:'create',hold:'save'});await ready(valid);
 for(const [name,description,field] of [['','', '#room-name'],['   ','','#room-name'],['🙂'.repeat(201),'','#room-name'],['Комната','я'.repeat(10001),'#room-description']]){
  await valid.page.locator('#room-name').fill(name);await valid.page.locator('#room-description').fill(description);await save(valid.page).click();await form(valid.page).getByRole('alert').waitFor();assert.equal(valid.writes.length,0);assert.equal(await valid.page.locator(field).getAttribute('aria-invalid'),'true');
  const described=await valid.page.locator(field).getAttribute('aria-describedby');assert.ok(described?.endsWith('-error'));assert.ok(await valid.page.locator('#'+described).textContent());
 }
 const boundary='🙂'.repeat(200),desc='я'.repeat(10000);await valid.page.locator('#room-name').fill(boundary);await valid.page.locator('#room-description').fill(desc);assert.equal(await valid.page.locator('#room-name').inputValue(),boundary);assert.equal(await valid.page.locator('#room-description').inputValue(),desc);
 await save(valid.page).click();await valid.page.waitForFunction(()=>document.querySelector('#room-name').disabled);assert.equal(valid.writes.length,1);assert.deepEqual(valid.writes[0].data,{name:boundary,description:desc,equipmentIds:[]});
 await form(valid.page).evaluate(e=>{e.requestSubmit();e.requestSubmit();});assert.equal(valid.writes.length,1);assert.equal(await valid.page.locator('#room-description').isDisabled(),true);assert.equal(await valid.page.getByRole('checkbox').first().isDisabled(),true);assert.equal(await save(valid.page).isDisabled(),true);
 valid.state.hold=null;for(const h of valid.held)await respond(h.r,h.data);await valid.page.waitForURL(origin+'/rooms/'+id(1));assert.equal(await valid.page.getByRole('dialog').count(),0);await close(valid);results.push('validation/error bindings/Unicode boundaries/pending double-submit/create navigation PASS');
 const create=await open({mode:'create',canonical:'Каноническая комната'});await ready(create);await create.page.locator('#room-name').fill('  Новая комната  ');await create.page.locator('#room-description').fill('   ');await create.page.getByRole('checkbox',{name:'Кресло',exact:true}).check();await save(create.page).click();await create.page.waitForURL(origin+'/rooms/'+id(1));await create.page.getByRole('heading',{name:'Каноническая комната',exact:true}).waitFor();assert.deepEqual(create.writes[0],{method:'POST',path:'/api/v1/locations/'+id(7)+'/rooms',data:{name:'Новая комната',description:null,equipmentIds:[B]}});assert.equal(await create.page.getByRole('dialog').count(),0);await close(create);results.push('trim/null/exact POST/server canonical/destination requests PASS');
 const edit=await open({canonical:'Каноническое имя'});await ready(edit);await edit.page.locator('#room-name').fill(' Изменённое имя ');await save(edit.page).click();await edit.page.getByText('Комната сохранена',{exact:true}).waitFor();assert.deepEqual(edit.writes[0].data,{name:'Изменённое имя',description:null});assert.equal(await edit.page.locator('#room-name').inputValue(),'Каноническое имя');
 await edit.page.getByRole('checkbox').first().uncheck();await edit.page.getByRole('checkbox',{name:'Кресло',exact:true}).check();await save(edit.page).click();await edit.page.getByText('Комната сохранена',{exact:true}).waitFor();assert.deepEqual(edit.writes[1].data.equipmentChanges,{addIds:[B],removeIds:[A]});assert.ok(edit.state.saved.equipment.some(e=>e.id===H));assert.equal(await edit.page.getByText(hidden.name,{exact:true}).count(),0);
 await save(edit.page).click();await edit.page.waitForFunction(()=>!document.querySelector('#room-name').disabled);assert.equal(edit.writes.length,3);assert.equal('equipmentChanges' in edit.writes[2].data,false);await cleanNavigation(edit);await close(edit);results.push('edit canonical/exact delta/hidden preserved/no repeated delta/clean Back PASS');
 for(const mode of ['create','edit']){
  const x=await open({mode,reject:true});await ready(x);await x.page.locator('#room-name').fill('Сохрани мой ввод');await x.page.getByRole('checkbox',{name:'Кресло',exact:true}).check();await save(x.page).click();await form(x.page).getByRole('alert').getByText(failure.error.message,{exact:true}).waitFor();assert.equal(await x.page.locator('#room-name').inputValue(),'Сохрани мой ввод');assert.equal(await x.page.getByRole('checkbox',{name:'Кресло',exact:true}).isChecked(),true);await dirtyCancel(x);assert.equal(await x.page.locator('#room-name').inputValue(),'Сохрани мой ввод');
  x.state.reject=false;await save(x.page).click();if(mode==='create')await x.page.waitForURL(origin+'/rooms/'+id(1));else {await x.page.getByText('Комната сохранена',{exact:true}).waitFor();await cleanNavigation(x);}assert.equal(x.writes.length,2);await close(x);
 }results.push('POST/PATCH rejection preserves dirty/inputs/selection; retry+clean navigation PASS');
 const guard=await open();await ready(guard);await guard.page.locator('#room-name').fill('Несохранённая комната');await dirtyCancel(guard);await guard.page.getByRole('link',{name:'Назад',exact:true}).click();await guard.page.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await guard.page.waitForURL(origin+'/rooms/'+id(1));await close(guard);results.push('Back dirty cancel+confirm PASS');
 const isolation=await open();await ready(isolation);await isolation.page.locator('#room-name').fill('Старый черновик');
 isolation.state.actor=4;await isolation.page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await isolation.page.waitForFunction(()=>document.querySelector('#room-name')?.value==='Комната 1 актора 4');assert.ok(isolation.calls.some(c=>c.actor===4&&c.path.includes('/catalogs/')));
 await isolation.page.evaluate(path=>{history.pushState(null,'',path);dispatchEvent(new PopStateEvent('popstate'));},'/rooms/'+id(2)+'/edit');await isolation.page.waitForFunction(()=>document.querySelector('#room-name')?.value==='Комната 2 актора 4');await close(isolation);
 const location=await open({mode:'create'});await ready(location);await location.page.evaluate(path=>{history.pushState(null,'',path);dispatchEvent(new PopStateEvent('popstate'));},'/locations/'+id(8)+'/rooms/new');await location.page.getByRole('link',{name:'Назад',exact:true}).waitFor();assert.equal(await location.page.getByRole('link',{name:'Назад',exact:true}).getAttribute('href'),'/locations/'+id(8));await location.page.locator('#room-name').fill('В другой локации');await save(location.page).click();await location.page.waitForURL(origin+'/rooms/'+id(1));assert.equal(location.writes[0].path,'/api/v1/locations/'+id(8)+'/rooms');await close(location);results.push('actor/room/location identity and query isolation PASS; synthetic visibility event');
 const index=JSON.parse(await readFile(root+'/index.json','utf8')),stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/RoomEditor'&&e.type==='story');assert.equal(stories.length,6);
 for(const story of stories)for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?844:1000}});p.setDefaultTimeout(10000);observe(p);await intercept(p,r=>{unexpected.push(r.request().url());return r.abort();});await p.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');await p.locator('#room-name').waitFor();await layout(p);
  if(story.name==='Pending'){await save(p).click();await p.waitForFunction(()=>document.querySelector('#room-name').disabled);assert.equal(await save(p).isDisabled(),true);}
  if(story.name==='Save Failure'){await save(p).click();await form(p).getByRole('alert').getByText('Не удалось сохранить комнату',{exact:true}).waitFor();}
  if(story.name==='Create Success Navigation'){await p.locator('#room-name').fill('Новая комната');await save(p).click();await p.getByRole('heading',{name:'Переход выполнен',exact:true}).waitFor();assert.equal(await p.getByRole('dialog').count(),0);}
  await p.close();results.push(story.id+' '+width+' PASS');
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('AGGREGATE PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile(report,'\n## Browser attempt results\n~~~json\n'+JSON.stringify({results,unexpected,errors,resources,expected,traffic,limitations:['Native beforeunload dialog not exercised; remains K19. Actor refresh uses synthetic visibility event, not native window focus. Mock persistence/authorization only, no backend assertion.']},null,2)+'\n~~~\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

~~~

## Attempt history
Attempt 1: fixture schema validation failed before browser/server startup: equipment name exceeded 120 code points. Corrected fixture repeat10 to repeat5; source unchanged. No runtime claims for attempt1.

## Browser attempt results
~~~json
{
  "results": [
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 320
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "owner create layout/resources/keyboard PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 320
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "owner edit layout/resources/keyboard PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 320
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "admin create layout/resources/keyboard PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 320
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "admin edit layout/resources/keyboard PASS",
    "guest401/session403/practitioner frontend gates PASS",
    "create catalog pending and 503 retry PASS",
    "edit room pending and 503 retry PASS",
    "edit catalog pending and 503 retry PASS",
    "empty catalog/visible absent preserve delta PASS",
    "validation/error bindings/Unicode boundaries/pending double-submit/create navigation PASS",
    "trim/null/exact POST/server canonical/destination requests PASS",
    "edit canonical/exact delta/hidden preserved/no repeated delta/clean Back PASS",
    "POST/PATCH rejection preserves dirty/inputs/selection; retry+clean navigation PASS",
    "Back dirty cancel+confirm PASS",
    "actor/room/location identity and query isolation PASS; synthetic visibility event",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    "takeroom-roomeditor--create 1440 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 358
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "takeroom-roomeditor--create 390 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    "takeroom-roomeditor--filled 1440 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 358
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "takeroom-roomeditor--filled 390 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    "takeroom-roomeditor--empty-equipment 1440 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 358
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "takeroom-roomeditor--empty-equipment 390 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    "takeroom-roomeditor--save-failure 1440 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 358
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "takeroom-roomeditor--save-failure 390 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    "takeroom-roomeditor--pending 1440 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 358
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "takeroom-roomeditor--pending 390 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 760
      },
      "viewport": {
        "width": 1440,
        "height": 1000
      }
    },
    "takeroom-roomeditor--create-success-navigation 1440 PASS",
    {
      "layout": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "color": "rgb(36, 36, 36)",
        "width": 358
      },
      "viewport": {
        "width": 390,
        "height": 844
      }
    },
    "takeroom-roomeditor--create-success-navigation 390 PASS",
    "AGGREGATE PASS"
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      401,
      "http://127.0.0.1:46423/api/v1/auth/sessions/current"
    ],
    [
      403,
      "http://127.0.0.1:46423/api/v1/auth/sessions/current"
    ],
    [
      503,
      "http://127.0.0.1:46423/api/v1/catalogs/equipment"
    ],
    [
      503,
      "http://127.0.0.1:46423/api/v1/catalogs/equipment"
    ],
    [
      503,
      "http://127.0.0.1:46423/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      503,
      "http://127.0.0.1:46423/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ],
    [
      503,
      "http://127.0.0.1:46423/api/v1/catalogs/equipment"
    ],
    [
      503,
      "http://127.0.0.1:46423/api/v1/catalogs/equipment"
    ],
    [
      409,
      "http://127.0.0.1:46423/api/v1/locations/00000000-0000-4000-8000-000000000007/rooms"
    ],
    [
      409,
      "http://127.0.0.1:46423/api/v1/rooms/00000000-0000-4000-8000-000000000001"
    ]
  ],
  "traffic": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "PATCH",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "PATCH",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "POST",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/rooms",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "POST",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/rooms",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/publication",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "PATCH",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "PATCH",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "PATCH",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001/publication",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "POST",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/rooms",
      "actor": 3
    },
    {
      "method": "POST",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/rooms",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "PATCH",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "PATCH",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 4
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000001",
      "actor": 4
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 4
    },
    {
      "method": "GET",
      "path": "/api/v1/rooms/00000000-0000-4000-8000-000000000002",
      "actor": 4
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "POST",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000008/rooms",
      "actor": 3
    }
  ],
  "limitations": [
    "Native beforeunload dialog not exercised; remains K19. Actor refresh uses synthetic visibility event, not native window focus. Mock persistence/authorization only, no backend assertion."
  ]
}
~~~

## Targeted missing-coverage supplement
Only additional create role gates, other SPA link guard and Enter submit; previously passed checks not repeated.

~~~js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,RoomResponse,EquipmentListResponse,PublicationResponse,CreateRoomRequest,UpdateRoomRequest,ApiError} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K12j-room-editor.md';
const require=createRequire(resolve('apps/web/package.json')), {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[],traffic=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const A=id(10),B=id(11),H=id(12);
const equipment=EquipmentListResponse.parse({items:[{id:A,name:'Массажный стол '+('длинноеоборудование'.repeat(5))},{id:B,name:'Кресло'}]});
const hidden={id:H,name:'Скрытое оборудование',visible:false};
const room=(n=1,actor=3)=>RoomResponse.parse({id:id(n),locationId:id(7),name:'Комната '+n+' актора '+actor,description:null,equipment:[{...equipment.items[0],visible:true},hidden]});
const pub=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const failure=ApiError.parse({error:{code:'FIXTURE_FAILURE',message:'Проверочная ошибка сохранения'}});
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}}),origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(p){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function intercept(p,api){await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname.startsWith('/api/'))return api(r,u);if([origin,storyOrigin].includes(u.origin))return r.continue();unexpected.push(r.request().method()+' '+u.href);return r.abort();});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const state={actor:3,role:'owner',mode:'edit',...options},calls=[],held=[],writes=[];
 await intercept(page,async(r,u)=>{
  const method=r.request().method(),path=u.pathname;calls.push({method,path,actor:state.actor});traffic.push({method,path,actor:state.actor});
  if(method==='GET'&&path==='/api/v1/auth/sessions/current')return respond(r,state.session?failure:AccountResponse.parse({id:id(state.actor),type:state.role,status:'active',email:'fixture@example.test'}),state.session??200);
  if(method==='GET'&&path==='/api/v1/catalogs/equipment'){
   const data=EquipmentListResponse.parse(state.empty?{items:[]}:equipment);if(state.hold==='catalog'){held.push({r,data});return;}return respond(r,state.error==='catalog'?failure:data,state.error==='catalog'?503:200);
  }
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+\/publication$/.test(path))return respond(r,pub);
  if(method==='GET'&&/^\/api\/v1\/rooms\/[^/]+$/.test(path)){
   const n=path.endsWith(id(2))?2:1;const data=state.saved??room(n,state.actor);if(state.absent)data.equipment[0]={...equipment.items[0]};
   if(state.hold==='room'){held.push({r,data});return;}return respond(r,state.error==='room'?failure:data,state.error==='room'?503:200);
  }
  if((method==='PATCH'&&/^\/api\/v1\/rooms\/[^/]+$/.test(path))||(method==='POST'&&/^\/api\/v1\/locations\/[^/]+\/rooms$/.test(path))){
   const data=(method==='PATCH'?UpdateRoomRequest:CreateRoomRequest).parse(r.request().postDataJSON());writes.push({method,path,data});
   if(state.reject)return respond(r,failure,409);
   let selected=state.saved?.equipment??room().equipment;
   if(method==='POST')selected=equipment.items.filter(e=>data.equipmentIds.includes(e.id));
   else if(data.equipmentChanges)selected=[...selected.filter(e=>!data.equipmentChanges.removeIds.includes(e.id)),...equipment.items.filter(e=>data.equipmentChanges.addIds.includes(e.id))];
   const saved=RoomResponse.parse({...room(),name:state.canonical??data.name,description:data.description,equipment:selected});state.saved=saved;
   if(state.hold==='save'){held.push({r,data:saved});return;}return respond(r,saved);
  }
  unexpected.push(method+' '+u.href);return r.abort();
 });
 await page.goto(origin+(state.mode==='create'?'/locations/'+id(state.location??7)+'/rooms/new':'/rooms/'+id(1)+'/edit'));return {context,page,state,calls,held,writes};
}
const form=p=>p.getByRole('form',{name:'Комната',exact:true});
const save=p=>form(p).getByRole('button',{name:'Сохранить',exact:true});
async function ready(x){await x.page.locator('#room-name').waitFor();}
async function close(x){await x.context.close();}
async function cleanNavigation(x){await x.page.getByRole('link',{name:'Назад',exact:true}).click();await x.page.waitForURL(origin+'/rooms/'+id(1));assert.equal(await x.page.getByRole('dialog').count(),0);}
async function dirtyCancel(x){
 const path=new URL(x.page.url()).pathname;
 await x.page.getByRole('link',{name:'Назад',exact:true}).click();await x.page.getByRole('dialog').waitFor();await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,path);
}
async function layout(p){
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const c=await form(p).evaluate(e=>({font:getComputedStyle(e).fontFamily,color:getComputedStyle(e).color,width:e.getBoundingClientRect().width}));
 assert.ok(c.font.includes('Segoe UI'));assert.equal(c.color,'rgb(36, 36, 36)');
 const input=p.locator('#room-name');await input.focus();await p.keyboard.press('Tab');assert.equal(await p.locator('#room-description').evaluate(e=>e===document.activeElement),true);assert.notEqual(await p.locator('#room-description').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
 assert.equal(await p.locator('#room-description').getAttribute('rows'),'6');results.push({layout:c,viewport:p.viewportSize()});
}
try{
 for(const options of [{role:'practitioner'},{session:401},{session:403}]){
  const x=await open({...options,mode:'create'});if(options.session===401)await x.page.waitForURL(/\/login/);else await x.page.getByText(/Доступ/).first().waitFor();
  assert.equal(x.calls.some(c=>c.path.includes('/rooms/')||c.path.includes('/catalogs/')),false);await close(x);
 }results.push('create frontend guest401/session403/practitioner gates PASS');
 for(const story of ['create','filled']){
  const p=await browser.newPage();p.setDefaultTimeout(10000);observe(p);await intercept(p,r=>{unexpected.push(r.request().url());return r.abort();});
  await p.goto(storyOrigin+'/iframe.html?id=takeroom-roomeditor--'+story+'&viewMode=story');await p.locator('#room-name').waitFor();await p.locator('#room-name').fill('Черновик для проверки ссылки');
  const link=p.getByRole('link',{name:'Проверить переход',exact:true});await link.click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();
  assert.equal(await p.locator('#room-name').inputValue(),'Черновик для проверки ссылки');await link.click();await p.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.getByRole('heading',{name:'Переход выполнен',exact:true}).waitFor();await p.close();results.push(story+' other SPA link cancel/confirm PASS');
 }
 const enter=await open({mode:'create'});await ready(enter);await enter.page.locator('#room-name').fill('Через Enter');await enter.page.locator('#room-name').press('Enter');await enter.page.waitForURL(origin+'/rooms/'+id(1));assert.equal(enter.writes.length,1);await close(enter);results.push('Enter submit PASS');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('SUPPLEMENT PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile(report,'\n## Targeted supplement results\n~~~json\n'+JSON.stringify({results,unexpected,errors,resources,expected,traffic},null,2)+'\n~~~\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

~~~

## Targeted supplement results
~~~json
{
  "results": [
    "create frontend guest401/session403/practitioner gates PASS",
    "create other SPA link cancel/confirm PASS",
    "filled other SPA link cancel/confirm PASS",
    "Enter submit PASS",
    "SUPPLEMENT PASS"
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      401,
      "http://127.0.0.1:37453/api/v1/auth/sessions/current"
    ],
    [
      403,
      "http://127.0.0.1:37453/api/v1/auth/sessions/current"
    ]
  ],
  "traffic": [
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/catalogs/equipment",
      "actor": 3
    },
    {
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "actor": 3
    },
    {
      "method": "POST",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000007/rooms",
      "actor": 3
    }
  ]
}
~~~

## Visual review and final source evidence
PNG .cache/plan0063/K12j-room-editor.png SHA256 4ccdac506787418733edd250fb3fab22de6e126fea2feda36596c64d5708adc4, read from local through SSH and visually reviewed. Mobile editor: labeled fields, textarea focus outline, checked/unchecked equipment, long equipment wrapping, readable Save button; no clipping/overflow except intentional horizontal scrolling inside a long single-line input. Both app modes 1440x1000 and390x844 and six stories at both widths passed layout assertions.

Source review: error branch before pending; retry refetches equipment plus room only with id; actor+room/location key unchanged; Back Router Link unchanged; contract validation, nullable description, dirty/baseline, canonical success and equipment delta logic untouched. Existing stories still import production RoomForm and original GuardedStory/router exports, no new UI tests.

Exact command forms:
- ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog publication-format F="<five scoped TSX/CSS paths above>"'
- ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && python3 - <<... | make -C prog sh ...' (Python reads each full js block above from this report and emits node --input-type=module heredoc; both complete blocks are preserved).
- ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check -- apps/web/src/pages/room-editor/ui/RoomEditorPage.tsx apps/web/src/pages/room-editor/ui/RoomEditorPage.module.css apps/web/src/features/room-editor/ui/RoomForm.tsx apps/web/src/features/room-editor/ui/RoomFields.tsx apps/web/src/features/room-editor/ui/RoomForm.module.css apps/web/src/features/room-editor/ui/RoomForm.stories.js memory/verification/0063-K12j-room-editor.md' → PASS.

Limitations: native beforeunload remains K19, no native-window-focus assertion; actor change uses synthetic visibility event. Fixtures prove frontend payload/guard behavior, not real backend authorization or persisted data. No real API writes. All browser/preview processes closed in finally. One pre-runtime fixture failure retained above, runtime attempt2 and targeted supplement PASS. Entire K12 not declared complete.

Final Make/Docker inline Node text check: seven scoped source/story/report files newline/trailing whitespace PASS, including untracked page CSS/report; TSX/CSS legacy imports/tokens absent.
