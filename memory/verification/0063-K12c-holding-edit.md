# K12c — Holding editor migration

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. Direct SSH, shell=/bin/sh login=false. All browser/Node via make -C prog sh, Docker. No live API writes.

Source: four scoped TSX/CSS files; stories retain same production form. Scoped prettier/diff check PASS. Shared gate1 types PASS/lint failed function size; native Description extracted without logic changes. Shared gate2 check/web/Storybook PASS by coordinator; see 0063-K07b12bc15b-batch.md. Manifest digest 34572b1f3d9cf4960e04ff571383a9e0cd5cfc6280b26007ef593d5a30f6d6d1. Source/dist frozen.

## Exact inline browser command
Executed via ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom, make -C prog sh stdin, then node --input-type=module heredoc:
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,HoldingResponse,UpdateHoldingRequest} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+71234567890',contactEmail:'contact@example.test',telegram:'@holding',whatsapp:'+71234567890',website:'https://example.test/'};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Холдинг Точка',description:'Описание холдинга',contacts});
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const data=structuredClone(options.empty?{...holding,name:null,description:null,contacts:Object.fromEntries(Object.keys(contacts).map(k=>[k,null]))}:holding);HoldingResponse.parse(data);
 const account=AccountResponse.parse({id:id(3),type:options.role??'owner',status:'active',email:'login@example.test'});
 const calls=[],held={};
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;calls.push({path,method:req.method(),body:req.postDataJSON()});
  if(path==='/api/v1/auth/sessions/current')return respond(r,options.session?{}:account,options.session??200);
  if(req.method()==='GET'&&(path==='/api/v1/holdings/mine'||/^\/api\/v1\/admin\/accounts\/[^/]+\/holding$/.test(path))){
   if(options.loading){held.get=r;return;}
   if(options.getError){options.getError=false;return respond(r,{},503);}
   return respond(r,data);
  }
  if(req.method()==='PATCH'&&path==='/api/v1/holdings/'+id(1)){
   const payload=UpdateHoldingRequest.parse(req.postDataJSON());
   if(options.patchError)return respond(r,{},options.patchError);
   Object.assign(data,payload);
   if(options.pending){held.patch=r;return;}
   return respond(r,HoldingResponse.parse(data));
  }
  unexpected.push(req.method()+' '+path);return respond(r,{},418);
 });
 const path=options.path??(options.role==='admin'?'/admin/accounts/'+id(2)+'/holding/edit':'/account/holding/edit');
 await page.goto(origin+path);return {page,context,calls,held,options,data,path};
}
const name=p=>p.getByLabel('Название холдинга',{exact:true}),save=p=>p.getByRole('button',{name:'Сохранить данные',exact:true});
const patches=x=>x.calls.filter(c=>c.method==='PATCH');
async function ready(x){await name(x.page).waitFor();}
async function guard(x,label){await x.page.getByRole('link',{name:label,exact:true}).click();await x.page.getByRole('dialog').waitFor();assert.equal(await x.page.getByRole('dialog').evaluate(el=>el.contains(document.activeElement)),true);await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,x.path);}
async function styles(page,scope='form'){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const result=await page.locator(scope+' textarea').evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,bg:s.backgroundColor,radius:s.borderRadius,font:s.fontFamily,padding:s.padding};});
 assert.equal(result.radius,'10px');assert.equal(result.color,'rgb(36, 36, 36)');assert.ok(result.font.includes('Segoe UI'));return result;
}
try{
 for(const role of ['owner','admin']){
  const x=await open({role});await ready(x);assert.equal(await name(x.page).inputValue(),holding.name);
  assert.ok(x.calls.some(c=>c.path===(role==='admin'?'/api/v1/admin/accounts/'+id(2)+'/holding':'/api/v1/holdings/mine')));
  for(const width of [1440,390]){await x.page.setViewportSize({width,height:width===390?844:1000});results.push({role,width,styles:await styles(x.page)});}
  if(role==='owner'){await x.page.setViewportSize({width:1440,height:1000});await x.page.screenshot({path:'.cache/plan0063/K12c-holding-edit.png',fullPage:true});}
  await name(x.page).fill('  Новое имя  ');await x.page.getByLabel('Описание',{exact:true}).fill('  Новое описание  ');
  for(const [key,value] of Object.entries(contacts))await x.page.locator('#holding-'+key).fill('  '+value+'  ');
  await guard(x,'Просмотр холдинга');await guard(x,'Мой аккаунт');
  await save(x.page).click();await x.page.getByText('Данные холдинга сохранены',{exact:true}).waitFor();
  assert.deepEqual(patches(x).at(-1),{path:'/api/v1/holdings/'+id(1),method:'PATCH',body:{name:'Новое имя',description:'Новое описание',contacts}});
  await name(x.page).fill('Снова изменено');assert.equal(await x.page.getByText('Данные холдинга сохранены',{exact:true}).count(),0);await guard(x,'Мой аккаунт');
  await x.context.close();results.push(role+' payload/guard/success PASS');
 }
 const x=await open({empty:true});await ready(x);assert.equal(await name(x.page).inputValue(),'');
 for(const [selector,value] of [['#holding-contactEmail','bad'],['#holding-website','ftp://example.test'],['#holding-name','x'.repeat(201)],['#holding-description','x'.repeat(10001)],['#holding-phone','x'.repeat(201)]]){
  const field=x.page.locator(selector);await field.fill(value);await save(x.page).click();await x.page.locator(selector+'[aria-invalid="true"]').waitFor();assert.equal(patches(x).length,0);
  const described=await field.getAttribute('aria-describedby');assert.ok(described);assert.equal(await x.page.locator('[id="'+described+'"]').count(),1);await field.fill('');
 }
 await save(x.page).click();await x.page.getByText('Данные холдинга сохранены',{exact:true}).waitFor();
 assert.deepEqual(patches(x)[0].body,{name:null,description:null,contacts:Object.fromEntries(Object.keys(contacts).map(k=>[k,null]))});
 await x.page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await x.page.waitForURL('**/account');assert.equal(await x.page.getByRole('dialog').count(),0);await x.context.close();results.push('null/limits/errors/clean navigation PASS');
 for(const status of [400,500]){
  const x=await open({patchError:status});await ready(x);await name(x.page).fill('Ошибка сохраняет ввод');await save(x.page).click();await x.page.getByText('HTTP '+status,{exact:true}).waitFor();assert.equal(await name(x.page).inputValue(),'Ошибка сохраняет ввод');await guard(x,'Мой аккаунт');x.options.patchError=0;await save(x.page).click();await x.page.getByText('Данные холдинга сохранены',{exact:true}).waitFor();await x.context.close();results.push(status+' retry dirty PASS');
 }
 const pending=await open({pending:true});await ready(pending);await name(pending.page).fill('Pending');await save(pending.page).click();await pending.page.locator('form button[aria-busy="true"]').waitFor();assert.equal(await pending.page.locator('form input:disabled,form textarea:disabled').count(),7);await pending.page.locator('form').evaluate(el=>el.requestSubmit());assert.equal(patches(pending).length,1);await respond(pending.held.patch,pending.data);await pending.page.getByText('Данные холдинга сохранены',{exact:true}).waitFor();await pending.context.close();results.push('pending lock PASS');
 const loading=await open({loading:true});await loading.page.getByText('Загрузка холдинга…',{exact:true}).waitFor();assert.equal(await name(loading.page).count(),0);loading.options.loading=false;await respond(loading.held.get,loading.data);await ready(loading);await loading.context.close();
 const retry=await open({getError:true});await retry.page.getByText('Не удалось загрузить холдинг',{exact:true}).waitFor();await retry.page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(retry);await retry.context.close();results.push('loading/retry PASS');
 for(const opts of [{role:'practitioner'},{session:401},{session:403}]){
  const x=await open(opts);if(opts.session===401)await x.page.waitForURL('**/login');else await x.page.getByText(/Доступ/).first().waitFor();assert.equal(await name(x.page).count(),0);assert.equal(x.calls.filter(c=>c.path.includes('/holdings/')).length,0);await x.context.close();
 }results.push('wrong role/401/403 PASS');
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Holding/Data'&&e.type==='story');assert.equal(stories.length,5);
 for(const story of stories){for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(page);
  await page.route('**/api/**',r=>{unexpected.push(r.request().url());return respond(r,{},418);});
  await page.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');await page.locator('#storybook-root form').waitFor();results.push({story:story.name,width,styles:await styles(page,'#storybook-root form')});
  if(story.name==='Pending')assert.equal(await page.locator('#storybook-root input:disabled,#storybook-root textarea:disabled').count(),7);
  await page.close();
 }}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('aggregate PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{await appendFile('memory/verification/0063-K12c-holding-edit.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected},null,2)+'\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));}

