#!/bin/sh
set -eu
umask 077

# Use the local engine even when the caller has an active Docker context.
PATH=/usr/bin:/bin
export PATH
docker() {
  env -i PATH="$PATH" docker --host unix:///var/run/docker.sock "$@"
}

if [ "$#" -ne 2 ] || [ "$1" != synthetic ]; then
  printf 'Usage: restore-profile.sh synthetic <fresh-run-id>\n' >&2
  exit 64
fi
run_id=$2
case "$run_id" in
  ''|-*|*[!a-z0-9-]*)
    printf 'Invalid RUN_ID: expected 1–32 lowercase letters, digits or hyphens, starting with a letter or digit\n' >&2
    exit 64 ;;
esac
if [ "${#run_id}" -gt 32 ]; then
  printf 'Invalid RUN_ID: maximum length is 32\n' >&2
  exit 64
fi
cd -- prog
[ "$(pwd -P)" = '/home/vladimir/Documents/MessageBoxV4+/prog' ] || exit 64
profile=docker/verification/restore-rehearsal
backup_fixture=migration/messagebox-v3/fixtures
stage_a=.cache/messagebox-v4/MB4-091/offline-snapshot-preflight-milestone-a-20261128
accepted_a=.cache/messagebox-v4/MB4-091/admitted-restore-runbook-and-capacity-20261128/accepted-a
runs=.cache/messagebox-v4/MB4-091/restore-rehearsal
pg=postgres:18-trixie@sha256:e3d24f6906d0760bf4da0dae872415391ededefad23fd471c47dc53b0ddf3c42
tools_image=sha256:6d00ca9c1018b4f1cc45e11bb27439472e62c9fba9682a8a3b2f931b21c9fb53
prefix=mb4-021-restore-$run_id
run_label="messagebox.run=$run_id"
owner_label=messagebox.profile=mb4-restore-rehearsal

for path in "$profile" "$backup_fixture" "$stage_a" "$accepted_a" "$runs"; do
  if [ "$(realpath -m "$path")" != "$(pwd -P)/$path" ]; then
    printf 'Noncanonical restore path: %s\n' "$path" >&2
    exit 64
  fi
done
mkdir -p "$runs"
run=$(pwd -P)/$runs/$run_id
if ! mkdir -m 700 "$run"; then
  printf 'Cannot reserve fresh restore RUN_ID: %s\n' "$run_id" >&2
  exit 65
fi
printf 'FAIL in-progress\n' > "$run/status"
printf 'phase\tstart_utc\tend_utc\telapsed_s\texit\n' > "$run/timing.tsv"

