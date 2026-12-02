# K19g delivery — PASS

Live URL: https://licensed-downloadable-observe-swap.trycloudflare.com
APP_ORIGIN equals this origin. Public deep link: https://licensed-downloadable-observe-swap.trycloudflare.com/public/locations/859d88b2-ad29-4b4c-943b-66151317e12f . Production Storybook: http://192.168.56.102:21477/?path=/story/takeroom-anthropic-button--primary .

Host vladimir-CompName, SSH cwd /home/vladimir/Documents/TakeRoom, Git/Make root prog. Owner «1 да / 2. да» and coordinator GO_DELIVERY authorize existing stack restoration, new URL/APP_ORIGIN and normal API unreferenced-map cleanup older24h; existing geography dependencies explicitly included. No reset, migrations, seeds or DB content inspection/copy. Normal PostgreSQL/API service writes are expected and authorized; no byte-identical DB claim.

Frozen B12 source583 digest816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea and all210 host web dist/Storybook files unchanged before/after. Existing check/full build/Storybook PASS reused from0063-B12.md. Only Docker web build ran. New tag digest, docker image inspect ID and actual web container Image all sha256:89a1b1cb7d939a7a2b814f06e47dddd02aa418a624dfcc6c3c8dc700b7c52129; labels exact HEAD+B12. API actual image remains sha256:66a5caa8da3149769cd6cd62507b8aa5481d68373536b3a9c6b96611c41a1e9d. DB ID/image/volume and API map volume retained; egress/proxy/tunnel original IDs/images/mounts retained. Five healthchecked services healthy, tunnel running (no configured healthcheck), public health200.

Guest live smoke attempt1 PASS:8views home/catalog/real public deep link/auth guard at local+HTTPS;12 JS/CSS/index asset checks and browser resource hashes equal runtime image. No JavaScript errors, failed/blocked/unknown requests, mutations or cookies; expected guest current-session401 classified separately. Actual HTTPS PNG viewed by executor and coordinator. All five protected endpoints GET/HEAD200, body SHA256 unchanged; container IDs/mounts retained. Controls thirdPASS never replayed.

Only six task files: .env (APP_ORIGIN value only), four memory/verification/0063-K19g-*.md reports and .cache/plan0063/K19g-web.png. Other env bytes SHA2569097bf2d55c6fd5f0e861e512a4e5973b1b0fcb7a1e747613a28e32be33b06c8 unchanged; bytes kept only in memory, no env copy/diff. Parent/status/graph reserved to coordinator. No source/config/dependency/API changes, commits or resets.

Standing limits: no blanket A01–A34/real lifecycle acceptance, native focus/unload, source-only modifier/SPA-target checks, K14b combined STOP3 and K14d mobile focus boundary retained. K19f raw failed wrapper-height harness predicate retained; coordinator accepted its two product conditions from recorded evidence in appended B12, no replay. Geography POST search, logins and mutations intentionally outside this GET/HEAD delivery smoke.

Rollback available, not needed: old web72df8e... retained as takeroom-web:k19g-rollback-20261105. Exact recipe in bindings. Keep new APP_ORIGIN while new tunnel URL remains; never restore dead origin automatically, never roll back DB data.

Execution order: verify bindings/B12/protected → rollback tag → web-only Docker build → source/dist recheck → existing DB+egress start/healthy → proxy+API start/healthy → web no-deps/no-build/pull-never recreate → original tunnel start/new URL → APP_ORIGIN-only byte-checked replacement → same-image API recreate → live GET/HEAD/browser → PNG view → final integrity/bindings/protected verification. One optional-health inspect-template failure on containers without Health was corrected once with index; no runtime/check/browser repeat.

Exact shell commands (shell=/bin/sh, login=false; stdout build captured directly in this scoped report):

