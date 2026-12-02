# K19e — Main landmarks

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Date: 2026-11-05.

## Provenance and scope

Baseline RED: K19b B11 manifest 583 files, digest 493b087d054212cb31b9636487872806a1f83f30fdd5dd2c02d21fadf6cd70cb. Original 80 views: 68 PASS / 12 FAIL, main=0 on R21/R22/R25/R30/R31/R38 × 1440/390. Evidence: ../../.cache/plan0063/K19b-route-results.json and K19b-browser.log. No baseline replay. Main assertion attempt 1 is retained; this GREEN is attempt 2.

Four TSX page root tags changed to main; practitioner wrong-role Alert has a plain main wrapper. Classes, content, hooks, forms, roles and redirects unchanged. No CSS changes.

Static review: LocationEditorPage has one displayed return. PractitionerEditPage normal and wrong-role returns each have one main; wrong-role runtime not exercised. HoldingEditPage wraps HoldingWorkspace loading/error/form branches; inner feedback divs remain divs. LoginPage displayed branch has one main; Navigate remains a redirect. AuthRoute states replace children, AppLayout pending replaces Outlet, so these main landmarks do not nest. Relevant nested features contain no main/role=main/WorkspacePage.

## Gate and identity

Coordinator GO_BROWSER: B12 make -C prog check, make -C prog build and Storybook PASS. B12 583-source manifest digest 816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea. Source and dist frozen. Harness validates all source hashes plus dist identity before/after. Common gates were not duplicated.

## Commands

Every command via direct ssh taskstree-local with quoted remote command starting cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh, login=false. Browser driver below sent on stdin to make -C prog sh as node --input-type=module. Driver reuses exact-inline-driver/name=driver prefix from K19b-browser.log, replacing baseline with B12, removing K19b file writes and all 80-view/screenshot loops. Only the six requested routes run.

~~~js

