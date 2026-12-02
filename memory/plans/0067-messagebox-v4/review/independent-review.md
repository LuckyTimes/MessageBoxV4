# Независимый review пакета планирования MessageBox V4+

Дата: 2026-11-09T13:15:01+00:00.

**Вердикт: PASS — завершённый Draft для рассмотрения владельцем.** Открытых блокирующих замечаний к зафиксированной ниже ревизии нет. Это не утверждение ТЗ/ADR, не разрешение реализации и не подтверждение работоспособности продукта.

## Область и достоверность

Независимо проверены SSH host vladimir-CompName и cwd /home/vladimir/Documents/MessageBoxV4+ через taskstree-local. Прочитаны /home/vladimir/AGENTS.md, prog/AGENTS.md и применимые workflow/architecture/contracts/database/security/testing rules. Корневые target AGENTS и оба the-playbook-v3.md/the-playbook-v3.1.md отсутствуют; инструкции другого проекта не подменяли target. EMPTY шаблон не отменяет прямую planning-only постановку.

Прочитаны scope, требования, сводный аудит, семь предметных аудитов, спецификация и архитектура. Проверены все 103 задачи по JSON: зависимости, требования, capability, предметные acceptance и scopes. Соответствие всех acceptance/auditCriteria текстам 103 Markdown проверено автоматически; критические taskfiles прочитаны дополнительно вручную — provisioning/ACL, send/outbox/ingest, media/calls, SDK/iframe, migration/rollback и foundation/release.

Baseline источника из аудитов: MessageBox/worktrees/v3 SHA c5148946340d06c9549ea3a539daab723c88fad5. Target Git baseline из аудита: 5d2f32ef0ca42d7582840528a91cba08a749be0f; dirty-дельта владельца сохраняется. Reviewer не повторял построчный аудит всего source, не читал секреты/live DB, не запускал продуктовые тесты или сервисы. Единственная собственная запись — этот report.

## Замечания к промежуточным версиям и проверенное закрытие

| ID | Замечание | Закрытие в проверенной ревизии |
|---|---|---|
| R1 | D01 повторно ставил physical/logical выбор, уже решённый владельцем | specification.md:107: одна платформа confirmed, технические DB/process fences отдельно. Исторические замечания аудитов явно superseded |
| R2 | Scope tenant+actor+operation+key нарушал BE-015, допуская reuse ключа другой операцией | architecture.md:83, MB4-040: tenant+actor+key; operation в fingerprint; иной payload/operation →409, replay повторно проверяет ACL |
| R3 | Feature WRITE scope не позволял создавать schema/DTO/Nest wiring и frontend route composition; generated migrations не имели владельца | tasks/MB4-040.md:38, tasks/MB4-085.md:66: конкретные source/generated scopes, небольшие A/B milestones, сериализация shared writes, реальная HTTP/browser integration acceptance |
| R4 | Provisioning опережал owner/authz; full mapping/import опережал финальные receipt/purge/story/call schemas | tasks/MB4-024.md:15, tasks/MB4-090.md:15: owner/authz и полный schema closure в DAG; importer092 зависит от090 |
| R5 | Portability015 требовал runtime check отсутствующих apps, создаваемых позднее | tasks/MB4-015.md:60: static/dry-run; реальные foundation checks017/018/021, harness ожидает оба skeleton |
| R6 | D11–13 были в каталоге, но отсутствовали в каноническом реестре ТЗ | specification.md:117, architecture §10: реестры D01–13 согласованы; новые IDs не расширяют scope |

Замечания передавались авторам; reviewer не правил чужие файлы. После исправлений все шесть замечаний закрыты.

## Содержательная оценка

