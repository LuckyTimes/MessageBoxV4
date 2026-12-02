# K19f — targeted map recovery

Authorization 2026-11-05: owner «1 да / 2. да»; coordinator supplied GO_EXECUTE for one additional K12e attempt5, exactly two cases. History: three original attempts and authorized K19d attempt4 partial remain; no attempt6, repair or rerun. Independent host/cwd verified: vladimir-CompName /home/vladimir/Documents/TakeRoom via SSH. B12 check/full build/Storybook PASS supplied and read in 0063-B12.md; frozen 583-file manifest 816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea.

Historical K19d bounded results: [report](0063-K19d-additional-acceptance.md). Old fixture IDAT CRC invalid stored4020438762/computed4020414299; not established sole runtime cause. Prior Empty resize measured map rect358/scrollWidth800 immediately; no convergence observed. PointMap source effect keyed latitude/longitude, recreates map/marker; error sets local failed and load clears alert only if no error. No source modification.

Only three evidence files authorized; tile and screenshots kept in memory. All real API/external traffic intercepted before navigation; no login/data/DB. Existing production preview21477 untouched; isolated read-only static server inside same existing Make tools process. Artifact composition styles affect separate evidence page only; production DOM/CSS/Map prototypes untouched.

## Exact execution

Shell parameters: shell=/bin/sh, login=false. Command shape:
```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<"K19F_SHELL"
node --input-type=module <<"K19F_NODE"
# exact JavaScript below
K19F_NODE
K19F_SHELL'
```

