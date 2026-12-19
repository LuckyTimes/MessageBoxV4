#!/bin/sh
set -eu
umask 077
PATH=/usr/bin:/bin
export PATH

fail() { printf 'runtime_controller:%s\n' "$1" >&2; exit "${2:-1}"; }

docker_local() {
    env -i PATH="$PATH" HOME="$HOME" timeout -k 3s 45s docker --host unix:///var/run/docker.sock "$@"
}

compose() {
    env -i PATH="$PATH" HOME="$HOME" MB4_RUNTIME_PROJECT="$project" MB4_RUNTIME_DIRECTORY="$directory" \
        "MB4_${env_profile}_HOLDER=${holder:-}" "MB4_${env_profile}_STATUS=${status_volume:-}" \
        "MB4_${env_profile}_RESOLVER=${resolver:-}" timeout -k 3s 45s docker --host unix:///var/run/docker.sock \
        compose --env-file /dev/null --profile provider-controller --profile "$service" --project-name "$project" --file "$compose_file" "$@"
}

regular() {
    [ ! -L "$1" ] && [ -f "$1" ] && [ "$(stat -c '%u:%a:%h' -- "$1")" = "$uid:$2:1" ]
}

read_intent() {
    [ ! -L "$intent" ] || return 1
    if [ ! -e "$intent" ]; then printf 'stopped\n'; return; fi
    regular "$intent" 600 || return 1
    case "$(cat -- "$intent")" in
        running) echo running ;; stopped) echo stopped ;; *) return 1 ;;
    esac
}

