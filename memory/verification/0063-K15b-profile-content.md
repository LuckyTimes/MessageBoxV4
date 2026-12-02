# K15b profile content verification

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. Project commands only direct ssh taskstree-local; Node/pnpm/browser only make -C prog sh Docker.

Baseline: scoped seven source paths clean (git diff empty); new page CSS absent. Whole-workspace dirty baseline retained. Unchanged legacy section/activities CSS rules preserved byte-for-byte; hooks/API/contracts/activity/service/city source not edited. Parent/status untouched.

Source commands: scoped pnpm exec prettier --write of seven source paths inside make -C prog sh; second format of ProfileForm after invalid-field focus integration. git -C prog diff --check PASS. Shared check/web/storybook builds delegated to coordinator, pending GATE_READY.

Stories: all 12 existing exports and UnsavedChangesProvider/Router decorator retained. New prefix takeroom-anthropic-profile-editors-- with suffixes content,pending,read-only,empty,activities,services,optional-terms,hidden-admin-service,save-failure,services-failure,add-service,multiple-drafts. Legacy activities/services stories remain unmigrated.

Reference: anthropic/app.js profileForm; retained clean header, restrained borders, whitespace and form sections. Excluded reference media, age/gender/experience, city editor and other fictional fields. Existing city navigation remains /account. Native unload not claimed; browser scenarios only establish SPA guard.

## Exact browser command

ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh' with stdin shell heredoc node --input-type=module. Script below serves compiled assets on ephemeral loopback, intercepts all /api/** before navigate, aborts unknown and external requests, uses schema-valid in-memory data, never forwards API or writes real data; finally closes browser/server. GET dependencies and content PATCH listed by results. Activity/service mutation endpoints deliberately unavailable unless exercised; unknown fails report.

```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {AccountResponse,PractitionerDetailsResponse,PractitionerProfileResponse,ActivityListResponse,ServiceListResponse,UpdatePractitionerContentRequest,PractitionerScheduleResponse,PublicationResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K15b-profile-content.md';
const id='00000000-0000-4000-8000-000000000101',actor='00000000-0000-4000-8000-000000000001',activity='00000000-0000-4000-8000-000000000201',service='00000000-0000-4000-8000-000000000301';
const profile=PractitionerDetailsResponse.parse({id,name:'Анна Мастер',city:null,editable:true,description:'Описание мастера',education:'Образование',contacts:{phone:'+7 000 000-00-00',contactEmail:'public@example.test',telegram:'@example',whatsapp:null,website:'https://example.test'},activities:[{id:activity,name:'Массажист',visible:true},{id:'00000000-0000-4000-8000-000000000202',name:'Скрытая деятельность',visible:false}],services:[{serviceId:service,name:'Массаж лица',visible:true,price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:25},{serviceId:'00000000-0000-4000-8000-000000000302',name:'Без условий',visible:true,price:null,durationMinutes:null},{serviceId:'00000000-0000-4000-8000-000000000303',name:'Скрытая услуга',visible:false,price:null,durationMinutes:50}]});
const activities=ActivityListResponse.parse({items:[{id:activity,name:'Массажист'}]});
const services=ServiceListResponse.parse({items:profile.services.filter(x=>x.visible).map(x=>({id:x.serviceId,name:x.name,activityIds:[]}))});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const schedule=PractitionerScheduleResponse.parse({practitionerId:id,name:profile.name,city:null,schedule:{weekly:[],exceptions:[]}});
const results=[],unknown=[],errors=[],requests=[],mutations=[],servers=[],computed=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',message:e.message});}}
async function serve(root){root=resolve(root);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let data;try{data=await readFile(p);}catch{p=root+'/index.html';data=await readFile(p);}res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(p)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port;}
let browser;
try{
const web=await serve('apps/web/dist'),story=await serve('apps/web/dist/storybook');browser=await chromium.launch({headless:true});
async function scenario(o,fn){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}});const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));
 let current=PractitionerDetailsResponse.parse({...structuredClone(profile),...o.profile}),detailCalls=0,optionCalls=0,patchCalls=0;const saved=[];
 const account=AccountResponse.parse({id:o.actor??actor,type:o.role??'practitioner',email:'fixture@example.test',status:'active'});
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method();
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(!path.startsWith('/api/')){if(u.origin===web)return route.continue();unknown.push('external '+req.url());return route.abort();}
  requests.push(method+' '+path);
  if(path==='/api/v1/auth/sessions/current'&&method==='GET')return o.guest?send({},401):send(account);
  if((path==='/api/v1/practitioners/mine/details'||path==='/api/v1/admin/practitioners/'+id+'/details')&&method==='GET'){detailCalls++;if(o.pending&&detailCalls===1)await new Promise(r=>setTimeout(r,900));if(o.error&&detailCalls===1)return send({},503);return send(current);}
  if(path==='/api/v1/catalogs/activities'&&method==='GET'){optionCalls++;if(o.optionsError&&optionCalls===1)return send({},503);return send(activities);}
  if(path==='/api/v1/catalogs/services'&&method==='GET')return send(services);
  if((path==='/api/v1/practitioners/mine/content'||path==='/api/v1/admin/practitioners/'+id+'/content')&&method==='PATCH'){
    patchCalls++;const body=UpdatePractitionerContentRequest.parse(req.postDataJSON());saved.push(body);mutations.push({path,body});
    if(o.saveDelay)await new Promise(r=>setTimeout(r,700));
    if(o.saveFailure&&patchCalls===1)return send({},503);
    current=PractitionerDetailsResponse.parse({...current,...body,contacts:{...current.contacts,...body.contacts}});return send(current);
  }
  if((path==='/api/v1/practitioners/mine'||path==='/api/v1/admin/accounts/'+actor+'/practitioner')&&method==='GET')return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));
  if((path==='/api/v1/practitioners/mine/schedule'||path==='/api/v1/admin/practitioners/'+id+'/schedule')&&method==='GET')return send(schedule);
  if(path==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(publication);
  unknown.push(method+' '+path);return route.abort();
 });
 try{await p.goto(web+(o.admin?'/admin/accounts/'+actor+'/practitioner':'/account/profile/edit'));await fn(p,{saved,getCurrent:()=>current,count:()=>patchCalls,detailCount:()=>detailCalls});}finally{await ctx.close();}
}
const form=p=>p.getByRole('form',{name:'Содержание профиля мастера'}),save=p=>form(p).getByRole('button',{name:'Сохранить профиль',exact:true});
await check('desktop loaded keyboard labels exact service terms screenshot',()=>scenario({},async(p,s)=>{
 await form(p).waitFor();assert.equal(await p.getByRole('heading',{level:1}).count(),1);
 assert.equal(await p.getByLabel('Цена услуги, ₽ (необязательно)').first().inputValue(),'92233720368547758,07');
 assert.equal(await p.getByLabel('Длительность услуги, минут (необязательно)').first().inputValue(),'25');
 await p.getByText('Скрытая услуга',{exact:true}).waitFor();await p.getByText('Скрытая деятельность (скрыта в справочнике)',{exact:true}).waitFor();
 assert.ok(await save(p).isDisabled());await p.getByLabel('Имя мастера').focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'practitioner-description');
 computed.push(await p.locator('#practitioner-description').evaluate(el=>{const s=getComputedStyle(el);return {font:s.fontFamily,color:s.color,lineHeight:s.lineHeight,focus:s.outlineColor};}));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mkdir('artifacts/anthropic-migration-0063',{recursive:true});await p.screenshot({path:'artifacts/anthropic-migration-0063/K15b-profile-content.png',fullPage:true});
}));
await check('valid patch optional null pending success clean navigation',()=>scenario({saveDelay:true},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('Анна Новая');await p.getByLabel('Описание',{exact:true}).fill('');await p.getByLabel('Телефон',{exact:true}).fill('');
 await save(p).click();assert.ok(await save(p).isDisabled());await p.getByText('Изменения сохранены',{exact:true}).waitFor();
 assert.deepEqual(s.saved,[{name:'Анна Новая',description:null,contacts:{phone:null}}]);assert.deepEqual(s.getCurrent().services,profile.services);assert.ok(await save(p).isDisabled());
 await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.waitForURL('**/account/profile');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('invalid name email website block PATCH associate focus errors',()=>scenario({},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('');await p.getByLabel('Контактный email',{exact:true}).fill('bad');await p.getByLabel('Сайт',{exact:true}).fill('ftp://example.test');await save(p).click();
 await p.locator('#practitioner-name[aria-invalid="true"]').waitFor();await p.waitForFunction(()=>document.activeElement.id==='practitioner-name');
 for(const label of ['Имя мастера','Контактный email','Сайт']){const field=p.getByLabel(label,{exact:true});const described=await field.getAttribute('aria-describedby');assert.ok(described);await p.locator('[id="'+described+'"]').waitFor();}
 assert.equal(s.count(),0);
}));
await check('save failure draft retry feedback clear',()=>scenario({saveFailure:true},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('После сбоя');await save(p).click();await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'После сбоя');
 await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.equal(s.count(),2);await p.getByLabel('Образование').fill('Новый текст');assert.equal(await p.getByText('Изменения сохранены',{exact:true}).count(),0);
}));
await check('profile pending',()=>scenario({pending:true},async p=>{await p.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();await form(p).waitFor();}));
await check('profile error retry',()=>scenario({error:true},async(p,s)=>{await p.getByText('Не удалось загрузить профиль',{exact:true}).waitFor();await p.getByRole('button',{name:'Повторить',exact:true}).click();await form(p).waitFor();assert.equal(s.detailCount(),2);}));
await check('catalog error content available retry',()=>scenario({optionsError:true},async p=>{await form(p).waitFor();await p.getByLabel('Имя мастера').fill('Черновик');await p.getByRole('button',{name:'Повторить загрузку справочников'}).click();await p.getByRole('heading',{name:'Услуги мастера',exact:true}).waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Черновик');}));
await check('read-only',()=>scenario({profile:{editable:false}},async p=>{await form(p).waitFor();for(const el of await form(p).locator('input,textarea,button').all())assert.ok(await el.isDisabled());}));
await check('empty optional city null long data mobile',()=>scenario({profile:{name:'Анна '.repeat(12).trim(),description:'Длинное описание '.repeat(80),education:null,contacts:{phone:'1'.repeat(100),contactEmail:null,telegram:null,whatsapp:null,website:'https://example.test/'+ 'long'.repeat(50)}}},async p=>{await form(p).waitFor();await p.setViewportSize({width:390,height:844});assert.equal(new URL(p.url()).pathname,'/account/profile/edit');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.getByLabel('Образование').inputValue(),'');}));
for(const target of ['Посмотреть профиль','Мой аккаунт и город'])await check('dirty cancel confirm '+target,()=>scenario({},async p=>{await p.getByLabel('Имя мастера').fill('Черновик');await p.getByRole('link',{name:target,exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Черновик');await p.getByRole('link',{name:target,exact:true}).click();await p.getByRole('button',{name:'Уйти без сохранения'}).click();await p.waitForURL('**'+(target==='Посмотреть профиль'?'/account/profile':'/account'));}));
await check('content save retains independent service draft guard values',()=>scenario({},async(p,s)=>{await p.getByLabel('Длительность услуги, минут (необязательно)').first().fill('50');await p.getByLabel('Имя мастера').fill('Сохранено содержание');await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(s.getCurrent().services,profile.services);assert.equal(await p.getByLabel('Длительность услуги, минут (необязательно)').first().inputValue(),'50');await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();}));
await check('new actor context clean',()=>scenario({actor:'00000000-0000-4000-8000-000000000002',profile:{name:'Другой мастер'}},async p=>{await form(p).waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Другой мастер');assert.ok(await save(p).isDisabled());}));
for(const role of ['owner','admin'])await check(role+' denied own editor',()=>scenario({role},async(p,s)=>{await p.getByText('Доступ запрещён',{exact:true}).waitFor();assert.equal(await form(p).count(),0);assert.equal(s.detailCount(),0);}));
await check('guest login',()=>scenario({guest:true},async(p,s)=>{await p.waitForURL('**/login');assert.equal(s.detailCount(),0);}));
await check('admin real route read-only',()=>scenario({admin:true,role:'admin',profile:{editable:false}},async p=>{await form(p).waitFor();assert.ok(await p.getByLabel('Имя мастера').isDisabled());assert.equal(await p.getByLabel('Имя мастера').inputValue(),profile.name);}));
await check('admin content target',()=>scenario({admin:true,role:'admin'},async(p,s)=>{await form(p).waitFor();await p.getByLabel('Имя мастера').fill('Администратор изменил');await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(s.saved,[{name:'Администратор изменил'}]);}));
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/Profile editors');assert.equal(entries.length,12);
for(const e of entries)await check('story '+e.id,async()=>{
 const ctx=await browser.newContext();const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===story&&!u.pathname.startsWith('/api/'))return route.continue();unknown.push('storybook '+u.href);return route.abort();});
 try{await p.goto(story+'/iframe.html?id='+e.id+'&viewMode=story');const root=p.locator('#storybook-root');await root.locator('input,select,button').first().waitFor();
 if(['Pending','Read Only'].includes(e.name))assert.ok(await root.getByLabel('Имя мастера').isDisabled());
 if(e.name==='Empty')assert.equal(await root.getByLabel('Описание',{exact:true}).inputValue(),'');
 if(e.name==='Save Failure'){await root.getByLabel('Имя мастера').fill('Ошибка');await root.getByRole('button',{name:'Сохранить профиль',exact:true}).click();assert.equal(await root.getByLabel('Имя мастера').inputValue(),'Ошибка');await root.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();}
 if(e.name==='Multiple Drafts'){await root.getByLabel('Длительность услуги, минут (необязательно)').first().fill('50');await root.getByLabel('Имя мастера').fill('Черновик');await root.getByRole('button',{name:'Сохранить профиль',exact:true}).click();await root.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();}
 }finally{await ctx.close();}
});
await check('no unexpected API external JS',()=>{assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);});
}finally{if(browser)await browser.close();for(const s of servers)await new Promise(r=>s.close(r));await appendFile(report,'\n## Browser results\n\n'+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify({results,computed,requests:[...new Set(requests)],mutations,unknown,errors},null,2)+'\n'+String.fromCharCode(96).repeat(3)+'\n');console.log(JSON.stringify({results,computed,unknown,errors},null,2));}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;

```

