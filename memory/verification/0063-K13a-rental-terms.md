# K13a — Rental terms migration

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. All project work via direct SSH taskstree-local; Node/browser via make -C prog sh Docker only.

Source: four permitted TSX/CSS files; five existing stories unchanged. Main wrapper clarification from coordinator applied. Models/API/contracts/query key/validation/navigation unchanged.
Source baseline scope was clean.
Core baseline hashes:
- rental-terms-draft.ts: 982f67faf4a84c32de109cac183dd90f65f0b822f965c9a42e2c150ecf5a4755
- use-rental-terms-editor.ts: 6abfbaeb160ad3319f97052ce70e01a7a4bc1280b1c1dfb966401d637e9c8999
- use-room-rental-terms.ts: 952442f06f4d76498d635daea43436bcf1567bcc9c82fc768f01c31ead34180e
- api/room-rental-terms.ts: 9a6548e68d25c37b357f18a4d56b2a814fbff0626b91efa51cfb98a5b0cba09d
- contracts/rental-terms.ts: b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f
- app/router.tsx: efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409
- field-errors.ts: 6b00b779b9be353305723e4b6bbdf50f20b12e5ba5385a75c448c631184b015e
- RentalTermsForm.stories.js: 42060a93587a32b1c756a656ebbb54ac473462dbeff307495047aa81a1e61a9c
Story title TakeRoom/RoomRentalTerms, exports Filled/Draft/Pending/SaveFailure/Precision preserved.

Verification:
- Scoped pnpm exec prettier --write (four source files), through make -C prog sh: PASS.
- git -C prog diff --check -- apps/web/src/features/room-rental-terms/ui apps/web/src/pages/room-rental-terms/ui: PASS.
- Coordinator B06 check2/web/Storybook: PASS on frozen 524-file manifest .cache/plan0063/B06-source-sha256.json, digest 1f08ac46d4da740c4ef01fe5dd5f30eb3299fbe5ce66c47cd7b97a819b2652b1.
- Browser command: make -C prog sh with stdin node --input-type=module and the complete script below. All API intercepted, no real writes.

Limitations: mocked UI acceptance does not prove server tariff application or booking scenarios A13/A15/A16/A17/A19. Remaining K13 schedule work is separate. Source/dist frozen following SOURCE_READY.

## Inline browser script

