#!/bin/sh
set -eu
umask 077
root=$(pwd -P)
area=$root/.cache/messagebox-v4/MB4-126
parent=$(realpath -m -- "$1")
case "$parent/" in "$area/"*) ;; *) echo 'Use a directory under the MB4-126 cache' >&2; exit 64 ;; esac
mkdir -p "$parent"
out=$(mktemp -d "$parent/verify.XXXXXXXX")
project=mb4-126-$(basename "$out" | cut -d. -f2 | tr '[:upper:]' '[:lower:]')
dir=$root/docker/providers/max-relay/verify
file=$root/docker/providers/runtime-compose.yaml
printf 'project=%s\nevidence=%s\n' "$project" "$out"

d() { timeout --kill-after=3s 60s docker --host unix:///var/run/docker.sock "$@"; }
compose() { d compose --env-file /dev/null -p "$project" -f "$file" "$@"; }
owned() { d "$1" ls -q --filter "label=com.docker.compose.project=$project" ${2:+"$2"}; }
test -z "$(owned container -a)$(owned network)$(owned volume)"
cleanup() {
    rc=$?
    trap - EXIT INT TERM HUP
    set +e
    for kind in container network volume; do
        if [ "$kind" = container ]; then ids=$(owned "$kind" -a); else ids=$(owned "$kind"); fi
        for id in $ids; do
            if [ "$kind" = container ]; then d container rm -f "$id" >/dev/null || rc=1
            else d "$kind" rm "$id" >/dev/null || rc=1; fi
        done
    done
    test -z "$(owned container -a)$(owned network)$(owned volume)" || rc=1
    printf 'project=%s remaining containers=%s networks=%s volumes=%s\n' "$project" \
      "$(owned container -a | wc -l)" "$(owned network | wc -l)" "$(owned volume | wc -l)" | tee "$out/cleanup.log"
    exit "$rc"
}
trap cleanup EXIT
trap 'exit 1' INT TERM HUP

make --no-print-directory SHELL=/bin/sh MB4_MAX_RELAY_OUTPUT="$out/build" mb4-max-relay-build mb4-max-relay-fixture > "$out/build.log" 2>&1 || { tail -n 25 "$out/build.log"; exit 1; }
image_digest() { jq -er '.["containerimage.digest"] | select(test("^sha256:[0-9a-f]{64}$"))' "$out/build/$1.json"; }
relay=mb4-126-max-relay@$(image_digest relay)
fixture=mb4-126-max-fixture@$(image_digest fixture)
compose config --format json max-inner-relay max-outer-relay > "$out/relay-compose.json"
jq -e --arg relay "$relay" '(.services|keys)==["max-inner-relay","max-outer-relay","max-relay-init"] and all(.services[]; .image==$relay)' "$out/relay-compose.json" >/dev/null
d image load --platform linux/amd64 --input "$out/build/relay.oci.tar"
d image load --platform linux/amd64 --input "$out/build/fixture.oci.tar"
for ref in "$relay" "$fixture"; do d image inspect --format '{{.Descriptor.digest}}' "$ref" | grep -Fx "${ref##*@}"; done
bench() {
    d run --platform linux/amd64 --pull never --label "com.docker.compose.project=$project" \
      --read-only --cap-drop ALL --security-opt no-new-privileges --pids-limit 96 --cpus 1 --memory 256m "$@"
}
ok() { printf '%s PASS\n' "$*" | tee -a "$out/scenarios.log"; }
deny() {
    name=$1; expected=$2; message=$3; shift 3
    rc=0; "$@" > "$out/$name.log" 2>&1 || rc=$?
    if [ "$rc" != "$expected" ] || ! grep -Fq -- "$message" "$out/$name.log"; then
        cat "$out/$name.log"; echo "$name unexpected exit $rc (expected $expected)" >&2; exit 1
    fi
    printf '%s exit=%s expected=%s\n' "$name" "$rc" "$expected" | tee -a "$out/scenarios.log"
}
wait_for() {
    attempts=0
    until "$@" > "$out/wait.log" 2>&1; do
        attempts=$((attempts+1))
        if [ "$attempts" -ge 60 ]; then cat "$out/wait.log"; echo "timeout waiting for $1" >&2; return 1; fi
        sleep 0.5
    done
}
volume() { d volume create --driver local --label "com.docker.compose.project=$project" "$1" >/dev/null; }
ipc_identity() {
    bench --rm --network none --user 0:0 --mount "type=volume,src=$1,dst=/ipc/max112,readonly,volume-nocopy" \
      --entrypoint stat "$relay" -c '%d:%i' /ipc/max112
}
export MB4_RUNTIME_PROJECT=$project MB4_RUNTIME_DIRECTORY=$out/inputs
export MB4_MAX_RELAY_IPC=$project-ipc MB4_MAX_STATUS=$project-status MB4_MAX_RESOLVER=198.18.126.1
mkdir "$MB4_RUNTIME_DIRECTORY"
printf 'nameserver %s\noptions timeout:1 attempts:1\n' "$MB4_MAX_RESOLVER" > "$MB4_RUNTIME_DIRECTORY/max-resolv.conf"
printf '[{"token":"mb4-126-synthetic-accountless-token-stand-only","company_id":"fixture-only","connector_id":"max","account_ids":[],"can_register_accounts":false}]\n' > "$MB4_RUNTIME_DIRECTORY/max-bindings.json"
chmod 444 "$MB4_RUNTIME_DIRECTORY/max-resolv.conf" "$MB4_RUNTIME_DIRECTORY/max-bindings.json"
volume "$MB4_MAX_RELAY_IPC"; volume "$MB4_MAX_STATUS"; volume "$project-foreign-ipc"
MB4_MAX_RELAY_IPC_ID=$(ipc_identity "$MB4_MAX_RELAY_IPC")
export MB4_MAX_RELAY_IPC_ID
foreign_ipc_id=$(ipc_identity "$project-foreign-ipc")
test "$MB4_MAX_RELAY_IPC_ID" != "$foreign_ipc_id"

net=$project-underlay
# Use a private, unnumbered host bridge. Choose another slice if a parallel run has one.
slot=$(($(printf %s "$project" | cksum | cut -d' ' -f1) % 4096))
tries=0
while ! d network create --driver bridge --internal --ipv6=false --opt com.docker.network.bridge.gateway_mode_ipv4=isolated \
    --subnet "198.19.$((slot / 16)).$((slot % 16 * 16))/28" --label "com.docker.compose.project=$project" "$net" > "$out/network-create.log" 2>&1; do
    tries=$((tries+1))
    if [ "$tries" -ge 8 ] || ! grep -qi 'overlap' "$out/network-create.log"; then cat "$out/network-create.log" >&2; exit 1; fi
    slot=$(((slot+1) % 4096))
done
d network inspect "$net" | jq -e '.[0] | .Internal and (.EnableIPv6|not) and .Options["com.docker.network.bridge.gateway_mode_ipv4"]=="isolated"' >/dev/null
holder() {
    bench -d --name "$project-$1" --network "$net" --user 65534:65534 \
      --sysctl net.ipv6.conf.all.disable_ipv6=1 --sysctl net.ipv6.conf.default.disable_ipv6=1 \
      "$fixture" -c 'import signal; signal.pause()'
}
MB4_MAX_HOLDER=$(holder max-netns)
MB4_MAX_OUTER_HOLDER=$(holder max-outer-netns)
export MB4_MAX_HOLDER MB4_MAX_OUTER_HOLDER
ns() { d exec "$1" readlink /proc/self/ns/net; }
MB4_MAX_INNER_NETNS=$(ns "$MB4_MAX_HOLDER")
MB4_MAX_OUTER_NETNS=$(ns "$MB4_MAX_OUTER_HOLDER")
export MB4_MAX_INNER_NETNS MB4_MAX_OUTER_NETNS
test "$MB4_MAX_INNER_NETNS" != "$MB4_MAX_OUTER_NETNS"
peer=$(bench -d --name "$project-peer" --network "$net" --user 0:0 --cap-add NET_ADMIN \
    --tmpfs /run/secrets:rw,noexec,nosuid,nodev,size=64k "$fixture" /verify/bench.py peer)
wait_for d exec "$peer" wg show wgpeer public-key
peer_key=$(d exec "$peer" wg show wgpeer public-key)
peer_ip=$(d inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$peer")
outer_admin() {
    bench --rm --network "container:$MB4_MAX_OUTER_HOLDER" --user 0:0 --cap-add NET_ADMIN "$fixture" /verify/bench.py "$@"
}
outer_admin outer-policy "$peer_ip"
gateway=$(bench -d --name "$project-max-tunnel" --network "container:$MB4_MAX_HOLDER" --user 0:0 --cap-add NET_ADMIN \
    --mount "type=volume,src=$MB4_MAX_STATUS,dst=/run/max-tunnel" \
    --tmpfs /etc/max-tunnel:rw,noexec,nosuid,nodev,size=64k --tmpfs /run/secrets:rw,noexec,nosuid,nodev,size=64k \
    "$fixture" /verify/bench.py gateway "$peer_key")
wait_for d exec "$gateway" test -s /run/max-tunnel/isolated
wg_key=$(d exec "$gateway" wg show wgmax public-key)
d exec "$peer" wg set wgpeer peer "$wg_key" allowed-ips 198.18.126.2/32
listener() {
    bench -d --name "$project-$1" --network "container:$peer" --user 65532:65532 "$fixture" /verify/fixture.py "$2" "$3" >/dev/null
}
listener dns dns "$MB4_MAX_RESOLVER"
listener echo echo "$MB4_MAX_RESOLVER"
listener underlay-listener echo "$peer_ip"
wait_for d exec "$peer" python3 /verify/fixture.py peer "$peer_ip"
# Establish that the forbidden target actually answers on this underlay.
bench --rm --network "$net" --user 65532:65532 "$fixture" /verify/fixture.py peer "$peer_ip"
ok 'isolated network and reachable underlay control'

compose up -d max-inner-relay max-outer-relay
inner=$(compose ps -q max-inner-relay)
outer=$(compose ps -q max-outer-relay)
init=$(compose ps -a -q max-relay-init)
d inspect "$init" | jq -e '.[0] | .State.ExitCode==0 and .HostConfig.NetworkMode=="none" and .Config.User=="0:0" and .HostConfig.CapDrop==["ALL"] and .HostConfig.CapAdd==["CAP_CHOWN"]' >/dev/null
mounts() {
    d inspect "$1" | jq -e --arg ns "container:$2" --arg vol "$MB4_MAX_RELAY_IPC" --arg image "$relay" '.[0] |
      .Config.Image==$image and .Config.User=="65534:65534" and .HostConfig.NetworkMode==$ns and
      .HostConfig.ReadonlyRootfs and (.HostConfig.Privileged|not) and .HostConfig.CapDrop==["ALL"] and
      (.HostConfig.CapAdd|length)==0 and (.HostConfig.PortBindings|length)==0 and
      (.Mounts|length)==1 and (.Mounts[0] | .Type=="volume" and .Name==$vol and .Destination=="/ipc/max112" and .RW)' >/dev/null
}
mounts "$inner" "$MB4_MAX_HOLDER"; mounts "$outer" "$MB4_MAX_OUTER_HOLDER"
wait_for d exec "$inner" test -S /ipc/max112/inner.sock
wait_for d exec "$outer" test -S /ipc/max112/outer.sock
role_probe() { d exec -i "$1" python3 -I -S -B - role "$2" "$3" < "$dir/probe.py"; }
role_probe "$inner" inner "$MB4_MAX_INNER_NETNS"
role_probe "$outer" outer "$MB4_MAX_OUTER_NETNS"
for member in "$inner" "$outer"; do
    d exec "$member" sha256sum /usr/local/libexec/messagebox/relay.py | grep -F 336c9ebcf20a3a81bd59a1da910f4affbf71385f787825619449af21a41099a8
    test "$(d exec "$member" sha256sum /usr/share/doc/messagebox-max-relay/NOTICE.md | cut -d' ' -f1)" = "$(sha256sum docker/providers/max-relay/NOTICE.md | cut -d' ' -f1)"
done
ok 'published relay bytes, notices, role UIDs, namespaces and sole ciphertext volume'

compose_run() { compose run --rm -T --no-deps "$@"; }
as_foreign_holder() { (export MB4_MAX_HOLDER=$MB4_MAX_OUTER_HOLDER; compose_run "$@"); }
as_foreign_outer() { (export MB4_MAX_OUTER_HOLDER=$MB4_MAX_HOLDER; compose_run "$@"); }
as_foreign_ipc() { (export MB4_MAX_RELAY_IPC=$project-foreign-ipc; compose_run "$@"); }
deny wrong-init-ipc 78 max_relay_unavailable:ipc as_foreign_ipc max-relay-init
(
    export MB4_MAX_RELAY_IPC=$project-foreign-ipc MB4_MAX_RELAY_IPC_ID=$foreign_ipc_id
    compose_run max-relay-init > "$out/first-initializer.log" 2>&1 & first=$!
    compose_run max-relay-init > "$out/second-initializer.log" 2>&1 & second=$!
    result=0
    wait "$first" || result=1
    wait "$second" || result=1
    exit "$result"
)
ok 'two initializers accepted the same fresh private volume'
as_same_namespace() { (export MB4_MAX_OUTER_NETNS=$MB4_MAX_INNER_NETNS; compose_run "$@"); }
deny identical-holder-pair 78 max_relay_unavailable:namespace as_same_namespace max-inner-relay
deny wrong-inner-namespace 78 max_relay_unavailable:namespace as_foreign_holder max-inner-relay
deny wrong-outer-namespace 78 max_relay_unavailable:namespace as_foreign_outer max-outer-relay
deny wrong-private-ipc 78 max_relay_unavailable:ipc as_foreign_ipc max-inner-relay
deny wrong-outer-ipc 78 max_relay_unavailable:ipc as_foreign_ipc max-outer-relay
deny duplicate-inner 1 BlockingIOError compose_run max-inner-relay

wait_for d exec "$gateway" python3 /verify/fixture.py peer "$MB4_MAX_RESOLVER"
ready_state() { d exec "$gateway" python3 -c 'import json; assert json.load(open("/run/max-tunnel/status.json"))["ready"] is True'; }
wait_for ready_state
deny sdk-foreign-namespace 78 network_unavailable:status as_foreign_holder max-local
compose up -d max-local
sdk=$(compose ps -q max-local)
healthy() { test "$(d inspect --format '{{.State.Running}} {{.State.Health.Status}}' "$sdk")" = 'true healthy'; }
wait_for healthy
role_probe "$sdk" sdk "$MB4_MAX_INNER_NETNS"
d inspect "$MB4_MAX_HOLDER" "$MB4_MAX_OUTER_HOLDER" "$peer" "$gateway" "$init" "$inner" "$outer" "$sdk" |
    jq --arg inner "$MB4_MAX_INNER_NETNS" --arg outer "$MB4_MAX_OUTER_NETNS" --arg ipc "$MB4_MAX_RELAY_IPC_ID"       '{innerNamespace:$inner, outerNamespace:$outer, ipcIdentity:$ipc, roles:map({name:.Name, id:.Id,
        image:.Config.Image, network:.HostConfig.NetworkMode, user:.Config.User, capAdd:.HostConfig.CapAdd,
        capDrop:.HostConfig.CapDrop, readOnlyRoot:.HostConfig.ReadonlyRootfs,
        mounts:[.Mounts[] | {type:.Type, volume:.Name, target:.Destination, writable:.RW}]})}' > "$out/resources.json"