```sh
ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && docker tag sha256:72df8ebad06f58c50401a4d1d51f8bfa9c0013f8f93cffab20b1fb872b414393 takeroom-web:k19g-rollback-20261105 && docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml build --build-arg SOURCE_REVISION=c9c47e5a2ea2ec091bc8c3db1bef7ef286f9f53f --build-arg SOURCE_MANIFEST_SHA256=816f172f238ce12b555fa8e1027959195f35aff18e69e0f0c9f3999c1ce1abea web'

ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && docker start takeroom-db-1 takeroom-geography-egress-1 && for i in $(seq 1 20); do test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-db-1)" = healthy && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-geography-egress-1)" = healthy && break; sleep 2; done && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-db-1)" = healthy && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-geography-egress-1)" = healthy && docker start takeroom-geography-proxy-1 takeroom-api-1 && for i in $(seq 1 20); do test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-api-1)" = healthy && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-geography-proxy-1)" = healthy && break; sleep 2; done && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-api-1)" = healthy && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-geography-proxy-1)" = healthy && docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml up -d --no-deps --no-build --pull never web && docker start takeroom-tunnel-1'

ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && test "$(docker image inspect --format '\''{{.Id}}'\'' takeroom-api:demo)" = sha256:66a5caa8da3149769cd6cd62507b8aa5481d68373536b3a9c6b96611c41a1e9d && docker compose --project-directory prog -p takeroom -f prog/compose.yaml -f prog/compose.demo.yaml up -d --no-deps --no-build --pull never --force-recreate api && for i in $(seq 1 20); do test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-api-1)" = healthy && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-web-1)" = healthy && break; sleep 2; done && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-api-1)" = healthy && test "$(docker inspect --format '\''{{.State.Health.Status}}'\'' takeroom-web-1)" = healthy && docker inspect --format '\''{{range .Config.Env}}{{println .}}{{end}}'\'' takeroom-api-1 | grep '\''^APP_ORIGIN='\'''

ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && { printf '\''\nAfter delivery:\n\n'\''; docker inspect --format '\''{{.Name}} {{.Id}} {{.Image}} {{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}} {{json .Mounts}} {{json .HostConfig.PortBindings}}'\'' takeroom-web-1 takeroom-api-1 takeroom-db-1 takeroom-tunnel-1 takeroom-geography-egress-1 takeroom-geography-proxy-1 de6946504234 ec3eaedd5b65 01d88da363e6 37841615a5db 0aa7483ee4a4; printf '\''\n'\''; docker inspect --format '\''{{range .Config.Env}}{{println .}}{{end}}'\'' takeroom-api-1 | grep '\''^APP_ORIGIN='\''; docker image inspect --format '\''rollback={{.Id}}'\'' takeroom-web:k19g-rollback-20261105; } >> prog/memory/verification/0063-K19g-bindings.md && test "$(docker inspect --format '\''{{.Image}}'\'' takeroom-api-1)" = sha256:66a5caa8da3149769cd6cd62507b8aa5481d68373536b3a9c6b96611c41a1e9d && test "$(docker inspect --format '\''{{.Id}}'\'' takeroom-db-1)" = 7c4cfef2b16cb5f58118072805dbbc6f4afee42ddc697cdae456e97e270772dd && test "$(docker inspect --format '\''{{range .Mounts}}{{.Name}}:{{.Destination}}{{end}}'\'' takeroom-db-1)" = takeroom_db-data:/var/lib/postgresql && test "$(docker inspect --format '\''{{range .Mounts}}{{.Name}}:{{.Destination}}{{end}}'\'' takeroom-api-1)" = takeroom_location-map-data:/app/data && docker inspect --format '\''{{.Name}} {{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}'\'' takeroom-web-1 takeroom-api-1 takeroom-db-1 takeroom-tunnel-1 takeroom-geography-egress-1 takeroom-geography-proxy-1'

ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && { printf '\''\nComplete metadata (first template omitted no-health containers; corrected safe index, no runtime change):\n\n'\''; docker inspect --format '\''{{.Name}} {{.Id}} {{.Image}} {{.State.Status}} {{with index .State "Health"}}{{.Status}}{{else}}no-healthcheck{{end}} {{json .Mounts}} {{json .HostConfig.PortBindings}}'\'' takeroom-web-1 takeroom-api-1 takeroom-db-1 takeroom-tunnel-1 takeroom-geography-egress-1 takeroom-geography-proxy-1 de6946504234 ec3eaedd5b65 01d88da363e6 37841615a5db 0aa7483ee4a4; } >> prog/memory/verification/0063-K19g-bindings.md && docker inspect --format '\''{{.Name}} {{.Id}} {{.Image}} {{.State.Status}} {{with index .State "Health"}}{{.Status}}{{else}}no-healthcheck{{end}}'\'' takeroom-web-1 takeroom-api-1 takeroom-db-1 takeroom-tunnel-1 takeroom-geography-egress-1 takeroom-geography-proxy-1'
```

Source/env/final proof inline commands in provenance; exact browser JavaScript in smoke. Each JS runs through direct SSH → cd project → make -C prog sh → node --input-type=module stdin. No script/temp files.

