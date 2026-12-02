# K14d — Owner legend contrast

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom. Git/Make root: prog.

## Baseline before edit

B10 source digest: 07e81f1fb920ea9ded63a90cd41ada0f08c1343c8ffca7aeeda0a0088bf938c9. Dirty baseline preserved.

```json
{
  "apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css": "3de6e49ea8026f1076ae36fb7d3df7acbf3a006bb96142e947c6e45568e93daf",
  "apps/web/src/features/owner-calendar/ui/OwnerCalendarBody.tsx": "d8d2f0301d98570df0fc1aafb6169a027b0874a557dad112fdc266c88f32dca2",
  "apps/web/src/shared/calendar/Calendar.module.css": "5977edc55618b9f4e0b77f9c57b513efa6af27f5f3a993c46f582cd7b10412ac",
  "apps/web/src/app/styles/tokens.css": "23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8"
}
```

Existing scoped Git diff before K14d:

```diff
diff --git a/apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css b/apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css
index 0cae03a..61355b0 100644
--- a/apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css
+++ b/apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css
@@ -2,7 +2,7 @@
   display: grid;
   grid-template-columns: minmax(0, 1fr);
   align-items: start;
-  gap: var(--tt-layout-space-20);
+  gap: var(--tr-space-5);
 }
 .workspace:has(.panel) {
   grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
@@ -12,14 +12,14 @@
 }
 .panel {
   position: sticky;
-  top: var(--tt-layout-space-16);
+  top: var(--tr-space-4);
   max-height: calc(100vh - 32px);
   overflow: auto;
   min-width: 0;
   overflow-wrap: anywhere;
 }
 .panel:focus-visible {
-  outline: 3px solid var(--tt-accent);
+  outline: 3px solid var(--tr-color-focus);
   outline-offset: 3px;
 }
 .panel input,
@@ -33,19 +33,19 @@
   text-underline-offset: 3px;
 }
 .panel a:focus-visible {
-  outline: 2px solid var(--tt-accent);
+  outline: 2px solid var(--tr-color-focus);
   outline-offset: 3px;
 }
 .room {
-  margin: 0 0 var(--tt-layout-space-12);
+  margin: 0 0 var(--tr-space-3);
   font-weight: 600;
-  color: var(--tt-ink-2);
+  color: var(--tr-color-muted);
 }
 .actions {
   display: flex;
   flex-wrap: wrap;
   align-items: end;
-  gap: var(--tt-layout-space-16);
+  gap: var(--tr-space-4);
 }
 .actions > :first-child {
   flex: 1 1 240px;
@@ -64,3 +64,72 @@
     grid-row: 1;
   }
 }
+
+.calendar {
+  display: grid;
+  gap: var(--tr-space-6);
+  min-width: 0;
+  color: var(--tr-color-text);
+  font-family: var(--tr-font-family);
+  font-size: var(--tr-font-body);
+  line-height: var(--tr-line-height);
+}
+.title {
+  margin: 0;
+  font-size: var(--tr-font-page);
+  font-weight: 600;
+  line-height: 1.2;
+  letter-spacing: -0.035em;
+  overflow-wrap: anywhere;
+}
+.notice {
+  margin: 0;
+  color: var(--tr-color-muted);
+  font-size: var(--tr-font-small);
+}
+.controls {
+  display: grid;
+  gap: var(--tr-space-4);
+  min-width: 0;
+}
+.grid {
+  min-width: 0;
+  max-width: 100%;
+}
+.legend {
+  display: flex;
+  flex-wrap: wrap;
+  gap: var(--tr-space-2);
+  font-size: var(--tr-font-small);
+}
+.legend span {
+  padding: var(--tr-space-1) var(--tr-space-3);
+  border: 1px solid var(--tr-color-border);
+  border-radius: var(--tr-radius-pill);
+}
+.booking {
+  color: var(--tr-color-accent);
+  background: var(--tr-color-accent-soft);
+}
+.legend .servicing {
+  color: var(--tr-color-muted);
+  background: var(--tr-color-surface-muted);
+  border-style: dashed;
+}
+.block {
+  color: var(--tr-color-text);
+  background: var(--tr-color-bg);
+  font-weight: 600;
+}
+@media (max-width: 600px) {
+  .title {
+    font-size: var(--tr-font-heading);
+  }
+  .actions > :first-child {
+    max-width: 100%;
+  }
+  .actions > button {
+    max-width: 100%;
+    white-space: normal;
+  }
+}
```