save_intent() {
    intent_root=${intent%/*}
    temporary=$(mktemp -- "$intent_root/.intent.XXXXXXXX") || return 1
    if ! printf '%s\n' "$1" > "$temporary" || ! mv -T -- "$temporary" "$intent"; then
        rm -f -- "$temporary"
        return 1
    fi
    sync -f -- "$intent_root"
}

check_volume_identity() {
    volume_identity=$(docker_local volume inspect --format \
        '{{.Name}}|{{.Driver}}|{{json .Options}}|{{index .Labels "com.docker.compose.project"}}|{{index .Labels "com.docker.compose.volume"}}' "$1") ||
        fail inspect_failed
    case "$volume_identity" in
        "$1|local|null|$project|$2"|"$1|local|{}|$project|$2") ;;
        *) fail "$3" 65 ;;
    esac
}

network_status_scope() {
    service_role=$1-netns
    format='{{if .State.Running}}{{.Id}}|{{.NetworkSettings.SandboxID}}|{{.State.StartedAt}}|{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}{{end}}'
    identity=$(docker_local container inspect --format "$format" "$project-$service_role" 2>/dev/null) ||
        fail network_holder_unavailable 75
    [ -n "$identity" ] || fail network_holder_unavailable 75
    IFS='|' read -r holder_id sandbox started owner role <<EOF
$identity
EOF
    [ "$owner" = "$project" ] && [ "$role" = "$service_role" ] || fail foreign_network_holder 65
    case "$holder_id$sandbox" in *[!0-9a-f]*) fail invalid_network_identity 65 ;; esac
    [ "${#holder_id}" -eq 64 ] && [ "${#sandbox}" -eq 64 ] && [ -n "$started" ] || fail invalid_network_identity 65
    boot=$(cat /proc/sys/kernel/random/boot_id) || fail invalid_network_identity 65
    generation=$(printf '%s\n' "$boot" "$holder_id" "$sandbox" "$started" | sha256sum) || fail invalid_network_identity 65
    volume=${project}_${1}_status_${generation%% *}
    present=$(docker_local volume ls -q --filter "name=^$volume$") || fail docker_unavailable
    if [ -n "$present" ]; then check_volume_identity "$volume" "${1}_status" foreign_status_volume; fi
    [ "$identity" = "$(docker_local container inspect --format "$format" "$holder_id")" ] || fail network_holder_changed 75
    printf '%s %s\n' "$holder_id" "$volume"
}

# Inspect the roles as one set. Only the publisher can write status or manage the kernel policy.
profile_members() {
    members=$(docker_local container inspect "$holder" "$base-peer" "$base-dns" "$base-deny" "$base-tunnel") || fail network_gateway_unavailable 75
    bridges=$(docker_local network inspect "$base-underlay" "$base-route") || fail network_holder_unavailable 75
    printf '%s' "$members" | jq -er --argjson nets "$bridges" --arg project "$project" --arg base "$base" \
      --arg image "$profile_image" --arg p "$provider" --arg vol "$status_volume" --arg path "$status_path" --arg dns "$resolver" '
      def bridge($roles): .Driver=="bridge" and .Internal and (.EnableIPv6|not) and
        .Options["com.docker.network.bridge.gateway_mode_ipv4"]=="isolated" and .Labels["com.docker.compose.project"]==$project and
        ([.Containers[].Name]|sort)==($roles|map($base+"-"+.)|sort);
      def isolated($caps): .Image==$image and .State.Running and .Config.Labels["com.docker.compose.project"]==$project and
        (.HostConfig | .ReadonlyRootfs and (.Privileged|not) and .CapDrop==["ALL"] and (.CapAdd // [])==$caps and .PidMode=="" and
         (.Devices|length)==0 and (.PortBindings|length)==0 and ((.SecurityOpt // [])|any(startswith("no-new-privileges"))));
      def command($argv): .Path=="python3" and .Args==(["-E","-s","-B"]+$argv);
      def address: .NetworkSettings.Networks | select(length==1) | .[].IPAddress;
      select(length==5 and ($nets|length)==2 and ($nets[0]|bridge(["deny","netns"])) and ($nets[1]|bridge(["dns","netns","peer"]))) |
      .[0].Id as $holder | (.[1]|address) as $peer | select((.[2]|address)==$dns) |
      select(.[0] | isolated([]) and .Config.User=="65534:65534" and (.Mounts|length)==0 and
        command(["-c","import signal; signal.pause()"]) and (.NetworkSettings.Networks|keys)==[($base+"-route"),($base+"-underlay")]) |
      select(all(.[1:4][]; isolated([]) and .Config.User=="65532:65532" and (.Mounts|length)==0 and
        command(["/fixture/fixture.py",(if (.Name|endswith("-dns")) then "dns" else "echo" end),address]))) |
      .[4] | select(isolated(["CAP_NET_ADMIN"]) and .Config.User=="0:0" and .Config.Labels["com.docker.compose.service"]==($p+"-tunnel") and
        .HostConfig.NetworkMode==("container:"+$holder) and ($nets[0].IPAM.Config|length)==1 and
        command(["/fixture/publish.py",$p,$nets[0].IPAM.Config[0].Subnet,$peer]) and (.Mounts|length)==1 and
        (.Mounts[0]|.Type=="volume" and .Name==$vol and .Destination==$path and .RW)) | .Id' || fail network_gateway_mismatch 65
}

profile_pair() {
    pair=$(network_status_scope "$provider") || exit "$?"
    read -r holder status_volume <<EOF
$pair
EOF
    profile_image=sha256:4050d4ca73d50185d8033278babc9c550e328812755838332d3ec01e81e5af31
    base=$project-$provider
    regular "$directory/$provider-resolv.conf" 444 || fail invalid_profile_resolver 65
    read -r directive resolver extra < "$directory/$provider-resolv.conf" || fail invalid_profile_resolver 65
    [ "$directive" = nameserver ] && [ -z "$extra" ] || fail invalid_profile_resolver 65
    case "$resolver" in 198.18.*|198.19.*) ;; *) fail invalid_profile_resolver 65 ;; esac
    check_volume_identity "$status_volume" "${provider}_status" foreign_status_volume
    gateway=$(profile_members) || exit "$?"
    consumers=$(docker_local container ls -aq --no-trunc --filter "volume=$status_volume") || fail docker_unavailable
    for consumer in $consumers; do
        [ "$consumer" = "$gateway" ] || [ "$consumer" = "$cid" ] || fail foreign_status_consumer 65
    done
}

find_container() {
    cid=$(docker_local container ls -aq --no-trunc --filter "name=^/$project-$service$") || fail docker_unavailable
    [ -n "$cid" ] || return 0
    identity=$(docker_local container inspect --format \
        '{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}|{{.Image}}' "$cid") ||
        fail inspect_failed
    case "$identity" in
        "$project|$service|$image") ;;
        "$project|whatsapp|$inbound_wa"|"$project|whatsapp|$prior_wa"|"$project|whatsapp|$previous_wa"|"$project|whatsapp|$older_wa") [ "$provider" = whatsapp ] || fail foreign_container 65 ;;
        "$project|max-local|$previous_max"|"$project|max-local|$older_max") [ "$provider" = max ] || fail foreign_container 65 ;;
        "$project|telegram-local|$prior_telegram"|"$project|telegram-local|$previous_telegram"|"$project|telegram-local|$older_telegram") [ "$provider" = telegram ] || fail foreign_container 65 ;;
        *) fail foreign_container 65 ;;
    esac
}

observed_state() {
    if [ -z "$cid" ]; then echo absent; return; fi
    docker_local container inspect --format \
        '{{if .State.Running}}{{if .State.Health}}{{.State.Health.Status}}{{else}}unavailable{{end}}{{else}}offline{{end}}' "$cid"
}

report_state() { actual=$(observed_state) || fail inspect_failed; printf 'intent=%s runtime=%s\n' "$1" "$actual"; }

stop_runtime() {
    [ -n "$cid" ] || return 0
    docker_local container stop --time 5 "$cid" >/dev/null && [ "$(observed_state)" = offline ]
}

check_mount_owner() {
    volume=${project}_$1
    attached=$(docker_local container ls -aq --no-trunc --filter "volume=$volume") || fail docker_unavailable
    [ -z "$attached" ] || [ "$attached" = "$cid" ] || fail foreign_volume_consumer 65
    present=$(docker_local volume ls -q --filter "name=^$volume$") || fail docker_unavailable
    if [ -z "$present" ]; then
        if [ "$1" = "$state_role" ] && { [ "$desired" = running ] || [ -e "$intent.initialized" ]; }; then
            fail missing_state_volume 65
        fi
        return 0
    fi
    check_volume_identity "$volume" "$1" foreign_volume
}

preflight_start() {
    regular "$registry" 444 || fail invalid_fixture_registry 65
    checksum=$(sha256sum -- "$registry") || fail invalid_fixture_registry 65
    [ "${checksum%% *}" = "$registry_sha" ] || fail invalid_fixture_registry 65
    [ "$(docker_local image inspect --format '{{.Id}}' "$image")" = "$image" ] || fail missing_admitted_image 69
    for role in $private_roles; do check_mount_owner "$role"; done
    if [ "$provider" != whatsapp ]; then profile_pair; fi
}

disarm() {
    save_intent stopped || fail intent_write_failed
    stop_runtime || fail stop_unconfirmed
}

start_runtime() {
    save_intent stopped || fail intent_write_failed
    trap 'failed=$?; trap - 0; find_container; stop_runtime || exit 1; exit "$failed"' 0
    compose up -d --no-build --pull never --no-deps --no-recreate --wait --wait-timeout 25 "$service" || fail start_failed 75
    find_container
    [ "$(observed_state)" = healthy ] || fail start_failed 75
    expected_pair="${holder:-} ${status_volume:-} ${gateway:-}"
    preflight_start
    [ "$expected_pair" = "${holder:-} ${status_volume:-} ${gateway:-}" ] || fail network_holder_changed 75
    matches_composition || fail compose_drift 65
    if [ ! -d "$intent.initialized" ]; then mkdir -m 700 -- "$intent.initialized" || fail state_marker_failed; fi
    save_intent running || fail intent_write_failed
    trap - 0
    printf 'intent=running runtime=healthy\n'
}

lifecycle() {
    desired=$(read_intent) || desired=invalid
    find_container
    case "$action" in
        status) report_state "$desired"; return ;;
        stop) disarm; report_state stopped; return ;;
        reconcile)
            actual=$(observed_state) || fail inspect_failed
            case "$desired:$actual" in
                running:absent|stopped:absent|stopped:offline) report_state "$desired"; return ;;
                running:healthy)
                    if (preflight_start && matches_composition); then report_state running; return; fi ;;
            esac
            disarm; report_state stopped; return ;;
        restart) [ "$desired" = running ] || fail stopped 75 ;;
    esac
    [ "$desired" != invalid ] || fail invalid_intent 65
    if [ "$provider" != whatsapp ]; then
        trap 'failed=$?; trap - 0; disarm; exit "$failed"' 0
    fi
    preflight_start
    trap - 0
    if [ -n "$cid" ]; then
        if ! matches_composition; then
            # Explicit start only. Fence the old generation, keep named state, then remove by verified ID.
            if [ "$provider" = whatsapp ] && [ "$identity" = "$project|whatsapp|$image" ]; then fail compose_drift 65; fi
            disarm
            docker_local container rm "$cid" >/dev/null || fail stop_unconfirmed
            cid=
        elif [ "$action:$desired" = start:running ] && [ "$(observed_state)" = healthy ]; then
            report_state running; return
        else
            disarm
        fi
    fi
    start_runtime
}

matches_composition() {
    expected=$(compose config --hash "$service") || return 1
    actual_hash=$(docker_local container inspect --format '{{index .Config.Labels "com.docker.compose.config-hash"}}' "$cid") || return 1
    [ "$expected" = "$service $actual_hash" ] || return 1
    runtime=$(docker_local container inspect "$cid") || return 1
    printf '%s' "$runtime" | jq -e --arg p "$provider" --arg project "$project" --arg directory "$directory" \
        --arg image "$image" --arg holder "${holder:-}" --arg status "${status_volume:-}" --arg registry "$registry" '
      .[0] | .Mounts as $m |
      def mount($dest;$type;$src;$rw): any($m[]; .Destination==$dest and .Type==$type and .RW==$rw and
        (if $type=="bind" then .Source else .Name end)==$src);
      .Image==$image and .Config.User==(if $p=="telegram" then "10001:10001" else "65532:65532" end) and
      (.HostConfig | .ReadonlyRootfs and (.Privileged|not) and (.CapAdd|length)==0 and .CapDrop==["ALL"] and
       .PidMode=="" and (.PortBindings|length)==0 and (.Devices|length)==0 and .RestartPolicy.Name=="no" and
       ((.SecurityOpt // [])|any(startswith("no-new-privileges"))) and
       .NetworkMode==(if $p=="whatsapp" then "none" else ("container:"+$holder) end)) and
      (if $p=="whatsapp" then ($m|length)==3 and mount("/state";"volume";$project+"_state";true) and
        mount("/api";"volume";$project+"_api";true) and mount("/run/secrets/whatsapp-bindings.json";"bind";$registry;false)
       else mount("/state";"volume";$project+"_"+$p+"_state";true) and
        mount("/etc/resolv.conf";"bind";$directory+"/"+$p+"-resolv.conf";false) and
        mount("/registry/tokens.json";"bind";$registry;false) and
        (if $p=="max" then ($m|length)==5 and mount("/run/max-tunnel";"volume";$status;false) and
          mount("/api";"volume";$project+"_max_api";true)
         else ($m|length)==4 and mount("/run/t107";"volume";$status;false) end) end)
    ' >/dev/null
}

configure_provider() {
    service=$provider-local; intent=$directory/$provider-intent; registry=$directory/$provider-bindings.json
    previous_max=sha256:bd153f6e1df45b0d21160bae5990b1ea826dac89573ca7b1597f5da6c86f9801
    older_max=sha256:7969bfdcf180879044289a0808536875393da11c578c9744dc618f70c14c3582
    inbound_wa=sha256:e599fbb46826998d978425729cefa9c405326c1d12c655cf8a6501c39f659281
    prior_wa=sha256:cf91baa9f8f07582e11b9cef3dacc71d719ffef8c9cdd3739747d6fdc2a5e796
    previous_wa=sha256:c0af8d3351347ba7af9115dedb2a31d6848de1046fb32ee9e236c81697ea2b6c
    older_wa=sha256:477d48808111364cb29e9348fe533d4666e4a6df43dae553aad67967d361793c
    prior_telegram=sha256:4d3410b162e1c9235117346f46b8bb61f0f3e739060ad7ab891c5264006e3547
    previous_telegram=sha256:c3964b11d2ae7c5a37c58043e2f7bc19a9b803e0f3ce538ed0f8c2b46797ef4d
    older_telegram=sha256:b27bd5410b2cc097dff981fef0ab2a8a7ffaba1faf9f5617949e3b3395faa488
    state_role=${provider}_state; private_roles=$state_role
    case "$provider" in
        whatsapp) service=whatsapp; intent=$directory/intent; registry=$directory/bindings.json
            state_role=state; private_roles='state api'; env_profile=WHATSAPP
            registry_sha=dac791a79d18c38f2b47239b3cd22245674dea679fda0183cab5e3d1851d37b6
            image=sha256:7a158f32f8fefcac2254a73f98484f7cf48a355bccc64514b5c817d305608290 ;;
        max) env_profile=MAX; status_path=/run/max-tunnel; private_roles='max_state max_api'
            registry_sha=6854717313713d04b9b444922cf8f227184226e2ffff5dbc07d54cf97fda136f
            image=sha256:20133e93c014e604e59a683af0c470400a94c8378032484f70933e7ca0216d4f ;;
        telegram) env_profile=TELEGRAM; status_path=/run/t107
            registry_sha=de2375d8342e05169f18509804ca5287a1292ee1f6ca1915be717751d4f1cac5
            image=sha256:9796814e8b34b4e9633b8bb7184d5182f61180e6d1a6f7f6799d34de91a62ba0 ;;
    esac
}

# An assignment manages an already allocated SDK. Only the deployment owner provisions
# its volumes, private registry and transport roles. Compose create leaves the SDK stopped.
assignment_request() {
    printf 'require\n' >&5 || fail assignment_unavailable 75
    allocation=$(timeout 15s head -n 1 <&6) && [ -n "$allocation" ] || fail assignment_unavailable 75
    subject=$(stat -Lc 'posix-dir:%u:%d:%i' "$owner_fd") || fail assignment_unavailable 75
    [ "$(assigned_field .controllerId)" = "$subject" ] && [ "$(stat -Lc 'posix-dir:%u:%d:%i' "$directory")" = "$subject" ] || fail instance_changed 75
    fingerprint=$(printf '%s' "$allocation" | sha256sum | cut -d' ' -f1)
}

assigned_poll() {
    case "$provider" in
        telegram)
            printf 'poll\n' >&5 || fail assignment_unavailable 75
            poll_reply=$(timeout 15s head -n 1 <&6) || fail assignment_unavailable 75 ;;
        *)
            poll_reply=unavailable
            if [ -n "$relay_address" ]; then
                polled_address=$relay_address
                printf 'poll %s %s\n' "$relay" "$polled_address" >&5 || fail assignment_unavailable 75
                poll_reply=$(timeout 15s head -n 1 <&6) || fail assignment_unavailable 75
                assigned_socket && [ "$relay_address" = "$polled_address" ] || fail allocation_mismatch 65
            fi ;;
    esac
    case "$poll_reply" in acknowledged|unknown|unavailable) ;; *) fail assignment_unavailable 75 ;; esac
    if [ "$poll_reply" != "$journal_status" ]; then
        printf 'journal=%s\n' "$poll_reply"
        journal_status=$poll_reply
    fi
}

assignment_authority() {
    case ${MESSAGEBOX_RUNTIME_INVENTORY_FILE:-} in /*) ;; *) fail missing_inventory 65 ;; esac
    MB4_INVENTORY_DIRECTORY=$(dirname -- "$MESSAGEBOX_RUNTIME_INVENTORY_FILE")
    MB4_INVENTORY_NAME=$(basename -- "$MESSAGEBOX_RUNTIME_INVENTORY_FILE")
    case "$MB4_INVENTORY_NAME" in ''|*[!a-zA-Z0-9._-]*) fail invalid_inventory 65 ;; esac
    MB4_AUTHORITY_INSTANCE=$directory
    export MB4_INVENTORY_DIRECTORY MB4_INVENTORY_NAME MB4_AUTHORITY_INSTANCE
    channel=$(mktemp -d -- "$owner_fd/.authority.XXXXXXXX") || fail authority_io
    mkfifo -m 600 -- "$channel/request" "$channel/reply" || fail authority_io
    docker --host unix:///var/run/docker.sock compose --env-file /dev/null --project-name "$project" \
      -f "$prog/compose.yaml" run --rm -T --no-deps runtime-authority "$tenant" "$account" \
      <"$channel/request" >"$channel/reply" 9<&- &
    authority_pid=$!
    exec 5>"$channel/request"
    exec 6<"$channel/reply"
}

assigned_field() { printf '%s' "$allocation" | jq -er "$1"; }

# Allow the API to read the controller's observations beside the owner inventory.
# The same directory lock serializes publication, stop, and replacement for this writer.
assigned_health_path() {
    inventory_file=${MESSAGEBOX_RUNTIME_INVENTORY_FILE:-}
    case "$inventory_file" in /*) ;; *) return 1 ;; esac
    [ "$(realpath -m -- "$inventory_file")" = "$inventory_file" ] || return 1
    health_subject=$(stat -Lc 'posix-dir:%u:%d:%i' "$owner_fd") || return 1
    health_key=$(printf '%s\n' "$health_subject" "$tenant" "$account" | sha256sum) || return 1
    printf '%s.health-%s.json\n' "$inventory_file" "${health_key%% *}"
}

assigned_health_publish() (
    health_digest=$1; health_readiness=$2; health_time=$3
    case "$health_digest" in ''|*[!0-9a-f]*) return 1 ;; esac
    case "$health_time" in ''|*[!0-9]*) return 1 ;; esac
    [ "${#health_digest}" -eq 64 ] || return 1
    health_path=$(assigned_health_path) || return 1
    health_temp=$(mktemp -- "${health_path%/*}/.runtime-health.XXXXXXXX") || return 1
    trap 'rm -f -- "$health_temp"' 0
    printf '{"version":1,"allocationDigest":"%s","observedAtMs":%s,"readiness":"%s"}\n' \
        "$health_digest" "$health_time" "$health_readiness" > "$health_temp" &&
        mv -Tf -- "$health_temp" "$health_path"
)

assigned_health_clear() {
    health_path=$(assigned_health_path) || return 0
    rm -f -- "$health_path"
}

assigned_health_observed() {
    health_time=$(date +%s%3N) || health_time=
    actual=$(observed_state) || return 1
    case "$actual" in
        healthy) assigned_health_publish "$first" ready "$health_time" || : ;;
        offline|starting|unhealthy) assigned_health_publish "$first" unavailable "$health_time" || : ;;
        *) assigned_health_clear || : ;;
    esac
    [ "$actual" = healthy ]
}

assigned_volume() {
    name=$(assigned_field "$1.id") && revision=$(assigned_field "$1.generation") || return 1
    observed=$(docker_local volume inspect --format \
      '{{.Driver}}|{{json .Options}}|{{index .Labels "messagebox.volume-generation"}}' -- "$name") || return 1
    case "$observed" in "local|null|$revision"|"local|{}|$revision") ;; *) return 1 ;; esac
    consumers=$(docker_local container ls -aq --no-trunc --filter "volume=$name") || return 1
    shift
    for consumer in $consumers; do
        case " $* " in *" $consumer "*) ;; *) return 1 ;; esac
    done
}

# These IDs are returned by the owning facade. Check their actual namespaces and mounts.
assigned_socket() {
    relay=$(assigned_field .route.socket.apiRelayId) && api=$(assigned_field .route.socket.volume.id) || return 1
    assigned_volume .route.socket.volume "$cid" "$relay" || return 1
    relay_address=
    relay_details=$(docker_local container inspect "$relay") || return 1
    printf '%s' "$relay_details" | jq -e --arg api "$api" '
      .[0] | .State.Running and .Config.User=="65532:65532" and .HostConfig.ReadonlyRootfs and
      (.HostConfig.Privileged|not) and (.HostConfig.CapAdd|length)==0 and .HostConfig.CapDrop==["ALL"] and
      .HostConfig.PidMode=="" and (.HostConfig.PortBindings|length)==0 and (.HostConfig.Devices|length)==0 and
      (.HostConfig.SecurityOpt|any(startswith("no-new-privileges"))) and (.Mounts|length)==1 and
      (.Mounts[0]|.Type=="volume" and .Name==$api and .Destination=="/api")' >/dev/null || return 1
    # Private Unix API readers may be isolated or on an internal service bridge.
    relay_mode=$(printf '%s' "$relay_details" | jq -er '.[0].HostConfig.NetworkMode') || return 1
    if [ "$relay_mode" != none ]; then
        case "$relay_mode" in host|bridge|default|container:*|'') return 1 ;; esac
        networks=$(printf '%s' "$relay_details" | jq -er '.[0].NetworkSettings.Networks[].NetworkID') || return 1
        [ -n "$networks" ] || return 1
        for network_id in $networks; do
            [ "$(docker_local network inspect --format '{{.Internal}}' "$network_id")" = true ] || return 1
        done
        # Route private journal HTTP only to a read-only relay with one observed internal address.
        relay_address=$(printf '%s' "$relay_details" | jq -r '
          .[0] | select(.Mounts[0].RW==false) | .NetworkSettings.Networks |
          to_entries | select(length==1) | .[0].value.IPAddress // empty') || return 1
    fi
}

assigned_telegram_network() {
    net=$(assigned_field .route.tcp.networkId) && address=$(assigned_field .route.tcp.address) || return 1
    [ "$(assigned_field .route.tcp.port)" = 8080 ] || return 1
    docker_local network inspect -- "$net" | jq -e --arg net "$net" --arg holder "$holder" --arg address "$address" '
      .[0] | .Id==$net and .Internal and .Driver=="bridge" and (.EnableIPv6|not) and
      (.Containers[$holder].IPv4Address | split("/")[0])==$address' >/dev/null || return 1
    docker_local container inspect -- "$holder" | jq -e --arg net "$net" --arg addr "$address" '
      .[0].NetworkSettings.Networks | length==1 and any(.[]; .NetworkID==$net and .IPAddress==$addr)' >/dev/null
}

assigned_tunnel() {
    holder=$(assigned_field .route.tunnel.holderId) && ns=$(assigned_field .route.tunnel.namespaceId) &&
      gateway=$(assigned_field .route.tunnel.gatewayId) && inner=$(assigned_field .route.tunnel.innerRelayId) &&
      outer=$(assigned_field .route.tunnel.outerRelayId) && ipc=$(assigned_field .route.tunnel.ipcVolume.id) &&
      status_volume=$(assigned_field .route.tunnel.statusVolume.id) || return 1
    assigned_volume .route.tunnel.statusVolume "$gateway" "$cid" || return 1
    assigned_volume .route.tunnel.ipcVolume "$inner" "$outer" "$initializer" || return 1
    for role_id in "$holder" "$gateway" "$inner"; do
        [ "$(docker_local exec "$role_id" readlink /proc/self/ns/net)" = "$ns" ] || return 1
    done
    outer_ns=$(docker_local exec "$outer" readlink /proc/self/ns/net) || return 1
    [ "$outer_ns" != "$ns" ] || return 1
    outer_mode=$(docker_local container inspect --format '{{.HostConfig.NetworkMode}}' "$outer") || return 1
    outer_holder=${outer_mode#container:}
    case "$outer_holder" in ''|*[!0-9a-f]*) return 1 ;; esac
    [ "${#outer_holder}" -eq 64 ] && [ "$outer_holder" != "$holder" ] || return 1
    relay_entry=$(docker_local image inspect --format '{{json .Config.Entrypoint}}' "$relay_image") || return 1
    ipc_identity=$(docker_local exec "$inner" stat -c '%d:%i' "$ipc_path") || return 1
    [ "$(docker_local exec "$outer" stat -c '%d:%i' "$ipc_path")" = "$ipc_identity" ] || return 1
    # The outer relay's immutable container configuration identifies its privately provisioned holder.
    docker_local container inspect "$outer" "$outer_holder" | jq -e '.[0].Config.Labels["com.docker.compose.project"] as $project |
      ($project|type)=="string" and ($project|length)>0 and (.[1]|.Config.Labels["com.docker.compose.project"]==$project and
      .State.Running and (.HostConfig.Privileged|not) and (.HostConfig.CapAdd|length)==0 and .HostConfig.CapDrop==["ALL"] and
      (.Mounts|length)==0 and .HostConfig.ReadonlyRootfs and (.HostConfig.PortBindings|length)==0 and
      .HostConfig.PidMode=="" and (.HostConfig.Devices|length)==0 and (.HostConfig.GroupAdd|length)==0 and
      (.HostConfig.SecurityOpt|any(startswith("no-new-privileges"))) and
      (.HostConfig.NetworkMode | .!="host" and .!="bridge" and .!="default" and (startswith("container:")|not)))' >/dev/null || return 1
    [ "$(docker_local exec "$outer_holder" readlink /proc/self/ns/net)" = "$outer_ns" ] || return 1
    docker_local container inspect "$holder" "$gateway" "$inner" "$outer" |
      jq -e --arg holder "$holder" --arg ipc "$ipc" --arg status "$status_volume" \
        --arg image "$relay_image" --arg dest "$ipc_path" --arg prefix "$env_profile" --arg status_path "$status_path" \
        --argjson entry "$relay_entry" --arg ns "$ns" --arg outer "$outer_ns" --arg identity "$ipc_identity" '
      def safe: .State.Running and (.HostConfig.Privileged|not) and .HostConfig.CapDrop==["ALL"] and
        .HostConfig.ReadonlyRootfs and .HostConfig.PidMode=="" and (.HostConfig.PortBindings|length)==0 and
        (.HostConfig.Devices|length)==0 and (.HostConfig.GroupAdd|length)==0 and (.HostConfig.SecurityOpt|any(startswith("no-new-privileges")));
      def hasVolume($name;$dest): any(.Mounts[]; .Type=="volume" and .Name==$name and .Destination==$dest and .RW);
      all(.[]; safe) and
      (.[0] | (.HostConfig.CapAdd|length)==0 and (.Mounts|length)==0) and
      (.[1] | .HostConfig.NetworkMode==("container:"+$holder) and .HostConfig.CapAdd==["CAP_NET_ADMIN"] and
        hasVolume($status;$status_path)) and
      (.[2].HostConfig.NetworkMode==("container:"+$holder)) and
      all(.[2:4][]; (.HostConfig.CapAdd|length)==0 and .Config.User=="65534:65534" and
        .HostConfig.ReadonlyRootfs and (.Mounts|length)==1 and .Mounts[0].Name==$ipc) and
      (all(.[2:4][]; .Config.Image==$image and .Image==($image|split("@")[1]) and .Config.Entrypoint==$entry and
          (.Config.Env | index($prefix+"_RELAY_INNER_NETNS="+$ns)!=null and index($prefix+"_RELAY_OUTER_NETNS="+$outer)!=null and
            index($prefix+"_RELAY_IPC_ID="+$identity)!=null)
          and hasVolume($ipc;$dest)) and .[2].Config.Cmd==["inner"] and .[3].Config.Cmd==["outer"])' >/dev/null || return 1
    if [ "$provider" = telegram ]; then
        assigned_telegram_network || return 1
        docker_local container inspect "$gateway" | jq -e --arg image "$tg_gateway_image" --arg directory "$directory" '
          .[0] | .Config.Image==$image and .Image==($image|split("@")[1]) and .Config.User=="0:0" and
          .Config.Entrypoint==["python3","-E","-s","-S","-B","/tunnel/gateway.py"] and (.Config.Cmd|length)==0 and
          (.Mounts|length)==2 and any(.Mounts[]; .Type=="bind" and .Source==($directory+"/telegram-wg-key") and
             .Destination=="/run/secrets/telegram_wg_private" and (.RW|not))' >/dev/null || return 1
    fi
    resolver_file=$directory/$provider-resolv.conf
    [ "$(realpath -e -- "$resolver_file")" = "$resolver_file" ] &&
      [ "$(sha256sum -- "$resolver_file" | cut -d' ' -f1)" = "$(assigned_field .route.tunnel.resolver.sha256)" ] &&
      [ "$(awk '$1=="nameserver"{print $2}' "$resolver_file")" = "$(assigned_field .route.tunnel.resolver.address)" ] || return 1
}

assigned_observe() {
    [ "$(assigned_field .route.provider)" = "$provider" ] || return 1
    assigned_volume .stateVolume "$cid" || return 1
    # The completed initializer may retain its ciphertext mount.
    initializer=
    if [ "$provider" != whatsapp ]; then
        case "$provider" in
            telegram) relay_image=mb4-102-telegram-relay@sha256:83a52b79db43172872792fdbf5b20355711bd6e5db9b98fe15e590480e293fee
                tg_gateway_image=mb4-102-telegram-gateway@sha256:e4f60989431bfe71799c23397f7f3b4e2f37d1d9fc686647e8b0367b2fffd5a4
                ipc_path=/ipc/t107 ;;
            max) relay_image=mb4-126-max-relay@sha256:bc5ec97f511fdbdc19193b7710d48bb2794c1dbfe20eb4c47c8ad7fc06114392
                ipc_path=/ipc/max112 ;;
        esac
        initializer=$(docker_local container ls -aq --no-trunc --filter "label=com.docker.compose.project=$project" \
          --filter "label=com.docker.compose.service=$provider-relay-init") || return 1
        if [ -n "$initializer" ]; then
            case "$initializer" in *[!0-9a-f]*) return 1 ;; esac
            [ "${#initializer}" -eq 64 ] || return 1
            docker_local container inspect "$initializer" | jq -e --arg image "$relay_image" --arg dest "$ipc_path" \
              --arg volume "$(assigned_field .route.tunnel.ipcVolume.id)" '.[0] | .State.Status=="exited" and .State.ExitCode==0 and
              .Config.Image==$image and .Config.User=="0:0" and .Config.Cmd==["init"] and .HostConfig.NetworkMode=="none" and
              (.Mounts|length)==1 and (.Mounts[0]|.Type=="volume" and .Name==$volume and .Destination==$dest and .RW) and
              .HostConfig.CapDrop==["ALL"] and .HostConfig.CapAdd==["CAP_CHOWN"]' >/dev/null || return 1
        fi
    fi
    if [ "$provider" != telegram ]; then assigned_socket || return 1; fi
    if [ "$provider" != whatsapp ]; then assigned_tunnel || return 1; fi
    [ "$(realpath -e -- "$registry")" = "$registry" ] && [ -f "$registry" ] || return 1
    [ "file:$(stat -c '%d:%i' -- "$registry")" = "$(assigned_field .registry.identity)" ] &&
      [ "$(sha256sum -- "$registry" | cut -d' ' -f1)" = "$(assigned_field .registry.sha256)" ] || return 1
    jq -e --argjson a "$allocation" 'length>0 and all(.[]; .company_id==$a.account.companyId and
      (.connector_id//$a.account.provider)==$a.account.provider and .account_ids==[$a.account.nativeAccountId] and
      (.can_register_accounts//false)==false)' "$registry" >/dev/null || return 1
    if [ "$provider" != whatsapp ]; then resolver=$(assigned_field .route.tunnel.resolver.address) || return 1; fi
    allowed_env=$(compose config --format json "$service" | jq -ec --arg service "$service" '.services[$service].environment // {}') || return 1
    sdk=$(docker_local container inspect "$cid") && defaults=$(docker_local image inspect --format '{{json .Config}}' "$image") || return 1
    printf '%s' "$sdk" | jq -e --argjson a "$allocation" --argjson defaults "$defaults" --arg registry "$registry" \
      --argjson approved "$allowed_env" --arg directory "$directory" --arg service "$service" --arg project "$project" --arg image "$image" '
      .[0] | .Mounts as $m | $a.route.provider as $p |
      def mount($dest;$type;$src;$rw): any($m[]; .Destination==$dest and .Type==$type and .RW==$rw and
        (if $type=="bind" then .Source else .Name end)==$src);
      def environment: map(capture("^(?<key>[^=]+)=(?<value>.*)$")) | from_entries;
      (.Config.Env|environment)==(($defaults.Env//[]|environment)+$approved) and
      .Image==$image and .Config.Labels["com.docker.compose.project"]==$project and .Config.Labels["com.docker.compose.service"]==$service and
      .Config.Entrypoint==$defaults.Entrypoint and .Config.Cmd==$defaults.Cmd and .Config.Healthcheck==$defaults.Healthcheck and
      .Config.User==(if $p=="telegram" then "10001:10001" else "65532:65532" end) and
      (.HostConfig | .ReadonlyRootfs and (.Privileged|not) and (.CapAdd|length)==0 and .CapDrop==["ALL"] and
       .PidMode=="" and (.PortBindings|length)==0 and (.Devices|length)==0 and (.GroupAdd|length)==0 and
       .RestartPolicy.Name=="no" and (.SecurityOpt|any(startswith("no-new-privileges"))) and
       .NetworkMode==(if $p=="whatsapp" then "none" else ("container:"+$a.route.tunnel.holderId) end)) and
      mount("/state";"volume";$a.stateVolume.id;true) and
      (if $p=="whatsapp" then ($m|length)==3 and mount("/run/secrets/whatsapp-bindings.json";"bind";$registry;false)
       else mount("/registry/tokens.json";"bind";$registry;false) and
         mount("/etc/resolv.conf";"bind";$directory+"/"+$p+"-resolv.conf";false) and
         (if $p=="telegram" then ($m|length)==4 and mount("/run/t107";"volume";$a.route.tunnel.statusVolume.id;false)
          else ($m|length)==5 and mount("/run/max-tunnel";"volume";$a.route.tunnel.statusVolume.id;false) end) end) and
      ($p=="telegram" or mount("/api";"volume";$a.route.socket.volume.id;true))' >/dev/null || return 1
    if [ "$provider" = telegram ] && [ "$(observed_state)" = healthy ]; then
        [ "$(docker_local exec "$cid" stat -c 'file:%d:%i' /registry/tokens.json)" = "$(assigned_field .registry.identity)" ] &&
          [ "$(docker_local exec "$cid" sha256sum /registry/tokens.json | cut -d' ' -f1)" = "$(assigned_field .registry.sha256)" ] &&
          [ "$(docker_local exec "$cid" sha256sum /etc/resolv.conf | cut -d' ' -f1)" = "$(assigned_field .route.tunnel.resolver.sha256)" ] || return 1
        # The holder owns the interface. Check that the assigned worker also owns the listener.
        docker_local exec -i "$cid" python3 -ISB - "$address" < "$prog/docker/providers/telegram-relay/check-listener.py" || return 1
    fi
}

assigned_record() {
    tmp=$(mktemp -- "$owner_fd/.writer.XXXXXXXX") || fail writer_record
    printf '%s %s %s %s %s\n' "$tenant" "$account" "$provider" "$cid" "$fingerprint" > "$tmp" &&
      mv -T -- "$tmp" "$record" && sync -f -- "$owner_fd" || fail writer_record
}

assigned_fence() {
    if [ ! -e "$record" ]; then assigned_health_clear || :; return 0; fi
    regular "$record" 600 || return 1
    read -r saved_tenant saved_account saved_provider saved_id saved_hash < "$record" || return 1
    [ "$tenant" = "$saved_tenant" ] && [ "$account" = "$saved_account" ] || return 1
    case "$saved_id" in ''|*[!0-9a-f]*) return 1 ;; esac
    [ "${#saved_id}" -eq 64 ] || return 1
    assigned_health_clear || :
    present=$(docker_local container ls -aq --no-trunc --filter "id=$saved_id") || return 1
    if [ -n "$present" ]; then
        [ "$present" = "$saved_id" ] || return 1
        owner=$(docker_local container inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' "$saved_id") || return 1
        [ "$owner" = "$project" ] || return 1
        docker_local container stop --time 5 "$saved_id" >/dev/null || return 1
        [ "$(docker_local container inspect --format '{{.State.Running}}' "$saved_id")" = false ] || return 1
    fi
    save_intent stopped || return 1
    assigned_health_publish "$saved_hash" unavailable "$(date +%s%3N)" || :
}

assigned_monitor() {
    monitor=
    if [ ! -e "$owner_fd/monitor" ]; then (set -C; : > "$owner_fd/monitor") || fail monitor_lock; fi
    regular "$owner_fd/monitor" 600 || fail monitor_lock
    exec 8< "$owner_fd/monitor"
    flock -xn 8 || return 0
    monitor=owned
    (
        trap - 0 HUP INT TERM PIPE
        # Reopen both locks as independent file descriptions before dropping the inherited locks.
        exec 7< "$owner_fd" 4< "$owner_fd/monitor"
        exec 9<&7 7<&- 8<&- 5>&- 6<&-
        flock -x 4 && flock -x 9 || exit 1
        if [ -d "$channel" ]; then
            rm -f -- "$channel/request" "$channel/reply"
            rmdir -- "$channel"
        fi
        [ "$(read_intent)" = running ] && regular "$record" 600 || exit 0
        read -r _ _ _ guarded_id guarded_hash < "$record" || exit 1
        [ "$guarded_id" = "$cid" ] && [ "$guarded_hash" = "$first" ] || exit 0
        assigned_fence
    ) </dev/null >/dev/null 2>&1 &
}

assigned_cleanup() {
    result=$?
    trap - 0 HUP INT TERM PIPE
    if [ "$result" -ne 0 ] || [ "${monitor:-}" = owned ]; then
        flock -x -w 40 9 || exit 1
        if [ -e "$record" ]; then
            read -r _ _ _ latest_id latest_hash < "$record" || exit 1
            if [ -z "${owned_id:-}" ] || { [ "$latest_id" = "$owned_id" ] && [ "$latest_hash" = "$owned_hash" ]; }; then
                assigned_fence || result=1
            fi
        fi
    fi
    if [ -n "${channel:-}" ]; then
        exec 5>&- 6<&-
        if [ -n "${authority_pid:-}" ]; then wait "$authority_pid" || :; fi
        rm -f -- "$channel/request" "$channel/reply"
        rmdir -- "$channel"
    fi
    exit "$result"
}

assigned_main() {
    [ "$#" -eq 4 ] || fail usage 64
    action=$1; directory=$2; tenant=$3; account=$4
    case "$action" in start|restart|stop|reconcile) ;; *) fail usage 64 ;; esac
    prog=$(CDPATH= cd -P -- "$(dirname -- "$0")/../.." && pwd -P)
    case "$directory/" in "$prog/.cache/messagebox-v4/MB4-102/"*"/") ;; *) fail unsafe_instance_directory 65 ;; esac
    instance=$(basename -- "$directory")
    case "$instance" in ''|*[!a-z0-9-]*) fail invalid_instance 64 ;; esac
    [ "${#instance}" -le 32 ] || fail invalid_instance 64
    uid=$(id -u)
    [ "$(realpath -e -- "$directory")" = "$directory" ] && [ "$(stat -c '%u:%a' -- "$directory")" = "$uid:700" ] || fail unsafe_instance_directory 65
    exec 9< "$directory"
    flock -x -w 12 9 || fail instance_busy 75
    project=mb4-102-assigned-$instance
    owner_fd=/proc/self/fd/9
    intent=$owner_fd/assigned-intent; record=$owner_fd/assigned-writer
    if [ -e "$record" ]; then
        regular "$record" 600 && read -r saved_tenant saved_account saved_provider saved_id saved_hash < "$record" || fail invalid_record 65
        [ "$tenant" = "$saved_tenant" ] && [ "$account" = "$saved_account" ] || fail different_assignment 65
    fi
    if [ "$action" = stop ]; then assigned_fence || fail stop_unconfirmed; save_intent stopped; echo 'intent=stopped'; return; fi
    desired=$(read_intent) || fail invalid_intent 65
    case "$action:$desired" in restart:stopped) fail stopped 75 ;; reconcile:stopped) assigned_fence || fail stop_unconfirmed; echo 'intent=stopped'; return ;; esac
    trap assigned_cleanup 0
    trap 'exit 143' TERM; trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 75' PIPE
    assignment_authority
    assignment_request
    provider=$(assigned_field .account.provider)
    configure_provider
    intent=$owner_fd/assigned-intent
    compose_file=$prog/compose.yaml
    cid=$(docker_local container ls -aq --no-trunc --filter "name=^/$project-$service$") || fail docker_unavailable
    [ -n "$cid" ] || fail unprovisioned_runtime 75
    if [ "$desired" = running ]; then
        [ "${saved_id:-}" = "$cid" ] && [ "$saved_hash" = "$fingerprint" ] || fail assignment_changed 75
    fi
    first=$fingerprint
    assigned_observe || fail allocation_mismatch 65
    assignment_request
    [ "$first" = "$fingerprint" ] || fail assignment_changed 75
    owned_id=$cid; owned_hash=$first; monitor=
    if [ "$action" != reconcile ]; then assigned_monitor; fi
    actual=$(observed_state) || fail inspect_failed
    if [ "$desired:$actual" != running:healthy ] || [ "$action" = restart ]; then
        [ "$action" != reconcile ] || fail unhealthy 75
        if [ "$actual" != offline ]; then
            [ "$desired" = running ] || fail unowned_writer 65
            assigned_fence || fail stop_unconfirmed
        fi
        assigned_health_clear || :
        assigned_record
        save_intent running || fail intent_write_failed
        docker_local container start "$cid" >/dev/null || fail start_failed 75
        count=0
        until [ "$(observed_state)" = healthy ]; do
            assignment_request
            [ "$first" = "$fingerprint" ] && [ "$count" -lt 30 ] || fail start_failed 75
            count=$((count+1)); sleep 1
        done
    fi
    announced=false; journal_status=
    while :; do
        assigned_observe || fail allocation_mismatch 65
        assignment_request
        [ "$first" = "$fingerprint" ] && assigned_health_observed || fail unhealthy 75
        if [ "$announced" = false ]; then echo 'intent=running runtime=healthy'; announced=true; fi
        [ "$monitor" = owned ] || return 0
        assigned_poll
        flock -u 9
        sleep 2
        flock -x -w 40 9 || fail instance_busy 75
        # A concurrent explicit stop or replacement has already fenced this generation.
        read -r _ _ _ latest_id latest_hash < "$record" || fail invalid_record 65
        if [ "$(read_intent)" != running ] || [ "$latest_id" != "$owned_id" ] || [ "$latest_hash" != "$owned_hash" ]; then
            monitor=; return 0
        fi
    done
}

main() {
    if [ "${1:-}" = assigned ]; then shift; assigned_main "$@"; return; fi
    action=${1:-}
    case "$action" in start|stop|restart|reconcile|status|network-status-scope) ;; *) fail usage 64 ;; esac
    [ "$#" -ge 2 ] && [ "$#" -le 3 ] || fail usage 64
    case "$2" in ''|*[!a-z0-9-]*) fail invalid_instance 64 ;; esac
    [ "${#2}" -le 32 ] || fail invalid_instance 64
    provider=${3:-whatsapp}
    case "$provider" in max|telegram|whatsapp) ;; *) fail invalid_profile 64 ;; esac
    if [ "$action" = network-status-scope ] && [ "$provider" = whatsapp ]; then fail invalid_profile 64; fi
    prog=$(CDPATH= cd -P -- "$(dirname -- "$0")/../.." && pwd -P)
    cache=$prog/.cache/messagebox-v4/MB4-102
    directory=$cache/instances/$2
    legacy=$cache/local-native-runtime-controller-composition-20261130/instances/$2
    if [ -e "$legacy" ]; then
        [ ! -e "$directory" ] || fail ambiguous_instance_directory 65
        directory=$legacy
    fi
    uid=$(id -u)
    [ "$(realpath -e -- "$directory" 2>/dev/null)" = "$directory" ] && [ -d "$directory" ] &&
        [ "$(stat -c '%u:%a' -- "$directory")" = "$uid:700" ] || fail unsafe_instance_directory 65
    exec 9< "$directory"
    flock -x -w 40 9 || fail instance_busy 75
    trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM
    project=mb4-102-local-$2
    compose_file=$prog/compose.yaml
    if [ "$action" = network-status-scope ]; then network_status_scope "$provider"; return; fi
    configure_provider
    lifecycle
}

# Unit tests source the policy functions and supply observations at the Docker boundary.
case "${0##*/}" in runtime-controller.sh) main "$@" ;; esac
