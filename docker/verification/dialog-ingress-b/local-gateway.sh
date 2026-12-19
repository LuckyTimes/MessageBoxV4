# Sourced by run.sh after the fresh build, TLS inputs and verified migration receipt.
phase=cabinet-inputs
compose run --rm --no-deps tools node "$runner/cabinet-inputs.mjs" prepare >> "$run/build.log" 2>&1
install -m 0644 .cache/cabinet-entry.html "$run/input/cabinet-entry.html"
install -m 0600 .cache/cabinet-broker.json "$run/input/broker.json"
services='["tools","migrate","verify","browser","dialog-db","dialog-api","dialog-frame-validator","dialog-renderer","dialog-web","dialog-gateway","cabinet-api","cabinet-current","cabinet-broker"]'
render "$services" false
phase=local-database
bootstrap local
phase=local-start
compose up --detach --wait --wait-timeout 60 --pull never --no-build dialog-renderer dialog-web dialog-api cabinet-current cabinet-broker browser >> "$run/runtime.log" 2>&1
compose run --rm --no-deps dialog-gateway -t > "$run/checks/nginx-test.log" 2>&1
compose up --detach --wait --wait-timeout 60 --pull never --no-build dialog-gateway >> "$run/runtime.log" 2>&1
compose exec -T dialog-gateway nginx -t -c /fixture/nginx.conf > "$run/checks/nginx.log" 2>&1
compose exec -T cabinet-broker centrifugo checkconfig -c /fixture/broker.json > "$run/checks/centrifugo.log" 2>&1
ready > "$run/checks/api-ready.log"
sha256sum docker/gateway/* "$runner"/* > "$run/profile.sha256"
sha256sum apps/api/src/modules/integrations/application/cabinet-sso.ts \
  apps/api/src/modules/integrations/application/cabinet-sso.port.ts \
  apps/api/src/modules/integrations/domain/cabinet-sso.ts \
  apps/api/src/modules/integrations/infrastructure/cabinet-bootstrap-reader.ts \
  apps/api/src/modules/integrations/infrastructure/cabinet-sso-adapter.ts \
  apps/api/src/modules/integration-entrypoints/presentation/cabinet-sso.controller.ts \
  apps/api/src/modules/calls/presentation/call-media-upgrade.ts \
  apps/api/src/modules/messaging/infrastructure/centrifugo-capabilities.ts \
  compose.yaml Makefile >> "$run/profile.sha256"
jq '{services:(.services|keys),networks:(.networks|keys),images:(.services|map_values(.image))}' "$model" > "$run/topology.json"
for service in dialog-gateway dialog-api cabinet-api cabinet-current cabinet-broker browser; do
  id=$(compose ps -q "$service")
  test -n "$id" && test "$(docker inspect --format '{{len .HostConfig.PortBindings}}' "$id")" = 0
done
if test "$mode" = serve; then
  phase=serving
  trap 'complete=true; phase=stopped; exit 0' HUP INT TERM
  printf '%s\n' "Edge network: ${project}_dialog-edge" "Trust certificate: $run/input/fixture.crt" \
    "Cabinet: https://cabinet109.test:8443" "Dialog: https://gateway084.test:8443" \
    'Stop with Ctrl-C to remove this synthetic profile.'
  while :; do sleep 5; done
fi
phase=local-browser
compose run --rm --no-deps tools node "$runner/cabinet-inputs.mjs" token >> "$run/runtime.log" 2>&1
compose run --rm --no-deps verify node "$runner/local-probe.mjs" >> "$run/runtime.log" 2>&1 ||
  fail 'local gateway probe failed, see checks/local.json and runtime.log'
phase=local-media
. "$runner/media-check.sh"
phase=quality
make SHELL=/bin/sh "TOOLS_COMPOSE=docker compose --profile dialog-ingress-b --project-name $project --project-directory '$work' --env-file /dev/null -f '$model'" check > "$run/checks/quality.log" 2>&1 ||
  fail 'PROG make check failed, see checks/quality.log'
phase=verified