```js

import assert from 'node:assert/strict';
import {readFile,writeFile,appendFile,readdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {deflateSync,inflateSync} from 'node:zlib';
import {chromium} from 'playwright';
import {CityListResponse,AddressListResponse,SearchCitiesRequest,SearchAddressesRequest} from './packages/contracts/dist/index.js';
const evidence='.cache/plan0063/0063-K19f-map-recovery';
const report='memory/verification/0063-K19f-map-recovery.md';
const hash=b=>createHash('sha256').update(b).digest('hex');
const R={task:'K19f',attempt:5,invocations:1,authorization:'Owner 2026-11-05: «1 да / 2. да»; second YES authorizes exactly one K12e attempt5 with two cases',history:'3 original attempts + K19d authorized attempt4 partial; no history reset; no attempt6',host:'vladimir-CompName',cwd:'/home/vladimir/Documents/TakeRoom',started:new Date().toISOString(),cases:[],unexpected:[],routeErrors:[],pageErrors:[],console:[],requests:[],responses:[],requestFailed:[],screenshots:[],eventsLimit:'No Map instance/event hooks available. Actual event payloads not observed; console/network/production alert and DOM only.'};
const shots=[],contexts=new Set(),requestInfo=new Map();
let browser,server,origin,serial=0;
function crc(bytes){let v=0xffffffff;for(const byte of bytes){v^=byte;for(let k=0;k<8;k++)v=v&1?0xedb88320^(v>>>1):v>>>1;}return (v^0xffffffff)>>>0;}
function chunk(type,data){const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(type,4,'ascii');data.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,8+data.length)),8+data.length);return b;}
function tileFixture(){
 const raw=Buffer.alloc(256*1025);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=y*1025+1+x*4;raw[i]=180+(x%40);raw[i+1]=190+(y%40);raw[i+2]=170;raw[i+3]=255;}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(256);ihdr.writeUInt32BE(256,4);ihdr[8]=8;ihdr[9]=6;
 const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
 assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 let off=8;const chunks=[],compressed=[];
 while(off<png.length){assert.ok(off+12<=png.length);const n=png.readUInt32BE(off);assert.ok(off+n+12<=png.length);const type=png.toString('ascii',off+4,off+8),data=png.subarray(off+8,off+8+n),stored=png.readUInt32BE(off+8+n),computed=crc(png.subarray(off+4,off+8+n));assert.equal(stored,computed);chunks.push({type,length:n,stored,computed});if(type==='IHDR'){assert.equal(n,13);assert.equal(data.readUInt32BE(0),256);assert.equal(data.readUInt32BE(4),256);assert.deepEqual([...data.subarray(8)],[8,6,0,0,0]);}if(type==='IDAT')compressed.push(data);if(type==='IEND')assert.equal(n,0);off+=n+12;}
 assert.equal(off,png.length);assert.deepEqual(chunks.map(c=>c.type),['IHDR','IDAT','IEND']);
 const decoded=inflateSync(Buffer.concat(compressed));assert.equal(decoded.length,262400);
 for(let y=0;y<256;y++){assert.equal(decoded[y*1025],0);for(let x=0;x<256;x++){const i=y*1025+x*4+1;assert.deepEqual([...decoded.subarray(i,i+4)],[180+x%40,190+y%40,170,255]);}}
 R.fixture={status:'PASS',width:256,height:256,bitDepth:8,colorType:6,compression:0,filter:0,interlace:0,rawBytes:decoded.length,bytes:png.length,sha256:hash(png),chunks};return png;
}
const manifest=JSON.parse(await readFile('.cache/plan0063/B12-source-sha256.json','utf8'));
assert.equal(manifest.digest,'816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea');
assert.equal(Object.keys(manifest.files).length,583);
async function list(dir){let all=[];for(const d of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+d.name;if(d.isDirectory())all.push(...await list(p));else if(d.isFile())all.push(p);}return all.sort();}
const distPaths=(await Promise.all(['apps/web/dist','packages/contracts/dist'].map(list))).flat().sort(),dist={};
for(const p of distPaths)dist[p]=hash(await readFile(p));
async function integrity(){for(const [p,h]of Object.entries(manifest.files))assert.equal(hash(await readFile(p)),h,p);assert.deepEqual((await Promise.all(['apps/web/dist','packages/contracts/dist'].map(list))).flat().sort(),distPaths);for(const[p,h]of Object.entries(dist))assert.equal(hash(await readFile(p)),h,p);return {sourceDigest:manifest.digest,sourceFiles:583,distFiles:distPaths.length,distDigest:hash(JSON.stringify(dist))};}
const city={providerPlaceId:'moscow',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const a={providerPlaceId:'address1',formatted:'Москва, Лаврушинский переулок, 10',originalPoint:{longitude:37.62,latitude:55.74}};
const b={providerPlaceId:'address2',formatted:'Москва, Лаврушинский переулок, 12',originalPoint:{longitude:37.63,latitude:55.75}};
const cities=CityListResponse.parse({items:[{city,selectionToken:'city-one'}]});
const addresses=AddressListResponse.parse({items:[{city,address:a,selectionToken:'address-one'},{city,address:b,selectionToken:'address-two'}]});
const cityBody=SearchCitiesRequest.parse({query:'Москва'}),addressBody=SearchAddressesRequest.parse({query:'Лаврушинский',cityToken:'city-one'});
R.fixtures={cities,addresses,cityBody,addressBody};
const staticRoot=resolve('apps/web/dist/storybook'),staticFiles=new Set((await list(staticRoot)).map(p=>p.substring(staticRoot.length)));
const index=JSON.parse(await readFile(staticRoot+'/index.json','utf8')),entry=Object.values(index.entries).find(e=>e.title==='TakeRoom/LocationAddress'&&e.exportName==='Empty'&&e.type==='story');assert.ok(entry);
R.story=entry;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2','.ico':'image/x-icon'};
function geometry(){const sels=['.maplibregl-map','.maplibregl-canvas-container','.maplibregl-canvas','.maplibregl-ctrl-attrib'];const boxes=sels.map(selector=>{const e=document.querySelector(selector);if(!e)return {selector,missing:true};const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {selector,x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,clientWidth:e.clientWidth,clientHeight:e.clientHeight,scrollWidth:e.scrollWidth,cssWidth:s.width,cssHeight:s.height,backingWidth:e.width??null,backingHeight:e.height??null};});return {viewport:innerWidth,viewportHeight:innerHeight,dpr:devicePixelRatio,document:document.documentElement.scrollWidth,body:document.body.scrollWidth,boxes};}
async function stable(page,c){
 const source=geometry.toString();
 const result=await page.evaluate(async source=>{
  const measure=(0,eval)('('+source+')'),series=[];let last='',stable=0;const start=performance.now();
  return await new Promise(resolve=>{function poll(){const g=measure(),m=g.boxes[0],container=g.boxes[1],canvas=g.boxes[2];const key=JSON.stringify(g);const match=!g.boxes.some(x=>x.missing)&&Math.abs(parseFloat(canvas.cssWidth)-m.clientWidth)<=1&&Math.abs(parseFloat(canvas.cssHeight)-m.clientHeight)<=1&&Math.abs(canvas.width-container.clientWidth)<=1&&Math.abs(canvas.height-container.clientHeight)<=1&&Math.abs(canvas.backingWidth-m.clientWidth*g.dpr)<=2&&Math.abs(canvas.backingHeight-m.clientHeight*g.dpr)<=2;stable=match?(key===last?stable+1:1):0;last=key;series.push({ms:performance.now()-start,match,stable,geometry:g});if(stable>=3||performance.now()-start>=12000)resolve({converged:stable>=3,series,final:g});else requestAnimationFrame(poll);}requestAnimationFrame(poll);});
 },source);
 c.resize=result;assert.ok(result.converged,'Canvas did not converge within 12 seconds');
 const g=result.final;assert.ok(g.document<=g.viewport&&g.body<=g.viewport,JSON.stringify(g));
 for(const box of g.boxes){assert.ok(!box.missing);assert.ok(box.x>=-1&&box.right<=g.viewport+1,JSON.stringify(box));assert.ok(box.scrollWidth<=Math.ceil(box.width)+2,JSON.stringify(box));}
 c.geometryAssertions='PASS: document/body and every map/container/canvas/attribution horizontal viewport bound; internal scrollWidth <= ceil(rect.width)+2';
}
async function capture(page,label){shots.push({label,buffer:await page.screenshot({fullPage:true})});R.screenshots.push(label);}
async function runCase(name,width,tile,c,fn){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},serviceWorkers:'block'});contexts.add(context);const page=await context.newPage();page.setDefaultTimeout(12000);
 c.name=name;c.status='NOT REACHED';c.stage='setup';c.started=new Date().toISOString();R.cases.push(c);
 const info=req=>requestInfo.get(req);
 page.on('request',req=>{const q={id:++serial,case:name,stage:c.stage,time:Date.now(),url:req.url(),method:req.method(),resourceType:req.resourceType()};requestInfo.set(req,q);R.requests.push(q);});
 page.on('response',res=>{const q=info(res.request());R.responses.push({requestId:q?.id,case:name,stage:q?.stage,time:Date.now(),url:res.url(),status:res.status(),expected:q?.expected??false});});
 page.on('requestfailed',req=>{const q=info(req);R.requestFailed.push({requestId:q?.id,case:name,stage:q?.stage,time:Date.now(),url:req.url(),failure:req.failure(),expected:q?.expected??false});});
 page.on('pageerror',e=>R.pageErrors.push({case:name,stage:c.stage,time:Date.now(),error:e.stack}));
 page.on('console',msg=>{const loc=msg.location();const matched=R.requests.filter(q=>q.case===name&&q.expected&&q.url===loc.url);const expected=c.stage==='tile-failure-A'&&msg.type()==='error'&&(matched.length>0||msg.text()==='Error')&&R.requests.some(q=>q.case===name&&q.expected);R.console.push({case:name,stage:c.stage,time:Date.now(),type:msg.type(),text:msg.text(),location:loc,expected,expectedRequestIds:expected?R.requests.filter(q=>q.case===name&&q.expected).map(q=>q.id):[]});});
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());let q=info(req);if(!q){q={id:++serial,case:name,stage:c.stage,time:Date.now(),url:u.href,method:req.method(),resourceType:req.resourceType()};requestInfo.set(req,q);R.requests.push(q);}
  try{
   if(u.origin===origin&&u.pathname.startsWith('/api/')){
    assert.equal(req.method(),'POST');assert.equal(u.search,'');const body=req.postDataJSON();q.body=body;
    if(u.pathname==='/api/v1/geography/cities/search'){SearchCitiesRequest.parse(body);assert.deepEqual(body,cityBody);q.mock='cities';return await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(cities)});}
    if(u.pathname==='/api/v1/geography/addresses/search'){SearchAddressesRequest.parse(body);assert.deepEqual(body,addressBody);q.mock='addresses';return await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(addresses)});}
    throw Error('Unexpected API path');
   }
   if(/^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(u.href)&&req.method()==='GET'){q.mock='tile';return await tile(route,q,c);}
   if(u.origin===origin&&req.method()==='GET'&&staticFiles.has(u.pathname)){q.mock='local-static';return await route.continue();}
   R.unexpected.push({...q,reason:'outside exact asset/API/tile allowlist'});await route.abort();
  }catch(e){R.routeErrors.push({requestId:q.id,case:name,stage:c.stage,error:e.stack});try{await route.abort()}catch{}}
 });
 try{await page.goto(origin+'/iframe.html?id='+entry.id+'&viewMode=story');await fn(page,c);c.status='PASS';}
 catch(e){c.status='FAIL';c.error=e.stack;}
 finally{try{c.lastGeometry=await page.evaluate(geometry);await capture(page,name+' '+c.status);}catch(e){c.captureError=e.message;}c.finished=new Date().toISOString();await context.close();contexts.delete(context);}
}
async function choose(page,c){
 await page.getByLabel('Город',{exact:true}).fill('Москва');await page.getByRole('button',{name:'Найти город',exact:true}).click();await page.getByRole('button',{name:'Москва, Москва — Europe/Moscow',exact:true}).click();
 await page.getByLabel('Адрес',{exact:true}).fill('Лаврушинский');await page.getByRole('button',{name:'Найти адрес',exact:true}).click();await page.getByRole('button',{name:a.formatted,exact:true}).click();await page.locator('.maplibregl-canvas').waitFor();await page.locator('.maplibregl-marker').waitFor();c.selectedA={city,address:a};
}
try{
 R.before=await integrity();const png=tileFixture();R.preflightFinished=new Date().toISOString();
 server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');assert.equal(req.method,'GET');assert.ok(staticFiles.has(u.pathname));res.writeHead(200,{'Content-Type':mime[extname(u.pathname)]??'application/octet-stream'}).end(await readFile(staticRoot+u.pathname));}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;R.origin=origin;
 browser=await chromium.launch({args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 await runCase('Empty resize',1440,async(route,q)=>{q.fulfilledStatus=200;await route.fulfill({status:200,contentType:'image/png',body:png});q.fulfilledAt=Date.now();},{},async(page,c)=>{
  c.stage='valid-A-desktop';await choose(page,c);c.desktopGeometry=await page.evaluate(geometry);await capture(page,'Empty desktop reached');
  c.stage='resize-390';await page.setViewportSize({width:390,height:844});await stable(page,c);
 });
 await runCase('Address tile recovery',390,async(route,q,c)=>{
  if(c.stage==='tile-failure-A'){q.expected=true;q.expectedReason='exact initial pointA tile503';q.fulfilledStatus=503;await route.fulfill({status:503,contentType:'image/png',body:Buffer.from('not-a-png')});}
  else{q.fulfilledStatus=200;await route.fulfill({status:200,contentType:'image/png',body:png});}q.fulfilledAt=Date.now();
 },{},async(page,c)=>{
  c.stage='tile-failure-A';await choose(page,c);const alert=page.getByText('Карта недоступна. Повторите выбор адреса.',{exact:true});await alert.waitFor();c.initialAlert=true;
  assert.ok(R.requests.some(q=>q.case===c.name&&q.fulfilledStatus===503));await capture(page,'Recovery initial alert reached');
  const oldCanvas=await page.locator('.maplibregl-canvas').elementHandle(),oldMarker=await page.locator('.maplibregl-marker').elementHandle();
  c.stage='valid-B';c.selectionStarted=Date.now();const deadline=c.selectionStarted+12000;await page.getByRole('button',{name:b.formatted,exact:true}).click();
  c.selectedB={city,address:b};await page.getByText('Выбран адрес: '+b.formatted,{exact:true}).waitFor({timeout:Math.max(1,deadline-Date.now())});
  await page.waitForFunction(old=>!old.isConnected,oldCanvas,{timeout:Math.max(1,deadline-Date.now())});c.oldCanvasDetached=await oldCanvas.evaluate(e=>!e.isConnected);c.oldMarkerDetached=await oldMarker.evaluate(e=>!e.isConnected);
  await page.locator('.maplibregl-canvas').waitFor({timeout:Math.max(1,deadline-Date.now())});await page.locator('.maplibregl-marker').waitFor({timeout:Math.max(1,deadline-Date.now())});
  c.newCanvas=await page.locator('.maplibregl-canvas').evaluate((e,old)=>e!==old,oldCanvas);c.newMarker=await page.locator('.maplibregl-marker').evaluate((e,old)=>e!==old,oldMarker);
  await alert.waitFor({state:'hidden',timeout:Math.max(1,deadline-Date.now())});c.alertCleared=true;c.recoveryMs=Date.now()-c.selectionStarted;
  c.validBTiles=R.requests.filter(q=>q.case===c.name&&q.stage==='valid-B'&&q.fulfilledStatus===200&&q.mock==='tile'&&q.fulfilledAt);assert.ok(c.validBTiles.length>0);assert.ok(c.oldCanvasDetached&&c.oldMarkerDetached&&c.newCanvas&&c.newMarker);
  await stable(page,c);
 });
 const p=await browser.newPage({viewport:{width:1550,height:1000}});
 try{await p.setContent('<html><body style="margin:12px;background:#eee;font-family:sans-serif"><h1>K19f / B12 / K12e attempt5</h1><div style="display:flex;gap:12px;align-items:flex-start">'+shots.map(s=>'<section style="width:370px"><h2>'+s.label+'</h2><img style="width:100%" src="data:image/png;base64,'+s.buffer.toString('base64')+'"></section>').join('')+'</div></body></html>');await p.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));await p.screenshot({path:evidence+'.png',fullPage:true});R.composite=true;}finally{await p.close();}
}catch(e){R.fatal=e.stack;}
finally{
 try{R.after=await integrity();R.sourceDistUnchanged=true;}catch(e){R.integrityError=e.stack;}
 for(const context of contexts){try{await context.close();}catch{}}
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));R.browserClosed=true;R.serverClosed=true;
 R.unexpectedErrors={console:R.console.filter(x=>x.type==='error'&&!x.expected),responses:R.responses.filter(x=>x.status>=400&&!x.expected),requests:R.requestFailed.filter(x=>!x.expected),page:R.pageErrors};
 R.status=R.cases.length===2&&R.cases.every(x=>x.status==='PASS')&&!R.fatal&&!R.integrityError&&!R.unexpected.length&&!R.routeErrors.length&&Object.values(R.unexpectedErrors).every(x=>x.length===0)?'PASS':'FAIL';
 R.finished=new Date().toISOString();await writeFile(evidence+'-results.json',JSON.stringify(R,null,2)+'\n');
 await appendFile(report,'\n## Results\n\nTargeted aggregate: '+R.status+'. Cases: '+R.cases.map(c=>c.name+' '+c.status).join('; ')+'.\n\nFixture: '+JSON.stringify(R.fixture)+'.\n\nIntegrity before: '+JSON.stringify(R.before)+'; after: '+JSON.stringify(R.after)+'. Browser/server closed in finally. No retries; K12e total attempt5. No broad checks/builds/source/config/dependency changes. K19 overall remains open; mocked tiles do not prove live provider quality. Actual MapLibre events were not hooked: evidence is console/network, production alert and DOM observations.\n\nFull per-stage observations and error ledger: [JSON](../../.cache/plan0063/0063-K19f-map-recovery-results.json). Composite: [PNG](../../.cache/plan0063/0063-K19f-map-recovery.png). PNG visual review pending.\n');
 console.log(JSON.stringify({status:R.status,fixture:R.fixture,cases:R.cases.map(c=>({name:c.name,status:c.status,error:c.error,resizeFrames:c.resize?.series.length,converged:c.resize?.converged,geometry:c.resize?.final,recoveryMs:c.recoveryMs,validBTiles:c.validBTiles?.length})),unexpected:R.unexpected,routeErrors:R.routeErrors,unexpectedErrors:R.unexpectedErrors,before:R.before,after:R.after,fatal:R.fatal}));
}

```


