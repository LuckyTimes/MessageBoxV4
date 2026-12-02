#!/bin/sh
set -eu
test "$(pwd -P)" = /home/vladimir/Documents/MessageBoxV4+/prog
test "$#" -eq 1
purpose=$1
case "$purpose" in run|missing-controller-proof-negative|selfcheck|syntax) :;; *) exit 2;; esac
if test "$purpose" = syntax && test -z "${RUN_ID-}"; then RUN_ID=wa-syntax-$(date +%Y%m%dT%H%M%S)-$$; fi
case "${RUN_ID-}" in ''|*[!A-Za-z0-9_-]*) exit 2;; esac
test "${#RUN_ID}" -le 64
export RUN_ID
test "$(realpath .cache/messagebox-v4/MB4-021)" = "$(pwd -P)/.cache/messagebox-v4/MB4-021"
root=.cache/messagebox-v4/MB4-021/$RUN_ID
test ! -e "$root"
mkdir -m 755 "$root"
cid=
stage_dir=
tools_image=sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53
tools() {
  docker run --rm --pull=never --platform=linux/amd64 --network=none --read-only \
    --user=1000:1000 --cap-drop=ALL --security-opt=no-new-privileges \
    --memory=512m --cpus=1 --pids-limit=128 \
    --tmpfs /scratch:rw,nosuid,nodev,size=128m,uid=1000,gid=1000,mode=0700 \
    --env RUN_ID --env HOME=/scratch --env TMPDIR=/scratch --workdir=/workspace \
    --mount "type=bind,src=$(pwd -P),dst=/workspace,readonly" \
    --mount "type=bind,src=$(pwd -P)/$root,dst=/workspace/$root" \
    --entrypoint=/usr/local/bin/node "$tools_image" "$@"
}
cleanup() {
  test -n "$cid" || return 0
  test "${#cid}" -eq 64 || return 1
  case "$cid" in *[!0-9a-f]*) return 1;; esac
  owner=$(docker inspect --format '{{index .Config.Labels "messagebox.task"}}|{{index .Config.Labels "messagebox.run"}}' "$cid") || return 1
  test "$owner" = "MB4-021|$RUN_ID" || return 1
  if test "$(docker inspect --format '{{.State.Running}}' "$cid")" = true; then
    docker stop --time 5 "$cid" > "$stage_dir/stop.out" || return 1
  fi
  docker inspect "$cid" > "$stage_dir/inspect-final.json" || return 1
  docker inspect --format '{{.State.ExitCode}}' "$cid" > "$stage_dir/container.exit" || return 1
  set +e
  docker rm "$cid" > "$stage_dir/remove.out" 2> "$stage_dir/remove.err"
  removed=$?
  docker inspect "$cid" > "$stage_dir/absence.out" 2> "$stage_dir/absence.err"
  absent=$?
  set -e
  printf '%s\n' "$removed" > "$stage_dir/remove.exit"
  printf '%s\n' "$absent" > "$stage_dir/absence.exit"
  tools docker/verification/messagebox-whatsapp.mjs cleanup "$package" || return 1
  cid=
  test "$removed" -eq 0
}
finish() {
  code=$?
  trap - 0
  if test -n "$cid"; then cleanup || code=1; fi
  printf '%s\n' "$code" > "$root/pipeline.exit"
  exit "$code"
}
trap finish 0
trap 'exit 143' TERM
trap 'exit 130' INT
if test "$purpose" = syntax; then
  tools docker/verification/messagebox-whatsapp.mjs syntax
  exit 0
fi
if test "$purpose" = selfcheck; then
  tools docker/verification/messagebox-whatsapp-selfcheck.mjs
  exit 0