source_cid=
a_cid=
b_cid=
resources_owned=no
pid_a=
pid_b=
victim=
owned_resources() {
  docker "$1" ls "$2" --filter "label=$owner_label" --filter "label=$run_label"
}
cleanup() {
  status=$?
  teardown=0
  trap - EXIT
  trap '' HUP INT TERM
  if [ -n "$victim" ]; then
    kill -TERM "$victim" 2>/dev/null || :
    wait "$victim" 2>/dev/null || :
  fi
  for child in "$pid_a" "$pid_b"; do
    [ -n "$child" ] || continue
    wait "$child" || :
  done
  if [ "$resources_owned" = yes ]; then
    {
      if containers=$(owned_resources container -aq); then
        for cid in $containers; do
          docker rm -f "$cid" || teardown=1
        done
      else
        teardown=1
      fi
      if volumes=$(owned_resources volume -q); then
        for volume in $volumes; do
          docker volume rm "$volume" || teardown=1
        done
      else
        teardown=1
      fi
      remaining=$(owned_resources container -aq && owned_resources volume -q) || teardown=1
      if [ -n "$remaining" ]; then
      printf 'Docker resources still present after teardown:\n%s\n' "$remaining"
      teardown=1
    fi
    } >> "$run/cleanup.log" 2>&1
  fi
  printf 'runner_exit=%s teardown_exit=%s\n' "$status" "$teardown" >> "$run/exit-status"
  if [ "$status" -eq 0 ]; then status=$teardown; fi
  if [ "$status" -eq 0 ]; then
    printf 'PASS\n' > "$run/status"
  else
    printf 'FAIL exit=%s\n' "$status" > "$run/status"
    printf 'Restore rehearsal failed (exit %s): %s\n' "$status" "$run" >&2
  fi
  exit "$status"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir -m 700 "$run/compiled" "$run/static" "$run/source" "$run/backup" \
  "$run/dest-a" "$run/dest-b" "$run/interrupted" "$run/incomplete" "$run/write-fault"

phase() (
  label=$1
  shift
  read -r start _ < /proc/uptime
  utc=$(date -u +%Y-%m-%dT%H:%M:%S.%NZ)
  trap 'status=$?; read -r end _ < /proc/uptime
    awk -v phase="$label" -v from="$utc" -v to="$(date -u +%Y-%m-%dT%H:%M:%S.%NZ)" \
      -v start="$start" -v end="$end" -v status="$status" \
      '"'"'BEGIN {printf "%s\t%s\t%s\t%.2f\t%d\n",phase,from,to,end-start,status}'"'"' \
      >> "$run/timing.tsv"' EXIT
  "$@"
)

tools() {
  slot=$1
  action=$2
  runner="env -i PATH=$PATH docker --host unix:///var/run/docker.sock run --pull never --rm -i"
  runner="$runner --name $prefix-tools-$slot-$action --label $run_label --label $owner_label"
  runner="$runner --network none --read-only --cap-drop ALL --security-opt no-new-privileges"
  runner="$runner --user $(id -u):$(id -g) --workdir /workspace --mount type=bind,src=$(pwd -P),dst=/workspace,readonly"
  runner="$runner --mount type=bind,src=$run/$slot,dst=/work"
  if [ "$action" = compile ]; then
    runner="$runner --mount type=bind,src=$run/compiled,dst=/compiled"
  else
    runner="$runner --mount type=bind,src=$run/compiled,dst=/compiled,readonly"
  fi
  case "$action" in
    backup) runner="$runner --mount type=bind,src=$run/source,dst=/source,readonly" ;;
    restore|incomplete|write-fault) runner="$runner --mount type=bind,src=$run/backup,dst=/backup,readonly" ;;
  esac
  runner="$runner --entrypoint /usr/bin/env $tools_image -i"
  runner="$runner PATH=/usr/local/bin:/usr/bin:/bin HOME=/work XDG_CACHE_HOME=/work TMPDIR=/work"
  runner="$runner PROFILE=$profile STAGE_A=$stage_a ACTION=$action NO_COLOR=1"
  env -i PATH="$PATH" make SHELL=/bin/sh sh "RUN=$runner" > "$run/$slot-$action.log" 2>&1 <<'TOOLS'