import {readFile,writeFile,appendFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';import {createRequire} from 'node:module';import {resolve} from 'node:path';
import {chromium} from 'playwright';
const req=createRequire(resolve('apps/web/package.json'));const C=await import(req.resolve('@app/contracts'));const {preview}=await import(req.resolve('vite'));
const base='.cache/plan0063/K19b-', results=[],ledger=[],errors=[],schema=[];let browser,web;
const hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(await readFile('.cache/plan0063/B12-source-sha256.json','utf8'));
async function baseline(){const lines=[];for(const [p,h]of Object.entries(manifest.files)){const actual=hash(await readFile(p));if(actual!==h)throw Error('B12 drift '+p);lines.push(actual+'  '+p);}async function walk(p){for(const e of (await readdir(p,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const q=p+'/'+e.name;if(e.isDirectory())await walk(q);else lines.push(hash(await readFile(q))+'  '+q);}}await walk('apps/web/dist');return lines.join('\n')+'\n';}
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');const O=id(1),P=id(2),H=id(3),L=id(4),R=id(5),B=id(6),A=id(7);
const f={};function fixture(key,s,v){f[key]=C[s].parse(v);schema.push({key,schema:s,sha256:hash(JSON.stringify(f[key])),provenance:'packages/contracts/src exported '+s});return f[key];}
const contacts={phone:'+79990000000',contactEmail:'public@example.test',telegram:null,whatsapp:null,website:null};
const city={providerPlaceId:'fixture-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const geo={city,address:{providerPlaceId:'fixture-address',formatted:'Москва, Тестовая улица, 1',originalPoint:{latitude:55.75,longitude:37.61}},point:{latitude:55.75,longitude:37.61}};
const schedule={weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1080}]}],exceptions:[]};
try{
const before=await baseline();
for(const type of ['owner','practitioner','admin'])fixture(type,'AccountResponse',{id:type==='owner'?O:type==='practitioner'?P:id(9),type,email:type+'@example.test',status:'active'});
fixture('error','ApiError',{error:{code:'FIXTURE',message:'Synthetic guest session'}});
fixture('holding','HoldingResponse',{id:H,ownerAccountId:O,name:'Тестовое пространство',description:'Композиционная проверка K19b',contacts,isPublished:true});
fixture('location','LocationResponse',{id:L,holdingId:H,name:'Локация Композиция',description:'Тестовая локация',contactOverrides:contacts,effectiveContacts:contacts,isPublished:true,isClosed:false});
fixture('room','RoomResponse',{id:R,locationId:L,name:'Комната Композиция',description:'Комната для практики',equipment:[],isPublished:true,isClosed:false});
fixture('locations','LocationListResponse',{items:[f.location],total:1});fixture('rooms','RoomListResponse',{items:[f.room],total:1});
fixture('editor','LocationEditorResponse',{location:f.location,geography:geo,mapId:null,revision:'a'.repeat(64)});
fixture('geography','LocationGeographyResponse',geo);
fixture('publication','PublicationResponse',{ownerAccountId:O,published:true,closed:false,visible:true,missingRequirements:[]});
fixture('profile','PractitionerDetailsResponse',{id:P,name:'Мастер Композиция',city,editable:true,description:'Описание практики',education:'Профессиональное обучение',contacts,activities:[],services:[]});
fixture('profileRef','PractitionerProfileResponse',{id:P,name:'Мастер Композиция',city});
fixture('practitionerSchedule','PractitionerScheduleResponse',{practitionerId:P,name:'Мастер Композиция',city,schedule});
fixture('roomSchedule','RoomScheduleResponse',{roomId:R,roomName:f.room.name,locationId:L,locationName:f.location.name,geography:geo,schedule});
fixture('terms','RentalTermsResponse',{tariff:{basePriceMinor:'100000',currency:'RUB',baseDurationMinutes:60},minimumDurationMinutes:60,maximumDurationMinutes:240,bookingHorizonDays:365,defaultServicingMinutes:null});
fixture('publicHolding','PublicHoldingResponse',{id:H,resource:'holdings',name:f.holding.name,description:f.holding.description,contacts});
fixture('publicLocation','PublicLocationResponse',{id:L,resource:'locations',holdingId:H,name:f.location.name,description:f.location.description,contacts,city,address:geo.address.formatted,point:geo.point,mapUrl:null});
fixture('publicRoom','PublicRoomResponse',{id:R,resource:'rooms',locationId:L,name:f.room.name,description:f.room.description,equipment:[],schedule});
fixture('publicPractitioner','PublicPractitionerResponse',{id:P,resource:'practitioners',name:f.profile.name,description:f.profile.description,city,education:f.profile.education,contacts,activities:[],services:[],schedule});
fixture('search','LocationSearchResponse',{items:[{id:L,holdingId:H,name:f.location.name,description:f.location.description,city,address:geo.address.formatted,contacts,mapUrl:null,rooms:[{id:R,name:f.room.name,description:f.room.description,equipment:[],availability:'not_checked'}],interval:null}],total:1});
fixture('practitionerSearch','PractitionerSearchResponse',{items:[{practitioner:f.publicPractitioner,matchingIntervals:[]}],total:1,searchCity:null});
for(const [key,s]of Object.entries({equipment:'EquipmentListResponse',activities:'ActivityListResponse',services:'ServiceListResponse',adminEquipment:'AdminEquipmentListResponse',adminActivities:'AdminActivityListResponse',adminServices:'AdminServiceListResponse'}))fixture(key,s,{items:[]});
fixture('publicLinks','PublicAssociationListResponse',{items:[],total:0});
fixture('ownerCalendar','OwnerCalendarResponse',{locationId:L,locationName:f.location.name,timezone:city.timezone,rooms:[{id:R,title:f.room.name}],events:[]});
fixture('practitionerCalendar','PractitionerCalendarResponse',{timezone:city.timezone,events:[]});
fixture('roomCalendar','RoomCalendarResponse',{roomId:R,roomName:f.room.name,locationName:f.location.name,timezone:city.timezone,events:[]});
const at='2026-11-05T09:00:00.000Z';
const application={id:A,pair:{practitionerAccountId:P,locationId:L,ownerAccountId:O},state:'approved',submittedAt:at,history:[{actorAccountId:P,at,action:'submitted',reason:null}]};
fixture('associations','AssociationListResponse',{items:[{...application,locationName:f.location.name,practitionerName:f.profile.name}],total:1});
fixture('association','AssociationViewResponse',{application,location:{id:L,name:f.location.name},practitioner:{id:P,name:f.profile.name},ownerName:f.holding.name,permittedActions:[],processingSuspended:false});
fixture('associationLocations','AssociationLocationsResponse',{items:[{id:L,name:f.location.name,address:geo.address.formatted}],total:1});
const snapshots={roomName:f.room.name,locationName:f.location.name,holdingName:f.holding.name,practitionerName:f.profile.name,address:geo.address.formatted,timezone:city.timezone};
fixture('booking','BookingDetailsResponse',{id:B,roomId:R,start:'2027-01-04T09:00:00.000Z',end:'2027-01-04T10:00:00.000Z',isCancelled:false,cancellation:null,quote:{priceMinor:'100000',currency:'RUB',durationMinutes:60,servicingMinutes:0},terms:f.terms,snapshots,timezone:city.timezone,locationContacts:contacts,practitionerContacts:contacts});
fixture('bookings','BookingListResponse',{items:[{id:B,start:f.booking.start,end:f.booking.end,isCancelled:false,cancellation:null,snapshots}],total:1});
fixture('accounts','AccountListResponse',{items:[f.owner,f.practitioner,f.admin],total:3});
const availability={resource:'rooms',id:R,locationId:L,locationName:f.location.name,timezone:city.timezone,serverNow:'2026-11-05T00:00:00.000Z',start:'2026-11-02T00:00:00.000Z',end:'2026-11-09T00:00:00.000Z',durationMinutes:60,context:'public',rooms:[{id:R,name:f.room.name,minimumDurationMinutes:60,maximumDurationMinutes:240,bookingHorizonDays:365,servicingMinutes:0,busy:[],starts:[]}],total:1,offset:0,limit:10};
for(const resource of ['rooms','locations'])for(const context of ['public','practitioner'])fixture('availability-'+resource+'-'+context,'PublicAvailabilityResponse',{...availability,resource,id:resource==='rooms'?R:L,context});

web=await preview({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),logLevel:'silent',preview:{host:'127.0.0.1',port:0,proxy:{}}});
const origin='http://127.0.0.1:'+web.httpServer.address().port;
browser=await chromium.launch({headless:true});
const routes=[
['/public/locations','guest'],['/public/holdings/'+H,'guest'],['/public/rooms/'+R,'guest'],['/public/practitioners','guest'],['/public/locations/'+L,'guest'],['/public/practitioners/'+P,'guest'],
['/associations','owner'],['/associations/'+A,'owner'],['/account/calendar','practitioner'],['/rooms/'+R+'/calendar','practitioner'],['/locations/'+L+'/calendar','owner'],['/bookings','owner'],['/rooms/'+R+'/book','practitioner'],['/bookings/'+B,'owner'],['/rooms/'+R,'owner'],['/rooms/'+R+'/edit','owner'],['/locations/'+L+'/rooms/new','owner'],['/rooms/'+R+'/rental-terms','owner'],['/account/profile/schedule','practitioner'],['/admin/practitioners/'+P+'/schedule','admin'],['/locations/'+L,'owner'],['/holdings/'+H+'/locations/new','owner'],['/rooms/'+R+'/schedule','owner'],['/locations/'+L+'/schedules','owner'],['/account/profile/edit','practitioner'],['/account/profile','practitioner'],['/admin/accounts/'+P+'/practitioner','admin'],['/account/holding','owner'],['/admin/accounts/'+O+'/holding','admin'],['/account/holding/edit','owner'],['/admin/accounts/'+O+'/holding/edit','admin'],['/admin/catalogs/services','admin'],['/admin/catalogs/activities','admin'],['/admin/catalogs/equipment','admin'],['/admin/accounts','admin'],['/k19b-not-found','guest'],['/','guest'],['/login','guest'],['/account','admin'],['/account/password','admin']];
const shots={'desktop-public':[],'desktop-private':[],'narrow-public':[],'narrow-private':[]};
async function open(role,width,label){
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},serviceWorkers:'block'});
 const page=await context.newPage();page.setDefaultTimeout(8000);
 page.on('pageerror',e=>errors.push({label,type:'JS',message:e.message}));
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))errors.push({label,type:'resource',url:r.url(),status:r.status()});});
 await context.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url()),path=u.pathname,m=r.method();
  const record={label,method:m,path,status:'mock',fixture:null};
  if(u.origin!==origin){ledger.push({...record,status:'UNEXPECTED_EXTERNAL',url:u.href});return route.abort();}
  if(!path.startsWith('/api/'))return route.continue();
  let key,status=200;
  if(path==='/api/v1/auth/sessions/current'&&m==='GET'){key=role==='guest'?'error':role;status=role==='guest'?401:200;}
  else if(m==='GET'){
  const exact={
   '/api/v1/holdings/mine':'holding',['/api/v1/admin/accounts/'+O+'/holding']:'holding',
   ['/api/v1/holdings/'+H+'/locations']:'locations',['/api/v1/locations/'+L+'/rooms']:'rooms',
   ['/api/v1/rooms/'+R]:'room',['/api/v1/location-editor/'+L]:'editor',
   ['/api/v1/locations/'+L+'/geography']:'geography',
   '/api/v1/practitioners/mine/details':'profile',['/api/v1/admin/practitioners/'+P+'/details']:'profile',
   '/api/v1/practitioners/mine':'profileRef',['/api/v1/admin/accounts/'+P+'/practitioner']:'profileRef',
   '/api/v1/practitioners/mine/schedule':'practitionerSchedule',['/api/v1/admin/practitioners/'+P+'/schedule']:'practitionerSchedule',
   ['/api/v1/rooms/'+R+'/schedule']:'roomSchedule',['/api/v1/rooms/'+R+'/rental-terms']:'terms',
   ['/api/v1/public/holdings/'+H]:'publicHolding',['/api/v1/public/locations/'+L]:'publicLocation',['/api/v1/public/rooms/'+R]:'publicRoom',['/api/v1/public/practitioners/'+P]:'publicPractitioner',
   '/api/v1/public/locations':'search','/api/v1/catalogs/equipment':'equipment','/api/v1/catalogs/activities':'activities','/api/v1/catalogs/services':'services',
   '/api/v1/admin/catalogs/equipment':'adminEquipment','/api/v1/admin/catalogs/activities':'adminActivities','/api/v1/admin/catalogs/services':'adminServices',
   ['/api/v1/public/locations/'+L+'/practitioners']:'publicLinks',['/api/v1/public/practitioners/'+P+'/locations']:'publicLinks',
   ['/api/v1/locations/'+L+'/calendar']:'ownerCalendar','/api/v1/practitioners/me/calendar':'practitionerCalendar',['/api/v1/rooms/'+R+'/booking-calendar']:'roomCalendar',
   '/api/v1/associations':'associations',['/api/v1/associations/'+A+'/view']:'association','/api/v1/associations/locations':'associationLocations',
   '/api/v1/bookings':'bookings',['/api/v1/bookings/'+B]:'booking','/api/v1/admin/accounts':'accounts',
  };key=exact[path];
  if(['/api/v1/holdings/'+H+'/publication','/api/v1/locations/'+L+'/publication','/api/v1/rooms/'+R+'/publication','/api/v1/practitioners/'+P+'/publication'].includes(path))key='publication';
  for(const resource of ['rooms','locations'])if(path==='/api/v1/public/'+resource+'/'+(resource==='rooms'?R:L)+'/availability')key='availability-'+resource+'-'+(role==='practitioner'?'practitioner':'public');
  }else if(m==='POST'&&path==='/api/v1/public/practitioners/search'){C.PractitionerSearchRequest.parse(r.postDataJSON());key='practitionerSearch';}
  if(!key){ledger.push({...record,status:'UNEXPECTED_API'});return route.abort();}
  ledger.push({...record,fixture:key,httpStatus:status});
  return route.fulfill({status,contentType:'application/json',body:JSON.stringify(f[key])});
 });
 return {page,context};
}

