# Plan0063 — UI migration and delivery closeout

Status: Accepted for requested UI migration/delivery scope, 2026-11-05. All task agents finished their individual results. No blanket certification of every native/browser/server invariant is claimed.

## Delivered
- Application: https://licensed-downloadable-observe-swap.trycloudflare.com
- Production component Storybook: http://192.168.56.102:21477/?path=/story/takeroom-anthropic-button--primary
- Task graph: http://192.168.56.102:21475/
- TasksTree reference remains http://192.168.56.102:21476/ ; original Anthropic proposal21474 and its HTTPS are preserved.
- Frozen B12:583 source files, digest816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea, HEAD c9c47e5a2ea2ec091bc8c3db1bef7ef286f9f53f plus retained dirty/untracked implementation. No commit/push.

## Evidence accepted
- B12 make check, full make build, production Storybook build PASS. All project operations SSH taskstree-local /home/vladimir/Documents/TakeRoom on vladimir-CompName; Node/browser through Make/Docker.
- [K19a static audit](0063-K19a-static-audit.md):40 actual routes,25 original components,87 original exports (82 component variants+5 Foundation/Overview); explicit adaptations and runtime compatibility inventory.
- [K19b composition](0063-K19b-composition.md):80 distinct desktop/narrow route views accepted as68 B11 PASS plus12 affected B12 PASS; historical and final revisions kept separate. [K19e](0063-K19e-main-landmarks.md) main regression12/12GREEN, root viewed all4contact sheets. No claim of80 fresh B12 reruns.
- [K19d](0063-K19d-additional-acceptance.md): exactly authorized a5/d4/e4; LongContent390 and Pending both widths closed; saved-map Unavailable and same-DOM A→B passed. Old failures retained.
- [K19f](0063-K19f-map-recovery.md): exactly one further owner-authorized attempt5, two raw FAILs retained due erroneous additional canvas/inner-wrapper-height predicate. [Independent coordinator trace review](0063-B12.md#coordinator-evidence-review--k19f-attempt5-no-browser-rerun) inspected saved719frames/case and installed absolute-canvas CSS: required actual map/canvas dimensions stable358×450 by22ms, no page/internal horizontal overflow; replacement canvas/marker,9valid tiles,error cleared239ms. Correct PNG CRC/inflate validated. Root viewed captured states. These two product criteria accepted from original recorded evidence; raw aggregate NOT changed toPASS, no sixth attempt and no production repair.
- [K19g delivery](0063-K19g-delivery.md): new web image89a1b1cb7d939a7a2b814f06e47dddd02aa418a624dfcc6c3c8dc700b7c52129; live guest8views first-pass,12asset checks PASS, no client mutations/JS/resource/unknown failures. Runtime7app files exactly match host build; nginx50x.html base file separate. Root viewed livePNG.
- Source583/hostdist210 unchanged after delivery; protected preview GET/HEAD/body hashes and container IDs preserved. .env onlyAPP_ORIGIN changed, other-byte SHA unchanged. API sameimage66a5caa8..., DB existingcontainer/image/volume and API mapvolume preserved; existinggeography dependencies restored, tunnelrunning. No migrations/seed/reset. Normal service writes/cleanup were explicitly authorized; not claimed byte-identical data.
- Rollback oldweb tag takeroom-web:k19g-rollback-20261105 and addressed recipe retained in [bindings](0063-K19g-bindings.md).

## Retained verification boundaries
[Original open register](0063-K19a-open-checks.md) remains historical. O02/O03 closed byK19d, O04 requiredmapcriteria accepted byrecordedK19ftrace review above, O13 main fixed+verified byK19e/b, O14 delivery completedK19g. No historicalFAIL erased.
Native OS focus/session recovery and unload; K12b modifier click; K12c exact SPA target switch; K14b combined slot→POST STOP3; K14d mobileDayfocus viewport outline boundary; and real backend lifecycle/concurrency invariants remain explicitly not fully verified. Existing source/model/API behavior and narrower mocked/DOM checks are documented; these are not claimed product fixes or full integration acceptance. No new API/DB functionality or redesign to remove these boundaries was in migration scope. They do not turn the delivered UI into an assertion that every original business invariant was tested live.

Owner's «1 да / 2. да» authorized restoration/newURL/APP_ORIGIN and one mapattempt5. Both actions executed; no permission or required implementation remains pending for this bounded migration/delivery.