```

## Browser attempt results
{
  "results": [
    {
      "role": "owner",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px"
      }
    },
    {
      "role": "owner",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px"
      }
    },
    "owner payload/guard/success PASS",
    {
      "role": "admin",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px"
      }
    },
    {
      "role": "admin",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px"
      }
    },
    "admin payload/guard/success PASS",
    "null/limits/errors/clean navigation PASS",
    "400 retry dirty PASS",
    "500 retry dirty PASS",
    "pending lock PASS",
    "loading/retry PASS",
    "wrong role/401/403 PASS",
    {
      "story": "Filled",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px"
      }
    },
    {
      "story": "Filled",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px"
      }
    },
    {
      "story": "Empty",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px"
      }
    },
    {
      "story": "Empty",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px"
      }
    },
    {
      "FAIL": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n+ actual - expected\n\n+ 'rgb(119, 119, 119)'\n- 'rgb(36, 36, 36)'\n       ^\n\n    at styles (file:///workspace/[eval1]:55:44)\n    at async file:///workspace/[eval1]:92:175"
    }
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      400,
      "http://127.0.0.1:41857/api/v1/holdings/00000000-0000-4000-8000-000000000001"
    ],
    [
      500,
      "http://127.0.0.1:41857/api/v1/holdings/00000000-0000-4000-8000-000000000001"
    ],
    [
      503,
      "http://127.0.0.1:41857/api/v1/holdings/mine"
    ],
    [
      401,
      "http://127.0.0.1:41857/api/v1/auth/sessions/current"
    ],
    [
      401,
      "http://127.0.0.1:41857/api/v1/auth/sessions/current"
    ],
    [
      403,
      "http://127.0.0.1:41857/api/v1/auth/sessions/current"
    ]
  ]
}

## Attempt 1 interpretation
All app scenarios and Filled/Empty stories passed; Pending story failed an enabled-color assumption (actual correct disabled rgb119). No product change. Attempt1 recorded unexpected/JS/resource arrays empty. Desktop PNG inspected via SSH image output.

## Attempt 2 exact inline script
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,HoldingResponse,UpdateHoldingRequest} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+71234567890',contactEmail:'contact@example.test',telegram:'@holding',whatsapp:'+71234567890',website:'https://example.test/'};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Холдинг Точка',description:'Описание холдинга',contacts});
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const data=structuredClone(options.empty?{...holding,name:null,description:null,contacts:Object.fromEntries(Object.keys(contacts).map(k=>[k,null]))}:holding);HoldingResponse.parse(data);
 const account=AccountResponse.parse({id:id(3),type:options.role??'owner',status:'active',email:'login@example.test'});
 const calls=[],held={};
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;calls.push({path,method:req.method(),body:req.postDataJSON()});
  if(path==='/api/v1/auth/sessions/current')return respond(r,options.session?{}:account,options.session??200);
  if(req.method()==='GET'&&(path==='/api/v1/holdings/mine'||/^\/api\/v1\/admin\/accounts\/[^/]+\/holding$/.test(path))){
   if(options.loading){held.get=r;return;}
   if(options.getError){options.getError=false;return respond(r,{},503);}
   return respond(r,data);
  }
  if(req.method()==='PATCH'&&path==='/api/v1/holdings/'+id(1)){
   const payload=UpdateHoldingRequest.parse(req.postDataJSON());
   if(options.patchError)return respond(r,{},options.patchError);
   Object.assign(data,payload);
   if(options.pending){held.patch=r;return;}
   return respond(r,HoldingResponse.parse(data));
  }
  unexpected.push(req.method()+' '+path);return respond(r,{},418);
 });
 const path=options.path??(options.role==='admin'?'/admin/accounts/'+id(2)+'/holding/edit':'/account/holding/edit');
 await page.goto(origin+path);return {page,context,calls,held,options,data,path};
}
const name=p=>p.getByLabel('Название холдинга',{exact:true}),save=p=>p.getByRole('button',{name:'Сохранить данные',exact:true});
const patches=x=>x.calls.filter(c=>c.method==='PATCH');
async function ready(x){await name(x.page).waitFor();}
async function guard(x,label){await x.page.getByRole('link',{name:label,exact:true}).click();await x.page.getByRole('dialog').waitFor();assert.equal(await x.page.getByRole('dialog').evaluate(el=>el.contains(document.activeElement)),true);await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,x.path);}
async function styles(page,scope='form'){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const result=await page.locator(scope+' textarea').evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,bg:s.backgroundColor,radius:s.borderRadius,font:s.fontFamily,padding:s.padding,disabled:el.disabled};});
 assert.equal(result.radius,'10px');assert.equal(result.color,result.disabled?'rgb(119, 119, 119)':'rgb(36, 36, 36)');assert.ok(result.font.includes('Segoe UI'));return result;
}
try{
 const x=await open();await ready(x);
 await x.page.setViewportSize({width:390,height:844});
 await name(x.page).fill('Длинное название '.repeat(12));
 await x.page.getByLabel('Описание',{exact:true}).fill('Описание '.repeat(1000));
 await x.page.locator('#holding-telegram').fill('a'.repeat(200));
 await styles(x.page);
 console.log('MOBILE_IMAGE:'+await x.page.screenshot({fullPage:true}).then(b=>b.toString('base64')));
 await name(x.page).focus();await x.page.keyboard.press('Tab');assert.equal(await x.page.locator('#holding-description').evaluate(el=>el===document.activeElement),true);
 const focus=await x.page.locator('#holding-description').evaluate(el=>({style:getComputedStyle(el).outlineStyle,width:getComputedStyle(el).outlineWidth}));assert.deepEqual(focus,{style:'solid',width:'3px'});
 const controls=await x.page.locator('form').evaluate(form=>Object.fromEntries(['input','textarea','button'].map(tag=>{const s=getComputedStyle(form.querySelector(tag));return [tag,{font:s.fontFamily,color:s.color,bg:s.backgroundColor,border:s.borderColor,radius:s.borderRadius,padding:s.padding}]})));
 results.push({longMobile:'PASS',focus,controls});
 await guard(x,'Мой аккаунт');
 await x.page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await x.page.getByRole('button',{name:'Уйти без сохранения'}).click();await x.page.waitForURL('**/account');await x.context.close();results.push('confirmed account navigation PASS');
 const y=await open();await ready(y);await name(y.page).fill('dirty');
 await y.page.route('**/api/v1/holdings/'+id(1)+'/locations?*',r=>respond(r,{items:[],total:0}));
 await y.page.route('**/api/v1/holdings/'+id(1)+'/publication',r=>respond(r,{ownerAccountId:id(2),published:false,closed:false,visible:false,missingRequirements:[]}));
 await y.page.getByRole('link',{name:'Просмотр холдинга',exact:true}).click();await y.page.getByRole('button',{name:'Уйти без сохранения'}).click();await y.page.waitForURL('**/account/holding');await y.context.close();results.push('confirmed holding navigation PASS');
 const z=await open({role:'admin'});await ready(z);await name(z.page).fill('Old admin draft');
 await z.page.evaluate(path=>{const a=document.createElement('a');a.href=path;a.textContent='probe';document.body.append(a);a.click();},'/admin/accounts/'+id(4)+'/holding/edit');
 // Native navigation remount demonstrates new target without retaining the previous draft.
 await z.page.waitForURL('**/'+id(4)+'/holding/edit');await ready(z);assert.equal(await name(z.page).inputValue(),holding.name);assert.ok(z.calls.some(c=>c.path==='/api/v1/admin/accounts/'+id(4)+'/holding'));await z.context.close();results.push('admin target document navigation PASS');
 const index=JSON.parse(await readFile(root+'/index.json','utf8'));const stories=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Holding/Data'&&e.type==='story');assert.equal(stories.length,5);
 for(const story of stories){for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});observe(page);
  await page.route('**/api/**',r=>{unexpected.push(r.request().url());return respond(r,{},418);});
  await page.goto(storyOrigin+'/iframe.html?id='+story.id+'&viewMode=story');await page.locator('#storybook-root form').waitFor();results.push({story:story.name,width,styles:await styles(page,'#storybook-root form')});
  if(story.name==='Pending')assert.equal(await page.locator('#storybook-root input:disabled,#storybook-root textarea:disabled').count(),7);
  await page.close();
 }}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);results.push('aggregate PASS');
}catch(e){results.push({FAIL:e.stack});throw e;}finally{await appendFile('memory/verification/0063-K12c-holding-edit.md','\n## Browser attempt results\n'+JSON.stringify({results,unexpected,errors,resources,expected},null,2)+'\n');await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));}

```

