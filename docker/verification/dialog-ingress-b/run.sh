#!/bin/sh
set -eu
umask 077

fail() {
  printf 'dialog-ingress-b: %s\n' "$1" >&2
  exit 1
}
mode=${2:-dialog}
case "$mode" in dialog|verify|serve) ;; *) fail "unknown ingress mode" ;; esac
test "$#" -le 2 && test -z "$1" || fail 'this selector does not accept F or a spec path'
test "$(id -u)" != 0 || fail 'run as the unprivileged project user'

root=$(pwd -P)
cache="$root/.cache"
test "$(realpath -m "$cache")" = "$cache" || fail 'unsafe runtime directory'
mkdir -p "$cache"
if test "$mode" != dialog; then
  cache="$cache/messagebox-v4/MB4-109/runs"
  mkdir -p "$cache"
fi
run=$(mktemp -d "$cache/mb4-dialog-ingress-b.XXXXXXXX")
project=mb4-dialog-b-$(basename "$run" | cut -d. -f2 | tr '[:upper:]' '[:lower:]')
work="$run/work"
model="$work/.cache/model.json"
runner=docker/verification/dialog-ingress-b
phase=initialization
complete=false
cleanup_status=PASS
export DIALOG_RUN="$run" DIALOG_INGRESS_INPUT_DIR="$run/input"
export MB4_RUN_DIR=.cache/unused-browser-default
export HOST_UID="$(id -u)" HOST_GID="$(id -g)"
export DOCKER_CONFIG="$run/docker" DOCKER_HOST=unix:///var/run/docker.sock
printf 'dialog-ingress-b evidence: %s\n' "$run"

compose() {
  docker compose --project-name "$project" --project-directory "$work" --env-file /dev/null \
    --profile dialog-ingress-b -f "$model" "$@"
}

empty_project() {
  label="label=com.docker.compose.project=$project"
  containers=$(docker container ls -aq --filter "$label") &&
    networks=$(docker network ls -q --filter "$label") &&
    volumes=$(docker volume ls -q --filter "$label") &&
    test -z "$containers$networks$volumes"
}

down() {
  compose --profile dialog-fixture-fault down --volumes --remove-orphans >> "$run/cleanup.log" 2>&1 &&
    empty_project
}

cleanup() {
  code=$?
  trap - 0 HUP INT TERM
  if test -s "$model"; then
    down || cleanup_status=FAIL
  fi
  rm -rf -- "$work" "$run/input" "$run/browser" "$run/docker" || cleanup_status=FAIL
  status=FAIL
  if test "$complete:$cleanup_status:$code" = true:PASS:0; then status=PASS; fi
  jq -n --arg phase "$phase" --arg status "$status" --arg cleanup "$cleanup_status" \
    --arg project "$project" \
    '{profile:"dialog-ingress-b",synthetic:true,project:$project,phase:$phase,status:$status,cleanup:$cleanup}' \
    > "$run/result.json"
  cat "$run/result.json"
  test "$status" = PASS
}
trap cleanup 0
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir -p "$work/.cache/tools/home" "$work/.cache/tools/cache" "$work/.cache/tools/tmp" \
  "$run/input" "$run/browser/tmp" "$run/checks" "$DOCKER_CONFIG"
empty_project || fail 'Docker project is unavailable or already occupied'

phase=snapshot
for input in compose.yaml Makefile package.json pnpm-lock.yaml pnpm-workspace.yaml \
  apps packages scripts docker node_modules tsconfig.base.json tsconfig.json vitest.config.ts; do
  path="$root/$input"
  test -e "$path" && test "$(realpath "$path")" = "$path" || fail "missing or linked source: $input"
done
rsync -a \
  --exclude='.env*' --exclude=.cache --exclude=.git --exclude=.pnpm-store \
  --exclude='*.tsbuildinfo' --exclude='/apps/*/dist' --exclude='/packages/*/dist' \
  compose.yaml Makefile package.json pnpm-lock.yaml pnpm-workspace.yaml apps packages scripts docker \
  node_modules tsconfig.base.json tsconfig.json vitest.config.ts eslint.config.js migration "$work/"
cd -- "$work"