## Results

Targeted aggregate: FAIL. Cases: Empty resize FAIL; Address tile recovery FAIL.

Fixture: {"status":"PASS","width":256,"height":256,"bitDepth":8,"colorType":6,"compression":0,"filter":0,"interlace":0,"rawBytes":262400,"bytes":24461,"sha256":"ebc06496a8a57eead02f911ba30e84fe2f59037c2076cf8280c4697d0070cbe5","chunks":[{"type":"IHDR","length":13,"stored":1551018086,"computed":1551018086},{"type":"IDAT","length":24404,"stored":2063720679,"computed":2063720679},{"type":"IEND","length":0,"stored":2923585666,"computed":2923585666}]}.

Integrity before: {"sourceDigest":"816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea","sourceFiles":583,"distFiles":346,"distDigest":"bd14c4c73ca4bfea68a00b63aefb87970832ed72fd0970cce19354a0fdd13a4e"}; after: {"sourceDigest":"816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea","sourceFiles":583,"distFiles":346,"distDigest":"bd14c4c73ca4bfea68a00b63aefb87970832ed72fd0970cce19354a0fdd13a4e"}. Browser/server closed in finally. No retries; K12e total attempt5. No broad checks/builds/source/config/dependency changes. K19 overall remains open; mocked tiles do not prove live provider quality. Actual MapLibre events were not hooked: evidence is console/network, production alert and DOM observations.

