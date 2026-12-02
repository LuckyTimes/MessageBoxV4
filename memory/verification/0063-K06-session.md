# K06-session — error remount loop

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. All operations SSH local, Make/Docker; no backend writes.

Scope: hook, one regression, this report. K06a completed and coordinator released sources. Existing baseline/current runtime loop evidence: 0063-K06a-shell.md.

## Preserved source baseline

```json
{
  "apps/web/src/app/AppLayout.tsx": "d4e69945df157f1258f2d4016deb2d4d0ed5e126e1fba7542ccfb471ee421bbc",
  "apps/web/src/app/AppLayout.module.css": "91281f9a45edd6f1e93a8e73570245d90391af298f20c6aa80a863852679e7bd",
  "apps/web/src/app/AuthRoute.tsx": "eb790f6a0f933cd4727aa98a4b1988d81ab6234cfb56ce356a328b0cf1500260",
  "apps/web/src/app/query-client.ts": "8d2b37fccaadea318faad6c4b89bb68eb16569bb4b6396ba7e8c065261758c96",
  "apps/web/src/app/router.tsx": "efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409",
  "apps/web/src/features/auth/api/auth.ts": "fe2eae6a6604acf8ee435d1e824399350e985b84f826bfe62a469f7f71701393",
  "apps/web/src/shared/api/http-client.ts": "ce7cdae5926388d314f8496f97bff2bbf0561ffd10152e2ed94083525bd8c159"
}
```

## Original hook

```ts
import type { AccountResponse } from '@app/contracts';
import { useQuery, type QueryClient, type UseQueryResult } from '@tanstack/react-query';
import { http } from '#shared/api';
import { currentAccount } from '../api/auth';

export const sessionKey = ['auth', 'session'] as const;
const exitKey = ['auth', 'exit'] as const;
type SessionExit = 'signed-out' | 'password-changed' | 'unauthorized';
export function useLoginRedirect(): string {
  const exit = useQuery<SessionExit>({
    queryKey: exitKey,
    queryFn: () => 'signed-out',
    enabled: false,
  }).data;
  if (exit === 'password-changed') return '/login?changed=1';
  if (exit === 'unauthorized') return '/login?expired=1';
  return '/login';
}
export async function clearSession(
  client: QueryClient,
  exit: SessionExit = 'signed-out',
): Promise<void> {
  http.invalidateSession();
  await client.cancelQueries();
  // Keep the observed session query attached; removing it can strand route guards.
  client.removeQueries({
    predicate: (query) =>
      query.queryKey.length !== 2 ||
      query.queryKey[0] !== 'auth' ||
      (query.queryKey[1] !== 'session' && query.queryKey[1] !== 'exit'),
  });
  client.getMutationCache().clear();
  client.setQueryData(exitKey, exit);
  client.setQueryData(sessionKey, null);
}
export function useSession(
  refreshInterval: number | false = false,
): UseQueryResult<AccountResponse | null> {
  return useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => currentAccount(signal),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: refreshInterval,
  });
}
```

Installed Query 5.105.0 types.ts retryOnMount default true and queryObserver shouldLoadOnMount error/no-data branch independently read. Only retryOnMount:false is authorized; explicit refetch/focus/interval/401/roles untouched.

## Regression RED (before hook change)
Command: make -C prog test F=apps/web/src/features/auth/model/use-session.spec.ts

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm exec vitest run apps/web/src/features/auth/model/use-session.spec.ts

 RUN  v5.0.5 /workspace

 ❯  @app/web  src/features/auth/model/use-session.spec.ts (1 test | 1 failed) 8056ms
   × keeps a failed session stable and restores private access after an explicit retry 8055ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL   @app/web  src/features/auth/model/use-session.spec.ts > keeps a failed session stable and restores private access after an explicit retry
