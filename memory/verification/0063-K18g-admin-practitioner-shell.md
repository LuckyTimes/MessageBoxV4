# K18g — Admin practitioner shell

Host: vladimir-CompName. Cwd: /home/vladimir/Documents/TakeRoom. Direct SSH; shell=/bin/sh, login=false. Node/pnpm/browser only Make/Docker.

B09 accepted before GO_SOURCE; baseline below taken after accepted K15/K16. Scope: page TSX/CSS/stories, this report, artifacts/anthropic-migration-0063/K18g-admin-practitioner-shell.png. Other dirty files belong to earlier/parallel tasks and are preserved. No commit/push.

## Protected baseline SHA256

```text
645201c1d656c6c65dbe8f1bd257a2cb8a5068bb571a89e5d2f38eb180d60f6b  apps/web/src/app/AuthRoute.tsx
8d2b37fccaadea318faad6c4b89bb68eb16569bb4b6396ba7e8c065261758c96  apps/web/src/app/query-client.ts
efbf67ceb35a14a4ec6fab56c999993670cbb446ee47694b87f55ff139f0f409  apps/web/src/app/router.tsx
fe2eae6a6604acf8ee435d1e824399350e985b84f826bfe62a469f7f71701393  apps/web/src/features/auth/api/auth.ts
8ff2ecdd0a0aad6e8ed9f402f84098bd2e30d9a2fda2b17306bdde51a319df8a  apps/web/src/features/auth/index.ts
bb7a6826e99086a88f78aaf94cb4776c9dbffc35f721a8aa16991284c006d71d  apps/web/src/features/auth/model/use-auth-actions.ts
cfeb313072330cf9ad8e8a9b9ad0cd08722c02ed7ee7fc3895c59399a7bd9335  apps/web/src/features/auth/model/use-session.spec.ts
c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333  apps/web/src/features/auth/model/use-session.ts
dc7bff232b9007ba562c52efc71647916b709de8e12226e47128310a6e7193ff  apps/web/src/features/auth/ui/AuthForms.stories.js
51e57c7d5a59d31386f37f2087405a54625568ff677a6408d6a49569583d65c3  apps/web/src/features/auth/ui/ChangePasswordForm.module.css
8af694c0b98d483a187b14d51cf0003646951e349e4ff99d24fbf787e3e5092d  apps/web/src/features/auth/ui/ChangePasswordForm.tsx
26dfa98db449e2793b0808e2f377b3917900eecf99a21e4532150051ae0150e4  apps/web/src/features/auth/ui/LoginForm.module.css
6a9d1027d9a3cd112acc4541088c06b6cc4357f6463825e62934755e1e0005ea  apps/web/src/features/auth/ui/LoginForm.tsx
41b4a62969acf9ed3ce435497a4d1d66df6e71e3e755b1d9f523d0d168e825b2  apps/web/src/features/auth/ui/LogoutButton.module.css
9eb260a2ab501b6bce53ce1b360f84f0a122d5c2c96ddd4f0b59e663978c7679  apps/web/src/features/auth/ui/LogoutButton.tsx
c8e81f935e250e3f2659c37466dfef8619e277b7fd0975534c8d6333113485a7  apps/web/src/features/practitioner-city/api/practitioner-city.ts
9bcc03a3212d6967a52f5357529640ec58a3c835003d912d00ea7c48c46e43b6  apps/web/src/features/practitioner-city/index.ts
9dfff7572b6031132d52695cf942adc3a8f9c88c1a759fc9f37966b20d58e96c  apps/web/src/features/practitioner-city/model/use-city-search.ts
352eb441c76cebed6733983a7d53cd7b32703b6640918bd0cf13129ef3da9a94  apps/web/src/features/practitioner-city/model/use-practitioner-profile.spec.ts
1174ebaf6204b2c43e08df2d047a3caa476573ca9d1cf2f38b443acd5ac8ec72  apps/web/src/features/practitioner-city/model/use-practitioner-profile.ts
8d82b41959b84bf26a2d6725eefffe19703a75a7b495fee3419d0b365b5e3c35  apps/web/src/features/practitioner-city/ui/CityOptions.tsx
677569faf76ecdd7e3c52daccc9bbb0ef90c08e3abab020dde43d29894b9ea57  apps/web/src/features/practitioner-city/ui/CityPicker.spec.ts
7a6466c24c83b86a4aeaf1d422ce8a9a5bd8a1bfe3be003c3694d007783994b3  apps/web/src/features/practitioner-city/ui/CityPicker.stories.js
d1b5186366a708f91eb22fc4528cad89d9da086393936f06f61c565bceb200f5  apps/web/src/features/practitioner-city/ui/CityPicker.tsx
913cfb07baf9eb637fcae6566e3f469a25db9f9d492894870a434b441abe3b66  apps/web/src/features/practitioner-city/ui/CitySearchFields.tsx
956f4ed50b96e8becaa6a064cabec32f3427e1d84f0bd03291a53d9100fdd5ca  apps/web/src/features/practitioner-city/ui/PractitionerCity.module.css
af5d5cb9d6e16d726c528bbd38e4d0b51439d4a1cc42f8a7e571e96f808041cb  apps/web/src/features/practitioner-city/ui/PractitionerCityPanel.tsx
426f8fcd9036e4cdfbe65886b13a237601b7f0abe4b7f5cc70d5574aa996fbbc  apps/web/src/features/practitioner-editor/api/profile.ts
c1e1ced171baf18ce51b927386c2924510b4856dcfc56984bb0b64dc5fcc4041  apps/web/src/features/practitioner-editor/index.ts
992a0f780bdadee89b9c4352b47f1f12ed6652dc7f213f68a9ec4cfbc9c61cb9  apps/web/src/features/practitioner-editor/model/service-input.ts
ac184a9ea84e0c8b8afd3df5270f3b881587a87deba23a5d5d76be9de41ab732  apps/web/src/features/practitioner-editor/model/use-profile-activities.ts
935d85aa5408027efd8572b8f0c0e69b923e5910bfdd904421a90307b77b86bb  apps/web/src/features/practitioner-editor/model/use-profile-form.ts
5b584568e6b5b842a70892057d834b320e86adde12e841516d4e9b2b204803ed  apps/web/src/features/practitioner-editor/model/use-profile-offerings.ts
74f208e571d73abd2b39600f32602aa400925a51ac751d83804ab62bf605676f  apps/web/src/features/practitioner-editor/model/use-profile.ts
9b872bfea9f0b6d07ecb2e404c5359788fbef5f4b34a0f90eb43fd7cf6f87cfe  apps/web/src/features/practitioner-editor/ui/ActivitiesEditor.tsx
dfc1704f91719e0043e6671611bc008be0c46a24a41b2e3257af673600c3e279  apps/web/src/features/practitioner-editor/ui/ContactsFields.tsx
443f25a1c72846d8058b2de2f3dfcae3a6069148cc3a58b2fbabd99dff78961c  apps/web/src/features/practitioner-editor/ui/ProfileEditor.module.css
23a7a5337d94578d175d6c60cdd10abd29ba151ed8332cf5beb58ea326b1e958  apps/web/src/features/practitioner-editor/ui/ProfileEditor.tsx
1e5b68321dc320e03580c28d03c683bc83dd9576ec2a3ef8a6dde8408a8d9789  apps/web/src/features/practitioner-editor/ui/ProfileEditors.stories.js
e81ce89ce9fee5412a3f0fe4c23232212e5abd6bb5d16b5dd231e9de9c622b82  apps/web/src/features/practitioner-editor/ui/ProfileForm.tsx
cea20451fad8688cba4b6c0fcf467a752dafd7274a38817747fc0a6c1575a0e8  apps/web/src/features/practitioner-editor/ui/ServiceForm.tsx
90906f4afc2267ce1e81e3e60950a49be48b70d52a281abe51a410ac132e14f0  apps/web/src/features/practitioner-editor/ui/ServicesEditor.tsx
85befcb13a8ec3d1fd499745cec8abe63174bf23ea38e0c4ac2af1c1de6a852f  apps/web/src/features/practitioner-schedule/api/schedule.ts
f34339981deb124e36adaf30b03a2ec4c0bb8b333ad0fd5bdb6b40ce2185bc9d  apps/web/src/features/practitioner-schedule/index.ts
21fcb1b419be25eb5d0fa9ec03b21cbaed1aa59cdd9e3a3fb49b177fb5110ad4  apps/web/src/features/practitioner-schedule/model/schedule-draft.ts
dc04bdffa19fbc615762a5240e796d6aa83290288b9f321f28f65c2d4085e754  apps/web/src/features/practitioner-schedule/model/use-practitioner-schedule.ts
c9054a6808f3aa36fa1cc9bef38ae212798f83fb32902c501818ed2284273334  apps/web/src/features/practitioner-schedule/model/use-schedule-editor.ts
653d097419cf9a36117e6b883af1b8d07997c56313cf8c6272f31a6aad222b92  apps/web/src/features/practitioner-schedule/ui/DateExceptionsForm.tsx
72a30bf1ba78a08d4a9d59965e2258f1e4a4a56f80c8c79a333b5013bdb7d8ec  apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.module.css
b11cc4e45cf61cd7f4f4e0167f04b2ee4328f552b9835c856ea7a40eef96bbd7  apps/web/src/features/practitioner-schedule/ui/InformationalSchedule.tsx
3568cddcfbb722fe746852ccf76ca6cdbdaeaf7648e3f3fc4bda201b3a98ce58  apps/web/src/features/practitioner-schedule/ui/PractitionerSchedule.module.css
e53047084ba50fc428a8b4043acad89a3c14c60ce791eb187b2928a39170261d  apps/web/src/features/practitioner-schedule/ui/PractitionerSchedule.stories.js
818d9a339d9e5bf3424218b09875ed860d176cc15bb11782017dfc06c74a32db  apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx
1dec518930a497266c17520b6caeb99ba39497934aff5f2a25113d94ef5244c5  apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleView.tsx
99a966cb7679f942967da5c7d0130dbbef5b258bec8b6e4a77981454fd390cce  apps/web/src/features/practitioner-schedule/ui/TimeIntervalsFields.tsx
cef583483348f9ee6e48a2af7deaad6b8aaac46b33145901b0cfede2a52c19d1  apps/web/src/features/practitioner-schedule/ui/WeeklyHoursForm.tsx
f5c9412a595a622969c9ae41dd696988f272db3b2ac4b56be304bd7e3011d375  apps/web/src/features/publication/api/publication.ts
e60a49eec2984d14da442051ab02007784390506322a87f809c9c6d0e191a005  apps/web/src/features/publication/index.ts
2c6c85de63affb81d5630418ec6a21f194bf7d41f6e6e80ae41fd876d634b738  apps/web/src/features/publication/model/readiness-links.ts
c249c3cdfaef3794b7cbdca6a4de3db9a9ce3e22dcac47b47cefd8939aa5deed  apps/web/src/features/publication/model/use-publication.ts
c8d0b306917401199a5e1335f8ae742273e7782322b20e2ad0c9023110791afa  apps/web/src/features/publication/ui/CancelFutureBookings.tsx
2b36676e47dacc4dbe5e31d2fe4126742d19f15e9769a6392e9bffc0084ee6d8  apps/web/src/features/publication/ui/Publication.module.css
160142f5e289d4dbc2852b5999e421c38ee7c0ed763d357a248b8f98e38878cb  apps/web/src/features/publication/ui/Publication.stories.js
b7f8d14883b03084626a1fd42357cea0ffe19b13b502ba428b063d3a05734f03  apps/web/src/features/publication/ui/PublicationControls.tsx
69300ab890ee7130e7e940679ab74f7cc74f9193fd54d1c74ced2c794e9406a7  apps/web/src/features/publication/ui/PublicationReadiness.tsx
bc2eba8aa18461d120a7089f9ca8b27aa01ba43f0c5bc65be695a47e3c8150c7  apps/web/src/shared/navigation/UnsavedChanges.stories.js
75dfdea4512c2e967c5d3073a6c40445788a025760353b32cc1b592fedb55bbd  apps/web/src/shared/navigation/UnsavedChangesProvider.module.css
3dc440ecf5b1ef9afbab011d6a90139ff2d0fbeffbdbab1e73ab917105db88ad  apps/web/src/shared/navigation/UnsavedChangesProvider.tsx
00f037542fee38ea9e0710e5e8c953ff80220defdfa84543b1a20f2c638532fb  apps/web/src/shared/navigation/UnsavedChangesRegistryProvider.tsx
627dd428f970e4ffb8429edae1ff5febd639a7520121e4886a768db4786a6d7f  apps/web/src/shared/navigation/index.ts
5acc94f18b8717fcfbe25706dafb0afd5604aa2d40ca2da007756339f29f6e4d  apps/web/src/shared/navigation/unsaved-changes-context.ts
0ae1e6c399eade91a886477c372e7f6fae23268586498cee93b956d2057f153b  apps/web/src/shared/navigation/unsaved-changes.spec.ts
1ac2d4b00c3dc3642e9ed0d2289e07e664d497579c0c5063233445ba8c9f37a7  apps/web/src/shared/navigation/use-route-anchor.ts
c49dd71dd8cecccfc4c5871d129d677d14ea0461e1d8c69d51b907eecc611ef6  apps/web/src/shared/navigation/use-unsaved-changes.ts
20e46844dd71958e4c40c4c56a279f0eddcc86c9efa7bfc7dec100246ed67b1b  packages/contracts/src/account-lifecycle.ts
cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8  packages/contracts/src/accounts.ts
3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b  packages/contracts/src/activities.ts
7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914  packages/contracts/src/associations.ts
28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83  packages/contracts/src/auth.ts
e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f  packages/contracts/src/booking-cancellation.ts
517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847  packages/contracts/src/booking-confirmation.ts
2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef  packages/contracts/src/booking-details.ts
a7b407d2bb03258ff85cf7cbb339d5136ff4cb3457ead6ff92a24ec3ce993759  packages/contracts/src/booking-servicing.ts
ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f  packages/contracts/src/equipment.ts
381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8  packages/contracts/src/errors.ts
092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa  packages/contracts/src/geography.ts
7cf7b18c697a0c74af0da4b07afd93d84cca1f1c5505c1699f37ff5ba25304ef  packages/contracts/src/health.ts
41c145dd8e6d1f85e363c424dfab7770eeef3c65c47c12f6426f2949824fd907  packages/contracts/src/holdings.ts
fd9d80202f271d26704f721a6f9332734f8cb224c40f9c322e3951588b9df8c3  packages/contracts/src/index.ts
3669e5c23cea9b7fe5429aa5e04dcb62ff45e197fe568f1039c66d627f63dd15  packages/contracts/src/location-editor.ts
a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b  packages/contracts/src/location-geography.ts
d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05  packages/contracts/src/location-search.ts
8b60334b4164c9a6d640322f64dc3ba867bfb88d5e6bb6a58a67a20ed2290cee  packages/contracts/src/locations.ts
bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e  packages/contracts/src/manual-blocks.ts
ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202  packages/contracts/src/owner-calendar.ts
937b58c1a0ec5e537c1cd710100627143f3e4760acaae73f4ff3fc80f810f3cc  packages/contracts/src/page-lifecycle.ts
7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6  packages/contracts/src/practitioner-calendar.ts
bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5  packages/contracts/src/practitioner-schedules.ts
957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239  packages/contracts/src/practitioner-search.ts
f98adf23bd35c070cb80000af689ca38a65e7abc87ca4a34005ae1f8a12e2e6f  packages/contracts/src/practitioners.ts
98ccd4a7ce971f3c120ab4a734e45a41cb0fc5a75d6627cad7b99aa1db5385cf  packages/contracts/src/public-availability.ts
eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f  packages/contracts/src/public-pages.ts
1866248d8ac39b43a38880ac913e5ae3c5fbea81a576321db4ce14d5187f5fea  packages/contracts/src/publication.ts
b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f  packages/contracts/src/rental-terms.ts
20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f  packages/contracts/src/room-schedules.ts
ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653  packages/contracts/src/rooms.ts
bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e  packages/contracts/src/services.ts
```