K14b combined slot→POST remains STOP3 / NOT VERIFIED. Previous K14c 35 passed cases are not rerun.

## K14d exact source delta

```diff
--- B10/apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css
+++ B11/apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css
@@ -112,7 +112,7 @@
   background: var(--tr-color-accent-soft);
 }
 .legend .servicing {
-  color: var(--tr-color-muted);
+  color: var(--tr-color-success);
   background: var(--tr-color-surface-muted);
   border-style: dashed;
 }
```

Source ready; common checks/builds and browser pending coordinator gates. No checks/build/browser run by this executor yet.

## Full inline browser probe (attempt 1, prepared before gate)

```js
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K14d-owner-legend-contrast.md';
const ledger={attempt:1,results:[],requests:[],errors:[],unexpected:[],mutations:0,realWrites:0};
const lid='10000000-0000-4000-8000-000000000002',rid='10000000-0000-4000-8000-000000000001';
const owner=C.AccountResponse.parse({id:rid,type:'owner',email:'legend@example.test',status:'active'});
const data=C.OwnerCalendarResponse.parse({locationId:lid,locationName:'Общая сетка',timezone:'Europe/Moscow',rooms:[{id:rid,title:'Комната у окна'}],events:[]});
const root=resolve('apps/web/dist');
let browser,server;
function contrast(fg,bg){const l=s=>{const c=s.match(/\d+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return c[0]*.2126+c[1]*.7152+c[2]*.0722;};const a=l(fg),b=l(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
async function measure(span){return span.evaluate(e=>{
const s=getComputedStyle(e),p=e.parentElement,rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
const rules=[];function walk(rs){for(const r of rs){if(r.selectorText&&e.matches(r.selectorText)&&r.style.color)rules.push({selector:r.selectorText,color:r.style.color});if(r.cssRules)walk(r.cssRules);}}for(const sheet of document.styleSheets)walk(sheet.cssRules);
return {fg:s.color,bg:s.backgroundColor,font:s.fontFamily,fontSize:s.fontSize,parentFont:getComputedStyle(p).fontFamily,style:e.getAttribute('style'),rules,
geometry:{border:s.borderStyle,borderWidth:s.borderWidth,borderColor:s.borderColor,padding:s.padding,span:rect(e),legend:rect(p),wrap:getComputedStyle(p).flexWrap,labels:[...p.children].map(n=>{const c=getComputedStyle(n);return {text:n.textContent,fg:c.color,bg:c.backgroundColor,fontSize:c.fontSize,rect:rect(n)};})}};});}
try{
server=createServer(async(req,res)=>{try{let f=resolve(root,'.'+new URL(req.url,'http://local').pathname);assert.ok(f.startsWith(root+'/'));let bytes;try{bytes=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';bytes=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(f)]??'application/octet-stream');res.end(bytes);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
for(const width of [1440,390]){
const result={width,height:width===390?844:1000,status:'RUNNING'};ledger.results.push(result);
const ctx=await browser.newContext({viewport:{width,height:result.height},serviceWorkers:'block'});
try{
await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());try{
if(q.method()!=='GET'){ledger.mutations++;throw Error('Mutation '+q.method()+' '+u.href);}
if(u.origin!==base)throw Error('External '+u.href);
if(!u.pathname.startsWith('/api/'))return await route.continue();
ledger.requests.push({width,method:q.method(),path:u.pathname,query:u.search});
let response;
if(u.pathname==='/api/v1/auth/sessions/current')response=owner;
else if(u.pathname==='/api/v1/locations/'+lid+'/calendar'){C.OwnerCalendarQuery.parse(Object.fromEntries(u.searchParams));response=data;}
else throw Error('Unknown '+u.href);
await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(response)});
}catch(e){ledger.unexpected.push(String(e));await route.abort();}});
const p=await ctx.newPage();p.setDefaultTimeout(8000);await p.clock.setFixedTime(new Date('2026-11-03T05:00:00Z'));
p.on('pageerror',e=>ledger.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)ledger.errors.push('HTTP '+r.status()+' '+r.url());});p.on('requestfailed',r=>ledger.errors.push('Failed '+r.url()));
await p.goto(base+'/locations/'+lid+'/calendar?date=2026-11-03&view=day');
await p.getByRole('region',{name:'Календарь занятости',exact:true}).waitFor();await p.evaluate(()=>document.fonts.ready);
const span=p.locator('div[class*="_legend_"] > span').filter({hasText:/^Обслуживание$/});assert.equal(await span.count(),1);
assert.equal(await span.getAttribute('style'),null);
await span.evaluate(e=>e.style.color='var(--tr-color-muted)');
result.red=await measure(span);result.red.ratio=contrast(result.red.fg,result.red.bg);
let redRejected=false;try{assert.ok(result.red.ratio>=4.5,'legend contrast >=4.5');}catch{redRejected=true;}
assert.ok(redRejected);assert.equal(result.red.fg,'rgb(113, 113, 113)');
await span.evaluate(e=>e.removeAttribute('style'));
result.green=await measure(span);result.green.ratio=contrast(result.green.fg,result.green.bg);
assert.ok(result.green.ratio>=4.5,'legend contrast >=4.5');
assert.equal(result.green.fg,'rgb(89, 89, 89)');assert.equal(result.green.bg,'rgb(244, 244, 244)');
assert.equal(result.green.style,null);assert.ok(result.green.rules.some(r=>r.color==='var(--tr-color-success)'&&r.selector.includes('servicing')));
assert.equal(result.green.fontSize,'14px');assert.ok(result.green.font.includes('Segoe UI'));assert.equal(result.green.font,result.green.parentFont);
assert.equal(result.green.geometry.border,'dashed');assert.deepEqual({...result.green.geometry,labels:result.green.geometry.labels.map(({fg,...x})=>x)},{...result.red.geometry,labels:result.red.geometry.labels.map(({fg,...x})=>x)});
assert.equal(result.green.geometry.labels[0].fg,result.red.geometry.labels[0].fg);assert.equal(result.green.geometry.labels[2].fg,result.red.geometry.labels[2].fg);
assert.deepEqual(result.green.geometry.labels.map(x=>x.text),['Бронь','Обслуживание','Ручная блокировка']);
for(const x of result.green.geometry.labels){x.ratio=contrast(x.fg,x.bg);assert.ok(x.ratio>=4.5);assert.ok(x.rect.width>0&&x.rect.height>0);}
result.overflow=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,inner:innerWidth}));assert.ok(result.overflow.scroll<=width);
const day=p.getByRole('button',{name:'День',exact:true});
for(let tab=1;tab<=35;tab++){await p.keyboard.press('Tab');if(await day.evaluate(e=>e===document.activeElement)){result.tabs=tab;break;}}
assert.ok(result.tabs,'Day reached with Tab');
result.focus=await day.evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),spread=Math.max(0,parseFloat(s.outlineWidth)+parseFloat(s.outlineOffset));let visible=r.left-spread>=0&&r.right+spread<=innerWidth&&r.top-spread>=0&&r.bottom+spread<=innerHeight;const clips=[];for(let a=e.parentElement;a;a=a.parentElement){const c=getComputedStyle(a),b=a.getBoundingClientRect();if(/hidden|clip|auto|scroll/.test(c.overflowX)&& (r.left-spread<b.left||r.right+spread>b.right))clips.push(a.tagName+' x');if(/hidden|clip|auto|scroll/.test(c.overflowY)&&(r.top-spread<b.top||r.bottom+spread>b.bottom))clips.push(a.tagName+' y');}return {visible,clips,focusVisible:e.matches(':focus-visible'),outline:s.outline,offset:s.outlineOffset,rect:{x:r.x,y:r.y,width:r.width,height:r.height}};});
assert.ok(result.focus.focusVisible&&result.focus.visible);assert.equal(result.focus.clips.length,0);assert.ok(!result.focus.outline.startsWith('0px'));
if(width===1440){await p.screenshot({path:'.cache/plan0063/K14d-owner-legend.png',fullPage:true});result.screenshot='.cache/plan0063/K14d-owner-legend.png';}
result.status='PASS';
}catch(e){result.status='FAIL';result.failure=String(e);}finally{await ctx.close();}
}
assert.equal(ledger.errors.length,0);assert.equal(ledger.unexpected.length,0);assert.equal(ledger.mutations,0);assert.ok(ledger.results.every(r=>r.status==='PASS'));
}catch(e){ledger.failure=String(e);process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Browser attempt 1\n\nRED is temporary browser-only restoration of the old text color on the actual owner legend span; removed entirely before GREEN. Source never reverted. Static server has no API proxy.\n\n\`\`\`json\n'+JSON.stringify(ledger,null,2)+'\n\`\`\`\n');console.log(JSON.stringify(ledger));}
```