TimeoutError: locator.waitFor: Timeout 5000ms exceeded.
Call log:
  - waiting for getByText('Не удалось проверить сессию', { exact: true }) to be visible

 ❯ src/features/auth/model/use-session.spec.ts:55:74
     53|     await page.route('**/api/**', (route) => respond(route, fixture));
     54|     await page.goto('http://localhost:' + String(address.port) + '/acc…
     55|     await page.getByText('Не удалось проверить сессию', { exact: true …
       |                                                                          ^
     56|     expect(await page.getByRole('heading', { name: 'Мой аккаунт', exac…
     57|     const failedRequests = fixture.requests.length;

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  07:20:28
   Duration  8.90s (tests 92%, import 7%, transform 1%)


make: *** [Makefile:63: test] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 2
```

## Regression GREEN (after one-line fix)
Command: make -C prog test F=apps/web/src/features/auth/model/use-session.spec.ts

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm exec vitest run apps/web/src/features/auth/model/use-session.spec.ts

 RUN  v5.0.5 /workspace

 ❯  @app/web  src/features/auth/model/use-session.spec.ts (1 test | 1 failed) 6546ms
   × keeps a failed session stable and restores private access after an explicit retry 6544ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL   @app/web  src/features/auth/model/use-session.spec.ts > keeps a failed session stable and restores private access after an explicit retry
TimeoutError: locator.waitFor: Timeout 5000ms exceeded.
Call log:
  - waiting for getByText('Не удалось проверить сессию', { exact: true }) to be visible

 ❯ src/features/auth/model/use-session.spec.ts:55:74
     53|     await page.route('**/api/**', (route) => respond(route, fixture));
     54|     await page.goto('http://localhost:' + String(address.port) + '/acc…
     55|     await page.getByText('Не удалось проверить сессию', { exact: true …
       |                                                                          ^
     56|     expect(await page.getByRole('heading', { name: 'Мой аккаунт', exac…
     57|     const failedRequests = fixture.requests.length;

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  07:20:52
   Duration  7.33s (tests 92%, import 8%)


make: *** [Makefile:63: test] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 2
```

## First GREEN timeout diagnostic

```json
{
  "count": 1,
  "body": "",
  "errors": [
    "Failed to load resource: the server responded with a status of 503 (Service Unavailable)"
  ]
}
```

## Harness correction
First RED/GREEN were invalid: broad **/api/** intercepted Vite source modules /src/.../api/*.ts and aborted them, leaving empty body. Corrected to established **/api/v1/**. Diagnostic inline import initially used root vite unavailable; corrected via createRequire(app package). No product assertion was weakened. Removed only my own one-line hook fix to establish valid RED; all prior source untouched.

## Valid regression RED
Command: make -C prog test F=apps/web/src/features/auth/model/use-session.spec.ts

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm exec vitest run apps/web/src/features/auth/model/use-session.spec.ts

 RUN  v5.0.5 /workspace

 ❯  @app/web  src/features/auth/model/use-session.spec.ts (1 test | 1 failed) 8925ms
   × keeps a failed session stable and restores private access after an explicit retry 8924ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯

 FAIL   @app/web  src/features/auth/model/use-session.spec.ts > keeps a failed session stable and restores private access after an explicit retry
TimeoutError: locator.waitFor: Timeout 5000ms exceeded.
Call log:
  - waiting for getByText('Не удалось проверить сессию', { exact: true }) to be visible

 ❯ src/features/auth/model/use-session.spec.ts:55:74
     53|     await page.route('**/api/v1/**', (route) => respond(route, fixture…
     54|     await page.goto('http://localhost:' + String(address.port) + '/acc…
     55|     await page.getByText('Не удалось проверить сессию', { exact: true …
       |                                                                          ^
     56|     expect(await page.getByRole('heading', { name: 'Мой аккаунт', exac…
     57|     const failedRequests = fixture.requests.length;

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯


 Test Files  1 failed (1)
      Tests  1 failed (1)
   Start at  07:23:13
   Duration  9.71s (tests 94%, import 6%)


make: *** [Makefile:63: test] Error 1
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 2
```

## Valid RED runtime diagnostic

```json
{
  "count": 100,
  "body": "Перейти к содержимому\ntr\nTakeRoom\nПространства\nСпециалисты\nВойти\nПроверяем сессию…\nTakeRoom\n\nПространство для вашей практики\n\nПлощадки\nМастера\nЛичный кабинет",
  "errors": []
}
```

## Valid regression GREEN
Command: make -C prog test F=apps/web/src/features/auth/model/use-session.spec.ts

```text
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm exec vitest run apps/web/src/features/auth/model/use-session.spec.ts

 RUN  v5.0.5 /workspace

 ✓  @app/web  src/features/auth/model/use-session.spec.ts (1 test) 5231ms
   ✓ keeps a failed session stable and restores private access after an explicit retry 5229ms

 Test Files  1 passed (1)
      Tests  1 passed (1)
   Start at  07:24:07
   Duration  6.07s (tests 89%, import 11%)

make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

Exit code: 0
```

## Inline browser acceptance script
Command: make -C prog sh / node --input-type=module (SSH local)

```js
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {chromium} from 'playwright';
const require=createRequire(process.cwd()+'/apps/web/package.json');
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-session.md';
const results=[],errors=[],unexpected=[];
const xvfb=spawn('Xvfb',['-displayfd','3','-screen','0','1280x900x24','-nolisten','tcp'],{stdio:['ignore','ignore','pipe','pipe']});
const display=await new Promise((resolve,reject)=>{xvfb.stdio[3].once('data',b=>resolve(b.toString().trim()));xvfb.once('error',reject);xvfb.once('exit',code=>{if(code)reject(Error('Xvfb exited '+code))});});
const server=await createServer({root:process.cwd()+'/apps/web',configFile:process.cwd()+'/apps/web/vite.config.ts',cacheDir:process.cwd()+'/.cache/session-mount-regression',logLevel:'silent',server:{host:'127.0.0.1',port:0,strictPort:false}});
const browser=await chromium.launch({headless:false,env:{...process.env,DISPLAY:':'+display}});
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'session-acceptance@example.test'};
function assert(value,message){if(!value)throw Error(message);}
async function start(status,path='/account',type='owner'){
 const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(7000);
 const fixture={status,requests:[],type};
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),url=new URL(req.url());let code=fixture.status,body;
  if(url.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   fixture.requests.push({status:code,at:Date.now()});
   body=code===200?{...account,type:fixture.type}:{error:{code:'SESSION_'+code,message:'Session fixture'}};
  }else if(url.pathname==='/api/v1/public/holdings/01900000-0000-4000-8000-000000000002'&&req.method()==='GET'){
   code=404;body={error:{code:'NOT_FOUND',message:'Hidden fixture'}};
  }else{unexpected.push(req.method()+' '+url.pathname);await route.abort();return;}
  await route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://localhost:'+server.httpServer.address().port+path);
 return{context,page,fixture};
}
async function stable(page,fixture,label){const before=fixture.requests.length;await page.waitForTimeout(500);assert(fixture.requests.length===before,label+' request storm');return before;}
async function errorState(page){await page.getByText('Не удалось проверить сессию',{exact:true}).waitFor();assert(await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).count()===0,'private content leaked');}
try{
 await server.listen();
 {
  const{context,page,fixture}=await start(403);await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert(await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).count()===0,'403 private leak');const count=await stable(page,fixture,'403');results.push({case:'cold403 stable denied',count});await context.close();
 }
 {
  const{context,page,fixture}=await start(503);await errorState(page);const initial=await stable(page,fixture,'503 initial');
  await page.getByRole('button',{name:'Повторить',exact:true}).click();await errorState(page);const failedRetry=await stable(page,fixture,'503 failed retry');assert(failedRetry>initial,'explicit retry missing');
  fixture.status=200;await page.getByRole('button',{name:'Повторить',exact:true}).click();await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();await page.getByText(account.email,{exact:true}).waitFor();await page.waitForTimeout(200);const recovered=await stable(page,fixture,'recovery');results.push({case:'503 retry failure and200 recovery',initial,failedRetry,recovered});await context.close();
 }
 {
  const room='01900000-0000-4000-8000-000000000002';const path='/rooms/'+room+'/book?date=2026-11-05&view=day&unsafe=drop';
  const{context,page,fixture}=await start(401,path);await page.waitForURL(url=>url.pathname==='/login');const url=new URL(page.url());assert(url.searchParams.get('returnTo')==='/rooms/'+room+'/book?date=2026-11-05&view=day','safe returnTo changed');const count=await stable(page,fixture,'401 redirect');results.push({case:'401 allowed returnTo with unknown query removed',count,returnTo:url.searchParams.get('returnTo')});await context.close();
 }
 {
  const{context,page,fixture}=await start(200,'/admin/accounts');await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();const count=await stable(page,fixture,'role mismatch');results.push({case:'owner cannot access admin',count});await context.close();
 }
 {
  const{context,page,fixture}=await start(503);await errorState(page);await stable(page,fixture,'focus initial');const before=fixture.requests.length;
  const other=await context.newPage();await other.goto('about:blank');await other.bringToFront();
  await page.waitForFunction(()=>document.visibilityState==='hidden');
  fixture.status=200;await page.bringToFront();await page.waitForFunction(()=>document.visibilityState==='visible');
  await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();await page.waitForTimeout(200);const after=await stable(page,fixture,'focus recovery');assert(after>before,'no focus refetch');results.push({case:'real headed tab hidden→visible focus recovery',before,after});await context.close();
 }
 {
  const{context,page,fixture}=await start(503,'/public/holdings/01900000-0000-4000-8000-000000000002');await page.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();await page.bringToFront();await stable(page,fixture,'interval initial');const before=fixture.requests.length,at=Date.now();fixture.status=200;await page.waitForTimeout(31000);const count=await stable(page,fixture,'interval recovery');assert(count>before,'30s interval did not refetch');const first=fixture.requests[before];assert(first.status===200&&first.at-at>25000,'request was not scheduled interval');results.push({case:'existing public holding 30000ms session interval',before,count,delayMs:first.at-at});await context.close();
 }
 assert(errors.length===0,'JS errors: '+errors.join(';'));assert(unexpected.length===0,'Unexpected API: '+unexpected.join(';'));
 results.push({case:'no JS errors or unexpected API',errors,unexpected});
 console.log(JSON.stringify({status:'PASS',results},null,2));
}catch(error){results.push({status:'FAIL',message:error.message});console.log(JSON.stringify({status:'FAIL',results,errors,unexpected},null,2));process.exitCode=1;}
finally{fs.appendFileSync(report,'\n## Inline browser acceptance result\n\n```json\n'+JSON.stringify({results,errors,unexpected},null,2)+'\n```\n');await browser.close();await server.close();xvfb.kill();await new Promise(resolve=>xvfb.once('exit',resolve));}

```

## Inline browser acceptance result

```json
{
  "results": [
    {
      "case": "cold403 stable denied",
      "count": 2
    },
    {
      "case": "503 retry failure and200 recovery",
      "initial": 2,
      "failedRetry": 3,
      "recovered": 5
    },
    {
      "status": "FAIL",
      "message": "401 redirect request storm"
    }
  ],
  "errors": [],
  "unexpected": []
}
```

## Acceptance continuation
403/503 scenarios passed; 401 initial count sampled before LoginPage finished mounting (LoginPage observes session and may issue ordinary stale-data refetch). Wait for actual login UI and settled request before unchanged stable-count assertion. Resume only401 and remaining cases, no source edits.

```js
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {chromium} from 'playwright';
const require=createRequire(process.cwd()+'/apps/web/package.json');
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-session.md';
const results=[],errors=[],unexpected=[];
const xvfb=spawn('Xvfb',['-displayfd','3','-screen','0','1280x900x24','-nolisten','tcp'],{stdio:['ignore','ignore','pipe','pipe']});
const display=await new Promise((resolve,reject)=>{xvfb.stdio[3].once('data',b=>resolve(b.toString().trim()));xvfb.once('error',reject);xvfb.once('exit',code=>{if(code)reject(Error('Xvfb exited '+code))});});
const server=await createServer({root:process.cwd()+'/apps/web',configFile:process.cwd()+'/apps/web/vite.config.ts',cacheDir:process.cwd()+'/.cache/session-mount-regression',logLevel:'silent',server:{host:'127.0.0.1',port:0,strictPort:false}});
const browser=await chromium.launch({headless:false,env:{...process.env,DISPLAY:':'+display}});
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'session-acceptance@example.test'};
function assert(value,message){if(!value)throw Error(message);}
async function start(status,path='/account',type='owner'){
 const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(7000);
 const fixture={status,requests:[],type};
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),url=new URL(req.url());let code=fixture.status,body;
  if(url.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   fixture.requests.push({status:code,at:Date.now()});
   body=code===200?{...account,type:fixture.type}:{error:{code:'SESSION_'+code,message:'Session fixture'}};
  }else if(url.pathname==='/api/v1/public/holdings/01900000-0000-4000-8000-000000000002'&&req.method()==='GET'){
   code=404;body={error:{code:'NOT_FOUND',message:'Hidden fixture'}};
  }else{unexpected.push(req.method()+' '+url.pathname);await route.abort();return;}
  await route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://localhost:'+server.httpServer.address().port+path);
 return{context,page,fixture};
}
async function stable(page,fixture,label){const before=fixture.requests.length;await page.waitForTimeout(500);assert(fixture.requests.length===before,label+' request storm');return before;}
async function errorState(page){await page.getByText('Не удалось проверить сессию',{exact:true}).waitFor();assert(await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).count()===0,'private content leaked');}
try{
 await server.listen();
 {
  const room='01900000-0000-4000-8000-000000000002';const path='/rooms/'+room+'/book?date=2026-11-05&view=day&unsafe=drop';
  const{context,page,fixture}=await start(401,path);await page.waitForURL(url=>url.pathname==='/login');const url=new URL(page.url());assert(url.searchParams.get('returnTo')==='/rooms/'+room+'/book?date=2026-11-05&view=day','safe returnTo changed');await page.getByRole('heading',{name:'Вход в TakeRoom',exact:true}).waitFor();await page.getByLabel('Email',{exact:true}).waitFor();await page.waitForTimeout(200);const count=await stable(page,fixture,'401 redirect');results.push({case:'401 allowed returnTo with unknown query removed',count,returnTo:url.searchParams.get('returnTo')});await context.close();
 }
 {
  const{context,page,fixture}=await start(200,'/admin/accounts');await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();const count=await stable(page,fixture,'role mismatch');results.push({case:'owner cannot access admin',count});await context.close();
 }
 {
  const{context,page,fixture}=await start(503);await errorState(page);await stable(page,fixture,'focus initial');const before=fixture.requests.length;
  const other=await context.newPage();await other.goto('about:blank');await other.bringToFront();
  await page.waitForFunction(()=>document.visibilityState==='hidden');
  fixture.status=200;await page.bringToFront();await page.waitForFunction(()=>document.visibilityState==='visible');
  await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();await page.waitForTimeout(200);const after=await stable(page,fixture,'focus recovery');assert(after>before,'no focus refetch');results.push({case:'real headed tab hidden→visible focus recovery',before,after});await context.close();
 }
 {
  const{context,page,fixture}=await start(503,'/public/holdings/01900000-0000-4000-8000-000000000002');await page.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();await page.bringToFront();await stable(page,fixture,'interval initial');const before=fixture.requests.length,at=Date.now();fixture.status=200;await page.waitForTimeout(31000);const count=await stable(page,fixture,'interval recovery');assert(count>before,'30s interval did not refetch');const first=fixture.requests[before];assert(first.status===200&&first.at-at>25000,'request was not scheduled interval');results.push({case:'existing public holding 30000ms session interval',before,count,delayMs:first.at-at});await context.close();
 }
 assert(errors.length===0,'JS errors: '+errors.join(';'));assert(unexpected.length===0,'Unexpected API: '+unexpected.join(';'));
 results.push({case:'no JS errors or unexpected API',errors,unexpected});
 console.log(JSON.stringify({status:'PASS',results},null,2));
}catch(error){results.push({status:'FAIL',message:error.message});console.log(JSON.stringify({status:'FAIL',results,errors,unexpected},null,2));process.exitCode=1;}
finally{fs.appendFileSync(report,'\n## Inline browser acceptance result\n\n```json\n'+JSON.stringify({results,errors,unexpected},null,2)+'\n```\n');await browser.close();await server.close();xvfb.kill();await new Promise(resolve=>xvfb.once('exit',resolve));}

```

## Inline browser acceptance result

```json
{
  "results": [
    {
      "case": "401 allowed returnTo with unknown query removed",
      "count": 3,
      "returnTo": "/rooms/01900000-0000-4000-8000-000000000002/book?date=2026-11-05&view=day"
    },
    {
      "case": "owner cannot access admin",
      "count": 3
    },
    {
      "status": "FAIL",
      "message": "page.waitForFunction: Timeout 7000ms exceeded."
    }
  ],
  "errors": [],
  "unexpected": []
}
```

## Inline browser acceptance result

```json
{
  "results": [
    {
      "status": "FAIL",
      "message": "page.waitForFunction: Timeout 7000ms exceeded."
    }
  ],
  "errors": [],
  "unexpected": []
}
```
make: Entering directory '/home/vladimir/Documents/TakeRoom/prog'
docker compose run --rm tools pnpm run check
$ pnpm run typecheck && pnpm run lint
$ pnpm -r --if-present run typecheck
Scope: 3 of 4 workspace projects
packages/contracts typecheck$ tsc -b
packages/contracts typecheck: Done
apps/api typecheck$ tsc --noEmit -p tsconfig.json
apps/web typecheck$ tsc --noEmit -p tsconfig.json
apps/api typecheck: Done
apps/web typecheck: Done
$ eslint . --cache --cache-location .cache/eslint/
make: Leaving directory '/home/vladimir/Documents/TakeRoom/prog'

## Inline browser acceptance result

```json
{
  "results": [
    {
      "case": "existing public holding 30000ms session interval",
      "before": 2,
      "count": 4,
      "delayMs": 29420
    },
    {
      "case": "no JS errors or unexpected API",
      "errors": [],
      "unexpected": []
    }
  ],
  "errors": [],
  "unexpected": []
}
```

## Final focused harnesses

The native-focus follow-up disabled Playwright 1.64.1 `Emulation.setFocusEmulationEnabled` on both tabs. Xvfb still did not expose hidden visibility; native focus recovery is NOT verified. No synthetic focus/refetch substitute was used. Two native visibility waits timed out; no source changes were made for these harness limitations.

Exact stdin for `make -C prog sh` (node --input-type=module):

```js
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {chromium} from 'playwright';
const require=createRequire(process.cwd()+'/apps/web/package.json');
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-session.md';
const results=[],errors=[],unexpected=[];
const xvfb=spawn('Xvfb',['-displayfd','3','-screen','0','1280x900x24','-nolisten','tcp'],{stdio:['ignore','ignore','pipe','pipe']});
const display=await new Promise((resolve,reject)=>{xvfb.stdio[3].once('data',b=>resolve(b.toString().trim()));xvfb.once('error',reject);xvfb.once('exit',code=>{if(code)reject(Error('Xvfb exited '+code))});});
const server=await createServer({root:process.cwd()+'/apps/web',configFile:process.cwd()+'/apps/web/vite.config.ts',cacheDir:process.cwd()+'/.cache/session-mount-regression',logLevel:'silent',server:{host:'127.0.0.1',port:0,strictPort:false}});
const browser=await chromium.launch({headless:false,env:{...process.env,DISPLAY:':'+display}});
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'session-acceptance@example.test'};
function assert(value,message){if(!value)throw Error(message);}
async function start(status,path='/account',type='owner'){
 const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(7000);
 const fixture={status,requests:[],type};
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),url=new URL(req.url());let code=fixture.status,body;
  if(url.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   fixture.requests.push({status:code,at:Date.now()});
   body=code===200?{...account,type:fixture.type}:{error:{code:'SESSION_'+code,message:'Session fixture'}};
  }else if(url.pathname==='/api/v1/public/holdings/01900000-0000-4000-8000-000000000002'&&req.method()==='GET'){
   code=404;body={error:{code:'NOT_FOUND',message:'Hidden fixture'}};
  }else{unexpected.push(req.method()+' '+url.pathname);await route.abort();return;}
  await route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://localhost:'+server.httpServer.address().port+path);
 return{context,page,fixture};
}
async function stable(page,fixture,label){const before=fixture.requests.length;await page.waitForTimeout(500);assert(fixture.requests.length===before,label+' request storm');return before;}
async function errorState(page){await page.getByText('Не удалось проверить сессию',{exact:true}).waitFor();assert(await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).count()===0,'private content leaked');}
try{
 await server.listen();
 {
  const{context,page,fixture}=await start(503);await errorState(page);await stable(page,fixture,'focus initial');const before=fixture.requests.length;
  const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});const other=await context.newPage();const otherCdp=await context.newCDPSession(other);await otherCdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});await other.goto('about:blank');await other.bringToFront();
  await page.waitForFunction(()=>document.visibilityState==='hidden');
  fixture.status=200;await page.bringToFront();await page.waitForFunction(()=>document.visibilityState==='visible');
  await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();await page.waitForTimeout(200);const after=await stable(page,fixture,'focus recovery');assert(after>before,'no focus refetch');results.push({case:'real headed tab hidden→visible focus recovery',before,after});await context.close();
 }
 {
  const{context,page,fixture}=await start(503,'/public/holdings/01900000-0000-4000-8000-000000000002');await page.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();await page.bringToFront();await stable(page,fixture,'interval initial');const before=fixture.requests.length,at=Date.now();fixture.status=200;await page.waitForTimeout(31000);const count=await stable(page,fixture,'interval recovery');assert(count>before,'30s interval did not refetch');const first=fixture.requests[before];assert(first.status===200&&first.at-at>25000,'request was not scheduled interval');results.push({case:'existing public holding 30000ms session interval',before,count,delayMs:first.at-at});await context.close();
 }
 assert(errors.length===0,'JS errors: '+errors.join(';'));assert(unexpected.length===0,'Unexpected API: '+unexpected.join(';'));
 results.push({case:'no JS errors or unexpected API',errors,unexpected});
 console.log(JSON.stringify({status:'PASS',results},null,2));
}catch(error){results.push({status:'FAIL',message:error.message});console.log(JSON.stringify({status:'FAIL',results,errors,unexpected},null,2));process.exitCode=1;}
finally{fs.appendFileSync(report,'\n## Inline browser acceptance result\n\n```json\n'+JSON.stringify({results,errors,unexpected},null,2)+'\n```\n');await browser.close();await server.close();xvfb.kill();await new Promise(resolve=>xvfb.once('exit',resolve));}

```

Interval-only follow-up (same Make/Docker stdin):

```js
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {chromium} from 'playwright';
const require=createRequire(process.cwd()+'/apps/web/package.json');
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-session.md';
const results=[],errors=[],unexpected=[];
const xvfb=spawn('Xvfb',['-displayfd','3','-screen','0','1280x900x24','-nolisten','tcp'],{stdio:['ignore','ignore','pipe','pipe']});
const display=await new Promise((resolve,reject)=>{xvfb.stdio[3].once('data',b=>resolve(b.toString().trim()));xvfb.once('error',reject);xvfb.once('exit',code=>{if(code)reject(Error('Xvfb exited '+code))});});
const server=await createServer({root:process.cwd()+'/apps/web',configFile:process.cwd()+'/apps/web/vite.config.ts',cacheDir:process.cwd()+'/.cache/session-mount-regression',logLevel:'silent',server:{host:'127.0.0.1',port:0,strictPort:false}});
const browser=await chromium.launch({headless:false,env:{...process.env,DISPLAY:':'+display}});
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'session-acceptance@example.test'};
function assert(value,message){if(!value)throw Error(message);}
async function start(status,path='/account',type='owner'){
 const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(7000);
 const fixture={status,requests:[],type};
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),url=new URL(req.url());let code=fixture.status,body;
  if(url.pathname==='/api/v1/auth/sessions/current'&&req.method()==='GET'){
   fixture.requests.push({status:code,at:Date.now()});
   body=code===200?{...account,type:fixture.type}:{error:{code:'SESSION_'+code,message:'Session fixture'}};
  }else if(url.pathname==='/api/v1/public/holdings/01900000-0000-4000-8000-000000000002'&&req.method()==='GET'){
   code=404;body={error:{code:'NOT_FOUND',message:'Hidden fixture'}};
  }else{unexpected.push(req.method()+' '+url.pathname);await route.abort();return;}
  await route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('http://localhost:'+server.httpServer.address().port+path);
 return{context,page,fixture};
}
async function stable(page,fixture,label){const before=fixture.requests.length;await page.waitForTimeout(500);assert(fixture.requests.length===before,label+' request storm');return before;}
async function errorState(page){await page.getByText('Не удалось проверить сессию',{exact:true}).waitFor();assert(await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).count()===0,'private content leaked');}
try{
 await server.listen();
 {
  const{context,page,fixture}=await start(503,'/public/holdings/01900000-0000-4000-8000-000000000002');await page.getByRole('heading',{name:'Страница недоступна',exact:true}).waitFor();await page.bringToFront();await stable(page,fixture,'interval initial');const before=fixture.requests.length,at=Date.now();fixture.status=200;await page.waitForTimeout(31000);const count=await stable(page,fixture,'interval recovery');assert(count>before,'30s interval did not refetch');const first=fixture.requests[before];assert(first.status===200&&first.at-at>25000,'request was not scheduled interval');results.push({case:'existing public holding 30000ms session interval',before,count,delayMs:first.at-at});await context.close();
 }
 assert(errors.length===0,'JS errors: '+errors.join(';'));assert(unexpected.length===0,'Unexpected API: '+unexpected.join(';'));
 results.push({case:'no JS errors or unexpected API',errors,unexpected});
 console.log(JSON.stringify({status:'PASS',results},null,2));
}catch(error){results.push({status:'FAIL',message:error.message});console.log(JSON.stringify({status:'FAIL',results,errors,unexpected},null,2));process.exitCode=1;}
finally{fs.appendFileSync(report,'\n## Inline browser acceptance result\n\n```json\n'+JSON.stringify({results,errors,unexpected},null,2)+'\n```\n');await browser.close();await server.close();xvfb.kill();await new Promise(resolve=>xvfb.once('exit',resolve));}

```

## Final handoff

Done: errored-session remount storm fixed; focus runtime acceptance remains unverified under Xvfb. Coordinator must retain that limitation, not mark the native-focus case PASS.

Changed: exactly the authorized hook, one new regression spec, and this report. Preserved source SHA-256 values all match; hook equals captured original plus only retryOnMount:false. No auth/security/role changes.

Verified: valid regression RED then GREEN (1/1); first broad-interceptor RED/GREEN attempts were invalid harness evidence. Cold403 stable2 GET; cold503 stable2, failed explicit retry3, successful retry5 then stable;401 settled login stable3 with safe returnTo; owner/admin role mismatch stable3. Actual public-holding30000ms interval:2→4, first additional request29420ms after status change, then stable; no JS errors/unexpected API. make -C prog check PASS (types and lint). No production build required by Vite browser harness. Browser contexts/server/Xvfb closed in finally; API fully intercepted, no real backend calls.

Memory: memory/verification/0063-K06-session.md. Exact browser stdin and outputs preserved above. All commands use direct SSH taskstree-local, cwd /home/vladimir/Documents/TakeRoom; Node/browser via existing make -C prog sh Docker tools.

Noticed, not fixed: real browser hidden→visible event unavailable in this Xvfb harness even with Playwright focus emulation disabled; existing refetchOnWindowFocus:true retained byte-for-byte, source verification only. No claim of native-focus runtime recovery.

Questions: none. Parent plan/status/dashboard unchanged.