## Initial scoped status

```text
```


## Runtime harness v1

All variants including seven story fixtures parsed before launch. Static dist servers bind loopback ephemeral ports. Exact request allowlist is in the handler; unknown requests abort. All mutations synthetic in-memory. Actor refresh uses synthetic window visibilitychange, not native focus.

```js
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K18g-admin-practitioner-shell.md',fence=String.fromCharCode(96).repeat(3);
const previous=await fs.readFile(report,'utf8');
const old=[...previous.matchAll(/<!-- K18g-ledger (.+) -->/g)].flatMap(m=>JSON.parse(m[1]).outcomes);
const done=new Set(old.filter(x=>x.status==='PASS').map(x=>x.name));
const source=await fs.readFile('apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.stories.js','utf8');
const fixtureCode=source.slice(source.indexOf('function fixtures('),source.indexOf('function seed('));
const storyData=new Function('C','const {AccountResponse,PractitionerProfileResponse,PractitionerDetailsResponse,PractitionerScheduleResponse,PublicationResponse,ActivityListResponse,ServiceListResponse}=C;\n'+fixtureCode+'\nreturn ["loaded","pending","failure","invalid","denied","readonly","long"].map((v,i)=>fixtures(v,i+1));')(C);
const uid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const actor1=uid(1),actor2=uid(2),accountA=uid(11),accountB=uid(12),profileA=uid(21),profileB=uid(22);
const city=C.GeographyCity.parse({providerPlaceId:'mock-vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'});
const nextCity=C.GeographyCity.parse({...city,providerPlaceId:'mock-khabarovsk',name:'Хабаровск',region:'Хабаровский край'});
const initialA=C.PractitionerDetailsResponse.parse({...storyData[0].details,id:profileA,name:'Анна Первый Мастер',city});
const initialB=C.PractitionerDetailsResponse.parse({...initialA,id:profileB,name:'Борис Второй Мастер'});
const longDetails=C.PractitionerDetailsResponse.parse({...storyData[6].details,id:profileA});
const readonlyDetails=C.PractitionerDetailsResponse.parse({...initialA,editable:false});
const nullDetails=C.PractitionerDetailsResponse.parse({...initialA,city:null});
const pub=C.PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const activities=C.ActivityListResponse.parse({items:storyData[0].options.activities});
const services=C.ServiceListResponse.parse({items:storyData[0].options.services});
const cityResults=C.CityListResponse.parse({items:[{city:nextCity,selectionToken:'synthetic-city-token'}]});
const accounts=C.AccountListResponse.parse({items:[{id:accountA,type:'practitioner',status:'active',email:'a@example.test'},{id:accountB,type:'practitioner',status:'active',email:'b@example.test'}],total:2});
const session=(id,type='admin')=>C.AccountResponse.parse({id,type,email:'admin@example.test',status:'active'});
const failure=C.ApiError.parse({error:{code:'MOCK_FAILURE',message:'Временная ошибка: повторите попытку'}});
const scheduleFor=d=>C.PractitionerScheduleResponse.parse({practitionerId:d.id,name:d.name,city:d.city,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1080}]}],exceptions:[]}});
for(const d of [initialA,initialB,longDetails,readonlyDetails,nullDetails]){C.PractitionerProfileResponse.parse({id:d.id,name:d.name,city:d.city});scheduleFor(d);}
for(const role of ['admin','owner','practitioner'])for(const a of [actor1,actor2])session(a,role);
const ledger={outcomes:[],requests:[],unknown:[],jsErrors:[],resourceErrors:[],metrics:[],storyIds:[],realWrites:0};
let app,sb,browser,current='',contexts=[];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
async function serve(root,spa){
 const absolute=path.resolve(root);
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   let file=path.join(absolute,pathname==='/'?'index.html':pathname);
   if(!file.startsWith(absolute+path.sep))throw new Error('Invalid path');
   try{if(!(await fs.stat(file)).isFile())throw new Error('not file');}
   catch{if(!spa||path.extname(pathname)){res.writeHead(404);res.end();return;}file=path.join(absolute,'index.html');}
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream'});res.end(await fs.readFile(file));
  }catch(e){res.writeHead(500);res.end(String(e));}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<120;i++){if(await fn())return;await wait(50);}throw new Error('Timed out waiting for condition');}
async function check(name,fn){
 if(done.has(name))return;
 if(old.filter(x=>x.name===name&&x.status==='FAIL').length>=3){ledger.outcomes.push({name,status:'STOP'});return;}
 current=name;const before={u:ledger.unknown.length,j:ledger.jsErrors.length,r:ledger.resourceErrors.length};
 try{await fn();assert.equal(ledger.unknown.length,before.u);assert.equal(ledger.jsErrors.length,before.j);assert.equal(ledger.resourceErrors.length,before.r);ledger.outcomes.push({name,status:'PASS'});console.log('PASS',name);}
 catch(e){ledger.outcomes.push({name,status:'FAIL',reason:String(e)});console.log('FAIL',name,String(e));}
 finally{for(const c of contexts)await c.close();contexts=[];}
}
const routeA='/admin/accounts/'+accountA+'/practitioner',routeB='/admin/accounts/'+accountB+'/practitioner';
async function open(mode={},route=routeA,width=1440,origin=app.origin){
 const state={actor:actor1,role:'admin',data:{[profileA]:structuredClone(initialA),[profileB]:structuredClone(initialB)},resolverDelay:0,resolverFailure:false,detailsFailure:false,scheduleFailure:false,saveFailure:false,saveDelay:0,cityDelay:0,writes:[],gets:[],...mode};
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},serviceWorkers:'block',timezoneId:'UTC'});contexts.push(context);
 await context.route('**/*',async rt=>{
  const req=rt.request(),url=new URL(req.url()),method=req.method(),p=url.pathname;
  if(!p.startsWith('/api/v1/')&&!p.startsWith('/v1/')){
   if(url.origin===origin)return rt.continue();
   ledger.unknown.push({case:current,method,url:req.url()});return rt.abort();
  }
  const record={case:current,method,path:p,body:req.postDataJSON()};ledger.requests.push(record);
  const send=async(data,status=200)=>{record.status=status;await rt.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});};
  try{
   if(method==='GET')state.gets.push(p);
   if(p==='/api/v1/auth/sessions/current'&&method==='GET')return send(state.guest?failure:session(state.actor,state.role),state.guest?401:200);
   if(p==='/api/v1/admin/accounts'&&method==='GET'){C.AccountListQuery.parse(Object.fromEntries(url.searchParams));return send(accounts);}
   if(p==='/api/v1/catalogs/activities'&&method==='GET')return send(activities);
   if(p==='/api/v1/catalogs/services'&&method==='GET')return send(services);
   for(const[a,id]of Object.entries({[accountA]:profileA,[accountB]:profileB})){
    if(p==='/api/v1/admin/accounts/'+a+'/practitioner'&&method==='GET'){
     await wait(state.resolverDelay);if(state.resolverFailure)return send(failure,503);
     const d=state.data[id];return send(C.PractitionerProfileResponse.parse({id:d.id,name:d.name,city:d.city}));
    }
    if(p==='/api/v1/admin/practitioners/'+id+'/details'&&method==='GET')return send(state.detailsFailure?failure:C.PractitionerDetailsResponse.parse(state.data[id]),state.detailsFailure?503:200);
    if(p==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(pub);
    if(p==='/api/v1/admin/practitioners/'+id+'/schedule'&&method==='GET')return send(state.scheduleFailure?failure:scheduleFor(state.data[id]),state.scheduleFailure?503:200);
    if(p==='/api/v1/admin/practitioners/'+id+'/content'&&method==='PATCH'){
     const patch=C.UpdatePractitionerContentRequest.parse(record.body);state.writes.push(record);await wait(state.saveDelay);
     if(state.saveFailure)return send(failure,503);
     const d=state.data[id];state.data[id]=C.PractitionerDetailsResponse.parse({...d,...patch,contacts:{...d.contacts,...patch.contacts}});return send(state.data[id]);
    }
    if(p==='/api/v1/admin/practitioners/'+id+'/city'&&method==='PUT'){
     assert.deepEqual(C.SetPractitionerCityRequest.parse(record.body),{selectionToken:'synthetic-city-token'});state.writes.push(record);await wait(state.cityDelay);state.data[id].city=nextCity;
     return send(C.PractitionerProfileResponse.parse({id,name:state.data[id].name,city:nextCity}));
    }
   }
   if(p==='/api/v1/geography/cities/search'&&method==='POST'){C.SearchCitiesRequest.parse(record.body);state.writes.push(record);return send(cityResults);}
   throw new Error('Unexpected API request '+method+' '+p);
  }catch(e){ledger.unknown.push({case:current,method,path:p,error:String(e)});await rt.abort();}
 });
 const page=await context.newPage();page.setDefaultTimeout(8000);
 page.on('pageerror',e=>ledger.jsErrors.push({case:current,error:String(e)}));
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))ledger.resourceErrors.push({case:current,status:r.status(),url:r.url()});});
 await page.goto(origin+route);return{page,state,context};
}
const nameInput=p=>p.locator('#practitioner-name');
const cityInput=p=>p.getByRole('textbox',{name:'Поиск города',exact:true});
const saveProfile=p=>p.getByRole('button',{name:'Сохранить профиль',exact:true});
const accountsLink=p=>p.locator('main').getByRole('link',{name:'Управление аккаунтами',exact:true});
async function ready(p){await nameInput(p).waitFor();await p.getByRole('heading',{name:'Информационные часы работы',exact:true}).waitFor();await p.getByText('Страница скрыта публично',{exact:true}).waitFor();}
async function value(loc,v){await until(async()=>await loc.inputValue()===v);}
async function guardStay(p){await p.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();await p.getByRole('dialog').waitFor({state:'hidden'});}
async function guardDiscard(p){await p.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.getByRole('dialog').waitFor({state:'hidden'});}
async function layout(p,label){
 assert.equal(await p.locator('main').count(),1);assert.equal(await p.locator('h1').count(),1);
 const geometry=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert(geometry.scroll<=geometry.width+1,JSON.stringify(geometry));
 const metrics=[];
 for(const selector of ['h1','main a','main button','main input','main textarea']){
  const e=p.locator(selector).first();if(await e.count())metrics.push(await e.evaluate(el=>{const s=getComputedStyle(el);return{tag:el.tagName,font:s.fontFamily,size:s.fontSize,lineHeight:s.lineHeight,color:s.color};}));
 }
 ledger.metrics.push({label,...geometry,metrics});assert.equal(metrics[0].size,geometry.width===390?'27px':'37px');assert.equal(metrics[0].color,'rgb(36, 36, 36)');
}
try{
 app=await serve('apps/web/dist',true);sb=await serve('apps/web/dist/storybook',false);
 const index=JSON.parse(await fs.readFile('apps/web/dist/storybook/index.json','utf8'));
 const entries=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Anthropic/Admin practitioner'&&e.type==='story');assert.equal(entries.length,7);ledger.storyIds=entries.map(e=>e.id);
 browser=await chromium.launch({headless:true});
 for(const width of [1440,390])await check('actual loaded composition '+width,async()=>{
  const{page,state}=await open({},routeA,width);await ready(page);await layout(page,'actual '+width);
  assert.equal(await nameInput(page).inputValue(),initialA.name);assert(await page.getByText('09:00–18:00',{exact:true}).count());
  assert.equal(await page.locator('a[href="/admin/practitioners/'+profileA+'/schedule"]').count(),1);
  assert(state.gets.includes('/api/v1/admin/accounts/'+accountA+'/practitioner'));assert(state.gets.includes('/api/v1/admin/practitioners/'+profileA+'/details'));
  const link=accountsLink(page);await link.focus();await page.keyboard.press('Tab');assert(await page.locator('main').evaluate(e=>e.contains(document.activeElement)));
  await link.focus();assert.equal(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');assert.equal(await link.evaluate(e=>getComputedStyle(e).color),'rgb(49, 85, 207)');
  if(width===1440)await page.screenshot({path:'artifacts/anthropic-migration-0063/K18g-admin-practitioner-shell.png',fullPage:true});
 });
 for(const role of ['guest','owner','practitioner'])await check('route guard '+role,async()=>{
  const{page,state}=await open(role==='guest'?{guest:true}:{role});if(role==='guest')await page.waitForURL('**/login**');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert(state.gets.every(p=>p==='/api/v1/auth/sessions/current'));
 });
 await check('invalid target no resolver',async()=>{const{page,state}=await open({},'/admin/accounts/not-a-uuid/practitioner');await page.getByRole('heading',{name:'Профиль недоступен',exact:true}).waitFor();assert(state.gets.every(p=>p==='/api/v1/auth/sessions/current'));});
 await check('resolver pending gates children',async()=>{const{page,state}=await open({resolverDelay:1800});await page.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();assert.equal(await nameInput(page).count(),0);assert(state.gets.every(p=>p.includes('/auth/')||p.includes('/accounts/')));await ready(page);});
 await check('resolver error retry',async()=>{
  const{page,state}=await open({resolverFailure:true});await page.getByRole('alert').filter({hasText:'Не удалось загрузить профиль мастера'}).waitFor();assert.equal(await nameInput(page).count(),0);assert(state.gets.every(p=>p.includes('/auth/')||p.includes('/accounts/')));
  const retry=page.getByRole('button',{name:'Повторить',exact:true});ledger.metrics.push({label:'retry',metrics:await retry.evaluate(e=>{const s=getComputedStyle(e);return{font:s.fontFamily,size:s.fontSize,lineHeight:s.lineHeight,color:s.color};})});state.resolverFailure=false;await retry.click();await ready(page);
 });
 await check('details error leaves schedule',async()=>{const{page}=await open({detailsFailure:true});await page.getByRole('heading',{name:'Информационные часы работы',exact:true}).waitFor();await page.getByRole('alert').filter({hasText:'Не удалось загрузить профиль'}).first().waitFor();assert.equal(await nameInput(page).count(),0);});
 await check('schedule error leaves content and retry',async()=>{const{page,state}=await open({scheduleFailure:true});await nameInput(page).waitFor();const alert=page.getByRole('alert').filter({hasText:'Часы работы недоступны'});await alert.waitFor();state.scheduleFailure=false;await alert.getByRole('button',{name:'Повторить',exact:true}).click();await ready(page);});
 await check('schedule link and accounts SPA',async()=>{
  const{page,state}=await open();await ready(page);await page.getByRole('link',{name:'Расписание мастера',exact:true}).click();await page.waitForURL('**/admin/practitioners/'+profileA+'/schedule');await page.getByRole('form',{name:'Расписание мастера',exact:true}).waitFor();await accountsLink(page).click();await page.waitForURL('**/admin/accounts');await page.getByRole('link',{name:'Профиль b@example.test',exact:true}).waitFor();assert.equal(state.writes.length,0);
 });
 await check('dirty city and content cancel confirm target B',async()=>{
  const{page,state}=await open();await ready(page);await nameInput(page).fill('Черновик A');await cityInput(page).fill('Вла');await accountsLink(page).click();await guardStay(page);
  assert.equal(await nameInput(page).inputValue(),'Черновик A');assert.equal(await cityInput(page).inputValue(),'Вла');
  await accountsLink(page).click();await guardDiscard(page);await page.waitForURL('**/admin/accounts');await page.getByRole('link',{name:'Профиль b@example.test',exact:true}).click();await page.waitForURL('**'+routeB);await ready(page);
  assert.equal(await nameInput(page).inputValue(),initialB.name);assert.equal(await cityInput(page).inputValue(),'');assert(state.gets.includes('/api/v1/admin/accounts/'+accountB+'/practitioner'));assert(state.gets.includes('/api/v1/admin/practitioners/'+profileB+'/details'));assert.equal(state.writes.length,0);
 });
 await check('actor switch mounted resets drafts feedback',async()=>{
  const{page,state}=await open();await ready(page);await nameInput(page).fill('Actor one draft');await cityInput(page).fill('Вла');state.actor=actor2;state.data[profileA]=C.PractitionerDetailsResponse.parse({...initialA,name:'Данные другого администратора'});await page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await value(nameInput(page),'Данные другого администратора');assert.equal(await cityInput(page).inputValue(),'');assert.equal(await page.getByText('Изменения сохранены',{exact:true}).count(),0);assert(state.gets.filter(p=>p==='/api/v1/admin/accounts/'+accountA+'/practitioner').length>=2);
 });
 await check('content failure pending success preserve city then city save preserve content',async()=>{
  const{page,state}=await open({saveFailure:true,saveDelay:500,cityDelay:400});await ready(page);await nameInput(page).fill('Изменённое имя');await cityInput(page).fill('Хабаровск');
  await saveProfile(page).click();await until(()=>saveProfile(page).isDisabled());assert.equal(state.writes.length,1);await page.getByRole('alert').filter({hasText:failure.error.message}).waitFor();assert.equal(await nameInput(page).inputValue(),'Изменённое имя');await accountsLink(page).click();await guardStay(page);
  state.saveFailure=false;await saveProfile(page).click();await page.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(state.writes.filter(x=>x.method==='PATCH').map(x=>x.body),[{name:'Изменённое имя'},{name:'Изменённое имя'}]);assert.equal(await cityInput(page).inputValue(),'Хабаровск');
  await accountsLink(page).click();await guardStay(page);await nameInput(page).fill('Независимый черновик');await page.getByRole('button',{name:'Найти город',exact:true}).click();await page.getByRole('radio').first().check();await page.getByRole('button',{name:'Сохранить город',exact:true}).click();await until(()=>page.getByRole('button',{name:'Сохранить город',exact:true}).isDisabled());await page.getByText('Город сохранён',{exact:true}).waitFor();await value(cityInput(page),'');assert.equal(await nameInput(page).inputValue(),'Независимый черновик');assert.deepEqual(state.writes.find(x=>x.method==='PUT').body,{selectionToken:'synthetic-city-token'});
  await accountsLink(page).click();await guardStay(page);await saveProfile(page).click();await page.getByText('Изменения сохранены',{exact:true}).waitFor();await until(()=>saveProfile(page).isDisabled());await accountsLink(page).click();await page.waitForURL('**/admin/accounts');assert.equal(await page.getByRole('dialog').count(),0);
  assert(state.writes.filter(x=>x.method!=='POST').every(x=>x.path.startsWith('/api/v1/admin/practitioners/'+profileA+'/')));assert.equal(state.writes.filter(x=>x.method==='PUT').length,1);assert.equal(state.writes.filter(x=>x.method==='PATCH').length,3);
 });
 await check('readonly no city editor disabled content',async()=>{const{page,state}=await open({data:{[profileA]:readonlyDetails,[profileB]:initialB}});await ready(page);assert.equal(await cityInput(page).count(),0);assert(await nameInput(page).isDisabled());assert(await saveProfile(page).isDisabled());assert.equal(state.writes.length,0);});
 await check('null city retains content and schedule',async()=>{const{page}=await open({data:{[profileA]:nullDetails,[profileB]:initialB}});await ready(page);assert(!(await nameInput(page).isDisabled()));await page.getByText('Город пока не указан',{exact:true}).waitFor();});
 for(const width of [1440,390])await check('actual long composition '+width,async()=>{const{page}=await open({data:{[profileA]:longDetails,[profileB]:initialB}},routeA,width);await ready(page);await layout(page,'actual long '+width);});
 for(const entry of entries)for(const width of [1440,390])await check('story '+entry.id+' '+width,async()=>{
  const{page}=await open({},'/iframe.html?id='+entry.id+'&viewMode=story',width,sb.origin);const root=page.locator('#storybook-root');await root.locator('h1').waitFor();
  if(entry.id.endsWith('--target-pending'))await root.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();
  else if(entry.id.endsWith('--target-failure'))await root.getByRole('alert').filter({hasText:'Не удалось загрузить профиль мастера'}).waitFor();
  else if(entry.id.endsWith('--invalid-target'))await root.getByRole('heading',{name:'Профиль недоступен'}).waitFor();
  else if(entry.id.endsWith('--denied'))await root.getByRole('heading',{name:'Доступ запрещён'}).waitFor();
  else{await nameInput(page).waitFor();await root.getByRole('heading',{name:'Информационные часы работы'}).waitFor();}
  await layout(page,entry.id+' '+width);
 });
}finally{
 for(const context of contexts)await context.close();if(browser)await browser.close();for(const s of[app,sb])if(s)await new Promise(r=>s.server.close(r));
 await fs.appendFile(report,'\n\n## Browser run '+new Date().toISOString()+'\n\n'+ledger.outcomes.map(x=>'- '+x.status+': '+x.name+(x.reason?' — '+x.reason:'')).join('\n')+'\n\n'+fence+'json\n'+JSON.stringify(ledger,null,2)+'\n'+fence+'\n<!-- K18g-ledger '+JSON.stringify(ledger)+' -->\n');
 console.log(JSON.stringify({outcomes:ledger.outcomes,unknown:ledger.unknown,jsErrors:ledger.jsErrors,resourceErrors:ledger.resourceErrors}));
}
```