## Browser attempt results
{
  "results": [
    {
      "longMobile": "PASS",
      "focus": {
        "style": "solid",
        "width": "3px"
      },
      "controls": {
        "input": {
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "border": "rgb(222, 222, 222)",
          "radius": "10px",
          "padding": "11px"
        },
        "textarea": {
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "color": "rgb(36, 36, 36)",
          "bg": "rgb(255, 255, 255)",
          "border": "rgb(222, 222, 222)",
          "radius": "10px",
          "padding": "11px"
        },
        "button": {
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "color": "rgb(255, 255, 255)",
          "bg": "rgb(49, 85, 207)",
          "border": "rgb(49, 85, 207)",
          "radius": "11px",
          "padding": "11px 18px"
        }
      }
    },
    "confirmed account navigation PASS",
    "confirmed holding navigation PASS",
    "admin target document navigation PASS",
    {
      "story": "Filled",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px",
        "disabled": false
      }
    },
    {
      "story": "Filled",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px",
        "disabled": false
      }
    },
    {
      "story": "Empty",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px",
        "disabled": false
      }
    },
    {
      "story": "Empty",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px",
        "disabled": false
      }
    },
    {
      "story": "Pending",
      "width": 1440,
      "styles": {
        "color": "rgb(119, 119, 119)",
        "bg": "rgb(245, 245, 245)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px",
        "disabled": true
      }
    },
    {
      "story": "Pending",
      "width": 390,
      "styles": {
        "color": "rgb(119, 119, 119)",
        "bg": "rgb(245, 245, 245)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px",
        "disabled": true
      }
    },
    {
      "story": "Saved",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px",
        "disabled": false
      }
    },
    {
      "story": "Saved",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px",
        "disabled": false
      }
    },
    {
      "story": "Server Error",
      "width": 1440,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "12px 13px",
        "disabled": false
      }
    },
    {
      "story": "Server Error",
      "width": 390,
      "styles": {
        "color": "rgb(36, 36, 36)",
        "bg": "rgb(255, 255, 255)",
        "radius": "10px",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "padding": "11px",
        "disabled": false
      }
    },
    "aggregate PASS"
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": []
}

