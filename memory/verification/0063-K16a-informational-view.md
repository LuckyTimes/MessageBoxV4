# K16a — Informational schedule view

Host: vladimir-CompName; cwd: /home/vladimir/Documents/TakeRoom; Git root: prog.

Status: PASS. B09 shared gate passed; browser run 1 passed all 30 cases. No retries.

## Immutable baseline SHA256

Editor UI may subsequently change under coordinated K16c ownership; distinguish those changes from immutable API/model/contracts.

```text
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
dba80dcbd1b4f39c6ad6a45ec141345b45e366be54f9652af9b4d3a5e563709a  apps/web/src/features/practitioner-schedule/ui/DateExceptionsForm.tsx
86559163df8daf00718823e13ec443c9c64797e08daca64c0dbfef2ac9ae5b80  apps/web/src/features/practitioner-schedule/ui/PractitionerSchedule.module.css
e15b359b957ad38df069fdbf6d801365a4bdbf7c9f96e470995dbffdf6088cdd  apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx
437ddbe76c0eb5b811534c8832e8fabc2fc9cade9767bc9ec5de8cd93572a8b6  apps/web/src/features/practitioner-schedule/ui/TimeIntervalsFields.tsx
51061f70bc770b335984f0fc0f26fb389c851a9b0d16921b9b6109a9971834e5  apps/web/src/features/practitioner-schedule/ui/WeeklyHoursForm.tsx
031d3558f67cdd12fbe1ed1c90d4024ecd6bdd903ee69189a8eeeb7c6499cdb0  apps/web/src/features/public-associations/api/public-associations.ts
283a86629eb54e4038b90cea46307539ee0d5bf33704093199cbf8c6d832fbbb  apps/web/src/features/public-associations/index.ts
576d4e77bd96eff25eed50a0be8b10e532df463f68555883989070e693644c41  apps/web/src/features/public-associations/model/use-public-associations.ts
7988bf7810039fbd8bf2f70f8fb443aba24752fd584ac4b935c34fb9ac111543  apps/web/src/features/public-associations/ui/PublicAssociationLinks.tsx
fac01c3047e91dc4f791db165c12b9db7b14283aa709fc03ff3886bd82323660  apps/web/src/features/public-associations/ui/PublicAssociationPage.tsx
0f840db4a322cb409e972e21d6c6120ed7ecfeba68d6355ad801fe231563a4e3  apps/web/src/features/public-associations/ui/PublicAssociations.stories.js
de005afadd012439b23a1c46e91cfc60e41763e4a9b7612fd92d8f906b2b04b6  apps/web/src/features/public-associations/ui/PublicPageContent.module.css
c336f22340669d38b7baa15794e7996c86ec5dd844b41a8bd0f5cd9b81d328bd  apps/web/src/features/public-associations/ui/PublicPageContent.tsx
782762f47e04f643cc9d641ca8d3b7570a87de9515bd8d3389f8f2ad9a1d7027  apps/web/src/features/public-associations/ui/PublicPractitioner.module.css
9fc99944c488e308e8fda3c90ae42d06f06334ef9e606fa94d798640da2d5b76  apps/web/src/features/public-associations/ui/PublicPractitioner.stories.js
9be1bbdc74821407b257755f6ce395e7ce1a7efa83cc9c1585bd80dde9bdf046  apps/web/src/features/public-associations/ui/PublicPractitioner.tsx
bf43a4475b3d27a36a078ae92d3a970024a2033241406da7fee9ef23e1995c94  apps/web/src/features/public-associations/ui/PublicPractitionerContent.stories.js
32729c6013c7ad27b01dfaf3177b827350534615aeabc4fdb7a5ce77a2b6819c  apps/web/src/features/public-associations/ui/PublicPractitionerContent.tsx
33af52b1ffd5b8057e75371389926c00d20a4509840e307defe42ca499a3ab9e  apps/web/src/features/public-associations/ui/PublicPractitionerDetails.tsx
ffe19c68616fd0474b99b7c6cf3526b2956089b4f316940bf43c59b54d94ba3c  apps/web/src/features/public-associations/ui/PublicPractitionerSchedule.tsx
0802b8b69a924a24200a88247ffe50275c977846f9998bdc8aaee93d93314cb6  apps/web/src/features/view-practitioner/api/profile.ts
66f242f0273aeb3d6f0edf227104905acaa592cda76f28ebc812595eb96bd51a  apps/web/src/features/view-practitioner/index.ts
32a07c5106649663aa164ecdaa02983790da378eeffacc6bce9e8b66a1cb0ef2  apps/web/src/features/view-practitioner/model/use-profile.ts
330540c7d9594f3858504430d55c745c0dabe7b524b3cc3fe579fb9bf27f855f  apps/web/src/features/view-practitioner/ui/PractitionerDetails.module.css
6bca9616b5201f7eab1c13af6e5bf6aa81f2d0badd249215efc46d9c952ab15b  apps/web/src/features/view-practitioner/ui/PractitionerDetails.stories.js
a496cd603ca5ada458dcbd15bb1b14c323dd7b84045b5393632bb8d1e0297942  apps/web/src/features/view-practitioner/ui/PractitionerDetails.tsx
8d9ea0dea2c26ba85eb58a580b9bf9eb66c73a8fcc89a3b58180589eb4a30301  apps/web/src/pages/admin-practitioner/index.ts
78f6adc2056b5a536d7068d369505460cd275b6e0238274330fdcd2cffd3fe13  apps/web/src/pages/admin-practitioner/ui/AdminPractitionerPage.tsx
9e35bf97001ac6934e0a1e69082af217a825648d09c406dd18abf0098a556e45  apps/web/src/pages/practitioner/index.ts
af5424ff6248abab8494fd69fffcc31feb7345a0a4b1f516d41b46a06f54b761  apps/web/src/pages/practitioner/ui/PractitionerPage.module.css
6c7e4a670fdf6c785bcf386c2469e33ed5a49f09456c76e5491257b431012ef9  apps/web/src/pages/practitioner/ui/PractitionerPage.tsx
6b4088be940d0b0b116f72c4be2b237cdde0e8a7fadb5832cb84824a13141b94  apps/web/src/pages/practitioner-edit/index.ts
02fca79aec9d15bc2f0b8b587b929cd488817a08af65c0cd19cbcfe41f4d5f19  apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.module.css
fc2568f592784f464bc39753b039e303b156f4081c8109731685262f58a78c49  apps/web/src/pages/practitioner-edit/ui/PractitionerEditPage.tsx
ded5ca7377429a83862338c7a390d3007a88e9b046708920285d1f5b68bb758c  apps/web/src/pages/practitioner-schedule/index.ts
284b5545aa4ceb6d5099d77b47565e76e9c1b4163e46c32a096c7a6a8e936b82  apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx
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

## Additional search consumer baseline

```text
4bd5a33d9a05f818eec4c4a4012ca783ad219795a3991ff91531a610adcdc02a  apps/web/src/features/practitioner-search/api/search.ts
eef7567e16af6a21fa3fbaedeaf13cd0f8ae1ff5bc866be54d51db7a3d123acc  apps/web/src/features/practitioner-search/index.ts
04d0b97c2383fbd9924ca719e4036fd0bf040b6504800bd5043ef0238054c026  apps/web/src/features/practitioner-search/model/search-params.ts
07b60893f24e9a71508f6803f37ee8639953a28fa800199c6ce36f418ed9d9e1  apps/web/src/features/practitioner-search/model/use-practitioner-search.ts
caac92cb9bf80271590f6289e993df41825ce55141ceb2d0f988c6b151bc9244  apps/web/src/features/practitioner-search/model/use-public-city-search.ts
25cdb34515a48b97c965038ccc5df5c9527680a3b10481fa305d42c6a81a8a32  apps/web/src/features/practitioner-search/ui/CatalogFilters.module.css
c1e8b72685781c95f01467984d15dfc0b16e213bf5d7f81170bd36badedcb54e  apps/web/src/features/practitioner-search/ui/CatalogFilters.tsx
81d054acf7d3b207b3d5cbd0937fff781804ab0d0263cd494f676872e6483d1a  apps/web/src/features/practitioner-search/ui/PractitionerSearch.module.css
0ecee781dfdb3eb3df02b56e832c24ff0497d6232228c940ab1c4ded5b1339b6  apps/web/src/features/practitioner-search/ui/PractitionerSearch.stories.js
034a88c4539704286a559b62d42aadbfe251dfb3064fbf08b36d0cd20e917f75  apps/web/src/features/practitioner-search/ui/PractitionerSearch.tsx
44b5961ceeb8e3ab80f7772cb7e8cc4ce4fa1f8e0f3be25f0ba0e49898885c91  apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.module.css
525cca71f395f64af83d545746cc31f9576a3df12ee255aa36b4aabbd74e4d69  apps/web/src/features/practitioner-search/ui/PractitionerSearchResults.tsx
e7211cd9f1c6d518d2bfd3c9b82b8dd8a4454389508a841ff9d769b0155012e5  apps/web/src/features/practitioner-search/ui/PublicCityPicker.module.css
b0d35b9455e85ad4a85aca6d60c1902630b415b57ab227b5ddabad43771e8b16  apps/web/src/features/practitioner-search/ui/PublicCityPicker.tsx
c1c434273469ad84074ec06bc68e3024d1c6d92dd42e16f4b3105e06cb1c0da6  apps/web/src/features/practitioner-search/ui/SearchFilters.module.css
cd61ecd2e5887187ee13bb9992418b7f52a9ca8f9cc86fdd292f9b9910ce52e2  apps/web/src/features/practitioner-search/ui/SearchFilters.tsx
f7985330997a7953c99f66e76c7bc117edbe4f69d371cdeb3667aa57e045a51b  apps/web/src/features/practitioner-search/ui/SearchTimeFields.module.css
e120a04acded0c1bc75625616619ab90799ade6fc87cd04f13a316bd468d9c62  apps/web/src/features/practitioner-search/ui/SearchTimeFields.tsx
```

## Source verification

Only two view TSX, new local CSS, and additive view stories changed by K16a. Existing six editor exports and GuardedStory preserved. STORY_RELEASE sent to coordinator for K16c.

Commands (each via SSH, cd root):
- make -C prog sh with stdin pnpm exec prettier --write [four scoped source files] → PASS.
- git -C prog diff --check -- apps/web/src/features/practitioner-schedule/ui memory/verification/0063-K16a-informational-view.md → PASS.

Shared check/web/Storybook pending coordinator gate; browser pending GO.

## Browser run 1 inline script (executed)

```js
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import * as C from './packages/contracts/dist/index.js';
const report='memory/verification/0063-K16a-informational-view.md';
const actor='00000000-0000-4000-8000-000000000011',actor2='00000000-0000-4000-8000-000000000012';
const account='00000000-0000-4000-8000-000000000021',account2='00000000-0000-4000-8000-000000000022';
const id='00000000-0000-4000-8000-000000000031',id2='00000000-0000-4000-8000-000000000032';
const city={providerPlaceId:'fixture-city',name:'Москва',region:'Москва',countryCode:'ru',timezone:'Europe/Moscow'};
const partial={weekly:[{weekday:1,intervals:[{startMinute:540,endMinute:720},{startMinute:840,endMinute:1080}]}],exceptions:[{date:'2026-11-02',intervals:[]},{date:'2026-11-03',intervals:[{startMinute:600,endMinute:720},{startMinute:840,endMinute:1440}]}]};
const empty={weekly:[],exceptions:[]};
const midnight={weekly:[{weekday:1,intervals:[{startMinute:1320,endMinute:1440}]},{weekday:2,intervals:[{startMinute:0,endMinute:120}]}],exceptions:[]};
const variants={
 partial:{practitionerId:id,name:'Мария Мастер',city,schedule:partial},
 empty:{practitionerId:id,name:'Мария Мастер',city,schedule:empty},
 missing:{practitionerId:id,name:'Мария Мастер',city:null,schedule:partial},
 midnight:{practitionerId:id,name:'Мария Мастер',city,schedule:midnight},
 second:{practitionerId:id2,name:'Другой мастер',city:{...city,timezone:'Asia/Yekaterinburg'},schedule:{weekly:[{weekday:3,intervals:[{startMinute:660,endMinute:750}]}],exceptions:[]}},
 long:{practitionerId:id,name:'Мария — мастер с длинным названием профиля',city:{...city,timezone:'America/Argentina/ComodRivadavia'},schedule:{...partial,weekly:[{weekday:1,intervals:[{startMinute:0,endMinute:120},{startMinute:240,endMinute:360},{startMinute:480,endMinute:600},{startMinute:720,endMinute:840},{startMinute:960,endMinute:1080},{startMinute:1200,endMinute:1440}]}]}}
};
const details=(v)=>({id:v.practitionerId,name:v.name,city:v.city,editable:true,description:null,education:null,contacts:{phone:null,contactEmail:null,telegram:null,whatsapp:null,website:null},activities:[],services:[]});
const pub={published:false,closed:false,visible:false,missingRequirements:[]};
const err={error:{code:'UNAVAILABLE',message:'Fixture unavailable'}};
const guestErr={error:{code:'UNAUTHORIZED',message:'No fixture session'}};
const session=(role='practitioner',who=actor)=>({id:who,type:role,email:'fixture@example.test',status:'active'});
const results=[],requests=[],unknown=[],errors=[],resources=[],servers=[];
let browser;
const check=async(name,fn)=>{try{await fn();results.push({name,attempt:1,status:'PASS'});}catch(e){results.push({name,attempt:1,status:'FAIL',message:String(e)});}};
const serve=async(dir)=>{const server=createServer(async(req,res)=>{try{let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=resolve(dir,'.'+path);if(!file.startsWith(resolve(dir)+'/'))file=resolve(dir,'index.html');try{await readFile(file);}catch{file=resolve(dir,path.includes('.')?'__missing__':'index.html');}const body=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png'})[extname(file)]??'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end('missing');}});await new Promise(r=>server.listen(0,'127.0.0.1',r));servers.push(server);return 'http://127.0.0.1:'+server.address().port;};
let app,story;
async function scenario(options,run){
 const context=await browser.newContext({viewport:{width:1440,height:1000},timezoneId:'Pacific/Honolulu'});
 const page=await context.newPage();page.setDefaultTimeout(8000);
 const counts=new Map();let active=options.variant??'partial';
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&!r.url().includes('/api/'))resources.push(r.status()+' '+r.url());});
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname;
  if(u.origin!==app){unknown.push(req.method()+' '+req.url());await route.abort();return;}
  if(!path.startsWith('/api/')){await route.continue();return;}
  requests.push(req.method()+' '+path);counts.set(path,(counts.get(path)??0)+1);
  try{
   if(req.method()!=='GET')throw new Error('Unknown mutation '+req.method()+' '+path);
   let value,schema,status=200;
   const v=variants[active];
   if(path==='/api/v1/auth/sessions/current'){value=options.guest?guestErr:session(options.role??(options.admin?'admin':'practitioner'),options.actor??actor);schema=options.guest?C.ApiError:C.AccountResponse;status=options.guest?401:200;}
   else if(path==='/api/v1/admin/accounts/'+account+'/practitioner'||path==='/api/v1/admin/accounts/'+account2+'/practitioner'){
    const target=path.includes(account2)?variants.second:v;value={id:target.practitionerId,name:target.name,city:target.city};schema=C.PractitionerProfileResponse;
   }else if(path==='/api/v1/practitioners/mine/schedule'||path==='/api/v1/admin/practitioners/'+id+'/schedule'||path==='/api/v1/admin/practitioners/'+id2+'/schedule'){
    if(options.delay)await new Promise(r=>setTimeout(r,1800));
    if(options.fail&&(counts.get(path)??0)<=2){value=err;schema=C.ApiError;status=503;}
    else{value=path.includes(id2)?variants.second:v;schema=C.PractitionerScheduleResponse;}
   }else if(path==='/api/v1/practitioners/mine/details'||path==='/api/v1/admin/practitioners/'+id+'/details'||path==='/api/v1/admin/practitioners/'+id2+'/details'){
    if(options.detailsFail){value=err;schema=C.ApiError;status=503;}else{value=details(path.includes(id2)?variants.second:v);schema=C.PractitionerDetailsResponse;}
   }else if(path==='/api/v1/practitioners/'+id+'/publication'||path==='/api/v1/practitioners/'+id2+'/publication'){value=pub;schema=C.PublicationResponse;}
   else if(path==='/api/v1/catalogs/activities'){value={items:[]};schema=C.ActivityListResponse;}
   else if(path==='/api/v1/catalogs/services'){value={items:[]};schema=C.ServiceListResponse;}
   else throw new Error('Unknown endpoint '+path);
   await route.fulfill({status,contentType:'application/json',body:JSON.stringify(schema.parse(value))});
  }catch(e){unknown.push(String(e));await route.abort();}
 });
 try{
  await page.goto(app+(options.admin?'/admin/accounts/'+account+'/practitioner':'/account/profile'));
  await run(page,counts,()=>{active='second';});
 }finally{await context.close();}
}
const region=p=>p.getByRole('region',{name:'Информационные часы мастера',exact:true});
const visible=async p=>{await region(p).waitFor();};
const noOverflow=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
async function storyPage(entry,run){
 const context=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Pacific/Honolulu'});
 const page=await context.newPage();page.setDefaultTimeout(8000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)resources.push(r.status()+' '+r.url());});
 await context.route('**/*',async route=>{if(new URL(route.request().url()).origin===story&&!new URL(route.request().url()).pathname.startsWith('/api/'))await route.continue();else{unknown.push(route.request().url());await route.abort();}});
 try{await page.goto(story+'/iframe.html?id='+entry.id+'&viewMode=story');await run(page,page.locator('#storybook-root'));}finally{await context.close();}
}
try{
 for(const v of Object.values(variants)){C.PractitionerScheduleResponse.parse(v);C.PractitionerDetailsResponse.parse(details(v));C.PractitionerProfileResponse.parse({id:v.practitionerId,name:v.name,city:v.city});}
 for(const role of ['practitioner','owner','admin'])for(const who of [actor,actor2])C.AccountResponse.parse(session(role,who));
 C.PublicationResponse.parse(pub);C.ApiError.parse(err);C.ApiError.parse(guestErr);C.ActivityListResponse.parse({items:[]});C.ServiceListResponse.parse({items:[]});
 results.push({name:'all fixture variants Zod preflight',attempt:1,status:'PASS'});
 app=await serve('apps/web/dist');story=await serve('apps/web/dist/storybook');
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 await check('own loaded desktop/narrow split intervals, dates, typography and screenshot',()=>scenario({},async p=>{
  await visible(p);const r=region(p);
  assert.equal(await r.locator('li').count(),9);
  await r.getByText('09:00–12:00, 14:00–18:00',{exact:true}).waitFor();
  await r.getByText('2026-11-02',{exact:true}).waitFor();
  await r.getByText('10:00–12:00, 14:00–00:00 следующего дня',{exact:true}).waitFor();
  await r.getByText('Часовой пояс: Europe/Moscow',{exact:true}).waitFor();
  const css=await r.getByRole('heading',{level:2}).evaluate(el=>({font:getComputedStyle(el).fontSize,color:getComputedStyle(el).color}));assert.equal(css.font,'27px');assert.equal(css.color,'rgb(36, 36, 36)');
  await noOverflow(p);await r.screenshot({path:'artifacts/anthropic-migration-0063/K16a-informational-view.png'});
  await p.setViewportSize({width:390,height:844});await noOverflow(p);
 }));
 for(const options of [{},{admin:true}]) {
  const label=options.admin?'admin':'own';
  await check(label+' pending named status then loaded',()=>scenario({...options,delay:true},async p=>{await p.getByRole('status').filter({hasText:'Загрузка часов работы…'}).waitFor();await visible(p);}));
  await check(label+' failure retry via keyboard',()=>scenario({...options,fail:true},async(p,counts)=>{const alert=p.getByRole('alert').filter({hasText:'Часы работы недоступны'});await alert.waitFor();const b=alert.getByRole('button',{name:'Повторить',exact:true});await b.focus();await p.keyboard.press('Enter');await visible(p);const path=options.admin?'/api/v1/admin/practitioners/'+id+'/schedule':'/api/v1/practitioners/mine/schedule';assert.equal(counts.get(path),3);}));
 }
 for(const variant of ['empty','missing','midnight','long'])await check('own '+variant+' narrow',()=>scenario({variant},async p=>{await visible(p);await p.setViewportSize({width:390,height:844});const r=region(p);if(variant==='empty'){assert.equal(await r.getByText('Закрыто',{exact:true}).count(),7);await r.getByRole('heading',{name:'Нет исключений'}).waitFor();}if(variant==='missing')await r.getByText('Часовой пояс: город не выбран',{exact:true}).waitFor();if(variant==='midnight'){await r.getByText('22:00–00:00 следующего дня',{exact:true}).waitFor();await r.getByText('00:00–02:00',{exact:true}).waitFor();}await noOverflow(p);}));
 await check('own details failure preserves independent schedule',()=>scenario({detailsFail:true},async p=>{await visible(p);await p.getByRole('alert').filter({hasText:'Не удалось загрузить профиль'}).waitFor();}));
 await check('admin accountId resolves profileId, SPA second target',()=>scenario({admin:true},async(p,counts)=>{
  await visible(p);await noOverflow(p);await p.setViewportSize({width:390,height:844});await noOverflow(p);assert.ok(counts.has('/api/v1/admin/accounts/'+account+'/practitioner'));assert.ok(counts.has('/api/v1/admin/practitioners/'+id+'/schedule'));assert.ok(!counts.has('/api/v1/admin/practitioners/'+account+'/schedule'));
  await p.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},'/admin/accounts/'+account2+'/practitioner');
  await region(p).getByText('Часовой пояс: Asia/Yekaterinburg',{exact:true}).waitFor();await region(p).getByText('11:00–12:30',{exact:true}).waitFor();assert.equal(await region(p).getByText('09:00–12:00, 14:00–18:00',{exact:true}).count(),0);assert.ok(counts.has('/api/v1/admin/practitioners/'+id2+'/schedule'));
 }));
 await check('new actor/context isolates previous schedule',()=>scenario({actor:actor2,variant:'second'},async p=>{await visible(p);await region(p).getByText('11:00–12:30',{exact:true}).waitFor();assert.equal(await region(p).getByText('09:00–12:00, 14:00–18:00',{exact:true}).count(),0);}));
 await check('admin new actor/context isolates previous schedule',()=>scenario({admin:true,actor:actor2,variant:'second'},async p=>{await visible(p);await region(p).getByText('11:00–12:30',{exact:true}).waitFor();assert.equal(await region(p).getByText('09:00–12:00, 14:00–18:00',{exact:true}).count(),0);}));
 for(const options of [{guest:true},{role:'owner'},{admin:true,guest:true},{admin:true,role:'practitioner'}])await check('route guard '+JSON.stringify(options),()=>scenario(options,async(p,counts)=>{if(options.guest)await p.waitForURL('**/login**');else await p.getByText('Доступ запрещён',{exact:true}).waitFor();assert.equal([...counts.keys()].filter(x=>x.endsWith('/schedule')).length,0);}));
 const index=JSON.parse(await readFile('apps/web/dist/storybook/index.json','utf8'));
 const entries=Object.values(index.entries).filter(e=>e.type==='story'&&e.importPath.includes('practitioner-schedule/ui/PractitionerSchedule.stories'));
 const byName=name=>{const e=entries.find(e=>e.name===name);assert.ok(e,'Missing story '+name);return e;};
 for(const name of ['View Filled','View Empty','View Missing City','View Exceptions','View Midnight'])await check('story '+name,()=>storyPage(byName(name),async p=>{await visible(p);await noOverflow(p);}));
 for(const name of ['Pending','Missing City'])await check('editor smoke '+name,()=>storyPage(byName(name),async(p,r)=>{const inputs=r.locator('input');await inputs.first().waitFor();assert.ok(await inputs.evaluateAll(xs=>xs.every(x=>x.disabled)));assert.ok(await r.getByRole('button',{name:'Сохранить расписание'}).isDisabled());}));
 await check('editor smoke Midnight and time grid',()=>storyPage(byName('Midnight'),async(p,r)=>{const inputs=r.locator('input[type=time]');await inputs.first().waitFor();assert.equal(await inputs.nth(0).inputValue(),'22:00');assert.equal(await inputs.nth(1).inputValue(),'00:00');assert.equal(await inputs.nth(2).inputValue(),'00:00');assert.equal(await inputs.first().getAttribute('step'),'900');}));
 await check('editor smoke draft cancel then confirm',()=>storyPage(byName('Filled'),async(p,r)=>{
  const input=r.locator('input[type=time]').first();await input.fill('09:15');
  await r.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'Остаться и продолжить'}).click();assert.equal(await input.inputValue(),'09:15');
  await r.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('button',{name:'Уйти без сохранения'}).click();await p.getByRole('heading',{name:'Переход выполнен'}).waitFor();
 }));
 await check('editor smoke failed save keeps draft and guard',()=>storyPage(byName('Save Failure'),async(p,r)=>{
  const input=r.locator('input[type=time]').first();await input.fill('09:15');await r.getByRole('button',{name:'Сохранить расписание'}).click();await r.getByText('Не удалось сохранить расписание. Повторите попытку',{exact:true}).waitFor();assert.equal(await input.inputValue(),'09:15');await r.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('dialog').waitFor();
 }));
 await check('editor smoke success cleans guard',()=>storyPage(byName('Filled'),async(p,r)=>{
  await r.locator('input[type=time]').first().fill('09:15');await r.getByRole('button',{name:'Сохранить расписание'}).click();await r.getByText('Расписание сохранено',{exact:true}).waitFor();await r.getByRole('link',{name:'Проверить переход'}).click();await p.getByRole('heading',{name:'Переход выполнен'}).waitFor();assert.equal(await p.getByRole('dialog').count(),0);
 }));
 await check('network safety and JS/resources',async()=>{assert.deepEqual(unknown,[]);assert.deepEqual(errors,[]);assert.deepEqual(resources,[]);assert.ok(requests.every(r=>r.startsWith('GET ')));});
 await appendFile(report,'\nActual Storybook entries:\n\n'+JSON.stringify(entries.map(e=>({id:e.id,name:e.name})),null,2)+'\n');
}catch(e){results.push({name:'setup/aggregate',attempt:1,status:'FAIL',message:String(e)});}
finally{
 if(browser)await browser.close();
 for(const server of servers)await new Promise(r=>server.close(r));
 const ledger={run:1,results,requests:[...new Set(requests)],unknown,errors,resources,noRealWrites:requests.every(r=>r.startsWith('GET '))};
 await appendFile(report,'\n## Browser run 1 results\n\n~~~json\n'+JSON.stringify(ledger,null,2)+'\n~~~\n');console.log(JSON.stringify(ledger,null,2));
}
if(results.some(x=>x.status==='FAIL'))process.exitCode=1;
```

Actual Storybook entries:

[
  {
    "id": "takeroom-practitionerschedule--filled",
    "name": "Filled"
  },
  {
    "id": "takeroom-practitionerschedule--empty",
    "name": "Empty"
  },
  {
    "id": "takeroom-practitionerschedule--missing-city",
    "name": "Missing City"
  },
  {
    "id": "takeroom-practitionerschedule--pending",
    "name": "Pending"
  },
  {
    "id": "takeroom-practitionerschedule--save-failure",
    "name": "Save Failure"
  },
  {
    "id": "takeroom-practitionerschedule--midnight",
    "name": "Midnight"
  },
  {
    "id": "takeroom-practitionerschedule--view-filled",
    "name": "View Filled"
  },
  {
    "id": "takeroom-practitionerschedule--view-empty",
    "name": "View Empty"
  },
  {
    "id": "takeroom-practitionerschedule--view-missing-city",
    "name": "View Missing City"
  },
  {
    "id": "takeroom-practitionerschedule--view-exceptions",
    "name": "View Exceptions"
  },
  {
    "id": "takeroom-practitionerschedule--view-midnight",
    "name": "View Midnight"
  }
]

## Browser run 1 results

~~~json
{
  "run": 1,
  "results": [
    {
      "name": "all fixture variants Zod preflight",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own loaded desktop/narrow split intervals, dates, typography and screenshot",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own pending named status then loaded",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own failure retry via keyboard",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "admin pending named status then loaded",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "admin failure retry via keyboard",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own empty narrow",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own missing narrow",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own midnight narrow",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own long narrow",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "own details failure preserves independent schedule",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "admin accountId resolves profileId, SPA second target",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "new actor/context isolates previous schedule",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "admin new actor/context isolates previous schedule",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "route guard {\"guest\":true}",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "route guard {\"role\":\"owner\"}",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "route guard {\"admin\":true,\"guest\":true}",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "route guard {\"admin\":true,\"role\":\"practitioner\"}",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story View Filled",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story View Empty",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story View Missing City",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story View Exceptions",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "story View Midnight",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "editor smoke Pending",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "editor smoke Missing City",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "editor smoke Midnight and time grid",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "editor smoke draft cancel then confirm",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "editor smoke failed save keeps draft and guard",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "editor smoke success cleans guard",
      "attempt": 1,
      "status": "PASS"
    },
    {
      "name": "network safety and JS/resources",
      "attempt": 1,
      "status": "PASS"
    }
  ],
  "requests": [
    "GET /api/v1/auth/sessions/current",
    "GET /api/v1/practitioners/mine/details",
    "GET /api/v1/practitioners/mine/schedule",
    "GET /api/v1/practitioners/00000000-0000-4000-8000-000000000031/publication",
    "GET /api/v1/admin/accounts/00000000-0000-4000-8000-000000000021/practitioner",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000031/details",
    "GET /api/v1/catalogs/activities",
    "GET /api/v1/catalogs/services",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000031/schedule",
    "GET /api/v1/admin/accounts/00000000-0000-4000-8000-000000000022/practitioner",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000032/details",
    "GET /api/v1/practitioners/00000000-0000-4000-8000-000000000032/publication",
    "GET /api/v1/admin/practitioners/00000000-0000-4000-8000-000000000032/schedule"
  ],
  "unknown": [],
  "errors": [],
  "resources": [],
  "noRealWrites": true
}
~~~


## Final verification and limitations

- Host/cwd independently confirmed: vladimir-CompName, /home/vladimir/Documents/TakeRoom. Git commands use git -C prog.
- Shared coordinator gate: make -C prog check (B09 attempt 2), then make -C prog sh with stdin pnpm --filter @app/web run build and pnpm --filter @app/web run storybook:build → PASS. Evidence: .cache/plan0063/B09-check-2.log, B09-web.log, B09-storybook.log. No duplicate local check/build run.
- Browser: exact script above extracted from this report by remote Python and piped as node --input-type=module heredoc into make -C prog sh. Run 1: 30 PASS / 0 FAIL; each case attempt 1, no repeated passed cases.
- Full observed endpoint allowlist is in Browser run 1 results; all API methods GET. Requests to unknown APIs and external origins abort and enter ledger. All variants validated against actual contracts before navigation; route handler validates again. No real authentication, backend, DB fixtures or writes. Editor story callbacks are in-memory.
- Own and admin pending/error-retry and target isolation passed; admin accountId resolved to profileId, SPA second target and new actor/context passed. Own detail failure did not hide independent schedule.
- View stories use the same production InformationalSchedule. All original editor exports retained; smoke verifies pending/missing city, midnight/15-minute bindings, dirty cancel/confirm, failed save draft, successful save clean guard.
- Screenshot artifacts/anthropic-migration-0063/K16a-informational-view.png inspected by executor via SSH image transfer. Compared with artifacts/design-round4-2026-11-04/library-previews/anthropic/route-53650a22256c.jpg: same neutral typography, divided weekly rows, rounded separate exception panel. Read-only composition omits editor controls by design. Header computed font 27px/color rgb(36,36,36), desktop1440 and narrow390 no overflow. Minutes/dates preserved under Pacific/Honolulu browser timezone.
- Native unload/OS focus not tested. Full editor validation/server-error acceptance belongs to K16c, calendar to K16b; search A31 and public schedule K09 not claimed by this package. K16 overall status remains coordinator-owned.
- No model/API/contracts/shared navigation changes by K16a, no commits/push/config/dependency/router changes.

Baseline checked: 128 files; 122 identical. Coordinated K16c changes (not K16a edits):

- apps/web/src/features/practitioner-schedule/ui/DateExceptionsForm.tsx
- apps/web/src/features/practitioner-schedule/ui/PractitionerSchedule.module.css
- apps/web/src/features/practitioner-schedule/ui/PractitionerScheduleEditor.tsx
- apps/web/src/features/practitioner-schedule/ui/TimeIntervalsFields.tsx
- apps/web/src/features/practitioner-schedule/ui/WeeklyHoursForm.tsx
- apps/web/src/pages/practitioner-schedule/ui/PractitionerSchedulePage.tsx

Frozen B09 manifest verified after browser: 578/578 hashes unchanged; digest 1c571c74b4250920c7eecfba46e87744998299cf050268f91048b592245eef19.

K16a changed paths: InformationalSchedule.tsx, PractitionerScheduleView.tsx, InformationalSchedule.module.css, additive view exports in PractitionerSchedule.stories.js, this report, scoped screenshot. Source/stories handed over before frozen gate; no source changes during browser. Parent/status/graph unchanged by executor.

Final source evidence: git -C prog diff --check -- apps/web/src/features/practitioner-schedule/ui memory/verification/0063-K16a-informational-view.md → PASS; make -C prog sh with inline Node readFile newline/trailing-whitespace validation of new CSS/report → PASS. Shared logs were read; web chunk-size and Storybook module.register deprecation warnings are existing toolchain limitations, not failed gates.
