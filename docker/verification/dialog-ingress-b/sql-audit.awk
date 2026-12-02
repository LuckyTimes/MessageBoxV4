
function flush(    line, group) {
  if (sql=="") return
  line=tolower(sql)
  if (line ~ /from messaging[.]outgoing_outbox/ && line ~ /next_run_at<=statement_timestamp[(][)]/) {
    if (role=="mb4084-frame") frameWorker++
    if (role=="mb4084-api" && phase=="frame") apiWorker++
  }
  if (role=="mb4084-frame" && phase=="frame") group="frame"
  if (role=="mb4084-api" && phase=="read") group="read"
  if (group!="") {
    if (line ~ /(^|[[:space:]])(insert into|delete from|merge into|update ["a-z0-9_.]+ set|truncate|copy) /) dml[group]++
    if (line ~ /for (update|share)( |$)/) locks[group]++
    if (line ~ /^select /) reads[group]++
    if (line ~ /identity[."]+["]?password_credentials/ &&
        line ~ /from "identity"[.]"users" inner join "identity"[.]"memberships"/ &&
        line ~ /where [(]"identity"[.]"users"[.]"tenant_id" = [$]1 and "identity"[.]"users"[.]"id" in [(][$]2[)]/) {
      scopedProjection[group]++
    } else if (line ~ /local_auth_sessions|password_credentials|local_login_attempts|cabinet_launches/) {
      auth[group]++
    }
  }
  sql=""
}
$0 !~ /^[[:space:]]/ {
  flush()
  if ($1=="mb4084_fixture" && $2=="mb4_fixture_admin") {
    if (/mb4084_frame_start/) { phase="frame"; seenFrame++ }
    if (/mb4084_read_start/) { phase="read"; seenRead++ }
    if (/mb4084_frame_end|mb4084_read_end/) { phase=""; ends++ }
  }
  if ($1 ~ /^mb4084-(frame|api)$/ && $2=="mb4_runtime" && /LOG:  (execute [^:]+|statement): /) {
    role=$1
    sql=$0
    sub(/^.*LOG:  (execute [^:]+|statement): /, "", sql)
  }
  next
}
sql!="" { sql=sql " " $0 }
END {
  flush()
  printf "{\"frame\":{\"selects\":%d,\"dml\":%d,\"rowLocks\":%d,\"unrelatedAuth\":%d,\"scopedIdentityProjectionReads\":%d,\"workerRouting\":%d},\"read\":{\"selects\":%d,\"dml\":%d,\"rowLocks\":%d,\"unrelatedAuth\":%d,\"scopedIdentityProjectionReads\":%d},\"publicWorkerPositiveControl\":%d,\"markerGroups\":%d}\n",
    reads["frame"],dml["frame"],locks["frame"],auth["frame"],scopedProjection["frame"],frameWorker,
    reads["read"],dml["read"],locks["read"],auth["read"],scopedProjection["read"],apiWorker,ends
  if (seenFrame!=1 || seenRead!=5 || ends!=6 || reads["frame"]<1 || reads["read"]<1 ||
      dml["frame"] || dml["read"] || auth["frame"] || auth["read"] || frameWorker || apiWorker<3) exit 1
}