```js
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {chromium} from 'playwright';
import {AccountResponse,RentalTermsResponse,UpdateRentalTermsRequest} from './packages/contracts/dist/index.js';
const require = createRequire(resolve('apps/web/package.json'));
const {preview}=await import(require.resolve('vite'));
const report='memory/verification/0063-K13a-rental-terms.md';
const results=[], errors=[], unknown=[], captured=[];
const id='11111111-1111-4111-8111-111111111111';
const route='/rooms/'+id+'/rental-terms';
const filled=RentalTermsResponse.parse({tariff:{basePriceMinor:'100100',currency:'RUB',baseDurationMinutes:120},minimumDurationMinutes:45,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:30});
const draft=RentalTermsResponse.parse({tariff:null,minimumDurationMinutes:null,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:null});
const account=AccountResponse.parse({id,type:'owner',email:'k13a@example.test',status:'active'});
const keys=['price','base','minimum','maximum','horizon','servicing'];
const values=['1001,00','120','45','','30','30'];
let browser,server,sb;
const check=async(name,fn)=>{try{await fn();results.push({name,result:'PASS'});}catch(e){results.push({name,result:'FAIL',error:String(e)});throw e;}};
async function open(width=1440,options={}){
 const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>{if(!r.url().includes('/api/'))errors.push(r.url()+': '+r.failure()?.errorText);});
 const state={data:structuredClone(options.data??filled),puts:[],readFail:false,failSave:false,delay:0,...options};
 await page.route('**/api/**',async intercepted=>{
  const req=intercepted.request(), path=new URL(req.url()).pathname, method=req.method();
  const send=(status,data)=>intercepted.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(path==='/api/v1/auth/sessions/current'&&method==='GET'){
   if(state.role==='guest')return send(401,{});
   return send(200,AccountResponse.parse({...account,type:state.role??'owner'}));
  }
  if(path==='/api/v1/rooms/'+id+'/rental-terms'){
   if(method==='GET'){if(state.readDelay)await new Promise(r=>setTimeout(r,state.readDelay));return state.readFail?send(503,{}):send(200,RentalTermsResponse.parse(state.data));}
   if(method==='PUT'){
    const body=UpdateRentalTermsRequest.parse(req.postDataJSON());state.puts.push(body);captured.push({method,path,body});
    if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
    if(state.failSave)return send(503,{});
    state.data=body;return send(200,RentalTermsResponse.parse(body));
   }
  }
  unknown.push({path,method});return send(500,{});
 });
 await page.goto(server.resolvedUrls.local[0].replace(/\/$/,'')+route);
 return {page,state};
}
const form=p=>p.getByRole('form',{name:'Условия аренды комнаты'});
const input=(p,key)=>p.locator('#terms-'+key);
const submit=p=>form(p).getByRole('button',{name:'Сохранить условия аренды'});
const ready=async p=>{await form(p).waitFor();};
const success=async p=>{await form(p).getByText('Условия аренды сохранены',{exact:true}).waitFor();};
async function reset(p){for(let i=0;i<keys.length;i++)await input(p,keys[i]).fill(values[i]);}
async function dom(p){
 assert.equal(await p.locator('main').count(),1);
 assert.equal(await p.locator('main main').count(),0);
 assert.equal(await p.locator('[invalid],[describedby]').count(),0);
 assert.deepEqual(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);return ids.filter((v,i)=>ids.indexOf(v)!==i);}),[]);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 for(const key of keys){
  const field=input(p,key); assert.equal(await field.getAttribute('type'),'text');
  for(const ref of (await field.getAttribute('aria-describedby')??'').split(' ').filter(Boolean))assert.equal(await p.locator('[id="'+ref+'"]').count(),1);
 }
}
try{
 server=await preview({root:resolve('apps/web'),preview:{host:'127.0.0.1',port:0,strictPort:false,proxy:{}},server:{proxy:{}}});
 browser=await chromium.launch({headless:true});
 for(const width of [1440,390]){
  await check('filled-dom-'+width,async()=>{const {page}=await open(width);try{await ready(page);for(let i=0;i<6;i++)assert.equal(await input(page,keys[i]).inputValue(),values[i]);await dom(page);assert.equal(await page.getByRole('link',{name:'Мой аккаунт',exact:true}).getAttribute('href'),'/account');assert.equal(await page.getByRole('link',{name:'Расписание и сведения о комнате'}).getAttribute('href'),'/rooms/'+id+'/schedule');if(width===1440){await mkdir('.cache/plan0063',{recursive:true});await page.screenshot({path:'.cache/plan0063/K13a-rental-terms.png',fullPage:true});}}finally{await page.close();}});
  await check('validation-'+width,async()=>{const {page,state}=await open(width);try{await ready(page);
   const cases=[['price','1,001'],['base',''],['price',''],['minimum','14'],['minimum','245'],['maximum','30'],['maximum','1455'],['base','17'],['horizon','0'],['servicing','0'],['servicing','17']];
   for(const [key,value] of cases){await reset(page);await input(page,key).fill(value);await submit(page).click();await input(page,key).locator('xpath=..').locator('[id$="-error"]').waitFor();assert.equal(await input(page,key).getAttribute('aria-invalid'),'true');assert.equal(await input(page,key).inputValue(),value);assert.equal(state.puts.length,0);await dom(page);}
  }finally{await page.close();}});
  await check('save-exact-null-delay-'+width,async()=>{const {page,state}=await open(width);try{await ready(page);await input(page,'price').fill('92233720368547758,07');await input(page,'base').fill('1500');await input(page,'servicing').fill('');state.delay=500;await submit(page).click();await page.waitForFunction(()=>document.querySelector('#terms-price').disabled);for(const key of keys)assert.equal(await input(page,key).isDisabled(),true);assert.equal(await submit(page).isDisabled(),true);await success(page);assert.equal(state.puts.length,1);assert.deepEqual(state.puts[0],{...filled,tariff:{basePriceMinor:'9223372036854775807',currency:'RUB',baseDurationMinutes:1500},defaultServicingMinutes:null});assert.equal(await input(page,'price').inputValue(),'92233720368547758,07');await reset(page);await submit(page).click();await success(page);assert.deepEqual(state.puts[1],filled);await input(page,'price').fill('');await input(page,'base').fill('');await input(page,'minimum').fill('');await input(page,'servicing').fill('');await submit(page).click();await success(page);assert.deepEqual(state.puts[2],draft);await page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await page.waitForURL('**/account');assert.equal(await page.getByRole('dialog').count(),0);assert.equal(await page.locator('main').count(),1);}finally{await page.close();}});
  await check('failure-retry-dirty-'+width,async()=>{const {page,state}=await open(width);try{await ready(page);await input(page,'price').fill('1002,00');state.failSave=true;await submit(page).click();await form(page).getByRole('alert').waitFor();assert.equal(await input(page,'price').inputValue(),'1002,00');await page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.waitFor();await dialog.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await input(page,'price').inputValue(),'1002,00');state.failSave=false;await submit(page).click();await success(page);assert.equal(state.puts.length,2);await input(page,'price').fill('1003,00');await page.getByRole('link',{name:'Мой аккаунт',exact:true}).click();await dialog.getByRole('button',{name:'Уйти без сохранения'}).click();await page.waitForURL('**/account');}finally{await page.close();}});
  await check('pending-error-retry-draft-'+width,async()=>{const {page,state}=await open(width,{readDelay:500,readFail:true});try{await page.getByText('Загрузка условий аренды…',{exact:true}).waitFor();await page.getByText('Условия аренды недоступны',{exact:true}).waitFor({timeout:25000});state.readFail=false;state.readDelay=0;state.data=draft;await page.getByRole('button',{name:'Повторить',exact:true}).click();await ready(page);for(const key of keys)assert.equal(await input(page,key).inputValue(),key==='horizon'?'30':'');await dom(page);}finally{await page.close();}});
 }
 for(const role of ['admin','practitioner','guest'])await check('access-'+role,async()=>{const {page}=await open(390,{role});try{if(role==='admin')await ready(page);if(role==='practitioner')await page.getByRole('heading',{name:'Доступ запрещён'}).waitFor();if(role==='guest'){await page.waitForURL('**/login');assert.equal(new URL(page.url()).search,'');}}finally{await page.close();}});
 const sbRoot=resolve('apps/web/dist/storybook');
 const entries=Object.values(JSON.parse(await readFile(sbRoot+'/index.json','utf8')).entries).filter(e=>e.type==='story'&&e.title==='TakeRoom/RoomRentalTerms');assert.equal(entries.length,5);
 sb=createServer(async(req,res)=>{const path=resolve(sbRoot,'.'+new URL(req.url,'http://localhost').pathname);try{assert.ok(path.startsWith(sbRoot+'/'));const body=await readFile(path);res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]??'application/octet-stream'});res.end(body);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>sb.listen(0,'127.0.0.1',r));
 for(const width of [1440,390])for(const entry of entries)await check('story-'+entry.name+'-'+width,async()=>{const page=await browser.newPage({viewport:{width,height:width===390?844:1000}});page.on('pageerror',e=>errors.push(String(e)));try{await page.goto('http://127.0.0.1:'+sb.address().port+'/iframe.html?id='+entry.id+'&viewMode=story');const root=page.locator('#storybook-root');await root.getByRole('form').waitFor();assert.equal(await root.locator('input').count(),6);if(entry.name==='Pending')assert.equal(await submit(page).isDisabled(),true);if(entry.name==='Precision')assert.equal(await input(page,'price').inputValue(),'92233720368547758,07');if(entry.name==='Save Failure'){await submit(page).click();await root.getByRole('alert').waitFor();}assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}finally{await page.close();}});
 await check('no-js-or-unknown-api',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(unknown,[]);});
}catch(e){process.exitCode=1;console.error(e);}
finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.httpServer.close(r));if(sb)await new Promise(r=>sb.close(r));
 const evidence={results,errors,unknown,captured,realWrites:0};
 console.log(JSON.stringify(evidence));
 await writeFile(report,(await readFile(report,'utf8'))+'\n## Browser run\n\n```json\n'+JSON.stringify(evidence,null,2)+'\n```\n');
}

```