for(const width of [1440,390])for(const n of [21,22,25,30,31,38]){
 const [path,role]=routes[n-1],label='R'+n+'-'+width;
 const {page,context}=await open(role,width,label);
 const row={route:'R'+n,path,role,viewport:{width,height:width===390?844:1000},attempt:2};
 try{
  await page.goto(origin+path);
  await page.locator('h1').first().waitFor();
  await page.waitForLoadState('networkidle');
  row.main=await page.evaluate(()=>document.querySelectorAll('main, [role="main"]').length);
  row.url=new URL(page.url()).pathname;
  row.status=row.main===1&&row.url===path&&!ledger.some(z=>z.label===label&&z.status.startsWith('UNEXPECTED'))&&!errors.some(z=>z.label===label)?'PASS':'FAIL';
 }catch(e){row.status='FAIL';row.error=String(e);}finally{results.push(row);await context.close();console.log(label,row.status,row.main);}
}
const after=await baseline();
if(before!==after)throw Error('source/build identity drift');
const used=new Set(ledger.map(x=>x.fixture).filter(Boolean));
const prior=JSON.parse(await readFile('.cache/plan0063/K19b-route-results.json','utf8'));
for(const row of schema.filter(x=>used.has(x.key)))if(!prior.schema.some(x=>x.key===row.key&&x.sha256===row.sha256))throw Error('fixture provenance mismatch '+row.key);
await appendFile('memory/verification/0063-K19e-main-landmarks.md','\n## GREEN results\n\n~~~json\n'+JSON.stringify({baseline:manifest.digest,sourceAndBuildBeforeAfter:hash(before),schema:schema.filter(x=>used.has(x.key)),results,errors,ledger},null,2)+'\n~~~\n');
if(results.length!==12||results.some(x=>x.status!=='PASS'))throw Error('GREEN incomplete');
}catch(e){console.error(e);process.exitCode=1;}finally{
 if(browser)await browser.close();if(web)await new Promise(r=>web.httpServer.close(r));
}