## Browser results

```json
{
  "results": [
    {
      "name": "desktop loaded keyboard labels exact service terms screenshot",
      "status": "PASS"
    },
    {
      "name": "valid patch optional null pending success clean navigation",
      "status": "PASS"
    },
    {
      "name": "invalid name email website block PATCH associate focus errors",
      "status": "FAIL",
      "message": "locator.getAttribute: Timeout 7000ms exceeded.\nCall log:\n  - waiting for getByLabel('Имя мастера', { exact: true })\n"
    },
    {
      "name": "save failure draft retry feedback clear",
      "status": "PASS"
    },
    {
      "name": "profile pending",
      "status": "PASS"
    },
    {
      "name": "profile error retry",
      "status": "PASS"
    },
    {
      "name": "catalog error content available retry",
      "status": "PASS"
    },
    {
      "name": "read-only",
      "status": "PASS"
    },
    {
      "name": "empty optional city null long data mobile",
      "status": "PASS"
    },
    {
      "name": "dirty cancel confirm Посмотреть профиль",
      "status": "PASS"
    },
    {
      "name": "dirty cancel confirm Мой аккаунт и город",
      "status": "PASS"
    },
    {
      "name": "content save retains independent service draft guard values",
      "status": "PASS"
    },
    {
      "name": "new actor context clean",
      "status": "PASS"
    },
    {
      "name": "owner denied own editor",
      "status": "PASS"
    },
    {
      "name": "admin denied own editor",
      "status": "PASS"
    },
    {
      "name": "guest login",
      "status": "PASS"
    },
    {
      "name": "admin real route read-only",
      "status": "PASS"
    },
    {
      "name": "admin content target",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--content",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--pending",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--read-only",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--empty",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--activities",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--services",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--optional-terms",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--hidden-admin-service",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--save-failure",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--services-failure",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--add-service",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-profile-editors--multiple-drafts",
      "status": "PASS"
    },
    {
      "name": "no unexpected API external JS",
      "status": "PASS"
    }
  ],
  "computed": [
    {
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "color": "rgb(36, 36, 36)",
      "lineHeight": "22.5px",
      "focus": "rgb(154, 172, 235)"
    }
  ],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "PATCH /api/v1/practitioners/mine/content",
    "GET /api/v1/practitioners/00000000-0000-4000-8000-000000000101/publication",
    "GET /api/v1/practitioners/mine/schedule",
    "GET /api/v1/admin/accounts/00000000-0000-4000-8000-000000000001/practitioner",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/details",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/schedule",
    "PATCH /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/content"
  ],
  "mutations": [
    {
      "path": "/api/v1/practitioners/mine/content",
      "body": {
        "name": "Анна Новая",
        "description": null,
        "contacts": {
          "phone": null
        }
      }
    },
    {
      "path": "/api/v1/practitioners/mine/content",
      "body": {
        "name": "После сбоя"
      }
    },
    {
      "path": "/api/v1/practitioners/mine/content",
      "body": {
        "name": "После сбоя"
      }
    },
    {
      "path": "/api/v1/practitioners/mine/content",
      "body": {
        "name": "Сохранено содержание"
      }
    },
    {
      "path": "/api/v1/admin/practitioners/00000000-0000-4000-8000-000000000101/content",
      "body": {
        "name": "Администратор изменил"
      }
    }
  ],
  "unknown": [],
  "errors": []
}
```

