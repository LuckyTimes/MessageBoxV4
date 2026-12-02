#!/bin/sh
set -eu
reject() {
  printf '{"type":"fixture_failure","code":"controller_proof_required","sdkStarted":false}\n'
  exit 78
}
test "$#" -eq 2 || reject
test "$1" = run || reject
case "$2" in root|meowcaller|relay) :;; *) reject;; esac
test "$2" = "${MB4_WA_PACKAGE-}" || reject
case "${MB4_WA_RUN-}" in ''|*[!A-Za-z0-9_-]*) reject;; esac
test "${#MB4_WA_RUN}" -le 64 || reject
for field in MB4_WA_NONCE MB4_WA_BINARY_SHA MB4_WA_TOOL_SHA MB4_WA_ADMISSION_SHA MB4_WA_SUITE_SHA; do
  case "$field" in
    MB4_WA_NONCE) value=${MB4_WA_NONCE-};;
    MB4_WA_BINARY_SHA) value=${MB4_WA_BINARY_SHA-};;
    MB4_WA_TOOL_SHA) value=${MB4_WA_TOOL_SHA-};;
    MB4_WA_ADMISSION_SHA) value=${MB4_WA_ADMISSION_SHA-};;
    MB4_WA_SUITE_SHA) value=${MB4_WA_SUITE_SHA-};;
  esac
  test "${#value}" -eq 64 || reject
  case "$value" in *[!0-9a-f]*) reject;; esac
done
for file in /run/fixture/controller-proof.json /run/fixture/controller.receipt /fixture.test /fixture/test2json; do
  test -f "$file" && test ! -L "$file" || reject
done
expected="mb4-wa-controller-v1|$MB4_WA_RUN|run|$MB4_WA_PACKAGE|$MB4_WA_NONCE|$MB4_WA_BINARY_SHA|$MB4_WA_TOOL_SHA|$MB4_WA_ADMISSION_SHA|$MB4_WA_SUITE_SHA"
test "$(cat /run/fixture/controller.receipt)" = "$expected" || reject
binary=$(sha256sum /fixture.test) || reject
tool=$(sha256sum /fixture/test2json) || reject
test "$binary" = "$MB4_WA_BINARY_SHA  /fixture.test" || reject
test "$tool" = "$MB4_WA_TOOL_SHA  /fixture/test2json" || reject
case "$MB4_WA_PACKAGE" in
  root) test "${MB4_WA_IMPORT-}" = messagebox/whatsapp || reject;;
  meowcaller) test "${MB4_WA_IMPORT-}" = github.com/purpshell/meowcaller || reject;;
  relay) test "${MB4_WA_IMPORT-}" = github.com/purpshell/meowcaller/relay || reject;;
esac
test -n "${MB4_WA_SELECTOR-}" || reject
exec /fixture/test2json -t -p "$MB4_WA_IMPORT" /fixture.test \
  -test.v=test2json -test.run "$MB4_WA_SELECTOR" -test.timeout=120s -test.parallel=1 -test.count=1
