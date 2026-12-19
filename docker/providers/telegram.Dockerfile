FROM docker.io/library/python:3.12.12-slim-bookworm@sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301 AS base
FROM base AS dependencies
ARG SOURCE_DATE_EPOCH=0
ENV PIP_DISABLE_PIP_VERSION_CHECK=1 PYTHONDONTWRITEBYTECODE=1
RUN --network=none --mount=type=bind,source=wheelhouse,target=/wheels \
    --mount=type=bind,source=build-requirements.lock,target=/build.lock \
    --mount=type=bind,source=requirements.lock,target=/runtime.lock \
    python3 -m pip install --no-index --no-cache-dir --no-compile --require-hashes --find-links=/wheels -r /build.lock && \
    python3 -m pip install --prefix=/install --no-index --no-cache-dir --no-compile --no-build-isolation \
      --require-hashes --find-links=/wheels -r /runtime.lock

FROM base
LABEL org.opencontainers.image.title="MessageBox Telegram runtime" \
      org.opencontainers.image.revision="c5148946340d06c9549ea3a539daab723c88fad5"
COPY --from=dependencies /install/ /usr/local/
COPY source/ /opt/telegram/
COPY --from=provider-files --chmod=0444 telegram_creation_order.py /opt/telegram/telegram_creation_order.py
COPY notices/ /usr/share/doc/messagebox-telegram/packages/
COPY --from=provider-files THIRD_PARTY_NOTICES.md /usr/share/doc/messagebox-telegram/
COPY --from=provider-files --chmod=0555 network-readiness.sh /usr/local/libexec/messagebox/network-readiness.sh
COPY --chmod=0444 start.py /tunnel/start.py
RUN --network=none python3 -B -m pip check && \
    python3 -B -m compileall -q --invalidation-mode checked-hash /usr/local/lib/python3.12/site-packages/telethon && \
    install -d -m 0700 -o 10001 -g 10001 /state && install -d -m 0755 /app /tunnel

# The admitted tunnel launcher execs /app/worker.py after waiting for its own status.
# Recheck DNS and the generation at that point, before importing anything from Telethon.
COPY --chmod=0444 <<'PY' /app/worker.py
import os

entry = "/usr/local/libexec/messagebox/telegram-runtime"
os.execv(entry, [entry, "service"])
PY
COPY --chmod=0555 <<'SH' /usr/local/libexec/messagebox/telegram-runtime
#!/bin/sh
set -eu
deny() { printf 'runtime_unavailable:%s\n' "$1" >&2; exit 78; }
[ "$#" -eq 1 ] || deny arguments
if ! /usr/local/libexec/messagebox/network-readiness.sh telegram \
    "${TELEGRAM_DNS_RESOLVER_IPV4:-}" "${TELEGRAM_DNS_PROBE_FQDN:-}"; then
    # Fence this container's HTTP worker when isolation expires between controller calls.
    if [ "$1" = health ] && [ "$(tr '\000' '\n' </proc/1/cmdline | tail -1)" = /opt/telegram/telegram_creation_order.py ]; then
        kill -TERM 1
    fi
    exit 78
fi
case "$1" in
    launch) exec /usr/local/bin/python3 -I -S -B /tunnel/start.py ;;
    service|health) ;;
    *) deny arguments ;;
esac
registry=/registry/tokens.json
mountpoint -q /state && [ "$(stat -c '%u:%g:%a' /state)" = 10001:10001:700 ] || deny private_mount
[ ! -L "$registry" ] && [ -f "$registry" ] && [ -r "$registry" ] && [ ! -w "$registry" ] || deny registry
case ",$(findmnt -T "$registry" -n -o VFS-OPTIONS)," in *,ro,*) ;; *) deny registry ;; esac
unset CONNECTOR_SERVICE_TOKENS CONNECTOR_SERVICE_TOKEN CONNECTOR_ACCOUNT_IDS
export CONNECTOR_SERVICE_TOKENS_FILE="$registry" CONNECTOR_STATE_DIR=/state
umask 077
if [ "$1" = health ]; then
    exec /usr/local/bin/python3 -I -S -B - <<'PYTHON'
import http.client
import json

try:
    with open("/registry/tokens.json") as stream:
        token = next(b["token"] for b in json.load(stream) if b.get("connector_id", "telegram") == "telegram")
    connection = http.client.HTTPConnection("127.0.0.1", 8080, timeout=2)
    connection.request("GET", "/health/ready", headers={"Authorization": "Bearer " + token})
    reply = connection.getresponse()
    if reply.status != 200 or json.loads(reply.read(256)) != {"status": "ok"}:
        raise ValueError()
except (OSError, KeyError, StopIteration, TypeError, ValueError, http.client.HTTPException):
    raise SystemExit(1)
PYTHON
fi
exec 8</state
flock -xn 8 || deny state_busy
exec /usr/local/bin/python3 -EsB /opt/telegram/telegram_creation_order.py
SH
WORKDIR /app
USER 10001:10001
STOPSIGNAL SIGTERM
HEALTHCHECK --start-period=20s --start-interval=2s --interval=3s --timeout=12s --retries=2 \
    CMD ["/usr/local/libexec/messagebox/telegram-runtime", "health"]
ENTRYPOINT ["/usr/local/libexec/messagebox/telegram-runtime", "launch"]
