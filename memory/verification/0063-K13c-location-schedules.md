# K13c — Location schedule list verification

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom.
Git root: prog. 2026-11-05. GO_SOURCE B06 from coordinator.
Scope: LocationSchedulesPage.tsx, its new module CSS, this report, .cache/plan0063/K13c-location-schedules.png.
Baseline: TSX tracked and clean; CSS/report/screenshot absent. Existing unrelated dirty baseline preserved.
K13a/b and WorkspacePage have other owners; no modifications to their files.
No API/config/dependency/DB/git mutations. Browser acceptance pending shared gate/build.

## Baseline hashes
```text
3945cb8b0bcd5abc02ad703c05057f41beb5df94d6e3e8adb55272c1c84225f2  prog/apps/web/src/pages/location-schedules/ui/LocationSchedulesPage.tsx
d72cf54b29e6f1b746529a69728244ce4a2f1c3699d230e025433e16672f55c5  prog/apps/web/src/features/room-schedule/model/schedule-draft.ts
9476a091c81e8cc4027b3eacc23bc3cf4be201d122af50697808089c5cad20e4  prog/apps/web/src/features/room-schedule/model/use-location-address.ts
6b545cead06f1127190b0ecb305602f9b9011a2728408365a23597bacd503f8d  prog/apps/web/src/features/room-schedule/model/use-room-schedule.ts
0ff5a1a57cb5ba2f9f3822e20be5616e857c21200fcc07f18bb8aabb0db68c53  prog/apps/web/src/features/room-schedule/model/use-schedule-editor.ts
e74d0324316834f03a98c51c9053d064b523c56c91b1d6ea04e7960681058818  prog/apps/web/src/features/room-schedule/api/room-schedule.ts
ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653  prog/packages/contracts/src/rooms.ts
20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f  prog/packages/contracts/src/room-schedules.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  prog/apps/web/src/app/router.tsx
645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b  prog/apps/web/src/app/AuthRoute.tsx
18c8f705a33d13ae24f761b68de6c0e857137f637e03c2d5d131d6e6532276b8  prog/apps/web/src/shared/navigation/UnsavedChangesProvider.tsx
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb  prog/apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx
627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f  prog/apps/web/src/shared/navigation/index.ts
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d  prog/apps/web/src/shared/navigation/unsaved-changes-context.ts
0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b  prog/apps/web/src/shared/navigation/unsaved-changes.spec.ts
1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7  prog/apps/web/src/shared/navigation/use-route-anchor.ts
c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6  prog/apps/web/src/shared/navigation/use-unsaved-changes.ts
```

## Source readiness

Two source files formatted using make -C prog sh, stdin pnpm exec prettier --write with both scoped paths. git -C prog diff --check scoped TSX PASS. Coordinator clarified actual AppLayout is div, so page owns one main; original specification assumption corrected by coordinator. No source checks/build by this agent; shared B06 gate pending.

## Inline browser command (awaiting GO_BROWSER)

Run through direct SSH and make -C prog sh, Node stdin; no harness file.