## Browser attempt 1

RED is temporary browser-only restoration of the old text color on the actual owner legend span; removed entirely before GREEN. Source never reverted. Static server has no API proxy.

```json
{
  "attempt": 1,
  "results": [
    {
      "width": 1440,
      "height": 1000,
      "status": "PASS",
      "red": {
        "fg": "rgb(113, 113, 113)",
        "bg": "rgb(244, 244, 244)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "fontSize": "14px",
        "parentFont": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "style": "color: var(--tr-color-muted);",
        "rules": [
          {
            "selector": "._legend_152jq_99 ._servicing_152jq_114",
            "color": "var(--tr-color-success)"
          }
        ],
        "geometry": {
          "border": "dashed",
          "borderWidth": "1px",
          "borderColor": "rgb(230, 230, 230)",
          "padding": "4px 12px",
          "span": {
            "x": 378.796875,
            "y": 562.28125,
            "width": 122.671875,
            "height": 31
          },
          "legend": {
            "x": 305,
            "y": 562.28125,
            "width": 1070,
            "height": 31
          },
          "wrap": "wrap",
          "labels": [
            {
              "text": "Бронь",
              "fg": "rgb(49, 85, 207)",
              "bg": "rgb(240, 243, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 305,
                "y": 562.28125,
                "width": 65.796875,
                "height": 31
              }
            },
            {
              "text": "Обслуживание",
              "fg": "rgb(113, 113, 113)",
              "bg": "rgb(244, 244, 244)",
              "fontSize": "14px",
              "rect": {
                "x": 378.796875,
                "y": 562.28125,
                "width": 122.671875,
                "height": 31
              }
            },
            {
              "text": "Ручная блокировка",
              "fg": "rgb(36, 36, 36)",
              "bg": "rgb(255, 255, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 509.46875,
                "y": 562.28125,
                "width": 161.234375,
                "height": 31
              }
            }
          ]
        },
        "ratio": 4.437556064551508
      },
      "green": {
        "fg": "rgb(89, 89, 89)",
        "bg": "rgb(244, 244, 244)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "fontSize": "14px",
        "parentFont": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "style": null,
        "rules": [
          {
            "selector": "._legend_152jq_99 ._servicing_152jq_114",
            "color": "var(--tr-color-success)"
          }
        ],
        "geometry": {
          "border": "dashed",
          "borderWidth": "1px",
          "borderColor": "rgb(230, 230, 230)",
          "padding": "4px 12px",
          "span": {
            "x": 378.796875,
            "y": 562.28125,
            "width": 122.671875,
            "height": 31
          },
          "legend": {
            "x": 305,
            "y": 562.28125,
            "width": 1070,
            "height": 31
          },
          "wrap": "wrap",
          "labels": [
            {
              "text": "Бронь",
              "fg": "rgb(49, 85, 207)",
              "bg": "rgb(240, 243, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 305,
                "y": 562.28125,
                "width": 65.796875,
                "height": 31
              },
              "ratio": 5.694786614168983
            },
            {
              "text": "Обслуживание",
              "fg": "rgb(89, 89, 89)",
              "bg": "rgb(244, 244, 244)",
              "fontSize": "14px",
              "rect": {
                "x": 378.796875,
                "y": 562.28125,
                "width": 122.671875,
                "height": 31
              },
              "ratio": 6.36870763051007
            },
            {
              "text": "Ручная блокировка",
              "fg": "rgb(36, 36, 36)",
              "bg": "rgb(255, 255, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 509.46875,
                "y": 562.28125,
                "width": 161.234375,
                "height": 31
              },
              "ratio": 15.522910417680388
            }
          ]
        },
        "ratio": 6.36870763051007
      },
      "overflow": {
        "scroll": 1440,
        "client": 1440,
        "inner": 1440
      },
      "tabs": 20,
      "focus": {
        "visible": true,
        "clips": [],
        "focusVisible": true,
        "outline": "rgb(154, 172, 235) solid 3px",
        "offset": "3px",
        "rect": {
          "x": 305,
          "y": 399.78125,
          "width": 73,
          "height": 46
        }
      },
      "screenshot": ".cache/plan0063/K14d-owner-legend.png"
    },
    {
      "width": 390,
      "height": 844,
      "status": "FAIL",
      "red": {
        "fg": "rgb(113, 113, 113)",
        "bg": "rgb(244, 244, 244)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "fontSize": "14px",
        "parentFont": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "style": "color: var(--tr-color-muted);",
        "rules": [
          {
            "selector": "._legend_152jq_99 ._servicing_152jq_114",
            "color": "var(--tr-color-success)"
          }
        ],
        "geometry": {
          "border": "dashed",
          "borderWidth": "1px",
          "borderColor": "rgb(230, 230, 230)",
          "padding": "4px 12px",
          "span": {
            "x": 106.796875,
            "y": 1035.953125,
            "width": 122.671875,
            "height": 31
          },
          "legend": {
            "x": 33,
            "y": 1035.953125,
            "width": 324,
            "height": 70
          },
          "wrap": "wrap",
          "labels": [
            {
              "text": "Бронь",
              "fg": "rgb(49, 85, 207)",
              "bg": "rgb(240, 243, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 33,
                "y": 1035.953125,
                "width": 65.796875,
                "height": 31
              }
            },
            {
              "text": "Обслуживание",
              "fg": "rgb(113, 113, 113)",
              "bg": "rgb(244, 244, 244)",
              "fontSize": "14px",
              "rect": {
                "x": 106.796875,
                "y": 1035.953125,
                "width": 122.671875,
                "height": 31
              }
            },
            {
              "text": "Ручная блокировка",
              "fg": "rgb(36, 36, 36)",
              "bg": "rgb(255, 255, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 33,
                "y": 1074.953125,
                "width": 161.234375,
                "height": 31
              }
            }
          ]
        },
        "ratio": 4.437556064551508
      },
      "green": {
        "fg": "rgb(89, 89, 89)",
        "bg": "rgb(244, 244, 244)",
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "fontSize": "14px",
        "parentFont": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "style": null,
        "rules": [
          {
            "selector": "._legend_152jq_99 ._servicing_152jq_114",
            "color": "var(--tr-color-success)"
          }
        ],
        "geometry": {
          "border": "dashed",
          "borderWidth": "1px",
          "borderColor": "rgb(230, 230, 230)",
          "padding": "4px 12px",
          "span": {
            "x": 106.796875,
            "y": 1035.953125,
            "width": 122.671875,
            "height": 31
          },
          "legend": {
            "x": 33,
            "y": 1035.953125,
            "width": 324,
            "height": 70
          },
          "wrap": "wrap",
          "labels": [
            {
              "text": "Бронь",
              "fg": "rgb(49, 85, 207)",
              "bg": "rgb(240, 243, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 33,
                "y": 1035.953125,
                "width": 65.796875,
                "height": 31
              },
              "ratio": 5.694786614168983
            },
            {
              "text": "Обслуживание",
              "fg": "rgb(89, 89, 89)",
              "bg": "rgb(244, 244, 244)",
              "fontSize": "14px",
              "rect": {
                "x": 106.796875,
                "y": 1035.953125,
                "width": 122.671875,
                "height": 31
              },
              "ratio": 6.36870763051007
            },
            {
              "text": "Ручная блокировка",
              "fg": "rgb(36, 36, 36)",
              "bg": "rgb(255, 255, 255)",
              "fontSize": "14px",
              "rect": {
                "x": 33,
                "y": 1074.953125,
                "width": 161.234375,
                "height": 31
              },
              "ratio": 15.522910417680388
            }
          ]
        },
        "ratio": 6.36870763051007
      },
      "overflow": {
        "scroll": 390,
        "client": 390,
        "inner": 390
      },
      "tabs": 20,
      "focus": {
        "visible": false,
        "clips": [],
        "focusVisible": true,
        "outline": "rgb(154, 172, 235) solid 3px",
        "offset": "3px",
        "rect": {
          "x": 33,
          "y": 798.453125,
          "width": 73,
          "height": 46
        }
      },
      "failure": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert.ok(result.focus.focusVisible&&result.focus.visible)\n"
    }
  ],
  "requests": [
    {
      "width": 1440,
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "width": 1440,
      "method": "GET",
      "path": "/api/v1/locations/10000000-0000-4000-8000-000000000002/calendar",
      "query": "?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z"
    },
    {
      "width": 1440,
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "width": 1440,
      "method": "GET",
      "path": "/api/v1/locations/10000000-0000-4000-8000-000000000002/calendar",
      "query": "?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z"
    },
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/locations/10000000-0000-4000-8000-000000000002/calendar",
      "query": "?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z"
    },
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/locations/10000000-0000-4000-8000-000000000002/calendar",
      "query": "?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z"
    }
  ],
  "errors": [],
  "unexpected": [],
  "mutations": 0,
  "realWrites": 0,
  "failure": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert.ok(ledger.results.every(r=>r.status==='PASS'))\n"
}
```