Run1 bootstrap stopped before browser: ledger regex matched its own code literal. Corrected to whole-line anchored marker. No test cases executed; source unchanged.

## Runtime harness v2

```js
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K18g-admin-practitioner-shell.md',fence=String.fromCharCode(96).repeat(3);
const previous=await fs.readFile(report,'utf8');
const old=[...previous.matchAll(/^<!-- K18g-ledger (.+) -->$/gm)].flatMap(m=>JSON.parse(m[1]).outcomes);
const done=new Set(old.filter(x=>x.status==='PASS').map(x=>x.name));
const source=await fs.readFile('apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.stories.js','utf8');
const fixtureCode=source.slice(source.indexOf('function fixtures('),source.indexOf('function seed('));
const storyData=new Function('C','const {AccountResponse,PractitionerProfileResponse,PractitionerDetailsResponse,PractitionerScheduleResponse,PublicationResponse,ActivityListResponse,ServiceListResponse}=C;\n'+fixtureCode+'\nreturn ["loaded","pending","failure","invalid","denied","readonly","long"].map((v,i)=>fixtures(v,i+1));')(C);
const uid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const actor1=uid(1),actor2=uid(2),accountA=uid(11),accountB=uid(12),profileA=uid(21),profileB=uid(22);
const city=C.GeographyCity.parse({providerPlaceId:'mock-vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'});
const nextCity=C.GeographyCity.parse({...city,providerPlaceId:'mock-khabarovsk',name:'Хабаровск',region:'Хабаровский край'});
const initialA=C.PractitionerDetailsResponse.parse({...storyData[0].details,id:profileA,name:'Анна Первый Мастер',city});
const initialB=C.PractitionerDetailsResponse.parse({...initialA,id:profileB,name:'Борис Второй Мастер'});
const longDetails=C.PractitionerDetailsResponse.parse({...storyData[6].details,id:profileA});
const readonlyDetails=C.PractitionerDetailsResponse.parse({...initialA,editable:false});
const nullDetails=C.PractitionerDetailsResponse.parse({...initialA,city:null});
const pub=C.PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const activities=C.ActivityListResponse.parse({items:storyData[0].options.activities});
const services=C.ServiceListResponse.parse({items:storyData[0].options.services});
const cityResults=C.CityListResponse.parse({items:[{city:nextCity,selectionToken:'synthetic-city-token'}]});
const accounts=C.AccountListResponse.parse({items:[{id:accountA,type:'practitioner',status:'active',email:'a@example.test'},{id:accountB,type:'practitioner',status:'active',email:'b@example.test'}],total:2});
const session=(id,type='admin')=>C.AccountResponse.parse({id,type,email:'admin@example.test',status:'active'});
const failure=C.ApiError.parse({error:{code:'MOCK_FAILURE',message:'Временная ошибка: повторите попытку'}});
const scheduleFor=d=>C.PractitionerScheduleResponse.parse({practitionerId:d.id,name:d.name,city:d.city,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1080}]}],exceptions:[]}});
for(const d of [initialA,initialB,longDetails,readonlyDetails,nullDetails]){C.PractitionerProfileResponse.parse({id:d.id,name:d.name,city:d.city});scheduleFor(d);}
for(const role of ['admin','owner','practitioner'])for(const a of [actor1,actor2])session(a,role);
const ledger={outcomes:[],requests:[],unknown:[],jsErrors:[],resourceErrors:[],metrics:[],storyIds:[],realWrites:0};
let app,sb,browser,current='',contexts=[];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
async function serve(root,spa){
 const absolute=path.resolve(root);
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   let file=path.join(absolute,pathname==='/'?'index.html':pathname);
   if(!file.startsWith(absolute+path.sep))throw new Error('Invalid path');
   try{if(!(await fs.stat(file)).isFile())throw new Error('not file');}
   catch{if(!spa||path.extname(pathname)){res.writeHead(404);res.end();return;}file=path.join(absolute,'index.html');}
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream'});res.end(await fs.readFile(file));
  }catch(e){res.writeHead(500);res.end(String(e));}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<120;i++){if(await fn())return;await wait(50);}throw new Error('Timed out waiting for condition');}
async function check(name,fn){
 if(done.has(name))return;
 if(old.filter(x=>x.name===name&&x.status==='FAIL').length>=3){ledger.outcomes.push({name,status:'STOP'});return;}
 current=name;const before={u:ledger.unknown.length,j:ledger.jsErrors.length,r:ledger.resourceErrors.length};
 try{await fn();assert.equal(ledger.unknown.length,before.u);assert.equal(ledger.jsErrors.length,before.j);assert.equal(ledger.resourceErrors.length,before.r);ledger.outcomes.push({name,status:'PASS'});console.log('PASS',name);}
 catch(e){ledger.outcomes.push({name,status:'FAIL',reason:String(e)});console.log('FAIL',name,String(e));}
 finally{for(const c of contexts)await c.close();contexts=[];}
}
const routeA='/admin/accounts/'+accountA+'/practitioner',routeB='/admin/accounts/'+accountB+'/practitioner';
async function open(mode={},route=routeA,width=1440,origin=app.origin){
 const state={actor:actor1,role:'admin',data:{[profileA]:structuredClone(initialA),[profileB]:structuredClone(initialB)},resolverDelay:0,resolverFailure:false,detailsFailure:false,scheduleFailure:false,saveFailure:false,saveDelay:0,cityDelay:0,writes:[],gets:[],...mode};
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},serviceWorkers:'block',timezoneId:'UTC'});contexts.push(context);
 await context.route('**/*',async rt=>{
  const req=rt.request(),url=new URL(req.url()),method=req.method(),p=url.pathname;
  if(!p.startsWith('/api/v1/')&&!p.startsWith('/v1/')){
   if(url.origin===origin)return rt.continue();
   ledger.unknown.push({case:current,method,url:req.url()});return rt.abort();
  }
  const record={case:current,method,path:p,body:req.postDataJSON()};ledger.requests.push(record);
  const send=async(data,status=200)=>{record.status=status;await rt.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});};
  try{
   if(method==='GET')state.gets.push(p);
   if(p==='/api/v1/auth/sessions/current'&&method==='GET')return send(state.guest?failure:session(state.actor,state.role),state.guest?401:200);
   if(p==='/api/v1/admin/accounts'&&method==='GET'){C.AccountListQuery.parse(Object.fromEntries(url.searchParams));return send(accounts);}
   if(p==='/api/v1/catalogs/activities'&&method==='GET')return send(activities);
   if(p==='/api/v1/catalogs/services'&&method==='GET')return send(services);
   for(const[a,id]of Object.entries({[accountA]:profileA,[accountB]:profileB})){
    if(p==='/api/v1/admin/accounts/'+a+'/practitioner'&&method==='GET'){
     await wait(state.resolverDelay);if(state.resolverFailure)return send(failure,503);
     const d=state.data[id];return send(C.PractitionerProfileResponse.parse({id:d.id,name:d.name,city:d.city}));
    }
    if(p==='/api/v1/admin/practitioners/'+id+'/details'&&method==='GET')return send(state.detailsFailure?failure:C.PractitionerDetailsResponse.parse(state.data[id]),state.detailsFailure?503:200);
    if(p==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(pub);
    if(p==='/api/v1/admin/practitioners/'+id+'/schedule'&&method==='GET')return send(state.scheduleFailure?failure:scheduleFor(state.data[id]),state.scheduleFailure?503:200);
    if(p==='/api/v1/admin/practitioners/'+id+'/content'&&method==='PATCH'){
     const patch=C.UpdatePractitionerContentRequest.parse(record.body);state.writes.push(record);await wait(state.saveDelay);
     if(state.saveFailure)return send(failure,503);
     const d=state.data[id];state.data[id]=C.PractitionerDetailsResponse.parse({...d,...patch,contacts:{...d.contacts,...patch.contacts}});return send(state.data[id]);
    }
    if(p==='/api/v1/admin/practitioners/'+id+'/city'&&method==='PUT'){
     assert.deepEqual(C.SetPractitionerCityRequest.parse(record.body),{selectionToken:'synthetic-city-token'});state.writes.push(record);await wait(state.cityDelay);state.data[id].city=nextCity;
     return send(C.PractitionerProfileResponse.parse({id,name:state.data[id].name,city:nextCity}));
    }
   }
   if(p==='/api/v1/geography/cities/search'&&method==='POST'){C.SearchCitiesRequest.parse(record.body);state.writes.push(record);return send(cityResults);}
   throw new Error('Unexpected API request '+method+' '+p);
  }catch(e){ledger.unknown.push({case:current,method,path:p,error:String(e)});await rt.abort();}
 });
 const page=await context.newPage();page.setDefaultTimeout(8000);
 page.on('pageerror',e=>ledger.jsErrors.push({case:current,error:String(e)}));
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))ledger.resourceErrors.push({case:current,status:r.status(),url:r.url()});});
 await page.goto(origin+route);return{page,state,context};
}
const nameInput=p=>p.locator('#practitioner-name');
const cityInput=p=>p.getByRole('textbox',{name:'Поиск города',exact:true});
const saveProfile=p=>p.getByRole('button',{name:'Сохранить профиль',exact:true});
const accountsLink=p=>p.locator('main').getByRole('link',{name:'Управление аккаунтами',exact:true});
async function ready(p){await nameInput(p).waitFor();await p.getByRole('heading',{name:'Информационные часы работы',exact:true}).waitFor();await p.getByText('Страница скрыта публично',{exact:true}).waitFor();}
async function value(loc,v){await until(async()=>await loc.inputValue()===v);}
async function guardStay(p){await p.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();await p.getByRole('dialog').waitFor({state:'hidden'});}
async function guardDiscard(p){await p.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.getByRole('dialog').waitFor({state:'hidden'});}
async function layout(p,label){
 assert.equal(await p.locator('main').count(),1);assert.equal(await p.locator('h1').count(),1);
 const geometry=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert(geometry.scroll<=geometry.width+1,JSON.stringify(geometry));
 const metrics=[];
 for(const selector of ['h1','main a','main button','main input','main textarea']){
  const e=p.locator(selector).first();if(await e.count())metrics.push(await e.evaluate(el=>{const s=getComputedStyle(el);return{tag:el.tagName,font:s.fontFamily,size:s.fontSize,lineHeight:s.lineHeight,color:s.color};}));
 }
 ledger.metrics.push({label,...geometry,metrics});assert.equal(metrics[0].size,geometry.width===390?'27px':'37px');assert.equal(metrics[0].color,'rgb(36, 36, 36)');
}
try{
 app=await serve('apps/web/dist',true);sb=await serve('apps/web/dist/storybook',false);
 const index=JSON.parse(await fs.readFile('apps/web/dist/storybook/index.json','utf8'));
 const entries=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Anthropic/Admin practitioner'&&e.type==='story');assert.equal(entries.length,7);ledger.storyIds=entries.map(e=>e.id);
 browser=await chromium.launch({headless:true});
 for(const width of [1440,390])await check('actual loaded composition '+width,async()=>{
  const{page,state}=await open({},routeA,width);await ready(page);await layout(page,'actual '+width);
  assert.equal(await nameInput(page).inputValue(),initialA.name);assert(await page.getByText('09:00–18:00',{exact:true}).count());
  assert.equal(await page.locator('a[href="/admin/practitioners/'+profileA+'/schedule"]').count(),1);
  assert(state.gets.includes('/api/v1/admin/accounts/'+accountA+'/practitioner'));assert(state.gets.includes('/api/v1/admin/practitioners/'+profileA+'/details'));
  const link=accountsLink(page);await link.focus();await page.keyboard.press('Tab');assert(await page.locator('main').evaluate(e=>e.contains(document.activeElement)));
  await link.focus();assert.equal(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');assert.equal(await link.evaluate(e=>getComputedStyle(e).color),'rgb(49, 85, 207)');
  if(width===1440)await page.screenshot({path:'artifacts/anthropic-migration-0063/K18g-admin-practitioner-shell.png',fullPage:true});
 });
 for(const role of ['guest','owner','practitioner'])await check('route guard '+role,async()=>{
  const{page,state}=await open(role==='guest'?{guest:true}:{role});if(role==='guest')await page.waitForURL('**/login**');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert(state.gets.every(p=>p==='/api/v1/auth/sessions/current'));
 });
 await check('invalid target no resolver',async()=>{const{page,state}=await open({},'/admin/accounts/not-a-uuid/practitioner');await page.getByRole('heading',{name:'Профиль недоступен',exact:true}).waitFor();assert(state.gets.every(p=>p==='/api/v1/auth/sessions/current'));});
 await check('resolver pending gates children',async()=>{const{page,state}=await open({resolverDelay:1800});await page.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();assert.equal(await nameInput(page).count(),0);assert(state.gets.every(p=>p.includes('/auth/')||p.includes('/accounts/')));await ready(page);});
 await check('resolver error retry',async()=>{
  const{page,state}=await open({resolverFailure:true});await page.getByRole('alert').filter({hasText:'Не удалось загрузить профиль мастера'}).waitFor();assert.equal(await nameInput(page).count(),0);assert(state.gets.every(p=>p.includes('/auth/')||p.includes('/accounts/')));
  const retry=page.getByRole('button',{name:'Повторить',exact:true});ledger.metrics.push({label:'retry',metrics:await retry.evaluate(e=>{const s=getComputedStyle(e);return{font:s.fontFamily,size:s.fontSize,lineHeight:s.lineHeight,color:s.color};})});state.resolverFailure=false;await retry.click();await ready(page);
 });
 await check('details error leaves schedule',async()=>{const{page}=await open({detailsFailure:true});await page.getByRole('heading',{name:'Информационные часы работы',exact:true}).waitFor();await page.getByRole('alert').filter({hasText:'Не удалось загрузить профиль'}).first().waitFor();assert.equal(await nameInput(page).count(),0);});
 await check('schedule error leaves content and retry',async()=>{const{page,state}=await open({scheduleFailure:true});await nameInput(page).waitFor();const alert=page.getByRole('alert').filter({hasText:'Часы работы недоступны'});await alert.waitFor();state.scheduleFailure=false;await alert.getByRole('button',{name:'Повторить',exact:true}).click();await ready(page);});
 await check('schedule link and accounts SPA',async()=>{
  const{page,state}=await open();await ready(page);await page.getByRole('link',{name:'Расписание мастера',exact:true}).click();await page.waitForURL('**/admin/practitioners/'+profileA+'/schedule');await page.getByRole('form',{name:'Расписание мастера',exact:true}).waitFor();await accountsLink(page).click();await page.waitForURL('**/admin/accounts');await page.getByRole('link',{name:'Профиль b@example.test',exact:true}).waitFor();assert.equal(state.writes.length,0);
 });
 await check('dirty city and content cancel confirm target B',async()=>{
  const{page,state}=await open();await ready(page);await nameInput(page).fill('Черновик A');await cityInput(page).fill('Вла');await accountsLink(page).click();await guardStay(page);
  assert.equal(await nameInput(page).inputValue(),'Черновик A');assert.equal(await cityInput(page).inputValue(),'Вла');
  await accountsLink(page).click();await guardDiscard(page);await page.waitForURL('**/admin/accounts');await page.getByRole('link',{name:'Профиль b@example.test',exact:true}).click();await page.waitForURL('**'+routeB);await ready(page);
  assert.equal(await nameInput(page).inputValue(),initialB.name);assert.equal(await cityInput(page).inputValue(),'');assert(state.gets.includes('/api/v1/admin/accounts/'+accountB+'/practitioner'));assert(state.gets.includes('/api/v1/admin/practitioners/'+profileB+'/details'));assert.equal(state.writes.length,0);
 });
 await check('actor switch mounted resets drafts feedback',async()=>{
  const{page,state}=await open();await ready(page);await nameInput(page).fill('Actor one draft');await cityInput(page).fill('Вла');state.actor=actor2;state.data[profileA]=C.PractitionerDetailsResponse.parse({...initialA,name:'Данные другого администратора'});await page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await value(nameInput(page),'Данные другого администратора');assert.equal(await cityInput(page).inputValue(),'');assert.equal(await page.getByText('Изменения сохранены',{exact:true}).count(),0);assert(state.gets.filter(p=>p==='/api/v1/admin/accounts/'+accountA+'/practitioner').length>=2);
 });
 await check('content failure pending success preserve city then city save preserve content',async()=>{
  const{page,state}=await open({saveFailure:true,saveDelay:500,cityDelay:400});await ready(page);await nameInput(page).fill('Изменённое имя');await cityInput(page).fill('Хабаровск');
  await saveProfile(page).click();await until(()=>saveProfile(page).isDisabled());assert.equal(state.writes.length,1);await page.getByRole('alert').filter({hasText:failure.error.message}).waitFor();assert.equal(await nameInput(page).inputValue(),'Изменённое имя');await accountsLink(page).click();await guardStay(page);
  state.saveFailure=false;await saveProfile(page).click();await page.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(state.writes.filter(x=>x.method==='PATCH').map(x=>x.body),[{name:'Изменённое имя'},{name:'Изменённое имя'}]);assert.equal(await cityInput(page).inputValue(),'Хабаровск');
  await accountsLink(page).click();await guardStay(page);await nameInput(page).fill('Независимый черновик');await page.getByRole('button',{name:'Найти город',exact:true}).click();await page.getByRole('radio').first().check();await page.getByRole('button',{name:'Сохранить город',exact:true}).click();await until(()=>page.getByRole('button',{name:'Сохранить город',exact:true}).isDisabled());await page.getByText('Город сохранён',{exact:true}).waitFor();await value(cityInput(page),'');assert.equal(await nameInput(page).inputValue(),'Независимый черновик');assert.deepEqual(state.writes.find(x=>x.method==='PUT').body,{selectionToken:'synthetic-city-token'});
  await accountsLink(page).click();await guardStay(page);await saveProfile(page).click();await page.getByText('Изменения сохранены',{exact:true}).waitFor();await until(()=>saveProfile(page).isDisabled());await accountsLink(page).click();await page.waitForURL('**/admin/accounts');assert.equal(await page.getByRole('dialog').count(),0);
  assert(state.writes.filter(x=>x.method!=='POST').every(x=>x.path.startsWith('/api/v1/admin/practitioners/'+profileA+'/')));assert.equal(state.writes.filter(x=>x.method==='PUT').length,1);assert.equal(state.writes.filter(x=>x.method==='PATCH').length,3);
 });
 await check('readonly no city editor disabled content',async()=>{const{page,state}=await open({data:{[profileA]:readonlyDetails,[profileB]:initialB}});await ready(page);assert.equal(await cityInput(page).count(),0);assert(await nameInput(page).isDisabled());assert(await saveProfile(page).isDisabled());assert.equal(state.writes.length,0);});
 await check('null city retains content and schedule',async()=>{const{page}=await open({data:{[profileA]:nullDetails,[profileB]:initialB}});await ready(page);assert(!(await nameInput(page).isDisabled()));await page.getByText('Город пока не указан',{exact:true}).waitFor();});
 for(const width of [1440,390])await check('actual long composition '+width,async()=>{const{page}=await open({data:{[profileA]:longDetails,[profileB]:initialB}},routeA,width);await ready(page);await layout(page,'actual long '+width);});
 for(const entry of entries)for(const width of [1440,390])await check('story '+entry.id+' '+width,async()=>{
  const{page}=await open({},'/iframe.html?id='+entry.id+'&viewMode=story',width,sb.origin);const root=page.locator('#storybook-root');await root.locator('h1').waitFor();
  if(entry.id.endsWith('--target-pending'))await root.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();
  else if(entry.id.endsWith('--target-failure'))await root.getByRole('alert').filter({hasText:'Не удалось загрузить профиль мастера'}).waitFor();
  else if(entry.id.endsWith('--invalid-target'))await root.getByRole('heading',{name:'Профиль недоступен'}).waitFor();
  else if(entry.id.endsWith('--denied'))await root.getByRole('heading',{name:'Доступ запрещён'}).waitFor();
  else{await nameInput(page).waitFor();await root.getByRole('heading',{name:'Информационные часы работы'}).waitFor();}
  await layout(page,entry.id+' '+width);
 });
}finally{
 for(const context of contexts)await context.close();if(browser)await browser.close();for(const s of[app,sb])if(s)await new Promise(r=>s.server.close(r));
 await fs.appendFile(report,'\n\n## Browser run '+new Date().toISOString()+'\n\n'+ledger.outcomes.map(x=>'- '+x.status+': '+x.name+(x.reason?' — '+x.reason:'')).join('\n')+'\n\n'+fence+'json\n'+JSON.stringify(ledger,null,2)+'\n'+fence+'\n<!-- K18g-ledger '+JSON.stringify(ledger)+' -->\n');
 console.log(JSON.stringify({outcomes:ledger.outcomes,unknown:ledger.unknown,jsErrors:ledger.jsErrors,resourceErrors:ledger.resourceErrors}));
}
```