1. Все 202 audit ID включены в normative baseline ТЗ и done-when задач: UI45, BE41, CH26, INT14, OPS21, TARGET10, QA45. Полный исходный критерий входит в taskfile, а не остаётся поисковым тегом. Unsupported/partial/unknown и различия провайдеров сохранены.
2. Новый tenant получает полный сервис, owner и дополнительные доступы без клонирования чужих данных/credentials. Tenant admin и platform admin различаются; чтение переписки не следует из control-plane полномочий.
3. Исторические группы доступа, текущие memberships/роль, ownership/send policy, assignment/version/generation и embed revision не сведены к одному tenant_id. Architecture §3 предлагает shared transaction context и facade-owned locks для revoke race; окончательные lock ordering/module ownership являются D13 gate до реализации.
4. SDK/SSO, full-cabinet iframe и dialog iframe разделены в081–089. Browser не выбирает полномочия, dialog bearer не повышается до full scope. Одноразовый exchange, memory bearer, exact origin/source, replay/revoke/late-response, отдельный standalone bootstrap и SDK lifecycle включены. QA-043 ограничивает legacy dialog scope, а не новый full iframe.
5. Commit-before-ACK, durable send/provider ledgers, unknown/by-key без blind resend, immutable cutoff, privacy tombstones, provider SDK sessions/registry/SQLite/WAL, MAX device UUID и network/controller ownership сохранены. Перенос не ограничен SQL business rows или UI.
6. Migration mapping/import/rehearsal включают историю/ACL/reads/calls/media/TTL/ledgers и все schema owners. MB4-094 требует остановки ingress/egress/controllers и обращения с новыми V4 writes/tenants через проверенный reverse path либо согласованный containment/forward recovery. Restore старого snapshot с молчаливой потерей новых данных запрещён.
7. Предметные positive/negative/race/recovery критерии достаточны для следующего этапа уточнения контрактов и исполнения. Общие шаблонные шаги их не заменяют. Proposed filenames требуют уточнения по approved contracts; они не объявлены существующей реализацией.
8. Конфликты prog — contracts-only/SDK, JSON-only/media/WS, schema ownership, native provider runtime и POSIX — вынесены в decision/foundation gates. Чужая TakeRoom история не принимается за требования MessageBox.

## Документные проверки

Выполнены через прямой SSH на local с shell=/bin/sh, login=false. Python использован только для статического разбора документов и SHA-256.

- 103 уникальные задачи, 103 Markdown, 10 epics, 472 dependency edges; отсутствующих IDs и циклов 0.
- Coverage ровно202; missing/unknown0; двунаправленный capabilityCoverage соответствует task capabilities.
- FR-001–028 присутствуют и используются; D01–D13 согласованы.
- Acceptance и полный auditCriteria каждой задачи присутствуют в её Markdown, ID criteria совпадают с task capabilities.
- Task.file ссылки разрешаются в существующие taskfiles.
- Transitive gates provisioning, schema→mapping→import, maintenance/runtime→security, migration/rollback/security/live→cutover проверены.
- У всех schema-owning задач есть generatedWriteScope; SQL/snapshot/journal создаёт инструмент, не ручная правка.
- Все task statuses будущие, done/in_progress отсутствуют; implementationAuthorized/authorized/autoStart false.
- Итоговый обход DAG выполнен с memoization. Первоначальный служебный обход без memoization остановлен из-за избыточного времени и не учитывался как успешная проверка; продуктовые процессы не запускались.

## Ограничения и дальнейшие gates

D01 подтверждён только в продуктовой части. Открытые D02–D13 — предусмотренные задачи принятия решений, не PASS реализации. Для соответствующих milestone ещё нужны согласованные role/identity/IdP/contracts/module ownership/dependencies, реальные workload/RPO/RTO и безопасный operational inventory.

Реальные QR, delivery, duplex audio, migration, restore и product security tests reviewer не выполнял. Наличие исходников/test commands не доказывает runtime parity. Dashboard/browser QA выполняет координатор отдельно; этот report не выдаёт её за собственную проверку и не включает dashboard assets в snapshot.

PASS относится только к нижеприведённым bytes документов. Изменение этих файлов требует оценки дельты. Реализация, публикация SDK, deployment, migration/cutover и commit/push этим report не разрешены.

## Точная проверенная ревизия

Всего 116 файлов. SHA-256 manifest: 85567ca6a19ffe1dd723159a34ee0f5f725f0a1bf59895761805f012a3ce4b54.