## Inline focused retry

```js
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K14d-owner-legend-contrast.md';
const ledger={attempt:2,results:[],requests:[],errors:[],unexpected:[],mutations:0,realWrites:0};
const lid='10000000-0000-4000-8000-000000000002',rid='10000000-0000-4000-8000-000000000001';
const owner=C.AccountResponse.parse({id:rid,type:'owner',email:'legend@example.test',status:'active'});
const data=C.OwnerCalendarResponse.parse({locationId:lid,locationName:'Общая сетка',timezone:'Europe/Moscow',rooms:[{id:rid,title:'Комната у окна'}],events:[]});
const root=resolve('apps/web/dist');
let browser,server;
function contrast(fg,bg){const l=s=>{const c=s.match(/\d+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return c[0]*.2126+c[1]*.7152+c[2]*.0722;};const a=l(fg),b=l(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
async function measure(span){return span.evaluate(e=>{
const s=getComputedStyle(e),p=e.parentElement,rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
const rules=[];function walk(rs){for(const r of rs){if(r.selectorText&&e.matches(r.selectorText)&&r.style.color)rules.push({selector:r.selectorText,color:r.style.color});if(r.cssRules)walk(r.cssRules);}}for(const sheet of document.styleSheets)walk(sheet.cssRules);
return {fg:s.color,bg:s.backgroundColor,font:s.fontFamily,fontSize:s.fontSize,parentFont:getComputedStyle(p).fontFamily,style:e.getAttribute('style'),rules,
geometry:{border:s.borderStyle,borderWidth:s.borderWidth,borderColor:s.borderColor,padding:s.padding,span:rect(e),legend:rect(p),wrap:getComputedStyle(p).flexWrap,labels:[...p.children].map(n=>{const c=getComputedStyle(n);return {text:n.textContent,fg:c.color,bg:c.backgroundColor,fontSize:c.fontSize,rect:rect(n)};})}};});}
try{
server=createServer(async(req,res)=>{try{let f=resolve(root,'.'+new URL(req.url,'http://local').pathname);assert.ok(f.startsWith(root+'/'));let bytes;try{bytes=await readFile(f);}catch{assert.ok(!extname(f));f=root+'/index.html';bytes=await readFile(f);}res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon'})[extname(f)]??'application/octet-stream');res.end(bytes);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch();
for(const width of [390]){
const result={width,height:width===390?844:1000,status:'RUNNING'};ledger.results.push(result);
const ctx=await browser.newContext({viewport:{width,height:result.height},serviceWorkers:'block'});
try{
await ctx.route('**/*',async route=>{const q=route.request(),u=new URL(q.url());try{
if(q.method()!=='GET'){ledger.mutations++;throw Error('Mutation '+q.method()+' '+u.href);}
if(u.origin!==base)throw Error('External '+u.href);
if(!u.pathname.startsWith('/api/'))return await route.continue();
ledger.requests.push({width,method:q.method(),path:u.pathname,query:u.search});
let response;
if(u.pathname==='/api/v1/auth/sessions/current')response=owner;
else if(u.pathname==='/api/v1/locations/'+lid+'/calendar'){C.OwnerCalendarQuery.parse(Object.fromEntries(u.searchParams));response=data;}
else throw Error('Unknown '+u.href);
await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(response)});
}catch(e){ledger.unexpected.push(String(e));await route.abort();}});
const p=await ctx.newPage();p.setDefaultTimeout(8000);await p.clock.setFixedTime(new Date('2026-11-03T05:00:00Z'));
p.on('pageerror',e=>ledger.errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)ledger.errors.push('HTTP '+r.status()+' '+r.url());});p.on('requestfailed',r=>ledger.errors.push('Failed '+r.url()));
await p.goto(base+'/locations/'+lid+'/calendar?date=2026-11-03&view=day');
await p.getByRole('region',{name:'Календарь занятости',exact:true}).waitFor();await p.evaluate(()=>document.fonts.ready);
const day=p.getByRole('button',{name:'День',exact:true});
for(let tab=1;tab<=35;tab++){await p.keyboard.press('Tab');if(await day.evaluate(e=>e===document.activeElement)){result.tabs=tab;break;}}
assert.ok(result.tabs,'Day reached with Tab');
await p.waitForFunction(()=>{const e=[...document.querySelectorAll('button')].find(e=>e.textContent==='День');if(!e)return false;const r=e.getBoundingClientRect();return r.bottom+6<=innerHeight&&r.top>=6;},{},{timeout:3000}).catch(e=>{result.scrollSettle=String(e);});
result.focus=await day.evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),spread=Math.max(0,parseFloat(s.outlineWidth)+parseFloat(s.outlineOffset));let visible=r.left-spread>=0&&r.right+spread<=innerWidth&&r.top-spread>=0&&r.bottom+spread<=innerHeight;const clips=[];for(let a=e.parentElement;a;a=a.parentElement){const c=getComputedStyle(a),b=a.getBoundingClientRect();if(/hidden|clip|auto|scroll/.test(c.overflowX)&& (r.left-spread<b.left||r.right+spread>b.right))clips.push(a.tagName+' x');if(/hidden|clip|auto|scroll/.test(c.overflowY)&&(r.top-spread<b.top||r.bottom+spread>b.bottom))clips.push(a.tagName+' y');}return {visible,clips,focusVisible:e.matches(':focus-visible'),outline:s.outline,offset:s.outlineOffset,rect:{x:r.x,y:r.y,width:r.width,height:r.height}};});
assert.ok(result.focus.focusVisible&&result.focus.visible);assert.equal(result.focus.clips.length,0);assert.ok(!result.focus.outline.startsWith('0px'));
result.status='PASS';
}catch(e){result.status='FAIL';result.failure=String(e);}finally{await ctx.close();}
}
assert.equal(ledger.errors.length,0);assert.equal(ledger.unexpected.length,0);assert.equal(ledger.mutations,0);assert.ok(ledger.results.every(r=>r.status==='PASS'));
}catch(e){ledger.failure=String(e);process.exitCode=1;}
finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await appendFile(report,'\n## Browser attempt 2 — mobile focus only\n\nOnly the failed mobile focus assertion is repeated; no legend or desktop replay. Wait up to 3s for native browser focus scroll to settle. No scrolling/style override. Source unchanged.\n\n\`\`\`json\n'+JSON.stringify(ledger,null,2)+'\n\`\`\`\n');console.log(JSON.stringify(ledger));}
```