```sh
node --input-type=module <<'K13_NODE'
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import { AccountResponse, RoomListResponse, RoomScheduleResponse, RentalTermsResponse, ApiError } from './packages/contracts/dist/index.js';

const report = 'memory/verification/0063-K13c-location-schedules.md';
const root = resolve('apps/web/dist');
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2', '.ico':'image/x-icon' };
const server = createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/')) { res.writeHead(500).end('API never proxied'); return; }
  let path = resolve(root, '.' + url.pathname);
  if (!path.startsWith(root + '/')) path = root + '/index.html';
  if (!extname(path)) path = root + '/index.html';
  try { const body=await readFile(path); res.writeHead(200,{'content-type':mime[extname(path)] ?? 'application/octet-stream'}).end(body); }
  catch { res.writeHead(404).end(); }
});
const uuid = n => '10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const locationId=uuid(1), secondLocation=uuid(2), actorId=uuid(3);
const account = (type='owner',id=actorId) => AccountResponse.parse({id,type,email:'mock@example.test',status:'active'});
const room = (n,loc=locationId) => ({id:uuid(n+100),locationId:loc,name:n===0||n===1?'Одинаковое имя':n===2?'Я'.repeat(200):'Комната '+n,description:null,equipment:[]});
const geography={city:{providerPlaceId:'mock-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'},address:{providerPlaceId:'mock-address',formatted:'Тестовая улица, 1',originalPoint:{latitude:55,longitude:37}},point:{latitude:55,longitude:37}};
const schedule=RoomScheduleResponse.parse({roomId:uuid(100),roomName:'Одинаковое имя',locationId,locationName:'Тестовая локация',geography,schedule:{weekly:[],exceptions:[]}});
const terms=RentalTermsResponse.parse({tariff:null,minimumDurationMinutes:null,maximumDurationMinutes:null,bookingHorizonDays:30,defaultServicingMinutes:null});
const error=ApiError.parse({error:{code:'MOCK_ERROR',message:'Mock unavailable'}});
const all=Array.from({length:51},(_,n)=>room(n));
for (const total of [0,1,50,51]) RoomListResponse.parse({items:all.slice(0,Math.min(total,50)),total});
const results=[], unexpected=[], writes=[], js=[], resource=[];
let browser, origin;
async function check(name,fn) { await fn(); results.push(name); console.log('PASS '+name); }
async function open({width=1440,role='owner',total=51,delay=0,fail=false}={}) {
  const context=await browser.newContext({viewport:{width,height:width===390?844:1000},serviceWorkers:'block'});
  const page=await context.newPage(); page.setDefaultTimeout(10000);
  const state={account:role==='guest'?null:account(role),delay,fail,total,requests:[],actorLabel:false};
  page.on('pageerror',e=>js.push(e.message));
  page.on('response',res=>{if(res.status()>=400&&!res.url().includes('/api/'))resource.push(res.status()+' '+res.url());});
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin){unexpected.push(req.url());await route.abort();return;}
    if(!url.pathname.startsWith('/api/')){await route.continue();return;}
    state.requests.push(req.method()+' '+url.pathname+url.search);
    if(req.method()!=='GET'){writes.push(req.method()+' '+url.pathname);await route.abort();return;}
    const send=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
    if(url.pathname==='/api/v1/auth/sessions/current') return send(state.account ?? error,state.account?200:401);
    if(/^\/api\/v1\/locations\/[^/]+\/rooms$/.test(url.pathname)){
      if(state.delay)await new Promise(r=>setTimeout(r,state.delay));
      if(state.fail)return send(error,503);
      assert.equal(url.searchParams.get('limit'),'50');
      const offset=Number(url.searchParams.get('offset'));
      const loc=url.pathname.split('/')[4];
      const items=all.slice(offset,Math.min(offset+50,state.total)).map(r=>({...r,locationId:loc,name:state.actorLabel?'Другой владелец':loc===secondLocation?'Другая локация':r.name}));
      return send(RoomListResponse.parse({items,total:state.total}));
    }
    if(/^\/api\/v1\/rooms\/[^/]+\/schedule$/.test(url.pathname))return send(schedule);
    if(/^\/api\/v1\/rooms\/[^/]+\/rental-terms$/.test(url.pathname))return send(terms);
    unexpected.push(req.method()+' '+url.pathname); await route.abort();
  });
  await page.goto(origin+'/locations/'+locationId+'/schedules');
  return {page,context,state};
}
async function clientCall(page,action,payload){
  return page.evaluate(async ({action,payload})=>{
    const element=document.getElementById('root');
    const key=Object.keys(element).find(k=>k.startsWith('__reactContainer$'));
    const seen=new Set(); let client,router;
    function visit(f){if(!f||seen.has(f))return;seen.add(f);const p=f.memoizedProps;
      if(p?.client?.getQueryCache)client=p.client;if(p?.router?.navigate)router=p.router;
      visit(f.child);visit(f.sibling);visit(f.alternate);
    } visit(element[key]);
    if(!client)throw Error('No QueryClient provider');
    if(action==='refetch')await client.invalidateQueries({queryKey:['schedule-rooms']});
    if(action==='actor')client.setQueryData(['auth','session'],payload);
    if(action==='navigate')await router.navigate(payload);
    if(action==='keys')return client.getQueryCache().getAll().filter(q=>q.queryKey[0]==='schedule-rooms').map(q=>q.queryKey);
  },{action,payload});
}
const next=p=>p.getByRole('button',{name:'Следующая страница',exact:true});
const prev=p=>p.getByRole('button',{name:'Предыдущая страница',exact:true});
const firstLink=p=>p.locator('main ul a').first();
async function loaded(p){await p.getByRole('navigation',{name:'Страницы списка комнат'}).waitFor();}
async function layout(p){
  assert.equal(await p.locator('main').count(),1); assert.equal(await p.locator('main main').count(),0);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(await p.locator('[id]').evaluateAll(es=>{const a=es.map(e=>e.id);return a.filter((v,i)=>a.indexOf(v)!==i);}),[]);
}
try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r)); origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch();
  for(const width of [1440,390]){
    await check(width+' loading, pagination51, links, order, focus, refetch, contexts, destinations, dirtyguard',async()=>{
      const {page:p,context:c,state:s}=await open({width,delay:700}); try{
        await p.getByRole('status').filter({hasText:'Загрузка комнат…'}).waitFor();
        assert.equal(await p.locator('main ul li').count(),0); await loaded(p); s.delay=0;
        assert.equal(await p.locator('main ul li').count(),50);
        assert.deepEqual(await p.locator('main ul li h2').allTextContents(),all.slice(0,50).map(r=>r.name));
        const hrefs=await p.locator('main ul a').evaluateAll(es=>es.map(e=>e.getAttribute('href')));
        assert.deepEqual(hrefs,all.slice(0,50).flatMap(r=>['/rooms/'+r.id+'/schedule','/rooms/'+r.id+'/rental-terms']));
        assert.equal(await p.getByRole('link',{name:'Мой аккаунт',exact:true}).getAttribute('href'),'/account');
        assert.equal(await prev(p).isDisabled(),true);assert.equal(await next(p).isEnabled(),true);
        await layout(p);
        await firstLink(p).focus(); await p.keyboard.press('Tab');
        assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('href')),'/rooms/'+uuid(100)+'/rental-terms');
        assert.notEqual(await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none');
        const color=await firstLink(p).evaluate(e=>({fg:getComputedStyle(e).color,bg:getComputedStyle(e).backgroundColor}));
        assert.deepEqual(color,{fg:'rgb(36, 36, 36)',bg:'rgb(255, 255, 255)'});
        await next(p).click();await p.getByRole('heading',{name:'Комната 50',exact:true}).waitFor();
        assert.equal(await next(p).isDisabled(),true);assert.equal(await prev(p).isEnabled(),true);
        await prev(p).click();await firstLink(p).waitFor();assert.equal(await p.locator('main ul li').count(),50);
        assert(s.requests.includes('GET /api/v1/locations/'+locationId+'/rooms?limit=50&offset=50'));
        s.delay=900; const refetch=clientCall(p,'refetch');
        await p.waitForFunction(()=>[...document.querySelectorAll('main nav button')].every(b=>b.disabled));
        assert.equal(await p.locator('main ul li').count(),50);await refetch;s.delay=0;
        assert.equal(await next(p).isEnabled(),true);
        await next(p).click();await p.getByRole('heading',{name:'Комната 50',exact:true}).waitFor();
        await clientCall(p,'navigate','/locations/'+secondLocation+'/schedules');await loaded(p);
        await p.getByRole('heading',{name:'Другая локация',exact:true}).first().waitFor();
        assert.equal(await prev(p).isDisabled(),true);assert.equal(await p.getByRole('heading',{name:'Комната 50',exact:true}).count(),0);
        assert(s.requests.includes('GET /api/v1/locations/'+secondLocation+'/rooms?limit=50&offset=0'));
        await next(p).click();await p.waitForFunction(()=>document.querySelectorAll('main ul li').length===1);
        s.account=account('owner',uuid(4));s.actorLabel=true;
        await clientCall(p,'actor',s.account);await p.getByRole('heading',{name:'Другой владелец',exact:true}).first().waitFor();
        assert.equal(await prev(p).isDisabled(),true);assert.equal(await p.locator('main ul li').count(),50);
        const keys=await clientCall(p,'keys');
        assert(keys.some(k=>k[1]===uuid(4)&&k[2]===secondLocation&&k[3]===0));
        assert(keys.every(k=>[actorId,uuid(4)].includes(k[1])));
        s.actorLabel=false;
        await firstLink(p).focus();await p.keyboard.press('Enter');
        await p.getByRole('heading',{name:'Расписание: Одинаковое имя',exact:true}).waitFor();
        assert(p.url().endsWith('/rooms/'+uuid(100)+'/schedule'));
        const time=p.locator('input[type=time]').first();
        await p.getByRole('button',{name:'Добавить интервал',exact:false}).first().click();
        await time.fill('10:00');
        await p.getByRole('link',{name:'Комнаты локации',exact:true}).click();
        await p.getByRole('dialog',{name:'Есть несохранённые изменения'}).waitFor();
        await p.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();
        assert(p.url().endsWith('/schedule')); assert.equal(await time.inputValue(),'10:00');
        await p.getByRole('link',{name:'Комнаты локации',exact:true}).click();
        await p.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await loaded(p);
        await p.locator('main ul a').nth(1).click();
        await p.getByRole('heading',{name:'Условия аренды комнаты',exact:true}).waitFor();
        assert(p.url().endsWith('/rooms/'+uuid(100)+'/rental-terms'));
        await p.getByRole('form',{name:'Условия аренды комнаты',exact:true}).waitFor();
      }finally{await c.close();}
    });
    for(const total of [0,1,50])await check(width+' total='+total,async()=>{
      const {page:p,context:c}=await open({width,total});try{await loaded(p);assert.equal(await next(p).isDisabled(),true);assert.equal(await prev(p).isDisabled(),true);
      assert.equal(await p.locator('main ul li').count(),total);if(total===0)await p.getByRole('heading',{name:'В локации пока нет комнат',exact:true}).waitFor();await layout(p);}finally{await c.close();}
    });
    await check(width+' error not empty',async()=>{const {page:p,context:c}=await open({width,fail:true});try{await p.getByRole('alert').filter({hasText:'Комнаты недоступны'}).waitFor();assert.equal(await p.getByText('В локации пока нет комнат',{exact:true}).count(),0);}finally{await c.close();}});
    for(const role of ['admin','practitioner'])await check(width+' role '+role,async()=>{const {page:p,context:c,state:s}=await open({width,role,total:1});try{
      if(role==='admin')await loaded(p);else{await p.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert.equal(s.requests.filter(r=>r.includes('/rooms?')).length,0);}
    }finally{await c.close();}});
    await check(width+' guest redirect',async()=>{const {page:p,context:c,state:s}=await open({width,role:'guest'});try{
      await p.waitForURL(/\/login/);
      assert.equal(s.requests.filter(r=>r.includes('/rooms?')).length,0);
    }finally{await c.close();}});
  }
  await check('screenshot390',async()=>{const {page:p,context:c}=await open({width:390,total:3});try{await loaded(p);await layout(p);await p.screenshot({path:'.cache/plan0063/K13c-location-schedules.png',fullPage:true});}finally{await c.close();}});
  assert.deepEqual(unexpected,[]);assert.deepEqual(writes,[]);assert.deepEqual(js,[]);assert.deepEqual(resource,[]);
  await appendFile(report,'\n## Browser results\n\nPASS '+results.length+' cases. Viewports 1440×1000 and 390×844. Real/mocked writes0; unexpected requests0; JS/resource errors0. QueryClient provider injection used only to trigger background refetch and actor switch; router provider navigation used for location switch. No native focus refresh claim. Link contrast #242424 on #fff (15.5:1); keyboard-visible focus observed. Optional dirty K13b editor integration cancel/discard PASS; not K13b acceptance replacement.\n\n'+results.map(v=>'- PASS '+v).join('\n')+'\n');
}catch(e){await appendFile(report,'\n## Browser failed attempt\n\n'+String(e.stack)+'\n');throw e;}
finally{await appendFile(report,'\nAttempt final evidence: '+JSON.stringify({passed:results,unexpected,writes,js,resource})+'\n');if(browser)await browser.close();await new Promise(r=>server.close(r));}

K13_NODE
```

