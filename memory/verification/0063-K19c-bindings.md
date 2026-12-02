# K19c runtime bindings and rollback

All inspection/creation through ssh taskstree-local, cwd /home/vladimir/Documents/TakeRoom.
New draft preview ID0aa7483ee4a43a59ddcd988f1359cbb12eb8126a23fb007789ae328b098ac1fd, Python image sha256:a6e34c598f2467ed0e9a8d349809fcd8b5c603269512df273a0bb1784edc11b1, LAN192.168.56.102:21477→8080. Port previously absent from ss -ltn and docker ps -a --filter publish=21477.
Exact creation command inside SSH:
```sh
docker run -d --name takeroom-production-storybook-preview --restart unless-stopped --read-only --cap-drop ALL --security-opt no-new-privileges:true --user 1000:1000 -p 192.168.56.102:21477:8080 --mount type=bind,src=/home/vladimir/Documents/TakeRoom/prog/apps/web/dist/storybook,dst=/site,readonly -w /site sha256:a6e34c598f2467ed0e9a8d349809fcd8b5c603269512df273a0bb1784edc11b1 python -m http.server 8080 --bind 0.0.0.0
```
Preview rollback: docker stop takeroom-production-storybook-preview (not run). No source/config/volume changes. Server serves read-only GET/HEAD requests; clients cannot write files. Build directory remains mutable by authorized future builds, so do not claim frozen snapshot after future rebuilds without renewed provenance.

Protected unchanged IDs:
- proposal de6946504234f8bd47d7cf4a02acdf879f5513453eeb2554af40126f0ba50404
- proposal tunnel ec3eaedd5b65afefb9ff5d9bd78964c3bf967f92f4984fdcd50494e4903d0a36
- graph01d88da363e6708a6a26e8e89898ee3b4b881849524b0ac5513a469b2041fad9
- TasksTree reference37841615a5db5b2031611bba4c9724ee0c9df4ee6713e71953cb923bd69b33df (sources not read)
- web a1687611aec1d7492754029ca3445b0324813dbddc456fff781d93bd261ce9cd, image sha256:72df8ebad06f58c50401a4d1d51f8bfa9c0013f8f93cffab20b1fb872b414393, exited;127.0.0.1:8080
- API8ece4290b80c8229813d508ec4e4e14a7b61af6192c7fc67754d6d346845fd9d, image66a5caa8da3149769cd6cd62507b8aa5481d68373536b3a9c6b96611c41a1e9d, exited
- DB7c4cfef2b16cb5f58118072805dbbc6f4afee42ddc697cdae456e97e270772dd, image3a4264520e121176619f54ff867d12774bc81e95e7b84db58d63bccdb6144b81, exited
- tunnel1942b27c45879352bd5d96009ee4643ae40e0d3eb57ad5e14af8545b12733b24, exited.
Volumes unchanged: takeroom_db-data:/var/lib/postgresql; takeroom_location-map-data:/app/data. No data read or copied.
Actual web binding: compose project takeroom, existing prog/compose.yaml+compose.demo.yaml. Tunnel additionally .cache/https-2026-11-03/tunnel-host.yaml, host network target http://127.0.0.1:8080.
Historical URL https://karma-northwest-notify-technological.trycloudflare.com from filtered container log; HEAD curl failed6 DNS. New quick-tunnel restart expected new URL. No APP_ORIGIN changed.

Future restore is not executed: docker start DB→wait healthy→API→wait healthy→web→wait healthy→tunnel. No migration/seed/reset in inspected API entrypoint. Actual compiled API onModuleInit runs expired-map cleanup, may delete unreferenced expired files; ordinary startup cannot guarantee byte-identical data. DB entrypoint initializes only absent PG_VERSION, contents not inspected. Owner decision pending.
No web replacement/image retag occurred; original image retained by stopped container. Before future replacement tag exact old image, then rollback retag to takeroom-web:demo and addressed compose -f compose.yaml -f compose.demo.yaml up -d --no-deps --no-build web only, following resolved scope. No rollback needed now.