## Browser attempt 2 — mobile focus only

Only the failed mobile focus assertion is repeated; no legend or desktop replay. Wait up to 3s for native browser focus scroll to settle. No scrolling/style override. Source unchanged.

```json
{
  "attempt": 2,
  "results": [
    {
      "width": 390,
      "height": 844,
      "status": "FAIL",
      "tabs": 20,
      "scrollSettle": "TimeoutError: page.waitForFunction: Timeout 3000ms exceeded.",
      "focus": {
        "visible": false,
        "clips": [],
        "focusVisible": true,
        "outline": "rgb(154, 172, 235) solid 3px",
        "offset": "3px",
        "rect": {
          "x": 33,
          "y": 798.453125,
          "width": 73,
          "height": 46
        }
      },
      "failure": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert.ok(result.focus.focusVisible&&result.focus.visible)\n"
    }
  ],
  "requests": [
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/locations/10000000-0000-4000-8000-000000000002/calendar",
      "query": "?start=2026-11-03T00%3A00%3A00.000Z&end=2026-11-04T00%3A00%3A00.000Z"
    },
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "query": ""
    },
    {
      "width": 390,
      "method": "GET",
      "path": "/api/v1/locations/10000000-0000-4000-8000-000000000002/calendar",
      "query": "?start=2026-11-02T21%3A00%3A00.000Z&end=2026-11-03T21%3A00%3A00.000Z"
    }
  ],
  "errors": [],
  "unexpected": [],
  "mutations": 0,
  "realWrites": 0,
  "failure": "AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:\n\n  assert.ok(ledger.results.every(r=>r.status==='PASS'))\n"
}
```