## Targeted retry 2

First acceptance: 30 PASS, one locator failure. Required name label contains visual required marker, so exact getByLabel name was too strict; aria-invalid and focus had already passed. No product change. Retry only invalid-field scenario plus network/JS assertion, with name locator exact:false; other field labels remain exact. Exact script follows.

```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {AccountResponse,PractitionerDetailsResponse,PractitionerProfileResponse,ActivityListResponse,ServiceListResponse,UpdatePractitionerContentRequest,PractitionerScheduleResponse,PublicationResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K15b-profile-content.md';
const id='00000000-0000-4000-8000-000000000101',actor='00000000-0000-4000-8000-000000000001',activity='00000000-0000-4000-8000-000000000201',service='00000000-0000-4000-8000-000000000301';
const profile=PractitionerDetailsResponse.parse({id,name:'Анна Мастер',city:null,editable:true,description:'Описание мастера',education:'Образование',contacts:{phone:'+7 000 000-00-00',contactEmail:'public@example.test',telegram:'@example',whatsapp:null,website:'https://example.test'},activities:[{id:activity,name:'Массажист',visible:true},{id:'00000000-0000-4000-8000-000000000202',name:'Скрытая деятельность',visible:false}],services:[{serviceId:service,name:'Массаж лица',visible:true,price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:25},{serviceId:'00000000-0000-4000-8000-000000000302',name:'Без условий',visible:true,price:null,durationMinutes:null},{serviceId:'00000000-0000-4000-8000-000000000303',name:'Скрытая услуга',visible:false,price:null,durationMinutes:50}]});
const activities=ActivityListResponse.parse({items:[{id:activity,name:'Массажист'}]});
const services=ServiceListResponse.parse({items:profile.services.filter(x=>x.visible).map(x=>({id:x.serviceId,name:x.name,activityIds:[]}))});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const schedule=PractitionerScheduleResponse.parse({practitionerId:id,name:profile.name,city:null,schedule:{weekly:[],exceptions:[]}});
const results=[],unknown=[],errors=[],requests=[],mutations=[],servers=[],computed=[];
async function check(name,fn){if(!name.startsWith('invalid name')&&!name.startsWith('no unexpected'))return;try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',message:e.message});}}
async function serve(root){root=resolve(root);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let data;try{data=await readFile(p);}catch{p=root+'/index.html';data=await readFile(p);}res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(p)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port;}
let browser;
try{
const web=await serve('apps/web/dist'),story=await serve('apps/web/dist/storybook');browser=await chromium.launch({headless:true});
async function scenario(o,fn){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}});const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));
 let current=PractitionerDetailsResponse.parse({...structuredClone(profile),...o.profile}),detailCalls=0,optionCalls=0,patchCalls=0;const saved=[];
 const account=AccountResponse.parse({id:o.actor??actor,type:o.role??'practitioner',email:'fixture@example.test',status:'active'});
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method();
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(!path.startsWith('/api/')){if(u.origin===web)return route.continue();unknown.push('external '+req.url());return route.abort();}
  requests.push(method+' '+path);
  if(path==='/api/v1/auth/sessions/current'&&method==='GET')return o.guest?send({},401):send(account);
  if((path==='/api/v1/practitioners/mine/details'||path==='/api/v1/admin/practitioners/'+id+'/details')&&method==='GET'){detailCalls++;if(o.pending&&detailCalls===1)await new Promise(r=>setTimeout(r,900));if(o.error&&detailCalls===1)return send({},503);return send(current);}
  if(path==='/api/v1/catalogs/activities'&&method==='GET'){optionCalls++;if(o.optionsError&&optionCalls===1)return send({},503);return send(activities);}
  if(path==='/api/v1/catalogs/services'&&method==='GET')return send(services);
  if((path==='/api/v1/practitioners/mine/content'||path==='/api/v1/admin/practitioners/'+id+'/content')&&method==='PATCH'){
    patchCalls++;const body=UpdatePractitionerContentRequest.parse(req.postDataJSON());saved.push(body);mutations.push({path,body});
    if(o.saveDelay)await new Promise(r=>setTimeout(r,700));
    if(o.saveFailure&&patchCalls===1)return send({},503);
    current=PractitionerDetailsResponse.parse({...current,...body,contacts:{...current.contacts,...body.contacts}});return send(current);
  }
  if((path==='/api/v1/practitioners/mine'||path==='/api/v1/admin/accounts/'+actor+'/practitioner')&&method==='GET')return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));
  if((path==='/api/v1/practitioners/mine/schedule'||path==='/api/v1/admin/practitioners/'+id+'/schedule')&&method==='GET')return send(schedule);
  if(path==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(publication);
  unknown.push(method+' '+path);return route.abort();
 });
 try{await p.goto(web+(o.admin?'/admin/accounts/'+actor+'/practitioner':'/account/profile/edit'));await fn(p,{saved,getCurrent:()=>current,count:()=>patchCalls,detailCount:()=>detailCalls});}finally{await ctx.close();}
}
const form=p=>p.getByRole('form',{name:'Содержание профиля мастера'}),save=p=>form(p).getByRole('button',{name:'Сохранить профиль',exact:true});
await check('desktop loaded keyboard labels exact service terms screenshot',()=>scenario({},async(p,s)=>{
 await form(p).waitFor();assert.equal(await p.getByRole('heading',{level:1}).count(),1);
 assert.equal(await p.getByLabel('Цена услуги, ₽ (необязательно)').first().inputValue(),'92233720368547758,07');
 assert.equal(await p.getByLabel('Длительность услуги, минут (необязательно)').first().inputValue(),'25');
 await p.getByText('Скрытая услуга',{exact:true}).waitFor();await p.getByText('Скрытая деятельность (скрыта в справочнике)',{exact:true}).waitFor();
 assert.ok(await save(p).isDisabled());await p.getByLabel('Имя мастера').focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'practitioner-description');
 computed.push(await p.locator('#practitioner-description').evaluate(el=>{const s=getComputedStyle(el);return {font:s.fontFamily,color:s.color,lineHeight:s.lineHeight,focus:s.outlineColor};}));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mkdir('artifacts/anthropic-migration-0063',{recursive:true});await p.screenshot({path:'artifacts/anthropic-migration-0063/K15b-profile-content.png',fullPage:true});
}));
await check('valid patch optional null pending success clean navigation',()=>scenario({saveDelay:true},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('Анна Новая');await p.getByLabel('Описание',{exact:true}).fill('');await p.getByLabel('Телефон',{exact:true}).fill('');
 await save(p).click();assert.ok(await save(p).isDisabled());await p.getByText('Изменения сохранены',{exact:true}).waitFor();
 assert.deepEqual(s.saved,[{name:'Анна Новая',description:null,contacts:{phone:null}}]);assert.deepEqual(s.getCurrent().services,profile.services);assert.ok(await save(p).isDisabled());
 await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.waitForURL('**/account/profile');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('invalid name email website block PATCH associate focus errors',()=>scenario({},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('');await p.getByLabel('Контактный email',{exact:true}).fill('bad');await p.getByLabel('Сайт',{exact:true}).fill('ftp://example.test');await save(p).click();
 await p.locator('#practitioner-name[aria-invalid="true"]').waitFor();await p.waitForFunction(()=>document.activeElement.id==='practitioner-name');
 for(const label of ['Имя мастера','Контактный email','Сайт']){const field=p.getByLabel(label,{exact:label!=='Имя мастера'});const described=await field.getAttribute('aria-describedby');assert.ok(described);await p.locator('[id="'+described+'"]').waitFor();}
 assert.equal(s.count(),0);
}));
await check('save failure draft retry feedback clear',()=>scenario({saveFailure:true},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('После сбоя');await save(p).click();await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'После сбоя');
 await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.equal(s.count(),2);await p.getByLabel('Образование').fill('Новый текст');assert.equal(await p.getByText('Изменения сохранены',{exact:true}).count(),0);
}));
await check('profile pending',()=>scenario({pending:true},async p=>{await p.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();await form(p).waitFor();}));
await check('profile error retry',()=>scenario({error:true},async(p,s)=>{await p.getByText('Не удалось загрузить профиль',{exact:true}).waitFor();await p.getByRole('button',{name:'Повторить',exact:true}).click();await form(p).waitFor();assert.equal(s.detailCount(),2);}));
await check('catalog error content available retry',()=>scenario({optionsError:true},async p=>{await form(p).waitFor();await p.getByLabel('Имя мастера').fill('Черновик');await p.getByRole('button',{name:'Повторить загрузку справочников'}).click();await p.getByRole('heading',{name:'Услуги мастера',exact:true}).waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Черновик');}));
await check('read-only',()=>scenario({profile:{editable:false}},async p=>{await form(p).waitFor();for(const el of await form(p).locator('input,textarea,button').all())assert.ok(await el.isDisabled());}));
await check('empty optional city null long data mobile',()=>scenario({profile:{name:'Анна '.repeat(12).trim(),description:'Длинное описание '.repeat(80),education:null,contacts:{phone:'1'.repeat(100),contactEmail:null,telegram:null,whatsapp:null,website:'https://example.test/'+ 'long'.repeat(50)}}},async p=>{await form(p).waitFor();await p.setViewportSize({width:390,height:844});assert.equal(new URL(p.url()).pathname,'/account/profile/edit');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.getByLabel('Образование').inputValue(),'');}));
for(const target of ['Посмотреть профиль','Мой аккаунт и город'])await check('dirty cancel confirm '+target,()=>scenario({},async p=>{await p.getByLabel('Имя мастера').fill('Черновик');await p.getByRole('link',{name:target,exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Черновик');await p.getByRole('link',{name:target,exact:true}).click();await p.getByRole('button',{name:'Уйти без сохранения'}).click();await p.waitForURL('**'+(target==='Посмотреть профиль'?'/account/profile':'/account'));}));
await check('content save retains independent service draft guard values',()=>scenario({},async(p,s)=>{await p.getByLabel('Длительность услуги, минут (необязательно)').first().fill('50');await p.getByLabel('Имя мастера').fill('Сохранено содержание');await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(s.getCurrent().services,profile.services);assert.equal(await p.getByLabel('Длительность услуги, минут (необязательно)').first().inputValue(),'50');await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();}));
await check('new actor context clean',()=>scenario({actor:'00000000-0000-4000-8000-000000000002',profile:{name:'Другой мастер'}},async p=>{await form(p).waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Другой мастер');assert.ok(await save(p).isDisabled());}));
for(const role of ['owner','admin'])await check(role+' denied own editor',()=>scenario({role},async(p,s)=>{await p.getByText('Доступ запрещён',{exact:true}).waitFor();assert.equal(await form(p).count(),0);assert.equal(s.detailCount(),0);}));
await check('guest login',()=>scenario({guest:true},async(p,s)=>{await p.waitForURL('**/login');assert.equal(s.detailCount(),0);}));
await check('admin real route read-only',()=>scenario({admin:true,role:'admin',profile:{editable:false}},async p=>{await form(p).waitFor();assert.ok(await p.getByLabel('Имя мастера').isDisabled());assert.equal(await p.getByLabel('Имя мастера').inputValue(),profile.name);}));
await check('admin content target',()=>scenario({admin:true,role:'admin'},async(p,s)=>{await form(p).waitFor();await p.getByLabel('Имя мастера').fill('Администратор изменил');await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(s.saved,[{name:'Администратор изменил'}]);}));
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/Profile editors');assert.equal(entries.length,12);
for(const e of entries)await check('story '+e.id,async()=>{
 const ctx=await browser.newContext();const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===story&&!u.pathname.startsWith('/api/'))return route.continue();unknown.push('storybook '+u.href);return route.abort();});
 try{await p.goto(story+'/iframe.html?id='+e.id+'&viewMode=story');const root=p.locator('#storybook-root');await root.locator('input,select,button').first().waitFor();
 if(['Pending','Read Only'].includes(e.name))assert.ok(await root.getByLabel('Имя мастера').isDisabled());
 if(e.name==='Empty')assert.equal(await root.getByLabel('Описание',{exact:true}).inputValue(),'');
 if(e.name==='Save Failure'){await root.getByLabel('Имя мастера').fill('Ошибка');await root.getByRole('button',{name:'Сохранить профиль',exact:true}).click();assert.equal(await root.getByLabel('Имя мастера').inputValue(),'Ошибка');await root.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();}
 if(e.name==='Multiple Drafts'){await root.getByLabel('Длительность услуги, минут (необязательно)').first().fill('50');await root.getByLabel('Имя мастера').fill('Черновик');await root.getByRole('button',{name:'Сохранить профиль',exact:true}).click();await root.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();}
 }finally{await ctx.close();}
});
await check('no unexpected API external JS',()=>{assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);});
}finally{if(browser)await browser.close();for(const s of servers)await new Promise(r=>s.close(r));await appendFile(report,'\n## Browser results\n\n'+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify({results,computed,requests:[...new Set(requests)],mutations,unknown,errors},null,2)+'\n'+String.fromCharCode(96).repeat(3)+'\n');console.log(JSON.stringify({results,computed,unknown,errors},null,2));}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;

```

