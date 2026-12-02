# K19g live guest smoke — PENDING

GET/HEAD only; no login, cookies, fixture writes or private DB reads. K19c Controls third PASS not replayed. Native focus/unload, source-only modifier/SPA-target, real business lifecycle and K14b STOP3/mobile focus limits remain.

Exact inline browser invocation, through make -C prog sh / node --input-type=module stdin:

```js

import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const sha=b=>createHash('sha256').update(b).digest('hex');
const origin="https://licensed-downloadable-observe-swap.trycloudflare.com",local='http://127.0.0.1:8080';
const proof=await readFile('memory/verification/0063-K19g-provenance.md','utf8');
const assetHashes=new Map([...proof.matchAll(/^([a-f0-9]{64})  \/usr\/share\/nginx\/html(\/[^\n]+)$/gm)].map(x=>[x[2],x[1]]));
assert.ok(assetHashes.size>2);
const R={attempt:1,origins:[local,origin],http:[],views:[],assets:[],expectedGuest401:[],errors:[],blocked:[],requestFailed:[],console:[],clientMutations:0,status:'IN_PROGRESS'};
let browser;
try{
 for(const o of R.origins){
  for(const p of ['/','/api/health']){const r=await fetch(o+p);assert.equal(r.status,200);R.http.push({origin:o,path:p,status:r.status,mime:r.headers.get('content-type'),sha256:sha(Buffer.from(await r.arrayBuffer()))});}
  for(const [p,h]of assetHashes){if(!/\.(js|mjs|css)$/.test(p)&&p!=='/index.html')continue;const r=await fetch(o+p);assert.equal(r.status,200);const mime=r.headers.get('content-type');assert.ok(p.endsWith('.css')?mime.includes('text/css'):p.endsWith('.html')?mime.includes('text/html'):/javascript/.test(mime));assert.equal(sha(Buffer.from(await r.arrayBuffer())),h,p);R.assets.push({origin:o,path:p,sha256:h,mime});}
 }
 browser=await chromium.launch({headless:true});
 for(const o of R.origins){
  const listing=await (await fetch(o+'/api/v1/public/locations?limit=1&offset=0')).json();
  const id=listing.items[0]?.id;assert.match(id,/^[a-f0-9-]{36}$/);
  const detailResponse=await fetch(o+'/api/v1/public/locations/'+id);assert.equal(detailResponse.status,200);const detail=await detailResponse.json();
  const deep='/public/locations/'+id;
  const docs=new Set(['/','/public/locations',deep,'/account','/login']);
  const api=new Set(['/api/health','/api/v1/auth/sessions/current','/api/v1/catalogs/equipment','/api/v1/public/locations','/api/v1/public/locations/'+id,'/api/v1/public/locations/'+id+'/practitioners','/api/v1/public/locations/'+id+'/map','/api/v1/public/locations/'+id+'/availability']);
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
  const page=await context.newPage(),pending=[];
  page.on('pageerror',e=>R.errors.push({origin:o,message:e.message}));
  page.on('console',m=>{if(m.type()==='error'){const loc=m.location();const expected=loc.url===o+'/api/v1/auth/sessions/current'&&m.text().includes('401');R.console.push({origin:o,text:m.text(),path:loc.url?new URL(loc.url).pathname:'',expected});if(!expected)R.errors.push({origin:o,console:m.text()});}});
  page.on('requestfailed',r=>R.requestFailed.push({origin:o,path:new URL(r.url()).pathname,error:r.failure()?.errorText}));
  page.on('response',res=>{pending.push((async()=>{const u=new URL(res.url());if(u.origin!==o)return;const path=u.pathname;if(path==='/api/v1/auth/sessions/current'&&res.status()===401){R.expectedGuest401.push({origin:o,path,status:401});return;}assert.ok(res.ok(),'HTTP '+res.status()+' '+path);const key=docs.has(path)?'/index.html':path;if(assetHashes.has(key)){assert.equal(sha(await res.body()),assetHashes.get(key),'Browser asset '+path);}})().catch(e=>R.errors.push({origin:o,response:e.message})));});
  await page.route('**/*',route=>{const r=route.request(),u=new URL(r.url());if(!['GET','HEAD'].includes(r.method()))R.clientMutations++;if(u.origin===o&&['GET','HEAD'].includes(r.method())&&(docs.has(u.pathname)||api.has(u.pathname)||assetHashes.has(u.pathname)))return route.continue();R.blocked.push({origin:o,method:r.method(),path:u.pathname});return route.abort();});
  for(const [path,title]of [['/','Найдите специалиста'],['/public/locations','Пространства'],[deep,detail.name],['/account','Вход в TakeRoom']]){
   await page.goto(o+path,{waitUntil:'networkidle'});await page.getByRole('heading',{level:1,name:path==='/'?new RegExp(title):title,exact:path!=='/'}).waitFor();
   assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('main').count(),1);
   if(path==='/account')assert.equal(new URL(page.url()).pathname,'/login');
   const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,font:getComputedStyle(document.querySelector('h1')).fontFamily}));
   assert.ok(geometry.scroll<=geometry.width);
   R.views.push({origin:o,path,finalPath:new URL(page.url()).pathname,h1:true,main:true,...geometry});
   if(o===origin&&path==='/')await page.screenshot({path:'.cache/plan0063/K19g-web.png',fullPage:true});
   await Promise.all(pending);
  }
  assert.equal((await context.cookies()).length,0,'Unexpected cookies');
  await context.close();
 }
 assert.equal(R.clientMutations,0);assert.deepEqual(R.blocked,[]);assert.deepEqual(R.requestFailed,[]);assert.deepEqual(R.errors,[]);
 R.status='PASS';
}catch(e){R.status='FAIL';R.failure=e.stack;process.exitCode=1;}
finally{await browser?.close();await appendFile('memory/verification/0063-K19g-smoke.md','\nRuntime result:\n\n```json\n'+JSON.stringify(R,null,2)+'\n```\n');console.log(JSON.stringify({status:R.status,views:R.views.length,assets:R.assets.length,errors:R.errors,blocked:R.blocked,requestFailed:R.requestFailed,failure:R.failure}));}

```