## Supplemental exact inline driver (server message priority only)
```js
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,extname} from 'node:path';
import {readFile,appendFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {AccountResponse,HoldingResponse,UpdateHoldingRequest} from './packages/contracts/dist/index.js';
const require=createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const results=[],unexpected=[],errors=[],resources=[],expected=[];
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const contacts={phone:'+71234567890',contactEmail:'contact@example.test',telegram:'@holding',whatsapp:'+71234567890',website:'https://example.test/'};
const holding=HoldingResponse.parse({id:id(1),ownerAccountId:id(2),name:'Холдинг Точка',description:'Описание холдинга',contacts});
const respond=(r,data,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
const app=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+app.httpServer.address().port;
const root=resolve('apps/web/dist/storybook'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+'/'))throw Error('path');const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream'}).end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const storyOrigin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
function observe(page){page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)(r.url().includes('/api/')?expected:resources).push([r.status(),r.url()]);});}
async function open(options={}){
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(10000);observe(page);
 const data=structuredClone(options.empty?{...holding,name:null,description:null,contacts:Object.fromEntries(Object.keys(contacts).map(k=>[k,null]))}:holding);HoldingResponse.parse(data);
 const account=AccountResponse.parse({id:id(3),type:options.role??'owner',status:'active',email:'login@example.test'});
 const calls=[],held={};
 await page.route('**/api/**',async r=>{
  const req=r.request(),path=new URL(req.url()).pathname;calls.push({path,method:req.method(),body:req.postDataJSON()});
  if(path==='/api/v1/auth/sessions/current')return respond(r,options.session?{}:account,options.session??200);
  if(req.method()==='GET'&&(path==='/api/v1/holdings/mine'||/^\/api\/v1\/admin\/accounts\/[^/]+\/holding$/.test(path))){
   if(options.loading){held.get=r;return;}
   if(options.getError){options.getError=false;return respond(r,{},503);}
   return respond(r,data);
  }
  if(req.method()==='PATCH'&&path==='/api/v1/holdings/'+id(1)){
   const payload=UpdateHoldingRequest.parse(req.postDataJSON());
   if(options.patchError)return respond(r,{},options.patchError);
   Object.assign(data,payload);
   if(options.pending){held.patch=r;return;}
   return respond(r,HoldingResponse.parse(data));
  }
  unexpected.push(req.method()+' '+path);return respond(r,{},418);
 });
 const path=options.path??(options.role==='admin'?'/admin/accounts/'+id(2)+'/holding/edit':'/account/holding/edit');
 await page.goto(origin+path);return {page,context,calls,held,options,data,path};
}
const name=p=>p.getByLabel('Название холдинга',{exact:true}),save=p=>p.getByRole('button',{name:'Сохранить данные',exact:true});
const patches=x=>x.calls.filter(c=>c.method==='PATCH');
async function ready(x){await name(x.page).waitFor();}
async function guard(x,label){await x.page.getByRole('link',{name:label,exact:true}).click();await x.page.getByRole('dialog').waitFor();assert.equal(await x.page.getByRole('dialog').evaluate(el=>el.contains(document.activeElement)),true);await x.page.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(new URL(x.page.url()).pathname,x.path);}
async function styles(page,scope='form'){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const result=await page.locator(scope+' textarea').evaluate(el=>{const s=getComputedStyle(el);return {color:s.color,bg:s.backgroundColor,radius:s.borderRadius,font:s.fontFamily,padding:s.padding};});
 assert.equal(result.radius,'10px');assert.equal(result.color,'rgb(36, 36, 36)');assert.ok(result.font.includes('Segoe UI'));return result;
}
try{
 const x=await open();await ready(x);
 await x.page.route('**/api/v1/holdings/'+id(1),r=>respond(r,{error:{code:'VALIDATION_ERROR',message:'Сервер отклонил данные'}},400));
 await name(x.page).fill('Проверка серверной ошибки');await save(x.page).click();await x.page.getByText('Сервер отклонил данные',{exact:true}).waitFor();
 assert.equal(await name(x.page).inputValue(),'Проверка серверной ошибки');await guard(x,'Просмотр холдинга');
 await x.page.locator('#holding-contactEmail').fill('bad');await save(x.page).click();await x.page.locator('#holding-contactEmail[aria-invalid="true"]').waitFor();assert.equal(await x.page.getByText('Сервер отклонил данные',{exact:true}).count(),0);
 await x.page.locator('#holding-contactEmail').fill(contacts.contactEmail);await x.page.getByText('Сервер отклонил данные',{exact:true}).waitFor();
 await x.context.close();results.push('HttpError message/local priority/dirty PASS');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);
}catch(e){results.push({FAIL:e.stack});throw e;}finally{
 await appendFile('memory/verification/0063-K12c-holding-edit.md','\n## Supplemental browser results\n'+JSON.stringify({results,unexpected,errors,resources,expected},null,2)+'\n');
 await browser.close();await new Promise(r=>server.close(r));await new Promise(r=>app.httpServer.close(r));
}

```