## Browser results

```json
{
  "results": [
    {
      "name": "invalid name email website block PATCH associate focus errors",
      "status": "PASS"
    },
    {
      "name": "no unexpected API external JS",
      "status": "PASS"
    }
  ],
  "computed": [],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services"
  ],
  "mutations": [],
  "unknown": [],
  "errors": []
}
```

## Supplemental unchanged-slot smoke

Additional targeted coverage: existing activity PATCH and service PATCH intercepted and parsed, independent selection, exact price, 50 minutes, content draft retention; fully empty optionals and computed headings. Previous PASS scenarios skipped. Exact script:

```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {AccountResponse,PractitionerDetailsResponse,PractitionerProfileResponse,ActivityListResponse,ServiceListResponse,UpdatePractitionerContentRequest,UpdatePractitionerActivitiesRequest,UpdatePractitionerServicesRequest,PractitionerScheduleResponse,PublicationResponse} from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K15b-profile-content.md';
const id='00000000-0000-4000-8000-000000000101',actor='00000000-0000-4000-8000-000000000001',activity='00000000-0000-4000-8000-000000000201',service='00000000-0000-4000-8000-000000000301';
const profile=PractitionerDetailsResponse.parse({id,name:'Анна Мастер',city:null,editable:true,description:'Описание мастера',education:'Образование',contacts:{phone:'+7 000 000-00-00',contactEmail:'public@example.test',telegram:'@example',whatsapp:null,website:'https://example.test'},activities:[{id:activity,name:'Массажист',visible:true},{id:'00000000-0000-4000-8000-000000000202',name:'Скрытая деятельность',visible:false}],services:[{serviceId:service,name:'Массаж лица',visible:true,price:{minor:'9223372036854775807',currency:'RUB'},durationMinutes:25},{serviceId:'00000000-0000-4000-8000-000000000302',name:'Без условий',visible:true,price:null,durationMinutes:null},{serviceId:'00000000-0000-4000-8000-000000000303',name:'Скрытая услуга',visible:false,price:null,durationMinutes:50}]});
const activities=ActivityListResponse.parse({items:[{id:activity,name:'Массажист'}]});
const services=ServiceListResponse.parse({items:profile.services.filter(x=>x.visible).map(x=>({id:x.serviceId,name:x.name,activityIds:[]}))});
const publication=PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const schedule=PractitionerScheduleResponse.parse({practitionerId:id,name:profile.name,city:null,schedule:{weekly:[],exceptions:[]}});
const results=[],unknown=[],errors=[],requests=[],mutations=[],servers=[],computed=[];
async function check(name,fn){if(!name.startsWith('supplement')&&!name.startsWith('no unexpected'))return;try{await fn();results.push({name,status:'PASS'});}catch(e){results.push({name,status:'FAIL',message:e.message});}}
async function serve(root){root=resolve(root);const s=createServer(async(req,res)=>{try{let p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))p=root+'/index.html';let data;try{data=await readFile(p);}catch{p=root+'/index.html';data=await readFile(p);}res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'})[extname(p)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}});await new Promise(r=>s.listen(0,'127.0.0.1',r));servers.push(s);return 'http://127.0.0.1:'+s.address().port;}
let browser;
try{
const web=await serve('apps/web/dist'),story=await serve('apps/web/dist/storybook');browser=await chromium.launch({headless:true});
async function scenario(o,fn){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}});const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));
 let current=PractitionerDetailsResponse.parse({...structuredClone(profile),...o.profile}),detailCalls=0,optionCalls=0,patchCalls=0;const saved=[];
 const account=AccountResponse.parse({id:o.actor??actor,type:o.role??'practitioner',email:'fixture@example.test',status:'active'});
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname,method=req.method();
  const send=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(!path.startsWith('/api/')){if(u.origin===web)return route.continue();unknown.push('external '+req.url());return route.abort();}
  requests.push(method+' '+path);
  if(path==='/api/v1/auth/sessions/current'&&method==='GET')return o.guest?send({},401):send(account);
  if((path==='/api/v1/practitioners/mine/details'||path==='/api/v1/admin/practitioners/'+id+'/details')&&method==='GET'){detailCalls++;if(o.pending&&detailCalls===1)await new Promise(r=>setTimeout(r,900));if(o.error&&detailCalls===1)return send({},503);return send(current);}
  if(path==='/api/v1/catalogs/activities'&&method==='GET'){optionCalls++;if(o.optionsError&&optionCalls===1)return send({},503);return send(activities);}
  if(path==='/api/v1/catalogs/services'&&method==='GET')return send(services);
  if((path==='/api/v1/practitioners/mine/content'||path==='/api/v1/admin/practitioners/'+id+'/content')&&method==='PATCH'){
    patchCalls++;const body=UpdatePractitionerContentRequest.parse(req.postDataJSON());saved.push(body);mutations.push({path,body});
    if(o.saveDelay)await new Promise(r=>setTimeout(r,700));
    if(o.saveFailure&&patchCalls===1)return send({},503);
    current=PractitionerDetailsResponse.parse({...current,...body,contacts:{...current.contacts,...body.contacts}});return send(current);
  }
  if((path==='/api/v1/practitioners/mine'||path==='/api/v1/admin/accounts/'+actor+'/practitioner')&&method==='GET')return send(PractitionerProfileResponse.parse({id:current.id,name:current.name,city:current.city}));
  if((path==='/api/v1/practitioners/mine/schedule'||path==='/api/v1/admin/practitioners/'+id+'/schedule')&&method==='GET')return send(schedule);
  if(path==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(publication);
  if(path==='/api/v1/practitioners/mine/activities'&&method==='PATCH'){
    const body=UpdatePractitionerActivitiesRequest.parse(req.postDataJSON());mutations.push({path,body});
    current=PractitionerDetailsResponse.parse({...current,activities:current.activities.filter(x=>!body.removeIds.includes(x.id)).concat(body.addIds.map(id=>({...activities.items.find(x=>x.id===id),visible:true})))});
    return send(current);
  }
  if(path==='/api/v1/practitioners/mine/services'&&method==='PATCH'){
    const body=UpdatePractitionerServicesRequest.parse(req.postDataJSON());mutations.push({path,body});
    current=PractitionerDetailsResponse.parse({...current,services:current.services.map(x=>({...x,...body.upsert.find(u=>u.serviceId===x.serviceId)})).filter(x=>!body.removeIds.includes(x.serviceId))});
    return send(current);
  }
  unknown.push(method+' '+path);return route.abort();
 });
 try{await p.goto(web+(o.admin?'/admin/accounts/'+actor+'/practitioner':'/account/profile/edit'));await fn(p,{saved,getCurrent:()=>current,count:()=>patchCalls,detailCount:()=>detailCalls});}finally{await ctx.close();}
}
const form=p=>p.getByRole('form',{name:'Содержание профиля мастера'}),save=p=>form(p).getByRole('button',{name:'Сохранить профиль',exact:true});
await check('desktop loaded keyboard labels exact service terms screenshot',()=>scenario({},async(p,s)=>{
 await form(p).waitFor();assert.equal(await p.getByRole('heading',{level:1}).count(),1);
 assert.equal(await p.getByLabel('Цена услуги, ₽ (необязательно)').first().inputValue(),'92233720368547758,07');
 assert.equal(await p.getByLabel('Длительность услуги, минут (необязательно)').first().inputValue(),'25');
 await p.getByText('Скрытая услуга',{exact:true}).waitFor();await p.getByText('Скрытая деятельность (скрыта в справочнике)',{exact:true}).waitFor();
 assert.ok(await save(p).isDisabled());await p.getByLabel('Имя мастера').focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'practitioner-description');
 computed.push(await p.locator('#practitioner-description').evaluate(el=>{const s=getComputedStyle(el);return {font:s.fontFamily,color:s.color,lineHeight:s.lineHeight,focus:s.outlineColor};}));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mkdir('artifacts/anthropic-migration-0063',{recursive:true});await p.screenshot({path:'artifacts/anthropic-migration-0063/K15b-profile-content.png',fullPage:true});
}));
await check('valid patch optional null pending success clean navigation',()=>scenario({saveDelay:true},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('Анна Новая');await p.getByLabel('Описание',{exact:true}).fill('');await p.getByLabel('Телефон',{exact:true}).fill('');
 await save(p).click();assert.ok(await save(p).isDisabled());await p.getByText('Изменения сохранены',{exact:true}).waitFor();
 assert.deepEqual(s.saved,[{name:'Анна Новая',description:null,contacts:{phone:null}}]);assert.deepEqual(s.getCurrent().services,profile.services);assert.ok(await save(p).isDisabled());
 await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.waitForURL('**/account/profile');assert.equal(await p.getByRole('dialog').count(),0);
}));
await check('invalid name email website block PATCH associate focus errors',()=>scenario({},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('');await p.getByLabel('Контактный email',{exact:true}).fill('bad');await p.getByLabel('Сайт',{exact:true}).fill('ftp://example.test');await save(p).click();
 await p.locator('#practitioner-name[aria-invalid="true"]').waitFor();await p.waitForFunction(()=>document.activeElement.id==='practitioner-name');
 for(const label of ['Имя мастера','Контактный email','Сайт']){const field=p.getByLabel(label,{exact:true});const described=await field.getAttribute('aria-describedby');assert.ok(described);await p.locator('[id="'+described+'"]').waitFor();}
 assert.equal(s.count(),0);
}));
await check('save failure draft retry feedback clear',()=>scenario({saveFailure:true},async(p,s)=>{
 await p.getByLabel('Имя мастера').fill('После сбоя');await save(p).click();await p.getByRole('alert').waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'После сбоя');
 await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.equal(s.count(),2);await p.getByLabel('Образование').fill('Новый текст');assert.equal(await p.getByText('Изменения сохранены',{exact:true}).count(),0);
}));
await check('profile pending',()=>scenario({pending:true},async p=>{await p.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();await form(p).waitFor();}));
await check('profile error retry',()=>scenario({error:true},async(p,s)=>{await p.getByText('Не удалось загрузить профиль',{exact:true}).waitFor();await p.getByRole('button',{name:'Повторить',exact:true}).click();await form(p).waitFor();assert.equal(s.detailCount(),2);}));
await check('catalog error content available retry',()=>scenario({optionsError:true},async p=>{await form(p).waitFor();await p.getByLabel('Имя мастера').fill('Черновик');await p.getByRole('button',{name:'Повторить загрузку справочников'}).click();await p.getByRole('heading',{name:'Услуги мастера',exact:true}).waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Черновик');}));
await check('read-only',()=>scenario({profile:{editable:false}},async p=>{await form(p).waitFor();for(const el of await form(p).locator('input,textarea,button').all())assert.ok(await el.isDisabled());}));
await check('empty optional city null long data mobile',()=>scenario({profile:{name:'Анна '.repeat(12).trim(),description:'Длинное описание '.repeat(80),education:null,contacts:{phone:'1'.repeat(100),contactEmail:null,telegram:null,whatsapp:null,website:'https://example.test/'+ 'long'.repeat(50)}}},async p=>{await form(p).waitFor();await p.setViewportSize({width:390,height:844});assert.equal(new URL(p.url()).pathname,'/account/profile/edit');assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await p.getByLabel('Образование').inputValue(),'');}));
for(const target of ['Посмотреть профиль','Мой аккаунт и город'])await check('dirty cancel confirm '+target,()=>scenario({},async p=>{await p.getByLabel('Имя мастера').fill('Черновик');await p.getByRole('link',{name:target,exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Черновик');await p.getByRole('link',{name:target,exact:true}).click();await p.getByRole('button',{name:'Уйти без сохранения'}).click();await p.waitForURL('**'+(target==='Посмотреть профиль'?'/account/profile':'/account'));}));
await check('content save retains independent service draft guard values',()=>scenario({},async(p,s)=>{await p.getByLabel('Длительность услуги, минут (необязательно)').first().fill('50');await p.getByLabel('Имя мастера').fill('Сохранено содержание');await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(s.getCurrent().services,profile.services);assert.equal(await p.getByLabel('Длительность услуги, минут (необязательно)').first().inputValue(),'50');await p.getByRole('link',{name:'Посмотреть профиль',exact:true}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();}));
await check('new actor context clean',()=>scenario({actor:'00000000-0000-4000-8000-000000000002',profile:{name:'Другой мастер'}},async p=>{await form(p).waitFor();assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Другой мастер');assert.ok(await save(p).isDisabled());}));
for(const role of ['owner','admin'])await check(role+' denied own editor',()=>scenario({role},async(p,s)=>{await p.getByText('Доступ запрещён',{exact:true}).waitFor();assert.equal(await form(p).count(),0);assert.equal(s.detailCount(),0);}));
await check('guest login',()=>scenario({guest:true},async(p,s)=>{await p.waitForURL('**/login');assert.equal(s.detailCount(),0);}));
await check('admin real route read-only',()=>scenario({admin:true,role:'admin',profile:{editable:false}},async p=>{await form(p).waitFor();assert.ok(await p.getByLabel('Имя мастера').isDisabled());assert.equal(await p.getByLabel('Имя мастера').inputValue(),profile.name);}));
await check('admin content target',()=>scenario({admin:true,role:'admin'},async(p,s)=>{await form(p).waitFor();await p.getByLabel('Имя мастера').fill('Администратор изменил');await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(s.saved,[{name:'Администратор изменил'}]);}));
await check('supplement independent activities/services with content draft',()=>scenario({},async(p,state)=>{
 await form(p).waitFor();await p.getByLabel('Имя мастера').fill('Содержание остаётся');
 await p.getByRole('checkbox',{name:'Массажист',exact:true}).uncheck();
 await p.getByText('Изменения сохранены',{exact:true}).waitFor();
 assert.equal(state.getCurrent().activities.some(x=>x.id===activity),false);
 assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Содержание остаётся');
 const serviceForm=p.getByRole('form',{name:'Условия услуги '+service,exact:true});
 await serviceForm.getByLabel('Длительность услуги, минут (необязательно)').fill('50');
 await serviceForm.getByRole('button',{name:'Сохранить условия услуги',exact:true}).click();
 await p.waitForFunction(()=>document.querySelector('[aria-label="Содержание профиля мастера"] button')?.disabled===false);
 assert.equal(state.getCurrent().services[0].durationMinutes,50);
 assert.equal(state.getCurrent().services[0].price.minor,'9223372036854775807');
 assert.equal(state.getCurrent().activities.some(x=>x.id===activity),false);
 assert.equal(await p.getByLabel('Имя мастера').inputValue(),'Содержание остаётся');
 await save(p).click();await p.getByText('Изменения сохранены',{exact:true}).waitFor();
 assert.deepEqual(state.saved,[{name:'Содержание остаётся'}]);
}));
await check('supplement page typography and empty optional content',()=>scenario({profile:{description:null,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null}}},async p=>{
 await form(p).waitFor();
 for(const f of await form(p).locator('input:not([name="name"]),textarea').all())assert.equal(await f.inputValue(),'');
 for(const selector of ['h1','h2','#practitioner-description'])computed.push(await p.locator(selector).first().evaluate(el=>{const s=getComputedStyle(el);return {tag:el.tagName,font:s.fontFamily,size:s.fontSize,color:s.color,lineHeight:s.lineHeight};}));
 await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}));
const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/Anthropic/Profile editors');assert.equal(entries.length,12);
for(const e of entries)await check('story '+e.id,async()=>{
 const ctx=await browser.newContext();const p=await ctx.newPage();p.setDefaultTimeout(7000);p.on('pageerror',e=>errors.push(e.message));await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===story&&!u.pathname.startsWith('/api/'))return route.continue();unknown.push('storybook '+u.href);return route.abort();});
 try{await p.goto(story+'/iframe.html?id='+e.id+'&viewMode=story');const root=p.locator('#storybook-root');await root.locator('input,select,button').first().waitFor();
 if(['Pending','Read Only'].includes(e.name))assert.ok(await root.getByLabel('Имя мастера').isDisabled());
 if(e.name==='Empty')assert.equal(await root.getByLabel('Описание',{exact:true}).inputValue(),'');
 if(e.name==='Save Failure'){await root.getByLabel('Имя мастера').fill('Ошибка');await root.getByRole('button',{name:'Сохранить профиль',exact:true}).click();assert.equal(await root.getByLabel('Имя мастера').inputValue(),'Ошибка');await root.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();}
 if(e.name==='Multiple Drafts'){await root.getByLabel('Длительность услуги, минут (необязательно)').first().fill('50');await root.getByLabel('Имя мастера').fill('Черновик');await root.getByRole('button',{name:'Сохранить профиль',exact:true}).click();await root.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();}
 }finally{await ctx.close();}
});
await check('no unexpected API external JS',()=>{assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);});
}finally{if(browser)await browser.close();for(const s of servers)await new Promise(r=>s.close(r));await appendFile(report,'\n## Browser results\n\n'+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify({results,computed,requests:[...new Set(requests)],mutations,unknown,errors},null,2)+'\n'+String.fromCharCode(96).repeat(3)+'\n');console.log(JSON.stringify({results,computed,unknown,errors},null,2));}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;

```