## Shared B06 gate

Coordinator reports check2/web/Storybook PASS on 524-file manifest .cache/plan0063/B06-source-sha256.json, digest 1f08ac46d4da740c4ef01fe5dd5f30eb3299fbe5ce66c47cd7b97a819b2652b1. Gate evidence is root-owned. QueryClient/Router injection results below are INTERNAL STATE evidence, not a user navigation/refetch flow. Actual Link clicks, pagination, keyboard and dirty guard are user-flow evidence.

## Browser results

PASS 17 cases. Viewports 1440×1000 and 390×844. Real/mocked writes0; unexpected requests0; JS/resource errors0. QueryClient provider injection used only to trigger background refetch and actor switch; router provider navigation used for location switch. No native focus refresh claim. Link contrast #242424 on #fff (15.5:1); keyboard-visible focus observed. Optional dirty K13b editor integration cancel/discard PASS; not K13b acceptance replacement.

- PASS 1440 loading, pagination51, links, order, focus, refetch, contexts, destinations, dirtyguard
- PASS 1440 total=0
- PASS 1440 total=1
- PASS 1440 total=50
- PASS 1440 error not empty
- PASS 1440 role admin
- PASS 1440 role practitioner
- PASS 1440 guest redirect
- PASS 390 loading, pagination51, links, order, focus, refetch, contexts, destinations, dirtyguard
- PASS 390 total=0
- PASS 390 total=1
- PASS 390 total=50
- PASS 390 error not empty
- PASS 390 role admin
- PASS 390 role practitioner
- PASS 390 guest redirect
- PASS screenshot390