set -eu
umask 077
case "$ACTION" in
  runbook-format)
    exec ./node_modules/.bin/prettier --ignore-path /dev/null --check migration/messagebox-v3/restore-runbook.md
    ;;
  compile)
    node --version
    pnpm --version
    for file in "$PROFILE/"*.mjs; do node --check "$file"; done
    ./node_modules/.bin/tsc --noEmit -p migration/messagebox-v3/tsconfig.json
    ./node_modules/.bin/tsc -p migration/messagebox-v3/tsconfig.json --rootDir . \
      --noEmit false --outDir /compiled
    ./node_modules/.bin/eslint migration/messagebox-v3/backup-manifest.ts \
      migration/messagebox-v3/backup.spec.ts migration/messagebox-v3/preflight.ts \
      migration/messagebox-v3/fixtures/synthetic-fixture.ts
    ./node_modules/.bin/prettier --ignore-path /dev/null --check migration/messagebox-v3/*.ts \
      migration/messagebox-v3/tsconfig.json \
      migration/messagebox-v3/restore-runbook.md migration/messagebox-v3/fixtures/synthetic-fixture.ts
    node --input-type=module <<'VITEST'
import assert from 'node:assert/strict';
import { startVitest } from 'vitest/node';

const run = await startVitest(
  ['migration/messagebox-v3/backup.spec.ts'],
  {
    run: true,
    config: process.env.STAGE_A + '/vitest.config.mjs',
    configLoader: 'runner',
    reporters: ['verbose'],
  },
  { envDir: false },
);
assert.equal(run.viteConfig.envDir, false);
console.log('Vitest dotenv loading disabled');
VITEST
    ;;
  *) exec node "$PROFILE/restore.mjs" "$ACTION" ;;
esac
TOOLS
}

boot() {
  slot=$1
  db=$2
  resource=$prefix-$slot
  if docker volume inspect "$resource" >/dev/null 2>&1; then
    printf 'Restore volume already exists: %s\n' "$resource" >&2
    return 65
  fi
  docker volume create --label messagebox.fixture=synthetic --label "$owner_label" \
    --label "$run_label" "$resource" > "$run/$slot.volume"
  labels=$(docker volume inspect --format '{{index .Labels "messagebox.profile"}}|{{index .Labels "messagebox.run"}}' "$resource")
  [ "$labels" = "mb4-restore-rehearsal|$run_id" ] || return 65
  docker run -d --pull never --platform linux/amd64 --network none --restart no --name "$resource" \
    --label messagebox.fixture=synthetic --label "$owner_label" \
    --label "$run_label" --label "messagebox.slot=$slot" \
    --mount "type=volume,src=$resource,dst=/var/lib/postgresql" \
    --env POSTGRES_HOST_AUTH_METHOD=trust --env POSTGRES_USER=fixture_admin \
    --env "POSTGRES_DB=$db" "$pg" postgres -c listen_addresses= \
    -c timezone=UTC -c log_statement=none
}

pgexec() {
  cid=$1
  shift
  docker exec -i "$cid" /usr/bin/env -i PATH=/usr/lib/postgresql/18/bin:/usr/bin:/bin LC_ALL=C "$@"
}
sql() {
  cid=$1
  db=$2
  shift 2
  pgexec "$cid" psql -X -w -qAt -v ON_ERROR_STOP=1 -h /var/run/postgresql -U fixture_admin -d "$db" "$@"
}
ready_db() (
  cid=$1
  db=$2
  slot=$3
  i=0
  while [ "$i" -lt 60 ]; do
    if [ "$(pgexec "$cid" cat /proc/1/comm 2>/dev/null)" = postgres ] &&
      sql "$cid" "$db" -c 'SELECT inet_server_addr() IS NULL' 2>/dev/null | grep -qx t; then
      break
    fi
    i=$((i + 1))
    sleep 1
  done
  [ "$i" -lt 60 ]
  actual=$(docker inspect --format \
    '{{.HostConfig.NetworkMode}}|{{.HostConfig.RestartPolicy.Name}}|{{index .Config.Labels "messagebox.run"}}|{{index .Config.Labels "messagebox.slot"}}|{{(index .Mounts 0).Name}}|{{len .HostConfig.PortBindings}}' "$cid")
  [ "$actual" = "none|no|$run_id|$slot|$prefix-$slot|0" ]
  printf '%s\n' "$actual" > "$run/$slot.isolation"
  sql "$cid" "$db" <<'ROLES'
CREATE ROLE fixture_owner NOLOGIN;
CREATE ROLE fixture_reader NOLOGIN NOBYPASSRLS;
CREATE ROLE fixture_owner_a NOLOGIN NOBYPASSRLS IN ROLE fixture_reader;
CREATE ROLE fixture_owner_b NOLOGIN NOBYPASSRLS IN ROLE fixture_reader;
CREATE ROLE fixture_employee_a NOLOGIN NOBYPASSRLS IN ROLE fixture_reader;
CREATE ROLE fixture_employee_b NOLOGIN NOBYPASSRLS IN ROLE fixture_reader;
CREATE ROLE fixture_admin_a NOLOGIN NOBYPASSRLS IN ROLE fixture_reader;
CREATE ROLE fixture_disabled_owner_b NOLOGIN NOBYPASSRLS IN ROLE fixture_reader;
CREATE ROLE fixture_platform NOLOGIN NOBYPASSRLS;
ROLES
)

dump() {
  cid=$1
  db=$2
  shift 2
  pgexec "$cid" pg_dump --no-password -h /var/run/postgresql -U fixture_admin -d "$db" \
    --schema=snapshot "$@"
}
project_db() {
  dump "$1" "$2" --schema-only --restrict-key=MB4091FixedSchemaKey > "$run/$3/schema.sql"
  dump "$1" "$2" --restrict-key=MB4091FixedLogicalKey > "$run/$3/logical.sql"
  sql "$1" "$2" < "$profile/probes.sql" > "$run/$3/pg-probes"
}
inventory_tree() (
  cd "$1"
  find . -printf '%y %m %U %G %n %P\n' | LC_ALL=C sort
  find . -type f -print | LC_ALL=C sort | xargs sha256sum
)
load_dump() {
  case "$1:$2" in
    "$a_cid:mb4_destination_a"|"$b_cid:mb4_destination_b"|"$b_cid:mb4_fault_interrupt"|"$b_cid:mb4_fault_sql") ;;
    *) return 66 ;;
  esac
  [ "$1" != "$source_cid" ] || return 66
  pgexec "$1" pg_restore --no-password -h /var/run/postgresql -U fixture_admin -d "$2" \
    --format=custom --exit-on-error --single-transaction \
    < "$run/backup/files/private/shared.business_sql/1/business.pgdump"
}
foreign_files() {
  for dir in docs/a docs/b private; do
    docker run --pull never --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges \
      --name "$prefix-foreign-$1" --label "$run_label" --label "$owner_label" --user 65532:65532 \
      --mount "type=bind,src=$run/$1/files/$dir,dst=/probe,readonly" --entrypoint /bin/sh \
      "$tools_image" -ec 'test -d /probe; test ! -r /probe; test ! -x /probe'
    printf 'nonowner denied %s\n' "$dir"
  done
}
restore_slot() (
  cid=$1
  db=$2
  slot=$3
  [ "$(realpath "$run/$slot")" = "$run/$slot" ] && [ ! -e "$run/$slot/started" ] || return 67
  case "$slot:$cid:$db" in
    "dest-a:$a_cid:mb4_destination_a"|"dest-b:$b_cid:mb4_destination_b") ;;
    *) return 66 ;;
  esac
  printf 'prepared\n' > "$run/$slot/started"
  load_dump "$cid" "$db"
  project_db "$cid" "$db" "$slot"
  tools "$slot" restore
  foreign_files "$slot" > "$run/$slot-foreign.log"
  printf 'verified\n' > "$run/$slot/ready"
)

docker image inspect --format '{{.Id}} {{.Os}}/{{.Architecture}} {{.RepoDigests}}' "$pg" "$tools_image" \
  > "$run/images.log"
existing=$(owned_resources container -aq && owned_resources volume -q)
if [ -n "$existing" ]; then
  printf 'Docker resources already exist for restore RUN_ID: %s\n' "$run_id" >&2
  exit 65
fi
resources_owned=yes
{
  for f in Makefile compose.yaml docker/verification/compose.database.yaml \
    docker/verification/messagebox-runners.sh memory/plans/0067-messagebox-v4/verification-harness.md \
    package.json pnpm-lock.yaml docker/tools.Dockerfile eslint.config.js migration/messagebox-v3/tsconfig.json \
    migration/messagebox-v3/restore-runbook.md migration/messagebox-v3/backup.spec.ts \
    "$backup_fixture/synthetic-fixture.ts" "$backup_fixture/sqlite-fixture/closed.sqlite" \
    "$backup_fixture/sqlite-fixture/wal-main.sqlite" "$backup_fixture/sqlite-fixture/wal-main.sqlite-wal" \
    "$profile/"*.sql "$profile/"*.mjs "$profile/"*.sh; do
    sha256sum "$f"
  done
} > "$run/profile.sha256"
verify_milestone_a() (
  cd ..
  receipt=prog/$stage_a/deliverables.sha256
  # Verify accepted evidence at its archived paths and current inputs via profile.sha256.
  printf '%s  %s\n' 54112de6e510044f0b704545c6ebc23f9f7a99fc08b7ec09a90944f92bd696a4 "$receipt" |
    sha256sum --strict -c - &&
  sed -e "s|  prog/migration/messagebox-v3/restore-runbook\.md$|  prog/$accepted_a/restore-runbook.md|" \
    -e "s|  prog/migration/messagebox-v3/backup\.spec\.ts$|  prog/$accepted_a/backup.spec.ts|" \
    "$receipt" > "$run/milestone-a-deliverables.sha256" &&
  sha256sum --strict -c "$run/milestone-a-deliverables.sha256" &&
  sha256sum -c "prog/$stage_a/source-before.sha256" &&
  sha256sum -c "prog/$stage_a/mb4-090-before.sha256"
)
sha256sum --strict -c "$run/profile.sha256" > "$run/profile-before.log"
verify_milestone_a > "$run/milestone-a-before.log"
phase milestone-a tools static compile
if ! grep -Eq '^[[:space:]]*Test Files[[:space:]]+1 passed \(1\)$' "$run/static-compile.log" ||
  ! grep -Eq '^[[:space:]]*Tests[[:space:]]+31 passed \(31\)$' "$run/static-compile.log"; then
  printf 'Expected one spec with 31 passing tests; see %s/static-compile.log\n' "$run" >&2
  exit 1
fi
phase isolated-environment tools static environment

source_cid=$(boot source mb4_source)
a_cid=$(boot dest-a mb4_destination_a)
b_cid=$(boot dest-b mb4_destination_b)
printf '%s\n' "$source_cid" "$a_cid" "$b_cid" > "$run/container-ids"
[ "$(sort -u "$run/container-ids" | wc -l)" -eq 3 ]
phase source-init ready_db "$source_cid" mb4_source source
phase dest-a-init ready_db "$a_cid" mb4_destination_a dest-a
phase dest-b-init ready_db "$b_cid" mb4_destination_b dest-b
phase sql-seed sql "$source_cid" mb4_source < "$profile/fixture.sql" > "$run/sql-seed.log" 2>&1
sql "$source_cid" postgres -c 'ALTER DATABASE mb4_source SET default_transaction_read_only = on'
if sql "$source_cid" mb4_source -c 'DELETE FROM snapshot.company' > "$run/source-readonly.log" 2>&1; then exit 1; fi
grep -q 'read-only transaction' "$run/source-readonly.log"
phase source-projection project_db "$source_cid" mb4_source source
phase postgres-backup dump "$source_cid" mb4_source --format=custom > "$run/source/pgdump-input"
phase file-snapshot-and-preflight tools source seed
inventory_tree "$run/source" > "$run/source-before.inventory"
phase sealed-backup tools backup backup
inventory_tree "$run/backup" > "$run/backup-before.inventory"
cmp "$run/source-before.inventory" "$run/backup-before.inventory"
(cd "$run/backup" && find . -type f -print | LC_ALL=C sort | xargs sha256sum) > "$run/backup-files.sha256"

if load_dump "$source_cid" mb4_source; then exit 1; else test "$?" -eq 66; fi
if restore_slot "$a_cid" mb4_destination_a source; then exit 1; else test "$?" -eq 66; fi
[ ! -e "$run/source/started" ] && [ ! -e "$run/source/ready" ]
printf 'source-as-target refused exit 66 before write\n' > "$run/refusals.log"

phase restore-a restore_slot "$a_cid" mb4_destination_a dest-a > "$run/dest-a.log" 2>&1 &
pid_a=$!
phase restore-b restore_slot "$b_cid" mb4_destination_b dest-b > "$run/dest-b.log" 2>&1 &
pid_b=$!
exit_a=0
exit_b=0
wait "$pid_a" || exit_a=$?
pid_a=
wait "$pid_b" || exit_b=$?
pid_b=
printf 'dest-a_exit=%s dest-b_exit=%s\n' "$exit_a" "$exit_b" > "$run/destination-exits"
[ "$exit_a" -eq 0 ] || exit "$exit_a"
[ "$exit_b" -eq 0 ] || exit "$exit_b"
[ -f "$run/dest-a/ready" ] && [ -f "$run/dest-b/ready" ]
inventory_tree "$run/dest-a" > "$run/dest-a.inventory"
inventory_tree "$run/dest-b" > "$run/dest-b.inventory"
cmp "$run/dest-a.inventory" "$run/dest-b.inventory"
if restore_slot "$a_cid" mb4_destination_a dest-a; then exit 1; else test "$?" -eq 67; fi
inventory_tree "$run/dest-a" | cmp - "$run/dest-a.inventory"
printf 'initialized destination refused exit 67; bytes unchanged\n' >> "$run/refusals.log"

sql "$b_cid" postgres -c 'CREATE DATABASE mb4_fault_sql'
sql "$b_cid" mb4_fault_sql <<'FAULT'
CREATE FUNCTION public.reject_fixture_restore() RETURNS event_trigger LANGUAGE plpgsql AS $$
BEGIN
  IF to_regclass('snapshot.account') IS NOT NULL AND to_regclass('snapshot.company') IS NOT NULL THEN
    RAISE EXCEPTION 'synthetic restore fault after account and company DDL';
  END IF;
END
$$;
CREATE EVENT TRIGGER reject_fixture_restore ON ddl_command_end WHEN TAG IN ('CREATE TABLE')
  EXECUTE FUNCTION public.reject_fixture_restore();
FAULT
if phase postgres-rollback load_dump "$b_cid" mb4_fault_sql > "$run/sql-fault.log" 2>&1; then exit 1; fi
grep -q 'synthetic restore fault after account and company DDL' "$run/sql-fault.log"
[ "$(sql "$b_cid" mb4_fault_sql -c "SELECT to_regnamespace('snapshot') IS NULL")" = t ]
printf 'PG restore error after two tables; transaction rolled back snapshot schema\n' >> "$run/refusals.log"

sql "$b_cid" postgres -c 'CREATE DATABASE mb4_fault_interrupt'
(
  phase interrupt-sql load_dump "$b_cid" mb4_fault_interrupt
  exec /bin/sh -ec 'printf "SQL committed before file phase\n" > "$1"; while :; do sleep 1; done' \
    interrupted "$run/interrupted/sql-committed"
) &
victim=$!
i=0
while [ ! -f "$run/interrupted/sql-committed" ] && kill -0 "$victim" 2>/dev/null && [ "$i" -lt 60 ]; do
  i=$((i + 1))
  sleep 1
done
kill -TERM "$victim"
code=0
wait "$victim" || code=$?
victim=
[ "$code" -eq 143 ] && [ -f "$run/interrupted/sql-committed" ]
[ ! -e "$run/interrupted/files" ] && [ ! -e "$run/interrupted/ready" ]
[ "$(sql "$b_cid" mb4_fault_interrupt -c 'SELECT count(*) FROM snapshot.account')" = 4 ]
printf 'SIGTERM exit 143 after SQL commit; no files or ready receipt\n' >> "$run/refusals.log"
project_db "$b_cid" mb4_fault_interrupt incomplete
if phase missing-wal tools incomplete incomplete; then exit 1; fi
grep -q ' Error 75$' "$run/incomplete-incomplete.log"
grep -q '^Incomplete destination refused missing_file with no ready receipt$' "$run/incomplete-incomplete.log"
[ ! -e "$run/incomplete/ready" ]

if phase destination-write-error tools write-fault write-fault; then exit 1; fi
grep -q ' Error 74$' "$run/write-fault-write-fault.log"
grep -q '^Read-only directory denied archive file creation with EACCES$' "$run/write-fault-write-fault.log"
[ ! -e "$run/write-fault/ready" ]

project_db "$source_cid" mb4_source interrupted
for f in schema.sql logical.sql pg-probes; do cmp "$run/source/$f" "$run/interrupted/$f"; done
inventory_tree "$run/source" | cmp - "$run/source-before.inventory"
inventory_tree "$run/backup" | cmp - "$run/backup-before.inventory"
(cd "$run/backup" && sha256sum -c "$run/backup-files.sha256") > "$run/backup-after.log"
inventory_tree "$run/dest-b" | cmp - "$run/dest-b.inventory"
verify_milestone_a > "$run/milestone-a-after.log"
cmp "$run/milestone-a-before.log" "$run/milestone-a-after.log"
phase runbook-format tools static runbook-format
sha256sum --strict -c "$run/profile.sha256" > "$run/profile-after.log"
cmp "$run/profile-before.log" "$run/profile-after.log"
if grep -q 'MB4_PRIVATE_FIXTURE_SENTINEL' "$run/"*.log; then exit 1; fi
printf 'Verified fixture evidence: %s\n' "$run"