Captured initial notes and build transcript:

```text
# K19g delivery — IN PROGRESS

Owner «1 да / 2. да» and coordinator GO_DELIVERY 2026-11-05 authorize existing stack restore, new quick URL/APP_ORIGIN and normal API unreferenced-map cleanup older24h. Existing geography egress/proxy explicitly included by coordinator. No reset/migration/seed. K19f closed; see appended B12 acceptance, raw harness FAIL retained without rerun.

Only six scoped files. No source/host dist rebuild or API image build. All commands direct ssh taskstree-local, cd -- /home/vladimir/Documents/TakeRoom; shell=/bin/sh login=false. Node/browser through inline make -C prog sh.
#1 [internal] load local bake definitions
#1 reading from stdin 2.21kB done
#1 DONE 0.0s

#2 [internal] load build definition from Dockerfile
#2 transferring dockerfile: 1.78kB 0.0s done
#2 DONE 0.0s

#3 [context metadata-cache] load .dockerignore
#3 transferring metadata-cache: 2B done
#3 DONE 0.0s

#4 [context dependency-cache] load .dockerignore
#4 transferring dependency-cache: 2B 0.0s done
#4 DONE 0.0s

#5 [context toolchain] load metadata for takeroom-tools:local
#5 DONE 0.1s

#6 [internal] load metadata for docker.io/library/nginx:1.30-alpine@sha256:0e52bd054126cdc040b1276c0af347aeb02a41b9cfe305d6094767ac30e97949
#6 DONE 1.1s

#7 [internal] load .dockerignore
#7 transferring context: 215B done
#7 DONE 0.0s

#8 [context metadata-cache] load from client
#8 DONE 0.0s

#9 [context dependency-cache] load from client
#9 DONE 0.0s

#10 [runtime 1/4] FROM docker.io/library/nginx:1.30-alpine@sha256:0e52bd054126cdc040b1276c0af347aeb02a41b9cfe305d6094767ac30e97949
#10 resolve docker.io/library/nginx:1.30-alpine@sha256:0e52bd054126cdc040b1276c0af347aeb02a41b9cfe305d6094767ac30e97949 0.0s done
#10 CACHED

#11 [internal] load build context
#11 ...

#12 [runtime 2/4] RUN sed -i '/^user /d; s@^pid[[:space:]].*;@pid /tmp/nginx.pid;@' /etc/nginx/nginx.conf     && chown -R nginx:nginx /var/cache/nginx /etc/nginx/conf.d /var/log/nginx
#12 DONE 0.3s

#11 [internal] load build context
#11 transferring context: 748.64kB 0.2s done
#11 DONE 0.3s

#13 [runtime 3/4] COPY --chown=nginx:nginx apps/web/nginx.conf /etc/nginx/conf.d/default.conf
#13 DONE 0.1s

#14 [context toolchain] takeroom-tools:local
#14 resolve docker.io/library/takeroom-tools:local
#14 resolve docker.io/library/takeroom-tools:local 1.2s done
#14 DONE 1.2s

#9 [context dependency-cache] load from client
#9 transferring dependency-cache: 80.36MB 2.7s
#9 ...

#8 [context metadata-cache] load from client
#8 transferring metadata-cache: 300.27MB 3.6s done
#8 DONE 6.3s

#15 [build  2/12] WORKDIR /repo
#15 CACHED

#16 [build  3/12] COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
#16 CACHED

#17 [build  4/12] COPY vendor ./vendor
#17 CACHED

#18 [build  5/12] COPY apps/api/package.json ./apps/api/package.json
#18 CACHED

#19 [build  6/12] COPY apps/web/package.json ./apps/web/package.json
#19 CACHED

#20 [build  1/12] RUN test "$(pnpm --version)" = 12.16.1
#20 CACHED

#21 [build  7/12] COPY packages/contracts/package.json ./packages/contracts/package.json
#21 CACHED

#9 [context dependency-cache] load from client
#9 transferring dependency-cache: 356.94MB 7.8s
#9 transferring dependency-cache: 377.61MB 8.2s done
#9 DONE 8.3s

#22 [build  8/12] RUN --mount=type=bind,from=dependency-cache,target=/pnpm/store,rw --mount=type=bind,from=metadata-cache,target=/metadata-cache/pnpm,rw pnpm fetch --offline
#22 0.586 Importing packages to virtual store
#22 0.626 ✓ Lockfile passes supply-chain policies (verified 2d ago)
#22 0.818 Packages are copied from the content-addressable store to the virtual store.
#22 0.818   Content-addressable store is at: /pnpm/store/v11
#22 0.818   Virtual store is at:             node_modules/.pnpm
#22 1.798 Progress: resolved 531, reused 531, downloaded 0, added 531, done
#22 1.927 Packages: +531
#22 1.927 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
#22 1.930 Done in 1.4s using pnpm v12.16.1
#22 DONE 5.4s

#23 [build  9/12] COPY . .
#23 DONE 1.0s

#24 [build 10/12] RUN --mount=type=bind,from=dependency-cache,target=/pnpm/store,rw --mount=type=bind,from=metadata-cache,target=/metadata-cache/pnpm,rw pnpm install --offline --frozen-lockfile
#24 0.193 Scope: all 4 workspace projects
#24 0.342 ✓ Lockfile passes supply-chain policies (verified 2d ago)
#24 0.342 Lockfile is up to date, resolution step is skipped
#24 0.424 Already up to date
#24 0.525
#24 0.525 devDependencies:
#24 0.525 + @eslint/js 10.0.1
#24 0.525 + @types/node 26.6.6
#24 0.525 + eslint 10.14.0
#24 0.525 + eslint-config-prettier 10.1.8
#24 0.525 + eslint-plugin-react-hooks 7.1.1
#24 0.525 + globals 17.13.0
#24 0.525 + maplibre-gl 6.16.0
#24 0.525 + playwright 1.64.1
#24 0.525 + prettier 3.9.10
#24 0.525 + typescript 6.0.3
#24 0.525 + typescript-eslint 8.72.1
#24 0.525 + vitest 5.0.5
#24 0.525 + zod 4.6.7
#24 0.525
#24 0.526 Done in 340ms using pnpm v12.16.1
#24 DONE 0.6s

#25 [build 11/12] RUN pnpm --filter @app/web run build && find apps/web/dist -name '*.map' -delete
#25 0.175 $ vite build
#25 0.571 vite v8.3.5 building client environment for production...
#25 0.593 transforming...
#25 2.266 ✓ 1126 modules transformed.
#25 2.848 rendering chunks...
#25 4.195 computing gzip size...
#25 4.213 dist/index.html                                  0.39 kB │ gzip:   0.26 kB
#25 4.213 dist/assets/maplibre-gl-worker-CMkqA50c.mjs    519.37 kB
#25 4.213 dist/assets/PointMap-qvkd0SPb.css               71.33 kB │ gzip:  10.25 kB
#25 4.213 dist/assets/index-LP4HwHiu.css                 477.71 kB │ gzip: 193.51 kB
#25 4.213 dist/assets/PointMap-bfBkxwCL.js             1,070.46 kB │ gzip: 291.27 kB │ map: 2,261.20 kB
#25 4.213 dist/assets/index--VywcUUg.js                1,241.68 kB │ gzip: 358.82 kB │ map: 5,603.90 kB
#25 4.213
#25 4.214 [plugin builtin:vite-reporter]
#25 4.214 (!) Some chunks are larger than 500 kB after minification. Consider:
#25 4.214 - Using dynamic import() to code-split the application
#25 4.214 - Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
#25 4.214 - Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
#25 4.219 ✓ built in 3.64s
#25 DONE 4.4s

#26 [runtime 4/4] COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
#26 DONE 0.1s

#27 exporting to image
#27 exporting layers
#27 exporting layers 0.3s done
#27 exporting manifest sha256:11af4175f8e971d95cb0beaf3747678678478a41f521bdfc7145a1e8567fc1ed 0.0s done
#27 exporting config sha256:aa4846fa92bdbc2cf176e1ed0223a637a54cf592ad5fc76ffc9274f94b55ac6c 0.0s done
#27 exporting attestation manifest sha256:15c9da581e550b2be94ba8cd49053fda78dd29d463bbdc5e2f1d34e71b52eb84 0.0s done
#27 exporting manifest list sha256:89a1b1cb7d939a7a2b814f06e47dddd02aa418a624dfcc6c3c8dc700b7c52129 0.0s done
#27 naming to docker.io/library/takeroom-web:demo done
#27 unpacking to docker.io/library/takeroom-web:demo 0.1s done
#27 DONE 0.5s

#28 resolving provenance for metadata file
#28 DONE 0.0s
 takeroom-web:demo  Built

```

Verification receipt: git diff --check scoped four reports PASS; untracked Markdown terminal-newline and whitespace checked independently via inline Node (no Git add). No check/build/test/browser replay.