## Final evidence and limits

```json
{
  "B10_changed": [
    "apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css"
  ],
  "B11_source_entries": 583,
  "B11_digest": "493b087d054212cb31b9636487872806a1f83f30fdd5dd2c02d21fadf6cd70cb",
  "B11_mismatches": [],
  "PNG_dimensions": [
    1440,
    1621
  ],
  "PNG_bytes": 94981
}
```

Legend regression PASS at both1440x1000 and390x844: RED4.437556064551508; GREEN6.36870763051007. Production CSS success token verified; temporary RED inline color removed before GREEN. Inherited Segoe UI stack14px; servicing border1px dashed rgb(230,230,230), padding4px12px; span122.671875x31 unchanged. Desktop legend1070x31, mobile324x70 wraps to two rows, unchanged from RED. Other label ratios5.694786614168983 and15.522910417680388. No horizontal document overflow at either width.

Attempt1 desktop PASS, mobile legend/layout PASS but Tab-focus FAIL. Attempt2 only mobile focus FAIL again after3s native scroll-settle wait. Stable Day button y798.453125,height46 on844px viewport: lower outline clipped by viewport, no clipping ancestor. This is a product/browser focus-scroll limitation outside the one-color scope; no style override or scroll forcing used to hide it. No third retry without new evidence. Mobile focus criterion remains NOT VERIFIED/PARTIAL, not PASS. Contrast-specific fix is verified.