## Supplemental browser results
{
  "results": [
    "HttpError message/local priority/dirty PASS"
  ],
  "unexpected": [],
  "errors": [],
  "resources": [],
  "expected": [
    [
      400,
      "http://127.0.0.1:34539/api/v1/holdings/00000000-0000-4000-8000-000000000001"
    ]
  ]
}

## Final result and limitations

- Source and shared check2/web/Storybook gates PASS. Four production files changed; existing five stories unchanged and use the same HoldingForm. No hook/API/contracts/router/shared UI/publication edits. OwnerNavigation/AppLayout changes belong to concurrent K12b.
- Browser attempt1 reached Storybook Pending after all app scenarios passed. One harness failure: enabled text-color expectation incorrectly applied to disabled textarea. Actual #777 is defined by HoldingForm.module.css .description textarea:disabled and matches shared/ui/TextField.module.css input.input:disabled. No product fix.
- Attempt2 PASS: remaining confirmations, mobile long content, keyboard Tab/focus-visible, all five stories at both widths, aggregate unexpected requests/JS/resource errors zero. Filled/Empty were repeated in the five-story loop; app scenarios from attempt1 were not repeated.
- Supplemental server-message/local-error-priority driver PASS. Expected HTTP fixture statuses400/500/503/401/403 recorded, no live backend requests.
- Screenshot .cache/plan0063/K12c-holding-edit.png is owner1440 full page and has been visually inspected. Mobile390 full-page PNG was streamed directly from browser through SSH and inspected, without another file. Fields, textarea, primary button, wrapping, sidebar and page hierarchy visibly correct. Computed colors, radius, padding and typography recorded above.
- Admin account target change checked via document navigation, not an in-app SPA target switch: no existing control directly switches target on this editor. Key actorId+accountId and HoldingForm key=data.id unchanged by source review. This specific SPA target-change path remains a browser coverage limitation.
- Native OS focus and full publication/location/room flows are not claimed. K12 as a whole remains open.