## Browser run 2026-11-05T11:30:16.748Z

- PASS: actual loaded composition 1440
- PASS: actual loaded composition 390
- PASS: route guard guest
- PASS: route guard owner
- PASS: route guard practitioner
- PASS: invalid target no resolver
- PASS: resolver pending gates children
- PASS: resolver error retry
- PASS: details error leaves schedule
- PASS: schedule error leaves content and retry
- PASS: schedule link and accounts SPA
- PASS: dirty city and content cancel confirm target B
- PASS: actor switch mounted resets drafts feedback
- PASS: content failure pending success preserve city then city save preserve content
- PASS: readonly no city editor disabled content
- PASS: null city retains content and schedule
- PASS: actual long composition 1440
- PASS: actual long composition 390
- FAIL: story takeroom-anthropic-admin-practitioner--loaded 1440 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--loaded 390 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--target-pending 1440 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--target-pending 390 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--target-failure 1440 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--target-failure 390 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--invalid-target 1440 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--invalid-target 390 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--denied 1440 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--denied 390 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--read-only 1440 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--read-only 390 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--long-content 1440 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1

- FAIL: story takeroom-anthropic-admin-practitioner--long-content 390 — AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

3 !== 1


```json
{
  "outcomes": [
    {
      "name": "actual loaded composition 1440",
      "status": "PASS"
    },
    {
      "name": "actual loaded composition 390",
      "status": "PASS"
    },
    {
      "name": "route guard guest",
      "status": "PASS"
    },
    {
      "name": "route guard owner",
      "status": "PASS"
    },
    {
      "name": "route guard practitioner",
      "status": "PASS"
    },
    {
      "name": "invalid target no resolver",
      "status": "PASS"
    },
    {
      "name": "resolver pending gates children",
      "status": "PASS"
    },
    {
      "name": "resolver error retry",
      "status": "PASS"
    },
    {
      "name": "details error leaves schedule",
      "status": "PASS"
    },
    {
      "name": "schedule error leaves content and retry",
      "status": "PASS"
    },
    {
      "name": "schedule link and accounts SPA",
      "status": "PASS"
    },
    {
      "name": "dirty city and content cancel confirm target B",
      "status": "PASS"
    },
    {
      "name": "actor switch mounted resets drafts feedback",
      "status": "PASS"
    },
    {
      "name": "content failure pending success preserve city then city save preserve content",
      "status": "PASS"
    },
    {
      "name": "readonly no city editor disabled content",
      "status": "PASS"
    },
    {
      "name": "null city retains content and schedule",
      "status": "PASS"
    },
    {
      "name": "actual long composition 1440",
      "status": "PASS"
    },
    {
      "name": "actual long composition 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--loaded 1440",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--loaded 390",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-pending 1440",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-pending 390",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-failure 1440",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-failure 390",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--invalid-target 1440",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--invalid-target 390",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--denied 1440",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--denied 390",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--read-only 1440",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--read-only 390",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--long-content 1440",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--long-content 390",
      "status": "FAIL",
      "reason": "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"
    }
  ],
  "requests": [
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "actual loaded composition 390",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "route guard guest",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 401
    },
    {
      "case": "route guard owner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "route guard owner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "route guard practitioner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "route guard practitioner",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "invalid target no resolver",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "invalid target no resolver",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver pending gates children",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 503
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "resolver error retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 503
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 503
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "details error leaves schedule",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 503
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 503
    },
    {
      "case": "schedule error leaves content and retry",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/admin/accounts",
      "body": null,
      "status": 200
    },
    {
      "case": "schedule link and accounts SPA",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/accounts",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000012/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000022/details",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000022/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000022/details",
      "body": null,
      "status": 200
    },
    {
      "case": "dirty city and content cancel confirm target B",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000022/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "actor switch mounted resets drafts feedback",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "PATCH",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content",
      "body": {
        "name": "Изменённое имя"
      },
      "status": 503
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "PATCH",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content",
      "body": {
        "name": "Изменённое имя"
      },
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "POST",
      "path": "/api/v1/geography/cities/search",
      "body": {
        "query": "Хабаровск"
      },
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "PUT",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/city",
      "body": {
        "selectionToken": "synthetic-city-token"
      },
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "PATCH",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content",
      "body": {
        "name": "Независимый черновик"
      },
      "status": 200
    },
    {
      "case": "content failure pending success preserve city then city save preserve content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "readonly no city editor disabled content",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "null city retains content and schedule",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 1440",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/auth/sessions/current",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/catalogs/activities",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/catalogs/services",
      "body": null,
      "status": 200
    },
    {
      "case": "actual long composition 390",
      "method": "GET",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule",
      "body": null,
      "status": 200
    }
  ],
  "unknown": [],
  "jsErrors": [],
  "resourceErrors": [],
  "metrics": [
    {
      "label": "actual 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "actual 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "retry",
      "metrics": {
        "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
        "size": "14px",
        "lineHeight": "21px",
        "color": "rgb(36, 36, 36)"
      }
    },
    {
      "label": "actual long 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "actual long 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    }
  ],
  "storyIds": [
    "takeroom-anthropic-admin-practitioner--loaded",
    "takeroom-anthropic-admin-practitioner--target-pending",
    "takeroom-anthropic-admin-practitioner--target-failure",
    "takeroom-anthropic-admin-practitioner--invalid-target",
    "takeroom-anthropic-admin-practitioner--denied",
    "takeroom-anthropic-admin-practitioner--read-only",
    "takeroom-anthropic-admin-practitioner--long-content"
  ],
  "realWrites": 0
}
```
<!-- K18g-ledger {"outcomes":[{"name":"actual loaded composition 1440","status":"PASS"},{"name":"actual loaded composition 390","status":"PASS"},{"name":"route guard guest","status":"PASS"},{"name":"route guard owner","status":"PASS"},{"name":"route guard practitioner","status":"PASS"},{"name":"invalid target no resolver","status":"PASS"},{"name":"resolver pending gates children","status":"PASS"},{"name":"resolver error retry","status":"PASS"},{"name":"details error leaves schedule","status":"PASS"},{"name":"schedule error leaves content and retry","status":"PASS"},{"name":"schedule link and accounts SPA","status":"PASS"},{"name":"dirty city and content cancel confirm target B","status":"PASS"},{"name":"actor switch mounted resets drafts feedback","status":"PASS"},{"name":"content failure pending success preserve city then city save preserve content","status":"PASS"},{"name":"readonly no city editor disabled content","status":"PASS"},{"name":"null city retains content and schedule","status":"PASS"},{"name":"actual long composition 1440","status":"PASS"},{"name":"actual long composition 390","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--loaded 1440","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--loaded 390","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--target-pending 1440","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--target-pending 390","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--target-failure 1440","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--target-failure 390","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--invalid-target 1440","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--invalid-target 390","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--denied 1440","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--denied 390","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--read-only 1440","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--read-only 390","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--long-content 1440","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"},{"name":"story takeroom-anthropic-admin-practitioner--long-content 390","status":"FAIL","reason":"AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n\n3 !== 1\n"}],"requests":[{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"actual loaded composition 1440","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"actual loaded composition 390","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"route guard guest","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":401},{"case":"route guard owner","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"route guard owner","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"route guard practitioner","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"route guard practitioner","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"invalid target no resolver","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"invalid target no resolver","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"resolver pending gates children","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":503},{"case":"resolver error retry","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"resolver error retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":503},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":503},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"details error leaves schedule","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":503},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":503},{"case":"schedule error leaves content and retry","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/admin/accounts","body":null,"status":200},{"case":"schedule link and accounts SPA","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/accounts","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000012/practitioner","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000022/details","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000022/publication","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000022/details","body":null,"status":200},{"case":"dirty city and content cancel confirm target B","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000022/schedule","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"actor switch mounted resets drafts feedback","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"PATCH","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content","body":{"name":"Изменённое имя"},"status":503},{"case":"content failure pending success preserve city then city save preserve content","method":"PATCH","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content","body":{"name":"Изменённое имя"},"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"POST","path":"/api/v1/geography/cities/search","body":{"query":"Хабаровск"},"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"PUT","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/city","body":{"selectionToken":"synthetic-city-token"},"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"PATCH","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content","body":{"name":"Независимый черновик"},"status":200},{"case":"content failure pending success preserve city then city save preserve content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"readonly no city editor disabled content","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"null city retains content and schedule","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"actual long composition 1440","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/admin/accounts/10000000-0000-4000-8000-000000000011/practitioner","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/auth/sessions/current","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/practitioners/10000000-0000-4000-8000-000000000021/publication","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/details","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/catalogs/activities","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/catalogs/services","body":null,"status":200},{"case":"actual long composition 390","method":"GET","path":"/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/schedule","body":null,"status":200}],"unknown":[],"jsErrors":[],"resourceErrors":[],"metrics":[{"label":"actual 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]},{"label":"actual 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]},{"label":"retry","metrics":{"font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(36, 36, 36)"}},{"label":"actual long 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]},{"label":"actual long 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]}],"storyIds":["takeroom-anthropic-admin-practitioner--loaded","takeroom-anthropic-admin-practitioner--target-pending","takeroom-anthropic-admin-practitioner--target-failure","takeroom-anthropic-admin-practitioner--invalid-target","takeroom-anthropic-admin-practitioner--denied","takeroom-anthropic-admin-practitioner--read-only","takeroom-anthropic-admin-practitioner--long-content"],"realWrites":0} -->


Run2: 18 actual route cases PASS; 14 story views FAIL1 because global h1 count included hidden Storybook placeholders. Corrected only harness to #storybook-root; source unchanged. Run3 skips all18 passed cases.

## Runtime harness v3

```js
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K18g-admin-practitioner-shell.md',fence=String.fromCharCode(96).repeat(3);
const previous=await fs.readFile(report,'utf8');
const old=[...previous.matchAll(/^<!-- K18g-ledger (.+) -->$/gm)].flatMap(m=>JSON.parse(m[1]).outcomes);
const done=new Set(old.filter(x=>x.status==='PASS').map(x=>x.name));
const source=await fs.readFile('apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.stories.js','utf8');
const fixtureCode=source.slice(source.indexOf('function fixtures('),source.indexOf('function seed('));
const storyData=new Function('C','const {AccountResponse,PractitionerProfileResponse,PractitionerDetailsResponse,PractitionerScheduleResponse,PublicationResponse,ActivityListResponse,ServiceListResponse}=C;\n'+fixtureCode+'\nreturn ["loaded","pending","failure","invalid","denied","readonly","long"].map((v,i)=>fixtures(v,i+1));')(C);
const uid=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const actor1=uid(1),actor2=uid(2),accountA=uid(11),accountB=uid(12),profileA=uid(21),profileB=uid(22);
const city=C.GeographyCity.parse({providerPlaceId:'mock-vladivostok',name:'Владивосток',region:'Приморский край',countryCode:'ru',timezone:'Asia/Vladivostok'});
const nextCity=C.GeographyCity.parse({...city,providerPlaceId:'mock-khabarovsk',name:'Хабаровск',region:'Хабаровский край'});
const initialA=C.PractitionerDetailsResponse.parse({...storyData[0].details,id:profileA,name:'Анна Первый Мастер',city});
const initialB=C.PractitionerDetailsResponse.parse({...initialA,id:profileB,name:'Борис Второй Мастер'});
const longDetails=C.PractitionerDetailsResponse.parse({...storyData[6].details,id:profileA});
const readonlyDetails=C.PractitionerDetailsResponse.parse({...initialA,editable:false});
const nullDetails=C.PractitionerDetailsResponse.parse({...initialA,city:null});
const pub=C.PublicationResponse.parse({published:false,closed:false,visible:false,missingRequirements:[]});
const activities=C.ActivityListResponse.parse({items:storyData[0].options.activities});
const services=C.ServiceListResponse.parse({items:storyData[0].options.services});
const cityResults=C.CityListResponse.parse({items:[{city:nextCity,selectionToken:'synthetic-city-token'}]});
const accounts=C.AccountListResponse.parse({items:[{id:accountA,type:'practitioner',status:'active',email:'a@example.test'},{id:accountB,type:'practitioner',status:'active',email:'b@example.test'}],total:2});
const session=(id,type='admin')=>C.AccountResponse.parse({id,type,email:'admin@example.test',status:'active'});
const failure=C.ApiError.parse({error:{code:'MOCK_FAILURE',message:'Временная ошибка: повторите попытку'}});
const scheduleFor=d=>C.PractitionerScheduleResponse.parse({practitionerId:d.id,name:d.name,city:d.city,schedule:{weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:1080}]}],exceptions:[]}});
for(const d of [initialA,initialB,longDetails,readonlyDetails,nullDetails]){C.PractitionerProfileResponse.parse({id:d.id,name:d.name,city:d.city});scheduleFor(d);}
for(const role of ['admin','owner','practitioner'])for(const a of [actor1,actor2])session(a,role);
const ledger={outcomes:[],requests:[],unknown:[],jsErrors:[],resourceErrors:[],metrics:[],storyIds:[],realWrites:0};
let app,sb,browser,current='',contexts=[];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
async function serve(root,spa){
 const absolute=path.resolve(root);
 const server=http.createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   let file=path.join(absolute,pathname==='/'?'index.html':pathname);
   if(!file.startsWith(absolute+path.sep))throw new Error('Invalid path');
   try{if(!(await fs.stat(file)).isFile())throw new Error('not file');}
   catch{if(!spa||path.extname(pathname)){res.writeHead(404);res.end();return;}file=path.join(absolute,'index.html');}
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream'});res.end(await fs.readFile(file));
  }catch(e){res.writeHead(500);res.end(String(e));}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<120;i++){if(await fn())return;await wait(50);}throw new Error('Timed out waiting for condition');}
async function check(name,fn){
 if(done.has(name))return;
 if(old.filter(x=>x.name===name&&x.status==='FAIL').length>=3){ledger.outcomes.push({name,status:'STOP'});return;}
 current=name;const before={u:ledger.unknown.length,j:ledger.jsErrors.length,r:ledger.resourceErrors.length};
 try{await fn();assert.equal(ledger.unknown.length,before.u);assert.equal(ledger.jsErrors.length,before.j);assert.equal(ledger.resourceErrors.length,before.r);ledger.outcomes.push({name,status:'PASS'});console.log('PASS',name);}
 catch(e){ledger.outcomes.push({name,status:'FAIL',reason:String(e)});console.log('FAIL',name,String(e));}
 finally{for(const c of contexts)await c.close();contexts=[];}
}
const routeA='/admin/accounts/'+accountA+'/practitioner',routeB='/admin/accounts/'+accountB+'/practitioner';
async function open(mode={},route=routeA,width=1440,origin=app.origin){
 const state={actor:actor1,role:'admin',data:{[profileA]:structuredClone(initialA),[profileB]:structuredClone(initialB)},resolverDelay:0,resolverFailure:false,detailsFailure:false,scheduleFailure:false,saveFailure:false,saveDelay:0,cityDelay:0,writes:[],gets:[],...mode};
 const context=await browser.newContext({viewport:{width,height:width===390?844:1000},serviceWorkers:'block',timezoneId:'UTC'});contexts.push(context);
 await context.route('**/*',async rt=>{
  const req=rt.request(),url=new URL(req.url()),method=req.method(),p=url.pathname;
  if(!p.startsWith('/api/v1/')&&!p.startsWith('/v1/')){
   if(url.origin===origin)return rt.continue();
   ledger.unknown.push({case:current,method,url:req.url()});return rt.abort();
  }
  const record={case:current,method,path:p,body:req.postDataJSON()};ledger.requests.push(record);
  const send=async(data,status=200)=>{record.status=status;await rt.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});};
  try{
   if(method==='GET')state.gets.push(p);
   if(p==='/api/v1/auth/sessions/current'&&method==='GET')return send(state.guest?failure:session(state.actor,state.role),state.guest?401:200);
   if(p==='/api/v1/admin/accounts'&&method==='GET'){C.AccountListQuery.parse(Object.fromEntries(url.searchParams));return send(accounts);}
   if(p==='/api/v1/catalogs/activities'&&method==='GET')return send(activities);
   if(p==='/api/v1/catalogs/services'&&method==='GET')return send(services);
   for(const[a,id]of Object.entries({[accountA]:profileA,[accountB]:profileB})){
    if(p==='/api/v1/admin/accounts/'+a+'/practitioner'&&method==='GET'){
     await wait(state.resolverDelay);if(state.resolverFailure)return send(failure,503);
     const d=state.data[id];return send(C.PractitionerProfileResponse.parse({id:d.id,name:d.name,city:d.city}));
    }
    if(p==='/api/v1/admin/practitioners/'+id+'/details'&&method==='GET')return send(state.detailsFailure?failure:C.PractitionerDetailsResponse.parse(state.data[id]),state.detailsFailure?503:200);
    if(p==='/api/v1/practitioners/'+id+'/publication'&&method==='GET')return send(pub);
    if(p==='/api/v1/admin/practitioners/'+id+'/schedule'&&method==='GET')return send(state.scheduleFailure?failure:scheduleFor(state.data[id]),state.scheduleFailure?503:200);
    if(p==='/api/v1/admin/practitioners/'+id+'/content'&&method==='PATCH'){
     const patch=C.UpdatePractitionerContentRequest.parse(record.body);state.writes.push(record);await wait(state.saveDelay);
     if(state.saveFailure)return send(failure,503);
     const d=state.data[id];state.data[id]=C.PractitionerDetailsResponse.parse({...d,...patch,contacts:{...d.contacts,...patch.contacts}});return send(state.data[id]);
    }
    if(p==='/api/v1/admin/practitioners/'+id+'/city'&&method==='PUT'){
     assert.deepEqual(C.SetPractitionerCityRequest.parse(record.body),{selectionToken:'synthetic-city-token'});state.writes.push(record);await wait(state.cityDelay);state.data[id].city=nextCity;
     return send(C.PractitionerProfileResponse.parse({id,name:state.data[id].name,city:nextCity}));
    }
   }
   if(p==='/api/v1/geography/cities/search'&&method==='POST'){C.SearchCitiesRequest.parse(record.body);state.writes.push(record);return send(cityResults);}
   throw new Error('Unexpected API request '+method+' '+p);
  }catch(e){ledger.unknown.push({case:current,method,path:p,error:String(e)});await rt.abort();}
 });
 const page=await context.newPage();page.setDefaultTimeout(8000);
 page.on('pageerror',e=>ledger.jsErrors.push({case:current,error:String(e)}));
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/v1/'))ledger.resourceErrors.push({case:current,status:r.status(),url:r.url()});});
 await page.goto(origin+route);return{page,state,context};
}
const nameInput=p=>p.locator('#practitioner-name');
const cityInput=p=>p.getByRole('textbox',{name:'Поиск города',exact:true});
const saveProfile=p=>p.getByRole('button',{name:'Сохранить профиль',exact:true});
const accountsLink=p=>p.locator('main').getByRole('link',{name:'Управление аккаунтами',exact:true});
async function ready(p){await nameInput(p).waitFor();await p.getByRole('heading',{name:'Информационные часы работы',exact:true}).waitFor();await p.getByText('Страница скрыта публично',{exact:true}).waitFor();}
async function value(loc,v){await until(async()=>await loc.inputValue()===v);}
async function guardStay(p){await p.getByRole('button',{name:'Остаться и продолжить',exact:true}).click();await p.getByRole('dialog').waitFor({state:'hidden'});}
async function guardDiscard(p){await p.getByRole('button',{name:'Уйти без сохранения',exact:true}).click();await p.getByRole('dialog').waitFor({state:'hidden'});}
async function layout(p,label){
 const scope=(await p.locator('#storybook-root').count())?p.locator('#storybook-root'):p;assert.equal(await scope.locator('main').count(),1);assert.equal(await scope.locator('h1').count(),1);
 const geometry=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert(geometry.scroll<=geometry.width+1,JSON.stringify(geometry));
 const metrics=[];
 for(const selector of ['h1','main a','main button','main input','main textarea']){
  const e=scope.locator(selector).first();if(await e.count())metrics.push(await e.evaluate(el=>{const s=getComputedStyle(el);return{tag:el.tagName,font:s.fontFamily,size:s.fontSize,lineHeight:s.lineHeight,color:s.color};}));
 }
 ledger.metrics.push({label,...geometry,metrics});assert.equal(metrics[0].size,geometry.width===390?'27px':'37px');assert.equal(metrics[0].color,'rgb(36, 36, 36)');
}
try{
 app=await serve('apps/web/dist',true);sb=await serve('apps/web/dist/storybook',false);
 const index=JSON.parse(await fs.readFile('apps/web/dist/storybook/index.json','utf8'));
 const entries=Object.values(index.entries).filter(e=>e.title==='TakeRoom/Anthropic/Admin practitioner'&&e.type==='story');assert.equal(entries.length,7);ledger.storyIds=entries.map(e=>e.id);
 browser=await chromium.launch({headless:true});
 for(const width of [1440,390])await check('actual loaded composition '+width,async()=>{
  const{page,state}=await open({},routeA,width);await ready(page);await layout(page,'actual '+width);
  assert.equal(await nameInput(page).inputValue(),initialA.name);assert(await page.getByText('09:00–18:00',{exact:true}).count());
  assert.equal(await page.locator('a[href="/admin/practitioners/'+profileA+'/schedule"]').count(),1);
  assert(state.gets.includes('/api/v1/admin/accounts/'+accountA+'/practitioner'));assert(state.gets.includes('/api/v1/admin/practitioners/'+profileA+'/details'));
  const link=accountsLink(page);await link.focus();await page.keyboard.press('Tab');assert(await page.locator('main').evaluate(e=>e.contains(document.activeElement)));
  await link.focus();assert.equal(await link.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');assert.equal(await link.evaluate(e=>getComputedStyle(e).color),'rgb(49, 85, 207)');
  if(width===1440)await page.screenshot({path:'artifacts/anthropic-migration-0063/K18g-admin-practitioner-shell.png',fullPage:true});
 });
 for(const role of ['guest','owner','practitioner'])await check('route guard '+role,async()=>{
  const{page,state}=await open(role==='guest'?{guest:true}:{role});if(role==='guest')await page.waitForURL('**/login**');else await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();assert(state.gets.every(p=>p==='/api/v1/auth/sessions/current'));
 });
 await check('invalid target no resolver',async()=>{const{page,state}=await open({},'/admin/accounts/not-a-uuid/practitioner');await page.getByRole('heading',{name:'Профиль недоступен',exact:true}).waitFor();assert(state.gets.every(p=>p==='/api/v1/auth/sessions/current'));});
 await check('resolver pending gates children',async()=>{const{page,state}=await open({resolverDelay:1800});await page.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();assert.equal(await nameInput(page).count(),0);assert(state.gets.every(p=>p.includes('/auth/')||p.includes('/accounts/')));await ready(page);});
 await check('resolver error retry',async()=>{
  const{page,state}=await open({resolverFailure:true});await page.getByRole('alert').filter({hasText:'Не удалось загрузить профиль мастера'}).waitFor();assert.equal(await nameInput(page).count(),0);assert(state.gets.every(p=>p.includes('/auth/')||p.includes('/accounts/')));
  const retry=page.getByRole('button',{name:'Повторить',exact:true});ledger.metrics.push({label:'retry',metrics:await retry.evaluate(e=>{const s=getComputedStyle(e);return{font:s.fontFamily,size:s.fontSize,lineHeight:s.lineHeight,color:s.color};})});state.resolverFailure=false;await retry.click();await ready(page);
 });
 await check('details error leaves schedule',async()=>{const{page}=await open({detailsFailure:true});await page.getByRole('heading',{name:'Информационные часы работы',exact:true}).waitFor();await page.getByRole('alert').filter({hasText:'Не удалось загрузить профиль'}).first().waitFor();assert.equal(await nameInput(page).count(),0);});
 await check('schedule error leaves content and retry',async()=>{const{page,state}=await open({scheduleFailure:true});await nameInput(page).waitFor();const alert=page.getByRole('alert').filter({hasText:'Часы работы недоступны'});await alert.waitFor();state.scheduleFailure=false;await alert.getByRole('button',{name:'Повторить',exact:true}).click();await ready(page);});
 await check('schedule link and accounts SPA',async()=>{
  const{page,state}=await open();await ready(page);await page.getByRole('link',{name:'Расписание мастера',exact:true}).click();await page.waitForURL('**/admin/practitioners/'+profileA+'/schedule');await page.getByRole('form',{name:'Расписание мастера',exact:true}).waitFor();await accountsLink(page).click();await page.waitForURL('**/admin/accounts');await page.getByRole('link',{name:'Профиль b@example.test',exact:true}).waitFor();assert.equal(state.writes.length,0);
 });
 await check('dirty city and content cancel confirm target B',async()=>{
  const{page,state}=await open();await ready(page);await nameInput(page).fill('Черновик A');await cityInput(page).fill('Вла');await accountsLink(page).click();await guardStay(page);
  assert.equal(await nameInput(page).inputValue(),'Черновик A');assert.equal(await cityInput(page).inputValue(),'Вла');
  await accountsLink(page).click();await guardDiscard(page);await page.waitForURL('**/admin/accounts');await page.getByRole('link',{name:'Профиль b@example.test',exact:true}).click();await page.waitForURL('**'+routeB);await ready(page);
  assert.equal(await nameInput(page).inputValue(),initialB.name);assert.equal(await cityInput(page).inputValue(),'');assert(state.gets.includes('/api/v1/admin/accounts/'+accountB+'/practitioner'));assert(state.gets.includes('/api/v1/admin/practitioners/'+profileB+'/details'));assert.equal(state.writes.length,0);
 });
 await check('actor switch mounted resets drafts feedback',async()=>{
  const{page,state}=await open();await ready(page);await nameInput(page).fill('Actor one draft');await cityInput(page).fill('Вла');state.actor=actor2;state.data[profileA]=C.PractitionerDetailsResponse.parse({...initialA,name:'Данные другого администратора'});await page.evaluate(()=>window.dispatchEvent(new Event('visibilitychange')));await value(nameInput(page),'Данные другого администратора');assert.equal(await cityInput(page).inputValue(),'');assert.equal(await page.getByText('Изменения сохранены',{exact:true}).count(),0);assert(state.gets.filter(p=>p==='/api/v1/admin/accounts/'+accountA+'/practitioner').length>=2);
 });
 await check('content failure pending success preserve city then city save preserve content',async()=>{
  const{page,state}=await open({saveFailure:true,saveDelay:500,cityDelay:400});await ready(page);await nameInput(page).fill('Изменённое имя');await cityInput(page).fill('Хабаровск');
  await saveProfile(page).click();await until(()=>saveProfile(page).isDisabled());assert.equal(state.writes.length,1);await page.getByRole('alert').filter({hasText:failure.error.message}).waitFor();assert.equal(await nameInput(page).inputValue(),'Изменённое имя');await accountsLink(page).click();await guardStay(page);
  state.saveFailure=false;await saveProfile(page).click();await page.getByText('Изменения сохранены',{exact:true}).waitFor();assert.deepEqual(state.writes.filter(x=>x.method==='PATCH').map(x=>x.body),[{name:'Изменённое имя'},{name:'Изменённое имя'}]);assert.equal(await cityInput(page).inputValue(),'Хабаровск');
  await accountsLink(page).click();await guardStay(page);await nameInput(page).fill('Независимый черновик');await page.getByRole('button',{name:'Найти город',exact:true}).click();await page.getByRole('radio').first().check();await page.getByRole('button',{name:'Сохранить город',exact:true}).click();await until(()=>page.getByRole('button',{name:'Сохранить город',exact:true}).isDisabled());await page.getByText('Город сохранён',{exact:true}).waitFor();await value(cityInput(page),'');assert.equal(await nameInput(page).inputValue(),'Независимый черновик');assert.deepEqual(state.writes.find(x=>x.method==='PUT').body,{selectionToken:'synthetic-city-token'});
  await accountsLink(page).click();await guardStay(page);await saveProfile(page).click();await page.getByText('Изменения сохранены',{exact:true}).waitFor();await until(()=>saveProfile(page).isDisabled());await accountsLink(page).click();await page.waitForURL('**/admin/accounts');assert.equal(await page.getByRole('dialog').count(),0);
  assert(state.writes.filter(x=>x.method!=='POST').every(x=>x.path.startsWith('/api/v1/admin/practitioners/'+profileA+'/')));assert.equal(state.writes.filter(x=>x.method==='PUT').length,1);assert.equal(state.writes.filter(x=>x.method==='PATCH').length,3);
 });
 await check('readonly no city editor disabled content',async()=>{const{page,state}=await open({data:{[profileA]:readonlyDetails,[profileB]:initialB}});await ready(page);assert.equal(await cityInput(page).count(),0);assert(await nameInput(page).isDisabled());assert(await saveProfile(page).isDisabled());assert.equal(state.writes.length,0);});
 await check('null city retains content and schedule',async()=>{const{page}=await open({data:{[profileA]:nullDetails,[profileB]:initialB}});await ready(page);assert(!(await nameInput(page).isDisabled()));await page.getByText('Город пока не указан',{exact:true}).waitFor();});
 for(const width of [1440,390])await check('actual long composition '+width,async()=>{const{page}=await open({data:{[profileA]:longDetails,[profileB]:initialB}},routeA,width);await ready(page);await layout(page,'actual long '+width);});
 for(const entry of entries)for(const width of [1440,390])await check('story '+entry.id+' '+width,async()=>{
  const{page}=await open({},'/iframe.html?id='+entry.id+'&viewMode=story',width,sb.origin);const root=page.locator('#storybook-root');await root.locator('h1').waitFor();
  if(entry.id.endsWith('--target-pending'))await root.getByRole('status').filter({hasText:'Загрузка профиля…'}).waitFor();
  else if(entry.id.endsWith('--target-failure'))await root.getByRole('alert').filter({hasText:'Не удалось загрузить профиль мастера'}).waitFor();
  else if(entry.id.endsWith('--invalid-target'))await root.getByRole('heading',{name:'Профиль недоступен'}).waitFor();
  else if(entry.id.endsWith('--denied'))await root.getByRole('heading',{name:'Доступ запрещён'}).waitFor();
  else{await nameInput(page).waitFor();await root.getByRole('heading',{name:'Информационные часы работы'}).waitFor();}
  await layout(page,entry.id+' '+width);
 });
}finally{
 for(const context of contexts)await context.close();if(browser)await browser.close();for(const s of[app,sb])if(s)await new Promise(r=>s.server.close(r));
 await fs.appendFile(report,'\n\n## Browser run '+new Date().toISOString()+'\n\n'+ledger.outcomes.map(x=>'- '+x.status+': '+x.name+(x.reason?' — '+x.reason:'')).join('\n')+'\n\n'+fence+'json\n'+JSON.stringify(ledger,null,2)+'\n'+fence+'\n<!-- K18g-ledger '+JSON.stringify(ledger)+' -->\n');
 console.log(JSON.stringify({outcomes:ledger.outcomes,unknown:ledger.unknown,jsErrors:ledger.jsErrors,resourceErrors:ledger.resourceErrors}));
}
```


## Browser run 2026-11-05T11:30:51.714Z

- PASS: story takeroom-anthropic-admin-practitioner--loaded 1440
- PASS: story takeroom-anthropic-admin-practitioner--loaded 390
- PASS: story takeroom-anthropic-admin-practitioner--target-pending 1440
- PASS: story takeroom-anthropic-admin-practitioner--target-pending 390
- PASS: story takeroom-anthropic-admin-practitioner--target-failure 1440
- PASS: story takeroom-anthropic-admin-practitioner--target-failure 390
- PASS: story takeroom-anthropic-admin-practitioner--invalid-target 1440
- PASS: story takeroom-anthropic-admin-practitioner--invalid-target 390
- PASS: story takeroom-anthropic-admin-practitioner--denied 1440
- PASS: story takeroom-anthropic-admin-practitioner--denied 390
- PASS: story takeroom-anthropic-admin-practitioner--read-only 1440
- PASS: story takeroom-anthropic-admin-practitioner--read-only 390
- PASS: story takeroom-anthropic-admin-practitioner--long-content 1440
- PASS: story takeroom-anthropic-admin-practitioner--long-content 390

```json
{
  "outcomes": [
    {
      "name": "story takeroom-anthropic-admin-practitioner--loaded 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--loaded 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-pending 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-pending 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-failure 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--target-failure 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--invalid-target 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--invalid-target 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--denied 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--denied 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--read-only 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--read-only 390",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--long-content 1440",
      "status": "PASS"
    },
    {
      "name": "story takeroom-anthropic-admin-practitioner--long-content 390",
      "status": "PASS"
    }
  ],
  "requests": [],
  "unknown": [],
  "jsErrors": [],
  "resourceErrors": [],
  "metrics": [
    {
      "label": "takeroom-anthropic-admin-practitioner--loaded 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--loaded 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--target-pending 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--target-pending 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--target-failure 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--target-failure 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--invalid-target 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--invalid-target 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--denied 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--denied 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--read-only 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(119, 119, 119)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(113, 113, 113)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--read-only 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(119, 119, 119)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(113, 113, 113)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--long-content 1440",
      "width": 1440,
      "scroll": 1440,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "37px",
          "lineHeight": "42.55px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    },
    {
      "label": "takeroom-anthropic-admin-practitioner--long-content 390",
      "width": 390,
      "scroll": 390,
      "metrics": [
        {
          "tag": "H1",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "27px",
          "lineHeight": "31.05px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "A",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "16px",
          "lineHeight": "24px",
          "color": "rgb(49, 85, 207)"
        },
        {
          "tag": "BUTTON",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(255, 255, 255)"
        },
        {
          "tag": "INPUT",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "14px",
          "lineHeight": "21px",
          "color": "rgb(36, 36, 36)"
        },
        {
          "tag": "TEXTAREA",
          "font": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
          "size": "15px",
          "lineHeight": "22.5px",
          "color": "rgb(36, 36, 36)"
        }
      ]
    }
  ],
  "storyIds": [
    "takeroom-anthropic-admin-practitioner--loaded",
    "takeroom-anthropic-admin-practitioner--target-pending",
    "takeroom-anthropic-admin-practitioner--target-failure",
    "takeroom-anthropic-admin-practitioner--invalid-target",
    "takeroom-anthropic-admin-practitioner--denied",
    "takeroom-anthropic-admin-practitioner--read-only",
    "takeroom-anthropic-admin-practitioner--long-content"
  ],
  "realWrites": 0
}
```
<!-- K18g-ledger {"outcomes":[{"name":"story takeroom-anthropic-admin-practitioner--loaded 1440","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--loaded 390","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--target-pending 1440","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--target-pending 390","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--target-failure 1440","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--target-failure 390","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--invalid-target 1440","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--invalid-target 390","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--denied 1440","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--denied 390","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--read-only 1440","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--read-only 390","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--long-content 1440","status":"PASS"},{"name":"story takeroom-anthropic-admin-practitioner--long-content 390","status":"PASS"}],"requests":[],"unknown":[],"jsErrors":[],"resourceErrors":[],"metrics":[{"label":"takeroom-anthropic-admin-practitioner--loaded 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--loaded 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--target-pending 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"}]},{"label":"takeroom-anthropic-admin-practitioner--target-pending 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"}]},{"label":"takeroom-anthropic-admin-practitioner--target-failure 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--target-failure 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--invalid-target 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--invalid-target 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--denied 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--denied 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--read-only 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(119, 119, 119)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(113, 113, 113)"}]},{"label":"takeroom-anthropic-admin-practitioner--read-only 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(119, 119, 119)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(113, 113, 113)"}]},{"label":"takeroom-anthropic-admin-practitioner--long-content 1440","width":1440,"scroll":1440,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"37px","lineHeight":"42.55px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]},{"label":"takeroom-anthropic-admin-practitioner--long-content 390","width":390,"scroll":390,"metrics":[{"tag":"H1","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"27px","lineHeight":"31.05px","color":"rgb(36, 36, 36)"},{"tag":"A","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"16px","lineHeight":"24px","color":"rgb(49, 85, 207)"},{"tag":"BUTTON","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(255, 255, 255)"},{"tag":"INPUT","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"14px","lineHeight":"21px","color":"rgb(36, 36, 36)"},{"tag":"TEXTAREA","font":"-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif","size":"15px","lineHeight":"22.5px","color":"rgb(36, 36, 36)"}]}],"storyIds":["takeroom-anthropic-admin-practitioner--loaded","takeroom-anthropic-admin-practitioner--target-pending","takeroom-anthropic-admin-practitioner--target-failure","takeroom-anthropic-admin-practitioner--invalid-target","takeroom-anthropic-admin-practitioner--denied","takeroom-anthropic-admin-practitioner--read-only","takeroom-anthropic-admin-practitioner--long-content"],"realWrites":0} -->


