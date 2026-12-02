#!/bin/sh
set -eu
case "${1:-}" in
  process-selfcheck) exec node /workspace/docker/verification/messagebox-process-selfcheck.mjs ;;
  unit|selfcheck) exec node /workspace/docker/verification/messagebox-result.mjs "$@" ;;
  http-smoke|http-db-smoke) exec node /workspace/docker/verification/messagebox-http.mjs "$@" ;;
  image-probe|browser) exec "${MESSAGEBOX_NODE_BINARY:-node}" /workspace/docker/verification/messagebox-browser.mjs "$@" ;;
  native-telegram) shift; exec node /workspace/docker/verification/messagebox-native.mjs "$@" ;;
  *) printf 'blocked_tooling: unknown runner\n' >&2; exit 1 ;;
esac
