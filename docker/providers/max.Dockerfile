# D09 linux/amd64 offline inputs. The build toolchain stays in the intermediate stage.
FROM docker.io/library/python:3.12.12-slim-bookworm@sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301 AS python-base
FROM docker.io/library/golang:1.26.5-bookworm@sha256:0d327c83532d3cdeeeebab56ce85962bf09cb89545355b10207c7771b0c3713f AS srtp-build
ARG SOURCE_DATE_EPOCH=0
COPY --from=python-base /usr/local/ /usr/local/
ENV PIP_DISABLE_PIP_VERSION_CHECK=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /build
RUN --network=none --mount=type=bind,source=native,target=/sources <<'SH'
set -eu
cd /sources
sha256sum -c <<'HASHES'
809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03  openssl-3.5.10.tar.gz
02e8326e12381e27a205ded888a803c6ff55ec7be170cd5e5506251f731fee92  libsrtp-2.8.2.tar.gz
e98d65f1bc3f1ac328bc78b19d2a38f6f01b922d2f0b8b68fc6371a6b79e07fe  pylibsrtp-1.1.0.tar.gz
HASHES
for archive in *.tar.gz; do tar -xzf "$archive" -C /build; done
cd /build/openssl-3.5.10
# Reuse the pinned wrapper's upstream algorithm selection with the D09 patch release.
flags=$(python3 -I -c 'import runpy; print(" ".join(runpy.run_path("/build/pylibsrtp-1.1.0/scripts/build-vendor.py")["OPENSSL_OPTIONS"]))')
perl Configure linux-x86_64 $flags -fPIC --prefix=/opt/srtp --libdir=lib
make -j4 build_libs
make install_dev
cd /build/libsrtp-2.8.2
CFLAGS="-O2 -fPIC" ./configure --prefix=/opt/srtp --enable-openssl --with-openssl-dir=/opt/srtp
make -j4 libsrtp2.a
install -m 644 libsrtp2.a /opt/srtp/lib/
install -d /opt/srtp/include/srtp2 /notices
install -m 644 include/srtp.h crypto/include/crypto_types.h /opt/srtp/include/srtp2/
install -m 644 LICENSE /notices/libSRTP-2.8.2-LICENSE
install -m 644 /build/openssl-3.5.10/LICENSE.txt /notices/OpenSSL-3.5.10-LICENSE
SH
RUN --network=none --mount=type=bind,source=build-wheels,target=/build-wheels \
    --mount=type=bind,source=wheelhouse,target=/wheels <<'SH'
