#!/bin/sh
set -eu
case "$RUN_ID" in ''|*[!A-Za-z0-9_-]*) printf 'Invalid RUN_ID\n' >&2; exit 2;; esac
test "$(printf '%s' "$RUN_ID" | wc -c)" -le 64
test "$(pwd -P)" = /home/vladimir/Documents/MessageBoxV4+/prog
test "$#" -eq 2
case "$1" in
  telegram) image=sha256:be62084023abf79dfde5f687ea52d224290ea5540618c95bf76d3126553dafb3;;
  max) image=sha256:6fc9d0f53ea5c88f7b218598976d8b7c858ce05a68a9cda2182d61d9c0f000bd;;
  *) exit 2;;
esac
MB4_NATIVE_PROFILE=$1
export MB4_NATIVE_PROFILE
case "$2" in test|missing-proof) purpose=$2;; *) exit 2;; esac
root=.cache/messagebox-v4/MB4-021/$RUN_ID
cid=
stage_dir=
tools() {
  docker compose --project-name messageboxv4 -f compose.yaml --env-file /dev/null run --rm --no-deps -e RUN_ID -e MB4_NATIVE_PROFILE tools /bin/sh docker/verification/messagebox-runners.sh native-telegram "$@"
}
tools plan
cleanup() {
  target=$1
  if docker inspect "$target" > "$stage_dir/inspect-final.json"; then inspected=0; else inspected=$?; fi
  if docker rm "$target" > "$stage_dir/remove.out" 2> "$stage_dir/remove.err"; then removed=0; else removed=$?; fi
  if docker inspect "$target" > "$stage_dir/absence.out" 2> "$stage_dir/absence.err"; then absent=0; else absent=$?; fi
  confirmed=false
  if test "$absent" -ne 0 && grep -Eqi 'no such (object|container)' "$stage_dir/absence.err" && grep -Fq "$target" "$stage_dir/absence.err"; then confirmed=true; fi
  printf '{"containerId":"%s","inspectExit":%s,"exit":%s,"absenceConfirmed":%s}\n' "$target" "$inspected" "$removed" "$confirmed" > "$stage_dir/cleanup.json"
  test "$inspected" -eq 0 && test "$removed" -eq 0 && test "$confirmed" = true
}
wait_container() {
  current=$(docker inspect --format '{{.State.Status}}' "$cid")
  if test "$current" = created; then
    printf 'not-started\n' > "$stage_dir/wait.out"
    printf '1\n' > "$stage_dir/wait.status"
    return 1
  fi
  if timeout --signal=TERM --kill-after=2s 10s docker wait "$cid" > "$stage_dir/wait.out" 2> "$stage_dir/wait.err"; then waited=0; else waited=$?; fi
  printf '%s\n' "$waited" > "$stage_dir/wait.status"
  test "$waited" -eq 0
}
on_exit() {
  status=$?
  trap - 0
  if test -n "$cid"; then
    if test "$(docker inspect --format '{{.State.Running}}' "$cid")" = true; then docker stop --time 5 "$cid" > "$stage_dir/trap-stop.out" || status=1; fi
    wait_container || status=1
    printf '%s\n' "$status" > "$stage_dir/controller.exit"
    if cleanup "$cid"; then cid=; else status=1; fi
  fi
  printf '%s\n' "$status" > "$root/pipeline.exit"
  exit "$status"
}
trap on_exit 0
trap 'exit 143' TERM
trap 'exit 130' INT
run_stage() {
  stage=$1
  mode=$stage
  if test "$stage" = guard-negative; then mode=collect; fi
  stage_dir=$root/$stage
  mkdir -m 755 "$stage_dir"
  cid=$(docker create \
    --pull=never --platform=linux/amd64 --init --network none --read-only \
    --user 10001:10001 --cap-drop ALL --security-opt no-new-privileges=true \
    --pids-limit 128 --memory 1g --cpus 2 \
    --log-driver json-file --log-opt max-size=8m --log-opt max-file=1 \
    --label messagebox.task=MB4-021 --label "messagebox.run=$RUN_ID" \
    --label "messagebox.stage=$stage" \
    --mount "type=bind,src=$(pwd -P)/$stage_dir,dst=/run/fixture,readonly" \
    --tmpfs /scratch:rw,noexec,nosuid,size=256m,uid=10001,gid=10001,mode=0700 \
    --env HTTP_PROXY= --env HTTPS_PROXY= --env ALL_PROXY= \
    --env http_proxy= --env https_proxy= --env all_proxy= \
    --env HOME=/scratch --env TMPDIR=/scratch \
    --env CONNECTOR_TUNNEL_STATUS_FILE=/fixture/deny-status.json \
    --workdir /fixture "$image" "$mode")
  printf '%s\n' "$cid" > "$stage_dir/container.id"
  docker inspect "$cid" > "$stage_dir/inspect-before.json"
  tools preflight "$stage"
  set +e
  (ulimit -f 8192; timeout --signal=TERM --kill-after=5s 650s docker start --attach "$cid" > "$stage_dir/stdout.log" 2> "$stage_dir/stderr.log")
  attached=$?
  set -e
  printf '%s\n' "$attached" > "$stage_dir/attach.exit"
  if test "$(docker inspect --format '{{.State.Running}}' "$cid")" = true; then docker stop --time 5 "$cid" > "$stage_dir/stop.out"; fi
  controlled=0
  wait_container || controlled=1
  docker inspect --format '{{.State.ExitCode}}' "$cid" > "$stage_dir/container.exit"
  printf '%s\n' "$controlled" > "$stage_dir/controller.exit"
  completed=$cid
  cid=
  cleanup "$completed"
  tools finalize "$stage"
}
if test "$purpose" = test; then
  run_stage collect
  run_stage run
else
  run_stage guard-negative
fi
tools summary "$purpose"