## Browser run

```json
{
  "results": [
    {
      "name": "filled-dom-1440",
      "result": "PASS"
    },
    {
      "name": "validation-1440",
      "result": "PASS"
    },
    {
      "name": "save-exact-null-delay-1440",
      "result": "PASS"
    },
    {
      "name": "failure-retry-dirty-1440",
      "result": "PASS"
    },
    {
      "name": "pending-error-retry-draft-1440",
      "result": "PASS"
    },
    {
      "name": "filled-dom-390",
      "result": "PASS"
    },
    {
      "name": "validation-390",
      "result": "PASS"
    },
    {
      "name": "save-exact-null-delay-390",
      "result": "PASS"
    },
    {
      "name": "failure-retry-dirty-390",
      "result": "PASS"
    },
    {
      "name": "pending-error-retry-draft-390",
      "result": "PASS"
    },
    {
      "name": "access-admin",
      "result": "PASS"
    },
    {
      "name": "access-practitioner",
      "result": "PASS"
    },
    {
      "name": "access-guest",
      "result": "PASS"
    },
    {
      "name": "story-Filled-1440",
      "result": "PASS"
    },
    {
      "name": "story-Draft-1440",
      "result": "PASS"
    },
    {
      "name": "story-Pending-1440",
      "result": "PASS"
    },
    {
      "name": "story-Save Failure-1440",
      "result": "PASS"
    },
    {
      "name": "story-Precision-1440",
      "result": "PASS"
    },
    {
      "name": "story-Filled-390",
      "result": "PASS"
    },
    {
      "name": "story-Draft-390",
      "result": "PASS"
    },
    {
      "name": "story-Pending-390",
      "result": "PASS"
    },
    {
      "name": "story-Save Failure-390",
      "result": "PASS"
    },
    {
      "name": "story-Precision-390",
      "result": "PASS"
    },
    {
      "name": "no-js-or-unknown-api",
      "result": "PASS"
    }
  ],
  "errors": [],
  "unknown": [],
  "captured": [
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "9223372036854775807",
          "currency": "RUB",
          "baseDurationMinutes": 1500
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": null
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "100100",
          "currency": "RUB",
          "baseDurationMinutes": 120
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": 30
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": null,
        "minimumDurationMinutes": null,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": null
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "100200",
          "currency": "RUB",
          "baseDurationMinutes": 120
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": 30
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "100200",
          "currency": "RUB",
          "baseDurationMinutes": 120
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": 30
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "9223372036854775807",
          "currency": "RUB",
          "baseDurationMinutes": 1500
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": null
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "100100",
          "currency": "RUB",
          "baseDurationMinutes": 120
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": 30
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": null,
        "minimumDurationMinutes": null,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": null
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "100200",
          "currency": "RUB",
          "baseDurationMinutes": 120
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": 30
      }
    },
    {
      "method": "PUT",
      "path": "/api/v1/rooms/11111111-1111-4111-8111-111111111111/rental-terms",
      "body": {
        "tariff": {
          "basePriceMinor": "100200",
          "currency": "RUB",
          "baseDurationMinutes": 120
        },
        "minimumDurationMinutes": 45,
        "maximumDurationMinutes": null,
        "bookingHorizonDays": 30,
        "defaultServicingMinutes": 30
      }
    }
  ],
  "realWrites": 0
}
```

## Final verification

24 browser checks PASS on first run; no probe failures. Real writes 0. All 524 frozen source hashes unchanged; baseline model/API/contracts/router/field-errors/stories hashes confirmed unchanged. New-file final newline/trailing-whitespace check PASS via inline Node in make sh. Screenshot visually inspected: layout, six labelled fields, neutral aside and blue save action present, no clipping. Screenshot SHA256: 233a72bb68286a7c308a366efaa11885977436e45e5a7b56748f3516be60d701.
