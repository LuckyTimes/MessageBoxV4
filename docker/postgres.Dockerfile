# Selected PostgreSQL 18.7 amd64 image from D09.
FROM docker.io/library/postgres:18.7-trixie@sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3
RUN --mount=type=bind,source=docker/install-trixie-security.sh,target=/tmp/install-trixie-security.sh,readonly /bin/sh /tmp/install-trixie-security.sh