## Commands and acceptance boundaries

Common gate reused on B10 manifest583 digest `35478477fa0d8471183860e166b997a759fa7098b442637d52ab3e4889dc4116`: coordinator ran `make -C prog check`, web `pnpm --filter @app/web run build` and Storybook `pnpm --filter @app/web run storybook:build` via `make -C prog sh`. All PASS before GO_BROWSER. No competing builds. Scoped prettier via Make/Docker; scoped git diff --check PASS.

Exact inline runtime invocation (latest fenced js harness, unchanged passed cases skipped from append-only ledger):

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && python3 - <<'\''PY'\'' | make -C prog sh
from pathlib import Path
s=Path('\''prog/memory/verification/0063-K18g-admin-practitioner-shell.md'\'').read_text()
code=s.split('\''```js\n'\'')[-1].split('\''\n```'\'')[0]
print("node --input-type=module <<'\''K18G_NODE'\''\n"+code+"\nK18G_NODE")
PY'
```

Run history: run1 bootstrap regex self-match stopped before browser; run2 18 actual cases PASS, 14 story view harness FAIL1 due counting hidden Storybook h1 placeholders; run3 only those14 corrected #storybook-root views PASS. No source fix or product defect. All32 unique cases PASS; each storyview failure resolved on its second attempt. Browsers and ephemeral servers closed in finally before K14c coordinated CSS release. No passed case rerun.

Screenshot `artifacts/anthropic-migration-0063/K18g-admin-practitioner-shell.png` viewed in full via SSH base64/image: coherent desktop layout, all child sections present, visible link focus, informational hours distinct from booking availability. Runtime also passed actual loaded/long and seven stories at1440x1000/390x844 without horizontal page overflow. h1 37px/42.55px desktop,27px/31.05px mobile, #242424; link #3155cf and visible focus. Exact child/retry typography recorded in metrics under the running legacy app provider. City child font wrapper unchanged.

PASS: admin/guest/owner/practitioner guards, invalid UUID, delayed resolver gates children, resolver retry, independent details/schedule failure, actual schedule and accounts links, distinct account/profile IDs, SPA A→accounts→B with dirty cancellation/confirmation, mounted actor refresh resets both drafts, mocked content failure/pending/success exact changed patch, city selectionToken-only save/invalidation preserves content draft, clean navigation, readonly/null-city composition, full static story matrix. Public contacts rendered separately from login email; exact service minor12513/nullable duration schema and child implementation preserved, no service writes or repeated business matrix.

NOT VERIFIED / retained limits: native OS focus/unload; real backend permissions, real writes or DB invariants; an existing success feedback message across actor/target switch was not separately exercised (draft/data remount was); long resolver-error text and full child keyboard/validation matrices were not separately exercised. Story interaction/retry is represented by actual-route runtime, stories use isolated caches. These are bounded composition evidence, not overall K19 acceptance. K18 accounts/catalogs tracked in their own packages; K16 calendar/shared-grid and K19 aggregate/native limitations remain coordinator-owned. No publication destructive control or schedule PUT executed.

Protected files are independently hashed below; other source drift after browserclosed belongs to coordinated K14c and is listed rather than reverted. Final newline/trailing whitespace and hash verification uses this exact inline Node via `make -C prog sh`:

```js
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const report='memory/verification/0063-K18g-admin-practitioner-shell.md';
const text=await fs.readFile(report,'utf8');
const hash=async p=>createHash('sha256').update(await fs.readFile(p)).digest('hex');
const baseline=[...text.matchAll(/^([a-f0-9]{64})  (.+)$/gm)];
for(const[,sha,file]of baseline)assert.equal(await hash(file),sha,file);
const own=['apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx','apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.module.css','apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.stories.js'];
const manifest=JSON.parse(await fs.readFile('.cache/plan0063/B10-source-sha256.json','utf8'));
for(const file of own)assert.equal(await hash(file),manifest.files[file],file);
const coordinated=[];
for(const[file,sha]of Object.entries(manifest.files))if(await hash(file)!==sha)coordinated.push(file);
for(const file of [...own,report]){
 const content=await fs.readFile(file,'utf8');
 assert(content.endsWith('\n'),file+' final newline');
 assert(!/[ \t]+$/m.test(content),file+' trailing whitespace');
}
const runs=[...text.matchAll(/^<!-- K18g-ledger (.+) -->$/gm)].map(m=>JSON.parse(m[1]));
const passed=[...new Set(runs.flatMap(r=>r.outcomes).filter(x=>x.status==='PASS').map(x=>x.name))];
assert.equal(passed.length,32);
assert(runs.every(r=>r.unknown.length===0&&r.jsErrors.length===0&&r.resourceErrors.length===0));
const evidence={protectedFilesUnchanged:baseline.length,ownSourcesMatchB10:true,coordinatedChangesAfterBrowserClosed:coordinated,uniquePassed:passed.length,realWrites:0,unknown:0,jsErrors:0,resourceErrors:0,sourceSHA:Object.fromEntries(await Promise.all(own.map(async f=>[f,await hash(f)]))),pngSHA:await hash('artifacts/anthropic-migration-0063/K18g-admin-practitioner-shell.png'),mockRequests:runs.reduce((n,r)=>n+r.requests.length,0),mockMutations:runs.flatMap(r=>r.requests).filter(x=>x.method!=='GET').map(x=>({method:x.method,path:x.path,body:x.body,status:x.status}))};
const fence=String.fromCharCode(96).repeat(3);
await fs.appendFile(report,'\n\n## Final verification\n\n'+fence+'json\n'+JSON.stringify(evidence,null,2)+'\n'+fence+'\n');
console.log(JSON.stringify(evidence));
```


## Final verification

```json
{
  "protectedFilesUnchanged": 107,
  "ownSourcesMatchB10": true,
  "coordinatedChangesAfterBrowserClosed": [
    "apps/web/src/shared/calendar/Calendar.module.css"
  ],
  "uniquePassed": 32,
  "realWrites": 0,
  "unknown": 0,
  "jsErrors": 0,
  "resourceErrors": 0,
  "sourceSHA": {
    "apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx": "793fa328a559afcdf319be1ddacdffb993a4bf26ad0798ffe50fe8dbc3703f0a",
    "apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.module.css": "384d31e1d37e98419e7d25cfe33bf833a8451117ff1508bd1914db2fa026111f",
    "apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.stories.js": "0a7558fdbff828327b1921fe61282e7740c3ef180dca899c0c09b245e2acf67e"
  },
  "pngSHA": "20939756e89da308eb3601ed2fd7dfbab1c1f1a23e6f75906161f4fd8ab0ee13",
  "mockRequests": 166,
  "mockMutations": [
    {
      "method": "PATCH",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content",
      "body": {
        "name": "Изменённое имя"
      },
      "status": 503
    },
    {
      "method": "PATCH",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content",
      "body": {
        "name": "Изменённое имя"
      },
      "status": 200
    },
    {
      "method": "POST",
      "path": "/api/v1/geography/cities/search",
      "body": {
        "query": "Хабаровск"
      },
      "status": 200
    },
    {
      "method": "PUT",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/city",
      "body": {
        "selectionToken": "synthetic-city-token"
      },
      "status": 200
    },
    {
      "method": "PATCH",
      "path": "/api/v1/admin/practitioners/10000000-0000-4000-8000-000000000021/content",
      "body": {
        "name": "Независимый черновик"
      },
      "status": 200
    }
  ]
}
```