fi
tools docker/verification/messagebox-whatsapp.mjs plan "$purpose"
field() { tools docker/verification/messagebox-whatsapp.mjs field "$1" "$package"; }
run_stage() {
  package=$1
  stage=run
  test "$purpose" = run || stage=guard-negative
  stage_dir=$root/$package
  mkdir -m 755 "$stage_dir"
  image=$(field image)
  binary=$(field binary)
  tool=$(field tool)
  nonce=$(field nonce)
  binary_sha=$(field binarySha)
  admission_sha=$(field admissionSha)
  suite_sha=$(field suiteSha)
  import_path=$(field importPath)
  selector=$(field selector)
  cid=$(docker create --pull=never --platform=linux/amd64 --network=none --read-only \
    --user=1000:1000 --cap-drop=ALL --security-opt=no-new-privileges --memory=1g --cpus=2 --pids-limit=128 \
    --log-driver=json-file --log-opt max-size=8m --log-opt max-file=1 --workdir=/scratch \
    --tmpfs /scratch:rw,noexec,nosuid,nodev,size=256m,uid=1000,gid=1000,mode=0700 \
    --mount "type=bind,src=$(pwd -P)/$binary,dst=/fixture.test,readonly" \
    --mount "type=bind,src=$(pwd -P)/$tool,dst=/fixture/test2json,readonly" \
    --mount "type=bind,src=$(pwd -P)/docker/verification/messagebox-whatsapp-entrypoint.sh,dst=/fixture/entrypoint.sh,readonly" \
    --mount "type=bind,src=$(pwd -P)/$stage_dir,dst=/run/fixture,readonly" \
    --env HOME=/scratch --env TMPDIR=/scratch --env GOTOOLCHAIN=local --env GOENV=off --env GOPROXY=off --env GOSUMDB=off --env GOWORK=off \
    --env HTTP_PROXY= --env HTTPS_PROXY= --env ALL_PROXY= --env http_proxy= --env https_proxy= --env all_proxy= \
    --env "MB4_WA_RUN=$RUN_ID" --env "MB4_WA_PACKAGE=$package" --env "MB4_WA_IMPORT=$import_path" \
    --env "MB4_WA_SELECTOR=$selector" --env "MB4_WA_NONCE=$nonce" --env "MB4_WA_BINARY_SHA=$binary_sha" \
    --env MB4_WA_TOOL_SHA=7e78cad890a8333c7ff68f2c1b08d72a7faa1b06230431e79af77053f9405ae9 \
    --env "MB4_WA_ADMISSION_SHA=$admission_sha" --env "MB4_WA_SUITE_SHA=$suite_sha" \
    --label messagebox.task=MB4-021 --label "messagebox.run=$RUN_ID" --label "messagebox.stage=$stage" --label "messagebox.package=$package" \
    --entrypoint=/bin/sh "$image" /fixture/entrypoint.sh run "$package")
  printf '%s\n' "$cid" > "$stage_dir/container.id"
  docker inspect "$cid" > "$stage_dir/inspect-before.json"
  tools docker/verification/messagebox-whatsapp.mjs preflight "$package" "$stage"
  attach
  completed=$cid
  cleanup
  test -n "$completed"
  tools docker/verification/messagebox-whatsapp.mjs finalize "$package" "$stage"
}
attach() {
  set +e
  (ulimit -f 8192; timeout --signal=TERM --kill-after=5s 150s docker start --attach "$cid" > "$stage_dir/stdout.log" 2> "$stage_dir/stderr.log")
  attached=$?
  set -e
  printf '%s\n' "$attached" > "$stage_dir/attach.exit"
  if test "$attached" -eq 124 || test "$attached" -eq 137; then printf 'timeout\n' > "$stage_dir/timeout.failure"; fi
  controlled=0
  set +e
  timeout --signal=TERM --kill-after=2s 10s docker wait "$cid" > "$stage_dir/wait.out" 2> "$stage_dir/wait.err"
  waited=$?
  set -e
  printf '%s\n' "$waited" > "$stage_dir/wait.status"
  test "$waited" -eq 0 || controlled=1
  printf '%s\n' "$controlled" > "$stage_dir/controller.exit"
}
run_stage root
if test "$purpose" = run; then run_stage meowcaller; run_stage relay; fi
tools docker/verification/messagebox-whatsapp.mjs summary