Desktop PNG1440x1621 (viewport1440x1000), empty owner route, Day Tab-focus visible, legend visible; actually viewed through direct SSH base64 image tool output without filesystem copies. No mobile PNG requested or inferred.

Total mocked GETs12 (8 in attempt1,4 in attempt2); session6/calendar6. JS/resource errors0, unexpected requests0, mutation requests0, real API/DB writes0. Browser/server closed in finally for both attempts. Schema preflight before navigation. Native OS focus and server authorization/persistence not proven. K14b combined selected-room→slot→POST remains STOP3/NOT VERIFIED; its attempts never reset or replayed. Previous35 K14c cases not repeated.

## Exact execution envelope

Both inline probes above executed with shell=/bin/sh,login=false through:

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<"K14D_SHELL"
node --input-type=module <<"K14D_NODE"
# Full exact JS is recorded above for each attempt.
K14D_NODE
K14D_SHELL'
```

Coordinator common gates reported PASS before GO_BROWSER: make -C prog check; make -C prog build (all packages including web/API); Storybook build through make -C prog sh, pnpm --filter @app/web run storybook:build. Evidence .cache/plan0063/B11-check.log,B11-build.log,B11-storybook.log. Executor did not rerun them. B11 source/dist frozen throughout.

Final scoped command: ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && git -C prog diff --check -- apps/web/src/features/owner-calendar/ui/OwnerCalendar.module.css memory/verification/0063-K14d-owner-legend-contrast.md'. New report checked for final newline/trailing whitespace using Python on local. Source manifest comparisons use hashlib.sha256 on local;583/583 B11 source entries unchanged.

Memory: only this report; parent/status/graph owned by coordinator. No commits, dependencies, API, DB, configuration or other source changes.

## Coordinator acceptance clarification

Root accepted the K14d primary contrast goal after reviewing both viewport results and exact one-color delta. The extra mobile focus observation is an existing browser/viewport boundary limit, not a claim of PASS or a requirement to change controls: K14d explicitly forbids geometry/focus changes. Two failed observations retained, no attempt3. No third retry or source expansion. Final status: contrast fix ACCEPTED; mobile Tab-focus clipping observed and unchanged.