Full per-stage observations and error ledger: [JSON](../../.cache/plan0063/0063-K19f-map-recovery-results.json). Composite: [PNG](../../.cache/plan0063/0063-K19f-map-recovery.png). PNG visual review pending.

## Final evidence review (no browser replay)

Composite PNG visually viewed over direct SSH base64 without filesystem copies. Four panels show desktop reached state, mobile patterned tiles, injected initial error alert, and selected address12 with rendered tiles and no alert. Raw FAIL labels are retained.

Both cases reached 719 animation-frame observations across the12s deadline and failed an extra harness condition: canvas.height (450) equals canvas-container.clientHeight (0). MapLibre uses an absolutely positioned canvas; its internal wrapper has zero layout height. The actual map and canvas both measured358×450 at DPR1, canvas backing358×450; map/container/canvas scrollWidth358, attribution173, document/body390. This failed predicate does not establish a product resize defect. Raw FAIL and aggregate FAIL/STOP are preserved, not relabeled PASS by changing the condition. No repair or second browser invocation was performed.

Recovery functional observations before the geometry failure: initial production alert after exact503 requests; selected address changed to Москва, Лаврушинский переулок,12 at longitude37.63/latitude55.75; old canvas AND marker disconnected, new canvas AND marker observed; nine new validB tiles fulfilled, production alert cleared in239ms. Full case includes geometry and remains rawFAIL/NOT VERIFIED. Real provider quality and actual MapLibre event payloads remain outside evidence.

Unexpected console errors, page errors, failed responses/requests, unknown traffic and route-handler errors: all zero. Fixture byte validation PASS:24461bytes, SHA256ebc06496a8a57eead02f911ba30e84fe2f59037c2076cf8280c4697d0070cbe5; CRC IHDR1551018086, IDAT2063720679, IEND2923585666. Source583/dist346 hashes unchanged before/after; all owned contexts/browser/server closed. Counter K12e=5; no attempt6 authorized. Only the three named evidence files were written. Parent/status/graph reserved for coordinator.