## Browser results

```json
{
  "results": [
    {
      "name": "supplement independent activities/services with content draft",
      "status": "PASS"
    },
    {
      "name": "supplement page typography and empty optional content",
      "status": "PASS"
    },
    {
      "name": "no unexpected API external JS",
      "status": "PASS"
    }
  ],
  "computed": [
    {
      "tag": "H1",
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "37px",
      "color": "rgb(36, 36, 36)",
      "lineHeight": "44.4px"
    },
    {
      "tag": "H2",
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "22px",
      "color": "rgb(36, 36, 36)",
      "lineHeight": "28.6px"
    },
    {
      "tag": "TEXTAREA",
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "15px",
      "color": "rgb(36, 36, 36)",
      "lineHeight": "22.5px"
    }
  ],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "PATCH /api/v1/practitioners/mine/activities",
    "PATCH /api/v1/practitioners/mine/services",
    "PATCH /api/v1/practitioners/mine/content"
  ],
  "mutations": [
    {
      "path": "/api/v1/practitioners/mine/activities",
      "body": {
        "addIds": [],
        "removeIds": [
          "00000000-0000-4000-8000-000000000201"
        ]
      }
    },
    {
      "path": "/api/v1/practitioners/mine/services",
      "body": {
        "upsert": [
          {
            "serviceId": "00000000-0000-4000-8000-000000000301",
            "price": {
              "minor": "9223372036854775807",
              "currency": "RUB"
            },
            "durationMinutes": 50
          }
        ],
        "removeIds": []
      }
    },
    {
      "path": "/api/v1/practitioners/mine/content",
      "body": {
        "name": "Содержание остаётся"
      }
    }
  ],
  "unknown": [],
  "errors": []
}
```

