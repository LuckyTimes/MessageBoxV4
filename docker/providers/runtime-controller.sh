#!/bin/sh
set -eu
umask 077
PATH=/usr/bin:/bin
export PATH

fail() {
    printf 'runtime_controller:%s\n' "$1" >&2
    exit "${2:-1}"
}

action=${1:-}
case "$action" in
    start|stop|restart|reconcile|status)
        [ "$#" -eq 2 ] || fail usage 64
        ;;
    network-status-scope)
        [ "$#" -eq 3 ] || fail usage 64
        case "$3" in telegram|max) ;; *) fail invalid_profile 64 ;; esac
        ;;
    *) fail usage 64 ;;
esac
case "$2" in ''|*[!a-z0-9-]*) fail invalid_instance 64 ;; esac
[ "${#2}" -le 32 ] || fail invalid_instance 64

prog=$(CDPATH= cd -P -- "$(dirname -- "$0")/../.." && pwd -P)
directory=$prog/.cache/messagebox-v4/MB4-102/local-native-runtime-controller-composition-20261130/instances/$2
project=mb4-102-local-$2
container=$project-whatsapp
registry=$directory/bindings.json
intent=$directory/intent
compose_file=$prog/docker/providers/runtime-compose.yaml
whatsapp_id=sha256:1dcec984b939abb9491cba6573eb1e64f5eded58bc8f94657b5e250158f3aced
registry_size=473
registry_sha=dac791a79d18c38f2b47239b3cd22245674dea679fda0183cab5e3d1851d37b6
uid=$(id -u)
[ "$(realpath -e -- "$directory")" = "$directory" ] &&
    [ -d "$directory" ] && [ "$(stat -c '%u:%a' -- "$directory")" = "$uid:700" ] ||
    fail unsafe_instance_directory 65

# Lock the instance directory so successive controller processes use one lock inode.
exec 9< "$directory"
flock -x -w 40 9 || fail instance_busy 75
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

docker_local() {
    env -i PATH="$PATH" HOME="$HOME" timeout -k 3s 45s \
        docker --host unix:///var/run/docker.sock "$@"
}

network_status_scope() {
    profile=$1
    service=$profile-netns
    holder=$project-$service
    format='{{if .State.Running}}{{.Id}}|{{.NetworkSettings.SandboxID}}|{{.State.StartedAt}}|{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}{{end}}'
    identity=$(docker_local container inspect --format "$format" "$holder" 2>/dev/null) ||
        fail network_holder_unavailable 75
    [ -n "$identity" ] || fail network_holder_unavailable 75
    IFS="|" read -r holder_id sandbox started owner role <<EOF
$identity
EOF
    [ "$owner" = "$project" ] && [ "$role" = "$service" ] || fail foreign_network_holder 65
    case "$holder_id$sandbox" in *[!0-9a-f]*) fail invalid_network_identity 65 ;; esac
    [ "${#holder_id}" -eq 64 ] && [ "${#sandbox}" -eq 64 ] && [ -n "$started" ] ||
        fail invalid_network_identity 65

    # A readiness volume belongs to one holder start and boot. Namespace inodes can be reused.
    boot=$(cat /proc/sys/kernel/random/boot_id) || fail invalid_network_identity 65
    [ -n "$boot" ] || fail invalid_network_identity 65
    generation=$(printf '%s\n' "$boot" "$holder_id" "$sandbox" "$started" | sha256sum) ||
        fail invalid_network_identity 65
    volume=${project}_${profile}_status_${generation%% *}

    present=$(docker_local volume ls -q --filter "name=^$volume$") || fail docker_unavailable
    if [ -n "$present" ]; then
        check_volume_identity "$volume" "${profile}_status" foreign_status_volume
    fi
    current=$(docker_local container inspect --format "$format" "$holder_id" 2>/dev/null) ||
        fail network_holder_unavailable 75
    [ "$identity" = "$current" ] || fail network_holder_changed 75
    printf '%s %s\n' "$holder_id" "$volume"
}

compose() {
    env -i PATH="$PATH" HOME="$HOME" MB4_RUNTIME_PROJECT="$project" \
        MB4_RUNTIME_DIRECTORY="$directory" timeout -k 3s 45s \
        docker --host unix:///var/run/docker.sock compose --env-file /dev/null \
        --project-name "$project" --file "$compose_file" "$@"
}

read_intent() {
    [ ! -L "$intent" ] || return 1
    if [ ! -e "$intent" ]; then
        printf 'stopped\n'
        return
    fi
    [ -f "$intent" ] && [ "$(stat -c '%u:%a' -- "$intent")" = "$uid:600" ] || return 1
    case "$(cat -- "$intent")" in
        running) printf 'running\n' ;;
        stopped) printf 'stopped\n' ;;
        *) return 1 ;;
    esac
}

save_intent() {
    temporary=$(mktemp -- "$directory/.intent.XXXXXXXX") || return 1
    if ! printf '%s\n' "$1" > "$temporary" || ! mv -T -- "$temporary" "$intent"; then
        rm -f -- "$temporary"
        return 1
    fi
    sync -f -- "$directory"
}