set -eu
python3 -m pip install --no-cache-dir --no-index --no-compile --no-deps /build-wheels/*.whl /wheels/cffi-*.whl /wheels/pycparser-*.whl
export CFLAGS="-O2 -g0 -I/opt/srtp/include" LDFLAGS="-L/opt/srtp/lib -Wl,--exclude-libs,ALL"
export PYLIBSRTP_REQUIRE_CRYPTEX=1
cd /build/pylibsrtp-1.1.0
python3 -m pip wheel --no-build-isolation --no-index --no-deps --wheel-dir=/built .
SH

FROM python-base AS dependencies
ARG SOURCE_DATE_EPOCH=0
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
RUN --network=none --mount=type=bind,source=wheelhouse,target=/wheels \
    --mount=type=bind,source=requirements.lock,target=/requirements.lock \
    --mount=type=bind,from=srtp-build,source=/built,target=/built \
    set -eu; \
    python3 -m pip install --prefix=/install --no-compile --no-cache-dir --no-index \
      --no-deps --find-links=/wheels --only-binary=:all: --require-hashes -r /requirements.lock; \
    python3 -m pip install --prefix=/install --no-compile --no-cache-dir --no-index --no-deps /built/pylibsrtp-1.1.0-*.whl

FROM srtp-build AS call-sources
WORKDIR /call-sources
COPY source/*.py ./
RUN --network=none --mount=type=bind,from=provider-files,source=max-calls/direct-address.patch,target=/direct-address.patch \
    --mount=type=bind,from=provider-files,source=max-rich-content/avatar-epoch.patch,target=/avatar-epoch.patch \
    --mount=type=bind,from=provider-files,source=max-rich-content/resolve-current.patch,target=/resolve-current.patch \
    --mount=type=bind,from=provider-files,source=max-outbound/delivery-origin.patch,target=/delivery-origin.patch \
    git apply --whitespace=error /direct-address.patch \
    && git apply --whitespace=error /avatar-epoch.patch \
    && git apply --whitespace=error /resolve-current.patch \
    && git apply --whitespace=error /delivery-origin.patch
COPY --from=provider-files max-outbound/outbound_delivery.py ./outbound_delivery.py

FROM python-base
ARG SOURCE_DATE_EPOCH
LABEL org.opencontainers.image.title="MessageBox MAX runtime" \
      org.opencontainers.image.revision="c5148946340d06c9549ea3a539daab723c88fad5" \
      org.opencontainers.image.base.name="docker.io/library/python:3.12.12-slim-bookworm" \
      org.opencontainers.image.base.digest="sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301"
ENV CONNECTOR_TUNNEL_STATUS_FILE=/run/max-tunnel/status.json
WORKDIR /app
COPY --from=dependencies /install/ /usr/local/
RUN --network=none python3 -B -m pip check && \
    install -d -m 0755 /usr/local/share/messagebox /usr/local/libexec/messagebox && \
    install -d -m 0700 -o 65532 -g 65532 /state /api
COPY --from=srtp-build /notices/ /usr/share/doc/messagebox-max/
COPY --from=provider-files THIRD_PARTY_NOTICES.md /usr/share/doc/messagebox-max/
COPY --from=call-sources /call-sources/ /app/
COPY notices/ /app/notices/
COPY --from=provider-files --chmod=0444 network-profile.yaml /usr/local/share/messagebox/network-profile.yaml
COPY --from=provider-files --chmod=0555 network-readiness.sh /usr/local/libexec/messagebox/network-readiness.sh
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
        if [ -L "$registry" ] || [ ! -f "$registry" ] || [ ! -r "$registry" ] || [ -w "$registry" ]; then
            deny registry
        fi
        case ",$(findmnt -T "$registry" -n -o VFS-OPTIONS)," in *,ro,*) ;; *) deny registry ;; esac
        unset CONNECTOR_SERVICE_TOKENS
        export CONNECTOR_SOCKET_PATH=/api/provider.sock MAX_STATE_DIR=/state
        umask 077
        # The V3 launcher can wait for isolation. Recheck readiness after that wait.
        check_network
        exec 8</state
        flock -xn 8 || deny state_busy
        exec /usr/local/bin/python3 -E -s -B -u /app/service.py
        ;;
    health)
        if ! check_network >/dev/null; then
            if [ "$(tr '\000' '\n' </proc/1/cmdline | tail -1)" = /app/service.py ]; then kill -TERM 1; fi
            exit 78
        fi
        if ! /usr/local/bin/python3 -I -S -B - <<'PY'
import http.client
import json
import os
import socket

try:
    with open(os.environ["CONNECTOR_SERVICE_TOKENS_FILE"]) as stream:
        token = json.load(stream)[0]["token"]
    with socket.socket(socket.AF_UNIX) as client:
        client.settimeout(2)
        client.connect("/api/provider.sock")
        connection = http.client.HTTPConnection("localhost")
        connection.sock = client
        connection.request("GET", "/health/ready", headers={"Authorization": "Bearer " + token})
        reply = connection.getresponse()
        if reply.status != 200 or json.loads(reply.read(256)) != {"status": "ok"}:
            raise ValueError()
except (OSError, KeyError, IndexError, TypeError, ValueError, http.client.HTTPException):
    raise SystemExit(1)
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
HEALTHCHECK --start-period=20s --start-interval=2s --interval=3s --timeout=20s --retries=2 \
    CMD ["/usr/local/libexec/messagebox/max-runtime", "health"]
ENTRYPOINT ["/usr/local/libexec/messagebox/max-runtime", "launch"]