## Final acceptance

PASS. Shared coordinator gate: make -C prog check (second batch attempt) PASS; pnpm --filter @app/web run build and pnpm --filter @app/web run storybook:build via make -C prog sh PASS. Exact shared history/log paths: memory/verification/0063-K07b12bc15b-batch.md. No K15b lint/type/build failure. Final git -C prog diff --check PASS.

First browser pass: 30 PASS / 1 locator-only FAIL. Targeted retry: invalid inputs/focus/association PASS and no unexpected traffic/JS PASS. Supplemental independent legacy actions and typography/empty fields PASS. No source changes after GATE_READY. Frozen 494-file manifest verified unchanged: 34572b1f3d9cf4960e04ff571383a9e0cd5cfc6280b26007ef593d5a30f6d6d1.

Screenshot artifacts/anthropic-migration-0063/K15b-profile-content.png fetched through SSH base64 and visually inspected by executor. Header has one clear h1, content/contact cards share restrained borders and spacing from reference, visible focus ring, no invented media. Unlike reference's decorative aside, both columns contain real fields; activities/services below remain visibly legacy, intentionally not counted as migrated. Mobile 390x844 and desktop 1440x1000 overflow assertions PASS including long data. Actual compiled page contains local/system typography: h1 37px/44.4px; h2 22px/28.6px; textarea 15px/22.5px, rgb(36,36,36), focus rgb(154,172,235).

Self and actual admin consumer routes both verified with intercepted real props/endpoints; admin checks are route evidence, not a component-only story. Fixture account parsed by AccountResponse. Every API request intercepted before navigation; unknown/external=[] and JS errors=[]; mutations only in-memory fixture handlers. No production demo, DB seed or real writes. Endpoint allowlist is exact requests in each results block: session current; mine details/content/activities/services/profile/schedule; catalogs activities/services; practitioner publication; admin account practitioner target and admin practitioner details/content/schedule. No city search or city mutation used.

Preserved SHA from pre-K15b K15a baseline verified for model/API, ActivitiesEditor/ServicesEditor/ServiceForm, city panel and practitioners contract:
- apps/web/src/features/practitioner-editor/api/profile.ts
- apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx
- apps/web/src/features/practitioner-editor/ui/ServicesEditor.tsx
- apps/web/src/features/practitioner-editor/ui/ServiceForm.tsx
- apps/web/src/features/practitioner-editor/model/use-profile-activities.ts
- apps/web/src/features/practitioner-editor/model/use-profile-offerings.ts
- apps/web/src/features/practitioner-editor/model/service-input.ts
- apps/web/src/features/practitioner-editor/model/use-profile.ts
- apps/web/src/features/practitioner-editor/model/use-profile-form.ts
- apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx
- packages/contracts/src/practitioners.ts