~~~

## Limits

Fully synthetic fixtures parsed with installed contracts before navigation; used fixture hashes checked against K19b. Unknown API/external requests aborted; no live writes or credentials. No screenshots. Final composition belongs to K19b separately; this is not a repeated 80-view PASS. Native focus/unload not checked. K14b combined STOP3, K14d mobile focus two failures, K19d 5/4/4 unchanged. No stopped checks repeated.

## GREEN results

~~~json
{
  "baseline": "816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea",
  "sourceAndBuildBeforeAfter": "a9ec1e1950984df8ffdcfc4a1257113e96cbd0ec9d8f2555b67e0730ca76b46c",
  "schema": [
    {
      "key": "owner",
      "schema": "AccountResponse",
      "sha256": "10ce2a5668ae66c9bcb23060a8fe03852af7819827b3497f184dc719193e1e31",
      "provenance": "packages/contracts/src exported AccountResponse"
    },
    {
      "key": "practitioner",
      "schema": "AccountResponse",
      "sha256": "347b9b00b3d93dc3554da733dc4c9382d9ce9f5352f77ea273a1285e1e1aa54c",
      "provenance": "packages/contracts/src exported AccountResponse"
    },
    {
      "key": "admin",
      "schema": "AccountResponse",
      "sha256": "073b3bb5306ebb8c7aa9f12fa84107385044b6ec9be372868bb17d0eadf33657",
      "provenance": "packages/contracts/src exported AccountResponse"
    },
    {
      "key": "error",
      "schema": "ApiError",
      "sha256": "54c37e54ed6a21c92f0644d3af3cb68c45e0444d5182fd3c99fdbe9c0b0aa7f9",
      "provenance": "packages/contracts/src exported ApiError"
    },
    {
      "key": "holding",
      "schema": "HoldingResponse",
      "sha256": "4af751c5b9916692f306ce388dfe88a9ceb728da5bd527cb2f1aa6c5eb33e5fb",
      "provenance": "packages/contracts/src exported HoldingResponse"
    },
    {
      "key": "rooms",
      "schema": "RoomListResponse",
      "sha256": "a9e0bd2b932ccb039d047205ace3c85cf2ff5734b3adb115abb047ea2b237c2b",
      "provenance": "packages/contracts/src exported RoomListResponse"
    },
    {
      "key": "editor",
      "schema": "LocationEditorResponse",
      "sha256": "f493d79121136ce53932d1d0a3756722348d9fbc912329ab0acad71d7bb5411f",
      "provenance": "packages/contracts/src exported LocationEditorResponse"
    },
    {
      "key": "publication",
      "schema": "PublicationResponse",
      "sha256": "dff5ccafa13c74a35c926f4258f597d4d83226d4df8b1adb457e3b9162259377",
      "provenance": "packages/contracts/src exported PublicationResponse"
    },
    {
      "key": "profile",
      "schema": "PractitionerDetailsResponse",
      "sha256": "a62f213a33d03dc362a7a7079cdbd8849ac7cfa08857d30ce7ddf613ccaa06eb",
      "provenance": "packages/contracts/src exported PractitionerDetailsResponse"
    },
    {
      "key": "activities",
      "schema": "ActivityListResponse",
      "sha256": "eef46741adfc3a9f76294d3b78f37a45f113092ac9d44ee77c7a038a88ff09a1",
      "provenance": "packages/contracts/src exported ActivityListResponse"
    },
    {
      "key": "services",
      "schema": "ServiceListResponse",
      "sha256": "eef46741adfc3a9f76294d3b78f37a45f113092ac9d44ee77c7a038a88ff09a1",
      "provenance": "packages/contracts/src exported ServiceListResponse"
    }
  ],
  "results": [
    {
      "route": "R21",
      "path": "/locations/00000000-0000-4000-8000-000000000004",
      "role": "owner",
      "viewport": {
        "width": 1440,
        "height": 1000
      },
      "attempt": 2,
      "main": 1,
      "url": "/locations/00000000-0000-4000-8000-000000000004",
      "status": "PASS"
    },
    {
      "route": "R22",
      "path": "/holdings/00000000-0000-4000-8000-000000000003/locations/new",
      "role": "owner",
      "viewport": {
        "width": 1440,
        "height": 1000
      },
      "attempt": 2,
      "main": 1,
      "url": "/holdings/00000000-0000-4000-8000-000000000003/locations/new",
      "status": "PASS"
    },
    {
      "route": "R25",
      "path": "/account/profile/edit",
      "role": "practitioner",
      "viewport": {
        "width": 1440,
        "height": 1000
      },
      "attempt": 2,
      "main": 1,
      "url": "/account/profile/edit",
      "status": "PASS"
    },
    {
      "route": "R30",
      "path": "/account/holding/edit",
      "role": "owner",
      "viewport": {
        "width": 1440,
        "height": 1000
      },
      "attempt": 2,
      "main": 1,
      "url": "/account/holding/edit",
      "status": "PASS"
    },
    {
      "route": "R31",
      "path": "/admin/accounts/00000000-0000-4000-8000-000000000001/holding/edit",
      "role": "admin",
      "viewport": {
        "width": 1440,
        "height": 1000
      },
      "attempt": 2,
      "main": 1,
      "url": "/admin/accounts/00000000-0000-4000-8000-000000000001/holding/edit",
      "status": "PASS"
    },
    {
      "route": "R38",
      "path": "/login",
      "role": "guest",
      "viewport": {
        "width": 1440,
        "height": 1000
      },
      "attempt": 2,
      "main": 1,
      "url": "/login",
      "status": "PASS"
    },
    {
      "route": "R21",
      "path": "/locations/00000000-0000-4000-8000-000000000004",
      "role": "owner",
      "viewport": {
        "width": 390,
        "height": 844
      },
      "attempt": 2,
      "main": 1,
      "url": "/locations/00000000-0000-4000-8000-000000000004",
      "status": "PASS"
    },
    {
      "route": "R22",
      "path": "/holdings/00000000-0000-4000-8000-000000000003/locations/new",
      "role": "owner",
      "viewport": {
        "width": 390,
        "height": 844
      },
      "attempt": 2,
      "main": 1,
      "url": "/holdings/00000000-0000-4000-8000-000000000003/locations/new",
      "status": "PASS"
    },
    {
      "route": "R25",
      "path": "/account/profile/edit",
      "role": "practitioner",
      "viewport": {
        "width": 390,
        "height": 844
      },
      "attempt": 2,
      "main": 1,
      "url": "/account/profile/edit",
      "status": "PASS"
    },
    {
      "route": "R30",
      "path": "/account/holding/edit",
      "role": "owner",
      "viewport": {
        "width": 390,
        "height": 844
      },
      "attempt": 2,
      "main": 1,
      "url": "/account/holding/edit",
      "status": "PASS"
    },
    {
      "route": "R31",
      "path": "/admin/accounts/00000000-0000-4000-8000-000000000001/holding/edit",
      "role": "admin",
      "viewport": {
        "width": 390,
        "height": 844
      },
      "attempt": 2,
      "main": 1,
      "url": "/admin/accounts/00000000-0000-4000-8000-000000000001/holding/edit",
      "status": "PASS"
    },
    {
      "route": "R38",
      "path": "/login",
      "role": "guest",
      "viewport": {
        "width": 390,
        "height": 844
      },
      "attempt": 2,
      "main": 1,
      "url": "/login",
      "status": "PASS"
    }
  ],
  "errors": [],
  "ledger": [
    {
      "label": "R21-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R21-1440",
      "method": "GET",
      "path": "/api/v1/location-editor/00000000-0000-4000-8000-000000000004",
      "status": "mock",
      "fixture": "editor",
      "httpStatus": 200
    },
    {
      "label": "R21-1440",
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000004/publication",
      "status": "mock",
      "fixture": "publication",
      "httpStatus": 200
    },
    {
      "label": "R21-1440",
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000004/rooms",
      "status": "mock",
      "fixture": "rooms",
      "httpStatus": 200
    },
    {
      "label": "R21-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R22-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R22-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R25-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "practitioner",
      "httpStatus": 200
    },
    {
      "label": "R25-1440",
      "method": "GET",
      "path": "/api/v1/practitioners/mine/details",
      "status": "mock",
      "fixture": "profile",
      "httpStatus": 200
    },
    {
      "label": "R25-1440",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "status": "mock",
      "fixture": "activities",
      "httpStatus": 200
    },
    {
      "label": "R25-1440",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "status": "mock",
      "fixture": "services",
      "httpStatus": 200
    },
    {
      "label": "R25-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "practitioner",
      "httpStatus": 200
    },
    {
      "label": "R30-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R30-1440",
      "method": "GET",
      "path": "/api/v1/holdings/mine",
      "status": "mock",
      "fixture": "holding",
      "httpStatus": 200
    },
    {
      "label": "R30-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R31-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "admin",
      "httpStatus": 200
    },
    {
      "label": "R31-1440",
      "method": "GET",
      "path": "/api/v1/admin/accounts/00000000-0000-4000-8000-000000000001/holding",
      "status": "mock",
      "fixture": "holding",
      "httpStatus": 200
    },
    {
      "label": "R31-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "admin",
      "httpStatus": 200
    },
    {
      "label": "R38-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "error",
      "httpStatus": 401
    },
    {
      "label": "R38-1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "error",
      "httpStatus": 401
    },
    {
      "label": "R21-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R21-390",
      "method": "GET",
      "path": "/api/v1/location-editor/00000000-0000-4000-8000-000000000004",
      "status": "mock",
      "fixture": "editor",
      "httpStatus": 200
    },
    {
      "label": "R21-390",
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000004/publication",
      "status": "mock",
      "fixture": "publication",
      "httpStatus": 200
    },
    {
      "label": "R21-390",
      "method": "GET",
      "path": "/api/v1/locations/00000000-0000-4000-8000-000000000004/rooms",
      "status": "mock",
      "fixture": "rooms",
      "httpStatus": 200
    },
    {
      "label": "R21-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R22-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R22-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R25-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "practitioner",
      "httpStatus": 200
    },
    {
      "label": "R25-390",
      "method": "GET",
      "path": "/api/v1/practitioners/mine/details",
      "status": "mock",
      "fixture": "profile",
      "httpStatus": 200
    },
    {
      "label": "R25-390",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "status": "mock",
      "fixture": "activities",
      "httpStatus": 200
    },
    {
      "label": "R25-390",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "status": "mock",
      "fixture": "services",
      "httpStatus": 200
    },
    {
      "label": "R25-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "practitioner",
      "httpStatus": 200
    },
    {
      "label": "R30-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R30-390",
      "method": "GET",
      "path": "/api/v1/holdings/mine",
      "status": "mock",
      "fixture": "holding",
      "httpStatus": 200
    },
    {
      "label": "R30-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "owner",
      "httpStatus": 200
    },
    {
      "label": "R31-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "admin",
      "httpStatus": 200
    },
    {
      "label": "R31-390",
      "method": "GET",
      "path": "/api/v1/admin/accounts/00000000-0000-4000-8000-000000000001/holding",
      "status": "mock",
      "fixture": "holding",
      "httpStatus": 200
    },
    {
      "label": "R31-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "admin",
      "httpStatus": 200
    },
    {
      "label": "R38-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "error",
      "httpStatus": 401
    },
    {
      "label": "R38-390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "status": "mock",
      "fixture": "error",
      "httpStatus": 401
    }
  ]
}
~~~

## Result table

| Route | Role | Viewport | Main | Status |
|---|---|---|---|---|
| R21 | owner | 1440×1000 | 1 | PASS |
| R22 | owner | 1440×1000 | 1 | PASS |
| R25 | practitioner | 1440×1000 | 1 | PASS |
| R30 | owner | 1440×1000 | 1 | PASS |
| R31 | admin | 1440×1000 | 1 | PASS |
| R38 | guest | 1440×1000 | 1 | PASS |
| R21 | owner | 390×844 | 1 | PASS |
| R22 | owner | 390×844 | 1 | PASS |
| R25 | practitioner | 390×844 | 1 | PASS |
| R30 | owner | 390×844 | 1 | PASS |
| R31 | admin | 390×844 | 1 | PASS |
| R38 | guest | 390×844 | 1 | PASS |

GREEN 12/12, attempt 2, JS/resource errors 0; unknown requests 0. All contexts, Chromium and Vite preview closed in finally. Scoped git -C prog diff --check -- (the four TSX paths and this report) PASS. No common gate repeated. The orchestration tool rejected an initial command before shell execution (JavaScript template syntax); no browser or project process started for that rejected call. Only one GREEN browser run executed.