Алгоритм: SHA-256 bytes каждого файла; сортировка relative path; SHA-256 UTF-8 строк «hash + два пробела + relative path + LF». Сам report в manifest не включён.

    22e037f3f20653b41a06bef214df0ed25151abb5f4f1cf7f15b2a4b4711534c2  architecture.md
    87df78e4c52a663fc298da7ff21cbbcc8b52d77e7a8b9041ce9a11b5755941e2  audit-summary.md
    b07fab98729fe3a064186af489f65d2ddc220f01ac3b4e54d1eb94f0c39e1744  audit/01-ui.md
    5e375bf74adc409146efeb4df5814255ba04cf82c39658a7b34e61a413c62805  audit/02-backend.md
    d61b49feeb946cf9416dac86af7a8b5f2134c198e46299827d8feaadec830618  audit/03-connectors.md
    3d05d94408e05f2246bc2a7cbce259c5d703e9e2140e00141570f0582b657490  audit/04-integration-security.md
    44e6f4fba1f16f720c527d2f9be3137ef0ebbaca341b0604ef0f1b7ad2547104  audit/05-data-operations.md
    07013ec42e66b62c8fb14764ebc9d8ed454ff268043652299a7c6736641dede7  audit/06-target-prog.md
    733eb436688e849412c7341e75c13ab46bdf6e59dca6fd1016ae351ccae77f68  audit/07-acceptance.md
    878897d2d18bd9fcb3bd614f9dc4117314909ad8a761954888ebba31b3cac269  audit/scope.md
    1415d15ae3acc9294b21fb7e3d78074096d126b9e3cd20d6e4f5a509e8f3e193  requirements-confirmed.md
    c6abbab4e572c2e1642e6965223db062a0b96befbefaa16d9bec384904b203ef  specification.md
    95f65fea9b8c47c44611cc5f4d17d28ec50dddabd6fe9d4de0a9d518c93e1068  tasks.json
    d7f027179fd16df4de7d6fe40a74d410da3e10e10d31765cf8333245e8938b85  tasks/MB4-001.md
    03e3d61e6fc0be87c49b436a37d5df42a3bf0debbd02413aafdb56c3b139a11f  tasks/MB4-002.md
    470ae5094e6fd9b91657edb6b36d4b1786ded16d9e2d91c51534037a11806992  tasks/MB4-003.md
    27f6248f71e90f84635c44eccc36cff00d3f3a763572a14591d6a180b5881334  tasks/MB4-004.md
    8fb1f943fc3edf2ee398e39cecd1c2e656504ba91cddbbde2188c5ad55d515b6  tasks/MB4-005.md
    68ea515407fb28b44e69e26e17fdec309b800ba40c765ced05fbb4e586e64379  tasks/MB4-006.md
    70db57cf774c3e26826eb18a5b7e5bc248366664a0505454cd2033b5857e62c2  tasks/MB4-007.md
    8a30deede5c9e1ee2aa655962a9708ae21959c7b1f745696db7a6cc60a58eafd  tasks/MB4-008.md
    887aba560ec50b142796a64b5d3586a42fac9cf25dca796bab4305d32790c4a4  tasks/MB4-009.md
    01cc8246b66e2627933655d1b8fff59cfa7a1b9a2885e8a5e8cf58ffe3abc11a  tasks/MB4-010.md
    b037b18b1d3fcf358ce2ae6f2a1a2d79bfc98ebff71354e428d773d49040aa8d  tasks/MB4-011.md
    f75455b2a21978ce1fc143c521825eb9b0e7fb4ede813c78c483016c5df9ff5c  tasks/MB4-012.md
    f288d5e93e86dec2ecdf5415705bf70cb241fe9eb94a1fad282d7fa004842b8f  tasks/MB4-013.md
    e9ac7646352e780eeccd84522015b2ea1ed4e172e8554dc3ac58a5e9973a0bcc  tasks/MB4-014.md
    56cacba64e7a14d826ea1e7b70bc918368b0b8356b533b009829575c0f6982b2  tasks/MB4-015.md
    067d67e93286f64253d63b6c92d2a56f66572f079bd0cc558b52e2f280458095  tasks/MB4-016.md
    940c48ac1ca1fd011a7e5592cf7032d16b60c0d7c954b921cef9310a847bf8ea  tasks/MB4-017.md
    a7db30d932f1dada035f0900ba266c18034bed74613118b7d599a23734122612  tasks/MB4-018.md
    7feb51bf167c753fc2321297cd620ff9b4a3989364a757195ea22cc0d6583789  tasks/MB4-019.md
    b0828891265508ea41199b01c340513666c9e608fa7bc7e26b09d01154f14076  tasks/MB4-020.md
    47a21e0bebd6c698a39c023e4cbb68d1678eabb17351fb75a8650494cdf51fd7  tasks/MB4-021.md
    f9cd8b0ca6346d23e155d07ef1aca795089d39ffe1692af59bacfdd575832c19  tasks/MB4-022.md
    8bbae40d073b9e346d276e03bd3d6433984dcb238dbed802b3b88587d3d280ad  tasks/MB4-023.md
    ed661d51512e2d8e2244adcc484d813c494688412cacdea5ecbca40677cd8e0d  tasks/MB4-024.md
    8b816abd4ed5d3f0764b4e105623af5d1764f1da0b4e1f663257092d2ddb6e34  tasks/MB4-025.md
    cb7a34491cdf4645340177bf28cc5311c2833ebc6d4b4108d568b1997ac04988  tasks/MB4-026.md
    dd504a25d745c655278b80881438b240dc7dab12efcae9e59e26cdf3b4edaa8f  tasks/MB4-027.md
    35592b1f7dcffa79081cd42e7559e4c16a4547512ea3bf4808d48f73ebc8a0af  tasks/MB4-028.md
    fd5073d22a35628dc35e10147cd36c0e2f8ef845eab3c3ef51f177f8a4b5a451  tasks/MB4-029.md
    62a8e0902116c68efe14f02e589e5cdaf2fec767f998fdf05a67537279b984f0  tasks/MB4-030.md
    75cea5f59f1755f3ffa73d91218cae58099754fe7b0bf99f20660797a47e9b22  tasks/MB4-031.md
    ea67397c19280219f9a12a88757a3401561355d386ce73297e145ec78cfdd9aa  tasks/MB4-032.md
    f260cb2c3f11203b774bfdf4fb54f6beb15b3049ba6184f7236772b8860a510f  tasks/MB4-033.md
    89a5453324d4a0235687d998c44c9df6ffc2c4b09f83d244acc170964fb109cf  tasks/MB4-034.md
    807a63c02e921e07d0d86e49bb9dcc3b987b449cee0c39c853278e36a6df8187  tasks/MB4-035.md
    afc93d5362c49b13d96a9038e029fb42cfe3df099f739eb5936333d39208fa0f  tasks/MB4-036.md
    3675c9024507621f0b00437be91ab77f6cfd1a9d1b35c88c55648f6efb2d894e  tasks/MB4-037.md
    df53449152695dc4651409ea1f327f2ecbe618930ea2430fc6cc0e32d5f84c5c  tasks/MB4-038.md
    8756399c41c5dd0415607ca8fac2830ed596deac190f542cc23d2ce4fe70c0bd  tasks/MB4-039.md
    a523dd51682bafd1a3407cd8d41573e5e1353f04d03168789b6ede2efecb5c28  tasks/MB4-040.md
    3cd9b6bd140884e6fcb0cd65e1893a02432b4c192a9b800db06e1c368b2bd822  tasks/MB4-041.md
    82f8ef195a36b4298905c0fdb38b57ae7bd25b9b90197eb0d72a055950b5a2df  tasks/MB4-042.md
    ad12e26332087254247c3e656aa26f4e420354815917e9d61f6d705c5d0d7ccd  tasks/MB4-043.md
    830074ba2ca5d59dffb5dbcdaad7c7568a33c12ce2f347a1b7aef6f1786ee305  tasks/MB4-044.md
    c9722e0398f3bdc97c6b21e9655f57d798950a758c8096c1a817749587832de9  tasks/MB4-045.md
    990ec86567032925cf0a205337acfbcfe45598efca22f870783b83f7db1df73c  tasks/MB4-046.md
    bb1a7afbf09f76ef217d7e0852b7fb55350863c0dc4b7a8868cf8c73e70f5faf  tasks/MB4-047.md
    f9e80ef05a4d5b3f28958eef1f31638fbedc472ba57e20b5ba1233acbd7bb64f  tasks/MB4-048.md
    70df5be73f022c66a50203e5e63f72d2817f4871ca0a361259d8a9605e03a708  tasks/MB4-049.md
    1826c654fd5815220bda40cf9f193d7fdfbdecc1271aace33d2924f0856def0b  tasks/MB4-050.md
    6530b4ef751ff31677533304ca6b13d0732d78672ec1564a68ab1d36fa839174  tasks/MB4-051.md
    84b98f312e1437ed276dfa3ad7c3e857df5f1c32e99393cfbcc7a37a45fed9a2  tasks/MB4-052.md
    dc433989512e5a03d90ea464dae998bb016c7a877ee94e039e2c54d83b51599c  tasks/MB4-053.md
    d20271d49295d90efa6fae8f75005b547c2f80df02f719f06a036705e3468bb9  tasks/MB4-054.md
    eb9454ae01c79323ba044723d49a583791f4b5027816ae424beb125b8f35da6e  tasks/MB4-055.md
    dfe7b42d87d68d70487a12f46401b903eaf360d6055bea02e16bac4680676096  tasks/MB4-056.md
    85f00954d2faa35d89e6d81606f7b4d135d4f84a06b012ff38316926eeb2beb1  tasks/MB4-057.md
    e59e65e70010712fd6ef37a0efca5813bba872ba9164e14cfdaf71e7297aff5d  tasks/MB4-058.md
    45bd63626cc4c14517f16286ae83f92d5ac23f99921f45f42ba5a1af89b6fc8a  tasks/MB4-059.md
    5624faeaec41da8214c9d55a97c077f80923dce6e7a3c87096b4e6634273c6cc  tasks/MB4-060.md
    e2ba87ea9e1a8b7ec6c6e1c803c0bc368b5862d4bab1993ead1a03cf84b16831  tasks/MB4-061.md
    9a5c06e8d95cb7617cc47ef7f32ac49488ab5e4faf583d03b2d722fa6fd8b07e  tasks/MB4-062.md
    ae4ef1a783ae219f3f6482a04aa3e97dcdd13ec60f09fc0fe16f964b3d2a0bf1  tasks/MB4-063.md
    20ef60bd6d98728b6606dec686d11e592c802909d68c7d48a7698bc799ea6a13  tasks/MB4-064.md
    2955261e28970cf032ccc12683d38b63e05ad394e1784bb2808c76cb1f7033f6  tasks/MB4-065.md
    411c5e437913b90cedb97ffb8b7ec3244c4dc76467ebf0698cfbac18944bd664  tasks/MB4-066.md
    67d892a91b73a8379724050c0adfcce870d376f1bc7f2bfbe7f91be2a362cd5a  tasks/MB4-067.md
    f8b1cf60f7ea812673cf8f606bfdabcf17b0bacf44f40eb146f8ee5393190b3f  tasks/MB4-068.md
    b9d4dba6e3be27464a18afd13288ffbe5c2e5bd652f200a324a47a8aaa4c504d  tasks/MB4-069.md
    3c74d71e5b83831064f636db7b5b3cafbae777257cfd8bbe4554985d7aa94b08  tasks/MB4-070.md
    eed5ac02b0bd1ead9c4cdd4b702763e8ae1216420ec17990c8ba447aa2f454be  tasks/MB4-071.md
    3c5e2d3157b5bd3b5668392ff2c1950b18672f038a2e3bfff128af612686a37e  tasks/MB4-072.md
    9caae29c214c124a4066e531993cd625174bf3e77249dbb1964cc269e2ded00b  tasks/MB4-073.md
    b59787382417ad43f1f6e8de68909a3d15a20603f1b28041d63e4c0def5cde6a  tasks/MB4-074.md
    5586bec8e9f41862d4bace672167cd3b76e70a8ff04cb239f7285bb4e7f2d370  tasks/MB4-075.md
    72c92d1b3e4d8187675b29ed00a4e28347fbc79120ce15e7b33e44f7b44631d2  tasks/MB4-076.md
    d71069795704b82a2f0ea3e7d6bb68a8bc1ff388cfcd86b0583993dd5f8c1007  tasks/MB4-077.md
    88617816312168bde75f0b856557fcc2efbd23b9b7ac342f506abf45248a252a  tasks/MB4-078.md
    4867b165e85d97f4227706ebe42168842901d0ca79beae124c62e2b6637a78f2  tasks/MB4-079.md
    c15a04b90c3853124733a1154ba650a4ad79d2866f028acf741df251b7fac7d7  tasks/MB4-080.md
    ec118306fa9c03f42281d383c94f684c392c186bdd0343ed2a8713bff0d95ae2  tasks/MB4-081.md
    7ee0de06a65fdb7f26077f1ab98cb0e2b4e4cbc5c68e78ce3fdf33537d16c004  tasks/MB4-082.md
    84fa42d3dcc8374275f785e9bbb02982f86b5d2782cbee8a1bdf8de41e169749  tasks/MB4-083.md
    584a824b604a9735ea1f9ede301897bfa99e6d0df7518d9cecf8b1c97b9c9e83  tasks/MB4-084.md
    86e34b9df1c3bc8f47a708315495752cf59551551e2a354dd152b16efbf2d3f8  tasks/MB4-085.md
    72eb63c94a0f36c275f9e5884ec14a7dcc0b1577bc869ef665d83a3f50e6eefb  tasks/MB4-086.md
    d7b979bbfd91a95334cbdcf043a26891d9c53a72d4ece16a662ebfc05b95295e  tasks/MB4-087.md
    33424c844de830a6131040ffe090e6e7e6406058136d5ac3cc53753484d8a8a2  tasks/MB4-088.md
    af23945527aede48d429fb7a9efb420233b7949b2bfbb2e2be094435dea0af72  tasks/MB4-089.md
    02cdfcfdbe7abbcbc11b3d0dffa8562081139653db29284112d411a41ec3d23b  tasks/MB4-090.md
    d43a49585688ff15a3e9f9692a5381586be7a58ff5be9e178c6933c8a77e0009  tasks/MB4-091.md
    fa54b8047127319583c82a68c3bed62ed6c3c90f92f281ff988e1ee2fc6576c0  tasks/MB4-092.md
    97e6399f83cb526e37e6faa2ad30b44c4840ef79f356c6b2750bc3da3a5fa3a0  tasks/MB4-093.md
    91d905e3e0a5489d6013e1e431dd933f4e158e1a437ce056a49818f9f7a341e9  tasks/MB4-094.md
    213c15fd6b8fcb117978e9e088551eeb193d0fda81075810cd606489d2f12535  tasks/MB4-095.md
    0d369ca4cf1c6f9a47d2692d86d8b22ca961b7b3c2f9f19abd3a6d729c8042b0  tasks/MB4-096.md
    e8961b29a01cf4edd503a59c0816d6b76bff4652949df41cb8dcded565e49eb3  tasks/MB4-097.md
    2060bff285c45d5fa85711ca5a4c363500e6f101a7a249a282e57e3860bd0000  tasks/MB4-098.md
    e021cdebb343b603f1f4318156424ed82e7f9706177c9c1e76ab8ec6f1bfad35  tasks/MB4-099.md
    f9e325f52fedc0663b1401c75311ce856f6cf6d445119cf63d2c8a8f2d9d7c48  tasks/MB4-100.md
    5c9aa6d4a2f1aa12b8ae7e7b74cd54dd4a92d5d0aca6f25b71760e46420813bb  tasks/MB4-101.md
    0132330b877fec4ed570c62aadbb89ac30747ac0c235adf7b69655d0f57d128b  tasks/MB4-102.md
    2deeea48e89215801c48ee91dd1a97d872bd3e4d2e500fd435cd2371d837bcbe  tasks/MB4-103.md