Remaining K15: activities/services/ServiceForm visual migration, city picker/editor migration, publication/readiness controls; separate tasks required. Native unload not verified and not claimed. Existing save-failure story has no global feedback presenter; actual route failure alert/retry separately PASS. No tests/harness/deps/config/API/DB/commit changes. Parent/status untouched.

## Final scoped tracked diff

```diff
diff --git a/apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx b/apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx
index ead7ebe..97055ac 100644
--- a/apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx
+++ b/apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx
@@ -1,7 +1,6 @@
-import { FieldError, fieldBindings, type FieldErrors } from '#shared/ui';
+import { TextField, type FieldErrors } from '#shared/ui';
 import type { ReactElement } from 'react';
 import type { PractitionerDetailsResponse } from '@app/contracts';
-import { Input, Heading } from '@taskstree/voice-ui-kit';
 import styles from './ProfileEditor.module.css';
 type ContactKey = keyof PractitionerDetailsResponse['contacts'];
 const fields = [
@@ -26,24 +25,25 @@ export function ContactsFields({
   onChange,
 }: ContactsFieldsProps): ReactElement {
   return (
-    <section className={styles.section} aria-label="Публичные контакты">
-      <Heading level={3}>Публичные контакты</Heading>
-      <div className={styles.contacts}>
+    <section className={styles.contentSection} aria-label="Публичные контакты">
+      <h2 className={styles.contentHeading}>Публичные контакты</h2>
+      <p className={styles.hint}>Эти контакты будут доступны посетителям профиля.</p>
+      <div className={styles.contentFields}>
         {fields.map((field) => (
           <div key={field.key}>
-            <label htmlFor={prefix + field.key}>{field.label}</label>
-            <Input
+            <TextField
+              label={field.label}
               id={prefix + field.key}
-              {...fieldBindings(errors, 'contacts.' + field.key, prefix + field.key)}
+              name={'contacts.' + field.key}
+              error={errors['contacts.' + field.key]}
               type={field.type}
               value={value(field.key) ?? ''}
               disabled={disabled}
               autoComplete="off"
-              onChange={(text) => {
-                onChange(field.key, text);
+              onChange={(event) => {
+                onChange(field.key, event.target.value);
               }}
             />
-            <FieldError errors={errors} path={'contacts.' + field.key} id={prefix + field.key} />
           </div>
         ))}
       </div>
diff --git a/apps/web/src/features/practitioner-editor/ui/ProfileEditor.module.css b/apps/web/src/features/practitioner-editor/ui/ProfileEditor.module.css
index 7403556..a92f536 100644
--- a/apps/web/src/features/practitioner-editor/ui/ProfileEditor.module.css
+++ b/apps/web/src/features/practitioner-editor/ui/ProfileEditor.module.css
@@ -41,3 +41,96 @@
 .activities label {
   overflow-wrap: anywhere;
 }
+
+.editorStack,
+.contentForm,
+.loading {
+  display: grid;
+  gap: var(--tr-space-6);
+  min-width: 0;
+}
+.loading {
+  color: var(--tr-color-muted);
+  font: 400 var(--tr-font-body)/var(--tr-line-height) var(--tr-font-family);
+}
+.contentForm {
+  justify-items: start;
+}
+.contentGrid {
+  display: grid;
+  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
+  align-items: start;
+  gap: var(--tr-space-8);
+  width: 100%;
+}
+.contentSection {
+  min-width: 0;
+  padding: var(--tr-space-6);
+  border: 1px solid var(--tr-color-border);
+  border-radius: var(--tr-radius-card);
+  background: var(--tr-color-bg);
+  color: var(--tr-color-text);
+  font: 400 var(--tr-font-body)/var(--tr-line-height) var(--tr-font-family);
+}
+.contentHeading {
+  margin: 0 0 var(--tr-space-6);
+  color: var(--tr-color-text);
+  font: 600 22px/1.3 var(--tr-font-family);
+  letter-spacing: -0.4px;
+}
+.contentFields {
+  display: grid;
+  gap: var(--tr-space-5);
+  min-width: 0;
+}
+.hint {
+  margin: 0 0 var(--tr-space-6);
+  color: var(--tr-color-muted);
+  font: 400 var(--tr-font-small)/var(--tr-line-height) var(--tr-font-family);
+}
+.textareaField {
+  display: grid;
+  gap: 9px;
+  min-width: 0;
+  color: var(--tr-color-danger);
+  font: 400 var(--tr-font-caption)/var(--tr-line-height) var(--tr-font-family);
+}
+.label {
+  color: var(--tr-color-text);
+  font: 550 13px/1.5 var(--tr-font-family);
+}
+textarea.textarea {
+  box-sizing: border-box;
+  display: block;
+  width: 100%;
+  min-width: 0;
+  max-width: 100%;
+  resize: vertical;
+  padding: 12px 13px;
+  border: 1px solid var(--tr-color-field-border);
+  border-radius: var(--tr-radius-field);
+  background: var(--tr-color-bg);
+  color: var(--tr-color-text);
+  font: 400 15px/1.5 var(--tr-font-family);
+}
+textarea.textarea:disabled {
+  background: var(--tr-color-surface-muted);
+  color: var(--tr-color-muted);
+  cursor: not-allowed;
+}
+textarea.textarea[aria-invalid='true'] {
+  border-color: var(--tr-color-danger);
+}
+textarea.textarea:focus-visible {
+  outline: 3px solid var(--tr-color-focus);
+  outline-offset: 3px;
+}
+@media (max-width: 760px) {
+  .contentGrid {
+    grid-template-columns: minmax(0, 1fr);
+    gap: var(--tr-space-6);
+  }
+  .contentSection {
+    padding: var(--tr-space-5);
+  }
+}
diff --git a/apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx b/apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx
index d82dd70..215f471 100644
--- a/apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx
+++ b/apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx
@@ -1,13 +1,6 @@
 import type { ReactElement } from 'react';
-import {
-  Button,
-  Stack,
-  Alert,
-  Status,
-  LoadError,
-  Spinner,
-  AccessState,
-} from '@taskstree/voice-ui-kit';
+import { Button, Alert, Skeleton } from '#shared/ui';
+import styles from './ProfileEditor.module.css';
 import type { PractitionerDetailsResponse } from '@app/contracts';
 import {
   useProfile,
@@ -30,10 +23,15 @@ function OptionsEditors({
   actions: ProfileActions;
 }>): ReactElement {
   return (
-    <Stack gap={24}>
-      {options.isPending && <Spinner label="Загрузка справочников…" />}
+    <div className={styles.editorStack}>
+      {options.isPending && (
+        <div className={styles.loading} role="status">
+          Загрузка справочников…
+          <Skeleton height={48} />
+        </div>
+      )}
       {options.isError && (
-        <LoadError title="Не удалось загрузить справочники">
+        <Alert tone="danger" title="Не удалось загрузить справочники">
           <Button
             variant="secondary"
             onClick={() => {
@@ -42,7 +40,7 @@ function OptionsEditors({
           >
             Повторить загрузку справочников
           </Button>
-        </LoadError>
+        </Alert>
       )}
       {options.data && (
         <>
@@ -60,7 +58,7 @@ function OptionsEditors({
           <ServicesEditor profile={profile} options={options.data.services} actions={actions} />
         </>
       )}
-    </Stack>
+    </div>
   );
 }
 function LoadedEditor({
@@ -73,15 +71,10 @@ function LoadedEditor({
   actions: ProfileActions;
 }>): ReactElement {
   return (
-    <Stack gap={24}>
-      {!profile.editable && (
-        <AccessState
-          mode="readOnly"
-          title="Аккаунт удалён. Профиль доступен только для просмотра."
-        />
-      )}
-      {actions.error && <Alert severity="error" title={actions.error} />}
-      {actions.success && <Status severity="success" label="Изменения сохранены" />}
+    <div className={styles.editorStack}>
+      {!profile.editable && <Alert>Аккаунт удалён. Профиль доступен только для просмотра.</Alert>}
+      {actions.error && <Alert tone="danger">{actions.error}</Alert>}
+      {actions.success && <Alert tone="success">Изменения сохранены</Alert>}
       <ProfileForm
         onEdit={actions.clearFeedback}
         profile={profile}
@@ -89,17 +82,23 @@ function LoadedEditor({
         onSubmit={(input) => actions.run({ kind: 'content', input })}
       />
       <OptionsEditors profile={profile} options={options} actions={actions} />
-    </Stack>
+    </div>
   );
 }
 export function ProfileEditor({ actorId, target }: ProfileEditorProps): ReactElement {
   const profile = useProfile(actorId, target),
     options = useProfileOptions(actorId);
   const actions = useProfileActions(actorId, target);
-  if (profile.isPending) return <Spinner label="Загрузка профиля…" />;
+  if (profile.isPending)
+    return (
+      <div className={styles.loading} role="status">
+        Загрузка профиля…
+        <Skeleton height={240} />
+      </div>
+    );
   if (profile.isError)
     return (
-      <LoadError title="Не удалось загрузить профиль">
+      <Alert tone="danger" title="Не удалось загрузить профиль">
         <Button
           variant="secondary"
           onClick={() => {
@@ -108,7 +107,7 @@ export function ProfileEditor({ actorId, target }: ProfileEditorProps): ReactEle
         >
           Повторить
         </Button>
-      </LoadError>
+      </Alert>
     );
   return (
     <LoadedEditor
diff --git a/apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.js b/apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.js
index 38d7615..a7499d1 100644
--- a/apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.js
+++ b/apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.js
@@ -48,7 +48,7 @@ const options = {
 };
 export default {
   decorators: [(Story) => h(GuardedStory, { Story })],
-  title: 'Practitioners/Editors',
+  title: 'TakeRoom/Anthropic/Profile editors',
   component: ProfileForm,
   args: { profile, pending: false, onSubmit: async () => true },
 };
diff --git a/apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx b/apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx
index 944bef0..3790ada 100644
--- a/apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx
+++ b/apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx
@@ -1,7 +1,6 @@
-import { FieldError, fieldBindings } from '#shared/ui';
+import { Button, TextField, Alert, FieldError, fieldBindings } from '#shared/ui';
 import type { ReactElement } from 'react';
 import type { PractitionerDetailsResponse, UpdatePractitionerContentRequest } from '@app/contracts';
-import { Button, Input, Stack, Heading, Alert, TextareaField } from '@taskstree/voice-ui-kit';
 import { useProfileForm } from '../model/use-profile-form';
 import { ContactsFields } from './ContactsFields';
 import styles from './ProfileEditor.module.css';
@@ -19,46 +18,45 @@ function ContentFields({
   disabled: boolean;
 }>): ReactElement {
   return (
-    <Stack gap={12}>
-      <label htmlFor="practitioner-name">Имя мастера</label>
-      <Input
+    <div className={styles.contentFields}>
+      <TextField
+        label="Имя мастера"
         id="practitioner-name"
-        {...fieldBindings(state.fieldErrors, 'name', 'practitioner-name')}
+        name="name"
+        error={state.fieldErrors.name}
         value={state.text('name')}
         disabled={disabled}
         required
-        onChange={(text) => {
-          state.setText('name', text);
+        onChange={(event) => {
+          state.setText('name', event.target.value);
         }}
       />
-      <FieldError errors={state.fieldErrors} path={'name'} id={'practitioner-name'} />
-
-      <TextareaField
-        label="Описание"
-        id="practitioner-description"
-        message={state.fieldErrors.description}
-        severity={state.fieldErrors.description ? 'error' : undefined}
-        value={state.text('description')}
-        disabled={disabled}
-        rows={5}
-        onValueChange={(text) => {
-          state.setText('description', text);
-        }}
-      />
-
-      <TextareaField
-        label="Образование"
-        id="practitioner-education"
-        message={state.fieldErrors.education}
-        severity={state.fieldErrors.education ? 'error' : undefined}
-        value={state.text('education')}
-        disabled={disabled}
-        rows={4}
-        onValueChange={(text) => {
-          state.setText('education', text);
-        }}
-      />
-    </Stack>
+      {(['description', 'education'] as const).map((field) => {
+        const id = 'practitioner-' + field;
+        const binding = fieldBindings(state.fieldErrors, field, id);
+        return (
+          <div className={styles.textareaField} key={field}>
+            <label className={styles.label} htmlFor={id}>
+              {field === 'description' ? 'Описание' : 'Образование'}
+            </label>
+            <textarea
+              className={styles.textarea}
+              id={id}
+              name={field}
+              aria-invalid={binding.invalid || undefined}
+              aria-describedby={binding.describedBy}
+              value={state.text(field)}
+              disabled={disabled}
+              rows={field === 'description' ? 5 : 4}
+              onChange={(event) => {
+                state.setText(field, event.target.value);
+              }}
+            />
+            <FieldError errors={state.fieldErrors} path={field} id={id} />
+          </div>
+        );
+      })}
+    </div>
   );
 }
 export function ProfileForm(props: ProfileFormProps): ReactElement {
@@ -69,13 +67,18 @@ export function ProfileForm(props: ProfileFormProps): ReactElement {
       aria-label="Содержание профиля мастера"
       noValidate
       onSubmit={(event) => {
-        void state.submit(event);
+        const form = event.currentTarget;
+        void state.submit(event).then(() => {
+          requestAnimationFrame(() => {
+            form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
+          });
+        });
       }}
     >
-      <Stack gap={16}>
-        <div className={styles.profileGrid}>
-          <section className={styles.section} aria-label="О мастере">
-            <Heading level={2}>О мастере</Heading>
+      <div className={styles.contentForm}>
+        <div className={styles.contentGrid}>
+          <section className={styles.contentSection} aria-label="О мастере">
+            <h2 className={styles.contentHeading}>О мастере</h2>
             <ContentFields state={state} disabled={disabled} />
           </section>
           <ContactsFields
@@ -86,16 +89,16 @@ export function ProfileForm(props: ProfileFormProps): ReactElement {
             errors={state.fieldErrors}
           />
         </div>
-        {state.error && <Alert severity="error" title={state.error} />}
+        {state.error && <Alert tone="danger">{state.error}</Alert>}
         <Button
           variant="primary"
           type="submit"
-          busy={props.pending}
+          loading={props.pending}
           disabled={disabled || !state.dirty}
         >
           Сохранить профиль
         </Button>
-      </Stack>
+      </div>
     </form>
   );
 }
diff --git a/apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx b/apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx
index 922af64..4edd9ba 100644
--- a/apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx
+++ b/apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx
@@ -1,21 +1,26 @@
-import { WorkspacePage } from '#shared/ui';
+import { Alert } from '#shared/ui';
 import type { ReactElement } from 'react';
 import { Link } from 'react-router';
-import { Stack, Heading, AccessState } from '@taskstree/voice-ui-kit';
 import { useSession } from '#features/auth';
 import { ProfileEditor } from '#features/practitioner-editor';
+import styles from './PractitionerEditPage.module.css';
 export function PractitionerEditPage(): ReactElement {
   const session = useSession();
-  if (session.data?.type !== 'practitioner')
-    return <AccessState mode="denied" title="Доступ запрещён" />;
+  if (session.data?.type !== 'practitioner') return <Alert tone="danger">Доступ запрещён</Alert>;
   return (
-    <WorkspacePage>
-      <Stack gap={24}>
-        <Heading level={1}>Редактировать профиль мастера</Heading>
-        <Link to="/account">Мой аккаунт и город</Link>
-        <Link to="/account/profile">Посмотреть профиль</Link>
-        <ProfileEditor key={session.data.id} actorId={session.data.id} target={{ kind: 'self' }} />
-      </Stack>
-    </WorkspacePage>
+    <div className={styles.page}>
+      <header className={styles.header}>
+        <h1 className={styles.title}>Редактировать профиль мастера</h1>
+        <nav className={styles.navigation} aria-label="Навигация профиля">
+          <Link className={styles.link} to="/account">
+            Мой аккаунт и город
+          </Link>
+          <Link className={styles.link} to="/account/profile">
+            Посмотреть профиль
+          </Link>
+        </nav>
+      </header>
+      <ProfileEditor key={session.data.id} actorId={session.data.id} target={{ kind: 'self' }} />
+    </div>
   );
 }

```

New allowed page CSS:

```css
.page {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: var(--tr-space-10) var(--tr-space-8) var(--tr-space-12);
  display: grid;
  gap: var(--tr-space-10);
  min-width: 0;
}
.header {
  display: grid;
  gap: var(--tr-space-6);
  min-width: 0;
}
.title {
  margin: 0;
  color: var(--tr-color-text);
  font: 600 var(--tr-font-page)/1.2 var(--tr-font-family);
  letter-spacing: -1px;
}
.navigation {
  display: flex;
  flex-wrap: wrap;
  gap: var(--tr-space-4) var(--tr-space-6);
}
.link {
  color: var(--tr-color-text);
  font: 500 var(--tr-font-small)/var(--tr-line-height) var(--tr-font-family);
  text-decoration: underline;
  text-underline-offset: 5px;
}
.link:focus-visible {
  outline: 3px solid var(--tr-color-focus);
  outline-offset: 4px;
  border-radius: 2px;
}
@media (max-width: 600px) {
  .page {
    padding: var(--tr-space-6) var(--tr-space-4) var(--tr-space-10);
    gap: var(--tr-space-8);
  }
  .title {
    font-size: 30px;
  }
}

```