## Exact commands and final audit

All commands used ssh taskstree-local with one quoted command beginning cd -- /home/vladimir/Documents/TakeRoom, shell=/bin/sh login=false:
- make -C prog sh, stdin pnpm exec prettier --write apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx apps/web/src/pages/holding-edit/ui/HoldingEditPage.module.css apps/web/src/features/edit-holding/ui/HoldingForm.tsx apps/web/src/features/edit-holding/ui/HoldingForm.module.css — PASS; corrective extraction formatted HoldingForm.tsx only.
- Shared coordinator make -C prog check (attempt2), make -C prog sh stdin pnpm --filter @app/web run build and pnpm --filter @app/web run storybook:build — PASS, evidence 0063-K07b12bc15b-batch.md.
- Browser drivers printed above: make -C prog sh stdin node --input-type=module — attempt1 harness failure, attempt2 and supplemental PASS.
- git -C prog diff --check -- apps/web/src/pages/holding-edit/ui/HoldingEditPage.tsx apps/web/src/pages/holding-edit/ui/HoldingEditPage.module.css apps/web/src/features/edit-holding/ui/HoldingForm.tsx apps/web/src/features/edit-holding/ui/HoldingForm.module.css apps/web/src/features/edit-holding/ui/HoldingForm.stories.js memory/verification/0063-K12c-holding-edit.md — PASS.
- Python final audit checks all494 manifest source hashes and new pageCSS/report trailing whitespace/final newline — PASS.

No new tests, scripts, configuration, packages, dependencies, live writes, commit or push. Scoped report and PNG are the only non-source artifacts. Parent plan/status/graph left to coordinator.