Attempt final evidence: {"passed":["1440 loading, pagination51, links, order, focus, refetch, contexts, destinations, dirtyguard","1440 total=0","1440 total=1","1440 total=50","1440 error not empty","1440 role admin","1440 role practitioner","1440 guest redirect","390 loading, pagination51, links, order, focus, refetch, contexts, destinations, dirtyguard","390 total=0","390 total=1","390 total=50","390 error not empty","390 role admin","390 role practitioner","390 guest redirect","screenshot390"],"unexpected":[],"writes":[],"js":[],"resource":[]}

## Final scope verification

B06 source manifest 524/524 unchanged; shared gate applies to this exact revision. Scoped git diff --check PASS; untracked CSS/report newline and trailing-whitespace checks via inline Node/Make PASS. Screenshot visually inspected through SSH image output: readable neutral cards, 200-character name wraps, both actions reachable, no overflow. PNG SHA256 87ee80f15cc44eff4174a8bede2638893c92ae36d8e2dfd93568f0a4cb871c66.

Original read-only baseline: 15 unchanged; concurrent changes [{"path":"apps/web/src/shared/navigation/UnsavedChangesProvider.tsx","baseline":"18c8f705a33d13ae24f761b68de6c0e857137f637e03c2d5d131d6e6532276b8","actual":"3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad"}]. Initial baseline assertion failed once on this external change; no source remediation by K13c, coordinator notified. Frozen B06 manifest proves browser/gate same source.

Commands: direct ssh taskstree-local with cd -- /home/vladimir/Documents/TakeRoom; make -C prog sh with the full inline browser command above (PASS exit0), inline manifest/whitespace verification (PASS), git -C prog diff --check scoped to TSX/CSS/report (PASS). No new test/harness/fixture files. 0 failed browser attempts. No server timezone/concurrency/booking guarantees inferred from mocked UI. Parent plan/status/graph unchanged by this agent.

Coordinator confirmed the single baseline change in UnsavedChangesProvider.tsx is authorized B06 work by K06f (Modal/Button presentation). All other protected hashes unchanged; this is not a K13c edit or unresolved defect. No browser rerun required: exact B06 manifest matches.
