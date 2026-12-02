# The offline MB4-102 build supplies the verified max-base OCI layout and context.
FROM max-base AS dependencies
ARG SOURCE_DATE_EPOCH
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
RUN --network=none --mount=type=bind,source=wheelhouse,target=/wheels \
    --mount=type=bind,source=requirements.lock,target=/requirements.lock \
    python3 -m pip install --prefix=/install --no-compile --no-cache-dir --no-index \
      --find-links=/wheels --only-binary=:all: --require-hashes -r /requirements.lock

FROM max-base
ARG SOURCE_DATE_EPOCH
LABEL org.opencontainers.image.title="MessageBox MAX runtime candidate" \
      org.opencontainers.image.revision="c5148946340d06c9549ea3a539daab723c88fad5" \
      org.opencontainers.image.base.name="docker.io/library/python:3.12.12-slim-bookworm" \
      org.opencontainers.image.base.digest="sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301"
ENV CONNECTOR_TUNNEL_STATUS_FILE=/run/max-tunnel/status.json
WORKDIR /app
COPY --from=dependencies /install/ /usr/local/
RUN --network=none python3 -B -m pip check && \
    install -d -m 0755 /usr/local/share/messagebox /usr/local/libexec/messagebox && \
    install -d -m 0700 -o 65532 -g 65532 /state /api
COPY source/*.py /app/
COPY notices/ /app/notices/
COPY --chmod=0444 network-profile.yaml /usr/local/share/messagebox/network-profile.yaml
COPY --chmod=0555 network-readiness.sh /usr/local/libexec/messagebox/network-readiness.sh
COPY --chmod=0444 max-start.py /run/max-start.py

COPY --chmod=0555 <<'SH' /usr/local/libexec/messagebox/max-runtime
#!/bin/sh
set -eu

deny() {
    printf 'runtime_unavailable:%s\n' "$1" >&2
    exit 78
}

test "$#" -eq 1 || deny arguments

check_network() {
    /usr/local/libexec/messagebox/network-readiness.sh max \
        "${MAX_DNS_RESOLVER_IPV4:-}" "${MAX_DNS_PROBE_FQDN:-}"
}

case "$1" in
    launch)
        check_network
        exec /usr/local/bin/python3 -I -S -B /run/max-start.py "$0" service
        ;;
    service)
        for directory in /state /api; do
            if ! mountpoint -q -- "$directory" ||
                [ "$(stat -c '%u:%g:%a' -- "$directory")" != 65532:65532:700 ]; then
                deny private_mount
            fi
        done
        if [ "$(stat -c '%d:%i' -- /state)" = "$(stat -c '%d:%i' -- /api)" ]; then
            deny private_mount
        fi
        registry="${CONNECTOR_SERVICE_TOKENS_FILE:-}"
        if [ ! -f "$registry" ] || [ ! -r "$registry" ] || [ -w "$registry" ]; then
            deny registry
        fi
        unset CONNECTOR_SERVICE_TOKENS
        export CONNECTOR_SOCKET_PATH=/api/provider.sock MAX_STATE_DIR=/state
        umask 077
        # The V3 launcher can wait for isolation. Recheck readiness after that wait.
        check_network
        exec /usr/local/bin/python3 -E -s -B -u /app/service.py
        ;;
    health)
        check_network >/dev/null
        if ! /usr/local/bin/python3 -I -S -B - <<'PY'
import socket

with socket.socket(socket.AF_UNIX) as client:
    client.settimeout(1)
    client.connect("/api/provider.sock")
PY
        then
            deny socket
        fi
        ;;
    *)
        deny arguments
        ;;
esac
SH

USER 65532:65532
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=3s --timeout=4s --retries=2 \
    CMD ["/usr/local/libexec/messagebox/max-runtime", "health"]
ENTRYPOINT ["/usr/local/libexec/messagebox/max-runtime", "launch"]