find_container() {
    cid=$(docker_local container ls -aq --no-trunc --filter "name=^/$container$") ||
        fail docker_unavailable
    [ -n "$cid" ] || return 0
    identity=$(docker_local container inspect --format \
        '{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}|{{.Image}}' "$cid") ||
        fail inspect_failed
    [ "$identity" = "$project|whatsapp|$whatsapp_id" ] || fail foreign_container 65
}

check_volume_identity() {
    volume_identity=$(docker_local volume inspect --format \
        '{{.Name}}|{{.Driver}}|{{json .Options}}|{{index .Labels "com.docker.compose.project"}}|{{index .Labels "com.docker.compose.volume"}}' \
        "$1") || fail inspect_failed
    case "$volume_identity" in
        "$1|local|null|$project|$2"|"$1|local|{}|$project|$2") ;;
        *) fail "$3" 65 ;;
    esac
}

check_mount_owner() {
    volume=${project}_$1
    attached=$(docker_local container ls -aq --no-trunc --filter "volume=$volume") ||
        fail docker_unavailable
    [ -z "$attached" ] || [ "$attached" = "$cid" ] || fail foreign_volume_consumer 65
    present=$(docker_local volume ls -q --filter "name=^$volume$") || fail docker_unavailable
    if [ -z "$present" ]; then
        [ "$1:$desired" != state:running ] || fail missing_state_volume 65
        return 0
    fi
    check_volume_identity "$volume" "$1" foreign_volume
}

preflight_start() {
    [ ! -L "$registry" ] && [ -f "$registry" ] &&
        [ "$(stat -c '%u:%a:%s' -- "$registry")" = "$uid:444:${registry_size}" ] ||
        fail invalid_fixture_registry 65
    checksum=$(sha256sum -- "$registry") || fail invalid_fixture_registry 65
    [ "${checksum%% *}" = "$registry_sha" ] || fail invalid_fixture_registry 65
    [ "$(docker_local image inspect --format '{{.Id}}' "$whatsapp_id" 2>/dev/null)" = "$whatsapp_id" ] ||
        fail missing_admitted_image 69
    check_mount_owner state
    check_mount_owner api
    if [ -n "$cid" ]; then
        expected=$(compose config --hash whatsapp) || fail invalid_compose
        actual=$(docker_local container inspect --format \
            '{{index .Config.Labels "com.docker.compose.config-hash"}}' "$cid") || fail inspect_failed
        [ "$expected" = "whatsapp $actual" ] || fail compose_drift 65
    fi
}

observed_state() {
    if [ -z "$cid" ]; then
        printf 'absent\n'
        return
    fi
    docker_local container inspect --format \
        '{{if .State.Running}}{{if .State.Health}}{{.State.Health.Status}}{{else}}unavailable{{end}}{{else}}offline{{end}}' "$cid"
}

report_state() {
    actual=$(observed_state) || fail inspect_failed
    printf "intent=%s runtime=%s\n" "$1" "$actual"
}

stop_runtime() {
    [ -n "$cid" ] || return 0
    docker_local container stop --time 5 "$cid" >/dev/null || return 1
    [ "$(observed_state)" = offline ]
}

start_runtime() {
    # Keep interrupted or partially started runs disarmed until the health gate passes.
    save_intent stopped || fail intent_write_failed
    if compose up -d --no-build --pull never --no-recreate --wait --wait-timeout 25 whatsapp; then
        find_container
        if [ "$(observed_state)" = healthy ] && save_intent running; then
            printf 'intent=running runtime=healthy\n'
            return
        fi
    fi
    find_container
    stop_runtime || fail startup_rollback_failed
    fail start_failed
}

reconcile_runtime() {
    actual=$(observed_state) || fail inspect_failed
    # Losing the Docker object does not revoke the saved intent or authorize a launch.
    case "$desired:$actual" in
        running:healthy|running:absent|stopped:offline|stopped:absent)
            printf 'intent=%s runtime=%s\n' "$desired" "$actual"
            return
            ;;
    esac
    if [ "$desired" != stopped ]; then
        save_intent stopped || fail intent_write_failed
    fi
    stop_runtime || fail stop_unconfirmed
    report_state stopped
}

if [ "$action" = network-status-scope ]; then
    network_status_scope "$3"
    exit 0
fi

desired=$(read_intent) || desired=invalid
find_container
case "$action" in
    start)
        [ "$desired" != invalid ] || fail invalid_intent 65
        preflight_start
        if [ "$desired" = running ] && [ "$(observed_state)" = healthy ]; then
            printf 'intent=running runtime=healthy\n'
        else
            if [ "$desired" = stopped ]; then
                stop_runtime || fail stop_unconfirmed
            fi
            start_runtime
        fi
        ;;
    restart)
        [ "$desired" != invalid ] || fail invalid_intent 65
        [ "$desired" = running ] || fail stopped 75
        preflight_start
        save_intent stopped || fail intent_write_failed
        stop_runtime || fail stop_unconfirmed
        start_runtime
        ;;
    stop)
        save_intent stopped || fail intent_write_failed
        stop_runtime || fail stop_unconfirmed
        report_state stopped
        ;;
    reconcile)
        reconcile_runtime
        ;;
    status)
        report_state "$desired"
        ;;
esac
