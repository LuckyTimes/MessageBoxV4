# 0059 — Четыре новых каста по комментариям владельца
Status: DONE. Владелец 2026-11-04 дал явный сигнал обработки комментариев0058 и создания следующего набора.
## Результат
Четыре самостоятельные версии всех40страниц: Baseline(root), Anthropic frontend-design, Impeccable, Taste (три прежних Astra ultra). Новые21464–21468 и Cloudflare. История прежних8вариантов/аудитов сохраняется; новый набор подключается к Component Library с независимыми комментариями.
## Общий бриф
Airbnb/Apple, нейтральная основа; акцент только controls. Смысловые блоки раздельные и визуально различимы. В пространстве название/адрес/контакты и доступные слоты первыми, затем отдельные фото/описание/оборудование, карта/контакты ниже. Sticky booking справа. Бронь календарём, вне глобального поиска без самостоятельных date/time inputs; специалист может списком слотов. Единые обёртки форм и кастомные селекты. Keyboard focus только у нужных интерактивных элементов; focus-visible и доступность сохранить. Термины: Специалисты, Пространства, Услуги, Инструмент/Оборудование.
Component Library: responsive skeleton+loader, без hover prompt; клик→route modal, refresh/deep link→standalone card; кнопка «Использовать»→prompt modal+copy; общие анимации/контроль фокуса/обёртки.
## Файлы/границы
- prog/artifacts/design-feedback-2026-11-04/{baseline,anthropic,impeccable,taste}/ — новые макеты, audit, coverage, evidence.
- shared/ — Motion14.9.0 локальныйvendor+MIT, общий motion-ui; main app dependencies unchanged.
- server.mjs, Tunnel.mk, index.html/comparison.js/css, routes/public-urls, README, QA/preservation — новый preview.
- 21st-bookmarks/{catalog*,index.html,server.mjs,designs*,design-sets*,design-history*,component*} + Makefile/README — прямо заказанные поведения библиотеки и история наборов; data/auth preserve.
- memory plans/status/glossary/ADR — актуальные требования и evidence.
Все операции SSH taskstree-local, cwd /home/vladimir/Documents/TakeRoom, shell /bin/sh login=false. Node/browser только Docker/Make. Без Playbook, app/API/DB changes, commit/push.
## Приёмка
40маршрутов×4 desktop/mobile, выбор слотов/итог/формы/диалоги/keyboard/reduced-motion; component skeleton/modal URL/reload/copy/drafts/history; lint/syntax/build по scope; старые hash preserved. Auth библиотеки не менять, production comment writes дляQA не делать. Если пароль не предоставлен, честно разделять fixture UI/API и authenticated HTTP.
## Ход
- [x] Делегированы3варианта и закреплены владельцы файлов.
- [x] Выбрана и проверена по официальным docs Motion14.9.0, релиз2026-10-30 (>24h).
- [x] Новые4варианта готовы.
- [x] Библиотека/history и новые tunnels.
- [x] QA, preservation и передача ссылки.


## Итоговая приёмка
Общий URL https://friend-basement-feeling-italia.trycloudflare.com/; прямые4URL вartifact/public-urls.json. Комментарии https://sell-metals-literacy-judy.trycloudflare.com/designs?set=feedback-2026-11-04. Старыйраунд2 доступенсset=original-2026-11-04, первые4варианта21455–21458 сохранены вLAN. Общаястраница содержитhistorylinks.
- Каждыйкаст:40маршрутов×1440/390=320представлений, JS0/overflow0. Baseline11scenarios+5reviewregressions+6globalcontrolviews; Anthropic10+targetednormalmotion; Impeccable18; Taste11.
- Исправлены вновомBaseline отсутствующийoptionспециалиста, mobilegalleryпослеbuttonобёрток, согласованиетерминов; globalcitydatalist заменёнобщимcustomselect. Финальныеpreview обновлены. Предыдущиеversionfiles не менялись.
- Motion14.9.0 сMIT, registrySHA512 проверен, npmstandalonebundle побайтово совпадаетсCDN. Для корректного lint boundary пакет находитсявshared/node_modules/motion, shared/motion.js — authoredloader. Правилаlint не ослаблялись. make -C prog check PASSпослеупаковки; fourHTTPSMotionpackage smokePASS.
- Public24checks PASS:4cards/preview,routepicker,2liveframes,variantchange,release,mobile,history,16HTTPSpages; librarydeployment19HTTPchecksPASS(14anon401+5newpublic200).
- Library:catalog32scenarios+standalonemedia1440/390 PASS; legacydesigns24, history27, finalcustomcontrols/focus16 PASS; backend12new+17legacy PASS; scopedlint иmakecheckPASS. Два дополнительныхfocusedgecases приset-switch иviewerclose исправленывstage, провереныnormalMotion.
- Проверено/promoted13UIsource hashes. Каталогперезапущенодинраз черезmake stop/serve; прежнийlibrarytunnel ивходсохранены. Старые6data/authSHAнеизменны; commentsQAпишутся толькоfixture.160старых+160новыхpreview.
- Archive7480files SHA unchanged,21455–21463 всеHTTP200.
Evidence: artifact/{public-verification,preservation-after,motion-package-smoke}.json, project-check-final.log; ../21st-bookmarks/.checks/feedback-casts/{deployment-results,promotion-manifest,designs-regression-results,designs-history-results,designs-controls-results,backend-results}.json, catalog-qa/.
Границапроверок: authenticatedproductionHTTPнеисполнялся — пароль не получали/не меняли, реальныекомментариидляQAнеписали. UIAPIпроверкииспользуютstagedsources+fixturedata; фактическиразвёрнутыеsourcesсвереныSHA.
NativeImpeccableengine недоступен→documentedfallback. NativeTasteinspectorChromeнеуспешен; hairlineFAIL overrideпрямымпожеланиемсамостоятельныхграниц, WARNвaudit. Не заявлятьnativePASS.
ПриложениеTakeRoom,егоAPI/DB,основныеpackage/lockfilesне менялись. Безcommit/push. Обязательныхработпо0059нет.