jq -e '(.roles|length)==8' "$out/resources.json" >/dev/null
d exec "$sdk" python3 -I -S -B -c 'import socket; s=socket.create_connection(("198.18.126.1",18080),2); assert s.recv(64)==b"mb4-055-local"; s.close()'
d exec "$gateway" python3 /verify/bench.py transport | tee "$out/wireguard.json"
jq -e '.fwmarkToInner>0 and .innerUidToWg>0 and .wgReceivedBytes>0 and .wgSentBytes>0' "$out/wireguard.json" >/dev/null
ok 'native WireGuard handshake, DNS and bidirectional SDK payload over both original relays'

counter() {
    if [ "$1" = outer ]; then outer_admin counter fixture_outer
    else d exec "$gateway" python3 /verify/bench.py counter max_lock; fi
}
blocked() {
    before=$(counter "$2")
    d exec -i "$1" python3 -I -S -B - direct "$peer_ip" < "$dir/probe.py"
    after=$(counter "$2")
    test "$after" -ge "$((before+3))"
    printf '%s deny counter %s -> %s\n' "$2" "$before" "$after" | tee -a "$out/scenarios.log"
}
blocked "$inner" inner
blocked "$outer" outer
blocked "$sdk" sdk
compose stop -t 3 max-outer-relay
stopped() { test "$(d inspect --format '{{.State.Running}}' "$sdk")" = false; }
wait_for stopped
deny sdk-after-relay-loss 78 network_unavailable:dns compose_run max-local
blocked "$inner" inner-after-loss
ok 'loss of transport fenced the running SDK and denied a new launch'
compose start max-outer-relay
wait_for d exec "$gateway" python3 /verify/fixture.py peer "$MB4_MAX_RESOLVER"
compose up -d max-local
sdk=$(compose ps -q max-local)
wait_for healthy
ok 'restored transport admits the SDK again'
# Observe the gateway's own status transition with both relays running.
d stop -t 5 "$gateway" >/dev/null
wait_for stopped
deny sdk-after-gateway-loss 78 network_unavailable:status compose_run max-local
deny telegram-separate 78 network_unavailable:mount compose_run telegram
ok 'gateway readiness loss and independent Telegram pre-exec gate'