Runtime result:

```json
{
  "attempt": 1,
  "origins": [
    "http://127.0.0.1:8080",
    "https://licensed-downloadable-observe-swap.trycloudflare.com"
  ],
  "http": [
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/",
      "status": 200,
      "mime": "text/html",
      "sha256": "59c2f727478e7c40e16751a128c9a3d0690cfc547e7dfccb74950df2f768e5cf"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/health",
      "status": 200,
      "mime": "application/json; charset=utf-8",
      "sha256": "a29ee2b15c494311c52521766e44af56a3ad2248e7a8ab465e5206463c13d288"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/",
      "status": 200,
      "mime": "text/html",
      "sha256": "59c2f727478e7c40e16751a128c9a3d0690cfc547e7dfccb74950df2f768e5cf"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/health",
      "status": 200,
      "mime": "application/json; charset=utf-8",
      "sha256": "a29ee2b15c494311c52521766e44af56a3ad2248e7a8ab465e5206463c13d288"
    }
  ],
  "views": [
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/",
      "finalPath": "/",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/public/locations",
      "finalPath": "/public/locations",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/public/locations/859d88b2-ad29-4b4c-943b-66151317e12f",
      "finalPath": "/public/locations/859d88b2-ad29-4b4c-943b-66151317e12f",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/account",
      "finalPath": "/login",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/",
      "finalPath": "/",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/public/locations",
      "finalPath": "/public/locations",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/public/locations/859d88b2-ad29-4b4c-943b-66151317e12f",
      "finalPath": "/public/locations/859d88b2-ad29-4b4c-943b-66151317e12f",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/account",
      "finalPath": "/login",
      "h1": true,
      "main": true,
      "width": 1440,
      "scroll": 1440,
      "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif"
    }
  ],
  "assets": [
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/index.html",
      "sha256": "59c2f727478e7c40e16751a128c9a3d0690cfc547e7dfccb74950df2f768e5cf",
      "mime": "text/html"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/assets/PointMap-qvkd0SPb.css",
      "sha256": "280f62458bee97adaab9c817e977cc89e02cc34d07a3107ba4a545c17c41976d",
      "mime": "text/css"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/assets/PointMap-bfBkxwCL.js",
      "sha256": "b9c45640e04ca3d35325a3d926a6154e557a98961a31a02d5f0588ac69ec245e",
      "mime": "application/javascript"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/assets/maplibre-gl-worker-CMkqA50c.mjs",
      "sha256": "0bf06492bdb7ba3d4132b78e435621bfba60d5250967991c02b1a73affea8cd5",
      "mime": "text/javascript"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/assets/index--VywcUUg.js",
      "sha256": "2d196a76c45d5ffd50d14335319949af3625400b25b00e2a24a326b084db7271",
      "mime": "application/javascript"
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/assets/index-LP4HwHiu.css",
      "sha256": "718ed5935b454786e5ecfe2042d75d530ce1a4f290455d733955815a3624afe8",
      "mime": "text/css"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/index.html",
      "sha256": "59c2f727478e7c40e16751a128c9a3d0690cfc547e7dfccb74950df2f768e5cf",
      "mime": "text/html"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/assets/PointMap-qvkd0SPb.css",
      "sha256": "280f62458bee97adaab9c817e977cc89e02cc34d07a3107ba4a545c17c41976d",
      "mime": "text/css"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/assets/PointMap-bfBkxwCL.js",
      "sha256": "b9c45640e04ca3d35325a3d926a6154e557a98961a31a02d5f0588ac69ec245e",
      "mime": "application/javascript"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/assets/maplibre-gl-worker-CMkqA50c.mjs",
      "sha256": "0bf06492bdb7ba3d4132b78e435621bfba60d5250967991c02b1a73affea8cd5",
      "mime": "text/javascript"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/assets/index--VywcUUg.js",
      "sha256": "2d196a76c45d5ffd50d14335319949af3625400b25b00e2a24a326b084db7271",
      "mime": "application/javascript"
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/assets/index-LP4HwHiu.css",
      "sha256": "718ed5935b454786e5ecfe2042d75d530ce1a4f290455d733955815a3624afe8",
      "mime": "text/css"
    }
  ],
  "expectedGuest401": [
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "http://127.0.0.1:8080",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "path": "/api/v1/auth/sessions/current",
      "status": 401
    }
  ],
  "errors": [],
  "blocked": [],
  "requestFailed": [],
  "console": [
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "http://127.0.0.1:8080",
      "text": "Failed to load resource: the server responded with a status of 401 (Unauthorized)",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    },
    {
      "origin": "https://licensed-downloadable-observe-swap.trycloudflare.com",
      "text": "Failed to load resource: the server responded with a status of 401 ()",
      "path": "/api/v1/auth/sessions/current",
      "expected": true
    }
  ],
  "clientMutations": 0,
  "status": "PASS"
}
```

Visual review PASS: direct SSH base64 view of actual HTTPS screenshot, full page home, Anthropic header/navigation, two-line heading, search controls, three real public location cards and footer. No overlap/clipping/error overlay. Photo placeholders are actual empty photo states. Actual GET-only guest smoke PASS8views, assets12, no JS/resource/unknown requests/mutations. Expected session401 recorded separately; no cookies. Browser closed. No blanket business/native acceptance claim.