# Resolve the published profile and browser recipe once. Keep runtime models free of
# default services and check every bind before giving the model to the daemon.
phase=compose
set -- -f "$runner/compose.yaml"
if test "$mode" != dialog; then set -- "$@" -f "$runner/local-gateway.compose.yaml"; fi
docker compose --project-name "$project" --project-directory "$work" --env-file /dev/null \
  --profile dialog-ingress-b --profile dialog-fixture-fault -f compose.yaml -f docker/verification/compose.browser.yaml \
  "$@" config --format json > "$work/.cache/resolved.json"
config="$work/.cache/resolved.json"
octet=$(od -An -N1 -tu1 /dev/urandom | tr -d ' ')
save_model() {
  jq -e "$@" '
    def bind($relative; $target):
      {type:"bind",source:($work + "/" + $relative),target:$target,read_only:true,
        bind:{create_host_path:false}};
    .services |= with_entries(select(.key as $key | $services | index($key))) |
    if $stock then
      .services["dialog-gateway"] |= (
        .volumes |= map(select(.target | startswith("/fixture/tls/"))) |
        .volumes += [
          bind($runner + "/stock.conf"; "/fixture/nginx.conf"),
          bind("docker/gateway/messagebox.conf"; "/fixture/messagebox.conf"),
          bind("docker/gateway/frame-validation.conf"; "/etc/nginx/messagebox/frame-validation.conf"),
          bind(".cache/stock-listener.conf"; "/etc/nginx/messagebox/dialog-listener.conf"),
          bind(".cache/dialog-entry.html"; "/fixture/dialog-entry.html")
        ] |
        .networks["dialog-validation-hop"] = {} |
        .depends_on = {"dialog-api":{condition:"service_healthy"}, "dialog-frame-validator":{condition:"service_healthy"}}
      )
    else . end |
    ([.services[] | (.networks // {}) | keys[]] | unique) as $nets |
    .networks |= with_entries(select(.key as $key | $nets | index($key))) |
    .networks |= (to_entries | to_entries | map(
      .key as $slot | .value |
      .value.ipam.config = [{subnet:("10.84." + $octet + "." + ($slot * 16 | tostring) + "/28")}]
    ) | from_entries) |
    ([.services[].volumes[]? | select(.type=="volume") | .source] | unique) as $vols |
    .volumes |= ((. // {}) | with_entries(select(.key as $key | $vols | index($key)))) |
    .services |= map_values(.volumes |= map(if .type=="bind" then .bind.create_host_path=false else . end)) |
    if (
      (.services | keys)==($services | sort) and
      all(.networks[]; .internal and (.external // false)==false) and
      all(.services[]; .ports==null and .build==null and .env_file==null and .secrets==null and
        .extra_hosts==null and (.network_mode==null or .network_mode=="none" or .network_mode=="service:dialog-db" or .network_mode=="service:cabinet-api") and
        .pull_policy=="never" and .platform=="linux/amd64")
    ) then . else error("unsafe resolved dialog profile") end
  ' "$config" > "$model.next" || fail 'resolved Compose model rejected'
  jq -r '.services[] | .volumes[]? | select(.type=="bind") | .source' "$model.next" \
    > "$work/.cache/binds.txt" || fail 'resolved bind list invalid'
  while IFS= read -r bind; do
    case "$bind" in "$run/"*) ;; *) fail 'bind outside synthetic run' ;; esac
    test -e "$bind" && test "$(realpath "$bind")" = "$bind" || fail "missing or linked bind: $bind"
  done < "$work/.cache/binds.txt"
  mv "$model.next" "$model"
}
render() {
  save_model --argjson services "$1" --argjson stock "$2" --arg octet "$octet" \
    --arg work "$work" --arg runner "$runner"
}

phase=build
render '["tools","assets","cert"]' false
make "TOOLS_COMPOSE=docker compose --project-name $project --project-directory '$work' --env-file /dev/null -f '$model'" build \
  > "$run/build.log" 2>&1 || fail 'fresh Contracts/API/Web build failed, see build.log'
for part in packages/contracts apps/api apps/web; do
  (cd "$part/dist" && find . -type f -print0 | sort -z | xargs -0 sha256sum) \
    > "$run/$(basename "$part")-build.sha256"
done

phase=inputs
dns=DNS:gateway084.test,DNS:parent-a084.test,DNS:parent-b084.test,DNS:foreign084.test
if test "$mode" != dialog; then dns="$dns,DNS:cabinet109.test"; fi
compose run --rm --no-deps cert openssl req -x509 -newkey rsa:2048 -nodes -days 1 \
  -subj /CN=gateway084.test \
  -addext "subjectAltName=$dns" \
  -keyout fixture.key -out fixture.crt > /dev/null 2>&1 || fail 'temporary TLS generation failed'
chmod 600 "$run/input/fixture.key"
chmod 644 "$run/input/fixture.crt"
compose run --rm --no-deps assets node "$runner/inputs.mjs" assets > "$run/assets.sha256"
compose run --rm --no-deps tools node "$runner/inputs.mjs" prepare || fail 'current MB4-020 migration inputs rejected'

cat > .cache/stock-listener.conf <<'EOF'
listen 8443 ssl;
server_name gateway084.test;
ssl_certificate /fixture/tls/fixture.crt;
ssl_certificate_key /fixture/tls/fixture.key;
root /fixture;
EOF
printf '%s\n' '<!doctype html><title>Synthetic dialog</title><main id="dialog-entry">Synthetic dialog</main>' \
  > .cache/dialog-entry.html
chmod 644 .cache/dialog-entry.html
sha256sum docker/gateway/messagebox.conf docker/gateway/frame-validation.conf > "$run/stock.sha256"
env -i PATH=/usr/bin:/bin docker compose --env-file /dev/null config --format json |
  jq -S '{services,volumes,networks} | select((.services|keys)==["api","db","web"])' > "$run/default.json"
test -s "$run/default.json" || fail 'default stack selection changed'

fixture_dir=.cache/messagebox-v4/MB4-020
fixture="$fixture_dir/runtime-fixture.json"
database=mb4_synthetic_verify
bootstrap() {
  compose up --detach --wait --wait-timeout 45 --pull never dialog-db >> "$run/runtime.log" 2>&1
  admin="postgres://mb4_fixture_admin:mb4_fixture_admin_only@127.0.0.1:15433/$database"
  migrator="postgres://mb4_migrator:mb4_fixture_migrator_only@127.0.0.1:15433/$database"
  jq -n \
    --arg id "$project-$1" --arg db "$database" --arg admin "$admin" \
    --arg runtime "postgres://mb4_runtime:mb4_fixture_runtime_only@127.0.0.1:15433/$database" \
    '{marker:"messagebox-synthetic-database-v1",runId:$id,database:$db,adminUrl:$admin,runtimeUrl:$runtime}' > "$fixture"
  compose run --rm --no-deps -e "DATABASE_BOOTSTRAP_URL=$admin" \
    -e MB4_RUNTIME_PASSWORD=mb4_fixture_runtime_only -e MB4_MIGRATION_PASSWORD=mb4_fixture_migrator_only \
    migrate node scripts/database/bootstrap-roles.mjs > /dev/null 2>&1 ||
    fail 'MB4-020 role bootstrap rejected the synthetic database'
  db_sql 'DROP SCHEMA IF EXISTS identity, media, realtime RESTRICT' > /dev/null
  compose run --rm --no-deps -e "DATABASE_MIGRATION_URL=$migrator" \
    migrate node scripts/database/migrate.mjs > /dev/null 2>&1 ||
    fail 'MB4-020 migration or privilege verification failed'
  compose run --rm --no-deps tools node "$runner/inputs.mjs" verify > "$run/checks/$1-database.json"
  test -s "$fixture" || fail 'missing generated runtime fixture'
}

db_sql() {
  compose exec -T dialog-db psql -X -v ON_ERROR_STOP=1 -U mb4_fixture_admin -d "$database" -p 15433 -c "$1"
}

probe() {
  compose run --rm --no-deps verify node "$runner/probe.mjs" "$1" >> "$run/runtime.log" 2>&1 ||
    fail "$1 probe failed, see checks/$1.json and runtime.log"
  jq -e --arg mode "$1" --argjson ids "$2" '
    .status=="PASS" and .synthetic==true and .cleanup=="PASS" and .mode==$mode and
    ([.cases[].id]==$ids) and all(.cases[]; .status=="PASS") and
    (if ($mode=="owning" or $mode=="stock" or $mode=="rollback") then .chromium=="156.0.8078.80" else true end)
  ' "$run/checks/$1.json" > /dev/null || fail "$1 evidence missing or incomplete"
}

probe_tcp() {
  probe_source=$(cat "$runner/tcp.mjs")
  service_ip() {
    docker inspect --format "{{(index .NetworkSettings.Networks \"$project"'_'"$2\").IPAddress}}" "$(compose ps -q "$1")"
  }
  for service in browser dialog-db dialog-api dialog-frame-validator dialog-web dialog-renderer dialog-gateway; do
    id=$(compose ps -q "$service")
    test -n "$id"
    test "$(docker inspect --format '{{len .HostConfig.PortBindings}}' "$id")" = 0
    docker inspect --format '{{json .Mounts}}' "$id" | jq -e --arg service "$service" '
      all(.[]; (.Destination | test("[.]env|secret|provider") | not) and
        (if .Destination=="/fixture/tls/fixture.key" then $service=="dialog-gateway" and (.RW|not) else true end))
    ' > /dev/null
    docker exec "$id" cat /proc/net/route | awk '
      $2=="00000000" && $8=="00000000" {hasDefault=1}
      END {exit (NR<2 || hasDefault)}
    '
    printf '%s no-published-ports no-default-ipv4-route ' "$service"
    docker inspect --format '{{.Image}}' "$id"
  done
  for network in $(docker network ls -q --filter "label=com.docker.compose.project=$project"); do
    test "$(docker network inspect --format '{{.Internal}}' "$network")" = true
  done
  docker top "$(compose ps -q dialog-frame-validator)" -eo pid,args |
    grep -E '^[[:space:]]*[0-9]+[[:space:]]+node dist/dialog-frame-validation[.]main[.]js[[:space:]]*$'
  validator=$(service_ip dialog-frame-validator dialog-validation-hop)
  renderer=$(service_ip dialog-renderer dialog-render-hop)
  api=$(service_ip dialog-api dialog-read-hop)
  web=$(service_ip dialog-web dialog-web-hop)
  db=$(service_ip dialog-db dialog-validator-db)
  compose exec -T browser /opt/messagebox-node/bin/node --input-type=module -e "$probe_source" \
    open,gateway084.test,8443 "closed,$validator,18080" "closed,$renderer,18080" "closed,$api,18081" "closed,$web,8080" "closed,$db,15433"
  compose exec -T dialog-renderer node --input-type=module -e "$probe_source" \
    "open,$validator,18080" "closed,$api,18081" "closed,$db,15433"
  compose exec -T dialog-api node --input-type=module -e "$probe_source" open,dialog-db,15433 "closed,$validator,18080"
}

probe_assets() {
  fetch() {
    compose exec -T browser curl --silent --show-error --max-time 5 --cacert /tls/fixture.crt \
      --output /dev/null --write-out '%{http_code}' "https://gateway084.test:8443$1"
  }
  assets="$run/input/assets.json"
  script=$(jq -er '[.[] | select(test("^/assets/index-[A-Za-z0-9_-]+[.]js$"))] | select(length == 1) | .[0]' "$assets")
  pcm=$(jq -er '[.[] | select(test("^/assets/pcm-worklet-[A-Za-z0-9_-]+[.]js$"))] | select(length == 1) | .[0]' "$assets")
  test "$(fetch "$pcm")" = 200
  test "$(fetch "$pcm?unexpected")" = 404
  font=$(jq -er '[.[] | select(endswith(".woff2"))][0]' "$assets")
  test "$(fetch "$script")" = 200 && test "$(fetch "$font")" = 200
  test "$(fetch "$script?unexpected")" = 404
  cp "$assets" "$assets.backup"
  printf '[]\n' > "$assets"
  test "$(fetch "$script")" = 404
  printf 'invalid JSON\n' > "$assets"
  test "$(fetch "$script")" = 404
  cat "$assets.backup" > "$assets"
  rm "$assets.backup"
  test "$(fetch "$script")" = 200
  printf '%s\n' 'PASS asset allowlist, empty and malformed input denied'
}

ready() {
  compose exec -T dialog-api node -e '
    fetch("http://127.0.0.1:18081/api/health/ready", {signal:AbortSignal.timeout(5000)})
      .then((response) => { if (response.status!==200) process.exitCode=1; else console.log("ready 200"); })
      .catch(() => { process.exitCode=1; });
  '
}

if test "$mode" != dialog; then
  . "$runner/local-gateway.sh"
  complete=true
  exit 0
fi

for variant in stock owning rollback; do
  phase="$variant-model"
  services='["tools","migrate","verify","browser","dialog-db","dialog-api","dialog-frame-validator","dialog-gateway"]'
  stock=true
  if test "$variant" = owning; then
    services=$(printf '%s\n' "$services" | jq -c '. + ["dialog-renderer","dialog-web","fault"]')
    stock=false
    certificate="$run/input/fixture.crt"
    mv "$certificate" "$certificate.missing-control"
    if (render "$services" "$stock") > "$run/checks/missing-bind.log" 2>&1; then
      fail 'missing TLS bind unexpectedly accepted'
    fi
    mv "$certificate.missing-control" "$certificate"
    grep -Fqx "dialog-ingress-b: missing or linked bind: $certificate" "$run/checks/missing-bind.log"
    empty_project || fail 'resource created before input validation'
  fi
  render "$services" "$stock"
  phase="$variant-fixture"
  bootstrap "$variant"
  phase="$variant-start"
  if test "$variant" = owning; then
    db_sql "ALTER SYSTEM SET log_statement = 'all'" > /dev/null
    db_sql 'SELECT pg_reload_conf()' > /dev/null
  fi
  compose up --detach --wait --wait-timeout 50 --pull never --no-build dialog-gateway browser >> "$run/runtime.log" 2>&1
  ready > "$run/checks/$variant-readiness.log" || fail 'AppModule readiness did not return 200'
  phase="$variant-probe"
  if test "$variant" = owning; then
    phase=owning-network
    probe_tcp > "$run/checks/tcp.log"
    phase=owning-assets
    probe_assets > "$run/checks/assets.log"
    phase=owning-browser
    probe owning '["frame-gets-heads-no-consumption-and-no-pump","chromium-denies-wrong-parent-and-port","chromium-mounted-page-two-tenants-and-once","raw-origin-cookie-and-read-only-scope","current-revocation-and-expiry-keep-owning-outcomes","chromium-private-network-and-edge-assets"]'
    phase=owning-sql
    compose logs --no-color --no-log-prefix dialog-db | awk -f "$runner/sql-audit.awk" > "$run/checks/sql.json"
    phase=validator-outage
    compose stop dialog-frame-validator >> "$run/runtime.log" 2>&1
    probe outage '["stopped-owning-process-fails-closed"]'
    phase=validator-replies
    compose --profile dialog-fixture-fault up --detach --no-deps --pull never fault >> "$run/runtime.log" 2>&1
    fault_id=$(compose --profile dialog-fixture-fault ps -q fault)
    test -n "$fault_id"
    for attempt in 1 2 3 4 5 6 7 8; do
      if docker logs "$fault_id" 2>&1 | grep -qx ready; then break; fi
      sleep 1
    done
    docker logs "$fault_id" 2>&1 | grep -qx ready || fail 'validator control did not start'
    probe fault '["invalid-private-replies-over-loop"]'
    docker logs "$fault_id" > "$run/checks/fault.log" 2>&1
    test "$(grep -Ec '^(GET|HEAD) [a-z-]+$' "$run/checks/fault.log")" = 28
  else
    probe "$variant" '["stock-tenant-1","stock-tenant-2"]'
  fi
  phase="$variant-teardown"
  down || fail 'isolated Docker teardown failed'
  rm -f "$fixture"
  printf '%s clean\n' "$variant" >> "$run/cleanup.log"
done

phase=rollback-parity
jq -S 'del(.mode)' "$run/checks/stock.json" > "$work/.cache/stock.json"
jq -S 'del(.mode)' "$run/checks/rollback.json" > "$work/.cache/rollback.json"
cmp "$work/.cache/stock.json" "$work/.cache/rollback.json"
cmp "$run/checks/stock-database.json" "$run/checks/owning-database.json"
cmp "$run/checks/stock-database.json" "$run/checks/rollback-database.json"
sha256sum -c "$run/stock.sha256" > /dev/null
phase=verified
complete=true
